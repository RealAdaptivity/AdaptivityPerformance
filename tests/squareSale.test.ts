import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  customerQueryKind,
  e164,
  percentString,
  saleFromJobPayment,
  saleFromReceipt,
  saleSubtotal,
  splitName,
  squareOrderFor,
  squareTenderFor,
} from '../supabase/functions/_shared/squareSale.ts';
import { computeCloseOut } from '../src/services/closeOut.ts';

type Line = { name: string; base_price_money: { amount: number }; applied_taxes?: unknown[]; applied_discounts?: unknown[] };

/** What Square would total, rounding tax per line half up (its documented behaviour). */
function squareTotal(order: Record<string, unknown>): number {
  const lines = order.line_items as Line[];
  const disc = ((order.discounts as { amount_money: { amount: number } }[] | undefined)?.[0]?.amount_money.amount) ?? 0;
  const discLines = lines.filter((l) => l.applied_discounts);
  const discBase = discLines.reduce((s, l) => s + l.base_price_money.amount, 0);
  const pct = Number((order.taxes as { percentage: string }[] | undefined)?.[0]?.percentage ?? 0);
  let total = 0;
  let given = 0;
  discLines.forEach((l, i) => {
    const share = i === discLines.length - 1 ? disc - given : Math.floor((disc * l.base_price_money.amount) / discBase);
    given += share;
    (l as Line & { net?: number }).net = l.base_price_money.amount - share;
  });
  for (const l of lines) {
    const net = (l as Line & { net?: number }).net ?? l.base_price_money.amount;
    total += net + (l.applied_taxes ? Math.floor((net * pct * 100 + 5000) / 10000) : 0);
  }
  const svc = (order.service_charges as { amount_money: { amount: number } }[] | undefined) ?? [];
  return total + svc.reduce((s, c) => s + c.amount_money.amount, 0);
}

const jobRow = (c: ReturnType<typeof computeCloseOut>, taxMode: string) => ({
  kind: c.kind,
  line_items: c.lines.map((l) => ({ title: l.title, labor_cents: l.laborCents, parts_cents: l.partsCents })),
  diagnostic_cents: c.diagnosticCents,
  travel_cents: c.travelCents,
  weather_cents: c.weatherCents,
  discount_cents: c.discountCents,
  member: c.member,
  first_responder: c.firstResponder,
  credit_cents: c.creditCents,
  parts_pickup_cents: c.partsPickupCents,
  tax_mode: taxMode,
  tax_cents: c.taxCents,
  total_cents: c.totalCents,
});

test('a closed job becomes Square lines that add up to our total', () => {
  const c = computeCloseOut({
    kind: 'charge',
    lines: [
      { title: 'Front brakes', labor: '180', parts: '96.40' },
      { title: 'Battery', labor: '', parts: '189.99' },
    ],
    diagnosticCents: 8000,
    travelCents: 2000,
    weatherCents: 0,
    taxMode: 'parts',
    partsBy: 'tech',
    firstResponder: true,
    partsPickup: true,
  });
  const sale = saleFromJobPayment('AP-4821', jobRow(c, 'parts'));
  assert.deepEqual(sale.lines.map((l) => l.name), [
    'Front brakes – labor', 'Front brakes – parts', 'Battery (parts)', 'Diagnostic', 'Service fee', 'Parts pickup',
  ]);
  assert.equal(saleSubtotal(sale) + sale.taxCents, c.totalCents);
  // Discount only on labor; tax only on parts and pickup.
  const order = squareOrderFor(sale, 'tax');
  const lines = order.line_items as Line[];
  assert.ok(lines[0].applied_discounts && !lines[0].applied_taxes);
  assert.ok(lines[1].applied_taxes && !lines[1].applied_discounts);
  assert.ok(!lines[3].applied_taxes, 'the diagnostic is not taxed in parts mode');
  assert.equal(order.reference_id, 'AP-4821');
  // The fixed style always matches exactly.
  assert.equal(squareTotal(squareOrderFor(sale, 'fixed')), c.totalCents);
});

test('fixed style carries our exact tax as a non-taxable charge', () => {
  const sale = saleFromJobPayment('AP-1', {
    kind: 'charge', line_items: [{ title: 'Pads', labor_cents: 0, parts_cents: 3333 }], diagnostic_cents: 8000, travel_cents: 2000,
    tax_mode: 'parts', tax_cents: 275, total_cents: 13608,
  });
  const order = squareOrderFor(sale, 'fixed');
  assert.equal(order.taxes, undefined);
  assert.deepEqual((order.service_charges as Record<string, unknown>[])[0], {
    uid: 'sales-tax-fixed', name: 'Sales tax (8.25%)', amount_money: { amount: 275, currency: 'USD' },
    calculation_phase: 'SUBTOTAL_PHASE', taxable: false,
  });
  assert.equal(squareTotal(order), 13608);
});

test('total tax mode taxes every line', () => {
  const c = computeCloseOut({
    kind: 'diagnostic_only', lines: [], diagnosticCents: 8000, travelCents: 2000, weatherCents: 0, taxMode: 'total', partsBy: 'tech',
  });
  const order = squareOrderFor(saleFromJobPayment('AP-2', jobRow(c, 'total')), 'tax');
  assert.ok((order.line_items as Line[]).every((l) => l.applied_taxes));
  assert.equal(squareTotal(order), c.totalCents);
});

test('a receipt keeps its parts pickup line and taxes parts', () => {
  const sale = saleFromReceipt({
    receipt_number: 'R-1001',
    line_items: [
      { title: 'Alternator', labor_cents: 22500, parts_cents: 31000 },
      { title: 'Parts pickup', labor_cents: 0, parts_cents: 3100, fee: 'parts_pickup' },
    ],
    tax_mode: 'parts', tax_rate_basis_points: 825, tax_cents: 2813, total_cents: 59413,
  });
  assert.deepEqual(sale.lines.map((l) => [l.name, l.cents, l.taxable]), [
    ['Alternator – labor', 22500, false], ['Alternator – parts', 31000, true], ['Parts pickup', 3100, true],
  ]);
  assert.equal(saleSubtotal(sale) + sale.taxCents, 59413);
});

test('outside payments map to Square tenders; card never does', () => {
  assert.deepEqual(squareTenderFor('cash'), { source_id: 'CASH' });
  assert.deepEqual(squareTenderFor('zelle'), { source_id: 'EXTERNAL', type: 'BANK_TRANSFER', source: 'Zelle' });
  assert.equal(squareTenderFor('check')?.source_id, 'EXTERNAL');
  assert.equal(squareTenderFor('card'), null);
  assert.equal(squareTenderFor('in_person'), null);
});

test('small helpers', () => {
  assert.equal(percentString(825), '8.25');
  assert.equal(percentString(800), '8');
  assert.equal(percentString(750), '7.5');
  assert.deepEqual(splitName('Ana Maria Ruiz'), { given_name: 'Ana Maria', family_name: 'Ruiz' });
  assert.deepEqual(splitName('Cher'), { given_name: 'Cher' });
  assert.equal(e164('(940) 555-0100'), '+19405550100');
  assert.equal(e164('1-940-555-0100'), '+19405550100');
  assert.equal(e164('555-0100'), null);
  assert.equal(customerQueryKind('ana@example.com'), 'email');
  assert.equal(customerQueryKind('(940) 555'), 'phone');
  assert.equal(customerQueryKind('Ana Ruiz'), 'name');
  assert.equal(customerQueryKind('F150'), 'name');
});
