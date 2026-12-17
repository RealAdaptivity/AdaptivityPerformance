import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { createClient } from 'jsr:@supabase/supabase-js@2';
import { handleCors, jsonResponse } from '../_shared/http.ts';
import { squareConfig } from '../_shared/square.ts';
import { listSquareBookings } from '../_shared/squareBookings.ts';
import { importSquareBookings } from '../_shared/squareBookingImport.ts';

/**
 * square-sync-bookings — bring Square Appointments bookings in as jobs.
 *
 * Looks at bookings from yesterday to 30 days out and creates or updates the
 * matching jobs (see _shared/squareBookingImport.ts). The square-webhook
 * function does the same for each booking the moment Square reports it; this
 * sweep catches anything a webhook missed, and is what makes it work before
 * webhooks are set up.
 *
 * Called by:
 *   - the tech portal and the admin dispatch board when they open (any signed-in
 *     tech or admin). At most one sweep runs every two minutes; the rest return
 *     the last result.
 *   - an admin's "Sync Square" button ({ force: true } skips the wait).
 *   - a scheduler, with the header x-sync-secret: SQUARE_SYNC_SECRET.
 */

const MIN_GAP_MS = 2 * 60 * 1000;
const DAY = 24 * 60 * 60 * 1000;

Deno.serve(async (req: Request) => {
  const cors = handleCors(req);
  if (cors) return cors;
  if (req.method !== 'POST') return jsonResponse({ error: 'Method not allowed' }, 405);

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

  let isAdmin = false;
  const secret = Deno.env.get('SQUARE_SYNC_SECRET')?.trim();
  if (secret && req.headers.get('x-sync-secret') === secret) {
    isAdmin = true;
  } else {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) return jsonResponse({ error: 'Unauthorized' }, 401);
    const userClient = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) return jsonResponse({ error: 'Unauthorized' }, 401);
    const { data: profile } = await admin.from('profiles').select('role').eq('id', user.id).maybeSingle();
    if (profile?.role !== 'admin' && profile?.role !== 'tech') {
      return jsonResponse({ error: 'Technician or admin access required' }, 403);
    }
    isAdmin = profile.role === 'admin';
  }

  const cfg = squareConfig();
  if (!cfg) return jsonResponse({ ok: false, configured: false, error: 'Square is not connected yet (SQUARE_ACCESS_TOKEN and SQUARE_LOCATION_ID).' });

  const body = await req.json().catch(() => ({}));
  const force = isAdmin && body?.force === true;

  const { data: state } = await admin.from('square_booking_sync').select('last_run_at, last_result').eq('id', 1).maybeSingle();
  const last = state?.last_run_at ? Date.parse(state.last_run_at as string) : 0;
  if (!force && Date.now() - last < MIN_GAP_MS) {
    return jsonResponse({ ok: true, configured: true, cached: true, lastRunAt: state?.last_run_at, result: state?.last_result });
  }
  // Claim the slot before the slow part, so portal loads arriving together
  // don't all sweep.
  const startedAt = new Date().toISOString();
  await admin.from('square_booking_sync').upsert({ id: 1, last_run_at: startedAt });

  try {
    const from = new Date(Date.now() - DAY).toISOString();
    const to = new Date(Date.now() + 30 * DAY).toISOString();
    const bookings = await listSquareBookings(cfg, from, to);
    const result = await importSquareBookings(admin, cfg, bookings, {
      timeZone: Deno.env.get('BUSINESS_TIME_ZONE')?.trim() || 'America/Chicago',
    });
    const summary = { ...result, seen: bookings.length, errors: result.errors.slice(0, 10) };
    await admin.from('square_booking_sync').upsert({ id: 1, last_run_at: startedAt, last_result: summary });
    return jsonResponse({ ok: true, configured: true, cached: false, lastRunAt: startedAt, result: summary });
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Sync failed';
    console.error('[square-sync-bookings]', msg);
    await admin.from('square_booking_sync').upsert({ id: 1, last_run_at: startedAt, last_result: { error: msg } });
    return jsonResponse({ ok: false, configured: true, error: `Square: ${msg}` }, 502);
  }
});
