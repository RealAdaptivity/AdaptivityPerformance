import React from 'react';
import {
  CheckCircle2,
  Clock,
  MapPin,
  CalendarCheck,
  ShieldCheck,
  Share2,
  Star,
  Truck,
} from 'lucide-react';
import { CallLink } from '../components/CallLink';
import {
  LOCAL_HUB,
  cityPathOf,
  nearbyCities,
  priceRangeLabel,
  serviceCityPath,
  travelLabel,
  LOCAL_SERVICES,
  SERVICE_PAGE_CITIES,
  type LocalCity,
} from '../site/localSeo';
import { DIAGNOSTIC_VISIT_TOTAL_DOLLARS, TRAVEL_FEE_DOLLARS } from '../services/serviceCatalog';
import { GOOGLE_REVIEW_URL, shareAdaptivity } from '../site/seo';
import { CONVERSION_EVENTS, trackEvent } from '../site/analytics';
import { navigateSite } from '../site/siteRoute';
import { LocalLink } from '../site/LocalLink';

type Props = {
  city: LocalCity;
  onOpenBooking: (opts?: { source?: string; city?: string }) => void;
};

export const CityLandingPage: React.FC<Props> = ({ city, onOpenBooking }) => {
  const nearby = nearbyCities(city);
  const hasServicePages = SERVICE_PAGE_CITIES.some((c) => c.slug === city.slug);
  const [shareState, setShareState] = React.useState<'idle' | 'shared' | 'copied'>('idle');

  const book = (source: string) => onOpenBooking({ source, city: city.slug });

  return (
    <section className="bg-white border-t border-slate-200">
      <div className="container mx-auto px-4 max-w-4xl py-14 space-y-12">
        {/* Hero — one primary CTA, one secondary */}
        <header className="space-y-5">
          <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-600 bg-blue-500/10 border border-blue-500/30 px-3 py-1.5 rounded-full">
            <MapPin className="w-3.5 h-3.5" />
            Mobile mechanic · {city.city}, TX
          </span>
          <h1 className="font-heading text-3xl sm:text-4xl font-black text-slate-900 leading-tight">
            Mobile Mechanic in <span className="text-blue-500">{city.city}, TX</span>
          </h1>
          <p className="text-slate-700 text-sm sm:text-base leading-relaxed max-w-2xl">{city.blurb}</p>

          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <dt className="text-slate-600">Distance from hub</dt>
              <dd className="font-heading text-lg font-bold text-slate-900 mt-0.5">
                {city.distanceMiles} mi
              </dd>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <dt className="text-slate-600">Typical drive</dt>
              <dd className="font-heading text-lg font-bold text-slate-900 mt-0.5 flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-blue-600" />~{city.driveMinutes}m
              </dd>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <dt className="text-slate-600">Service fee</dt>
              <dd className="font-heading text-lg font-bold mt-0.5 text-blue-600">
                ${TRAVEL_FEE_DOLLARS} flat
              </dd>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <dt className="text-slate-600">Diagnostic</dt>
              <dd className="font-heading text-lg font-bold text-slate-900 mt-0.5">${DIAGNOSTIC_VISIT_TOTAL_DOLLARS}</dd>
            </div>
          </dl>

          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={() => book('city_hero')}
              className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-4 rounded-xl bg-blue-500 hover:bg-blue-600 text-white text-sm font-bold shadow-lg shadow-blue-500/20 transition-colors"
            >
              <CalendarCheck className="w-4 h-4" />
              Book online
            </button>
            <CallLink source="city_hero" />
          </div>

          <p className="text-xs text-slate-500">
            {travelLabel(city)} Zips: {city.zips.join(', ')} · Neighborhoods: {city.neighborhoods}
          </p>
        </header>

        {/* Trust */}
        <div className="grid sm:grid-cols-3 gap-3 text-xs">
          {[
            [ShieldCheck, '12 mo / 12k warranty', 'Parts and labor, in writing'],
            [Truck, 'Driveway dispatch', `We come to ${city.city} — no drop-off`],
            [CheckCircle2, 'Priced before we start', `$${DIAGNOSTIC_VISIT_TOTAL_DOLLARS} diagnostic visit, then you approve the repair price`],
          ].map(([Icon, title, sub]) => {
            const I = Icon as typeof ShieldCheck;
            return (
              <div key={title as string} className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-1">
                <I className="w-4 h-4 text-blue-600" />
                <p className="font-bold text-slate-900">{title as string}</p>
                <p className="text-slate-600">{sub as string}</p>
              </div>
            );
          })}
        </div>

        {/* Services — deep links into the service × city pages */}
        <div className="space-y-4">
          <h2 className="font-heading text-xl font-bold text-slate-900">
            What we fix in {city.city}
          </h2>
          <div className="grid sm:grid-cols-2 gap-3">
            {LOCAL_SERVICES.map((service) => {
              const body = (
                <>
                  <div className="flex items-start justify-between gap-3">
                    <p className="font-bold text-slate-900 text-sm">{service.name}</p>
                    <span className="text-xs font-bold text-blue-600 whitespace-nowrap">
                      {priceRangeLabel(service)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {service.blurb.split('. ')[0]}.
                  </p>
                  <p className="text-[11px] text-slate-500">{service.durationLabel} on site</p>
                </>
              );

              return hasServicePages ? (
                <LocalLink
                  key={service.slug}
                  href={serviceCityPath(service.slug, city.slug)}
                  className="block text-left rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-1.5 hover:border-blue-500/40 transition-colors"
                >
                  {body}
                </LocalLink>
              ) : (
                <div
                  key={service.slug}
                  className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-1.5"
                >
                  {body}
                </div>
              );
            })}
          </div>
        </div>

        {/* Closing CTA */}
        <div className="rounded-3xl border border-blue-500/30 bg-gradient-to-b from-blue-500/10 to-transparent p-6 sm:p-8 text-center space-y-4">
          <h2 className="font-heading text-2xl font-black text-slate-900">
            Get a van to your {city.city} driveway
          </h2>
          <p className="text-sm text-slate-700 max-w-lg mx-auto">
            {city.city} is {city.distanceMiles} miles from the Justin hub — roughly {city.driveMinutes} minutes.
            Book the ${DIAGNOSTIC_VISIT_TOTAL_DOLLARS} diagnostic visit online, and any repair is priced before we start.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <button
              type="button"
              onClick={() => book('city_footer')}
              className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-blue-500 hover:bg-blue-600 text-white text-sm font-bold shadow-lg shadow-blue-500/20 transition-colors"
            >
              <CalendarCheck className="w-4 h-4" />
              Book online
            </button>
            <CallLink source="city_footer" />
          </div>
          <div className="flex flex-col sm:flex-row gap-3 justify-center pt-1">
            <button
              type="button"
              onClick={() => {
                trackEvent(CONVERSION_EVENTS.referralShared, { source: 'city_page', city: city.slug });
                void shareAdaptivity({
                  title: `Mobile mechanic ${city.city} TX`,
                  text: `Adaptivity Performance — mobile mechanic in ${city.city}, TX. $${DIAGNOSTIC_VISIT_TOTAL_DOLLARS} diagnostic visit, and they come to your driveway.`,
                  url: `https://adaptivityperformance.com${cityPathOf(city.slug)}`,
                }).then((r) => setShareState(r === 'shared' ? 'shared' : r === 'copied' ? 'copied' : 'idle'));
              }}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl border border-blue-500/40 text-xs font-bold text-blue-700 hover:bg-blue-500/5 transition-colors"
            >
              <Share2 className="w-3.5 h-3.5" />
              {shareState === 'copied' ? 'Link copied' : shareState === 'shared' ? 'Thanks!' : 'Share with a neighbor'}
            </button>
            <a
              href={GOOGLE_REVIEW_URL}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackEvent(CONVERSION_EVENTS.reviewClicked, { source: 'city_page' })}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:border-slate-300 transition-colors"
            >
              <Star className="w-3.5 h-3.5" />
              Leave a Google review
            </a>
          </div>
        </div>

        {/* Nearby */}
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 space-y-3">
          <h2 className="font-heading text-base font-bold text-slate-900">
            Also serving, inside the same {LOCAL_HUB.radiusMiles}-mile radius
          </h2>
          <div className="flex flex-wrap gap-2">
            {nearby.map((c) => (
              <LocalLink
                key={c.slug}
                href={cityPathOf(c.slug)}
                className="text-xs font-bold px-3 py-1.5 rounded-full border border-slate-200 text-slate-700 hover:border-blue-500/40 hover:text-blue-700 transition-colors"
              >
                {c.city}
              </LocalLink>
            ))}
            <button
              type="button"
              onClick={() => navigateSite('coverage')}
              className="text-xs font-bold px-3 py-1.5 rounded-full border border-blue-500/30 text-blue-700"
            >
              Full coverage map
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
