alter table public.appointments
  add column if not exists amount_paid_cash numeric(10, 2) not null default 0,
  add column if not exists amount_paid_pix numeric(10, 2) not null default 0,
  add column if not exists amount_paid_other numeric(10, 2) not null default 0;

-- Preserve historical received amounts without guessing whether they were cash or Pix.
update public.appointments
set amount_paid_other = amount_paid
where amount_paid > 0
  and amount_paid_cash = 0
  and amount_paid_pix = 0
  and amount_paid_other = 0;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'appointments_payment_methods_non_negative'
      and conrelid = 'public.appointments'::regclass
  ) then
    alter table public.appointments
      add constraint appointments_payment_methods_non_negative
      check (amount_paid_cash >= 0 and amount_paid_pix >= 0 and amount_paid_other >= 0);
  end if;
end $$;

notify pgrst, 'reload schema';
