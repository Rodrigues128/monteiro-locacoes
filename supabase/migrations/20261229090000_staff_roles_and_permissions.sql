alter table public.admin_users
  add column if not exists display_name text not null default '',
  add column if not exists role text not null default 'admin',
  add column if not exists is_active boolean not null default true,
  add column if not exists updated_at timestamptz not null default now();

alter table public.admin_users drop constraint if exists admin_users_role_check;
alter table public.admin_users add constraint admin_users_role_check
  check (role in ('admin', 'attendant', 'finance', 'operations_manager', 'driver_helper'));

create index if not exists admin_users_role_active_index on public.admin_users (role, is_active);

create or replace function public.current_staff_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role
  from public.admin_users
  where user_id = (select auth.uid())
    and is_active;
$$;

create or replace function public.has_permission(p_permission text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select case public.current_staff_role()
    when 'admin' then true
    when 'attendant' then p_permission in (
      'panel.overview', 'customers.read', 'customers.manage', 'quotes.read',
      'quotes.manage', 'appointments.read', 'appointments.manage',
      'messages.manage', 'contracts.read', 'inventory.check', 'labels.manage'
    )
    when 'finance' then p_permission in (
      'panel.overview', 'customers.read', 'quotes.read', 'appointments.read',
      'finance.read', 'finance.manage', 'contracts.read', 'contracts.manage',
      'receipts.manage'
    )
    when 'operations_manager' then p_permission in (
      'panel.overview', 'customers.read', 'appointments.read', 'appointments.operate',
      'operations.read', 'operations.manage', 'availability.manage',
      'maintenance.manage', 'inventory.check', 'labels.manage'
    )
    when 'driver_helper' then p_permission in ('panel.overview', 'driver.tasks')
    else false
  end;
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.current_staff_role() = 'admin';
$$;

revoke all on function public.current_staff_role() from public;
revoke all on function public.has_permission(text) from public;
revoke all on function public.is_admin() from public;
grant execute on function public.current_staff_role() to authenticated;
grant execute on function public.has_permission(text) to authenticated;
grant execute on function public.is_admin() to anon, authenticated;

drop policy if exists "staff can read customers" on public.customers;
drop policy if exists "attendants manage customers" on public.customers;
create policy "staff can read customers" on public.customers for select to authenticated
  using (public.has_permission('customers.read'));
create policy "attendants manage customers" on public.customers for all to authenticated
  using (public.has_permission('customers.manage')) with check (public.has_permission('customers.manage'));

drop policy if exists "staff can read appointments" on public.appointments;
drop policy if exists "staff can operate appointments" on public.appointments;
create policy "staff can read appointments" on public.appointments for select to authenticated
  using (public.has_permission('appointments.read'));
create policy "staff can operate appointments" on public.appointments for update to authenticated
  using (public.has_permission('appointments.operate')) with check (public.has_permission('appointments.operate'));
create policy "attendants manage appointments" on public.appointments for all to authenticated
  using (public.has_permission('appointments.manage')) with check (public.has_permission('appointments.manage'));

create or replace function public.guard_operational_appointment_updates()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.current_staff_role() = 'operations_manager' then
    if (to_jsonb(new) - array['delivery_date', 'delivery_time', 'pickup_date', 'pickup_time', 'delivered', 'picked_up', 'notes', 'status', 'updated_at'])
       is distinct from
       (to_jsonb(old) - array['delivery_date', 'delivery_time', 'pickup_date', 'pickup_time', 'delivered', 'picked_up', 'notes', 'status', 'updated_at']) then
      raise exception 'Gerente operacional só pode alterar os campos da operação da reserva.' using errcode = '42501';
    end if;
    if new.status is distinct from old.status and new.status <> 'completed' then
      raise exception 'Gerente operacional só pode concluir uma reserva; cancelamentos e demais mudanças são restritos.' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists guard_operational_appointment_updates on public.appointments;
create trigger guard_operational_appointment_updates
before update on public.appointments
for each row execute function public.guard_operational_appointment_updates();

drop policy if exists "staff can read appointment items" on public.appointment_items;
drop policy if exists "attendants manage appointment items" on public.appointment_items;
create policy "staff can read appointment items" on public.appointment_items for select to authenticated
  using (public.has_permission('appointments.read'));
create policy "attendants manage appointment items" on public.appointment_items for all to authenticated
  using (public.has_permission('appointments.manage')) with check (public.has_permission('appointments.manage'));

drop policy if exists "attendants manage appointment messages" on public.appointment_messages;
create policy "attendants manage appointment messages" on public.appointment_messages for all to authenticated
  using (public.has_permission('messages.manage')) with check (public.has_permission('messages.manage'));
drop policy if exists "attendants manage appointment message items" on public.appointment_message_items;
create policy "attendants manage appointment message items" on public.appointment_message_items for all to authenticated
  using (public.has_permission('messages.manage')) with check (public.has_permission('messages.manage'));
drop policy if exists "staff can read product aliases" on public.product_aliases;
create policy "staff can read product aliases" on public.product_aliases for select to authenticated
  using (public.has_permission('messages.manage'));

drop policy if exists "attendants manage quotes" on public.quotes;
drop policy if exists "finance read quotes" on public.quotes;
create policy "finance and attendants read quotes" on public.quotes for select to authenticated
  using (public.has_permission('quotes.read'));
create policy "attendants manage quotes" on public.quotes for all to authenticated
  using (public.has_permission('quotes.manage')) with check (public.has_permission('quotes.manage'));
drop policy if exists "attendants manage quote items" on public.quote_items;
drop policy if exists "finance read quote items" on public.quote_items;
create policy "finance and attendants read quote items" on public.quote_items for select to authenticated
  using (public.has_permission('quotes.read'));
create policy "attendants manage quote items" on public.quote_items for all to authenticated
  using (public.has_permission('quotes.manage')) with check (public.has_permission('quotes.manage'));

drop policy if exists "finance manage financial entries" on public.financial_entries;
create policy "finance manage financial entries" on public.financial_entries for all to authenticated
  using (public.has_permission('finance.manage')) with check (public.has_permission('finance.manage'));
drop policy if exists "finance manage receipts" on public.receipts;
create policy "finance manage receipts" on public.receipts for all to authenticated
  using (public.has_permission('receipts.manage')) with check (public.has_permission('receipts.manage'));
drop policy if exists "finance manage contracts" on public.contracts;
drop policy if exists "staff read contracts" on public.contracts;
create policy "staff read contracts" on public.contracts for select to authenticated
  using (public.has_permission('contracts.read'));
create policy "finance manage contracts" on public.contracts for all to authenticated
  using (public.has_permission('contracts.manage')) with check (public.has_permission('contracts.manage'));
drop policy if exists "staff read company profile" on public.company_profiles;
create policy "finance read company profile" on public.company_profiles for select to authenticated
  using (public.has_permission('finance.read'));

drop policy if exists "operations manage availability" on public.availability_blocks;
create policy "operations manage availability" on public.availability_blocks for all to authenticated
  using (public.has_permission('availability.manage')) with check (public.has_permission('availability.manage'));
drop policy if exists "operations manage product maintenance" on public.product_maintenance;
create policy "operations manage product maintenance" on public.product_maintenance for all to authenticated
  using (public.has_permission('maintenance.manage')) with check (public.has_permission('maintenance.manage'));
drop policy if exists "operations read product history" on public.product_history_events;
create policy "operations read product history" on public.product_history_events for select to authenticated
  using (public.has_permission('maintenance.manage'));

drop policy if exists "attendants and operations manage reservation labels" on public.reservation_labels;
create policy "attendants and operations manage reservation labels" on public.reservation_labels for all to authenticated
  using (public.has_permission('labels.manage')) with check (public.has_permission('labels.manage'));
drop policy if exists "attendants and operations manage appointment labels" on public.appointment_label_assignments;
create policy "attendants and operations manage appointment labels" on public.appointment_label_assignments for all to authenticated
  using (public.has_permission('labels.manage')) with check (public.has_permission('labels.manage'));

do $$
declare
  v_definition text;
begin
  if to_regprocedure('public.confirm_appointment_message(uuid)') is not null then
    select pg_get_functiondef('public.confirm_appointment_message(uuid)'::regprocedure) into v_definition;
    v_definition := replace(v_definition, 'not public.is_admin()', 'not public.has_permission(''messages.manage'')');
    execute v_definition;
  end if;
  if to_regprocedure('public.save_appointment_items(uuid,jsonb)') is not null then
    select pg_get_functiondef('public.save_appointment_items(uuid,jsonb)'::regprocedure) into v_definition;
    v_definition := replace(v_definition, 'not public.is_admin()', 'not public.has_permission(''appointments.manage'')');
    execute v_definition;
  end if;
  if to_regprocedure('public.check_product_inventory(uuid,date,date,integer,uuid)') is not null then
    select pg_get_functiondef('public.check_product_inventory(uuid,date,date,integer,uuid)'::regprocedure) into v_definition;
    v_definition := replace(v_definition, 'not public.is_admin()', 'not public.has_permission(''inventory.check'')');
    execute v_definition;
  end if;
end $$;

notify pgrst, 'reload schema';
