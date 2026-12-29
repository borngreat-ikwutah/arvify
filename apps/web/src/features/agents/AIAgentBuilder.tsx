import React, { useState } from 'react';
import { authedFetch } from '@/features/auth/authedFetch';
import {
  Bot,
  Plus,
  Sparkles,
  Settings,
  Cpu,
  Wrench,
  BookOpen,
  Database,
  Play,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  Send,
  Trash2,
  Save,
  Clock,
  Layers,
  ChevronRight,
  ExternalLink,
  Sliders,
  Shield,
  FileCode,
  Zap,
  X,
  AlertTriangle,
  Info,
  GitBranch,
  FolderGit2,
  GitCommit,
  ShieldCheck,
  Eye,
  EyeOff,
  LogIn,
  Loader2
} from 'lucide-react';
import {
  AIAgent,
  AgentToolConfig,
  VaultSecret,
  N8nWorkflow,
  ConnectedPlatform,
  ProjectWorkspace,
  KnowledgeDocument,
  KnowledgeCitation,
  KnowledgeChunk
} from '@/shared/types/index';
import { scanContentForSecrets } from '@/features/repository/versionControl';
import {
  resolveAiKeyStatus,
  formatFriendlyAiError,
  getGuestAiEvalUsage,
  incrementGuestAiEvalUsage,
  getModelDisplayName,
  getGuestLimitError,
  FriendlyAiError
} from '@/features/vault/aiKeyHelper';
import { isDemoAgent, splitAgents, isDemoWorkspace, splitWorkspaces } from '@/shared/workItems';
import { EXAMPLE_WORKSPACES, EXAMPLE_AGENTS } from '@/shared/data/examples';

interface AIAgentBuilderProps {
  agents: AIAgent[];
  selectedAgentId?: string;
  onSelectAgentId?: (agentId: string) => void;
  unopenedAgentIds?: string[];
  hideExampleAgents?: boolean;
  onToggleHideExampleAgents?: () => void;
  vaultSecrets?: VaultSecret[];
  workflows?: N8nWorkflow[];
  connectedPlatforms?: ConnectedPlatform[];
  knowledgeDocs?: KnowledgeDocument[];
  onSaveAgent: (agent: AIAgent) => void;
  onDeleteAgent?: (agentId: string) => void;
  onNavigateSection?: (sectionKey: string) => void;
  workspaces?: ProjectWorkspace[];
  activeWorkspace?: ProjectWorkspace;
  onSelectWorkspace?: (ws: ProjectWorkspace) => void;
  onCommitAgentToRepo?: (agent: AIAgent, commitMessage: string, branchName: string) => Promise<void>;
  vaultGeminiKey?: string;
  hasLockedVaultGeminiKey?: boolean;
  serverHasGeminiKey?: boolean | null;
  isGuestMode?: boolean;
  onOpenAuthModal?: () => void;
  onRequireAuthForSave?: () => void;
}

export const AIAgentBuilder: React.FC<AIAgentBuilderProps> = ({
  agents,
  selectedAgentId: controlledAgentId,
  onSelectAgentId,
  unopenedAgentIds = [],
  hideExampleAgents: controlledHideExamples,
  onToggleHideExampleAgents,
  vaultSecrets = [],
  workflows = [],
  connectedPlatforms = [],
  knowledgeDocs = [],
  onSaveAgent,
  onDeleteAgent,
  onNavigateSection,
  workspaces = [],
  activeWorkspace,
  onSelectWorkspace,
  onCommitAgentToRepo,
  vaultGeminiKey,
  hasLockedVaultGeminiKey = false,
  serverHasGeminiKey = null,
  isGuestMode = false,
  onOpenAuthModal,
  onRequireAuthForSave
}) => {
  const [localHideExamples, setLocalHideExamples] = useState(false);
  const isExamplesHidden = controlledHideExamples ?? localHideExamples;
  const handleToggleExamples = () => {
    if (onToggleHideExampleAgents) onToggleHideExampleAgents();
    else setLocalHideExamples((prev) => !prev);
  };

  const unopenedAgentSet = new Set(unopenedAgentIds);
  const { userAgents } = splitAgents(agents, unopenedAgentIds);
  const exampleAgents = EXAMPLE_AGENTS;
  const allAgents = React.useMemo(() => [...userAgents, ...exampleAgents], [userAgents, exampleAgents]);
  const { userWorkspaces } = splitWorkspaces(workspaces);
  const exampleWorkspaces = EXAMPLE_WORKSPACES;
  const allWorkspaces = React.useMemo(() => [...userWorkspaces, ...exampleWorkspaces], [userWorkspaces, exampleWorkspaces]);

  const [selectedAgentId, setSelectedAgentId] = useState<string>(
    controlledAgentId || userAgents[0]?.id || ''
  );
  const activeAgent =
    allAgents.find((a) => a.id === selectedAgentId) ||
    userAgents[0];

  // Active sub-tab in builder: 'instructions' | 'tools' | 'knowledge' | 'memory' | 'evaluation'
  const [activeTab, setActiveTab] = useState<'instructions' | 'tools' | 'knowledge' | 'memory' | 'evaluation'>('instructions');
  const [showAdvancedSettings, setShowAdvancedSettings] = useState(false);

  // Form states bound to activeAgent
  const [agentName, setAgentName] = useState(activeAgent?.name || '');
  const [agentTagline, setAgentTagline] = useState(activeAgent?.tagline || '');
  const [agentModel, setAgentModel] = useState(activeAgent?.model || 'gemini-3.1-flash-lite');
  const [agentTemp, setAgentTemp] = useState(activeAgent?.temperature ?? 0.2);
  const [agentSystemPrompt, setAgentSystemPrompt] = useState(activeAgent?.systemPrompt || '');
  const [newInstruction, setNewInstruction] = useState('');
  const [instructionsList, setInstructionsList] = useState<string[]>(activeAgent?.instructions || []);

  // Evaluation Playground State
  const [testPrompt, setTestPrompt] = useState('Hi! A customer says they were charged twice by mistake. How should we reply?');
  const [copiedReply, setCopiedReply] = useState(false);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [dailyLimitReached, setDailyLimitReached] = useState(false);
  const [guestUsage, setGuestUsage] = useState(() => getGuestAiEvalUsage());
  const [evalResult, setEvalResult] = useState<{
    response: string;
    latencyMs: number;
    tokensUsed: number;
    toolsInvoked?: string[];
    citations?: KnowledgeCitation[];
    timestamp: string;
    model?: string;
    requestedModel?: string;
    fallbackUsed?: boolean;
    fallbackNote?: string;
  } | null>(null);
  const [evalError, setEvalError] = useState<FriendlyAiError | null>(null);

  React.useEffect(() => {
    setDailyLimitReached(false);
  }, [agentModel]);

  const keyStatus = resolveAiKeyStatus({
    serverHasGeminiKey,
    isGuestMode,
    dailyLimitReached
  });

  // Modals
  const [showDeleteConfirmModal, setShowDeleteConfirmModal] = useState(false);
  const [showAddKnowledgeModal, setShowAddKnowledgeModal] = useState(false);
  const [selectedKbDocId, setSelectedKbDocId] = useState<string>('');
  const [newKnowledgeTitle, setNewKnowledgeTitle] = useState('');
  const [newKnowledgeType, setNewKnowledgeType] = useState<'docs' | 'workspace' | 'url' | 'code'>('docs');

  const [saveToast, setSaveToast] = useState(false);

  // Repository Commit State
  const [showCommitAgentModal, setShowCommitAgentModal] = useState(false);
  const [commitBranch, setCommitBranch] = useState(activeWorkspace?.currentBranch || 'main');
  const [commitMessage, setCommitMessage] = useState('');
  const [isGeneratingAiCommit, setIsGeneratingAiCommit] = useState(false);
  const [commitSecretWarning, setCommitSecretWarning] = useState<string | null>(null);
  const [isCommitting, setIsCommitting] = useState(false);
  const [commitSuccessToast, setCommitSuccessToast] = useState<string | null>(null);

  // Generate AI Commit Message via Copilot for Agent
  const handleGenerateAiCommitMsg = async () => {
    if (!activeAgent) return;
    if (!keyStatus.effectiveUserKey && (isGuestMode || serverHasGeminiKey === false)) {
      setCommitMessage(`feat(agent): configure ${agentName || 'agent'} instructions and tools`);
      return;
    }
    setIsGeneratingAiCommit(true);
    try {
      const prompt = `Generate a concise, conventional git commit message (e.g. feat(agent): ... or fix(agent): ...) for this AI Agent configuration:
Agent name: "${agentName}"
Model: ${agentModel}
System Prompt excerpt: "${(agentSystemPrompt || '').slice(0, 150)}"
Instructions count: ${instructionsList.length}
Output ONLY the one-line commit message. No quotes, no markdown, no pleasantries.`;

      const res = await authedFetch('/api/copilot/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [{ role: 'user', text: prompt }],
          apiKey: keyStatus.effectiveUserKey,
          isGuestMode
        })
      });
      if (res.ok) {
        const data = await res.json();
        setCommitMessage(data.text.trim().replace(/^["']|["']$/g, ''));
      } else {
        setCommitMessage(`feat(agent): configure ${agentName || 'agent'} instructions and tools`);
      }
    } catch {
      setCommitMessage(`feat(agent): configure ${agentName || 'agent'} instructions and tools`);
    } finally {
      setIsGeneratingAiCommit(false);
    }
  };

  // Submit Commit Agent to Repository
  const handleExecuteCommitAgent = async () => {
    if (!activeAgent || !commitMessage.trim()) return;

    // Scan for secrets in agent system prompt & instructions
    const fullAgentContent = JSON.stringify(
      {
        name: agentName,
        model: agentModel,
        systemPrompt: agentSystemPrompt,
        instructions: instructionsList,
        tools: activeAgent.tools
      },
      null,
      2
    );

    const secretScan = scanContentForSecrets(fullAgentContent);
    if (secretScan.found && !commitSecretWarning) {
      setCommitSecretWarning(secretScan.message);
      return;
    }

    setIsCommitting(true);
    try {
      const updated: AIAgent = {
        ...activeAgent,
        name: agentName,
        tagline: agentTagline,
        model: agentModel,
        temperature: agentTemp,
        systemPrompt: agentSystemPrompt,
        instructions: instructionsList,
        status: activeAgent.status || 'configured',
        updatedAt: new Date().toISOString()
      };

      if (onCommitAgentToRepo) {
        await onCommitAgentToRepo(updated, commitMessage.trim(), commitBranch);
      } else {
        onSaveAgent(updated);
      }
      setCommitSuccessToast(`Saved snapshot of "${updated.name}" to your Autoship!`);
      setTimeout(() => setCommitSuccessToast(null), 3500);
      setShowCommitAgentModal(false);
      setCommitSecretWarning(null);
    } finally {
      setIsCommitting(false);
    }
  };

  // Sync state when selected agent changes
  const handleSelectAgent = (agent: AIAgent) => {
    setSelectedAgentId(agent.id);
    onSelectAgentId?.(agent.id);
    setAgentName(agent.name);
    setAgentTagline(agent.tagline);
    setAgentModel(agent.model || 'gemini-3.1-flash-lite');
    setAgentTemp(agent.temperature ?? 0.2);
    setAgentSystemPrompt(agent.systemPrompt);
    setInstructionsList(agent.instructions || []);
    setEvalResult(agent.lastEvaluationResult || null);
    setEvalError(null);
  };

  React.useEffect(() => {
    if (controlledAgentId && controlledAgentId !== selectedAgentId) {
      const found = allAgents.find((a) => a.id === controlledAgentId);
      if (found) {
        setSelectedAgentId(found.id);
        setAgentName(found.name);
        setAgentTagline(found.tagline);
        setAgentModel(found.model || 'gemini-3.1-flash-lite');
        setAgentTemp(found.temperature ?? 0.2);
        setAgentSystemPrompt(found.systemPrompt);
        setInstructionsList(found.instructions || []);
        setEvalResult(found.lastEvaluationResult || null);
        setEvalError(null);
      }
    }
  }, [controlledAgentId, allAgents, selectedAgentId]);

  const handleAddInstruction = () => {
    if (!newInstruction.trim()) return;
    setInstructionsList([...instructionsList, newInstruction.trim()]);
    setNewInstruction('');
  };

  const handleRemoveInstruction = (idx: number) => {
    setInstructionsList(instructionsList.filter((_, i) => i !== idx));
  };

  const handleToggleTool = (toolId: string) => {
    if (!activeAgent || isDemoAgent(activeAgent)) return;
    const tool = activeAgent.tools.find((t) => t.id === toolId);
    if (tool && tool.isConnected === false) {
      // Inform user that this tool is not configured
      return;
    }
    const updatedTools = activeAgent.tools.map((t) =>
      t.id === toolId ? { ...t, enabled: !t.enabled } : t
    );
    const updatedAgent: AIAgent = {
      ...activeAgent,
      tools: updatedTools,
      updatedAt: new Date().toISOString()
    };
    onSaveAgent(updatedAgent);
  };

  const handleSaveCurrentAgent = () => {
    if (!activeAgent || !agentName.trim()) return;
    if (isGuestMode && onRequireAuthForSave) {
      onRequireAuthForSave();
      return;
    }
    if (isDemoAgent(activeAgent)) {
      handleCopyExampleAgentToYourWork(activeAgent);
      return;
    }
    const updated: AIAgent = {
      ...activeAgent,
      name: agentName,
      tagline: agentTagline,
      model: agentModel,
      temperature: agentTemp,
      systemPrompt: agentSystemPrompt,
      instructions: instructionsList,
      status: activeAgent.status || 'configured',
      updatedAt: new Date().toISOString()
    };
    onSaveAgent(updated);
    setSaveToast(true);
    setTimeout(() => setSaveToast(false), 2500);
  };

  // Collect Knowledge Base chunks bound to active agent (plus active workspace repo docs if attached)
  const collectAgentKnowledgeChunks = (agent: AIAgent): KnowledgeChunk[] => {
    const sources = agent.knowledgeSources || [];
    const matchedDocIds = new Set<string>();
    const chunkList: KnowledgeChunk[] = [];

    for (const ks of sources) {
      if (ks.kbDocId) {
        matchedDocIds.add(ks.kbDocId);
      } else {
        const byTitle = knowledgeDocs.find(
          (d) =>
            d.title.toLowerCase().includes(ks.name.toLowerCase()) ||
            ks.name.toLowerCase().includes(d.title.toLowerCase())
        );
        if (byTitle) matchedDocIds.add(byTitle.id);
      }
    }

    // If no explicit doc matched, include active workspace repository runbooks automatically if present
    for (const docItem of knowledgeDocs) {
      if (
        matchedDocIds.has(docItem.id) ||
        (sources.length > 0 &&
          docItem.scope === 'repository' &&
          activeWorkspace?.id &&
          docItem.workspaceId === activeWorkspace.id)
      ) {
        chunkList.push(...(docItem.chunks || []));
      }
    }
    return chunkList;
  };

  // Real AI evaluation test runner (No fabricated responses)
  const handleRunEvaluation = async () => {
    if (!testPrompt.trim() || !activeAgent) return;
    setEvalResult(null);
    setEvalError(null);

    if (isGuestMode) {
      const currentGuest = getGuestAiEvalUsage();
      setGuestUsage(currentGuest);
      if (currentGuest.remaining <= 0) {
        setEvalError(getGuestLimitError());
        return;
      }
    }

    setIsEvaluating(true);

    try {
      const boundChunks = collectAgentKnowledgeChunks(activeAgent);
      const res = await authedFetch('/api/agents/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          agentId: activeAgent.id,
          model: agentModel,
          systemPrompt: agentSystemPrompt,
          instructions: instructionsList,
          userPrompt: testPrompt.trim(),
          knowledgeChunks: boundChunks,
          isGuestMode
        })
      });

      let data: any = {};
      try {
        data = await res.json();
      } catch {
        data = {};
      }

      if (res.ok && data.ok) {
        setDailyLimitReached(false);
        if (isGuestMode) {
          setGuestUsage(incrementGuestAiEvalUsage());
        }
        const result = {
          response: data.response,
          latencyMs: data.latencyMs,
          tokensUsed: data.tokensUsed,
          toolsInvoked: activeAgent.tools
            .filter((t) => t.enabled && t.isConnected !== false)
            .map((t) => t.name),
          citations: Array.isArray(data.citations) ? data.citations : [],
          timestamp: new Date().toLocaleTimeString(),
          model: data.model,
          requestedModel: data.requestedModel,
          fallbackUsed: Boolean(data.fallbackUsed),
          fallbackNote: data.fallbackNote
        };
        setEvalResult(result);

        // Update active agent to 'tested' status
        const updatedAgent: AIAgent = {
          ...activeAgent,
          name: agentName,
          tagline: agentTagline,
          model: agentModel,
          temperature: agentTemp,
          systemPrompt: agentSystemPrompt,
          instructions: instructionsList,
          status: activeAgent.status === 'deployed' ? 'deployed' : 'tested',
          lastTestedAt: new Date().toISOString(),
          lastEvaluationResult: result,
          evaluationsCount: (activeAgent.evaluationsCount || 0) + 1,
          updatedAt: new Date().toISOString()
        };
        if (!isDemoAgent(activeAgent)) {
          onSaveAgent(updatedAgent);
        }
      } else {
        if (data?.errorCode === 'DAILY_LIMIT_REACHED' || res.status === 429) {
          setDailyLimitReached(true);
        }
        setEvalError(
          formatFriendlyAiError(data?.error, data?.errorCode, {
            isGuestMode,
            hasLockedVaultKey: hasLockedVaultGeminiKey
          })
        );
      }
    } catch (err: any) {
      setEvalError(
        formatFriendlyAiError(err?.message || 'network', undefined, {
          isGuestMode,
          hasLockedVaultKey: hasLockedVaultGeminiKey
        })
      );
    } finally {
      setIsEvaluating(false);
    }
  };

  const handleCreateNewAgent = () => {
    const newAg: AIAgent = {
      id: `agent_${Date.now()}`,
      workspaceId: activeWorkspace && !isDemoWorkspace(activeWorkspace) ? activeWorkspace.id : 'personal',
      name: 'My New Assistant',
      tagline: 'Helps answer questions and organize everyday tasks',
      description: 'Reads messages, checks your saved help guides, and writes clear replies.',
      avatar: 'Bot',
      status: 'configured',
      model: 'gemini-3.1-flash-lite',
      temperature: 0.3,
      systemPrompt: 'You are a friendly, reliable assistant. Give clear, helpful answers in plain language and follow the rules below.',
      instructions: [
        'Read the message carefully and identify what the user needs.',
        'Keep answers concise, polite, and easy to follow.',
        'Check any attached help guides before answering.'
      ],
      tools: [
        {
          id: 'tool_wh',
          name: 'Incoming Messages Trigger',
          type: 'webhook',
          description: 'Automatically runs when a new message or form arrives.',
          enabled: true,
          isConnected: true,
          status: 'connected'
        },
        {
          id: 'tool_n8n',
          name: 'Run Linked Workflow',
          type: 'n8n_flow',
          description: 'Trigger a multi-step automation inside your Autoship.',
          enabled: true,
          isConnected: true,
          status: 'connected'
        },
        {
          id: 'tool_jira',
          name: 'Jira Cloud Issue Creator',
          type: 'api_tool',
          description: 'Create and update incident tickets in Jira Cloud.',
          enabled: false,
          isConnected: false,
          status: 'not_configured'
        },
        {
          id: 'tool_salesforce',
          name: 'Salesforce CRM Lead Sync',
          type: 'api_tool',
          description: 'Synchronize enriched lead records with Salesforce.',
          enabled: false,
          isConnected: false,
          status: 'not_configured'
        }
      ],
      knowledgeSources: [
        {
          id: 'ks_01',
          name: 'Arvify Workflow Architecture Spec',
          type: 'docs',
          size: '42 KB'
        }
      ],
      memoryConfig: {
        enabled: true,
        windowSize: 10,
        memoryType: 'buffer'
      },
      evaluationsCount: 0,
      isDemo: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    onSaveAgent(newAg);
    handleSelectAgent(newAg);
  };

  const handleCopyExampleAgentToYourWork = (agent: AIAgent) => {
    const copied: AIAgent = {
      ...agent,
      id: `agent_${Date.now()}`,
      name: `${agent.name} (Copy)`,
      status: 'configured',
      isDemo: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    onSaveAgent(copied);
    handleSelectAgent(copied);
  };

  const handleDeleteCurrentAgent = () => {
    if (!activeAgent || isDemoAgent(activeAgent)) return;
    if (onDeleteAgent) {
      onDeleteAgent(activeAgent.id);
    }
    setShowDeleteConfirmModal(false);
    const remaining = userAgents.filter((a) => a.id !== activeAgent.id);
    if (remaining.length > 0) {
      handleSelectAgent(remaining[0]);
    } else {
      setSelectedAgentId('');
      setAgentName('');
      setAgentTagline('');
      setAgentSystemPrompt('');
      setInstructionsList([]);
      setEvalResult(null);
      setEvalError(null);
    }
  };

  const handleAddKnowledgeSource = () => {
    if (!activeAgent || isDemoAgent(activeAgent)) return;
    const pickedKb = knowledgeDocs.find((d) => d.id === selectedKbDocId);
    if (!pickedKb && !newKnowledgeTitle.trim()) return;

    const newKs = pickedKb
      ? {
          id: `ks_${Date.now()}`,
          name: pickedKb.title,
          type: (pickedKb.scope === 'repository' ? 'workspace' : 'docs') as 'docs' | 'workspace',
          size: `${(pickedKb.chunks || []).length} chunks`,
          kbDocId: pickedKb.id,
          scope: pickedKb.scope,
          ...(pickedKb.workspaceId ? { workspaceId: pickedKb.workspaceId } : {})
        }
      : {
          id: `ks_${Date.now()}`,
          name: newKnowledgeTitle.trim(),
          type: newKnowledgeType,
          size: 'Manual ref'
        };

    const updatedAgent: AIAgent = {
      ...activeAgent,
      knowledgeSources: [...(activeAgent.knowledgeSources || []), newKs],
      updatedAt: new Date().toISOString()
    };
    onSaveAgent(updatedAgent);
    setSelectedKbDocId('');
    setNewKnowledgeTitle('');
    setShowAddKnowledgeModal(false);
  };

  const handleRemoveKnowledgeSource = (ksId: string) => {
    if (!activeAgent || isDemoAgent(activeAgent)) return;
    const updatedAgent: AIAgent = {
      ...activeAgent,
      knowledgeSources: (activeAgent.knowledgeSources || []).filter((k) => k.id !== ksId),
      updatedAt: new Date().toISOString()
    };
    onSaveAgent(updatedAgent);
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'deployed':
        return (
          <span className="flex items-center gap-1 text-[10px] font-mono text-[#3d523c] dark:text-[#7da575] font-semibold">
            <span className="w-1.5 h-1.5 rounded-full bg-[#3d523c] dark:bg-[#7da575]" />
            <span>Deployed</span>
          </span>
        );
      case 'tested':
        return (
          <span className="flex items-center gap-1 text-[10px] font-mono text-[#7a1c30] dark:text-[#f092a8] font-semibold">
            <span className="w-1.5 h-1.5 rounded-full bg-[#7a1c30] dark:bg-[#f092a8]" />
            <span>Tested</span>
          </span>
        );
      case 'configured':
      default:
        return (
          <span className="flex items-center gap-1 text-[10px] font-mono text-[#7d8778] font-medium">
            <span className="w-1.5 h-1.5 rounded-full bg-[#a39686]" />
            <span>Configured</span>
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Commit Success Toast */}
      {commitSuccessToast && (
        <div className="flex items-center gap-2 p-3 bg-[#eef8f5] dark:bg-[#162923] border border-[#b4ded2] dark:border-[#2a5c4d] text-[#1f7a67] dark:text-[#68d3b8] text-xs font-medium rounded-xl shadow-warm-sm arvify-section-enter">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{commitSuccessToast}</span>
        </div>
      )}

      {/* Project Status Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-white/90 dark:bg-[#182018] border border-[#e5ddd1] dark:border-[#2c3a2b] rounded-xl text-xs shadow-warm-sm">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5 text-[#3d523c] dark:text-[#7da575] font-semibold">
            <FolderGit2 className="w-4 h-4" />
            <span>Autoship:</span>
          </div>

          {allWorkspaces.length > 0 ? (
            <select
              value={activeWorkspace?.id || ''}
              onChange={(e) => {
                const found = allWorkspaces.find((w) => w.id === e.target.value);
                if (found && onSelectWorkspace) onSelectWorkspace(found);
              }}
              className="bg-[#faf7f2] dark:bg-[#202c1f] text-[#191c18] dark:text-[#f0f5ef] font-semibold text-xs px-2.5 py-1 rounded-lg border border-[#ded5c7] dark:border-[#374934] focus:outline-none focus:border-[#7da575]"
            >
              {!activeWorkspace && (
                <option value="" disabled>
                  -- Optional autoship --
                </option>
              )}
              {userWorkspaces.length > 0 && (
                <optgroup label="Your Work">
                  {userWorkspaces.map((ws) => (
                    <option key={ws.id} value={ws.id}>
                      {ws.name}
                    </option>
                  ))}
                </optgroup>
              )}
              {exampleWorkspaces.length > 0 && (
                <optgroup label="Examples">
                  {exampleWorkspaces.map((ws) => (
                    <option key={ws.id} value={ws.id}>
                      {ws.name} (Example)
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          ) : (
            <span className="text-[#191c18] dark:text-[#f0f5ef] font-semibold">{activeWorkspace?.name || 'Personal Workspace'}</span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!activeAgent && (
            <span className="text-[11px] text-[#6d7768] dark:text-[#8fa08d]">
              Create or select an assistant first
            </span>
          )}
          {activeAgent && !agentName.trim() && (
            <span className="text-[11px] font-medium text-[#852137] dark:text-[#f092a8]">
              Name your assistant first
            </span>
          )}
          <button
            disabled={!activeAgent || !agentName.trim()}
            onClick={() => {
              if (isGuestMode && onRequireAuthForSave) {
                onRequireAuthForSave();
                return;
              }
              setCommitMessage(`Updated ${agentName || 'assistant'} instructions and tools`);
              setCommitBranch(activeWorkspace?.currentBranch || 'main');
              setShowCommitAgentModal(true);
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-[#f4f0e8] hover:bg-[#eae3d6] disabled:opacity-45 disabled:cursor-not-allowed disabled:saturate-50 dark:bg-[#202c1f] dark:hover:bg-[#283827] text-[#3d523c] dark:text-[#7da575] border border-[#ded5c7] dark:border-[#2f402c] font-semibold text-xs rounded-lg transition-all whitespace-nowrap shrink-0"
            title={
              !activeAgent
                ? 'Create an assistant first'
                : !agentName.trim()
                ? 'Name your assistant first'
                : 'Save a backup snapshot of this assistant to your Autoship'
            }
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Save Snapshot</span>
          </button>
        </div>
      </div>

      {/* Top Banner */}
      <div
        data-tour="agent-builder-main"
        className="bg-gradient-to-br from-white via-white to-[#f9f4eb] dark:from-[#182018] dark:via-[#182018] dark:to-[#1f291e] border border-[#dfd6c8] dark:border-[#2c3a2b] rounded-2xl p-6 shadow-warm-md"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="p-2.5 rounded-xl bg-[#3d523c] text-white shadow-olive-cta">
              <Bot className="w-5 h-5" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold text-[#191c18] dark:text-[#f0f5ef] tracking-tight">
                  Assistant Builder
                </h1>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-lg bg-[#fdf6ec] text-[#9b5514] border border-[#edd5b4] dark:bg-[#2b2012] dark:text-[#eab05c] dark:border-[#523b1c] font-semibold">
                  Smart Helper
                </span>
              </div>
              <p className="text-xs text-[#50584b] dark:text-[#a3b2a0] mt-0.5">
                Build reusable AI helpers you can plug into any workflow AI Step—give them rules, tools, and guides, then test replies in the box on the right.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={handleCreateNewAgent}
              title="Create a new AI assistant (Ctrl/Cmd + Alt + A or C then A)"
              className="px-3.5 py-2 bg-[#852137] hover:bg-[#6f192c] text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-all shadow-burgundy-cta whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>New Assistant</span>
              <kbd className="hidden xl:inline-block text-[10px] font-mono px-1.5 py-0.2 rounded bg-white/15 text-white/90">
                ⌥A
              </kbd>
            </button>
            <button
              disabled={!activeAgent || !agentName.trim()}
              onClick={handleSaveCurrentAgent}
              title={
                !activeAgent
                  ? 'Create an assistant first'
                  : !agentName.trim()
                  ? 'Name your assistant first'
                  : 'Save assistant changes'
              }
              className={`px-3.5 py-2 text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 border disabled:opacity-45 disabled:cursor-not-allowed disabled:saturate-50 ${
                saveToast
                  ? 'bg-[#eef8f5] dark:bg-[#142b25] text-[#1f7a67] dark:text-[#5cc9b0] border-[#bfe2d8] dark:border-[#245246]'
                  : 'bg-[#f4f0e8] hover:bg-[#eae3d6] dark:bg-[#202c1f] dark:hover:bg-[#283827] text-[#3d523c] dark:text-[#7da575] border-[#ded5c7] dark:border-[#2f402c]'
              }`}
            >
              {saveToast ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />}
              <span>{saveToast ? 'Saved' : activeAgent && isDemoAgent(activeAgent) ? 'Copy to Save' : 'Save Assistant'}</span>
            </button>
          </div>
        </div>

        {/* Beginner 3-Step Quick Guide */}
        <div className="mt-4 pt-4 border-t border-[#ece4da] dark:border-[#243023] grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[11px]">
          <div className="flex items-center gap-2.5 p-2.5 rounded-xl bg-[#faf7f2] dark:bg-[#141b14] border border-[#eadecf] dark:border-[#243023]">
            <span className="w-5 h-5 rounded-full bg-[#3d523c] text-white font-bold flex items-center justify-center shrink-0 text-[10px]">1</span>
            <span className="text-[#323c30] dark:text-[#cdd7cb]"><strong className="text-[#191c18] dark:text-[#f0f5ef]">Pick or name</strong> an assistant below.</span>
          </div>
          <div className="flex items-center gap-2.5 p-2.5 rounded-xl bg-[#faf7f2] dark:bg-[#141b14] border border-[#eadecf] dark:border-[#243023]">
            <span className="w-5 h-5 rounded-full bg-[#3d523c] text-white font-bold flex items-center justify-center shrink-0 text-[10px]">2</span>
            <span className="text-[#323c30] dark:text-[#cdd7cb]"><strong className="text-[#191c18] dark:text-[#f0f5ef]">Describe its job</strong> in plain English rules.</span>
          </div>
          <div className="flex items-center gap-2.5 p-2.5 rounded-xl bg-[#faf7f2] dark:bg-[#141b14] border border-[#eadecf] dark:border-[#243023]">
            <span className="w-5 h-5 rounded-full bg-[#852137] text-white font-bold flex items-center justify-center shrink-0 text-[10px]">3</span>
            <span className="text-[#323c30] dark:text-[#cdd7cb]"><strong className="text-[#191c18] dark:text-[#f0f5ef]">Type a test message</strong> on the right &amp; click Test.</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Agent Selector List (Your Work vs Examples) (3 cols) */}
        <div className="lg:col-span-3 space-y-4">
          {/* Section 1: Your Work */}
          <div className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold text-[#3d523c] dark:text-[#86b37e]">Your Work</span>
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-[#eaf1e9] dark:bg-[#202c1f] text-[#3d523c] dark:text-[#86b37e] tabular-nums">
                  {userAgents.length}
                </span>
              </div>
            </div>

            {userAgents.length === 0 ? (
              <div className="p-4 rounded-2xl bg-[#fbf9f6] dark:bg-[#141b14] border-2 border-dashed border-[#d8cec0] dark:border-[#2e3c2d] text-center space-y-2.5">
                <p className="text-[11px] font-medium text-[#50584b] dark:text-[#a3b2a0]">
                  You have no AI assistants yet. Create your first one.
                </p>
                <button
                  type="button"
                  onClick={handleCreateNewAgent}
                  className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#852137] hover:bg-[#6f192c] text-white text-[11px] font-semibold rounded-xl shadow-burgundy-cta transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Assistant</span>
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                {userAgents.map((ag) => {
                  const isSelected = ag.id === activeAgent?.id;
                  const isNew = unopenedAgentSet.has(ag.id);
                    return (
                      <div
                        key={ag.id}
                        onClick={() => handleSelectAgent(ag)}
                        className={`p-3.5 rounded-2xl border cursor-pointer ${
                          isSelected
                            ? 'bg-white dark:bg-[#202b1f] border-[#852137]/70 dark:border-[#f092a8]/60 border-l-4 border-l-[#852137] dark:border-l-[#f092a8] ring-1 ring-[#852137]/15 shadow-warm-md'
                            : isNew
                            ? 'bg-[#fdf8eb] dark:bg-[#232116] border-2 border-[#b4691e]/75 shadow-warm-sm'
                            : 'bg-white/90 dark:bg-[#141b14] border-[#ded5c7] dark:border-[#243023] hover:border-[#3d523c]/50 shadow-warm-sm arvify-card-interactive'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-1.5 mb-1">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <h3 className="text-xs font-bold text-[#191c18] dark:text-[#f0f5ef] truncate">
                              {ag.name}
                            </h3>
                            {isNew && (
                              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-[#852137] text-white shrink-0">
                                New
                              </span>
                            )}
                          </div>
                          {getStatusBadge(ag.status)}
                        </div>
                        <p className="text-[11px] text-[#50584b] dark:text-[#a3b2a0] line-clamp-1">
                          {ag.tagline}
                        </p>
                        <div className="flex items-center gap-2 mt-2 text-[10px] text-[#50584b] dark:text-[#8fa18c] tabular-nums">
                          <span className="truncate">{getModelDisplayName(ag.model)}</span>
                          <span aria-hidden="true">·</span>
                          <span className="shrink-0">{ag.tools?.filter((t) => t.enabled).length || 0} tools</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Section 2: Examples (Collapsible) */}
            {exampleAgents.length > 0 && (
              <div className="pt-3 border-t border-[#ece4da] dark:border-[#243023] space-y-2">
                <div className="flex items-center justify-between px-1">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#677264] dark:text-[#8fa08d]">
                    Examples ({exampleAgents.length})
                  </span>
                  <button
                    type="button"
                    onClick={handleToggleExamples}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#677264] dark:text-[#8fa08d] hover:text-[#191c18] dark:hover:text-[#f0f5ef]"
                  >
                    {isExamplesHidden ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                    <span>{isExamplesHidden ? 'Show' : 'Hide'}</span>
                  </button>
                </div>

                {!isExamplesHidden && (
                  <div className="space-y-2">
                    {exampleAgents.map((ag) => {
                      const isSelected = ag.id === activeAgent?.id;
                      return (
                        <div
                          key={ag.id}
                          onClick={() => handleSelectAgent(ag)}
                          className={`p-3 rounded-2xl border cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-[#f4f0e8] dark:bg-[#1d261c] border-[#852137]/50 ring-1 ring-[#852137]/15'
                              : 'bg-[#fbf9f5] dark:bg-[#141b14]/80 border-[#e5ddd1] dark:border-[#232e22] hover:border-[#b9c5b4] opacity-90'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1.5 mb-1">
                            <h3 className="text-xs font-semibold text-[#323c30] dark:text-[#d1dbd0] truncate">
                              {ag.name}
                            </h3>
                            <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded bg-[#efeae0] dark:bg-[#222b22] text-[#677264] dark:text-[#96a694] border border-[#ded5c7] dark:border-[#2d3a2c] shrink-0">
                              Example
                            </span>
                          </div>
                          <p className="text-[11px] text-[#677264] dark:text-[#8fa08d] line-clamp-1">
                            {ag.tagline}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {!activeAgent ? (
            <div className="lg:col-span-9 bg-white dark:bg-[#182018] border border-dashed border-[#d7ccb8] dark:border-[#2e3c2d] rounded-2xl p-8 text-center flex flex-col items-center justify-center space-y-4 shadow-warm-sm min-h-[380px]">
              <div className="w-12 h-12 rounded-2xl bg-[#fbf3f5] dark:bg-[#351821] text-[#852137] dark:text-[#f092a8] flex items-center justify-center">
                <Bot className="w-6 h-6" />
              </div>
              <div className="space-y-1 max-w-md">
                <h3 className="text-base font-bold text-[#191c18] dark:text-[#f0f5ef]">
                  You have no AI assistants yet. Create your first one.
                </h3>
                <p className="text-xs text-[#50584b] dark:text-[#a3b2a0] leading-relaxed">
                  Create a custom assistant for your own tasks, or click any starter example on the left to test it and copy it into Your Work.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={handleCreateNewAgent}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#852137] hover:bg-[#6f192c] text-white text-xs font-bold rounded-xl shadow-burgundy-cta transition-all"
                >
                  <Plus className="w-4 h-4" />
                  <span>New Assistant</span>
                </button>
                {exampleAgents[0] && (
                  <button
                    type="button"
                    onClick={() => handleSelectAgent(exampleAgents[0])}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#f4f0e8] hover:bg-[#eae3d6] dark:bg-[#202c1f] text-[#3d523c] dark:text-[#86b37e] text-xs font-semibold rounded-xl border border-[#ded5c7] dark:border-[#2f402c] transition-all"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>Try Example: {exampleAgents[0].name}</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
          <>
          {/* Center Column: Agent Architecture & Rules Form (5 cols) */}
          <div className="lg:col-span-5 space-y-6">
            {isDemoAgent(activeAgent) && (
              <div className="flex flex-wrap items-center justify-between gap-2.5 px-4 py-2.5 rounded-xl bg-[#fbf8f2] dark:bg-[#171e17] border border-[#e2d8c7] dark:border-[#2c3a2b] text-xs shadow-warm-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#efeae0] dark:bg-[#222b22] text-[#677264] dark:text-[#96a694] border border-[#ded5c7] dark:border-[#2d3a2c] shrink-0">
                    Example
                  </span>
                  <span className="text-[#4a5447] dark:text-[#b2c0ae]">
                    Previewing a starter assistant. Copy it to Your Work to customize as your own.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopyExampleAgentToYourWork(activeAgent)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#3d523c] hover:bg-[#324331] text-white text-[11px] font-semibold rounded-lg shadow-olive-cta transition-colors whitespace-nowrap shrink-0"
                >
                  <Copy className="w-3 h-3" />
                  <span>Copy to Your Work</span>
                </button>
              </div>
            )}

            <div className="bg-white dark:bg-[#182018] border border-[#ded5c7] dark:border-[#2c3a2b] rounded-2xl p-6 shadow-warm-md space-y-5">
              <div className="flex items-center justify-between pb-3 border-b border-[#ece4da] dark:border-[#243023]">
                <div className="flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-[#3d523c] dark:text-[#7da575]" />
                  <h2 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef]">
                    Assistant Details
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  {getStatusBadge(activeAgent.status)}
                  {!isDemoAgent(activeAgent) && (
                    <button
                      onClick={() => setShowDeleteConfirmModal(true)}
                      className="p-1.5 text-[#50584b] hover:text-[#852137] hover:bg-[#fbf3f5] dark:hover:bg-[#2a171c] rounded-lg transition-colors"
                      title="Delete Assistant"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-[#5e6659] dark:text-[#9aa897] block mb-1">
                    Assistant Name
                  </label>
                  <input
                    type="text"
                    value={agentName}
                    onChange={(e) => setAgentName(e.target.value)}
                    placeholder="e.g. Support Reply Helper"
                    className="w-full px-3 py-2 bg-[#fcfaf7] dark:bg-[#1f291e] border border-[#dcd4c8] dark:border-[#2d3a2c] text-xs text-[#1c221b] dark:text-[#f0f5ef] rounded-xl focus:outline-none focus:border-[#3d523c]"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-[#5e6659] dark:text-[#9aa897] block mb-1">
                    What It Does (Short Summary)
                  </label>
                  <input
                    type="text"
                    value={agentTagline}
                    onChange={(e) => setAgentTagline(e.target.value)}
                    placeholder="e.g. Replies to customer questions warmly"
                    className="w-full px-3 py-2 bg-[#fcfaf7] dark:bg-[#1f291e] border border-[#dcd4c8] dark:border-[#2d3a2c] text-xs text-[#1c221b] dark:text-[#f0f5ef] rounded-xl focus:outline-none focus:border-[#3d523c]"
                  />
                </div>
              </div>

              {/* Collapsible Advanced AI Settings */}
              <div className="rounded-xl bg-[#faf7f2] dark:bg-[#141b14] border border-[#eadecf] dark:border-[#243023] px-3.5 py-2.5">
                <button
                  type="button"
                  onClick={() => setShowAdvancedSettings((prev) => !prev)}
                  className="w-full flex items-center justify-between text-xs font-semibold text-[#50584b] dark:text-[#a3b2a0] hover:text-[#191c18] dark:hover:text-[#f0f5ef] transition-colors"
                >
                  <span className="flex items-center gap-1.5">
                    <Settings className="w-3.5 h-3.5 text-[#3d523c] dark:text-[#7da575]" />
                    <span>Advanced AI Settings</span>
                    <span className="text-[10px] font-normal text-[#7d8778]">
                      ({getModelDisplayName(agentModel)})
                    </span>
                  </span>
                  <span className="text-[11px] text-[#3d523c] dark:text-[#7da575]">
                    {showAdvancedSettings ? 'Hide' : 'Customize'}
                  </span>
                </button>

                {showAdvancedSettings && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 mt-2.5 border-t border-[#e7dfd5] dark:border-[#243023]">
                    <div>
                      <label className="text-xs font-semibold text-[#5e6659] dark:text-[#9aa897] block mb-1">
                        AI Brain (Model)
                      </label>
                      <select
                        value={agentModel}
                        onChange={(e) => setAgentModel(e.target.value)}
                        className="w-full px-3 py-2 bg-white dark:bg-[#1f291e] border border-[#dcd4c8] dark:border-[#2d3a2c] text-xs text-[#1c221b] dark:text-[#f0f5ef] rounded-xl focus:outline-none focus:border-[#3d523c]"
                      >
                        <option value="auto">Smart Auto (Recommended · High Free Limit)</option>
                        <option value="gemini-3.1-flash-lite">Gemini 3.1 Flash-Lite (Fast · ~500 free runs/day)</option>
                        <option value="gemini-4-hydrogen">Gemini 4 Hydrogen (Smart · Lower free limit)</option>
                        <option value="gemini-4-argon">Gemini 4 Argon (Deep Reasoning)</option>
                      </select>
                    </div>

                    <div>
                      <div className="flex items-center justify-between text-xs font-semibold text-[#5e6659] dark:text-[#9aa897] mb-1">
                        <span>Reply Style (0 = Exact, 1 = Creative)</span>
                        <span className="font-mono text-[#3d523c] dark:text-[#7da575]">{agentTemp}</span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="1"
                        step="0.05"
                        value={agentTemp}
                        onChange={(e) => setAgentTemp(parseFloat(e.target.value))}
                        className="w-full accent-[#3d523c]"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Sub-Tabs */}
              <div className="pt-2 border-t border-[#ece4da] dark:border-[#243023]">
                <div className="flex items-center gap-1.5 border-b border-[#ece4da] dark:border-[#243023] pb-2 overflow-x-auto text-xs">
                  {[
                    { id: 'instructions', label: 'Instructions', icon: Bot },
                    { id: 'tools', label: 'Tools', icon: Wrench },
                    { id: 'knowledge', label: 'Help Docs', icon: BookOpen },
                    { id: 'memory', label: 'Memory', icon: Database }
                  ].map((tab) => {
                    const Icon = tab.icon;
                    return (
                      <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id as any)}
                        className={`flex items-center gap-1 px-3 py-1.5 rounded-xl font-medium transition-colors shrink-0 ${
                          activeTab === tab.id
                            ? 'bg-[#3d523c] text-white'
                            : 'text-[#5e6659] dark:text-[#9aa897] hover:bg-[#ece6dc] dark:hover:bg-[#253224]'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Sub-Tab 1: Prompt & Rules */}
                {activeTab === 'instructions' && (
                  <div className="pt-4 space-y-4">
                    <div>
                      <label className="text-xs font-semibold text-[#3d523c] dark:text-[#7da575] block mb-1">
                        How Should This Assistant Behave?
                      </label>
                      <textarea
                        rows={4}
                        value={agentSystemPrompt}
                        onChange={(e) => setAgentSystemPrompt(e.target.value)}
                        placeholder="Example: You are a friendly customer helper. Keep replies short, polite, and easy to understand."
                        className="w-full p-3 bg-[#fcfaf7] dark:bg-[#1f291e] border border-[#dcd4c8] dark:border-[#2d3a2c] text-xs text-[#1c221b] dark:text-[#f0f5ef] rounded-xl focus:outline-none focus:border-[#3d523c] leading-relaxed"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-[#3d523c] dark:text-[#7da575] block mb-2">
                        Step-by-Step Rules ({instructionsList.length})
                      </label>
                      <div className="space-y-2 mb-3">
                        {instructionsList.map((inst, idx) => (
                          <div
                            key={idx}
                            className="flex items-center justify-between p-2.5 rounded-xl bg-[#faf7f2] dark:bg-[#1a221a] border border-[#eadecf] dark:border-[#222d21] text-xs"
                          >
                            <span className="flex items-center gap-2">
                              <span className="w-5 h-5 rounded-full bg-[#3d523c]/10 text-[#3d523c] dark:text-[#7da575] flex items-center justify-center font-bold text-[10px]">
                                {idx + 1}
                              </span>
                              <span className="text-[#1c221b] dark:text-[#f0f5ef]">{inst}</span>
                            </span>
                            <button
                              onClick={() => handleRemoveInstruction(idx)}
                              className="text-[#7d8778] hover:text-[#7a1c30] p-1"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>

                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={newInstruction}
                          onChange={(e) => setNewInstruction(e.target.value)}
                          onKeyDown={(e) => e.key === 'Enter' && handleAddInstruction()}
                          placeholder="Add a new rule..."
                          className="flex-1 px-3 py-2 bg-[#fcfaf7] dark:bg-[#1f291e] border border-[#dcd4c8] dark:border-[#2d3a2c] text-xs text-[#1c221b] dark:text-[#f0f5ef] rounded-xl focus:outline-none focus:border-[#3d523c]"
                        />
                        <button
                          onClick={handleAddInstruction}
                          className="px-3.5 py-2 bg-[#3d523c] hover:bg-[#324331] text-white text-xs font-semibold rounded-xl flex items-center gap-1 shrink-0"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Sub-Tab 2: Tools (Clearly distinguishing Connected vs Unconfigured) */}
                {activeTab === 'tools' && (
                  <div className="pt-4 space-y-3">
                    <div className="flex items-center justify-between text-xs text-[#5e6659] dark:text-[#9aa897]">
                      <span>Choose which tools this assistant can use:</span>
                      <span className="text-[11px] text-[#7d8778]">
                        Only connected tools will run
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {activeAgent.tools.map((tool) => {
                        const isConnected = tool.isConnected !== false;
                        return (
                          <div
                            key={tool.id}
                            onClick={() => handleToggleTool(tool.id)}
                            className={`p-3.5 rounded-xl border transition-all ${
                              !isConnected
                                ? 'bg-[#faf7f2]/40 dark:bg-[#141b14]/40 border-[#eadecf] dark:border-[#222d21] opacity-75 cursor-not-allowed'
                                : tool.enabled
                                ? 'bg-white dark:bg-[#1e271d] border-[#3d523c] dark:border-[#5b8753] ring-1 ring-[#3d523c]/20 shadow-xs cursor-pointer'
                                : 'bg-[#faf7f2]/60 dark:bg-[#141b14] border-[#eadecf] dark:border-[#222d21] cursor-pointer'
                            }`}
                          >
                            <div className="flex items-center justify-between mb-1">
                              <span className="text-xs font-bold text-[#1c221b] dark:text-[#f0f5ef]">
                                {tool.name}
                              </span>
                              {isConnected ? (
                                <span
                                  className={`text-[9px] font-mono px-1.5 py-0.5 rounded ${
                                    tool.enabled
                                      ? 'bg-[#eaf1e9] text-[#3d523c] dark:bg-[#202c1f] dark:text-[#7da575]'
                                      : 'bg-[#f4f0e8] text-[#7d8778]'
                                  }`}
                                >
                                  {tool.enabled ? 'Active' : 'Disabled'}
                                </span>
                              ) : (
                                <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-[#fdf2f4] text-[#7a1c30] dark:bg-[#2d181e] dark:text-[#f092a8]">
                                  Not Configured
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-[#5e6659] dark:text-[#9aa897] leading-relaxed">
                              {tool.description}
                            </p>
                            {!isConnected && (
                              <div className="mt-2 text-[10px] text-[#7a1c30] dark:text-[#f092a8] flex items-center gap-1">
                                <AlertCircle className="w-3 h-3" />
                                <span>Set up this app in Connected Apps first</span>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Sub-Tab 3: Knowledge Sources */}
                {activeTab === 'knowledge' && (
                  <div className="pt-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs text-[#5e6659] dark:text-[#9aa897]">
                        Helpful guides and docs this assistant can read from:
                      </p>
                      <button
                        type="button"
                        onClick={() => setShowAddKnowledgeModal(true)}
                        className="px-2.5 py-1 bg-[#3d523c] text-white text-xs font-semibold rounded-lg flex items-center gap-1 whitespace-nowrap shrink-0"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Add Guide</span>
                      </button>
                    </div>

                    <div className="space-y-2">
                      {activeAgent.knowledgeSources?.map((ks) => (
                        <div
                          key={ks.id}
                          className="flex items-center justify-between p-3 rounded-xl bg-[#faf7f2] dark:bg-[#1a221a] border border-[#eadecf] dark:border-[#222d21] text-xs gap-2"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <BookOpen className="w-4 h-4 text-[#3d523c] dark:text-[#7da575] shrink-0" />
                            <span className="font-semibold text-[#1c221b] dark:text-[#f0f5ef] truncate">
                              {ks.name}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 text-[11px] font-mono tabular-nums text-[#6d7768] dark:text-[#9aa897] shrink-0">
                            <span className="px-1.5 py-0.5 rounded bg-[#f2ede4] dark:bg-[#243023]">
                              {ks.scope || ks.type}
                            </span>
                            <span>{ks.size}</span>
                            <button
                              type="button"
                              onClick={() => handleRemoveKnowledgeSource(ks.id)}
                              className="p-1 text-[#7a1c30] hover:bg-[#fdf2f4] dark:hover:bg-[#2d181e] rounded"
                              title="Detach source"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Sub-Tab 4: Memory Configuration */}
                {activeTab === 'memory' && (
                  <div className="pt-4 space-y-3">
                    <p className="text-xs text-[#5e6659] dark:text-[#9aa897]">
                      Controls how much of the conversation this assistant remembers.
                    </p>
                    <div className="p-4 rounded-xl bg-[#faf7f2] dark:bg-[#1a221a] border border-[#eadecf] dark:border-[#222d21] space-y-3 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[#1c221b] dark:text-[#f0f5ef]">
                          Conversation Memory
                        </span>
                        <span className="text-[#3d523c] dark:text-[#7da575] font-bold">On</span>
                      </div>
                      <div className="flex items-center justify-between text-[#5e6659] dark:text-[#9aa897]">
                        <span>Messages Remembered:</span>
                        <span className="font-semibold text-[#1c221b] dark:text-[#f0f5ef]">
                          Last {activeAgent.memoryConfig.windowSize} messages
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[#5e6659] dark:text-[#9aa897]">
                        <span>How It Remembers:</span>
                        <span className="font-semibold text-[#1c221b] dark:text-[#f0f5ef]">
                          {activeAgent.memoryConfig.memoryType === 'summary'
                            ? 'Keeps a running summary'
                            : 'Keeps recent messages verbatim'}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right Column: Guided Evaluation Test Runner (4 cols) */}
          <div className="lg:col-span-4 space-y-6">
            <div className="bg-white dark:bg-[#182018] border border-[#ded5c7] dark:border-[#2c3a2b] rounded-2xl p-5 shadow-warm-md space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#ece4da] dark:border-[#243023]">
                <div className="flex items-center gap-2">
                  <Play className="w-4 h-4 text-[#852137] dark:text-[#f092a8]" />
                  <h3 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef]">
                    Test Your Assistant
                  </h3>
                </div>
                <span
                  className={`inline-flex items-center gap-1.5 text-[10px] font-semibold px-2 py-0.5 rounded-md border ${
                    keyStatus.badgeState === 'ready'
                      ? 'bg-[#eaf4ec] text-[#285e36] border-[#b7dcc0] dark:bg-[#172b1c] dark:text-[#78c68c] dark:border-[#2b5234]'
                      : 'bg-[#fdf4e7] text-[#9b5514] border-[#edd0a3] dark:bg-[#2b2012] dark:text-[#eab05c] dark:border-[#523b1c]'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      keyStatus.badgeState === 'ready' ? 'bg-[#285e36] dark:bg-[#78c68c]' : 'bg-[#c9731b] dark:bg-[#eab05c]'
                    }`}
                  />
                  <span>{keyStatus.badgeLabel}</span>
                </span>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px] text-[#50584b] dark:text-[#a3b2a0]">
                  <span>Built-in Arvify AI · Ready to run</span>
                </div>
                {isGuestMode && (
                  <div className="flex items-center justify-between text-[10px] text-[#6d7768] dark:text-[#8fa18c]">
                    <span>Guest free test runs remaining this session:</span>
                    <span className="font-mono font-semibold text-[#3d523c] dark:text-[#7da575]">
                      {guestUsage.remaining}/{guestUsage.limit} left
                    </span>
                  </div>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-[#50584b] dark:text-[#a3b2a0]">
                    Ask or Test with a Sample Message
                  </label>
                </div>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {[
                    {
                      label: 'Support reply',
                      text: 'Hi! A customer says they were charged twice by mistake. How should we reply?'
                    },
                    {
                      label: 'Fix an issue',
                      text: 'Our signup form is showing a timeout error on mobile. What should we check first?'
                    },
                    {
                      label: 'Summarize notes',
                      text: 'Summarize the key steps from our help guides in 3 bullet points.'
                    }
                  ].map((sample) => (
                    <button
                      key={sample.label}
                      type="button"
                      onClick={() => setTestPrompt(sample.text)}
                      className="text-[10px] font-medium px-2 py-1 rounded-lg bg-[#faf7f2] dark:bg-[#141b14] hover:bg-[#ece6dc] dark:hover:bg-[#222d21] border border-[#ded5c7] dark:border-[#2b382a] text-[#50584b] dark:text-[#a3b2a0] transition-colors"
                    >
                      Try: {sample.label}
                    </button>
                  ))}
                </div>
                <textarea
                  rows={3}
                  value={testPrompt}
                  onChange={(e) => setTestPrompt(e.target.value)}
                  placeholder="Type any question or task to see how your assistant responds..."
                  className="w-full p-2.5 bg-[#fcfaf7] dark:bg-[#1f291e] border border-[#dcd4c8] dark:border-[#2d3a2c] text-xs text-[#191c18] dark:text-[#f0f5ef] rounded-xl focus:outline-none focus:border-[#852137]"
                />
              </div>

              <button
                onClick={handleRunEvaluation}
                disabled={isEvaluating}
                className="w-full py-2.5 bg-[#852137] hover:bg-[#6f192c] text-white text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5 shadow-burgundy-cta transition-all disabled:opacity-75"
              >
                {isEvaluating ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Thinking...</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" />
                    <span>Test Assistant</span>
                  </>
                )}
              </button>

              {isEvaluating && (
                <div className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-[#faf7f2] dark:bg-[#141b14] border border-[#e7dfd5] dark:border-[#243023] text-xs text-[#50584b] dark:text-[#a3b2a0]">
                  <Loader2 className="w-3.5 h-3.5 text-[#3d523c] dark:text-[#86b37e] animate-spin shrink-0" />
                  <span>Testing your assistant…</span>
                </div>
              )}

              {/* Evaluation Error / Notice */}
              {evalError && (
                <div className="p-3.5 rounded-xl bg-[#fdf2f4] dark:bg-[#2d181e] border border-[#f5c6cb] dark:border-[#521825] text-xs space-y-2.5 arvify-section-enter">
                  <div className="flex items-center gap-2 text-[#852137] dark:text-[#f092a8] font-bold">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{evalError.title}</span>
                  </div>
                  <p className="text-[11px] text-[#5e2a35] dark:text-[#f5c2ce] leading-relaxed whitespace-pre-line">
                    {evalError.message}
                  </p>
                  {evalError.showSignInButton && onOpenAuthModal && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={onOpenAuthModal}
                        className="px-2.5 py-1.5 bg-[#852137] hover:bg-[#6f192c] text-white text-[11px] font-semibold rounded-lg flex items-center gap-1 transition-colors"
                      >
                        <LogIn className="w-3 h-3" />
                        <span>Sign In</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Evaluation Output Preview */}
              {evalResult && (
                <div className="space-y-3 pt-3 border-t border-[#ece4da] dark:border-[#243023] arvify-section-enter">
                  <div className="flex items-center justify-between text-[11px] text-[#50584b] dark:text-[#a3b2a0]">
                    <span className="flex items-center gap-1.5 text-[#1f7a67] dark:text-[#5cc9b0] font-semibold">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Assistant Reply
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] text-[#7d8778]">
                        {(evalResult.latencyMs / 1000).toFixed(1)}s · {getModelDisplayName(evalResult.model || agentModel)}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(evalResult.response);
                          setCopiedReply(true);
                          setTimeout(() => setCopiedReply(false), 1800);
                        }}
                        className="p-1 rounded-md hover:bg-[#ece6dc] dark:hover:bg-[#222d21] text-[#50584b] dark:text-[#a3b2a0]"
                        title="Copy reply"
                      >
                        {copiedReply ? <Check className="w-3 h-3 text-[#1f7a67]" /> : <Copy className="w-3 h-3" />}
                      </button>
                    </div>
                  </div>

                  {evalResult.fallbackUsed && evalResult.fallbackNote && (
                    <div className="flex items-start gap-2 p-2.5 rounded-xl bg-[#fdf6ec] dark:bg-[#241c11] border border-[#edd5b4] dark:border-[#4b381d] text-[11px] text-[#8a4c10] dark:text-[#eab05c]">
                      <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>{evalResult.fallbackNote}</span>
                    </div>
                  )}

                  <div className="p-3.5 rounded-xl bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] text-xs text-[#191c18] dark:text-[#f0f5ef] leading-relaxed max-h-60 overflow-y-auto whitespace-pre-wrap">
                    {evalResult.response}
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[10px] text-[#7d8778] dark:text-[#839380]">Tools used:</span>
                    {evalResult.toolsInvoked && evalResult.toolsInvoked.length > 0 ? (
                      evalResult.toolsInvoked.map((t, idx) => (
                        <span key={idx} className="text-[10px] px-2 py-0.5 rounded bg-[#e7eee6] dark:bg-[#202c1f] text-[#3d523c] dark:text-[#7da575] font-medium">
                          {t}
                        </span>
                      ))
                    ) : (
                      <span className="text-[10px] text-[#7d8778]">Answered directly (no tools used)</span>
                    )}
                  </div>

                  {evalResult.citations && evalResult.citations.length > 0 && (
                    <div className="space-y-1.5 pt-2 border-t border-[#ece4da] dark:border-[#243023]">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#3d523c] dark:text-[#7da575]">
                        Help Guides Referenced ({evalResult.citations.length})
                      </span>
                      <div className="space-y-1">
                        {evalResult.citations.map((cite) => (
                          <div
                            key={cite.chunkId}
                            className="p-2 rounded-lg bg-[#faf7f2] dark:bg-[#141b14] border border-[#eadecf] dark:border-[#222d21] text-[10px]"
                          >
                            <div className="flex items-center justify-between font-semibold text-[#1c221b] dark:text-[#f0f5ef]">
                              <span className="truncate">{cite.docTitle}</span>
                              <span className="text-[#3d523c] dark:text-[#7da575] shrink-0">
                                Matched guide
                              </span>
                            </div>
                            <p className="text-[#5e6659] dark:text-[#9aa897] line-clamp-1 mt-0.5">
                              {cite.excerpt}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
          </>
          )}
        </div>

      {/* Delete Confirmation Modal */}
      {showDeleteConfirmModal && activeAgent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-[#182018] rounded-2xl border border-[#ded5c7] dark:border-[#243023] max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-2 text-[#7a1c30]">
              <AlertTriangle className="w-5 h-5" />
              <h3 className="text-base font-bold text-[#1c221b] dark:text-[#f0f5ef]">
                Delete AI Assistant
              </h3>
            </div>
            <p className="text-xs text-[#5e6659] dark:text-[#9aa897] leading-relaxed">
              Are you sure you want to permanently delete <strong>{activeAgent.name}</strong>? This will remove its instructions and settings from your account.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#ece4da] dark:border-[#243023]">
              <button
                onClick={() => setShowDeleteConfirmModal(false)}
                className="px-4 py-2 bg-[#f4f0e8] hover:bg-[#eadecf] dark:bg-[#202c1f] text-[#5e6659] dark:text-[#9aa897] text-xs font-semibold rounded-xl"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteCurrentAgent}
                className="px-4 py-2 bg-[#7a1c30] hover:bg-[#8c223a] text-white text-xs font-semibold rounded-xl flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Assistant</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Knowledge Source Modal */}
      {showAddKnowledgeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-[#182018] rounded-2xl border border-[#ded5c7] dark:border-[#243023] max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#ece4da] dark:border-[#243023] pb-3">
              <h3 className="text-sm font-bold text-[#1c221b] dark:text-[#f0f5ef]">
                Add Help Guide
              </h3>
              <button onClick={() => setShowAddKnowledgeModal(false)} className="text-[#7d8778]">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              {knowledgeDocs.length > 0 && (
                <div>
                  <label className="text-xs font-semibold text-[#50584b] dark:text-[#a3b2a0] block mb-1">
                    Choose from Saved Help Docs
                  </label>
                  <select
                    value={selectedKbDocId}
                    onChange={(e) => setSelectedKbDocId(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#dcd4c8] dark:border-[#2d3a2c] bg-[#faf8f5] dark:bg-[#121712] text-[#1c221b] dark:text-[#f0f5ef] focus:outline-none focus:border-[#3d523c]"
                  >
                    <option value="">-- Pick a guide or article --</option>
                    {knowledgeDocs.map((d) => (
                      <option key={d.id} value={d.id}>
                        [{d.scope === 'repository' ? `Autoship: ${d.workspaceName || 'Linked'}` : 'Shared'}] {d.title}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {!selectedKbDocId && (
                <>
                  <div>
                    <label className="text-xs font-semibold text-[#5e6659] dark:text-[#9aa897] block mb-1">
                      Or Add a Custom Guide Title
                    </label>
                    <input
                      type="text"
                      value={newKnowledgeTitle}
                      onChange={(e) => setNewKnowledgeTitle(e.target.value)}
                      placeholder="e.g. Customer Refund Policy Guide"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-[#dcd4c8] dark:border-[#2d3a2c] bg-[#faf8f5] dark:bg-[#121712] text-[#1c221b] dark:text-[#f0f5ef] focus:outline-none focus:border-[#3d523c]"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-[#5e6659] dark:text-[#9aa897] block mb-1">
                      Guide Type
                    </label>
                    <select
                      value={newKnowledgeType}
                      onChange={(e) => setNewKnowledgeType(e.target.value as any)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-[#dcd4c8] dark:border-[#2d3a2c] bg-[#faf8f5] dark:bg-[#121712] text-[#1c221b] dark:text-[#f0f5ef] focus:outline-none focus:border-[#3d523c]"
                    >
                      <option value="docs">Autoship Guide (.md, .pdf)</option>
                      <option value="workspace">Autoship Files</option>
                      <option value="code">API Guide (JSON)</option>
                      <option value="url">Website Link</option>
                    </select>
                  </div>
                </>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#ece4da] dark:border-[#243023]">
              <button
                onClick={() => setShowAddKnowledgeModal(false)}
                className="px-4 py-2 bg-[#f4f0e8] dark:bg-[#202c1f] text-xs font-medium rounded-xl text-[#5e6659] dark:text-[#9aa897]"
              >
                Cancel
              </button>
              <button
                onClick={handleAddKnowledgeSource}
                disabled={!selectedKbDocId && !newKnowledgeTitle.trim()}
                className="px-4 py-2 bg-[#3d523c] disabled:opacity-50 text-white text-xs font-semibold rounded-xl"
              >
                Add Guide
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Commit Agent to Repository Modal */}
      {showCommitAgentModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
          <div className="bg-white dark:bg-[#182018] border border-[#e7dfd5] dark:border-[#243023] rounded-2xl p-6 max-w-lg w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#e7dfd5] dark:border-[#243023] pb-3">
              <div className="flex items-center gap-2">
                <Clock className="w-5 h-5 text-[#3d523c] dark:text-[#7da575]" />
                <h3 className="text-sm font-bold text-[#1c221b] dark:text-[#f0f5ef]">Save Snapshot to Autoship</h3>
              </div>
              <button onClick={() => setShowCommitAgentModal(false)} className="text-[#849681] hover:text-[#1c221b] dark:hover:text-[#f0f5ef]">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div className="p-3 bg-[#f7f4ee] dark:bg-[#202c1f] border border-[#e7dfd5] dark:border-[#2f402c] rounded-xl space-y-1">
                <div className="flex items-center justify-between text-[11px] text-[#5e6659] dark:text-[#9aa897]">
                  <span>Saving to Autoship:</span>
                  <span className="font-semibold text-[#191c18] dark:text-[#f0f5ef]">{activeWorkspace?.name || 'My Autoship'}</span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-[#5e6659] dark:text-[#9aa897]">
                  <span>Assistant:</span>
                  <span className="font-semibold text-[#3d523c] dark:text-[#7da575]">
                    {agentName || 'New Assistant'}
                  </span>
                </div>
              </div>

              {/* Commit Message */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-semibold text-[#5e6659] dark:text-[#a7b8a4]">Snapshot Note</label>
                  <button
                    type="button"
                    onClick={handleGenerateAiCommitMsg}
                    disabled={isGeneratingAiCommit}
                    className="flex items-center gap-1 text-[11px] text-[#3d523c] dark:text-[#7da575] hover:underline font-medium"
                  >
                    <Sparkles className={`w-3 h-3 ${isGeneratingAiCommit ? 'animate-spin' : ''}`} />
                    <span>{isGeneratingAiCommit ? 'Writing...' : 'Write with AI'}</span>
                  </button>
                </div>
                <input
                  type="text"
                  placeholder="Write a short note about what changed..."
                  value={commitMessage}
                  onChange={(e) => setCommitMessage(e.target.value)}
                  className="w-full bg-white dark:bg-[#141b13] border border-[#ded5c7] dark:border-[#2d3d2a] rounded-lg px-3 py-2 text-xs text-[#1c221b] dark:text-[#f0f5ef] focus:outline-none focus:border-[#7da575]"
                />
              </div>

              {/* Pre-Commit Security Check */}
              {commitSecretWarning ? (
                <div className="p-3 bg-[#fdf2f2] dark:bg-[#381a1a] border border-[#f8b4b4] dark:border-[#782828] rounded-lg space-y-2">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-[#e02424] dark:text-[#f092a8] shrink-0 mt-0.5" />
                    <div>
                      <h4 className="text-[11px] font-bold text-[#9b1c1c] dark:text-[#f5ece5]">Secret Key Detected</h4>
                      <p className="text-[10px] text-[#771d1d] dark:text-[#d5c7bc]">{commitSecretWarning}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setCommitSecretWarning(null);
                    }}
                    className="w-full py-1 text-center bg-[#c81e1e] hover:bg-[#9b1c1c] text-white text-[11px] font-semibold rounded"
                  >
                    Acknowledge &amp; Save Key in Secret Keys Instead
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2 p-2 bg-[#f4f7f4] dark:bg-[#202c1e]/60 border border-[#d8e3d7] dark:border-[#2f402c] rounded-lg text-[11px] text-[#3d523c] dark:text-[#869983]">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#3d523c] dark:text-[#7da575]" />
                  <span>Safety check passed — no secret keys or passwords found.</span>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#e7dfd5] dark:border-[#243023]">
              <button
                type="button"
                onClick={() => setShowCommitAgentModal(false)}
                className="px-3.5 py-1.5 bg-[#f4f0e8] dark:bg-[#202c1f] text-[#5e6659] dark:text-[#d6e3d2] text-xs font-semibold rounded-lg"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleExecuteCommitAgent}
                disabled={isCommitting || !commitMessage.trim()}
                className="flex items-center gap-1.5 px-4 py-1.5 bg-[#3d523c] hover:bg-[#324331] disabled:opacity-50 text-white font-semibold text-xs rounded-lg transition-colors shadow-xs"
              >
                <Clock className="w-3.5 h-3.5" />
                <span>{isCommitting ? 'Saving...' : 'Save Snapshot'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {saveToast && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#191c18] border border-[#3d523c] text-white px-4 py-2.5 rounded-xl text-xs font-medium shadow-2xl flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#7da575]" />
          <span>Assistant saved!</span>
        </div>
      )}
    </div>
  );
};
