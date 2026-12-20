do $$
declare c text;
begin
  for c in select conname from pg_constraint where conrelid = 'public.goals'::regclass and contype = 'c' and pg_get_constraintdef(oid) ilike '%char_length(notes)%' loop
    execute format('alter table public.goals drop constraint %I', c);
  end loop;
end $$;
alter table public.goals add constraint goals_notes_length check (char_length(notes) <= 20000);