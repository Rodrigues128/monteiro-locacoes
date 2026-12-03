alter table public.appointments
  add column if not exists delivery_date date,
  add column if not exists delivery_time time,
  add column if not exists pickup_date date,
  add column if not exists pickup_time time,
  add column if not exists notes text,
  add column if not exists amount_paid numeric(10, 2) not null default 0,
  add column if not exists delivered boolean not null default false,
  add column if not exists picked_up boolean not null default false;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'appointments_amount_paid_non_negative'
      and conrelid = 'public.appointments'::regclass
  ) then
    alter table public.appointments
      add constraint appointments_amount_paid_non_negative
      check (amount_paid >= 0);
  end if;
end $$;
