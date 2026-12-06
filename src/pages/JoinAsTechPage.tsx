import React from 'react';
import { FORM_1099_NEC_THRESHOLD_DOLLARS } from '../content/taxForms';
import { LOCAL_HUB } from '../site/localSeo';
import {
  ArrowRight,
  Award,
  Building2,
  CheckCircle2,
  ClipboardList,
  DollarSign,
  Layers,
  MapPin,
  ShieldCheck,
  Truck,
  User,
  UserPlus,
  Wrench,
} from 'lucide-react';
import { TechRecruitmentSection } from '../components/TechRecruitmentSection';
import { SiteLink } from '../site/SiteLink';
import {
  TECH_INSURANCE_RECOMMENDATION,
  TECH_LIABILITY_SUMMARY,
  TECH_WORKERS_COMP_NOTICE,
} from '../content/contractorLiability';

type Props = {
  onOpenRecruitment: () => void;
  onOpenPartnerApply: () => void;
};

const STEPS = [
  {
    n: '01',
    title: 'Apply online',
    body: 'Tell us your trades, tools, experience, pay preference, and whether you want multi-job or standalone dispatch.',
  },
  {
    n: '02',
    title: 'Quick review & tool check',
    body: 'We review your application, confirm you meet the basics, and may schedule a short tool audit / ride-along.',
  },
  {
    n: '03',
    title: 'Get set up with dispatch',
    body: 'Once approved, we go over the contractor agreement and your W-9 with you, and you are ready for jobs. Customers pay you in person at the vehicle.',
  },
  {
    n: '04',
    title: 'Take jobs & get paid',
    body: 'Dispatch calls you with jobs that match your specialties. Take one, do the work and report it back to dispatch — we handle customers, scheduling and receipts.',
  },
];

const REQUIREMENTS = [
  {
    title: 'Experience',
    items: [
      'Typically 2+ years professional experience in your trade (shop, mobile, or dealership)',
      'Comfortable working independently at customer locations or partner shops',
      'Able to diagnose, quote clearly, and finish work safely the first visit when possible',
      'ASE certs are a plus (not always required for every trade — list what you hold)',
    ],
  },
  {
    title: 'Tools & equipment',
    items: [
      'Your own hand tools and power tools for your specialty',
      'Mechanical techs: OBD scanner, jack/stands, impacts, torque wrenches, fluid catch, etc.',
      'Trade-specific kits for audio, tint, wrap, detailing, glass, tires, body, or performance',
      'Reliable way to carry tools to the job (truck, van, or utility rig preferred)',
    ],
  },
  {
    title: 'Vehicle & coverage',
    items: [
      'Valid driver’s license and reliable transportation for jobs around Justin and north Fort Worth',
      'Ability to work from a home base zip we can dispatch near (Justin hub: 76247)',
      'Willingness to text customers when you’re on the way and keep status updated',
    ],
  },
  {
    title: 'Business basics',
    items: [
      'Able to work as an independent contractor (1099) on our platform',
      'Adaptivity is not liable for accidents or damage you cause on a job — you are',
      'You are responsible for your own injury / medical insurance (Texas 1099 — no Adaptivity workers’ comp claim)',
      'Insurance for tools / liability is strongly recommended (not required to join)',
      'Customers are told before booking that the working tech is responsible for damage they cause',
            'IRS Form W-9 / tax ID (SSN or EIN) given to dispatch before your first claimed job',
      `Form 1099-NEC: if Adaptivity pays you $${FORM_1099_NEC_THRESHOLD_DOLLARS.toLocaleString('en-US')} or more in a calendar year, Adaptivity files with the IRS and sends you a copy by Jan 31`,
      'Professional communication with customers — you’re the face of Adaptivity on site',
      'No side deals with Adaptivity customers — every job is reported to dispatch, whether they pay by card, cash or Zelle',
    ],
  },
];
const APPLY_NEEDS = [
  'Full name, mobile phone, and email',
  'Home / service-base ZIP code',
  'Years of experience + trade specialties (select all that apply)',
  'Whether you own a truck / van / utility rig',
  'Tool inventory checklist for your trade',
  'ASE certs (if any)',
  'Pay preference: 70/30 revenue share (flat hourly coming soon)',
  'Work style: Multi-job or Standalone (changeable later in Settings)',
  'W-9 tax ID (given to dispatch before first job)',
];

const TRADES = [
  'Mechanical / ASE',
  'Tires & wheels',
  'Auto glass',
  'Body work',
  'Mobile detailing',
  'Mods / accessories',
  'Car audio',
  'Window tint',
  'Wrap / PPF',
  'Performance',
];

export const JoinAsTechPage: React.FC<Props> = ({ onOpenRecruitment, onOpenPartnerApply }) => {
  return (
    <div className="bg-white">
      {/* Hero */}
      <section className="pt-14 pb-12 border-b border-slate-200 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-[420px] h-[420px] bg-emerald-500/10 blur-[120px] rounded-full pointer-events-none" />
        <div className="container mx-auto px-4 relative z-10 max-w-4xl text-center space-y-5">
          <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-700 bg-emerald-500/10 border border-emerald-500/30 px-3.5 py-1.5 rounded-full">
            <UserPlus className="w-3.5 h-3.5" />
            Join Adaptivity as a tech
          </span>
          <h1 className="font-heading text-3xl sm:text-4xl lg:text-5xl font-black text-slate-900 leading-tight">
            Bring your skill.{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 via-amber-400 to-orange-500">
              We bring the customers.
            </span>
          </h1>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl mx-auto">
            Adaptivity is a mobile repair network working a {LOCAL_HUB.radiusMiles}-mile radius out of Justin, TX. Independent techs claim jobs by trade,
            keep 70% of labor billed (30% to Adaptivity), collected from the customer in person at the vehicle.
            Start as a normal tech; as you complete jobs and grow your own shop or business, you can advance
            into a partnered host with us. Already own a shop or garage? You can partner as a host sooner.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={onOpenRecruitment}
              className="w-full sm:w-auto px-7 py-3.5 rounded-xl bg-gradient-to-r from-orange-500 to-amber-600 text-white font-bold text-sm inline-flex items-center justify-center gap-2 shadow-lg shadow-orange-500/20"
            >
              Start tech application
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onOpenPartnerApply}
              className="w-full sm:w-auto px-6 py-3.5 rounded-xl border border-sky-500/40 text-sky-700 font-bold text-sm hover:bg-sky-500/10 inline-flex items-center justify-center gap-2"
            >
              <Building2 className="w-4 h-4" />
              Partner your business
            </button>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="py-16 border-b border-slate-200">
        <div className="container mx-auto px-4 max-w-5xl space-y-8">
          <div className="text-center space-y-2 max-w-2xl mx-auto">
            <h2 className="font-heading text-2xl sm:text-3xl font-black text-slate-900">How it works</h2>
            <p className="text-sm text-slate-600">
              From application to first payout — simple, transparent, and built for independent techs.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {STEPS.map((step) => (
              <article
                key={step.n}
                className="rounded-2xl border border-slate-200 bg-slate-50 p-5 sm:p-6 text-left space-y-2"
              >
                <span className="text-xs font-black text-orange-600 font-mono">{step.n}</span>
                <h3 className="font-heading text-lg font-extrabold text-slate-900">{step.title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{step.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Experience & requirements */}
      <section className="py-16 border-b border-slate-200 bg-slate-100">
        <div className="container mx-auto px-4 max-w-5xl space-y-8">
          <div className="text-center space-y-2 max-w-2xl mx-auto">
            <h2 className="font-heading text-2xl sm:text-3xl font-black text-slate-900">
              What’s required to become a tech
            </h2>
            <p className="text-sm text-slate-600">
              We’re looking for skilled, reliable tradespeople who already have the experience and tools to
              do the job right — we supply the demand, dispatch, and payments.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {REQUIREMENTS.map((block) => (
              <article
                key={block.title}
                className="rounded-2xl border border-slate-200 bg-slate-50 p-5 sm:p-6 space-y-3 text-left"
              >
                <h3 className="font-heading text-lg font-extrabold text-slate-900 flex items-center gap-2">
                  {block.title === 'Experience' && <Award className="w-5 h-5 text-amber-700" />}
                  {block.title === 'Tools & equipment' && <Wrench className="w-5 h-5 text-orange-600" />}
                  {block.title === 'Vehicle & coverage' && <Truck className="w-5 h-5 text-sky-700" />}
                  {block.title === 'Business basics' && <ShieldCheck className="w-5 h-5 text-emerald-700" />}
                  {block.title}
                </h3>
                <ul className="space-y-2">
                  {block.items.map((item) => (
                    <li key={item} className="flex items-start gap-2 text-sm text-slate-700">
                      <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
          <div className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-5 sm:p-6 space-y-2 text-left">
            <h3 className="font-heading text-lg font-extrabold text-amber-700 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5" />
              Liability &amp; insurance (read before you apply)
            </h3>
            <p className="text-sm text-slate-700 leading-relaxed">{TECH_LIABILITY_SUMMARY}</p>
            <p className="text-sm text-slate-600 leading-relaxed">{TECH_INSURANCE_RECOMMENDATION}</p>
            <p className="text-sm text-slate-600 leading-relaxed">{TECH_WORKERS_COMP_NOTICE}</p>
          </div>
        </div>
      </section>

      {/* What you need to apply */}
      <section className="py-16 border-b border-slate-200">
        <div className="container mx-auto px-4 max-w-5xl">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 space-y-3">
              <div className="inline-flex items-center gap-2 text-xs font-bold text-orange-700 bg-orange-500/10 border border-orange-500/30 px-3 py-1.5 rounded-full">
                <ClipboardList className="w-3.5 h-3.5" />
                Application checklist
              </div>
              <h2 className="font-heading text-2xl sm:text-3xl font-black text-slate-900">
                What you need to apply
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                The form takes a few minutes. Have this ready so we can review you quickly and get you on the
                board.
              </p>
              <button
                type="button"
                onClick={onOpenRecruitment}
                className="mt-2 px-5 py-3 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-sm font-bold inline-flex items-center gap-2"
              >
                Open application
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
            <ul className="lg:col-span-7 rounded-2xl border border-slate-200 bg-slate-50 p-5 sm:p-6 space-y-3">
              {APPLY_NEEDS.map((item) => (
                <li key={item} className="flex items-start gap-2.5 text-sm text-slate-700">
                  <CheckCircle2 className="w-4 h-4 text-orange-600 shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Work style + pay */}
      <section className="py-16 border-b border-slate-200 bg-slate-100">
        <div className="container mx-auto px-4 max-w-5xl space-y-8">
          <div className="text-center space-y-2">
            <h2 className="font-heading text-2xl sm:text-3xl font-black text-slate-900">
              How you work & how you get paid
            </h2>
            <p className="text-sm text-slate-600 max-w-2xl mx-auto">
              Choose multi-job or standalone when you apply — switch anytime later in Settings.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <article className="rounded-2xl border border-emerald-500/30 bg-emerald-50 p-5 sm:p-6 space-y-2 text-left">
              <div className="flex items-center gap-2 text-emerald-700 font-bold">
                <Layers className="w-5 h-5" />
                Multi-job
              </div>
              <p className="text-sm text-slate-700 leading-relaxed">
                Claim several active dispatches. Best if you want volume and can juggle routing across the radius.
              </p>
            </article>
            <article className="rounded-2xl border border-sky-500/30 bg-sky-50 p-5 sm:p-6 space-y-2 text-left">
              <div className="flex items-center gap-2 text-sky-700 font-bold">
                <User className="w-5 h-5" />
                Standalone (single)
              </div>
              <p className="text-sm text-slate-700 leading-relaxed">
                One active job at a time. Finish or release before claiming the next — change this anytime.
              </p>
            </article>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 space-y-2">
              <DollarSign className="w-5 h-5 text-emerald-700" />
              <h3 className="font-bold text-slate-900">70% labor + 100% tips</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Revenue-share techs keep 70% of labor billed (30% to Adaptivity). Tips go fully to you. You take payment on site and report it to dispatch.
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 space-y-2 relative overflow-hidden">
              <span className="absolute top-3 right-3 text-[9px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-orange-500/20 text-orange-700 border border-orange-500/40">
                Coming soon
              </span>
              <ShieldCheck className="w-5 h-5 text-orange-600" />
              <h3 className="font-bold text-slate-900">Flat hourly</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Guaranteed hourly base + 100% tips is on the roadmap. New techs start on 70/30 revenue share today.
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 space-y-2">
              <MapPin className="w-5 h-5 text-amber-700" />
              <h3 className="font-bold text-slate-900">Paid at the vehicle</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                The customer pays at the vehicle when the job is done: card or tap on Square, cash, or Zelle. No payout account to set up.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Trades */}
      <section className="py-16 border-b border-slate-200">
        <div className="container mx-auto px-4 max-w-5xl space-y-6 text-center">
          <h2 className="font-heading text-2xl sm:text-3xl font-black text-slate-900">Trades we hire</h2>
          <p className="text-sm text-slate-600 max-w-2xl mx-auto">
            If it involves cars, we want you. Jobs are matched to the specialties you save in Settings.
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            {TRADES.map((t) => (
              <span
                key={t}
                className="px-3 py-1.5 rounded-full text-xs font-semibold border border-slate-200 bg-slate-900/[0.03] text-slate-800"
              >
                {t}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Partner business path */}
      <section className="py-16 border-b border-slate-200 bg-slate-100">
        <div className="container mx-auto px-4 max-w-5xl">
          <div className="rounded-3xl border border-sky-500/30 bg-gradient-to-br from-sky-950/40 via-slate-50 to-white p-6 sm:p-8 overflow-hidden relative">
            <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-7 space-y-4 text-left">
                <div className="inline-flex items-center gap-2 text-xs font-bold text-sky-700 bg-sky-500/10 border border-sky-500/30 px-3 py-1.5 rounded-full">
                  <Building2 className="w-3.5 h-3.5" />
                  Partnered business option
                </div>
                <h2 className="font-heading text-2xl sm:text-3xl font-black text-slate-900 leading-tight">
                  Own a shop, bay, or garage? Partner with us.
                </h2>
                <p className="text-sm text-slate-700 leading-relaxed">
                  You don’t have to be a solo mobile tech. Local businesses — independent shops, people with
                  garage space, or lift-equipped spaces — can join as <strong className="text-slate-900">partner
                  host locations</strong>. We send booked customers for drop-off and heavier work; you provide
                  the space (and optionally your own techs). Booking, scheduling, tracking, and settlement stay
                  on Adaptivity.
                </p>
                <ul className="space-y-2 text-sm text-slate-700">
                  {[
                    'Get more clients without carrying the whole marketing funnel alone',
                    'Listed as an approved drop-off / host location on our network',
                    'Keep running your business — we route demand to you',
                    'Techs can work mobile, at our Justin hub, or at partner locations',
                    'Solo techs can level up to partner status after strong completed-job history and building out their own shop / business',
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-sky-700 shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="lg:col-span-5 space-y-3">
                <div className="rounded-2xl border border-slate-200 bg-white/80 p-5 space-y-3 text-left">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Two paths — and a ladder</p>
                  <p className="text-sm text-slate-700">
                    <strong className="text-slate-900">Tech:</strong> claim jobs, bring tools, get paid per job.
                  </p>
                  <p className="text-sm text-slate-700">
                    <strong className="text-slate-900">Partner business:</strong> host space / shop, receive
                    booked clients through Adaptivity.
                  </p>
                  <p className="text-sm text-slate-700 leading-relaxed border-t border-slate-200 pt-3">
                    <strong className="text-slate-900">Start as a tech → grow into a partner.</strong> A normal
                    tech can become a partnered business with us in the future based on completed jobs,
                    reliability on the platform, and advancement in your own shop or business — when you’re
                    ready to host space or scale beyond solo dispatch.
                  </p>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    Apply as a tech today. When your volume and setup are ready, we’ll invite you (or you can
                    apply) to join as a host partner — no need to choose both on day one.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onOpenPartnerApply}
                  className="w-full py-3.5 rounded-xl bg-sky-500 hover:bg-sky-600 text-white font-bold text-sm inline-flex items-center justify-center gap-2"
                >
                  Apply to partner your business
                  <ArrowRight className="w-4 h-4" />
                </button>
                <SiteLink
                  to="partners"
                  className="block w-full py-3 rounded-xl border border-slate-200 text-slate-800 text-sm font-bold text-center hover:bg-slate-900/[0.03]"
                >
                  See partner locations
                </SiteLink>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Existing recruitment CTA band */}
      <TechRecruitmentSection onOpenRecruitment={onOpenRecruitment} />
    </div>
  );
};
