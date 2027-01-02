import { Link } from '@tanstack/react-router';
import { Check } from 'lucide-react';
import { ArvifyLogo } from '@/features/landing/components/ArvifyLogo';
import { WaitlistForm } from './WaitlistForm';

export function WaitlistPage() {
  return (
    <div className="arvify-landing-canvas min-h-screen">
      <header className="mx-auto flex w-full max-w-[1200px] items-center justify-between px-4 py-4 sm:px-6">
        <Link to="/waitlist" preload="intent" aria-label="Arvify home" className="inline-flex min-h-[44px] items-center">
          <ArvifyLogo />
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
          Join the waitlist for first access to Arvify — convert workflows between Make, n8n,
          Zapier, and Dify, and share them without sharing your keys.
        </p>

        <div className="mt-10 w-full max-w-md rounded-3xl bg-landing-glass-solid p-6 text-left shadow-landing-frame sm:p-8">
          <WaitlistForm
            successAction={
              <Link
                to="/waitlist"
                preload="intent"
                className="arvify-landing-btn-primary mt-6 inline-flex min-h-[48px] items-center px-6 text-[15px] font-semibold"
              >
                Back to home
              </Link>
            }
          />
        </div>

        <ul className="mt-10 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[13px] font-medium text-landing-muted">
          {['50 free credits at launch', 'No card required', 'Keys stay private'].map((item) => (
            <li key={item} className="inline-flex items-center gap-1.5">
              <Check className="h-4 w-4 text-landing-accent" aria-hidden="true" />
              {item}
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
