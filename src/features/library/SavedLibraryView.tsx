import React, { useEffect, useState } from 'react';
import { Layers, Workflow, Bot } from 'lucide-react';
import { AIAgent, N8nWorkflow, ProjectWorkspace, WorkspaceVisibility } from '@/shared/types/index';
import { WorkflowLibrary } from '@/features/automation/WorkflowLibrary';
import { MyAIAgentsView } from '@/features/agents/MyAIAgentsView';
import { splitAgents, splitWorkflows } from '@/shared/workItems';

interface SavedLibraryViewProps {
  initialTab?: 'workflows' | 'assistants';
  workflows: N8nWorkflow[];
  agents: AIAgent[];
  workspaces?: ProjectWorkspace[];
  activeWorkspace?: ProjectWorkspace;
  unopenedWorkflowIds?: string[];
  unopenedAgentIds?: string[];
  hideExampleWorkflows?: boolean;
  hideExampleAgents?: boolean;
  onToggleHideExampleWorkflows?: () => void;
  onToggleHideExampleAgents?: () => void;
  onSelectWorkflowForStudio: (workflow: N8nWorkflow) => void;
  onSaveWorkflow: (workflow: N8nWorkflow) => void;
  onDeleteWorkflow: (workflowId: string) => void;
  onCloneWorkflow: (workflow: N8nWorkflow) => void;
  onShareWorkflow: (
    workflow: N8nWorkflow,
    visibility: WorkspaceVisibility,
    autoRedact?: boolean
  ) => Promise<{ ok: boolean; shareUrl?: string; error?: string }>;
  onSelectAgentForEdit: (agent: AIAgent) => void;
  onSaveAgent: (agent: AIAgent) => void;
  onDeleteAgent: (agentId: string) => void;
  onNavigateSection: (sectionKey: string) => void;
  onOpenNewWorkflow?: () => void;
  onOpenNewAgent?: () => void;
}

export const SavedLibraryView: React.FC<SavedLibraryViewProps> = ({
  initialTab = 'workflows',
  workflows,
  agents,
  workspaces = [],
  activeWorkspace,
  unopenedWorkflowIds = [],
  unopenedAgentIds = [],
  hideExampleWorkflows,
  hideExampleAgents,
  onToggleHideExampleWorkflows,
  onToggleHideExampleAgents,
  onSelectWorkflowForStudio,
  onSaveWorkflow,
  onDeleteWorkflow,
  onCloneWorkflow,
  onShareWorkflow,
  onSelectAgentForEdit,
  onSaveAgent,
  onDeleteAgent,
  onNavigateSection,
  onOpenNewWorkflow,
  onOpenNewAgent
}) => {
  const [activeTab, setActiveTab] = useState<'workflows' | 'assistants'>(initialTab);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const { userWorkflows } = splitWorkflows(workflows, unopenedWorkflowIds);
  const { userAgents } = splitAgents(agents, unopenedAgentIds);

  return (
    <div data-tour="saved-library-main" className="space-y-5">
      {/* Unified Saved Library Header & Tabs */}
      <div className="bg-[#fbf9f6] dark:bg-[#182018] border border-[#e5dcd0] dark:border-[#243023] rounded-2xl p-4 sm:p-5 shadow-warm-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <span className="p-2.5 rounded-xl bg-[#3d523c] text-white shadow-olive-cta shrink-0">
            <Layers className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-bold text-[#1c221b] dark:text-[#f0f5ef] tracking-tight">
              Saved
            </h1>
            <p className="text-xs text-[#50584b] dark:text-[#a3b2a0]">
              Your saved workflows and AI assistants in one library.
            </p>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Saved library tabs"
          className="inline-flex p-1 rounded-xl bg-[#f1ebe1] dark:bg-[#121812] border border-[#ded5c7] dark:border-[#2a3829] self-start sm:self-auto"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'workflows'}
            onClick={() => setActiveTab('workflows')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'workflows'
                ? 'bg-[#3d523c] text-white shadow-olive-cta'
                : 'text-[#50584b] dark:text-[#a3b2a0] hover:text-[#1c221b] dark:hover:text-white'
            }`}
          >
            <Workflow className="w-3.5 h-3.5" />
            <span>Workflows</span>
            <span
              className={`text-[10px] font-mono tabular-nums px-1.5 py-0.5 rounded-full ${
                activeTab === 'workflows'
                  ? 'bg-white/20 text-white'
                  : 'bg-[#e3dacb] dark:bg-[#243023] text-[#4d574a] dark:text-[#96a694]'
              }`}
            >
              {userWorkflows.length}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'assistants'}
            onClick={() => setActiveTab('assistants')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'assistants'
                ? 'bg-[#852137] text-white shadow-burgundy-cta'
                : 'text-[#50584b] dark:text-[#a3b2a0] hover:text-[#1c221b] dark:hover:text-white'
            }`}
          >
            <Bot className="w-3.5 h-3.5" />
            <span>Assistants</span>
            <span
              className={`text-[10px] font-mono tabular-nums px-1.5 py-0.5 rounded-full ${
                activeTab === 'assistants'
                  ? 'bg-white/20 text-white'
                  : 'bg-[#e3dacb] dark:bg-[#243023] text-[#4d574a] dark:text-[#96a694]'
              }`}
            >
              {userAgents.length}
            </span>
          </button>
        </div>
      </div>

      {/* Tab Body */}
      {activeTab === 'workflows' ? (
        <WorkflowLibrary
          workflows={workflows}
          workspaces={workspaces}
          activeWorkspace={activeWorkspace}
          onSelectWorkflowForStudio={onSelectWorkflowForStudio}
          onSaveWorkflow={onSaveWorkflow}
          onDeleteWorkflow={onDeleteWorkflow}
          onCloneWorkflow={onCloneWorkflow}
          onShareWorkflow={onShareWorkflow}
          onNavigateSection={onNavigateSection}
          unopenedWorkflowIds={unopenedWorkflowIds}
          hideExampleWorkflows={hideExampleWorkflows}
          onToggleHideExampleWorkflows={onToggleHideExampleWorkflows}
          onOpenNewWorkflow={onOpenNewWorkflow}
        />
      ) : (
        <MyAIAgentsView
          agents={agents}
          onSaveAgent={onSaveAgent}
          onDeleteAgent={onDeleteAgent}
          onSelectAgentForEdit={onSelectAgentForEdit}
          onNavigateSection={onNavigateSection}
          unopenedAgentIds={unopenedAgentIds}
          hideExampleAgents={hideExampleAgents}
          onToggleHideExampleAgents={onToggleHideExampleAgents}
          onOpenNewAgent={onOpenNewAgent}
        />
      )}
    </div>
  );
};
