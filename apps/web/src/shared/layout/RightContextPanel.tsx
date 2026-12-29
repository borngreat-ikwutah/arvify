import React from 'react';
import {
  X,
  Sparkles,
  Workflow,
  Bot,
  Activity,
  Users,
  ShieldCheck,
  BookOpen,
  Trophy,
  ChevronRight,
  ExternalLink,
  Flame,
  CheckCircle2,
  Server
} from 'lucide-react';
import {
  ProjectWorkspace,
  N8nWorkflow,
  AIAgent,
  ExecutionRun,
  ActivityEvent
} from '@/shared/types/index';
import { splitWorkflows, splitAgents, isDemoWorkspace } from '@/shared/workItems';
import { EXAMPLE_WORKFLOWS } from '@/shared/data/examples';

interface RightContextPanelProps {
  isOpen: boolean;
  onClose: () => void;
  activeSection: string;
  activeWorkspace?: ProjectWorkspace;
  workflows?: N8nWorkflow[];
  agents?: AIAgent[];
  executionRuns?: ExecutionRun[];
  activityEvents?: ActivityEvent[];
  onNavigateSection: (sectionKey: string) => void;
}

export const RightContextPanel: React.FC<RightContextPanelProps> = ({
  isOpen,
  onClose,
  activeSection,
  activeWorkspace,
  workflows = [],
  agents = [],
  executionRuns = [],
  activityEvents = [],
  onNavigateSection
}) => {
  if (!isOpen) return null;

  const { userWorkflows } = splitWorkflows(workflows);
  const exampleWorkflows = EXAMPLE_WORKFLOWS;
  const { userAgents } = splitAgents(agents);
  const userStepsCount = userWorkflows.reduce((sum, w) => sum + (w.nodes?.length || 0), 0);
  const isDemoWs = Boolean(activeWorkspace && isDemoWorkspace(activeWorkspace));

  return (
    <>
      <div
        onClick={onClose}
        className="fixed inset-0 z-40 bg-black/35 xl:hidden"
        aria-hidden="true"
      />
      <aside className="fixed inset-y-0 right-0 z-50 xl:sticky xl:top-0 xl:z-20 w-80 max-w-[90vw] bg-[#fbf9f6] dark:bg-[#151c15] border-l border-[#e5dcd0] dark:border-[#243023] shadow-warm-lg xl:shadow-warm-md arvify-section-enter flex flex-col justify-between shrink-0 h-[100dvh] xl:h-screen select-none transition-colors duration-200 overflow-y-auto">
      <div className="p-4 flex flex-col h-full space-y-5">
        {/* Panel Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[#ece4da] dark:border-[#243023]">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#b4691e] dark:text-[#e29a4b]" />
            <span className="text-xs font-bold text-[#1c221b] dark:text-[#f0f5ef] uppercase tracking-wider">
              Helpful Tips
            </span>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-[#6d7768] hover:text-[#1c221b] dark:text-[#8a9987] dark:hover:text-[#f0f5ef] rounded-lg transition-colors"
            title="Hide tips panel"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Dynamic Contextual Body according to activeSection */}

        {/* 1. In Automation Studio / Workflows */}
        {(activeSection === 'automation' || activeSection === 'workflows') && (
          <div className="space-y-4 text-xs">
            <div className="p-3.5 rounded-xl bg-white dark:bg-[#1a221a] border border-[#e5dcd0] dark:border-[#2b382a] shadow-warm-sm space-y-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#3d523c] dark:text-[#86b37e] flex items-center gap-1">
                <Workflow className="w-3.5 h-3.5" /> Workflow Tip
              </span>
              <p className="text-[11px] text-[#50584b] dark:text-[#a3b2a0] leading-relaxed">
                Start with a clean new workflow or copy an example to customize it. Try adding an If / Branch step before sending alerts.
              </p>
            </div>

            <div className="space-y-2">
              <span className="text-[11px] font-bold text-[#1c221b] dark:text-[#f0f5ef] block">
                Your Workspace Summary
              </span>
              <div className="p-2.5 rounded-lg bg-white dark:bg-[#1a221a] border border-[#e5dcd0] dark:border-[#2b382a] shadow-warm-sm text-[11px] space-y-1">
                <div className="flex justify-between text-[#50584b] dark:text-[#a3b2a0]">
                  <span>Your Workflows:</span>
                  <span className="font-mono tabular-nums text-[#1f7a67] dark:text-[#38b296] font-semibold">
                    {userWorkflows.length} ({userStepsCount} steps)
                  </span>
                </div>
                <div className="flex justify-between text-[#50584b] dark:text-[#a3b2a0]">
                  <span>Your AI Assistants:</span>
                  <span className="font-mono tabular-nums font-semibold">
                    {userAgents.length}
                  </span>
                </div>
                <div className="flex justify-between text-[#50584b] dark:text-[#a3b2a0]">
                  <span>Starter Examples:</span>
                  <span className="font-mono tabular-nums text-[#6d7768] dark:text-[#8fa08d]">
                    {exampleWorkflows.length} available
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 2. In AI Assistant Builder */}
        {activeSection === 'agents' && (
          <div className="space-y-4 text-xs">
            <div className="p-3.5 rounded-xl bg-white dark:bg-[#1a221a] border border-[#e5dcd0] dark:border-[#2b382a] shadow-warm-sm space-y-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#b4691e] dark:text-[#e29a4b] flex items-center gap-1">
                <Bot className="w-3.5 h-3.5" /> Assistant Tip
              </span>
              <p className="text-[11px] text-[#50584b] dark:text-[#a3b2a0] leading-relaxed">
                AI assistants give clearer, more consistent answers when you write their rules as short numbered steps.
              </p>
            </div>

            <div className="space-y-2">
              <span className="text-[11px] font-bold text-[#1c221b] dark:text-[#f0f5ef] block">
                Saved Keys Status
              </span>
              <div className="p-2.5 rounded-lg bg-white dark:bg-[#1a221a] border border-[#e5dcd0] dark:border-[#2b382a] shadow-warm-sm text-[11px] space-y-1">
                <div className="flex justify-between items-center text-[#50584b] dark:text-[#a3b2a0]">
                  <span>Secret Keys:</span>
                  <span className="text-[#1f7a67] dark:text-[#38b296] font-semibold text-[10px]">Ready</span>
                </div>
                <div className="flex justify-between items-center text-[#50584b] dark:text-[#a3b2a0]">
                  <span>Privacy:</span>
                  <span className="font-mono text-[10px]">Locked Locally</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 3. Default / Workspace / Dashboard View */}
        {activeSection !== 'automation' &&
          activeSection !== 'workflows' &&
          activeSection !== 'agents' && (
            <div className="space-y-4 text-xs">
              <div className="p-3.5 rounded-xl bg-white dark:bg-[#1a221a] border border-[#e5dcd0] dark:border-[#2b382a] shadow-warm-sm space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#3d523c] dark:text-[#86b37e] flex items-center gap-1">
                    <Users className="w-3.5 h-3.5" /> {isDemoWs ? 'Example Team' : 'Team Members'}
                  </span>
                  {isDemoWs && (
                    <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded bg-[#f4efe7] dark:bg-[#222d21] text-[#6d7768] dark:text-[#8fa08d] border border-[#ded5c7] dark:border-[#2e3d2d]">
                      Example
                    </span>
                  )}
                </div>
                <div className="space-y-1.5 pt-1">
                  {activeWorkspace && activeWorkspace.members?.length > 0 ? (
                    activeWorkspace.members.slice(0, 3).map((m) => (
                      <div key={m.id} className="flex items-center gap-2">
                        <img src={m.avatar} alt={m.name} className="w-5 h-5 rounded-full object-cover" />
                        <div className="truncate text-[11px]">
                          <span className="font-semibold text-[#1c221b] dark:text-[#f0f5ef] block truncate">
                            {m.name}
                          </span>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-[11px] text-[#6d7768] dark:text-[#8fa08d]">
                      No active autoship selected yet.
                    </p>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <span className="text-[11px] font-bold text-[#1c221b] dark:text-[#f0f5ef] block">
                  Quick Links
                </span>
                <div className="space-y-1.5">
                  <button
                    onClick={() => onNavigateSection('projects')}
                    className="w-full text-left p-2.5 rounded-xl bg-white dark:bg-[#1a221a] border border-[#e5dcd0] dark:border-[#2b382a] shadow-warm-sm text-[11px] font-medium text-[#3d523c] dark:text-[#86b37e] hover:bg-[#f2ece3] dark:hover:bg-[#202b1f] transition-colors flex items-center justify-between"
                  >
                    <span>Autoships &amp; Version History</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => onNavigateSection('integrations')}
                    className="w-full text-left p-2.5 rounded-xl bg-white dark:bg-[#1a221a] border border-[#e5dcd0] dark:border-[#2b382a] shadow-warm-sm text-[11px] font-medium text-[#3d523c] dark:text-[#86b37e] hover:bg-[#f2ece3] dark:hover:bg-[#202b1f] transition-colors flex items-center justify-between"
                  >
                    <span>Connected Apps</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => onNavigateSection('vault')}
                    className="w-full text-left p-2.5 rounded-xl bg-white dark:bg-[#1a221a] border border-[#e5dcd0] dark:border-[#2b382a] shadow-warm-sm text-[11px] font-medium text-[#852137] dark:text-[#f092a8] hover:bg-[#fbf3f5] dark:hover:bg-[#2a1920] transition-colors flex items-center justify-between"
                  >
                    <span>Secret Keys</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          )}

        {/* Footer info */}
        <div className="pt-4 border-t border-[#ece4da] dark:border-[#243023] text-[10px] text-[#7d8778] flex items-center justify-between">
          <span>Arvify Workspace</span>
          <span className="font-mono">Auto-Saved</span>
        </div>
      </div>
      </aside>
    </>
  );
};
