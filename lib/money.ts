"use client";
import { useRows } from "@/lib/data";
import { dkey } from "@/lib/habits";
import { budgetFor, fmtMoney, goalSaved, savedInMonth, spendStats, type Bill, type Contribution, type Expense, type MonthBudget, type Saving, type Settings } from "@/lib/money-calc";

export * from "@/lib/money-calc";

/** Money for one month ('YYYY-MM'); the current month when none is given. */
export function useMoney(monthArg?: string) {
  const st = useRows<Settings>("money_settings", "user_id"), ex = useRows<Expense>("expenses", "spent_on"), bl = useRows<Bill>("bills", "due_day"), sv = useRows<Saving>("savings_goals", "created_at");
  const mb = useRows<MonthBudget>("month_budgets", "month"), cn = useRows<Contribution>("savings_contributions", "made_on");
  const today = dkey(new Date()), month = monthArg ?? today.slice(0, 7);
  const settings = st.data?.[0], defaultBudget = Number(settings?.monthly_budget ?? 0), currency = settings?.currency ?? "USD";
  const expenses = ex.data ?? [], bills = bl.data ?? [], monthRows = mb.data ?? [], contributions = cn.data ?? [];
  const b = budgetFor(month, monthRows, defaultBudget), stats = spendStats(today, b.amount, expenses, bills, month);
  const savings = (sv.data ?? []).map((g) => ({ ...g, total: goalSaved(g, contributions) }));
  return {
    today, month, kind: stats.kind, currency, defaultBudget, budget: b.amount, hasBudget: b.amount > 0, explicit: b.explicit, savingsTarget: b.savingsTarget,
    expenses, bills, savings, contributions, monthRows, savedThisMonth: savedInMonth(contributions, month), stats,
    fmt: (n: number, round = false) => fmtMoney(n, currency, round),
    loading: st.isLoading || ex.isLoading || bl.isLoading || sv.isLoading,
    error: st.error ?? ex.error ?? bl.error ?? sv.error,   // the original money tables
    extrasError: mb.error ?? cn.error,                      // monthly budgets and contributions (need supabase/phase5.sql)
  };
}
