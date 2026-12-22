// Pure maths for the Me page: no runtime imports, so it can be tested on its own. Dates are local "YYYY-MM-DD" strings.
import type { Area } from "@/lib/areas";
import type { Card, Goal, Log } from "@/lib/data";
import type { Habit, HabitLog } from "@/lib/habits";
import type { Note } from "@/lib/notes";
import type { Contribution, Expense, Saving } from "@/lib/money-calc";
import type { Interaction, Person } from "@/lib/people-calc";

export const AREA_IDS: Area[] = ["work", "social", "money", "health", "self"];
type Bucket = Area | "none";

export type MeInput = {
  today: string;
  /** First day counted, or null for everything so far. */
  since: string | null;
  goals: Goal[]; cards: Card[]; logs: Log[];
  /** Habits with their all-time best streak (from useHabits). */
  habits: (Habit & { best?: number; unit?: "d" | "w" })[]; habitLogs: HabitLog[];
  notes: Note[]; expenses: Expense[]; savings: Saving[]; contributions: Contribution[];
  people: Person[]; interactions: Interaction[];
};

export type AreaStats = {
  /** Logged time plus the unlogged estimate of finished cards. */
  hours: number; logged: number; cardsDone: number;
  goals: number; goalsComplete: number;
  checkins: number; habits: number; bestDays: number; bestWeeks: number; cleanDays: number;
  contacts: number; people: number;
  expenseDays: number; contributions: number; saved: number;
  notes: number;
  /** Check-in style actions: habit check-ins, contacts, days with spending logged, savings deposits, evening notes. */
  points: number;
  /** Same scale as the dashboard's balance: 1 hour = 1, 2 check-ins = 1. */
  score: number; xp: number; level: number; levelProgress: number; nextAt: number;
};

export type MeEvent = { date: string; area: Area | null; kind: "card" | "win" | "contact" | "saving" | "habit" | "goal"; title: string; amount?: number };
export type GoalRow = { id: string; title: string; area: Area | null; effort: number; target: number; progress: number; end: string };

const at = (k: string) => new Date(k + "T00:00");
const dayDiff = (a: string, b: string) => Math.round((at(a).getTime() - at(b).getTime()) / 864e5);
const VERB: Record<string, string> = { call: "Called", message: "Messaged", meet: "Met up with", other: "Connected with" };

const blank = (): AreaStats => ({
  hours: 0, logged: 0, cardsDone: 0, goals: 0, goalsComplete: 0, checkins: 0, habits: 0, bestDays: 0, bestWeeks: 0, cleanDays: 0,
  contacts: 0, people: 0, expenseDays: 0, contributions: 0, saved: 0, notes: 0, points: 0, score: 0, xp: 0, level: 1, levelProgress: 0, nextAt: 25,
});

/** Level n starts at 25·(n-1)² XP: 25, 100, 225, 400… Each level takes a little longer than the last. */
export function levelOf(xp: number) {
  const level = Math.floor(Math.sqrt(Math.max(0, xp) / 25)) + 1, from = 25 * (level - 1) ** 2, to = 25 * level ** 2;
  return { level, levelProgress: (xp - from) / (to - from), nextAt: to };
}

const RANKS: [number, string][] = [[1, "Initiate"], [3, "Seeker"], [5, "Builder"], [8, "Adept"], [12, "Architect"], [17, "Luminary"], [23, "Ascendant"]];
export const rankOf = (level: number) => RANKS.filter(([min]) => level >= min).pop()![1];

function finish(s: AreaStats) {
  s.points = s.checkins + s.contacts + s.expenseDays + s.contributions + s.notes;
  s.score = s.hours + s.points / 2;
  s.xp = Math.round(s.score * 10);
  Object.assign(s, levelOf(s.xp));
  return s;
}

const SUMMED = ["hours", "logged", "cardsDone", "goals", "goalsComplete", "checkins", "habits", "cleanDays", "contacts", "people", "expenseDays", "contributions", "saved", "notes"] as const;

export function computeMe(x: MeInput) {
  const { today, since } = x;
  const inRange = (d: string) => (!since || d >= since) && d <= today;
  const rows = Object.fromEntries([...AREA_IDS, "none"].map((k) => [k, blank()])) as Record<Bucket, AreaStats>;
  const of = (a: Area | null | undefined) => rows[a ?? "none"] ?? rows.none;
  const events: MeEvent[] = [];

  // ---- Work on cards. A card belongs to its own area, else to its goal's area.
  const goalArea = new Map(x.goals.map((g) => [g.id, g.area]));
  const areaOfCard = (c: Card) => c.area ?? (c.goal_id ? goalArea.get(c.goal_id) ?? null : null);
  const cardById = new Map(x.cards.map((c) => [c.id, c]));
  const loggedAll = new Map<string, number>(), lastLog = new Map<string, string>();
  for (const l of x.logs) {
    const h = Number(l.hours);
    loggedAll.set(l.card_id, (loggedAll.get(l.card_id) ?? 0) + h);
    if ((lastLog.get(l.card_id) ?? "") < l.logged_on) lastLog.set(l.card_id, l.logged_on);
    if (!inRange(l.logged_on)) continue;
    const c = cardById.get(l.card_id), r = of(c && areaOfCard(c));
    r.hours += h; r.logged += h;
  }
  // A finished card earns its estimate even if less time was logged. Cards carry no finish date, so the date is the
  // later of its last time entry and the day it was a priority; an undated card only counts in "all time".
  for (const c of x.cards) {
    if (c.col !== "done") continue;
    const f = c.focus_on ?? "", ll = lastLog.get(c.id) ?? "", date = (f > ll ? f : ll) || null;
    if (since && !(date && inRange(date))) continue;
    const a = areaOfCard(c), r = of(a);
    r.cardsDone++;
    r.hours += Math.max(0, Number(c.est_hours) - (loggedAll.get(c.id) ?? 0));
    if (date) events.push({ date, area: a, kind: "card", title: `Finished “${c.title}”` });
  }

  // ---- Goals: progress is cumulative, so a goal counts in a period if it was still open at its start.
  const goals: GoalRow[] = x.goals.filter((g) => !since || g.end_date >= since).map((g) => {
    const effort = x.cards.filter((c) => c.goal_id === g.id).reduce((a, c) => { const lg = loggedAll.get(c.id) ?? 0; return a + (c.col === "done" ? Math.max(Number(c.est_hours), lg) : lg); }, 0);
    const target = Number(g.target_hours);
    return { id: g.id, title: g.title, area: g.area, effort, target, progress: target > 0 ? Math.min(1, effort / target) : 0, end: g.end_date };
  });
  for (const g of goals) { const r = of(g.area); r.goals++; if (g.progress >= 1) r.goalsComplete++; }
  for (const g of x.goals) { const d = ((g as Goal & { created_at?: string }).created_at ?? g.start_date).slice(0, 10); if (inRange(d)) events.push({ date: d, area: g.area, kind: "goal", title: `Set a goal: “${g.title}”` }); }

  // ---- Habits. For a build habit a log is a check-in; for a quit habit it is a slip.
  const habitById = new Map(x.habits.map((h) => [h.id, h])), slips = new Map<string, number>();
  for (const l of x.habitLogs) {
    const h = habitById.get(l.habit_id);
    if (!h || !inRange(l.logged_on) || l.logged_on < h.started_on) continue;
    if (h.kind === "build") of(h.area).checkins++; else slips.set(h.id, (slips.get(h.id) ?? 0) + 1);
  }
  for (const h of x.habits) {
    const r = of(h.area);
    r.habits++;
    if (h.unit === "w") r.bestWeeks = Math.max(r.bestWeeks, h.best ?? 0); else r.bestDays = Math.max(r.bestDays, h.best ?? 0);
    if (h.kind === "quit") {
      const start = since && since > h.started_on ? since : h.started_on;
      if (start <= today) r.cleanDays += Math.max(0, dayDiff(today, start) + 1 - (slips.get(h.id) ?? 0));
    }
    if (inRange(h.started_on)) events.push({ date: h.started_on, area: h.area, kind: "habit", title: h.kind === "quit" ? `Started quitting “${h.title}”` : `Started a habit: “${h.title}”` });
  }

  // ---- Evening notes count as Growth: reflecting is how you learn from the day.
  for (const n of x.notes) {
    const wins = n.wins?.trim() ?? "";
    if (!inRange(n.day) || !(wins || n.gratitude?.trim())) continue;
    rows.self.notes++;
    if (wins) events.push({ date: n.day, area: "self", kind: "win", title: wins });
  }

  // ---- Money: days you tracked spending, and every deposit toward a savings goal.
  rows.money.expenseDays += new Set(x.expenses.filter((e) => inRange(e.spent_on)).map((e) => e.spent_on)).size;
  const savingTitle = new Map(x.savings.map((s) => [s.id, s.title]));
  for (const c of x.contributions) {
    if (!inRange(c.made_on)) continue;
    rows.money.contributions++; rows.money.saved += Number(c.amount);
    events.push({ date: c.made_on, area: "money", kind: "saving", title: `Saved toward “${savingTitle.get(c.goal_id) ?? "a goal"}”`, amount: Number(c.amount) });
  }
  // What a goal already held when you added it is yours too, but it has no date, so only "all time" counts it.
  if (!since) rows.money.saved += x.savings.reduce((a, s) => a + Number(s.saved), 0);

  // ---- People: every time you reached out.
  const personName = new Map(x.people.map((p) => [p.id, p.name])), reached = new Set<string>();
  for (const i of x.interactions) {
    if (!inRange(i.happened_on)) continue;
    rows.social.contacts++; reached.add(i.person_id);
    events.push({ date: i.happened_on, area: "social", kind: "contact", title: `${VERB[i.kind] ?? "Connected with"} ${personName.get(i.person_id) ?? "someone"}` });
  }
  rows.social.people = reached.size;

  Object.values(rows).forEach(finish);
  const total = blank();
  for (const r of Object.values(rows)) {
    for (const k of SUMMED) total[k] += r[k];
    total.bestDays = Math.max(total.bestDays, r.bestDays); total.bestWeeks = Math.max(total.bestWeeks, r.bestWeeks);
  }
  finish(total);

  // Harmony: how evenly effort spreads over the five areas (1 = perfectly even, 0 = all in one or nothing yet).
  const scores = AREA_IDS.map((a) => rows[a].score), sum = scores.reduce((a, s) => a + s, 0);
  const harmony = sum ? -scores.filter((s) => s > 0).reduce((a, s) => a + (s / sum) * Math.log(s / sum), 0) / Math.log(AREA_IDS.length) : 0;

  events.sort((a, b) => b.date.localeCompare(a.date));
  const { none, ...areas } = rows;
  return { areas: areas as Record<Area, AreaStats>, none, total, goals, events, harmony, active: scores.filter((s) => s > 0).length };
}
export type MeResult = ReturnType<typeof computeMe>;

export type Milestone = { id: string; label: string; detail: string; value: number; target: number; done: boolean };
/** Badges earned from everything so far (pass the all-time result). */
export function milestones(r: MeResult): Milestone[] {
  const t = r.total;
  const list: [string, string, string, number, number][] = [
    ["spark", "First spark", "Log anything at all", t.xp > 0 ? 1 : 0, 1],
    ["hours10", "Deep diver", "10 hours of effort", t.hours, 10],
    ["hours100", "Centurion", "100 hours of effort", t.hours, 100],
    ["streak7", "Unbroken", "A 7-day habit streak", t.bestDays, 7],
    ["streak30", "Iron will", "A 30-day habit streak", t.bestDays, 30],
    ["cards25", "Finisher", "25 cards finished", t.cardsDone, 25],
    ["goal1", "Summit", "Complete a goal", t.goalsComplete, 1],
    ["contacts25", "Connector", "Reach out 25 times", t.contacts, 25],
    ["money30", "Bookkeeper", "30 days of tracked spending", t.expenseDays, 30],
    ["save10", "Stacker", "10 savings deposits", t.contributions, 10],
    ["notes30", "Reflector", "30 evening notes", t.notes, 30],
    ["whole", "Whole self", "Activity in all five areas", r.active, 5],
  ];
  return list.map(([id, label, detail, value, target]) => ({ id, label, detail, value: Math.min(value, target), target, done: value >= target }));
}
