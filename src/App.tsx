import { useEffect, useState, lazy, Suspense } from 'react';
import { BookingProvider } from './context/BookingContext';
import { Navbar } from './components/Navbar';
import { StickyMobileActionBar } from './components/StickyMobileActionBar';
import { Footer } from './components/Footer';
import { CookieConsentBanner } from './components/CookieConsentBanner';
import { isNativeShell } from './site/nativeShell';
import { useAdminConsoleRoute } from './admin/adminRoute';
import { usePortalRoute } from './portal/portalRoute';

// Admin & Portal are only reached on their own routes — code-split so marketing
// visitors never download them.
const AdminApp = lazy(() => import('./admin/AdminApp').then((m) => ({ default: m.AdminApp })));
const PortalApp = lazy(() => import('./portal/PortalApp').then((m) => ({ default: m.PortalApp })));

// Modals are code-split: none of them is needed to paint a landing page. Each
// mounts only while open, so the chunk is fetched on the click that needs it.
const RepairTrackerDemo = lazy(() => import('./components/RepairTrackerDemo').then((m) => ({ default: m.RepairTrackerDemo })));
const TechRecruitmentModal = lazy(() => import('./components/TechRecruitmentModal').then((m) => ({ default: m.TechRecruitmentModal })));
const PartnerApplyModal = lazy(() => import('./components/PartnerApplyModal').then((m) => ({ default: m.PartnerApplyModal })));
const MembershipModal = lazy(() => import('./components/MembershipModal').then((m) => ({ default: m.MembershipModal })));
const WarrantyModal = lazy(() => import('./components/WarrantyModal').then((m) => ({ default: m.WarrantyModal })));
const ReferralModal = lazy(() => import('./components/ReferralModal').then((m) => ({ default: m.ReferralModal })));
const MarketingPage = lazy(() => import('./pages/MarketingPages').then((m) => ({ default: m.MarketingPage })));
const ReferralLandingPage = lazy(() => import('./pages/ReferralLandingPage').then((m) => ({ default: m.ReferralLandingPage })));
import { HomePage } from './pages/HomePage';
import { navigateSite, useSitePage, useSitePathname } from './site/siteRoute';
import {
  applyDocumentSeo,
  cityFromPath,
  citySeo,
  SITE_FAQS,
  setRobots,
  PAGE_SEO,
} from './site/seo';
import { CityLandingPage } from './pages/CityLandingPage';
import { referralCodeFromPath } from './site/routePaths';
import { serviceCityFromPath, serviceCityFaqs, serviceCityMeta } from './site/localSeo';
import { applyJsonLd, cityJsonLd, serviceCityJsonLd } from './site/structuredData';
import { ServiceCityPage } from './pages/ServiceCityPage';
import { AdLandingPage } from './pages/AdLandingPage';
import { adLandingFromPath, adLandingMeta } from './site/adLandings';
import { CONVERSION_EVENTS, trackEvent } from './site/analytics';
import { prefersDialing } from './site/callToBook';
import { SITE_PHONE_TEL } from './site/seo';
import { CallToBookDialog } from './components/CallToBookDialog';
import type { BookingPrefill } from './site/homeContent';

function MainAppContent() {
  const page = useSitePage();
  const pathname = useSitePathname();
  const cityLanding = cityFromPath(pathname);
  const serviceCity = serviceCityFromPath(pathname);
  const adLanding = adLandingFromPath(pathname);
  const referralCode = referralCodeFromPath(pathname);

  useEffect(() => {
    if (page === 'adLanding' && adLanding) {
      applyDocumentSeo(adLandingMeta(adLanding));
      setRobots('noindex,nofollow');
      applyJsonLd([]);
      return;
    }
    setRobots('index,follow');
    if (page === 'city' && cityLanding) {
      applyDocumentSeo(citySeo(cityLanding));
      applyJsonLd(cityJsonLd(cityLanding, SITE_FAQS.slice(0, 6)));
      return;
    }
    if (page === 'serviceCity' && serviceCity) {
      const { service, city } = serviceCity;
      applyDocumentSeo(serviceCityMeta(service, city));
      applyJsonLd(serviceCityJsonLd(service, city, serviceCityFaqs(service, city)));
      return;
    }
    applyJsonLd([]);
    if (page === 'referral') {
      return;
    }
    applyDocumentSeo(PAGE_SEO[page as keyof typeof PAGE_SEO] || PAGE_SEO.home);
  }, [page, cityLanding, serviceCity, adLanding]);

  /* Bookings are taken by phone, not online. Every "book" button on the site
     calls callToBook: a phone dials the shop at once, and anything else gets
     the number in CallToBookDialog. The online form (BookingModal) is still
     used by the dispatch console for bookings staff take over the phone. */
  const [callDialog, setCallDialog] = useState<{ referralCode?: string } | null>(null);
  const [isTrackerOpen, setIsTrackerOpen] = useState(false);
  const [isRecruitmentOpen, setIsRecruitmentOpen] = useState(false);
  const [isPartnerApplyOpen, setIsPartnerApplyOpen] = useState(false);
  const [isMembershipOpen, setIsMembershipOpen] = useState(false);
  const [isWarrantyOpen, setIsWarrantyOpen] = useState(false);
  const [isReferralOpen, setIsReferralOpen] = useState(false);
  const [selectedMembershipPlan, setSelectedMembershipPlan] = useState<'basic' | 'vip' | 'fleet'>('vip');
  /* Nothing sets this: the homepage hero took a mobile/shop callback but never
     called it, so it has always been 'mobile'. Kept as state for the pages that
     read it. */
  const [activeServiceMode] = useState<'mobile' | 'shop'>('mobile');

  // Legacy #hash links on `/` → real pages
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const hash = window.location.hash.replace(/^#/, '');
    if (!hash) return;
    const path = window.location.pathname.replace(/\/$/, '') || '/';
    const base = (import.meta.env.BASE_URL || '/').replace(/\/$/, '');
    const atHome = path === '/' || path === '' || path === base;
    if (!atHome) return;
    const map: Record<string, Parameters<typeof navigateSite>[0]> = {
      about: 'about',
      future: 'about',
      services: 'services',
      contact: 'contact',
      estimator: 'services',
      membership: 'membership',
      diagnostics: 'diagnostics',
      partners: 'partners',
      area: 'coverage',
      performance: 'performance',
      join: 'join',
      careers: 'careers',
      'want-to-teach': 'wantToTeach',
      teach: 'wantToTeach',
      learn: 'learn',
      train: 'learn',
      training: 'learn',
      faq: 'faq',
    };
    const target = map[hash];
    if (target) navigateSite(target, { replace: true, hash: hash === 'future' ? 'future' : undefined });
  }, []);

  // Scroll to in-page hash after route change (e.g. /about#our-work). The page
  // is a lazy chunk, so the target may not exist yet: keep looking briefly.
  useEffect(() => {
    const hash = window.location.hash.replace(/^#/, '');
    if (!hash) return;
    let tries = 0;
    let t = 0;
    const scrollWhenReady = () => {
      const el = document.getElementById(hash);
      if (el) el.scrollIntoView({ behavior: 'smooth' });
      else if (++tries < 25) t = window.setTimeout(scrollWhenReady, 100);
    };
    t = window.setTimeout(scrollWhenReady, 80);
    return () => window.clearTimeout(t);
  }, [page]);

  const callToBook = (
    source: string,
    opts: { referralCode?: string; attribution?: Record<string, string | undefined> } = {}
  ) => {
    const attribution = Object.fromEntries(
      Object.entries(opts.attribution ?? {}).filter((e): e is [string, string] => typeof e[1] === 'string')
    );
    trackEvent(CONVERSION_EVENTS.callClicked, {
      source,
      page,
      ...(pathname !== '/' ? { path: pathname } : {}),
      ...(opts.referralCode ? { referred: true } : {}),
      ...attribution,
    });
    /* A referral code has to be read out on the call, so a referred visitor
       always sees it on screen first, phone or not. */
    if (prefersDialing() && !opts.referralCode) {
      window.location.href = SITE_PHONE_TEL;
      return;
    }
    setCallDialog({ referralCode: opts.referralCode });
  };

  const openBooking = (opts?: {
    referralCode?: string;
    source?: string;
    /** Extra attribution (city, service, landing, utm_*) forwarded to analytics. */
    [key: string]: string | undefined;
  }) => {
    const { referralCode, source, ...attribution } = opts ?? {};
    callToBook(source ?? 'site', { referralCode, attribution });
  };

  /* Only the source goes to analytics — never the ZIP or anything else the
     visitor typed. */
  const openBookingWithPrefill = (_prefill: BookingPrefill, source: string) => {
    callToBook(source);
  };

  const handleOpenMembershipModal = (planId?: 'basic' | 'vip' | 'fleet') => {
    if (planId) setSelectedMembershipPlan(planId);
    setIsMembershipOpen(true);
  };

  const pageActions = {
    onOpenBooking: openBooking,
    onOpenRecruitment: () => setIsRecruitmentOpen(true),
    onOpenPartnerApply: () => setIsPartnerApplyOpen(true),
    onOpenMembership: handleOpenMembershipModal,
    onBookWithEstimate: () => callToBook('estimate'),
    onSelectRecommendedService: () => callToBook('symptom_checker'),
    onBookService: (serviceId: string) => callToBook('service_card', { attribution: { service: serviceId } }),
    onBookAtShop: (partnerId: string) => callToBook('partner_shop', { attribution: { partner: partnerId } }),
    onBookMobileZip: () => callToBook('coverage_zip'),
    activeServiceMode,
  };


  return (
    <div className="min-h-screen bg-[#0b0c10] text-slate-100 flex flex-col font-sans selection:bg-orange-500 selection:text-white">
      {!adLanding && (
      <Navbar
        onOpenBooking={() => openBooking({ source: 'navbar' })}
        onOpenTracker={() => setIsTrackerOpen(true)}
        onOpenRecruitment={() => setIsRecruitmentOpen(true)}
        onOpenPartnerApply={() => setIsPartnerApplyOpen(true)}
        onOpenMembership={() => {
          navigateSite('membership');
          handleOpenMembershipModal('vip');
        }}
      />
      )}

      <main className="flex-grow pb-16 md:pb-0">
        {page === 'adLanding' && adLanding ? (
          <AdLandingPage landing={adLanding} onOpenBooking={openBooking} />
        ) : page === 'home' ? (
          <HomePage onBook={openBookingWithPrefill} />
        ) : page === 'city' && cityLanding ? (
          <CityLandingPage city={cityLanding} onOpenBooking={openBooking} />
        ) : page === 'serviceCity' && serviceCity ? (
          <ServiceCityPage
            service={serviceCity.service}
            city={serviceCity.city}
            onOpenBooking={openBooking}
          />
        ) : page === 'referral' && referralCode ? (
          <Suspense fallback={null}>
            <ReferralLandingPage onOpenBooking={openBooking} />
          </Suspense>
        ) : (
          <Suspense fallback={null}>
            <MarketingPage page={page} actions={pageActions} />
          </Suspense>
        )}
      </main>

      {!adLanding && (
        <>
          <Footer
            onOpenBooking={() => openBooking({ source: 'footer' })}
            onOpenTracker={() => setIsTrackerOpen(true)}
          />
          <StickyMobileActionBar onOpenBooking={() => openBooking({ source: 'sticky_mobile' })} />
        </>
      )}

      {/* Fetched on the interaction that opens them, not on first paint. */}
      <Suspense fallback={null}>
        {isWarrantyOpen && (
        <WarrantyModal
          isOpen={isWarrantyOpen}
          onClose={() => setIsWarrantyOpen(false)}
          onOpenBooking={() => openBooking({ source: 'modal' })}
        />
        )}

        {isReferralOpen && (
        <ReferralModal
          isOpen={isReferralOpen}
          onClose={() => setIsReferralOpen(false)}
        />
        )}

        {callDialog && (
        <CallToBookDialog
          referralCode={callDialog.referralCode}
          onClose={() => setCallDialog(null)}
        />
        )}

        {isTrackerOpen && (
        <RepairTrackerDemo
          isOpen={isTrackerOpen}
          onClose={() => setIsTrackerOpen(false)}
        />
        )}

        {isRecruitmentOpen && (
        <TechRecruitmentModal
          isOpen={isRecruitmentOpen}
          onClose={() => setIsRecruitmentOpen(false)}
        />
        )}

        {isPartnerApplyOpen && (
        <PartnerApplyModal
          isOpen={isPartnerApplyOpen}
          onClose={() => setIsPartnerApplyOpen(false)}
        />
        )}

        {isMembershipOpen && (
        <MembershipModal
          isOpen={isMembershipOpen}
          onClose={() => setIsMembershipOpen(false)}
          initialPlanId={selectedMembershipPlan}
        />
        )}

      </Suspense>
    </div>
  );
}

export function App() {
  const isAdmin = useAdminConsoleRoute();
  const isPortal = usePortalRoute() || isNativeShell();

  const routeFallback = (
    <div className="min-h-screen bg-[#0b0c10] flex items-center justify-center text-slate-400 text-sm animate-pulse">
      Loading…
    </div>
  );

  if (isAdmin) {
    return <Suspense fallback={routeFallback}><AdminApp /></Suspense>;
  }

  if (isPortal) {
    return <Suspense fallback={routeFallback}><PortalApp /></Suspense>;
  }

  return (
    <BookingProvider>
      <MainAppContent />
      <CookieConsentBanner />
    </BookingProvider>
  );
}

export default App;
