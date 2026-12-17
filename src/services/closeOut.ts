/**
 * The money on a closed job: what the customer pays and what the tech keeps.
 *
 * No imports, so the node test runner can load it. Everything is whole cents
 * and integer arithmetic, because record_job_payment (migration
 * 20260930171859_job_payments.sql) repeats the same sums in SQL and stores its
 * own result; a float rounding differently on one side would show the tech one
 * total and save another. tests/closeOut.test.ts checks the SQL uses the same
 * rates as this file.
 */

/** Texas sales tax, in basis points (8.25%). */
export const SALES_TAX_BASIS_POINTS = 825;
/** The tech's share of diagnostic, labor and the weather fee, in percent.
 *  The travel (service) fee, the parts pickup fee and parts the tech bought
 *  go to the tech in full on top. */
export const TECH_LABOR_SHARE_PERCENT = 70;
/** First responder discount, in percent of labor (veterans, police,
 *  firefighters, EMTs and paramedics). Repairs only; never with a membership. */
export const FIRST_RESPONDER_LABOR_DISCOUNT_PERCENT = 5;
/** Member discount, in percent of labor, on every repair a member has done.
 *  Replaces the first responder discount (one discount per visit). */
export const MEMBER_LABOR_DISCOUNT_PERCENT = 10;
/** Parts pickup fee, in percent of the parts on the repair: the trip to get
 *  them, whether the tech or the company bought them. Repairs only; never on
 *  customer-supplied parts, which are not on the ticket. */
export const PARTS_PICKUP_PERCENT = 10;

export type TaxMode = 'parts' | 'total' | 'none';
export type PartsBy = 'tech' | 'company';
export type CloseOutKind = 'charge' | 'diagnostic_only' | 'no_show';

export type LineDraft = { title: string; labor: string; parts: string };
export type CloseOutLine = { title: string; laborCents: number; partsCents: number };

export type CloseOut = {
  kind: CloseOutKind;
  lines: CloseOutLine[];
  diagnosticCents: number;
  /** The flat service fee on a mobile visit. */
  travelCents: number;
  /** The severe weather fee, when the tech worked in rain or severe weather. */
  weatherCents: number;
  laborCents: number;
  /** Everything taken off labor: the member or first responder percentage
   *  plus any account credit used. 0 when nothing applies. Like labor, it
   *  comes out of the tech's share too ("any discounts go towards labor"). */
  discountCents: number;
  /** The member or first responder part of discountCents. */
  percentDiscountCents: number;
  /** Account credit (referral credit) used on this job, the rest of
   *  discountCents. Never more than the labor left after the percentage. */
  creditCents: number;
  /** Parts pickup fee (10% of parts). 0 when there are no parts or it is off. */
  partsPickupCents: number;
  firstResponder: boolean;
  member: boolean;
  partsCents: number;
  taxCents: number;
  totalCents: number;
  techPayoutCents: number;
};

/** '$145.50', '145.5', ' 145 ' → cents. Anything else, or a negative, is 0. */
export function dollarsToCents(input: string | number): number {
  const s = String(input).replace(/[$,\s]/g, '');
  if (!/^\d+(\.\d{0,2})?$|^\.\d{1,2}$/.test(s)) return 0;
  const [whole, frac = ''] = s.split('.');
  return Number(whole || '0') * 100 + Number((frac + '00').slice(0, 2));
}

export function formatCents(cents: number): string {
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(Math.round(cents));
  const dollars = Math.floor(abs / 100).toLocaleString('en-US');
  return `${sign}$${dollars}.${String(abs % 100).padStart(2, '0')}`;
}

/** Tax on a base, rounded half up to the cent without floating point. */
export function taxOn(baseCents: number, basisPoints = SALES_TAX_BASIS_POINTS): number {
  return Math.floor((baseCents * basisPoints + 5000) / 10000);
}

/** A line with an amount but no title gets one, so the receipt never shows a blank. */
function titled(title: string, laborCents: number, partsCents: number): string {
  const t = title.trim().replace(/\s+/g, ' ').slice(0, 120);
  if (t) return t;
  if (laborCents > 0 && partsCents > 0) return 'Labor & parts';
  return laborCents > 0 ? 'Labor' : 'Parts';
}

export function computeCloseOut(input: {
  kind: CloseOutKind;
  lines: LineDraft[];
  diagnosticCents: number;
  travelCents: number;
  weatherCents: number;
  taxMode: TaxMode;
  partsBy: PartsBy;
  firstResponder?: boolean;
  /** The customer has a membership: 10% off labor, instead of the first
   *  responder discount. (Waiving travel and weather is the caller's: it
   *  passes 0 for those.) */
  member?: boolean;
  /** Account credit available to use, in cents. Only what fits in the labor
   *  left after the percentage is used. */
  creditCents?: number;
  /** The tech went to get the parts (bought by the tech or the company). */
  partsPickup?: boolean;
}): CloseOut {
  const noShow = input.kind === 'no_show';
  const lines: CloseOutLine[] =
    input.kind === 'charge'
      ? input.lines
          .map((l) => {
            const laborCents = dollarsToCents(l.labor);
            const partsCents = dollarsToCents(l.parts);
            return { title: titled(l.title, laborCents, partsCents), laborCents, partsCents };
          })
          .filter((l) => l.laborCents > 0 || l.partsCents > 0)
      : [];
  const diagnosticCents = noShow ? 0 : Math.max(0, Math.round(input.diagnosticCents));
  const travelCents = noShow ? 0 : Math.max(0, Math.round(input.travelCents));
  const weatherCents = noShow ? 0 : Math.max(0, Math.round(input.weatherCents));
  const laborCents = lines.reduce((s, l) => s + l.laborCents, 0);
  const partsCents = lines.reduce((s, l) => s + l.partsCents, 0);
  // Half up to the cent in integers, as record_job_payment does it. One
  // percentage per visit: a member never also gets the first responder one.
  const member = input.kind === 'charge' && Boolean(input.member);
  const firstResponder = input.kind === 'charge' && !member && Boolean(input.firstResponder);
  const percentDiscountCents = member
    ? Math.floor((laborCents * MEMBER_LABOR_DISCOUNT_PERCENT + 50) / 100)
    : firstResponder
      ? Math.floor((laborCents * FIRST_RESPONDER_LABOR_DISCOUNT_PERCENT + 50) / 100)
      : 0;
  const creditCents =
    input.kind === 'charge'
      ? Math.min(Math.max(0, Math.floor(Number(input.creditCents) || 0)), laborCents - percentDiscountCents)
      : 0;
  const discountCents = percentDiscountCents + creditCents;
  const partsPickupCents =
    input.kind === 'charge' && input.partsPickup ? Math.floor((partsCents * PARTS_PICKUP_PERCENT + 50) / 100) : 0;
  const beforeTax =
    diagnosticCents + travelCents + weatherCents + laborCents + partsCents + partsPickupCents - discountCents;
  // Getting the parts to the car is part of selling them, so in "parts" mode
  // the pickup fee is taxed with the parts.
  const taxCents =
    input.taxMode === 'parts'
      ? taxOn(partsCents + partsPickupCents)
      : input.taxMode === 'total'
        ? taxOn(beforeTax)
        : 0;
  const shareable = diagnosticCents + weatherCents + laborCents - discountCents;
  const techPayoutCents =
    Math.floor((shareable * TECH_LABOR_SHARE_PERCENT + 50) / 100) +
    travelCents +
    partsPickupCents +
    (input.partsBy === 'tech' ? partsCents : 0);
  return {
    kind: input.kind,
    lines,
    diagnosticCents,
    travelCents,
    weatherCents,
    laborCents,
    partsCents,
    discountCents,
    percentDiscountCents,
    creditCents,
    partsPickupCents,
    firstResponder,
    member,
    taxCents,
    totalCents: beforeTax + taxCents,
    techPayoutCents,
  };
}

/** What stops the tech from closing, or null when it can close. */
export function closeOutProblem(c: CloseOut, signed: boolean): string | null {
  if (c.kind === 'no_show') return null;
  if (c.totalCents <= 0) return 'Enter what the customer is paying.';
  if (!signed) return 'Have the customer sign first.';
  return null;
}
