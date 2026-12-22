"use client";
import { useState } from "react";
import Link from "next/link";
import { CalendarCheck, CircleAlert, CircleCheck, Sparkles, Timer, TriangleAlert, Users, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ChartCard, Columns, Delta, Legend, LineChart, RankedBars, SegmentedBar, Sparkline, StatTile, type Series } from "@/components/charts";
import { Heatmap, LEVEL_CLS, type Level } from "@/components/heatmap";
import { PageHeader } from "@/components/page-header";
import { Tabs } from "@/components/tabs";
import { analyze, change, CHART_AREAS, RANGES, SERIES, type RangeId } from "@/lib/analytics";
import { areaInfo, areaInk, areaVar } from "@/lib/areas";
import { useCapacity } from "@/lib/capacity";
import { nudges, stats, useRows, type Card as C, type Goal, type Log } from "@/lib/data";
import { dayScore, useHabits } from "@/lib/habits";
import { CATS, fmtMoney, type Expense, type Settings } from "@/lib/money-calc";
import { KINDS, type Interaction } from "@/lib/people-calc";
import { cn } from "@/lib/utils";

const fmtH = (h: number) => `${h >= 100 ? Math.round(h).toLocaleString("en-US") : +h.toFixed(1)} h`;
const tickH = (h: number) => `${+h.toFixed(1)}`;
const fmtPct = (r: number) => `${Math.round(r * 100)}%`;
const signedPct = (r: number) => `${r > 0 ? "+" : "−"}${Math.abs(Math.round(r * 100))}%`;
const count = (n: number) => Math.round(n).toLocaleString("en-US");
const fmtDay = (d: string) => new Date(d + "T00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" });
const SERIES_LABEL = (k: string) => (k === "none" ? "No area" : areaInfo(k as never).label);
const STATUS = {
  ok: { icon: CircleCheck, cls: "text-ok", fill: "var(--ok)" },
  warn: { icon: TriangleAlert, cls: "text-warn", fill: "var(--warn)" },
  bad: { icon: CircleAlert, cls: "text-destructive", fill: "var(--destructive)" },
};

export default function Dashboard() {
  const [rangeId, setRangeId] = useState<RangeId>("12w");
  const range = RANGES.find((r) => r.id === rangeId)!;
  const goals = useRows<Goal>("goals", "created_at"), cards = useRows<C>("cards", "position"), logs = useRows<Log>("time_logs", "logged_on");
  const expenses = useRows<Expense>("expenses", "spent_on"), interactions = useRows<Interaction>("interactions", "happened_on"), settings = useRows<Settings>("money_settings", "user_id");
  const H = useHabits(), cap = useCapacity();
  const G = goals.data ?? [], K = cards.data ?? [], L = logs.data ?? [];
  const currency = settings.data?.[0]?.currency ?? "USD", money = (n: number) => fmtMoney(n, currency, true);
  const moneyTick = (n: number) => new Intl.NumberFormat("en-US", { style: "currency", currency, currencyDisplay: "narrowSymbol", notation: "compact", maximumFractionDigits: 1 }).format(n);
  const A = analyze({
    today: H.today, weeks: range.weeks, goals: G, cards: K, logs: L, habits: H.items.map((i) => i.h), habitLogs: H.logs,
    expenses: expenses.data ?? [], interactions: interactions.data ?? [], monthlyBudget: Number(settings.data?.[0]?.monthly_budget ?? 0),
  });
  const period = `previous ${range.label}`, per = A.monthly ? "month" : "week";
  // Change in percentage points, rounded first so a change too small to show reads as "no change".
  const habitPts = A.habitTotal !== null && A.habitPrev !== null ? Math.round((A.habitTotal - A.habitPrev) * 100) : null;
  const streaks = [...H.items].sort((a, b) => b.cur / Math.max(1, b.best) - a.cur / Math.max(1, a.best) || b.cur - a.cur);
  const unit = (n: number, u: "d" | "w") => `${n} ${u === "d" ? (n === 1 ? "day" : "days") : n === 1 ? "week" : "weeks"}`;
  const loading = goals.isLoading || cards.isLoading || logs.isLoading || H.loading;

  // ---- Series and rows for the charts
  const areaSeries: Series[] = SERIES.map((k) => ({ key: k, label: SERIES_LABEL(k), color: areaVar(k as never) }));
  const effortData = A.buckets.map((b, i) => ({ label: b.label, long: b.long, values: A.effort[i] }));
  const showNone = A.share[SERIES.length - 1] > 0, legendSeries = areaSeries.filter((s, k) => k < CHART_AREAS.length || showNone);
  const activeGoals = G.filter((g) => g.end_date >= A.start).map((g) => ({ g, s: stats(g, K, L) }));
  const tips = nudges(G, K, L, cap.weekly);
  const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"], weekdayLong = ["Mondays", "Tuesdays", "Wednesdays", "Thursdays", "Fridays", "Saturdays", "Sundays"];
  const catLabel = (id: string) => CATS.find((c) => c.id === id)?.label ?? "Other";
  const kindLabel = (id: string) => KINDS.find((k) => k.id === id)?.label ?? "Other";
  const bucketRows = <T,>(f: (i: number) => T[]) => A.buckets.map((b, i) => [b.long, ...f(i)] as (string | number)[]);
  const nothing = !loading && !L.length && !H.items.length && !(expenses.data ?? []).length && !(interactions.data ?? []).length;

  function cell(day: string): { level: Level; tip: string } {
    const { ok, total } = dayScore(H.items, day, H.today);
    if (!total) return { level: "none", tip: `${fmtDay(day)}: no habits due` };
    const r = ok / total, tip = `${fmtDay(day)}: ${ok} of ${total} habits kept`;
    return { level: r === 0 ? "miss" : r < 0.5 ? "low" : r < 1 ? "mid" : "full", tip };
  }

  if (nothing) return (
    <div className="space-y-6">
      <PageHeader title="Dashboard" subtitle="Your analytics, once there is something to measure." />
      <Card><CardContent className="space-y-3 py-10 text-center">
        <h2 className="text-lg font-semibold">Nothing to chart yet</h2>
        <p className="text-sm text-muted-foreground">Log time on a card, check off a habit, record spending or note a call. Charts fill in as you go.</p>
        <div className="flex justify-center gap-2"><Button asChild><Link href="/board">Open the board</Link></Button><Button asChild variant="outline"><Link href="/habits">Add a habit</Link></Button></div>
      </CardContent></Card>
    </div>
  );

  return (
    <div className={cn("space-y-6 transition-opacity", loading && "opacity-60")}>
      <PageHeader title="Dashboard" subtitle={<>Everything you track, charted for the last {range.label}{A.monthly ? ", by month" : ", by week"}.</>} />
      {/* One filter row: the period scopes every figure and chart below. */}
      <Tabs label="Period" tabs={[...RANGES]} value={rangeId} onChange={(id) => setRangeId(id as RangeId)} />

      {/* ---- Headline figures */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="hero sm:col-span-2 lg:row-span-2"><CardContent className="flex h-full flex-col gap-2 py-6">
          <p className="text-sm text-muted-foreground">Effort logged</p>
          <p className="text-5xl font-semibold tracking-tight">{fmtH(A.hours)}</p>
          <Delta value={change(A.hours, A.prevHours)} label={signedPct(change(A.hours, A.prevHours) ?? 0)} period={period} />
          <p className="text-xs text-muted-foreground">About {fmtH(A.hours / Math.max(1, A.buckets.length))} per {per} · capacity {cap.weekly} h a week</p>
          <div className="mt-auto pt-4"><Sparkline values={A.hoursBy} height={64} /></div>
        </CardContent></Card>
        <StatTile icon={CalendarCheck} label="Habits kept" value={A.habitTotal === null ? "—" : fmtPct(A.habitTotal)} spark={A.habitRate}
          delta={<Delta value={habitPts} label={`${(habitPts ?? 0) > 0 ? "+" : "−"}${Math.abs(habitPts ?? 0)} pts`} period={period} />} />
        <StatTile icon={Timer} label="Focus sessions" value={fmtH(A.focusTotal)} spark={A.focus}
          delta={<Delta value={change(A.focusTotal, A.prevFocus)} label={signedPct(change(A.focusTotal, A.prevFocus) ?? 0)} period={period} />} />
        <StatTile icon={Users} label="Times you reached out" value={count(A.reached)} spark={A.reach}
          delta={<Delta value={change(A.reached, A.prevReached)} label={signedPct(change(A.reached, A.prevReached) ?? 0)} period={period} />} />
        <StatTile icon={Wallet} label="Spent" value={money(A.spent)} spark={A.spend}
          delta={<Delta value={change(A.spent, A.prevSpent)} label={signedPct(change(A.spent, A.prevSpent) ?? 0)} period={period} upIsGood={false} />} />
      </div>

      {/* ---- Effort */}
      <div className="grid gap-4 lg:grid-cols-3">
        <ChartCard className="lg:col-span-2" title="Effort by life area" subtitle={`Hours logged per ${per}, stacked by area`}
          legend={<Legend items={legendSeries.map((s) => ({ label: s.label, color: s.color }))} />}
          table={{ columns: ["Period", ...legendSeries.map((s) => s.label), "Total"], rows: bucketRows((i) => [...legendSeries.map((s) => +A.effort[i][SERIES.indexOf(s.key as never)].toFixed(1)), +A.hoursBy[i].toFixed(1)]) }}>
          {A.hours > 0 ? <Columns data={effortData} series={areaSeries} format={fmtH} tick={tickH} reference={A.monthly ? undefined : { value: cap.weekly, label: "Capacity" }} ariaLabel={`Hours logged per ${per} by life area`} />
            : <Empty>No time logged in the last {range.label}.</Empty>}
        </ChartCard>
        <ChartCard title="Where your effort went" subtitle={`Share of ${fmtH(A.hours)} by life area`}
          table={{ columns: ["Area", "Hours", "Share"], rows: SERIES.map((k, j) => [SERIES_LABEL(k), +A.share[j].toFixed(1), A.hours ? fmtPct(A.share[j] / A.hours) : "0%"]).filter((r) => Number(r[1]) > 0) }}>
          {A.hours > 0 ? (
            <div className="space-y-5">
              <SegmentedBar format={fmtH} parts={SERIES.map((k, j) => ({ key: k, label: SERIES_LABEL(k), value: A.share[j], color: areaVar(k as never), ink: areaInk(k as never) }))} />
              <RankedBars items={SERIES.map((k, j) => ({ key: k, label: SERIES_LABEL(k), value: A.share[j], display: fmtH(A.share[j]), swatch: areaVar(k as never) })).filter((i) => i.value > 0).sort((a, b) => b.value - a.value)} color="var(--muted-foreground)" />
            </div>
          ) : <Empty>Log time on cards tagged with a life area.</Empty>}
        </ChartCard>
      </div>

      {/* ---- Goals and rhythm */}
      <div className="grid gap-4 lg:grid-cols-3">
        <ChartCard className="lg:col-span-2" title="Goals: progress against time" subtitle="Bar: effort done. Marker: where an even pace would put you today."
          table={{ columns: ["Goal", "Done", "Even pace", "Hours", "Status"], rows: activeGoals.map(({ g, s }) => [g.title, fmtPct(s.progress), fmtPct(s.elapsed), `${+s.effort.toFixed(1)} / ${g.target_hours}`, s.status.label]) }}>
          {activeGoals.length ? (
            <div className="space-y-4">
              <ul className="space-y-4">
                {activeGoals.map(({ g, s }) => {
                  const st = s.status.label === "Behind" ? STATUS.bad : s.status.label === "Slipping" ? STATUS.warn : STATUS.ok;
                  return (
                    <li key={g.id} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-3 text-sm">
                        <span className="flex min-w-0 items-center gap-2">{g.area && <span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: areaVar(g.area) }} />}<span className="truncate font-medium">{g.title}</span></span>
                        <span className="flex shrink-0 items-center gap-1 text-xs"><st.icon className={cn("size-3.5", st.cls)} />{s.status.label}<span className="ml-2 font-semibold">{fmtPct(s.progress)}</span></span>
                      </div>
                      <div className="relative h-2.5 rounded-full" style={{ background: `color-mix(in oklch, ${st.fill} 18%, transparent)` }} title={`${fmtPct(s.progress)} done; an even pace would be ${fmtPct(s.elapsed)}`}>
                        <div className="h-full rounded-full transition-all duration-500" style={{ width: `${s.progress * 100}%`, background: st.fill }} />
                        <div className="absolute -top-1 h-4.5 w-0.5 rounded-full bg-foreground/80" style={{ left: `calc(${s.elapsed * 100}% - 1px)` }} />
                      </div>
                      <p className="text-xs text-muted-foreground">{+s.effort.toFixed(1)} of {g.target_hours} h · due {fmtDay(g.end_date)}{s.progress < 1 ? ` · needs ${s.perWeek.toFixed(1)} h a week` : ""}</p>
                    </li>
                  );
                })}
              </ul>
              {tips.length > 0 && (
                <ul className="space-y-1.5 border-t pt-3 text-xs">
                  {tips.map((t) => <li key={t} className="flex gap-2"><TriangleAlert className="mt-0.5 size-3.5 shrink-0 text-warn" />{t}</li>)}
                </ul>
              )}
            </div>
          ) : <Empty>No goals open in this period. <Link href="/goals" className="text-primary hover:underline">Set one</Link>.</Empty>}
        </ChartCard>
        <ChartCard title="Your working week" subtitle="Average hours logged on each weekday"
          table={{ columns: ["Weekday", "Average hours"], rows: weekdayLong.map((d, i) => [d, +A.weekday[i].toFixed(2)]) }}>
          {A.hours > 0 ? <Columns data={weekdays.map((d, i) => ({ label: d, long: weekdayLong[i], values: [A.weekday[i]] }))} series={[{ key: "h", label: "Average", color: "var(--primary)" }]}
            format={fmtH} tick={tickH} reference={{ value: cap.daily, label: "Daily capacity" }} ariaLabel="Average hours logged on each weekday" />
            : <Empty>No time logged yet.</Empty>}
        </ChartCard>
      </div>

      {/* ---- Habits */}
      <div className="grid gap-4 lg:grid-cols-3">
        <ChartCard className="lg:col-span-2" title="Habit consistency" subtitle={`Share of planned check-ins kept, per ${per}`}
          table={{ columns: ["Period", "Kept"], rows: bucketRows((i) => [A.habitRate[i] === null ? "—" : fmtPct(A.habitRate[i]!)]) }}>
          {A.habitTotal !== null ? <LineChart data={A.buckets.map((b, i) => ({ label: b.label, long: b.long, value: A.habitRate[i] }))} max={1} format={fmtPct} name="Kept" ariaLabel={`Share of habit check-ins kept per ${per}`} />
            : <Empty>{A.hasHabits ? "No habits were running in this period." : <>No habits yet. <Link href="/habits" className="text-primary hover:underline">Start one</Link>.</>}</Empty>}
        </ChartCard>
        <ChartCard title="By habit" subtitle="Check-ins kept, or days clean for habits you're quitting"
          table={{ columns: ["Habit", "Kept", "Detail"], rows: A.perHabit.map((h) => [h.title, fmtPct(h.rate ?? 0), h.detail]) }}>
          {A.perHabit.length ? <RankedBars items={A.perHabit.map((h) => ({ key: h.id, label: h.title, value: h.rate ?? 0, display: fmtPct(h.rate ?? 0), detail: h.detail }))} max={1} />
            : <Empty>No habits running in this period.</Empty>}
        </ChartCard>
      </div>
      {H.items.length > 0 && (
        <div className="grid gap-4 lg:grid-cols-3">
          <ChartCard className="lg:col-span-2" title="Habit calendar" subtitle="Each day: how many of that day's habits you kept"
            legend={<div className="flex items-center gap-1.5 text-xs text-muted-foreground">None{(["miss", "low", "mid", "full"] as Level[]).map((l) => <span key={l} className={cn("size-3 rounded-[3px]", LEVEL_CLS[l])} />)}All</div>}>
            <Heatmap weeks={range.weeks} today={H.today} cell={cell} />
          </ChartCard>
          <ChartCard title="Streaks" subtitle="Your current run against your best, as of today"
            table={{ columns: ["Habit", "Current", "Best"], rows: streaks.map((i) => [i.h.title, unit(i.cur, i.unit), unit(i.best, i.unit)]) }}>
            <ul className="space-y-3.5">
              {streaks.map((i) => (
                <li key={i.h.id} className="space-y-1" title={`${i.h.title}: ${unit(i.cur, i.unit)} now, best ${unit(i.best, i.unit)}`}>
                  <div className="flex items-baseline justify-between gap-3 text-sm"><span className="truncate">{i.h.title}</span><span className="shrink-0 text-xs"><span className="font-semibold">{unit(i.cur, i.unit)}</span><span className="text-muted-foreground"> / best {i.best}</span></span></div>
                  <div className="h-2 rounded-full bg-primary/15"><div className="h-full rounded-full bg-primary transition-all duration-500" style={{ width: `${i.best ? (i.cur / i.best) * 100 : 0}%` }} /></div>
                </li>
              ))}
            </ul>
          </ChartCard>
        </div>
      )}

      {/* ---- Money and people */}
      <div className="grid gap-4 lg:grid-cols-3">
        <ChartCard className="lg:col-span-2" title="Spending" subtitle={`Spent per ${per}${A.budgetPerBucket ? `, against your budget for a ${per}` : ""}`}
          table={{ columns: ["Period", "Spent"], rows: bucketRows((i) => [money(A.spend[i])]) }}>
          {A.spent > 0 ? <Columns data={A.buckets.map((b, i) => ({ label: b.label, long: b.long, values: [A.spend[i]] }))} series={[{ key: "s", label: "Spent", color: "var(--primary)" }]}
            format={money} tick={moneyTick} reference={A.budgetPerBucket ? { value: A.budgetPerBucket, label: "Budget" } : undefined} ariaLabel={`Money spent per ${per}`} />
            : <Empty>No spending recorded in this period. <Link href="/money" className="text-primary hover:underline">Log some</Link>.</Empty>}
        </ChartCard>
        <ChartCard title="Spending by category" subtitle={`Of ${money(A.spent)}`}
          table={{ columns: ["Category", "Spent", "Share"], rows: A.byCat.map(([c, v]) => [catLabel(c), money(v), fmtPct(v / A.spent)]) }}>
          {A.byCat.length ? <RankedBars items={A.byCat.map(([c, v]) => ({ key: c, label: catLabel(c), value: v, display: money(v), detail: fmtPct(v / A.spent) }))} />
            : <Empty>Nothing spent in this period.</Empty>}
        </ChartCard>
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <ChartCard className="lg:col-span-2" title="Staying in touch" subtitle={`Times you reached out per ${per}`}
          table={{ columns: ["Period", "Reached out"], rows: bucketRows((i) => [A.reach[i]]) }}>
          {A.reached > 0 ? <Columns data={A.buckets.map((b, i) => ({ label: b.label, long: b.long, values: [A.reach[i]] }))} series={[{ key: "r", label: "Reached out", color: "var(--primary)" }]}
            format={count} ariaLabel={`Times you reached out per ${per}`} />
            : <Empty>No calls, messages or meetups logged in this period. <Link href="/people" className="text-primary hover:underline">Open People</Link>.</Empty>}
        </ChartCard>
        <ChartCard title="How you connect" subtitle={`${count(A.reached)} contacts by kind`}
          table={{ columns: ["Kind", "Times"], rows: A.byKind.map(([k, v]) => [kindLabel(k), v]) }}>
          {A.byKind.length ? <RankedBars items={A.byKind.map(([k, v]) => ({ key: k, label: kindLabel(k), value: v, display: count(v) }))} />
            : <Empty>Nothing logged in this period.</Empty>}
        </ChartCard>
      </div>

      <WeeklyReview goals={G} cards={K} logs={L} />
    </div>
  );
}

const Empty = ({ children }: { children: React.ReactNode }) => <p className="grid min-h-40 place-items-center px-4 text-center text-sm text-muted-foreground">{children}</p>;

/** Claude's short written check-in on your goals. */
function WeeklyReview({ goals, cards, logs }: { goals: Goal[]; cards: C[]; logs: Log[] }) {
  const [review, setReview] = useState(""), [busy, setBusy] = useState(false);
  async function run() {
    setBusy(true); setReview("");
    const snapshot = { today: new Date().toISOString().slice(0, 10), goals: goals.map((g) => { const s = stats(g, cards, logs); return { goal: g.title, ends: g.end_date, targetH: g.target_hours, effortH: +s.effort.toFixed(1), effortPct: Math.round(s.progress * 100), timeElapsedPct: Math.round(s.elapsed * 100), status: s.status.label, neededHPerWeek: +s.perWeek.toFixed(1) }; }), cards: cards.map((c) => ({ title: c.title, col: c.col, estH: c.est_hours })) };
    try { const r = await fetch("/api/review", { method: "POST", body: JSON.stringify(snapshot) }); setReview((await r.json()).text); }
    catch { setReview("The review failed. Check your connection and try again."); }
    setBusy(false);
  }
  return (
    <Card><CardContent className="flex flex-wrap items-start gap-4">
      <div className="min-w-0 flex-1 basis-64 space-y-1">
        <h2 className="flex items-center gap-2 text-sm font-semibold"><Sparkles className="size-4 text-primary" />Weekly review</h2>
        <p className="whitespace-pre-wrap text-sm text-muted-foreground">{review || "A short, kind check-in from Claude on your goals and what to do next. The charts above are plain maths."}</p>
      </div>
      <Button size="sm" onClick={run} disabled={busy}><Sparkles />{busy ? "Thinking…" : "Review my week"}</Button>
    </CardContent></Card>
  );
}
