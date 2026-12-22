import React, { useState } from 'react';
import {
  FolderTree,
  GitFork,
  Star,
  Lock,
  Globe,
  Share2,
  Copy,
  Plus,
  Play,
  FileText,
  Workflow,
  Bot,
  Key,
  History,
  Settings,
  Edit3,
  Check,
  ExternalLink,
  ChevronRight,
  Sparkles,
  Layers,
  Trash2,
  Archive,
  Terminal,
  Code2,
  ArrowRight
} from 'lucide-react';
import {
  ProjectWorkspace,
  N8nWorkflow,
  AIAgent,
  VaultSecret,
  ActivityEvent,
  UserProfile
} from '../../shared/types/index';

interface AutomationProjectViewProps {
  workspaces: ProjectWorkspace[];
  activeWorkspace: ProjectWorkspace;
  onSelectWorkspace: (ws: ProjectWorkspace) => void;
  onSaveWorkspace: (ws: ProjectWorkspace) => void;
  onDeleteWorkspace?: (id: string) => void;
  onForkProject?: (ws: ProjectWorkspace) => void;
  onNavigateSection: (sectionKey: string) => void;
  workflows: N8nWorkflow[];
  agents: AIAgent[];
  vaultSecrets: VaultSecret[];
  activityEvents: ActivityEvent[];
  currentUser: UserProfile | null;
  onSelectWorkflowForStudio?: (wf: N8nWorkflow) => void;
  onSelectAgentForBuilder?: (agent: AIAgent) => void;
  onCreateWorkflowInProject?: (wsId: string) => void;
}

export const AutomationProjectView: React.FC<AutomationProjectViewProps> = ({
  workspaces,
  activeWorkspace,
  onSelectWorkspace,
  onSaveWorkspace,
  onDeleteWorkspace,
  onForkProject,
  onNavigateSection,
  workflows,
  agents,
  vaultSecrets,
  activityEvents,
  currentUser,
  onSelectWorkflowForStudio,
  onSelectAgentForBuilder,
  onCreateWorkflowInProject
}) => {
  const [activeTab, setActiveTab] = useState<'readme' | 'workflows' | 'agents' | 'secrets' | 'activity' | 'settings'>('readme');
  
  // README editing state
  const [isEditingReadme, setIsEditingReadme] = useState(false);
  const [readmeDraft, setReadmeDraft] = useState(activeWorkspace.readme || '');
  
  // Star & Copied states
  const [isStarred, setIsStarred] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [showNewProjectModal, setShowNewProjectModal] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  
  // Form states for new project
  const [newProjectName, setNewProjectName] = useState('');
  const [newProjectDesc, setNewProjectDesc] = useState('');
  const [newProjectCategory, setNewProjectCategory] = useState('Business Automation');
  const [newProjectPublic, setNewProjectPublic] = useState(true);

  // Filter workflows belonging to this project
  const projectWorkflows = workflows.filter(
    (wf) => activeWorkspace.workflowIds?.includes(wf.id) || wf.workspaceId === activeWorkspace.id
  );

  // Filter agents embedded in this project
  const projectAgents = agents.filter(
    (ag) => activeWorkspace.agentIds?.includes(ag.id) || ag.workspaceId === activeWorkspace.id
  );

  // Filter secrets linked to this project
  const projectSecrets = vaultSecrets.filter(
    (s) => activeWorkspace.vaultSecretIds?.includes(s.id) || s.workspaceId === activeWorkspace.id
  );

  // Filter project-specific activity
  const projectActivity = activityEvents.filter(
    (e) => e.title.toLowerCase().includes(activeWorkspace.name.toLowerCase()) || e.section === 'automation'
  );

  const handleSaveReadme = () => {
    onSaveWorkspace({
      ...activeWorkspace,
      readme: readmeDraft,
      updatedAt: new Date().toISOString()
    });
    setIsEditingReadme(false);
  };

  const handleTogglePublic = () => {
    const updated = {
      ...activeWorkspace,
      isPublic: !activeWorkspace.isPublic,
      updatedAt: new Date().toISOString()
    };
    onSaveWorkspace(updated);
  };

  const handleStarToggle = () => {
    setIsStarred((prev) => !prev);
    const updated = {
      ...activeWorkspace,
      starsCount: (activeWorkspace.starsCount || 0) + (isStarred ? -1 : 1)
    };
    onSaveWorkspace(updated);
  };

  const handleCopyShareLink = () => {
    const url = `${window.location.origin}?project=${activeWorkspace.id}`;
    navigator.clipboard.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleCreateProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProjectName.trim()) return;

    const newProject: ProjectWorkspace = {
      id: `ws_${Date.now()}`,
      name: newProjectName.trim(),
      slug: newProjectName.trim().toLowerCase().replace(/\s+/g, '-'),
      description: newProjectDesc.trim() || 'Custom AI automation project repository.',
      environment: 'development',
      ownerId: currentUser?.id || 'usr_dev_01',
      ownerName: currentUser?.name || 'Lead Builder',
      isPublic: newProjectPublic,
      category: newProjectCategory,
      tags: ['automation', newProjectCategory.toLowerCase().replace(/\s+/g, '-')],
      members: [
        {
          id: `wm_${Date.now()}`,
          userId: currentUser?.id || 'usr_dev_01',
          name: currentUser?.name || 'Lead Builder',
          email: currentUser?.email || 'builder@devmatrix.io',
          avatar: currentUser?.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
          role: 'owner',
          joinedAt: new Date().toISOString().split('T')[0]
        }
      ],
      apiEndpointIds: [],
      vaultSecretIds: [],
      workflowIds: [],
      snippetIds: [],
      agentIds: [],
      starsCount: 1,
      forksCount: 0,
      version: '1.0.0',
      readme: `# ${newProjectName.trim()}\n\n> ${newProjectDesc.trim() || 'AI Automation project created in DevMatrix.'}\n\n## Overview\nDescribe the pipeline purpose, target triggers, and destination integrations here.\n\n## Workflows\n- Add workflows using Automation Studio.\n\n## Embedded Agents\n- Configure autonomous agents in AI Agent Builder.`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    onSaveWorkspace(newProject);
    onSelectWorkspace(newProject);
    setShowNewProjectModal(false);
    setNewProjectName('');
    setNewProjectDesc('');
  };

  return (
    <div className="space-y-6">
      {/* 1. GitHub-Style Repository Header */}
      <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl p-5 shadow-xs transition-colors">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-[#edf3ec] dark:bg-[#202d1f] border border-[#cdddc9] dark:border-[#384936] text-[#3d523c] dark:text-[#7da575] flex items-center justify-center shrink-0 mt-0.5 shadow-xs">
              <FolderTree className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-[#5e6659] dark:text-[#9aa897] font-medium">
                  {activeWorkspace.ownerName || 'DevMatrix Community'}
                </span>
                <span className="text-[#5e6659] dark:text-[#9aa897]">/</span>
                <h1 className="text-base sm:text-lg font-bold text-[#191c18] dark:text-[#f0f5ef] tracking-tight">
                  {activeWorkspace.name}
                </h1>

                {/* Public / Private Badge */}
                <button
                  onClick={handleTogglePublic}
                  title="Click to toggle visibility"
                  className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full border transition-colors ${
                    activeWorkspace.isPublic
                      ? 'bg-[#edf3ec] text-[#3d523c] border-[#cdddc9] dark:bg-[#202d1f] dark:text-[#7da575] dark:border-[#384936]'
                      : 'bg-[#faf7f2] text-[#7a1c30] border-[#e7dfd5] dark:bg-[#26181b] dark:text-[#f092a8] dark:border-[#4d232c]'
                  }`}
                >
                  {activeWorkspace.isPublic ? <Globe className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                  <span>{activeWorkspace.isPublic ? 'Public Repository' : 'Private'}</span>
                </button>

                {/* Version & Environment */}
                <span className="text-[11px] font-mono text-[#5e6659] dark:text-[#9aa897] bg-[#f4f0e8] dark:bg-[#182018] px-2 py-0.5 rounded-md">
                  v{activeWorkspace.version || '1.0.0'}
                </span>
              </div>

              <p className="text-xs text-[#5e6659] dark:text-[#9aa897] mt-1 max-w-3xl leading-relaxed">
                {activeWorkspace.description}
              </p>
            </div>
          </div>

          {/* GitHub-Style Action Buttons Strip */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* Star Action */}
            <button
              onClick={handleStarToggle}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                isStarred
                  ? 'bg-[#fef9c3] text-[#854d0e] border-[#fde047] dark:bg-[#2e2609] dark:text-[#facc15] dark:border-[#63510e]'
                  : 'bg-[#faf7f2] dark:bg-[#202b20] hover:bg-[#ede7dd] dark:hover:bg-[#283628] text-[#384335] dark:text-[#d3ddd0] border-[#ded5c7] dark:border-[#2d3b2c]'
              }`}
            >
              <Star className={`w-3.5 h-3.5 ${isStarred ? 'fill-current' : ''}`} />
              <span>{isStarred ? 'Starred' : 'Star'}</span>
              <span className="text-[10px] font-mono opacity-80 border-l border-current/20 pl-1.5">
                {activeWorkspace.starsCount || 0}
              </span>
            </button>

            {/* Fork Action */}
            <button
              onClick={() => onForkProject?.(activeWorkspace)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-[#faf7f2] dark:bg-[#202b20] hover:bg-[#ede7dd] dark:hover:bg-[#283628] text-[#384335] dark:text-[#d3ddd0] text-xs font-semibold rounded-xl border border-[#ded5c7] dark:border-[#2d3b2c] transition-colors"
            >
              <GitFork className="w-3.5 h-3.5" />
              <span>Fork</span>
              <span className="text-[10px] font-mono opacity-80 border-l border-[#ded5c7] dark:border-[#2d3b2c] pl-1.5">
                {activeWorkspace.forksCount || 0}
              </span>
            </button>

            {/* Share Link */}
            <button
              onClick={handleCopyShareLink}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-[#faf7f2] dark:bg-[#202b20] hover:bg-[#ede7dd] dark:hover:bg-[#283628] text-[#384335] dark:text-[#d3ddd0] text-xs font-semibold rounded-xl border border-[#ded5c7] dark:border-[#2d3b2c] transition-colors"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Share2 className="w-3.5 h-3.5" />}
              <span>{copiedLink ? 'Copied' : 'Share'}</span>
            </button>

            {/* New Project Trigger */}
            <button
              onClick={() => setShowNewProjectModal(true)}
              className="flex items-center gap-1.5 px-3.5 py-1.5 bg-[#3d523c] hover:bg-[#466c40] text-white text-xs font-semibold rounded-xl shadow-xs transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Project</span>
            </button>
          </div>
        </div>

        {/* 2. Repository Tabs Navigation */}
        <div className="flex items-center gap-1 border-t border-[#e7dfd5] dark:border-[#2b382a] mt-4 pt-3 overflow-x-auto custom-scrollbar">
          <button
            onClick={() => setActiveTab('readme')}
            className={`flex items-center gap-2 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors shrink-0 ${
              activeTab === 'readme'
                ? 'bg-[#3d523c] text-white shadow-xs'
                : 'text-[#5e6659] dark:text-[#9aa897] hover:text-[#191c18] dark:hover:text-white hover:bg-[#f4f0e8] dark:hover:bg-[#1f291f]'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>README & Spec</span>
          </button>

          <button
            onClick={() => setActiveTab('workflows')}
            className={`flex items-center gap-2 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors shrink-0 ${
              activeTab === 'workflows'
                ? 'bg-[#3d523c] text-white shadow-xs'
                : 'text-[#5e6659] dark:text-[#9aa897] hover:text-[#191c18] dark:hover:text-white hover:bg-[#f4f0e8] dark:hover:bg-[#1f291f]'
            }`}
          >
            <Workflow className="w-3.5 h-3.5" />
            <span>Workflows</span>
            <span className="text-[10px] font-mono px-1.5 py-0.2 rounded-full bg-black/10 dark:bg-white/10">
              {projectWorkflows.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('agents')}
            className={`flex items-center gap-2 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors shrink-0 ${
              activeTab === 'agents'
                ? 'bg-[#3d523c] text-white shadow-xs'
                : 'text-[#5e6659] dark:text-[#9aa897] hover:text-[#191c18] dark:hover:text-white hover:bg-[#f4f0e8] dark:hover:bg-[#1f291f]'
            }`}
          >
            <Bot className="w-3.5 h-3.5" />
            <span>Embedded AI Agents</span>
            <span className="text-[10px] font-mono px-1.5 py-0.2 rounded-full bg-black/10 dark:bg-white/10">
              {projectAgents.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('secrets')}
            className={`flex items-center gap-2 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors shrink-0 ${
              activeTab === 'secrets'
                ? 'bg-[#3d523c] text-white shadow-xs'
                : 'text-[#5e6659] dark:text-[#9aa897] hover:text-[#191c18] dark:hover:text-white hover:bg-[#f4f0e8] dark:hover:bg-[#1f291f]'
            }`}
          >
            <Key className="w-3.5 h-3.5" />
            <span>Vault Secrets & Keys</span>
            <span className="text-[10px] font-mono px-1.5 py-0.2 rounded-full bg-black/10 dark:bg-white/10">
              {projectSecrets.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('activity')}
            className={`flex items-center gap-2 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors shrink-0 ${
              activeTab === 'activity'
                ? 'bg-[#3d523c] text-white shadow-xs'
                : 'text-[#5e6659] dark:text-[#9aa897] hover:text-[#191c18] dark:hover:text-white hover:bg-[#f4f0e8] dark:hover:bg-[#1f291f]'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>Commit Timeline</span>
          </button>

          <button
            onClick={() => setActiveTab('settings')}
            className={`flex items-center gap-2 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors shrink-0 ${
              activeTab === 'settings'
                ? 'bg-[#3d523c] text-white shadow-xs'
                : 'text-[#5e6659] dark:text-[#9aa897] hover:text-[#191c18] dark:hover:text-white hover:bg-[#f4f0e8] dark:hover:bg-[#1f291f]'
            }`}
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Settings</span>
          </button>
        </div>
      </div>

      {/* 3. Tab Contents */}

      {/* TAB 1: README.MD & SPECIFICATION */}
      {activeTab === 'readme' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Main 8 Cols: Markdown Document Editor & Viewer */}
          <div className="lg:col-span-8 bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-[#e7dfd5] dark:border-[#2b382a] pb-3">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#3d523c] dark:text-[#7da575]" />
                <span className="text-xs font-bold text-[#191c18] dark:text-[#f0f5ef] uppercase tracking-wider font-mono">
                  README.md
                </span>
                <span className="text-[10px] text-[#5e6659] dark:text-[#9aa897]">
                  (Markdown Technical Documentation)
                </span>
              </div>

              <div className="flex items-center gap-2">
                {isEditingReadme ? (
                  <>
                    <button
                      onClick={() => setIsEditingReadme(false)}
                      className="px-3 py-1 text-xs font-medium text-[#5e6659] hover:text-[#191c18] dark:text-[#9aa897] dark:hover:text-white"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleSaveReadme}
                      className="px-3 py-1 bg-[#3d523c] hover:bg-[#466c40] text-white text-xs font-semibold rounded-lg shadow-xs"
                    >
                      Save Changes
                    </button>
                  </>
                ) : (
                  <button
                    onClick={() => {
                      setReadmeDraft(activeWorkspace.readme || '');
                      setIsEditingReadme(true);
                    }}
                    className="flex items-center gap-1.5 px-3 py-1 bg-[#f4f0e8] dark:bg-[#202b20] hover:bg-[#ede7dd] text-[#384335] dark:text-[#d3ddd0] text-xs font-semibold rounded-lg border border-[#ded5c7] dark:border-[#2d3b2c] transition-colors"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Edit README</span>
                  </button>
                )}
              </div>
            </div>

            {isEditingReadme ? (
              <div className="space-y-3">
                <textarea
                  value={readmeDraft}
                  onChange={(e) => setReadmeDraft(e.target.value)}
                  rows={18}
                  className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl p-4 font-mono text-xs text-[#191c18] dark:text-[#f0f5ef] focus:outline-none focus:ring-2 focus:ring-[#3d523c]/20 leading-relaxed custom-scrollbar"
                  placeholder="# Project Title\n\n## Overview\nDescribe your AI automation project here..."
                />
                <p className="text-[11px] text-[#5e6659] dark:text-[#9aa897]">
                  Supports standard GitHub-flavored Markdown: headers (#, ##), bold, code fences (\`\`\`), blockquotes, and lists.
                </p>
              </div>
            ) : (
              <div className="prose dark:prose-invert max-w-none text-xs sm:text-sm text-[#2d332a] dark:text-[#d3ddd0] leading-relaxed space-y-4 font-sans">
                {activeWorkspace.readme ? (
                  activeWorkspace.readme.split('\n\n').map((block, idx) => {
                    if (block.startsWith('# ')) {
                      return (
                        <h1 key={idx} className="text-xl font-bold text-[#191c18] dark:text-[#f0f5ef] tracking-tight border-b border-[#e7dfd5] dark:border-[#2b382a] pb-2">
                          {block.replace('# ', '')}
                        </h1>
                      );
                    }
                    if (block.startsWith('## ')) {
                      return (
                        <h2 key={idx} className="text-base font-bold text-[#191c18] dark:text-[#f0f5ef] tracking-tight mt-4">
                          {block.replace('## ', '')}
                        </h2>
                      );
                    }
                    if (block.startsWith('> ')) {
                      return (
                        <blockquote key={idx} className="p-3 bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl italic text-[#5e6659] dark:text-[#9aa897]">
                          {block.replace('> ', '')}
                        </blockquote>
                      );
                    }
                    if (block.startsWith('- ')) {
                      return (
                        <ul key={idx} className="list-disc pl-5 space-y-1">
                          {block.split('\n').map((item, itemIdx) => (
                            <li key={itemIdx}>{item.replace('- ', '')}</li>
                          ))}
                        </ul>
                      );
                    }
                    return <p key={idx}>{block}</p>;
                  })
                ) : (
                  <div className="text-center py-10 space-y-3">
                    <FileText className="w-8 h-8 text-[#5e6659] mx-auto opacity-50" />
                    <p className="text-xs text-[#5e6659]">No README.md documentation yet.</p>
                    <button
                      onClick={() => setIsEditingReadme(true)}
                      className="px-3 py-1.5 bg-[#3d523c] text-white text-xs font-semibold rounded-xl"
                    >
                      Add README.md
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right 4 Cols: Repository Metadata & About */}
          <div className="lg:col-span-4 space-y-4">
            <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl p-5 shadow-xs space-y-4">
              <h3 className="text-xs font-bold text-[#191c18] dark:text-[#f0f5ef] uppercase tracking-wider">
                About Repository
              </h3>

              <div className="space-y-3 text-xs">
                <div>
                  <span className="text-[#5e6659] dark:text-[#9aa897] block mb-1">Category</span>
                  <span className="font-semibold text-[#191c18] dark:text-[#f0f5ef]">
                    {activeWorkspace.category || 'Business Automation'}
                  </span>
                </div>

                <div>
                  <span className="text-[#5e6659] dark:text-[#9aa897] block mb-1">Tags</span>
                  <div className="flex flex-wrap gap-1.5">
                    {(activeWorkspace.tags || ['automation', 'n8n', 'gemini']).map((tag, i) => (
                      <span
                        key={i}
                        className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-[#faf7f2] dark:bg-[#141b14] border border-[#eadecf] dark:border-[#222d21] text-[#384335] dark:text-[#d3ddd0]"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="pt-3 border-t border-[#e7dfd5] dark:border-[#2b382a] space-y-2 text-[11px]">
                  <div className="flex items-center justify-between text-[#5e6659] dark:text-[#9aa897]">
                    <span>Stars</span>
                    <span className="font-mono font-bold text-[#191c18] dark:text-[#f0f5ef]">
                      {activeWorkspace.starsCount || 0}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[#5e6659] dark:text-[#9aa897]">
                    <span>Forks</span>
                    <span className="font-mono font-bold text-[#191c18] dark:text-[#f0f5ef]">
                      {activeWorkspace.forksCount || 0}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[#5e6659] dark:text-[#9aa897]">
                    <span>Created</span>
                    <span>{new Date(activeWorkspace.createdAt).toLocaleDateString()}</span>
                  </div>
                  <div className="flex items-center justify-between text-[#5e6659] dark:text-[#9aa897]">
                    <span>Last Updated</span>
                    <span>{new Date(activeWorkspace.updatedAt).toLocaleDateString()}</span>
                  </div>
                </div>
              </div>

              {/* Quick Launch Buttons */}
              <div className="pt-3 border-t border-[#e7dfd5] dark:border-[#2b382a] space-y-2">
                <button
                  onClick={() => onNavigateSection('automation')}
                  className="w-full flex items-center justify-center gap-2 py-2 bg-[#3d523c] hover:bg-[#466c40] text-white text-xs font-semibold rounded-xl shadow-xs transition-colors"
                >
                  <Workflow className="w-3.5 h-3.5" />
                  <span>Open in Automation Studio</span>
                </button>

                <button
                  onClick={() => onNavigateSection('agents')}
                  className="w-full flex items-center justify-center gap-2 py-2 bg-[#faf7f2] dark:bg-[#202b20] hover:bg-[#ede7dd] text-[#384335] dark:text-[#d3ddd0] text-xs font-semibold rounded-xl border border-[#ded5c7] dark:border-[#2d3b2c] transition-colors"
                >
                  <Bot className="w-3.5 h-3.5" />
                  <span>Open in Agent Builder</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: WORKFLOWS IN THIS PROJECT */}
      {activeTab === 'workflows' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef] uppercase tracking-wider">
                Workflows in {activeWorkspace.name}
              </h2>
              <p className="text-xs text-[#5e6659] dark:text-[#9aa897] mt-0.5">
                Automated pipelines orchestrated inside this repository workspace
              </p>
            </div>

            <button
              onClick={() => {
                if (onCreateWorkflowInProject) {
                  onCreateWorkflowInProject(activeWorkspace.id);
                } else {
                  onNavigateSection('automation');
                }
              }}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-[#3d523c] hover:bg-[#466c40] text-white text-xs font-semibold rounded-xl shadow-xs transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Workflow</span>
            </button>
          </div>

          {projectWorkflows.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {projectWorkflows.map((wf) => (
                <div
                  key={wf.id}
                  className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] hover:border-[#3d523c] dark:hover:border-[#5b8753] rounded-2xl p-5 shadow-xs transition-all flex flex-col justify-between group"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-[#edf3ec] dark:bg-[#202d1f] text-[#3d523c] dark:text-[#7da575]">
                        {wf.triggerType} trigger
                      </span>
                      <span className="text-xs text-[#5e6659] dark:text-[#9aa897] font-mono">
                        {wf.nodes?.length || 0} nodes
                      </span>
                    </div>

                    <div>
                      <h3 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef] group-hover:text-[#3d523c] dark:group-hover:text-[#7da575] transition-colors">
                        {wf.name}
                      </h3>
                      <p className="text-xs text-[#5e6659] dark:text-[#9aa897] mt-1 line-clamp-2 leading-relaxed">
                        {wf.description}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-1">
                      {wf.tags?.slice(0, 3).map((t, idx) => (
                        <span key={idx} className="text-[10px] text-[#5e6659] dark:text-[#9aa897]">
                          #{t}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="pt-4 mt-4 border-t border-[#e7dfd5] dark:border-[#2b382a] flex items-center justify-between">
                    <span className="text-[11px] font-mono text-[#5e6659] dark:text-[#9aa897]">
                      {wf.executionsCount || 0} runs
                    </span>

                    <button
                      onClick={() => {
                        onSelectWorkflowForStudio?.(wf);
                        onNavigateSection('automation');
                      }}
                      className="flex items-center gap-1 text-xs font-semibold text-[#3d523c] dark:text-[#7da575] hover:underline"
                    >
                      <span>Open in Studio</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl p-10 text-center space-y-3">
              <Workflow className="w-10 h-10 text-[#5e6659] mx-auto opacity-50" />
              <h3 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef]">
                No Workflows in this Project Yet
              </h3>
              <p className="text-xs text-[#5e6659] dark:text-[#9aa897] max-w-md mx-auto">
                Create modular workflows in Automation Studio or duplicate a template to begin running automations in this repository.
              </p>
              <button
                onClick={() => onNavigateSection('automation')}
                className="px-4 py-2 bg-[#3d523c] hover:bg-[#466c40] text-white text-xs font-semibold rounded-xl shadow-xs transition-colors"
              >
                Launch Automation Studio
              </button>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: EMBEDDED AI AGENTS */}
      {activeTab === 'agents' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef] uppercase tracking-wider">
                Autonomous AI Agents
              </h2>
              <p className="text-xs text-[#5e6659] dark:text-[#9aa897] mt-0.5">
                Intelligent reasoning agents deployed and invoked by workflows in this project
              </p>
            </div>

            <button
              onClick={() => onNavigateSection('agents')}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-[#3d523c] hover:bg-[#466c40] text-white text-xs font-semibold rounded-xl shadow-xs transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Configure AI Agent</span>
            </button>
          </div>

          {projectAgents.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {projectAgents.map((ag) => (
                <div
                  key={ag.id}
                  className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl p-5 shadow-xs space-y-3.5 flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <img
                          src={ag.avatar}
                          alt={ag.name}
                          className="w-8 h-8 rounded-xl object-cover ring-2 ring-[#3d523c]/20"
                        />
                        <div>
                          <h4 className="text-xs font-bold text-[#191c18] dark:text-[#f0f5ef]">{ag.name}</h4>
                          <span className="text-[10px] text-[#5e6659] dark:text-[#9aa897] font-mono">
                            {ag.model}
                          </span>
                        </div>
                      </div>

                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#f4ecef] dark:bg-[#351821] text-[#7a1c30] dark:text-[#f092a8]">
                        Active
                      </span>
                    </div>

                    <p className="text-xs text-[#5e6659] dark:text-[#9aa897] line-clamp-2 leading-relaxed">
                      {ag.description}
                    </p>

                    <div className="p-2.5 bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl font-mono text-[11px] text-[#384335] dark:text-[#d3ddd0] line-clamp-2">
                      {ag.systemPrompt || 'No system prompt configured.'}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[#e7dfd5] dark:border-[#2b382a] flex items-center justify-between">
                    <span className="text-[11px] text-[#5e6659] dark:text-[#9aa897]">
                      {ag.tools?.length || 0} tools enabled
                    </span>

                    <button
                      onClick={() => {
                        onSelectAgentForBuilder?.(ag);
                        onNavigateSection('agents');
                      }}
                      className="text-xs font-semibold text-[#3d523c] dark:text-[#7da575] hover:underline flex items-center gap-1"
                    >
                      <span>Edit Agent</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl p-10 text-center space-y-3">
              <Bot className="w-10 h-10 text-[#5e6659] mx-auto opacity-50" />
              <h3 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef]">
                No Embedded Agents in this Project
              </h3>
              <p className="text-xs text-[#5e6659] dark:text-[#9aa897] max-w-md mx-auto">
                Embed autonomous AI agents that can reason, invoke API tools, and synthesize structured responses for this project's workflows.
              </p>
              <button
                onClick={() => onNavigateSection('agents')}
                className="px-4 py-2 bg-[#3d523c] hover:bg-[#466c40] text-white text-xs font-semibold rounded-xl shadow-xs transition-colors"
              >
                Build AI Agent
              </button>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: SECRETS & KEYS */}
      {activeTab === 'secrets' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef] uppercase tracking-wider">
                Vault Secrets & Environment Configuration
              </h2>
              <p className="text-xs text-[#5e6659] dark:text-[#9aa897] mt-0.5">
                Encrypted API credentials and environment variables scoped to this project
              </p>
            </div>

            <button
              onClick={() => onNavigateSection('vault')}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-[#7a1c30] hover:bg-[#8c223a] text-white text-xs font-semibold rounded-xl shadow-xs transition-colors"
            >
              <Key className="w-3.5 h-3.5" />
              <span>Open Secure Vault</span>
            </button>
          </div>

          <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl p-5 shadow-xs space-y-3">
            {projectSecrets.length > 0 ? (
              <div className="divide-y divide-[#e7dfd5] dark:divide-[#2b382a]">
                {projectSecrets.map((s) => (
                  <div key={s.id} className="py-3 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <Key className="w-4 h-4 text-[#3d523c] dark:text-[#7da575]" />
                      <div>
                        <span className="font-mono text-xs font-bold text-[#191c18] dark:text-[#f0f5ef]">
                          {s.name}
                        </span>
                        <span className="text-[10px] text-[#5e6659] dark:text-[#9aa897] ml-2">
                          {s.category}
                        </span>
                      </div>
                    </div>
                    <span className="text-[11px] font-mono text-[#5e6659] dark:text-[#9aa897]">
                      AES-256-GCM Encrypted
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-6 text-xs text-[#5e6659] dark:text-[#9aa897]">
                No secrets directly isolated to this project. Secrets stored in Secure Vault are accessible via environment tags.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: COMMIT / ACTIVITY TIMELINE */}
      {activeTab === 'activity' && (
        <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-[#e7dfd5] dark:border-[#2b382a] pb-3">
            <div>
              <h3 className="text-xs font-bold text-[#191c18] dark:text-[#f0f5ef] uppercase tracking-wider">
                Project Audit & Change Timeline
              </h3>
              <p className="text-xs text-[#5e6659] dark:text-[#9aa897] mt-0.5">
                Version history, workflow executions, and configuration changes
              </p>
            </div>
            <span className="text-[11px] font-mono text-[#5e6659] dark:text-[#9aa897]">
              Repository Branch: main
            </span>
          </div>

          <div className="space-y-3">
            {projectActivity.slice(0, 10).map((evt) => (
              <div
                key={evt.id}
                className="flex items-start gap-3 p-3 rounded-xl bg-[#faf7f2] dark:bg-[#141b14] border border-[#eadecf] dark:border-[#222d21] text-xs transition-colors"
              >
                <div className="p-1.5 rounded-lg bg-[#edf3ec] dark:bg-[#202d1f] text-[#3d523c] dark:text-[#7da575] shrink-0 mt-0.5">
                  <Terminal className="w-3.5 h-3.5" />
                </div>
                <div className="flex-1">
                  <p className="font-semibold text-[#191c18] dark:text-[#f0f5ef]">{evt.title}</p>
                  <div className="flex items-center gap-2 text-[11px] text-[#5e6659] dark:text-[#9aa897] mt-0.5">
                    <span>{evt.actor}</span>
                    <span>·</span>
                    <span>{evt.timestamp}</span>
                    <span>·</span>
                    <span className="font-mono text-[10px] text-[#3d523c] dark:text-[#7da575]">{evt.action}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 6: SETTINGS & DANGER ZONE */}
      {activeTab === 'settings' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl p-6 shadow-xs space-y-4">
            <h3 className="text-xs font-bold text-[#191c18] dark:text-[#f0f5ef] uppercase tracking-wider">
              General Repository Settings
            </h3>

            <div className="space-y-4 max-w-xl text-xs">
              <div>
                <label className="block font-semibold text-[#191c18] dark:text-[#f0f5ef] mb-1">
                  Project Repository Name
                </label>
                <input
                  type="text"
                  value={activeWorkspace.name}
                  onChange={(e) =>
                    onSaveWorkspace({
                      ...activeWorkspace,
                      name: e.target.value,
                      updatedAt: new Date().toISOString()
                    })
                  }
                  className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl px-3 py-2 text-[#191c18] dark:text-[#f0f5ef] focus:outline-none focus:ring-2 focus:ring-[#3d523c]/20"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#191c18] dark:text-[#f0f5ef] mb-1">
                  Repository Description
                </label>
                <textarea
                  rows={3}
                  value={activeWorkspace.description}
                  onChange={(e) =>
                    onSaveWorkspace({
                      ...activeWorkspace,
                      description: e.target.value,
                      updatedAt: new Date().toISOString()
                    })
                  }
                  className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl px-3 py-2 text-[#191c18] dark:text-[#f0f5ef] focus:outline-none focus:ring-2 focus:ring-[#3d523c]/20"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#191c18] dark:text-[#f0f5ef] mb-1">
                  Visibility
                </label>
                <button
                  onClick={handleTogglePublic}
                  className="flex items-center gap-2 px-3 py-2 bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl text-xs font-semibold"
                >
                  {activeWorkspace.isPublic ? <Globe className="w-4 h-4 text-emerald-600" /> : <Lock className="w-4 h-4 text-amber-600" />}
                  <span>{activeWorkspace.isPublic ? 'Public Repository (Visible to Community in Explore)' : 'Private Repository (Owner & Team only)'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Danger Zone */}
          <div className="bg-[#fdf2f4] dark:bg-[#201013] border border-[#f0c2cb] dark:border-[#521b25] rounded-2xl p-6 shadow-xs space-y-4">
            <h3 className="text-xs font-bold text-[#7a1c30] dark:text-[#f092a8] uppercase tracking-wider">
              Danger Zone
            </h3>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h4 className="text-xs font-bold text-[#191c18] dark:text-[#f0f5ef]">
                  Delete this Project Repository
                </h4>
                <p className="text-[11px] text-[#5e6659] dark:text-[#9aa897]">
                  Once deleted, workflows and embedded configuration will be permanently purged.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowDeleteConfirm(true)}
                className="px-4 py-2 bg-[#7a1c30] hover:bg-[#8c223a] text-white text-xs font-semibold rounded-xl shadow-xs transition-colors shrink-0"
              >
                Delete Repository
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. New Project Creation Modal */}
      {showNewProjectModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#e7dfd5] dark:border-[#2b382a]">
              <h3 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef]">
                Create New Automation Project
              </h3>
              <button
                onClick={() => setShowNewProjectModal(false)}
                className="text-xs text-[#5e6659] hover:text-[#191c18] dark:hover:text-white"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateProject} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-[#191c18] dark:text-[#f0f5ef] mb-1">
                  Project Name
                </label>
                <input
                  type="text"
                  required
                  value={newProjectName}
                  onChange={(e) => setNewProjectName(e.target.value)}
                  placeholder="e.g. Inbound Lead Enrichment Engine"
                  className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl px-3 py-2 text-[#191c18] dark:text-[#f0f5ef] focus:outline-none focus:ring-2 focus:ring-[#3d523c]/20"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#191c18] dark:text-[#f0f5ef] mb-1">
                  Category
                </label>
                <select
                  value={newProjectCategory}
                  onChange={(e) => setNewProjectCategory(e.target.value)}
                  className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl px-3 py-2 text-[#191c18] dark:text-[#f0f5ef] focus:outline-none"
                >
                  <option value="Business Automation">Business Automation</option>
                  <option value="Accounting and Finance">Accounting and Finance</option>
                  <option value="Marketing">Marketing</option>
                  <option value="Customer Management">Customer Management</option>
                  <option value="Human Resources">Human Resources</option>
                  <option value="Productivity">Productivity</option>
                  <option value="AI Agents">AI Agents</option>
                  <option value="Data Processing">Data Processing</option>
                  <option value="Content Automation">Content Automation</option>
                  <option value="E-commerce">E-commerce</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-[#191c18] dark:text-[#f0f5ef] mb-1">
                  Short Description
                </label>
                <textarea
                  rows={2}
                  value={newProjectDesc}
                  onChange={(e) => setNewProjectDesc(e.target.value)}
                  placeholder="Describe the target automations and business value..."
                  className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl px-3 py-2 text-[#191c18] dark:text-[#f0f5ef] focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="chkPublic"
                  checked={newProjectPublic}
                  onChange={(e) => setNewProjectPublic(e.target.checked)}
                  className="rounded border-[#ded5c7] text-[#3d523c] focus:ring-[#3d523c]"
                />
                <label htmlFor="chkPublic" className="font-medium text-[#191c18] dark:text-[#f0f5ef]">
                  Make project public on DevMatrix Explore (recommended for community collaboration)
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#e7dfd5] dark:border-[#2b382a]">
                <button
                  type="button"
                  onClick={() => setShowNewProjectModal(false)}
                  className="px-4 py-2 text-xs text-[#5e6659] dark:text-[#9aa897]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#3d523c] hover:bg-[#466c40] text-white font-semibold rounded-xl shadow-xs transition-colors"
                >
                  Create Project
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showDeleteConfirm && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1a221a] border border-[#f0c2cb] dark:border-[#521b25] rounded-2xl max-w-sm w-full p-6 shadow-2xl space-y-4">
            <h3 className="text-sm font-bold text-[#7a1c30] dark:text-[#f092a8]">
              Delete Project Repository
            </h3>
            <p className="text-xs text-[#5e6659] dark:text-[#9aa897] leading-relaxed">
              Are you sure you want to delete <strong className="text-[#191c18] dark:text-[#f0f5ef]">{activeWorkspace.name}</strong>? This action cannot be undone.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(false)}
                className="px-3.5 py-1.5 text-xs font-semibold text-[#5e6659] dark:text-[#9aa897] hover:text-[#191c18] dark:hover:text-white rounded-lg"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowDeleteConfirm(false);
                  onDeleteWorkspace?.(activeWorkspace.id);
                }}
                className="px-4 py-1.5 bg-[#7a1c30] hover:bg-[#8c223a] text-white text-xs font-semibold rounded-lg"
              >
                Delete Repository
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
