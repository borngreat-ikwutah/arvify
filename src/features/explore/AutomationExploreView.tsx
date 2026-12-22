import React, { useState } from 'react';
import {
  Compass,
  Search,
  Star,
  GitFork,
  FolderTree,
  Workflow,
  Bot,
  Check,
  ArrowRight,
  Globe,
  Copy,
  Share2,
  Eye,
  EyeOff,
  Plus
} from 'lucide-react';
import {
  ProjectWorkspace,
  N8nWorkflow,
  AIAgent,
  UserProfile
} from '../../shared/types/index';
import { splitWorkspaces, splitWorkflows, splitAgents } from '../../shared/workItems';

const HIDE_MARKETPLACE_EXAMPLES_KEY = 'arvify_hide_example_marketplace';

interface AutomationExploreViewProps {
  workspaces: ProjectWorkspace[];
  workflows: N8nWorkflow[];
  agents: AIAgent[];
  onForkProject: (ws: ProjectWorkspace) => void;
  onSelectProject: (ws: ProjectWorkspace) => void;
  onSelectWorkflowForStudio?: (wf: N8nWorkflow) => void;
  onCloneWorkflow?: (wf: N8nWorkflow) => void;
  onNavigateSection: (sectionKey: string) => void;
  currentUser: UserProfile | null;
}

export const AutomationExploreView: React.FC<AutomationExploreViewProps> = ({
  workspaces,
  workflows,
  agents,
  onForkProject,
  onSelectProject,
  onSelectWorkflowForStudio,
  onCloneWorkflow,
  onNavigateSection
}) => {
  const [activeTab, setActiveTab] = useState<'projects' | 'workflows' | 'agents'>('projects');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState<string>('All');
  const [forkedToast, setForkedToast] = useState<string | null>(null);
  const [hideExamples, setHideExamples] = useState<boolean>(() => {
    try {
      return localStorage.getItem(HIDE_MARKETPLACE_EXAMPLES_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const toggleHideExamples = () => {
    setHideExamples((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(HIDE_MARKETPLACE_EXAMPLES_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  // Strictly separate real community/published items from starter examples
  const publicWorkspaces = workspaces.filter((w) => w.isPublic !== false);
  const { userWorkspaces: communityProjects, exampleWorkspaces: exampleProjects } =
    splitWorkspaces(publicWorkspaces);
  const { userWorkflows: communityWorkflows, exampleWorkflows } = splitWorkflows(workflows);
  const { userAgents: communityAgents, exampleAgents } = splitAgents(agents);

  const q = searchQuery.trim().toLowerCase();

  // Tags derived from community listings first (falling back cleanly)
  const tagSource = communityProjects.length > 0 ? communityProjects : exampleProjects;
  const allTags = ['All', ...Array.from(new Set(tagSource.flatMap((p) => p.tags || [])))];

  const filterProject = (p: ProjectWorkspace) => {
    const matchesTag = selectedTag === 'All' || (p.tags && p.tags.includes(selectedTag));
    const matchesQuery =
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.description.toLowerCase().includes(q) ||
      (p.ownerName && p.ownerName.toLowerCase().includes(q));
    return matchesTag && matchesQuery;
  };

  const filterWorkflow = (wf: N8nWorkflow) =>
    !q ||
    wf.name.toLowerCase().includes(q) ||
    wf.description.toLowerCase().includes(q);

  const filterAgent = (ag: AIAgent) =>
    !q ||
    ag.name.toLowerCase().includes(q) ||
    ag.description.toLowerCase().includes(q);

  const filteredCommunityProjects = communityProjects.filter(filterProject);
  const filteredExampleProjects = exampleProjects.filter(filterProject);
  const filteredCommunityWorkflows = communityWorkflows.filter(filterWorkflow);
  const filteredExampleWorkflows = exampleWorkflows.filter(filterWorkflow);
  const filteredCommunityAgents = communityAgents.filter(filterAgent);
  const filteredExampleAgents = exampleAgents.filter(filterAgent);

  const handleFork = (p: ProjectWorkspace) => {
    onForkProject(p);
    setForkedToast(`Copied "${p.name}" into your autoships!`);
    setTimeout(() => setForkedToast(null), 3000);
  };

  const renderExamplesHeader = (count: number) => (
    <div className="flex items-center justify-between gap-3">
      <div className="flex items-center gap-2">
        <h2 className="text-xs font-bold uppercase tracking-wider text-[#677264] dark:text-[#8fa08d]">
          Starter Examples
        </h2>
        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#f4f0e8] dark:bg-[#1e261e] text-[#677264] dark:text-[#8fa08d] tabular-nums">
          {count}
        </span>
      </div>

      <button
        type="button"
        onClick={toggleHideExamples}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#f4f0e8] dark:bg-[#1c241c] hover:bg-[#eae3d6] dark:hover:bg-[#232f22] text-xs font-semibold text-[#50584b] dark:text-[#9aa897] border border-[#ded5c7] dark:border-[#2a3829] transition-colors"
      >
        {hideExamples ? (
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
  );

  const renderProjectCard = (p: ProjectWorkspace, isExample: boolean) => (
    <div
      key={p.id}
      className={`rounded-2xl p-5 transition-all flex flex-col justify-between group border ${
        isExample
          ? 'bg-[#fbf9f5] dark:bg-[#141b14] border-[#e5ddd0] dark:border-[#243023] opacity-90 hover:opacity-100 hover:border-[#b9b09f]'
          : 'bg-white dark:bg-[#1a221a] border-[#dfd6c8] dark:border-[#2c3a2b] shadow-xs hover:border-[#3d523c] dark:hover:border-[#5b8753]'
      }`}
    >
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div
              className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                isExample
                  ? 'bg-[#f1ece2] dark:bg-[#202920] text-[#677264] dark:text-[#8fa08d]'
                  : 'bg-[#edf3ec] dark:bg-[#202d1f] text-[#3d523c] dark:text-[#7da575]'
              }`}
            >
              <FolderTree className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <span className="text-[11px] text-[#5e6659] dark:text-[#9aa897] block truncate">
                {p.ownerName || 'Community Builder'}
              </span>
              <h3
                onClick={() => {
                  onSelectProject(p);
                  onNavigateSection('projects');
                }}
                className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef] group-hover:text-[#3d523c] dark:group-hover:text-[#7da575] transition-colors cursor-pointer truncate"
              >
                {p.name}
              </h3>
            </div>
          </div>

          {isExample ? (
            <span className="shrink-0 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#efeae0] dark:bg-[#222b22] text-[#677264] dark:text-[#96a694] border border-[#ded5c7] dark:border-[#2d3a2c]">
              Example
            </span>
          ) : (
            <span className="shrink-0 inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#edf3ec] dark:bg-[#202d1f] text-[#3d523c] dark:text-[#7da575]">
              <Globe className="w-2.5 h-2.5" />
              <span>Public</span>
            </span>
          )}
        </div>

        <p className="text-xs text-[#5e6659] dark:text-[#9aa897] line-clamp-2 leading-relaxed">
          {p.description}
        </p>

        <div className="flex flex-wrap gap-1.5">
          {(p.tags || []).slice(0, 4).map((t, idx) => (
            <span
              key={idx}
              className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] text-[#384335] dark:text-[#d3ddd0]"
            >
              #{t}
            </span>
          ))}
        </div>
      </div>

      <div className="pt-4 mt-4 border-t border-[#e7dfd5] dark:border-[#2b382a] flex items-center justify-between text-xs gap-2 flex-wrap">
        <div className="flex items-center gap-3 text-[11px] text-[#5e6659] dark:text-[#9aa897]">
          <span className="flex items-center gap-1">
            <Star className="w-3.5 h-3.5 fill-yellow-500 text-yellow-500" />
            <span className="font-mono">{p.starsCount || 0}</span>
          </span>
          <span className="flex items-center gap-1">
            <GitFork className="w-3.5 h-3.5" />
            <span className="font-mono">{p.forksCount || 0}</span>
          </span>
          <span>·</span>
          <span>{p.workflowIds?.length || 0} workflows</span>
        </div>

        <div className="flex items-center gap-2">
          {!isExample && (
            <button
              onClick={() => {
                const shareUrl = `${window.location.origin}/?workspace=${encodeURIComponent(p.id)}`;
                navigator.clipboard?.writeText(shareUrl);
                setForkedToast(`Copied public link for "${p.name}"!`);
                setTimeout(() => setForkedToast(null), 3000);
              }}
              title="Copy Public Link"
              className="flex items-center gap-1 px-2.5 py-1 bg-[#faf7f2] dark:bg-[#202b20] hover:bg-[#ede7dd] text-[#384335] dark:text-[#d3ddd0] text-xs font-semibold rounded-lg border border-[#ded5c7] dark:border-[#2d3b2c] transition-colors"
            >
              <Share2 className="w-3 h-3" />
              <span className="hidden sm:inline">Share</span>
            </button>
          )}

          <button
            onClick={() => handleFork(p)}
            className="flex items-center gap-1.5 px-3 py-1 bg-[#faf7f2] dark:bg-[#202b20] hover:bg-[#ede7dd] text-[#384335] dark:text-[#d3ddd0] text-xs font-semibold rounded-lg border border-[#ded5c7] dark:border-[#2d3b2c] transition-colors"
          >
            <GitFork className="w-3 h-3" />
            <span>{isExample ? 'Use Example' : 'Fork'}</span>
          </button>

          <button
            onClick={() => {
              onSelectProject(p);
              onNavigateSection('projects');
            }}
            className="flex items-center gap-1 px-3 py-1 bg-[#3d523c] hover:bg-[#324331] text-white text-xs font-semibold rounded-lg shadow-xs transition-colors"
          >
            <span>View</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      </div>
    </div>
  );

  const renderWorkflowCard = (wf: N8nWorkflow, isExample: boolean) => (
    <div
      key={wf.id}
      className={`rounded-2xl p-5 space-y-3 flex flex-col justify-between border transition-all ${
        isExample
          ? 'bg-[#fbf9f5] dark:bg-[#141b14] border-[#e5ddd0] dark:border-[#243023] opacity-90 hover:opacity-100'
          : 'bg-white dark:bg-[#1a221a] border-[#dfd6c8] dark:border-[#2c3a2b] shadow-xs hover:border-[#3d523c]'
      }`}
    >
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-[#edf3ec] dark:bg-[#202d1f] text-[#3d523c] dark:text-[#7da575]">
              {wf.triggerType}
            </span>
            {wf.sourcePlatform && (
              <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-[#faf7f2] dark:bg-[#141b14] text-[#852137] dark:text-[#f092a8] border border-[#e2b0bc] dark:border-[#542131]">
                {wf.sourcePlatform}
              </span>
            )}
            {isExample && (
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#efeae0] dark:bg-[#222b22] text-[#677264] dark:text-[#96a694] border border-[#ded5c7] dark:border-[#2d3a2c]">
                Example
              </span>
            )}
          </div>
          <span className="text-xs text-[#5e6659] dark:text-[#9aa897] font-mono shrink-0">
            {wf.nodes?.length || 0} steps
          </span>
        </div>

        <h3 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef]">{wf.name}</h3>
        <p className="text-xs text-[#5e6659] dark:text-[#9aa897] line-clamp-2 leading-relaxed">
          {wf.description}
        </p>
      </div>

      <div className="pt-3 border-t border-[#e7dfd5] dark:border-[#2b382a] flex items-center justify-between text-xs gap-2">
        <button
          onClick={() => {
            if (onSelectWorkflowForStudio) {
              onSelectWorkflowForStudio(wf);
            }
            onNavigateSection('automation');
          }}
          className="text-xs font-semibold text-[#50584b] dark:text-[#a3b2a0] hover:text-[#3d523c] dark:hover:text-[#7da575] hover:underline"
        >
          Preview
        </button>

        {onCloneWorkflow && (
          <button
            onClick={() => onCloneWorkflow(wf)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-[#3d523c] hover:bg-[#324331] text-white text-xs font-semibold rounded-lg shadow-xs transition-colors whitespace-nowrap shrink-0"
          >
            <Copy className="w-3 h-3" />
            <span>{isExample ? 'Clone Example' : 'Clone Workflow'}</span>
          </button>
        )}
      </div>
    </div>
  );

  const renderAgentCard = (ag: AIAgent, isExample: boolean) => (
    <div
      key={ag.id}
      className={`rounded-2xl p-5 space-y-3 flex flex-col justify-between border transition-all ${
        isExample
          ? 'bg-[#fbf9f5] dark:bg-[#141b14] border-[#e5ddd0] dark:border-[#243023] opacity-90 hover:opacity-100'
          : 'bg-white dark:bg-[#1a221a] border-[#dfd6c8] dark:border-[#2c3a2b] shadow-xs hover:border-[#3d523c]'
      }`}
    >
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={ag.avatar}
              alt={ag.name}
              className="w-8 h-8 rounded-xl object-cover ring-2 ring-[#3d523c]/20 shrink-0"
            />
            <div className="min-w-0">
              <h4 className="text-xs font-bold text-[#191c18] dark:text-[#f0f5ef] truncate">
                {ag.name}
              </h4>
              <span className="text-[10px] text-[#5e6659] dark:text-[#9aa897] font-mono">
                {ag.model}
              </span>
            </div>
          </div>

          {isExample && (
            <span className="shrink-0 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#efeae0] dark:bg-[#222b22] text-[#677264] dark:text-[#96a694] border border-[#ded5c7] dark:border-[#2d3a2c]">
              Example
            </span>
          )}
        </div>

        <p className="text-xs text-[#5e6659] dark:text-[#9aa897] line-clamp-2 leading-relaxed">
          {ag.description}
        </p>
      </div>

      <div className="pt-3 border-t border-[#e7dfd5] dark:border-[#2b382a] flex items-center justify-between text-xs">
        <span className="text-[11px] text-[#5e6659]">
          {ag.tools?.length || 0} tools enabled
        </span>

        <button
          onClick={() => onNavigateSection('agents')}
          className="text-xs font-semibold text-[#3d523c] dark:text-[#7da575] hover:underline"
        >
          Open in Builder →
        </button>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* 1. AI Builder Marketplace Hero */}
      <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl p-6 shadow-xs transition-colors">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#5e6659] dark:text-[#9aa897]">
              <Compass className="w-4 h-4 text-[#852137] dark:text-[#f092a8]" />
              <span>AI Builder Marketplace</span>
              <span>/</span>
              <span className="text-[#3d523c] dark:text-[#7da575]">Community Autoships, Workflows &amp; Agents</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-[#191c18] dark:text-[#f0f5ef] tracking-tight">
              AI Builder Marketplace
            </h1>
            <p className="text-xs text-[#5e6659] dark:text-[#9aa897] max-w-2xl leading-relaxed">
              Browse real autoships, reusable AI assistants, and automation blueprints shared by builders. Starter examples stay cleanly separated below.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigateSection('templates')}
              className="px-3.5 py-2 rounded-xl bg-[#f4f0e8] dark:bg-[#202b20] hover:bg-[#e9e1d3] text-[#191c18] dark:text-[#f0f5ef] border border-[#ded5c7] dark:border-[#2e3e2d] text-xs font-semibold transition-colors whitespace-nowrap"
            >
              Browse Templates
            </button>
            <button
              type="button"
              onClick={() => onNavigateSection('automation')}
              className="px-4 py-2 rounded-xl bg-[#852137] hover:bg-[#6f192c] text-white text-xs font-semibold shadow-burgundy-cta transition-colors whitespace-nowrap"
            >
              Build &amp; Share in Studio
            </button>
          </div>
        </div>

        {/* Search & Sub-Tabs */}
        <div className="mt-5 pt-4 border-t border-[#e7dfd5] dark:border-[#2b382a] flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#5e6659] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search community autoships, creators, keywords..."
              className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl pl-9 pr-3 py-2 text-xs text-[#191c18] dark:text-[#f0f5ef] focus:outline-none focus:ring-2 focus:ring-[#3d523c]/20"
            />
          </div>

          <div className="flex items-center gap-1 overflow-x-auto">
            <button
              onClick={() => setActiveTab('projects')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                activeTab === 'projects'
                  ? 'bg-[#3d523c] text-white shadow-xs'
                  : 'bg-[#faf7f2] dark:bg-[#141b14] text-[#5e6659] dark:text-[#9aa897]'
              }`}
            >
              Autoships ({communityProjects.length})
            </button>
            <button
              onClick={() => setActiveTab('workflows')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                activeTab === 'workflows'
                  ? 'bg-[#3d523c] text-white shadow-xs'
                  : 'bg-[#faf7f2] dark:bg-[#141b14] text-[#5e6659] dark:text-[#9aa897]'
              }`}
            >
              Workflows ({communityWorkflows.length})
            </button>
            <button
              onClick={() => setActiveTab('agents')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                activeTab === 'agents'
                  ? 'bg-[#3d523c] text-white shadow-xs'
                  : 'bg-[#faf7f2] dark:bg-[#141b14] text-[#5e6659] dark:text-[#9aa897]'
              }`}
            >
              AI Agents ({communityAgents.length})
            </button>
          </div>
        </div>

        {/* Tag pills (only shown on Autoships tab) */}
        {activeTab === 'projects' && allTags.length > 1 && (
          <div className="mt-3 flex items-center gap-1.5 overflow-x-auto pb-1 custom-scrollbar">
            {allTags.slice(0, 8).map((tag) => (
              <button
                key={tag}
                onClick={() => setSelectedTag(tag)}
                className={`px-3 py-1 text-xs font-semibold rounded-xl whitespace-nowrap shrink-0 transition-colors ${
                  selectedTag === tag
                    ? 'bg-[#3d523c] text-white shadow-xs'
                    : 'bg-[#faf7f2] dark:bg-[#141b14] text-[#5e6659] dark:text-[#9aa897] border border-[#ded5c7] dark:border-[#2b382a]'
                }`}
              >
                #{tag}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Forked Toast */}
      {forkedToast && (
        <div className="p-3 bg-[#edf3ec] dark:bg-[#202d1f] border border-[#cdddc9] dark:border-[#384936] text-[#3d523c] dark:text-[#7da575] rounded-xl text-xs font-semibold flex items-center justify-between shadow-sm">
          <div className="flex items-center gap-2">
            <Check className="w-4 h-4" />
            <span>{forkedToast}</span>
          </div>
          <button
            onClick={() => onNavigateSection('projects')}
            className="underline font-bold text-xs hover:text-[#191c18] dark:hover:text-white"
          >
            Go to My Autoships →
          </button>
        </div>
      )}

      {/* TAB 1: Autoships */}
      {activeTab === 'projects' && (
        <div className="space-y-6">
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#191c18] dark:text-[#f0f5ef]">
                Community Listings
              </h2>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#eaf1e9] dark:bg-[#202c1f] text-[#3d523c] dark:text-[#86b37e] tabular-nums">
                {filteredCommunityProjects.length}
              </span>
            </div>

            {filteredCommunityProjects.length === 0 ? (
              <div className="bg-white dark:bg-[#182018] border-2 border-dashed border-[#d8cfc0] dark:border-[#2b3a29] rounded-2xl p-8 text-center space-y-3">
                <div className="w-10 h-10 mx-auto rounded-xl bg-[#fbf3f5] dark:bg-[#351821] text-[#852137] dark:text-[#f092a8] flex items-center justify-center">
                  <FolderTree className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef]">
                    {q ? 'No matching community autoships' : 'No published autoships yet.'}
                  </h3>
                  <p className="text-xs text-[#5e6659] dark:text-[#9aa897] max-w-md mx-auto">
                    {q
                      ? 'Try a different keyword or browse the starter examples below.'
                      : 'Be the first builder to publish an autoship to the marketplace so others can fork and export it.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateSection('projects')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#852137] hover:bg-[#6f192c] text-white text-xs font-bold shadow-burgundy-cta transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Create &amp; Publish Autoship</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {filteredCommunityProjects.map((p) => renderProjectCard(p, false))}
              </div>
            )}
          </section>

          {filteredExampleProjects.length > 0 && (
            <section className="pt-5 border-t border-[#e5dcd0] dark:border-[#243023] space-y-3.5">
              {renderExamplesHeader(filteredExampleProjects.length)}
              {!hideExamples && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filteredExampleProjects.map((p) => renderProjectCard(p, true))}
                </div>
              )}
            </section>
          )}
        </div>
      )}

      {/* TAB 2: Workflows */}
      {activeTab === 'workflows' && (
        <div className="space-y-6">
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#191c18] dark:text-[#f0f5ef]">
                Community Listings
              </h2>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#eaf1e9] dark:bg-[#202c1f] text-[#3d523c] dark:text-[#86b37e] tabular-nums">
                {filteredCommunityWorkflows.length}
              </span>
            </div>

            {filteredCommunityWorkflows.length === 0 ? (
              <div className="bg-white dark:bg-[#182018] border-2 border-dashed border-[#d8cfc0] dark:border-[#2b3a29] rounded-2xl p-8 text-center space-y-3">
                <div className="w-10 h-10 mx-auto rounded-xl bg-[#edf3ec] dark:bg-[#1d2b1c] text-[#3d523c] dark:text-[#86b37e] flex items-center justify-center">
                  <Workflow className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef]">
                    {q ? 'No matching community workflows' : 'No published workflows yet.'}
                  </h3>
                  <p className="text-xs text-[#5e6659] dark:text-[#9aa897] max-w-md mx-auto">
                    Build a workflow in Studio and share it publicly—or import an n8n, Make, Zapier, or Dify blueprint.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateSection('automation')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#3d523c] hover:bg-[#324331] text-white text-xs font-bold shadow-olive-cta transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Open Workflow Studio</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {filteredCommunityWorkflows.map((wf) => renderWorkflowCard(wf, false))}
              </div>
            )}
          </section>

          {filteredExampleWorkflows.length > 0 && (
            <section className="pt-5 border-t border-[#e5dcd0] dark:border-[#243023] space-y-3.5">
              {renderExamplesHeader(filteredExampleWorkflows.length)}
              {!hideExamples && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {filteredExampleWorkflows.map((wf) => renderWorkflowCard(wf, true))}
                </div>
              )}
            </section>
          )}
        </div>
      )}

      {/* TAB 3: AI Agents */}
      {activeTab === 'agents' && (
        <div className="space-y-6">
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#191c18] dark:text-[#f0f5ef]">
                Community Listings
              </h2>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#eaf1e9] dark:bg-[#202c1f] text-[#3d523c] dark:text-[#86b37e] tabular-nums">
                {filteredCommunityAgents.length}
              </span>
            </div>

            {filteredCommunityAgents.length === 0 ? (
              <div className="bg-white dark:bg-[#182018] border-2 border-dashed border-[#d8cfc0] dark:border-[#2b3a29] rounded-2xl p-8 text-center space-y-3">
                <div className="w-10 h-10 mx-auto rounded-xl bg-[#fbf3f5] dark:bg-[#351821] text-[#852137] dark:text-[#f092a8] flex items-center justify-center">
                  <Bot className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef]">
                    {q ? 'No matching community AI agents' : 'No published AI agents yet.'}
                  </h3>
                  <p className="text-xs text-[#5e6659] dark:text-[#9aa897] max-w-md mx-auto">
                    Create a reusable AI assistant in Assistant Builder to share it with your team or the marketplace.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateSection('agents')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#852137] hover:bg-[#6f192c] text-white text-xs font-bold shadow-burgundy-cta transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Open Assistant Builder</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {filteredCommunityAgents.map((ag) => renderAgentCard(ag, false))}
              </div>
            )}
          </section>

          {filteredExampleAgents.length > 0 && (
            <section className="pt-5 border-t border-[#e5dcd0] dark:border-[#243023] space-y-3.5">
              {renderExamplesHeader(filteredExampleAgents.length)}
              {!hideExamples && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {filteredExampleAgents.map((ag) => renderAgentCard(ag, true))}
                </div>
              )}
            </section>
          )}
        </div>
      )}
    </div>
  );
};
