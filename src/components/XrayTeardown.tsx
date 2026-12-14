import React, { useEffect, useRef } from 'react';
import { CalendarCheck } from 'lucide-react';
import { BOOKABLE_SERVICE_CATALOG, DIAGNOSTIC_VISIT_TOTAL_DOLLARS } from '../services/serviceCatalog';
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
  if (serviceId === 'diagnostic') return `$${DIAGNOSTIC_VISIT_TOTAL_DOLLARS}`;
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
              className="inline-flex min-h-[52px] items-center gap-2 rounded-2xl bg-brand px-7 text-base font-bold text-white hover:brightness-110"
            >
              <CalendarCheck className="h-5 w-5" aria-hidden="true" /> Book now · Diagnostics ${DIAGNOSTIC_VISIT_TOTAL_DOLLARS}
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
   The painted car is a cut-out photo of a blue Porsche 911 Turbo S (photo
   the owner bought, Dec 2026), scaled so its wheels sit at x 164 and 486, centred
   on y 168, 44 units to the tyre edge; the ground is y 212. BODY and GLASS are
   traced from that photo, so the X-ray shell matches it at the scan line.
   The 911 is rear-engined, so the engine, intake and oil pan sit behind the
   rear axle and the battery up front. */

const CAR_PHOTO = { x: 47.85, y: 39.59, w: 550.81, h: 175.93 };
const BODY = 'M157.5 210.9C154.1 210.6 152.5 210.3 151.3 209.5C150.9 209.2 149.3 208.5 147.6 207.8C144.3 206.4 141.3 204.7 139.4 203.0C138.6 202.4 136.7 200.9 135.2 199.7C130.5 196.2 126.7 191.4 124.1 185.8C123.4 184.4 123.3 184.3 122.1 184.3C119.8 184.3 116.3 185.2 116.1 185.9C115.8 186.8 115.1 186.9 112.5 186.4C111.2 186.2 107.7 185.6 104.7 185.1C82.7 181.6 60.3 175.9 59.0 173.4C58.8 173.1 58.7 171.9 58.7 170.7C58.6 167.5 58.4 167.1 56.7 166.7C54.5 166.1 53.9 165.1 54.0 161.9C54.1 159.8 54.0 159.0 53.3 157.3C52.2 154.5 52.2 153.8 54.0 148.8C54.5 147.5 54.6 145.4 54.6 134.8C54.6 120.8 54.5 121.5 57.9 116.6C59.2 114.9 68.9 105.0 72.9 101.5C75.9 98.8 74.7 95.2 70.1 93.0C68.0 92.0 67.3 91.2 67.3 90.0C67.3 88.8 68.6 86.4 69.6 85.8C71.3 84.8 71.0 82.7 68.8 81.5C66.8 80.3 65.7 78.5 66.3 77.4C67.2 75.7 70.1 73.9 73.2 73.1C75.5 72.5 91.8 72.5 96.0 73.1C97.7 73.3 100.5 73.7 102.4 74.0C104.3 74.2 107.0 74.6 108.4 74.8C112.0 75.3 117.3 76.3 118.4 76.7C119.5 77.2 122.5 77.2 123.7 76.7C124.2 76.5 126.1 76.4 127.9 76.4C129.7 76.4 131.8 76.2 132.5 76.0C133.3 75.8 136.1 75.6 138.8 75.6C143.5 75.6 143.9 75.5 147.3 74.4C156.6 71.3 180.2 64.7 196.2 60.8C210.3 57.3 211.0 57.1 211.0 56.5C211.0 55.9 212.3 55.4 213.8 55.4C215.0 55.4 217.6 54.7 219.3 53.9C219.9 53.7 221.4 53.3 222.7 53.1C224.1 52.8 225.1 52.5 225.1 52.3C225.1 51.8 228.1 51.1 231.0 50.9C232.2 50.8 233.2 50.6 233.3 50.4C233.4 50.3 234.4 50.0 235.5 49.8C236.5 49.7 240.0 49.1 243.1 48.5C246.3 47.9 250.9 47.2 253.5 47.0C256.1 46.7 261.0 46.1 264.4 45.7C272.8 44.5 286.2 44.1 304.5 44.3C320.6 44.5 326.2 44.9 335.8 46.8C342.8 48.2 347.5 49.5 350.8 51.0C354.5 52.8 357.4 54.1 362.2 56.3C376.3 62.6 396.7 72.7 409.6 79.9C418.7 84.9 422.1 86.6 423.1 86.6C423.6 86.6 424.9 86.9 425.8 87.2C427.0 87.6 429.1 87.9 431.5 88.1C436.6 88.4 441.8 89.1 443.7 89.9C444.8 90.3 446.6 90.5 450.0 90.7C452.6 90.8 457.0 91.1 459.7 91.4C462.4 91.6 466.3 92.0 468.3 92.2C481.3 93.5 490.3 95.5 496.2 98.3C497.9 99.1 500.0 99.9 500.9 100.0C501.8 100.1 502.8 100.3 503.1 100.6C504.3 101.3 506.3 101.7 512.2 102.6C517.5 103.3 520.4 103.8 525.0 104.7C526.0 104.9 527.2 105.3 527.8 105.6C528.3 105.9 530.0 106.3 531.6 106.5C535.9 107.2 540.2 109.5 551.3 117.3C553.7 119.0 557.3 121.1 560.0 122.4C574.0 129.2 586.6 138.2 587.8 142.2C588.0 143.0 588.5 144.1 588.9 144.6C589.3 145.3 589.5 145.7 589.3 146.4C588.9 147.9 589.0 150.4 589.6 154.0C590.1 157.0 590.2 158.4 590.0 164.2L589.7 171.0L592.1 173.3C594.7 175.9 594.8 176.3 593.2 177.6C590.0 180.0 589.6 181.0 590.5 184.0C591.0 185.7 590.8 185.8 586.9 187.2C582.6 188.8 577.2 190.1 573.7 190.5C565.0 191.5 560.9 191.9 556.1 192.3C553.2 192.6 550.1 193.0 549.3 193.1C548.4 193.3 545.0 193.4 541.2 193.3C533.5 193.0 533.2 193.1 533.2 195.2C533.2 196.8 534.5 198.0 537.1 199.1C537.7 199.3 538.5 200.0 538.9 200.5C539.3 201.1 539.9 201.9 540.4 202.3C541.1 203.1 541.3 203.7 540.8 203.7C540.5 203.7 537.1 201.7 536.3 201.0C536.0 200.8 535.0 200.2 534.1 199.7C532.9 199.1 532.2 198.6 531.8 197.7C530.4 194.7 521.4 191.8 520.3 194.0C520.1 194.3 519.7 194.8 519.4 194.9C519.2 195.1 517.5 196.6 515.7 198.3C512.2 201.6 508.5 204.4 506.6 205.2C506.0 205.5 505.0 206.0 504.3 206.4C503.7 206.9 502.5 207.4 501.8 207.6C501.1 207.8 499.8 208.3 499.0 208.6C494.6 210.4 493.5 210.6 485.6 210.6C480.0 210.6 477.7 210.5 476.6 210.1C475.8 209.9 473.8 209.4 472.2 209.1C468.4 208.4 460.1 204.6 456.6 202.0C454.2 200.2 448.6 194.6 446.0 191.4C444.1 189.1 440.7 188.4 439.2 190.0C438.8 190.4 438.1 190.9 437.7 191.0C437.0 191.2 436.2 192.1 435.7 193.5C435.4 194.2 432.2 194.6 425.8 194.5C422.9 194.5 420.2 194.6 419.3 194.8C418.1 195.1 415.9 195.1 409.3 194.8C404.7 194.5 397.2 194.3 392.8 194.3C388.4 194.3 373.9 194.4 360.7 194.4C337.5 194.5 334.8 194.4 325.5 193.5C323.9 193.3 318.5 193.1 313.7 193.0C308.8 192.9 303.3 192.7 301.4 192.5C299.5 192.3 295.2 192.1 291.9 192.0C288.5 191.9 282.3 191.7 278.0 191.5C270.0 191.2 266.7 191.3 263.4 192.0C262.0 192.4 261.4 192.4 261.2 192.1C261.1 191.8 260.1 191.8 257.4 192.1C255.5 192.4 251.1 192.7 247.6 193.0C240.6 193.5 239.2 193.8 237.7 195.1C237.1 195.6 236.3 196.2 236.0 196.3C235.6 196.4 235.3 196.7 235.3 196.9C235.3 197.6 234.7 197.9 232.2 198.2C230.9 198.3 229.1 198.5 228.2 198.6C227.3 198.7 226.3 199.0 225.9 199.3C225.6 199.5 224.5 199.7 223.6 199.7C221.4 199.7 216.5 200.5 213.9 201.3C212.7 201.7 210.4 202.3 208.7 202.7C206.9 203.1 205.3 203.6 204.9 203.7C204.6 203.9 201.4 204.4 197.7 204.8C191.1 205.6 186.1 206.7 184.0 207.8C183.0 208.3 179.4 209.2 173.3 210.4C170.4 211.0 161.8 211.3 157.5 210.9Z';
const GLASS = ['M336.9 96.9C305.4 95.9 261.4 94.1 258.5 93.7C257.9 93.6 254.8 93.4 251.6 93.2C248.3 93.0 243.7 92.7 241.4 92.5C239.0 92.3 233.1 91.9 228.2 91.5C212.4 90.4 189.7 88.1 183.8 87.1C170.3 84.8 171.2 79.8 186.3 73.8C192.7 71.3 202.7 68.2 204.3 68.2C205.6 68.2 206.0 68.1 206.0 67.7C206.0 67.4 207.1 66.9 209.2 66.3C214.9 64.5 216.1 64.3 217.5 64.3C218.5 64.3 219.1 64.1 219.4 63.7C219.7 63.2 220.4 63.1 222.6 63.0C225.0 62.9 225.4 62.8 225.5 62.2C225.6 61.9 226.0 61.6 226.3 61.6C226.6 61.6 228.4 61.2 230.2 60.8C232.0 60.3 234.6 59.9 235.9 59.8C237.3 59.6 238.6 59.4 238.8 59.2C239.0 59.0 240.6 58.5 242.4 58.2C244.2 57.9 246.2 57.5 246.8 57.3C247.4 57.2 249.1 57.0 250.6 56.8C252.0 56.7 253.5 56.5 253.9 56.4C254.6 56.0 258.4 55.5 262.0 55.2C264.5 55.0 264.6 55.0 264.6 55.7C264.6 56.4 264.6 56.4 267.4 56.2C275.4 55.7 275.1 55.7 275.1 54.7C275.1 53.5 275.1 53.5 284.1 53.2C296.4 52.7 311.9 53.2 312.2 54.1C312.2 54.2 313.1 54.4 314.1 54.4C315.1 54.4 315.9 54.5 315.9 54.7C315.9 54.9 316.9 55.0 318.3 55.0C322.9 55.0 329.1 57.1 329.3 58.6C329.4 59.6 329.4 59.6 332.2 59.6C334.7 59.6 335.2 59.8 337.2 60.8C338.5 61.4 339.8 61.9 340.2 61.9C340.7 61.9 340.9 62.2 340.9 63.1C340.9 64.3 340.9 64.3 342.5 64.3C344.1 64.3 344.1 64.3 344.1 65.2C344.1 66.2 344.1 66.2 347.3 66.2L350.4 66.2L350.4 67.9C350.4 69.5 350.4 69.5 352.4 69.5C353.7 69.5 354.3 69.6 354.3 69.9C354.4 70.3 358.0 72.8 359.8 73.8C360.3 74.0 360.6 74.4 360.6 74.9C360.6 75.7 360.7 75.8 361.7 75.8C363.0 75.8 363.2 75.9 367.4 78.6C370.1 80.4 370.1 80.4 370.1 82.0L370.1 83.6L365.5 83.4L360.9 83.2L359.3 84.9C358.4 85.9 357.5 86.6 357.2 86.6C355.8 86.6 353.7 91.9 353.7 95.5L353.7 97.1L346.7 97.1C342.8 97.0 338.4 97.0 336.9 96.9Z'];
const ARCHES_LIP = 'M112 184A54 54 0 0 1 216 184M434 184A54 54 0 0 1 538 184';
const WHEELS = [164, 486];
const SPOKES = [0, 72, 144, 216, 288].flatMap((a) => [a - 7, a + 7]);
const SPOKE = 'M-2.6 -8L-1.6 -31.5H1.6L2.6 -8Z';

const Wheel: React.FC<{ cx: number }> = ({ cx }) => (
  <g transform={`translate(${cx} 168)`}>
    <circle r="44" />
    <circle r="34" opacity="0.6" />
    <g className="xray-spin" opacity="0.45">
      {SPOKES.map((a) => (
        <path key={a} d={SPOKE} transform={`rotate(${a})`} />
      ))}
    </g>
  </g>
);

const PaintedCar: React.FC = () => {
  const base = (import.meta.env.BASE_URL || '/').replace(/\/?$/, '/');
  return (
    <>
      {/* Ground shadow under the photo. */}
      <ellipse cx="324" cy="212" rx="276" ry="8" fill="#000" opacity="0.7" />
      <ellipse cx="164" cy="212" rx="50" ry="5" fill="#000" />
      <ellipse cx="486" cy="212" rx="48" ry="5" fill="#000" />
      <image
        href={`${base}xray/911-turbo-s.webp`}
        x={CAR_PHOTO.x}
        y={CAR_PHOTO.y}
        width={CAR_PHOTO.w}
        height={CAR_PHOTO.h}
        preserveAspectRatio="none"
      />
    </>
  );
};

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
      <path d={ARCHES_LIP} opacity="0.5" />
    </g>

    {/* Exhaust: from the flat-six back to the twin tips under the bumper. */}
    <g className="xp xp-exhaust" data-sys="tune">
      <path d="M96 162c-6 10-10 18-10 22H70" />
      <path d="M140 162c4 10 2 18-6 22H86" />
      <rect x="58" y="180" width="34" height="11" rx="5.5" />
      <path d="M58 186H50" />
    </g>

    {/* Front driveshaft to the front axle (the Turbo S is all-wheel drive). */}
    <g className="xp xp-shaft">
      <path d="M232 166L470 170" strokeDasharray="10 6" />
    </g>

    {/* Gearbox ahead of the engine, and the oil pan under it: fluids. */}
    <g className="xp xp-trans" data-sys="fluids">
      <path d="M168 140h64v24h-48l-16-10z" />
      <path d="M184 140v24M200 140v24M216 140v24" opacity="0.5" />
    </g>
    <g className="xp xp-pan" data-sys="fluids">
      <path d="M80 164h70l-6 10H86z" />
      <path d="M116 184c0 3-2 5-4 5s-4-2-4-5 4-7 4-7 4 4 4 7z" />
    </g>

    {/* Flat-six behind the rear axle. */}
    <g className="xp xp-engine" data-sys="engine">
      <rect x="80" y="126" width="70" height="36" rx="5" />
      <path d="M86 126v-6h58v6" />
      <path d="M94 132v24M108 132v24M122 132v24M136 132v24" opacity="0.6" />
      <circle cx="115" cy="144" r="5" opacity="0.6" />
    </g>
    <g className="xp xp-intake" data-sys="tune">
      <path d="M150 112c-8-4-30-4-46 0l2 8c14-3 30-3 42 0z" />
      <path d="M110 110v10M122 109v10M134 110v10" opacity="0.5" />
    </g>

    {/* ECU under the dash. */}
    <g className="xp xp-ecu" data-sys="tune">
      <rect x="418" y="110" width="28" height="18" rx="3" />
      <path d="M423 110v-4M430 110v-4M437 110v-4M443 110v-4M423 128v4M430 128v4M437 128v4M443 128v4" />
    </g>

    {/* Battery, in the front trunk. */}
    <g className="xp xp-battery" data-sys="battery">
      <rect x="526" y="140" width="22" height="16" rx="2" />
      <path d="M530 140v-4h4v4M540 140v-4h4v4M531 148h5M533.5 145.5v5M539 148h5" />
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
        <Wheel cx={cx} />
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
