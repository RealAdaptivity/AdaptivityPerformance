/** Turning one of our invoices (a closed job, or a receipt made in the admin
 *  Receipts tab) into a Square order, so it shows in Square as a sale or as a
 *  Square invoice. Pure: no imports, no network, so it is unit-tested.
 *
 *  Square must end up with exactly our total. Discounts only ever come off
 *  labor, so they are scoped to the labor lines. Sales tax is sent as a real
 *  Square tax (so it lands in Square's sales tax report) on the lines we tax;
 *  Square rounds tax per line, so when that would come out a cent different
 *  from ours the caller sends the 'fixed' style instead, where the tax is a
 *  non-taxable charge of exactly our amount.
 */

export type SaleLine = {
  name: string;
  cents: number;
  /** Sales tax applies to it. */
  taxable: boolean;
  /** Labor: the member / first responder / credit discount comes off it. */
  discountable: boolean;
  note?: string;
};

export type SaleInput = {
  /** AP-1234 for a job, R-1001 for a receipt. Square's reference_id. */
  reference: string;
  lines: SaleLine[];
  discountCents: number;
  discountName?: string;
  taxCents: number;
  taxBasisPoints: number;
  totalCents: number;
};

export type TaxStyle = 'tax' | 'fixed';

const money = (amount: number) => ({ amount: Math.round(amount), currency: 'USD' });

/** '8.25' from 825. */
export function percentString(basisPoints: number): string {
  const whole = Math.floor(basisPoints / 100);
  const frac = String(basisPoints % 100).padStart(2, '0').replace(/0+$/, '');
  return frac ? `${whole}.${frac}` : String(whole);
}

/** The Square CreateOrder `order` body (without location / customer). */
export function squareOrderFor(input: SaleInput, style: TaxStyle): Record<string, unknown> {
  const lines = input.lines.filter((l) => l.cents > 0);
  const discountable = lines.some((l) => l.discountable);
  const useDiscount = input.discountCents > 0 && discountable;
  const useTax = style === 'tax' && input.taxCents > 0 && lines.some((l) => l.taxable);

  const order: Record<string, unknown> = {
    reference_id: input.reference.slice(0, 40),
    line_items: lines.map((l, i) => ({
      uid: `line-${i + 1}`,
      name: l.name.slice(0, 500) || 'Service',
      quantity: '1',
      base_price_money: money(l.cents),
      ...(l.note ? { note: l.note.slice(0, 2000) } : {}),
      ...(useTax && l.taxable ? { applied_taxes: [{ tax_uid: 'sales-tax' }] } : {}),
      ...(useDiscount && l.discountable ? { applied_discounts: [{ discount_uid: 'labor-discount' }] } : {}),
    })),
  };
  if (useTax) {
    order.taxes = [
      { uid: 'sales-tax', name: 'Sales tax', percentage: percentString(input.taxBasisPoints), type: 'ADDITIVE', scope: 'LINE_ITEM' },
    ];
  }
  if (useDiscount) {
    order.discounts = [
      { uid: 'labor-discount', name: input.discountName || 'Labor discount', type: 'FIXED_AMOUNT', amount_money: money(input.discountCents), scope: 'LINE_ITEM' },
    ];
  }
  if (style === 'fixed' && input.taxCents > 0) {
    order.service_charges = [
      {
        uid: 'sales-tax-fixed',
        name: `Sales tax (${percentString(input.taxBasisPoints)}%)`,
        amount_money: money(input.taxCents),
        calculation_phase: 'SUBTOTAL_PHASE',
        taxable: false,
      },
    ];
  }
  return order;
}

/** What our lines add up to, the way Square will see them before tax. */
export function saleSubtotal(input: SaleInput): number {
  return input.lines.reduce((s, l) => s + Math.max(0, l.cents), 0) - Math.max(0, input.discountCents);
}

/** A closed job's stored job_payments row as Square lines. */
export function saleFromJobPayment(ref: string, jp: {
  kind: string;
  line_items: unknown;
  diagnostic_cents: number;
  travel_cents: number;
  weather_cents?: number | null;
  discount_cents?: number | null;
  member?: boolean | null;
  first_responder?: boolean | null;
  credit_cents?: number | null;
  parts_pickup_cents?: number | null;
  tax_mode: string;
  tax_cents: number;
  total_cents: number;
}, taxBasisPoints = 825): SaleInput {
  const total = jp.tax_mode === 'total';
  const partsTaxed = jp.tax_mode === 'parts' || total;
  const lines: SaleLine[] = [];
  const items = Array.isArray(jp.line_items) ? (jp.line_items as Record<string, unknown>[]) : [];
  for (const it of items) {
    const title = String(it?.title ?? '').trim() || 'Repair';
    const labor = Math.max(0, Math.round(Number(it?.labor_cents) || 0));
    const parts = Math.max(0, Math.round(Number(it?.parts_cents) || 0));
    if (labor) lines.push({ name: parts ? `${title} – labor` : title, cents: labor, taxable: total, discountable: true });
    if (parts) lines.push({ name: labor ? `${title} – parts` : `${title} (parts)`, cents: parts, taxable: partsTaxed, discountable: false });
  }
  const fixed: [string, number | null | undefined, boolean][] = [
    ['Diagnostic', jp.diagnostic_cents, total],
    ['Service fee', jp.travel_cents, total],
    ['Severe weather fee', jp.weather_cents, total],
    ['Parts pickup', jp.parts_pickup_cents, partsTaxed],
  ];
  for (const [name, cents, taxable] of fixed) {
    const c = Math.max(0, Math.round(Number(cents) || 0));
    if (c) lines.push({ name, cents: c, taxable, discountable: false });
  }
  const discountName = jp.member
    ? 'Member labor discount'
    : jp.first_responder
      ? 'First responder labor discount'
      : Number(jp.credit_cents) > 0
        ? 'Account credit'
        : 'Labor discount';
  return {
    reference: ref,
    lines,
    discountCents: Math.max(0, Math.round(Number(jp.discount_cents) || 0)),
    discountName,
    taxCents: Math.max(0, Math.round(Number(jp.tax_cents) || 0)),
    taxBasisPoints,
    totalCents: Math.round(Number(jp.total_cents) || 0),
  };
}

/** A receipt made in the Receipts tab as Square lines. Its line_items carry
 *  the parts pickup fee as a parts line marked fee: 'parts_pickup'. */
export function saleFromReceipt(r: {
  receipt_number: string;
  line_items: unknown;
  tax_mode: string;
  tax_rate_basis_points?: number | null;
  tax_cents: number;
  total_cents: number;
}): SaleInput {
  const total = r.tax_mode === 'total';
  const partsTaxed = r.tax_mode === 'parts' || total;
  const lines: SaleLine[] = [];
  const items = Array.isArray(r.line_items) ? (r.line_items as Record<string, unknown>[]) : [];
  for (const it of items) {
    const title = String(it?.title ?? '').trim() || 'Service';
    const labor = Math.max(0, Math.round(Number(it?.labor_cents) || 0));
    const parts = Math.max(0, Math.round(Number(it?.parts_cents) || 0));
    if (it?.fee === 'parts_pickup') {
      if (parts) lines.push({ name: title, cents: parts, taxable: partsTaxed, discountable: false });
      continue;
    }
    if (labor) lines.push({ name: parts ? `${title} – labor` : title, cents: labor, taxable: total, discountable: false });
    if (parts) lines.push({ name: labor ? `${title} – parts` : `${title} (parts)`, cents: parts, taxable: partsTaxed, discountable: false });
  }
  return {
    reference: r.receipt_number,
    lines,
    discountCents: 0,
    taxCents: Math.max(0, Math.round(Number(r.tax_cents) || 0)),
    taxBasisPoints: Number(r.tax_rate_basis_points) || 825,
    totalCents: Math.round(Number(r.total_cents) || 0),
  };
}

/** How a payment we took outside Square is recorded on the Square sale. */
export function squareTenderFor(method: string): { source_id: 'CASH' } | { source_id: 'EXTERNAL'; type: string; source: string } | null {
  switch (method) {
    case 'cash':
      return { source_id: 'CASH' };
    case 'zelle':
      return { source_id: 'EXTERNAL', type: 'BANK_TRANSFER', source: 'Zelle' };
    case 'check':
      return { source_id: 'EXTERNAL', type: 'CHECK', source: 'Check' };
    case 'other':
      return { source_id: 'EXTERNAL', type: 'OTHER', source: 'Other' };
    default:
      // card is already a Square sale; in_person is a card charged in Square
      // whose record was not attached, so recording it again would count it twice.
      return null;
  }
}

/** First and last name for a Square customer from one name field. */
export function splitName(full: string): { given_name: string; family_name?: string } {
  const parts = full.trim().replace(/\s+/g, ' ').split(' ').filter(Boolean);
  if (parts.length <= 1) return { given_name: parts[0] || 'Customer' };
  return { given_name: parts.slice(0, -1).join(' '), family_name: parts[parts.length - 1] };
}

/** +1XXXXXXXXXX, or null when it is not a 10-digit US number. */
export function e164(phone: string | null | undefined): string | null {
  const d = String(phone ?? '').replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
  return d.length === 10 ? `+1${d}` : null;
}

/** Which way a search box query should go to Square. */
export function customerQueryKind(q: string): 'phone' | 'email' | 'name' {
  const t = q.trim();
  if (t.includes('@')) return 'email';
  const digits = t.replace(/\D/g, '');
  if (digits.length >= 4 && digits.length >= t.replace(/[\s()+.-]/g, '').length) return 'phone';
  return 'name';
}
