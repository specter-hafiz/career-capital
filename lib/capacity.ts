"use client";
import { loggedFor, useRows, type Card, type Col, type Log } from "@/lib/data";

export type Capacity = { user_id: string; weekly_hours: number; daily_hours: number; focus_minutes: number; break_minutes: number };
export const DEFAULTS = { weekly: 15, daily: 4, focusMin: 25, breakMin: 5 };

/** Your real limits. Falls back to sensible defaults until you save your own. */
export function useCapacity() {
  const q = useRows<Capacity>("capacity", "user_id"), row = q.data?.[0];
  return {
    weekly: Number(row?.weekly_hours ?? DEFAULTS.weekly), daily: Number(row?.daily_hours ?? DEFAULTS.daily),
    focusMin: Number(row?.focus_minutes ?? DEFAULTS.focusMin), breakMin: Number(row?.break_minutes ?? DEFAULTS.breakMin),
    isDefault: !row, loading: q.isLoading, error: q.error,
  };
}

/** Hours of work still to do on these cards (estimate minus time already logged). */
export const plannedHours = (cards: Card[], logs: Log[]) => cards.reduce((a, c) => a + Math.max(0, Number(c.est_hours) - loggedFor(logs, c.id)), 0);
export const inCols = (cards: Card[], ...cols: Col[]) => cards.filter((c) => cols.includes(c.col));
export const loadTone = (planned: number, cap: number) => (planned > cap ? "bg-destructive" : planned > cap * 0.85 ? "bg-warn" : "bg-primary");
