import React, { useState } from 'react';
import { ArrowRight, CalendarCheck, CheckCircle2, MapPin, Phone, ShieldCheck, Star, Wrench } from 'lucide-react';
import { LOCAL_CITIES, LOCAL_HUB } from '../site/localSeo';
import { GOOGLE_RATING, GOOGLE_REVIEW_URL, SITE_PHONE_DISPLAY, SITE_PHONE_TEL } from '../site/seo';
import { lookupServiceZip } from '../services/serviceArea';
import { DIAGNOSTIC_VISIT_TOTAL_DOLLARS, TRAVEL_FEE_DOLLARS } from '../services/serviceCatalog';
import {
  checkHeroCoverage,
  type BookingPrefill,
  type HeroCoverage,
} from '../site/homeContent';

interface HeroProps {
  onBook: (prefill: BookingPrefill, source: string) => void;
}

/**
 * The top of the homepage. The right half checks the visitor's ZIP and then
 * sends them to book: visits are booked online (Square Appointments), and the
 * one thing this page is for is getting a driver from "my truck is making a
 * noise" to a booked visit. The phone number stays right under it.
 *
 * There is deliberately no photo here any more. The old hero's background image
 * was the page's LCP element; the headline is now, and it paints without waiting
 * on a download. index.html no longer preloads the image for the same reason.
 */
export const Hero: React.FC<HeroProps> = ({ onBook }) => {
  const [zip, setZip] = useState('');
  /* null until they press the button; changing the ZIP clears it, so an answer
     on screen always belongs to the ZIP in the box. */
  const [result, setResult] = useState<HeroCoverage | null>(null);

  const radius = LOCAL_HUB.radiusMiles;
  const townCount = LOCAL_CITIES.length;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (result?.kind === 'covered') {
      onBook({ zipCode: result.zip }, 'home_hero');
      return;
    }
    setResult(checkHeroCoverage(zip, (z) => lookupServiceZip(z)));
  };

  const zipError =
    result?.kind === 'empty'
      ? 'Enter your ZIP code and we’ll check it.'
      : result?.kind === 'invalid'
        ? `That doesn’t look like a ZIP — five digits, like ${LOCAL_HUB.zip}.`
        : null;

  return (
    <section className="bg-white border-b border-slate-200">
      <div className="container mx-auto max-w-7xl px-4 sm:px-6 pt-10 pb-14 lg:pt-16 lg:pb-20">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_442px] lg:gap-x-14 lg:gap-y-8">
          <div className="lg:col-start-1 lg:row-start-1 self-end">
            <h1 className="font-heading font-bold text-slate-900 text-[40px] leading-[1.04] tracking-[-0.035em] sm:text-6xl lg:text-[66px]">
              We bring the shop
              <br className="hidden sm:block" /> to your driveway.
            </h1>
            <p className="mt-4 sm:mt-5 max-w-xl text-[15px] sm:text-lg leading-relaxed text-slate-700">
              ASE-certified techs and the full toolset, anywhere within {radius} miles of{' '}
              {LOCAL_HUB.city}. Diagnostics, brakes, fluids and maintenance — fixed where the
              vehicle already sits, with <strong className="font-semibold text-slate-900">no towing</strong>.
            </p>
            {/* Official ASE logo from ase.com/about/toolkit, used unaltered (ASE asks
                that it not be changed). The business employs ASE-certified techs. */}
            <div className="mt-5 inline-flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 shadow-sm">
              <img
                src={`${(import.meta.env.BASE_URL || '/').replace(/\/?$/, '/')}ase-logo.png`}
                alt="ASE Certified"
                width={48}
                height={48}
                className="h-12 w-12 flex-shrink-0"
                decoding="async"
              />
              <span className="leading-tight">
                <span className="block font-heading text-[15px] font-bold text-slate-900">ASE Certified Technicians</span>
                <span className="block text-xs text-slate-500">Tested and certified by ASE</span>
              </span>
            </div>
          </div>

          <div id="book" className="lg:col-start-2 lg:row-start-1 lg:row-span-2 scroll-mt-24">
            <form
              onSubmit={handleSubmit}
              noValidate
              className="rounded-[22px] border border-slate-200 bg-slate-50 p-5 sm:p-7"
            >
              <h2 className="font-heading text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
                Check your ZIP, then book online
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Pick a time that suits you. Rather talk to a person? Call {SITE_PHONE_DISPLAY}.
              </p>

              <div className="mt-5 space-y-4">
                <div>
                  <label htmlFor="hero-zip" className="block text-[11px] font-bold uppercase tracking-[0.08em] text-slate-600 mb-2">
                    Your ZIP code
                  </label>
                  <input
                    id="hero-zip"
                    type="text"
                    inputMode="numeric"
                    autoComplete="postal-code"
                    maxLength={10}
                    placeholder={LOCAL_HUB.zip}
                    value={zip}
                    onChange={(e) => {
                      setZip(e.target.value);
                      setResult(null);
                    }}
                    aria-invalid={zipError ? true : undefined}
                    aria-describedby={zipError ? 'hero-zip-error' : undefined}
                    className={`w-full min-h-[52px] rounded-xl bg-white px-4 text-base font-medium text-slate-900 placeholder:text-slate-500 border focus:outline-none focus:ring-2 focus:ring-brand/60 ${
                      zipError ? 'border-amber-400/70' : 'border-slate-200'
                    }`}
                  />
                  {zipError && (
                    <p id="hero-zip-error" className="mt-2 text-xs font-medium text-amber-700">
                      {zipError}
                    </p>
                  )}
                </div>
              </div>

              <div aria-live="polite" className="empty:hidden mt-4">
                {result?.kind === 'covered' && (
                  <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3">
                    <p className="flex items-center gap-2 text-sm font-bold text-emerald-700">
                      <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                      Yes — we cover {result.city}.
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-emerald-800">
                      {result.distanceMiles === 0
                        ? 'That’s our home town'
                        : `${result.distanceMiles} mi from ${LOCAL_HUB.city}`}
                      {` — flat $${TRAVEL_FEE_DOLLARS} service fee, same as everywhere we go.`}
                    </p>
                  </div>
                )}
                {result?.kind === 'outside' && (
                  <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-3">
                    <p className="text-sm font-bold text-amber-800">We don’t reach {result.zip} yet.</p>
                    <p className="mt-1 text-xs leading-relaxed text-amber-800">
                      We dispatch within {radius} miles of {LOCAL_HUB.city}. If you’re just past the
                      edge, call us — we may still be able to help.
                    </p>
                    <a
                      href={SITE_PHONE_TEL}
                      className="mt-2 inline-flex min-h-[44px] items-center gap-2 text-sm font-bold text-amber-800 hover:text-slate-900"
                    >
                      <Phone className="w-4 h-4" aria-hidden="true" /> Call {SITE_PHONE_DISPLAY}
                    </a>
                  </div>
                )}
              </div>

              <button
                type="submit"
                className="mt-5 w-full min-h-[56px] rounded-2xl bg-brand text-white text-base font-extrabold inline-flex items-center justify-center gap-2 hover:brightness-110 active:brightness-95 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#12141c]"
              >
                {result?.kind === 'covered' ? (
                  <>
                    <CalendarCheck className="w-5 h-5" aria-hidden="true" /> Book online
                  </>
                ) : (
                  <>
                    See if we cover you <ArrowRight className="w-5 h-5" aria-hidden="true" />
                  </>
                )}
              </button>

              <p className="mt-4 text-center text-[13px] leading-relaxed text-slate-600">
                <strong className="font-bold text-blue-600">${DIAGNOSTIC_VISIT_TOTAL_DOLLARS}</strong> brings a tech
                out and tells you exactly what’s wrong (includes the ${TRAVEL_FEE_DOLLARS} service fee). The repair price is agreed with you before any
                work starts.
              </p>
            </form>
          </div>

          <ul className="lg:col-start-1 lg:row-start-2 self-start flex flex-wrap gap-2.5" aria-label="Why Adaptivity">
            <li>
              <a
                href={GOOGLE_REVIEW_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-slate-50 px-4 py-2 text-[13px] font-semibold text-slate-800 hover:border-amber-400/60"
              >
                <Star className="w-4 h-4 text-amber-400 fill-amber-400" aria-hidden="true" />
                {GOOGLE_RATING} on Google
              </a>
            </li>
            <li className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-4 py-2 text-[13px] font-semibold text-slate-800">
              <ShieldCheck className="w-4 h-4 text-blue-600" aria-hidden="true" />
              12-month / 12,000-mile warranty
            </li>
            <li className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-4 py-2 text-[13px] font-semibold text-slate-800">
              <Wrench className="w-4 h-4 text-blue-600" aria-hidden="true" />
              ASE-certified technicians
            </li>
            <li className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-4 py-2 text-[13px] font-semibold text-slate-800">
              <MapPin className="w-4 h-4 text-blue-600" aria-hidden="true" />
              {townCount} towns, {radius}-mile radius
            </li>
          </ul>
        </div>
      </div>
    </section>
  );
};
