"use client";
import { useState } from "react";
import { Bell, Cake, MessageCircle, Plus, Trash2, Users } from "lucide-react";
import { Kpi } from "@/components/kpi";
import { PageHeader, SectionTitle } from "@/components/page-header";
import { ReachButtons } from "@/components/reach-buttons";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/input";
import { useWrite } from "@/lib/data";
import { CADENCES, KINDS, ago, cadenceLabel, nextBirthday, usePeople, validBirthday, type Person, type Status } from "@/lib/people";
import { cn } from "@/lib/utils";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const dayLabel = (d: string) => new Date(d + "T00:00").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
const TONE: Record<Status, string> = { overdue: "text-destructive", today: "text-warn", soon: "text-warn", ok: "text-muted-foreground", snoozed: "text-muted-foreground" };
function statusText(status: Status, daysUntil: number, snoozedUntil: string | null) {
  if (status === "snoozed") return `Snoozed until ${dayLabel(snoozedUntil as string)}`;
  if (status === "overdue") return `Overdue by ${plural(-daysUntil, "day")}`;
  if (status === "today") return "Due today";
  return status === "soon" ? `Due in ${plural(daysUntil, "day")}` : `Next in ${plural(daysUntil, "day")}`;
}

type Row = ReturnType<typeof usePeople>["rows"][number];

function PersonRow({ r, today, ints, onDelete }: { r: Row; today: string; ints: ReturnType<typeof usePeople>["ints"]; onDelete: () => void }) {
  const { p } = r, I = useWrite("interactions");
  const history = ints.filter((i) => i.person_id === p.id).sort((a, b) => b.happened_on.localeCompare(a.happened_on)).slice(0, 6);
  const bday = p.birthday ? nextBirthday(p.birthday, today) : null;
  return (
    <li className="space-y-2 px-5 py-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <span aria-hidden className={cn("grid size-9 shrink-0 place-items-center rounded-full bg-muted text-sm font-semibold", r.status === "overdue" && "bg-destructive/15 text-destructive")}>{p.name.slice(0, 1).toUpperCase()}</span>
        <div className="min-w-0 flex-1 basis-48">
          <div className="flex items-center gap-2"><span className="truncate text-sm font-semibold">{p.name}</span><span className="rounded bg-muted px-1.5 text-xs text-muted-foreground">{cadenceLabel(p.cadence_days)}</span></div>
          <div className="text-xs text-muted-foreground">Last spoke {ago(r.sinceDays)} · <span className={cn("font-medium", TONE[r.status])}>{statusText(r.status, r.daysUntil, p.snoozed_until)}</span>{bday && bday.inDays <= 30 && <> · Birthday in {plural(bday.inDays, "day")}</>}</div>
        </div>
        <ReachButtons person={p} today={today} />
      </div>
      <details className="group text-sm">
        <summary className="cursor-pointer list-none text-xs font-medium text-muted-foreground hover:text-foreground [&::-webkit-details-marker]:hidden">History, notes and more <span className="inline-block transition-transform group-open:rotate-90">›</span></summary>
        <div className="mt-3 space-y-3 rounded-md bg-muted/40 p-3">
          {p.note && <p className="text-sm">{p.note}</p>}
          <form className="grid grid-cols-2 items-end gap-2 sm:grid-cols-[1fr_1fr_2fr_auto]" onSubmit={(e) => { e.preventDefault(); const el = e.currentTarget, f = new FormData(el); I.insert.mutate({ person_id: p.id, happened_on: String(f.get("on")), kind: f.get("k"), note: String(f.get("n") ?? "").trim() }); el.reset(); }}>
            <Field label="Type"><Select name="k" defaultValue="message">{KINDS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}</Select></Field>
            <Field label="Date"><Input name="on" type="date" defaultValue={today} max={today} required /></Field>
            <Field label="What you talked about" className="col-span-2 sm:col-span-1"><Input name="n" placeholder="Optional" /></Field>
            <Button size="sm" className="col-span-2 sm:col-span-1" aria-label={`Log a contact with ${p.name} with details`}><Plus />Log</Button>
          </form>
          {history.length ? <ul className="space-y-1">{history.map((h) => (
            <li key={h.id} className="flex items-center gap-2 text-xs">
              <span className="w-24 shrink-0 text-muted-foreground">{dayLabel(h.happened_on)}</span><span className="rounded bg-card px-1.5">{KINDS.find((k) => k.id === h.kind)?.label}</span><span className="min-w-0 flex-1 truncate text-muted-foreground">{h.note}</span>
              <button aria-label={`Delete contact on ${h.happened_on}`} className="text-muted-foreground hover:text-destructive" onClick={() => I.remove.mutate(h.id)}><Trash2 className="size-3.5" /></button>
            </li>))}</ul> : <p className="text-xs text-muted-foreground">No contacts logged yet. The clock started on {dayLabel(p.since)}.</p>}
          <div className="flex justify-end"><Button size="sm" variant="ghost" aria-label={`Delete ${p.name}`} onClick={onDelete}><Trash2 />Remove {p.name}</Button></div>
        </div>
      </details>
    </li>
  );
}

export default function People() {
  const P = usePeople(), W = useWrite("people"), I = useWrite("interactions");
  const [err, setErr] = useState("");
  const failure = P.error ?? W.insert.error ?? W.update.error ?? W.remove.error ?? I.insert.error ?? I.remove.error;
  const soon = P.rows.filter((r) => r.status === "soon");
  const remove = (p: Person) => { if (confirm(`Remove ${p.name} and their contact history?`)) W.remove.mutate(p.id); };

  return (
    <div className="space-y-8">
      <PageHeader title="People" subtitle={P.due.length ? `${P.due.length} ${P.due.length === 1 ? "person" : "people"} to reach out to. A short message counts.` : P.people.length ? "You're caught up with everyone. Nice." : "Keep the relationships that matter from slipping."} />
      {failure && <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">Something went wrong: {failure.message}. If a table is missing, run supabase/phase4.sql in the Supabase SQL editor.</p>}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi icon={Bell} label="Reach out now" value={String(P.due.length)} hint={P.due.length ? "Overdue or due today" : "Nobody is waiting"} />
        <Kpi icon={Cake} label="Birthdays soon" value={String(P.birthdays.length)} hint="In the next 14 days" />
        <Kpi icon={MessageCircle} label="Reached out" value={String(P.recent)} hint="Contacts in the last 30 days" />
        <Kpi icon={Users} label="People tracked" value={String(P.people.length)} hint="Each with their own rhythm" />
      </div>

      <details open={!P.loading && !P.people.length && !P.error} className="group rounded-lg border bg-card">
        <summary className="flex cursor-pointer list-none items-center gap-2 px-5 py-3 text-sm font-medium [&::-webkit-details-marker]:hidden"><Plus className="size-4 text-primary transition-transform group-open:rotate-45" />Add a person</summary>
        <form className="grid grid-cols-2 items-end gap-3 border-t px-5 py-4 lg:grid-cols-[2fr_1.5fr_1fr_1.2fr_0.8fr]" onSubmit={(e) => {
          e.preventDefault();
          const el = e.currentTarget, f = new FormData(el), m = String(f.get("m")), d = String(f.get("d"));
          if ((m || d) && !validBirthday(Number(m), Number(d))) return setErr("That birthday isn't a real date. Pick a month and a valid day, or leave both empty.");
          setErr("");
          const birthday = m ? `${m.padStart(2, "0")}-${d.padStart(2, "0")}` : null, note = String(f.get("n")).trim();
          W.insert.mutate({ name: String(f.get("name")).trim(), cadence_days: Number(f.get("c")), since: String(f.get("s")), ...(birthday && { birthday }), ...(note && { note }) });
          el.reset();
        }}>
          <Field label="Name" className="col-span-2 lg:col-span-1"><Input name="name" placeholder="Sam, Mum, Alex from work…" required /></Field>
          <Field label="How often?" className="col-span-2 lg:col-span-1"><Select name="c" defaultValue="30">{CADENCES.map((c) => <option key={c.days} value={c.days}>{c.label}</option>)}</Select></Field>
          <Field label="Last spoke" className="col-span-2 lg:col-span-1"><Input name="s" type="date" defaultValue={P.today} max={P.today} required /></Field>
          <Field label="Birthday month"><Select name="m" defaultValue=""><option value="">None</option>{MONTHS.map((n, i) => <option key={n} value={String(i + 1)}>{n}</option>)}</Select></Field>
          <Field label="Day"><Input name="d" type="number" min={1} max={31} placeholder="–" /></Field>
          <Field label="Things to remember" className="col-span-2 lg:col-span-4"><Input name="n" placeholder="Optional: how you know them, their news, what to ask about" /></Field>
          <Button className="col-span-2 lg:col-span-1"><Plus />Add person</Button>
          {err && <p role="alert" className="col-span-2 text-sm text-destructive lg:col-span-5">{err}</p>}
        </form>
      </details>

      {P.due.length > 0 && (
        <section className="space-y-3">
          <SectionTitle>Reach out now</SectionTitle>
          <Card className="border-primary/30">
            <ul className="divide-y">
              {P.due.map((r) => (
                <li key={r.p.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3">
                  <div className="min-w-0 flex-1 basis-44"><div className="truncate text-sm font-semibold">{r.p.name}</div><div className={cn("text-xs font-medium", TONE[r.status])}>{statusText(r.status, r.daysUntil, null)} · last spoke {ago(r.sinceDays)}</div></div>
                  <ReachButtons person={r.p} today={P.today} snooze />
                </li>
              ))}
            </ul>
          </Card>
        </section>
      )}

      {(P.birthdays.length > 0 || soon.length > 0) && (
        <Card>
          <CardHeader><CardTitle>Coming up</CardTitle></CardHeader>
          <CardContent><ul className="space-y-2 text-sm">
            {P.birthdays.map((b) => <li key={b.p.id} className="flex items-center gap-2"><Cake className="size-4 text-warn" /><span><b className="font-medium">{b.p.name}</b>'s birthday {b.inDays === 0 ? "is today" : b.inDays === 1 ? "is tomorrow" : `is in ${b.inDays} days`} <span className="text-muted-foreground">· {dayLabel(b.date)}</span></span></li>)}
            {soon.map((r) => <li key={r.p.id} className="flex items-center gap-2"><Bell className="size-4 text-muted-foreground" /><span>Catch up with <b className="font-medium">{r.p.name}</b> in {plural(r.daysUntil, "day")}</span></li>)}
          </ul></CardContent>
        </Card>
      )}

      <section className="space-y-3">
        <SectionTitle>Everyone</SectionTitle>
        <Card>
          <ul className="divide-y">
            {P.rows.map((r) => <PersonRow key={r.p.id} r={r} today={P.today} ints={P.ints} onDelete={() => remove(r.p)} />)}
            {!P.rows.length && <li className="px-5 py-8 text-center text-sm text-muted-foreground">Add the people you don't want to lose touch with. Choose how often you'd like to connect, and Career Capital will tell you when it's time.</li>}
          </ul>
        </Card>
      </section>
    </div>
  );
}
