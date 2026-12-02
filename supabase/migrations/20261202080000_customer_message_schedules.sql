-- Scheduled customer email/SMS messages (Admin → Customers).
-- Service-role dispatch via /api/cron/dispatch-customer-messages.
-- Admins may manage rows through the Admin API (service role); RLS is defense in depth.

create table if not exists public.customer_message_schedules (
  id uuid primary key default gen_random_uuid(),
  channel text not null
    constraint customer_message_schedules_channel_check
      check (channel in ('email', 'sms', 'both')),
  subject text not null default '',
  message text not null,
  recipients jsonb not null default '[]'::jsonb
    constraint customer_message_schedules_recipients_array_check
      check (jsonb_typeof(recipients) = 'array'),
  respect_promo_opt_out boolean not null default true,
  scheduled_for timestamptz not null,
  status text not null default 'scheduled'
    constraint customer_message_schedules_status_check
      check (status in ('scheduled', 'sending', 'sent', 'failed', 'cancelled')),
  result_summary text,
  result_payload jsonb,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  sent_at timestamptz,
  constraint customer_message_schedules_message_nonempty check (char_length(trim(message)) > 0),
  constraint customer_message_schedules_recipients_nonempty check (jsonb_array_length(recipients) > 0)
);

comment on table public.customer_message_schedules is
  'Admin-scheduled customer email/SMS. Editable/cancellable while status=scheduled and scheduled_for is in the future.';

create index if not exists idx_customer_message_schedules_due
  on public.customer_message_schedules (scheduled_for asc)
  where status = 'scheduled';

create index if not exists idx_customer_message_schedules_status_created
  on public.customer_message_schedules (status, created_at desc);

alter table public.customer_message_schedules enable row level security;

drop policy if exists customer_message_schedules_admin_all on public.customer_message_schedules;
create policy customer_message_schedules_admin_all on public.customer_message_schedules
  for all
  using (
    public.is_superadmin(auth.uid())
    or exists (
      select 1
      from public.admins a
      where a.user_id = auth.uid()
        and a.role in ('admin', 'superadmin')
    )
  )
  with check (
    public.is_superadmin(auth.uid())
    or exists (
      select 1
      from public.admins a
      where a.user_id = auth.uid()
        and a.role in ('admin', 'superadmin')
    )
  );

revoke all on table public.customer_message_schedules from anon, authenticated;
grant select, insert, update, delete on table public.customer_message_schedules to authenticated;
