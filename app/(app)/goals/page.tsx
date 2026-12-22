"use client";
import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Pencil, Plus, Target, Trash2 } from "lucide-react";
import { AreaBadge, AreaOptions } from "@/components/area-badge";
import { Collapsible } from "@/components/collapsible";
import { PageHeader, SectionTitle } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { COLS, loggedFor, stats, useRows, useWrite, type Card as C, type Goal, type Log } from "@/lib/data";
import { cn } from "@/lib/utils";

const fmt = (d: string) => new Date(d + "T00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
const colLabel = (c: string) => COLS.find(([k]) => k === c)?.[1] ?? c;
const today = () => new Date().toLocaleDateString("en-CA");

function GoalForm({ goal, onSubmit, submit }: { goal?: Goal; onSubmit: (v: Record<string, unknown>) => void; submit: string }) {
  const [err, setErr] = useState("");
  const later = new Date(Date.now() + 180 * 864e5).toLocaleDateString("en-CA");
  return (
    <form className="grid grid-cols-2 gap-3 sm:grid-cols-4" onSubmit={(e) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget), s = String(f.get("s")), end = String(f.get("e")), area = String(f.get("a") ?? "");
      if (end < s) return setErr("The end date must be on or after the start date.");
      setErr("");
      onSubmit({ title: String(f.get("t")).trim(), description: String(f.get("d") ?? "").trim(), target_hours: Number(f.get("h")), start_date: s, end_date: end, area: area || null });
      if (!goal) e.currentTarget.reset();
    }}>
      <Field label="Goal" className="col-span-2 sm:col-span-4"><Input name="t" defaultValue={goal?.title} placeholder="For example, Learn Docker" required /></Field>
      <Field label="Description: why it matters, and what done looks like" className="col-span-2 sm:col-span-4"><Textarea name="d" defaultValue={goal?.description} placeholder="Optional. e.g. Deploy my own app in a container by March, so I can move my side project off shared hosting." /></Field>
      <Field label="Target hours"><Input name="h" type="number" min={1} defaultValue={goal?.target_hours} placeholder="20" required /></Field>
      <Field label="Life area"><Select name="a" defaultValue={goal?.area ?? ""}><AreaOptions /></Select></Field>
      <Field label="Start"><Input name="s" type="date" defaultValue={goal?.start_date ?? today()} required /></Field>
      <Field label="End"><Input name="e" type="date" defaultValue={goal?.end_date ?? later} required /></Field>
      <Button className="col-span-2 sm:col-span-4">{goal ? <Pencil /> : <Plus />}{submit}</Button>
      {err && <p role="alert" className="col-span-2 text-sm text-destructive sm:col-span-4">{err}</p>}
    </form>
  );
}

function GoalCard({ goal, cards, logs, hero, onSave, onDelete }: { goal: Goal; cards: C[]; logs: Log[]; hero?: boolean; onSave: (v: Record<string, unknown>) => void; onDelete: () => void }) {
  const s = stats(goal, cards, logs), mine = cards.filter((c) => c.goal_id === goal.id), done = mine.filter((c) => c.col === "done").length;
  const active = mine.filter((c) => c.col === "week" || c.col === "doing"), left = Math.ceil((Date.parse(goal.end_date) - Date.now()) / 864e5);
  const next = !mine.length ? "Break it into two or three concrete cards on the Board." : s.progress >= 1 ? "Goal reached. Time to celebrate, then pick the next one." : !active.length ? "Pin one of its cards to This week so it moves forward." : `Keep going on “${active[0].title}”.`;
  const [editing, setEditing] = useState(false);
  return (
    <Card className={cn(hero ? "hero lift border-primary/30" : "lift")}>
      <CardContent className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <h3 className={cn("font-semibold tracking-tight", hero ? "text-xl" : "truncate text-sm")} title={goal.title}>{goal.title}</h3>
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">{left < 0 ? `Ended ${fmt(goal.end_date)}` : left === 0 ? "Due today" : `Due ${fmt(goal.end_date)} · ${left} days left`}<AreaBadge area={goal.area} /></p>
          </div>
          <span className={cn("shrink-0 rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium", s.status.tone)}>{s.status.label}</span>
        </div>
        {goal.description && <p className={cn("whitespace-pre-wrap text-sm text-muted-foreground", !hero && "line-clamp-2")}>{goal.description}</p>}
        <div className="space-y-1.5">
          <div className="relative h-2.5 rounded-full bg-muted" title="The marker shows where you should be by today">
            <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${s.progress * 100}%` }} />
            <div className="absolute -top-1 h-4.5 w-0.5 bg-foreground/70" style={{ left: `${s.elapsed * 100}%`, height: "1.125rem" }} />
          </div>
          <div className="flex justify-between text-xs text-muted-foreground"><span>{s.effort.toFixed(1)} of {goal.target_hours} h</span><span>needs {s.perWeek.toFixed(1)} h/week</span></div>
        </div>
        {hero && (
          <div className="space-y-3 rounded-md bg-background/60 p-3">
            <p className="flex items-start gap-2 text-sm"><ArrowRight className="mt-0.5 size-4 shrink-0 text-primary" /><span><b className="font-medium">Next step:</b> {next}</span></p>
            {mine.length > 0 && <ul className="space-y-1 text-xs">{mine.slice(0, 5).map((c) => <li key={c.id} className="flex items-center gap-2"><span className="rounded bg-muted px-1.5">{colLabel(c.col)}</span><span className={cn("min-w-0 flex-1 truncate", c.col === "done" && "text-muted-foreground line-through")}>{c.title}</span><span className="text-muted-foreground">{loggedFor(logs, c.id).toFixed(1)}/{c.est_hours} h</span></li>)}{mine.length > 5 && <li className="text-muted-foreground">and {mine.length - 5} more</li>}</ul>}
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">{done}/{mine.length} cards done<Button asChild size="sm" variant="outline" className="ml-auto"><Link href="/board">Open the board<ArrowRight /></Link></Button></div>
          </div>
        )}
        <div className="flex items-center gap-1">
          <Button size="sm" variant="ghost" aria-expanded={editing} onClick={() => setEditing((v) => !v)}><Pencil />{editing ? "Close" : "Edit"}</Button>
          <Button size="sm" variant="ghost" className="ml-auto text-muted-foreground hover:text-destructive" aria-label={`Delete goal ${goal.title}`} onClick={() => { if (confirm(`Delete "${goal.title}"? Its cards stay, without a goal.`)) onDelete(); }}><Trash2 />Delete</Button>
        </div>
        {editing && <div className="animate-rise border-t pt-4"><GoalForm goal={goal} submit="Save changes" onSubmit={(v) => { onSave(v); setEditing(false); }} /></div>}
      </CardContent>
    </Card>
  );
}

export default function Goals() {
  const goals = useRows<Goal>("goals", "created_at"), cards = useRows<C>("cards", "position"), logs = useRows<Log>("time_logs", "logged_on");
  const G = useWrite("goals");
  const gs = goals.data ?? [], cs = cards.data ?? [], ls = logs.data ?? [];
  const failure = goals.error ?? G.insert.error ?? G.update.error ?? G.remove.error;
  // The goal that most needs you comes first; the rest wait below, out of the way.
  const ranked = gs.map((g) => ({ g, s: stats(g, cs, ls) })).sort((a, b) => (a.s.progress >= 1 ? 2 : 0) - (b.s.progress >= 1 ? 2 : 0) || a.s.pace - b.s.pace);
  const hero = ranked[0]?.g, rest = ranked.slice(1).map((r) => r.g);
  const needs = ranked.filter((r) => r.s.status.label === "Behind" || r.s.status.label === "Slipping").length;

  return (
    <div className="space-y-8">
      <PageHeader title="Goals" subtitle={gs.length ? (needs ? `${needs} need${needs === 1 ? "s" : ""} attention. Start with the first one.` : "Everything is on track. Keep the rhythm.") : "Decide what matters, then break it into cards on the Board."} />
      {failure && <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">Something went wrong: {failure.message}. If a column is missing, run supabase/phase5.sql in the Supabase SQL editor.</p>}

      {hero && (
        <section className="space-y-3">
          <SectionTitle>Start here</SectionTitle>
          <GoalCard hero goal={hero} cards={cs} logs={ls} onSave={(v) => G.update.mutate({ id: hero.id, ...v })} onDelete={() => G.remove.mutate(hero.id)} />
        </section>
      )}

      {rest.length > 0 && (
        <Collapsible title="Other goals" hint={`${rest.length} more, in order of need`} icon={Target} defaultOpen={rest.length <= 2}>
          <div className="grid gap-4 md:grid-cols-2">{rest.map((g) => <GoalCard key={g.id} goal={g} cards={cs} logs={ls} onSave={(v) => G.update.mutate({ id: g.id, ...v })} onDelete={() => G.remove.mutate(g.id)} />)}</div>
        </Collapsible>
      )}

      <details open={!goals.isLoading && !gs.length && !goals.error} className="group rounded-lg border bg-card">
        <summary className="flex cursor-pointer list-none items-center gap-2 px-5 py-3.5 text-sm font-semibold [&::-webkit-details-marker]:hidden"><Plus className="size-4 text-primary transition-transform group-open:rotate-45" />New goal</summary>
        <div className="border-t px-5 py-4"><GoalForm submit="Add goal" onSubmit={(v) => G.insert.mutate({ ...v, ...(v.description ? {} : { description: undefined }), ...(v.area ? {} : { area: undefined }) })} /></div>
      </details>
    </div>
  );
}
