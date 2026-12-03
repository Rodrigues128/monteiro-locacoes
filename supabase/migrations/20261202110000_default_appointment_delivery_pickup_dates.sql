update public.appointments
set delivery_date = coalesce(delivery_date, event_date),
    pickup_date = coalesce(pickup_date, event_date + 1)
where delivery_date is null or pickup_date is null;

create or replace function public.set_appointment_logistics_dates()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.delivery_date is null then
    new.delivery_date := new.event_date;
  end if;

  if new.pickup_date is null then
    new.pickup_date := new.event_date + 1;
  end if;

  return new;
end;
$$;

drop trigger if exists appointments_set_logistics_dates on public.appointments;
create trigger appointments_set_logistics_dates
before insert on public.appointments
for each row execute function public.set_appointment_logistics_dates();
