import {
  ShieldCheck,
  RefreshCw,
  Clock,
  CreditCard,
  AlertCircle,
  CheckCircle2,
  FileText,
  PhoneCall,
  Mail,
  HelpCircle,
  Shield,
  RotateCcw,
} from 'lucide-react';
import { DIAGNOSTIC_VISIT_TOTAL_DOLLARS } from '../services/serviceCatalog';
import { BUSINESS_HOURS, SITE_PHONE_DISPLAY, SITE_PHONE_TEL } from '../site/seo';
import { SiteLink } from '../site/SiteLink';
import { LEGAL_ENTITY_ADDRESS, LEGAL_ENTITY_NAME } from '../content/businessIdentity';

export const RefundPolicyPage: React.FC = () => {
  return (
    <div className="py-16 bg-white text-slate-700 min-h-screen">
      <div className="container mx-auto px-4 max-w-4xl space-y-12">
        {/* Page Header */}
        <div className="text-center space-y-3 border-b border-slate-200 pb-8">
          <div className="inline-flex items-center space-x-2 bg-blue-500/10 border border-blue-500/30 text-blue-600 px-3.5 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider">
            <RefreshCw className="w-4 h-4" />
            <span>Customer Protection & Fair Billing Guarantee</span>
          </div>
          <h1 className="font-heading text-3xl sm:text-4xl font-extrabold text-slate-900">
            Refund & Cancellation Policy
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl mx-auto">
            {LEGAL_ENTITY_NAME} • Effective Date: January 1, 2026 • Clear, transparent terms
            for the mobile diagnostic, completed repair warranties, parts returns, and in-person payment refunds.
          </p>
        </div>

        {/* Quick Summary Highlights */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-slate-100 p-5 rounded-2xl border border-slate-200 space-y-2">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-700 flex items-center justify-center font-bold">
              <Clock className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-slate-900 text-base">Free Cancellation, Any Time</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Nothing is charged when you book, so there is nothing to refund. Cancel or reschedule whenever you need to, at no charge.
            </p>
          </div>

          <div className="bg-slate-100 p-5 rounded-2xl border border-slate-200 space-y-2">
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-600 flex items-center justify-center font-bold">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-slate-900 text-base">12-Mo / 12k-Mi Warranty</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              All qualifying parts and labor are backed by our 12-Month / 12,000-Mile Nationwide Peace-of-Mind Warranty.
            </p>
          </div>

          <div className="bg-slate-100 p-5 rounded-2xl border border-slate-200 space-y-2">
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-700 flex items-center justify-center font-bold">
              <RotateCcw className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-slate-900 text-base">Fast 5–10 Day Processing</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Approved refunds are issued through Square back to the card you paid your technician with, typically within 5–10 business days.
            </p>
          </div>
        </div>

        {/* SECTION 1: The diagnostic visit, paid in person */}
        <section className="bg-slate-100 p-6 sm:p-8 rounded-3xl border border-slate-200 space-y-6">
          <div className="flex items-center space-x-3 text-blue-600 border-b border-slate-200 pb-4">
            <CreditCard className="w-6 h-6 text-blue-500" />
            <h2 className="font-heading text-xl font-extrabold text-slate-900">
              1. The ${DIAGNOSTIC_VISIT_TOTAL_DOLLARS}.00 Diagnostic Visit
            </h2>
          </div>

          <p className="text-xs text-slate-700 leading-relaxed">
            Booking a mobile repair or on-site diagnosis costs nothing and takes no card. The <strong>${DIAGNOSTIC_VISIT_TOTAL_DOLLARS}.00</strong> diagnostic
            is paid to your technician in person at the visit. It covers the diagnosis and is <em>not</em> applied toward any repair you approve.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-500/30 space-y-2">
              <div className="font-bold text-emerald-700 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" /> No Charge At All
              </div>
              <ul className="space-y-1.5 text-slate-700 list-disc list-inside">
                <li><strong>Cancellation:</strong> Cancel at any time before your arrival window, at no charge.</li>
                <li><strong>Rescheduling:</strong> Move your appointment whenever you need to, at no charge.</li>
                <li><strong>Technician Unavailability:</strong> If weather, emergency, or dispatch delays prevent us from serving you.</li>
              </ul>
            </div>

            <div className="p-4 rounded-xl bg-sky-50 border border-sky-500/30 space-y-2">
              <div className="font-bold text-sky-700 flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4" /> If We Miss Each Other
              </div>
              <ul className="space-y-1.5 text-slate-700 list-disc list-inside">
                <li><strong>No cancellation fee:</strong> We take no card when you book, so a late cancellation costs you nothing.</li>
                <li><strong>No-Show on Site:</strong> If the vehicle or customer is unreachable for 15+ minutes after your technician arrives, we will ask you to rebook. There is no charge.</li>
              </ul>
            </div>
          </div>
        </section>

        {/* SECTION 2: Completed Service Labor & Quotes */}
        <section className="bg-slate-100 p-6 sm:p-8 rounded-3xl border border-slate-200 space-y-6">
          <div className="flex items-center space-x-3 text-blue-600 border-b border-slate-200 pb-4">
            <Shield className="w-6 h-6 text-blue-500" />
            <h2 className="font-heading text-xl font-extrabold text-slate-900">
              2. Completed Repairs & Labor Satisfaction Guarantee
            </h2>
          </div>

          <p className="text-xs text-slate-700 leading-relaxed">
            Prior to performing any repair beyond the initial diagnostic, your assigned technician provides an itemized digital quote for parts and labor. 
            Work only begins once you explicitly approve the quote.
          </p>

          <div className="space-y-3 text-xs">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
              <h4 className="font-bold text-slate-900 text-sm">Labor Guarantee & Re-Inspection</h4>
              <p className="text-slate-700 leading-relaxed">
                If an issue directly related to the specific repair performed by Adaptivity Performance persists within 30 days of service, we will dispatch a certified technician to re-inspect and correct the issue at no additional labor cost. If we are unable to rectify a verifiable workmanship defect, a full or partial refund of the labor fee will be issued.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
              <h4 className="font-bold text-slate-900 text-sm">Customer-Supplied Parts Disclaimer</h4>
              <p className="text-slate-700 leading-relaxed">
                While we install customer-supplied parts upon request (a customer-supplied parts fee applies, quoted before work starts), our warranty and refund policy applies strictly to our installation labor. We cannot warrant, return, or refund parts purchased independently by the customer from third-party vendors.
              </p>
            </div>
          </div>
        </section>

        {/* SECTION 3: Replacement Parts & Core Returns */}
        <section className="bg-slate-100 p-6 sm:p-8 rounded-3xl border border-slate-200 space-y-6">
          <div className="flex items-center space-x-3 text-blue-600 border-b border-slate-200 pb-4">
            <FileText className="w-6 h-6 text-blue-500" />
            <h2 className="font-heading text-xl font-extrabold text-slate-900">
              3. Replacement Parts & Core Deposits
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <h4 className="font-bold text-slate-900 text-sm">OEM & Aftermarket Parts Returns</h4>
              <p className="text-slate-700 leading-relaxed">
                Uninstalled parts sourced by Adaptivity Performance may be returned within 14 days subject to manufacturer restocking terms. Installed electrical components (sensors, control modules, relays) are non-returnable once connected to a vehicle.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <h4 className="font-bold text-slate-900 text-sm">Core Deposit Refunds</h4>
              <p className="text-slate-700 leading-relaxed">
                Core charges (such as alternators, starters, brake calipers, and batteries) will be refunded 100% upon receipt of the undamaged, rebuildable used core within 14 calendar days of job completion.
              </p>
            </div>
          </div>
        </section>

        {/* SECTION 4: Buy Now Pay Later (BNPL) & Payment Links */}
        <section className="bg-slate-100 p-6 sm:p-8 rounded-3xl border border-slate-200 space-y-4">
          <div className="flex items-center space-x-3 text-blue-600 border-b border-slate-200 pb-4">
            <CreditCard className="w-6 h-6 text-blue-500" />
            <h2 className="font-heading text-xl font-extrabold text-slate-900">
              4. Payment Links & Buy Now Pay Later (BNPL) Financing
            </h2>
          </div>

          <p className="text-xs text-slate-700 leading-relaxed">
            Payment is taken in person by your technician, so an approved refund is returned to the same card, tap or chip you paid with, through the in-person card reader.
          </p>

          <p className="text-xs text-slate-600 leading-relaxed">
            The financing provider will automatically adjust your remaining balance or issue a credit to your payment card in accordance with their consumer financing agreement.
          </p>
        </section>

        {/* SECTION 5: How to Request a Refund */}
        <section className="bg-gradient-to-r from-blue-500/10 via-amber-500/5 to-slate-50 p-6 sm:p-8 rounded-3xl border border-blue-500/30 space-y-6">
          <div className="flex items-center space-x-3 text-blue-600 border-b border-blue-500/20 pb-4">
            <HelpCircle className="w-6 h-6 text-blue-600" />
            <h2 className="font-heading text-xl font-extrabold text-slate-900">
              5. How to Request a Refund or Reschedule
            </h2>
          </div>

          <p className="text-xs text-slate-700 leading-relaxed">
            To cancel an upcoming appointment, request a refund on an existing booking, or submit a warranty inspection claim, please contact our dispatch team with your <strong>Booking Reference Code</strong> (e.g. <code>#AP-1234</code>):
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-xs">
            <a
              href={SITE_PHONE_TEL}
              className="p-4 rounded-xl bg-slate-900/5 border border-slate-200 hover:border-blue-500/50 transition flex flex-col items-center text-center space-y-2 group"
            >
              <PhoneCall className="w-5 h-5 text-blue-600 group-hover:scale-110 transition-transform" />
              <div>
                <strong className="text-slate-900 block">Call / Text Dispatch</strong>
                <span className="text-slate-600">{SITE_PHONE_DISPLAY}</span>
              </div>
            </a>

            <a
              href="mailto:owner@adaptivityperformance.com"
              className="p-4 rounded-xl bg-slate-900/5 border border-slate-200 hover:border-blue-500/50 transition flex flex-col items-center text-center space-y-2 group"
            >
              <Mail className="w-5 h-5 text-blue-600 group-hover:scale-110 transition-transform" />
              <div>
                <strong className="text-slate-900 block">Email Billing Support</strong>
                <span className="text-slate-600">owner@adaptivityperformance.com</span>
              </div>
            </a>

            <div className="p-4 rounded-xl bg-slate-900/5 border border-slate-200 flex flex-col items-center text-center space-y-2">
              <Clock className="w-5 h-5 text-emerald-700" />
              <div>
                <strong className="text-slate-900 block">Operating Hours</strong>
                <span className="text-slate-600">Every day {BUSINESS_HOURS.label} CT</span>
              </div>
            </div>
          </div>

          <div className="text-[11px] text-slate-500 pt-2 border-t border-slate-200">
            <strong>Corporate Address:</strong> {LEGAL_ENTITY_NAME}, {LEGAL_ENTITY_ADDRESS}. Registered in the State of Texas.
          </div>
        </section>

        {/* Footer Navigation Back Links */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-6 border-t border-slate-200 text-xs">
          <SiteLink to="terms" className="text-slate-600 hover:text-slate-900 flex items-center gap-1">
            ← Terms of Service
          </SiteLink>
          <SiteLink to="privacy" className="text-slate-600 hover:text-slate-900 flex items-center gap-1">
            Privacy Policy →
          </SiteLink>
        </div>
      </div>
    </div>
  );
};
