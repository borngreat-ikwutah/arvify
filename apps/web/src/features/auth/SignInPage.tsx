import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { AlertCircle, ArrowLeft, CheckCircle2, Loader2 } from 'lucide-react';
import { AuthProvider, useAuth } from './AuthContext';
import { ArvifyLogo } from '@/features/landing/components/ArvifyLogo';
import { sanitizeRedirect } from './authSession';

function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <div className="arvify-landing-canvas flex min-h-screen items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md rounded-3xl bg-landing-glass-solid px-6 py-9 text-landing-text shadow-landing-frame sm:px-9">
        <div className="flex justify-center">
          <ArvifyLogo />
        </div>
        <h1 className="mt-6 text-center text-[26px] font-semibold tracking-[-0.02em] text-landing-heading">
          {title}
        </h1>
        <p className="mt-2 text-center text-[14px] leading-relaxed text-landing-muted">{subtitle}</p>
        <div className="mt-7">{children}</div>
      </div>
    </div>
  );
}

const inputClass =
  'w-full min-h-[48px] rounded-2xl border border-landing-border bg-landing-card px-4 text-[15px] text-landing-text placeholder:text-landing-muted/70';

function ErrorBanner({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div role="alert" className="flex items-start gap-2.5 rounded-2xl border border-landing-alert-border bg-landing-alert-bg p-3.5 text-[13px] font-medium text-landing-alert-text">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}

function useRedirectOnAuth(redirect: string) {
  const navigate = useNavigate();
  const { firebaseUser, loading } = useAuth();
  const navigatedRef = useRef(false);
  const go = useCallback(() => {
    if (navigatedRef.current) return;
    navigatedRef.current = true;
    void navigate({ href: redirect });
  }, [navigate, redirect]);
  useEffect(() => {
    if (!loading && firebaseUser) go();
  }, [loading, firebaseUser, go]);
  return go;
}

function SignInInner({ redirect }: { redirect: string }) {
  const goToRedirect = useRedirectOnAuth(redirect);
  const { loginWithGoogle, loginWithEmail, error, clearError } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    const ok = await loginWithEmail(email, password);
    setSubmitting(false);
    if (ok) goToRedirect();
  };

  const handleGoogle = async () => {
    if (googleBusy) return;
    setGoogleBusy(true);
    const ok = await loginWithGoogle();
    setGoogleBusy(false);
    if (ok) goToRedirect();
  };

  return (
    <AuthShell title="Welcome back" subtitle="Sign in to sync your autoships, workflows, and assistants across devices.">
      <div className="space-y-4">
        <ErrorBanner message={error} />
        <button
          type="button"
          onClick={handleGoogle}
          disabled={googleBusy || submitting}
          className="arvify-landing-btn-secondary flex min-h-[48px] w-full items-center justify-center gap-2.5 px-4 text-[15px] font-semibold disabled:opacity-60"
        >
          {googleBusy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
          Continue with Google
        </button>
        <div className="flex items-center gap-3 text-[12px] font-medium text-landing-muted" aria-hidden="true">
          <span className="h-px flex-1 bg-landing-border" /> or with email <span className="h-px flex-1 bg-landing-border" />
        </div>
        <form onSubmit={handleSubmit} className="space-y-3" noValidate={false}>
          <div>
            <label htmlFor="signin-email" className="mb-1.5 block text-[13px] font-semibold text-landing-heading">
              Email
            </label>
            <input
              id="signin-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className={inputClass}
            />
          </div>
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label htmlFor="signin-password" className="text-[13px] font-semibold text-landing-heading">
                Password
              </label>
              <Link
                to="/forgot-password"
                search={{ redirect }}
                preload="intent"
                className="text-[13px] font-semibold text-landing-accent underline-offset-4 hover:underline"
              >
                Forgot password?
              </Link>
            </div>
            <input
              id="signin-password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Your password"
              className={inputClass}
            />
          </div>
          <button
            type="submit"
            disabled={submitting || googleBusy}
            className="arvify-landing-btn-primary flex min-h-[48px] w-full items-center justify-center gap-2 px-4 text-[15px] font-semibold disabled:opacity-60"
          >
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
            Sign in
          </button>
        </form>
        <p className="text-center text-[14px] text-landing-muted">
          New to Arvify?{' '}
          <Link to="/sign-up" search={{ redirect }} preload="intent" className="font-semibold text-landing-heading underline-offset-4 hover:underline">
            Create an account
          </Link>
        </p>
        <button
          type="button"
          onClick={() => { clearError(); goToRedirect(); }}
          className="w-full text-center text-[13px] font-medium text-landing-muted underline-offset-4 hover:text-landing-heading hover:underline"
        >
          Continue as guest (saved on this device)
        </button>
      </div>
    </AuthShell>
  );
}

function SignUpInner({ redirect }: { redirect: string }) {
  const goToRedirect = useRedirectOnAuth(redirect);
  const { signupWithEmail, loginWithGoogle, error } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    const ok = await signupWithEmail(name, email, password);
    setSubmitting(false);
    if (ok) goToRedirect();
  };

  const handleGoogle = async () => {
    if (googleBusy) return;
    setGoogleBusy(true);
    const ok = await loginWithGoogle();
    setGoogleBusy(false);
    if (ok) goToRedirect();
  };

  return (
    <AuthShell title="Create your account" subtitle="Start with 50 free credits. No card required.">
      <div className="space-y-4">
        <ErrorBanner message={error} />
        <button
          type="button"
          onClick={handleGoogle}
          disabled={googleBusy || submitting}
          className="arvify-landing-btn-secondary flex min-h-[48px] w-full items-center justify-center gap-2.5 px-4 text-[15px] font-semibold disabled:opacity-60"
        >
          {googleBusy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
          Continue with Google
        </button>
        <div className="flex items-center gap-3 text-[12px] font-medium text-landing-muted" aria-hidden="true">
          <span className="h-px flex-1 bg-landing-border" /> or with email <span className="h-px flex-1 bg-landing-border" />
        </div>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label htmlFor="signup-name" className="mb-1.5 block text-[13px] font-semibold text-landing-heading">
              Name
            </label>
            <input id="signup-name" type="text" autoComplete="name" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" className={inputClass} />
          </div>
          <div>
            <label htmlFor="signup-email" className="mb-1.5 block text-[13px] font-semibold text-landing-heading">
              Email
            </label>
            <input id="signup-email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className={inputClass} />
          </div>
          <div>
            <label htmlFor="signup-password" className="mb-1.5 block text-[13px] font-semibold text-landing-heading">
              Password
            </label>
            <input
              id="signup-password"
              type="password"
              autoComplete="new-password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              className={inputClass}
            />
          </div>
          <button type="submit" disabled={submitting || googleBusy} className="arvify-landing-btn-primary flex min-h-[48px] w-full items-center justify-center gap-2 px-4 text-[15px] font-semibold disabled:opacity-60">
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
            Create account
          </button>
        </form>
        <p className="text-center text-[14px] text-landing-muted">
          Already have an account?{' '}
          <Link to="/sign-in" search={{ redirect }} preload="intent" className="font-semibold text-landing-heading underline-offset-4 hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </AuthShell>
  );
}

function ForgotPasswordInner({ redirect }: { redirect: string }) {
  const { sendPasswordReset, error, clearError } = useAuth();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    const ok = await sendPasswordReset(email);
    setSubmitting(false);
    if (ok) setSent(true);
  };

  return (
    <AuthShell title="Forgot password?" subtitle="Enter your account email and we will send you a reset link.">
      <div className="space-y-4">
        <ErrorBanner message={error} />
        {sent ? (
          <div className="space-y-4">
            <div className="flex items-start gap-2.5 rounded-2xl border border-landing-border bg-landing-card p-4 text-[14px] text-landing-heading">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-landing-accent" aria-hidden="true" />
              <span>
                Reset link sent to <strong>{email}</strong>. Check your inbox (and spam folder) for
                the next step.
              </span>
            </div>
            <Link
              to="/sign-in"
              search={{ redirect }}
              preload="intent"
              className="arvify-landing-btn-primary flex min-h-[48px] items-center justify-center px-4 text-[15px] font-semibold"
            >
              Back to sign in
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label htmlFor="forgot-email" className="mb-1.5 block text-[13px] font-semibold text-landing-heading">
                Email
              </label>
              <input
                id="forgot-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className={inputClass}
              />
            </div>
            <button type="submit" disabled={submitting} className="arvify-landing-btn-primary flex min-h-[48px] w-full items-center justify-center gap-2 px-4 text-[15px] font-semibold disabled:opacity-60">
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
              Send reset link
            </button>
          </form>
        )}
        <Link
          to="/sign-in"
          search={{ redirect }}
          preload="intent"
          onClick={() => clearError()}
          className="inline-flex min-h-[44px] items-center gap-1.5 text-[14px] font-medium text-landing-muted underline-offset-4 hover:text-landing-heading hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to sign in
        </Link>
      </div>
    </AuthShell>
  );
}

export function SignInPage({ redirect }: { redirect: string }) {
  return (
    <AuthProvider>
      <SignInInner redirect={sanitizeRedirect(redirect)} />
    </AuthProvider>
  );
}

export function SignUpPage({ redirect }: { redirect: string }) {
  return (
    <AuthProvider>
      <SignUpInner redirect={sanitizeRedirect(redirect)} />
    </AuthProvider>
  );
}

export function ForgotPasswordPage({ redirect }: { redirect: string }) {
  return (
    <AuthProvider>
      <ForgotPasswordInner redirect={sanitizeRedirect(redirect)} />
    </AuthProvider>
  );
}
