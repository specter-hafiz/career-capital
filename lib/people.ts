"use client";
import { useRows } from "@/lib/data";
import { dkey } from "@/lib/habits";
import { summarize, type Interaction, type Person } from "@/lib/people-calc";

export * from "@/lib/people-calc";

export function usePeople() {
  const pq = useRows<Person>("people", "created_at"), iq = useRows<Interaction>("interactions", "happened_on");
  const today = dkey(new Date()), people = pq.data ?? [], ints = iq.data ?? [];
  return { today, people, ints, ...summarize(people, ints, today), loading: pq.isLoading || iq.isLoading, error: pq.error ?? iq.error };
}
