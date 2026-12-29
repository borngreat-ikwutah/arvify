export type TourPlacement = 'auto' | 'top' | 'bottom' | 'left' | 'right' | 'center';

export interface GuidedTourStep {
  id: string;
  title: string;
  description: string;
  /** Optional Arvify navigation section key to switch to automatically before highlighting */
  section?: string;
  /** Primary CSS selector to spotlight */
  targetSelector: string;
  /** Optional fallback CSS selector if the primary target is currently hidden/unmounted */
  fallbackSelector?: string;
  /** Preferred tooltip position relative to the spotlighted region */
  placement?: TourPlacement;
  /** Extra spacing (px) around the highlighted element */
  spotlightPadding?: number;
  /** Optional helpful tip rendered softly inside the card */
  tip?: string;
}

export const HAS_SEEN_TOUR_STORAGE_KEY = 'hasSeenTour';

export const ARVIFY_ONBOARDING_TOUR_STEPS: GuidedTourStep[] = [
  {
    id: 'dashboard-overview',
    title: 'Dashboard',
    description:
      'Your home screen for checking recent activity and jumping back into your work. Click any card to open it right away.',
    section: 'dashboard',
    targetSelector: '[data-tour="dashboard-overview"]',
    placement: 'bottom',
    spotlightPadding: 10
  },
  {
    id: 'projects-overview',
    title: 'Autoships',
    description:
      'Group the workflows and AI assistants for one business goal, like Customer Support. Keep everything for that goal organized in one place.',
    section: 'projects',
    targetSelector: '[data-tour="projects-overview"]',
    placement: 'bottom',
    spotlightPadding: 10
  },
  {
    id: 'automation-studio',
    title: 'Workflow Studio',
    description:
      'Build step-by-step workflows visually by dragging and connecting blocks. Test your steps here before turning them on.',
    section: 'automation',
    targetSelector: '[data-tour="automation-studio-graph"]',
    fallbackSelector: '[data-tour="automation-studio-main"]',
    placement: 'bottom',
    spotlightPadding: 8
  },
  {
    id: 'ai-agent-builder',
    title: 'Assistant Builder',
    description:
      'Create your own AI assistant using plain-English instructions. Chat with it to test how it replies before you save.',
    section: 'agents',
    targetSelector: '[data-tour="agent-builder-main"]',
    placement: 'bottom',
    spotlightPadding: 8
  },
  {
    id: 'saved-library',
    title: 'Saved library',
    description:
      'Find all of your saved workflows and AI assistants in one tidy library. Switch tabs anytime to open, copy, or share them.',
    section: 'saved',
    targetSelector: '[data-tour="saved-library-main"]',
    placement: 'bottom',
    spotlightPadding: 8
  },
  {
    id: 'execution-monitor',
    title: 'Run History',
    description:
      'See every time your workflows ran and whether each step succeeded. If something stops, clear error notes help you fix it.',
    section: 'executions',
    targetSelector: '[data-tour="execution-monitor-main"]',
    placement: 'bottom',
    spotlightPadding: 8
  },
  {
    id: 'ask-arvify',
    title: 'Ask Arvify',
    description:
      'Ask Arvify whenever you want ideas or help building a workflow. Turn any answer straight into a working draft.',
    section: 'ai_assistant',
    targetSelector: '[data-tour="ask-arvify-main"]',
    placement: 'bottom',
    spotlightPadding: 8
  }
];
