"use client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRows } from "@/lib/data";
import { createClient } from "@/lib/supabase/client";

export type Note = { id: string; day: string; wins: string; gratitude: string };

/** The evening note for a day: one win and one thing you're grateful for. */
export function useDailyNote(day: string) {
  const q = useRows<Note>("daily_notes", "day"), qc = useQueryClient();
  const note = (q.data ?? []).find((n) => n.day === day);
  const save = useMutation({
    mutationFn: async (v: { wins: string; gratitude: string }) => {
      const { error } = await createClient().from("daily_notes").upsert({ day, ...v }, { onConflict: "user_id,day" });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["daily_notes"] }),
  });
  return { note, saved: !!note && !!(note.wins || note.gratitude), save, loading: q.isLoading, error: q.error };
}
