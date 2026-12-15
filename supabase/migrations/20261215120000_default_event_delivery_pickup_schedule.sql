create or replace function public.set_appointment_service_times_from_message()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_event_date date;
  v_delivery_date date;
  v_delivery_time time;
  v_pickup_date date;
  v_pickup_time time;
begin
  if new.message_id is null then
    return new;
  end if;

  select
    nullif(extracted_data #>> '{event,date}', '')::date,
    nullif(extracted_data #>> '{event,delivery_date}', '')::date,
    nullif(extracted_data #>> '{event,delivery_time}', '')::time,
    nullif(extracted_data #>> '{event,pickup_date}', '')::date,
    nullif(extracted_data #>> '{event,pickup_time}', '')::time
  into v_event_date, v_delivery_date, v_delivery_time, v_pickup_date, v_pickup_time
  from public.appointment_messages
  where id = new.message_id;

  new.delivery_date := coalesce(v_delivery_date, v_event_date, new.delivery_date);
  new.delivery_time := coalesce(v_delivery_time, new.delivery_time, new.start_time - interval '2 hours');
  new.pickup_date := coalesce(v_pickup_date, v_event_date, new.pickup_date);
  new.pickup_time := coalesce(v_pickup_time, new.pickup_time, new.end_time);

  return new;
end;
$$;

notify pgrst, 'reload schema';
