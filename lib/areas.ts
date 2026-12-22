"use client";
import { Briefcase, HeartPulse, Sparkles, Users, Wallet } from "lucide-react";
import { useRows, type Card, type Goal, type Log } from "@/lib/data";
import { shift, useHabits } from "@/lib/habits";
import type { Expense } from "@/lib/money-calc";
import type { Interaction } from "@/lib/people-calc";

export const AREAS = [
  { id: "work", label: "Work", icon: Briefcase, hue: 255 },
  { id: "social", label: "Social", icon: Users, hue: 356 },
  { id: "money", label: "Money", icon: Wallet, hue: 172 },
  { id: "health", label: "Health", icon: HeartPulse, hue: 44 },
  { id: "self", label: "Growth", icon: Sparkles, hue: 76 },
] as const;
export type Area = (typeof AREAS)[number]["id"];
export const areaInfo = (a: Area) => AREAS.find((x) => x.id === a)!;
/** An area's colour, from the checked chart palette in globals.css (--area-*), so it is the same everywhere. */
export const areaVar = (a: Area | "none") => `var(--area-${a})`;
/** Ink for text set inside a block of the area's colour. */
export const areaInk = (a: Area | "none") => `var(--area-${a}-ink)`;
export const areaColor = (hue: number) => { const a = AREAS.find((x) => x.hue === hue); return a ? areaVar(a.id) : `oklch(0.62 0.14 ${hue})`; };

/** A card belongs to its own area, else to its goal's area. */
export const effectiveArea = (c: Card, goals: Goal[]): Area | null => c.area ?? goals.find((g) => g.id === c.goal_id)?.area ?? null;

/** Effort per life area over the last `days` days: hours on cards (completed priorities count their estimate) plus habit check-ins (2 check-ins = 1 point, like 1 hour). */
export function useAreaScores(days = 14) {
  const goals = useRows<Goal>("goals", "created_at"), cards = useRows<Card>("cards", "position"), logs = useRows<Log>("time_logs", "logged_on");
  const H = useHabits(), expenses = useRows<Expense>("expenses", "spent_on"), interactions = useRows<Interaction>("interactions", "happened_on");
  const G = goals.data ?? [], K = cards.data ?? [], L = logs.data ?? [];
  const since = shift(H.today, -(days - 1));
  const rows = AREAS.map((a) => ({ ...a, hours: 0, checkins: 0, score: 0 }));
  const by = (a: Area) => rows.find((r) => r.id === a)!;
  const logged = new Map<string, number>();
  for (const l of L) if (l.logged_on >= since) { logged.set(l.card_id, (logged.get(l.card_id) ?? 0) + Number(l.hours)); const c = K.find((x) => x.id === l.card_id), a = c && effectiveArea(c, G); if (a) by(a).hours += Number(l.hours); }
  // A priority completed in the window earns credit for its estimate, even if no time was logged on it.
  for (const c of K) if (c.col === "done" && c.focus_on && c.focus_on >= since) { const a = effectiveArea(c, G); if (a) by(a).hours += Math.max(0, Number(c.est_hours) - (logged.get(c.id) ?? 0)); }
  for (const l of H.logs) if (l.logged_on >= since) { const h = H.items.find((i) => i.h.id === l.habit_id)?.h; if (h && h.kind === "build" && h.area) by(h.area).checkins++; }
  // Tracking your spending is itself a money habit: each day with an expense logged counts as a check-in.
  by("money").checkins += new Set((expenses.data ?? []).filter((e) => e.spent_on >= since).map((e) => e.spent_on)).size;
  // Every time you reach out to someone is a social check-in.
  by("social").checkins += (interactions.data ?? []).filter((i) => i.happened_on >= since && i.happened_on <= H.today).length;
  rows.forEach((r) => { r.score = r.hours + r.checkins / 2; });
  return {
    areas: rows, days, total: rows.reduce((a, r) => a + r.score, 0), neglected: rows.filter((r) => r.score === 0),
    untagged: K.filter((c) => c.col !== "done" && !effectiveArea(c, G)).length + G.filter((g) => !g.area).length + H.items.filter((i) => !i.h.area).length,
    loading: goals.isLoading || cards.isLoading || logs.isLoading || H.loading,
  };
}
