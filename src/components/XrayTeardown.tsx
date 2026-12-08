import React, { useEffect, useRef } from 'react';
import { CalendarCheck } from 'lucide-react';
import { BOOKABLE_SERVICE_CATALOG, DIAGNOSTIC_FEE_DOLLARS } from '../services/serviceCatalog';
import type { BookingPrefill } from '../site/homeContent';

type Props = {
  onBook: (prefill: BookingPrefill, source: string) => void;
};

/* Scroll-scrubbed X-ray teardown. The section is several screens tall and its
   stage is sticky, so scrolling plays a timeline:

     drive in → scan line turns the car to X-ray → body lifts, parts pull
     apart → each system lights up with its service → it all goes back
     together → book now.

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
              <CalendarCheck className="h-5 w-5" aria-hidden="true" /> Book now · Diagnostics ${DIAGNOSTIC_FEE_DOLLARS}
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

/* ---------- Drawing. 640 × 220 car on a 0,-40 → 640,260 canvas. ----------
   An orange hot-hatch liftback facing right, in the spirit of a Type R
   (no maker badges): wheels at x 164 and 486, centred on y 168, 44 units
   across the tyre; the ground is y 212. */

const BODY =
  'M70 192C64 186 62 172 62 156L64 132C64 122 68 108 76 100L84 96C140 76 200 58 256 52C300 48 340 48 360 52C390 70 414 94 436 114C480 118 540 124 584 132C598 135 606 142 608 154L608 180C608 188 604 194 596 194H78C74 194 71 194 70 192Z';
const GREENHOUSE = 'M98 108C150 88 206 66 258 58C300 54 336 54 358 56C388 74 412 96 432 115Z';
const GLASS = [
  'M112 106C132 98 150 90 166 84L172 107Z',
  'M182 107L176 80C204 70 232 65 258 63L262 109Z',
  'M276 110L272 64C300 60 328 60 346 62C368 80 388 98 404 112Z',
  'M356 60C384 76 408 96 426 113H414C398 96 378 78 352 62Z',
];
const SHOULDER = 'M66 126C200 118 400 120 604 140';
const SEAMS = 'M178 110C176 124 178 136 198 142M268 110V186M420 116C418 140 416 166 414 186';
const ARCHES = ['M121.3 194A50 50 0 1 1 206.7 194Z', 'M443.3 194A50 50 0 1 1 528.7 194Z'];
const FLARES = 'M112 184A54 54 0 0 1 216 184M434 184A54 54 0 0 1 538 184';
const WING = 'M76 100L74 86M104 90L102 82M48 82C70 78 100 76 122 78L120 84C98 83 72 85 50 88ZM46 74H52L55 92H49Z';
const WHEELS = [164, 486];
const SPOKES = [0, 72, 144, 216, 288].flatMap((a) => [a - 7, a + 7]);
const SPOKE = 'M-2.6 -8L-1.6 -31.5H1.6L2.6 -8Z';

const Wheel: React.FC<{ cx: number; xray?: boolean }> = ({ cx, xray }) =>
  xray ? (
    <g transform={`translate(${cx} 168)`}>
      <circle r="44" />
      <circle r="34" opacity="0.6" />
      <g className="xray-spin" opacity="0.45">
        {SPOKES.map((a) => (
          <path key={a} d={SPOKE} transform={`rotate(${a})`} />
        ))}
      </g>
    </g>
  ) : (
    <g transform={`translate(${cx} 168)`}>
      {/* Low-profile tyre. */}
      <circle r="44" fill="#0c0d10" />
      <circle r="40" fill="none" stroke="#1d1f25" strokeWidth="3" />
      <path d="M-38 -22A44 44 0 0 1 22 -38" fill="none" stroke="#33363e" strokeWidth="1.5" strokeLinecap="round" />
      {/* Barrel and drilled rotor. */}
      <circle r="34.5" fill="#101114" />
      <g className="xray-spin">
        <circle r="28" fill="#5d636e" />
        <circle r="22" fill="none" stroke="#3a3e46" strokeWidth="2.2" strokeDasharray="1.6 4.2" />
        <circle r="12" fill="#2b2e35" />
      </g>
      {/* Red four-pot caliper stays put while the wheel turns. */}
      <path d="M4 -28.5A29 29 0 0 1 26 -12L18 -8A20 20 0 0 0 3 -19.5Z" fill="#d81b1b" stroke="#6e0a0a" strokeWidth="0.8" />
      {/* Matte black split five-spoke with a machined edge. */}
      <g className="xray-spin">
        {SPOKES.map((a) => (
          <path key={a} d={SPOKE} transform={`rotate(${a})`} fill="url(#xr-spoke)" stroke="#6b717b" strokeWidth="0.5" />
        ))}
        <circle r="8.5" fill="#1e2026" stroke="#6b717b" strokeWidth="0.6" />
        <circle r="5" fill="#0b0c10" stroke="#d81b1b" strokeWidth="1.4" />
      </g>
      <circle r="33.4" fill="none" stroke="#2a2d33" strokeWidth="2.6" />
      <circle r="34.6" fill="none" stroke="#7b818c" strokeWidth="0.8" />
    </g>
  );

const PaintedCar: React.FC = () => (
  <>
    <defs>
      <linearGradient id="xr-body" x1="0" y1="48" x2="0" y2="194" gradientUnits="userSpaceOnUse">
        <stop offset="0" stopColor="#ffc08a" />
        <stop offset="0.25" stopColor="#ff8a2a" />
        <stop offset="0.5" stopColor="#fd6a02" />
        <stop offset="0.8" stopColor="#d45200" />
        <stop offset="1" stopColor="#7a2e00" />
      </linearGradient>
      <linearGradient id="xr-sheen" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#000" stopOpacity="0.28" />
        <stop offset="0.35" stopColor="#fff" stopOpacity="0" />
        <stop offset="0.62" stopColor="#fff" stopOpacity="0.14" />
        <stop offset="1" stopColor="#000" stopOpacity="0.18" />
      </linearGradient>
      <linearGradient id="xr-glass" x1="0" y1="60" x2="0" y2="112" gradientUnits="userSpaceOnUse">
        <stop offset="0" stopColor="#46516a" />
        <stop offset="0.5" stopColor="#1a2030" />
        <stop offset="1" stopColor="#07090e" />
      </linearGradient>
      <linearGradient id="xr-spoke" x1="0" y1="-32" x2="0" y2="-8" gradientUnits="userSpaceOnUse">
        <stop offset="0" stopColor="#3a3e46" />
        <stop offset="1" stopColor="#15171b" />
      </linearGradient>
      <radialGradient id="xr-arch" cx="0.5" cy="1" r="0.75">
        <stop offset="0.55" stopColor="#050505" />
        <stop offset="1" stopColor="#2a1203" />
      </radialGradient>
      <filter id="xr-glow" x="-50%" y="-200%" width="200%" height="500%">
        <feGaussianBlur stdDeviation="2.2" />
      </filter>
    </defs>

    {/* Ground shadow. */}
    <ellipse cx="334" cy="212" rx="284" ry="9" fill="#000" opacity="0.75" />
    <ellipse cx="164" cy="212" rx="52" ry="5" fill="#000" />
    <ellipse cx="486" cy="212" rx="52" ry="5" fill="#000" />

    {/* Body. */}
    <path d={BODY} fill="url(#xr-body)" />
    <path d={BODY} fill="url(#xr-sheen)" />
    {/* Lower door sculpt. */}
    <path d="M440 168C380 158 300 154 220 160L212 184H440Z" fill="#000" opacity="0.13" />
    <path d="M440 168C380 158 300 154 220 160" fill="none" stroke="#ffb878" strokeWidth="1.2" opacity="0.45" />
    {/* Sharp shoulder line and its shadow. */}
    <path d={SHOULDER} fill="none" stroke="#ffd2a6" strokeWidth="1.6" opacity="0.75" />
    <path d={SHOULDER} transform="translate(0 3)" fill="none" stroke="#8a3400" strokeWidth="1.6" opacity="0.35" />

    {/* Glass and pillars. */}
    <path d={GREENHOUSE} fill="#0b0c10" />
    {GLASS.map((d) => (
      <path key={d} d={d} fill="url(#xr-glass)" />
    ))}
    <path d="M222 108L252 68H264L236 108Z" fill="#fff" opacity="0.08" />
    <path d="M316 110L300 66H310L328 110Z" fill="#fff" opacity="0.07" />

    {/* Doors, handles, mirror, fender vent. */}
    <path d={SEAMS} fill="none" stroke="#6e2a00" strokeWidth="1.4" opacity="0.6" />
    <rect x="218" y="121" width="26" height="4.5" rx="2.25" fill="#5a2200" />
    <rect x="316" y="121" width="26" height="4.5" rx="2.25" fill="#5a2200" />
    <path d="M400 106C404 97 418 95 428 100L424 110H402Z" fill="url(#xr-body)" stroke="#0b0c10" strokeWidth="1.2" />
    <path d="M426 132L448 128L446 138L428 141Z" fill="#0b0c10" />
    <path d="M430 135L445 132M430 139L444 136" stroke="#2a2d34" strokeWidth="1.1" />

    {/* Flared arches with a lit lip. */}
    {ARCHES.map((d) => (
      <path key={d} d={d} fill="url(#xr-arch)" />
    ))}
    <path d={FLARES} fill="none" stroke="#ffb070" strokeWidth="1.6" opacity="0.55" />
    <path d={FLARES} transform="translate(0 -3)" fill="none" stroke="#8a3400" strokeWidth="1.4" opacity="0.35" />

    {/* Black side skirt with a red pinstripe, and the name on the doors. */}
    <path d="M206 184H444V194H206Z" fill="#0b0c10" />
    <path d="M210 186.5H440" stroke="#d81b1b" strokeWidth="1.4" />
    <text x="318" y="174" textAnchor="middle" fontFamily="'Space Grotesk', Arial, sans-serif" fontWeight="800" fontSize="13" letterSpacing="4" fill="#0b0c10" opacity="0.88">
      ADAPTIVITY
    </text>

    {/* Nose: slim LED headlight, big intake, splitter with a red lip. */}
    <path d="M552 128C572 130 592 136 607 146L605 153C588 145 570 139 550 136Z" fill="#0b0c10" />
    <path d="M558 132C576 135 592 140 603 147" stroke="#fff7e6" strokeWidth="5" opacity="0.8" filter="url(#xr-glow)" />
    <path d="M558 132C576 135 592 140 603 147" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" />
    <path d="M566 170L608 162V182C608 189 604 193 596 193L570 192Z" fill="#0b0c10" />
    <path d="M574 170L577 191M583 168L586 192M592 166L594 192M600 164L601 192" stroke="#24262c" strokeWidth="1.2" />
    <path d="M552 194H610V196L556 200Z" fill="#0b0c10" />
    <path d="M556 197.5L608 195.5" stroke="#d81b1b" strokeWidth="1.4" />

    {/* Tail: light, wing, diffuser with red reflector, exhaust tip. */}
    <path d="M63 122L86 118L88 127L63 132Z" fill="#ff2d2d" />
    <path d="M65 125L85 121.5" stroke="#ff6b6b" strokeWidth="4" opacity="0.8" filter="url(#xr-glow)" />
    <path d="M76 100L74 86M104 90L102 82" stroke="#0b0c10" strokeWidth="3.2" strokeLinecap="round" />
    <path d="M48 82C70 78 100 76 122 78L120 84C98 83 72 85 50 88Z" fill="#0b0c10" />
    <path d="M50 82C72 79 100 77.5 120 79" stroke="#3a3d45" strokeWidth="1" fill="none" />
    <path d="M46 74H52L55 92H49Z" fill="#0b0c10" />
    <path d="M66 176L118 180V194H76C70 192 67 186 66 176Z" fill="#0b0c10" />
    <path d="M84 178V194M100 179V194" stroke="#24262c" strokeWidth="1.6" />
    <path d="M70 182H80" stroke="#d81b1b" strokeWidth="2.2" strokeLinecap="round" />
    <rect x="56" y="185" width="16" height="6" rx="3" fill="#a3a9b3" />
    <rect x="56" y="185" width="5" height="6" rx="2.5" fill="#1a1a1a" />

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
      {GLASS.map((d) => (
        <path key={d} d={d} opacity="0.7" />
      ))}
      <path d={`${SHOULDER}${SEAMS}`} opacity="0.4" />
      <path d={FLARES} opacity="0.5" />
      <path d={WING} opacity="0.7" />
    </g>

    {/* Exhaust: manifold under the engine back to the tailpipe. */}
    <g className="xp xp-exhaust" data-sys="tune">
      <path d="M520 166c-10 12-30 18-60 18H126" />
      <rect x="70" y="178" width="56" height="12" rx="6" />
      <path d="M70 188H56" />
    </g>

    {/* Driveshaft. */}
    <g className="xp xp-shaft">
      <path d="M432 158L204 168" strokeDasharray="10 6" />
    </g>

    {/* Transmission and oil pan: fluids. */}
    <g className="xp xp-trans" data-sys="fluids">
      <path d="M432 140h74v24h-56l-18-10z" />
      <path d="M450 140v24M468 140v24M486 140v24" opacity="0.5" />
    </g>
    <g className="xp xp-pan" data-sys="fluids">
      <path d="M512 166h68l-6 10h-56z" />
      <path d="M548 186c0 3-2 5-4 5s-4-2-4-5 4-7 4-7 4 4 4 7z" />
    </g>

    {/* Engine block with cylinders. */}
    <g className="xp xp-engine" data-sys="engine">
      <rect x="512" y="128" width="68" height="36" rx="5" />
      <path d="M518 128v-6h56v6" />
      <path d="M526 134v24M540 134v24M554 134v24M568 134v24" opacity="0.6" />
      <circle cx="547" cy="146" r="5" opacity="0.6" />
    </g>
    <g className="xp xp-intake" data-sys="tune">
      <path d="M582 140c8-4 18-2 22 4l-4 10c-6-4-12-6-18-4z" />
      <path d="M586 144l14 4M585 148l12 4" opacity="0.5" />
    </g>

    {/* ECU under the dash. */}
    <g className="xp xp-ecu" data-sys="tune">
      <rect x="418" y="110" width="28" height="18" rx="3" />
      <path d="M423 110v-4M430 110v-4M437 110v-4M443 110v-4M423 128v4M430 128v4M437 128v4M443 128v4" />
    </g>

    {/* Battery. */}
    <g className="xp xp-battery" data-sys="battery">
      <rect x="484" y="122" width="22" height="16" rx="2" />
      <path d="M488 122v-4h4v4M498 122v-4h4v4M489 130h5M491.5 127.5v5M497 130h5" />
    </g>

    {/* Suspension: coil-overs above each wheel. */}
    {WHEELS.map((cx) => (
      <g key={`s${cx}`} className="xp xp-coil" data-sys="suspension">
        <path d={`M${cx - 10} 106h20M${cx} 106v4M${cx - 8} 110l16 4-16 4 16 4-16 4 16 4-16 4`} />
      </g>
    ))}

    {/* Tyres (move off to reveal the brakes) and brakes. */}
    {WHEELS.map((cx) => (
      <g key={`w${cx}`} className="xp xp-tyre">
        <Wheel cx={cx} xray />
      </g>
    ))}
    {WHEELS.map((cx) => (
      <g key={`b${cx}`} className="xp xp-brake" data-sys="brakes">
        <circle cx={cx} cy="168" r="24" />
        <circle cx={cx} cy="168" r="9" />
        <path d={`M${cx + 4} ${168 - 28.5}a29 29 0 0 1 22 16.5l-8 4a20 20 0 0 0-15-11.5z`} />
      </g>
    ))}
  </g>
);
