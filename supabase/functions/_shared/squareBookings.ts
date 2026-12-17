/** Square Appointments, Customers, Catalog and Team calls used to bring
 *  bookings in as jobs and to put the claiming tech back on the booking.
 *
 *  The SQUARE_ACCESS_TOKEN needs APPOINTMENTS_READ, APPOINTMENTS_ALL_READ,
 *  CUSTOMERS_READ, ITEMS_READ and EMPLOYEES_READ to import bookings, and
 *  APPOINTMENTS_WRITE plus APPOINTMENTS_ALL_WRITE to assign a tech on Square.
 *  A personal access token from the Square Developer Console has all of them.
 */
import type { SquareConfig } from './square.ts';
import type { ServiceInfo, SquareBookingLike, SquareCustomerLike, SquareSegmentLike } from './squareBookingMap.ts';

const VERSION = '2024-10-17';

function base(cfg: SquareConfig): string {
  return cfg.environment === 'sandbox' ? 'https://connect.squareupsandbox.com' : 'https://connect.squareup.com';
}

async function call<T>(cfg: SquareConfig, path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${base(cfg)}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${cfg.accessToken}`,
      'Square-Version': VERSION,
      Accept: 'application/json',
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
    },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detail = body?.errors?.[0]?.detail || body?.errors?.[0]?.code || `Square returned ${res.status}`;
    throw new Error(detail);
  }
  return body as T;
}

/** Bookings starting between `startMin` and `startMax` (at most 31 days apart). */
export async function listSquareBookings(cfg: SquareConfig, startMin: string, startMax: string): Promise<SquareBookingLike[]> {
  const out: SquareBookingLike[] = [];
  let cursor = '';
  for (let page = 0; page < 20; page++) {
    const q = new URLSearchParams({ location_id: cfg.locationId, start_at_min: startMin, start_at_max: startMax, limit: '100' });
    if (cursor) q.set('cursor', cursor);
    const body = await call<{ bookings?: SquareBookingLike[]; cursor?: string }>(cfg, `/v2/bookings?${q}`);
    out.push(...(body.bookings ?? []));
    cursor = body.cursor ?? '';
    if (!cursor) break;
  }
  return out;
}

export async function retrieveSquareBooking(cfg: SquareConfig, id: string): Promise<SquareBookingLike> {
  const body = await call<{ booking?: SquareBookingLike }>(cfg, `/v2/bookings/${encodeURIComponent(id)}`);
  if (!body.booking) throw new Error('Square has no such booking');
  return body.booking;
}

export async function retrieveSquareCustomer(cfg: SquareConfig, id: string): Promise<SquareCustomerLike | null> {
  try {
    const body = await call<{ customer?: SquareCustomerLike }>(cfg, `/v2/customers/${encodeURIComponent(id)}`);
    return body.customer ?? null;
  } catch {
    return null;
  }
}

type CatalogObject = {
  id: string;
  type: string;
  item_data?: { name?: string };
  item_variation_data?: { name?: string; item_id?: string; price_money?: { amount?: number } };
};

/** Service variation id → "Item name" (or "Item – Variation"), and price. */
export async function squareServiceNames(cfg: SquareConfig, variationIds: string[]): Promise<Map<string, ServiceInfo>> {
  const out = new Map<string, ServiceInfo>();
  const ids = [...new Set(variationIds.filter(Boolean))];
  for (let i = 0; i < ids.length; i += 100) {
    const body = await call<{ objects?: CatalogObject[]; related_objects?: CatalogObject[] }>(
      cfg,
      '/v2/catalog/batch-retrieve',
      { method: 'POST', body: JSON.stringify({ object_ids: ids.slice(i, i + 100), include_related_objects: true }) },
    );
    const items = new Map((body.related_objects ?? []).filter((o) => o.type === 'ITEM').map((o) => [o.id, o.item_data?.name ?? '']));
    for (const o of body.objects ?? []) {
      const v = o.item_variation_data;
      if (!v) continue;
      const item = (v.item_id && items.get(v.item_id)) || '';
      const variation = v.name?.trim() ?? '';
      const name = item && variation && !/^regular$/i.test(variation) && variation !== item ? `${item} – ${variation}` : item || variation;
      out.set(o.id, { name: name || 'Service', priceCents: typeof v.price_money?.amount === 'number' ? v.price_money.amount : null });
    }
  }
  return out;
}

export type SquareTeamMember = { id: string; email_address?: string; given_name?: string; family_name?: string };

export async function listSquareTeamMembers(cfg: SquareConfig): Promise<SquareTeamMember[]> {
  const out: SquareTeamMember[] = [];
  let cursor = '';
  for (let page = 0; page < 10; page++) {
    const body = await call<{ team_members?: SquareTeamMember[]; cursor?: string }>(cfg, '/v2/team-members/search', {
      method: 'POST',
      body: JSON.stringify({ query: { filter: { status: 'ACTIVE' } }, limit: 200, ...(cursor ? { cursor } : {}) }),
    });
    out.push(...(body.team_members ?? []));
    cursor = body.cursor ?? '';
    if (!cursor) break;
  }
  return out;
}

/** Point every segment of a booking at a team member (the tech who claimed it). */
export async function assignSquareBooking(
  cfg: SquareConfig,
  bookingId: string,
  version: number,
  segments: SquareSegmentLike[],
): Promise<SquareBookingLike> {
  const body = await call<{ booking?: SquareBookingLike }>(cfg, `/v2/bookings/${encodeURIComponent(bookingId)}`, {
    method: 'PUT',
    body: JSON.stringify({ idempotency_key: crypto.randomUUID(), booking: { version, appointment_segments: segments } }),
  });
  if (!body.booking) throw new Error('Square did not return the booking');
  return body.booking;
}
