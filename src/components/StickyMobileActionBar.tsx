import React from 'react';
import { CalendarCheck, Phone, MessageSquare } from 'lucide-react';
import { SITE_PHONE_E164, SITE_PHONE_TEL } from '../site/seo';
import { CONVERSION_EVENTS, trackEvent } from '../site/analytics';

interface StickyMobileActionBarProps {
  onOpenBooking: () => void;
}

export const StickyMobileActionBar: React.FC<StickyMobileActionBarProps> = ({ onOpenBooking }) => {
  return (
    <aside
      aria-label="Quick action bar"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-slate-100/95 backdrop-blur-xl border-t border-slate-200 px-3 pt-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] shadow-[0_-8px_30px_rgba(0,0,0,0.8)] animate-fade-in"
    >
      <div className="flex items-center justify-between gap-2 max-w-md mx-auto">
        <a
          href={SITE_PHONE_TEL}
          onClick={() => trackEvent(CONVERSION_EVENTS.callClicked, { source: 'sticky_mobile' })}
          className="flex-1 flex flex-col items-center justify-center py-2 px-1 rounded-xl bg-slate-100 border border-slate-200 text-slate-800 hover:bg-slate-200 active:scale-95 transition-all"
        >
          <Phone className="w-4 h-4 text-orange-600 mb-0.5" />
          <span className="text-[10px] font-bold tracking-tight">Call</span>
        </a>

        {/* Text SMS Button */}
        <a
          href={`sms:${SITE_PHONE_E164}?body=Hi%20Adaptivity%20-%20I%20need%20a%20quote%20for%20a%20mobile%20mechanic%20service%20in%20Justin/Northlake.`}
          onClick={() => trackEvent(CONVERSION_EVENTS.textClicked, { source: 'sticky_mobile' })}
          className="flex-1 flex flex-col items-center justify-center py-2 px-1 rounded-xl bg-slate-100 border border-slate-200 text-slate-800 hover:bg-slate-200 active:scale-95 transition-all"
        >
          <MessageSquare className="w-4 h-4 text-emerald-700 mb-0.5" />
          <span className="text-[10px] font-bold tracking-tight">Text Photo</span>
        </a>

        {/* Opens the Square booking page. */}
        <button
          type="button"
          onClick={onOpenBooking}
          className="flex-[2] flex items-center justify-center space-x-1.5 py-2.5 px-3 rounded-xl bg-gradient-to-r from-orange-500 via-orange-600 to-amber-600 text-white font-extrabold text-xs shadow-lg shadow-orange-500/30 active:scale-95 transition-all"
        >
          <CalendarCheck className="w-4 h-4 text-slate-900" />
          <span>Book now</span>
        </button>
      </div>
    </aside>
  );
};
