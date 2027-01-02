import { ArrowRight, Bot, Send, Webhook } from 'lucide-react';

const NODES = [
  { icon: Webhook, title: 'Webhook', detail: 'Make scenario', deep: false },
  { icon: Bot, title: 'AI triage', detail: 'Sorts and summarises', deep: false },
  { icon: Send, title: 'Telegram', detail: 'n8n workflow', deep: true },
] as const;

/**
 * Hero product visual: one real workflow chain, rendered as product UI.
 * Replaces the dashboard screenshot — the thing the hero is about,
 * not a picture of the app chrome.
 */
export function HeroWorkflowVisual() {
  return (
    <figure className="mx-auto w-full max-w-[1040px]">
      <div className="arvify-landing-card p-5 sm:p-8">
        <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:gap-4">
          {NODES.map((node, index) => {
            const Icon = node.icon;
            return (
              <div key={node.title} className="flex flex-col items-stretch gap-3 sm:flex-1 sm:flex-row sm:items-center sm:gap-4">
                {index > 0 && (
                  <span className="flex justify-center text-landing-accent" aria-hidden="true">
                    <ArrowRight className="h-5 w-5 rotate-90 sm:rotate-0" />
                  </span>
                )}
                <div
                  className={`arvify-landing-node flex flex-1 items-center gap-3 p-4 ${
                    node.deep
                      ? 'bg-landing-panel-deep text-landing-on-deep'
                      : 'border border-landing-accent bg-landing-node text-landing-heading'
                  }`}
                >
                  <span
                    className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                      node.deep ? 'bg-landing-on-deep-btn text-landing-illus-bar' : 'bg-landing-card text-landing-heading'
                    }`}
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="font-mono text-[13px] font-semibold">{node.title}</p>
                    <p className={`mt-0.5 text-[13px] ${node.deep ? 'text-landing-on-deep-muted' : 'text-landing-muted'}`}>
                      {node.detail}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <figcaption className="mt-4 text-center text-[13px] text-landing-muted">
        One workflow, every tool. Example shown.
      </figcaption>
    </figure>
  );
}
