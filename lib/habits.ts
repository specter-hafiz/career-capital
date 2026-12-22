"use client";
import { useRows, useWrite } from "@/lib/data";
import type { Area } from "@/lib/areas";

export type Habit = { id: string; title: string; kind: "build" | "quit"; target_per_week: number; cue: string | null; started_on: string; area: Area | null };
export type HabitLog = { id: string; habit_id: string; logged_on: string };
/** build: done | open (today, not yet) | miss | rest (an unlogged day of a habit with a weekly target). quit: clean | slip. none: before the start date or in the future. */
export type DayState = "done" | "open" | "miss" | "rest" | "clean" | "slip" | "none";

export const dkey = (d: Date) => d.toLocaleDateString("en-CA");
export const shift = (k: string, n: number) => { const d = new Date(k + "T00:00"); d.setDate(d.getDate() + n); return dkey(d); };
export const mondayOf = (k: string) => { const d = new Date(k + "T00:00"); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return dkey(d); };
const good = (s: DayState) => s === "done" || s === "clean";
/** A build habit with fewer than 7 days a week is tracked per week, so its rest days are not misses. */
export const isWeekly = (h: Habit) => h.kind === "build" && h.target_per_week < 7;

export function dayState(h: Habit, logged: Set<string>, day: string, today: string): DayState {
  if (day < h.started_on || day > today) return "none";
  if (h.kind === "quit") return logged.has(day) ? "slip" : "clean";
  return logged.has(day) ? "done" : day === today ? "open" : isWeekly(h) ? "rest" : "miss";
}

/** One Monday-to-Sunday week of a build habit. The target is prorated if the habit started mid-week.
 *  met: target reached. failed: it can no longer be reached. pending: still possible. */
function weekInfo(h: Habit, logged: Set<string>, ws: string, today: string) {
  let done = 0, possible = 0, left = 0;
  for (let k = ws; k <= shift(ws, 6); k = shift(k, 1)) {
    if (k < h.started_on) continue;
    possible++;
    if (logged.has(k)) done++; else if (k >= today) left++;
  }
  const required = Math.min(h.target_per_week, possible);
  return { done, required, status: done >= required ? "met" : done + left < required ? "failed" : "pending" } as const;
}

/** Daily streak in days for daily and quit habits, in weeks for habits with a weekly target.
 *  Today (or this week) still pending never breaks a streak. */
export function streaks(h: Habit, logged: Set<string>, today: string) {
  if (isWeekly(h)) {
    const first = mondayOf(h.started_on), now = mondayOf(today);
    let cur = 0;
    for (let w = now; w >= first; w = shift(w, -7)) {
      const s = weekInfo(h, logged, w, today).status;
      if (s === "met") cur++; else if (s === "pending" && w === now) continue; else break;
    }
    let best = 0, run = 0;
    for (let w = first; w <= now; w = shift(w, 7)) { const s = weekInfo(h, logged, w, today).status; if (s === "met") best = Math.max(best, ++run); else if (s === "failed") run = 0; }
    return { cur, best: Math.max(best, cur), unit: "w" as const };
  }
  let cur = 0, d = today;
  if (dayState(h, logged, d, today) === "open") d = shift(d, -1);
  while (good(dayState(h, logged, d, today))) { cur++; d = shift(d, -1); }
  let best = 0, run = 0;
  for (let k = h.started_on; k <= today; k = shift(k, 1)) { if (good(dayState(h, logged, k, today))) best = Math.max(best, ++run); else run = 0; }
  return { cur, best: Math.max(best, cur), unit: "d" as const };
}

/** This week's progress. build: done days out of the (prorated) target. quit: clean days out of the days since the start. */
export function weekCount(h: Habit, logged: Set<string>, today: string) {
  const ws = mondayOf(today);
  if (h.kind === "build") { const { done, required } = weekInfo(h, logged, ws, today); return { done, required }; }
  let done = 0, required = 0;
  for (let k = ws; k <= shift(ws, 6); k = shift(k, 1)) { if (k < h.started_on) continue; required++; if (k <= today && !logged.has(k)) done++; }
  return { done, required };
}

export function dayScore(items: { h: Habit; set: Set<string> }[], day: string, today: string) {
  let ok = 0, total = 0;
  for (const i of items) {
    const s = dayState(i.h, i.set, day, today);
    if (good(s)) { ok++; total++; } else if (s === "miss" || s === "slip") total++;
  }
  return { ok, total };
}

export function pep(done: number, total: number, streak: number) {
  if (!total) return streak ? `${streak}-day streak. Keep it going.` : "Add a habit and start a streak.";
  if (done === total) return "All done today. Great work.";
  if (!done) return streak ? `Don't break your streak. One small win first.` : "Start with one small win.";
  return `${total - done} to go. You're on a roll.`;
}

export function useHabits() {
  const hs = useRows<Habit>("habits", "created_at"), ls = useRows<HabitLog>("habit_logs", "logged_on");
  const today = dkey(new Date()), habits = hs.data ?? [], logs = ls.data ?? [];
  const items = habits.map((h) => {
    const set = new Set(logs.filter((l) => l.habit_id === h.id).map((l) => l.logged_on));
    return { h, set, state: dayState(h, set, today, today), ...streaks(h, set, today), week: weekCount(h, set, today) };
  });
  const build = items.filter((i) => i.h.kind === "build"), quit = items.filter((i) => i.h.kind === "quit");
  const days = Math.max(0, ...items.filter((i) => i.unit === "d").map((i) => i.cur)), weeks = Math.max(0, ...items.filter((i) => i.unit === "w").map((i) => i.cur));
  const streak = days || !weeks ? { n: days, unit: "d" as const } : { n: weeks, unit: "w" as const };
  return {
    items, build, quit, today, logs, streak,
    streakLabel: `${streak.n}-${streak.unit === "d" ? "day" : "week"} streak`,
    done: build.filter((i) => i.state === "done").length,
    bestStreak: streak.n,
    loading: hs.isLoading || ls.isLoading,
    error: hs.error ?? ls.error,
  };
}

/** Check a habit off (or undo it) for a day. For quit habits a log means a slip. */
export function useToggleLog(logs: HabitLog[]) {
  const W = useWrite("habit_logs");
  return {
    toggle: (h: Habit, day: string) => {
      const hit = logs.find((l) => l.habit_id === h.id && l.logged_on === day);
      if (hit) W.remove.mutate(hit.id); else W.insert.mutate({ habit_id: h.id, logged_on: day });
    },
    busy: W.insert.isPending || W.remove.isPending,
    error: W.insert.error ?? W.remove.error,
  };
}
