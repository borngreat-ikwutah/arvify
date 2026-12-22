import React, { useState } from 'react';
import {
  Workflow,
  Bot,
  Play,
  ArrowRight,
  Plus,
  Zap,
  CheckCircle2,
  AlertCircle,
  Clock,
  Sparkles,
  Layers,
  Server,
  Activity,
  ChevronRight,
  FolderTree,
  GitFork,
  Star,
  Globe,
  Lock,
  ExternalLink,
  Copy,
  ChevronDown,
  EyeOff,
  Eye
} from 'lucide-react';
import {
  ProjectWorkspace,
  N8nWorkflow,
  AIAgent,
  ExecutionRun,
  ActivityEvent,
  UserProfile,
  WebhookEndpoint,
  AutomationTemplate
} from '../../shared/types/index';
import {
  EXAMPLE_AUTOMATION_TEMPLATES,
  EXAMPLE_WORKSPACES,
  EXAMPLE_WORKFLOWS,
  EXAMPLE_AGENTS,
  EXAMPLE_EXECUTION_RUNS,
  EXAMPLE_ACTIVITY_EVENTS
} from '../../shared/data/examples';
import {
  isDemoWorkspace,
  splitWorkflows,
  splitWorkspaces,
  splitAgents,
  splitExecutionRuns,
  splitActivityEvents,
  splitTemplates
} from '../../shared/workItems';

interface AutomationDashboardProps {
  activeWorkspace?: ProjectWorkspace;
  workspaces?: ProjectWorkspace[];
  onSelectWorkspace?: (ws: ProjectWorkspace) => void;
  workflows: N8nWorkflow[];
  onSelectWorkflowForStudio?: (wf: N8nWorkflow) => void;
  agents: AIAgent[];
  onSelectAgentForBuilder?: (agent: AIAgent) => void;
  executionRuns: ExecutionRun[];
  activityEvents: ActivityEvent[];
  customTemplates?: AutomationTemplate[];
  webhooks?: WebhookEndpoint[];
  currentUser: UserProfile | null;
  onNavigateSection: (sectionKey: string) => void;
  onOpenCopilot?: () => void;
  unopenedProjectIds?: string[];
  unopenedWorkflowIds?: string[];
  unopenedAgentIds?: string[];
  hideExampleProjects?: boolean;
  onToggleHideExampleProjects?: () => void;
  hideExampleWorkflows?: boolean;
  onToggleHideExampleWorkflows?: () => void;
  hideExampleAgents?: boolean;
  onToggleHideExampleAgents?: () => void;
  hideExampleRuns?: boolean;
  onToggleHideExampleRuns?: () => void;
  hideExampleActivity?: boolean;
  onToggleHideExampleActivity?: () => void;
  hideExampleTemplates?: boolean;
  onToggleHideExampleTemplates?: () => void;
  onOpenNewProject?: () => void;
  onOpenNewWorkflow?: () => void;
  onOpenNewAgent?: () => void;
}

export const AutomationDashboard: React.FC<AutomationDashboardProps> = ({
  activeWorkspace,
  workspaces = [],
  onSelectWorkspace,
  workflows,
  onSelectWorkflowForStudio,
  agents,
  onSelectAgentForBuilder,
  executionRuns,
  activityEvents,
  customTemplates = [],
  webhooks = [],
  currentUser,
  onNavigateSection,
  onOpenCopilot,
  unopenedProjectIds = [],
  unopenedWorkflowIds = [],
  unopenedAgentIds = [],
  hideExampleProjects: controlledHideProjects,
  onToggleHideExampleProjects,
  hideExampleWorkflows: controlledHideWorkflows,
  onToggleHideExampleWorkflows,
  hideExampleAgents: controlledHideAgents,
  onToggleHideExampleAgents,
  hideExampleRuns: controlledHideRuns,
  onToggleHideExampleRuns,
  hideExampleActivity: controlledHideActivity,
  onToggleHideExampleActivity,
  hideExampleTemplates: controlledHideTemplates,
  onToggleHideExampleTemplates,
  onOpenNewProject,
  onOpenNewWorkflow,
  onOpenNewAgent
}) => {
  const [localHideProjects, setLocalHideProjects] = useState(false);
  const [localHideWorkflows, setLocalHideWorkflows] = useState(false);
  const [localHideAgents, setLocalHideAgents] = useState(false);
  const [localHideRuns, setLocalHideRuns] = useState(false);
  const [localHideActivity, setLocalHideActivity] = useState(false);
  const [localHideTemplates, setLocalHideTemplates] = useState(false);

  const isExampleProjectsHidden = controlledHideProjects ?? localHideProjects;
  const isExampleWorkflowsHidden = controlledHideWorkflows ?? localHideWorkflows;
  const isExampleAgentsHidden = controlledHideAgents ?? localHideAgents;
  const isExampleRunsHidden = controlledHideRuns ?? localHideRuns;
  const isExampleActivityHidden = controlledHideActivity ?? localHideActivity;
  const isExampleTemplatesHidden = controlledHideTemplates ?? localHideTemplates;

  const handleToggleExampleProjects = () => {
    if (onToggleHideExampleProjects) onToggleHideExampleProjects();
    else setLocalHideProjects((prev) => !prev);
  };

  const handleToggleExampleWorkflows = () => {
    if (onToggleHideExampleWorkflows) onToggleHideExampleWorkflows();
    else setLocalHideWorkflows((prev) => !prev);
  };

  const handleToggleExampleAgents = () => {
    if (onToggleHideExampleAgents) onToggleHideExampleAgents();
    else setLocalHideAgents((prev) => !prev);
  };

  const handleToggleExampleRuns = () => {
    if (onToggleHideExampleRuns) onToggleHideExampleRuns();
    else setLocalHideRuns((prev) => !prev);
  };

  const handleToggleExampleActivity = () => {
    if (onToggleHideExampleActivity) onToggleHideExampleActivity();
    else setLocalHideActivity((prev) => !prev);
  };

  const handleToggleExampleTemplates = () => {
    if (onToggleHideExampleTemplates) onToggleHideExampleTemplates();
    else setLocalHideTemplates((prev) => !prev);
  };

  const { userWorkspaces } = splitWorkspaces(workspaces, unopenedProjectIds);
  const exampleWorkspaces = EXAMPLE_WORKSPACES;
  const { userWorkflows } = splitWorkflows(workflows, unopenedWorkflowIds);
  const exampleWorkflows = EXAMPLE_WORKFLOWS;
  const { userAgents } = splitAgents(agents, unopenedAgentIds);
  const exampleAgents = EXAMPLE_AGENTS;
  const { userRuns } = splitExecutionRuns(executionRuns);
  const exampleRuns = EXAMPLE_EXECUTION_RUNS;
  const { userEvents } = splitActivityEvents(activityEvents);
  const exampleEvents = EXAMPLE_ACTIVITY_EVENTS;
  const { userTemplates } = splitTemplates(customTemplates);
  const exampleTemplates = EXAMPLE_AUTOMATION_TEMPLATES;

  const unopenedProjectSet = new Set(unopenedProjectIds);
  const unopenedWorkflowSet = new Set(unopenedWorkflowIds);
  const unopenedAgentSet = new Set(unopenedAgentIds);

  const activeUserWorkflowsCount = userWorkflows.filter((w) => w.active).length;
  const successfulUserRunsCount = userRuns.filter((r) => r.status === 'success').length;
  const failedUserRunsCount = userRuns.filter((r) => r.status === 'error').length;
  const isViewingExampleWorkspace = Boolean(activeWorkspace && isDemoWorkspace(activeWorkspace));

  return (
    <div className="space-y-6">
      {/* 1. Hero Welcome & Quick Launch Banner */}
      <div
        data-tour="dashboard-overview"
        className="relative overflow-hidden bg-gradient-to-br from-white via-white to-[#f9f4eb] dark:from-[#182018] dark:via-[#182018] dark:to-[#1f291e] border border-[#dfd6c8] dark:border-[#2c3a2b] rounded-2xl p-6 sm:p-7 shadow-warm-md"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#50584b] dark:text-[#a3b2a0]">
              <span className="flex items-center gap-1.5 font-semibold text-[#3d523c] dark:text-[#7da575]">
                <span className="w-2 h-2 rounded-full bg-[#466c40]" />
                Arvify
              </span>
              <span aria-hidden="true">·</span>
              <span>Autoships, Workflows &amp; AI Assistants</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1.5 flex-wrap">
                <span>
                  Active Autoship:{' '}
                  <strong className="text-[#191c18] dark:text-[#f0f5ef]">
                    {activeWorkspace?.name || 'None yet'}
                  </strong>
                </span>
                {isViewingExampleWorkspace && (
                  <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#efeae0] dark:bg-[#222b22] text-[#677264] dark:text-[#96a694] border border-[#ded5c7] dark:border-[#2d3a2c]">
                    {userWorkspaces.length === 0 ? 'Starter Preview · Example' : 'Example'}
                  </span>
                )}
              </span>
            </div>

            <h1 className="text-xl sm:text-2xl font-bold text-[#191c18] dark:text-[#f0f5ef] tracking-tight leading-snug">
              Arvify — The AI Builder Marketplace &amp; Workflow Studio.
            </h1>
            <p className="text-xs sm:text-sm text-[#50584b] dark:text-[#a3b2a0] leading-relaxed">
              {currentUser
                ? `Welcome back, ${currentUser.name.split(' ')[0]} — discover community AI workflows & agents, fork them into your autoships, or export clean JSON anywhere.`
                : 'Discover reusable AI workflows, agents, and autoship blueprints shared by builders—fork into Studio, customize with real apps, and export anywhere without lock-in.'}
            </p>
          </div>

          {/* Quick Action Matrix */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              onClick={() => onNavigateSection('explore')}
              className="px-4 py-2.5 bg-[#852137] hover:bg-[#6f192c] text-white text-xs font-semibold rounded-xl flex items-center gap-2 shadow-burgundy-cta transition-all whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-4 h-4" />
              <span>AI Marketplace</span>
            </button>
            <button
              onClick={() => onNavigateSection('automation')}
              className="px-4 py-2.5 bg-[#3d523c] hover:bg-[#324331] text-white text-xs font-semibold rounded-xl flex items-center gap-2 shadow-olive-cta transition-all whitespace-nowrap shrink-0"
            >
              <Workflow className="w-4 h-4" />
              <span>Workflow Studio</span>
            </button>
            <button
              onClick={() => onNavigateSection('agents')}
              className="px-4 py-2.5 bg-[#f4f0e8] dark:bg-[#202b20] hover:bg-[#eae3d6] dark:hover:bg-[#273527] text-[#191c18] dark:text-[#f0f5ef] border border-[#d8cfc0] dark:border-[#324231] text-xs font-semibold rounded-xl flex items-center gap-2 shadow-warm-sm transition-all whitespace-nowrap shrink-0"
            >
              <Bot className="w-4 h-4 text-[#852137] dark:text-[#f092a8]" />
              <span>Assistant Builder</span>
            </button>
            <button
              onClick={() => onNavigateSection('projects')}
              className="px-4 py-2.5 bg-[#f4f0e8] dark:bg-[#202b20] hover:bg-[#eae3d6] dark:hover:bg-[#273527] text-[#191c18] dark:text-[#f0f5ef] border border-[#d8cfc0] dark:border-[#324231] text-xs font-semibold rounded-xl flex items-center gap-2 shadow-warm-sm transition-all whitespace-nowrap shrink-0"
            >
              <FolderTree className="w-4 h-4 text-[#3d523c] dark:text-[#7da575]" />
              <span>Autoships</span>
            </button>
          </div>
        </div>

        {/* 5 Primary Operational Metric Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 mt-6 pt-6 border-t border-[#ece4da] dark:border-[#243023]">
          <div
            onClick={() => onNavigateSection('projects')}
            className="p-3.5 rounded-xl bg-white/85 dark:bg-[#1c241c] border border-[#e2d9cb] dark:border-[#2c3a2b] shadow-warm-sm hover:border-[#3d523c] cursor-pointer arvify-card-interactive"
          >
            <div className="flex items-center justify-between text-xs text-[#50584b] dark:text-[#a3b2a0] font-medium mb-1">
              <span>My Autoships</span>
              <FolderTree className="w-3.5 h-3.5 text-[#3d523c] dark:text-[#7da575]" />
            </div>
            <div className="text-xl font-bold text-[#191c18] dark:text-[#f0f5ef] font-mono tabular-nums">
              {userWorkspaces.length}
            </div>
            <div className="text-[11px] text-[#50584b] dark:text-[#a3b2a0] mt-1">
              {userWorkspaces.length === 0
                ? `${exampleWorkspaces.length} example autoships`
                : `${unopenedProjectIds.length > 0 ? `${unopenedProjectIds.length} new · ` : ''}Saved autoships`}
            </div>
          </div>

          <div
            onClick={() => onNavigateSection('my_automations')}
            className="p-3.5 rounded-xl bg-white/85 dark:bg-[#1c241c] border border-[#e2d9cb] dark:border-[#2c3a2b] shadow-warm-sm hover:border-[#3d523c] cursor-pointer arvify-card-interactive"
          >
            <div className="flex items-center justify-between text-xs text-[#50584b] dark:text-[#a3b2a0] font-medium mb-1">
              <span>My Workflows</span>
              <Workflow className="w-3.5 h-3.5 text-[#3d523c] dark:text-[#7da575]" />
            </div>
            <div className="text-xl font-bold text-[#191c18] dark:text-[#f0f5ef] font-mono tabular-nums">
              {userWorkflows.length}
            </div>
            <div className="text-[11px] text-[#50584b] dark:text-[#a3b2a0] mt-1 tabular-nums">
              {userWorkflows.length === 0
                ? `${exampleWorkflows.length} example workflows`
                : `${activeUserWorkflowsCount} Active`}
            </div>
          </div>

          <div
            onClick={() => onNavigateSection('agents')}
            className="p-3.5 rounded-xl bg-white/85 dark:bg-[#1c241c] border border-[#e2d9cb] dark:border-[#2c3a2b] shadow-warm-sm hover:border-[#b4691e] cursor-pointer arvify-card-interactive"
          >
            <div className="flex items-center justify-between text-xs text-[#50584b] dark:text-[#a3b2a0] font-medium mb-1">
              <span>My Assistants</span>
              <Bot className="w-3.5 h-3.5 text-[#b4691e] dark:text-[#eab05c]" />
            </div>
            <div className="text-xl font-bold text-[#191c18] dark:text-[#f0f5ef] font-mono tabular-nums">
              {userAgents.length}
            </div>
            <div className="text-[11px] text-[#50584b] dark:text-[#a3b2a0] mt-1">
              {userAgents.length === 0
                ? `${exampleAgents.length} example assistants`
                : `${unopenedAgentIds.length > 0 ? `${unopenedAgentIds.length} new · ` : ''}Ready to help`}
            </div>
          </div>

          <div
            onClick={() => onNavigateSection('executions')}
            className="p-3.5 rounded-xl bg-white/85 dark:bg-[#1c241c] border border-[#e2d9cb] dark:border-[#2c3a2b] shadow-warm-sm hover:border-[#1f7a67] cursor-pointer arvify-card-interactive"
          >
            <div className="flex items-center justify-between text-xs text-[#50584b] dark:text-[#a3b2a0] font-medium mb-1">
              <span>My Passed Runs</span>
              <CheckCircle2 className="w-3.5 h-3.5 text-[#1f7a67] dark:text-[#5cc9b0]" />
            </div>
            <div className="text-xl font-bold text-[#1f7a67] dark:text-[#5cc9b0] font-mono tabular-nums">
              {successfulUserRunsCount}
            </div>
            <div className="text-[11px] text-[#50584b] dark:text-[#a3b2a0] mt-1">
              {userRuns.length === 0
                ? `${exampleRuns.length} example runs`
                : 'Finished smoothly'}
            </div>
          </div>

          <div
            onClick={() => onNavigateSection('executions')}
            className="p-3.5 rounded-xl bg-white/85 dark:bg-[#1c241c] border border-[#e2d9cb] dark:border-[#2c3a2b] shadow-warm-sm hover:border-[#852137] cursor-pointer arvify-card-interactive"
          >
            <div className="flex items-center justify-between text-xs text-[#50584b] dark:text-[#a3b2a0] font-medium mb-1">
              <span>Needs Attention</span>
              <AlertCircle className="w-3.5 h-3.5 text-[#852137] dark:text-[#f092a8]" />
            </div>
            <div className="text-xl font-bold text-[#852137] dark:text-[#f092a8] font-mono tabular-nums">
              {failedUserRunsCount}
            </div>
            <div className="text-[11px] text-[#50584b] dark:text-[#a3b2a0] mt-1">
              {userRuns.length === 0 ? 'No user errors' : 'Errors to check'}
            </div>
          </div>
        </div>
      </div>

      {/* 2. Main Two-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Projects & Workflows (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          {/* Projects: Your Work vs Examples */}
          <div className="bg-white dark:bg-[#182018] border border-[#ded5c7] dark:border-[#2c3a2b] rounded-2xl p-5 shadow-warm-sm space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#ece4da] dark:border-[#243023]">
              <div className="flex items-center gap-2">
                <FolderTree className="w-4 h-4 text-[#3d523c] dark:text-[#7da575]" />
                <h2 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef]">
                  Autoships
                </h2>
              </div>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => (onOpenNewProject ? onOpenNewProject() : onNavigateSection('projects'))}
                  className="px-3 py-1.5 bg-[#3d523c] hover:bg-[#324331] text-white text-[11px] font-semibold rounded-lg flex items-center gap-1 shadow-olive-cta transition-colors whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Autoship</span>
                </button>
                <button
                  onClick={() => onNavigateSection('projects')}
                  className="text-xs text-[#3d523c] dark:text-[#7da575] font-semibold hover:underline flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <span>View All</span>
                  <ChevronRight className="w-3 h-3" />
                </button>
              </div>
            </div>

            {/* Section 1: Your Work (Primary) */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#3d523c] dark:text-[#86b37e]">
                    Your Work
                  </span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#eaf1e9] dark:bg-[#202c1f] text-[#3d523c] dark:text-[#86b37e] tabular-nums">
                    {userWorkspaces.length}
                  </span>
                </div>
              </div>

              {userWorkspaces.length === 0 ? (
                <div className="p-5 rounded-xl bg-[#faf7f2] dark:bg-[#141b14] border-2 border-dashed border-[#d7ccb8] dark:border-[#2e3c2d] text-center space-y-3">
                  <p className="text-xs font-medium text-[#50584b] dark:text-[#a3b2a0]">
                    You have no autoships yet. Create your first one.
                  </p>
                  <button
                    type="button"
                    onClick={() => (onOpenNewProject ? onOpenNewProject() : onNavigateSection('projects'))}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#3d523c] hover:bg-[#324331] text-white text-xs font-bold rounded-xl shadow-olive-cta transition-all"
                  >
                    <Plus className="w-4 h-4" />
                    <span>New Autoship</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {userWorkspaces.map((ws) => {
                    const isActiveWs = ws.id === activeWorkspace?.id;
                    const isNew = unopenedProjectSet.has(ws.id);
                    return (
                      <div
                        key={ws.id}
                        onClick={() => {
                          onSelectWorkspace?.(ws);
                          onNavigateSection('projects');
                        }}
                        className={`p-3.5 rounded-xl border cursor-pointer flex flex-col justify-between arvify-card-interactive ${
                          isNew
                            ? 'bg-[#fdf8eb] dark:bg-[#242416] border-2 border-[#b4691e]/75 dark:border-[#e29a4b]/75 shadow-warm-md'
                            : isActiveWs
                            ? 'bg-[#edf3ec]/85 dark:bg-[#1e2c1d] border-[#3d523c]/60 dark:border-[#5b8753]/60 border-l-4 border-l-[#3d523c] dark:border-l-[#7da575] shadow-warm-sm'
                            : 'bg-white dark:bg-[#1a221a] border-[#ded5c7] dark:border-[#2c3a2b] hover:border-[#3d523c]/60'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="space-y-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h4 className="text-xs font-bold text-[#191c18] dark:text-[#f0f5ef] truncate">
                                {ws.name}
                              </h4>
                              {isNew && (
                                <span className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-md bg-[#852137] text-white shadow-2xs">
                                  New
                                </span>
                              )}
                              <span className="text-[11px] font-medium text-[#50584b] dark:text-[#a3b2a0] inline-flex items-center gap-1">
                                {ws.isPublic ? <Globe className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                                <span>{ws.isPublic ? 'Public' : 'Private'}</span>
                              </span>
                              {isActiveWs && (
                                <span className="text-[10px] font-semibold text-[#3d523c] dark:text-[#7da575]">
                                  · Open
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-[#50584b] dark:text-[#a3b2a0] line-clamp-1">
                              {ws.description}
                            </p>
                          </div>

                          <div className="flex items-center gap-2 text-[11px] text-[#50584b] dark:text-[#a3b2a0] shrink-0 font-mono tabular-nums">
                            <span>{ws.workflowIds?.length || 0} workflows</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Section 2: Examples (Secondary, Collapsible) */}
            {exampleWorkspaces.length > 0 && (
              <div className="pt-3 border-t border-[#ece4da] dark:border-[#243023] space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[#677264] dark:text-[#8fa08d]">
                      Examples
                    </span>
                    <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-[#f4f0e8] dark:bg-[#1e261e] text-[#677264] dark:text-[#8fa08d] tabular-nums">
                      {exampleWorkspaces.length}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleToggleExampleProjects}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#677264] dark:text-[#8fa08d] hover:text-[#191c18] dark:hover:text-[#f0f5ef] transition-colors"
                  >
                    {isExampleProjectsHidden ? (
                      <>
                        <Eye className="w-3.5 h-3.5" />
                        <span>Show Examples</span>
                      </>
                    ) : (
                      <>
                        <EyeOff className="w-3.5 h-3.5" />
                        <span>Hide Examples</span>
                      </>
                    )}
                  </button>
                </div>

                {!isExampleProjectsHidden && (
                  <div className="space-y-2">
                    {exampleWorkspaces.map((ws) => {
                      const isActiveWs = ws.id === activeWorkspace?.id;
                      return (
                        <div
                          key={ws.id}
                          onClick={() => {
                            onSelectWorkspace?.(ws);
                            onNavigateSection('projects');
                          }}
                          className={`p-3 rounded-xl border cursor-pointer flex items-center justify-between gap-3 transition-colors ${
                            isActiveWs
                              ? 'bg-[#f4f0e8] dark:bg-[#1c241c] border-[#c8bea9] dark:border-[#394838]'
                              : 'bg-[#faf7f2]/75 dark:bg-[#141b14]/75 border-[#e8e0d4] dark:border-[#232e22] hover:border-[#c8bea9]'
                          }`}
                        >
                          <div className="space-y-0.5 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h4 className="text-xs font-semibold text-[#323c30] dark:text-[#d1dbd0] truncate">
                                {ws.name}
                              </h4>
                              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#efeae0] dark:bg-[#222b22] text-[#677264] dark:text-[#96a694] border border-[#ded5c7] dark:border-[#2d3a2c]">
                                Example
                              </span>
                            </div>
                            <p className="text-[11px] text-[#677264] dark:text-[#8fa08d] line-clamp-1">
                              {ws.description}
                            </p>
                          </div>

                          <span className="text-[11px] font-medium text-[#677264] dark:text-[#8fa08d] shrink-0 flex items-center gap-1">
                            <span>Explore</span>
                            <ArrowRight className="w-3 h-3" />
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Workflows: Your Work vs Examples */}
          <div className="bg-white dark:bg-[#182018] border border-[#ded5c7] dark:border-[#2c3a2b] rounded-2xl p-5 shadow-warm-sm space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#ece4da] dark:border-[#243023]">
              <div className="flex items-center gap-2">
                <Workflow className="w-4 h-4 text-[#3d523c] dark:text-[#7da575]" />
                <h2 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef]">
                  Workflows
                </h2>
              </div>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => (onOpenNewWorkflow ? onOpenNewWorkflow() : onNavigateSection('automation'))}
                  className="px-3 py-1.5 bg-[#3d523c] hover:bg-[#324331] text-white text-[11px] font-semibold rounded-lg flex items-center gap-1 shadow-olive-cta transition-colors whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Workflow</span>
                </button>
                <button
                  onClick={() => onNavigateSection('my_automations')}
                  className="text-xs text-[#3d523c] dark:text-[#7da575] font-semibold hover:underline flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <span>View All</span>
                  <ChevronRight className="w-3 h-3" />
                </button>
              </div>
            </div>

            {/* Section 1: Your Work (Primary) */}
            <div className="space-y-2.5">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-[#3d523c] dark:text-[#86b37e]">
                  Your Work
                </span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#eaf1e9] dark:bg-[#202c1f] text-[#3d523c] dark:text-[#86b37e] tabular-nums">
                  {userWorkflows.length}
                </span>
              </div>

              {userWorkflows.length === 0 ? (
                <div className="p-5 rounded-xl bg-[#faf7f2] dark:bg-[#141b14] border-2 border-dashed border-[#d7ccb8] dark:border-[#2e3c2d] text-center space-y-3">
                  <p className="text-xs font-medium text-[#50584b] dark:text-[#a3b2a0]">
                    You have no workflows yet. Create your first one.
                  </p>
                  <button
                    type="button"
                    onClick={() => (onOpenNewWorkflow ? onOpenNewWorkflow() : onNavigateSection('automation'))}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#3d523c] hover:bg-[#324331] text-white text-xs font-bold rounded-xl shadow-olive-cta transition-all"
                  >
                    <Plus className="w-4 h-4" />
                    <span>New Workflow</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {userWorkflows.map((wf) => {
                    const isNew = unopenedWorkflowSet.has(wf.id);
                    return (
                      <div
                        key={wf.id}
                        onClick={() => {
                          if (onSelectWorkflowForStudio) onSelectWorkflowForStudio(wf);
                          else onNavigateSection('automation');
                        }}
                        className={`p-3.5 rounded-xl border cursor-pointer flex items-center justify-between gap-3 arvify-card-interactive ${
                          isNew
                            ? 'bg-[#fdf8eb] dark:bg-[#242416] border-2 border-[#b4691e]/75 dark:border-[#e29a4b]/75 shadow-warm-md'
                            : 'bg-white dark:bg-[#1a221a] border-[#ded5c7] dark:border-[#2c3a2b] hover:border-[#3d523c]/60'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-[#edf3ec] dark:bg-[#202d1f] text-[#3d523c] dark:text-[#7da575] uppercase shrink-0">
                            {wf.triggerType}
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h4 className="text-xs font-bold text-[#191c18] dark:text-[#f0f5ef] truncate">
                                {wf.name}
                              </h4>
                              {isNew && (
                                <span className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-md bg-[#852137] text-white shadow-2xs">
                                  New
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-[#50584b] dark:text-[#a3b2a0] tabular-nums">
                              {wf.nodes?.length || 0} steps · {wf.executionsCount || 0} runs
                            </p>
                          </div>
                        </div>

                        <span className="text-xs font-semibold text-[#3d523c] dark:text-[#7da575] flex items-center gap-1 shrink-0">
                          <span>Open</span>
                          <ArrowRight className="w-3 h-3" />
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Section 2: Examples (Secondary, Collapsible) */}
            {exampleWorkflows.length > 0 && (
              <div className="pt-3 border-t border-[#ece4da] dark:border-[#243023] space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[#677264] dark:text-[#8fa08d]">
                      Examples
                    </span>
                    <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-[#f4f0e8] dark:bg-[#1e261e] text-[#677264] dark:text-[#8fa08d] tabular-nums">
                      {exampleWorkflows.length}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleToggleExampleWorkflows}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#677264] dark:text-[#8fa08d] hover:text-[#191c18] dark:hover:text-[#f0f5ef] transition-colors"
                  >
                    {isExampleWorkflowsHidden ? (
                      <>
                        <Eye className="w-3.5 h-3.5" />
                        <span>Show Examples</span>
                      </>
                    ) : (
                      <>
                        <EyeOff className="w-3.5 h-3.5" />
                        <span>Hide Examples</span>
                      </>
                    )}
                  </button>
                </div>

                {!isExampleWorkflowsHidden && (
                  <div className="space-y-2">
                    {exampleWorkflows.map((wf) => (
                      <div
                        key={wf.id}
                        onClick={() => {
                          if (onSelectWorkflowForStudio) onSelectWorkflowForStudio(wf);
                          else onNavigateSection('automation');
                        }}
                        className="p-3 rounded-xl bg-[#faf7f2]/75 dark:bg-[#141b14]/75 border border-[#e8e0d4] dark:border-[#232e22] hover:border-[#c8bea9] cursor-pointer flex items-center justify-between gap-3 transition-colors"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#efeae0] dark:bg-[#222b22] text-[#677264] dark:text-[#96a694] border border-[#ded5c7] dark:border-[#2d3a2c] shrink-0">
                            Example
                          </span>
                          <div className="min-w-0">
                            <h4 className="text-xs font-semibold text-[#323c30] dark:text-[#d1dbd0] truncate">
                              {wf.name}
                            </h4>
                            <p className="text-[11px] text-[#677264] dark:text-[#8fa08d] tabular-nums">
                              {wf.nodes?.length || 0} steps · {wf.triggerType}
                            </p>
                          </div>
                        </div>

                        <span className="text-[11px] font-medium text-[#677264] dark:text-[#8fa08d] flex items-center gap-1 shrink-0">
                          <span>Try</span>
                          <ArrowRight className="w-3 h-3" />
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* AI Assistants: Your Work vs Examples */}
          <div className="bg-white dark:bg-[#182018] border border-[#ded5c7] dark:border-[#2c3a2b] rounded-2xl p-5 shadow-warm-sm space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#ece4da] dark:border-[#243023]">
              <div className="flex items-center gap-2">
                <Bot className="w-4 h-4 text-[#852137] dark:text-[#f092a8]" />
                <h2 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef]">
                  AI Assistants
                </h2>
              </div>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => (onOpenNewAgent ? onOpenNewAgent() : onNavigateSection('agents'))}
                  className="px-3 py-1.5 bg-[#852137] hover:bg-[#6f192c] text-white text-[11px] font-semibold rounded-lg flex items-center gap-1 shadow-burgundy-cta transition-colors whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Assistant</span>
                </button>
                <button
                  onClick={() => onNavigateSection('my_agents')}
                  className="text-xs text-[#852137] dark:text-[#f092a8] font-semibold hover:underline flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <span>View All</span>
                  <ChevronRight className="w-3 h-3" />
                </button>
              </div>
            </div>

            {/* Your Work */}
            <div className="space-y-2.5">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-[#3d523c] dark:text-[#86b37e]">
                  Your Work
                </span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#eaf1e9] dark:bg-[#202c1f] text-[#3d523c] dark:text-[#86b37e] tabular-nums">
                  {userAgents.length}
                </span>
              </div>

              {userAgents.length === 0 ? (
                <div className="p-5 rounded-xl bg-[#faf7f2] dark:bg-[#141b14] border-2 border-dashed border-[#d7ccb8] dark:border-[#2e3c2d] text-center space-y-3">
                  <p className="text-xs font-medium text-[#50584b] dark:text-[#a3b2a0]">
                    You have no AI assistants yet. Create your first one.
                  </p>
                  <button
                    type="button"
                    onClick={() => (onOpenNewAgent ? onOpenNewAgent() : onNavigateSection('agents'))}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#852137] hover:bg-[#6f192c] text-white text-xs font-bold rounded-xl shadow-burgundy-cta transition-all"
                  >
                    <Plus className="w-4 h-4" />
                    <span>New Assistant</span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {userAgents.map((agent) => {
                    const isNew = unopenedAgentSet.has(agent.id);
                    const hasAvatarUrl = agent.avatar && (agent.avatar.startsWith('http') || agent.avatar.startsWith('data:'));
                    return (
                      <div
                        key={agent.id}
                        onClick={() => {
                          if (onSelectAgentForBuilder) onSelectAgentForBuilder(agent);
                          else onNavigateSection('agents');
                        }}
                        className={`p-3.5 rounded-xl border cursor-pointer space-y-2 arvify-card-interactive ${
                          isNew
                            ? 'bg-[#fdf8eb] dark:bg-[#242416] border-2 border-[#b4691e]/75 dark:border-[#e29a4b]/75 shadow-warm-md'
                            : 'bg-white dark:bg-[#1a221a] border-[#ded5c7] dark:border-[#2c3a2b] hover:border-[#852137]/50'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          {hasAvatarUrl ? (
                            <img
                              src={agent.avatar}
                              alt={agent.name}
                              className="w-8 h-8 rounded-lg object-cover ring-1 ring-[#ded5c7] dark:ring-[#2c3a2b] shrink-0"
                            />
                          ) : (
                            <span className="w-8 h-8 rounded-lg bg-[#f4ecef] dark:bg-[#351821] text-[#852137] dark:text-[#f092a8] flex items-center justify-center shrink-0">
                              <Bot className="w-4 h-4" />
                            </span>
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <h4 className="text-xs font-bold text-[#191c18] dark:text-[#f0f5ef] truncate">
                                {agent.name}
                              </h4>
                              {isNew && (
                                <span className="text-[10px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded bg-[#852137] text-white shrink-0">
                                  New
                                </span>
                              )}
                            </div>
                            <span className="text-[10px] font-mono text-[#9b5514] dark:text-[#eab05c] font-medium block truncate">
                              {agent.model}
                            </span>
                          </div>
                        </div>
                        <p className="text-[11px] text-[#50584b] dark:text-[#a3b2a0] line-clamp-2 leading-relaxed">
                          {agent.tagline || agent.description}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Examples (Collapsible) */}
            {exampleAgents.length > 0 && (
              <div className="pt-3 border-t border-[#ece4da] dark:border-[#243023] space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[#677264] dark:text-[#8fa08d]">
                      Examples
                    </span>
                    <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-[#f4f0e8] dark:bg-[#1e261e] text-[#677264] dark:text-[#8fa08d] tabular-nums">
                      {exampleAgents.length}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleToggleExampleAgents}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#677264] dark:text-[#8fa08d] hover:text-[#191c18] dark:hover:text-[#f0f5ef] transition-colors"
                  >
                    {isExampleAgentsHidden ? (
                      <>
                        <Eye className="w-3.5 h-3.5" />
                        <span>Show Examples</span>
                      </>
                    ) : (
                      <>
                        <EyeOff className="w-3.5 h-3.5" />
                        <span>Hide Examples</span>
                      </>
                    )}
                  </button>
                </div>

                {!isExampleAgentsHidden && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {exampleAgents.slice(0, 2).map((agent) => {
                      const hasAvatarUrl = agent.avatar && (agent.avatar.startsWith('http') || agent.avatar.startsWith('data:'));
                      return (
                        <div
                          key={agent.id}
                          onClick={() => {
                            if (onSelectAgentForBuilder) onSelectAgentForBuilder(agent);
                            else onNavigateSection('agents');
                          }}
                          className="p-3 rounded-xl border border-[#e8e0d4] dark:border-[#232e22] bg-[#faf7f2]/75 dark:bg-[#141b14]/75 hover:border-[#c8bea9] cursor-pointer space-y-1.5 transition-colors"
                        >
                          <div className="flex items-center gap-2">
                            {hasAvatarUrl ? (
                              <img
                                src={agent.avatar}
                                alt={agent.name}
                                className="w-7 h-7 rounded-lg object-cover ring-1 ring-[#ded5c7] dark:ring-[#2c3a2b] shrink-0 opacity-90"
                              />
                            ) : (
                              <span className="w-7 h-7 rounded-lg bg-[#efeae0] dark:bg-[#222b22] text-[#677264] flex items-center justify-center shrink-0">
                                <Bot className="w-3.5 h-3.5" />
                              </span>
                            )}
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <h4 className="text-xs font-semibold text-[#323c30] dark:text-[#d1dbd0] truncate">
                                  {agent.name}
                                </h4>
                                <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded bg-[#efeae0] dark:bg-[#222b22] text-[#677264] dark:text-[#96a694] border border-[#ded5c7] dark:border-[#2d3a2c] shrink-0">
                                  Example
                                </span>
                              </div>
                            </div>
                          </div>
                          <p className="text-[11px] text-[#677264] dark:text-[#8fa08d] line-clamp-1">
                            {agent.tagline || agent.description}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Templates, Run History & Recent Activity (5 cols) */}
        <div className="lg:col-span-5 space-y-6">
          {/* Templates: Your Saved Templates vs Starter Examples */}
          <div className="bg-white dark:bg-[#182018] border border-[#ded5c7] dark:border-[#2c3a2b] rounded-2xl p-5 shadow-warm-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#ece4da] dark:border-[#243023]">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#3d523c] dark:text-[#7da575]" />
                <h2 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef]">
                  Templates
                </h2>
              </div>
              <button
                onClick={() => onNavigateSection('templates')}
                className="text-xs text-[#3d523c] dark:text-[#7da575] font-semibold hover:underline flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <span>Browse All</span>
                <ChevronRight className="w-3 h-3" />
              </button>
            </div>

            {/* Your Templates */}
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-[#3d523c] dark:text-[#86b37e]">
                  Your Templates
                </span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#eaf1e9] dark:bg-[#202c1f] text-[#3d523c] dark:text-[#86b37e] tabular-nums">
                  {userTemplates.length}
                </span>
              </div>

              {userTemplates.length === 0 ? (
                <div className="p-3.5 rounded-xl bg-[#faf7f2] dark:bg-[#141b14] border border-dashed border-[#d7ccb8] dark:border-[#2e3c2d] text-xs text-[#50584b] dark:text-[#a3b2a0] flex items-center justify-between gap-2">
                  <span>No saved templates yet. Save any workflow from Studio.</span>
                  <button
                    type="button"
                    onClick={() => onNavigateSection('automation')}
                    className="text-[11px] font-semibold text-[#3d523c] dark:text-[#7da575] hover:underline shrink-0"
                  >
                    Open Studio
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  {userTemplates.slice(0, 2).map((tpl) => (
                    <div
                      key={tpl.id}
                      onClick={() => onNavigateSection('templates')}
                      className="p-3 rounded-xl bg-white dark:bg-[#1a221a] border border-[#ded5c7] dark:border-[#2c3a2b] hover:border-[#3d523c]/60 cursor-pointer flex items-center justify-between gap-2 arvify-card-interactive"
                    >
                      <div className="min-w-0">
                        <h4 className="text-xs font-bold text-[#191c18] dark:text-[#f0f5ef] truncate">
                          {tpl.title}
                        </h4>
                        <span className="text-[10px] text-[#50584b] dark:text-[#a3b2a0]">
                          {tpl.category} · {tpl.workflowStructure.nodeCount} steps
                        </span>
                      </div>
                      <span className="text-[11px] font-semibold text-[#3d523c] dark:text-[#7da575] shrink-0">
                        Use →
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Starter Examples (Collapsible) */}
            {exampleTemplates.length > 0 && (
              <div className="pt-3 border-t border-[#ece4da] dark:border-[#243023] space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[#677264] dark:text-[#8fa08d]">
                      Starter Examples
                    </span>
                    <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-[#f4f0e8] dark:bg-[#1e261e] text-[#677264] dark:text-[#8fa08d] tabular-nums">
                      {exampleTemplates.length}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleToggleExampleTemplates}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#677264] dark:text-[#8fa08d] hover:text-[#191c18] dark:hover:text-[#f0f5ef] transition-colors"
                  >
                    {isExampleTemplatesHidden ? (
                      <>
                        <Eye className="w-3.5 h-3.5" />
                        <span>Show Examples</span>
                      </>
                    ) : (
                      <>
                        <EyeOff className="w-3.5 h-3.5" />
                        <span>Hide Examples</span>
                      </>
                    )}
                  </button>
                </div>

                {!isExampleTemplatesHidden && (
                  <div className="space-y-2">
                    {exampleTemplates.slice(0, 3).map((tpl) => (
                      <div
                        key={tpl.id}
                        onClick={() => onNavigateSection('templates')}
                        className="p-3 rounded-xl bg-[#faf7f2]/75 dark:bg-[#141b14]/75 border border-[#e8e0d4] dark:border-[#232e22] hover:border-[#c8bea9] cursor-pointer space-y-1 transition-colors"
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#efeae0] dark:bg-[#222b22] text-[#677264] dark:text-[#96a694] border border-[#ded5c7] dark:border-[#2d3a2c] shrink-0">
                              Example
                            </span>
                            <span className="font-medium text-[#677264] dark:text-[#8fa08d] truncate">{tpl.category}</span>
                          </div>
                          <span className="font-mono tabular-nums text-[#677264] dark:text-[#8fa08d] shrink-0">
                            {tpl.workflowStructure.nodeCount} steps
                          </span>
                        </div>
                        <h4 className="text-xs font-semibold text-[#323c30] dark:text-[#d1dbd0] line-clamp-1">
                          {tpl.title}
                        </h4>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Run History: Your Runs vs Example Runs */}
          <div className="bg-white dark:bg-[#182018] border border-[#ded5c7] dark:border-[#2c3a2b] rounded-2xl p-5 shadow-warm-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#ece4da] dark:border-[#243023]">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#3d523c] dark:text-[#7da575]" />
                <h2 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef]">
                  Run History
                </h2>
              </div>
              <button
                onClick={() => onNavigateSection('executions')}
                className="text-xs text-[#3d523c] dark:text-[#7da575] font-semibold hover:underline flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <span>See All</span>
                <ChevronRight className="w-3 h-3" />
              </button>
            </div>

            {/* Your Runs */}
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-[#3d523c] dark:text-[#86b37e]">
                  Your Runs
                </span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#eaf1e9] dark:bg-[#202c1f] text-[#3d523c] dark:text-[#86b37e] tabular-nums">
                  {userRuns.length}
                </span>
              </div>

              {userRuns.length === 0 ? (
                <div className="p-4 rounded-xl bg-[#faf7f2] dark:bg-[#141b14] border border-dashed border-[#d7ccb8] dark:border-[#2e3c2d] text-center space-y-2.5">
                  <p className="text-xs text-[#50584b] dark:text-[#a3b2a0]">
                    No workflow runs yet. Test a workflow in Studio to see live results.
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigateSection('automation')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#3d523c] hover:bg-[#324331] text-white text-[11px] font-semibold rounded-lg shadow-olive-cta transition-colors"
                  >
                    <Play className="w-3 h-3" />
                    <span>Test a Workflow</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  {userRuns.slice(0, 4).map((run) => (
                    <div
                      key={run.id}
                      onClick={() => onNavigateSection('executions')}
                      className="p-2.5 rounded-xl bg-white dark:bg-[#1a221a] border border-[#ded5c7] dark:border-[#2c3a2b] hover:border-[#3d523c]/50 cursor-pointer text-xs flex items-center justify-between gap-2 arvify-card-interactive"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {run.status === 'success' ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#1f7a67] dark:text-[#5cc9b0] shrink-0" />
                        ) : run.status === 'running' ? (
                          <Clock className="w-3.5 h-3.5 text-[#b4691e] dark:text-[#eab05c] animate-pulse shrink-0" />
                        ) : (
                          <AlertCircle className="w-3.5 h-3.5 text-[#852137] dark:text-[#f092a8] shrink-0" />
                        )}
                        <div className="truncate">
                          <span className="font-semibold text-[#191c18] dark:text-[#f0f5ef] block truncate">
                            {run.workflowName}
                          </span>
                          <span className="text-[10px] text-[#50584b] dark:text-[#a3b2a0]">
                            {run.trigger} · {run.startedAt}
                          </span>
                        </div>
                      </div>

                      <span className="font-mono tabular-nums text-[11px] text-[#50584b] dark:text-[#a3b2a0] shrink-0">
                        {run.durationMs}ms
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Example Runs (Collapsible) */}
            {exampleRuns.length > 0 && (
              <div className="pt-3 border-t border-[#ece4da] dark:border-[#243023] space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[#677264] dark:text-[#8fa08d]">
                      Example Runs
                    </span>
                    <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-[#f4f0e8] dark:bg-[#1e261e] text-[#677264] dark:text-[#8fa08d] tabular-nums">
                      {exampleRuns.length}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleToggleExampleRuns}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#677264] dark:text-[#8fa08d] hover:text-[#191c18] dark:hover:text-[#f0f5ef] transition-colors"
                  >
                    {isExampleRunsHidden ? (
                      <>
                        <Eye className="w-3.5 h-3.5" />
                        <span>Show Examples</span>
                      </>
                    ) : (
                      <>
                        <EyeOff className="w-3.5 h-3.5" />
                        <span>Hide Examples</span>
                      </>
                    )}
                  </button>
                </div>

                {!isExampleRunsHidden && (
                  <div className="space-y-1.5">
                    {exampleRuns.slice(0, 3).map((run) => (
                      <div
                        key={run.id}
                        onClick={() => onNavigateSection('executions')}
                        className="p-2.5 rounded-xl bg-[#faf7f2]/75 dark:bg-[#141b14]/75 border border-[#e8e0d4] dark:border-[#232e22] hover:border-[#c8bea9] cursor-pointer text-xs flex items-center justify-between gap-2 transition-colors"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded bg-[#efeae0] dark:bg-[#222b22] text-[#677264] dark:text-[#96a694] border border-[#ded5c7] dark:border-[#2d3a2c] shrink-0">
                            Example
                          </span>
                          <span className="font-medium text-[#323c30] dark:text-[#d1dbd0] truncate">
                            {run.workflowName}
                          </span>
                        </div>
                        <span className="font-mono tabular-nums text-[10px] text-[#677264] dark:text-[#8fa08d] shrink-0">
                          {run.durationMs}ms
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Recent Activity: Your Activity vs Example Activity */}
          <div className="bg-white dark:bg-[#182018] border border-[#ded5c7] dark:border-[#2c3a2b] rounded-2xl p-5 shadow-warm-sm space-y-3.5">
            <div className="flex items-center justify-between pb-2.5 border-b border-[#ece4da] dark:border-[#243023]">
              <h3 className="text-xs font-bold text-[#191c18] dark:text-[#f0f5ef] uppercase tracking-wider">
                Recent Activity
              </h3>
              <button
                onClick={() => onNavigateSection('activity')}
                className="text-xs text-[#3d523c] dark:text-[#7da575] font-semibold hover:underline flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <span>View Feed</span>
                <ChevronRight className="w-3 h-3" />
              </button>
            </div>

            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#3d523c] dark:text-[#86b37e]">
                  Your Activity
                </span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#eaf1e9] dark:bg-[#202c1f] text-[#3d523c] dark:text-[#86b37e] tabular-nums">
                  {userEvents.length}
                </span>
              </div>

              {userEvents.length === 0 ? (
                <div className="p-3.5 rounded-xl bg-[#faf7f2] dark:bg-[#141b14] border border-dashed border-[#d7ccb8] dark:border-[#2e3c2d] text-xs text-[#50584b] dark:text-[#a3b2a0]">
                  No activity yet. Changes you make will show up here.
                </div>
              ) : (
                <div className="space-y-2 max-h-[180px] overflow-y-auto custom-scrollbar">
                  {userEvents.slice(0, 4).map((evt) => (
                    <div
                      key={evt.id}
                      className="text-xs p-2.5 rounded-xl bg-white dark:bg-[#1a221a] border border-[#ded5c7] dark:border-[#2b382a] space-y-0.5"
                    >
                      <div className="font-semibold text-[#191c18] dark:text-[#f0f5ef] truncate">
                        {evt.title}
                      </div>
                      <div className="text-[10px] text-[#50584b] dark:text-[#a3b2a0] flex items-center gap-1.5">
                        <span>{evt.actor}</span>
                        <span aria-hidden="true">·</span>
                        <span>{evt.timestamp}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {exampleEvents.length > 0 && (
              <div className="pt-2.5 border-t border-[#ece4da] dark:border-[#243023] space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[#677264] dark:text-[#8fa08d]">
                      Example Activity
                    </span>
                    <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-[#f4f0e8] dark:bg-[#1e261e] text-[#677264] dark:text-[#8fa08d] tabular-nums">
                      {exampleEvents.length}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleToggleExampleActivity}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#677264] dark:text-[#8fa08d] hover:text-[#191c18] dark:hover:text-[#f0f5ef] transition-colors"
                  >
                    {isExampleActivityHidden ? (
                      <>
                        <Eye className="w-3.5 h-3.5" />
                        <span>Show Examples</span>
                      </>
                    ) : (
                      <>
                        <EyeOff className="w-3.5 h-3.5" />
                        <span>Hide Examples</span>
                      </>
                    )}
                  </button>
                </div>

                {!isExampleActivityHidden && (
                  <div className="space-y-1.5">
                    {exampleEvents.slice(0, 3).map((evt) => (
                      <div
                        key={evt.id}
                        className="text-xs p-2.5 rounded-xl bg-[#faf7f2]/75 dark:bg-[#141b14]/75 border border-[#e8e0d4] dark:border-[#232e22] space-y-0.5"
                      >
                        <div className="flex items-center gap-1.5">
                          <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded bg-[#efeae0] dark:bg-[#222b22] text-[#677264] dark:text-[#96a694] border border-[#ded5c7] dark:border-[#2d3a2c] shrink-0">
                            Example
                          </span>
                          <span className="font-medium text-[#323c30] dark:text-[#d1dbd0] truncate">
                            {evt.title}
                          </span>
                        </div>
                        <div className="text-[10px] text-[#677264] dark:text-[#8fa08d]">
                          {evt.actor} · {evt.timestamp}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
