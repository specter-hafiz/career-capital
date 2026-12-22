-- Phase 1: life areas, daily top-3 and the evening note. Run once in the Supabase SQL editor
-- (after schema.sql and habits.sql; schema.sql already ends with a copy of this for new projects).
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
