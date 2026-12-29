import { ArrowLeft, ArrowRight } from 'lucide-react';

interface HomePillar {
  path: string;
  title: string;
  summary: string;
  linkLabel: string;
}

const HOME_PILLARS: HomePillar[] = [
  {
    path: '/how-it-works',
    title: 'How it works',
    summary: 'Build, connect, test, and share workflows inside your private Autoship in five steps.',
    linkLabel: 'See the 5 steps',
  },
  {
    path: '/convert',
    title: 'Convert tools',
    summary: 'Move exports across Make, n8n, Zapier, and Dify without rebuilding by hand.',
    linkLabel: 'Explore adapters',
  },
  {
    path: '/safe-sharing',
    title: 'Safe sharing',
    summary: 'Keep keys private with secret scanning, version branches, and node-level diffs.',
    linkLabel: 'See how keys stay safe',
  },
  {
    path: '/builder-apps',
    title: 'Builder apps',
    summary: 'Browse 10 connectors including Gmail and Google Sheets, plus the Telegram step form.',
    linkLabel: 'Browse 10 apps',
  },
  {
    path: '/marketplace',
    title: 'Marketplace',
    summary: 'Find starter workflows to fork straight into your Autoship, plus early creator plans.',
    linkLabel: 'Browse workflows',
  },
  {
    path: '/credits',
    title: 'Credits & status',
    summary: '50 daily free credits, token-based AI pricing, and what is live vs. coming soon.',
    linkLabel: 'View pricing & status',
  },
];

interface HomePillarsProps {
  onNavigate: (path: string) => void;
}

export function HomePillars({ onNavigate }: HomePillarsProps) {
  return (
    <section
      aria-labelledby="explore-arvify-heading"
      className="border-t border-landing-border px-5 py-16 sm:px-8 sm:py-20 lg:px-12 lg:py-24"
    >
      <div className="mx-auto max-w-[1120px]">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-xl">
            <h2
              id="explore-arvify-heading"
              className="arvify-landing-h2 text-balance text-landing-heading"
            >
              Explore Arvify
            </h2>
            <p className="mt-2.5 text-[15.5px] sm:text-[16.5px] leading-relaxed text-landing-muted">
              Everything you need, one clear page at a time.
            </p>
          </div>

          <a
            href="/faq"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/faq');
            }}
            className="inline-flex min-h-[44px] w-fit items-center gap-1.5 text-[14.5px] font-semibold text-landing-heading underline-offset-4 hover:underline whitespace-nowrap shrink-0"
          >
            Read the FAQ
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </a>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-4 sm:mt-12 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3 lg:gap-7">
          {HOME_PILLARS.map(({ path, title, summary, linkLabel }) => (
            <a
              key={path}
              href={path}
              onClick={(e) => {
                e.preventDefault();
                onNavigate(path);
              }}
              className="arvify-landing-pillar-card arvify-landing-card group flex h-full flex-col justify-between p-6 sm:p-7 text-left"
            >
              <div>
                <h3 className="text-[20px] sm:text-[21px] font-semibold tracking-[-0.02em] text-landing-heading">
                  {title}
                </h3>
                <p className="mt-2.5 text-[15px] leading-relaxed text-landing-muted">
                  {summary}
                </p>
              </div>

              <span className="mt-7 inline-flex items-center gap-1.5 text-[14px] font-semibold text-landing-heading">
                {linkLabel}
                <ArrowRight
                  className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </span>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}

interface SubpageBreadcrumbProps {
  currentLabel: string;
  onNavigate: (path: string) => void;
}

export function SubpageBreadcrumb({ currentLabel, onNavigate }: SubpageBreadcrumbProps) {
  return (
    <div className="px-5 pt-6 sm:px-8 sm:pt-8 lg:px-12">
      <nav
        aria-label="Breadcrumb"
        className="mx-auto flex max-w-[1120px] flex-wrap items-center gap-2 text-[14px]"
      >
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('/');
          }}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full pr-2 font-semibold text-landing-heading underline-offset-4 hover:underline whitespace-nowrap"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          Back to home
        </a>
        <span className="text-landing-muted" aria-hidden="true">
          /
        </span>
        <span className="font-medium text-landing-muted">{currentLabel}</span>
      </nav>
    </div>
  );
}

interface SubpageNextStepsProps {
  nextPath: string;
  nextLabel: string;
  nextSummary: string;
  onNavigate: (path: string) => void;
}

export function SubpageNextSteps({
  nextPath,
  nextLabel,
  nextSummary,
  onNavigate,
}: SubpageNextStepsProps) {
  return (
    <section
      aria-label="Continue exploring"
      className="border-t border-landing-border px-5 py-12 sm:px-8 sm:py-14 lg:px-12"
    >
      <div className="mx-auto max-w-[1120px]">
        <div className="arvify-landing-panel-soft flex flex-col items-start justify-between gap-5 p-6 sm:flex-row sm:items-center sm:p-7">
          <div className="max-w-xl">
            <p className="text-[13px] font-semibold text-landing-maroon-text">Up next</p>
            <h2 className="mt-1 text-[20px] sm:text-[22px] font-semibold tracking-[-0.02em] text-landing-heading">
              {nextLabel}
            </h2>
            <p className="mt-1 text-[14.5px] leading-relaxed text-landing-muted">
              {nextSummary}
            </p>
          </div>

          <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row sm:items-center shrink-0">
            <a
              href={nextPath}
              onClick={(e) => {
                e.preventDefault();
                onNavigate(nextPath);
              }}
              className="arvify-landing-btn-secondary inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-1.5 px-5 text-[14px] font-semibold whitespace-nowrap"
            >
              {nextLabel}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </a>
            <a
              href="/app"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/app');
              }}
              className="arvify-landing-btn-primary inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-1.5 px-5 text-[14px] font-semibold whitespace-nowrap"
            >
              Open Autoship
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
