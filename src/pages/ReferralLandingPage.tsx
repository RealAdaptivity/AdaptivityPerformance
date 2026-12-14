import React, { useEffect, useMemo, useState } from 'react';
import { DIAGNOSTIC_VISIT_TOTAL_DOLLARS } from '../services/serviceCatalog';
import { navigateSite } from '../site/siteRoute';
import { applyDocumentSeo, SITE_PHONE_DISPLAY } from '../site/seo';
import { LOCAL_HUB } from '../site/localSeo';
import { CONVERSION_EVENTS, trackEvent } from '../site/analytics';
import { supabase } from '../services/supabaseClient';
import { referralCodeFromPath as codeFromPath } from '../site/routePaths';


type Props = {
  onOpenBooking: (opts?: { referralCode?: string; source?: string }) => void;
};

export const ReferralLandingPage: React.FC<Props> = ({ onOpenBooking }) => {
  const code = useMemo(
    () => (typeof window !== 'undefined' ? codeFromPath(window.location.pathname) : null),
    []
  );
  const [valid, setValid] = useState<boolean | null>(null);

  useEffect(() => {
    applyDocumentSeo({
      title: code
        ? `Referral ${code} | Adaptivity Performance`
        : 'Referral | Adaptivity Performance',
      description:
        `Get $25 credit when you book with a friend’s Adaptivity referral code — mobile mechanic service within ${LOCAL_HUB.radiusMiles} miles of Justin, TX.`,
      path: code ? `/r/${code}` : '/r',
    });
  }, [code]);

  useEffect(() => {
    if (!code) {
      setValid(false);
      return;
    }
    let cancelled = false;
    void (async () => {
      const { data } = await supabase
        .from('referral_codes')
        .select('code')
        .eq('code', code)
        .eq('active', true)
        .maybeSingle();
      if (!cancelled) setValid(Boolean(data?.code));
    })();
    return () => {
      cancelled = true;
    };
  }, [code]);

  useEffect(() => {
    if (code) trackEvent(CONVERSION_EVENTS.referralLanded, { code });
  }, [code]);

  return (
    <main className="min-h-[70vh] bg-white text-slate-800">
      <div className="max-w-xl mx-auto px-4 py-16 space-y-6">
        <p className="text-[11px] uppercase tracking-[0.2em] font-bold text-blue-600">
          Friend referral
        </p>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
          {code ? `Code ${code}` : 'Missing referral code'}
        </h1>
        <p className="text-slate-600 text-sm leading-relaxed">
          Book a mobile visit and put this code in the appointment note, and you both earn <strong className="text-slate-900">$25 credit</strong>{' '}
          when your first job is done.
          ${DIAGNOSTIC_VISIT_TOTAL_DOLLARS} diagnostic visit · labor + parts priced on site.
        </p>
        {valid === false && code && (
          <p className="text-xs text-amber-700">
            We could not verify this code — you can still book and put it in the appointment note, or give it to us on the phone.
          </p>
        )}
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => onOpenBooking({ referralCode: code || undefined, source: 'referral_landing' })}
            className="px-5 py-3 rounded-xl bg-blue-500 text-white text-sm font-bold"
          >
            Book with this code
          </button>
          <button
            type="button"
            onClick={() => navigateSite('home')}
            className="px-5 py-3 rounded-xl border border-slate-200 text-sm font-bold text-slate-700"
          >
            Back home
          </button>
        </div>
        <p className="text-xs text-slate-500">Questions? Call {SITE_PHONE_DISPLAY}.</p>
      </div>
    </main>
  );
};

