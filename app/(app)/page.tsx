"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Clock, Crosshair, Flame, Moon, Plus, ShieldCheck, Sparkles, Wallet, X } from "lucide-react";
import { FocusFlow } from "@/components/focus-flow";
import { AreaBadge } from "@/components/area-badge";
import { BalanceBars } from "@/components/balance";
import { ReachButtons } from "@/components/reach-buttons";
import { FocusButton } from "@/components/focus-button";
import { ExpenseForm } from "@/components/expense-form";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Select, Textarea } from "@/components/ui/input";
import { effectiveArea, useAreaScores } from "@/lib/areas";
import { plannedHours, useCapacity } from "@/lib/capacity";
import { loggedFor, useRows, useWrite, type Card as C, type Goal, type Log } from "@/lib/data";
import { pep, useHabits, useToggleLog } from "@/lib/habits";
import { nextDue, useMoney } from "@/lib/money";
import { cadenceLabel, ago, usePeople } from "@/lib/people";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

type Note = { id: string; day: string; wins: string; gratitude: string };
const MAX = 3;
const RANK: Record<string, number> = { doing: 0, week: 1, backlog: 2, done: 3 };

function Overview({ onFocus }: { onFocus: () => void }) {
  const goals = useRows<Goal>("goals", "created_at"), cards = useRows<C>("cards", "position"), logs = useRows<Log>("time_logs", "logged_on"), notes = useRows<Note>("daily_notes", "day");
  const K = useWrite("cards"), L = useWrite("time_logs");
  const H = useHabits(), { toggle, busy, error: toggleErr } = useToggleLog(H.logs), A = useAreaScores(14), M = useMoney(), cap = useCapacity(), PE = usePeople();
  const qc = useQueryClient();
  const [greet, setGreet] = useState("Today"), [pick, setPick] = useState("");
  useEffect(() => { const h = new Date().getHours(); setGreet(h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening"); }, []);

  const today = H.today, G = goals.data ?? [], K_ = cards.data ?? [], LG = logs.data ?? [];
  const note = (notes.data ?? []).find((n) => n.day === today);
  const save = useMutation({
    mutationFn: async (v: { wins: string; gratitude: string }) => {
      const { error } = await createClient().from("daily_notes").upsert({ day: today, ...v }, { onConflict: "user_id,day" });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["daily_notes"] }),
  });

  const focus = K_.filter((c) => c.focus_on === today);
  const candidates = K_.filter((c) => c.col !== "done" && c.focus_on !== today).sort((a, b) => RANK[a.col] - RANK[b.col]);
  const hoursToday = LG.filter((l) => l.logged_on === today).reduce((a, l) => a + Number(l.hours), 0);
  const sessions = LG.filter((l) => l.logged_on === today && l.source === "timer").length;
  const planned = plannedHours(focus.filter((c) => c.col !== "done"), LG);
  const loading = goals.isLoading || cards.isLoading || H.loading || A.loading;
  const failure = [goals, cards, logs, notes].find((q) => q.error)?.error ?? H.error ?? K.update.error ?? L.insert.error ?? toggleErr ?? save.error;

  const open = focus.find((c) => c.col !== "done"), openHabit = H.build.find((i) => i.state === "open");
  const next: { title: string; detail: string; cta?: { href: string; label: string } } | null = loading ? null
    : !K_.length && !H.items.length ? { title: "Set up your system", detail: "Add a goal, a few cards and one habit. Two minutes now makes every day easier.", cta: { href: "/board", label: "Open the board" } }
    : !focus.length && candidates.length ? { title: "Choose your top 3 for today", detail: "Pin up to three cards you will finish today. Fewer, clearer priorities beat a long list." }
    : open ? { title: `Start with “${open.title}”`, detail: `${Math.max(0, Number(open.est_hours) - loggedFor(LG, open.id)).toFixed(1)} h left. Work one focused 25-minute block, then log it.` }
    : openHabit ? { title: `Check off “${openHabit.h.title}”`, detail: openHabit.h.cue ? `Your cue: ${openHabit.h.cue}.` : "Small habits done daily compound.", cta: { href: "/habits", label: "Open habits" } }
    : PE.due.length ? { title: `Reach out to ${PE.due[0].p.name}`, detail: `You last connected ${ago(PE.due[0].sinceDays)}, and you aim to be in touch ${cadenceLabel(PE.due[0].p.cadence_days).toLowerCase()}. A short message is enough.`, cta: { href: "/people", label: "Open people" } }
    : A.total === 0 && A.untagged > 0 ? { title: "Tag your work with life areas", detail: `${A.untagged} items have no area. Tagging them shows whether your week is balanced.`, cta: { href: "/board", label: "Open the board" } }
    : A.neglected.length && A.total > 0 ? { title: `Nothing in ${A.neglected[0].label} for ${A.days} days`, detail: "Add one small goal, habit or card there. Balance is built in small steps." }
    : { title: "Day complete", detail: "Write your shutdown note below, then rest. Rest is part of the plan." };

  const done = focus.filter((c) => c.col === "done").length;
  const goalOf = (c: C) => G.find((g) => g.id === c.goal_id);

  return (
    <div className="space-y-8">
      <PageHeader title={greet} subtitle={<span suppressHydrationWarning>{new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })} · {pep(H.done, H.build.length, H.bestStreak)}</span>} ><Button size="sm" onClick={onFocus}><Crosshair />One thing at a time</Button></PageHeader>
      {failure && <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">Something went wrong: {failure.message}. If a table or column is missing, run supabase/phase1.sql in the Supabase SQL editor.</p>}

      {next && (
        <Card className="border-primary/30 bg-primary/5">
          <CardContent className="flex flex-wrap items-center gap-4">
            <Sparkles className="size-5 shrink-0 text-primary" />
            <div className="min-w-0 flex-1 basis-60"><p className="text-xs font-semibold uppercase tracking-wider text-primary">Next best action</p><p className="font-medium">{next.title}</p><p className="text-sm text-muted-foreground">{next.detail}</p></div>
            {next.cta && <Button asChild size="sm"><Link href={next.cta.href}>{next.cta.label}<ArrowRight /></Link></Button>}
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader><CardTitle>Top {MAX} for today</CardTitle><span className="text-xs text-muted-foreground">{done}/{focus.length || MAX} done · {planned.toFixed(1)} of {cap.daily} h left to plan</span></CardHeader>
            {planned > cap.daily && <p role="status" className="mx-5 mt-3 border-l-2 border-warn/60 pl-3 text-sm">Your priorities need {planned.toFixed(1)} h, but your daily capacity is {cap.daily} h. Drop one or shrink the scope.</p>}
            <ul className="divide-y pt-2">
              {focus.map((c) => {
                const g = goalOf(c), isDone = c.col === "done";
                return (
                  <li key={c.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                    <button aria-label={`${isDone ? "Reopen" : "Complete"} ${c.title}`} aria-pressed={isDone} onClick={() => K.update.mutate({ id: c.id, col: isDone ? "week" : "done", position: Date.now() })}
                      className={cn("grid size-7 shrink-0 place-items-center rounded-full border-2 transition", isDone ? "border-primary bg-primary text-primary-foreground" : "hover:border-primary")}>{isDone && <span className="text-xs">✓</span>}</button>
                    <div className="min-w-0 flex-1 basis-40">
                      <div className={cn("truncate text-sm font-medium", isDone && "text-muted-foreground line-through")}>{c.title}</div>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">{loggedFor(LG, c.id).toFixed(1)}/{c.est_hours} h{g && <span className="truncate">· {g.title}</span>}<AreaBadge area={effectiveArea(c, G)} /></div>
                    </div>
                    <span className="ml-auto flex items-center gap-1">
                      <Button size="sm" variant="outline" onClick={() => L.insert.mutate({ card_id: c.id, hours: 0.5, logged_on: today })}><Clock />30 min</Button>
                      {!isDone && <FocusButton card={c} />}
                      <Button size="icon" variant="ghost" aria-label={`Remove ${c.title} from today`} onClick={() => K.update.mutate({ id: c.id, focus_on: null })}><X /></Button>
                    </span>
                  </li>
                );
              })}
              {!focus.length && <li className="px-5 py-6 text-center text-sm text-muted-foreground">No priorities yet. Pick the few things that would make today a success.</li>}
            </ul>
            <div className="flex flex-wrap items-center gap-2 border-t px-5 py-3">
              {candidates.length ? (
                <>
                  <Select aria-label="Pick a card for today" value={pick} onChange={(e) => setPick(e.target.value)} className="min-w-0 flex-1 basis-48" disabled={focus.length >= MAX}>
                    <option value="">{focus.length >= MAX ? `${MAX} is plenty. Finish one first.` : "Add a card to today…"}</option>
                    {candidates.map((c) => <option key={c.id} value={c.id}>{c.title} ({c.col === "week" ? "this week" : c.col})</option>)}
                  </Select>
                  <Button size="sm" disabled={!pick || focus.length >= MAX} onClick={() => { K.update.mutate({ id: pick, focus_on: today }); setPick(""); }}><Plus />Add</Button>
                </>
              ) : <p className="text-sm text-muted-foreground">No open cards. <Link href="/board" className="text-primary underline-offset-2 hover:underline">Add one on the Board</Link>.</p>}
            </div>
          </Card>

          <Card>
            <CardHeader><CardTitle>Keep in touch</CardTitle><Link href="/people" className="text-xs text-primary hover:underline">Open people</Link></CardHeader>
            <ul className="divide-y pt-2">
              {PE.due.slice(0, 3).map((r) => (
                <li key={r.p.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-5 py-3">
                  <div className="min-w-0 flex-1 basis-40"><div className="truncate text-sm font-medium">{r.p.name}</div><div className={cn("text-xs", r.status === "overdue" ? "text-destructive" : "text-warn")}>{r.status === "today" ? "Due today" : `Overdue by ${-r.daysUntil} day${r.daysUntil === -1 ? "" : "s"}`} · last spoke {ago(r.sinceDays)}</div></div>
                  <ReachButtons person={r.p} today={today} compact />
                </li>
              ))}
              {PE.birthdays.filter((b) => b.inDays <= 7).map((b) => <li key={b.p.id} className="px-5 py-3 text-sm"><span className="font-medium">{b.p.name}</span>'s birthday {b.inDays === 0 ? "is today" : b.inDays === 1 ? "is tomorrow" : `is in ${b.inDays} days`}</li>)}
              {PE.due.length > 3 && <li className="px-5 py-2 text-xs text-muted-foreground">and {PE.due.length - 3} more waiting</li>}
              {!PE.due.length && !PE.birthdays.some((b) => b.inDays <= 7) && <li className="px-5 py-5 text-center text-sm text-muted-foreground">{PE.error ? "People isn't set up yet: run supabase/phase4.sql." : PE.people.length ? "You're caught up with everyone." : <>Nobody added yet. <Link href="/people" className="text-primary hover:underline">Add the people you want to stay close to</Link>.</>}</li>}
            </ul>
          </Card>

          <Card>
            <CardHeader><CardTitle>Habits today</CardTitle><Link href="/habits" className="text-xs text-primary hover:underline">Open habits</Link></CardHeader>
            <ul className="divide-y pt-2">
              {H.build.map(({ h, state, cur, unit }) => (
                <li key={h.id} className="flex items-center gap-3 px-5 py-3">
                  <button aria-label={`${state === "done" ? "Undo" : "Complete"} ${h.title}`} aria-pressed={state === "done"} disabled={busy} onClick={() => toggle(h, today)}
                    className={cn("grid size-7 shrink-0 place-items-center rounded-full border-2 transition", state === "done" ? "border-primary bg-primary text-primary-foreground" : "hover:border-primary")}>{state === "done" && <span className="text-xs">✓</span>}</button>
                  <span className={cn("min-w-0 flex-1 truncate text-sm font-medium", state === "done" && "text-muted-foreground line-through")}>{h.title}</span>
                  <AreaBadge area={h.area} />
                  <span className="flex items-center gap-1 text-sm font-semibold"><Flame className={cn("size-4", cur ? "text-warn" : "text-muted-foreground")} />{cur}<span className="text-xs font-normal text-muted-foreground">{unit === "w" ? "wk" : "d"}</span></span>
                </li>
              ))}
              {H.quit.map(({ h, cur }) => (
                <li key={h.id} className="flex items-center gap-3 px-5 py-3">
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-ok/15 text-ok"><ShieldCheck className="size-4" /></span>
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">{h.title}</span>
                  <span className="text-xs text-muted-foreground">{cur} days clean</span>
                </li>
              ))}
              {!H.items.length && <li className="px-5 py-6 text-center text-sm text-muted-foreground">No habits yet. <Link href="/habits" className="text-primary hover:underline">Start with one small habit</Link>.</li>}
            </ul>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><Wallet className="size-4 text-primary" />Money today</CardTitle><Link href="/money" className="text-xs text-primary hover:underline">Open money</Link></CardHeader>
            <CardContent className="space-y-3">
              {!M.hasBudget ? (
                M.loading ? null : M.error ? <p className="text-sm text-destructive">Money isn't set up yet: run supabase/phase3.sql in the Supabase SQL editor.</p> : <p className="text-sm text-muted-foreground">Set a monthly budget to see what is safe to spend today. <Link href="/money" className="text-primary hover:underline">Set it up</Link>.</p>
              ) : (
                <>
                  <div><p className={cn("text-3xl font-semibold tracking-tight", (M.stats.leftToday < 0 || M.stats.overBudget) && "text-destructive")}>{M.fmt(Math.max(0, M.stats.leftToday), true)}</p>
                    <p className="text-xs text-muted-foreground">{M.stats.overBudget ? "Over budget this month. Pause non-essentials." : M.stats.leftToday < 0 ? `Over today's allowance by ${M.fmt(-M.stats.leftToday, true)}` : `left today, of ${M.fmt(M.stats.safeToday, true)} · ${M.stats.daysLeft} days left`}</p></div>
                  {M.bills.map((b) => ({ b, ...nextDue(b.due_day, M.today) })).filter((x) => x.inDays <= 3).map(({ b, inDays }) => <p key={b.id} className="border-l-2 border-warn/60 pl-3 text-xs">{b.title} ({M.fmt(Number(b.amount))}) is due {inDays === 0 ? "today" : inDays === 1 ? "tomorrow" : `in ${inDays} days`}.</p>)}
                  <ExpenseForm compact />
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><Moon className="size-4 text-primary" />Evening shutdown</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <p className="text-xs text-muted-foreground">Today: {hoursToday.toFixed(1)} h logged{sessions ? ` (${sessions} focus session${sessions === 1 ? "" : "s"})` : ""} · {H.done}/{H.build.length} habits · {done}/{focus.length} priorities</p>
              <form key={note?.id ?? "new"} className="space-y-3" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); save.mutate({ wins: String(f.get("w")).trim(), gratitude: String(f.get("g")).trim() }); }}>
                <Field label="One win today"><Textarea name="w" defaultValue={note?.wins} placeholder="Even a small one" /></Field>
                <Field label="Grateful for"><Textarea name="g" defaultValue={note?.gratitude} placeholder="A person, a moment, a thing" /></Field>
                <Button className="w-full" disabled={save.isPending}>{save.isPending ? "Saving…" : save.isSuccess ? "Saved ✓" : "Save shutdown note"}</Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Balance, last {A.days} days</CardTitle><Link href="/dashboard" className="text-xs text-primary hover:underline">Details</Link></CardHeader>
            <CardContent>
              {A.total === 0 ? <p className="text-sm text-muted-foreground">Tag goals, cards and habits with a life area to see where your time goes.</p> : <BalanceBars areas={A.areas} />}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

const VIEW_KEY = "steady.todayView";

/** Today opens on a single focus. Switch to the full overview any time; the choice is remembered on this device. */
export default function Today() {
  const [view, setView] = useState<"focus" | "all" | null>(null);
  useEffect(() => { try { setView(localStorage.getItem(VIEW_KEY) === "all" ? "all" : "focus"); } catch { setView("focus"); } }, []);
  const go = (v: "focus" | "all") => { setView(v); try { localStorage.setItem(VIEW_KEY, v); } catch { /* ignore */ } };
  if (!view) return <div className="h-64" aria-hidden />;
  return view === "focus" ? <FocusFlow onShowAll={() => go("all")} /> : <Overview onFocus={() => go("focus")} />;
}
