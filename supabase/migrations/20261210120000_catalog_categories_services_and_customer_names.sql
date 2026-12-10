create table if not exists public.product_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now()
);

alter table public.product_categories enable row level security;
revoke all on public.product_categories from anon;
grant select, insert, update, delete on public.product_categories to authenticated;
drop policy if exists "admins manage product categories" on public.product_categories;
create policy "admins manage product categories"
  on public.product_categories for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

insert into public.product_categories (name)
values ('Infláveis'), ('Brinquedos'), ('Jogos'), ('Doces'), ('Decoração'), ('Estrutura'), ('Serviços')
on conflict (name) do nothing;

insert into public.product_categories (name)
select distinct btrim(category)
from public.products
where nullif(btrim(category), '') is not null
on conflict (name) do nothing;

create or replace function public.normalize_customer_name()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.name := initcap(btrim(new.name));
  return new;
end;
$$;

update public.customers
set name = initcap(btrim(name))
where name is distinct from initcap(btrim(name));

drop trigger if exists customers_normalize_name on public.customers;
create trigger customers_normalize_name
before insert or update of name on public.customers
for each row execute function public.normalize_customer_name();

create or replace function public.save_appointment_items(
  p_appointment_id uuid,
  p_items jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'Apenas administradores podem editar os serviços da reserva.' using errcode = '42501';
  end if;
  if not exists (select 1 from public.appointments where id = p_appointment_id) then
    raise exception 'Reserva não encontrada.' using errcode = 'P0002';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'A reserva precisa ter pelo menos um serviço.';
  end if;
  if exists (
    select 1 from jsonb_array_elements(p_items) as items(item)
    where nullif(btrim(item->>'original_name'), '') is null
       or coalesce(nullif(item->>'quantity', '')::integer, 0) < 1
       or (nullif(item->>'unit_amount', '') is not null and (item->>'unit_amount')::numeric < 0)
  ) then
    raise exception 'Revise o nome, a quantidade e o valor unitário dos serviços.';
  end if;

  delete from public.appointment_items where appointment_id = p_appointment_id;
  insert into public.appointment_items (appointment_id, product_id, quantity, original_name, unit_amount)
  select
    p_appointment_id,
    nullif(item->>'product_id', '')::uuid,
    (item->>'quantity')::integer,
    btrim(item->>'original_name'),
    nullif(item->>'unit_amount', '')::numeric
  from jsonb_array_elements(p_items) as items(item);
end;
$$;

revoke all on function public.normalize_customer_name() from public;
revoke all on function public.save_appointment_items(uuid, jsonb) from public;
grant execute on function public.save_appointment_items(uuid, jsonb) to authenticated;

notify pgrst, 'reload schema';
