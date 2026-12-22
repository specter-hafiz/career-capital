"use client";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Gauge } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { useCapacity } from "@/lib/capacity";
import { createClient } from "@/lib/supabase/client";

/** Your real limits: how many hours you can genuinely work, and how long a focus session and break last. */
export function CapacitySettings() {
  const c = useCapacity(), qc = useQueryClient();
  // Opens itself while you are on the defaults, then follows you: saving keeps it open so you see the confirmation.
  const [open, setOpen] = useState<boolean | null>(null);
  const save = useMutation({
    mutationFn: async (v: { weekly_hours: number; daily_hours: number; focus_minutes: number; break_minutes: number }) => {
      const { error } = await createClient().from("capacity").upsert(v, { onConflict: "user_id" });
      if (error) throw error;
    },
    onSuccess: () => { setOpen(true); return qc.invalidateQueries({ queryKey: ["capacity"] }); },
  });
  return (
    <details open={open ?? (!c.loading && c.isDefault && !c.error)} onToggle={(e) => setOpen(e.currentTarget.open)} className="group rounded-lg border bg-card">
      <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1 px-5 py-3 text-sm font-medium [&::-webkit-details-marker]:hidden">
        <Gauge className="size-4 text-primary" />Capacity and focus settings
        <span className="text-xs font-normal text-muted-foreground">{c.weekly} h/week · {c.daily} h/day · {c.focusMin} min focus · {c.breakMin} min break{c.isDefault && " (defaults)"}</span>
      </summary>
      <form key={`${c.weekly}-${c.daily}-${c.focusMin}-${c.breakMin}`} className="grid grid-cols-2 items-end gap-3 border-t px-5 py-4 lg:grid-cols-[1fr_1fr_1fr_1fr_auto]" onSubmit={(e) => {
        e.preventDefault(); const f = new FormData(e.currentTarget);
        save.mutate({ weekly_hours: Number(f.get("w")), daily_hours: Number(f.get("d")), focus_minutes: Number(f.get("f")), break_minutes: Number(f.get("b")) });
      }}>
        <Field label="Weekly capacity (hours)"><Input name="w" type="number" min={1} max={168} step={0.5} defaultValue={c.weekly} required /></Field>
        <Field label="Daily capacity (hours)"><Input name="d" type="number" min={0.5} max={24} step={0.5} defaultValue={c.daily} required /></Field>
        <Field label="Focus session (min)"><Input name="f" type="number" min={5} max={180} step={5} defaultValue={c.focusMin} required /></Field>
        <Field label="Break (min)"><Input name="b" type="number" min={1} max={60} defaultValue={c.breakMin} required /></Field>
        <Button className="col-span-2 lg:col-span-1" disabled={save.isPending}>{save.isPending ? "Saving…" : save.isSuccess ? "Saved ✓" : "Save"}</Button>
        <p className="col-span-2 text-xs text-muted-foreground lg:col-span-5">Capacity is the focused work you can realistically do, not hours at your desk. The board and Today page warn you when you plan more than this.</p>
        {(c.error || save.error) && <p role="alert" className="col-span-2 text-sm text-destructive lg:col-span-5">{(save.error ?? c.error)?.message}. If the table is missing, run supabase/phase2.sql in the Supabase SQL editor.</p>}
      </form>
    </details>
  );
}
