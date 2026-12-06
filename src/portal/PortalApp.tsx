import React, { useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { Lock, Phone } from 'lucide-react';
import { supabase } from '../services/supabaseClient';
import { fetchPortalProfile, signOutPortal } from './portalAuth';
import { SITE_PHONE_DISPLAY, SITE_PHONE_TEL } from '../site/seo';

/**
 * /portal and /login. Customer and technician accounts are closed: visits are
 * booked by phone and the shop runs everything from the admin dashboard at
 * /admin. This page says so, and signs out anyone still holding a customer or
 * tech session so the data behind those accounts is not left open in a tab.
 *
 * One thing still happens here: password emails (invites and resets) land on
 * /portal, and /admin has no reset form of its own, so a visitor arriving from
 * one of those links can still choose a password. An admin then goes on to
 * /admin; anyone else is signed out again.
 *
 * The customer and tech portal screens are still in src/portal/customer and
 * src/portal/tech, unreferenced, so they can be brought back if wanted.
 */

function readPasswordLinkFlag(): boolean {
  if (typeof window === 'undefined') return false;
  if (new URLSearchParams(window.location.search).get('techInvite') === '1') return true;
  const hash = window.location.hash.startsWith('#') ? window.location.hash.slice(1) : window.location.hash;
  const type = new URLSearchParams(hash).get('type')?.toLowerCase();
  return type === 'invite' || type === 'recovery' || type === 'signup';
}

function adminUrl(): string {
  const base = import.meta.env.BASE_URL || '/';
  return `${base.endsWith('/') ? base : `${base}/`}admin`;
}

async function isAdmin(user: User): Promise<boolean> {
  const profile = await fetchPortalProfile(user.id);
  return profile?.role === 'admin';
}

export const PortalApp: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [settingPassword, setSettingPassword] = useState(() => readPasswordLinkFlag());
  const [passwordSaved, setPasswordSaved] = useState(false);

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

  /* A signed-in visitor who is not choosing a password: admins belong on
     /admin, and a customer or tech session is ended. */
  useEffect(() => {
    if (!user || settingPassword) return;
    let cancelled = false;
    void (async () => {
      if (await isAdmin(user)) {
        if (!cancelled) window.location.replace(adminUrl());
        return;
      }
      await signOutPortal();
    })();
    return () => {
      cancelled = true;
    };
  }, [user, settingPassword]);

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center text-slate-600 text-sm">
        Loading…
      </div>
    );
  }

  if (user && settingPassword) {
    return (
      <SetPassword
        email={user.email}
        onDone={async () => {
          if (await isAdmin(user)) {
            window.location.replace(adminUrl());
            return;
          }
          await signOutPortal();
          setPasswordSaved(true);
          setSettingPassword(false);
        }}
      />
    );
  }

  return <AccountsClosed passwordSaved={passwordSaved} />;
};

const AccountsClosed: React.FC<{ passwordSaved: boolean }> = ({ passwordSaved }) => (
  <div className="min-h-screen bg-white text-slate-800 flex items-center justify-center p-4">
    <div className="w-full max-w-md bg-slate-50 border border-slate-200 rounded-3xl p-6 sm:p-8 space-y-5 text-center shadow-2xl">
      {passwordSaved && (
        <p className="text-xs text-emerald-700 bg-emerald-500/10 border border-emerald-500/30 rounded-xl px-3 py-2">
          Password saved. If you&rsquo;re staff, ask an admin to give you dashboard access, then sign in
          at {adminUrl()}.
        </p>
      )}
      <h1 className="font-heading text-2xl font-bold text-slate-900">Online accounts are closed</h1>
      <p className="text-sm text-slate-600 leading-relaxed">
        We no longer use customer or technician logins. To book a visit, check on a job or get a copy
        of an invoice, call us.
      </p>
      <a
        href={SITE_PHONE_TEL}
        className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl bg-orange-500 px-5 text-xl font-bold text-white hover:bg-orange-600"
      >
        <Phone className="w-5 h-5" aria-hidden="true" /> {SITE_PHONE_DISPLAY}
      </a>
      <a href={import.meta.env.BASE_URL || '/'} className="inline-block text-sm font-semibold text-slate-700 hover:text-slate-900">
        Back to the website
      </a>
      <p className="pt-2 border-t border-slate-200 text-[11px] text-slate-500">
        Staff: <a href={adminUrl()} className="text-slate-700 hover:text-slate-900 underline">admin sign-in</a>
      </p>
    </div>
  </div>
);

const SetPassword: React.FC<{ email?: string; onDone: () => Promise<void> }> = ({ email, onDone }) => {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 8) return setError('Use at least 8 characters.');
    if (password !== confirm) return setError('The two passwords don’t match.');
    setSaving(true);
    try {
      const { error: err } = await supabase.auth.updateUser({ password });
      if (err) throw err;
      await onDone();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not save password.');
    } finally {
      setSaving(false);
    }
  };

  const input =
    'w-full bg-white border border-slate-200 rounded-xl px-3 py-2.5 text-slate-900 focus:border-orange-500 outline-none';

  return (
    <div className="min-h-screen bg-white text-slate-800 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-slate-50 border border-slate-200 rounded-3xl p-6 sm:p-8 space-y-5 shadow-2xl">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-orange-500/15 border border-orange-500/30 flex items-center justify-center mx-auto">
            <Lock className="w-5 h-5 text-orange-600" aria-hidden="true" />
          </div>
          <h1 className="font-heading text-xl font-extrabold text-slate-900">Choose a password</h1>
          <p className="text-xs text-slate-600 leading-relaxed">
            For <span className="text-slate-800">{email || 'your account'}</span>. Admins sign in with it at{' '}
            {adminUrl()}.
          </p>
        </div>
        {error && (
          <p className="text-xs text-rose-600 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3 py-2">{error}</p>
        )}
        <form onSubmit={(e) => void submit(e)} className="space-y-3 text-sm">
          <div>
            <label htmlFor="set-password" className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
            <input id="set-password" type="password" required autoComplete="new-password" minLength={8}
              value={password} onChange={(e) => setPassword(e.target.value)} className={input} />
          </div>
          <div>
            <label htmlFor="set-password-confirm" className="block text-xs font-semibold text-slate-700 mb-1">Confirm password</label>
            <input id="set-password-confirm" type="password" required autoComplete="new-password" minLength={8}
              value={confirm} onChange={(e) => setConfirm(e.target.value)} className={input} />
          </div>
          <button type="submit" disabled={saving}
            className="w-full py-3.5 bg-gradient-to-r from-orange-500 to-amber-600 text-white font-extrabold text-xs rounded-xl disabled:opacity-60">
            {saving ? 'Saving…' : 'Save password'}
          </button>
        </form>
      </div>
    </div>
  );
};
