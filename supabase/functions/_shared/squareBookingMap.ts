/** Turning a Square Appointments booking into one of our jobs.
 *
 *  Customers book on the Square booking page; square-sync-bookings and
 *  square-webhook copy each booking into public.bookings so it shows on the
 *  tech portal and the dispatch board. This file is the pure part of that:
 *  no imports, no network, so it can be unit-tested without Deno or Square.
 */

export type SquareAddressLike = {
  address_line_1?: string;
  address_line_2?: string;
  locality?: string;
  administrative_district_level_1?: string;
  postal_code?: string;
};

export type SquareSegmentLike = {
  service_variation_id?: string;
  team_member_id?: string;
  duration_minutes?: number;
  service_variation_version?: number;
  any_team_member?: boolean;
};

export type SquareBookingLike = {
  id: string;
  version?: number;
  status?: string;
  start_at?: string;
  location_id?: string;
  location_type?: string;
  customer_id?: string;
  customer_note?: string;
  seller_note?: string;
  address?: SquareAddressLike;
  appointment_segments?: SquareSegmentLike[];
};

export type SquareCustomerLike = {
  given_name?: string;
  family_name?: string;
  company_name?: string;
  nickname?: string;
  email_address?: string;
  phone_number?: string;
  address?: SquareAddressLike;
};

export type ServiceInfo = { name: string; priceCents: number | null };

/** Square statuses that mean the visit is off. */
const CANCELED_STATUSES = new Set(['CANCELLED_BY_CUSTOMER', 'CANCELLED_BY_SELLER', 'DECLINED']);

export function isCanceledSquareStatus(status: string | undefined): boolean {
  return CANCELED_STATUSES.has(String(status ?? '').toUpperCase());
}

export function formatSquareAddress(a: SquareAddressLike | undefined | null): string {
  if (!a) return '';
  const street = [a.address_line_1, a.address_line_2].map((s) => s?.trim()).filter(Boolean).join(' ');
  const stateZip = [a.administrative_district_level_1?.trim(), a.postal_code?.trim()].filter(Boolean).join(' ');
  return [street, a.locality?.trim(), stateZip].filter(Boolean).join(', ');
}

export function squareCustomerName(c: SquareCustomerLike | null | undefined): string {
  if (!c) return '';
  const full = [c.given_name, c.family_name].map((s) => s?.trim()).filter(Boolean).join(' ');
  return full || c.company_name?.trim() || c.nickname?.trim() || '';
}

/** Local date (YYYY-MM-DD) and time ("2:30 PM") of an ISO instant in `timeZone`. */
export function localDateAndTime(iso: string, timeZone: string): { date: string; time: string } | null {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return {
    date: `${get('year')}-${get('month')}-${get('day')}`,
    time: `${get('hour')}:${get('minute')} ${get('dayPeriod').toUpperCase()}`,
  };
}

function durationLabel(minutes: number): string {
  if (minutes <= 0) return '';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return `${m} min`;
  return m ? `${h} hr ${m} min` : `${h} hr`;
}

/** Square bookings have no vehicle field, so customers write it in the note.
 *  '2015 F-150, check engine light' → '2015 F-150'; 'my 2019 Honda Civic Si
 *  won't start' → '2019 Honda Civic Si'. Null when no model year is given. */
export function vehicleFromNote(note: string | undefined | null): string | null {
  const m = /\b((?:19[5-9]\d|20[0-4]\d))\s+([A-Za-z][\w-]*(?:\s+(?!won|wont|is|has|needs|with|and|that|the|it|not)[A-Za-z0-9][\w-]*){0,2})/i.exec(note ?? '');
  return m ? `${m[1]} ${m[2]}`.replace(/[.,;:]+$/, '').trim() : null;
}

export const NO_VEHICLE = 'Vehicle not listed';

export type MappedSquareJob = {
  square_booking_id: string;
  square_version: number | null;
  square_customer_id: string | null;
  square_team_member_id: string | null;
  scheduled_start_at: string | null;
  vehicle_description: string;
  customer_name: string;
  customer_phone: string;
  customer_email: string | null;
  customer_address: string;
  zip_code: string | null;
  services: string[];
  /** Sum of the Square service prices in dollars, or null when Square has none. */
  squareTotalDollars: number | null;
  preferred_date: string | null;
  preferred_time_window: string | null;
  customer_notes: string | null;
  /** The tech this booking's Square team member is linked to, if any. */
  mechanic_id: string | null;
  canceled: boolean;
  /** Square's own booking status, e.g. CANCELLED_BY_CUSTOMER. */
  square_status: string | null;
};

/**
 * Map a Square booking (plus its customer and service names) onto our job
 * fields. Columns the job needs but Square doesn't have (the vehicle) are left
 * for the caller; nothing here decides status beyond "canceled or not".
 */
export function mapSquareBooking(input: {
  booking: SquareBookingLike;
  customer?: SquareCustomerLike | null;
  services: Map<string, ServiceInfo>;
  techByTeamMember: Map<string, string>;
  timeZone?: string;
}): MappedSquareJob {
  const { booking: b, customer, services, techByTeamMember } = input;
  const tz = input.timeZone || 'America/Chicago';
  const segments = b.appointment_segments ?? [];

  const names: string[] = [];
  let total = 0;
  let priced = false;
  for (const s of segments) {
    const info = s.service_variation_id ? services.get(s.service_variation_id) : undefined;
    if (info?.name && !names.includes(info.name)) names.push(info.name);
    if (info?.priceCents != null) {
      total += info.priceCents;
      priced = true;
    }
  }

  const teamMemberId = segments.find((s) => s.team_member_id && !s.any_team_member)?.team_member_id
    ?? segments.find((s) => s.team_member_id)?.team_member_id
    ?? null;

  const address = formatSquareAddress(b.address) || formatSquareAddress(customer?.address);
  const zip = b.address?.postal_code?.trim() || customer?.address?.postal_code?.trim() || null;

  const when = b.start_at ? localDateAndTime(b.start_at, tz) : null;
  const minutes = segments.reduce((sum, s) => sum + (Number(s.duration_minutes) || 0), 0);
  const window = when ? [when.time, minutes ? `(${durationLabel(minutes)})` : ''].filter(Boolean).join(' ') : null;

  const notes = [
    b.customer_note?.trim(),
    b.seller_note?.trim() ? `Shop note: ${b.seller_note.trim()}` : '',
  ].filter(Boolean).join('\n\n');

  return {
    square_booking_id: b.id,
    square_version: typeof b.version === 'number' ? b.version : null,
    square_customer_id: b.customer_id?.trim() || null,
    square_team_member_id: teamMemberId,
    scheduled_start_at: b.start_at ?? null,
    vehicle_description: vehicleFromNote(b.customer_note) || NO_VEHICLE,
    customer_name: squareCustomerName(customer) || 'Square customer',
    customer_phone: customer?.phone_number?.trim() || '',
    customer_email: customer?.email_address?.trim() || null,
    customer_address: address,
    zip_code: zip,
    services: names,
    squareTotalDollars: priced ? Math.round(total) / 100 : null,
    preferred_date: when?.date ?? null,
    preferred_time_window: window,
    customer_notes: notes ? notes.slice(0, 1000) : null,
    mechanic_id: teamMemberId ? techByTeamMember.get(teamMemberId) ?? null : null,
    canceled: isCanceledSquareStatus(b.status),
    square_status: b.status?.trim() || null,
  };
}

/**
 * The changes to make to an existing job when its Square booking changes.
 * Square owns the customer, time, services and notes. The job's own progress
 * (en route, on site, completed) is ours and is never rolled back; a canceled
 * booking cancels the job only while no work has been done on it. A tech is
 * only replaced when Square names one we know; an unlinked Square team member
 * (usually the owner, whom Square puts on every booking) leaves it alone.
 */
export function squareUpdateForExisting(
  existing: { status: string; mechanic_id: string | null },
  mapped: MappedSquareJob,
): Record<string, unknown> {
  const patch: Record<string, unknown> = {
    square_version: mapped.square_version,
    square_customer_id: mapped.square_customer_id,
    square_team_member_id: mapped.square_team_member_id,
    scheduled_start_at: mapped.scheduled_start_at,
    square_status: mapped.square_status,
    customer_name: mapped.customer_name,
    customer_phone: mapped.customer_phone,
    customer_email: mapped.customer_email,
    customer_address: mapped.customer_address,
    zip_code: mapped.zip_code,
    preferred_date: mapped.preferred_date,
    preferred_time_window: mapped.preferred_time_window,
    customer_notes: mapped.customer_notes,
  };
  if (mapped.services.length) patch.services = mapped.services;
  const untouched = existing.status === 'UNASSIGNED' || existing.status === 'CANCELED';
  if (mapped.canceled && existing.status !== 'COMPLETED' && existing.status !== 'ON_SITE') {
    patch.status = 'CANCELED';
  } else if (!mapped.canceled && existing.status === 'CANCELED') {
    patch.status = 'UNASSIGNED';
  }
  if (mapped.mechanic_id && untouched && mapped.mechanic_id !== existing.mechanic_id) {
    patch.mechanic_id = mapped.mechanic_id;
  }
  return patch;
}

/** Square team member id → our tech, matched on email (case-insensitive). */
export function matchTeamMembersByEmail(
  teamMembers: { id: string; email_address?: string }[],
  techs: { id: string; email: string | null }[],
): Map<string, string> {
  const byEmail = new Map(
    techs.filter((t) => t.email).map((t) => [String(t.email).trim().toLowerCase(), t.id] as const),
  );
  const out = new Map<string, string>();
  for (const m of teamMembers) {
    const tech = m.email_address ? byEmail.get(m.email_address.trim().toLowerCase()) : undefined;
    if (tech) out.set(m.id, tech);
  }
  return out;
}

/** The booking with its segments pointed at `teamMemberId`, for UpdateBooking. */
export function reassignSegments(
  segments: SquareSegmentLike[],
  teamMemberId: string,
): SquareSegmentLike[] {
  return segments.map((s) => {
    const { any_team_member: _any, ...rest } = s;
    return { ...rest, team_member_id: teamMemberId };
  });
}
