/**
 * Visits are booked online through Square Appointments. Every "Book" button on
 * the site opens this page; the phone number stays on the site for anyone who
 * would rather call.
 */
export const ONLINE_BOOKING_URL =
  'https://app.squareup.com/appointments/book/dkm80o1cniy9bx/LC77VP38Q9WZ7/start';

/** Opens Square's booking page in a new tab, or in this one if the tab is blocked. */
export function openOnlineBooking(): void {
  if (typeof window === 'undefined') return;
  const tab = window.open(ONLINE_BOOKING_URL, '_blank');
  if (tab) tab.opener = null;
  else window.location.assign(ONLINE_BOOKING_URL);
}
