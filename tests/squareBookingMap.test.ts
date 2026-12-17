import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  formatSquareAddress,
  isCanceledSquareStatus,
  localDateAndTime,
  mapSquareBooking,
  matchTeamMembersByEmail,
  reassignSegments,
  squareUpdateForExisting,
  vehicleFromNote,
  type SquareBookingLike,
} from '../supabase/functions/_shared/squareBookingMap.ts';
import { windowRank } from '../src/services/techBoard.ts';

const booking: SquareBookingLike = {
  id: 'bk1',
  version: 3,
  status: 'ACCEPTED',
  start_at: '2026-12-18T20:30:00Z', // 2:30 PM in Dallas
  location_id: 'L1',
  location_type: 'CUSTOMER_LOCATION',
  customer_id: 'C1',
  customer_note: '2015 F-150, check engine light on',
  address: { address_line_1: '1234 Canyon Falls Dr', locality: 'Northlake', administrative_district_level_1: 'TX', postal_code: '76226' },
  appointment_segments: [
    { service_variation_id: 'V1', team_member_id: 'TM_OWNER', duration_minutes: 60 },
    { service_variation_id: 'V2', team_member_id: 'TM_OWNER', duration_minutes: 30 },
  ],
};

const services = new Map([
  ['V1', { name: 'Mobile Diagnostic Visit', priceCents: 10000 }],
  ['V2', { name: 'Battery Test', priceCents: 2500 }],
]);

test('a Square booking maps onto a job', () => {
  const m = mapSquareBooking({
    booking,
    customer: { given_name: 'Ana', family_name: 'Ruiz', phone_number: '+19405550100', email_address: 'ana@example.com' },
    services,
    techByTeamMember: new Map(),
  });
  assert.equal(m.square_booking_id, 'bk1');
  assert.equal(m.customer_name, 'Ana Ruiz');
  assert.equal(m.vehicle_description, '2015 F-150');
  assert.equal(m.customer_phone, '+19405550100');
  assert.equal(m.customer_address, '1234 Canyon Falls Dr, Northlake, TX 76226');
  assert.equal(m.zip_code, '76226');
  assert.deepEqual(m.services, ['Mobile Diagnostic Visit', 'Battery Test']);
  assert.equal(m.squareTotalDollars, 125);
  assert.equal(m.preferred_date, '2026-12-18');
  assert.equal(m.preferred_time_window, '2:30 PM (1 hr 30 min)');
  assert.equal(m.customer_notes, '2015 F-150, check engine light on');
  assert.equal(m.mechanic_id, null, 'the owner is not a linked tech, so the job is open');
  assert.equal(m.canceled, false);
});

test('the customer profile address is used when the booking has none', () => {
  const m = mapSquareBooking({
    booking: { ...booking, address: undefined },
    customer: { company_name: 'Acme Fleet', address: { address_line_1: '9 Main St', locality: 'Denton', administrative_district_level_1: 'TX', postal_code: '76201' } },
    services: new Map(),
    techByTeamMember: new Map(),
  });
  assert.equal(m.customer_name, 'Acme Fleet');
  assert.equal(m.customer_address, '9 Main St, Denton, TX 76201');
  assert.equal(m.squareTotalDollars, null);
  assert.deepEqual(m.services, []);
});

test('a linked team member assigns the job to that tech', () => {
  const m = mapSquareBooking({
    booking: { ...booking, appointment_segments: [{ service_variation_id: 'V1', team_member_id: 'TM_JOE', duration_minutes: 60 }] },
    services,
    techByTeamMember: new Map([['TM_JOE', 'tech-joe']]),
  });
  assert.equal(m.mechanic_id, 'tech-joe');
  assert.equal(m.customer_name, 'Square customer');
});

test('canceled and declined bookings are canceled', () => {
  assert.ok(isCanceledSquareStatus('CANCELLED_BY_CUSTOMER'));
  assert.ok(isCanceledSquareStatus('CANCELLED_BY_SELLER'));
  assert.ok(isCanceledSquareStatus('DECLINED'));
  assert.ok(!isCanceledSquareStatus('ACCEPTED'));
  assert.ok(!isCanceledSquareStatus('PENDING'));
});

test('updates never roll back a job in progress', () => {
  const base = mapSquareBooking({ booking, services, techByTeamMember: new Map([['TM_OWNER', 'tech-a']]) });
  const canceled = { ...base, canceled: true };
  assert.equal(squareUpdateForExisting({ status: 'UNASSIGNED', mechanic_id: null }, canceled).status, 'CANCELED');
  assert.equal(squareUpdateForExisting({ status: 'EN_ROUTE', mechanic_id: 'tech-b' }, canceled).status, 'CANCELED');
  assert.equal(squareUpdateForExisting({ status: 'ON_SITE', mechanic_id: 'tech-b' }, canceled).status, undefined);
  assert.equal(squareUpdateForExisting({ status: 'COMPLETED', mechanic_id: 'tech-b' }, canceled).status, undefined);
  assert.equal(squareUpdateForExisting({ status: 'CANCELED', mechanic_id: null }, base).status, 'UNASSIGNED');
  // A claimed job keeps its tech even when Square names another.
  assert.equal(squareUpdateForExisting({ status: 'EN_ROUTE', mechanic_id: 'tech-b' }, base).mechanic_id, undefined);
  assert.equal(squareUpdateForExisting({ status: 'UNASSIGNED', mechanic_id: null }, base).mechanic_id, 'tech-a');
  // An unlinked team member never clears a tech.
  const unlinked = { ...base, mechanic_id: null };
  assert.equal('mechanic_id' in squareUpdateForExisting({ status: 'UNASSIGNED', mechanic_id: 'tech-b' }, unlinked), false);
});

test('team members match techs by email, ignoring case', () => {
  const links = matchTeamMembersByEmail(
    [{ id: 'TM1', email_address: 'Joe@Example.com' }, { id: 'TM2', email_address: 'owner@example.com' }, { id: 'TM3' }],
    [{ id: 'tech-joe', email: 'joe@example.com' }, { id: 'tech-x', email: null }],
  );
  assert.deepEqual([...links], [['TM1', 'tech-joe']]);
});

test('reassigning points every segment at the claiming tech', () => {
  const out = reassignSegments([{ service_variation_id: 'V1', team_member_id: 'A', any_team_member: true, duration_minutes: 60 }], 'B');
  assert.deepEqual(out, [{ service_variation_id: 'V1', team_member_id: 'B', duration_minutes: 60 }]);
});

test('times are shown in shop time, and sort by the clock', () => {
  assert.deepEqual(localDateAndTime('2026-12-18T05:15:00Z', 'America/Chicago'), { date: '2026-12-17', time: '11:15 PM' });
  assert.equal(formatSquareAddress(undefined), '');
  assert.ok(windowRank('Morning (8 AM - 12 PM)') < windowRank('9:30 AM (1 hr)'));
  assert.ok(windowRank('9:30 AM (1 hr)') < windowRank('2:30 PM'));
  assert.ok(windowRank('2:30 PM') < windowRank('Evening'));
  assert.ok(windowRank('12:15 PM') < windowRank('1:00 PM'));
  assert.ok(windowRank('Evening') < windowRank(null));
});

test('the vehicle is read from the customer note when it has a model year', () => {
  assert.equal(vehicleFromNote('2015 F-150, check engine light on'), '2015 F-150');
  assert.equal(vehicleFromNote("my 2019 Honda Civic Si won't start"), '2019 Honda Civic Si');
  assert.equal(vehicleFromNote('2012 Tacoma needs brakes'), '2012 Tacoma');
  assert.equal(vehicleFromNote('brakes squeal'), null);
  assert.equal(vehicleFromNote(undefined), null);
});
