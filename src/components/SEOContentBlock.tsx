import React, { useEffect, useState } from 'react';
import { LABOR_RATE_LABEL } from '../services/laborRate';
import { DIESEL_LABOR_RATE_PER_HOUR_DOLLARS, EUROPEAN_LABOR_RATE_PER_HOUR_DOLLARS } from '../services/vehicleLaborRate';
import { ChevronDown, MapPin, CheckCircle2 } from 'lucide-react';
import { SITE_FAQS, SITE_PHONE_DISPLAY } from '../site/seo';

const FAQ_JSON_LD_ID = 'adaptivity-faq-jsonld';

export const SEOContentBlock: React.FC = () => {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  useEffect(() => {
    const existing = document.getElementById(FAQ_JSON_LD_ID);
    if (existing) existing.remove();

    const script = document.createElement('script');
    script.id = FAQ_JSON_LD_ID;
    script.type = 'application/ld+json';
    script.text = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: SITE_FAQS.map((faq) => ({
        '@type': 'Question',
        name: faq.q,
        acceptedAnswer: {
          '@type': 'Answer',
          text: faq.a,
        },
      })),
    });
    document.head.appendChild(script);

    return () => {
      document.getElementById(FAQ_JSON_LD_ID)?.remove();
    };
  }, []);

  return (
    <section className="py-20 bg-white border-t border-slate-200 relative">
      <div className="container mx-auto px-4 max-w-5xl">
        <div className="bg-slate-50 p-8 rounded-3xl border border-slate-200 mb-16 space-y-6">
          <div className="flex items-center space-x-2 text-xs font-bold uppercase tracking-wider text-orange-600 bg-orange-500/10 px-3 py-1 rounded-full border border-orange-500/20 w-fit">
            <MapPin className="w-3.5 h-3.5" />
            <span>Mobile Performance Tuning &amp; Auto Repair in Justin &amp; Northlake, TX</span>
          </div>

          <h2 className="font-heading text-2xl sm:text-3xl font-extrabold text-slate-900">
            Justin & Northlake’s Premier{' '}
            <span className="text-orange-500">Mobile Mechanic & Performance Hub</span>
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs text-slate-700 leading-relaxed">
            <p>
              Looking for a dependable{' '}
              <strong className="text-slate-900">mobile mechanic in Justin, TX (76247)</strong> or{' '}
              <strong className="text-slate-900">Northlake, TX (76226 / 76262)</strong>? Adaptivity
              Performance brings dealership-grade auto repair directly to your home or workplace.
              Whether you need an urgent brake pad and rotor replacement in Canyon Falls, a full
              synthetic oil change in Harvest, or a starter replacement in Pecan Square, our
              ASE-certified mobile vans are fully equipped for rapid dispatch.
            </p>
            <p>
              Bigger jobs come to you too: truck lift kits, custom exhaust installs, suspension work
              and engine replacements are done on site by the same mobile techs. We charge a{' '}
              <strong className="text-slate-900">{LABOR_RATE_LABEL} labor rate</strong> (${EUROPEAN_LABOR_RATE_PER_HOUR_DOLLARS}/hr on
              European vehicles, ${DIESEL_LABOR_RATE_PER_HOUR_DOLLARS}/hr on diesels) with zero hidden fees and
              back every job with a 12-month warranty. Call{' '}
              <strong className="text-orange-600 font-bold">{SITE_PHONE_DISPLAY}</strong> today.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-slate-200 text-xs text-slate-700 font-semibold">
            <div className="flex items-center space-x-1.5">
              <CheckCircle2 className="w-4 h-4 text-orange-600" /> <span>Justin 76247</span>
            </div>
            <div className="flex items-center space-x-1.5">
              <CheckCircle2 className="w-4 h-4 text-orange-600" /> <span>Northlake 76226</span>
            </div>
            <div className="flex items-center space-x-1.5">
              <CheckCircle2 className="w-4 h-4 text-orange-600" /> <span>Argyle 76227</span>
            </div>
            <div className="flex items-center space-x-1.5">
              <CheckCircle2 className="w-4 h-4 text-orange-600" /> <span>Haslet 76052</span>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <div className="text-center space-y-2 mb-8">
            <h3 className="font-heading text-2xl font-bold text-slate-900">Frequently Asked Questions</h3>
            <p className="text-xs text-slate-600">
              Everything you need to know about our mobile mechanic service in Denton County.
            </p>
          </div>

          <div className="space-y-3">
            {SITE_FAQS.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={faq.q}
                  className="bg-slate-50 rounded-2xl border border-slate-200 overflow-hidden transition-all"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full p-5 text-left flex items-center justify-between font-bold text-sm text-slate-900 hover:text-orange-600 transition-colors"
                  >
                    <span>{faq.q}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-orange-600 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-5 text-xs text-slate-700 leading-relaxed border-t border-slate-200 pt-3">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
