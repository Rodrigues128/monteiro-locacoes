create or replace function public.set_appointment_service_times_from_message()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_delivery_time time;
  v_pickup_time time;
begin
  if new.message_id is null then
    return new;
  end if;

  select
    nullif(extracted_data #>> '{event,delivery_time}', '')::time,
    nullif(extracted_data #>> '{event,pickup_time}', '')::time
  into v_delivery_time, v_pickup_time
  from public.appointment_messages
  where id = new.message_id;

  new.delivery_time := coalesce(new.delivery_time, v_delivery_time);
  new.pickup_time := coalesce(new.pickup_time, v_pickup_time);

  return new;
end;
$$;

drop trigger if exists appointments_set_service_times_from_message on public.appointments;
create trigger appointments_set_service_times_from_message
before insert on public.appointments
for each row execute function public.set_appointment_service_times_from_message();
