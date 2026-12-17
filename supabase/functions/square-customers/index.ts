import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { createClient } from 'jsr:@supabase/supabase-js@2';
import { handleCors, jsonResponse } from '../_shared/http.ts';
import { requireAdminUser } from '../_shared/adminAuth.ts';
import { squareConfig } from '../_shared/square.ts';
import { customerQueryKind } from '../_shared/squareSale.ts';
import { formatSquareAddress } from '../_shared/squareBookingMap.ts';
import {
  createSquareCustomer,
  getSquareCustomer,
  searchSquareCustomers,
  searchSquareInvoices,
  type SquareCustomer,
  type SquareInvoice,
} from '../_shared/squareCommerce.ts';
import { syncCustomerCache, upsertCustomers } from '../_shared/squareCustomerCache.ts';

/**
 * square-customers — the admin Customers tab. Admins only.
 *
 * { action: 'search', q }        Square customers by name, phone or email.
 * { action: 'get', id }          One customer: contact details, their jobs and
 *                                receipts here, and their Square invoices.
 * { action: 'create', name, phone?, email?, address? }
 * { action: 'invoices' }         Recent Square invoices, plus closed jobs and
 *                                receipts that did not make it into Square.
 * { action: 'sync' }             Refresh our copy of the directory now.
 */

type CacheRow = {
  id: string;
  given_name: string | null;
  family_name: string | null;
  company_name: string | null;
  email: string | null;
  phone: string | null;
  address: Record<string, string> | null;
  note?: string | null;
};

function summary(c: CacheRow) {
  const name = [c.given_name, c.family_name].filter(Boolean).join(' ') || c.company_name || 'Unnamed customer';
  return {
    id: c.id,
    name,
    company: c.company_name,
    phone: c.phone,
    email: c.email,
    address: formatSquareAddress(c.address ?? undefined) || null,
    note: c.note ?? null,
  };
}

function fromSquare(c: SquareCustomer): CacheRow {
  return {
    id: c.id,
    given_name: c.given_name ?? null,
    family_name: c.family_name ?? null,
    company_name: c.company_name ?? null,
    email: c.email_address ?? null,
    phone: c.phone_number ?? null,
    address: c.address ?? null,
    note: c.note ?? null,
  };
}

function invoiceSummary(inv: SquareInvoice) {
  const req = inv.payment_requests?.[0];
  const r = inv.primary_recipient;
  return {
    id: inv.id,
    number: inv.invoice_number ?? null,
    title: inv.title ?? null,
    status: inv.status ?? null,
    url: inv.public_url ?? null,
    amountCents: req?.computed_amount_money?.amount ?? null,
    paidCents: req?.total_completed_amount_money?.amount ?? 0,
    dueDate: req?.due_date ?? null,
    customerId: r?.customer_id ?? null,
    customerName: [r?.given_name, r?.family_name].filter(Boolean).join(' ') || r?.company_name || null,
    createdAt: inv.created_at ?? null,
  };
}

const digits = (s: string | null | undefined) => String(s ?? '').replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');

Deno.serve(async (req: Request) => {
  const cors = handleCors(req);
  if (cors) return cors;
  const auth = await requireAdminUser(req);
  if (!auth.ok) return auth.response;

  const cfg = squareConfig();
  if (!cfg) return jsonResponse({ ok: false, configured: false, error: 'Square is not connected yet.' });
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const body = await req.json().catch(() => ({}));
  const action = String(body.action ?? '');

  try {
    if (action === 'sync') {
      return jsonResponse({ ok: true, ...(await syncCustomerCache(admin, cfg, 0)) });
    }

    if (action === 'search') {
      const q = String(body.q ?? '').trim().slice(0, 100);
      const sync = await syncCustomerCache(admin, cfg);
      if (q.length < 2) {
        const { data } = await admin.from('square_customers').select('*').order('square_updated_at', { ascending: false }).limit(25);
        return jsonResponse({ ok: true, customers: (data ?? []).map(summary), syncError: sync.error ?? null });
      }
      const kind = customerQueryKind(q);
      let query = admin.from('square_customers').select('*').limit(25);
      const words = q.toLowerCase().replace(/[%_,()]/g, ' ').split(/\s+/).filter(Boolean).slice(0, 4);
      if (kind === 'phone') query = query.ilike('search', `%${digits(q)}%`);
      else for (const w of words) query = query.ilike('search', `%${w}%`);
      const { data } = await query;
      const found = new Map<string, CacheRow>((data ?? []).map((c: CacheRow) => [c.id, c]));
      // Square's own phone / email search, in case our copy is behind.
      if (kind !== 'name') {
        const live = await searchSquareCustomers(cfg, q).catch(() => []);
        if (live.length) await upsertCustomers(admin, live).catch(() => undefined);
        for (const c of live) found.set(c.id, fromSquare(c));
      }
      return jsonResponse({ ok: true, customers: [...found.values()].slice(0, 25).map(summary), syncError: sync.error ?? null });
    }

    if (action === 'get') {
      const id = String(body.id ?? '').trim();
      if (!id) return jsonResponse({ error: 'id is required' }, 400);
      const c = await getSquareCustomer(cfg, id);
      if (!c) return jsonResponse({ error: 'Square has no such customer' }, 404);
      await upsertCustomers(admin, [c]).catch(() => undefined);
      const phone = digits(c.phone_number);
      const email = c.email_address?.trim().toLowerCase() ?? '';

      const ors = [`square_customer_id.eq.${id}`];
      if (phone.length === 10) ors.push(`customer_phone.ilike.%${phone.slice(0, 3)}%${phone.slice(3, 6)}%${phone.slice(6)}%`);
      if (email) ors.push(`customer_email.ilike.${email}`);
      const [{ data: jobs }, { data: receipts }, invoices] = await Promise.all([
        admin
          .from('bookings')
          .select('id, reference_code, status, services, total_estimate, preferred_date, created_at, vehicle_description, payment_status, booking_source')
          .or(ors.join(','))
          .order('created_at', { ascending: false })
          .limit(50),
        admin
          .from('receipts')
          .select('id, receipt_number, total_cents, payment_method, paid_on, vehicle, square_order_id, square_error')
          .or(ors.join(','))
          .order('created_at', { ascending: false })
          .limit(50),
        searchSquareInvoices(cfg, [id], 50).catch(() => [] as SquareInvoice[]),
      ]);
      return jsonResponse({
        ok: true,
        customer: { ...summary(fromSquare(c)), createdAt: c.created_at ?? null },
        jobs: jobs ?? [],
        receipts: receipts ?? [],
        invoices: invoices.map(invoiceSummary),
      });
    }

    if (action === 'create') {
      const name = String(body.name ?? '').trim();
      if (name.length < 2) return jsonResponse({ error: 'Enter the customer’s name' }, 400);
      const c = await createSquareCustomer(cfg, {
        name,
        phone: body.phone ? String(body.phone) : null,
        email: body.email ? String(body.email) : null,
        address: body.address ? String(body.address) : null,
        note: body.note ? String(body.note) : null,
      });
      await upsertCustomers(admin, [c]);
      return jsonResponse({ ok: true, customer: summary(fromSquare(c)) });
    }

    if (action === 'invoices') {
      const [invoices, { data: jobsOut }, { data: receiptsOut }] = await Promise.all([
        searchSquareInvoices(cfg, [], 100),
        admin
          .from('job_payments')
          .select('booking_id, total_cents, payment_method, square_error, created_at, booking:bookings!inner ( reference_code, customer_name )')
          .in('payment_method', ['cash', 'zelle', 'square_invoice'])
          .is('square_pushed_at', null)
          .neq('kind', 'no_show')
          .order('created_at', { ascending: false })
          .limit(50),
        admin
          .from('receipts')
          .select('id, receipt_number, customer_name, total_cents, payment_method, square_error, created_at')
          .neq('payment_method', 'card')
          .is('square_pushed_at', null)
          .order('created_at', { ascending: false })
          .limit(50),
      ]);
      return jsonResponse({
        ok: true,
        invoices: invoices.map(invoiceSummary),
        notInSquare: [
          ...(jobsOut ?? []).map((j: Record<string, unknown>) => {
            const b = (Array.isArray(j.booking) ? j.booking[0] : j.booking) as { reference_code?: string; customer_name?: string } | null;
            return {
              kind: 'job',
              id: j.booking_id,
              reference: b?.reference_code ?? '',
              customerName: b?.customer_name ?? '',
              totalCents: j.total_cents,
              method: j.payment_method,
              error: j.square_error ?? null,
              createdAt: j.created_at,
            };
          }),
          ...(receiptsOut ?? []).map((r: Record<string, unknown>) => ({
            kind: 'receipt',
            id: r.id,
            reference: r.receipt_number,
            customerName: r.customer_name,
            totalCents: r.total_cents,
            method: r.payment_method,
            error: r.square_error ?? null,
            createdAt: r.created_at,
          })),
        ],
      });
    }

    return jsonResponse({ error: 'Unknown action' }, 400);
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Square request failed';
    console.error('[square-customers]', action, msg);
    return jsonResponse({ ok: false, error: `Square: ${msg}` }, 502);
  }
});
