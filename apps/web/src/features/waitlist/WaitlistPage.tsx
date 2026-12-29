import React, { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { AlertCircle, ArrowLeft, Check, CheckCircle2, Loader2 } from 'lucide-react';
import { ArvifyLogo } from '@/features/landing/components/ArvifyLogo';
import { API_BASE_URL } from '@/shared/platform/apiClient';

const PLANS = [
  { value: 'builder', label: 'Solo builder' },
  { value: 'team', label: 'Team' },
  { value: 'business', label: 'Business' },
] as const;

export function WaitlistPage() {
  const [email, setEmail] = useState('');
  const [planInterest, setPlanInterest] = useState<string>('builder');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [joined, setJoined] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE_URL}/api/waitlist`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), planInterest, message: message.trim() }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setError(data?.error ?? 'Could not join the waitlist. Please try again.');
        return;
      }
      setJoined(true);
    } catch {
      setError('Could not reach the waitlist right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="arvify-landing-canvas min-h-screen">
      <header className="mx-auto flex w-full max-w-[1200px] items-center justify-between px-4 py-4 sm:px-6">
        <Link to="/" preload="intent" aria-label="Arvify home" className="inline-flex min-h-[44px] items-center">
          <ArvifyLogo />
        </Link>
        <Link
          to="/sign-in"
          search={{ redirect: '/app' }}
          preload="intent"
          className="inline-flex min-h-[44px] items-center text-[14px] font-semibold text-landing-heading underline-offset-4 hover:underline"
        >
          Sign in
        </Link>
      </header>

      <main className="mx-auto flex w-full max-w-[1200px] flex-col items-center px-5 pt-10 pb-20 text-center sm:px-8 lg:pt-16">
        <p className="text-[13px] font-bold uppercase tracking-[0.14em] text-landing-accent">
          Early access
        </p>
        <h1 className="mt-4 max-w-2xl text-balance text-[clamp(2.25rem,5vw,3.5rem)] font-semibold leading-[1.05] tracking-[-0.03em] text-landing-heading">
          Get in <span className="text-landing-accent">early.</span>
        </h1>
        <p className="mt-5 max-w-[48ch] text-balance text-[17px] leading-relaxed text-landing-muted">
          Join the waitlist for first access to Arvify Pro — convert workflows between Make, n8n,
          Zapier, and Dify, and share them without sharing your keys.
        </p>

        <div className="mt-10 w-full max-w-md rounded-3xl bg-landing-glass-solid p-6 text-left shadow-landing-frame sm:p-8">
          {joined ? (
            <div className="py-4 text-center">
              <CheckCircle2 className="mx-auto h-10 w-10 text-landing-accent" aria-hidden="true" />
              <h2 className="mt-4 text-[20px] font-semibold text-landing-heading">You&apos;re on the list.</h2>
              <p className="mt-2 text-[14px] leading-relaxed text-landing-muted">
                We&apos;ll email <strong className="text-landing-heading">{email}</strong> when your
                invite is ready.
              </p>
              <Link
                to="/"
                preload="intent"
                className="arvify-landing-btn-primary mt-6 inline-flex min-h-[48px] items-center px-6 text-[15px] font-semibold"
              >
                Back to home
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-2xl border border-landing-alert-border bg-landing-alert-bg p-3.5 text-[13px] font-medium text-landing-alert-text"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}
              <div>
                <label htmlFor="waitlist-email" className="mb-1.5 block text-[13px] font-semibold text-landing-heading">
                  Email
                </label>
                <input
                  id="waitlist-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full min-h-[48px] rounded-2xl border border-landing-border bg-landing-card px-4 text-[15px] text-landing-text placeholder:text-landing-muted/70"
                />
              </div>
              <fieldset>
                <legend className="mb-2 text-[13px] font-semibold text-landing-heading">
                  I&apos;m interested as a
                </legend>
                <div className="flex flex-wrap gap-2">
                  {PLANS.map((plan) => (
                    <label
                      key={plan.value}
                      className={`inline-flex min-h-[44px] cursor-pointer items-center rounded-full border px-4 text-[14px] font-semibold transition-colors ${
                        planInterest === plan.value
                          ? 'border-landing-panel-deep bg-landing-panel-deep text-landing-on-deep'
                          : 'border-landing-border bg-landing-card text-landing-heading hover:border-landing-ghost-border'
                      }`}
                    >
                      <input
                        type="radio"
                        name="planInterest"
                        value={plan.value}
                        checked={planInterest === plan.value}
                        onChange={() => setPlanInterest(plan.value)}
                        className="sr-only"
                      />
                      {plan.label}
                    </label>
                  ))}
                </div>
              </fieldset>
              <div>
                <label htmlFor="waitlist-message" className="mb-1.5 block text-[13px] font-semibold text-landing-heading">
                  Anything we should know? <span className="font-medium text-landing-muted">(optional)</span>
                </label>
                <textarea
                  id="waitlist-message"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  maxLength={1000}
                  rows={4}
                  placeholder="Tell us what you want to build with Arvify..."
                  className="w-full rounded-2xl border border-landing-border bg-landing-card px-4 py-3 text-[15px] text-landing-text placeholder:text-landing-muted/70"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="arvify-landing-btn-primary flex min-h-[48px] w-full items-center justify-center gap-2 px-4 text-[15px] font-semibold disabled:opacity-60"
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
                Join the waitlist
              </button>
              <p className="text-center text-[12px] leading-relaxed text-landing-muted">
                One email when your invite is ready. No spam, unsubscribe anytime.
              </p>
            </form>
          )}
        </div>

        <ul className="mt-10 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[13px] font-medium text-landing-muted">
          {['50 free credits at launch', 'No card required', 'Keys stay private'].map((item) => (
            <li key={item} className="inline-flex items-center gap-1.5">
              <Check className="h-4 w-4 text-landing-accent" aria-hidden="true" />
              {item}
            </li>
          ))}
        </ul>

        <Link
          to="/"
          preload="intent"
          className="mt-10 inline-flex min-h-[44px] items-center gap-1.5 text-[14px] font-medium text-landing-muted underline-offset-4 hover:text-landing-heading hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to home
        </Link>
      </main>
    </div>
  );
}
