import dashboardProduct from '../assets/arvify-dashboard-product.jpg';

/**
 * Lean hero: one headline, one sentence, one primary action, then the
 * real product screen. Nothing else competes with the offer.
 */
export function HeroSection() {
  return (
    <section className="px-5 pt-14 pb-16 sm:px-8 sm:pt-24 sm:pb-20 lg:px-12 lg:pt-28">
      <div className="mx-auto max-w-[1120px]">
        <div className="mx-auto max-w-3xl text-center">
          <h1 className="arvify-landing-h1 text-balance text-landing-heading">
            Build it. Convert it. Share it safely.
          </h1>
          <p className="mx-auto mt-5 max-w-[54ch] text-[17px] leading-relaxed text-landing-muted">
            AI workflows in plain English — convert between Make, n8n, Zapier and Dify, and share
            them without sharing your keys.
          </p>

          <div className="mt-9 flex flex-col items-center justify-center gap-4 sm:flex-row sm:gap-7">
            <a
              href="#waitlist"
              className="arvify-landing-btn-primary inline-flex min-h-[48px] w-full sm:w-auto items-center justify-center px-7 text-[15px] font-semibold whitespace-nowrap"
            >
              Get early access
            </a>
            <a
              href="#how"
              className="inline-flex min-h-[44px] items-center justify-center text-[15px] font-semibold text-landing-heading underline-offset-4 hover:underline whitespace-nowrap"
            >
              See how it works
            </a>
          </div>
        </div>

        <figure className="mx-auto mt-14 w-full max-w-[1040px] sm:mt-20">
          <div className="arvify-landing-editorial-frame relative overflow-hidden">
            <img
              src={dashboardProduct}
              alt="The Arvify dashboard: autoships, workflows, assistants and starter templates in one workspace"
              fetchPriority="high"
              decoding="async"
              className="block aspect-[16/10] w-full object-cover object-top"
            />
          </div>
          <figcaption className="mt-4 text-center text-[13px] text-landing-muted">
            The Arvify dashboard, with guest demo data.
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
