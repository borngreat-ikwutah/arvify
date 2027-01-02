interface FeatureSplitProps {
  /** Anchor id for in-page navigation. */
  id?: string;
  heading: string;
  body: string;
  imageSrc: string;
  imageAlt: string;
  /** Photo credit line shown under the image, e.g. "Photo: … via … (CC BY 4.0)". */
  credit: string;
  /** Flip the image to the right side. */
  reverse?: boolean;
  linkLabel?: string;
  linkHref?: string;
  onNavigate?: (path: string) => void;
}

/**
 * One lean feature split: a real photograph on one side, a heading and
 * two sentences on the other. No cards, badges or bullet lists.
 */
export function FeatureSplit({
  id,
  heading,
  body,
  imageSrc,
  imageAlt,
  credit,
  reverse = false,
  linkLabel,
  linkHref,
  onNavigate,
}: FeatureSplitProps) {
  return (
    <section
      id={id}
      aria-labelledby={id ? `${id}-heading` : undefined}
      className="scroll-mt-24 border-t border-landing-border px-5 py-16 sm:px-8 sm:py-24 lg:px-12"
    >
      <div className="mx-auto grid max-w-[1120px] items-center gap-10 lg:grid-cols-2 lg:gap-16">
        <figure className={reverse ? 'lg:order-2' : undefined}>
          <div className="arvify-landing-editorial-frame overflow-hidden">
            <img
              src={imageSrc}
              alt={imageAlt}
              loading="lazy"
              decoding="async"
              className="aspect-[4/3] w-full object-cover"
            />
          </div>
          <figcaption className="mt-3 text-[12px] text-landing-muted">{credit}</figcaption>
        </figure>

        <div className={reverse ? 'lg:order-1' : undefined}>
          <h2
            id={id ? `${id}-heading` : undefined}
            className="arvify-landing-h2 max-w-md text-balance text-landing-heading"
          >
            {heading}
          </h2>
          <p className="mt-4 max-w-[46ch] text-[16px] leading-relaxed text-landing-muted">{body}</p>
          {linkLabel && linkHref && (
            <a
              href={linkHref}
              onClick={(e) => {
                e.preventDefault();
                onNavigate?.(linkHref);
              }}
              className="mt-6 inline-flex min-h-[44px] items-center text-[15px] font-semibold text-landing-heading underline-offset-4 hover:underline"
            >
              {linkLabel}
            </a>
          )}
        </div>
      </div>
    </section>
  );
}
