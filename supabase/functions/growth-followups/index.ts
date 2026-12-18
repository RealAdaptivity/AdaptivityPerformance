import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { createClient } from 'jsr:@supabase/supabase-js@2';
import { handleCors, jsonResponse } from '../_shared/http.ts';
import { sendTwilioSms } from '../_shared/twilioSms.ts';
import {
  GOOGLE_REVIEW_URL,
  SQUARE_BOOKING_URL,
  buildReviewReminderSms,
  buildUnassignedAlertSms,
  buildWinBackSms,
  customerTextingHours,
  ownerAlertPhones,
  ownerTextingHours,
  phoneKey,
  townFrom,
  unassignedNeedsAlert,
  wantsWinBack,
} from '../_shared/growthFollowups.ts';

/**
 * Runs every 15 minutes from pg_cron (see the growth_followups migration).
 *
 * 1. Review ask: the day after a paid repair, one text with the Google review
 *    link. A phone number gets at most one ask every 180 days.
 * 2. Win-back: an hour after a customer cancels in Square, one text inviting
 *    them to pick another time, unless they already rebooked.
 * 3. Owner alert: a job with no tech close to its appointment (or 2 hours
 *    after booking when it has no time) texts every admin once (or
 *    OWNER_ALERT_PHONE, or the shop number, when no admin has a phone).
 *
 * Every row is marked when it is handled so nothing is sent twice. Texts that
 * are skipped because Twilio is not set up stay unmarked and are tried again.
 */

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

type Sent = { sent: boolean; skipped?: string; error?: string };
/** Mark the row unless Twilio isn't set up yet (then try again next run). */
const handled = (r: Sent) => r.sent || !!r.error;

Deno.serve(async (req) => {
  const cors = handleCors(req);
  if (cors) return cors;

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const secret = req.headers.get('x-cron-secret') ?? '';
  const { data: ok } = await admin.rpc('check_cron_secret', { p_name: 'adaptivity_growth_cron_secret', p_value: secret });
  if (ok !== true) return jsonResponse({ error: 'Unauthorized' }, 401);

  const now = new Date();
  const iso = (ms: number) => new Date(now.getTime() + ms).toISOString();
  const siteUrl = (Deno.env.get('ADAPTIVITY_SITE_URL')?.trim() || 'https://adaptivityperformance.com').replace(/\/$/, '');
  const reviewUrl = Deno.env.get('GOOGLE_REVIEW_URL')?.trim() || GOOGLE_REVIEW_URL;
  const report = { reviews: 0, winBacks: 0, ownerAlerts: 0, skipped: [] as string[], errors: [] as string[] };

  // 1. Review asks.
  if (customerTextingHours(now)) {
    const { data: due, error } = await admin
      .from('job_payments')
      .select('booking_id, refunded_cents, bookings!inner(customer_name, customer_phone, vehicle_description, mechanic_id)')
      .eq('kind', 'charge')
      .is('review_reminder_sent_at', null)
      .gte('created_at', iso(-2 * DAY))
      .lte('created_at', iso(-20 * HOUR))
      .limit(50);
    if (error) report.errors.push(`reviews: ${error.message}`);

    const { data: recent } = await admin
      .from('job_payments')
      .select('bookings!inner(customer_phone)')
      .gte('review_reminder_sent_at', iso(-180 * DAY));
    const asked = new Set(
      (recent ?? []).map((r) => phoneKey((r.bookings as unknown as { customer_phone: string | null }).customer_phone)),
    );

    for (const row of due ?? []) {
      const b = row.bookings as unknown as {
        customer_name: string | null;
        customer_phone: string | null;
        vehicle_description: string | null;
        mechanic_id: string | null;
      };
      const key = phoneKey(b.customer_phone);
      const mark = () =>
        admin.from('job_payments').update({ review_reminder_sent_at: now.toISOString() }).eq('booking_id', row.booking_id);
      if (!key || asked.has(key) || (row.refunded_cents ?? 0) > 0) {
        await mark();
        continue;
      }
      const { data: tech } = b.mechanic_id
        ? await admin.from('profiles').select('full_name').eq('id', b.mechanic_id).maybeSingle()
        : { data: null };
      const r = await sendTwilioSms(
        b.customer_phone!,
        buildReviewReminderSms({
          customerName: b.customer_name,
          vehicle: b.vehicle_description,
          techName: tech?.full_name ?? null,
          reviewUrl,
        }),
      );
      if (r.skipped) report.skipped.push(r.skipped);
      if (r.error) report.errors.push(`review ${row.booking_id}: ${r.error}`);
      if (handled(r)) {
        await mark();
        asked.add(key);
        if (r.sent) report.reviews++;
      }
    }
  }

  // 2. Win-back after a customer cancels.
  if (customerTextingHours(now)) {
    const { data: canceled, error } = await admin
      .from('bookings')
      .select('id, customer_name, customer_phone, vehicle_description, created_at, square_booking_id, square_status')
      .eq('status', 'CANCELED')
      .is('winback_sent_at', null)
      .gte('canceled_at', iso(-DAY))
      .lte('canceled_at', iso(-HOUR))
      .limit(50);
    if (error) report.errors.push(`win-back: ${error.message}`);

    for (const b of canceled ?? []) {
      const mark = () => admin.from('bookings').update({ winback_sent_at: now.toISOString() }).eq('id', b.id);
      const key = phoneKey(b.customer_phone);
      if (!key || !wantsWinBack(b)) {
        await mark();
        continue;
      }
      // Already rebooked or has another visit coming: no text.
      const { data: others } = await admin
        .from('bookings')
        .select('id, customer_phone, status, created_at')
        .neq('id', b.id)
        .gte('created_at', iso(-60 * DAY))
        .ilike('customer_phone', `%${key.slice(-4)}%`);
      const rebooked = (others ?? []).some(
        (o) => phoneKey(o.customer_phone) === key && (o.status !== 'CANCELED' || o.created_at > b.created_at),
      );
      if (rebooked) {
        await mark();
        continue;
      }
      const r = await sendTwilioSms(
        b.customer_phone,
        buildWinBackSms({ customerName: b.customer_name, vehicle: b.vehicle_description, bookingUrl: SQUARE_BOOKING_URL }),
      );
      if (r.skipped) report.skipped.push(r.skipped);
      if (r.error) report.errors.push(`win-back ${b.id}: ${r.error}`);
      if (handled(r)) {
        await mark();
        if (r.sent) report.winBacks++;
      }
    }
  }

  // 3. Owner alert for jobs nobody has taken.
  if (ownerTextingHours(now)) {
    const { data: open, error } = await admin
      .from('bookings')
      .select(
        'id, reference_code, services, customer_address, customer_name, customer_phone, preferred_date, preferred_time_window, created_at, scheduled_start_at',
      )
      .eq('status', 'UNASSIGNED')
      .is('mechanic_id', null)
      .is('unassigned_alert_sent_at', null)
      .gte('created_at', iso(-14 * DAY))
      .limit(50);
    if (error) report.errors.push(`owner alerts: ${error.message}`);

    const due = (open ?? []).filter((j) => unassignedNeedsAlert(j, now));
    if (due.length) {
      const { data: admins } = await admin.from('profiles').select('phone').eq('role', 'admin');
      const phones = ownerAlertPhones(
        (admins ?? []).map((a) => a.phone as string | null),
        Deno.env.get('OWNER_ALERT_PHONE'),
        Deno.env.get('TWILIO_FROM_NUMBER'),
      );
      for (const j of due) {
        const body = buildUnassignedAlertSms({
          referenceCode: j.reference_code,
          service: Array.isArray(j.services) ? (j.services[0] ?? null) : null,
          town: townFrom(j.customer_address),
          when: [j.preferred_date, j.preferred_time_window?.replace(/\s*\(.*\)\s*$/, '')].filter(Boolean).join(' ') || null,
          customerName: j.customer_name,
          customerPhone: j.customer_phone,
          waitingHours: (now.getTime() - Date.parse(j.created_at)) / HOUR,
          adminUrl: `${siteUrl}/admin`,
        });
        const results = await Promise.all(phones.map((p) => sendTwilioSms(p, body)));
        for (const r of results) {
          if (r.skipped) report.skipped.push(r.skipped);
          if (r.error) report.errors.push(`owner alert ${j.reference_code}: ${r.error}`);
        }
        // No admin phone on file: mark anyway so it isn't retried forever.
        if (!phones.length || results.some(handled)) {
          await admin.from('bookings').update({ unassigned_alert_sent_at: now.toISOString() }).eq('id', j.id);
          if (results.some((r) => r.sent)) report.ownerAlerts++;
        }
      }
    }
  }

  report.skipped = [...new Set(report.skipped)];
  if (report.errors.length) console.warn('[growth-followups]', report.errors);
  return jsonResponse(report);
});
