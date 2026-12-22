"use client";
import { useState } from "react";
import { CalendarCheck, Check, Flame, Percent, Plus, ShieldCheck, Trash2, Trophy, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/input";
import { Collapsible } from "@/components/collapsible";
import { HabitCalendar } from "@/components/habit-calendar";
import { Heatmap, LEVEL_CLS, type Level } from "@/components/heatmap";
import { Kpi } from "@/components/kpi";
import { PageHeader } from "@/components/page-header";
import { AreaBadge, AreaOptions } from "@/components/area-badge";
import { useWrite } from "@/lib/data";
import { dayScore, dayState, isWeekly, pep, shift, useHabits, useToggleLog, type Habit } from "@/lib/habits";
import { cn } from "@/lib/utils";

type Item = ReturnType<typeof useHabits>["items"][number];
const STARTERS: Partial<Habit>[] = [
  { title: "Read for 20 minutes", kind: "build", target_per_week: 7, cue: "After dinner" },
  { title: "Exercise", kind: "build", target_per_week: 4, cue: "Before work" },
  { title: "Plan tomorrow", kind: "build", target_per_week: 5, cue: "Before I close my laptop" },
  { title: "No doomscrolling", kind: "quit", target_per_week: 7, cue: "Phone stays out of the bedroom" },
];
const STRIP: Record<string, string> = {
  done: "bg-primary text-primary-foreground", clean: "bg-primary/25", miss: "bg-muted", slip: "bg-destructive text-white",
  open: "bg-card ring-2 ring-primary", rest: "bg-muted/50", none: "opacity-25",
};

function Row({ i, today, busy, toggle, remove }: { i: Item; today: string; busy: boolean; toggle: (h: Habit, day: string) => void; remove: (h: Habit) => void }) {
  const { h, state, cur, best, week, unit } = i, build = h.kind === "build";
  const meta = [h.cue, build ? `${week.done}/${week.required} this week` : `${week.done}/${week.required} clean days this week`].filter(Boolean).join(" · ");
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-4">
      {build ? (
        <button aria-label={`${state === "done" ? "Undo" : "Complete"} ${h.title}`} aria-pressed={state === "done"} disabled={busy} onClick={() => toggle(h, today)}
          className={cn("grid size-8 shrink-0 place-items-center rounded-full border-2 transition", state === "done" ? "border-primary bg-primary text-primary-foreground" : "hover:border-primary")}>
          {state === "done" && <Check className="size-4" />}
        </button>
      ) : (
        <div className={cn("grid size-8 shrink-0 place-items-center rounded-full", state === "slip" ? "bg-destructive/15 text-destructive" : "bg-ok/15 text-ok")}>{state === "slip" ? <X className="size-4" /> : <ShieldCheck className="size-4" />}</div>
      )}
      <div className="min-w-0 flex-1 basis-44">
        <div className="flex items-center gap-2"><span className={cn("truncate text-sm font-medium", state === "done" && "text-muted-foreground line-through")}>{h.title}</span><AreaBadge area={h.area} /></div>
        <div className="truncate text-xs text-muted-foreground" title={meta}>{meta}</div>
      </div>
      <div className="flex gap-1" role="group" aria-label={`Last 7 days of ${h.title}`}>
        {Array.from({ length: 7 }, (_, n) => {
          const day = shift(today, n - 6), s = dayState(h, i.set, day, today);
          return (
            <button key={day} disabled={busy || s === "none"} onClick={() => toggle(h, day)} aria-label={`${h.title}, ${day}: ${s}`}
              title={`${new Date(day + "T00:00").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })}: ${s}`}
              className={cn("grid size-6 place-items-center rounded text-[10px] font-medium transition", STRIP[s])}>
              {s === "done" ? <Check className="size-3" /> : s === "slip" ? <X className="size-3" /> : new Date(day + "T00:00").toLocaleDateString("en-GB", { weekday: "narrow" })}
            </button>
          );
        })}
      </div>
      <div className="flex items-center gap-1 text-sm font-semibold" title={isWeekly(h) ? `Weeks in a row with ${h.target_per_week}+ days. Best: ${best}` : `Best: ${best} days`}>
        <Flame className={cn("size-4", cur ? "text-warn" : "text-muted-foreground")} />{cur}<span className="text-xs font-normal text-muted-foreground">{unit === "w" ? "wk" : "d"}</span>
      </div>
      {!build && <Button size="sm" variant="outline" disabled={busy} onClick={() => toggle(h, today)}>{state === "slip" ? "Undo slip" : "I slipped"}</Button>}
      <Button size="icon" variant="ghost" aria-label={`Delete ${h.title}`} onClick={() => remove(h)}><Trash2 /></Button>
    </li>
  );
}

export default function Habits() {
  const { items, build, quit, today, logs, done, bestStreak, streak, loading, error } = useHabits();
  const H = useWrite("habits"), { toggle, busy, error: toggleErr } = useToggleLog(logs);
  const [kind, setKind] = useState<"build" | "quit">("build"), [focus, setFocus] = useState("all");
  const failure = error ?? H.insert.error ?? H.remove.error ?? toggleErr;
  const remove = (h: Habit) => { if (confirm(`Delete "${h.title}" and its whole history?`)) H.remove.mutate(h.id); };

  const target = build.reduce((a, i) => a + i.week.required, 0), got = build.reduce((a, i) => a + Math.min(i.week.done, i.week.required), 0);
  const perfect = Array.from({ length: 30 }, (_, n) => dayScore(items, shift(today, -n), today)).filter((s) => s.total > 0 && s.ok === s.total).length;
  const focused = items.find((i) => i.h.id === focus);

  const cell = (day: string): { level: Level; tip: string } => {
    const label = new Date(day + "T00:00").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
    if (focused) {
      const s = dayState(focused.h, focused.set, day, today);
      return { level: s === "done" || s === "clean" ? "full" : s === "slip" ? "slip" : s === "none" ? "none" : s === "open" ? "open" : "miss", tip: `${label}: ${s}` };
    }
    const { ok, total } = dayScore(items, day, today);
    if (!total) return { level: day === today && items.length ? "open" : "none", tip: `${label}: nothing scored yet` };
    const f = ok / total;
    return { level: f === 1 ? "full" : f >= 0.5 ? "mid" : f > 0 ? "low" : "miss", tip: `${label}: ${ok}/${total} habits` };
  };

  return (
    <div className="space-y-8">
      <PageHeader title="Habits" subtitle={pep(done, build.length, bestStreak)} />
      {failure && <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">Something went wrong: {failure.message}. If the habits tables are missing, run supabase/habits.sql in the Supabase SQL editor.</p>}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi icon={CalendarCheck} label="Today" value={`${done}/${build.length}`} hint={build.length ? "habits completed" : "Add a habit to begin"} />
        <Kpi icon={Flame} label="Current streak" value={`${bestStreak} ${streak.unit === "d" ? "d" : "wk"}`} hint="Longest streak running now" />
        <Kpi icon={Percent} label="This week" value={target ? `${Math.round((got / target) * 100)}%` : "–"} hint={target ? `${got} of ${target} target days` : "No habits yet"} />
        <Kpi icon={Trophy} label="Perfect days" value={String(perfect)} hint="Everything done, last 30 days" />
      </div>

      {items.length > 0 && (
        <Card className="hero">
          <CardHeader><CardTitle>Your calendar</CardTitle><span className="text-xs text-muted-foreground">Check off any day you have lived</span></CardHeader>
          <CardContent><HabitCalendar items={items} today={today} busy={busy} onToggle={toggle} /></CardContent>
        </Card>
      )}

      <details open={!loading && !items.length} className="group rounded-lg border bg-card">
        <summary className="flex cursor-pointer list-none items-center gap-2 px-5 py-3 text-sm font-medium [&::-webkit-details-marker]:hidden">
          <Plus className="size-4 text-primary transition-transform group-open:rotate-45" />Add habit
        </summary>
        <div className="space-y-4 border-t px-5 py-4">
          <form className="grid grid-cols-2 gap-3 lg:grid-cols-[2fr_1fr_1fr_1fr_1fr_auto] lg:items-end" onSubmit={(e) => {
            e.preventDefault();
            const el = e.currentTarget, f = new FormData(el), area = String(f.get("a") ?? "");
            H.insert.mutate({ title: String(f.get("t")).trim(), kind, target_per_week: kind === "quit" ? 7 : Number(f.get("d")), cue: String(f.get("c")).trim() || null, started_on: String(f.get("s")), ...(area && { area }) });
            el.reset();
          }}>
            <Field label="Habit" className="col-span-2 lg:col-span-1"><Input name="t" placeholder={kind === "build" ? "For example, Read for 20 minutes" : "For example, No sugary drinks"} required /></Field>
            <Field label="Type"><Select value={kind} onChange={(e) => setKind(e.target.value as "build" | "quit")}><option value="build">Build a habit</option><option value="quit">Quit a habit</option></Select></Field>
            {kind === "build" ? <Field label="Days per week"><Input name="d" type="number" min={1} max={7} defaultValue={7} required /></Field> : <div className="hidden lg:block" />}
            <Field label={kind === "quit" ? "Clean since" : "Start"}><Input name="s" type="date" defaultValue={today} max={today} required /></Field>
            <Field label="Life area"><Select name="a"><AreaOptions /></Select></Field>
            <Field label={kind === "build" ? "Cue (when and where)" : "Plan for the urge"} className="col-span-2 lg:col-span-6"><Input name="c" placeholder={kind === "build" ? "After breakfast, at my desk" : "When I feel the urge, I will drink water and walk"} /></Field>
            <Button className="col-span-2 lg:col-span-1"><Plus />Add habit</Button>
          </form>
        </div>
      </details>

      {!loading && !items.length && !error && (
        <Card><CardContent className="space-y-3">
          <p className="text-sm font-medium">Start with one small habit</p>
          <div className="flex flex-wrap gap-2">{STARTERS.map((s) => <Button key={s.title} size="sm" variant="outline" onClick={() => H.insert.mutate(s)}><Plus />{s.title}</Button>)}</div>
        </CardContent></Card>
      )}

      {build.length > 0 && (
        <Card>
          <CardHeader><CardTitle>Today's checklist</CardTitle><span className="text-xs text-muted-foreground">Click a day in the row to fix a missed log</span></CardHeader>
          <ul className="divide-y pt-2">{build.map((i) => <Row key={i.h.id} i={i} today={today} busy={busy} toggle={toggle} remove={remove} />)}</ul>
        </Card>
      )}
      {quit.length > 0 && (
        <Card>
          <CardHeader><CardTitle>Letting go</CardTitle><span className="text-xs text-muted-foreground">Each day counts as clean unless you log a slip</span></CardHeader>
          <ul className="divide-y pt-2">{quit.map((i) => <Row key={i.h.id} i={i} today={today} busy={busy} toggle={toggle} remove={remove} />)}</ul>
        </Card>
      )}

      {items.length > 0 && (
        <Collapsible title="Consistency, last 26 weeks" hint="The big picture">
          <div className="space-y-3">
            <Select aria-label="Habit shown in the overview" value={focus} onChange={(e) => setFocus(e.target.value)} className="w-52">
              <option value="all">All habits</option>{items.map((i) => <option key={i.h.id} value={i.h.id}>{i.h.title}</option>)}
            </Select>
            <Heatmap weeks={26} today={today} cell={cell} />
            <div className="flex items-center justify-end gap-1.5 text-xs text-muted-foreground">
              Less {(["miss", "low", "mid", "full"] as Level[]).map((l) => <span key={l} className={cn("size-3.5 rounded-[3px]", LEVEL_CLS[l])} />)} More
              {items.some((i) => i.h.kind === "quit") && <><span className={cn("ml-3 size-3.5 rounded-[3px]", LEVEL_CLS.slip)} />Slip</>}
            </div>
          </div>
        </Collapsible>
      )}
    </div>
  );
}
