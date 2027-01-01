import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Search, X } from 'lucide-react';
import { EXAMPLE_WORKFLOWS, type ExampleWorkflow } from '../data/workflows';
import { apiFetch } from '@/shared/platform/apiClient';

interface SearchModalProps {
  open: boolean;
  onClose: () => void;
  onSelectWorkflow: (workflow: ExampleWorkflow) => void;
}

function toExampleWorkflow(raw: unknown): ExampleWorkflow | null {
  if (!raw || typeof raw !== 'object') return null;
  const wf = raw as Record<string, unknown>;
  const id = typeof wf.id === 'string' ? wf.id : '';
  if (!id) return null;
  const title = typeof wf.title === 'string' ? wf.title : typeof wf.name === 'string' ? wf.name : 'Untitled workflow';
  const category = typeof wf.category === 'string' ? wf.category : 'Other';
  return {
    id,
    title,
    categories: [category] as ExampleWorkflow['categories'],
    credits: typeof wf.credits === 'number' ? wf.credits : 0,
    creditNote: '',
    chain: Array.isArray(wf.tags) ? wf.tags.filter((t): t is string => typeof t === 'string') : [],
    description: typeof wf.description === 'string' ? wf.description : '',
    promptTemplate: '',
    steps: [],
  };
}

export function SearchModal({ open, onClose, onSelectWorkflow }: SearchModalProps) {
  const [query, setQuery] = useState('');
  const [liveWorkflows, setLiveWorkflows] = useState<ExampleWorkflow[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  // Merge live public workflows (/api/public/explore) with the bundled
  // examples; the static list remains the offline fallback.
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    apiFetch('/api/public/explore')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data || !Array.isArray(data.workflows)) return;
        const mapped = data.workflows
          .map(toExampleWorkflow)
          .filter((wf: ExampleWorkflow | null): wf is ExampleWorkflow => wf !== null);
        setLiveWorkflows(mapped);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    const t = window.setTimeout(() => inputRef.current?.focus(), 30);

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('keydown', handleKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  const trimmed = query.trim().toLowerCase();
  const allWorkflows: ExampleWorkflow[] = [...liveWorkflows, ...EXAMPLE_WORKFLOWS].filter(
    (wf: ExampleWorkflow, index: number, list: ExampleWorkflow[]) =>
      list.findIndex((other: ExampleWorkflow) => other.id === wf.id) === index,
  );
  const matches = allWorkflows.filter((wf) => {
    if (!trimmed) return true;
    return (
      wf.title.toLowerCase().includes(trimmed) ||
      wf.description.toLowerCase().includes(trimmed) ||
      wf.categories.some((cat) => cat.toLowerCase().includes(trimmed)) ||
      wf.chain.some((step) => step.toLowerCase().includes(trimmed))
    );
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-16 sm:pt-24"
      role="dialog"
      aria-modal="true"
      aria-label="Search example workflows"
    >
      <div
        className="fixed inset-0 bg-landing-backdrop backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="arvify-landing-modal relative z-10 w-full max-w-xl max-h-[calc(100dvh-5rem)] overflow-y-auto shadow-2xl">
        <div className="flex items-center gap-3 border-b border-landing-border pb-3">
          <Search className="h-5 w-5 text-landing-muted shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search workflows (e.g. Telegram, Email, Make)..."
            aria-label="Search example workflows"
            className="w-full min-h-[44px] bg-transparent text-base text-landing-text placeholder:text-landing-muted/75 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="inline-flex h-11 w-11 items-center justify-center rounded-full text-landing-muted hover:bg-landing-panel-soft hover:text-landing-text shrink-0"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-3 max-h-[340px] overflow-y-auto divide-y divide-landing-border">
          {matches.length === 0 ? (
            <p className="py-8 text-center text-sm text-landing-muted">
              No example workflows match “{query}”. Try “lead”, “email”, or “calendar”.
            </p>
          ) : (
            matches.map((wf) => (
              <button
                key={wf.id}
                type="button"
                onClick={() => {
                  onSelectWorkflow(wf);
                  onClose();
                }}
                className="flex w-full min-h-[44px] items-center justify-between gap-4 py-3.5 px-2 text-left rounded-xl hover:bg-landing-panel-soft transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-landing-text">
                    {wf.title}{' '}
                    <span className="ml-1.5 text-xs font-medium text-landing-muted">
                      · Example
                    </span>
                  </p>
                  <p className="mt-0.5 text-xs text-landing-muted truncate">
                    {wf.chain.join(' → ')} · <span className="tabular-nums">{wf.credits}</span>{' '}
                    {wf.credits === 1 ? 'credit' : 'credits'}
                  </p>
                </div>
                <ArrowRight className="h-4 w-4 text-landing-accent shrink-0" aria-hidden="true" />
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

interface SignInModalProps {
  open: boolean;
  onClose: () => void;
  onSignIn: (name: string) => void;
  onOpenApp?: () => void;
}

export function SignInModal({ open, onClose, onSignIn, onOpenApp }: SignInModalProps) {
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setError('');
    const t = window.setTimeout(() => inputRef.current?.focus(), 30);
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('keydown', handleKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    const derivedName =
      displayName.trim() ||
      cleanEmail
        .split('@')[0]
        .replace(/[._-]+/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase());
    onSignIn(derivedName);
    setDisplayName('');
    setEmail('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Sign in to Arvify preview"
    >
      <div
        className="fixed inset-0 bg-landing-backdrop backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="arvify-landing-modal relative z-10 w-full max-w-md max-h-[calc(100dvh-2rem)] overflow-y-auto shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[14px] font-semibold text-landing-muted">Preview sign-in</p>
            <h2 className="arvify-landing-panel-heading mt-1 text-landing-heading">
              Open your Autoship workspace
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in dialog"
            className="inline-flex h-11 w-11 items-center justify-center rounded-full text-landing-muted hover:bg-landing-panel-soft hover:text-landing-text shrink-0 -mr-2 -mt-2"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <p className="mt-2 text-sm leading-relaxed text-landing-muted">
          This preview toggles a signed-in header locally (+50 free credits with daily refill). No
          password is stored or sent anywhere. Real sign-in lives inside the full
          Arvify app.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
          <div>
            <label htmlFor="signin-name" className="block text-sm font-semibold text-landing-text">
              First name (optional)
            </label>
            <input
              ref={inputRef}
              id="signin-name"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Alex"
              className="mt-1.5 w-full min-h-[44px] rounded-[14px] border border-landing-border bg-landing-card px-3.5 text-[15px] text-landing-text placeholder:text-landing-muted/60"
            />
          </div>

          <div>
            <label htmlFor="signin-email" className="block text-[14px] font-semibold text-landing-text">
              Email address
            </label>
            <input
              id="signin-email"
              type="email"
              required
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (error) setError('');
              }}
              placeholder="you@example.com"
              className="mt-1.5 w-full min-h-[44px] rounded-[14px] border border-landing-border bg-landing-card px-3.5 text-[15px] text-landing-text placeholder:text-landing-muted/60"
            />
            {error && (
              <p role="alert" className="mt-1.5 text-xs font-medium text-landing-alert-text">
                {error}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-2.5">
            <button
              type="submit"
              className="arvify-landing-btn-primary flex min-h-[44px] w-full items-center justify-center rounded-full px-5 text-sm font-semibold"
            >
              Preview signed-in state
            </button>
            {onOpenApp && (
              <a
                href="/app"
                onClick={(e) => {
                  e.preventDefault();
                  onOpenApp();
                }}
                className="arvify-landing-btn-secondary flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-full px-5 text-sm font-semibold"
              >
                Open Arvify app (/app)
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </a>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
