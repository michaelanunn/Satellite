alter table public.people add column ring smallint not null default 0 check (ring between 0 and 5);

create or replace function public.people_before_write()
 returns trigger
 language plpgsql
 set search_path to 'public'
as $function$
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
    -- Growing a blob, changing its ring or moving between groups is not an edit of the card itself.
    if (to_jsonb(new) - 'size' - 'ring' - 'group_id' - 'updated_at')
       = (to_jsonb(old) - 'size' - 'ring' - 'group_id' - 'updated_at') then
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
end $function$;