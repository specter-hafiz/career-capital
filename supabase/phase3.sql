-- Phase 3: money. Run once in the Supabase SQL editor (after the earlier files; schema.sql ends with a copy for new projects).
-- Manual entry only: no bank connections. Every row is private to its owner (RLS).
create table money_settings (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  monthly_budget numeric not null default 0 check (monthly_budget >= 0),
  currency text not null default 'USD'
);
create table expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  amount numeric not null check (amount > 0),
  category text not null default 'other',
  note text not null default '',
  spent_on date not null default current_date
);
create index on expenses (user_id, spent_on);
-- Fixed monthly commitments (rent, subscriptions). They are reserved out of the budget before safe-to-spend is worked out.
create table bills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null,
  amount numeric not null check (amount > 0),
  due_day int not null check (due_day between 1 and 31)
);
create table savings_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null,
  target numeric not null check (target > 0),
  saved numeric not null default 0 check (saved >= 0),
  deadline date not null,
  created_at timestamptz not null default now()
);
alter table money_settings enable row level security;
alter table expenses enable row level security;
alter table bills enable row level security;
alter table savings_goals enable row level security;
create policy "own money settings" on money_settings for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own expenses" on expenses for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own bills" on bills for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own savings goals" on savings_goals for all using (user_id = auth.uid()) with check (user_id = auth.uid());
