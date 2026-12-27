create table if not exists public.reservation_labels (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  color text not null default '#ec4899',
  created_at timestamptz not null default now(),
  constraint reservation_labels_name_unique unique (name),
  constraint reservation_labels_name_not_blank check (length(trim(name)) > 0),
  constraint reservation_labels_color_hex check (color ~ '^#[0-9A-Fa-f]{6}$')
);

create table if not exists public.appointment_label_assignments (
  appointment_id uuid not null references public.appointments(id) on delete cascade,
  label_id uuid not null references public.reservation_labels(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (appointment_id, label_id)
);

create index if not exists appointment_label_assignments_label_id_idx
  on public.appointment_label_assignments(label_id);

alter table public.reservation_labels enable row level security;
alter table public.reservation_labels force row level security;
alter table public.appointment_label_assignments enable row level security;
alter table public.appointment_label_assignments force row level security;

drop policy if exists "admins manage reservation labels" on public.reservation_labels;
create policy "admins manage reservation labels"
on public.reservation_labels for all to authenticated
using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admins manage appointment label assignments" on public.appointment_label_assignments;
create policy "admins manage appointment label assignments"
on public.appointment_label_assignments for all to authenticated
using (public.is_admin()) with check (public.is_admin());

grant select, insert, update, delete on public.reservation_labels to authenticated;
grant select, insert, update, delete on public.appointment_label_assignments to authenticated;
