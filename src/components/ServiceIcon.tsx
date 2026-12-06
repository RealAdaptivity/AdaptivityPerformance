import React from 'react';

/* One drawn icon per bookable service, in the same 24px, 1.75-stroke line
   style as the lucide icons used elsewhere, so the services list and the
   homepage cards share a set instead of mixing in emoji. Colour comes from
   currentColor: set it on the parent (text-brand). */

const GEAR =
  'M18.74 9.47L19.1 10.82L21.42 10.75L21.42 13.25L19.1 13.18L18.56 14.97L17.86 16.19L19.54 17.78L17.78 19.54L16.19 17.86L14.53 18.74L13.18 19.1L13.25 21.42L10.75 21.42L10.82 19.1L9.03 18.56L7.81 17.86L6.22 19.54L4.46 17.78L6.14 16.19L5.26 14.53L4.9 13.18L2.58 13.25L2.58 10.75L4.9 10.82L5.44 9.03L6.14 7.81L4.46 6.22L6.22 4.46L7.81 6.14L9.47 5.26L10.82 4.9L10.75 2.58L13.25 2.58L13.18 4.9L14.97 5.44L16.19 6.14L17.78 4.46L19.54 6.22L17.86 7.81Z';

const TREAD =
  'M21.18 14.46L19.05 13.89M18.72 18.72L17.16 17.16M14.46 21.18L13.89 19.05M9.54 21.18L10.11 19.05M5.28 18.72L6.84 17.16M2.82 14.46L4.95 13.89M2.82 9.54L4.95 10.11M5.28 5.28L6.84 6.84M9.54 2.82L10.11 4.95M14.46 2.82L13.89 4.95M18.72 5.28L17.16 6.84M21.18 9.54L19.05 10.11';

const ICONS: Record<string, React.ReactNode> = {
  // Handheld scan tool: screen with a live trace, two buttons, OBD lead.
  diagnostic: (
    <>
      <rect x="5" y="2" width="14" height="15" rx="2.5" />
      <rect x="8" y="5" width="8" height="5" rx="0.75" />
      <path d="M9 8h1.5l1-1.75 1.25 3 .75-1.25H15" />
      <path d="M9.5 13.5h.01M14.5 13.5h.01" strokeWidth="2.25" />
      <path d="M12 17v2.5a1.5 1.5 0 0 0 1.5 1.5H18" />
    </>
  ),
  // Oil can with a drop leaving the spout.
  oil_change: (
    <>
      <path d="M4 10h8l2.5 2.5V18a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1z" />
      <path d="M6.5 10V7.5h3V10" />
      <path d="M14.5 14l6-4" />
      <path d="M20.5 18.25a1.25 1.25 0 0 1-2.5 0c0-.9 1.25-2.25 1.25-2.25s1.25 1.35 1.25 2.25z" />
    </>
  ),
  // Vented rotor with the caliper clamped over the top right.
  brakes: (
    <>
      <circle cx="11" cy="13" r="8" />
      <circle cx="11" cy="13" r="2.5" />
      <path d="M11 6.5v1M17.5 13h-1M11 19.5v-1M4.5 13h1" />
      <path d="M14.2 3.4a10.5 10.5 0 0 1 6.4 6.4l-3 1a7.3 7.3 0 0 0-4.4-4.4z" />
    </>
  ),
  // Gear with a fluid drop at its centre.
  transmission_oil: (
    <>
      <path d={GEAR} />
      <path d="M14 13.4a2 2 0 0 1-4 0c0-1.4 2-3.6 2-3.6s2 2.2 2 3.6z" />
    </>
  ),
  // Diff housing on the axle: bolted cover, flanges at each end.
  differential: (
    <>
      <path d="M2 12h4M18 12h4M2 9.5v5M22 9.5v5" />
      <circle cx="12" cy="12" r="6" />
      <circle cx="12" cy="12" r="2" />
      <path d="M12 7.5h.01M16.5 12h.01M12 16.5h.01M7.5 12h.01" strokeWidth="2.25" />
    </>
  ),
  // Car battery with posts and polarity marks.
  battery: (
    <>
      <rect x="2" y="7" width="20" height="13" rx="2" />
      <path d="M5.5 7V4.5h3V7M15.5 7V4.5h3V7" />
      <path d="M5.5 13.5h3M7 12v3M15.5 13.5h3" />
    </>
  ),
  // Snowflake for the A/C.
  ac_service: (
    <>
      <path d="M12 2v20M3.34 7l17.32 10M3.34 17l17.32-10" />
      <path d="M9.5 3.5 12 6l2.5-2.5M9.5 20.5 12 18l2.5 2.5" />
      <path d="M3.6 10.4 7 9.5 6.1 6.1M20.4 13.6 17 14.5l.9 3.4M3.6 13.6 7 14.5l-.9 3.4M20.4 10.4 17 9.5l.9-3.4" />
    </>
  ),
  // Coil-over: spring wound around the shock body between two seats.
  suspension: (
    <>
      <path d="M7 3.5h10M7 20.5h10" />
      <path d="M12 3.5V6M12 18v2.5" />
      <path d="M8.5 6l7 2-7 2 7 2-7 2 7 2-7 2" />
    </>
  ),
  // Muffler and tailpipe with exhaust puffs.
  exhaust_repair: (
    <>
      <rect x="2" y="9" width="11" height="7" rx="3.5" />
      <path d="M13 12.5h5M18 10.5v4" />
      <circle cx="20.5" cy="8" r="1.25" />
      <circle cx="18.25" cy="4.5" r="1.75" />
    </>
  ),
  // Coolant symbol: thermometer standing in waves.
  cooling_system: (
    <>
      <path d="M10 13.5V4a2 2 0 0 1 4 0v9.5a3.5 3.5 0 1 1-4 0z" />
      <path d="M12 8v7" />
      <path d="M2 21c1.5 0 1.5-1 3-1s1.5 1 3 1M16 21c1.5 0 1.5-1 3-1s1.5 1 3 1" />
    </>
  ),
  // Belt running over two pulleys.
  belts_hoses: (
    <>
      <circle cx="7.5" cy="7.5" r="4.5" />
      <circle cx="17" cy="16.5" r="3.5" />
      <circle cx="7.5" cy="7.5" r="1.25" />
      <circle cx="17" cy="16.5" r="1" />
      <path d="M4.66 10.99 14.79 19.22M10.84 4.48l8.75 9.67" />
    </>
  ),
  // Spark plug with a spark at the gap.
  ignition: (
    <>
      <path d="M12 2v3" />
      <rect x="10" y="5" width="4" height="5.5" rx="1" />
      <path d="M8.5 10.5h7v3h-7z" />
      <path d="M10.25 13.5V17h3.5v-3.5M10.25 15.25h3.5" />
      <path d="M12 17v2.5h2.5" />
      <path d="M17.5 18l2-1M17.5 21l2 1M18 19.5h2.5" />
    </>
  ),
  // Fuel pump with hose and nozzle.
  fuel_system: (
    <>
      <path d="M4 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M2.5 21h13" />
      <rect x="6.5" y="6" width="5" height="4" rx="0.75" />
      <path d="M14 9h2a2 2 0 0 1 2 2v5.5a1.5 1.5 0 0 0 3 0V8.5L18.5 6" />
    </>
  ),
  // Tyre with tread blocks and hub.
  tires: (
    <>
      <circle cx="12" cy="12" r="9.5" />
      <circle cx="12" cy="12" r="5" />
      <circle cx="12" cy="12" r="1.5" />
      <path d={TREAD} />
    </>
  ),
  // Tyre seen head-on, on its centre line, with alignment arrows either side.
  wheel_service: (
    <>
      <rect x="8.5" y="3" width="7" height="18" rx="3" />
      <path d="M12 1v2M12 21v2" />
      <path d="M8.5 8h7M8.5 12h7M8.5 16h7" />
      <path d="M1.5 12h4.5M3.5 10l-2 2 2 2M22.5 12H18M20.5 10l2 2-2 2" />
    </>
  ),
  // Tach with the needle swung into the red.
  performance_tune: (
    <>
      <path d="M3.5 17a8.5 8.5 0 1 1 17 0" />
      <path d="M6.5 13.5l1 .6M8.6 10.3l.7.9M12 8.5V10" />
      <path d="M18.51 11.54A8.5 8.5 0 0 1 20.21 14.8" strokeWidth="3.25" strokeLinecap="butt" />
      <path d="M12 17l3.9-3.9" />
      <circle cx="12" cy="17" r="1.5" />
      <path d="M3 21h18" />
    </>
  ),
  // Cone filter on the intake pipe, air drawn in from the left.
  intake_exhaust_upgrade: (
    <>
      <path d="M5 5.5v13l7-2.5V8z" />
      <path d="M7.5 6.5v11M10 7.4v9.2" />
      <path d="M12 9.5h5a3 3 0 0 1 3 3V21" />
      <path d="M12 14.5h3.5a1 1 0 0 1 1 1V21" />
      <path d="M1 9h2M1 12h2M1 15h2" />
    </>
  ),
};

/** Wrench, for anything without its own drawing. */
const FALLBACK = (
  <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
);

export const ServiceIcon: React.FC<{ serviceId: string; className?: string }> = ({
  serviceId,
  className = 'w-6 h-6',
}) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.75}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
    focusable="false"
  >
    {ICONS[serviceId] ?? FALLBACK}
  </svg>
);
