create extension if not exists pg_trgm with schema extensions;

-- People -------------------------------------------------------------
create table public.people (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  name text not null check (char_length(btrim(name)) between 1 and 200),
  handle text not null default '' check (char_length(handle) <= 200),
  city text not null default '' check (char_length(city) <= 200),
  lane text not null default 'social'
    check (lane in ('cofounder','sales','industry','dating','social','family')),
  status text not null default 'prospect'
    check (status in ('prospect','interviewing','active','inner_circle','cooling_off','fired_blocked','closure_pending')),
  rehire_count integer not null default 0 check (rehire_count >= 0),
  fired_count integer not null default 0 check (fired_count >= 0),
  tags text[] not null default '{}',
  last_interaction_on date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index people_user_updated_idx on public.people (user_id, updated_at desc, id);
create index people_user_status_idx on public.people (user_id, status);

grant select, insert, update, delete on public.people to authenticated;
grant all on public.people to service_role;
alter table public.people enable row level security;

create policy "Owners read their people" on public.people
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Owners add their people" on public.people
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Owners update their people" on public.people
  for update to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "Owners delete their people" on public.people
  for delete to authenticated using (user_id = (select auth.uid()));

-- Interactions (append-only) ----------------------------------------
create table public.interactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  person_id uuid not null references public.people(id) on delete cascade,
  occurred_on date not null default current_date,
  kind text not null default 'call'
    check (kind in ('call','date','interview','encounter','other')),
  raw_notes text not null default '' check (char_length(raw_notes) <= 20000),
  energy_delta smallint not null default 0 check (energy_delta between -2 and 2),
  self_betrayal_flag boolean not null default false,
  next_action text not null default '' check (char_length(next_action) <= 2000),
  friction_tags text[] not null default '{}',
  created_at timestamptz not null default now()
);
create index interactions_user_date_idx on public.interactions (user_id, occurred_on desc, id);
create index interactions_person_date_idx on public.interactions (person_id, occurred_on desc, id);

-- No UPDATE or DELETE: the log is append-only.
grant select, insert on public.interactions to authenticated;
grant all on public.interactions to service_role;
alter table public.interactions enable row level security;

create policy "Owners read their interactions" on public.interactions
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Owners append interactions to their people" on public.interactions
  for insert to authenticated with check (
    user_id = (select auth.uid())
    and person_id in (select p.id from public.people p where p.user_id = (select auth.uid()))
  );

-- Status history (written only by trigger) --------------------------
create table public.status_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  person_id uuid not null references public.people(id) on delete cascade,
  from_status text,
  to_status text not null,
  created_at timestamptz not null default now()
);
create index status_events_person_idx on public.status_events (person_id, created_at desc);
create index status_events_user_idx on public.status_events (user_id);

grant select on public.status_events to authenticated;
grant all on public.status_events to service_role;
alter table public.status_events enable row level security;

create policy "Owners read their status history" on public.status_events
  for select to authenticated using (user_id = (select auth.uid()));

-- Triggers -----------------------------------------------------------
create function public.people_before_write() returns trigger
language plpgsql set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if new.status = 'fired_blocked' and new.fired_count = 0 then
      new.fired_count := 1;
    end if;
  else
    new.user_id := old.user_id;
    new.created_at := old.created_at;
    new.updated_at := now();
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

create trigger people_before_write before insert or update on public.people
  for each row execute function public.people_before_write();

create function public.people_log_status() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into public.status_events (user_id, person_id, from_status, to_status)
    values (new.user_id, new.id, null, new.status);
  elsif new.status is distinct from old.status then
    insert into public.status_events (user_id, person_id, from_status, to_status)
    values (new.user_id, new.id, old.status, new.status);
  end if;
  return null;
end $$;
revoke execute on function public.people_log_status() from public, anon, authenticated;

create trigger people_log_status after insert or update on public.people
  for each row execute function public.people_log_status();

create function public.interactions_touch_person() returns trigger
language plpgsql set search_path = public as $$
begin
  update public.people
     set last_interaction_on = greatest(coalesce(last_interaction_on, new.occurred_on), new.occurred_on)
   where id = new.person_id;
  return null;
end $$;

create trigger interactions_touch_person after insert on public.interactions
  for each row execute function public.interactions_touch_person();

-- Summaries ----------------------------------------------------------
create view public.person_friction_tags with (security_invoker = true) as
select i.person_id, i.user_id, t.tag,
       count(*)::int as occurrences,
       max(i.occurred_on) as last_seen
from public.interactions i
cross join lateral unnest(i.friction_tags) as t(tag)
group by i.person_id, i.user_id, t.tag;
grant select on public.person_friction_tags to authenticated;
grant select on public.person_friction_tags to service_role;

create view public.person_stats with (security_invoker = true) as
select i.person_id, i.user_id,
       count(*)::int as interaction_count,
       coalesce(sum(i.energy_delta), 0)::int as energy_total,
       (count(*) filter (where i.self_betrayal_flag))::int as self_betrayal_count,
       max(i.occurred_on) as last_interaction_on
from public.interactions i
group by i.person_id, i.user_id;
grant select on public.person_stats to authenticated;
grant select on public.person_stats to service_role;

create function public.energy_audit(p_days integer default 90)
returns table (
  person_id uuid, name text, handle text, lane text, status text,
  interaction_count integer, energy_total integer, weighted_energy numeric,
  self_betrayal_count integer, last_interaction_on date
)
language sql stable security invoker set search_path = public as $$
  select p.id, p.name, p.handle, p.lane, p.status,
         count(i.id)::int,
         coalesce(sum(i.energy_delta), 0)::int,
         round(coalesce(sum(i.energy_delta * power(0.5::numeric, greatest(0, current_date - i.occurred_on) / 30.0)), 0)::numeric, 2),
         (count(*) filter (where i.self_betrayal_flag))::int,
         max(i.occurred_on)
  from public.people p
  join public.interactions i on i.person_id = p.id
  where i.occurred_on >= current_date - greatest(1, least(coalesce(p_days, 90), 3650))
  group by p.id
  order by 8 asc, p.id
$$;
revoke execute on function public.energy_audit(integer) from public, anon;
grant execute on function public.energy_audit(integer) to authenticated, service_role;

create function public.search_people(p_query text, p_limit integer default 8)
returns table (
  id uuid, name text, handle text, city text, lane text, status text,
  rehire_count integer, fired_count integer, tags text[], score real
)
language sql stable security invoker set search_path = public, extensions as $$
  select s.id, s.name, s.handle, s.city, s.lane, s.status,
         s.rehire_count, s.fired_count, s.tags, s.score
  from (
    select p.*,
      greatest(
        similarity(lower(p.name), lower(btrim(p_query))),
        word_similarity(lower(btrim(p_query)), lower(p.name)) * 0.9,
        case when p.handle <> '' then similarity(lower(p.handle), lower(btrim(p_query))) else 0 end,
        case when position(lower(btrim(p_query)) in lower(p.name)) > 0 then 0.7 else 0 end,
        case when p.handle <> '' and position(lower(btrim(p_query)) in lower(p.handle)) > 0 then 0.7 else 0 end
      )::real as score
    from public.people p
  ) s
  where btrim(coalesce(p_query, '')) <> '' and s.score >= 0.3
  order by s.score desc, s.name, s.id
  limit greatest(1, least(coalesce(p_limit, 8), 25))
$$;
revoke execute on function public.search_people(text, integer) from public, anon;
grant execute on function public.search_people(text, integer) to authenticated, service_role;