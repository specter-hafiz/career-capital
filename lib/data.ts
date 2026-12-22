"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";

export type Col = "backlog" | "week" | "doing" | "done";
export const COLS: [Col, string][] = [["backlog", "Backlog"], ["week", "This week"], ["doing", "Doing"], ["done", "Done"]];
import type { Area } from "@/lib/areas";
export type Goal = { id: string; title: string; target_hours: number; start_date: string; end_date: string; area: Area | null; description?: string };
export type Card = { id: string; goal_id: string | null; title: string; kind: string; est_hours: number; col: Col; position: number; area: Area | null; focus_on: string | null };
export type Log = { id: string; card_id: string; hours: number; logged_on: string; source?: string };

const sb = createClient();
const DAY = 864e5;

export function useRows<T>(table: string, order: string) {
  return useQuery({
    queryKey: [table],
    queryFn: async () => {
      const { data, error } = await sb.from(table).select("*").order(order);
      if (error) throw error;
      return data as T[];
    },
  });
}

export function useWrite(table: string) {
  const qc = useQueryClient();
  const settle = { onSettled: () => qc.invalidateQueries({ queryKey: [table] }) };
  return {
    insert: useMutation({ mutationFn: async (row: object) => { const { error } = await sb.from(table).insert(row); if (error) throw error; }, ...settle }),
    update: useMutation({
      mutationFn: async ({ id, ...patch }: { id: string } & Record<string, unknown>) => { const { error } = await sb.from(table).update(patch).eq("id", id); if (error) throw error; },
      onMutate: async (v) => { // optimistic: cards move instantly
        await qc.cancelQueries({ queryKey: [table] });
        qc.setQueryData<{ id: string }[]>([table], (o) => o?.map((r) => (r.id === v.id ? { ...r, ...v } : r)));
      },
      ...settle,
    }),
    remove: useMutation({ mutationFn: async (id: string) => { const { error } = await sb.from(table).delete().eq("id", id); if (error) throw error; }, ...settle }),
  };
}

export const loggedFor = (logs: Log[], cardId: string) => logs.filter((l) => l.card_id === cardId).reduce((a, l) => a + Number(l.hours), 0);

/** Closeness: effort done vs. time elapsed. pace 1 = exactly on schedule. */
export function stats(g: Goal, cards: Card[], logs: Log[]) {
  const cs = cards.filter((c) => c.goal_id === g.id);
  const effort = cs.reduce((a, c) => { const l = loggedFor(logs, c.id); return a + (c.col === "done" ? Math.max(Number(c.est_hours), l) : l); }, 0);
  const progress = Math.min(1, effort / Number(g.target_hours));
  const s = Date.parse(g.start_date), e = Date.parse(g.end_date);
  const elapsed = Math.max(0, Math.min(1, (Date.now() - s) / Math.max(1, e - s)));
  const pace = elapsed < 0.03 ? 1 : progress / elapsed;
  const weeks = Math.max(0.5, (e - Date.now()) / (7 * DAY));
  const status = progress >= 1 ? { label: "Complete", tone: "text-ok" } : pace >= 0.9 ? { label: "On track", tone: "text-ok" } : pace >= 0.6 ? { label: "Slipping", tone: "text-warn" } : { label: "Behind", tone: "text-destructive" };
  return { cs, effort, progress, elapsed, pace, perWeek: Math.max(0, Number(g.target_hours) - effort) / weeks, status };
}

export const closeness = (goals: Goal[], cards: Card[], logs: Log[]) =>
  goals.length ? goals.reduce((a, g) => a + Math.min(1, stats(g, cards, logs).pace), 0) / goals.length : 0;

const iso = (d: Date) => d.toLocaleDateString("en-CA");
const monday = (d: Date) => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return iso(x); };
export function weekly(logs: Log[], n = 8) {
  const out = Array.from({ length: n }, (_, i) => ({ week: monday(new Date(Date.now() - 7 * DAY * (n - 1 - i))), hours: 0 }));
  logs.forEach((l) => { const w = out.find((o) => o.week === monday(new Date(l.logged_on + "T00:00"))); if (w) w.hours += Number(l.hours); });
  return out.map((o) => ({ ...o, label: o.week.slice(5) }));
}

export function nudges(goals: Goal[], cards: Card[], logs: Log[], budget = 15) {
  const out: string[] = [];
  goals.forEach((g) => {
    const s = stats(g, cards, logs), active = s.cs.filter((c) => c.col === "week" || c.col === "doing").length;
    if (!s.cs.length) out.push(`“${g.title}” has no cards yet. Break it into two or three concrete tasks.`);
    else if (s.status.label !== "On track" && s.status.label !== "Complete" && !active) out.push(`“${g.title}” is ${s.status.label.toLowerCase()} and nothing for it is in This week or Doing.`);
    else if (s.status.label === "Behind") out.push(`“${g.title}” needs ${s.perWeek.toFixed(1)} h/week to finish on time. Extend the deadline or cut scope.`);
  });
  const load = cards.filter((c) => c.col === "week" || c.col === "doing").reduce((a, c) => a + Math.max(0, Number(c.est_hours) - loggedFor(logs, c.id)), 0);
  if (load > budget) out.push(`This week holds ${load.toFixed(1)} h of planned work against your ${budget} h capacity. Move some back to Backlog.`);
  if (cards.filter((c) => c.col === "doing").length > 2) out.push("Doing has more than two cards. Finish one before starting another.");
  return out;
}
