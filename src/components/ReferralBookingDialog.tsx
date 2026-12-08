import React, { useEffect, useRef } from 'react';
import { CalendarCheck, Phone, X } from 'lucide-react';
import { BUSINESS_HOURS, SITE_PHONE_DISPLAY, SITE_PHONE_TEL } from '../site/seo';
import { CONVERSION_EVENTS, trackEvent } from '../site/analytics';
import { ONLINE_BOOKING_URL } from '../site/onlineBooking';

interface Props {
  onClose: () => void;
  /** A friend's referral code, to put in the booking note or give on the phone. */
  referralCode: string;
}

/**
 * Booking from a referral link. Every other "Book" button goes straight to the
 * Square booking page; a referred visitor sees their code first, so it makes it
 * into the appointment note (or onto the call).
 */
export const ReferralBookingDialog: React.FC<Props> = ({ onClose, referralCode }) => {
  const bookRef = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    bookRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="referral-booking-title"
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md rounded-[22px] border border-slate-200 bg-slate-50 p-6 sm:p-8 text-center shadow-2xl shadow-slate-900/10"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-3 top-3 inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-900/[0.03] hover:text-slate-900"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>

        <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-brand/15 text-brand">
          <CalendarCheck className="w-6 h-6" aria-hidden="true" />
        </span>
        <h2 id="referral-booking-title" className="mt-4 font-heading text-2xl font-bold tracking-tight text-slate-900">
          Book your visit
        </h2>

        <p className="mt-4 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700">
          Put referral code <strong className="font-bold text-slate-900">{referralCode}</strong> in the appointment
          note so you both get the credit.
        </p>

        <a
          ref={bookRef}
          href={ONLINE_BOOKING_URL}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => {
            trackEvent(CONVERSION_EVENTS.bookingOpened, { source: 'referral_dialog', referred: true });
            onClose();
          }}
          className="mt-5 flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl bg-brand px-5 font-heading text-lg font-bold tracking-tight text-[#0b0c10] hover:brightness-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/40 focus-visible:ring-offset-2"
        >
          <CalendarCheck className="w-5 h-5" aria-hidden="true" /> Book online
        </a>

        <a
          href={SITE_PHONE_TEL}
          onClick={() => trackEvent(CONVERSION_EVENTS.callClicked, { source: 'referral_dialog', referred: true })}
          className="mt-3 inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-slate-700 hover:text-slate-900"
        >
          <Phone className="w-4 h-4 text-orange-600" aria-hidden="true" /> Or call {SITE_PHONE_DISPLAY} and give us the code
        </a>

        <p className="mt-2 text-[13px] text-slate-600">Open {BUSINESS_HOURS.label}, every day.</p>
      </div>
    </div>
  );
};
