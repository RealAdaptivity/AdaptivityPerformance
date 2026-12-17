import React, { useCallback, useEffect, useState } from 'react';
import {
  BadgeDollarSign,
  Building2,
  FileText,
  Inbox,
  ReceiptText,
  LineChart,
  Loader2,
  LogOut,
  Package,
  Radio,
  Search,
  Shield,
  Sparkles,
  UserPlus,
  Users,
} from 'lucide-react';
import { supabase } from '../services/supabaseClient';
import {
  bootstrapFirstAdmin,
  fetchAdminProfile,
  fetchHasAdminUser,
  isAdminProfile,
  signInAdmin,
  signOutAdmin,
  type AdminProfile,
} from '../services/adminAuth';
import { AdminLogin } from './AdminLogin';
import { DispatchConsole } from './DispatchConsole';
import { PartnersAdmin } from './PartnersAdmin';
import { PartsExpensesAdmin } from './PartsExpensesAdmin';
import { PnLDashboard } from './PnLDashboard';
import { GrowthAdmin } from './GrowthAdmin';
import { TechApplicationsAdmin } from './TechApplicationsAdmin';
import { AddTechnicianForm } from './AddTechnicianForm';
import { AdminContractorAgreementsTab } from './AdminContractorAgreementsTab';
import { QuotesAdmin } from './QuotesAdmin';
import { AdminsAdmin } from './AdminsAdmin';
import { ResearchAdmin } from './ResearchAdmin';
import { ReceiptsAdmin } from './ReceiptsAdmin';
import { CustomersAdmin } from './CustomersAdmin';
import { InboxAdmin } from './InboxAdmin';
import { countNewInquiries } from '../services/inbox';

type AdminTab = 'dispatch' | 'customers' | 'inbox' | 'quotes' | 'receipts' | 'research' | 'techs' | 'partners' | 'agreements' | 'pnl' | 'expenses' | 'growth' | 'admins';

export const AdminApp: React.FC = () => {
  const [profile, setProfile] = useState<AdminProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [needsBootstrap, setNeedsBootstrap] = useState<boolean | null>(null);
  const [adminTab, setAdminTab] = useState<AdminTab>('dispatch');
  const [techApplicationsVersion, setTechApplicationsVersion] = useState(0);
  /* A quote's "Paid → receipt" button opens the Receipts tab on that quote. */
  const [receiptQuoteId, setReceiptQuoteId] = useState<string | null>(null);
  const clearReceiptQuote = useCallback(() => setReceiptQuoteId(null), []);
  /* Messages waiting on a reply, shown on the Inbox tab. */
  const [inboxNew, setInboxNew] = useState(0);
  const refreshInboxCount = useCallback(() => {
    void countNewInquiries().then(setInboxNew);
  }, []);
  const isAdmin = isAdminProfile(profile);
  useEffect(() => {
    if (!isAdmin) return;
    refreshInboxCount();
    const t = window.setInterval(refreshInboxCount, 60_000);
    return () => window.clearInterval(t);
  }, [isAdmin, refreshInboxCount]);

  const refreshProfile = useCallback(async () => {
    const next = await fetchAdminProfile();
    setProfile(next);
    return next;
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const [has] = await Promise.all([fetchHasAdminUser(), refreshProfile()]);
      if (cancelled) return;
      setNeedsBootstrap(!has);
      setLoading(false);
    })();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      void refreshProfile();
    });
    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, [refreshProfile]);

  const handleBootstrap = async (params: {
    email: string;
    password: string;
    fullName: string;
    bootstrapCode: string;
  }) => {
    setAuthError(null);
    try {
      await bootstrapFirstAdmin(params);
      setNeedsBootstrap(false);
      setAuthError(null);
      const { error } = await signInAdmin(params.email, params.password);
      if (error) {
        setAuthError(`Account created. Sign in failed: ${error.message}`);
        return;
      }
      await refreshProfile();
    } catch (e) {
      setAuthError(e instanceof Error ? e.message : 'Could not create admin account');
    }
  };

  const handleLogin = async (email: string, password: string) => {
    setAuthError(null);
    const { error } = await signInAdmin(email, password);
    if (error) {
      setAuthError(error.message);
      return;
    }
    const next = await refreshProfile();
    if (!isAdminProfile(next)) {
      await signOutAdmin();
      setAuthError('This account is not authorized for dispatch admin.');
    }
  };

  const handleSignOut = async () => {
    await signOutAdmin();
    setProfile(null);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#090a0f] flex items-center justify-center text-slate-400">
        <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
      </div>
    );
  }

  if (!isAdminProfile(profile)) {
    return (
      <AdminLogin
        error={authError}
        onSubmit={handleLogin}
        onBootstrap={handleBootstrap}
        needsBootstrap={needsBootstrap}
        onBackToSite={() => {
          window.location.href = '/';
        }}
      />
    );
  }

  const tabs: { id: AdminTab; label: string; icon?: React.ReactNode; activeClass: string }[] = [
    { id: 'dispatch', label: 'Dispatch', activeClass: 'bg-blue-500 text-white' },
    {
      id: 'customers',
      label: 'Customers',
      icon: <Users className="w-3 h-3" />,
      activeClass: 'bg-blue-600 text-white',
    },
    {
      id: 'inbox',
      label: inboxNew > 0 ? `Inbox (${inboxNew})` : 'Inbox',
      icon: <Inbox className="w-3 h-3" />,
      activeClass: 'bg-blue-600 text-white',
    },
    {
      id: 'quotes',
      label: 'Quotes',
      icon: <ReceiptText className="w-3 h-3" />,
      activeClass: 'bg-sky-600 text-white',
    },
    {
      id: 'receipts',
      label: 'Receipts',
      icon: <BadgeDollarSign className="w-3 h-3" />,
      activeClass: 'bg-emerald-600 text-white',
    },
    {
      id: 'research',
      label: 'Research',
      icon: <Search className="w-3 h-3" />,
      activeClass: 'bg-blue-600 text-white',
    },
    {
      id: 'techs',
      label: 'Techs',
      icon: <UserPlus className="w-3 h-3" />,
      activeClass: 'bg-emerald-600 text-white',
    },
    {
      id: 'partners',
      label: 'Partners',
      icon: <Building2 className="w-3 h-3" />,
      activeClass: 'bg-sky-600 text-white',
    },
    {
      id: 'agreements',
      label: 'Agreements',
      icon: <FileText className="w-3 h-3" />,
      activeClass: 'bg-teal-600 text-white',
    },
    {
      id: 'pnl',
      label: 'P&L',
      icon: <LineChart className="w-3 h-3" />,
      activeClass: 'bg-violet-600 text-white',
    },
    {
      id: 'expenses',
      label: 'Expenses',
      icon: <Package className="w-3 h-3" />,
      activeClass: 'bg-amber-600 text-white',
    },
    {
      id: 'growth',
      label: 'Growth',
      icon: <Sparkles className="w-3 h-3" />,
      activeClass: 'bg-fuchsia-600 text-white',
    },
    {
      id: 'admins',
      label: 'Admins',
      icon: <Shield className="w-3 h-3" />,
      activeClass: 'bg-slate-600 text-white',
    },
  ];

  return (
    <div className="min-h-screen bg-[#090a0f] text-slate-100 flex flex-col font-sans">
      <header className="border-b border-white/10 bg-[#0b0c10]/95 backdrop-blur sticky top-0 z-20">
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center shrink-0">
              <Radio className="w-4 h-4 text-white" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-extrabold tracking-tight truncate">
                ADAPTIVITY <span className="text-blue-500">DISPATCH</span>
              </p>
              <p className="text-[10px] text-slate-500 uppercase tracking-widest font-semibold">
                Service director console
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden md:flex rounded-lg border border-white/10 p-0.5 bg-[#12141c] overflow-x-auto max-w-[min(100vw-12rem,55rem)]">
              {tabs.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setAdminTab(t.id)}
                  className={`px-2.5 py-1 text-[11px] font-bold rounded-md inline-flex items-center gap-1 shrink-0 ${
                    adminTab === t.id ? t.activeClass : 'text-slate-400'
                  }`}
                >
                  {t.icon}
                  {t.label}
                </button>
              ))}
            </div>
            <span className="hidden 2xl:flex items-center gap-1.5 text-xs text-slate-400">
              <Shield className="w-3.5 h-3.5 text-emerald-400" />
              {profile.fullName || profile.email}
            </span>
            <button
              type="button"
              onClick={() => {
                window.location.href = '/';
              }}
              className="text-xs text-slate-400 hover:text-white transition-colors"
            >
              Public site
            </button>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300 hover:text-white border border-white/10 rounded-lg px-3 py-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign out
            </button>
          </div>
        </div>
        <div className="md:hidden px-4 pb-2 flex gap-1 overflow-x-auto">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setAdminTab(t.id)}
              className={`px-2.5 py-1 text-[11px] font-bold rounded-md shrink-0 ${
                adminTab === t.id ? t.activeClass : 'text-slate-400 border border-white/10'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </header>
      {adminTab === 'dispatch' ? (
        <DispatchConsole />
      ) : adminTab === 'inbox' ? (
        <InboxAdmin adminId={profile.id} onChanged={refreshInboxCount} />
      ) : adminTab === 'techs' ? (
        <div className="max-w-3xl mx-auto w-full px-4 py-6">
          <h1 className="text-lg font-extrabold text-white mb-1">Technicians</h1>
          <p className="text-xs text-slate-400 mb-4">
            Onboard a technician directly, or approve one who applied on the website. Either way they get a
            password-setup email, then sign the contractor agreement and insurance disclosure in the app before
            they can be dispatched.
          </p>
          <section className="mb-8">
            <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">Onboard a technician</h2>
            <AddTechnicianForm onAdded={() => setTechApplicationsVersion((v) => v + 1)} />
          </section>
          <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">Applications</h2>
          <TechApplicationsAdmin key={techApplicationsVersion} />
        </div>
      ) : adminTab === 'partners' ? (
        <div className="max-w-4xl mx-auto w-full px-4 py-6">
          <h1 className="text-lg font-extrabold text-white mb-4">Shop & garage partners</h1>
          <PartnersAdmin />
        </div>
      ) : adminTab === 'agreements' ? (
        <div className="max-w-4xl mx-auto w-full px-4 py-6">
          <AdminContractorAgreementsTab />
        </div>
      ) : adminTab === 'pnl' ? (
        <div className="max-w-4xl mx-auto w-full px-4 py-6">
          <h1 className="text-lg font-extrabold text-white mb-4">P&amp;L</h1>
          <PnLDashboard />
        </div>
      ) : adminTab === 'quotes' ? (
        <div className="max-w-3xl mx-auto w-full px-4 py-6">
          <QuotesAdmin
            onMakeReceipt={(id) => {
              setReceiptQuoteId(id);
              setAdminTab('receipts');
            }}
          />
        </div>
      ) : adminTab === 'customers' ? (
        <div className="max-w-3xl mx-auto w-full px-4 py-6">
          <CustomersAdmin />
        </div>
      ) : adminTab === 'receipts' ? (
        <div className="max-w-3xl mx-auto w-full px-4 py-6">
          <ReceiptsAdmin startFromQuoteId={receiptQuoteId} onStarted={clearReceiptQuote} />
        </div>
      ) : adminTab === 'research' ? (
        <div className="max-w-3xl mx-auto w-full px-4 py-6">
          <ResearchAdmin />
        </div>
      ) : adminTab === 'admins' ? (
        <div className="max-w-3xl mx-auto w-full px-4 py-6">
          <h1 className="text-lg font-extrabold text-white mb-4">Admins</h1>
          <AdminsAdmin currentAdminId={profile.id} />
        </div>
      ) : adminTab === 'expenses' ? (
        <div className="max-w-3xl mx-auto w-full px-4 py-6">
          <h1 className="text-lg font-extrabold text-white mb-4">Parts expenses</h1>
          <PartsExpensesAdmin />
        </div>
      ) : (
        <div className="max-w-3xl mx-auto w-full px-4 py-6">
          <h1 className="text-lg font-extrabold text-white mb-4">Growth</h1>
          <GrowthAdmin />
        </div>
      )}
    </div>
  );
};
