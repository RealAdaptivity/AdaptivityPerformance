/** Copy Square Appointments bookings into public.bookings as jobs.
 *
 *  Used by square-sync-bookings (a sweep of the coming weeks) and by
 *  square-webhook (booking.created / booking.updated). Both can see the same
 *  booking at once; square_booking_id is unique, so the second insert fails
 *  harmlessly and the next pass updates the row instead.
 */
import type { SupabaseClient } from 'jsr:@supabase/supabase-js@2';
import type { SquareConfig } from './square.ts';
import {
  mapSquareBooking,
  matchTeamMembersByEmail,
  squareUpdateForExisting,
  type SquareBookingLike,
  type SquareCustomerLike,
} from './squareBookingMap.ts';
import { listSquareTeamMembers, retrieveSquareCustomer, squareServiceNames } from './squareBookings.ts';
import { computeQuoteFromServices } from './servicePricing.ts';
import {
  buildNewJobAlertSms,
  buildNewJobPush,
  eligibleTechs,
  techsToAlert,
  townFromAddress,
  type AlertCandidate,
} from './newJobAlert.ts';
import { sendTwilioSms } from './twilioSms.ts';
import { sendExpoPush } from './expoPush.ts';

export type ImportResult = {
  created: number;
  updated: number;
  canceled: number;
  skipped: number;
  alerted: number;
  errors: string[];
};

/** Bookings that started more than this long ago are not brought in new. */
const BACKFILL_LIMIT_MS = 12 * 60 * 60 * 1000;

type TechRow = { id: string; email: string | null; phone: string | null; square_team_member_id: string | null };

async function loadTechs(admin: SupabaseClient): Promise<TechRow[]> {
  const { data } = await admin
    .from('profiles')
    .select('id, email, phone, square_team_member_id')
    .eq('role', 'tech');
  return (data ?? []) as TechRow[];
}

/** Square team member → tech. Saved links first; any tech without one is
 *  matched to a Square team member with the same email, and the link saved. */
async function teamMemberLinks(
  admin: SupabaseClient,
  cfg: SquareConfig,
  techs: TechRow[],
  neededIds: Set<string>,
): Promise<Map<string, string>> {
  const links = new Map<string, string>();
  for (const t of techs) if (t.square_team_member_id) links.set(t.square_team_member_id, t.id);
  const missing = [...neededIds].some((id) => !links.has(id));
  const unlinked = techs.filter((t) => !t.square_team_member_id && t.email);
  if (!missing || !unlinked.length) return links;
  try {
    const members = await listSquareTeamMembers(cfg);
    const linkedTechs = new Set(links.values());
    for (const [memberId, techId] of matchTeamMembersByEmail(members, unlinked)) {
      if (links.has(memberId) || linkedTechs.has(techId)) continue;
      const { error } = await admin.from('profiles').update({ square_team_member_id: memberId }).eq('id', techId);
      if (!error) {
        links.set(memberId, techId);
        linkedTechs.add(techId);
      }
    }
  } catch (e) {
    console.warn('[square import] team members:', e instanceof Error ? e.message : e);
  }
  return links;
}

export async function importSquareBookings(
  admin: SupabaseClient,
  cfg: SquareConfig,
  bookings: SquareBookingLike[],
  opts: { alert?: boolean; timeZone?: string } = {},
): Promise<ImportResult> {
  const result: ImportResult = { created: 0, updated: 0, canceled: 0, skipped: 0, alerted: 0, errors: [] };
  const ours = bookings.filter((b) => b.id && (!b.location_id || b.location_id === cfg.locationId));
  result.skipped += bookings.length - ours.length;
  if (!ours.length) return result;

  const segments = ours.flatMap((b) => b.appointment_segments ?? []);
  const techs = await loadTechs(admin);
  const links = await teamMemberLinks(
    admin,
    cfg,
    techs,
    new Set(segments.map((s) => s.team_member_id).filter((id): id is string => Boolean(id))),
  );

  let services = new Map<string, { name: string; priceCents: number | null }>();
  try {
    services = await squareServiceNames(cfg, segments.map((s) => s.service_variation_id ?? ''));
  } catch (e) {
    result.errors.push(`service names: ${e instanceof Error ? e.message : e}`);
  }

  const customers = new Map<string, SquareCustomerLike | null>();
  for (const id of new Set(ours.map((b) => b.customer_id).filter((id): id is string => Boolean(id)))) {
    customers.set(id, await retrieveSquareCustomer(cfg, id));
  }

  const { data: existingRows } = await admin
    .from('bookings')
    .select('id, status, mechanic_id, square_booking_id, square_version')
    .in('square_booking_id', ours.map((b) => b.id));
  const existing = new Map((existingRows ?? []).map((r) => [r.square_booking_id as string, r]));

  const fresh: { id: string; services: string[]; kinds: string[]; address: string; date: string | null; window: string | null }[] = [];

  for (const b of ours) {
    try {
      const mapped = mapSquareBooking({
        booking: b,
        customer: b.customer_id ? customers.get(b.customer_id) : null,
        services,
        techByTeamMember: links,
        timeZone: opts.timeZone,
      });
      const row = existing.get(b.id);
      if (row) {
        if (row.square_version != null && mapped.square_version != null && mapped.square_version < row.square_version) {
          result.skipped++;
          continue;
        }
        const patch = squareUpdateForExisting(
          { status: row.status as string, mechanic_id: (row.mechanic_id as string | null) ?? null },
          mapped,
        );
        const { error } = await admin.from('bookings').update(patch).eq('id', row.id);
        if (error) throw error;
        if (patch.status === 'CANCELED' && row.status !== 'CANCELED') result.canceled++;
        else result.updated++;
        continue;
      }

      const startMs = b.start_at ? Date.parse(b.start_at) : NaN;
      if (mapped.canceled || (Number.isFinite(startMs) && startMs < Date.now() - BACKFILL_LIMIT_MS)) {
        result.skipped++;
        continue;
      }
      const quote = computeQuoteFromServices(mapped.services);
      const serviceList = mapped.services.length ? mapped.services : quote.serviceTitles;
      const { data: inserted, error } = await admin
        .from('bookings')
        .insert({
          reference_code: '',
          booking_source: 'square',
          square_booking_id: mapped.square_booking_id,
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
          vehicle_description: mapped.vehicle_description,
          services: serviceList,
          total_estimate: mapped.squareTotalDollars ?? quote.quotedDollars,
          location_type: 'mobile',
          status: 'UNASSIGNED',
          mechanic_id: mapped.mechanic_id,
          preferred_date: mapped.preferred_date,
          preferred_time_window: mapped.preferred_time_window,
          customer_notes: mapped.customer_notes,
          payment_status: 'pay_in_person',
          quote_status: quote.mode === 'diagnostic' ? 'awaiting_diagnostic' : 'none',
        })
        .select('id')
        .single();
      if (error) {
        // Inserted a moment ago by the webhook or another sync.
        if ((error as { code?: string }).code === '23505') {
          result.skipped++;
          continue;
        }
        throw error;
      }
      result.created++;
      if (!mapped.mechanic_id) {
        fresh.push({
          id: inserted.id as string,
          services: serviceList,
          kinds: quote.serviceKinds,
          address: mapped.customer_address,
          date: mapped.preferred_date,
          window: mapped.preferred_time_window,
        });
      }
    } catch (e) {
      result.errors.push(`${b.id}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  if (opts.alert !== false && fresh.length) {
    result.alerted = await alertTechs(admin, techs, fresh).catch((e) => {
      result.errors.push(`alerts: ${e instanceof Error ? e.message : e}`);
      return 0;
    });
  }
  return result;
}

/** The same "new job available" push and text a website booking sends. */
async function alertTechs(
  admin: SupabaseClient,
  techs: TechRow[],
  jobs: { id: string; services: string[]; kinds: string[]; address: string; date: string | null; window: string | null }[],
): Promise<number> {
  const ids = techs.map((t) => t.id);
  if (!ids.length) return 0;
  const { data: details } = await admin
    .from('mechanic_details')
    .select('profile_id, specialties, terminated_at')
    .in('profile_id', ids);
  const byId = new Map((details ?? []).map((d) => [d.profile_id as string, d]));
  const candidates: AlertCandidate[] = techs.map((t) => {
    const d = byId.get(t.id);
    return {
      id: t.id,
      phone: t.phone,
      specialties: (d?.specialties as string[] | null) ?? null,
      terminatedAt: (d?.terminated_at as string | null) ?? null,
    };
  });
  const siteUrl = (Deno.env.get('ADAPTIVITY_SITE_URL')?.trim() || 'https://adaptivityperformance.com').replace(/\/$/, '');
  const canText = Boolean(
    Deno.env.get('TWILIO_ACCOUNT_SID') && Deno.env.get('TWILIO_AUTH_TOKEN') && Deno.env.get('TWILIO_FROM_NUMBER'),
  );

  let sent = 0;
  for (const job of jobs) {
    const info = {
      service: job.services[0] ?? 'Service call',
      town: townFromAddress(job.address),
      shopDropOff: false,
      preferredDate: job.date,
      preferredTimeWindow: job.window,
    };
    const eligible = eligibleTechs(candidates, job.kinds);
    if (eligible.length) {
      const { data: tokenRows } = await admin
        .from('device_push_tokens')
        .select('expo_push_token')
        .in('profile_id', eligible.map((t) => t.id));
      const push = await sendExpoPush(
        (tokenRows ?? []).map((r) => r.expo_push_token as string),
        { ...buildNewJobPush(info), data: { type: 'new_job', bookingId: job.id } },
      ).catch(() => ({ sent: 0 }));
      sent += push.sent;
    }
    if (canText) {
      const body = buildNewJobAlertSms({ ...info, portalUrl: `${siteUrl}/portal` });
      const results = await Promise.allSettled(techsToAlert(candidates, job.kinds).map((t) => sendTwilioSms(t.phone!, body)));
      sent += results.filter((r) => r.status === 'fulfilled' && r.value.sent).length;
    }
  }
  return sent;
}
