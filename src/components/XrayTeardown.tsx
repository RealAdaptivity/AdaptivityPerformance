import React, { useEffect, useRef } from 'react';
import { Phone } from 'lucide-react';
import { BOOKABLE_SERVICE_CATALOG, DIAGNOSTIC_FEE_DOLLARS } from '../services/serviceCatalog';
import type { BookingPrefill } from '../site/homeContent';

type Props = {
  onBook: (prefill: BookingPrefill, source: string) => void;
};

/* Scroll-scrubbed X-ray teardown. The section is several screens tall and its
   stage is sticky, so scrolling plays a timeline:

     drive in → scan line turns the car to X-ray → body lifts, parts pull
     apart → each system lights up with its service → it all goes back
     together → call to book.

   Two copies of the car are stacked: the painted one and the X-ray one. The
   scan line is just where one is clipped off and the other starts. Scroll is
   read once per frame and written to CSS custom properties on the stage;
   every moving part reads those in its own transform, so React never
   re-renders while you scroll. Reduced motion gets the exploded X-ray with
   the offer, and no scrubbing. */

const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const span = (p: number, a: number, b: number) => clamp((p - a) / (b - a));
const easeOut = (t: number) => 1 - (1 - t) ** 3;
const easeInOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

type Part = {
  key: string;
  title: string;
  blurb: string;
  serviceId: string;
};

const PARTS: Part[] = [
  { key: 'engine', title: 'Engine & check-engine light', blurb: 'We scan it, test it and find the fault right there in your driveway.', serviceId: 'diagnostic' },
  { key: 'battery', title: 'Battery & charging', blurb: 'Battery, alternator and starter tested on site, replaced on the spot.', serviceId: 'battery' },
  { key: 'brakes', title: 'Brakes', blurb: 'Pads, rotors and calipers measured, then replaced where it sits.', serviceId: 'brakes' },
  { key: 'suspension', title: 'Suspension', blurb: 'Shocks, struts and bushings checked for the clunk you keep hearing.', serviceId: 'suspension' },
  { key: 'fluids', title: 'Oil & fluids', blurb: 'Full synthetic oil, transmission and diff fluid, done in the driveway.', serviceId: 'oil_change' },
  { key: 'tune', title: 'Performance tuning', blurb: 'ECU tunes, intakes and exhaust, tuned and installed at your place.', serviceId: 'performance_tune' },
];

function priceFor(serviceId: string): string {
  if (serviceId === 'diagnostic') return `$${DIAGNOSTIC_FEE_DOLLARS}`;
  const s = BOOKABLE_SERVICE_CATALOG.find((x) => x.id === serviceId);
  if (s?.typicalMinDollars != null) return `From $${s.typicalMinDollars}`;
  return 'Priced on site';
}

/* Timeline, as fractions of the scroll through the section. */
const T = {
  driveEnd: 0.12,
  scanEnd: 0.24,
  explodeEnd: 0.31,
  partsEnd: 0.79,
  implodeEnd: 0.87,
};
const PART_LEN = (T.partsEnd - T.explodeEnd) / PARTS.length;

export const XrayTeardown: React.FC<Props> = ({ onBook }) => {
  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const section = sectionRef.current;
    const stage = stageRef.current;
    if (!section || !stage) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      stage.dataset.still = 'true';
      return;
    }

    let frame = 0;
    const paint = () => {
      frame = 0;
      const rect = section.getBoundingClientRect();
      const travel = section.offsetHeight - window.innerHeight;
      const p = travel > 0 ? clamp(-rect.top / travel) : 0;
      const s = stage.style;
      const w = stage.clientWidth;

      // Drive in from the left and stop in the middle.
      const drive = easeOut(span(p, 0, T.driveEnd));
      const x = (drive - 1) * w * 1.05;
      s.setProperty('--car-x', `${x.toFixed(1)}px`);
      s.setProperty('--wheel', `${((x / (w * 0.075)) * 360).toFixed(1)}deg`);

      // Scan sweeps left to right on the way in, right to left on the way out.
      const scanIn = span(p, T.driveEnd, T.scanEnd);
      const scanOut = span(p, T.partsEnd + 0.02, T.implodeEnd);
      const scan = p < T.partsEnd ? scanIn : 1 - scanOut;
      s.setProperty('--scan', `${(scan * 100).toFixed(2)}%`);
      stage.dataset.scanning = scan > 0.001 && scan < 0.999 ? 'on' : 'off';

      // Pull apart, stay apart, go back together.
      const explode =
        p < T.partsEnd ? easeInOut(span(p, T.scanEnd, T.explodeEnd)) : 1 - easeInOut(span(p, T.partsEnd, T.partsEnd + 0.05));
      s.setProperty('--explode', explode.toFixed(3));

      // Which system is lit.
      const idx = p >= T.explodeEnd && p < T.partsEnd ? Math.floor((p - T.explodeEnd) / PART_LEN) : -1;
      stage.dataset.part = idx >= 0 ? PARTS[Math.min(idx, PARTS.length - 1)].key : '';

      // Headings and the offer.
      s.setProperty('--intro', (1 - span(p, T.scanEnd - 0.04, T.scanEnd)).toFixed(3));
      s.setProperty('--outro', span(p, T.implodeEnd, T.implodeEnd + 0.06).toFixed(3));
      stage.dataset.cta = p > T.implodeEnd + 0.03 ? 'on' : 'off';
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(paint);
    };
    paint();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <section ref={sectionRef} aria-label="What we fix, under the hood" className="xray relative bg-[#060a12]">
      <div ref={stageRef} className="xray-stage sticky top-0 h-[100svh] overflow-hidden">
        <div className="xray-grid absolute inset-0" aria-hidden="true" />

        {/* Headline before the teardown, and the offer after it. */}
        <div className="absolute inset-x-0 top-[calc(7rem+4svh)] md:top-[calc(6rem+6svh)] px-6 text-center">
          <p className="xray-intro text-balance font-heading font-black tracking-[-0.03em] text-white text-[clamp(2rem,6.5vw,5rem)] leading-[0.95]">
            Let&rsquo;s look <span className="text-brand">under the hood.</span>
          </p>
          <div className="xray-outro absolute inset-x-6 top-0 flex flex-col items-center gap-4">
            <p className="text-balance font-heading font-black tracking-[-0.03em] text-white text-[clamp(2rem,6.5vw,5rem)] leading-[0.95]">
              Fixed in <span className="text-brand">your driveway.</span>
            </p>
            <button
              type="button"
              onClick={() => onBook({}, 'xray_teardown')}
              className="inline-flex min-h-[52px] items-center gap-2 rounded-2xl bg-brand px-7 text-base font-bold text-[#0b0c10] hover:brightness-110"
            >
              <Phone className="h-5 w-5" aria-hidden="true" /> Call to book · Diagnostics ${DIAGNOSTIC_FEE_DOLLARS}
            </button>
          </div>
        </div>

        {/* The car: painted and X-ray copies, stacked. */}
        <div className="xray-car absolute left-1/2 top-[50%] md:top-[47%] w-[min(94vw,1000px)] aspect-[640/300]">
          <svg viewBox="0 -40 640 300" className="xray-painted absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
            <PaintedCar />
          </svg>
          <svg viewBox="0 -40 640 300" className="xray-skeleton absolute inset-0 h-full w-full overflow-visible" role="img" aria-label="X-ray of the car with engine, battery, brakes, suspension, fluids and exhaust">
            <XrayCar />
          </svg>
          <div className="xray-scanline absolute inset-y-[-8%] w-[3px]" aria-hidden="true" />
        </div>

        {/* Captions: one per system, shown while it's lit. */}
        <div className="absolute inset-x-0 bottom-[calc(6.5rem+env(safe-area-inset-bottom))] md:bottom-[9svh] px-6">
          <div className="relative mx-auto max-w-xl min-h-[8.5rem]">
            {PARTS.map((part, i) => (
              <div key={part.key} className="xray-caption absolute inset-0 text-center" data-for={part.key}>
                <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-sky-300/80">
                  {String(i + 1).padStart(2, '0')} / {String(PARTS.length).padStart(2, '0')}
                </p>
                <p className="mt-1 font-heading text-2xl sm:text-3xl font-black tracking-[-0.02em] text-white">{part.title}</p>
                <p className="mt-1.5 text-sm sm:text-base text-slate-300 leading-snug">{part.blurb}</p>
                <p className="mt-2 text-sm font-bold text-brand">{priceFor(part.serviceId)}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

/* ---------- Drawing. 640 × 220 car on a 0,-40 → 640,220 canvas. ---------- */

const BODY =
  'M38 160c-6-20 2-32 22-38l112-16c38-28 86-44 150-45 58-1 100 12 138 38l98 16c28 5 46 20 48 42v14c0 6-4 10-10 10H48c-6 0-9-3-10-8z';
const GLASS_REAR = 'M196 106c30-24 70-38 118-40l6 40z';
const GLASS_FRONT = 'M334 106l-4-40c42 1 74 13 100 40z';
const WHEELS = [164, 486];

const Wheel: React.FC<{ cx: number; xray?: boolean }> = ({ cx, xray }) => (
  <g transform={`translate(${cx} 168)`}>
    {xray ? (
      <>
        <circle r="44" fill="none" />
        <circle r="31" fill="none" opacity="0.6" />
      </>
    ) : (
      <>
        <circle r="44" fill="#0b0c10" />
        <circle r="30" fill="#2b2f3a" />
      </>
    )}
    <g className="xray-spin">
      {[0, 72, 144, 216, 288].map((a) => (
        <path
          key={a}
          d="M-4 -6 L-3 -27 L3 -27 L4 -6 Z"
          fill={xray ? 'none' : '#c7ccd6'}
          transform={`rotate(${a})`}
          opacity={xray ? 0.5 : 1}
        />
      ))}
      <circle r="8" fill={xray ? 'none' : '#c7ccd6'} />
    </g>
  </g>
);

const PaintedCar: React.FC = () => (
  <>
    <defs>
      <linearGradient id="xr-body" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#ff9a4d" />
        <stop offset="0.45" stopColor="#fd6a02" />
        <stop offset="1" stopColor="#b84a00" />
      </linearGradient>
      <linearGradient id="xr-glass" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#2a3142" />
        <stop offset="1" stopColor="#0b0d14" />
      </linearGradient>
    </defs>
    <ellipse cx="320" cy="210" rx="290" ry="12" fill="#000" opacity="0.6" />
    <path d={BODY} fill="url(#xr-body)" />
    <path d="M112 168a52 52 0 0 1 104 0z" fill="#3a1800" />
    <path d="M434 168a52 52 0 0 1 104 0z" fill="#3a1800" />
    <path d={GLASS_REAR} fill="url(#xr-glass)" />
    <path d={GLASS_FRONT} fill="url(#xr-glass)" />
    <path d="M150 114h420" stroke="#7a3200" strokeWidth="3" opacity="0.6" />
    <path d="M210 168h220" stroke="#0b0c10" strokeWidth="8" strokeLinecap="round" />
    <path d="M330 106v52" stroke="#7a3200" strokeWidth="2" opacity="0.7" />
    <rect x="300" y="122" width="22" height="5" rx="2.5" fill="#7a3200" />
    <text x="325" y="152" textAnchor="middle" fontFamily="'Space Grotesk', Arial, sans-serif" fontWeight="800" fontSize="17" letterSpacing="3" fill="#0b0c10">
      ADAPTIVITY
    </text>
    <path d="M586 124c10 1 18 5 22 12h-26z" fill="#fff7e6" />
    <path d="M40 128l18-4v14H38z" fill="#ff2d2d" />
    <path d="M44 116l-6-14h40l4 10z" fill="#0b0c10" />
    {WHEELS.map((cx) => (
      <Wheel key={cx} cx={cx} />
    ))}
  </>
);

/* Each system is a group the CSS moves out by --explode and lights when
   data-part names it. */
const XrayCar: React.FC = () => (
  <g fill="none" strokeLinecap="round" strokeLinejoin="round">
    {/* Shell. */}
    <g className="xp xp-shell">
      <path d={BODY} />
      <path d={GLASS_REAR} opacity="0.7" />
      <path d={GLASS_FRONT} opacity="0.7" />
      <path d="M330 106v52M150 114h420" opacity="0.4" />
    </g>

    {/* Exhaust: manifold under the engine back to the tailpipe. */}
    <g className="xp xp-exhaust" data-sys="tune">
      <path d="M520 150c-10 14-30 22-60 22H140" />
      <rect x="70" y="164" width="66" height="16" rx="8" />
      <path d="M70 172H28" />
    </g>

    {/* Driveshaft. */}
    <g className="xp xp-shaft">
      <path d="M420 146L204 160" strokeDasharray="10 6" />
    </g>

    {/* Transmission and oil pan: fluids. */}
    <g className="xp xp-trans" data-sys="fluids">
      <path d="M420 128h78v26h-60l-18-10z" />
      <path d="M440 128v26M460 128v26M480 128v26" opacity="0.5" />
    </g>
    <g className="xp xp-pan" data-sys="fluids">
      <path d="M506 146h74l-6 12h-62z" />
      <path d="M540 164c0 3-2 5-4 5s-4-2-4-5 4-7 4-7 4 4 4 7z" />
    </g>

    {/* Engine block with cylinders and intake. */}
    <g className="xp xp-engine" data-sys="engine">
      <rect x="506" y="102" width="76" height="44" rx="5" />
      <path d="M514 102v-10h60v10" />
      <path d="M522 112v24M538 112v24M554 112v24M570 112v24" opacity="0.6" />
      <circle cx="544" cy="124" r="5" opacity="0.6" />
    </g>
    <g className="xp xp-intake" data-sys="tune">
      <path d="M574 92c10-8 22-8 30-2l-6 14c-6-4-14-4-20 0z" />
      <path d="M580 96l20 6M578 100l18 6" opacity="0.5" />
    </g>

    {/* ECU by the firewall. */}
    <g className="xp xp-ecu" data-sys="tune">
      <rect x="440" y="98" width="30" height="20" rx="3" />
      <path d="M445 98v-4M452 98v-4M459 98v-4M466 98v-4M445 118v4M452 118v4M459 118v4M466 118v4" />
    </g>

    {/* Battery. */}
    <g className="xp xp-battery" data-sys="battery">
      <rect x="478" y="98" width="24" height="18" rx="2" />
      <path d="M482 98v-4h5v4M493 98v-4h5v4M483 107h5M485.5 104.5v5M492 107h5" />
    </g>

    {/* Suspension: coil-overs above each wheel. */}
    {WHEELS.map((cx) => (
      <g key={`s${cx}`} className={`xp xp-coil xp-coil-${cx}`} data-sys="suspension">
        <path d={`M${cx - 10} 96h20M${cx} 96v6M${cx - 8} 102l16 5-16 5 16 5-16 5 16 5-16 5`} />
      </g>
    ))}

    {/* Tyres (move off to reveal the brakes) and brakes. */}
    {WHEELS.map((cx) => (
      <g key={`w${cx}`} className={`xp xp-tyre xp-tyre-${cx}`}>
        <Wheel cx={cx} xray />
      </g>
    ))}
    {WHEELS.map((cx) => (
      <g key={`b${cx}`} className="xp xp-brake" data-sys="brakes">
        <circle cx={cx} cy="168" r="24" />
        <circle cx={cx} cy="168" r="9" />
        <path d={`M${cx + 6} ${168 - 27}a28 28 0 0 1 21 21l-8 3a19 19 0 0 0-14-14z`} />
      </g>
    ))}
  </g>
);
