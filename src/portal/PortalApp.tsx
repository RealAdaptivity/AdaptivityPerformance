import React, { useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { Phone } from 'lucide-react';
import { supabase } from '../services/supabaseClient';
import { clearPortalViewMode, fetchPortalProfile, signOutPortal, type PortalProfile } from './portalAuth';
import { TechPortal } from './tech/TechPortal';
import { TechSetPassword } from './TechSetPassword';
import { TechLogin } from './TechLogin';
import { linkApprovedTechApplication } from '../services/techApplications';
import { SITE_PHONE_DISPLAY, SITE_PHONE_TEL } from '../site/seo';

/**
 * /portal and /login: the technician portal. Technicians sign in here to see
 * their jobs (imported from Square Appointments and added in /admin), claim
 * open ones, take payment on Square and send receipts.
 *
 * Customer accounts stay closed: customers book on the Square booking page and
 * the shop handles everything else, so a customer session is signed out and
 * shown how to reach us. Admins can open the portal as a technician, with a
 * link back to the dispatch console at /admin.
 *
 * Password emails (tech invites and resets) land here too, so a visitor
 * arriving from one chooses a password first.
 */

function readPasswordLinkFlag(): boolean {
  if (typeof window === 'undefined') return false;
  if (new URLSearchParams(window.location.search).get('techInvite') === '1') return true;
  const hash = window.location.hash.startsWith('#') ? window.location.hash.slice(1) : window.location.hash;
  const type = new URLSearchParams(hash).get('type')?.toLowerCase();
  return type === 'invite' || type === 'recovery' || type === 'signup';
}

function clearPasswordLinkFlag() {
  if (typeof window === 'undefined') return;
  const params = new URLSearchParams(window.location.search);
  if (!params.has('techInvite')) return;
  params.delete('techInvite');
  const qs = params.toString();
  window.history.replaceState({}, '', qs ? `${window.location.pathname}?${qs}` : window.location.pathname);
}

async function loadProfile(user: User): Promise<PortalProfile | null> {
  try {
    await linkApprovedTechApplication();
  } catch {
    /* no approved application for this login */
  }
  return fetchPortalProfile(user.id);
}

export const PortalApp: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<PortalProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [profileLoading, setProfileLoading] = useState(false);
  const [settingPassword, setSettingPassword] = useState(() => readPasswordLinkFlag());
  const [initialTab, setInitialTab] = useState('jobs');
  const [notTech, setNotTech] = useState(false);

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      setUser(data.session?.user ?? null);
      setLoading(false);
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      setUser(session?.user ?? null);
      if (event === 'PASSWORD_RECOVERY') setSettingPassword(true);
    });
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) {
      setProfile(null);
      return;
    }
    let cancelled = false;
    setProfileLoading(true);
    void loadProfile(user).then(async (next) => {
      if (cancelled) return;
      /* Only technicians and admins use the portal. Anyone else (an old
         customer account) is signed out and told how to reach us. */
      if (!settingPassword && next && next.role !== 'tech' && next.role !== 'admin') {
        await signOutPortal();
        setNotTech(true);
        setProfile(null);
      } else {
        setProfile(next);
      }
      setProfileLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [user, settingPassword]);

  const handleSignOut = async () => {
    clearPortalViewMode();
    clearPasswordLinkFlag();
    setSettingPassword(false);
    await signOutPortal();
    setUser(null);
    setProfile(null);
  };

  if (loading || (user && profileLoading && !settingPassword)) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center text-slate-600 text-sm">
        Loading…
      </div>
    );
  }

  if (user && settingPassword) {
    return (
      <TechSetPassword
        email={user.email}
        onDone={() => {
          clearPasswordLinkFlag();
          setSettingPassword(false);
          setInitialTab('settings');
          void loadProfile(user).then(setProfile);
        }}
      />
    );
  }

  if (!user || !profile) {
    return <TechLogin notice={notTech ? <NotATechNotice /> : null} />;
  }

  return (
    <TechPortal
      profile={profile}
      onSignOut={() => void handleSignOut()}
      adminViewAs={profile.role === 'admin' ? 'tech' : undefined}
      initialTab={initialTab}
    />
  );
};

const NotATechNotice: React.FC = () => (
  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700 space-y-2">
    <p>
      <strong className="text-slate-900">This login is for technicians.</strong> Customer accounts are closed —
      to book or check on a visit, call us.
    </p>
    <a href={SITE_PHONE_TEL} className="inline-flex items-center gap-1.5 font-bold text-blue-700">
      <Phone className="h-4 w-4" aria-hidden="true" /> {SITE_PHONE_DISPLAY}
    </a>
  </div>
);
