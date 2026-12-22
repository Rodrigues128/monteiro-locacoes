create or replace function public.set_appointment_notes_from_message()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_message_notes text;
begin
  if new.message_id is null then
    return new;
  end if;

  select nullif(trim(extracted_data ->> 'notes'), '')
  into v_message_notes
  from public.appointment_messages
  where id = new.message_id;

  if v_message_notes is not null then
    new.notes := concat_ws(E'\n', nullif(trim(new.notes), ''), v_message_notes);
  end if;

  return new;
end;
$$;

drop trigger if exists appointments_set_notes_from_message on public.appointments;
create trigger appointments_set_notes_from_message
before insert on public.appointments
for each row execute function public.set_appointment_notes_from_message();

notify pgrst, 'reload schema';
