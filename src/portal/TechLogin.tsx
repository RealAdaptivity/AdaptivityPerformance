import React, { useState } from 'react';
import { ArrowLeft, KeyRound, Wrench } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { supabase } from '../services/supabaseClient';
import { linkApprovedTechApplication } from '../services/techApplications';
import { ensureTechProfile, fetchPortalProfile, resetPortalPassword, signInPortal } from './portalAuth';

/**
 * Technician sign-in. There is no sign-up: technicians are added by an admin
 * (Techs tab in /admin, or approving a Join as Tech application), which emails
 * them a link to choose a password.
 */
export const TechLogin: React.FC<{ notice?: React.ReactNode }> = ({ notice }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resetMode, setResetMode] = useState(false);
  const [resetSent, setResetSent] = useState<string | null>(null);

  const signIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const { data, error: err } = await signInPortal(email, password);
      if (err) throw err;
      const userId = data.user?.id;
      if (!userId) throw new Error('Sign-in failed.');
      try {
        await linkApprovedTechApplication();
      } catch {
        /* no approved application */
      }
      const profile = await fetchPortalProfile(userId);
      if (profile?.role === 'tech') {
        await ensureTechProfile().catch(() => undefined);
      } else if (profile?.role !== 'admin') {
        await supabase.auth.signOut();
        throw new Error(
          'No technician account for this login. Apply on the Join as Tech page; once approved you get an email to set your password.',
        );
      }
      /* PortalApp picks the session up from the auth listener. */
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setBusy(false);
    }
  };

  const sendReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const { error: err } = await resetPortalPassword(email);
      if (err) throw err;
      setResetSent(email.trim());
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not send the reset email.');
    } finally {
      setBusy(false);
    }
  };

  const input =
    'w-full min-h-[48px] rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 outline-none focus:border-brand focus:ring-2 focus:ring-brand/20';
  const home = import.meta.env.BASE_URL || '/';

  return (
    <div className="flex min-h-[100dvh] flex-col bg-white text-slate-800">
      <header className="bg-black text-white">
        <div className="mx-auto flex max-w-md items-center justify-between gap-3 px-4 py-3">
          <a href={home} className="flex items-center gap-2.5" aria-label="Adaptivity Performance home">
            <BrandLogo size={32} />
            <span className="font-heading text-sm font-bold tracking-wide">ADAPTIVITY</span>
          </a>
          <span className="rounded-full border border-white/20 px-2.5 py-1 text-[11px] font-bold uppercase tracking-widest text-brand-soft">
            Tech portal
          </span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-md flex-1 px-4 py-8 space-y-6">
        <div className="space-y-2">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand/10 text-brand">
            {resetMode ? <KeyRound className="h-6 w-6" aria-hidden="true" /> : <Wrench className="h-6 w-6" aria-hidden="true" />}
          </div>
          <h1 className="font-heading text-2xl font-bold text-slate-900">
            {resetMode ? 'Reset your password' : 'Technician sign-in'}
          </h1>
          <p className="text-sm leading-relaxed text-slate-600">
            {resetMode
              ? 'We’ll email you a link to choose a new password.'
              : 'Your jobs, Square payments and receipts in one place.'}
          </p>
        </div>

        {notice}

        {error && (
          <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
            {error}
          </p>
        )}

        {resetMode ? (
          resetSent ? (
            <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-sm text-emerald-800">
              Check <strong>{resetSent}</strong> for the reset link.
            </p>
          ) : (
            <form onSubmit={(e) => void sendReset(e)} className="space-y-4">
              <div>
                <label htmlFor="tech-reset-email" className="mb-1.5 block text-sm font-semibold text-slate-700">Email</label>
                <input id="tech-reset-email" type="email" required autoComplete="email" value={email}
                  onChange={(e) => setEmail(e.target.value)} className={input} />
              </div>
              <button type="submit" disabled={busy}
                className="w-full min-h-[52px] rounded-xl bg-brand font-bold text-white hover:brightness-110 disabled:opacity-60">
                {busy ? 'Sending…' : 'Email me a reset link'}
              </button>
            </form>
          )
        ) : (
          <form onSubmit={(e) => void signIn(e)} className="space-y-4">
            <div>
              <label htmlFor="tech-email" className="mb-1.5 block text-sm font-semibold text-slate-700">Email</label>
              <input id="tech-email" type="email" required autoComplete="email" value={email}
                onChange={(e) => setEmail(e.target.value)} className={input} />
            </div>
            <div>
              <label htmlFor="tech-password" className="mb-1.5 block text-sm font-semibold text-slate-700">Password</label>
              <input id="tech-password" type="password" required autoComplete="current-password" value={password}
                onChange={(e) => setPassword(e.target.value)} className={input} />
            </div>
            <button type="submit" disabled={busy}
              className="w-full min-h-[52px] rounded-xl bg-brand font-bold text-white hover:brightness-110 disabled:opacity-60">
              {busy ? 'Signing in…' : 'Sign in'}
            </button>
          </form>
        )}

        <div className="flex items-center justify-between text-sm">
          <button type="button" onClick={() => { setResetMode((v) => !v); setResetSent(null); setError(null); }}
            className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline">
            {resetMode ? <><ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to sign-in</> : 'Forgot password?'}
          </button>
          <a href={`${home}join`.replace(/\/+/g, '/')} className="font-semibold text-slate-600 hover:text-slate-900">
            Not a tech yet? Apply
          </a>
        </div>
      </main>
    </div>
  );
};
