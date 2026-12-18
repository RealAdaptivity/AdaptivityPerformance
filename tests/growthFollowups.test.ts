import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  GOOGLE_REVIEW_URL,
  SQUARE_BOOKING_URL,
  buildReviewReminderSms,
  buildUnassignedAlertSms,
  buildWinBackSms,
  centralHour,
  customerTextingHours,
  firstName,
  ownerAlertPhones,
  ownerTextingHours,
  townFrom,
  unassignedNeedsAlert,
  wantsWinBack,
} from '../supabase/functions/_shared/growthFollowups.ts';

test('links match the website', () => {
  assert.ok(readFileSync('src/site/onlineBooking.ts', 'utf8').includes(SQUARE_BOOKING_URL));
  assert.ok(readFileSync('src/site/seo.ts', 'utf8').includes(GOOGLE_REVIEW_URL));
});

test('texting hours are Texas time', () => {
  // 14:00 UTC in December is 8 AM in Texas.
  assert.equal(centralHour(new Date('2026-12-18T14:00:00Z')), 8);
  assert.equal(customerTextingHours(new Date('2026-12-18T14:00:00Z')), false);
  assert.equal(ownerTextingHours(new Date('2026-12-18T14:00:00Z')), true);
  assert.equal(customerTextingHours(new Date('2026-12-18T15:00:00Z')), true);
  // 8 PM Texas.
  assert.equal(customerTextingHours(new Date('2026-12-19T02:00:00Z')), false);
  assert.equal(ownerTextingHours(new Date('2026-12-19T02:00:00Z')), true);
  // 3 AM Texas.
  assert.equal(ownerTextingHours(new Date('2026-12-18T09:00:00Z')), false);
});

test('first names skip placeholders', () => {
  assert.equal(firstName('Jordan Reyes'), 'Jordan');
  assert.equal(firstName('Square customer'), 'there');
  assert.equal(firstName(''), 'there');
});

test('the review ask names the car and the tech and has the link', () => {
  const sms = buildReviewReminderSms({
    customerName: 'Jordan Reyes',
    vehicle: '2016 Ford F-150 · 5.0L V8',
    techName: 'Devon Clark',
    reviewUrl: GOOGLE_REVIEW_URL,
  });
  assert.match(sms, /^Hi Jordan, thanks for choosing Adaptivity Performance for your 2016 Ford F-150\./);
  assert.match(sms, /If Devon took good care of you/);
  assert.ok(sms.includes(GOOGLE_REVIEW_URL));
  assert.match(sms, /Reply STOP to opt out\.$/);
  const plain = buildReviewReminderSms({ customerName: null, vehicle: 'Vehicle not listed', techName: null, reviewUrl: 'x' });
  assert.match(plain, /^Hi there, thanks for choosing Adaptivity Performance\. If we took/);
});

test('the win-back text links to Square booking', () => {
  const sms = buildWinBackSms({ customerName: 'Ana Ruiz', vehicle: '2019 Honda Civic Si', bookingUrl: SQUARE_BOOKING_URL });
  assert.match(sms, /^Hi Ana, this is Adaptivity Performance/);
  assert.match(sms, /for your 2019 Honda Civic Si\?/);
  assert.ok(sms.includes(SQUARE_BOOKING_URL));
  assert.match(sms, /\(940\) 304-0620\. Reply STOP to opt out\.$/);
});

test('only customer cancellations in Square get a win-back', () => {
  assert.equal(wantsWinBack({ square_booking_id: 'b1', square_status: 'CANCELLED_BY_CUSTOMER' }), true);
  assert.equal(wantsWinBack({ square_booking_id: 'b1', square_status: 'CANCELLED_BY_SELLER' }), false);
  assert.equal(wantsWinBack({ square_booking_id: 'b1', square_status: 'DECLINED' }), false);
  assert.equal(wantsWinBack({ square_booking_id: null, square_status: null }), false);
});

test('owner alerts wait for the appointment to get close', () => {
  const now = new Date('2026-12-18T16:00:00Z');
  const ago = (h: number) => new Date(now.getTime() - h * 3600_000).toISOString();
  const ahead = (h: number) => new Date(now.getTime() + h * 3600_000).toISOString();
  // Just booked: give techs a chance.
  assert.equal(unassignedNeedsAlert({ created_at: ago(0.2), scheduled_start_at: ahead(2) }, now), false);
  // Appointment tomorrow afternoon, booked an hour ago.
  assert.equal(unassignedNeedsAlert({ created_at: ago(1), scheduled_start_at: ahead(20) }, now), true);
  // Appointment next week.
  assert.equal(unassignedNeedsAlert({ created_at: ago(5), scheduled_start_at: ahead(24 * 6) }, now), false);
  // No appointment time: 2 hours after booking.
  assert.equal(unassignedNeedsAlert({ created_at: ago(1), scheduled_start_at: null }, now), false);
  assert.equal(unassignedNeedsAlert({ created_at: ago(3), scheduled_start_at: null }, now), true);
});

test('the owner alert says what, where and who', () => {
  const sms = buildUnassignedAlertSms({
    referenceCode: 'AP-7Q2K',
    service: 'Brake Service (Pads / Rotors)',
    town: 'Justin',
    when: '2026-12-19 10:00 AM',
    customerName: 'Jordan Reyes',
    customerPhone: '(817) 555-0101',
    waitingHours: 3.6,
    adminUrl: 'https://adaptivityperformance.com/admin',
  });
  assert.equal(
    sms,
    'Adaptivity: AP-7Q2K has had no tech for 3h. Brake Service (Pads / Rotors), Justin, 2026-12-19 10:00 AM. Customer: Jordan Reyes (817) 555-0101. Assign it: https://adaptivityperformance.com/admin',
  );
});

test('owner alert phones: admins, then the setting, then the shop number', () => {
  assert.deepEqual(ownerAlertPhones(['(817) 555-0101', '817-555-0101', null], '9405550000', '+19405559999'), ['(817) 555-0101']);
  assert.deepEqual(ownerAlertPhones([null, ''], '940-555-0000, 940-555-0001', null), ['940-555-0000', '940-555-0001']);
  assert.deepEqual(ownerAlertPhones([], '', null), ['(940) 304-0620']);
  // Never the number texts are sent from.
  assert.deepEqual(ownerAlertPhones([], '', '+19403040620'), []);
});

test('town from address', () => {
  assert.equal(townFrom('123 Main St, Justin, TX 76247'), 'Justin');
  assert.equal(townFrom('123 Main St'), null);
});
