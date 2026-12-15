create or replace function public.delete_appointment(p_appointment_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_message_id uuid;
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'Apenas administradores podem excluir reservas.' using errcode = '42501';
  end if;

  select message_id into v_message_id
  from public.appointments
  where id = p_appointment_id
  for update;

  if not found then
    raise exception 'Reserva não encontrada.' using errcode = 'P0002';
  end if;

  delete from public.appointments where id = p_appointment_id;

  if v_message_id is not null then
    delete from public.appointment_messages where id = v_message_id;
  end if;
end;
$$;

revoke all on function public.delete_appointment(uuid) from public;
grant execute on function public.delete_appointment(uuid) to authenticated;

notify pgrst, 'reload schema';
