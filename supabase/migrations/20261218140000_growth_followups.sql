-- Automatic follow-up texts (supabase/functions/growth-followups):
--  * a Google review ask the day after a paid repair,
--  * a "pick another time" text when a customer cancels in Square,
--  * an owner alert when a job has had no tech for too long.
--
-- Each sends once: the row is stamped when it is handled.

alter table public.job_payments add column if not exists review_reminder_sent_at timestamptz;

alter table public.bookings
  add column if not exists canceled_at timestamptz,
  add column if not exists winback_sent_at timestamptz,
  add column if not exists unassigned_alert_sent_at timestamptz,
  add column if not exists square_status text;

-- When a job became canceled (the win-back waits an hour after this).
create or replace function public.stamp_booking_canceled_at()
returns trigger
language plpgsql
set search_path = public
as $fn$
begin
  if new.status = 'CANCELED' and (tg_op = 'INSERT' or old.status is distinct from 'CANCELED') then
    new.canceled_at := now();
  elsif new.status is distinct from 'CANCELED' then
    new.canceled_at := null;
    new.winback_sent_at := null;
  end if;
  return new;
end;
$fn$;

drop trigger if exists bookings_stamp_canceled_at on public.bookings;
create trigger bookings_stamp_canceled_at
  before insert or update of status on public.bookings
  for each row execute function public.stamp_booking_canceled_at();

-- Jobs canceled before this existed never get a win-back text.
update public.bookings
  set canceled_at = coalesce(canceled_at, updated_at, created_at), winback_sent_at = coalesce(winback_sent_at, now())
  where status = 'CANCELED';

-- Shared secret the cron job sends; the function checks it with this RPC so
-- the secret only lives in the vault.
do $$
begin
  if not exists (select 1 from vault.secrets where name = 'adaptivity_growth_cron_secret') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(24), 'hex'), 'adaptivity_growth_cron_secret');
  end if;
end $$;

create or replace function public.check_cron_secret(p_name text, p_value text)
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select coalesce(p_name like 'adaptivity\_%\_cron\_secret' and length(coalesce(p_value, '')) >= 16 and exists (
    select 1 from vault.decrypted_secrets s where s.name = p_name and s.decrypted_secret = p_value
  ), false);
$fn$;

revoke all on function public.check_cron_secret(text, text) from public, anon, authenticated;
grant execute on function public.check_cron_secret(text, text) to service_role;

do $$
begin
  perform cron.unschedule('growth-followups');
exception when others then
  null;
end $$;

select cron.schedule(
  'growth-followups',
  '*/15 * * * *',
  $schedule$
    select net.http_post(
      url := (select decrypted_secret from vault.decrypted_secrets where name = 'adaptivity_project_url' limit 1)
        || '/functions/v1/growth-followups',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'adaptivity_anon_key' limit 1),
        'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'adaptivity_growth_cron_secret' limit 1)
      ),
      body := '{}'::jsonb
    );
  $schedule$
);
