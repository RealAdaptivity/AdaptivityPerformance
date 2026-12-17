import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { createClient, type SupabaseClient } from 'jsr:@supabase/supabase-js@2';
import { handleCors, jsonResponse } from '../_shared/http.ts';
import { squareConfig, type SquareConfig } from '../_shared/square.ts';
import { saleFromJobPayment, saleFromReceipt, squareTenderFor } from '../_shared/squareSale.ts';
import {
  createAndPublishInvoice,
  createSquareOrder,
  findOrCreateSquareCustomer,
  recordOutsidePayment,
} from '../_shared/squareCommerce.ts';
import { sendTwilioSms } from '../_shared/twilioSms.ts';

/**
 * square-push — put an invoice made here into Square.
 *
 * Body: { bookingId } for a job closed in the tech portal, or { receiptId }
 * for a receipt made in the admin Receipts tab.
 *
 *  - cash / Zelle / check / other: a Square order with our lines, paid with a
 *    CASH or EXTERNAL payment, so the sale and its tax are in Square.
 *  - square_invoice (jobs): a Square invoice for the order, published. Square
 *    emails it when the customer has an email; otherwise we text the link.
 *  - card: already a Square sale. in_person: a card charged in Square whose
 *    record was not attached; recording it again would count it twice.
 *
 * The customer is matched to a Square customer (by the saved id, phone or
 * email) or created. Safe to call again: a job already in Square returns what
 * is there, and a failed push is retried from where it stopped.
 */

const DAY = 24 * 60 * 60 * 1000;

function chicagoDate(offsetDays = 0): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago' }).format(new Date(Date.now() + offsetDays * DAY));
}

const money = (c: number) => `$${(c / 100).toFixed(2)}`;

async function pushJob(admin: SupabaseClient, cfg: SquareConfig, bookingId: string) {
  const [{ data: jp }, { data: b }] = await Promise.all([
    admin.from('job_payments').select('*').eq('booking_id', bookingId).maybeSingle(),
    admin
      .from('bookings')
      .select('id, reference_code, customer_name, customer_phone, customer_email, customer_address, vehicle_description, square_customer_id')
      .eq('id', bookingId)
      .maybeSingle(),
  ]);
  if (!b) return { status: 404, body: { error: 'Job not found' } };
  if (!jp) return { status: 409, body: { error: 'This job has not been closed yet' } };

  const method = String(jp.payment_method ?? 'in_person');
  const invoice = method === 'square_invoice';
  const done = {
    ok: true,
    method,
    squareOrderId: jp.square_order_id ?? null,
    invoiceId: jp.square_invoice_id ?? null,
    invoiceUrl: jp.square_invoice_url ?? null,
    invoiceNumber: jp.square_invoice_number ?? null,
    invoiceStatus: jp.square_invoice_status ?? null,
  };
  if (jp.kind === 'no_show' || Number(jp.total_cents) <= 0) return { status: 200, body: { ...done, skipped: 'Nothing was charged' } };
  if (!invoice && !squareTenderFor(method)) {
    return { status: 200, body: { ...done, skipped: method === 'card' ? 'Card sales are already in Square' : 'Charged in Square already' } };
  }
  if (invoice ? jp.square_invoice_id : jp.square_sale_payment_id) return { status: 200, body: { ...done, already: true } };

  const customer = await findOrCreateSquareCustomer(cfg, {
    squareCustomerId: b.square_customer_id,
    name: b.customer_name || 'Customer',
    phone: b.customer_phone,
    email: b.customer_email,
    address: b.customer_address,
  });
  if (customer.id !== b.square_customer_id) {
    await admin.from('bookings').update({ square_customer_id: customer.id }).eq('id', bookingId);
  }

  const sale = saleFromJobPayment(b.reference_code, jp);
  const order = await createSquareOrder(cfg, sale, customer.id, `job-${bookingId}`);
  await admin.from('job_payments').update({ square_order_id: order.id }).eq('booking_id', bookingId);

  if (!invoice) {
    const paymentId = await recordOutsidePayment(cfg, order, method, {
      customerId: customer.id,
      reference: b.reference_code,
      note: [`Job ${b.reference_code}`, jp.zelle_confirmation ? `Zelle conf. ${jp.zelle_confirmation}` : ''].filter(Boolean).join(' · '),
      idempotencyKey: `job-pay-${bookingId}`,
    });
    await admin
      .from('job_payments')
      .update({ square_sale_payment_id: paymentId, square_pushed_at: new Date().toISOString(), square_error: null })
      .eq('booking_id', bookingId);
    return { status: 200, body: { ...done, squareOrderId: order.id, salePaymentId: paymentId } };
  }

  const hasEmail = Boolean(customer.customer?.email_address || b.customer_email);
  const inv = await createAndPublishInvoice(cfg, order, {
    customerId: customer.id,
    hasEmail,
    title: `Adaptivity Performance · ${b.reference_code}`,
    description: [b.vehicle_description, 'Mobile auto repair. Thank you for your business!'].filter(Boolean).join('\n'),
    dueDate: chicagoDate(7),
    idempotencyKey: `job-inv-${bookingId}`,
  });
  await admin
    .from('job_payments')
    .update({
      square_invoice_id: inv.id,
      square_invoice_number: inv.invoice_number ?? null,
      square_invoice_status: inv.status ?? null,
      square_invoice_url: inv.public_url ?? null,
      square_pushed_at: new Date().toISOString(),
      square_error: null,
    })
    .eq('booking_id', bookingId);

  // No email on file: Square doesn't send it, so text the link.
  let texted = false;
  if (!hasEmail && inv.public_url && b.customer_phone) {
    const sms = await sendTwilioSms(
      b.customer_phone,
      `Adaptivity Performance: your invoice for job ${b.reference_code} is ${money(Number(jp.total_cents))}. Pay securely with Square: ${inv.public_url}`,
    ).catch(() => ({ sent: false }));
    texted = Boolean(sms.sent);
  }
  return {
    status: 200,
    body: {
      ...done,
      squareOrderId: order.id,
      invoiceId: inv.id,
      invoiceUrl: inv.public_url ?? null,
      invoiceNumber: inv.invoice_number ?? null,
      invoiceStatus: inv.status ?? null,
      emailed: hasEmail,
      texted,
    },
  };
}

async function pushReceipt(admin: SupabaseClient, cfg: SquareConfig, receiptId: string) {
  const { data: r } = await admin.from('receipts').select('*').eq('id', receiptId).maybeSingle();
  if (!r) return { status: 404, body: { error: 'Receipt not found' } };
  const method = String(r.payment_method);
  if (!squareTenderFor(method)) return { status: 200, body: { ok: true, skipped: 'Card sales are already in Square' } };
  if (r.square_sale_payment_id) return { status: 200, body: { ok: true, already: true, squareOrderId: r.square_order_id } };

  const customer = await findOrCreateSquareCustomer(cfg, {
    squareCustomerId: r.square_customer_id,
    name: r.customer_name || 'Customer',
    phone: r.customer_phone,
    email: r.customer_email,
    address: r.customer_address,
  });
  const order = await createSquareOrder(cfg, saleFromReceipt(r), customer.id, `receipt-${receiptId}`);
  await admin.from('receipts').update({ square_customer_id: customer.id, square_order_id: order.id }).eq('id', receiptId);
  const paymentId = await recordOutsidePayment(cfg, order, method, {
    customerId: customer.id,
    reference: r.receipt_number,
    note: [`Receipt ${r.receipt_number}`, r.payment_reference ? `Ref ${r.payment_reference}` : ''].filter(Boolean).join(' · '),
    idempotencyKey: `receipt-pay-${receiptId}`,
  });
  await admin
    .from('receipts')
    .update({ square_sale_payment_id: paymentId, square_pushed_at: new Date().toISOString(), square_error: null })
    .eq('id', receiptId);
  return { status: 200, body: { ok: true, squareOrderId: order.id, salePaymentId: paymentId } };
}

Deno.serve(async (req: Request) => {
  const cors = handleCors(req);
  if (cors) return cors;
  if (req.method !== 'POST') return jsonResponse({ error: 'Method not allowed' }, 405);

  const authHeader = req.headers.get('Authorization');
  if (!authHeader) return jsonResponse({ error: 'Unauthorized' }, 401);
  const userClient = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: { user } } = await userClient.auth.getUser();
  if (!user) return jsonResponse({ error: 'Unauthorized' }, 401);

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const body = await req.json().catch(() => ({}));
  const bookingId = typeof body.bookingId === 'string' ? body.bookingId.trim() : '';
  const receiptId = typeof body.receiptId === 'string' ? body.receiptId.trim() : '';
  if (!bookingId && !receiptId) return jsonResponse({ error: 'bookingId or receiptId is required' }, 400);

  const { data: profile } = await admin.from('profiles').select('role').eq('id', user.id).maybeSingle();
  const isAdmin = profile?.role === 'admin';
  if (receiptId && !isAdmin) return jsonResponse({ error: 'Admin access required' }, 403);
  if (bookingId && !isAdmin) {
    const { data: b } = await admin.from('bookings').select('mechanic_id').eq('id', bookingId).maybeSingle();
    if (!(profile?.role === 'tech' && b?.mechanic_id === user.id)) {
      return jsonResponse({ error: 'Only the tech on this job can send it to Square' }, 403);
    }
  }

  const cfg = squareConfig();
  if (!cfg) return jsonResponse({ ok: false, configured: false, error: 'Square is not connected yet.' }, 503);

  try {
    const r = bookingId ? await pushJob(admin, cfg, bookingId) : await pushReceipt(admin, cfg, receiptId);
    return jsonResponse(r.body, r.status);
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Square push failed';
    console.error('[square-push]', bookingId || receiptId, msg);
    const note = `Square: ${msg}`.slice(0, 500);
    if (bookingId) await admin.from('job_payments').update({ square_error: note }).eq('booking_id', bookingId);
    else await admin.from('receipts').update({ square_error: note }).eq('id', receiptId);
    return jsonResponse({ ok: false, error: note }, 502);
  }
});
