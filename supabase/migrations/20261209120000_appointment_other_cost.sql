alter table public.appointments
  add column if not exists other_cost numeric(10, 2) not null default 0;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'appointments_other_cost_non_negative'
      and conrelid = 'public.appointments'::regclass
  ) then
    alter table public.appointments
      add constraint appointments_other_cost_non_negative
      check (other_cost >= 0);
  end if;
end;
$$;
