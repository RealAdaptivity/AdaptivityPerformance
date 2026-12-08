import React from 'react';
import { Phone } from 'lucide-react';
import { SITE_PHONE_DISPLAY, SITE_PHONE_TEL } from '../site/seo';
import { CONVERSION_EVENTS, trackEvent } from '../site/analytics';

/** The "or call us" button that sits next to a Book online button. */
export const CallLink: React.FC<{ source: string; className?: string }> = ({ source, className = '' }) => (
  <a
    href={SITE_PHONE_TEL}
    onClick={() => trackEvent(CONVERSION_EVENTS.callClicked, { source })}
    className={`inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-bold hover:border-orange-400 hover:text-orange-700 transition-colors ${className}`}
  >
    <Phone className="w-4 h-4 text-orange-600" aria-hidden="true" />
    Or call {SITE_PHONE_DISPLAY}
  </a>
);
