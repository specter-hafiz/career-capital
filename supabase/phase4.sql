-- Phase 4: people and keep-in-touch. Run once in the Supabase SQL editor
-- (after the earlier files; schema.sql ends with a copy of this for new projects). Private to you (RLS).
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
