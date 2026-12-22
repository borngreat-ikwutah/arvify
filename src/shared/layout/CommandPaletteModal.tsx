import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  FolderPlus,
  Workflow,
  Bot,
  KeyRound,
  LayoutDashboard,
  FolderTree,
  Play,
  Layers,
  Compass,
  Sparkles,
  Keyboard,
  ArrowRight,
  X,
  PanelLeft,
  Moon,
  Sun,
  GitBranch
} from 'lucide-react';

export type QuickCreateMode = 'project' | 'workflow' | 'agent';

export interface CommandPaletteModalProps {
  isOpen: boolean;
  initialView?: 'palette' | 'shortcuts' | 'create_project' | 'create_workflow' | 'create_agent';
  onClose: () => void;
  onNavigateSection: (sectionKey: string) => void;
  onCreateProject: (name: string, description: string, visibility: 'private' | 'public') => void;
  onCreateWorkflow: (name: string, triggerType: 'webhook' | 'schedule' | 'manual') => void;
  onCreateAgent: (name: string, tagline: string) => void;
  onToggleCopilot: () => void;
  onToggleSidebar: () => void;
  onToggleDarkMode: () => void;
  darkMode: boolean;
  onStartTour: () => void;
}

interface PaletteItem {
  id: string;
  label: string;
  subtitle: string;
  category: 'Create New' | 'Go To' | 'Workspace & Tools';
  shortcut?: string;
  keywords: string;
  icon: React.FC<{ className?: string }>;
  accentClass?: string;
  action: () => void;
}

const SHORTCUT_GROUPS = [
  {
    title: 'Create New',
    items: [
      { label: 'New Autoship', keys: ['Ctrl / ⌘', 'Alt', 'P'], chord: 'C then P / R' },
      { label: 'New Workflow', keys: ['Ctrl / ⌘', 'Alt', 'W'], chord: 'C then W' },
      { label: 'New AI Assistant', keys: ['Ctrl / ⌘', 'Alt', 'A'], chord: 'C then A' },
      { label: 'Add Secret Key', keys: ['Ctrl / ⌘', 'Alt', 'S'], chord: 'C then S' }
    ]
  },
  {
    title: 'Quick Navigation',
    items: [
      { label: 'Command Palette & Quick Search', keys: ['Ctrl / ⌘', 'K'], chord: undefined },
      { label: 'Go to Dashboard', keys: ['G', 'D'], chord: undefined },
      { label: 'Go to Autoships', keys: ['G', 'P'], chord: undefined },
      { label: 'Go to Workflow Studio', keys: ['G', 'W'], chord: undefined },
      { label: 'Go to Assistant Builder', keys: ['G', 'A'], chord: undefined },
      { label: 'Go to Run History', keys: ['G', 'R'], chord: undefined },
      { label: 'Go to Templates', keys: ['G', 'T'], chord: undefined },
      { label: 'Go to Secret Keys', keys: ['G', 'V'], chord: undefined }
    ]
  },
  {
    title: 'Workspace Controls',
    items: [
      { label: 'Toggle Quick Ask Arvify', keys: ['Ctrl / ⌘', 'J'], chord: undefined },
      { label: 'Toggle Left Sidebar', keys: ['Ctrl / ⌘', 'B'], chord: undefined },
      { label: 'Toggle Light / Dark Theme', keys: ['Ctrl / ⌘', 'Alt', 'D'], chord: undefined },
      { label: 'Open Shortcuts Guide', keys: ['Ctrl / ⌘', '/'], chord: 'or ?' }
    ]
  }
];

export const CommandPaletteModal: React.FC<CommandPaletteModalProps> = ({
  isOpen,
  initialView = 'palette',
  onClose,
  onNavigateSection,
  onCreateProject,
  onCreateWorkflow,
  onCreateAgent,
  onToggleCopilot,
  onToggleSidebar,
  onToggleDarkMode,
  darkMode,
  onStartTour
}) => {
  const [view, setView] = useState<'palette' | 'shortcuts' | QuickCreateMode>('palette');
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);

  // Quick Create form fields
  const [createName, setCreateName] = useState('');
  const [createDescription, setCreateDescription] = useState('');
  const [projectVisibility, setProjectVisibility] = useState<'private' | 'public'>('private');
  const [workflowTrigger, setWorkflowTrigger] = useState<'webhook' | 'schedule' | 'manual'>('webhook');

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const createInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setQuery('');
    setSelectedIndex(0);
    setCreateName('');
    setCreateDescription('');
    setProjectVisibility('private');
    setWorkflowTrigger('webhook');

    if (initialView === 'create_project') setView('project');
    else if (initialView === 'create_workflow') setView('workflow');
    else if (initialView === 'create_agent') setView('agent');
    else if (initialView === 'shortcuts') setView('shortcuts');
    else setView('palette');
  }, [isOpen, initialView]);

  useEffect(() => {
    if (!isOpen) return;
    const t = window.setTimeout(() => {
      if (view === 'palette') searchInputRef.current?.focus();
      if (view === 'project' || view === 'workflow' || view === 'agent') {
        createInputRef.current?.focus();
      }
    }, 30);
    return () => window.clearTimeout(t);
  }, [isOpen, view]);

  const items: PaletteItem[] = useMemo(
    () => [
      {
        id: 'new-project',
        label: 'New Autoship',
        subtitle: 'Create a new autoship for workflows and AI assistants',
        category: 'Create New',
        shortcut: 'Ctrl+Alt+P · C P',
        keywords: 'create new autoship project repository repo workspace folder',
        icon: FolderPlus,
        accentClass: 'text-[#3d523c] dark:text-[#86b37e] bg-[#edf3ec] dark:bg-[#202d1f]',
        action: () => setView('project')
      },
      {
        id: 'new-workflow',
        label: 'New Workflow',
        subtitle: 'Start a new visual automation in Workflow Studio',
        category: 'Create New',
        shortcut: 'Ctrl+Alt+W · C W',
        keywords: 'create new workflow studio flow n8n make zapier',
        icon: Workflow,
        accentClass: 'text-[#852137] dark:text-[#f092a8] bg-[#fbf3f5] dark:bg-[#351821]',
        action: () => setView('workflow')
      },
      {
        id: 'new-agent',
        label: 'New AI Assistant',
        subtitle: 'Build a custom AI assistant with instructions and tools',
        category: 'Create New',
        shortcut: 'Ctrl+Alt+A · C A',
        keywords: 'create new ai assistant agent bot prompt',
        icon: Bot,
        accentClass: 'text-[#b4691e] dark:text-[#e29a4b] bg-[#fdf5ea] dark:bg-[#2c2012]',
        action: () => setView('agent')
      },
      {
        id: 'new-secret',
        label: 'Add Secret Key',
        subtitle: 'Store an encrypted API key or token in Secret Keys',
        category: 'Create New',
        shortcut: 'Ctrl+Alt+S · C S',
        keywords: 'create add secret key api vault password gemini',
        icon: KeyRound,
        accentClass: 'text-[#852137] dark:text-[#f092a8] bg-[#fbf3f5] dark:bg-[#351821]',
        action: () => {
          onNavigateSection('vault');
          onClose();
        }
      },
      {
        id: 'go-dashboard',
        label: 'Dashboard',
        subtitle: 'Overview, metrics, and recent activity',
        category: 'Go To',
        shortcut: 'G D',
        keywords: 'home dashboard overview stats',
        icon: LayoutDashboard,
        action: () => {
          onNavigateSection('dashboard');
          onClose();
        }
      },
      {
        id: 'go-projects',
        label: 'Autoships',
        subtitle: 'Manage autoships, workflows, and team access',
        category: 'Go To',
        shortcut: 'G P',
        keywords: 'autoships projects repositories branches commits diff',
        icon: FolderTree,
        action: () => {
          onNavigateSection('projects');
          onClose();
        }
      },
      {
        id: 'go-studio',
        label: 'Workflow Studio',
        subtitle: 'Visual workflow builder and converter',
        category: 'Go To',
        shortcut: 'G W',
        keywords: 'workflow studio graph canvas nodes',
        icon: GitBranch,
        action: () => {
          onNavigateSection('automation');
          onClose();
        }
      },
      {
        id: 'go-agents',
        label: 'Assistant Builder',
        subtitle: 'Configure and test AI assistants live',
        category: 'Go To',
        shortcut: 'G A',
        keywords: 'ai assistants builder evals',
        icon: Bot,
        action: () => {
          onNavigateSection('agents');
          onClose();
        }
      },
      {
        id: 'go-saved',
        label: 'Saved',
        subtitle: 'Browse your saved workflows and AI assistants',
        category: 'Go To',
        keywords: 'saved library workflows assistants',
        icon: Layers,
        action: () => {
          onNavigateSection('saved');
          onClose();
        }
      },
      {
        id: 'go-executions',
        label: 'Run History',
        subtitle: 'Inspect workflow runs and step results',
        category: 'Go To',
        shortcut: 'G R',
        keywords: 'executions run history logs monitor',
        icon: Play,
        action: () => {
          onNavigateSection('executions');
          onClose();
        }
      },
      {
        id: 'go-templates',
        label: 'Templates',
        subtitle: 'One-click workflow templates across 10 categories',
        category: 'Go To',
        shortcut: 'G T',
        keywords: 'templates starter library clone',
        icon: Layers,
        action: () => {
          onNavigateSection('templates');
          onClose();
        }
      },
      {
        id: 'go-explore',
        label: 'Explore',
        subtitle: 'Discover and clone public workflows and autoships',
        category: 'Go To',
        keywords: 'explore community public workflows autoships',
        icon: Compass,
        action: () => {
          onNavigateSection('explore');
          onClose();
        }
      },
      {
        id: 'toggle-copilot',
        label: 'Toggle Quick Ask Arvify',
        subtitle: 'Open or close the quick Ask Arvify panel',
        category: 'Workspace & Tools',
        shortcut: 'Ctrl+J',
        keywords: 'ask arvify copilot ai chat assistant drawer',
        icon: Sparkles,
        action: () => {
          onClose();
          onToggleCopilot();
        }
      },
      {
        id: 'toggle-sidebar',
        label: 'Toggle Left Sidebar',
        subtitle: 'Collapse or expand navigation for more canvas space',
        category: 'Workspace & Tools',
        shortcut: 'Ctrl+B',
        keywords: 'sidebar collapse expand navigation menu',
        icon: PanelLeft,
        action: () => {
          onToggleSidebar();
          onClose();
        }
      },
      {
        id: 'toggle-theme',
        label: darkMode ? 'Switch to Warm Cream (Light)' : 'Switch to Olive Night (Dark)',
        subtitle: 'Change appearance theme',
        category: 'Workspace & Tools',
        shortcut: 'Ctrl+Alt+D',
        keywords: 'dark light theme appearance mode',
        icon: darkMode ? Sun : Moon,
        action: () => {
          onToggleDarkMode();
          onClose();
        }
      },
      {
        id: 'view-shortcuts',
        label: 'Keyboard Shortcuts Reference',
        subtitle: 'View all Arvify hotkeys and quick chords',
        category: 'Workspace & Tools',
        shortcut: 'Ctrl+/ · ?',
        keywords: 'keyboard shortcuts hotkeys cheat sheet help',
        icon: Keyboard,
        action: () => setView('shortcuts')
      },
      {
        id: 'start-tour',
        label: 'Take Interactive Guided Tour',
        subtitle: 'Walk through all 7 main tools step by step',
        category: 'Workspace & Tools',
        keywords: 'guided tour onboarding walkthrough',
        icon: Compass,
        action: () => {
          onClose();
          onStartTour();
        }
      }
    ],
    [
      darkMode,
      onClose,
      onNavigateSection,
      onStartTour,
      onToggleCopilot,
      onToggleDarkMode,
      onToggleSidebar
    ]
  );

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.keywords.toLowerCase().includes(q)
    );
  }, [items, query]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query, view]);

  // Keyboard controls inside modal
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (view !== 'palette' && initialView === 'palette') {
          setView('palette');
        } else {
          onClose();
        }
        return;
      }

      if (view === 'palette' && filteredItems.length > 0) {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          setSelectedIndex((prev) => (prev + 1) % filteredItems.length);
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          setSelectedIndex((prev) => (prev - 1 + filteredItems.length) % filteredItems.length);
        } else if (e.key === 'Enter') {
          e.preventDefault();
          filteredItems[selectedIndex]?.action();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, view, initialView, filteredItems, selectedIndex, onClose]);

  if (!isOpen) return null;

  const handleQuickCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (view === 'project') {
      const name = createName.trim() || 'New Automation Autoship';
      const desc = createDescription.trim() || 'Versioned AI workflows and team automation repository.';
      onCreateProject(name, desc, projectVisibility);
      onClose();
    } else if (view === 'workflow') {
      const name = createName.trim() || 'Untitled Workflow';
      onCreateWorkflow(name, workflowTrigger);
      onClose();
    } else if (view === 'agent') {
      const name = createName.trim() || 'New AI Assistant';
      const tagline = createDescription.trim() || 'Helpful AI assistant with custom instructions and tools';
      onCreateAgent(name, tagline);
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-[80] bg-black/55 backdrop-blur-xs flex items-start justify-center p-3 sm:p-6 pt-[8vh] sm:pt-[12vh] select-none"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Arvify Quick Actions and Shortcuts"
    >
      <div className="w-full max-w-xl bg-[#fffdf9] dark:bg-[#171f17] border border-[#ded5c7] dark:border-[#2c3a2b] rounded-2xl shadow-warm-lg overflow-hidden arvify-tour-card-enter">
        {/* Mode: Command Palette */}
        {view === 'palette' && (
          <>
            <div className="flex items-center gap-2.5 px-4 py-3 border-b border-[#ece4da] dark:border-[#243023]">
              <Search className="w-4 h-4 text-[#50584b] dark:text-[#8fa08d] shrink-0" />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Type a command, create something new, or jump anywhere..."
                className="w-full bg-transparent text-xs sm:text-sm text-[#191c18] dark:text-[#f0f5ef] focus:outline-none placeholder:text-[#889384] dark:placeholder:text-[#6a7967]"
              />
              <button
                type="button"
                onClick={() => setView('shortcuts')}
                className="px-2 py-1 rounded-lg text-[11px] font-semibold bg-[#f4f0e8] dark:bg-[#222d22] text-[#50584b] dark:text-[#a3b2a0] hover:text-[#191c18] dark:hover:text-white border border-[#ded5c7] dark:border-[#2e3d2d] flex items-center gap-1 shrink-0 transition-colors"
                title="View keyboard shortcuts"
              >
                <Keyboard className="w-3 h-3" />
                <span className="hidden sm:inline">Shortcuts</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="p-1 rounded-lg text-[#6d7768] hover:text-[#191c18] dark:hover:text-white hover:bg-[#f2ece3] dark:hover:bg-[#232f22] transition-colors"
                aria-label="Close command palette"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="max-h-[60vh] overflow-y-auto p-2 space-y-3 custom-scrollbar">
              {filteredItems.length === 0 ? (
                <div className="py-10 text-center text-xs text-[#50584b] dark:text-[#a3b2a0]">
                  No matching commands for &ldquo;{query}&rdquo;.
                </div>
              ) : (
                (['Create New', 'Go To', 'Workspace & Tools'] as const).map((cat) => {
                  const catItems = filteredItems.filter((it) => it.category === cat);
                  if (catItems.length === 0) return null;
                  return (
                    <div key={cat} className="space-y-1">
                      <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#6a7566] dark:text-[#8fa08d]">
                        {cat}
                      </div>
                      {catItems.map((item) => {
                        const globalIdx = filteredItems.indexOf(item);
                        const isSelected = globalIdx === selectedIndex;
                        const Icon = item.icon;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onMouseEnter={() => setSelectedIndex(globalIdx)}
                            onClick={item.action}
                            className={`w-full flex items-center justify-between gap-3 px-2.5 py-2 rounded-xl text-left transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-[#edf3ec] dark:bg-[#223121] ring-1 ring-[#3d523c]/30'
                                : 'hover:bg-[#f6f2eb] dark:hover:bg-[#1e281e]'
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <span
                                className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                                  item.accentClass ||
                                  'bg-[#f3efe9] dark:bg-[#202b1f] text-[#3d523c] dark:text-[#86b37e]'
                                }`}
                              >
                                <Icon className="w-4 h-4" />
                              </span>
                              <div className="min-w-0">
                                <span className="text-xs font-bold text-[#191c18] dark:text-[#f0f5ef] block truncate">
                                  {item.label}
                                </span>
                                <span className="text-[11px] text-[#50584b] dark:text-[#a3b2a0] block truncate">
                                  {item.subtitle}
                                </span>
                              </div>
                            </div>

                            {item.shortcut && (
                              <span className="hidden sm:inline-block px-2 py-0.5 rounded-md text-[10px] font-mono font-medium bg-[#f3efe9] dark:bg-[#121712] text-[#50584b] dark:text-[#a3b2a0] border border-[#e2d8cb] dark:border-[#2c3a2b] whitespace-nowrap shrink-0">
                                {item.shortcut}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  );
                })
              )}
            </div>

            <div className="px-4 py-2 border-t border-[#ece4da] dark:border-[#243023] bg-[#faf7f2] dark:bg-[#141b14] flex items-center justify-between text-[10px] text-[#6a7566] dark:text-[#8fa08d]">
              <span>↑↓ Navigate · Enter to select · Esc to close</span>
              <span className="font-mono">⌘K / Ctrl+K</span>
            </div>
          </>
        )}

        {/* Mode: Quick Create Project / Repository / Workflow / AI Assistant */}
        {(view === 'project' || view === 'workflow' || view === 'agent') && (
          <form onSubmit={handleQuickCreateSubmit} className="p-5 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#ece4da] dark:border-[#243023]">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-xl bg-[#3d523c] text-white flex items-center justify-center shadow-olive-cta">
                  {view === 'project' ? (
                    <FolderPlus className="w-4 h-4" />
                  ) : view === 'workflow' ? (
                    <Workflow className="w-4 h-4" />
                  ) : (
                    <Bot className="w-4 h-4" />
                  )}
                </span>
                <div>
                  <h3 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef]">
                    {view === 'project'
                      ? 'New Autoship'
                      : view === 'workflow'
                      ? 'New Visual Workflow'
                      : 'New AI Assistant'}
                  </h3>
                  <p className="text-[11px] text-[#50584b] dark:text-[#a3b2a0]">
                    {view === 'project'
                      ? 'Groups the workflows and AI assistants for one goal.'
                      : view === 'workflow'
                      ? 'Opens straight in Workflow Studio ready to build.'
                      : 'Opens straight in Assistant Builder ready to test.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-lg text-[#6d7768] hover:text-[#191c18] dark:hover:text-white hover:bg-[#f2ece3] dark:hover:bg-[#232f22]"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-[#191c18] dark:text-[#f0f5ef]">
                  {view === 'project'
                    ? 'Autoship Name'
                    : view === 'workflow'
                    ? 'Workflow Name'
                    : 'Assistant Name'}
                </label>
                <input
                  ref={createInputRef}
                  type="text"
                  value={createName}
                  onChange={(e) => setCreateName(e.target.value)}
                  placeholder={
                    view === 'project'
                      ? 'e.g. Customer Onboarding Hub'
                      : view === 'workflow'
                      ? 'e.g. Slack Lead Notifier'
                      : 'e.g. Support Reply Helper'
                  }
                  className="w-full px-3.5 py-2 rounded-xl bg-white dark:bg-[#121712] border border-[#dcd4c8] dark:border-[#2e3d2d] text-xs text-[#191c18] dark:text-[#f0f5ef] focus:outline-none focus:ring-2 focus:ring-[#3d523c]/25 focus:border-[#3d523c]"
                />
              </div>

              {view === 'workflow' ? (
                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-[#191c18] dark:text-[#f0f5ef]">
                    How should it start?
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: 'webhook', label: 'Webhook Event' },
                      { id: 'schedule', label: 'Timer Schedule' },
                      { id: 'manual', label: 'Manual Run' }
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setWorkflowTrigger(opt.id as any)}
                        className={`py-2 px-2.5 rounded-xl text-xs font-semibold border transition-all ${
                          workflowTrigger === opt.id
                            ? 'bg-[#3d523c] text-white border-[#3d523c] shadow-olive-cta'
                            : 'bg-[#faf7f2] dark:bg-[#141b14] text-[#50584b] dark:text-[#a3b2a0] border-[#ded5c7] dark:border-[#2c3a2b]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-[#191c18] dark:text-[#f0f5ef]">
                    {view === 'project' ? 'Short Description (optional)' : 'Role / Tagline (optional)'}
                  </label>
                  <input
                    type="text"
                    value={createDescription}
                    onChange={(e) => setCreateDescription(e.target.value)}
                    placeholder={
                      view === 'project'
                        ? 'What automations live in this autoship?'
                        : 'What does this AI assistant help with?'
                    }
                    className="w-full px-3.5 py-2 rounded-xl bg-white dark:bg-[#121712] border border-[#dcd4c8] dark:border-[#2e3d2d] text-xs text-[#191c18] dark:text-[#f0f5ef] focus:outline-none focus:ring-2 focus:ring-[#3d523c]/25 focus:border-[#3d523c]"
                  />
                </div>
              )}

              {view === 'project' && (
                <div className="flex items-center gap-2 pt-1">
                  {(['private', 'public'] as const).map((vis) => (
                    <button
                      key={vis}
                      type="button"
                      onClick={() => setProjectVisibility(vis)}
                      className={`flex-1 py-2 px-3 rounded-xl text-xs font-semibold border capitalize transition-all ${
                        projectVisibility === vis
                          ? 'bg-[#3d523c] text-white border-[#3d523c]'
                          : 'bg-[#faf7f2] dark:bg-[#141b14] text-[#50584b] dark:text-[#a3b2a0] border-[#ded5c7] dark:border-[#2c3a2b]'
                      }`}
                    >
                      {vis} Autoship
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-[#ece4da] dark:border-[#243023] flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setView('palette')}
                className="text-xs font-medium text-[#50584b] dark:text-[#a3b2a0] hover:text-[#191c18] dark:hover:text-white px-2 py-1"
              >
                ← All Commands
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#852137] hover:bg-[#6f192c] text-white shadow-burgundy-cta flex items-center gap-1.5 transition-all"
              >
                <span>
                  {view === 'project'
                    ? 'Create Autoship'
                    : view === 'workflow'
                    ? 'Create & Open Studio'
                    : 'Create & Open Builder'}
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </form>
        )}

        {/* Mode: Keyboard Shortcuts Cheat Sheet */}
        {view === 'shortcuts' && (
          <div className="p-5 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#ece4da] dark:border-[#243023]">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-xl bg-[#eef3ec] dark:bg-[#223121] text-[#3d523c] dark:text-[#86b37e] flex items-center justify-center">
                  <Keyboard className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef]">
                    Keyboard Shortcuts
                  </h3>
                  <p className="text-[11px] text-[#50584b] dark:text-[#a3b2a0]">
                    Browser-safe shortcuts to create autoships, workflows, and navigate fast.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-lg text-[#6d7768] hover:text-[#191c18] dark:hover:text-white hover:bg-[#f2ece3] dark:hover:bg-[#232f22]"
                aria-label="Close shortcuts"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="max-h-[55vh] overflow-y-auto space-y-4 pr-1 custom-scrollbar">
              {SHORTCUT_GROUPS.map((group) => (
                <div key={group.title} className="space-y-1.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#6a7566] dark:text-[#8fa08d]">
                    {group.title}
                  </div>
                  <div className="rounded-xl border border-[#e5ddd1] dark:border-[#2a3829] divide-y divide-[#efe9df] dark:divide-[#243023] overflow-hidden">
                    {group.items.map((item) => (
                      <div
                        key={item.label}
                        className="flex items-center justify-between gap-3 px-3 py-2 bg-[#faf7f2]/70 dark:bg-[#141b14] text-xs"
                      >
                        <span className="font-medium text-[#191c18] dark:text-[#f0f5ef]">
                          {item.label}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <div className="flex items-center gap-1">
                            {item.keys.map((k, idx) => (
                              <React.Fragment key={k}>
                                <kbd className="px-1.5 py-0.5 rounded-md bg-white dark:bg-[#1e271e] border border-[#dcd4c8] dark:border-[#324330] text-[10px] font-mono font-semibold text-[#191c18] dark:text-[#e5ece3] shadow-xs">
                                  {k}
                                </kbd>
                                {idx < item.keys.length - 1 && (
                                  <span className="text-[10px] text-[#7d8778]">+</span>
                                )}
                              </React.Fragment>
                            ))}
                          </div>
                          {item.chord && (
                            <span className="hidden sm:inline text-[10px] text-[#6a7566] dark:text-[#8fa08d] font-mono">
                              ({item.chord})
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-[#ece4da] dark:border-[#243023] flex items-center justify-between">
              <button
                type="button"
                onClick={() => setView('palette')}
                className="text-xs font-semibold text-[#3d523c] dark:text-[#86b37e] hover:underline"
              >
                ← Back to Command Palette
              </button>
              <span className="text-[10px] text-[#6a7566] dark:text-[#8fa08d]">
                Note: Ctrl+Alt avoids browser tab/window shortcuts
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
