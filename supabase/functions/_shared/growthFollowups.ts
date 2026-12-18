/** Automatic follow-up texts that win more business from customers we
 *  already have:
 *
 *  - a Google review ask the day after a paid repair,
 *  - a "pick another time" text when a customer cancels in Square,
 *  - a text to the owner when a job has had no tech for too long.
 *
 *  No imports, so tests/growthFollowups.test.ts can load it with node.
 */

export const GOOGLE_REVIEW_URL = 'https://g.page/r/CaIynDu9Qo0SEBM/review';
/** Must match src/site/onlineBooking.ts (the test checks). */
export const SQUARE_BOOKING_URL =
  'https://app.squareup.com/appointments/book/dkm80o1cniy9bx/LC77VP38Q9WZ7/start';
export const BUSINESS_PHONE = '(940) 304-0620';

const HOUR = 60 * 60 * 1000;

/** The hour of day (0-23) in Texas. */
export function centralHour(now: Date): number {
  const h = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', hour: 'numeric', hourCycle: 'h23' }).format(now);
  return Number(h) % 24;
}

/** Customers only get texts between 9 AM and 8 PM Texas time. */
export function customerTextingHours(now: Date): boolean {
  const h = centralHour(now);
  return h >= 9 && h < 20;
}

/** The owner gets job alerts between 7 AM and 9 PM Texas time. */
export function ownerTextingHours(now: Date): boolean {
  const h = centralHour(now);
  return h >= 7 && h < 21;
}

/** Last 10 digits of a US phone number, or null. */
export function phoneKey(phone: string | null | undefined): string | null {
  const d = (phone ?? '').replace(/\D/g, '');
  return d.length >= 10 ? d.slice(-10) : null;
}

/** Who gets owner alerts: every admin with a phone; failing that the
 *  OWNER_ALERT_PHONE setting; failing that the shop number. Never the number
 *  the texts are sent from. */
export function ownerAlertPhones(
  adminPhones: (string | null | undefined)[],
  ownerAlertPhone?: string | null,
  fromNumber?: string | null,
): string[] {
  const from = phoneKey(fromNumber);
  const pick = (list: (string | null | undefined)[]) => {
    const out = new Map<string, string>();
    for (const p of list) {
      const k = phoneKey(p);
      if (k && k !== from && !out.has(k)) out.set(k, p!.trim());
    }
    return [...out.values()];
  };
  const admins = pick(adminPhones);
  if (admins.length) return admins;
  const configured = pick((ownerAlertPhone ?? '').split(','));
  return configured.length ? configured : pick([BUSINESS_PHONE]);
}

export function firstName(name: string | null | undefined): string {
  const f = (name ?? '').trim().split(/\s+/)[0] ?? '';
  return f && !/^square$/i.test(f) && !/^customer$/i.test(f) ? f : 'there';
}

/** A vehicle worth naming in a text ("your 2015 F-150"), or null. */
function vehicleName(vehicle: string | null | undefined): string | null {
  const v = (vehicle ?? '').split('·')[0].trim();
  return v && !/^(vehicle not listed|customer vehicle)$/i.test(v) ? v : null;
}

export function buildReviewReminderSms(input: {
  customerName: string | null;
  vehicle: string | null;
  techName: string | null;
  reviewUrl: string;
}): string {
  const who = input.techName?.trim().split(/\s+/)[0];
  const car = vehicleName(input.vehicle);
  return [
    `Hi ${firstName(input.customerName)}, thanks for choosing Adaptivity Performance${car ? ` for your ${car}` : ''}.`,
    `If ${who ? `${who} took` : 'we took'} good care of you, a quick Google review would mean a lot to our small shop: ${input.reviewUrl}`,
    'Reply STOP to opt out.',
  ].join(' ');
}

export function buildWinBackSms(input: { customerName: string | null; vehicle: string | null; bookingUrl: string }): string {
  const car = vehicleName(input.vehicle);
  return [
    `Hi ${firstName(input.customerName)}, this is Adaptivity Performance. Sorry the last time didn't work out.`,
    `Want to pick another time${car ? ` for your ${car}` : ''}? We come to you: ${input.bookingUrl}`,
    `Or call ${BUSINESS_PHONE}. Reply STOP to opt out.`,
  ].join(' ');
}

export function buildUnassignedAlertSms(input: {
  referenceCode: string;
  service: string | null;
  town: string | null;
  when: string | null;
  customerName: string | null;
  customerPhone: string | null;
  waitingHours: number;
  adminUrl: string;
}): string {
  const what = [input.service?.trim() || 'Service call', input.town, input.when].filter(Boolean).join(', ');
  const waited = input.waitingHours >= 1 ? `${Math.floor(input.waitingHours)}h` : 'a while';
  const customer = [input.customerName?.trim(), input.customerPhone?.trim()].filter(Boolean).join(' ');
  return `Adaptivity: ${input.referenceCode} has had no tech for ${waited}. ${what}.${customer ? ` Customer: ${customer}.` : ''} Assign it: ${input.adminUrl}`;
}

/** Whether an open job with no tech should be flagged to the owner now:
 *  - it was booked at least 30 minutes ago (give techs a chance), and
 *  - its appointment is within 24 hours or already past, or, with no
 *    appointment time, it was booked over 2 hours ago. */
export function unassignedNeedsAlert(
  job: { created_at: string; scheduled_start_at: string | null },
  now: Date,
): boolean {
  const created = Date.parse(job.created_at);
  if (!Number.isFinite(created) || now.getTime() - created < 0.5 * HOUR) return false;
  const start = job.scheduled_start_at ? Date.parse(job.scheduled_start_at) : NaN;
  if (Number.isFinite(start)) return start - now.getTime() <= 24 * HOUR;
  return now.getTime() - created >= 2 * HOUR;
}

/** Only customers who cancelled themselves in Square get a win-back text;
 *  jobs the shop cancelled (duplicates, tests, no availability) do not. */
export function wantsWinBack(job: { square_booking_id: string | null; square_status: string | null }): boolean {
  return !!job.square_booking_id && job.square_status === 'CANCELLED_BY_CUSTOMER';
}

/** Town from "123 Main St, Justin, TX 76247". */
export function townFrom(address: string | null | undefined): string | null {
  const parts = (address ?? '').split(',').map((p) => p.trim()).filter(Boolean);
  const stateAt = parts.findIndex((p) => /^TX\b/i.test(p));
  const town = stateAt > 0 ? parts[stateAt - 1] : parts.length >= 3 ? parts[parts.length - 2] : null;
  return town && !/\d/.test(town) ? town : null;
}
