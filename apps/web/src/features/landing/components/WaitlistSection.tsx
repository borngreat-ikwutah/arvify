import { Check } from 'lucide-react';
import { WaitlistForm } from '@/features/waitlist/WaitlistForm';

const WAITLIST_POINTS = ['50 free credits at launch', 'No card required', 'Keys stay private'] as const;

/**
 * Landing-page waitlist section.
 *
 * One deep panel, plain copy, and the signup card as the single light
 * surface inside it — the join action is the only thing competing for
 * attention. Replaces the generic final CTA on the home page.
 */
export function WaitlistSection() {
  return (
    <section
      id="waitlist"
      aria-labelledby="waitlist-section-heading"
      className="scroll-mt-24 border-t border-landing-border px-5 py-16 sm:px-8 sm:py-20 lg:px-12 lg:py-24"
    >
      <div className="arvify-landing-panel-deep mx-auto max-w-[1120px]">
        <div className="grid items-center gap-10 p-2 sm:p-4 lg:grid-cols-2 lg:gap-14">
          <div>
            <h2
              id="waitlist-section-heading"
              className="arvify-landing-h2 max-w-md text-balance text-landing-on-deep"
            >
              Get in early.
            </h2>
            <p className="mt-4 max-w-[46ch] text-[16px] leading-relaxed text-landing-on-deep-muted">
              Join the waitlist for first access to Arvify — convert workflows between Make, n8n,
              Zapier, and Dify, and share them without sharing your keys.
            </p>
            <ul className="mt-7 space-y-2.5 text-[14.5px] font-medium text-landing-on-deep">
              {WAITLIST_POINTS.map((point) => (
                <li key={point} className="flex items-center gap-2.5">
                  <Check className="h-4 w-4 shrink-0 text-landing-on-deep" aria-hidden="true" />
                  {point}
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-3xl bg-landing-glass-solid p-6 shadow-landing-frame sm:p-8">
            <WaitlistForm compact idPrefix="landing-waitlist" />
          </div>
        </div>
      </div>
    </section>
  );
}
