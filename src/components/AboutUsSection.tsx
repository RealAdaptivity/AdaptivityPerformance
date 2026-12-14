import React from 'react';
import { LOCAL_HUB } from '../site/localSeo';
import {
  ArrowRight,
  BadgeCheck,
  CalendarCheck,
  ClipboardCheck,
  MapPin,
  Phone,
  Truck,
  ReceiptText,
  ShieldCheck,
  Star,
  Wrench,
} from 'lucide-react';
import { SiteLink } from '../site/SiteLink';
import { BUSINESS_HOURS, GOOGLE_RATING, GOOGLE_REVIEW_URL, SITE_PHONE_DISPLAY, SITE_PHONE_TEL, AFTER_HOURS_NOTE } from '../site/seo';
import {
  DIAGNOSTIC_VISIT_TOTAL_DOLLARS,
  FIRST_RESPONDER_DISCOUNT_NOTE,
  LABOR_RATE_PER_HOUR_DOLLARS,
  CUSTOMER_PARTS_NOTE,
  PARTS_PICKUP_NOTE,
  TRAVEL_FEE_DOLLARS,
  WEATHER_FEE_NOTE,
} from '../services/serviceCatalog';
import { DIESEL_LABOR_RATE_PER_HOUR_DOLLARS, EUROPEAN_LABOR_RATE_PER_HOUR_DOLLARS } from '../services/vehicleLaborRate';
import { WorkPhotoGallery } from './WorkPhotoGallery';

interface AboutUsSectionProps {
  onOpenBooking: () => void;
  onOpenRecruitment: () => void;
  onOpenPartnerApply: () => void;
}

/**
 * About, written for the person whose car needs fixing: who we are, how a
 * visit goes, what it costs and what is covered. How techs are paid and where
 * the company is headed belong on the Careers and Partners pages, not here.
 */
export const AboutUsSection: React.FC<AboutUsSectionProps> = ({
  onOpenBooking,
  onOpenRecruitment,
  onOpenPartnerApply,
}) => {
  const radius = LOCAL_HUB.radiusMiles;

  const facts = [
    { icon: <Star className="w-4 h-4 text-amber-400 fill-amber-400" />, label: `${GOOGLE_RATING} on Google`, href: GOOGLE_REVIEW_URL },
    { icon: <BadgeCheck className="w-4 h-4 text-blue-600" />, label: 'ASE-certified technicians' },
    { icon: <ShieldCheck className="w-4 h-4 text-blue-600" />, label: '12-month / 12,000-mile warranty' },
    { icon: <MapPin className="w-4 h-4 text-blue-600" />, label: `Within ${radius} miles of ${LOCAL_HUB.city}` },
    { icon: <Truck className="w-4 h-4 text-blue-600" />, label: 'Cars, diesels and 18\u2011wheelers' },
  ];

  const steps = [
    {
      icon: <CalendarCheck className="w-5 h-5 text-blue-600" />,
      title: 'Book online',
      body: `Pick a time on our booking page and tell us the vehicle, where it is and what it’s doing. Rather talk? Call ${SITE_PHONE_DISPLAY}.`,
    },
    {
      icon: <Wrench className="w-5 h-5 text-blue-600" />,
      title: 'A technician comes to you',
      body: `An ASE-certified tech arrives with the tools and diagnoses it where it sits — at home, at work, wherever it’s parked.`,
    },
    {
      icon: <ClipboardCheck className="w-5 h-5 text-blue-600" />,
      title: 'You approve the price first',
      body: 'You hear what’s wrong, what it takes and what it costs. Nothing is repaired until you say yes.',
    },
    {
      icon: <ReceiptText className="w-5 h-5 text-blue-600" />,
      title: 'Pay and get an itemized invoice',
      body: 'Pay in person by card, cash or Zelle when the work is done, or over time with Affirm or Klarna. Your invoice lists every part and every hour.',
    },
  ];

  const prices = [
    { label: `Diagnostic visit, anywhere within ${radius} miles (includes $${TRAVEL_FEE_DOLLARS} service fee)`, value: `$${DIAGNOSTIC_VISIT_TOTAL_DOLLARS}` },
    { label: 'Labor', value: `$${LABOR_RATE_PER_HOUR_DOLLARS}/hr` },
    { label: 'Labor on European vehicles', value: `$${EUROPEAN_LABOR_RATE_PER_HOUR_DOLLARS}/hr` },
    { label: 'Labor on diesels and 18\u2011wheelers', value: `$${DIESEL_LABOR_RATE_PER_HOUR_DOLLARS}/hr` },
  ];

  return (
    <section id="about" className="py-20 bg-slate-100 border-t border-slate-200 relative overflow-hidden">
      <div className="absolute top-0 right-0 w-[420px] h-[420px] bg-blue-600/10 blur-[120px] rounded-full pointer-events-none" />

      <div className="container mx-auto px-4 relative z-10 max-w-5xl space-y-14">
        <header className="max-w-3xl mx-auto text-center space-y-4">
          <span className="inline-block text-[11px] font-bold uppercase tracking-[0.14em] text-blue-600 bg-blue-500/10 border border-blue-500/30 px-3 py-1 rounded-full">
            About Adaptivity Performance
          </span>
          <h1 className="font-heading text-3xl sm:text-5xl font-extrabold text-slate-900 leading-tight">
            Auto repair that <span className="text-blue-500">comes to you</span>
          </h1>
          <p className="text-slate-700 text-base sm:text-lg leading-relaxed">
            We’re a mobile-only auto repair company based in {LOCAL_HUB.city}, Texas. Our ASE-certified
            technicians bring the tools and the parts to your driveway or workplace anywhere within {radius}{' '}
            miles — so you don’t lose a day to a waiting room or a tow.
          </p>
          <ul className="flex flex-wrap justify-center gap-2.5 pt-2" aria-label="At a glance">
            {facts.map((f) => (
              <li key={f.label}>
                {f.href ? (
                  <a
                    href={f.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-slate-50 px-4 py-2 text-[13px] font-semibold text-slate-800 hover:border-amber-400/60"
                  >
                    {f.icon}
                    {f.label}
                  </a>
                ) : (
                  <span className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-4 py-2 text-[13px] font-semibold text-slate-800">
                    {f.icon}
                    {f.label}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </header>

        <div className="space-y-5">
          <h2 className="font-heading text-2xl sm:text-3xl font-extrabold text-slate-900">How a visit works</h2>
          <ol className="grid sm:grid-cols-2 gap-4">
            {steps.map((s, i) => (
              <li key={s.title} className="rounded-2xl border border-slate-200 bg-slate-50 p-6 space-y-3">
                <div className="flex items-center gap-3">
                  <span className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/25 flex items-center justify-center">
                    {s.icon}
                  </span>
                  <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500">Step {i + 1}</span>
                </div>
                <h3 className="text-lg font-bold text-slate-900">{s.title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{s.body}</p>
              </li>
            ))}
          </ol>
        </div>

        <div id="our-work" className="space-y-5 scroll-mt-24">
          <div className="space-y-2">
            <h2 className="font-heading text-2xl sm:text-3xl font-extrabold text-slate-900">Our work</h2>
            <p className="text-sm text-slate-600 leading-relaxed max-w-2xl">
              Photos our technicians took on recent jobs, each done where the car was parked.
            </p>
          </div>
          <WorkPhotoGallery wideWidthPx={185} />
        </div>

        <div className="grid lg:grid-cols-2 gap-4">
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6 sm:p-7 space-y-4">
            <h2 className="font-heading text-2xl font-extrabold text-slate-900">Straight pricing</h2>
            <dl className="divide-y divide-slate-200">
              {prices.map((p) => (
                <div key={p.label} className="flex items-baseline justify-between gap-4 py-2.5">
                  <dt className="text-sm text-slate-700">{p.label}</dt>
                  <dd className="text-base font-bold text-slate-900 tabular-nums">{p.value}</dd>
                </div>
              ))}
            </dl>
            <ul className="space-y-2 text-xs text-slate-600 leading-relaxed">
              <li>
                <strong className="text-slate-800">Pay over time:</strong> Affirm, Klarna and other pay-later plans
                on qualifying repairs, subject to lender approval — ask your tech when you pay.
              </li>
              <li>{PARTS_PICKUP_NOTE}</li>
              <li>{CUSTOMER_PARTS_NOTE}</li>
              <li>{AFTER_HOURS_NOTE}</li>
              <li>{WEATHER_FEE_NOTE}</li>
              <li className="text-emerald-700">{FIRST_RESPONDER_DISCOUNT_NOTE}</li>
            </ul>
          </div>

          <div id="warranty" className="scroll-mt-24 rounded-2xl border border-blue-500/25 bg-gradient-to-br from-blue-500/[0.07] to-slate-50 p-6 sm:p-7 space-y-4">
            <div className="flex items-center gap-3">
              <ShieldCheck className="w-6 h-6 text-blue-600" aria-hidden="true" />
              <h2 className="font-heading text-2xl font-extrabold text-slate-900">Our warranty</h2>
            </div>
            <p className="text-sm text-slate-700 leading-relaxed">
              Parts and labor we supply are covered for <strong className="text-slate-900">12 months or 12,000 miles</strong>,
              whichever comes first. If something we fixed goes wrong, call us and we come back out.
            </p>
            <p className="text-xs text-slate-600 leading-relaxed">
              Parts you supply yourself aren’t covered. Full details are in our{' '}
              <SiteLink to="refunds" className="text-blue-600 hover:underline">
                refund &amp; warranty policy
              </SiteLink>
              .
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6 sm:p-8 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="space-y-2">
            <h2 className="font-heading text-2xl font-extrabold text-slate-900">Where and when</h2>
            <p className="text-sm text-slate-600 leading-relaxed max-w-xl">
              Every day, {BUSINESS_HOURS.label}, anywhere within {radius} miles of {LOCAL_HUB.city} — Northlake,
              Argyle, Denton, Keller, Haslet, Roanoke and more.{' '}
              <SiteLink to="coverage" className="text-blue-600 hover:underline">
                See the full service area
              </SiteLink>
              .
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 shrink-0">
            <button
              type="button"
              onClick={onOpenBooking}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-bold"
            >
              Book now <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
            <a
              href={SITE_PHONE_TEL}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl border border-slate-200 text-slate-800 hover:border-blue-500/50 text-sm font-bold"
            >
              <Phone className="w-4 h-4" aria-hidden="true" /> {SITE_PHONE_DISPLAY}
            </a>
          </div>
        </div>

        <p className="text-center text-xs text-slate-500">
          Technician looking for work?{' '}
          <button type="button" onClick={onOpenRecruitment} className="text-slate-700 hover:text-blue-600 underline-offset-2 hover:underline">
            Join the team
          </button>
          {' · '}
          Garage or fleet owner?{' '}
          <button type="button" onClick={onOpenPartnerApply} className="text-slate-700 hover:text-blue-600 underline-offset-2 hover:underline">
            Partner with us
          </button>
        </p>
      </div>
    </section>
  );
};
