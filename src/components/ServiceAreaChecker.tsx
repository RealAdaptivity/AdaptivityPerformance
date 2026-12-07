import React, { useState } from 'react';
import { MapPin, Search, CheckCircle2, AlertCircle, Clock, Truck, Navigation } from 'lucide-react';
import {
  COVERED_ZIPS,
  SERVICE_HUB,
  SERVICE_RADIUS_MILES,
  lookupServiceZip,
  normalizeZip,
  TRAVEL_FEE_DOLLARS,
} from '../services/serviceArea';
import { WEATHER_FEE_NOTE } from '../services/serviceCatalog';
import { SITE_PHONE_DISPLAY, SITE_PHONE_TEL } from '../site/seo';
interface ServiceAreaCheckerProps {
  onBookMobile: (zip: string) => void;
}

export const ServiceAreaChecker: React.FC<ServiceAreaCheckerProps> = ({ onBookMobile }) => {
  const [zipInput, setZipInput] = useState(SERVICE_HUB.zip);
  const [searchResult, setSearchResult] = useState(() => lookupServiceZip(SERVICE_HUB.zip));
  const [hasSearched, setHasSearched] = useState(true);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanZip = normalizeZip(zipInput) || zipInput.trim();
    setSearchResult(lookupServiceZip(cleanZip));
    setHasSearched(true);
  };

  /* Travel is one flat fee everywhere inside the radius, so every in-area ZIP
     gets the same answer. */
  const travelFeeLabel = `$${TRAVEL_FEE_DOLLARS} flat travel`;

  return (
    <section id="area" className="py-20 bg-slate-100 border-t border-slate-200 relative">
      <div className="container mx-auto px-4 relative z-10">
        <div className="max-w-3xl mx-auto text-center space-y-3 mb-12">
          <div className="inline-flex items-center space-x-2 text-xs font-bold uppercase tracking-wider text-orange-600 bg-orange-500/10 px-3 py-1 rounded-full border border-orange-500/20">
            <Navigation className="w-3.5 h-3.5" />
            <span>Justin, TX · {SERVICE_RADIUS_MILES}-mile mobile radius</span>
          </div>
          <h2 className="font-heading text-3xl sm:text-4xl font-extrabold text-slate-900">
            Every driveway within <span className="text-orange-500">{SERVICE_RADIUS_MILES} miles of Justin</span>
          </h2>
          <p className="text-slate-600 text-sm sm:text-base">
            We dispatch from one hub in Justin and we stay inside a {SERVICE_RADIUS_MILES}-mile ring, because a van
            stuck in cross-metro traffic is a van not fixing your car. Travel is one flat ${TRAVEL_FEE_DOLLARS} to every
            driveway inside that ring — no mileage charge, anywhere we serve.
          </p>
        </div>

        <div className="max-w-4xl mx-auto bg-slate-50 p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-2xl">
          <div className="mb-8">
            <div className="p-4 rounded-2xl bg-white border border-orange-500/30 flex items-center justify-between gap-4">
              <div>
                <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-orange-500/20 text-orange-700">
                  0 – {SERVICE_RADIUS_MILES} MILES
                </span>
                <div className="font-bold text-base text-slate-900 mt-1">One flat travel fee, whole radius</div>
                <div className="text-xs text-slate-600">Justin, Northlake, Argyle, Roanoke, Denton, Haslet, Keller, Fort Worth, Grapevine, Southlake, Lewisville, Decatur, Azle and everywhere between</div>
              </div>
              <span className="text-xl font-extrabold text-orange-600 font-heading shrink-0">${TRAVEL_FEE_DOLLARS}</span>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-slate-600">
              {WEATHER_FEE_NOTE} Members pay no travel or weather fee.
            </p>
          </div>

          <form onSubmit={handleSearch} className="max-w-lg mx-auto mb-8">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2 text-center">
              Enter Your Zip Code
            </label>
            <div className="flex items-center bg-white p-1.5 rounded-2xl border border-slate-200 focus-within:border-orange-500 transition-colors">
              <MapPin className="w-5 h-5 text-orange-500 ml-3 flex-shrink-0" />
              <input
                type="text"
                value={zipInput}
                onChange={(e) => setZipInput(e.target.value)}
                placeholder={`e.g. ${SERVICE_HUB.zip} or 76226`}
                className="w-full bg-transparent px-3 py-2 text-slate-900 placeholder-slate-400 text-base font-semibold focus:outline-none"
                maxLength={5}
              />
              <button
                type="submit"
                className="px-6 py-2.5 bg-gradient-to-r from-orange-500 to-amber-600 hover:from-orange-600 hover:to-amber-700 text-white font-bold text-sm rounded-xl transition-all shadow-md flex items-center space-x-1.5"
              >
                <Search className="w-4 h-4" />
                <span>Check</span>
              </button>
            </div>
          </form>

          <div className="max-w-2xl mx-auto mb-8 text-center">
            <p className="text-[11px] uppercase tracking-wider font-bold text-slate-500 mb-2">
              All {COVERED_ZIPS.length} zips we dispatch to
            </p>
            <div className="flex flex-wrap justify-center gap-1.5">
              {COVERED_ZIPS.map((zip) => (
                <button
                  key={zip}
                  type="button"
                  onClick={() => {
                    setZipInput(zip);
                    setSearchResult(lookupServiceZip(zip));
                    setHasSearched(true);
                  }}
                  className="text-[11px] font-bold px-2.5 py-1 rounded-full border border-slate-200 text-slate-600 hover:border-orange-500/40 hover:text-orange-700 transition-colors"
                >
                  {zip}
                </button>
              ))}
            </div>
          </div>

          {hasSearched && (
            <div className="max-w-2xl mx-auto">
              {searchResult ? (
                <div className="bg-gradient-to-b from-slate-50 to-slate-50 p-6 rounded-2xl border border-emerald-500/40 space-y-4 shadow-xl">
                  <div className="flex items-center justify-between gap-3 flex-wrap">
                    <div className="flex items-center space-x-2 text-emerald-700 font-bold text-sm">
                      <CheckCircle2 className="w-5 h-5" />
                      <span>
                        {`Inside our ${SERVICE_RADIUS_MILES}-mile dispatch radius`}
                      </span>
                    </div>
                    <span className="text-xs bg-orange-500/20 text-orange-600 px-3 py-1 rounded-full border border-orange-500/30 font-bold">
                      {travelFeeLabel}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-left pt-2 border-t border-slate-200">
                    <div>
                      <div className="text-xs text-slate-600">City / Distance from hub</div>
                      <div className="font-heading text-lg font-bold text-slate-900">
                        {searchResult.city} ({searchResult.distanceMiles} mi)
                      </div>
                      <div className="text-xs text-slate-600 mt-0.5">{searchResult.area}</div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-600">Est. Mobile Van ETA</div>
                      <div className="font-heading text-lg font-bold text-orange-600 flex items-center gap-1">
                        <Clock className="w-4 h-4" /> {searchResult.responseTime}
                      </div>
                      <div className="text-xs text-emerald-700 mt-0.5 font-semibold flex items-center gap-1">
                        <Truck className="w-3.5 h-3.5" /> Mobile vans ready
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onBookMobile(searchResult.zip)}
                    className="w-full py-3 bg-gradient-to-r from-orange-500 to-amber-600 hover:from-orange-600 hover:to-amber-700 text-white font-bold text-sm rounded-xl shadow-lg transition-all"
                  >
                    Request Mobile Service in {searchResult.city}
                  </button>
                </div>
              ) : (
                <div className="bg-slate-50 p-6 rounded-2xl border border-amber-500/40 space-y-3 text-center">
                  <AlertCircle className="w-8 h-8 text-amber-700 mx-auto" />
                  <h4 className="font-bold text-slate-900 text-base">
                    Outside our {SERVICE_RADIUS_MILES}-mile radius
                  </h4>
                  <p className="text-xs text-slate-600 max-w-md mx-auto">
                    Zip {zipInput} is more than {SERVICE_RADIUS_MILES} miles from Justin, so we can’t promise a tech
                    the same day. Call us — we’ll tell you honestly whether we can make the trip for your job.
                  </p>
                  <a href={SITE_PHONE_TEL} className="inline-block text-xs font-bold text-orange-600 underline pt-1">
                    Call {SITE_PHONE_DISPLAY} for a custom quote
                  </a>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
