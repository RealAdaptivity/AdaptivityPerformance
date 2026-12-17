/** Square Customers, Orders, Payments and Invoices calls.
 *
 *  SQUARE_ACCESS_TOKEN needs CUSTOMERS_READ, CUSTOMERS_WRITE, ORDERS_READ,
 *  ORDERS_WRITE, PAYMENTS_WRITE, INVOICES_READ and INVOICES_WRITE for these.
 */
import type { SquareConfig } from './square.ts';
import { customerQueryKind, e164, splitName, squareOrderFor, squareTenderFor, type SaleInput } from './squareSale.ts';

const VERSION = '2024-10-17';

function base(cfg: SquareConfig): string {
  return cfg.environment === 'sandbox' ? 'https://connect.squareupsandbox.com' : 'https://connect.squareup.com';
}

export async function squareCall<T>(cfg: SquareConfig, path: string, init: RequestInit = {}): Promise<T> {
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
    const err = body?.errors?.[0];
    throw new Error(err?.detail || err?.code || `Square returned ${res.status}`);
  }
  return body as T;
}

const post = <T>(cfg: SquareConfig, path: string, body: unknown) =>
  squareCall<T>(cfg, path, { method: 'POST', body: JSON.stringify(body) });

/* ---------- Customers ---------- */

export type SquareCustomer = {
  id: string;
  given_name?: string;
  family_name?: string;
  company_name?: string;
  nickname?: string;
  email_address?: string;
  phone_number?: string;
  address?: Record<string, string>;
  note?: string;
  reference_id?: string;
  created_at?: string;
  updated_at?: string;
};

/** Customers changed since `since` (ISO), all pages, oldest first. */
export async function customersUpdatedSince(cfg: SquareConfig, since: string | null, maxPages = 50): Promise<{ customers: SquareCustomer[]; done: boolean }> {
  const out: SquareCustomer[] = [];
  let cursor = '';
  for (let page = 0; page < maxPages; page++) {
    const body = await post<{ customers?: SquareCustomer[]; cursor?: string }>(cfg, '/v2/customers/search', {
      limit: 100,
      ...(cursor ? { cursor } : {}),
      query: {
        ...(since ? { filter: { updated_at: { start_at: since } } } : {}),
        sort: { field: 'CREATED_AT', order: 'ASC' },
      },
    });
    out.push(...(body.customers ?? []));
    cursor = body.cursor ?? '';
    if (!cursor) return { customers: out, done: true };
  }
  return { customers: out, done: false };
}

/** Square's own search: phone or email (fuzzy). Names are searched in our copy. */
export async function searchSquareCustomers(cfg: SquareConfig, q: string): Promise<SquareCustomer[]> {
  const kind = customerQueryKind(q);
  if (kind === 'name') return [];
  const filter =
    kind === 'email'
      ? { email_address: { fuzzy: q.trim() } }
      : { phone_number: { fuzzy: q.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '') } };
  const body = await post<{ customers?: SquareCustomer[] }>(cfg, '/v2/customers/search', { limit: 25, query: { filter } });
  return body.customers ?? [];
}

export async function getSquareCustomer(cfg: SquareConfig, id: string): Promise<SquareCustomer | null> {
  try {
    const body = await squareCall<{ customer?: SquareCustomer }>(cfg, `/v2/customers/${encodeURIComponent(id)}`);
    return body.customer ?? null;
  } catch {
    return null;
  }
}

export async function createSquareCustomer(cfg: SquareConfig, c: {
  name: string;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  note?: string | null;
}): Promise<SquareCustomer> {
  const phone = e164(c.phone);
  const body = await post<{ customer?: SquareCustomer }>(cfg, '/v2/customers', {
    idempotency_key: crypto.randomUUID(),
    ...splitName(c.name),
    ...(phone ? { phone_number: phone } : {}),
    ...(c.email?.trim() ? { email_address: c.email.trim() } : {}),
    ...(c.address?.trim() ? { address: { address_line_1: c.address.trim().slice(0, 500) } } : {}),
    ...(c.note?.trim() ? { note: c.note.trim().slice(0, 500) } : {}),
  });
  if (!body.customer) throw new Error('Square did not return the customer');
  return body.customer;
}

/** The Square customer for someone we know by name / phone / email: the one
 *  given, else an exact phone or email match, else a new one. */
export async function findOrCreateSquareCustomer(cfg: SquareConfig, c: {
  squareCustomerId?: string | null;
  name: string;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
}): Promise<{ id: string; created: boolean; customer: SquareCustomer | null }> {
  if (c.squareCustomerId) {
    const found = await getSquareCustomer(cfg, c.squareCustomerId);
    if (found) return { id: found.id, created: false, customer: found };
  }
  const phone = e164(c.phone);
  if (phone) {
    const body = await post<{ customers?: SquareCustomer[] }>(cfg, '/v2/customers/search', {
      limit: 5,
      query: { filter: { phone_number: { exact: phone } } },
    }).catch(() => ({ customers: [] as SquareCustomer[] }));
    const hit = body.customers?.[0];
    if (hit) return { id: hit.id, created: false, customer: hit };
  }
  const email = c.email?.trim();
  if (email) {
    const body = await post<{ customers?: SquareCustomer[] }>(cfg, '/v2/customers/search', {
      limit: 5,
      query: { filter: { email_address: { exact: email } } },
    }).catch(() => ({ customers: [] as SquareCustomer[] }));
    const hit = body.customers?.[0];
    if (hit) return { id: hit.id, created: false, customer: hit };
  }
  const made = await createSquareCustomer(cfg, c);
  return { id: made.id, created: true, customer: made };
}

/* ---------- Orders and sales ---------- */

type SquareOrder = { id: string; version?: number; state?: string; total_money?: { amount?: number } };

/** Create the order for a sale, choosing the tax style that makes Square's
 *  total match ours exactly. */
export async function createSquareOrder(
  cfg: SquareConfig,
  sale: SaleInput,
  customerId: string | null,
  idempotencyKey: string,
): Promise<SquareOrder> {
  const shape = (style: 'tax' | 'fixed') => ({
    ...squareOrderFor(sale, style),
    location_id: cfg.locationId,
    ...(customerId ? { customer_id: customerId } : {}),
  });
  let style: 'tax' | 'fixed' = 'tax';
  if (sale.taxCents > 0) {
    try {
      const calc = await post<{ order?: SquareOrder }>(cfg, '/v2/orders/calculate', { order: shape('tax') });
      if (calc.order?.total_money?.amount !== sale.totalCents) style = 'fixed';
    } catch {
      style = 'fixed';
    }
  }
  const body = await post<{ order?: SquareOrder }>(cfg, '/v2/orders', {
    idempotency_key: `${idempotencyKey}-${style}`,
    order: shape(style),
  });
  if (!body.order) throw new Error('Square did not return the order');
  return body.order;
}

/** Record cash / Zelle / check taken outside Square against the order, so the
 *  sale counts in Square. Returns the Square payment id. */
export async function recordOutsidePayment(
  cfg: SquareConfig,
  order: SquareOrder,
  method: string,
  opts: { customerId: string | null; reference: string; note?: string; idempotencyKey: string },
): Promise<string> {
  const tender = squareTenderFor(method);
  if (!tender) throw new Error(`${method} is not recorded on Square`);
  const amount = { amount: order.total_money?.amount ?? 0, currency: 'USD' };
  const body = await post<{ payment?: { id: string } }>(cfg, '/v2/payments', {
    idempotency_key: opts.idempotencyKey,
    source_id: tender.source_id,
    amount_money: amount,
    order_id: order.id,
    location_id: cfg.locationId,
    reference_id: opts.reference.slice(0, 40),
    ...(opts.customerId ? { customer_id: opts.customerId } : {}),
    ...(opts.note ? { note: opts.note.slice(0, 500) } : {}),
    ...(tender.source_id === 'CASH'
      ? { cash_details: { buyer_supplied_money: amount } }
      : { external_details: { type: tender.type, source: tender.source } }),
  });
  if (!body.payment?.id) throw new Error('Square did not return the payment');
  return body.payment.id;
}

/* ---------- Invoices ---------- */

export type SquareInvoice = {
  id: string;
  version?: number;
  status?: string;
  invoice_number?: string;
  public_url?: string;
  title?: string;
  order_id?: string;
  location_id?: string;
  primary_recipient?: { customer_id?: string; given_name?: string; family_name?: string; email_address?: string; phone_number?: string; company_name?: string };
  payment_requests?: { computed_amount_money?: { amount?: number }; total_completed_amount_money?: { amount?: number }; due_date?: string }[];
  created_at?: string;
  updated_at?: string;
};

/** Create and send a Square invoice for an order. Square emails it when the
 *  customer has an email; otherwise it is "shared manually" and the caller
 *  texts the public link. */
export async function createAndPublishInvoice(
  cfg: SquareConfig,
  order: SquareOrder,
  opts: { customerId: string; hasEmail: boolean; title: string; description?: string; dueDate: string; idempotencyKey: string },
): Promise<SquareInvoice> {
  const created = await post<{ invoice?: SquareInvoice }>(cfg, '/v2/invoices', {
    idempotency_key: opts.idempotencyKey,
    invoice: {
      location_id: cfg.locationId,
      order_id: order.id,
      primary_recipient: { customer_id: opts.customerId },
      payment_requests: [{ request_type: 'BALANCE', due_date: opts.dueDate, automatic_payment_source: 'NONE' }],
      delivery_method: opts.hasEmail ? 'EMAIL' : 'SHARE_MANUALLY',
      accepted_payment_methods: { card: true, square_gift_card: false, bank_account: false, buy_now_pay_later: false, cash_app_pay: true },
      title: opts.title.slice(0, 255),
      ...(opts.description ? { description: opts.description.slice(0, 65536) } : {}),
    },
  });
  const inv = created.invoice;
  if (!inv?.id) throw new Error('Square did not return the invoice');
  const published = await post<{ invoice?: SquareInvoice }>(cfg, `/v2/invoices/${encodeURIComponent(inv.id)}/publish`, {
    version: inv.version ?? 0,
    idempotency_key: `${opts.idempotencyKey}-publish`,
  });
  return published.invoice ?? inv;
}

export async function getSquareInvoice(cfg: SquareConfig, id: string): Promise<SquareInvoice | null> {
  try {
    const body = await squareCall<{ invoice?: SquareInvoice }>(cfg, `/v2/invoices/${encodeURIComponent(id)}`);
    return body.invoice ?? null;
  } catch {
    return null;
  }
}

/** Newest invoices at our location, optionally for some customers. */
export async function searchSquareInvoices(cfg: SquareConfig, customerIds: string[] = [], limit = 100): Promise<SquareInvoice[]> {
  const body = await post<{ invoices?: SquareInvoice[] }>(cfg, '/v2/invoices/search', {
    limit: Math.min(200, limit),
    query: {
      filter: { location_ids: [cfg.locationId], ...(customerIds.length ? { customer_ids: customerIds.slice(0, 1) } : {}) },
      sort: { field: 'INVOICE_SORT_DATE', order: 'DESC' },
    },
  });
  return body.invoices ?? [];
}
