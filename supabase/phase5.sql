-- Phase 5: goal descriptions, a budget for any month, and dated savings contributions.
-- Run once in the Supabase SQL editor (after the earlier files; schema.sql ends with a copy for new projects).

-- A short "why this matters / what done looks like" on goals and savings goals.
alter table goals add column description text not null default '';
alter table savings_goals add column description text not null default '';

-- A budget and savings target for a specific month ('YYYY-MM'). Months without a row use your default budget.
create table month_budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  month text not null check (month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  amount numeric not null default 0 check (amount >= 0),
  savings_target numeric not null default 0 check (savings_target >= 0),
  unique (user_id, month)
);

-- Money put toward a savings goal, with the date, so each month shows what you saved.
-- A goal's total is its "already saved" opening amount plus all of its contributions.
create table savings_contributions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  goal_id uuid not null references savings_goals on delete cascade,
  amount numeric not null check (amount > 0),
  made_on date not null default current_date
);
create index on savings_contributions (user_id, made_on);

alter table month_budgets enable row level security;
alter table savings_contributions enable row level security;
create policy "own month budgets" on month_budgets for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own savings contributions" on savings_contributions for all using (user_id = auth.uid()) with check (user_id = auth.uid());
