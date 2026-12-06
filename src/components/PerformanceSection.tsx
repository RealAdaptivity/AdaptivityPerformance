import React from 'react';
import { Flame, ArrowRight, CheckCircle2 } from 'lucide-react';

interface PerformanceSectionProps {
  onOpenBooking: () => void;
}

const PERFORMANCE_SERVICES = [
  {
    title: 'Mobile ECU Tuning & Calibration',
    tag: 'Tuning',
    description: 'Custom engine tuning, speedometer recalibration for larger tires, and full computer re-flashing, done at your place.',
    specs: ['Superchips & HP Tuners', 'Tire size gear ratio fixes', 'Live telemetry monitoring'],
    highlightPrice: 'From $250',
  },
  {
    title: 'Truck Lifts & Leveling Kits',
    tag: 'Suspension',
    description: 'Precision 2"-6" lift kits, coilover upgrades, and leveling kits engineered for North Texas trucks.',
    specs: ['Rough Country & Icon Certified', 'Installed in your driveway', 'Alignment planned before install'],
    highlightPrice: 'From $450',
  },
  {
    title: 'High-Flow Exhaust & Intakes',
    tag: 'Performance Bolt-Ons',
    description: 'Cat-back exhaust systems, headers, and cold air intakes for aggressive tone and added horsepower.',
    specs: ['Magnaflow, Borla & MBRP', 'Improved gas mileage & throttle', 'Clean custom fitment'],
    highlightPrice: 'From $320',
  },
  {
    title: 'Heavy Duty Towing & Brake Upgrades',
    tag: 'Brakes & Towing',
    description: 'Slotted/drilled heavy rotors, high-friction pads, and trailer brake controller setups for heavy loads.',
    specs: ['Zero brake fade under load', 'Braided stainless brake lines', 'Ideal for horse & RV trailers'],
    highlightPrice: 'From $390',
  },
];

export const PerformanceSection: React.FC<PerformanceSectionProps> = ({ onOpenBooking }) => {
  return (
    <section id="performance" className="py-20 bg-white relative">
      <div className="container mx-auto px-4 relative z-10">

        {/* Header */}
        <div className="max-w-3xl mx-auto text-center space-y-3 mb-12">
          <div className="inline-flex items-center space-x-2 text-xs font-bold uppercase tracking-wider text-orange-600 bg-orange-500/10 px-3 py-1 rounded-full border border-orange-500/20">
            <Flame className="w-3.5 h-3.5" />
            <span>Mobile Performance Tuning &amp; Installs</span>
          </div>
          <h2 className="font-heading text-3xl sm:text-4xl font-extrabold text-slate-900">
            Performance Tuning <span className="text-orange-500">&amp; Installs</span>
          </h2>
          <p className="text-slate-600 text-sm sm:text-base">
            ECU tunes, cold air intakes, exhaust, lift and leveling kits, and towing upgrades: our technicians tune and install them in your driveway, price the job before they start, and back the labor with our warranty.
          </p>
        </div>

        {/* Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-5xl mx-auto">
          {PERFORMANCE_SERVICES.map((item, index) => (
            <div
              key={index}
              className="bg-gradient-to-b from-slate-50 to-slate-100 p-6 rounded-2xl border border-slate-200 hover:border-orange-500/40 transition-all group shadow-xl space-y-4"
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-extrabold uppercase px-2.5 py-1 rounded bg-orange-500/10 text-orange-600 border border-orange-500/20">
                  {item.tag}
                </span>
                <span className="font-extrabold text-sm text-amber-700 font-heading">
                  {item.highlightPrice}
                </span>
              </div>

              <h3 className="font-heading text-xl font-bold text-slate-900 group-hover:text-orange-600 transition-colors">
                {item.title}
              </h3>

              <p className="text-xs text-slate-600 leading-relaxed">
                {item.description}
              </p>

              <div className="space-y-2 pt-2 border-t border-slate-200">
                {item.specs.map((spec, sIdx) => (
                  <div key={sIdx} className="flex items-center space-x-2 text-xs text-slate-700">
                    <CheckCircle2 className="w-3.5 h-3.5 text-orange-600 flex-shrink-0" />
                    <span>{spec}</span>
                  </div>
                ))}
              </div>

              <button
                onClick={onOpenBooking}
                className="w-full mt-2 py-2.5 bg-slate-100 hover:bg-orange-500 text-slate-800 hover:text-white font-bold text-xs rounded-xl transition-all flex items-center justify-center space-x-1.5"
              >
                <span>Call for a Quote</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>

      </div>
    </section>
  );
};
