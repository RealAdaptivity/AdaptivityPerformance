import React, { useEffect, useRef } from 'react';
import { MessageSquare, Phone, X } from 'lucide-react';
import { BUSINESS_HOURS, SITE_PHONE_DISPLAY, SITE_PHONE_E164, SITE_PHONE_TEL } from '../site/seo';
import { CONVERSION_EVENTS, trackEvent } from '../site/analytics';

interface Props {
  onClose: () => void;
  /** A friend's referral code, so the caller knows to mention it. */
  referralCode?: string;
}

/**
 * Bookings are taken by phone. On a phone every "book" button dials straight
 * away (see callToBook); this is what a computer gets instead, since most
 * cannot place a call: the number, big enough to read and dial from another
 * device, with the same tel: link for the ones that can.
 */
export const CallToBookDialog: React.FC<Props> = ({ onClose, referralCode }) => {
  const callRef = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    callRef.current?.focus();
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
        aria-labelledby="call-to-book-title"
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
          <Phone className="w-6 h-6" aria-hidden="true" />
        </span>
        <h2 id="call-to-book-title" className="mt-4 font-heading text-2xl font-bold tracking-tight text-slate-900">
          Call to book
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          Talk to a person, tell us the vehicle and what it&rsquo;s doing, and we&rsquo;ll set a time.
        </p>

        <a
          ref={callRef}
          href={SITE_PHONE_TEL}
          className="mt-6 flex min-h-[60px] w-full items-center justify-center gap-2 rounded-2xl bg-brand px-5 font-heading text-2xl font-bold tracking-tight text-[#0b0c10] hover:brightness-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#12141c]"
        >
          {SITE_PHONE_DISPLAY}
        </a>

        {referralCode && (
          <p className="mt-4 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700">
            Give us referral code <strong className="font-bold text-slate-900">{referralCode}</strong> when you call.
          </p>
        )}

        <p className="mt-4 text-[13px] text-slate-600">Open {BUSINESS_HOURS.label}, every day.</p>

        <a
          href={`sms:${SITE_PHONE_E164}`}
          onClick={() => trackEvent(CONVERSION_EVENTS.textClicked, { source: 'call_to_book_dialog' })}
          className="mt-3 inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-slate-700 hover:text-slate-900"
        >
          <MessageSquare className="w-4 h-4 text-emerald-700" aria-hidden="true" /> Or text us a photo
        </a>
      </div>
    </div>
  );
};
