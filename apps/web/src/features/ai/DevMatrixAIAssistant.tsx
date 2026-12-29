import React, { useState, useEffect, useRef } from 'react';
import { authedFetch } from '@/features/auth/authedFetch';
import {
  Sparkles,
  Send,
  Plus,
  Trash2,
  Edit2,
  Check,
  Copy,
  RotateCw,
  Workflow,
  Bot,
  AlertCircle,
  Clock,
  Terminal,
  ExternalLink,
  ChevronRight,
  Zap,
  HelpCircle,
  MessageSquare,
  ArrowRight,
  LogIn,
  Info,
  Loader2
} from 'lucide-react';
import {
  AiConversation,
  AiChatMessage,
  ProjectWorkspace,
  N8nWorkflow,
  AIAgent,
  KnowledgeDocument
} from '@/shared/types/index';
import { BookOpen } from 'lucide-react';
import {
  resolveAiKeyStatus,
  formatFriendlyAiError,
  getGuestAiEvalUsage,
  incrementGuestAiEvalUsage,
  getModelDisplayName,
  getGuestLimitError,
  FriendlyAiError
} from '@/features/vault/aiKeyHelper';

interface DevMatrixAIAssistantProps {
  conversations: AiConversation[];
  activeWorkspace?: ProjectWorkspace;
  workflows?: N8nWorkflow[];
  agents?: AIAgent[];
  knowledgeDocs?: KnowledgeDocument[];
  activeWorkflow?: N8nWorkflow;
  activeAgent?: AIAgent;
  onSaveConversation: (conv: AiConversation) => void;
  onDeleteConversation: (convId: string) => void;
  onTransferToWorkflowStudio: (workflowProposal: any) => void;
  onTransferToAgentBuilder: (agentProposal: any) => void;
  onNavigateSection: (sectionKey: string) => void;
  vaultGeminiKey?: string;
  hasLockedVaultGeminiKey?: boolean;
  serverHasGeminiKey?: boolean | null;
  isGuestMode?: boolean;
  onOpenAuthModal?: () => void;
}

export const DevMatrixAIAssistant: React.FC<DevMatrixAIAssistantProps> = ({
  conversations,
  activeWorkspace,
  workflows = [],
  agents = [],
  knowledgeDocs = [],
  activeWorkflow,
  activeAgent,
  onSaveConversation,
  onDeleteConversation,
  onTransferToWorkflowStudio,
  onTransferToAgentBuilder,
  onNavigateSection,
  vaultGeminiKey,
  hasLockedVaultGeminiKey = false,
  serverHasGeminiKey = null,
  isGuestMode = false,
  onOpenAuthModal
}) => {
  // Active conversation selection
  const [selectedConvId, setSelectedConvId] = useState<string>(
    conversations[0]?.id || `conv_${Date.now()}`
  );
  const activeConv = conversations.find((c) => c.id === selectedConvId) || {
    id: selectedConvId,
    title: 'New Automation Chat',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    messages: [
      {
        id: 'msg_welcome',
        role: 'model',
        text: `Hello! I am Arvify AI, your dedicated AI Automation Architect and Agent Specialist.\n\nI can help you:\n• Design and structure end-to-end automation workflows for n8n, Make, or Zapier.\n• Draft and fine-tune system instructions for autonomous AI agents.\n• Configure triggers (Webhooks, Schedules, Inbound Events) and data transformations.\n• Troubleshoot runtime errors, HTTP status codes, and rate limits.\n\nHow can I help you automate today?`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }
    ]
  };

  const [inputMessage, setInputMessage] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [friendlyError, setFriendlyError] = useState<FriendlyAiError | null>(null);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [groundInKnowledge, setGroundInKnowledge] = useState(true);
  const [dailyLimitReached, setDailyLimitReached] = useState(false);
  const [guestUsage, setGuestUsage] = useState(() => getGuestAiEvalUsage());

  useEffect(() => {
    setDailyLimitReached(false);
  }, []);

  const keyStatus = resolveAiKeyStatus({
    serverHasGeminiKey,
    isGuestMode,
    dailyLimitReached
  });

  // Rename Conversation state
  const [editingTitleId, setEditingTitleId] = useState<string | null>(null);
  const [editedTitle, setEditedTitle] = useState('');

  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeConv.messages, isGenerating]);

  // Suggested Prompts
  const suggestedPrompts = [
    {
      title: 'Customer Registration Pipeline',
      prompt: 'I want to automate customer registration for my business. How should I structure this workflow?'
    },
    {
      title: 'Explain Webhooks & n8n',
      prompt: 'Explain what a webhook is with a practical example, and show how I can configure one in n8n.'
    },
    {
      title: 'Design Workflow with AI Agent',
      prompt: 'Help me design an automation workflow for customer support triage. Add an AI agent and explain how it will communicate with the other nodes.'
    },
    {
      title: 'Error Handling & Jitter',
      prompt: 'How do I handle API rate limits and network timeouts in workflow HTTP request nodes?'
    }
  ];

  const handleStartNewConversation = () => {
    const newId = `conv_${Date.now()}`;
    const newConv: AiConversation = {
      id: newId,
      title: 'New Automation Chat',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      messages: [
        {
          id: `msg_${Date.now()}`,
          role: 'model',
          text: `Starting a fresh automation session. Ask me to design a workflow, configure an agent, or troubleshoot an integration issue!`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }
      ]
    };
    onSaveConversation(newConv);
    setSelectedConvId(newId);
  };

  const handleSendMessage = async (textToSend?: string) => {
    const text = (textToSend || inputMessage).trim();
    if (!text || isGenerating) return;

    setFriendlyError(null);
    const userMsg: AiChatMessage = {
      id: `usr_${Date.now()}`,
      role: 'user',
      text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    const updatedMessages = [...activeConv.messages, userMsg];

    // Auto-name conversation on first user query if still default
    let newTitle = activeConv.title;
    if (activeConv.title === 'New Automation Chat' && text.length > 3) {
      newTitle = text.slice(0, 36) + (text.length > 36 ? '...' : '');
    }

    const optimisticConv: AiConversation = {
      ...activeConv,
      title: newTitle,
      messages: updatedMessages,
      updatedAt: new Date().toISOString()
    };

    onSaveConversation(optimisticConv);
    setInputMessage('');

    if (isGuestMode) {
      const currentGuest = getGuestAiEvalUsage();
      setGuestUsage(currentGuest);
      if (currentGuest.remaining <= 0) {
        setFriendlyError(getGuestLimitError());
        return;
      }
    }

    setIsGenerating(true);

    try {
      const scopedChunks = groundInKnowledge
        ? knowledgeDocs
            .filter(
              (d) =>
                d.scope === 'global' ||
                (d.scope === 'repository' && activeWorkspace?.id && d.workspaceId === activeWorkspace.id)
            )
            .flatMap((d) => d.chunks || [])
        : [];

      const res = await authedFetch('/api/copilot/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: updatedMessages.map((m) => ({
            role: m.role,
            text: m.text
          })),
          workspaceContext: activeWorkspace,
          activeWorkflow: activeWorkflow || workflows[0],
          activeAgent: activeAgent || agents[0],
          activeSection: 'ai_assistant',
          knowledgeChunks: scopedChunks,
          isGuestMode
        })
      });

      let data: any = {};
      try {
        data = await res.json();
      } catch {
        data = {};
      }

      if (!res.ok || !data.ok) {
        if (data?.errorCode === 'DAILY_LIMIT_REACHED' || res.status === 429) {
          setDailyLimitReached(true);
        }
        setFriendlyError(
          formatFriendlyAiError(data?.error, data?.errorCode, {
            isGuestMode,
            hasLockedVaultKey: hasLockedVaultGeminiKey
          })
        );
        return;
      }

      setDailyLimitReached(false);
      if (isGuestMode) {
        setGuestUsage(incrementGuestAiEvalUsage());
      }

      const botMsg: AiChatMessage = {
        id: `bot_${Date.now()}`,
        role: 'model',
        text: data.text || 'Completed.',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        model: data.model,
        fallbackNote: data.fallbackUsed ? data.fallbackNote : undefined,
        citations: Array.isArray(data.citations) ? data.citations : [],
        proposal: data.proposal
      };

      const finalConv: AiConversation = {
        ...optimisticConv,
        messages: [...updatedMessages, botMsg],
        updatedAt: new Date().toISOString()
      };

      onSaveConversation(finalConv);
    } catch (err: any) {
      setFriendlyError(
        formatFriendlyAiError(err?.message || 'network', undefined, {
          isGuestMode,
          hasLockedVaultKey: hasLockedVaultGeminiKey
        })
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopyMessage = (text: string, msgId: string) => {
    navigator.clipboard.writeText(text);
    setCopiedMsgId(msgId);
    setTimeout(() => setCopiedMsgId(null), 2000);
  };

  const handleRetryLast = () => {
    const lastUserMsg = [...activeConv.messages].reverse().find((m) => m.role === 'user');
    if (lastUserMsg) {
      handleSendMessage(lastUserMsg.text);
    }
  };

  const handleSaveRename = (conv: AiConversation) => {
    if (editedTitle.trim()) {
      onSaveConversation({
        ...conv,
        title: editedTitle.trim(),
        updatedAt: new Date().toISOString()
      });
    }
    setEditingTitleId(null);
  };

  return (
    <div
      data-tour="ask-arvify-main"
      className="grid grid-cols-1 lg:grid-cols-12 gap-6 min-h-[540px] lg:h-[calc(100vh-140px)] select-none"
    >
      {/* Left Sidebar: Conversations History */}
      <div className="lg:col-span-4 bg-[#fbf9f6] dark:bg-[#182018] border border-[#e7dfd5] dark:border-[#243023] rounded-2xl p-4 flex flex-col justify-between overflow-hidden shadow-xs">
        <div className="space-y-4 flex-1 overflow-hidden flex flex-col">
          <div className="flex items-center justify-between pb-3 border-b border-[#ece4da] dark:border-[#243023]">
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-[#7a1c30] text-white">
                <Sparkles className="w-3.5 h-3.5" />
              </span>
              <div>
                <h2 className="text-xs font-bold text-[#1c221b] dark:text-[#f0f5ef]">
                  Automation Chats
                </h2>
                <span className="text-[10px] text-[#5e6659] dark:text-[#9aa897]">
                  {conversations.length} saved sessions
                </span>
              </div>
            </div>

            <button
              onClick={handleStartNewConversation}
              className="flex items-center gap-1 px-2.5 py-1.5 bg-[#3d523c] hover:bg-[#486047] text-white text-xs font-semibold rounded-xl shadow-2xs transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Chat</span>
            </button>
          </div>

          {/* Conversations List */}
          <div className="space-y-1.5 overflow-y-auto flex-1 pr-1">
            {conversations.map((conv) => {
              const isSelected = conv.id === selectedConvId;
              const isEditing = editingTitleId === conv.id;

              return (
                <div
                  key={conv.id}
                  onClick={() => setSelectedConvId(conv.id)}
                  className={`group p-2.5 rounded-xl border text-xs cursor-pointer transition-all flex items-center justify-between gap-2 ${
                    isSelected
                      ? 'bg-white dark:bg-[#1f291e] border-[#3d523c] dark:border-[#5b8753] ring-1 ring-[#3d523c]/20 shadow-xs'
                      : 'bg-white/60 dark:bg-[#141b14] border-[#ded5c7] dark:border-[#253224] hover:border-[#3d523c]/40'
                  }`}
                >
                  <div className="flex items-center gap-2 truncate min-w-0">
                    <MessageSquare
                      className={`w-3.5 h-3.5 shrink-0 ${
                        isSelected ? 'text-[#3d523c] dark:text-[#7da575]' : 'text-[#8e988b]'
                      }`}
                    />
                    {isEditing ? (
                      <input
                        type="text"
                        value={editedTitle}
                        onChange={(e) => setEditedTitle(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleSaveRename(conv)}
                        autoFocus
                        className="bg-transparent border-b border-[#3d523c] text-xs font-medium focus:outline-none w-full"
                      />
                    ) : (
                      <span className="font-medium text-[#1c221b] dark:text-[#f0f5ef] truncate">
                        {conv.title}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                    {isEditing ? (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSaveRename(conv);
                        }}
                        className="p-1 text-[#3d523c] hover:bg-[#ece6dc] rounded"
                      >
                        <Check className="w-3 h-3" />
                      </button>
                    ) : (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingTitleId(conv.id);
                          setEditedTitle(conv.title);
                        }}
                        className="p-1 text-[#6d7768] hover:text-[#1c221b] rounded"
                        title="Rename conversation"
                      >
                        <Edit2 className="w-3 h-3" />
                      </button>
                    )}

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteConversation(conv.id);
                        if (selectedConvId === conv.id) {
                          const remaining = conversations.filter((c) => c.id !== conv.id);
                          if (remaining.length > 0) setSelectedConvId(remaining[0].id);
                        }
                      }}
                      className="p-1 text-[#7a1c30] hover:text-[#9e2c48] rounded"
                      title="Delete conversation"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Assistant Info / Context Banner */}
        <div className="pt-3 border-t border-[#ece4da] dark:border-[#243023] text-[11px] text-[#5e6659] dark:text-[#9aa897] space-y-2">
          <div className="flex items-center justify-between">
            <span>AI Status:</span>
            <span
              className={`inline-flex items-center gap-1.5 text-[10px] font-semibold px-2 py-0.5 rounded border ${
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
          {isGuestMode && (
            <div className="flex items-center justify-between">
              <span>Guest Free Runs:</span>
              <span className="font-mono font-semibold text-[#3d523c] dark:text-[#7da575]">
                {guestUsage.remaining}/{guestUsage.limit} left
              </span>
            </div>
          )}
          <div className="flex items-center justify-between">
            <span>AI Engine:</span>
            <span className="text-[11px] font-semibold text-[#3d523c] dark:text-[#7da575]">
              Built-in Arvify AI
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span>Knowledge Grounding:</span>
            <button
              type="button"
              onClick={() => setGroundInKnowledge((prev) => !prev)}
              className={`font-mono text-[10px] px-1.5 py-0.5 rounded border ${
                groundInKnowledge
                  ? 'bg-[#eaf1e9] dark:bg-[#202c1f] border-[#3d523c]/30 text-[#3d523c] dark:text-[#7da575]'
                  : 'bg-[#f4f0e8] dark:bg-[#1e271d] border-[#dcd4c8] text-[#7d8778]'
              }`}
            >
              {groundInKnowledge ? `Active (${knowledgeDocs.length} docs)` : 'Off'}
            </button>
          </div>
        </div>
      </div>

      {/* Main Chat Interface */}
      <div className="lg:col-span-8 bg-white dark:bg-[#182018] border border-[#e7dfd5] dark:border-[#243023] rounded-2xl flex flex-col justify-between overflow-hidden shadow-xs">
        {/* Chat Header */}
        <div className="p-4 border-b border-[#ece4da] dark:border-[#243023] flex items-center justify-between gap-2 bg-[#fbf9f6] dark:bg-[#182018]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-[#7a1c30] text-white flex items-center justify-center shadow-xs shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-xs font-bold text-[#1c221b] dark:text-[#f0f5ef] tracking-tight flex items-center gap-2 flex-wrap">
                <span className="truncate">{activeConv.title}</span>
                <span
                  className={`inline-flex items-center gap-1 text-[9px] font-semibold px-1.5 py-0.5 rounded border ${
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
              </h2>
              <span className="text-[10px] text-[#5e6659] dark:text-[#9aa897] block truncate">
                Context: {activeWorkspace?.name || 'Workspace'} · {groundInKnowledge ? 'RAG Grounded' : 'Standard'}
                {isGuestMode ? ` · ${guestUsage.remaining}/${guestUsage.limit} free left` : ''}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={handleStartNewConversation}
              className="text-xs text-[#3d523c] dark:text-[#7da575] hover:underline flex items-center gap-1 font-semibold"
            >
              <Plus className="w-3 h-3" />
              <span>New Chat</span>
            </button>
          </div>
        </div>

        {/* Messages Stream */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {activeConv.messages.map((m) => {
            const isUser = m.role === 'user';
            const isCopied = copiedMsgId === m.id;

            return (
              <div
                key={m.id}
                className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl p-4 text-xs leading-relaxed ${
                    isUser
                      ? 'bg-[#3d523c] text-white rounded-br-none shadow-xs'
                      : 'bg-[#faf8f5] dark:bg-[#141b14] text-[#191c18] dark:text-[#f0f5ef] border border-[#e7dfd5] dark:border-[#243023] rounded-bl-none shadow-2xs'
                  }`}
                >
                  <p className="whitespace-pre-wrap">{m.text}</p>

                  {/* Proposal Action Card (Transfer to Studio or Builder) */}
                  {m.proposal && (
                    <div className="mt-3.5 p-3 rounded-xl bg-white dark:bg-[#1c241c] border border-[#ded5c7] dark:border-[#2b382a] space-y-2">
                      <div className="flex items-center justify-between text-xs font-bold text-[#1c221b] dark:text-[#f0f5ef]">
                        <span className="flex items-center gap-1.5">
                          {m.proposal.type === 'workflow' ? (
                            <Workflow className="w-3.5 h-3.5 text-[#3d523c] dark:text-[#7da575]" />
                          ) : (
                            <Bot className="w-3.5 h-3.5 text-[#7a1c30] dark:text-[#f092a8]" />
                          )}
                          <span>{m.proposal.title}</span>
                        </span>
                        <span className="text-[10px] font-mono uppercase px-1.5 py-0.2 rounded bg-[#e8e2d8] dark:bg-[#253224] text-[#4d574a] dark:text-[#9aa897]">
                          {m.proposal.type}
                        </span>
                      </div>

                      <p className="text-[11px] text-[#5e6659] dark:text-[#9aa897]">
                        {m.proposal.description}
                      </p>

                      <div className="pt-2 border-t border-[#ece4da] dark:border-[#243023] flex items-center justify-end">
                        {m.proposal?.type === 'workflow' ? (
                          <button
                            onClick={() => {
                              if (m.proposal) {
                                onTransferToWorkflowStudio(m.proposal.payload);
                                onNavigateSection('automation');
                              }
                            }}
                            className="px-3 py-1.5 bg-[#3d523c] hover:bg-[#486047] text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 shadow-2xs transition-colors"
                          >
                            <Workflow className="w-3 h-3" />
                            <span>Import into Automation Studio</span>
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        ) : (
                          <button
                            onClick={() => {
                              if (m.proposal) {
                                onTransferToAgentBuilder(m.proposal.payload);
                                onNavigateSection('agents');
                              }
                            }}
                            className="px-3 py-1.5 bg-[#7a1c30] hover:bg-[#8e2138] text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 shadow-2xs transition-colors"
                          >
                            <Bot className="w-3 h-3" />
                            <span>Open in AI Agent Builder</span>
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {m.citations && m.citations.length > 0 && (
                    <div className="mt-3 pt-2.5 border-t border-[#e7dfd5] dark:border-[#243023] space-y-1.5">
                      <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#3d523c] dark:text-[#7da575]">
                        <BookOpen className="w-3 h-3" />
                        <span>Knowledge Base Citations ({m.citations.length})</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {m.citations.slice(0, 4).map((cite) => (
                          <button
                            key={cite.chunkId}
                            type="button"
                            onClick={() => onNavigateSection('knowledge')}
                            className="text-left p-2 rounded-lg bg-white dark:bg-[#1a221a] border border-[#ded5c7] dark:border-[#2a3829] hover:border-[#3d523c] transition-colors"
                          >
                            <div className="flex items-center justify-between gap-1 text-[10px] font-semibold text-[#1c221b] dark:text-[#f0f5ef]">
                              <span className="truncate">{cite.docTitle}</span>
                              <span className="font-mono text-[#7a1c30] dark:text-[#f092a8] shrink-0">
                                {cite.score.toFixed(2)}
                              </span>
                            </div>
                            <p className="text-[10px] text-[#5e6659] dark:text-[#9aa897] line-clamp-1 mt-0.5">
                              {cite.excerpt}
                            </p>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {m.fallbackNote && (
                    <div className="mt-2.5 p-2 rounded-lg bg-[#fdf6ec] dark:bg-[#241c11] border border-[#edd5b4] dark:border-[#4b381d] text-[10px] text-[#8a4c10] dark:text-[#eab05c] flex items-start gap-1.5">
                      <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>{m.fallbackNote}</span>
                    </div>
                  )}

                  {/* Message Footer / Copy */}
                  <div className="mt-2 flex items-center justify-between text-[10px] opacity-75">
                    <span>
                      {m.timestamp}
                      {!isUser && m.model ? ` · ${getModelDisplayName(m.model)}` : ''}
                    </span>
                    <button
                      onClick={() => handleCopyMessage(m.text, m.id)}
                      className="hover:underline flex items-center gap-1"
                    >
                      {isCopied ? <Check className="w-2.5 h-2.5" /> : <Copy className="w-2.5 h-2.5" />}
                      <span>{isCopied ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}

          {isGenerating && (
            <div className="flex items-center gap-2.5 text-xs text-[#5e6659] dark:text-[#9aa897] px-3.5 py-2.5 rounded-xl bg-[#faf8f5] dark:bg-[#141b14] border border-[#e7dfd5] dark:border-[#243023] w-max">
              <Loader2 className="w-3.5 h-3.5 text-[#3d523c] dark:text-[#86b37e] animate-spin" />
              <span>Arvify AI is thinking…</span>
            </div>
          )}

          {friendlyError && (
            <div className="p-3.5 rounded-xl bg-[#fdf2f4] dark:bg-[#351821] border border-[#f0c2cd] dark:border-[#542131] text-xs text-[#5e2a35] dark:text-[#f5c2ce] space-y-2.5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-[#852137] dark:text-[#f092a8] shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <div className="font-bold text-[#852137] dark:text-[#f092a8]">
                      {friendlyError.title}
                    </div>
                    <p className="text-[11px] whitespace-pre-line leading-relaxed">
                      {friendlyError.message}
                    </p>
                  </div>
                </div>
                <button
                  onClick={handleRetryLast}
                  className="px-2.5 py-1 bg-[#7a1c30] text-white text-[11px] font-semibold rounded-lg hover:bg-[#8e2138] flex items-center gap-1 shrink-0"
                >
                  <RotateCw className="w-3 h-3" />
                  <span>Retry</span>
                </button>
              </div>
              {friendlyError.showSignInButton && onOpenAuthModal && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={onOpenAuthModal}
                    className="px-2.5 py-1.5 bg-[#852137] hover:bg-[#6f192c] text-white text-[11px] font-semibold rounded-lg flex items-center gap-1"
                  >
                    <LogIn className="w-3 h-3" />
                    <span>Sign In</span>
                  </button>
                </div>
              )}
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Suggested Prompts Shelf */}
        <div className="px-4 py-2 border-t border-[#ece4da] dark:border-[#243023] bg-[#faf8f5]/50 dark:bg-[#151c15] flex items-center gap-2 overflow-x-auto text-[11px]">
          <span className="text-[#889384] dark:text-[#6a7967] shrink-0 font-medium">Suggestions:</span>
          {suggestedPrompts.map((p, idx) => (
            <button
              key={idx}
              onClick={() => handleSendMessage(p.prompt)}
              className="px-2.5 py-1 bg-white dark:bg-[#1e271d] border border-[#ded5c7] dark:border-[#2a3829] hover:border-[#3d523c] text-[#3d523c] dark:text-[#a5b4a2] rounded-lg shrink-0 transition-colors text-left"
            >
              {p.title}
            </button>
          ))}
        </div>

        {/* Message Input Box */}
        <div className="p-4 border-t border-[#ece4da] dark:border-[#243023] bg-white dark:bg-[#182018]">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendMessage();
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              placeholder="Ask about workflow architecture, n8n nodes, agent prompts, error triage..."
              disabled={isGenerating}
              className="flex-1 px-4 py-2.5 bg-[#f6f2eb] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#253224] rounded-xl text-xs text-[#1c221b] dark:text-[#f0f5ef] focus:outline-none focus:ring-2 focus:ring-[#3d523c]/20 placeholder:text-[#889384]"
            />
            <button
              type="submit"
              disabled={!inputMessage.trim() || isGenerating}
              className="px-4 py-2.5 bg-[#3d523c] hover:bg-[#486047] disabled:opacity-50 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-2xs transition-colors shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Send</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
