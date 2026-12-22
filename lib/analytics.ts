// Pure maths for the dashboard's charts: no runtime imports, so it can be tested on its own. Dates are local "YYYY-MM-DD" strings.
import type { Area } from "@/lib/areas";
import type { Card, Goal, Log } from "@/lib/data";
import type { Habit, HabitLog } from "@/lib/habits";
import type { Expense } from "@/lib/money-calc";
import type { Interaction } from "@/lib/people-calc";

export const RANGES = [
  { id: "4w", label: "4 weeks", weeks: 4 }, { id: "12w", label: "12 weeks", weeks: 12 },
  { id: "26w", label: "6 months", weeks: 26 }, { id: "52w", label: "12 months", weeks: 52 },
] as const;
export type RangeId = (typeof RANGES)[number]["id"];

/** Life areas in chart order. Neighbouring colours in this order stay distinguishable with colour blindness
 *  (checked with a palette validator, light and dark), so keep it when stacking or listing areas in charts. */
export const CHART_AREAS: Area[] = ["work", "health", "money", "self", "social"];
export const SERIES: (Area | "none")[] = [...CHART_AREAS, "none"];

const at = (k: string) => new Date(k + "T00:00");
const ymd = (d: Date) => d.toLocaleDateString("en-CA");
export const addDays = (k: string, n: number) => { const d = at(k); d.setDate(d.getDate() + n); return ymd(d); };
const dayDiff = (a: string, b: string) => Math.round((at(a).getTime() - at(b).getTime()) / 864e5);
const mondayOf = (k: string) => { const d = at(k); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return ymd(d); };
const short = (k: string) => at(k).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

export type Bucket = { start: string; end: string; label: string; long: string };
/** Weekly columns up to six months (Monday to Sunday, ending this week); monthly columns for a year. */
export function makeBuckets(today: string, weeks: number): Bucket[] {
  if (weeks <= 26) {
    const first = addDays(mondayOf(today), -7 * (weeks - 1));
    return Array.from({ length: weeks }, (_, i) => { const s = addDays(first, 7 * i); return { start: s, end: addDays(s, 6), label: short(s), long: `Week of ${short(s)}` }; });
  }
  const y = Number(today.slice(0, 4)), m = Number(today.slice(5, 7)) - 1;
  return Array.from({ length: 12 }, (_, i) => {
    const d0 = new Date(y, m - 11 + i, 1), d1 = new Date(y, m - 10 + i, 0);
    return { start: ymd(d0), end: ymd(d1), label: d0.toLocaleDateString("en-GB", { month: "short" }), long: d0.toLocaleDateString("en-GB", { month: "long", year: "numeric" }) };
  });
}

/** Change against the previous period of the same length; null when there is nothing to compare with. */
export const change = (cur: number, prev: number) => (prev > 0 ? (cur - prev) / prev : null);

export type AnalyticsInput = {
  today: string; weeks: number;
  goals: Goal[]; cards: Card[]; logs: Log[];
  habits: Habit[]; habitLogs: HabitLog[];
  expenses: Expense[]; interactions: Interaction[];
  monthlyBudget: number;
};

export function analyze(x: AnalyticsInput) {
  const { today } = x, B = makeBuckets(today, x.weeks), start = B[0].start;
  const days = dayDiff(today, start) + 1, prevStart = addDays(start, -days), prevEnd = addDays(start, -1);
  const find = (d: string) => { if (d < start || d > today) return -1; for (let i = B.length - 1; i >= 0; i--) if (d >= B[i].start) return i; return -1; };
  const inPrev = (d: string) => d >= prevStart && d <= prevEnd;
  const zeros = () => B.map(() => 0);

  // ---- Effort: logged hours by life area. A card belongs to its own area, else to its goal's.
  const goalArea = new Map(x.goals.map((g) => [g.id, g.area]));
  const cardArea = new Map(x.cards.map((c) => [c.id, c.area ?? (c.goal_id ? goalArea.get(c.goal_id) ?? null : null)]));
  const effort = B.map(() => SERIES.map(() => 0)), focus = zeros(), weekdaySum = [0, 0, 0, 0, 0, 0, 0];
  let hours = 0, prevHours = 0, focusTotal = 0, prevFocus = 0;
  for (const l of x.logs) {
    const h = Number(l.hours), i = find(l.logged_on), isFocus = l.source === "focus";
    if (i >= 0) {
      const k = SERIES.indexOf((cardArea.get(l.card_id) ?? "none") as Area | "none");
      effort[i][k < 0 ? SERIES.length - 1 : k] += h;
      hours += h; weekdaySum[(at(l.logged_on).getDay() + 6) % 7] += h;
      if (isFocus) { focus[i] += h; focusTotal += h; }
    } else if (inPrev(l.logged_on)) { prevHours += h; if (isFocus) prevFocus += h; }
  }
  const hoursBy = effort.map((r) => r.reduce((a, v) => a + v, 0));
  const share = SERIES.map((_, k) => effort.reduce((a, r) => a + r[k], 0));
  // Average hours on each weekday (Monday first) across the days of that weekday in the period so far.
  const weekdayCount = [0, 0, 0, 0, 0, 0, 0];
  for (let d = start; d <= today; d = addDays(d, 1)) weekdayCount[(at(d).getDay() + 6) % 7]++;
  const weekday = weekdaySum.map((s, i) => (weekdayCount[i] ? s / weekdayCount[i] : 0));

  // ---- Habits. Expected check-ins: each day a build habit was running counts target/7 (a daily habit counts 1).
  const habitById = new Map(x.habits.map((h) => [h.id, h]));
  const expectedIn = (h: Habit, s: string, e: string) => { const a = s > h.started_on ? s : h.started_on, b = e < today ? e : today; return a > b ? 0 : (dayDiff(b, a) + 1) * Math.min(7, h.target_per_week) / 7; };
  const done = zeros(), checks = new Map<string, number>(), slips = new Map<string, number>();
  let doneNow = 0, donePrev = 0;
  for (const l of x.habitLogs) {
    const h = habitById.get(l.habit_id);
    if (!h || l.logged_on < h.started_on || l.logged_on > today) continue;
    const i = find(l.logged_on), map = h.kind === "build" ? checks : slips;
    if (i >= 0) map.set(h.id, (map.get(h.id) ?? 0) + 1);
    if (h.kind !== "build") continue;
    if (i >= 0) { done[i]++; doneNow++; } else if (inPrev(l.logged_on)) donePrev++;
  }
  const build = x.habits.filter((h) => h.kind === "build");
  const rateOf = (d: number, e: number) => (e > 0 ? Math.min(1, d / e) : null);
  const habitRate = B.map((b, i) => rateOf(done[i], build.reduce((a, h) => a + expectedIn(h, b.start, b.end), 0)));
  const habitTotal = rateOf(doneNow, build.reduce((a, h) => a + expectedIn(h, start, today), 0));
  const habitPrev = rateOf(donePrev, build.reduce((a, h) => a + expectedIn(h, prevStart, prevEnd), 0));
  const perHabit = x.habits.map((h) => {
    if (h.kind === "build") { const e = expectedIn(h, start, today), d = checks.get(h.id) ?? 0; return { id: h.id, title: h.title, kind: h.kind, rate: rateOf(d, e), detail: `${d} check-in${d === 1 ? "" : "s"}` }; }
    const s = start > h.started_on ? start : h.started_on, active = s > today ? 0 : dayDiff(today, s) + 1, clean = Math.max(0, active - (slips.get(h.id) ?? 0));
    return { id: h.id, title: h.title, kind: h.kind, rate: active ? clean / active : null, detail: `${clean} of ${active} days clean` };
  }).filter((h) => h.rate !== null).sort((a, b) => (b.rate ?? 0) - (a.rate ?? 0));

  // ---- Money and people.
  const spend = zeros(), byCat = new Map<string, number>();
  let spent = 0, prevSpent = 0;
  for (const e of x.expenses) {
    const a = Number(e.amount), i = find(e.spent_on);
    if (i >= 0) { spend[i] += a; spent += a; byCat.set(e.category, (byCat.get(e.category) ?? 0) + a); } else if (inPrev(e.spent_on)) prevSpent += a;
  }
  const reach = zeros(), byKind = new Map<string, number>();
  let reached = 0, prevReached = 0;
  for (const it of x.interactions) {
    const i = find(it.happened_on);
    if (i >= 0) { reach[i]++; reached++; byKind.set(it.kind, (byKind.get(it.kind) ?? 0) + 1); } else if (inPrev(it.happened_on)) prevReached++;
  }
  const budgetPerBucket = x.monthlyBudget > 0 ? (x.weeks <= 26 ? (x.monthlyBudget * 7) / 30.44 : x.monthlyBudget) : 0;

  return {
    buckets: B, start, prevStart, prevEnd, monthly: x.weeks > 26,
    effort, hoursBy, share, hours, prevHours, focus, focusTotal, prevFocus, weekday,
    habitRate, habitTotal, habitPrev, perHabit, hasHabits: x.habits.length > 0,
    spend, spent, prevSpent, byCat: [...byCat].sort((a, b) => b[1] - a[1]), budgetPerBucket,
    reach, reached, prevReached, byKind: [...byKind].sort((a, b) => b[1] - a[1]),
  };
}
export type Analytics = ReturnType<typeof analyze>;
