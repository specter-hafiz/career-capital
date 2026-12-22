"use client";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/input";
import { useWrite } from "@/lib/data";
import { CATS, monthLabel, monthRange, useMoney } from "@/lib/money";
import { cn } from "@/lib/utils";

/** Log an expense in a few seconds. `compact` hides the date and note (used on Today). `month` records into another month. */
export function ExpenseForm({ compact, month }: { compact?: boolean; month?: string }) {
  const { today, currency } = useMoney(), W = useWrite("expenses");
  const range = monthRange(month ?? today.slice(0, 7), today);
  if (!range.open) return <p className="text-sm text-muted-foreground">{monthLabel(range.start.slice(0, 7))} hasn't started yet. Set its budget above, and record spending once it begins.</p>;
  return (
    <div className="space-y-2">
      <form key={range.max} className={cn("grid grid-cols-2 gap-3 items-end", compact ? "" : "sm:grid-cols-6")} onSubmit={(e) => {
        e.preventDefault();
        const el = e.currentTarget, f = new FormData(el);
        W.insert.mutate({ amount: Number(f.get("amount")), category: f.get("cat"), note: String(f.get("note") ?? "").trim(), spent_on: String(f.get("on") ?? today) });
        el.reset();
      }}>
        <Field label={`Amount (${currency})`} className={compact ? "" : "sm:col-span-2"}><Input name="amount" type="number" min={0.01} step={0.01} inputMode="decimal" placeholder="0.00" required /></Field>
        <Field label="Category" className={compact ? "" : "sm:col-span-2"}><Select name="cat" defaultValue="food">{CATS.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</Select></Field>
        {!compact && <Field label="Date" className="col-span-2 sm:col-span-2"><Input name="on" type="date" defaultValue={range.max} min={range.start} max={range.max} required /></Field>}
        {!compact && <Field label="Note" className="col-span-2 sm:col-span-4"><Input name="note" placeholder="Optional, e.g. lunch with Sam" /></Field>}
        <Button className={compact ? "col-span-2" : "col-span-2 sm:col-span-2"} disabled={W.insert.isPending}><Plus />Add expense</Button>
      </form>
      {W.insert.error && <p role="alert" className="text-sm text-destructive">Couldn't save: {W.insert.error.message}</p>}
    </div>
  );
}
