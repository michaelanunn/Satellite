alter table public.people
  add column notes text not null default '' check (char_length(notes) <= 20000);

alter table public.goals
  add column start_month text check (start_month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  add column end_month text check (end_month ~ '^\d{4}-(0[1-9]|1[0-2])$');
alter table public.goals
  add constraint goals_months_order check (start_month is null or end_month is null or start_month <= end_month);

create table public.terrain_strokes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  color smallint not null check (color between 0 and 5),
  width smallint not null check (width between 4 and 200),
  points text not null check (char_length(points) <= 40000 and points ~ '^-?\d+,-?\d+( -?\d+,-?\d+)*$'),
  created_at timestamptz not null default now()
);
create index terrain_strokes_user_idx on public.terrain_strokes (user_id, created_at, id);
grant select, insert, delete on public.terrain_strokes to authenticated;
grant all on public.terrain_strokes to service_role;
alter table public.terrain_strokes enable row level security;
create policy "Owners read their terrain" on public.terrain_strokes
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Owners paint their terrain" on public.terrain_strokes
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Owners erase their terrain" on public.terrain_strokes
  for delete to authenticated using (user_id = (select auth.uid()));