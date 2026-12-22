"use client";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Copy, Plus, RotateCcw, Settings2, Trash2 } from "lucide-react";
import { ExpenseForm } from "@/components/expense-form";
import { PageHeader } from "@/components/page-header";
import { Tabs } from "@/components/tabs";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { useWrite } from "@/lib/data";
import { addMonths, CATS, CURRENCIES, CURRENCY_NAMES, monthLabel, monthRange, nextDue, savingStatus, useMoney } from "@/lib/money";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

const catLabel = (id: string) => CATS.find((c) => c.id === id)?.label ?? "Other";
const dayLabel = (d: string) => new Date(d + "T00:00").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
const TONE: Record<string, string> = { Complete: "text-ok", "On track": "text-ok", Slipping: "text-warn", Behind: "text-destructive" };
const KIND_LABEL = { past: "Closed month", current: "This month", future: "Planning ahead" } as const;

export default function Money() {
  const curMonth = new Date().toLocaleDateString("en-CA").slice(0, 7);
  const [month, setMonth] = useState(curMonth), [tab, setTab] = useState("spending"), [open, setOpen] = useState<boolean | null>(null);
  const M = useMoney(month), { stats: s, fmt, today, currency, budget, hasBudget, kind } = M;
  const X = useWrite("expenses"), B = useWrite("bills"), S = useWrite("savings_goals"), C = useWrite("savings_contributions"), MB = useWrite("month_budgets");
  const qc = useQueryClient(), range = monthRange(month, today);
  const prevRow = M.monthRows.find((r) => r.month === addMonths(month, -1)), thisRow = M.monthRows.find((r) => r.month === month);

  const save = useMutation({
    mutationFn: async (v: { amount: number; savings_target: number; currency: string }) => {
      const sb = createClient();
      const a = await sb.from("month_budgets").upsert({ month, amount: v.amount, savings_target: v.savings_target }, { onConflict: "user_id,month" });
      if (a.error) throw a.error;
      // The first budget you set also becomes the default for months you haven't set up.
      const b = await sb.from("money_settings").upsert({ monthly_budget: M.defaultBudget > 0 ? M.defaultBudget : v.amount, currency: v.currency }, { onConflict: "user_id" });
      if (b.error) throw b.error;
    },
    onSuccess: () => { setOpen(true); qc.invalidateQueries({ queryKey: ["money_settings"] }); return qc.invalidateQueries({ queryKey: ["month_budgets"] }); },
  });
  const failure = M.error ?? M.extrasError ?? save.error ?? X.remove.error ?? B.insert.error ?? B.remove.error ?? S.insert.error ?? S.remove.error ?? C.insert.error ?? C.remove.error ?? MB.remove.error;
  const later = new Date(Date.now() + 180 * 864e5).toLocaleDateString("en-CA");
  const used = budget ? Math.min(1, (s.spent + s.billsTotal) / budget) : 0, billsPart = budget ? Math.min(1, s.billsTotal / budget) : 0;
  const bills = M.bills.map((b) => ({ b, ...nextDue(b.due_day, today) })).sort((a, b) => a.inDays - b.inDays);
  const catMax = Math.max(1, ...s.byCat.map((c) => c.total));
  const monthContribs = M.contributions.filter((c) => c.made_on.startsWith(month)).sort((a, b) => b.made_on.localeCompare(a.made_on));
  const goalName = (id: string) => M.savings.find((g) => g.id === id)?.title ?? "Savings goal";
  const left = s.leftToday, delta = budget - s.billsTotal - s.spent;

  const subtitle = !hasBudget ? `Set a budget for ${monthLabel(month)} to get started.` : kind === "current" ? (s.overBudget ? "You're over budget this month. Pause non-essentials." : left >= 0 ? `You can spend ${fmt(left, true)} more today.` : `${fmt(-left, true)} over today's allowance. Tomorrow's is adjusted.`) : kind === "past" ? (delta >= 0 ? `Closed ${fmt(delta, true)} under budget.` : `Closed ${fmt(-delta, true)} over budget.`) : `Planning ${monthLabel(month)}.`;

  return (
    <div className="space-y-6">
      <PageHeader title="Money" subtitle={subtitle}>
        <div className="flex items-center gap-1.5" role="group" aria-label="Choose month">
          <Button size="icon" variant="outline" aria-label="Previous month" onClick={() => setMonth(addMonths(month, -1))}><ChevronLeft /></Button>
          <label className="relative grid h-9 min-w-40 cursor-pointer place-items-center rounded-md border bg-card px-3 text-sm font-semibold hover:bg-muted">
            <span aria-live="polite">{monthLabel(month)}</span>
            <input type="month" aria-label="Pick a month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0" />
          </label>
          <Button size="icon" variant="outline" aria-label="Next month" onClick={() => setMonth(addMonths(month, 1))}><ChevronRight /></Button>
          {month !== curMonth && <Button size="sm" variant="ghost" onClick={() => setMonth(curMonth)}>This month</Button>}
        </div>
      </PageHeader>
      {failure && <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">Something went wrong: {failure.message}. If a table is missing, run supabase/phase3.sql, then supabase/phase5.sql, in the Supabase SQL editor.</p>}

      {/* The one number that matters for this month */}
      <Card className="hero">
        <CardContent className="space-y-4 py-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-primary">{KIND_LABEL[kind]}</p>
              <p className={cn("text-5xl font-semibold tracking-tight", (s.overBudget || (kind === "current" && left < 0)) && "text-destructive")}>
                {!hasBudget ? "–" : kind === "current" ? fmt(Math.max(0, left), true) : kind === "past" ? fmt(Math.abs(delta), true) : fmt(s.safeToday, true)}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {!hasBudget ? "No budget set for this month" : kind === "current" ? `safe to spend today · of ${fmt(s.safeToday, true)} a day · ${s.daysLeft} days left` : kind === "past" ? (delta >= 0 ? "left unspent" : "over budget") : `a day, after ${fmt(s.billsTotal, true)} of bills`}
              </p>
            </div>
            <div className="text-right text-sm text-muted-foreground">
              <p>{fmt(s.spent)} spent · {fmt(s.billsTotal)} bills</p>
              {hasBudget && <p>of {fmt(budget)} budget{!M.explicit && <span title="Using your default budget"> (default)</span>}</p>}
              {kind === "current" && (hasBudget || s.spent > 0) && <p>on pace to finish at {fmt(s.projected, true)}</p>}
            </div>
          </div>
          {hasBudget && (
            <div className="relative h-3 overflow-hidden rounded-full bg-background/70" title={kind === "current" ? "The marker shows how far through the month you are" : undefined}>
              <div className="absolute inset-y-0 left-0 bg-muted-foreground/35" style={{ width: `${billsPart * 100}%` }} />
              <div className={cn("absolute inset-y-0 transition-all", s.budgetLeft < 0 ? "bg-destructive" : "bg-primary")} style={{ left: `${billsPart * 100}%`, width: `${Math.max(0, used - billsPart) * 100}%` }} />
              {kind === "current" && <div className="absolute inset-y-0 w-0.5 bg-foreground/70" style={{ left: `${s.elapsed * 100}%` }} />}
            </div>
          )}
        </CardContent>
      </Card>

      <details open={open ?? (!M.loading && !hasBudget && !M.error)} onToggle={(e) => setOpen(e.currentTarget.open)} className="group rounded-lg border bg-card">
        <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1 px-5 py-3 text-sm font-medium [&::-webkit-details-marker]:hidden">
          <Settings2 className="size-4 text-primary" />Budget for {monthLabel(month)}
          <span className="text-xs font-normal text-muted-foreground">{hasBudget ? `${fmt(budget, true)}${M.savingsTarget ? ` · save ${fmt(M.savingsTarget, true)}` : ""}${M.explicit ? "" : " (default)"}` : "not set"}</span>
        </summary>
        <form key={`${month}-${budget}-${M.savingsTarget}-${currency}-${M.explicit}`} className="grid grid-cols-2 items-end gap-3 border-t px-5 py-4 sm:grid-cols-[1fr_1fr_1fr_auto]" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); save.mutate({ amount: Number(f.get("b")), savings_target: Number(f.get("t") || 0), currency: String(f.get("c")) }); }}>
          <Field label={`Spending budget for ${monthLabel(month)}`} className="col-span-2 sm:col-span-1"><Input name="b" type="number" min={0} step={1} inputMode="decimal" defaultValue={hasBudget ? budget : ""} placeholder="e.g. 1500" required /></Field>
          <Field label="Savings target for the month"><Input name="t" type="number" min={0} step={1} inputMode="decimal" defaultValue={M.savingsTarget || ""} placeholder="Optional" /></Field>
          <Field label="Currency"><Select name="c" defaultValue={currency}>{CURRENCIES.map((c) => <option key={c} value={c}>{CURRENCY_NAMES[c] ? `${c} · ${CURRENCY_NAMES[c]}` : c}</option>)}</Select></Field>
          <Button className="col-span-2 sm:col-span-1" disabled={save.isPending}>{save.isPending ? "Saving…" : save.isSuccess ? "Saved ✓" : "Save"}</Button>
          <div className="col-span-2 flex flex-wrap items-center gap-2 sm:col-span-4">
            {!M.explicit && prevRow && <Button type="button" size="sm" variant="outline" onClick={() => save.mutate({ amount: Number(prevRow.amount), savings_target: Number(prevRow.savings_target), currency })}><Copy />Copy {monthLabel(prevRow.month)}'s budget</Button>}
            {thisRow && <Button type="button" size="sm" variant="ghost" onClick={() => MB.remove.mutate(thisRow.id)}><RotateCcw />Use my default instead</Button>}
            <p className="text-xs text-muted-foreground">Every month can have its own budget. Months you haven't set use your default{M.defaultBudget > 0 ? ` of ${fmt(M.defaultBudget, true)}` : ""}. Nothing is linked to a bank.</p>
          </div>
        </form>
      </details>

      <Tabs label="Money sections" value={tab} onChange={setTab} tabs={[{ id: "spending", label: "Spending", count: s.entries.length }, { id: "savings", label: "Savings", count: M.savings.length }, { id: "bills", label: "Bills", count: M.bills.length }]} />

      {tab === "spending" && (
        <div role="tabpanel" id="panel-spending" aria-labelledby="tab-spending" className="animate-rise grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <Card><CardHeader><CardTitle>Add an expense</CardTitle></CardHeader><CardContent><ExpenseForm month={month} /></CardContent></Card>
            <Card>
              <CardHeader><CardTitle>{monthLabel(month)} expenses</CardTitle><span className="text-xs text-muted-foreground">{s.entries.length} entr{s.entries.length === 1 ? "y" : "ies"}</span></CardHeader>
              <ul className="divide-y pt-2">
                {[...s.entries].reverse().slice(0, 40).map((e) => (
                  <li key={e.id} className="flex items-center gap-3 px-5 py-2.5 text-sm">
                    <span className="w-24 shrink-0 text-xs text-muted-foreground">{dayLabel(e.spent_on)}</span>
                    <span className="rounded bg-muted px-1.5 text-xs">{catLabel(e.category)}</span>
                    <span className="min-w-0 flex-1 truncate text-muted-foreground">{e.note}</span>
                    <span className="font-medium tabular-nums">{fmt(Number(e.amount))}</span>
                    <Button size="icon" variant="ghost" aria-label={`Delete expense ${fmt(Number(e.amount))} ${catLabel(e.category)}`} onClick={() => X.remove.mutate(e.id)}><Trash2 /></Button>
                  </li>
                ))}
                {!s.entries.length && <li className="px-5 py-6 text-center text-sm text-muted-foreground">{kind === "future" ? "Nothing yet. This month hasn't started." : "Nothing logged in this month."}</li>}
              </ul>
              {s.entries.length > 40 && <p className="border-t px-5 py-2 text-xs text-muted-foreground">Showing the latest 40 of {s.entries.length}.</p>}
            </Card>
          </div>
          <Card className="h-fit">
            <CardHeader><CardTitle>Where it went</CardTitle></CardHeader>
            <CardContent>
              {s.byCat.length ? <ul className="space-y-3">{s.byCat.map((c) => (
                <li key={c.id} className="space-y-1"><div className="flex justify-between text-sm"><span>{c.label}</span><span className="text-muted-foreground">{fmt(c.total)}</span></div><div className="h-1.5 rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${(c.total / catMax) * 100}%` }} /></div></li>
              ))}</ul> : <p className="text-sm text-muted-foreground">Your categories appear here once you log spending.</p>}
            </CardContent>
          </Card>
        </div>
      )}

      {tab === "savings" && (
        <div role="tabpanel" id="panel-savings" aria-labelledby="tab-savings" className="animate-rise space-y-6">
          <Card>
            <CardContent className="space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2"><div><p className="text-xs font-semibold uppercase tracking-wider text-primary">Saved in {monthLabel(month)}</p><p className="text-3xl font-semibold tracking-tight">{fmt(M.savedThisMonth, true)}</p></div>
                {M.savingsTarget > 0 && <p className="text-sm text-muted-foreground">{M.savedThisMonth >= M.savingsTarget ? `Target of ${fmt(M.savingsTarget, true)} reached` : `${fmt(M.savingsTarget - M.savedThisMonth, true)} to go of your ${fmt(M.savingsTarget, true)} target`}</p>}</div>
              {M.savingsTarget > 0 && <div className="h-2.5 rounded-full bg-muted"><div className="h-full rounded-full bg-ok transition-all" style={{ width: `${Math.min(100, (M.savedThisMonth / M.savingsTarget) * 100)}%` }} /></div>}
              {M.savingsTarget === 0 && <p className="text-xs text-muted-foreground">Set a savings target for this month in the budget settings above to track it here.</p>}
              {monthContribs.length > 0 && <ul className="divide-y rounded-md border">{monthContribs.map((c) => (
                <li key={c.id} className="flex items-center gap-3 px-3 py-2 text-sm"><span className="w-24 shrink-0 text-xs text-muted-foreground">{dayLabel(c.made_on)}</span><span className="min-w-0 flex-1 truncate">{goalName(c.goal_id)}</span><span className="font-medium tabular-nums">{fmt(Number(c.amount))}</span>
                  <Button size="icon" variant="ghost" aria-label={`Delete saving ${fmt(Number(c.amount))} on ${c.made_on}`} onClick={() => C.remove.mutate(c.id)}><Trash2 /></Button></li>))}</ul>}
            </CardContent>
          </Card>

          <div className="grid gap-4 md:grid-cols-2">
            {M.savings.map((g) => {
              const st = savingStatus({ ...g, saved: g.total }, today), inMonth = M.contributions.filter((c) => c.goal_id === g.id && c.made_on.startsWith(month)).reduce((a, c) => a + Number(c.amount), 0);
              return (
                <Card key={g.id} className="lift"><CardContent className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0"><h3 className="truncate text-sm font-semibold">{g.title}</h3><p className="text-xs text-muted-foreground">Due {dayLabel(g.deadline)}</p></div>
                    <div className="flex shrink-0 items-center gap-2"><span className={cn("rounded-full bg-muted px-2 py-0.5 text-xs font-medium", TONE[st.label])}>{st.label}</span>
                      <button aria-label={`Delete savings goal ${g.title}`} className="text-muted-foreground hover:text-destructive" onClick={() => { if (confirm(`Delete "${g.title}" and its contributions?`)) S.remove.mutate(g.id); }}><Trash2 className="size-4" /></button></div>
                  </div>
                  {g.description && <p className="line-clamp-2 text-sm text-muted-foreground">{g.description}</p>}
                  <div className="relative h-2 rounded-full bg-muted" title="The marker shows where you should be by today"><div className="h-full rounded-full bg-ok transition-all" style={{ width: `${st.progress * 100}%` }} /><div className="absolute -top-1 h-4 w-0.5 bg-foreground/70" style={{ left: `${st.elapsed * 100}%` }} /></div>
                  <div className="flex justify-between text-xs text-muted-foreground"><span>{fmt(g.total)} of {fmt(Number(g.target))}</span><span>{st.label === "Complete" ? "Goal reached" : `save ${fmt(st.perWeek, true)}/week`}</span></div>
                  {inMonth > 0 && <p className="text-xs"><b className="font-medium text-ok">+{fmt(inMonth)}</b> <span className="text-muted-foreground">in {monthLabel(month)}</span></p>}
                  {range.open ? (
                    <form className="grid grid-cols-[1fr_1fr_auto] gap-2" onSubmit={(e) => { e.preventDefault(); const el = e.currentTarget, f = new FormData(el); C.insert.mutate({ goal_id: g.id, amount: Number(f.get("a")), made_on: String(f.get("d")) }); el.reset(); }}>
                      <Input name="a" type="number" min={0.01} step={0.01} placeholder="Amount" aria-label={`Add to ${g.title}`} required />
                      <Input name="d" type="date" defaultValue={range.max} min={range.start} max={range.max} aria-label={`Date saved for ${g.title}`} required />
                      <Button size="sm" variant="outline"><Plus />Save</Button>
                    </form>
                  ) : <p className="text-xs text-muted-foreground">You can record savings once {monthLabel(month)} begins.</p>}
                </CardContent></Card>
              );
            })}
          </div>
          <details className="group rounded-lg border bg-card" open={!M.loading && !M.savings.length && !M.error}>
            <summary className="flex cursor-pointer list-none items-center gap-2 px-5 py-3 text-sm font-medium [&::-webkit-details-marker]:hidden"><Plus className="size-4 text-primary transition-transform group-open:rotate-45" />Add savings goal</summary>
            <form className="grid grid-cols-2 items-end gap-3 border-t px-5 py-4 lg:grid-cols-[2fr_1fr_1fr_1fr]" onSubmit={(e) => { e.preventDefault(); const el = e.currentTarget, f = new FormData(el), d = String(f.get("x") ?? "").trim(); S.insert.mutate({ title: String(f.get("t")).trim(), target: Number(f.get("g")), saved: Number(f.get("s") || 0), deadline: String(f.get("d")), ...(d && { description: d }) }); el.reset(); }}>
              <Field label="Goal" className="col-span-2 lg:col-span-1"><Input name="t" placeholder="Emergency fund, new laptop…" required /></Field>
              <Field label="Target amount"><Input name="g" type="number" min={1} step={0.01} required /></Field>
              <Field label="Already saved"><Input name="s" type="number" min={0} step={0.01} placeholder="0" /></Field>
              <Field label="Deadline"><Input name="d" type="date" defaultValue={later} min={today} required /></Field>
              <Field label="Description (optional)" className="col-span-2 lg:col-span-4"><Textarea name="x" placeholder="What is it for?" className="min-h-14" /></Field>
              <Button className="col-span-2 lg:col-span-4"><Plus />Add savings goal</Button>
            </form>
          </details>
        </div>
      )}

      {tab === "bills" && (
        <Card role="tabpanel" id="panel-bills" aria-labelledby="tab-bills" className="animate-rise max-w-xl">
          <CardHeader><CardTitle>Fixed bills</CardTitle><span className="text-xs text-muted-foreground">Reserved from every month's budget</span></CardHeader>
          <ul className="divide-y pt-2">
            {bills.map(({ b, inDays, date }) => (
              <li key={b.id} className="flex items-center gap-2 px-5 py-2.5 text-sm">
                <div className="min-w-0 flex-1"><div className="truncate font-medium">{b.title}</div><div className={cn("text-xs", inDays <= 3 ? "text-warn" : "text-muted-foreground")}>{inDays === 0 ? "Due today" : inDays === 1 ? "Due tomorrow" : `Due in ${inDays} days`} · {dayLabel(date)}</div></div>
                <span className="tabular-nums">{fmt(Number(b.amount))}</span>
                <Button size="icon" variant="ghost" aria-label={`Delete bill ${b.title}`} onClick={() => B.remove.mutate(b.id)}><Trash2 /></Button>
              </li>
            ))}
            {!bills.length && <li className="px-5 py-4 text-sm text-muted-foreground">Rent, subscriptions, phone. Add them so your daily number stays honest.</li>}
          </ul>
          <form className="grid grid-cols-6 gap-2 border-t px-5 py-3" onSubmit={(e) => { e.preventDefault(); const el = e.currentTarget, f = new FormData(el); B.insert.mutate({ title: String(f.get("t")).trim(), amount: Number(f.get("a")), due_day: Number(f.get("d")) }); el.reset(); }}>
            <Input name="t" placeholder="Bill name" aria-label="Bill name" className="col-span-6" required />
            <Input name="a" type="number" min={0.01} step={0.01} placeholder="Amount" aria-label="Bill amount" className="col-span-3" required />
            <Input name="d" type="number" min={1} max={31} placeholder="Due day" aria-label="Day of month due" className="col-span-3" required />
            <Button className="col-span-6" size="sm"><Plus />Add bill</Button>
          </form>
        </Card>
      )}
    </div>
  );
}
