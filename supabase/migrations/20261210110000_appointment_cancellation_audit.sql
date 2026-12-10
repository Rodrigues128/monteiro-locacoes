alter table public.appointments
  add column if not exists cancellation_reason text,
  add column if not exists cancelled_at timestamptz;

notify pgrst, 'reload schema';
