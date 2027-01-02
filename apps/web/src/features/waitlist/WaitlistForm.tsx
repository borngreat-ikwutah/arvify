import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { API_BASE_URL } from '@/shared/platform/apiClient';

const PLANS = [
  { value: 'builder', label: 'Solo builder' },
  { value: 'team', label: 'Team' },
  { value: 'business', label: 'Business' },
] as const;

interface WaitlistFormProps {
  /** Compact variant omits the optional message field (used on the landing page). */
  compact?: boolean;
  /** Prefix for element ids, so the form can appear once per page without collisions. */
  idPrefix?: string;
  /** Rendered under the success heading, e.g. a "Back to home" link. */
  successAction?: React.ReactNode;
}

/**
 * Waitlist signup form. Owns its field, submission and result state;
 * the caller provides the surrounding surface (card or panel).
 */
export function WaitlistForm({ compact = false, idPrefix = 'waitlist', successAction }: WaitlistFormProps) {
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

  if (joined) {
    return (
      <div className="py-4 text-center" role="status">
        <CheckCircle2 className="mx-auto h-10 w-10 text-landing-accent" aria-hidden="true" />
        <h2 className="mt-4 text-[20px] font-semibold text-landing-heading">You&apos;re on the list.</h2>
        <p className="mt-2 text-[14px] leading-relaxed text-landing-muted">
          We&apos;ll email <strong className="text-landing-heading">{email}</strong> when your invite is ready.
        </p>
        {successAction}
      </div>
    );
  }

  return (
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
        <label htmlFor={`${idPrefix}-email`} className="mb-1.5 block text-[13px] font-semibold text-landing-heading">
          Email
        </label>
        <input
          id={`${idPrefix}-email`}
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
                name={`${idPrefix}-planInterest`}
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
      {!compact && (
        <div>
          <label htmlFor={`${idPrefix}-message`} className="mb-1.5 block text-[13px] font-semibold text-landing-heading">
            Anything we should know? <span className="font-medium text-landing-muted">(optional)</span>
          </label>
          <textarea
            id={`${idPrefix}-message`}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            maxLength={1000}
            rows={4}
            placeholder="Tell us what you want to build with Arvify..."
            className="w-full rounded-2xl border border-landing-border bg-landing-card px-4 py-3 text-[15px] text-landing-text placeholder:text-landing-muted/70"
          />
        </div>
      )}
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
  );
}
