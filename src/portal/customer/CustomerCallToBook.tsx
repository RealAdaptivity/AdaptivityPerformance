import React, { useEffect, useState } from 'react';
import { BUSINESS_HOURS, SITE_PHONE_DISPLAY, SITE_PHONE_E164, SITE_PHONE_TEL } from '../../site/seo';
import { DIAGNOSTIC_VISIT_TOTAL_DOLLARS, TRAVEL_FEE_DOLLARS } from '../../services/serviceCatalog';
import { CUSTOMER_TECH_LIABILITY_NOTICE } from '../../content/contractorLiability';
import { fetchGarageVehicles, vehicleLabel } from './garageStorage';
import type { RebookPrefill } from './CustomerHistoryTab';

type Props = {
  customerId: string;
  /** A garage vehicle the customer pressed "book" on. */
  vehicleId?: string;
  /** A past job the customer is booking again. */
  prefill?: RebookPrefill;
};

/**
 * The portal's Book tab. Visits are booked by phone, not online, so this puts
 * the number in front of the customer, along with the vehicle or past job they
 * came from, so they know what to mention on the call.
 */
export const CustomerCallToBook: React.FC<Props> = ({ customerId, vehicleId, prefill }) => {
  const [garageVehicle, setGarageVehicle] = useState<string | null>(null);

  useEffect(() => {
    if (!vehicleId) {
      setGarageVehicle(null);
      return;
    }
    let cancelled = false;
    void fetchGarageVehicles(customerId)
      .then((list) => {
        if (cancelled) return;
        const hit = list.find((v) => v.id === vehicleId);
        setGarageVehicle(hit ? vehicleLabel(hit) : null);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [customerId, vehicleId]);

  const vehicle = garageVehicle ?? prefill?.vehicleDescription ?? null;
  const services = prefill?.services?.filter(Boolean) ?? [];

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-white/10 bg-[#12141c] p-5 text-center space-y-3">
        <h2 className="text-lg font-bold text-white">Call to book</h2>
        <p className="text-xs text-slate-400 leading-relaxed">
          We book every visit by phone. Tell us the vehicle, where it is and what it&rsquo;s doing, and
          we&rsquo;ll set a time.
        </p>
        <a
          href={SITE_PHONE_TEL}
          className="flex min-h-[52px] w-full items-center justify-center rounded-xl bg-blue-500 px-4 text-xl font-bold text-white hover:bg-blue-600"
        >
          {SITE_PHONE_DISPLAY}
        </a>
        <p className="text-[11px] text-slate-500">Open {BUSINESS_HOURS.label}, every day.</p>
        <a
          href={`sms:${SITE_PHONE_E164}`}
          className="inline-flex min-h-[40px] items-center text-xs font-semibold text-slate-300 hover:text-white"
        >
          Or text us a photo
        </a>
      </div>

      {(vehicle || services.length > 0) && (
        <div className="rounded-xl border border-white/10 bg-[#0b0c10] px-4 py-3 space-y-1">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Mention on the call</p>
          {vehicle && <p className="text-sm text-slate-200">{vehicle}</p>}
          {services.length > 0 && <p className="text-xs text-slate-400">{services.join(' · ')}</p>}
        </div>
      )}

      <div className="rounded-xl border border-blue-500/30 bg-blue-500/5 px-3 py-2.5 space-y-2">
        <p className="text-[11px] text-blue-200/95 leading-relaxed">
          <strong>How quoting works:</strong> most visits start with a{' '}
          <strong>${DIAGNOSTIC_VISIT_TOTAL_DOLLARS} diagnostic visit (includes the ${TRAVEL_FEE_DOLLARS} service fee), paid in person</strong>. Your tech inspects on site,
          agrees labor + parts pricing with you, then takes payment in person when the work is done.
        </p>
        <p className="text-[11px] text-slate-400 leading-relaxed">{CUSTOMER_TECH_LIABILITY_NOTICE}</p>
      </div>
    </div>
  );
};
