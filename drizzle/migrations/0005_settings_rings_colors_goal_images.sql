alter table public.groups drop constraint groups_color_check;
alter table public.groups add constraint groups_color_check check (color between 0 and 17);
alter table public.groups add column ring smallint not null default 0 check (ring between 0 and 5);
alter table public.goals add column ring smallint not null default 0 check (ring between 0 and 5);
alter table public.goals add column image_path text check (image_path is null or char_length(image_path) between 1 and 300);

create table public.user_settings (
  user_id uuid primary key default auth.uid(),
  orbit_name text not null default 'Orbit of support' check (char_length(btrim(orbit_name)) between 1 and 80),
  orbit_ring smallint not null default 0 check (orbit_ring between 0 and 5),
  note_order text[] not null default '{}' check (cardinality(note_order) <= 600),
  updated_at timestamptz not null default now()
);
grant select, insert, update on public.user_settings to authenticated;
grant all on public.user_settings to service_role;
alter table public.user_settings enable row level security;
create policy "Owners read their settings" on public.user_settings
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Owners create their settings" on public.user_settings
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Owners change their settings" on public.user_settings
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "Owners read their goal pictures" on storage.objects
  for select to authenticated
  using (bucket_id = 'goal-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Owners add their goal pictures" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'goal-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Owners remove their goal pictures" on storage.objects
  for delete to authenticated
  using (bucket_id = 'goal-images' and (storage.foldername(name))[1] = (select auth.uid())::text);