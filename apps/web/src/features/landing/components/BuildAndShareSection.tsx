import workspaceDesk from '../assets/workspace-desk-spiske.jpg';
import campusGlass from '../assets/campus-glass-vienna.jpg';

interface BuildAndShareSectionProps {
  onNavigate: (path: string) => void;
}

const FEATURES = [
  {
    imageSrc: workspaceDesk,
    imageAlt: 'A closed laptop and mouse on a wooden desk',
    linkLabel: 'See how it works',
    linkHref: '/how-it-works',
  },
  {
    imageSrc: campusGlass,
    imageAlt: 'A glass campus building with trees, reflecting the sky',
    linkLabel: 'How safe sharing works',
    linkHref: '/safe-sharing',
  },
] as const;

/**
 * The two product stories as one lean section: one heading, one line,
 * two photographs. (Photography credits live in the footer.)
 */
export function BuildAndShareSection({ onNavigate }: BuildAndShareSectionProps) {
  return (
    <section
      id="how"
      aria-labelledby="how-heading"
      className="scroll-mt-24 border-t border-landing-border px-5 py-16 sm:px-8 sm:py-24 lg:px-12"
    >
      <div className="mx-auto max-w-[1120px]">
        <div className="mx-auto max-w-2xl text-center">
          <h2
            id="how-heading"
            className="arvify-landing-h2 text-balance text-landing-heading"
          >
            Build in plain English. Share without keys.
          </h2>
          <p className="mt-4 text-[16px] leading-relaxed text-landing-muted">
            Describe the automation, connect your apps, and share the workflow — credentials stay
            private in your autoship.
          </p>
        </div>

        <div className="mt-12 grid gap-10 sm:grid-cols-2 sm:gap-6">
          {FEATURES.map((feature) => (
            <figure key={feature.linkHref}>
              <div className="arvify-landing-editorial-frame overflow-hidden">
                <img
                  src={feature.imageSrc}
                  alt={feature.imageAlt}
                  loading="lazy"
                  decoding="async"
                  className="aspect-[4/3] w-full object-cover"
                />
              </div>
              <a
                href={feature.linkHref}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(feature.linkHref);
                }}
                className="mt-4 inline-flex min-h-[44px] items-center text-[15px] font-semibold text-landing-heading underline-offset-4 hover:underline"
              >
                {feature.linkLabel}
              </a>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
