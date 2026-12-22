import React, { useState } from 'react';
import {
  Bot,
  Plus,
  Play,
  Settings,
  Trash2,
  Copy,
  Cpu,
  Search,
  Filter,
  CheckCircle2,
  AlertCircle,
  Clock,
  Sparkles,
  ExternalLink,
  Zap,
  ArrowRight,
  Eye,
  EyeOff
} from 'lucide-react';
import { AIAgent } from '../../shared/types/index';
import { generateInitialsAvatar } from '../repository/versionControl';
import { splitAgents, isDemoAgent } from '../../shared/workItems';
import { EXAMPLE_AGENTS } from '../../shared/data/examples';

interface MyAIAgentsViewProps {
  agents: AIAgent[];
  unopenedAgentIds?: string[];
  hideExampleAgents?: boolean;
  onToggleHideExampleAgents?: () => void;
  onSelectAgentForEdit: (agent: AIAgent) => void;
  onSaveAgent: (agent: AIAgent) => void;
  onDeleteAgent: (agentId: string) => void;
  onNavigateSection: (sectionKey: string) => void;
  onOpenNewAgent?: () => void;
}

export const MyAIAgentsView: React.FC<MyAIAgentsViewProps> = ({
  agents,
  unopenedAgentIds = [],
  hideExampleAgents: controlledHideExamples,
  onToggleHideExampleAgents,
  onSelectAgentForEdit,
  onSaveAgent,
  onDeleteAgent,
  onNavigateSection,
  onOpenNewAgent
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [modelFilter, setModelFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'configured' | 'tested' | 'active' | 'paused'>('all');
  const [agentToDelete, setAgentToDelete] = useState<AIAgent | null>(null);
  const [localHideExamples, setLocalHideExamples] = useState(false);

  const isExamplesHidden = controlledHideExamples ?? localHideExamples;
  const handleToggleExamples = () => {
    if (onToggleHideExampleAgents) onToggleHideExampleAgents();
    else setLocalHideExamples((prev) => !prev);
  };

  const unopenedSet = new Set(unopenedAgentIds);
  const { userAgents } = splitAgents(agents, unopenedAgentIds);
  const exampleAgents = EXAMPLE_AGENTS;

  const matchesFilters = (agent: AIAgent) => {
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      !q ||
      agent.name.toLowerCase().includes(q) ||
      (agent.tagline || '').toLowerCase().includes(q) ||
      (agent.description || '').toLowerCase().includes(q);

    const matchesModel =
      modelFilter === 'all' || agent.model.toLowerCase().includes(modelFilter.toLowerCase());

    const matchesStatus = statusFilter === 'all' || agent.status === statusFilter;

    return matchesSearch && matchesModel && matchesStatus;
  };

  const filteredUserAgents = userAgents.filter(matchesFilters);
  const filteredExampleAgents = exampleAgents.filter(matchesFilters);

  const handleDuplicateAgent = (agent: AIAgent, toYourWork = false) => {
    const cloned: AIAgent = {
      ...agent,
      id: `agent_${Date.now()}`,
      name: toYourWork && isDemoAgent(agent) ? `${agent.name} (Copy)` : `${agent.name} (Copy)`,
      status: 'configured',
      isDemo: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    onSaveAgent(cloned);
    if (toYourWork) {
      onSelectAgentForEdit(cloned);
      onNavigateSection('agents');
    }
  };

  const handleToggleStatus = (agent: AIAgent) => {
    const newStatus = agent.status === 'active' ? 'paused' : 'active';
    onSaveAgent({
      ...agent,
      status: newStatus,
      updatedAt: new Date().toISOString()
    });
  };

  const renderAgentCard = (agent: AIAgent, isExample: boolean) => {
    const isNew = !isExample && unopenedSet.has(agent.id);
    const hasAvatarUrl = agent.avatar && (agent.avatar.startsWith('http') || agent.avatar.startsWith('data:'));
    const avatarSrc = hasAvatarUrl ? agent.avatar : generateInitialsAvatar(agent.name);

    return (
      <div
        key={agent.id}
        className={`rounded-2xl p-5 flex flex-col justify-between space-y-4 transition-all arvify-card-interactive ${
          isNew
            ? 'bg-[#fdf8eb] dark:bg-[#232116] border-2 border-[#b4691e]/80 shadow-warm-md'
            : isExample
            ? 'bg-[#fbf9f5] dark:bg-[#141b14] border border-[#e5ddd1] dark:border-[#243023] hover:border-[#b9c5b4] dark:hover:border-[#3b4e3a] opacity-95'
            : 'bg-white dark:bg-[#182018] border border-[#e5dcd0] dark:border-[#243023] hover:border-[#852137]/40 shadow-warm-sm'
        }`}
      >
        <div className="space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src={avatarSrc}
                alt={agent.name}
                className="w-10 h-10 rounded-xl object-cover ring-2 ring-[#7a1c30]/20 shrink-0"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <h3 className="text-sm font-bold text-[#1c221b] dark:text-[#f0f5ef] leading-tight truncate">
                    {agent.name}
                  </h3>
                  {isNew && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#852137] text-white font-bold">
                      New
                    </span>
                  )}
                  {isExample && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#efeae0] dark:bg-[#222b22] text-[#677264] dark:text-[#96a694] border border-[#ded5c7] dark:border-[#2d3a2c] font-semibold">
                      Example
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#fdf4eb] text-[#b4691e] dark:bg-[#2d2115] dark:text-[#e29a4b] font-semibold">
                    {agent.model}
                  </span>
                  <span className="text-[10px] text-[#50584b] dark:text-[#a3b2a0] tabular-nums">
                    Creativity: {agent.temperature ?? 0.2}
                  </span>
                </div>
              </div>
            </div>

            <button
              disabled={isExample}
              onClick={() => !isExample && handleToggleStatus(agent)}
              className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border transition-colors shrink-0 disabled:cursor-default ${
                agent.status === 'active'
                  ? 'bg-[#eaf1e9] text-[#3d523c] border-[#b4d2b0] dark:bg-[#202c1f] dark:text-[#7da575] dark:border-[#344832]'
                  : 'bg-[#faf7f2] text-[#6d7768] border-[#ded5c7] dark:bg-[#182018] dark:text-[#9aa897] dark:border-[#293528]'
              }`}
              title={isExample ? 'Example status' : 'Click to turn on or pause'}
            >
              {agent.status === 'active' ? 'On' : agent.status === 'configured' ? 'Ready' : agent.status === 'tested' ? 'Tested' : 'Paused'}
            </button>
          </div>

          <p className="text-xs text-[#5e6659] dark:text-[#9aa897] line-clamp-2 leading-relaxed">
            {agent.tagline || agent.description}
          </p>

          <div className="space-y-1 bg-[#faf7f2] dark:bg-[#141b14] p-2.5 rounded-xl border border-[#ece4da] dark:border-[#222d21] text-[11px]">
            <div className="flex items-center justify-between text-[#50584b] dark:text-[#a3b2a0]">
              <span>Tools:</span>
              <span className="font-semibold tabular-nums text-[#1c221b] dark:text-[#f0f5ef]">
                {agent.tools?.length || 0}
              </span>
            </div>
            <div className="flex items-center justify-between text-[#50584b] dark:text-[#a3b2a0]">
              <span>Rules:</span>
              <span className="font-semibold tabular-nums text-[#1c221b] dark:text-[#f0f5ef]">
                {agent.instructions?.length || 0} rules
              </span>
            </div>
            <div className="flex items-center justify-between text-[#50584b] dark:text-[#a3b2a0]">
              <span>Tests Run:</span>
              <span className="font-semibold tabular-nums text-[#1c221b] dark:text-[#f0f5ef]">
                {agent.evaluationsCount || 0}
              </span>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="pt-3 border-t border-[#ece4da] dark:border-[#243023] flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => {
                onSelectAgentForEdit(agent);
                onNavigateSection('agents');
              }}
              className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors flex items-center gap-1 whitespace-nowrap shrink-0 ${
                isExample
                  ? 'bg-[#f4f0e8] hover:bg-[#e9e1d2] dark:bg-[#202c1f] text-[#3d523c] dark:text-[#86b37e]'
                  : 'bg-[#852137] hover:bg-[#701a2d] text-white shadow-burgundy-cta'
              }`}
            >
              <Settings className="w-3 h-3" />
              <span>{isExample ? 'Try Example' : 'Edit'}</span>
            </button>
            <button
              onClick={() => handleDuplicateAgent(agent, isExample)}
              className="px-2 py-1 text-[11px] font-semibold text-[#5e6659] hover:text-[#1c221b] dark:text-[#9aa897] dark:hover:text-white rounded-lg hover:bg-[#ece6dc] dark:hover:bg-[#202c1f] transition-colors flex items-center gap-1"
              title={isExample ? 'Copy to Your Work' : 'Copy Assistant'}
            >
              <Copy className="w-3 h-3" />
              {isExample && <span>Copy to Your Work</span>}
            </button>
          </div>

          {!isExample && (
            <button
              onClick={() => setAgentToDelete(agent)}
              className="p-1.5 text-[#7a1c30] hover:text-[#9e2c48] dark:text-[#f092a8] rounded-lg hover:bg-[#fbf3f5] dark:hover:bg-[#351821] transition-colors"
              title="Delete Assistant"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-[#fbf9f6] dark:bg-[#182018] border border-[#e5dcd0] dark:border-[#243023] rounded-2xl p-6 shadow-warm-md">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="p-2.5 rounded-xl bg-[#852137] text-white shadow-burgundy-cta">
              <Bot className="w-5 h-5" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold text-[#1c221b] dark:text-[#f0f5ef] tracking-tight">
                  Saved Assistants
                </h1>
                <span className="text-xs px-2 py-0.5 rounded-full bg-[#f4ecef] text-[#852137] dark:bg-[#351821] dark:text-[#f092a8] font-bold tabular-nums">
                  {userAgents.length} Yours
                </span>
              </div>
              <p className="text-xs text-[#50584b] dark:text-[#a3b2a0] mt-0.5">
                Your AI assistants appear first, separate from starter examples.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => (onOpenNewAgent ? onOpenNewAgent() : onNavigateSection('agents'))}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-[#852137] hover:bg-[#701a2d] text-white text-xs font-semibold rounded-xl shadow-burgundy-cta transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Assistant</span>
            </button>
            <button
              onClick={() => onNavigateSection('automation')}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-[#3d523c] hover:bg-[#324331] text-white text-xs font-semibold rounded-xl shadow-olive-cta transition-colors whitespace-nowrap shrink-0"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>Use in Workflow</span>
            </button>
          </div>
        </div>

        {/* Filter and Search Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mt-5 pt-4 border-t border-[#ece4da] dark:border-[#243023]">
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {[
              { id: 'all', label: 'All' },
              { id: 'active', label: 'On' },
              { id: 'configured', label: 'Ready' },
              { id: 'tested', label: 'Tested' },
              { id: 'paused', label: 'Paused' }
            ].map((f) => (
              <button
                key={f.id}
                onClick={() => setStatusFilter(f.id as any)}
                className={`px-3 py-1 rounded-xl text-xs font-medium transition-colors ${
                  statusFilter === f.id
                    ? 'bg-[#7a1c30] text-white'
                    : 'bg-white dark:bg-[#1c241c] text-[#5e6659] dark:text-[#9aa897] border border-[#ded5c7] dark:border-[#2a3829] hover:bg-[#ece6dc]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-[#7d8778] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search assistants by name or summary..."
              className="w-full pl-8 pr-3 py-1.5 bg-white dark:bg-[#1f291e] border border-[#dcd4c8] dark:border-[#2d3a2c] text-xs text-[#1c221b] dark:text-[#f0f5ef] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#7a1c30]/20"
            />
          </div>
        </div>
      </div>

      {/* SECTION 1: YOUR WORK */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#3d523c] dark:bg-[#86b37e]" />
            <h2 className="text-sm font-bold text-[#1c221b] dark:text-[#f0f5ef]">Your Work</h2>
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#eaf1e9] text-[#3d523c] dark:bg-[#202c1f] dark:text-[#86b37e] tabular-nums">
              {userAgents.length}
            </span>
          </div>
          <span className="text-[11px] text-[#5e6659] dark:text-[#9aa897]">
            Assistants you created or copied
          </span>
        </div>

        {userAgents.length === 0 ? (
          <div className="p-8 text-center bg-[#fbf9f6] dark:bg-[#182018] border-2 border-dashed border-[#d8cec0] dark:border-[#2e3c2d] rounded-2xl space-y-3 shadow-warm-sm">
            <Bot className="w-9 h-9 text-[#852137] dark:text-[#f092a8] mx-auto" />
            <h3 className="text-sm font-bold text-[#1c221b] dark:text-[#f0f5ef]">
              You have no AI assistants yet. Create your first one.
            </h3>
            <p className="text-xs text-[#5e6659] dark:text-[#9aa897] max-w-md mx-auto">
              Start from scratch or copy one of the starter examples below into Your Work.
            </p>
            <button
              onClick={() => (onOpenNewAgent ? onOpenNewAgent() : onNavigateSection('agents'))}
              className="px-4 py-2 bg-[#852137] hover:bg-[#701a2d] text-white text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 shadow-burgundy-cta transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>New Assistant</span>
            </button>
          </div>
        ) : filteredUserAgents.length === 0 ? (
          <div className="p-6 text-center bg-[#fbf9f6] dark:bg-[#182018] border border-[#e5dcd0] dark:border-[#243023] rounded-2xl">
            <p className="text-xs text-[#5e6659] dark:text-[#9aa897]">
              No assistants in Your Work match this search or filter.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredUserAgents.map((agent) => renderAgentCard(agent, false))}
          </div>
        )}
      </section>

      {/* SECTION 2: EXAMPLES (Collapsible) */}
      {exampleAgents.length > 0 && (
        <section className="pt-4 border-t border-[#e5ddd1] dark:border-[#263325] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-[#50584b] dark:text-[#9eb09a]">Examples</span>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#f4f0e8] dark:bg-[#202c1f] text-[#5e6659] dark:text-[#9aa897] tabular-nums">
                {exampleAgents.length} Demo
              </span>
            </div>

            <button
              type="button"
              onClick={handleToggleExamples}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#f4f0e8] hover:bg-[#e9e1d2] dark:bg-[#1d261c] dark:hover:bg-[#263325] text-[11px] font-semibold text-[#50584b] dark:text-[#a3b2a0] transition-colors"
            >
              {isExamplesHidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span>{isExamplesHidden ? 'Show Examples' : 'Hide Examples'}</span>
            </button>
          </div>

          {!isExamplesHidden && (
            filteredExampleAgents.length === 0 ? (
              <p className="text-xs text-[#6d7768] dark:text-[#8fa08b] italic py-2">
                No example assistants match this filter.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredExampleAgents.map((agent) => renderAgentCard(agent, true))}
              </div>
            )
          )}
        </section>
      )}

      {/* Delete Confirmation Modal */}
      {agentToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-[#182018] border border-[#ded5c7] dark:border-[#243023] rounded-2xl max-w-md w-full p-6 shadow-warm-lg arvify-section-enter space-y-4">
            <div className="flex items-center gap-3 text-[#7a1c30] dark:text-[#f092a8]">
              <AlertCircle className="w-6 h-6 shrink-0" />
              <h3 className="text-base font-bold text-[#1c221b] dark:text-[#f0f5ef]">
                Delete AI Assistant
              </h3>
            </div>
            <p className="text-xs text-[#5e6659] dark:text-[#9aa897] leading-relaxed">
              Are you sure you want to delete <strong className="text-[#1c221b] dark:text-[#f0f5ef]">"{agentToDelete.name}"</strong>? This will permanently remove its instructions and saved test history.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setAgentToDelete(null)}
                className="px-4 py-2 text-xs font-semibold text-[#5e6659] dark:text-[#9aa897] hover:bg-[#ece6dc] dark:hover:bg-[#202c1f] rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  onDeleteAgent(agentToDelete.id);
                  setAgentToDelete(null);
                }}
                className="px-4 py-2 text-xs font-semibold bg-[#7a1c30] hover:bg-[#9e2c48] text-white rounded-xl transition-colors"
              >
                Delete Permanently
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
