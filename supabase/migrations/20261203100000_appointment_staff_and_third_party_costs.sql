alter table public.appointments
  add column if not exists third_party_cost numeric(10, 2) not null default 0,
  add column if not exists monitor_cost numeric(10, 2) not null default 0;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'appointments_third_party_cost_non_negative'
      and conrelid = 'public.appointments'::regclass
  ) then
    alter table public.appointments
      add constraint appointments_third_party_cost_non_negative
      check (third_party_cost >= 0);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'appointments_monitor_cost_non_negative'
      and conrelid = 'public.appointments'::regclass
  ) then
    alter table public.appointments
      add constraint appointments_monitor_cost_non_negative
      check (monitor_cost >= 0);
  end if;
end $$;
