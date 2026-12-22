import React from 'react';
import { Keyboard, X, Sparkles, ArrowRight } from 'lucide-react';

export interface ShortcutGuideTipItem {
  label: string;
  keys: string[];
}

export interface ContextualShortcutGuide {
  contextKey: string;
  badge: string;
  title: string;
  description: string;
  tips: ShortcutGuideTipItem[];
}

export const CONTEXTUAL_SHORTCUT_GUIDES: Record<string, ContextualShortcutGuide> = {
  dashboard: {
    contextKey: 'dashboard',
    badge: 'Quick Start Keys',
    title: 'Move faster across Arvify',
    description: 'Create autoships, workflows, or open the search palette from anywhere.',
    tips: [
      { label: 'Command Palette & Search', keys: ['Ctrl / ⌘', 'K'] },
      { label: 'New Autoship', keys: ['Ctrl / ⌘', 'Alt', 'P'] },
      { label: 'New Workflow', keys: ['Ctrl / ⌘', 'Alt', 'W'] }
    ]
  },
  projects: {
    contextKey: 'projects',
    badge: 'Autoship Keys',
    title: 'Manage autoships with keys',
    description: 'Launch a new autoship or jump straight into Workflow Studio.',
    tips: [
      { label: 'New Autoship', keys: ['Ctrl / ⌘', 'Alt', 'P'] },
      { label: 'Chord: Create Autoship', keys: ['C', 'P'] },
      { label: 'Jump to Workflow Studio', keys: ['G', 'W'] }
    ]
  },
  automation: {
    contextKey: 'automation',
    badge: 'Canvas & Workflow Guide',
    title: 'Arrange & wire steps visually',
    description:
      'Drag steps freely on the canvas, drag from a right dot to a left dot to connect, and click any wire’s × button to disconnect.',
    tips: [
      { label: 'New Workflow', keys: ['Ctrl / ⌘', 'Alt', 'W'] },
      { label: 'Toggle Ask Arvify', keys: ['Ctrl / ⌘', 'J'] },
      { label: 'All Keyboard Shortcuts', keys: ['Ctrl / ⌘', '/'] }
    ]
  },
  agents: {
    contextKey: 'agents',
    badge: 'Assistant Builder Keys',
    title: 'Build & test assistants faster',
    description: 'Spin up a new AI assistant or open the quick Ask Arvify panel anytime.',
    tips: [
      { label: 'New AI Assistant', keys: ['Ctrl / ⌘', 'Alt', 'A'] },
      { label: 'Toggle Ask Arvify', keys: ['Ctrl / ⌘', 'J'] },
      { label: 'Jump to Secret Keys', keys: ['Ctrl / ⌘', 'Alt', 'S'] }
    ]
  },
  templates: {
    contextKey: 'templates',
    badge: 'Template Keys',
    title: 'Jump between templates & studio',
    description: 'Clone any starter template, then press G then W to open Workflow Studio.',
    tips: [
      { label: 'New Workflow', keys: ['Ctrl / ⌘', 'Alt', 'W'] },
      { label: 'Go to Studio', keys: ['G', 'W'] },
      { label: 'Quick Search', keys: ['Ctrl / ⌘', 'K'] }
    ]
  },
  vault: {
    contextKey: 'vault',
    badge: 'Secret Keys',
    title: 'Open Secret Keys in one press',
    description: 'Return to Secret Keys from any page whenever you need to add or unlock an API key.',
    tips: [
      { label: 'Open Secret Keys', keys: ['Ctrl / ⌘', 'Alt', 'S'] },
      { label: 'Go to Assistant Builder', keys: ['G', 'A'] },
      { label: 'All Shortcuts', keys: ['Ctrl / ⌘', '/'] }
    ]
  },
  default: {
    contextKey: 'default',
    badge: 'Shortcut Guide',
    title: 'Keyboard shortcuts at your fingertips',
    description: 'Use two-key chords or quick shortcuts to create and navigate without leaving your keyboard.',
    tips: [
      { label: 'Quick Actions Palette', keys: ['Ctrl / ⌘', 'K'] },
      { label: 'Go to Dashboard / Studio', keys: ['G', 'D / W'] },
      { label: 'Show All Shortcuts', keys: ['Ctrl / ⌘', '/'] }
    ]
  }
};

export function getShortcutGuideForSection(section: string): ContextualShortcutGuide {
  if (section === 'saved' || section === 'my_automations' || section === 'workflows' || section === 'my_agents') {
    return CONTEXTUAL_SHORTCUT_GUIDES.templates;
  }
  return CONTEXTUAL_SHORTCUT_GUIDES[section] || CONTEXTUAL_SHORTCUT_GUIDES.default;
}

interface ShortcutGuidePopupProps {
  guide: ContextualShortcutGuide | null;
  onDismiss: () => void;
  onDisableTips: () => void;
  onOpenAllShortcuts: () => void;
}

export const ShortcutGuidePopup: React.FC<ShortcutGuidePopupProps> = ({
  guide,
  onDismiss,
  onDisableTips,
  onOpenAllShortcuts
}) => {
  if (!guide) return null;

  return (
    <aside
      role="status"
      aria-live="polite"
      className="hidden sm:block fixed bottom-4 left-4 sm:bottom-6 sm:left-6 lg:left-[17rem] z-[60] w-[calc(100vw-2rem)] max-w-[360px] bg-white/95 dark:bg-[#192119]/95 backdrop-blur-md border border-[#ded5c7] dark:border-[#2e3d2c] rounded-2xl shadow-warm-lg p-3.5 arvify-tour-card-enter"
    >
      <div className="flex items-start justify-between gap-2 mb-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="p-1.5 rounded-lg bg-[#fbf3f5] dark:bg-[#351821] border border-[#ebd7dc] dark:border-[#542131] text-[#852137] dark:text-[#f092a8] shrink-0">
            <Keyboard className="w-3.5 h-3.5" />
          </span>
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#3d523c] dark:text-[#86b37e]">
              <Sparkles className="w-2.5 h-2.5 text-[#b4691e] dark:text-[#e5a94c]" />
              <span>{guide.badge}</span>
            </span>
            <h4 className="text-xs font-bold text-[#191c18] dark:text-[#f0f5ef] truncate">
              {guide.title}
            </h4>
          </div>
        </div>

        <button
          type="button"
          onClick={onDismiss}
          className="p-1 rounded-lg text-[#50584b] dark:text-[#9aa897] hover:bg-[#f4f0e8] dark:hover:bg-[#232f22] transition-colors shrink-0"
          aria-label="Dismiss shortcut guide"
          title="Dismiss"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <p className="text-[11px] text-[#50584b] dark:text-[#a3b2a0] leading-relaxed mb-2.5">
        {guide.description}
      </p>

      <div className="space-y-1.5 mb-3">
        {guide.tips.map((tip) => (
          <div
            key={tip.label}
            className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-[#faf7f2] dark:bg-[#131913] border border-[#ece4da] dark:border-[#263325]"
          >
            <span className="text-[11px] font-medium text-[#2d332a] dark:text-[#d3ddd0] truncate">
              {tip.label}
            </span>
            <div className="flex items-center gap-1 shrink-0">
              {tip.keys.map((k, idx) => (
                <React.Fragment key={`${tip.label}-${k}-${idx}`}>
                  <kbd className="px-1.5 py-0.5 text-[10px] font-mono font-semibold rounded bg-white dark:bg-[#1e271e] border border-[#d6ccbc] dark:border-[#344432] text-[#191c18] dark:text-[#f0f5ef] shadow-xs">
                    {k}
                  </kbd>
                  {idx < tip.keys.length - 1 && (
                    <span className="text-[10px] text-[#8a9485]">+</span>
                  )}
                </React.Fragment>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#ece4da] dark:border-[#263325] text-[11px]">
        <button
          type="button"
          onClick={onDisableTips}
          className="text-[#6a7566] dark:text-[#8fa08d] hover:text-[#191c18] dark:hover:text-[#f0f5ef] font-medium transition-colors"
        >
          Don&apos;t show tips
        </button>

        <button
          type="button"
          onClick={onOpenAllShortcuts}
          className="inline-flex items-center gap-1 font-semibold text-[#852137] dark:text-[#f092a8] hover:underline"
        >
          <span>View All Shortcuts</span>
          <ArrowRight className="w-3 h-3" />
        </button>
      </div>
    </aside>
  );
};
