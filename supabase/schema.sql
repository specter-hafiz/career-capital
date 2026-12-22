-- Run in the Supabase SQL editor. Every row belongs to the signed-in user (RLS).
create table goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null,
  target_hours numeric not null check (target_hours > 0),
  start_date date not null,
  end_date date not null,
  created_at timestamptz not null default now(),
  check (end_date >= start_date)
);
-- Already created the tables? Run once (delete any goal with end before start first):
--   alter table goals add constraint goals_dates_ok check (end_date >= start_date);
create table cards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  goal_id uuid references goals on delete set null,
  title text not null,
  kind text not null default 'task',
  est_hours numeric not null default 1,
  col text not null default 'backlog' check (col in ('backlog','week','doing','done')),
  position double precision not null default 0
);
create table time_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  card_id uuid not null references cards on delete cascade,
  hours numeric not null check (hours > 0),
  logged_on date not null default current_date
);
create index on cards (user_id, col);
create index on time_logs (user_id, logged_on);
alter table goals enable row level security;
alter table cards enable row level security;
alter table time_logs enable row level security;
create policy "own goals" on goals for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own cards" on cards for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own logs" on time_logs for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---- Habits (same as supabase/habits.sql) ----
-- build = a habit to do (a log row means "done that day"); quit = a habit to drop (a log row means "slipped that day").
create table habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null,
  kind text not null default 'build' check (kind in ('build','quit')),
  target_per_week int not null default 7 check (target_per_week between 1 and 7),
  cue text,
  started_on date not null default current_date,
  created_at timestamptz not null default now()
);
create table habit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  habit_id uuid not null references habits on delete cascade,
  logged_on date not null default current_date,
  unique (habit_id, logged_on)
);
create index on habit_logs (user_id, logged_on);
alter table habits enable row level security;
alter table habit_logs enable row level security;
create policy "own habits" on habits for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own habit logs" on habit_logs for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---- Phase 1: areas, top 3, daily notes (same as supabase/phase1.sql) ----
alter table goals  add column area text check (area in ('work','social','money','health','self'));
alter table cards  add column area text check (area in ('work','social','money','health','self'));
alter table habits add column area text check (area in ('work','social','money','health','self'));
-- A card is one of today's top priorities when focus_on = today.
alter table cards  add column focus_on date;

create table daily_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  day date not null,
  wins text not null default '',
  gratitude text not null default '',
  unique (user_id, day)
);
alter table daily_notes enable row level security;
create policy "own notes" on daily_notes for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---- Phase 3: money (same as supabase/phase3.sql) ----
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

-- ---- Phase 2: capacity + focus timer (same as supabase/phase2.sql) ----
create table capacity (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  weekly_hours numeric not null default 15 check (weekly_hours > 0 and weekly_hours <= 168),
  daily_hours numeric not null default 4 check (daily_hours > 0 and daily_hours <= 24),
  focus_minutes int not null default 25 check (focus_minutes between 5 and 180),
  break_minutes int not null default 5 check (break_minutes between 1 and 60)
);
alter table capacity enable row level security;
create policy "own capacity" on capacity for all using (user_id = auth.uid()) with check (user_id = auth.uid());
-- Where a time entry came from, so focus sessions can be counted separately from quick logs.
alter table time_logs add column source text not null default 'manual';

-- ---- Phase 4: people and keep-in-touch (same as supabase/phase4.sql) ----
create table people (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  cadence_days int not null default 30 check (cadence_days between 1 and 730),
  -- Birthday as MM-DD (year not stored).
  birthday text check (birthday ~ '^(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$'),
  note text not null default '',
  -- Last contact before you started tracking; later contacts are rows in interactions.
  since date not null default current_date,
  snoozed_until date,
  created_at timestamptz not null default now()
);
create table interactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  person_id uuid not null references people on delete cascade,
  happened_on date not null default current_date,
  kind text not null default 'message' check (kind in ('call','message','meet','other')),
  note text not null default ''
);
create index on interactions (user_id, happened_on);
create index on interactions (person_id, happened_on);
alter table people enable row level security;
alter table interactions enable row level security;
create policy "own people" on people for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own interactions" on interactions for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---- Phase 5: goal descriptions, monthly budgets, savings contributions (same as supabase/phase5.sql) ----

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
