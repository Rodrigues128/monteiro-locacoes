-- Product operations: nullable stock keeps existing inventory unknown instead
-- of inventing quantities. All operational data remains admin-only.
alter table public.products
  add column if not exists sku text,
  add column if not exists subcategory text,
  add column if not exists stock_quantity integer,
  add column if not exists operational_status text not null default 'not_reviewed';

create unique index if not exists products_sku_unique
  on public.products (lower(sku)) where nullif(btrim(sku), '') is not null;
create index if not exists products_operational_status_index
  on public.products (operational_status);

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'products_stock_quantity_non_negative') then
    alter table public.products add constraint products_stock_quantity_non_negative
      check (stock_quantity is null or stock_quantity >= 0);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'products_operational_status_valid') then
    alter table public.products add constraint products_operational_status_valid
      check (operational_status in ('not_reviewed', 'available', 'partially_maintained', 'maintenance', 'unavailable'));
  end if;
end $$;

create table if not exists public.product_maintenance (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete restrict,
  title text not null,
  quantity integer not null default 1 check (quantity > 0),
  start_date date not null,
  end_date date,
  status text not null default 'scheduled'
    check (status in ('scheduled', 'in_progress', 'completed', 'cancelled')),
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint product_maintenance_date_order check (end_date is null or end_date >= start_date)
);
create index if not exists product_maintenance_period_index
  on public.product_maintenance (product_id, start_date, end_date)
  where status in ('scheduled', 'in_progress');

create table if not exists public.product_history_events (
  id uuid primary key default gen_random_uuid(),
  product_id uuid references public.products(id) on delete set null,
  product_name text not null,
  event_type text not null,
  summary text not null,
  details jsonb not null default '{}'::jsonb,
  actor_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists product_history_product_created_index
  on public.product_history_events (product_id, created_at desc);

alter table public.product_maintenance enable row level security;
alter table public.product_history_events enable row level security;
revoke all on public.product_maintenance, public.product_history_events from anon;
grant select, insert, update, delete on public.product_maintenance to authenticated;
grant select on public.product_history_events to authenticated;
drop policy if exists "admins manage product maintenance" on public.product_maintenance;
create policy "admins manage product maintenance" on public.product_maintenance
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admins read product history" on public.product_history_events;
create policy "admins read product history" on public.product_history_events
  for select to authenticated using (public.is_admin());

-- New operational fields must never be selectable by anonymous/public clients.
revoke select on public.products from anon;
grant select (id, name, category, recommended_age, size, allows_water, capacity,
  price, description, features, image_path, active, created_at, updated_at)
  on public.products to anon;

drop trigger if exists product_maintenance_set_updated_at on public.product_maintenance;
create trigger product_maintenance_set_updated_at before update on public.product_maintenance
  for each row execute function public.set_updated_at();

create or replace function public.log_product_history()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_changed jsonb := '{}'::jsonb;
  v_key text;
begin
  if tg_op = 'INSERT' then
    insert into public.product_history_events (product_id, product_name, event_type, summary, details, actor_id)
    values (new.id, new.name, 'product_created', 'Produto cadastrado', to_jsonb(new), auth.uid());
    return new;
  end if;
  if tg_op = 'DELETE' then
    insert into public.product_history_events (product_id, product_name, event_type, summary, details, actor_id)
    values (old.id, old.name, 'product_deleted', 'Produto excluído', to_jsonb(old), auth.uid());
    return old;
  end if;
  for v_key in select jsonb_object_keys(to_jsonb(new)) loop
    if (to_jsonb(old)->v_key) is distinct from (to_jsonb(new)->v_key) then
      v_changed := v_changed || jsonb_build_object(v_key, jsonb_build_object('de', to_jsonb(old)->v_key, 'para', to_jsonb(new)->v_key));
    end if;
  end loop;
  if v_changed <> '{}'::jsonb then
    insert into public.product_history_events (product_id, product_name, event_type, summary, details, actor_id)
    values (new.id, new.name, 'product_updated', 'Dados do produto alterados', v_changed, auth.uid());
  end if;
  return new;
end;
$$;
drop trigger if exists products_log_history on public.products;
create trigger products_log_history after insert or update or delete on public.products
  for each row execute function public.log_product_history();

create or replace function public.log_product_maintenance_history()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item public.product_maintenance%rowtype;
  v_kind text;
  v_summary text;
begin
  if tg_op = 'DELETE' then v_item := old; else v_item := new; end if;
  v_kind := case when tg_op = 'INSERT' then 'maintenance_created' when tg_op = 'DELETE' then 'maintenance_deleted' else 'maintenance_updated' end;
  v_summary := case when tg_op = 'INSERT' then 'Manutenção cadastrada: ' when tg_op = 'DELETE' then 'Manutenção removida: ' else 'Manutenção alterada: ' end || v_item.title;
  insert into public.product_history_events (product_id, product_name, event_type, summary, details, actor_id)
  select v_item.product_id, p.name, v_kind, v_summary, to_jsonb(v_item), auth.uid()
  from public.products p where p.id = v_item.product_id;
  if tg_op = 'DELETE' then return old; else return new; end if;
end;
$$;
drop trigger if exists product_maintenance_log_history on public.product_maintenance;
create trigger product_maintenance_log_history after insert or update or delete on public.product_maintenance
  for each row execute function public.log_product_maintenance_history();

create or replace function public.check_product_inventory(
  p_product_id uuid,
  p_start_date date,
  p_end_date date,
  p_quantity integer default 1,
  p_ignore_appointment_id uuid default null
)
returns table (stock_quantity integer, reserved_quantity integer, maintenance_quantity integer,
  available_quantity integer, operational_status text, inventory_known boolean, can_fulfill boolean)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_stock integer;
  v_status text;
  v_reserved integer;
  v_maintenance integer;
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'Apenas administradores podem consultar estoque.' using errcode = '42501';
  end if;
  if p_start_date is null or p_end_date is null or p_end_date < p_start_date or coalesce(p_quantity, 0) < 1 then
    raise exception 'Informe um período e uma quantidade válidos.';
  end if;
  select p.stock_quantity, p.operational_status into v_stock, v_status
  from public.products p where p.id = p_product_id;
  if not found then raise exception 'Produto não encontrado.' using errcode = 'P0002'; end if;
  select coalesce(sum(ai.quantity), 0)::integer into v_reserved
  from public.appointment_items ai join public.appointments a on a.id = ai.appointment_id
  where ai.product_id = p_product_id and a.status = 'confirmed'
    and a.id is distinct from p_ignore_appointment_id
    and coalesce(a.delivery_date, a.event_date) <= p_end_date
    and coalesce(a.pickup_date, a.event_date) >= p_start_date;
  select coalesce(sum(m.quantity), 0)::integer into v_maintenance
  from public.product_maintenance m
  where m.product_id = p_product_id and m.status in ('scheduled', 'in_progress')
    and m.start_date <= p_end_date and coalesce(m.end_date, 'infinity'::date) >= p_start_date;
  return query select v_stock, v_reserved, v_maintenance,
    case when v_stock is null then null else greatest(v_stock - v_reserved - v_maintenance, 0) end,
    v_status, v_stock is not null,
    v_stock is not null and v_status not in ('maintenance', 'unavailable')
      and v_stock - v_reserved - v_maintenance >= p_quantity;
end;
$$;
revoke all on function public.check_product_inventory(uuid, date, date, integer, uuid) from public;
grant execute on function public.check_product_inventory(uuid, date, date, integer, uuid) to authenticated;

create or replace function public.validate_appointment_item_inventory()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_appointment public.appointments%rowtype;
  v_stock integer;
  v_status text;
  v_reserved integer;
  v_maintenance integer;
begin
  select * into v_appointment from public.appointments where id = new.appointment_id;
  if not found or v_appointment.status <> 'confirmed' or new.product_id is null then return new; end if;
  perform pg_advisory_xact_lock(hashtextextended(new.product_id::text, 0));
  select stock_quantity, operational_status into v_stock, v_status
  from public.products where id = new.product_id;
  if v_status in ('maintenance', 'unavailable') then
    raise exception 'O produto está marcado como % e não pode entrar em uma nova reserva.',
      case when v_status = 'maintenance' then 'em manutenção' else 'indisponível' end;
  end if;
  if v_stock is null then return new; end if;
  select coalesce(sum(ai.quantity), 0)::integer into v_reserved
  from public.appointment_items ai join public.appointments a on a.id = ai.appointment_id
  where ai.product_id = new.product_id and a.status = 'confirmed' and ai.id <> new.id
    and coalesce(a.delivery_date, a.event_date) <= coalesce(v_appointment.pickup_date, v_appointment.event_date)
    and coalesce(a.pickup_date, a.event_date) >= coalesce(v_appointment.delivery_date, v_appointment.event_date);
  select coalesce(sum(m.quantity), 0)::integer into v_maintenance
  from public.product_maintenance m
  where m.product_id = new.product_id and m.status in ('scheduled', 'in_progress')
    and m.start_date <= coalesce(v_appointment.pickup_date, v_appointment.event_date)
    and coalesce(m.end_date, 'infinity'::date) >= coalesce(v_appointment.delivery_date, v_appointment.event_date);
  if v_reserved + v_maintenance + new.quantity > v_stock then
    raise exception 'Estoque insuficiente para %: % disponível no período, % solicitado.',
      (select name from public.products where id = new.product_id),
      greatest(v_stock - v_reserved - v_maintenance, 0), new.quantity;
  end if;
  return new;
end;
$$;
drop trigger if exists appointment_items_validate_inventory on public.appointment_items;
create trigger appointment_items_validate_inventory before insert or update of product_id, quantity, appointment_id
  on public.appointment_items for each row execute function public.validate_appointment_item_inventory();

create or replace function public.validate_appointment_date_inventory()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item record;
  v_stock integer;
  v_status text;
  v_reserved integer;
  v_maintenance integer;
begin
  if new.status <> 'confirmed' then return new; end if;
  for v_item in select product_id, sum(quantity)::integer quantity from public.appointment_items
    where appointment_id = new.id and product_id is not null group by product_id loop
    perform pg_advisory_xact_lock(hashtextextended(v_item.product_id::text, 0));
    select stock_quantity, operational_status into v_stock, v_status from public.products where id = v_item.product_id;
    if v_status in ('maintenance', 'unavailable') then raise exception 'O produto está indisponível para reserva.'; end if;
    if v_stock is null then continue; end if;
    select coalesce(sum(ai.quantity), 0)::integer into v_reserved
    from public.appointment_items ai join public.appointments a on a.id = ai.appointment_id
    where ai.product_id = v_item.product_id and a.status = 'confirmed' and a.id <> new.id
      and coalesce(a.delivery_date, a.event_date) <= coalesce(new.pickup_date, new.event_date)
      and coalesce(a.pickup_date, a.event_date) >= coalesce(new.delivery_date, new.event_date);
    select coalesce(sum(m.quantity), 0)::integer into v_maintenance
    from public.product_maintenance m where m.product_id = v_item.product_id
      and m.status in ('scheduled', 'in_progress')
      and m.start_date <= coalesce(new.pickup_date, new.event_date)
      and coalesce(m.end_date, 'infinity'::date) >= coalesce(new.delivery_date, new.event_date);
    if v_reserved + v_maintenance + v_item.quantity > v_stock then
      raise exception 'Estoque insuficiente para % no período da reserva.',
        (select name from public.products where id = v_item.product_id);
    end if;
  end loop;
  return new;
end;
$$;
drop trigger if exists appointments_validate_inventory on public.appointments;
create trigger appointments_validate_inventory before update of status, delivery_date, pickup_date, event_date
  on public.appointments for each row execute function public.validate_appointment_date_inventory();

notify pgrst, 'reload schema';
