create table public.person_thoughts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  person_id uuid not null references public.people(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index person_thoughts_user_idx on public.person_thoughts (user_id, created_at, id);
create index person_thoughts_person_idx on public.person_thoughts (person_id);
grant select, insert, delete on public.person_thoughts to authenticated;
grant all on public.person_thoughts to service_role;
alter table public.person_thoughts enable row level security;
create policy "Owners read their thoughts" on public.person_thoughts
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Owners add thoughts for their people" on public.person_thoughts
  for insert to authenticated with check (
    user_id = (select auth.uid())
    and person_id in (select p.id from public.people p where p.user_id = (select auth.uid()))
  );
create policy "Owners remove their thoughts" on public.person_thoughts
  for delete to authenticated using (user_id = (select auth.uid()));

create table public.quotes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  body text not null check (char_length(btrim(body)) between 1 and 1000),
  author text not null default '' check (char_length(author) <= 200),
  created_at timestamptz not null default now()
);
create index quotes_user_idx on public.quotes (user_id, created_at, id);
grant select, insert, delete on public.quotes to authenticated;
grant all on public.quotes to service_role;
alter table public.quotes enable row level security;
create policy "Owners read their quotes" on public.quotes
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Owners add their quotes" on public.quotes
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Owners remove their quotes" on public.quotes
  for delete to authenticated using (user_id = (select auth.uid()));

-- The quotes that were built into the Home page become the existing owners' own quotes.
insert into public.quotes (user_id, body, author, created_at)
select o.user_id, q.body, q.author, now() + (q.ord || ' milliseconds')::interval
from (select distinct user_id from public.people) o
cross join (values
  (1, 'Bill Clinton logged all people''s names, contact details, backgrounds, and notes from conversations.', ''),
  (2, 'I am only interested in playing long term games with long term people.', 'Naval Ravikant'),
  (3, 'If you have to question if he likes you, he doesn''t even get to go on the list.', 'Dating advice'),
  (4, 'Integrity, Intelligence and Energy. But do not hire if they lack the first one.', 'Warren Buffett''s advice for finding a business partner'),
  (5, 'Kinds of intimacy: physical, emotional, intellectual.', ''),
  (6, 'Mission: to get together as a team and put capable people together and make some money.', ''),
  (7, 'Finding a business partner → find the best possible → don''t go and marry the first person you see.', ''),
  (8, 'People like you when you like them.', '')
) as q(ord, body, author);

create table public.goal_thoughts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  body text not null default '' check (char_length(body) <= 2000),
  color smallint not null default 0 check (color between 0 and 17),
  position double precision not null default 0,
  created_at timestamptz not null default now()
);
create index goal_thoughts_user_idx on public.goal_thoughts (user_id, position, id);
grant select, insert, update, delete on public.goal_thoughts to authenticated;
grant all on public.goal_thoughts to service_role;
alter table public.goal_thoughts enable row level security;
create policy "Owners read their goal thoughts" on public.goal_thoughts
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Owners add their goal thoughts" on public.goal_thoughts
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Owners change their goal thoughts" on public.goal_thoughts
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Owners remove their goal thoughts" on public.goal_thoughts
  for delete to authenticated using (user_id = (select auth.uid()));

alter table public.groups add column description text not null default '' check (char_length(description) <= 4000);
alter table public.goals add column one_liner text not null default '' check (char_length(one_liner) <= 300);
alter table public.user_settings
  add column orbit_description text not null default '' check (char_length(orbit_description) <= 4000),
  add column hidden_notes text[] not null default '{}' check (cardinality(hidden_notes) <= 600),
  add column hidden_goals text[] not null default '{}' check (cardinality(hidden_goals) <= 600),
  add column notes_doc jsonb check (notes_doc is null or pg_column_size(notes_doc) <= 400000);