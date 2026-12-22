// Pure money maths: no imports, so it can be unit-tested on its own. Dates are local "YYYY-MM-DD" strings.
export type Settings = { user_id: string; monthly_budget: number; currency: string };
export type Expense = { id: string; amount: number; category: string; note: string; spent_on: string };
export type Bill = { id: string; title: string; amount: number; due_day: number };
export type Saving = { id: string; title: string; target: number; saved: number; deadline: string; created_at: string; description?: string };
export type MonthBudget = { id: string; month: string; amount: number; savings_target: number };
export type Contribution = { id: string; goal_id: string; amount: number; made_on: string };

export const CATS = [
  { id: "food", label: "Food" }, { id: "transport", label: "Transport" }, { id: "home", label: "Home" }, { id: "health", label: "Health" },
  { id: "fun", label: "Fun" }, { id: "shopping", label: "Shopping" }, { id: "other", label: "Other" },
];
export const CURRENCIES = ["GHS", "USD", "EUR", "GBP", "NGN", "KES", "ZAR", "IDR", "MYR", "SGD", "INR", "CAD", "AUD", "JPY"];
export const CURRENCY_NAMES: Record<string, string> = { GHS: "Ghana Cedi" };

const sum = (xs: { amount: number }[]) => xs.reduce((a, x) => a + Number(x.amount), 0);
const ymd = (d: Date) => d.toLocaleDateString("en-CA");
const at = (k: string) => new Date(k + "T00:00");
const dayDiff = (a: string, b: string) => Math.round((at(a).getTime() - at(b).getTime()) / 864e5);

/** Whole units for big numbers and currencies without cents; two decimals otherwise. */
export function fmtMoney(n: number, currency: string, round = false) {
  const whole = round || ["IDR", "JPY"].includes(currency) || Number.isInteger(n);
  // A fixed locale keeps server and browser output identical (no hydration mismatch); narrow symbols give "$", "£", "Rp".
  return new Intl.NumberFormat("en-US", { style: "currency", currency, currencyDisplay: "narrowSymbol", minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: whole ? 0 : 2 }).format(n);
}

/** Spending figures for one month ('YYYY-MM'). Defaults to the month containing `today`.
 *  current: safe-to-spend works as usual. past: a closed book (nothing left to spend). future: a plan (no spending yet). */
export function spendStats(today: string, budget: number, expenses: Expense[], bills: Bill[], month = today.slice(0, 7)) {
  const cur = today.slice(0, 7), kind: "current" | "past" | "future" = month === cur ? "current" : month < cur ? "past" : "future";
  const y = Number(month.slice(0, 4)), m = Number(month.slice(5, 7)), dim = new Date(y, m, 0).getDate();
  const day = kind === "current" ? Number(today.slice(8)) : kind === "past" ? dim : 0;
  const daysLeft = kind === "current" ? dim - day + 1 : kind === "future" ? dim : 0;
  const inMonth = expenses.filter((e) => e.spent_on.startsWith(month));
  const spent = sum(inMonth), spentToday = kind === "current" ? sum(inMonth.filter((e) => e.spent_on === today)) : 0;
  const billsTotal = sum(bills.map((b) => ({ amount: b.amount })));
  // What is left for the rest of the month once bills and everything spent before today are set aside.
  const pool = budget - billsTotal - (spent - spentToday);
  const safeToday = daysLeft ? Math.max(0, pool) / daysLeft : 0;
  const byCat = CATS.map((c) => ({ ...c, total: sum(inMonth.filter((e) => (CATS.some((k) => k.id === e.category) ? e.category : "other") === c.id)) })).filter((c) => c.total > 0).sort((a, b) => b.total - a.total);
  const projected = kind === "current" ? (spent / day) * dim + billsTotal : spent + billsTotal;
  return {
    month, kind, day, dim, daysLeft, spent, spentToday, billsTotal, pool, safeToday, leftToday: safeToday - spentToday,
    overBudget: pool < 0, byCat, projected, elapsed: kind === "current" ? day / dim : kind === "past" ? 1 : 0,
    budgetLeft: budget - billsTotal - spent, // for the month, bills included
    entries: inMonth,
  };
}

// ---- Months, budgets and savings ----
export const addMonths = (month: string, n: number) => { const d = new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1 + n, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };
export const monthLabel = (month: string) => new Date(month + "-01T00:00").toLocaleDateString("en-GB", { month: "long", year: "numeric" });
/** Dates you may record spending or saving on for a month: its first day up to its last day, never in the future. */
export function monthRange(month: string, today: string) {
  const end = ymd(new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)), start = month + "-01";
  const max = end < today ? end : today;
  return { start, end, max, open: start <= today };
}
/** The budget that applies to a month: its own row if you set one, otherwise your default. */
export function budgetFor(month: string, rows: MonthBudget[], fallback: number) {
  const r = rows.find((x) => x.month === month);
  return { amount: r ? Number(r.amount) : fallback, savingsTarget: r ? Number(r.savings_target) : 0, explicit: !!r };
}
export const savedInMonth = (cs: Contribution[], month: string) => sum(cs.filter((c) => c.made_on.startsWith(month)));
/** A goal's total: what you had already saved when you added it, plus every contribution since. */
export const goalSaved = (g: Saving, cs: Contribution[]) => Number(g.saved) + sum(cs.filter((c) => c.goal_id === g.id));

/** Next date this bill falls due (a 31st-due bill falls on the last day of shorter months). */
export function nextDue(dueDay: number, today: string) {
  const y = Number(today.slice(0, 4)), m0 = Number(today.slice(5, 7)) - 1;
  const on = (yy: number, mm: number) => new Date(yy, mm, Math.min(dueDay, new Date(yy, mm + 1, 0).getDate()));
  let due = ymd(on(y, m0));
  if (due < today) due = ymd(on(y, m0 + 1));
  return { date: due, inDays: dayDiff(due, today) };
}

export function savingStatus(s: Saving, today: string) {
  const created = s.created_at.slice(0, 10), total = Math.max(1, dayDiff(s.deadline, created));
  const elapsed = Math.max(0, Math.min(1, dayDiff(today, created) / total));
  const progress = Math.min(1, Number(s.saved) / Number(s.target));
  const pace = elapsed < 0.03 ? 1 : progress / elapsed;
  const weeks = Math.max(0.5, dayDiff(s.deadline, today) / 7);
  const label = progress >= 1 ? "Complete" : pace >= 0.9 ? "On track" : pace >= 0.6 ? "Slipping" : "Behind";
  return { progress, elapsed, label, perWeek: Math.max(0, Number(s.target) - Number(s.saved)) / weeks };
}
