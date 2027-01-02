import dashboardProduct from '../assets/arvify-dashboard-product.jpg';

/**
 * Real product screenshot section: shows the actual Arvify dashboard
 * instead of an illustration or stock photo.
 */
export function StudioPreviewSection() {
  return (
    <section
      aria-labelledby="studio-preview-heading"
      className="scroll-mt-24 border-t border-landing-border px-5 py-16 sm:px-8 sm:py-20 lg:px-12 lg:py-24"
    >
      <div className="mx-auto max-w-[1120px]">
        <div className="mx-auto max-w-2xl text-center">
          <h2
            id="studio-preview-heading"
            className="arvify-landing-h2 text-balance text-landing-heading"
          >
            Your autoships, workflows, and runs — in one place
          </h2>
          <p className="mt-3 text-[16px] leading-relaxed text-landing-muted">
            The dashboard you land on after signing in: every autoship, forked workflow, assistant,
            and passed run, with examples ready to explore.
          </p>
        </div>

        <figure className="mx-auto mt-10 w-full max-w-[1040px] sm:mt-12">
          <div className="arvify-landing-editorial-frame relative overflow-hidden">
            <img
              src={dashboardProduct}
              alt="The Arvify dashboard in guest mode: sidebar navigation, autoship and workflow counts, and starter templates"
              loading="lazy"
              decoding="async"
              className="block aspect-[16/10] w-full object-cover object-top"
            />
          </div>
          <figcaption className="mt-4 text-center text-[13px] text-landing-muted">
            Live product screen from Arvify, shown with guest demo data.
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
