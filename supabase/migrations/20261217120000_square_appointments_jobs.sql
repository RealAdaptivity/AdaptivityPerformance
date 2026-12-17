-- Square Appointments bookings become jobs.
--
-- Customers book on the Square booking page. square-sync-bookings and
-- square-webhook copy each booking into bookings (booking_source 'square'),
-- keyed by square_booking_id, so it shows on the tech portal and the dispatch
-- board. When a tech claims one, claim-booking puts that tech back on the
-- Square booking, using the tech's square_team_member_id.

alter table public.bookings
  add column if not exists square_booking_id text,
  add column if not exists square_version integer,
  add column if not exists square_customer_id text,
  add column if not exists square_team_member_id text,
  add column if not exists scheduled_start_at timestamptz;

create unique index if not exists bookings_square_booking_id_key
  on public.bookings (square_booking_id)
  where square_booking_id is not null;

create index if not exists bookings_scheduled_start_at_idx
  on public.bookings (scheduled_start_at);

alter table public.bookings
  drop constraint if exists bookings_booking_source_check;
alter table public.bookings
  add constraint bookings_booking_source_check
  check (booking_source in ('website', 'phone', 'tech', 'square'));

comment on column public.bookings.booking_source is
  'website: the customer booked online on our own form. phone: an admin booked it for a caller from the dispatch board. tech: a technician booked it for a customer from the tech portal. square: the customer booked on the Square booking page and it was imported.';
comment on column public.bookings.square_booking_id is
  'The Square Appointments booking this job was imported from.';
comment on column public.bookings.square_version is
  'Square''s version of the booking when last imported; older webhook deliveries are ignored.';
comment on column public.bookings.scheduled_start_at is
  'Appointment start time from Square. preferred_date / preferred_time_window hold the same in shop-local time for display.';

alter table public.profiles
  add column if not exists square_team_member_id text;

create unique index if not exists profiles_square_team_member_id_key
  on public.profiles (square_team_member_id)
  where square_team_member_id is not null;

comment on column public.profiles.square_team_member_id is
  'The Square team member this technician is. Matched by email on import, or set by an admin; used to show Square bookings assigned to them and to assign them on Square when they claim a job.';

-- When the last sweep of Square bookings ran, so portal loads arriving
-- together do not all call Square. Only edge functions (service role) use it.
create table if not exists public.square_booking_sync (
  id integer primary key default 1 check (id = 1),
  last_run_at timestamptz,
  last_result jsonb
);
alter table public.square_booking_sync enable row level security;
