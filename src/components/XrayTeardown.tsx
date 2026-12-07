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

/* ---------- Drawing. 640 × 220 car on a 0,-40 → 640,260 canvas. ----------
   A low fastback GT facing right: wheels at x 164 and 486, centred on y 168,
   44 units across the tyre; the ground is y 212. */

const BODY =
  'M30 188C22 176 20 152 24 138C26 128 32 121 44 117L118 106C150 99 196 82 244 75C278 70 318 69 346 72C380 77 410 90 440 102C500 110 560 117 598 125C616 129 626 140 628 156L627 178C626 186 620 190 610 190H40C35 190 32 190 30 188Z';
const GLASS_REAR = 'M150 104C184 90 214 81 250 78C276 76 300 75 318 75L322 102Z';
const GLASS_FRONT = 'M334 102L330 75C356 77 380 85 410 100Z';
const SHOULDER = 'M46 124C150 114 300 112 430 114C500 115 560 121 604 133';
const SEAMS = 'M246 108C244 140 244 166 246 182M424 106C422 140 420 166 418 182';
const ARCHES = [
  'M119.1 190A50 50 0 1 1 208.9 190Z',
  'M441.1 190A50 50 0 1 1 530.9 190Z',
];
const WHEELS = [164, 486];
const SPOKES = [0, 72, 144, 216, 288].flatMap((a) => [a - 8, a + 8]);
const SPOKE = 'M-2.4 -8L-1.5 -31.5H1.5L2.4 -8Z';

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
      {/* Tyre and sidewall. */}
      <circle r="44" fill="#0c0d10" />
      <circle r="40" fill="none" stroke="#1d1f25" strokeWidth="3" />
      <path d="M-38 -22A44 44 0 0 1 22 -38" fill="none" stroke="#33363e" strokeWidth="1.5" strokeLinecap="round" />
      {/* Barrel and drilled rotor. */}
      <circle r="34" fill="#15171c" />
      <g className="xray-spin">
        <circle r="27" fill="#575d68" />
        <circle r="21" fill="none" stroke="#3a3e46" strokeWidth="2.2" strokeDasharray="1.6 4.2" />
        <circle r="12" fill="#2b2e35" />
      </g>
      {/* Caliper stays put while the wheel turns. */}
      <path d="M5 -27A27.5 27.5 0 0 1 25 -11L17.5 -7.5A19 19 0 0 0 3.5 -18.5Z" fill="#fd6a02" stroke="#7a2e00" strokeWidth="0.8" />
      {/* Split five-spoke rim. */}
      <g className="xray-spin">
        {SPOKES.map((a) => (
          <path key={a} d={SPOKE} transform={`rotate(${a})`} fill="url(#xr-spoke)" />
        ))}
        <circle r="8.5" fill="#c9ced6" />
        <circle r="5.5" fill="#0b0c10" stroke="#fd6a02" strokeWidth="1.4" />
      </g>
      <circle r="33" fill="none" stroke="#b9bec8" strokeWidth="2.4" />
      <circle r="34.6" fill="none" stroke="#0b0c10" strokeWidth="1" opacity="0.8" />
    </g>
  );

const PaintedCar: React.FC = () => (
  <>
    <defs>
      <linearGradient id="xr-body" x1="0" y1="57" x2="0" y2="190" gradientUnits="userSpaceOnUse">
        <stop offset="0" stopColor="#ffc08a" />
        <stop offset="0.2" stopColor="#ff8a2a" />
        <stop offset="0.48" stopColor="#fd6a02" />
        <stop offset="0.78" stopColor="#d45200" />
        <stop offset="1" stopColor="#7a2e00" />
      </linearGradient>
      <linearGradient id="xr-sheen" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#000" stopOpacity="0.28" />
        <stop offset="0.35" stopColor="#fff" stopOpacity="0" />
        <stop offset="0.62" stopColor="#fff" stopOpacity="0.14" />
        <stop offset="1" stopColor="#000" stopOpacity="0.18" />
      </linearGradient>
      <linearGradient id="xr-glass" x1="0" y1="62" x2="0" y2="106" gradientUnits="userSpaceOnUse">
        <stop offset="0" stopColor="#46516a" />
        <stop offset="0.5" stopColor="#1a2030" />
        <stop offset="1" stopColor="#07090e" />
      </linearGradient>
      <linearGradient id="xr-spoke" x1="0" y1="-32" x2="0" y2="-8" gradientUnits="userSpaceOnUse">
        <stop offset="0" stopColor="#f1f3f6" />
        <stop offset="1" stopColor="#8d939e" />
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
    <ellipse cx="326" cy="212" rx="300" ry="9" fill="#000" opacity="0.75" />
    <ellipse cx="164" cy="212" rx="52" ry="5" fill="#000" />
    <ellipse cx="486" cy="212" rx="52" ry="5" fill="#000" />

    {/* Body. */}
    <path d={BODY} fill="url(#xr-body)" />
    <path d={BODY} fill="url(#xr-sheen)" />
    {/* Lower sculpt rising from the front wheel to the side intake. */}
    <path d="M540 176C470 162 360 152 262 152C240 152 226 154 216 158L214 182H540Z" fill="#000" opacity="0.14" />
    <path d="M540 176C470 162 360 152 262 152C240 152 226 154 216 158" fill="none" stroke="#ffb878" strokeWidth="1.2" opacity="0.45" />
    {/* Shoulder line and its shadow. */}
    <path d={SHOULDER} fill="none" stroke="#ffd2a6" strokeWidth="1.6" opacity="0.7" />
    <path d={SHOULDER} transform="translate(0 3)" fill="none" stroke="#8a3400" strokeWidth="1.6" opacity="0.35" />

    {/* Glass, pillars and reflections. */}
    <path d="M138 106C178 90 210 78 250 74C280 70 318 69 344 72C378 77 408 89 432 104Z" fill="#0b0c10" />
    <path d={GLASS_REAR} fill="url(#xr-glass)" />
    <path d={GLASS_FRONT} fill="url(#xr-glass)" />
    <path d="M236 102L272 77H288L252 102Z" fill="#fff" opacity="0.08" />
    <path d="M356 102L344 78H354L368 102Z" fill="#fff" opacity="0.07" />

    {/* Door, handle, mirror. */}
    <path d={SEAMS} fill="none" stroke="#6e2a00" strokeWidth="1.4" opacity="0.6" />
    <rect x="282" y="121" width="28" height="4.5" rx="2.25" fill="#5a2200" />
    <path d="M412 100C416 91 432 89 442 95L438 104H416Z" fill="url(#xr-body)" stroke="#7a2e00" strokeWidth="0.8" />

    {/* Side intake ahead of the rear wheel. */}
    <path d="M212 158C224 147 234 140 244 135L242 156Z" fill="#0b0c10" />
    <path d="M226 150L242 143M222 155L242 150" stroke="#2a2d34" strokeWidth="1.4" />
    {/* Haunch over the rear wheel and the front fender crest. */}
    <path d="M92 134C128 119 190 114 238 119" fill="none" stroke="#ffd2a6" strokeWidth="1.2" opacity="0.4" />
    <path d="M446 124C472 117 520 115 556 121" fill="none" stroke="#ffd2a6" strokeWidth="1.2" opacity="0.35" />

    {/* Wheel arches with a lit lip. */}
    {ARCHES.map((d) => (
      <path key={d} d={d} fill="url(#xr-arch)" />
    ))}
    <path d="M113.9 182A52 52 0 0 1 214.1 182M435.9 182A52 52 0 0 1 536.1 182" fill="none" stroke="#ffb070" strokeWidth="1.4" opacity="0.5" />

    {/* Side skirt and the name on the door. */}
    <path d="M209 181H441V190H209Z" fill="#0b0c10" />
    <path d="M212 181H438" stroke="#fd6a02" strokeWidth="1.2" />
    <text x="334" y="168" textAnchor="middle" fontFamily="'Space Grotesk', Arial, sans-serif" fontWeight="800" fontSize="14" letterSpacing="4" fill="#0b0c10" opacity="0.88">
      ADAPTIVITY
    </text>

    {/* Nose: LED blade headlight, intake and splitter. */}
    <path d="M562 119C584 121 604 128 621 138L617 143C598 135 580 129 560 126Z" fill="#0b0c10" />
    <path d="M568 123C588 126 604 132 616 139" stroke="#fff7e6" strokeWidth="5" opacity="0.8" filter="url(#xr-glow)" />
    <path d="M568 123C588 126 604 132 616 139" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" />
    <path d="M582 172L627 161V178C626 185 621 189 612 189L588 188Z" fill="#0b0c10" />
    <path d="M598 169L601 187M606 167L609 188M614 165L616 188M621 163L622 187" stroke="#24262c" strokeWidth="1.2" />
    <path d="M556 190H628V192L560 196Z" fill="#0b0c10" />

    {/* Tail: light bar, ducktail lip, diffuser and twin tips. */}
    <path d="M44 116L74 108L76 113L46 120Z" fill="#0b0c10" />
    {/* Rear wing. */}
    <path d="M62 114L60 98M94 110L92 94" stroke="#0b0c10" strokeWidth="3.2" strokeLinecap="round" />
    <path d="M34 98C60 91 92 88 116 90L114 96C90 95 62 97 36 103Z" fill="#0b0c10" />
    <path d="M38 98C62 92 92 90 114 91" stroke="#3a3d45" strokeWidth="1" fill="none" />
    <path d="M24 134C30 128 40 124 54 121L54 127C42 130 32 134 26 139Z" fill="#ff2d2d" />
    <path d="M27 133C34 128 42 125 52 123" stroke="#ff6b6b" strokeWidth="4" opacity="0.8" filter="url(#xr-glow)" />
    <path d="M28 174L100 177V190H36C31 186 28 181 28 174Z" fill="#0b0c10" />
    <path d="M48 176V190M64 177V190M80 177V190" stroke="#24262c" strokeWidth="1.6" />
    <rect x="20" y="180" width="18" height="6" rx="3" fill="#a3a9b3" />
    <rect x="20" y="180" width="5" height="6" rx="2.5" fill="#1a1a1a" />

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
      <path d={`${SHOULDER}${SEAMS}`} opacity="0.4" />
      <path d="M62 114L60 98M94 110L92 94M34 98C60 91 92 88 116 90L114 96C90 95 62 97 36 103Z" opacity="0.7" />
      <path d="M113.9 182A52 52 0 0 1 214.1 182M435.9 182A52 52 0 0 1 536.1 182" opacity="0.5" />
    </g>

    {/* Exhaust: manifold under the engine back to the tailpipe. */}
    <g className="xp xp-exhaust" data-sys="tune">
      <path d="M520 160c-10 14-30 22-60 22H140" />
      <rect x="70" y="175" width="66" height="14" rx="7" />
      <path d="M70 182H18" />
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
      <path d="M512 162h68l-6 10h-56z" />
      <path d="M548 182c0 3-2 5-4 5s-4-2-4-5 4-7 4-7 4 4 4 7z" />
    </g>

    {/* Engine block with cylinders. */}
    <g className="xp xp-engine" data-sys="engine">
      <rect x="512" y="120" width="68" height="40" rx="5" />
      <path d="M518 120v-8h56v8" />
      <path d="M526 128v24M540 128v24M554 128v24M568 128v24" opacity="0.6" />
      <circle cx="547" cy="140" r="5" opacity="0.6" />
    </g>
    <g className="xp xp-intake" data-sys="tune">
      <path d="M584 128c8-4 18-2 24 4l-4 10c-6-4-12-6-20-4z" />
      <path d="M588 132l16 4M587 136l14 4" opacity="0.5" />
    </g>

    {/* ECU under the dash. */}
    <g className="xp xp-ecu" data-sys="tune">
      <rect x="418" y="110" width="28" height="18" rx="3" />
      <path d="M423 110v-4M430 110v-4M437 110v-4M443 110v-4M423 128v4M430 128v4M437 128v4M443 128v4" />
    </g>

    {/* Battery. */}
    <g className="xp xp-battery" data-sys="battery">
      <rect x="484" y="114" width="22" height="16" rx="2" />
      <path d="M488 114v-4h4v4M498 114v-4h4v4M489 122h5M491.5 119.5v5M497 122h5" />
    </g>

    {/* Suspension: coil-overs above each wheel. */}
    {WHEELS.map((cx) => (
      <g key={`s${cx}`} className="xp xp-coil" data-sys="suspension">
        <path d={`M${cx - 10} 100h20M${cx} 100v5M${cx - 8} 105l16 4-16 4 16 4-16 4 16 4-16 4`} />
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
        <path d={`M${cx + 5} ${168 - 27}a27.5 27.5 0 0 1 20 16l-7.5 3.5a19 19 0 0 0-14-11z`} />
      </g>
    ))}
  </g>
);
