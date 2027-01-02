import { HeroConversionPanel } from './HeroConversionPanel';

export function HeroSection() {
  return (
    <section className="px-5 pt-11 pb-12 sm:px-8 sm:pt-16 sm:pb-16 lg:px-12 lg:pt-20 lg:pb-20">
      <div className="mx-auto max-w-[1120px]">
        {/* Calm, centered headline block with generous whitespace */}
        <div className="mx-auto max-w-3xl text-center">
          <h1 className="arvify-landing-h1 text-balance text-landing-heading">
            Build it. Convert it. Share it safely.
          </h1>
          <p className="mx-auto mt-5 max-w-[54ch] text-[16px] sm:text-[18px] leading-[1.6] text-landing-muted">
            Create AI workflows in plain English, move them across Make, n8n, Zapier, and Dify, and
            share them without sharing your keys.
          </p>

          <div className="mt-8 flex flex-col items-center justify-center gap-4 sm:flex-row sm:gap-7">
            <a
              href="#waitlist"
              className="arvify-landing-btn-primary inline-flex min-h-[48px] w-full sm:w-auto items-center justify-center gap-2 px-7 text-[15px] font-semibold whitespace-nowrap"
            >
              Get early access
            </a>
            <a
              href="#how-it-works"
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 text-[15px] font-semibold text-landing-heading underline-offset-4 hover:underline whitespace-nowrap"
            >
              How it works
            </a>
          </div>
        </div>

        {/* Serene Option 2 editorial studio artwork */}
        <div className="mt-10 sm:mt-14 lg:mt-16">
          <HeroConversionPanel />
        </div>
      </div>
    </section>
  );
}
