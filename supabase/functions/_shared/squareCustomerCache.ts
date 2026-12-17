/** Our copy of the Square customer directory (public.square_customers), so
 *  the admin Customers tab can search by name. */
import type { SupabaseClient } from 'jsr:@supabase/supabase-js@2';
import type { SquareConfig } from './square.ts';
import { customersUpdatedSince, type SquareCustomer } from './squareCommerce.ts';

export function cacheRow(c: SquareCustomer) {
  return {
    id: c.id,
    given_name: c.given_name ?? null,
    family_name: c.family_name ?? null,
    company_name: c.company_name ?? null,
    nickname: c.nickname ?? null,
    email: c.email_address ?? null,
    phone: c.phone_number ?? null,
    address: c.address ?? null,
    note: c.note ?? null,
    square_created_at: c.created_at ?? null,
    square_updated_at: c.updated_at ?? null,
  };
}

export async function upsertCustomers(admin: SupabaseClient, customers: SquareCustomer[]): Promise<void> {
  for (let i = 0; i < customers.length; i += 500) {
    const { error } = await admin.from('square_customers').upsert(customers.slice(i, i + 500).map(cacheRow));
    if (error) throw new Error(error.message);
  }
}

/** Bring the copy up to date. Skipped when it ran in the last `minGapMs`. */
export async function syncCustomerCache(
  admin: SupabaseClient,
  cfg: SquareConfig,
  minGapMs = 10 * 60 * 1000,
): Promise<{ ran: boolean; fetched: number; error?: string }> {
  const { data: state } = await admin.from('square_customer_sync').select('*').eq('id', 1).maybeSingle();
  const last = state?.last_run_at ? Date.parse(state.last_run_at as string) : 0;
  if (Date.now() - last < minGapMs) return { ran: false, fetched: 0 };
  const startedAt = new Date().toISOString();
  await admin.from('square_customer_sync').upsert({ id: 1, last_run_at: startedAt, synced_through: state?.synced_through ?? null });
  try {
    const { customers, done } = await customersUpdatedSince(cfg, (state?.synced_through as string | null) ?? null);
    await upsertCustomers(admin, customers);
    // Only move the mark when every page came back; a partial run is redone.
    const through = done ? startedAt : (state?.synced_through as string | null) ?? null;
    await admin.from('square_customer_sync').upsert({ id: 1, last_run_at: startedAt, synced_through: through, last_error: null });
    return { ran: true, fetched: customers.length };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    await admin.from('square_customer_sync').upsert({ id: 1, last_run_at: startedAt, synced_through: state?.synced_through ?? null, last_error: msg });
    return { ran: true, fetched: 0, error: msg };
  }
}
