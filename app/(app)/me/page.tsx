"use client";
import { useState } from "react";
import Link from "next/link";
import { CalendarCheck, CheckCheck, Flag, Flame, HeartHandshake, Hourglass, MessageCircle, Mountain, NotebookPen, Orbit, PiggyBank, Receipt, Sparkles, Timer, Trophy, Zap, type LucideIcon } from "lucide-react";
import { Hologram, bodyPart } from "@/components/hologram";
import { PageHeader, SectionTitle } from "@/components/page-header";
import { Tabs } from "@/components/tabs";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { AREAS, areaColor, areaInfo, areaVar, type Area } from "@/lib/areas";
import { useRows, type Card as C, type Goal, type Log } from "@/lib/data";
import { shift, useHabits } from "@/lib/habits";
import { fmtMoney, type Contribution, type Expense, type Saving, type Settings } from "@/lib/money-calc";
import type { Note } from "@/lib/notes";
import type { Interaction, Person } from "@/lib/people-calc";
import { computeMe, milestones, rankOf, type AreaStats, type MeEvent } from "@/lib/me-calc";
import { cn } from "@/lib/utils";

const RANGES = [{ id: "all", label: "All time", days: 0 }, { id: "365", label: "12 months", days: 365 }, { id: "90", label: "90 days", days: 90 }, { id: "30", label: "30 days", days: 30 }];
type Sel = Area | "all";

const META: Record<Area, { blurb: string; href: string; cta: string }> = {
  work: { blurb: "Your craft and career", href: "/board", cta: "Open the board" },
  social: { blurb: "The people in your life", href: "/people", cta: "Reach out to someone" },
  money: { blurb: "Security and freedom", href: "/money", cta: "Log spending or savings" },
  health: { blurb: "Body and energy", href: "/habits", cta: "Check off a habit" },
  self: { blurb: "Mind and learning", href: "/habits", cta: "Start a growth habit" },
};
const BADGE_ICON: Record<string, LucideIcon> = {
  spark: Sparkles, hours10: Timer, hours100: Hourglass, streak7: Flame, streak30: Zap, cards25: CheckCheck, goal1: Mountain,
  contacts25: HeartHandshake, money30: Receipt, save10: PiggyBank, notes30: NotebookPen, whole: Orbit,
};
const EVENT_ICON: Record<MeEvent["kind"], LucideIcon> = { card: CheckCheck, win: Trophy, contact: MessageCircle, saving: PiggyBank, habit: CalendarCheck, goal: Flag };

const fmtH = (h: number) => (h >= 100 ? Math.round(h).toLocaleString("en-US") : String(+h.toFixed(1)));
const fmtDay = (d: string) => new Date(d + "T00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
const tint = (hue: number) => { const a = AREAS.find((x) => x.hue === hue)!; return { background: `color-mix(in oklch, ${areaVar(a.id)} 16%, transparent)`, color: "var(--foreground)" }; };

/** Everything you have done, worked out twice: for the chosen period, and for all time (levels and badges). */
function useMe(days: number) {
  const goals = useRows<Goal>("goals", "created_at"), cards = useRows<C>("cards", "position"), logs = useRows<Log>("time_logs", "logged_on");
  const notes = useRows<Note>("daily_notes", "day"), expenses = useRows<Expense>("expenses", "spent_on"), savings = useRows<Saving>("savings_goals", "created_at");
  const contributions = useRows<Contribution>("savings_contributions", "made_on"), people = useRows<Person>("people", "created_at");
  const interactions = useRows<Interaction>("interactions", "happened_on"), settings = useRows<Settings>("money_settings", "user_id");
  const H = useHabits();
  const base = {
    today: H.today, goals: goals.data ?? [], cards: cards.data ?? [], logs: logs.data ?? [],
    habits: H.items.map((i) => ({ ...i.h, best: i.best, unit: i.unit })), habitLogs: H.logs,
    notes: notes.data ?? [], expenses: expenses.data ?? [], savings: savings.data ?? [], contributions: contributions.data ?? [],
    people: people.data ?? [], interactions: interactions.data ?? [],
  };
  const range = computeMe({ ...base, since: days ? shift(H.today, -(days - 1)) : null });
  const all = days ? computeMe({ ...base, since: null }) : range;
  return { range, all, currency: settings.data?.[0]?.currency ?? "USD", loading: goals.isLoading || cards.isLoading || logs.isLoading || H.loading };
}

function tilesFor(s: AreaStats, fmt: (n: number) => string) {
  const streak = s.bestDays ? `${s.bestDays} days` : s.bestWeeks ? `${s.bestWeeks} weeks` : "";
  return [
    { label: "Effort", value: `${fmtH(s.hours)} h`, hint: s.hours > s.logged + 0.05 ? `${fmtH(s.logged)} h logged, plus finished cards` : "Time logged on cards", n: 1 },
    { label: "Cards finished", value: s.cardsDone, n: s.cardsDone },
    { label: "Goals complete", value: `${s.goalsComplete} of ${s.goals}`, n: s.goals },
    { label: "Habit check-ins", value: s.checkins, n: s.checkins },
    { label: "Best streak", value: streak, hint: "Longest run, all time", n: s.bestDays + s.bestWeeks },
    { label: "Slip-free days", value: s.cleanDays, hint: "On habits you're quitting", n: s.cleanDays },
    { label: "Times you reached out", value: s.contacts, hint: `${s.people} ${s.people === 1 ? "person" : "people"}`, n: s.contacts },
    { label: "Saved", value: fmt(s.saved), hint: `${s.contributions} deposit${s.contributions === 1 ? "" : "s"}`, n: s.saved },
    { label: "Days spending tracked", value: s.expenseDays, n: s.expenseDays },
    { label: "Evening notes", value: s.notes, n: s.notes },
  ].filter((t) => t.n > 0);
}

export default function Me() {
  const [rangeId, setRangeId] = useState("all"), [sel, setSel] = useState<Sel>("all"), [shown, setShown] = useState(8);
  const range = RANGES.find((r) => r.id === rangeId)!;
  const { range: R, all: A, currency, loading } = useMe(range.days);
  const fmt = (n: number) => fmtMoney(n, currency, true);
  const pick = (s: Sel) => { setSel(s); setShown(8); };
  const phrase = range.days ? `in the last ${range.label}` : "so far";

  const levels = Object.fromEntries(AREAS.map((a) => [a.id, A.areas[a.id].level])) as Record<Area, number>;
  const cur = sel === "all" ? R.total : R.areas[sel], curAll = sel === "all" ? A.total : A.areas[sel];
  const info = sel === "all" ? null : areaInfo(sel);
  const ranked = [...AREAS].sort((a, b) => R.areas[b.id].score - R.areas[a.id].score);
  const maxScore = Math.max(1e-9, ...AREAS.map((a) => R.areas[a.id].score));
  const events = R.events.filter((e) => sel === "all" || e.area === sel);
  const badges = milestones(A), unlocked = badges.filter((b) => b.done).length;
  const goals = sel === "all" ? [] : R.goals.filter((g) => g.area === sel);

  return (
    <div className="space-y-8">
      <PageHeader title="Me" subtitle="Everything you've done, projected as you. Tap a part of the figure to look closer.">
        <Tabs label="Period" tabs={RANGES} value={rangeId} onChange={(id) => { setRangeId(id); setShown(8); }} />
      </PageHeader>

      {!loading && A.total.xp === 0 && (
        <Card className="hero"><CardContent className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm">Your projection is dark for now. It lights up as you log time on cards, check off habits, reach out to people and track your money.</p>
          <div className="flex gap-2"><Button asChild size="sm"><Link href="/board">Log some time</Link></Button><Button asChild size="sm" variant="outline"><Link href="/habits">Add a habit</Link></Button></div>
        </CardContent></Card>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="space-y-3">
          {loading ? (
            <div className="holo-chamber grid aspect-[4/5] place-items-center rounded-xl font-mono text-xs uppercase tracking-[0.2em]"><span className="animate-pulse">Calibrating projection…</span></div>
          ) : (
            <Hologram areas={R.areas} levels={levels} selected={sel} onSelect={pick} level={A.total.level} rank={rankOf(A.total.level)}
              xp={A.total.xp} nextAt={A.total.nextAt} progress={A.total.levelProgress} harmony={R.harmony} rangeLabel={range.label} hasData={A.total.xp > 0} />
          )}
          <div role="group" aria-label="Life area" className="flex flex-wrap gap-2">
            <button aria-pressed={sel === "all"} onClick={() => pick("all")}
              className={cn("rounded-full border px-3 py-1.5 text-sm transition", sel === "all" ? "border-primary bg-primary/10 font-medium text-primary" : "text-muted-foreground hover:bg-muted")}>All of me</button>
            {AREAS.map((a) => (
              <button key={a.id} aria-pressed={sel === a.id} onClick={() => pick(sel === a.id ? "all" : a.id)}
                className={cn("flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition", sel === a.id ? "font-medium" : "text-muted-foreground hover:bg-muted")}
                style={sel === a.id ? { ...tint(a.hue), borderColor: areaColor(a.hue) } : undefined}>
                <a.icon className="size-3.5" style={{ color: areaColor(a.hue) }} />{a.label}<span className="text-xs opacity-70">Lv {levels[a.id]}</span>
              </button>
            ))}
          </div>
        </div>

        {/* What the selection holds */}
        <Card className="hero lg:sticky lg:top-6">
          <CardContent className="space-y-6 py-6">
            <div className="flex items-start gap-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-xl" style={info ? tint(info.hue) : { background: "color-mix(in oklch, var(--primary) 15%, transparent)", color: "var(--primary)" }}>
                {info ? <info.icon className="size-5" style={{ color: areaVar(info.id) }} /> : <Orbit className="size-5" />}
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="text-lg font-semibold">{info ? info.label : "All of you"}</h2>
                <p className="text-sm text-muted-foreground">{info ? `${META[info.id].blurb} · lights your ${bodyPart(info.id)}` : `${rankOf(A.total.level)} · ${A.active} of 5 areas active all time`}</p>
              </div>
              <div className="text-right">
                <p className="text-2xl font-semibold tabular-nums">Lv {curAll.level}</p>
                <p className="text-xs text-muted-foreground">{curAll.xp.toLocaleString("en-US")} XP</p>
              </div>
            </div>
            <div className="space-y-1">
              <div className="h-2 overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full transition-all duration-700" style={{ width: `${Math.round(curAll.levelProgress * 100)}%`, background: info ? areaColor(info.hue) : "var(--primary)" }} />
              </div>
              <p className="flex justify-between text-xs text-muted-foreground">
                <span>{(curAll.nextAt - curAll.xp).toLocaleString("en-US")} XP to level {curAll.level + 1}</span>
                {range.days > 0 && <span>+{cur.xp.toLocaleString("en-US")} XP {phrase}</span>}
              </p>
            </div>

            {cur.score === 0 ? (
              <div className="rounded-lg border border-dashed p-4 text-sm">
                <p>Nothing {info ? `in ${info.label}` : "logged"} {phrase} yet. One small step lights it up.</p>
                {info && <Button asChild size="sm" variant="outline" className="mt-3"><Link href={META[info.id].href}>{META[info.id].cta}</Link></Button>}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {tilesFor(cur, fmt).map((t) => (
                  <div key={t.label} className="rounded-lg border bg-card/70 p-3">
                    <p className="text-xs text-muted-foreground">{t.label}</p>
                    <p className="mt-1 text-xl font-semibold tabular-nums">{t.value}</p>
                    {t.hint && <p className="mt-0.5 text-[11px] leading-tight text-muted-foreground">{t.hint}</p>}
                  </div>
                ))}
              </div>
            )}

            {sel === "all" ? (
              <div className="space-y-3">
                <div className="space-y-1">
                  <SectionTitle>Your five dimensions</SectionTitle>
                  {R.total.score > 0 && <p className="text-xs text-muted-foreground">Strongest: {ranked[0].label} · Quietest: {ranked[4].label}</p>}
                </div>
                <ul className="space-y-1">
                  {AREAS.map((a) => {
                    const s = R.areas[a.id];
                    return (
                      <li key={a.id}>
                        <button onClick={() => pick(a.id)} className="w-full space-y-1.5 rounded-md p-2 text-left transition hover:bg-muted">
                          <span className="flex items-center justify-between gap-2 text-sm">
                            <span className="flex min-w-0 items-center gap-2 font-medium"><a.icon className="size-4 shrink-0" style={{ color: areaColor(a.hue) }} /><span className="truncate">{a.label}</span><span className="hidden text-xs font-normal text-muted-foreground sm:inline">{bodyPart(a.id)}</span></span>
                            <span className="shrink-0 text-xs text-muted-foreground tabular-nums">Lv {levels[a.id]} · {s.xp.toLocaleString("en-US")} XP</span>
                          </span>
                          <span className="block h-1.5 rounded-full bg-muted"><span className="block h-full rounded-full transition-all duration-500" style={{ width: `${(s.score / maxScore) * 100}%`, background: areaColor(a.hue) }} /></span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
                {R.none.score > 0 && <p className="text-xs text-muted-foreground">{fmtH(R.none.hours)} h of work has no life area. It counts toward your total but doesn&apos;t light the figure. Tag cards or goals to place it.</p>}
              </div>
            ) : goals.length > 0 && (
              <div className="space-y-3">
                <SectionTitle aside={<Link href="/goals" className="text-xs text-primary hover:underline">All goals</Link>}>Goals</SectionTitle>
                <ul className="space-y-3">
                  {goals.slice(0, 5).map((g) => (
                    <li key={g.id} className="space-y-1">
                      <div className="flex justify-between gap-2 text-sm"><span className="truncate font-medium">{g.title}</span><span className="shrink-0 text-xs text-muted-foreground tabular-nums">{fmtH(g.effort)} / {fmtH(g.target)} h</span></div>
                      <div className="h-1.5 rounded-full bg-muted"><div className="h-full rounded-full" style={{ width: `${g.progress * 100}%`, background: info ? areaColor(info.hue) : "var(--primary)" }} /></div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <section className="space-y-3">
          <SectionTitle aside={<span className="text-xs text-muted-foreground">{unlocked} of {badges.length} unlocked</span>}>Milestones · all time</SectionTitle>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {badges.map((b) => {
              const Icon = BADGE_ICON[b.id] ?? Sparkles;
              return (
                <div key={b.id} title={b.detail} className={cn("relative rounded-lg border p-3 transition", b.done ? "lift border-primary/40 bg-primary/5" : "bg-card")}>
                  <span className={cn("grid size-9 place-items-center rounded-full", b.done ? "bg-primary text-primary-foreground shadow-[0_0_16px_-2px_var(--primary)]" : "bg-muted text-muted-foreground")}><Icon className="size-4" /></span>
                  <p className={cn("mt-2 text-sm font-medium", !b.done && "text-muted-foreground")}>{b.label}</p>
                  <p className="text-xs text-muted-foreground">{b.detail}</p>
                  {b.done ? <span className="absolute right-2.5 top-2.5 text-[10px] font-semibold uppercase tracking-wider text-primary">Unlocked</span> : (
                    <div className="mt-2 space-y-1">
                      <div className="h-1 rounded-full bg-muted"><div className="h-full rounded-full bg-primary/60" style={{ width: `${(b.value / b.target) * 100}%` }} /></div>
                      <p className="text-[11px] text-muted-foreground tabular-nums">{fmtH(b.value)} / {b.target}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        <section className="space-y-3">
          <SectionTitle aside={<span className="text-xs text-muted-foreground">{events.length} moment{events.length === 1 ? "" : "s"} {phrase}</span>}>Memory log{info ? ` · ${info.label}` : ""}</SectionTitle>
          <Card><CardContent className="py-2">
            {events.length === 0 ? <p className="py-8 text-center text-sm text-muted-foreground">No moments {info ? `in ${info.label} ` : ""}{phrase} yet. Finished cards, wins, calls and savings show up here.</p> : (
              <ol className="divide-y">
                {events.slice(0, shown).map((e, i) => {
                  const Icon = EVENT_ICON[e.kind], a = e.area ? areaInfo(e.area) : null;
                  return (
                    <li key={`${e.kind}-${e.date}-${i}`} className="flex items-start gap-3 py-3">
                      <span className="grid size-8 shrink-0 place-items-center rounded-full" style={a ? tint(a.hue) : { background: "var(--muted)", color: "var(--muted-foreground)" }}><Icon className="size-4" style={a ? { color: areaVar(a.id) } : undefined} /></span>
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-2 break-words text-sm">{e.kind === "win" ? `Win: “${e.title}”` : e.title}{e.amount ? <span className="font-medium"> · {fmt(e.amount)}</span> : null}</p>
                        <p className="text-xs text-muted-foreground">{fmtDay(e.date)}{a ? ` · ${a.label}` : ""}</p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
            {events.length > shown && <div className="border-t py-2 text-center"><Button variant="ghost" size="sm" onClick={() => setShown((n) => n + 12)}>Show more</Button></div>}
          </CardContent></Card>
        </section>
      </div>
    </div>
  );
}
