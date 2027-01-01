alter table public.admin_users add column if not exists username text;

do $$
declare
  staff record;
  base_username text;
  candidate text;
  suffix integer;
begin
  for staff in
    select admin.user_id, auth_user.email, admin.display_name
    from public.admin_users admin
    left join auth.users auth_user on auth_user.id = admin.user_id
    where admin.username is null or btrim(admin.username) = ''
    order by admin.created_at nulls first, admin.user_id
  loop
    base_username := lower(regexp_replace(
      split_part(coalesce(nullif(staff.email, ''), nullif(staff.display_name, ''), 'usuario'), '@', 1),
      '[^a-zA-Z0-9._-]', '', 'g'
    ));
    base_username := left(coalesce(nullif(base_username, ''), 'usuario'), 24);
    candidate := base_username;
    suffix := 1;
    while exists (select 1 from public.admin_users where lower(username) = candidate and user_id <> staff.user_id) loop
      candidate := left(base_username, 24) || '-' || suffix::text;
      suffix := suffix + 1;
    end loop;
    update public.admin_users set username = candidate where user_id = staff.user_id;
  end loop;
end $$;

alter table public.admin_users alter column username set not null;
alter table public.admin_users drop constraint if exists admin_users_username_format_check;
alter table public.admin_users add constraint admin_users_username_format_check
  check (username ~ '^[a-z0-9._-]{3,32}$');
create unique index if not exists admin_users_username_unique_index on public.admin_users (lower(username));

notify pgrst, 'reload schema';
