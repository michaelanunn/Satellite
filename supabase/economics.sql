-- Economics tables for Satellite.
-- Run this in the Supabase SQL editor after you are ready to persist money and project spans
-- in the database. Until then the Economics page keeps the same records in the browser.

create table if not exists public.economy_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  month text not null check (month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  kind text not null check (kind in ('income', 'expense')),
  amount numeric(12, 2) not null check (amount >= 0),
  source text not null default '',
  goal_id uuid references public.goals (id) on delete set null,
  note text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.economy_spans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  goal_id uuid references public.goals (id) on delete cascade,
  person_id uuid references public.people (id) on delete cascade,
  start_month text not null check (start_month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  end_month text not null check (end_month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  layer integer not null default 0,
  color integer not null default 0 check (color >= 0 and color <= 17),
  created_at timestamptz not null default now(),
  check (end_month >= start_month),
  check ((goal_id is not null and person_id is null) or (goal_id is null and person_id is not null))
);

alter table public.economy_spans alter column goal_id drop not null;
alter table public.economy_spans drop constraint if exists economy_spans_user_id_goal_id_key;
alter table public.economy_spans add column if not exists person_id uuid references public.people (id) on delete cascade;
create unique index if not exists economy_spans_user_goal_idx
  on public.economy_spans (user_id, goal_id) where goal_id is not null;
create unique index if not exists economy_spans_user_person_idx
  on public.economy_spans (user_id, person_id) where person_id is not null;

create index if not exists economy_entries_user_month_idx
  on public.economy_entries (user_id, month);
create index if not exists economy_spans_user_idx
  on public.economy_spans (user_id);

alter table public.economy_entries enable row level security;
alter table public.economy_spans enable row level security;

drop policy if exists economy_entries_own on public.economy_entries;
create policy economy_entries_own on public.economy_entries
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists economy_spans_own on public.economy_spans;
create policy economy_spans_own on public.economy_spans
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create table if not exists public.economy_profile (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  first_year integer not null,
  age integer not null default 0 check (age >= 0 and age <= 120),
  starting_cash numeric(12, 2) not null default 0,
  past_notes text not null default '',
  setup_done boolean not null default false,
  updated_at timestamptz not null default now()
);

alter table public.economy_profile enable row level security;

drop policy if exists economy_profile_own on public.economy_profile;
create policy economy_profile_own on public.economy_profile
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

grant select, insert, update, delete on public.economy_entries to authenticated;
grant select, insert, update, delete on public.economy_spans to authenticated;
grant select, insert, update, delete on public.economy_profile to authenticated;
