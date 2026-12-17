import { supabase } from './supabaseClient';
import { invokeEdgeFunction } from './edgeFunctionErrors';
import { normalizePhoneForSms } from './onTheWaySms';
import type { CloseOut, PartsBy, TaxMode } from './closeOut';

/** Closing a job: the customer's signature, then record_job_payment, then the
 *  receipt. The totals the database stores are its own sums of the same lines
 *  (see closeOut.ts); what comes back is what was saved. */

export const SIGNATURE_BUCKET = 'booking-signatures';

export async function uploadSignature(bookingId: string, png: Blob): Promise<string> {
  const path = `${bookingId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.png`;
  const { error } = await supabase.storage
    .from(SIGNATURE_BUCKET)
    .upload(path, png, { contentType: 'image/png', upsert: false });
  if (error) throw new Error(`Could not save the signature: ${error.message}`);
  return path;
}

export type RecordedPayment = { totalCents: number; taxCents: number; techPayoutCents: number };

export type CloseOutOptions = {
  taxMode: TaxMode;
  partsBy: PartsBy;
  signaturePath?: string;
  signerName?: string;
  techNotes?: string;
  /** How a tech-confirmed payment was made. Card is set by the server.
   *  'square_invoice': the customer pays later on a Square invoice. */
  paymentMethod?: 'cash' | 'zelle' | 'square_invoice';
};

/** The p_payment body record_job_payment expects. */
export function closeOutPayload(closeOut: CloseOut, opts: CloseOutOptions) {
  return {
    kind: closeOut.kind,
    line_items: closeOut.lines.map((l) => ({
      title: l.title,
      labor_cents: l.laborCents,
      parts_cents: l.partsCents,
    })),
    diagnostic_cents: closeOut.diagnosticCents,
    travel_cents: closeOut.travelCents,
    weather_cents: closeOut.weatherCents,
    // The database works out the discount itself from the labor lines.
    first_responder: closeOut.firstResponder,
    member: closeOut.member,
    // The credit shown to the customer; the database checks it against
    // their balance and uses it up.
    credit_cents: closeOut.creditCents,
    // Likewise the parts pickup fee: the flag only, the amount is the server's.
    parts_pickup: closeOut.partsPickupCents > 0,
    tax_mode: opts.taxMode,
    parts_by: opts.partsBy,
    signature_path: opts.signaturePath ?? null,
    signer_name: opts.signerName ?? null,
    tech_notes: opts.techNotes ?? null,
    ...(opts.paymentMethod ? { payment_method: opts.paymentMethod } : {}),
  };
}

/** Account credit (referral credit) the job's customer has, in cents, for
 *  the close-out screen. 0 for a guest, or when it can't be checked. */
export async function fetchJobCreditCents(bookingId: string): Promise<number> {
  const { data, error } = await supabase.rpc('job_credit_balance_cents', { p_booking_id: bookingId });
  if (error) return 0;
  const n = Number(data);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : 0;
}

export async function recordJobPayment(
  bookingId: string,
  closeOut: CloseOut,
  opts: CloseOutOptions
): Promise<RecordedPayment> {
  const { data, error } = await supabase.rpc('record_job_payment', {
    p_booking_id: bookingId,
    p_payment: closeOutPayload(closeOut, opts),
  });
  if (error) throw new Error(error.message);
  const r = data as { total_cents: number; tax_cents: number; tech_payout_cents: number };
  return { totalCents: r.total_cents, taxCents: r.tax_cents, techPayoutCents: r.tech_payout_cents };
}

type ChannelResult = { status: 'sent' | 'skipped' | 'failed'; detail?: string; to?: string };

export type ReceiptSendResult = {
  sms?: ChannelResult;
  email?: ChannelResult;
  smsBody: string;
  subject: string;
  emailText: string;
};

export async function sendReceipt(
  bookingId: string,
  channels: ('sms' | 'email')[],
  contact: { phone?: string; email?: string }
): Promise<ReceiptSendResult> {
  return invokeEdgeFunction<ReceiptSendResult>('send-receipt', {
    bookingId,
    channels,
    phone: contact.phone || undefined,
    email: contact.email || undefined,
  });
}

/** Fallbacks while the business Twilio number or email sender is not set up:
 *  the same receipt, sent from the tech's own phone. */
export function openDeviceSms(phone: string, body: string): boolean {
  const to = normalizePhoneForSms(phone);
  if (!to) return false;
  window.location.href = `sms:${to}?body=${encodeURIComponent(body)}`;
  return true;
}

export function openDeviceEmail(email: string, subject: string, body: string): boolean {
  if (!email.trim()) return false;
  window.location.href = `mailto:${encodeURIComponent(email.trim())}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  return true;
}

/** A short-lived link to a stored signature, for the tech or admin to view. */
export async function signatureUrl(path: string): Promise<string | null> {
  const { data } = await supabase.storage.from(SIGNATURE_BUCKET).createSignedUrl(path, 300);
  return data?.signedUrl ?? null;
}

export type JobPaymentSummary = {
  method: 'card' | 'zelle' | 'cash' | 'in_person' | 'square_invoice';
  cardBrand: string | null;
  cardLast4: string | null;
  totalCents: number;
  recordedAt: string;
  kind: 'charge' | 'diagnostic_only' | 'no_show';
  /** Given back through Square since (square-webhook keeps it current). */
  refundedCents: number;
  /** When an admin confirmed a cash or Zelle payment; null until then. */
  confirmedAt: string | null;
  zelleConfirmation: string | null;
  cashReceivedCents: number | null;
};

/** How a closed job was paid, for the admin dashboard. Null when no payment
 *  has been recorded for the job. */
export async function fetchJobPaymentSummary(bookingId: string): Promise<JobPaymentSummary | null> {
  const { data, error } = await supabase
    .from('job_payments')
    .select(
      'payment_method, card_brand, card_last4, total_cents, created_at, kind, refunded_cents, payment_confirmed_at, zelle_confirmation, cash_received_cents'
    )
    .eq('booking_id', bookingId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const m = String(data.payment_method ?? 'in_person');
  return {
    method: m === 'card' || m === 'zelle' || m === 'cash' || m === 'square_invoice' ? m : 'in_person',
    cardBrand: (data.card_brand as string | null) ?? null,
    cardLast4: (data.card_last4 as string | null) ?? null,
    totalCents: Number(data.total_cents ?? 0),
    recordedAt: String(data.created_at ?? ''),
    kind: data.kind === 'diagnostic_only' || data.kind === 'no_show' ? data.kind : 'charge',
    refundedCents: Number(data.refunded_cents ?? 0),
    confirmedAt: (data.payment_confirmed_at as string | null) ?? null,
    zelleConfirmation: (data.zelle_confirmation as string | null) ?? null,
    cashReceivedCents: data.cash_received_cents == null ? null : Number(data.cash_received_cents),
  };
}

/** Whether a closed job still needs an admin to confirm how it was paid:
 *  anything not taken by card through Square, once, unless it was a no-show. */
export function needsPaymentConfirmation(p: Pick<JobPaymentSummary, 'method' | 'kind' | 'confirmedAt'> | null): boolean {
  // Card and Square invoice payments are confirmed by Square itself.
  return !!p && p.kind !== 'no_show' && p.method !== 'card' && p.method !== 'square_invoice' && !p.confirmedAt;
}

/** An admin records that a closed job was paid in cash or by Zelle
 *  (admin_confirm_manual_payment checks the amounts and keeps an audit row). */
export async function confirmManualPayment(
  bookingId: string,
  details:
    | { method: 'cash'; cashReceivedCents: number; receivedBy?: string | null }
    | { method: 'zelle'; zelleConfirmation: string; zelleSenderName?: string; receivedBy?: string | null }
): Promise<void> {
  const p_details: Record<string, unknown> = { payment_method: details.method };
  if (details.receivedBy) p_details.received_by = details.receivedBy;
  if (details.method === 'cash') {
    p_details.cash_received_cents = Math.round(details.cashReceivedCents);
  } else {
    p_details.zelle_confirmation = details.zelleConfirmation.trim();
    if (details.zelleSenderName?.trim()) p_details.zelle_sender_name = details.zelleSenderName.trim();
  }
  const { error } = await supabase.rpc('admin_confirm_manual_payment', { p_booking_id: bookingId, p_details });
  if (error) throw new Error(error.message);
}

/** How many closed jobs still need cash or Zelle confirmed, for the P&L. */
export async function countUnconfirmedManualPayments(): Promise<number> {
  const { count, error } = await supabase
    .from('job_payments')
    .select('booking_id', { count: 'exact', head: true })
    .neq('kind', 'no_show')
    .neq('payment_method', 'card')
    .neq('payment_method', 'square_invoice')
    .is('payment_confirmed_at', null);
  if (error) return 0;
  return count ?? 0;
}

/** "Card · Visa ••1234", "Zelle", "Cash" or "In person". */
export function paymentMethodLabel(p: Pick<JobPaymentSummary, 'method' | 'cardBrand' | 'cardLast4'>): string {
  if (p.method === 'card') {
    const brand = p.cardBrand ? p.cardBrand.charAt(0) + p.cardBrand.slice(1).toLowerCase().replace(/_/g, ' ') : '';
    const last4 = p.cardLast4 ? `••${p.cardLast4}` : '';
    const detail = [brand, last4].filter(Boolean).join(' ');
    return detail ? `Card · ${detail}` : 'Card';
  }
  if (p.method === 'zelle') return 'Zelle';
  if (p.method === 'cash') return 'Cash';
  if (p.method === 'square_invoice') return 'Square invoice';
  return 'In person';
}
