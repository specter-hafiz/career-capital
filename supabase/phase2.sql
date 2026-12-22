-- Phase 2: capacity settings and focus-timer logging. Run once in the Supabase SQL editor
-- (after the earlier files; schema.sql ends with a copy of this for new projects).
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
