-- Habits: run once in the Supabase SQL editor (already included at the end of schema.sql for new projects).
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
