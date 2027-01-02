import { WaitlistForm } from '@/features/waitlist/WaitlistForm';

/**
 * Landing-page waitlist section: one heading, one line, the form.
 * The join action is the only thing competing for attention.
 */
export function WaitlistSection() {
  return (
    <section
      id="waitlist"
      aria-labelledby="waitlist-section-heading"
      className="scroll-mt-24 border-t border-landing-border px-5 py-16 sm:px-8 sm:py-24 lg:px-12"
    >
      <div className="arvify-landing-panel-deep mx-auto max-w-[1120px]">
        <div className="grid items-center gap-10 p-2 sm:p-4 lg:grid-cols-2 lg:gap-14">
          <div>
            <h2
              id="waitlist-section-heading"
              className="arvify-landing-h2 max-w-md text-balance text-landing-on-deep"
            >
              Get early access.
            </h2>
            <p className="mt-4 max-w-[42ch] text-[16px] leading-relaxed text-landing-on-deep-muted">
              One email when your invite is ready. No spam.
            </p>
          </div>

          <div className="rounded-3xl bg-landing-glass-solid p-6 shadow-landing-frame sm:p-8">
            <WaitlistForm compact idPrefix="landing-waitlist" />
          </div>
        </div>
      </div>
    </section>
  );
}
