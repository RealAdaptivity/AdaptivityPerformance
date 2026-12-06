import React, { useEffect, useRef } from 'react';
import { Phone } from 'lucide-react';
import { DIAGNOSTIC_FEE_DOLLARS } from '../services/serviceCatalog';
import type { BookingPrefill } from '../site/homeContent';

type Props = {
  onBook: (prefill: BookingPrefill, source: string) => void;
};

/* A scroll-driven scene: the section is several screens tall and its stage is
   sticky, so scrolling through it scrubs a timeline instead of moving the page.
   The car drives in, parks, flashes its lights and launches out, while three
   lines take turns on screen.

   Scroll position is turned into numbers once per frame and written to CSS
   custom properties on the stage; every moving part reads those in its own
   transform, so React never re-renders while you scroll. With reduced motion
   the section is one screen tall and shows the parked frame. */

const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
/** 0 → 1 as p goes from a → b. */
const span = (p: number, a: number, b: number) => clamp((p - a) / (b - a));
const easeOut = (t: number) => 1 - (1 - t) ** 3;
const easeIn = (t: number) => t ** 3;

/** Car position in stage widths: -1 is fully off the left, 0 is parked, 1.2 gone. */
function carX(p: number): number {
  if (p < 0.34) return -1.05 + 1.05 * easeOut(span(p, 0, 0.34));
  if (p < 0.66) return 0;
  return 1.25 * easeIn(span(p, 0.66, 0.95));
}

/** How fast the car is moving, 0–1, for speed lines and smoke. */
function speed(p: number): number {
  if (p < 0.34) return 1 - easeOut(span(p, 0.05, 0.34));
  if (p < 0.66) return 0;
  return easeIn(span(p, 0.66, 0.85));
}

/** Opacity of a line that fades in over [a, a+f] and out over [b-f, b]. */
function window01(p: number, a: number, b: number, f = 0.05): number {
  return Math.min(span(p, a, a + f), 1 - span(p, b - f, b));
}

const LINES = [
  // Already up when the scene scrolls into view, so it never opens on an empty stage.
  { text: 'No tow truck.', from: -0.2, to: 0.3 },
  { text: 'No waiting room.', from: 0.3, to: 0.56 },
  { text: 'Just a tech in your driveway.', from: 0.56, to: 0.84 },
];

export const DriveInSection: React.FC<Props> = ({ onBook }) => {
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
      const w = stage.clientWidth;
      const x = carX(p) * w;
      const s = stage.style;
      s.setProperty('--p', p.toFixed(4));
      s.setProperty('--car-x', `${x.toFixed(1)}px`);
      // Wheels roll with distance: one turn per wheel circumference (~ 0.075 stage widths).
      s.setProperty('--wheel', `${((x / (w * 0.075)) * 360).toFixed(1)}deg`);
      s.setProperty('--speed', speed(p).toFixed(3));
      // Parked: a quick double flash of the lights, then they stay on.
      const lit = p > 0.4 ? (p < 0.43 || (p > 0.45 && p < 0.48) || p > 0.5 ? 1 : 0.15) : 0;
      s.setProperty('--lights', String(lit));
      // A little squat as it launches, a dip as it brakes in.
      const squat = p > 0.62 && p < 0.72 ? Math.sin(span(p, 0.62, 0.72) * Math.PI) : 0;
      const dive = p > 0.28 && p < 0.38 ? Math.sin(span(p, 0.28, 0.38) * Math.PI) : 0;
      s.setProperty('--pitch', `${(squat * -2.2 + dive * 1.6).toFixed(2)}deg`);
      // Idle shake while parked, as if it's revving.
      const rev = p > 0.52 && p < 0.66 ? Math.sin(p * 900) * span(p, 0.52, 0.64) * 1.5 : 0;
      s.setProperty('--rev', `${rev.toFixed(2)}px`);
      LINES.forEach((l, i) => {
        s.setProperty(`--line${i}`, window01(p, l.from, l.to).toFixed(3));
      });
      const cta = span(p, 0.84, 0.94);
      s.setProperty('--cta', cta.toFixed(3));
      stage.dataset.cta = cta > 0.6 ? 'on' : 'off';
      const launch = p > 0.64 ? speed(p) : 0;
      s.setProperty('--smoke', launch.toFixed(3));
      // Camera shake as it launches, fading as the car leaves.
      const shake = p > 0.64 && p < 0.86 ? Math.sin(p * 1400) * (1 - span(p, 0.7, 0.86)) * 5 : 0;
      s.setProperty('--shake', `${shake.toFixed(2)}px`);
      // Road and skyline rush past while the car is moving, sit still while it's parked.
      const rush = p < 0.34 ? -easeOut(span(p, 0, 0.34)) * 0.6 : p < 0.66 ? -0.6 : -0.6 - easeIn(span(p, 0.66, 1)) * 2.4;
      s.setProperty('--rush', `${(rush * w).toFixed(1)}px`);
      // The car swells toward the camera as it blasts off.
      s.setProperty('--zoom', (1 + easeIn(span(p, 0.66, 0.95)) * 0.35).toFixed(3));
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
    <section
      ref={sectionRef}
      aria-label="We come to you"
      className="drive-in relative bg-[#07080b]"
    >
      <div ref={stageRef} className="drive-stage sticky top-0 h-[100svh] overflow-hidden">
        <div className="drive-shake absolute inset-0">
        {/* Night sky and a skyline that slides slower than the car. */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_120%,rgba(253,106,2,0.28),transparent_60%),linear-gradient(#07080b,#111320_70%,#07080b)]" />
        <svg className="drive-skyline absolute inset-x-0 bottom-[34%] w-[160%] h-[28%] text-[#151826]" viewBox="0 0 1600 200" preserveAspectRatio="none" aria-hidden="true">
          <path
            fill="currentColor"
            d="M0 200V120h60V80h40v40h30V60h50v60h40V100h60v100zM300 200V90h45V50h35v40h50v-30h40v60h30v80zM560 200V110h70V70h30V40h40v70h55v90zM800 200V100h40V60h60v40h45V80h35v120zM1000 200V70h50v-30h40v60h50v-20h45v120zM1200 200V110h60V60h40v50h45V90h55v110zM1420 200V80h40V50h50v50h45v100zM1555 200v-90h45v90z"
          />
        </svg>

        {/* The lines. */}
        <div className="absolute inset-x-0 top-[calc(7rem+6svh)] md:top-[calc(6rem+8svh)] px-6 text-center">
          {LINES.map((l, i) => (
            <p
              key={l.text}
              className="drive-line absolute inset-x-6 font-heading font-black tracking-[-0.03em] text-white text-[clamp(2.1rem,7vw,5.5rem)] leading-[0.95]"
              style={{ '--i': i } as React.CSSProperties}
            >
              {l.text}
            </p>
          ))}
          <div className="drive-cta absolute inset-x-6 flex flex-col items-center gap-4">
            <p className="font-heading font-black tracking-[-0.03em] text-white text-[clamp(2.1rem,7vw,5.5rem)] leading-[0.95]">
              Diagnostics from <span className="text-brand">${DIAGNOSTIC_FEE_DOLLARS}</span>
            </p>
            <button
              type="button"
              onClick={() => onBook({}, 'drive_in')}
              className="inline-flex min-h-[52px] items-center gap-2 rounded-2xl bg-brand px-7 text-base font-bold text-[#0b0c10] hover:brightness-110"
            >
              <Phone className="h-5 w-5" aria-hidden="true" /> Call to book
            </button>
          </div>
        </div>

        {/* The road. */}
        <div className="absolute inset-x-0 bottom-0 h-[34%] bg-[linear-gradient(#1a1c24,#0d0e13)]">
          <div className="drive-dashes absolute -left-[50%] w-[400%] top-[38%] h-[6px]" />
          <div className="absolute inset-x-0 top-0 h-[3px] bg-white/10" />
        </div>

        {/* Speed lines, behind the car. */}
        <div className="drive-speed absolute inset-x-0 bottom-[30%] h-[22%]" aria-hidden="true">
          {[12, 30, 48, 66, 82].map((top, i) => (
            <span
              key={top}
              className="absolute h-[2px] rounded-full bg-gradient-to-r from-transparent via-white/70 to-transparent"
              style={{ top: `${top}%`, left: `${(i * 23) % 60}%`, width: `${30 + ((i * 17) % 25)}%` }}
            />
          ))}
        </div>

        {/* The car. */}
        <div className="drive-car absolute left-1/2 bottom-[22%] w-[min(92vw,820px)]">
          <svg viewBox="0 0 640 220" className="w-full h-auto overflow-visible" role="img" aria-label="An orange Adaptivity Performance coupe">
            <defs>
              <linearGradient id="dc-body" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#ff9a4d" />
                <stop offset="0.45" stopColor="#fd6a02" />
                <stop offset="1" stopColor="#b84a00" />
              </linearGradient>
              <linearGradient id="dc-glass" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#2a3142" />
                <stop offset="1" stopColor="#0b0d14" />
              </linearGradient>
              <linearGradient id="dc-beam" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stopColor="#fff7e6" stopOpacity="0.85" />
                <stop offset="1" stopColor="#fff7e6" stopOpacity="0" />
              </linearGradient>
              <radialGradient id="dc-smoke">
                <stop offset="0" stopColor="#cbd5e1" stopOpacity="0.55" />
                <stop offset="1" stopColor="#cbd5e1" stopOpacity="0" />
              </radialGradient>
            </defs>

            {/* Tyre smoke on launch. */}
            <g className="drive-smoke">
              <circle cx="70" cy="178" r="40" fill="url(#dc-smoke)" />
              <circle cx="20" cy="165" r="55" fill="url(#dc-smoke)" />
              <circle cx="-40" cy="150" r="70" fill="url(#dc-smoke)" />
            </g>

            {/* Headlight beam. */}
            <path className="drive-beam" d="M600 122 L900 80 L900 190 Z" fill="url(#dc-beam)" />

            {/* Shadow. */}
            <ellipse cx="320" cy="200" rx="290" ry="14" fill="#000" opacity="0.55" />

            <g className="drive-body">
              {/* Body. */}
              <path
                d="M38 160c-6-20 2-32 22-38l112-16c38-28 86-44 150-45 58-1 100 12 138 38l98 16c28 5 46 20 48 42v14c0 6-4 10-10 10H48c-6 0-9-3-10-8z"
                fill="url(#dc-body)"
              />
              {/* Wheel arches. */}
              <path d="M112 168a52 52 0 0 1 104 0z" fill="#3a1800" />
              <path d="M434 168a52 52 0 0 1 104 0z" fill="#3a1800" />
              {/* Glass. */}
              <path d="M196 106c30-24 70-38 118-40l6 40z" fill="url(#dc-glass)" />
              <path d="M334 106l-4-40c42 1 74 13 100 40z" fill="url(#dc-glass)" />
              {/* Beltline and side skirt. */}
              <path d="M150 114h420" stroke="#7a3200" strokeWidth="3" opacity="0.6" />
              {/* Hood vent. */}
              <path d="M470 112l40 6" stroke="#0b0c10" strokeWidth="4" strokeLinecap="round" opacity="0.7" />
              <path d="M210 168h220" stroke="#0b0c10" strokeWidth="8" strokeLinecap="round" />
              {/* Door seam and handle. */}
              <path d="M330 106v52" stroke="#7a3200" strokeWidth="2" opacity="0.7" />
              <rect x="300" y="122" width="22" height="5" rx="2.5" fill="#7a3200" />
              {/* Door logo. */}
              <text x="325" y="152" textAnchor="middle" fontFamily="'Space Grotesk', Arial, sans-serif" fontWeight="800" fontSize="17" letterSpacing="3" fill="#0b0c10">
                ADAPTIVITY
              </text>
              {/* Lights. */}
              <path d="M586 124c10 1 18 5 22 12h-26z" className="drive-headlight" fill="#fff7e6" />
              <path d="M40 128l18-4v14H38z" fill="#ff2d2d" />
              {/* Spoiler. */}
              <path d="M44 116l-6-14h40l4 10z" fill="#0b0c10" />
              {/* Tailpipe and its flame on launch. */}
              <rect x="30" y="158" width="16" height="7" rx="3" fill="#2b2f3a" />
              <path className="drive-flame" d="M30 161.5c-14-6-30-4-44 0 14 4 30 6 44 0z" fill="#ffb347" />
            </g>

            {/* Wheels. */}
            {[164, 486].map((cx) => (
              <g key={cx} transform={`translate(${cx} 168)`}>
                <circle r="44" fill="#0b0c10" />
                <circle r="30" fill="#2b2f3a" />
                <g className="drive-wheel">
                  {[0, 72, 144, 216, 288].map((a) => (
                    <path key={a} d="M-4 -6 L-3 -27 L3 -27 L4 -6 Z" fill="#c7ccd6" transform={`rotate(${a})`} />
                  ))}
                  <circle r="8" fill="#c7ccd6" />
                  <circle r="3" fill="#fd6a02" />
                </g>
                <circle r="30" fill="none" stroke="#fd6a02" strokeWidth="2" opacity="0.8" />
              </g>
            ))}
          </svg>
        </div>
        </div>
      </div>
    </section>
  );
};
