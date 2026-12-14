import React, { useState } from 'react';
import { LOCAL_HUB } from '../site/localSeo';
import { Send, Phone, Mail, MapPin, CheckCircle2, Loader2, MessageSquare, Car, Wrench, Clock, ShieldCheck } from 'lucide-react';
import {
  SMS_BRAND,
  SMS_CONSENT_DETAIL,
  SMS_CONSENT_NO,
  SMS_CONSENT_QUESTION,
  SMS_CONSENT_YES,
  smsConsentRecord,
} from '../content/smsConsent';
import { supabase } from '../services/supabaseClient';
import { BUSINESS_HOURS, SITE_PHONE_DISPLAY, SITE_PHONE_TEL, AFTER_HOURS_EXTENSION, AFTER_HOURS_TEL } from '../site/seo';
import { AFTER_HOURS_FEE_DOLLARS, TRAVEL_FEE_DOLLARS } from '../services/serviceCatalog';

type FormState = 'idle' | 'submitting' | 'success' | 'error';

interface ContactFormProps {
  onOpenBooking?: () => void;
}

export const ContactSection: React.FC<ContactFormProps> = ({ onOpenBooking }) => {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [vehicle, setVehicle] = useState('');
  const [issue, setIssue] = useState('');
  /* null, never 'yes'. A pre-selected opt-in is not consent, and carriers
     reject campaigns whose form arrives with the box already ticked. */
  const [smsConsent, setSmsConsent] = useState<'yes' | 'no' | null>(null);
  const [formState, setFormState] = useState<FormState>('idle');
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (smsConsent === null) {
      setFormState('error');
      setErrorMsg('Please choose whether you agree to receive text messages.');
      return;
    }
    setFormState('submitting');
    setErrorMsg('');

    try {
      const { error } = await supabase
        .from('contact_inquiries')
        .insert({
          full_name: name.trim(),
          phone: phone.trim(),
          email: email.trim(),
          vehicle: vehicle.trim(),
          issue_description: issue.trim(),
          /* Text is the only reply channel offered, so this is fixed rather
             than picked. Still sent so the column keeps its meaning. */
          preferred_contact: 'text',
          /* The opt-in, and the exact wording it was given under. */
          sms_consent: smsConsent === 'yes',
          sms_consent_text: smsConsentRecord(smsConsent === 'yes'),
          sms_consent_at: new Date().toISOString(),
          created_at: new Date().toISOString(),
        });

      if (error) throw error;

      setFormState('success');
      setName(''); setPhone(''); setEmail(''); setVehicle(''); setIssue('');
    } catch {
      setFormState('error');
      setErrorMsg('Something went wrong. Please call us directly or try again.');
    }
  };

  return (
    <section className="py-20 bg-slate-100 border-t border-slate-200" id="contact">
      <div className="container mx-auto px-4 max-w-6xl">

        {/* Header */}
        <div className="max-w-2xl mx-auto text-center space-y-3 mb-12">
          <div className="inline-flex items-center space-x-2 text-xs font-bold uppercase tracking-wider text-sky-700 bg-sky-500/10 px-3 py-1 rounded-full border border-sky-500/20">
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Get in Touch — We Respond Fast</span>
          </div>
          <h2 className="font-heading text-3xl sm:text-4xl font-extrabold text-slate-900">
            Contact <span className="text-blue-500">Adaptivity</span>
          </h2>
          <p className="text-slate-600 text-sm">
            Send us a message and we'll get back to you within 1 hour ({BUSINESS_HOURS.label} daily) — or call for immediate dispatch.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">

          {/* Left — Contact Info */}
          <div className="lg:col-span-2 space-y-6">
            {/* Quick contact cards */}
            <a
              href={SITE_PHONE_TEL}
              className="flex items-start gap-4 bg-slate-50 p-5 rounded-2xl border border-slate-200 hover:border-blue-500/40 transition-colors group"
            >
              <div className="w-10 h-10 rounded-xl bg-blue-500/15 border border-blue-500/30 flex items-center justify-center flex-shrink-0">
                <Phone className="w-5 h-5 text-blue-600" />
              </div>
              <div>
                <div className="text-xs text-slate-600 font-bold uppercase tracking-wider">Call or Text</div>
                <div className="font-bold text-slate-900 text-lg group-hover:text-blue-600 transition-colors">{SITE_PHONE_DISPLAY}</div>
                <div className="text-xs text-slate-500">Open every day · {BUSINESS_HOURS.label}</div>
              </div>
            </a>

            <a
              href={AFTER_HOURS_TEL}
              className="flex items-start gap-4 bg-slate-50 p-5 rounded-2xl border border-slate-200 hover:border-blue-500/40 transition-colors group"
            >
              <div className="w-10 h-10 rounded-xl bg-blue-500/15 border border-blue-500/30 flex items-center justify-center flex-shrink-0">
                <Phone className="w-5 h-5 text-blue-600" />
              </div>
              <div>
                <div className="text-xs text-slate-600 font-bold uppercase tracking-wider">Emergency after hours</div>
                <div className="font-bold text-slate-900 text-lg group-hover:text-blue-600 transition-colors">
                  {SITE_PHONE_DISPLAY}, press {AFTER_HOURS_EXTENSION}
                </div>
                <div className="text-xs text-slate-500">
                  ${AFTER_HOURS_FEE_DOLLARS} after-hours fee on top of the ${TRAVEL_FEE_DOLLARS} service fee
                </div>
              </div>
            </a>

            <a
              href="mailto:owner@adaptivityperformance.com"
              className="flex items-start gap-4 bg-slate-50 p-5 rounded-2xl border border-slate-200 hover:border-sky-500/40 transition-colors group"
            >
              <div className="w-10 h-10 rounded-xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center flex-shrink-0">
                <Mail className="w-5 h-5 text-sky-700" />
              </div>
              <div>
                <div className="text-xs text-slate-600 font-bold uppercase tracking-wider">Email</div>
                <div className="font-bold text-slate-900 group-hover:text-sky-700 transition-colors text-sm">owner@adaptivityperformance.com</div>
                <div className="text-xs text-slate-500">Replies within 1 hour</div>
              </div>
            </a>

            <div className="flex items-start gap-4 bg-slate-50 p-5 rounded-2xl border border-slate-200">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center flex-shrink-0">
                <MapPin className="w-5 h-5 text-emerald-700" />
              </div>
              <div>
                <div className="text-xs text-slate-600 font-bold uppercase tracking-wider">Service Area</div>
                <div className="font-bold text-slate-900 text-sm">100% Mobile — We Come To You</div>
                <div className="text-xs text-slate-500">Dispatched across Justin, Northlake, Argyle, Denton & {LOCAL_HUB.radiusMiles} miles around</div>
              </div>
            </div>

            <div className="flex items-start gap-4 bg-slate-50 p-5 rounded-2xl border border-slate-200">
              <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center flex-shrink-0">
                <Clock className="w-5 h-5 text-amber-700" />
              </div>
              <div>
                <div className="text-xs text-slate-600 font-bold uppercase tracking-wider">Hours</div>
                <div className="font-bold text-slate-900 text-sm">Every day · {BUSINESS_HOURS.label}</div>
                <div className="text-xs text-slate-500">Mobile dispatch across Justin, Northlake, Argyle, Denton & {LOCAL_HUB.radiusMiles} miles around</div>
              </div>
            </div>

            {/* The registered entity behind the site, named here because the
                SMS opt-in below and the privacy policy both cite it and a
                carrier checks that they agree. */}
            <div className="flex items-start gap-4 bg-slate-50 p-5 rounded-2xl border border-slate-200">
              <div className="w-10 h-10 rounded-xl bg-slate-500/15 border border-slate-200 flex items-center justify-center flex-shrink-0">
                <ShieldCheck className="w-5 h-5 text-slate-700" />
              </div>
              <div>
                <div className="text-xs text-slate-600 font-bold uppercase tracking-wider">Company</div>
                <div className="font-bold text-slate-900 text-sm">{SMS_BRAND}</div>
                <div className="text-xs text-slate-500">410 FM 156, Justin, TX 76247</div>
              </div>
            </div>

            {/* Book directly CTA */}
            {onOpenBooking && (
              <button
                id="contact-book-now-btn"
                onClick={onOpenBooking}
                className="w-full py-3.5 bg-gradient-to-r from-blue-500 to-blue-700 hover:from-blue-600 hover:to-blue-800 text-white font-bold text-sm rounded-xl shadow-lg shadow-blue-500/20 transition-all flex items-center justify-center gap-2"
              >
                <Wrench className="w-4 h-4" />
                Skip the Form — Book Online
              </button>
            )}
          </div>

          {/* Right — Contact Form */}
          <div className="lg:col-span-3">
            <div className="bg-slate-50 rounded-3xl border border-slate-200 p-6 sm:p-8">
              {formState === 'success' ? (
                <div className="text-center py-12 space-y-4">
                  <div className="w-16 h-16 rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center mx-auto">
                    <CheckCircle2 className="w-8 h-8 text-emerald-700" />
                  </div>
                  <h3 className="font-heading text-xl font-extrabold text-slate-900">Message Received!</h3>
                  <p className="text-slate-600 text-sm leading-relaxed max-w-sm mx-auto">
                    We'll reach out within 1 hour. For immediate service, call us directly at{' '}
                    <a href={SITE_PHONE_TEL} className="text-blue-600 font-bold hover:underline">{SITE_PHONE_DISPLAY}</a>.
                  </p>
                  <button
                    onClick={() => setFormState('idle')}
                    className="text-xs text-slate-500 hover:text-slate-700 underline"
                  >
                    Send another message
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <h3 className="font-heading text-lg font-bold text-slate-900 mb-4">Send Us a Message</h3>

                  {/* Name + Phone */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="contact-name" className="block text-xs font-bold text-slate-700 mb-1.5">
                        Full Name <span className="text-blue-600">*</span>
                      </label>
                      <input
                        id="contact-name"
                        type="text"
                        required
                        value={name}
                        onChange={e => setName(e.target.value)}
                        placeholder="John Doe"
                        className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:outline-none transition-colors"
                      />
                    </div>
                    <div>
                      <label htmlFor="contact-phone" className="block text-xs font-bold text-slate-700 mb-1.5">
                        Phone Number <span className="text-blue-600">*</span>
                      </label>
                      <input
                        id="contact-phone"
                        type="tel"
                        required
                        value={phone}
                        onChange={e => setPhone(e.target.value)}
                        placeholder="(214) 555-0100"
                        className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:outline-none transition-colors"
                      />
                    </div>
                  </div>

                  {/* Email */}
                  <div>
                    <label htmlFor="contact-email" className="block text-xs font-bold text-slate-700 mb-1.5">
                      Email Address
                    </label>
                    <input
                      id="contact-email"
                      type="email"
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      placeholder="you@email.com"
                      className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:outline-none transition-colors"
                    />
                  </div>

                  {/* Vehicle */}
                  <div>
                    <label htmlFor="contact-vehicle" className="block text-xs font-bold text-slate-700 mb-1.5">
                      <Car className="w-3.5 h-3.5 inline mr-1 text-blue-600" />
                      Your Vehicle (Year / Make / Model)
                    </label>
                    <input
                      id="contact-vehicle"
                      type="text"
                      value={vehicle}
                      onChange={e => setVehicle(e.target.value)}
                      placeholder="e.g. 2021 Ford F-150 XLT"
                      className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:outline-none transition-colors"
                    />
                  </div>

                  {/* Issue */}
                  <div>
                    <label htmlFor="contact-issue" className="block text-xs font-bold text-slate-700 mb-1.5">
                      What's going on? <span className="text-blue-600">*</span>
                    </label>
                    <textarea
                      id="contact-issue"
                      rows={4}
                      required
                      value={issue}
                      onChange={e => setIssue(e.target.value)}
                      placeholder="Describe what you're experiencing — check engine light, noise, service needed, etc."
                      className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:outline-none transition-colors resize-none"
                    />
                  </div>

                  {/* Reply channel. Call and email were dropped at the owner's
                      request, and a single remaining option is a statement, not a
                      choice, so the picker is gone with them. */}
                  <div className="flex items-center gap-2 text-xs text-slate-600 bg-white border border-slate-200 rounded-xl px-3 py-2.5">
                    <MessageSquare className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    <span>We&apos;ll text you back at the number above.</span>
                  </div>

                  {/* SMS opt-in for the 10DLC / Grasshopper campaign. The wording
                      lives in content/smsConsent.ts and is asserted in tests,
                      because a carrier reviews this exact text. Neither option is
                      pre-selected and the form will not submit until one is
                      chosen — a pre-ticked box is not consent. */}
                  <fieldset className="bg-white p-4 rounded-2xl border border-slate-200 space-y-3">
                    <legend className="sr-only">Text message consent</legend>
                    <p className="text-xs font-bold text-slate-800 leading-relaxed">
                      {SMS_CONSENT_QUESTION}
                    </p>
                    <p className="text-[11px] text-slate-600 leading-relaxed">
                      {SMS_CONSENT_DETAIL}
                    </p>

                    <div className="space-y-2 pt-1 border-t border-slate-200">
                      <label className="flex items-start gap-2.5 cursor-pointer text-slate-800 hover:text-slate-900">
                        <input
                          type="checkbox"
                          name="sms-consent"
                          checked={smsConsent === 'yes'}
                          onChange={() => setSmsConsent(smsConsent === 'yes' ? null : 'yes')}
                          className="mt-0.5 accent-blue-500 w-4 h-4 cursor-pointer shrink-0"
                        />
                        <span className="text-[11.5px] font-medium">{SMS_CONSENT_YES}</span>
                      </label>

                      <label className="flex items-start gap-2.5 cursor-pointer text-slate-600 hover:text-slate-800">
                        <input
                          type="checkbox"
                          name="sms-consent"
                          checked={smsConsent === 'no'}
                          onChange={() => setSmsConsent(smsConsent === 'no' ? null : 'no')}
                          className="mt-0.5 accent-blue-500 w-4 h-4 cursor-pointer shrink-0"
                        />
                        <span className="text-[11.5px]">{SMS_CONSENT_NO}</span>
                      </label>
                    </div>

                    <p className="text-[11px] text-slate-500 pt-1">
                      See our{' '}
                      <a href="/privacy" className="text-blue-600 underline hover:text-blue-700">
                        Privacy Policy
                      </a>{' '}
                      for details on how we handle your information.
                    </p>
                  </fieldset>

                  {formState === 'error' && (
                    <p className="text-xs text-red-600 bg-red-500/10 border border-red-500/30 rounded-xl px-4 py-2">
                      {errorMsg}
                    </p>
                  )}

                  <button
                    id="contact-submit-btn"
                    type="submit"
                    disabled={formState === 'submitting'}
                    className="w-full py-3.5 bg-gradient-to-r from-blue-500 to-blue-700 hover:from-blue-600 hover:to-blue-800 disabled:opacity-60 text-white font-bold text-sm rounded-xl shadow-lg shadow-blue-500/20 transition-all flex items-center justify-center gap-2"
                  >
                    {formState === 'submitting' ? (
                      <><Loader2 className="w-4 h-4 animate-spin" /> Sending…</>
                    ) : (
                      <><Send className="w-4 h-4" /> Send Message</>
                    )}
                  </button>

                  <p className="text-[11px] text-slate-500 text-center">
                    By submitting, you agree to our{' '}
                    <a href="/terms" className="text-blue-600 hover:underline">Terms of Service</a> and{' '}
                    <a href="/privacy" className="text-blue-600 hover:underline">Privacy Policy</a>.
                  </p>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
