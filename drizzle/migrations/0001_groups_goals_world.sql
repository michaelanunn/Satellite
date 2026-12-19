create table public.groups (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  color smallint not null default 0 check (color between 0 and 5),
  created_at timestamptz not null default now()
);
create index groups_user_idx on public.groups (user_id, created_at, id);
grant select, insert, update, delete on public.groups to authenticated;
grant all on public.groups to service_role;
alter table public.groups enable row level security;
create policy "Owners read their groups" on public.groups
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Owners add their groups" on public.groups
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Owners update their groups" on public.groups
  for update to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "Owners delete their groups" on public.groups
  for delete to authenticated using (user_id = (select auth.uid()));

alter table public.people
  add column group_id uuid references public.groups(id) on delete set null,
  add column size smallint not null default 5 check (size between 1 and 10);
create index people_group_idx on public.people (group_id);

create or replace function public.people_before_write() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.group_id is not null
     and (tg_op = 'INSERT' or new.group_id is distinct from old.group_id)
     and not exists (select 1 from public.groups g where g.id = new.group_id and g.user_id = new.user_id) then
    raise exception 'That group does not exist.';
  end if;
  if tg_op = 'INSERT' then
    if new.status = 'fired_blocked' and new.fired_count = 0 then
      new.fired_count := 1;
    end if;
  else
    new.user_id := old.user_id;
    new.created_at := old.created_at;
    -- Growing a blob or moving between groups is not an edit of the card itself.
    if (to_jsonb(new) - 'size' - 'group_id' - 'updated_at')
       = (to_jsonb(old) - 'size' - 'group_id' - 'updated_at') then
      new.updated_at := old.updated_at;
    else
      new.updated_at := now();
    end if;
    if new.status is distinct from old.status then
      if new.status = 'fired_blocked' then
        new.fired_count := greatest(new.fired_count, old.fired_count + 1);
      end if;
      if old.status = 'fired_blocked'
         and new.status in ('prospect','interviewing','active','inner_circle') then
        new.rehire_count := greatest(new.rehire_count, old.rehire_count + 1);
      end if;
    end if;
  end if;
  return new;
end $$;

create table public.connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  person_a uuid not null references public.people(id) on delete cascade,
  person_b uuid not null references public.people(id) on delete cascade,
  created_at timestamptz not null default now(),
  check (person_a < person_b),
  unique (person_a, person_b)
);
create index connections_person_b_idx on public.connections (person_b);
create index connections_user_idx on public.connections (user_id, id);
grant select, insert, delete on public.connections to authenticated;
grant all on public.connections to service_role;
alter table public.connections enable row level security;
create policy "Owners read their connections" on public.connections
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Owners add connections between their people" on public.connections
  for insert to authenticated with check (
    user_id = (select auth.uid())
    and person_a in (select p.id from public.people p where p.user_id = (select auth.uid()))
    and person_b in (select p.id from public.people p where p.user_id = (select auth.uid()))
  );
create policy "Owners delete their connections" on public.connections
  for delete to authenticated using (user_id = (select auth.uid()));

create table public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  title text not null check (char_length(btrim(title)) between 1 and 200),
  icon text not null default '✨' check (char_length(icon) between 1 and 16),
  notes text not null default '' check (char_length(notes) <= 4000),
  created_at timestamptz not null default now()
);
create index goals_user_idx on public.goals (user_id, created_at, id);
grant select, insert, update, delete on public.goals to authenticated;
grant all on public.goals to service_role;
alter table public.goals enable row level security;
create policy "Owners read their goals" on public.goals
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Owners add their goals" on public.goals
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Owners update their goals" on public.goals
  for update to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "Owners delete their goals" on public.goals
  for delete to authenticated using (user_id = (select auth.uid()));

create table public.goal_people (
  goal_id uuid not null references public.goals(id) on delete cascade,
  person_id uuid not null references public.people(id) on delete cascade,
  user_id uuid not null default auth.uid(),
  primary key (goal_id, person_id)
);
create index goal_people_person_idx on public.goal_people (person_id);
create index goal_people_user_idx on public.goal_people (user_id);
grant select, insert, delete on public.goal_people to authenticated;
grant all on public.goal_people to service_role;
alter table public.goal_people enable row level security;
create policy "Owners read their goal people" on public.goal_people
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Owners link their people to their goals" on public.goal_people
  for insert to authenticated with check (
    user_id = (select auth.uid())
    and goal_id in (select g.id from public.goals g where g.user_id = (select auth.uid()))
    and person_id in (select p.id from public.people p where p.user_id = (select auth.uid()))
  );
create policy "Owners unlink their goal people" on public.goal_people
  for delete to authenticated using (user_id = (select auth.uid()));