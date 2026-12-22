"use client";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Check, Clock, Flame, LayoutList, Moon, Pause, Play, SkipForward, Sparkles, Square, Undo2 } from "lucide-react";
import { AreaBadge } from "@/components/area-badge";
import { ExpenseForm } from "@/components/expense-form";
import { FocusButton } from "@/components/focus-button";
import { ReachButtons } from "@/components/reach-buttons";
import { Ring } from "@/components/ring";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Field, Textarea } from "@/components/ui/input";
import { effectiveArea } from "@/lib/areas";
import { useCapacity } from "@/lib/capacity";
import { loggedFor, useRows, useWrite, type Card as C, type Goal, type Log } from "@/lib/data";
import { buildQueue, dayProgress, type FlowItem } from "@/lib/flow-calc";
import { useHabits, useToggleLog } from "@/lib/habits";
import { useMoney } from "@/lib/money";
import { useDailyNote } from "@/lib/notes";
import { ago, cadenceLabel, usePeople } from "@/lib/people";
import { useTimer } from "@/lib/timer";
import { fmtClock } from "@/lib/timer-calc";
import { cn } from "@/lib/utils";

const RANK: Record<string, number> = { doing: 0, week: 1, backlog: 2, done: 3 };
const CONFETTI = ["var(--primary)", "var(--warn)", "var(--ok)", "oklch(0.7 0.15 340)", "oklch(0.7 0.14 250)"];

/** Items you set aside stay hidden for the rest of today, and come back tomorrow. Remembered on this device. */
function useSetAside(today: string) {
  const key = `steady.setaside.${today}`, [ids, setIds] = useState<string[]>([]);
  useEffect(() => {
    try { setIds(JSON.parse(localStorage.getItem(key) ?? "[]")); Object.keys(localStorage).filter((k) => k.startsWith("steady.setaside.") && k !== key).forEach((k) => localStorage.removeItem(k)); } catch { /* storage may be blocked */ }
  }, [key]);
  const write = (n: string[]) => { setIds(n); try { localStorage.setItem(key, JSON.stringify(n)); } catch { /* ignore */ } };
  return { set: new Set(ids), add: (id: string) => write([...new Set([...ids, id])]), remove: (id: string) => write(ids.filter((x) => x !== id)) };
}

function Celebration({ stats }: { stats: string[] }) {
  const bits = useMemo(() => Array.from({ length: 28 }, (_, i) => ({ left: `${(i * 37) % 100}%`, delay: `${(i % 9) * 0.12}s`, bg: CONFETTI[i % CONFETTI.length], rot: (i * 53) % 360 })), []);
  return (
    <Card className="hero animate-rise">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-full">{bits.map((b, i) => <span key={i} className="confetti" style={{ left: b.left, animationDelay: b.delay, background: b.bg, transform: `rotate(${b.rot}deg)` }} />)}</div>
      <CardContent className="space-y-3 py-14 text-center">
        <span className="animate-pop mx-auto grid size-16 place-items-center rounded-full bg-primary text-primary-foreground"><Check className="size-8" /></span>
        <h2 className="text-3xl font-semibold tracking-tight">All clear for today</h2>
        <p className="mx-auto max-w-sm text-muted-foreground">Everything that needed you is done. Rest is part of the plan.</p>
        {stats.length > 0 && <p className="text-sm text-muted-foreground">{stats.join(" · ")}</p>}
      </CardContent>
    </Card>
  );
}

export function FocusFlow({ onShowAll }: { onShowAll: () => void }) {
  const goals = useRows<Goal>("goals", "created_at"), cards = useRows<C>("cards", "position"), logs = useRows<Log>("time_logs", "logged_on");
  const K = useWrite("cards"), L = useWrite("time_logs");
  const H = useHabits(), { toggle, busy } = useToggleLog(H.logs), PE = usePeople(), M = useMoney(), T = useTimer(), cap = useCapacity();
  const today = H.today, { note, saved, save } = useDailyNote(today), aside = useSetAside(today);
  const [hour, setHour] = useState(12), [greet, setGreet] = useState("Today"), [picks, setPicks] = useState<string[]>([]);
  useEffect(() => { const h = new Date().getHours(); setHour(h); setGreet(h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening"); }, []);

  const G = goals.data ?? [], K_ = cards.data ?? [], LG = logs.data ?? [];
  const focus = K_.filter((c) => c.focus_on === today), focusOpen = focus.filter((c) => c.col !== "done");
  const candidates = K_.filter((c) => c.col !== "done" && c.focus_on !== today).sort((a, b) => RANK[a.col] - RANK[b.col]);
  const spentToday = M.expenses.some((e) => e.spent_on === today);
  const loading = goals.isLoading || cards.isLoading || H.loading || PE.loading;
  const { queue, setAside } = buildQueue({
    focusCount: focus.length, focusOpen, candidates: candidates.length, habitsOpen: H.build.filter((i) => i.state === "open").map((i) => i.h),
    peopleDue: PE.due.map((r) => r.p), moneyPending: M.hasBudget && !spentToday, shutdownPending: !saved, hour, skipped: aside.set,
  });
  const contactsToday = PE.ints.filter((i) => i.happened_on === today).length;
  const doneCount = focus.length - focusOpen.length + H.done + contactsToday + (spentToday ? 1 : 0) + (saved ? 1 : 0);
  const progress = dayProgress(doneCount, queue.length), cur = queue[0];

  const card = (it: FlowItem) => K_.find((c) => c.id === it.refId), habit = (it: FlowItem) => H.items.find((i) => i.h.id === it.refId), person = (it: FlowItem) => PE.rows.find((r) => r.p.id === it.refId);
  const label = (it: FlowItem) => it.kind === "pick" ? "Choose today's priorities" : it.kind === "priority" ? card(it)?.title ?? "Priority" : it.kind === "habit" ? habit(it)?.h.title ?? "Habit" : it.kind === "person" ? `Reach out to ${person(it)?.p.name ?? "someone"}` : it.kind === "money" ? "Log today's spending" : "Close the day";
  const SkipBtn = ({ id }: { id: string }) => <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={() => aside.add(id)}><SkipForward />Not now</Button>;
  const hoursToday = LG.filter((l) => l.logged_on === today).reduce((a, l) => a + Number(l.hours), 0);
  const statBits = [hoursToday ? `${hoursToday.toFixed(1)} h logged` : "", H.build.length ? `${H.done}/${H.build.length} habits` : "", contactsToday ? `${contactsToday} reached out` : ""].filter(Boolean);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center gap-4">
        <Ring value={progress}><span>{doneCount}</span><span className="text-muted-foreground">/{doneCount + queue.length}</span></Ring>
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-semibold tracking-tight">{greet}</h1>
          <p className="text-sm text-muted-foreground" suppressHydrationWarning>{new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })} · {loading ? "Getting ready…" : queue.length ? `${queue.length} thing${queue.length === 1 ? "" : "s"} left. Just the first one for now.` : "Nothing left."}</p>
        </div>
        <Button variant="outline" size="sm" onClick={onShowAll}><LayoutList />Show everything</Button>
      </div>

      {loading ? <Card><CardContent className="py-16 text-center text-sm text-muted-foreground">Getting your day ready…</CardContent></Card>
        : !cur ? <Celebration stats={statBits} />
        : (
          <Card key={cur.id} className="hero animate-rise">
            <div aria-hidden className="animate-drift pointer-events-none absolute -right-10 -top-10 size-48 rounded-full opacity-60 blur-3xl" style={{ background: "color-mix(in oklch, var(--primary) 30%, transparent)" }} />
            <CardContent className="relative space-y-6 py-8">
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary"><Sparkles className="size-3.5" />{cur.kind === "pick" ? "First, decide" : cur.kind === "priority" ? "Priority" : cur.kind === "habit" ? "Habit" : cur.kind === "person" ? "Keep in touch" : cur.kind === "money" ? "Money" : "Evening"}</p>

              {cur.kind === "pick" && (
                <>
                  <div><h2 className="text-3xl font-semibold tracking-tight">What would make today a success?</h2><p className="mt-2 text-muted-foreground">Choose up to three cards. You will do them one at a time.</p></div>
                  <ul className="flex flex-wrap gap-2">{candidates.slice(0, 10).map((c) => { const on = picks.includes(c.id); return (
                    <li key={c.id}><button aria-pressed={on} disabled={!on && picks.length >= 3} onClick={() => setPicks(on ? picks.filter((x) => x !== c.id) : [...picks, c.id])}
                      className={cn("flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm transition disabled:opacity-40", on ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:border-primary")}>{on && <Check className="size-3.5" />}{c.title}<span className="text-xs opacity-70">{c.est_hours}h</span></button></li>); })}</ul>
                  <div className="flex flex-wrap items-center gap-2"><Button size="lg" disabled={!picks.length} onClick={() => { picks.forEach((id) => K.update.mutate({ id, focus_on: today })); setPicks([]); }}>Pin {picks.length || ""} {picks.length === 1 ? "card" : "cards"}<ArrowRight /></Button><SkipBtn id="pick" /></div>
                </>
              )}

              {cur.kind === "priority" && (() => { const c = card(cur); if (!c) return null; const g = G.find((x) => x.id === c.goal_id), inFocus = T.timer?.cardId === c.id, left = Math.max(0, Number(c.est_hours) - loggedFor(LG, c.id)); return (
                <>
                  <div><h2 className="text-3xl font-semibold tracking-tight">{c.title}</h2>
                    <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-muted-foreground">{left.toFixed(1)} h left of {c.est_hours} h{g && <span>· {g.title}</span>}<AreaBadge area={effectiveArea(c, G)} /></p></div>
                  {inFocus ? (
                    <div className="space-y-3 rounded-xl border border-primary/40 bg-background/60 p-5 text-center">
                      <p className="text-xs font-semibold uppercase tracking-wider text-primary">In focus</p>
                      <p role="timer" className="text-6xl font-semibold tabular-nums tracking-tight">{fmtClock(T.left)}</p>
                      <div className="flex justify-center gap-2"><Button variant="outline" onClick={T.paused ? T.resume : T.pause}>{T.paused ? <Play /> : <Pause />}{T.paused ? "Resume" : "Pause"}</Button><Button onClick={() => T.stop(true)}><Square />Stop and log</Button></div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2">
                      <FocusButton card={c} large />
                      <Button size="lg" onClick={() => K.update.mutate({ id: c.id, col: "done", position: Date.now() })}><Check />Mark done</Button>
                      <Button variant="outline" onClick={() => L.insert.mutate({ card_id: c.id, hours: 0.5, logged_on: today })}><Clock />Log 30 min</Button>
                      <SkipBtn id={cur.id} />
                    </div>
                  )}
                </>); })()}

              {cur.kind === "habit" && (() => { const i = habit(cur); if (!i) return null; return (
                <>
                  <div><h2 className="text-3xl font-semibold tracking-tight">{i.h.title}</h2>
                    <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-muted-foreground">{i.h.cue && <span>{i.h.cue}</span>}<span className="flex items-center gap-1"><Flame className={cn("size-4", i.cur ? "text-warn" : "")} />{i.cur} {i.unit === "w" ? "week" : "day"} streak</span><AreaBadge area={i.h.area} /></p></div>
                  <div className="flex flex-wrap items-center gap-2"><Button size="lg" disabled={busy} onClick={() => toggle(i.h, today)}><Check />I did it</Button><SkipBtn id={cur.id} /></div>
                </>); })()}

              {cur.kind === "person" && (() => { const r = person(cur); if (!r) return null; return (
                <>
                  <div><h2 className="text-3xl font-semibold tracking-tight">Reach out to {r.p.name}</h2>
                    <p className="mt-2 text-muted-foreground">You last spoke {ago(r.sinceDays)}, and you aim to be in touch {cadenceLabel(r.p.cadence_days).toLowerCase()}.{r.p.note && <> Remember: {r.p.note}</>}</p></div>
                  <div className="space-y-2"><ReachButtons person={r.p} today={today} snooze /><SkipBtn id={cur.id} /></div>
                </>); })()}

              {cur.kind === "money" && (
                <>
                  <div><h2 className="text-3xl font-semibold tracking-tight">Log today's spending</h2><p className="mt-2 text-muted-foreground">You have {M.fmt(Math.max(0, M.stats.leftToday), true)} safe to spend today. Add anything you've spent, or move on if there's nothing.</p></div>
                  <ExpenseForm compact />
                  <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => aside.add("money")}>Nothing spent today</Button><SkipBtn id="money" /></div>
                </>
              )}

              {cur.kind === "shutdown" && (
                <>
                  <div><h2 className="text-3xl font-semibold tracking-tight">Close the day</h2><p className="mt-2 text-muted-foreground">Two short lines, then you're done.</p></div>
                  <form key={note?.id ?? "new"} className="space-y-3" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); save.mutate({ wins: String(f.get("w")).trim(), gratitude: String(f.get("g")).trim() }); }}>
                    <Field label="One win today"><Textarea name="w" defaultValue={note?.wins} placeholder="Even a small one" /></Field>
                    <Field label="Grateful for"><Textarea name="g" defaultValue={note?.gratitude} placeholder="A person, a moment, a thing" /></Field>
                    <div className="flex flex-wrap gap-2"><Button size="lg" disabled={save.isPending}><Moon />{save.isPending ? "Saving…" : "Save and finish"}</Button><SkipBtn id="shutdown" /></div>
                  </form>
                </>
              )}
            </CardContent>
          </Card>
        )}

      {!loading && queue.length > 1 && (
        <div aria-label="Up next" className="px-1">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Then</p>
          <ol className="space-y-1.5">{queue.slice(1, 4).map((it, n) => <li key={it.id} className="truncate text-sm text-muted-foreground" style={{ opacity: 0.85 - n * 0.2 }}>{n + 1}. {label(it)}</li>)}{queue.length > 4 && <li className="text-xs text-muted-foreground/70">and {queue.length - 4} more</li>}</ol>
        </div>
      )}

      {setAside.length > 0 && (
        <details className="rounded-lg border bg-card text-sm">
          <summary className="cursor-pointer list-none px-4 py-2.5 text-muted-foreground hover:text-foreground">Set aside for today ({setAside.length})</summary>
          <ul className="divide-y border-t">{setAside.map((it) => <li key={it.id} className="flex items-center gap-2 px-4 py-2"><span className="min-w-0 flex-1 truncate">{label(it)}</span><Button size="sm" variant="ghost" onClick={() => aside.remove(it.id)}><Undo2 />Bring back</Button></li>)}</ul>
        </details>
      )}
    </div>
  );
}
