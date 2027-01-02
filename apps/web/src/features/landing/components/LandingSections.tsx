import { useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  Clock,
  FileDiff,
  FileJson2,
  GitBranch,
  Plus,
  Search,
  Send,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {
  BUILDER_APPS,
  CREDIT_ACTIVITY_EXAMPLES,
  CREDIT_PACKS,
  EXAMPLE_WORKFLOWS,
  FAQ_ITEMS,
  HOW_IT_WORKS_STEPS,
  REAL_VS_COMING_SOON,
  VERSION_CONTROL_FEATURES,
  type WorkflowCategory,
} from '../data/workflows';
import { ArvifyLogo } from './ArvifyLogo';
import { StepIcon } from './StepIcon';

const CATEGORIES: WorkflowCategory[] = ['All', 'Forms', 'Summaries', 'Alerts', 'Notifications'];

const FOOTER_NAV_LINKS = [
  { label: 'How it works', href: '/how-it-works' },
  { label: 'Convert', href: '/convert' },
  { label: 'Safe sharing', href: '/safe-sharing' },
  { label: 'Builder apps', href: '/builder-apps' },
  { label: 'Marketplace', href: '/marketplace' },
  { label: 'Credits', href: '/credits' },
  { label: 'Waitlist', href: '/waitlist' },
  { label: 'FAQ', href: '/faq' },
];

/* SECTION 1: How it works */
export function HowItWorksSection({ standalone = false }: { standalone?: boolean }) {
  const HeadingTag = standalone ? 'h1' : 'h2';
  return (
    <section
      id="how-it-works"
      aria-labelledby="how-it-works-heading"
      className={
        standalone
          ? 'px-4 pt-6 pb-14 sm:px-6 sm:pt-8 lg:px-10 lg:pb-18'
          : 'scroll-mt-24 border-t border-landing-border px-4 py-14 sm:px-6 lg:px-10 lg:py-20'
      }
    >
      <div className="mx-auto max-w-[1160px]">
        <div className="max-w-2xl">
          <p className="text-[14px] font-semibold text-landing-maroon-text">How it works</p>
          <HeadingTag
            id="how-it-works-heading"
            className={`${
              standalone ? 'arvify-landing-h1' : 'arvify-landing-h2'
            } mt-1.5 text-balance text-landing-heading`}
          >
            From idea to working automation
          </HeadingTag>
          <p className="mt-2.5 text-[16px] leading-relaxed text-landing-muted">
            Every workflow lives inside an{' '}
            <strong className="font-semibold text-landing-text">Autoship</strong> (project
            workspace). Fork = copy a workflow into your own Autoship, then change it safely.
          </p>
        </div>

        <ol className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
          {HOW_IT_WORKS_STEPS.map((step) => (
            <li key={step.number} className="arvify-landing-card flex flex-col">
              <span
                className="arvify-landing-step-circle inline-flex h-10 w-10 items-center justify-center text-[18px] font-semibold leading-none tabular-nums shrink-0"
                aria-hidden="true"
              >
                {step.number}
              </span>
              <h3 className="mt-4 text-[18px] font-semibold tracking-[-0.01em] text-landing-heading">
                <span className="sr-only">Step {step.number}: </span>
                {step.title}
              </h3>
              <p className="mt-1.5 text-[14px] leading-relaxed text-landing-muted">
                {step.detail}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* SECTION 2: Convert */
export function ConvertSection({ standalone = false }: { standalone?: boolean }) {
  const HeadingTag = standalone ? 'h1' : 'h2';
  return (
    <section
      id="convert"
      aria-labelledby="convert-heading"
      className={
        standalone
          ? 'px-4 pt-6 pb-14 sm:px-6 sm:pt-8 lg:px-10 lg:pb-18'
          : 'scroll-mt-24 border-t border-landing-border px-4 py-14 sm:px-6 lg:px-10 lg:py-20'
      }
    >
      <div className="mx-auto grid max-w-[1160px] grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
        <div className="lg:col-span-6">
          <p className="text-[14px] font-semibold text-landing-maroon-text">Convert</p>
          <HeadingTag
            id="convert-heading"
            className={`${
              standalone ? 'arvify-landing-h1' : 'arvify-landing-h2'
            } mt-1.5 text-balance text-landing-heading`}
          >
            Never rebuild a workflow by hand again
          </HeadingTag>
          <p className="mt-3.5 max-w-[54ch] text-[16px] leading-relaxed text-landing-muted">
            Paste a workflow export, pick your target tool, and get an importable version. Arvify’s
            adapters detect and support{' '}
            <strong className="font-semibold text-landing-text">Make</strong>,{' '}
            <strong className="font-semibold text-landing-text">n8n</strong>,{' '}
            <strong className="font-semibold text-landing-text">Zapier</strong>, and{' '}
            <strong className="font-semibold text-landing-text">Dify (YAML DSL)</strong>.
          </p>
          <p className="mt-3 text-[14px] font-medium text-landing-muted tabular-nums">
            5 credits per conversion. Complex custom nodes may need a quick manual review.
          </p>
        </div>

        <div className="lg:col-span-6">
          <div className="arvify-landing-card text-landing-text">
            <div className="flex items-center justify-between gap-2 pb-4 border-b border-landing-border">
              <span className="text-[14px] font-semibold text-landing-text">
                Featured conversion example
              </span>
              <span className="arvify-landing-tag-live inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold">
                5 credits
              </span>
            </div>

            <div className="mt-5 flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
              <div className="arvify-landing-node flex flex-1 items-center gap-3 border border-landing-accent bg-landing-node p-4">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-landing-card text-landing-heading shrink-0">
                  <FileJson2 className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="font-mono text-[13px] font-semibold text-landing-heading">
                    Make scenario (JSON)
                  </p>
                  <p className="mt-0.5 text-[13px] text-landing-muted">Paste source export</p>
                </div>
              </div>

              <div className="flex justify-center text-landing-accent shrink-0">
                <ArrowRight className="h-5 w-5 rotate-90 sm:rotate-0" aria-hidden="true" />
              </div>

              <div className="arvify-landing-node flex flex-1 items-center gap-3 bg-landing-panel-deep p-4 text-landing-on-deep">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-landing-on-deep-btn text-landing-illus-bar shrink-0">
                  <FileJson2 className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="font-mono text-[13px] font-semibold">
                    n8n workflow (JSON)
                  </p>
                  <p className="mt-0.5 text-[13px] text-landing-on-deep-muted">
                    Ready to import
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-landing-border pt-4 text-[13px] font-semibold text-landing-heading">
              <span className="text-landing-muted font-medium mr-1">Adapters:</span>
              <span className="rounded-md bg-landing-chip px-2.5 py-1">Make</span>
              <span className="rounded-md bg-landing-chip px-2.5 py-1">n8n</span>
              <span className="rounded-md bg-landing-chip px-2.5 py-1">Zapier</span>
              <span className="rounded-md bg-landing-chip px-2.5 py-1">Dify (YAML DSL)</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* SECTION 3: Safe sharing (includes integrated Autoship version-control strip so nothing feels bloated) */
export function SafeSharingSection({ standalone = false }: { standalone?: boolean }) {
  const HeadingTag = standalone ? 'h1' : 'h2';
  return (
    <section
      id="safe-sharing"
      aria-labelledby="safe-sharing-heading"
      className={
        standalone
          ? 'px-4 pt-6 pb-14 sm:px-6 sm:pt-8 lg:px-10 lg:pb-18'
          : 'scroll-mt-24 border-t border-landing-border px-4 py-14 sm:px-6 lg:px-10 lg:py-20'
      }
    >
      <div className="mx-auto max-w-[1160px]">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-6">
            <p className="text-[14px] font-semibold text-landing-maroon-text">
              Safe sharing &amp; version control
            </p>
            <HeadingTag
              id="safe-sharing-heading"
              className={`${
                standalone ? 'arvify-landing-h1' : 'arvify-landing-h2'
              } mt-1.5 text-balance text-landing-heading`}
            >
              Sharing should not share keys
            </HeadingTag>
            <p className="mt-3.5 max-w-[54ch] text-[16px] leading-relaxed text-landing-muted">
              Keys stay stored as connections inside your private Autoship, never inside the
              workflow file. Forking only copies the steps—and server-side secret scanning runs
              before publishing.
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-2.5 rounded-[18px] border border-landing-border bg-landing-chip px-4 py-3 text-[14px] text-landing-text">
              <ShieldCheck className="h-4 w-4 text-landing-accent shrink-0" aria-hidden="true" />
              <span>Server-side secret scanning before publish</span>
              <span className="arvify-landing-tag-live inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold">
                Live in app
              </span>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="arvify-landing-card text-landing-text">
              <div className="flex items-center justify-between gap-2 pb-4 border-b border-landing-border">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-landing-panel-deep text-landing-on-deep shrink-0">
                    <Send className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[17px] font-semibold text-landing-heading">Telegram</p>
                    <p className="text-[13px] text-landing-muted">@your-bot</p>
                  </div>
                </div>
                <span className="arvify-landing-tag inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold shrink-0">
                  Example
                </span>
              </div>

              <dl className="mt-3 divide-y divide-landing-border text-[14px]">
                <div className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <dt className="text-landing-muted">Account handle</dt>
                  <dd className="font-semibold text-landing-text">@your-bot</dd>
                </div>
                <div className="flex items-center justify-between gap-4 py-2.5">
                  <dt className="text-landing-muted">Bot token</dt>
                  <dd
                    className="font-mono font-semibold tracking-widest text-landing-text"
                    aria-label="Hidden bot token"
                  >
                    ••••••••
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4 py-2.5">
                  <dt className="text-landing-muted">Status</dt>
                  <dd className="inline-flex items-center gap-1.5 font-semibold text-landing-accent">
                    <Check className="h-4 w-4" aria-hidden="true" />
                    Connected
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </div>

        {/* Calm integrated Autoship collaboration strip */}
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
          {VERSION_CONTROL_FEATURES.map((item) => {
            const Icon =
              item.icon === 'diff' ? FileDiff : item.icon === 'branch' ? GitBranch : ShieldCheck;
            return (
              <div key={item.title} className="arvify-landing-tile flex items-start gap-3">
                <span className="mt-0.5 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-landing-chip text-landing-heading shrink-0">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h3 className="text-[15px] font-semibold text-landing-heading">{item.title}</h3>
                  <p className="mt-1 text-[13px] leading-relaxed text-landing-muted">
                    {item.detail}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* SECTION 4: Builder apps (sleek compact directory + interactive Telegram demo) */
type AppFilter = 'all' | 'live' | 'preview';

export function BuilderAppsSection({ standalone = false }: { standalone?: boolean }) {
  const HeadingTag = standalone ? 'h1' : 'h2';
  const [appFilter, setAppFilter] = useState<AppFilter>('all');
  const [chatId, setChatId] = useState('');
  const [message, setMessage] = useState('New inquiry received: ');
  const [validationError, setValidationError] = useState('');
  const [estimateNotice, setEstimateNotice] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const visibleApps = BUILDER_APPS.filter((app) => {
    if (appFilter === 'live') return Boolean(app.isLive);
    if (appFilter === 'preview') return !app.isLive;
    return true;
  });

  const approxInputTokens = Math.max(120, Math.round(message.trim().length / 4) + 100);
  const approxOutputTokens = 150;
  const inputCreditCost = approxInputTokens / 1000;
  const outputCreditCost = (approxOutputTokens / 1000) * 3;
  const aiStepCredits = Math.max(1, Math.ceil(inputCreditCost + outputCreditCost));
  const totalEstimatedCredits = 1 + aiStepCredits;

  const handleInsertVariable = () => {
    const token = '{{step1.body}}';
    const el = textareaRef.current;
    if (!el) {
      setMessage((prev) => `${prev}${token}`);
      return;
    }
    const start = el.selectionStart ?? message.length;
    const end = el.selectionEnd ?? message.length;
    const nextValue = `${message.slice(0, start)}${token}${message.slice(end)}`;
    setMessage(nextValue);
    setEstimateNotice(null);
    if (validationError) setValidationError('');

    const nextCaret = start + token.length;
    window.requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(nextCaret, nextCaret);
    });
  };

  const handleTestRun = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanChatId = chatId.trim();
    const cleanMessage = message.trim();

    if (!cleanChatId) {
      setEstimateNotice(null);
      setValidationError(
        'Enter a chat ID (for example, @my-alerts or -100123456) to preview the test run.'
      );
      return;
    }
    if (!cleanMessage) {
      setEstimateNotice(null);
      setValidationError('Write a message before running the cost preview.');
      return;
    }

    setValidationError('');
    setEstimateNotice(
      `Estimated cost: ${totalEstimatedCredits} credits (1 credit base run + ${aiStepCredits} min AI step for ~${approxInputTokens} input / ~${approxOutputTokens} output tokens).`
    );
  };

  return (
    <section
      id="builder-apps"
      aria-labelledby="builder-apps-heading"
      className={
        standalone
          ? 'px-4 pt-6 pb-14 sm:px-6 sm:pt-8 lg:px-10 lg:pb-18'
          : 'scroll-mt-24 border-t border-landing-border px-4 py-14 sm:px-6 lg:px-10 lg:py-20'
      }
    >
      <div className="mx-auto max-w-[1160px]">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <p className="text-[14px] font-semibold text-landing-maroon-text">
              Builder apps
            </p>
            <HeadingTag
              id="builder-apps-heading"
              className={`${
                standalone ? 'arvify-landing-h1' : 'arvify-landing-h2'
              } mt-1.5 text-balance text-landing-heading`}
            >
              Forms instead of code
            </HeadingTag>
            <p className="mt-2.5 text-[16px] leading-relaxed text-landing-muted">
              Ten apps in our catalog, each opening a simple form inside your Autoship.
            </p>
          </div>

          <div className="arvify-landing-tabs self-start sm:self-auto" role="tablist" aria-label="Filter apps">
            <button
              type="button"
              role="tab"
              aria-selected={appFilter === 'all'}
              onClick={() => setAppFilter('all')}
              className={`arvify-landing-tab ${appFilter === 'all' ? 'arvify-landing-tab-active' : ''}`}
            >
              All ({BUILDER_APPS.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={appFilter === 'live'}
              onClick={() => setAppFilter('live')}
              className={`arvify-landing-tab ${appFilter === 'live' ? 'arvify-landing-tab-active' : ''}`}
            >
              Live &amp; OAuth
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={appFilter === 'preview'}
              onClick={() => setAppFilter('preview')}
              className={`arvify-landing-tab ${appFilter === 'preview' ? 'arvify-landing-tab-active' : ''}`}
            >
              Preview &amp; soon
            </button>
          </div>
        </div>

        {/* Side-by-side calm layout: compact 10-app list left, interactive Telegram step right */}
        <div className="mt-8 grid grid-cols-1 gap-7 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {visibleApps.map((app) => (
              <div key={app.name} className="arvify-landing-tile flex items-start gap-3">
                <span className="mt-0.5 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-landing-chip text-landing-heading shrink-0">
                  <StepIcon name={app.iconName} className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <h3 className="text-[15px] font-semibold text-landing-heading truncate">
                      {app.name}
                    </h3>
                    <span
                      className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[11px] font-semibold whitespace-nowrap ${
                        app.isLive ? 'arvify-landing-tag-live' : 'arvify-landing-tag'
                      }`}
                    >
                      {app.badge}
                    </span>
                  </div>
                  <p className="mt-1 text-[13px] leading-snug text-landing-muted">
                    {app.description}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <div className="lg:col-span-6">
            <form
              onSubmit={handleTestRun}
              noValidate
              className="arvify-landing-card"
              aria-labelledby="telegram-example-title"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-landing-border">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-landing-panel-deep text-landing-on-deep">
                    <Send className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <h3
                    id="telegram-example-title"
                    className="text-[15px] font-semibold text-landing-heading"
                  >
                    Try a Telegram step
                  </h3>
                </div>
                <span className="text-[13px] font-medium text-landing-muted">
                  Interactive demo
                </span>
              </div>

              <div className="mt-4 space-y-4">
                <div>
                  <label
                    htmlFor="example-chat-id"
                    className="block text-[14px] font-semibold text-landing-text"
                  >
                    Chat ID
                  </label>
                  <input
                    id="example-chat-id"
                    type="text"
                    value={chatId}
                    onChange={(e) => {
                      setChatId(e.target.value);
                      if (validationError) setValidationError('');
                      if (estimateNotice) setEstimateNotice(null);
                    }}
                    placeholder="@team-alerts or -100123456"
                    className="mt-1.5 w-full min-h-[44px] rounded-[14px] border border-landing-border bg-landing-chip px-3.5 text-[15px] text-landing-text placeholder:text-landing-muted/65"
                  />
                </div>

                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label
                      htmlFor="example-message"
                      className="block text-[14px] font-semibold text-landing-text"
                    >
                      Message
                    </label>
                    <button
                      type="button"
                      onClick={handleInsertVariable}
                      className="inline-flex min-h-[38px] items-center gap-1 rounded-full border border-landing-border bg-landing-chip px-3 text-[12.5px] font-semibold text-landing-heading hover:border-landing-ghost-border transition-colors whitespace-nowrap"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      Add <span className="font-mono">{'{{step1.body}}'}</span>
                    </button>
                  </div>
                  <textarea
                    ref={textareaRef}
                    id="example-message"
                    rows={3}
                    value={message}
                    onChange={(e) => {
                      setMessage(e.target.value);
                      if (validationError) setValidationError('');
                      if (estimateNotice) setEstimateNotice(null);
                    }}
                    className="mt-1.5 w-full rounded-[14px] border border-landing-border bg-landing-chip px-3.5 py-2.5 text-[15px] leading-relaxed text-landing-text"
                  />
                </div>

                <p className="text-[13px] leading-relaxed text-landing-muted tabular-nums">
                  Live estimate:{' '}
                  <strong className="font-semibold text-landing-text">
                    {totalEstimatedCredits} credits
                  </strong>{' '}
                  (1 base run + {aiStepCredits} min AI step · 1 / 1k input, 3 / 1k output tokens).
                </p>

                {validationError && (
                  <p
                    role="alert"
                    className="rounded-[14px] border border-landing-alert-border bg-landing-alert-bg px-3.5 py-2.5 text-[14px] font-semibold text-landing-alert-text"
                  >
                    {validationError}
                  </p>
                )}

                {estimateNotice && (
                  <div
                    role="status"
                    className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-landing-accent bg-landing-panel-soft px-4 py-3 text-[13.5px] font-semibold text-landing-heading"
                  >
                    <span className="tabular-nums">{estimateNotice}</span>
                    <button
                      type="button"
                      onClick={() => setEstimateNotice(null)}
                      className="arvify-landing-btn-primary min-h-[34px] px-4 text-[13px] font-semibold"
                    >
                      Got it
                    </button>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <button
                    type="submit"
                    className="arvify-landing-btn-primary inline-flex min-h-[44px] items-center justify-center px-6 text-[14px] font-semibold whitespace-nowrap"
                  >
                    Preview estimate
                  </button>
                  <p className="text-[13px] text-landing-muted">Nothing is sent.</p>
                </div>
              </div>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}

/* SECTION 5: Marketplace */
interface MarketplaceSectionProps {
  standalone?: boolean;
  onNavigate: (path: string) => void;
}

export function MarketplaceSection({ standalone = false, onNavigate }: MarketplaceSectionProps) {
  const HeadingTag = standalone ? 'h1' : 'h2';
  const [selectedCategory, setSelectedCategory] = useState<WorkflowCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');

  const trimmedQuery = searchQuery.trim().toLowerCase();
  const visibleWorkflows = EXAMPLE_WORKFLOWS.filter((wf) => {
    const matchesCategory =
      selectedCategory === 'All' || wf.categories.includes(selectedCategory);
    if (!matchesCategory) return false;
    if (!trimmedQuery) return true;
    return (
      wf.title.toLowerCase().includes(trimmedQuery) ||
      wf.description.toLowerCase().includes(trimmedQuery) ||
      wf.chain.some((item) => item.toLowerCase().includes(trimmedQuery)) ||
      wf.categories.some((cat) => cat.toLowerCase().includes(trimmedQuery))
    );
  });

  const handleResetFilters = () => {
    setSearchQuery('');
    setSelectedCategory('All');
  };

  return (
    <section
      id="marketplace"
      aria-labelledby="marketplace-heading"
      className={
        standalone
          ? 'px-4 pt-6 pb-12 sm:px-6 sm:pt-8 lg:px-10 lg:pb-14'
          : 'scroll-mt-24 border-t border-landing-border px-4 py-14 sm:px-6 lg:px-10 lg:py-20'
      }
    >
      <div className="mx-auto max-w-[1160px]">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <p className="text-[14px] font-semibold text-landing-maroon-text">
              Marketplace
            </p>
            <HeadingTag
              id="marketplace-heading"
              className={`${
                standalone ? 'arvify-landing-h1' : 'arvify-landing-h2'
              } mt-1.5 text-balance text-landing-heading`}
            >
              Start from a workflow
            </HeadingTag>
            <p className="mt-2.5 text-[16px] leading-relaxed text-landing-muted">
              Fork any example straight into your Autoship. Paid creator sales are planned next.
            </p>
          </div>
          <a
            href="/app?view=marketplace"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/app?view=marketplace');
            }}
            className="arvify-landing-btn-secondary inline-flex min-h-[44px] w-fit items-center justify-center gap-1.5 px-5 text-[14px] font-semibold whitespace-nowrap shrink-0"
          >
            Open in app
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </a>
        </div>

        <div className="mt-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="relative w-full md:max-w-xs">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-landing-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search workflows..."
              aria-label="Search marketplace workflows"
              className="w-full min-h-[44px] rounded-full border border-landing-glass-border bg-landing-chip pl-10 pr-4 text-[14px] text-landing-text placeholder:text-landing-muted/65 shadow-landing-glass"
            />
          </div>

          <div
            className="arvify-landing-tabs self-start md:self-auto"
            role="group"
            aria-label="Filter workflows by category"
          >
            {CATEGORIES.map((category) => {
              const active = category === selectedCategory;
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => setSelectedCategory(category)}
                  aria-pressed={active}
                  className={`arvify-landing-tab ${active ? 'arvify-landing-tab-active' : ''}`}
                >
                  {category}
                </button>
              );
            })}
          </div>
        </div>

        {visibleWorkflows.length === 0 ? (
          <div className="arvify-landing-card mt-7 py-12 text-center">
            <p className="arvify-landing-panel-heading text-landing-heading">No matching example workflows</p>
            <p className="mt-2 text-[15px] text-landing-muted">
              Try a different search word or switch back to all categories.
            </p>
            <button
              type="button"
              onClick={handleResetFilters}
              className="arvify-landing-btn-secondary mt-5 inline-flex min-h-[44px] items-center justify-center px-5 text-[14px] font-semibold"
            >
              Show all workflows
            </button>
          </div>
        ) : (
          <div className="mt-7 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {visibleWorkflows.map((wf) => (
              <article
                key={wf.id}
                className="arvify-landing-card flex h-full flex-col justify-between text-landing-text"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-[13px] font-medium">
                    <span className="tabular-nums text-landing-muted">
                      {wf.steps.length} {wf.steps.length === 1 ? 'step' : 'steps'}
                    </span>
                    <span className="arvify-landing-tag inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold">
                      Example
                    </span>
                  </div>

                  <h3 className="arvify-landing-panel-heading mt-3 text-landing-heading">{wf.title}</h3>
                  <p className="mt-2 text-[14px] leading-relaxed text-landing-muted">
                    {wf.description}
                  </p>
                  <p className="mt-3 text-[13px] font-semibold text-landing-heading">
                    {wf.chain.join(' → ')}
                  </p>
                </div>

                <div className="mt-5 flex items-center justify-between gap-3 border-t border-landing-border pt-4">
                  <div className="min-w-0">
                    <p className="text-[14px] font-semibold text-landing-text tabular-nums">
                      Est. {wf.credits} credits
                    </p>
                    <p className="text-[12px] text-landing-muted truncate">{wf.creditNote}</p>
                  </div>
                  <a
                    href={`/app?fork=${wf.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate(`/app?fork=${wf.id}`);
                    }}
                    className="arvify-landing-btn-secondary inline-flex min-h-[44px] items-center justify-center gap-1.5 px-4 text-[14px] font-semibold whitespace-nowrap shrink-0"
                  >
                    Fork
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </a>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

/* SECTION 6: Community workflows */
export function CommunityWorkflowsSection({ onNavigate }: { onNavigate: (path: string) => void }) {
  return (
    <section
      id="community-workflows"
      aria-labelledby="community-workflows-heading"
      className="scroll-mt-24 border-t border-landing-border px-4 py-10 sm:px-6 lg:px-10 lg:py-12"
    >
      <div className="mx-auto max-w-[1160px]">
        <div className="arvify-landing-panel-soft flex flex-col items-start justify-between gap-5 md:flex-row md:items-center">
          <div className="flex items-start gap-4 max-w-2xl">
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-landing-chip text-landing-heading shrink-0">
              <Users className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2
                id="community-workflows-heading"
                className="arvify-landing-panel-heading text-landing-heading"
              >
                Community workflows
              </h2>
              <p className="mt-1.5 text-[15px] leading-relaxed text-landing-muted">
                Community workflows appear here as creators publish. Paid sales and creator payouts
                are planned next—early builders can publish free workflows first.
              </p>
            </div>
          </div>

          <a
            href="/app"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/app');
            }}
            className="arvify-landing-btn-primary inline-flex min-h-[44px] items-center justify-center gap-2 px-6 text-[14px] font-semibold whitespace-nowrap shrink-0"
          >
            Start building
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </a>
        </div>
      </div>
    </section>
  );
}

/* SECTION 7: Free credits, Hybrid Pricing, Packs & Live Status (calm tabbed view!) */
type CreditsTab = 'ledger' | 'packs' | 'status';

export function FreeCreditsSection({
  standalone = false,
  onNavigate,
}: {
  standalone?: boolean;
  onNavigate: (path: string) => void;
}) {
  const HeadingTag = standalone ? 'h1' : 'h2';
  const [activeTab, setActiveTab] = useState<CreditsTab>('ledger');

  return (
    <section
      id="free-credits"
      aria-labelledby="free-credits-heading"
      className={
        standalone
          ? 'px-4 pt-6 pb-14 sm:px-6 sm:pt-8 lg:px-10 lg:pb-18'
          : 'scroll-mt-24 border-t border-landing-border px-4 py-14 sm:px-6 lg:px-10 lg:py-20'
      }
    >
      <div className="mx-auto max-w-[1160px]">
        <div className="max-w-2xl">
          <p className="text-[14px] font-semibold text-landing-maroon-text">
            Credits &amp; status
          </p>
          <HeadingTag
            id="free-credits-heading"
            className={`${
              standalone ? 'arvify-landing-h1' : 'arvify-landing-h2'
            } mt-1.5 text-balance text-landing-heading`}
          >
            Free daily credits, hybrid token pricing
          </HeadingTag>
          <p className="mt-2.5 text-[16px] leading-relaxed text-landing-muted">
            Start with 50 free credits, refilled daily. Purchased credits above 50 are never
            removed.
          </p>
        </div>

        {/* Crisp 4-stat summary strip */}
        <div className="mt-7 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="arvify-landing-tile">
            <p className="text-[13px] font-medium text-landing-muted">Welcome bonus</p>
            <p className="mt-1 text-[20px] font-semibold text-landing-heading tabular-nums">
              +50 credits
            </p>
          </div>
          <div className="arvify-landing-tile">
            <p className="text-[13px] font-medium text-landing-muted">Daily free refill</p>
            <p className="mt-1 text-[20px] font-semibold text-landing-heading tabular-nums">
              Back to 50 / day
            </p>
          </div>
          <div className="arvify-landing-tile">
            <p className="text-[13px] font-medium text-landing-muted">AI step (tokens)</p>
            <p className="mt-1 text-[17px] font-semibold text-landing-heading tabular-nums">
              1 / 1k in · 3 / 1k out
            </p>
          </div>
          <div className="arvify-landing-tile">
            <p className="text-[13px] font-medium text-landing-muted">Actions</p>
            <p className="mt-1 text-[17px] font-semibold text-landing-heading tabular-nums">
              1 run · 5 convert
            </p>
          </div>
        </div>

        {/* Clean 3-tab frosted glass switcher */}
        <div className="mt-7 flex flex-wrap items-center justify-between gap-4">
          <div className="arvify-landing-tabs" role="tablist" aria-label="Credits and roadmap details">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'ledger'}
              onClick={() => setActiveTab('ledger')}
              className={`arvify-landing-tab ${activeTab === 'ledger' ? 'arvify-landing-tab-active' : ''}`}
            >
              Example ledger
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'packs'}
              onClick={() => setActiveTab('packs')}
              className={`arvify-landing-tab ${activeTab === 'packs' ? 'arvify-landing-tab-active' : ''}`}
            >
              Credit packs
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'status'}
              onClick={() => setActiveTab('status')}
              className={`arvify-landing-tab ${activeTab === 'status' ? 'arvify-landing-tab-active' : ''}`}
            >
              Live vs. coming soon
            </button>
          </div>

          {activeTab === 'packs' && (
            <span className="arvify-landing-tag inline-flex items-center rounded-md px-2.5 py-1 text-xs font-semibold">
              Payments coming soon (demo mode)
            </span>
          )}
        </div>

        <div className="mt-5">
          {activeTab === 'ledger' && (
            <div className="arvify-landing-card">
              <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-landing-border">
                <h3 className="text-[15px] font-semibold text-landing-heading">
                  Example credit activity
                </h3>
                <span className="arvify-landing-tag inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold">
                  Example
                </span>
              </div>
              <ul className="mt-2 divide-y divide-landing-border">
                {CREDIT_ACTIVITY_EXAMPLES.map((row) => (
                  <li
                    key={row.label}
                    className="flex items-center justify-between gap-4 py-3 text-[15px]"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-landing-text">{row.label}</p>
                      <p className="text-[13px] leading-relaxed text-landing-muted">
                        {row.detail}
                      </p>
                    </div>
                    <span
                      className={`font-semibold tabular-nums whitespace-nowrap rounded-md px-2.5 py-1 text-[13px] shrink-0 ${
                        row.type === 'credit'
                          ? 'bg-landing-panel-deep text-landing-on-deep'
                          : 'bg-landing-chip text-landing-heading'
                      }`}
                    >
                      {row.amount}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 border-t border-landing-border pt-3 text-[13px] text-landing-muted">
                AI output tokens cost 3× input tokens (minimum 1 credit per AI step).
              </p>
            </div>
          )}

          {activeTab === 'packs' && (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {CREDIT_PACKS.map((pack) => (
                <div
                  key={pack.name}
                  className={
                    pack.featured
                      ? 'arvify-landing-panel-deep flex flex-col justify-between sm:col-span-2 lg:col-span-1'
                      : 'arvify-landing-card flex flex-col justify-between'
                  }
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3
                        className={`text-[18px] font-semibold ${
                          pack.featured ? 'text-landing-on-deep' : 'text-landing-heading'
                        }`}
                      >
                        {pack.name}
                      </h3>
                      {pack.featured && (
                        <span className="inline-flex items-center rounded-full bg-landing-on-deep-btn px-2.5 py-0.5 text-xs font-semibold text-landing-illus-bar">
                          Most popular
                        </span>
                      )}
                    </div>
                    <p
                      className={`mt-3 text-[30px] font-semibold tracking-[-0.02em] tabular-nums ${
                        pack.featured ? 'text-landing-on-deep' : 'text-landing-heading'
                      }`}
                    >
                      {pack.price}
                    </p>
                    <p
                      className={`mt-0.5 text-[15px] font-semibold tabular-nums ${
                        pack.featured ? 'text-landing-on-deep-muted' : 'text-landing-text'
                      }`}
                    >
                      {pack.credits}
                    </p>
                    <p
                      className={`mt-2 text-[14px] leading-relaxed ${
                        pack.featured
                          ? 'text-landing-on-deep-muted'
                          : 'text-landing-muted'
                      }`}
                    >
                      {pack.note}
                    </p>
                  </div>

                  <div className="mt-5">
                    <a
                      href="/app"
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate('/app');
                      }}
                      className={
                        pack.featured
                          ? 'arvify-landing-btn-on-deep inline-flex min-h-[44px] w-full items-center justify-center text-[14px] font-semibold'
                          : 'arvify-landing-btn-secondary inline-flex min-h-[44px] w-full items-center justify-center text-[14px] font-semibold'
                      }
                    >
                      Preview in app
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'status' && (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <div className="arvify-landing-panel-soft">
                <div className="flex items-center gap-2.5">
                  <ShieldCheck className="h-5 w-5 text-landing-heading shrink-0" aria-hidden="true" />
                  <h3 className="text-[18px] font-semibold text-landing-heading">
                    Live in the full Arvify app
                  </h3>
                </div>
                <ul className="mt-4 space-y-2.5 text-[14px] leading-relaxed text-landing-text">
                  {REAL_VS_COMING_SOON.live.map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <Check
                        className="mt-0.5 h-4 w-4 text-landing-accent shrink-0"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="arvify-landing-card">
                <div className="flex items-center gap-2.5">
                  <Clock className="h-5 w-5 text-landing-heading shrink-0" aria-hidden="true" />
                  <h3 className="text-[18px] font-semibold text-landing-heading">
                    Demo mode &amp; coming soon
                  </h3>
                </div>
                <ul className="mt-4 space-y-2.5 text-[14px] leading-relaxed text-landing-muted">
                  {REAL_VS_COMING_SOON.comingSoon.map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <span
                        className="mt-2 h-1.5 w-1.5 rounded-full bg-landing-maroon shrink-0"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-4 border-t border-landing-border pt-3 text-[13px] text-landing-muted">
                  This standalone page runs local demos only—no backend calls are made here.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

/* SECTION 8: FAQ */
export function FaqSection({ standalone = false }: { standalone?: boolean }) {
  const HeadingTag = standalone ? 'h1' : 'h2';
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section
      id="faq"
      aria-labelledby="faq-heading"
      className={
        standalone
          ? 'px-4 pt-6 pb-14 sm:px-6 sm:pt-8 lg:px-10 lg:pb-18'
          : 'scroll-mt-24 border-t border-landing-border px-4 py-14 sm:px-6 lg:px-10 lg:py-20'
      }
    >
      <div className="mx-auto max-w-[820px]">
        <div className="text-center">
          <p className="text-[14px] font-semibold text-landing-maroon-text">FAQ</p>
          <HeadingTag
            id="faq-heading"
            className={`${
              standalone ? 'arvify-landing-h1' : 'arvify-landing-h2'
            } mt-1.5 text-balance text-landing-heading`}
          >
            Questions, answered plainly.
          </HeadingTag>
        </div>

        <div className="arvify-landing-faq mt-8 overflow-hidden divide-y divide-landing-border">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openIndex === idx;
            const panelId = `faq-panel-${idx}`;
            const buttonId = `faq-button-${idx}`;
            return (
              <div key={item.question}>
                <h3>
                  <button
                    id={buttonId}
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setOpenIndex(isOpen ? null : idx)}
                    className="flex w-full min-h-[58px] items-center justify-between gap-4 px-6 py-4 text-left text-[16px] font-semibold text-landing-text hover:bg-landing-chip/50 transition-colors"
                  >
                    <span>{item.question}</span>
                    <ChevronDown
                      className={`h-5 w-5 text-landing-muted shrink-0 transition-transform duration-150 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                </h3>
                {isOpen && (
                  <div
                    id={panelId}
                    role="region"
                    aria-labelledby={buttonId}
                    className="px-6 pb-5 text-[15px] leading-relaxed text-landing-muted"
                  >
                    {item.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* FINAL CTA */
export function FinalCtaSection({ onNavigate }: { onNavigate: (path: string) => void }) {
  return (
    <section
      aria-labelledby="final-cta-heading"
      className="border-t border-landing-border px-5 py-16 sm:px-8 sm:py-20 lg:px-12 lg:py-24"
    >
      <div className="arvify-landing-panel-deep mx-auto max-w-[1120px] py-12 text-center sm:py-16">
        <h2
          id="final-cta-heading"
          className="arvify-landing-h2 mx-auto max-w-2xl text-balance text-landing-on-deep"
        >
          Open your first Autoship with 50 free credits
        </h2>
        <div className="mt-7">
          <a
            href="/app"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/app');
            }}
            className="arvify-landing-btn-on-deep inline-flex min-h-[48px] items-center justify-center gap-2 px-8 text-[15px] font-semibold whitespace-nowrap"
          >
            Start building free
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </a>
        </div>
      </div>
    </section>
  );
}

/* FOOTER */
export function Footer({ onNavigate }: { onNavigate: (path: string) => void }) {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-landing-glass-border bg-landing-glass px-5 py-12 sm:px-8 sm:py-14 lg:px-12">
      <div className="mx-auto flex max-w-[1120px] flex-col gap-6 md:flex-row md:items-center md:justify-between">
        <div className="max-w-md">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/');
            }}
            className="inline-flex min-h-[44px] items-center rounded-full"
            aria-label="Arvify home"
          >
            <ArvifyLogo />
          </a>
          <p className="mt-2 text-[14px] leading-relaxed text-landing-muted">
            Examples on this page are labelled. Live capabilities run inside the full Arvify app.
          </p>
        </div>

        <nav
          aria-label="Footer navigation"
          className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[14px] font-medium"
        >
          {FOOTER_NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              onClick={(e) => {
                e.preventDefault();
                onNavigate(link.href);
              }}
              className="inline-flex min-h-[44px] items-center text-landing-muted hover:text-landing-heading transition-colors whitespace-nowrap"
            >
              {link.label}
            </a>
          ))}
        </nav>
      </div>

      <div className="mx-auto mt-7 max-w-[1160px] border-t border-landing-border pt-5 text-[14px] text-landing-muted">
        <p>© {year} Arvify by Feghe. Build, convert, and share AI workflows safely.</p>
        <p className="mt-2 text-[12px]">
          Photography: Markus Spiske via StockSnap (CC0) · Ian Ehm via Wikimedia Commons (CC BY 4.0).
        </p>
      </div>
    </footer>
  );
}
