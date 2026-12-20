create table public.world_spots (
  user_id uuid not null default auth.uid(),
  key text not null check (char_length(key) between 1 and 60),
  x integer not null check (x between -100000 and 100000),
  y integer not null check (y between -100000 and 100000),
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);
grant select, insert, update, delete on public.world_spots to authenticated;
grant all on public.world_spots to service_role;
alter table public.world_spots enable row level security;
create policy "Owners read their spots" on public.world_spots
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Owners place their spots" on public.world_spots
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Owners move their spots" on public.world_spots
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Owners remove their spots" on public.world_spots
  for delete to authenticated using (user_id = (select auth.uid()));