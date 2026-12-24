import React, { useState, useEffect } from 'react';
import { authedFetch } from '@/features/auth/authedFetch';
import {
  Sparkles,
  X,
  Send,
  Bot,
  Terminal,
  Zap,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  ChevronRight,
  Workflow,
  LogIn,
  Info,
  Loader2
} from 'lucide-react';
import { BookOpen } from 'lucide-react';
import {
  ProjectWorkspace,
  N8nWorkflow,
  AIAgent,
  KnowledgeDocument,
  KnowledgeCitation
} from '@/shared/types/index';
import {
  resolveAiKeyStatus,
  formatFriendlyAiError,
  getGuestAiEvalUsage,
  incrementGuestAiEvalUsage,
  getModelDisplayName,
  getGuestLimitError,
  FriendlyAiError
} from '@/features/vault/aiKeyHelper';

interface DevMatrixAICopilotProps {
  isOpen: boolean;
  onClose: () => void;
  activeWorkspace?: ProjectWorkspace;
  workflows?: N8nWorkflow[];
  agents?: AIAgent[];
  knowledgeDocs?: KnowledgeDocument[];
  activeSection?: string;
  vaultGeminiKey?: string;
  hasLockedVaultGeminiKey?: boolean;
  serverHasGeminiKey?: boolean | null;
  isGuestMode?: boolean;
  onNavigateSection?: (sectionKey: string) => void;
  onOpenAuthModal?: () => void;
}

export const DevMatrixAICopilot: React.FC<DevMatrixAICopilotProps> = ({
  isOpen,
  onClose,
  activeWorkspace,
  workflows = [],
  agents = [],
  knowledgeDocs = [],
  activeSection = 'dashboard',
  vaultGeminiKey,
  hasLockedVaultGeminiKey = false,
  serverHasGeminiKey = null,
  isGuestMode = false,
  onNavigateSection,
  onOpenAuthModal
}) => {
  const [messages, setMessages] = useState<
    {
      id: string;
      sender: 'user' | 'assistant';
      text: string;
      code?: string;
      model?: string;
      fallbackNote?: string;
      citations?: KnowledgeCitation[];
      actionError?: FriendlyAiError;
      timestamp: string;
    }[]
  >([
    {
      id: 'm_init',
      sender: 'assistant',
      text: `Hello! I am Arvify AI, your copilot for intelligent automation & agent engineering. I have context on your active workspace "${activeWorkspace?.name || 'Autoship'}", current module (${activeSection}), and your Knowledge Base runbooks. How can I assist today?`,
      timestamp: 'Just now'
    }
  ]);

  const [inputVal, setInputVal] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [useKnowledgeGrounding, setUseKnowledgeGrounding] = useState(true);
  const [dailyLimitReached, setDailyLimitReached] = useState(false);
  const [guestUsage, setGuestUsage] = useState(() => getGuestAiEvalUsage());

  useEffect(() => {
    setDailyLimitReached(false);
  }, []);

  if (!isOpen) return null;

  const keyStatus = resolveAiKeyStatus({
    serverHasGeminiKey,
    isGuestMode,
    dailyLimitReached
  });

  const handleSend = async (textToSend?: string) => {
    const text = textToSend || inputVal;
    if (!text.trim() || isTyping) return;

    const userMsg = {
      id: `usr_${Date.now()}`,
      sender: 'user' as const,
      text: text.trim(),
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!textToSend) setInputVal('');

    if (isGuestMode) {
      const currentGuest = getGuestAiEvalUsage();
      setGuestUsage(currentGuest);
      if (currentGuest.remaining <= 0) {
        const guestErr = getGuestLimitError();
        setMessages((prev) => [
          ...prev,
          {
            id: `err_${Date.now()}`,
            sender: 'assistant' as const,
            text: guestErr.message,
            actionError: guestErr,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          }
        ]);
        return;
      }
    }

    setIsTyping(true);

    try {
      const history = [...messages, userMsg].map((m) => ({
        role: m.sender === 'user' ? 'user' : 'model',
        text: m.text
      }));

      const scopedChunks = useKnowledgeGrounding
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
          messages: history,
          workspaceContext: activeWorkspace,
          activeWorkflow: workflows[0],
          activeAgent: agents[0],
          activeSection,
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
        const friendly = formatFriendlyAiError(data?.error, data?.errorCode, {
          isGuestMode,
          hasLockedVaultKey: hasLockedVaultGeminiKey
        });
        setMessages((prev) => [
          ...prev,
          {
            id: `err_${Date.now()}`,
            sender: 'assistant' as const,
            text: friendly.message,
            actionError: friendly,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          }
        ]);
        return;
      }

      setDailyLimitReached(false);
      if (isGuestMode) {
        setGuestUsage(incrementGuestAiEvalUsage());
      }

      const botMsg = {
        id: `bot_${Date.now()}`,
        sender: 'assistant' as const,
        text: data.text || 'Response received.',
        model: data.model,
        fallbackNote: data.fallbackUsed ? data.fallbackNote : undefined,
        citations: Array.isArray(data.citations) ? data.citations : [],
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      setMessages((prev) => [...prev, botMsg]);
    } catch (err: any) {
      const friendly = formatFriendlyAiError(err?.message || 'network', undefined, {
        isGuestMode,
        hasLockedVaultKey: hasLockedVaultGeminiKey
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `err_${Date.now()}`,
          sender: 'assistant' as const,
          text: friendly.message,
          actionError: friendly,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }
      ]);
    } finally {
      setIsTyping(false);
    }
  };

  const handleCopy = (code: string, id: string) => {
    navigator.clipboard.writeText(code);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="fixed inset-y-0 right-0 z-50 w-full sm:w-96 md:w-[420px] bg-white dark:bg-[#151c15] border-l border-[#ded5c7] dark:border-[#243023] shadow-2xl flex flex-col justify-between select-none animate-in slide-in-from-right duration-200">
      {/* Header */}
      <div className="p-4 border-b border-[#ece4da] dark:border-[#243023] flex items-center justify-between bg-[#fbf9f6] dark:bg-[#182018]">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-[#7a1c30] text-white flex items-center justify-center shadow-xs shrink-0">
            <Sparkles className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-xs font-bold text-[#1c221b] dark:text-[#f0f5ef] tracking-tight flex items-center gap-1.5 flex-wrap">
              <span>Ask Arvify</span>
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
            </h3>
            <span className="text-[10px] text-[#6d7768] dark:text-[#8a9987] block truncate">
              Context: {activeSection} · {activeWorkspace?.name}
              {isGuestMode ? ` · ${guestUsage.remaining}/${guestUsage.limit} free left` : ''}
            </span>
          </div>
        </div>

        <button
          onClick={onClose}
          className="p-1.5 text-[#6d7768] hover:text-[#1c221b] dark:text-[#8a9987] dark:hover:text-[#f0f5ef] rounded-lg transition-colors shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Knowledge Grounding Bar & Quick Starters */}
      <div className="px-4 py-2 border-b border-[#f0eae1] dark:border-[#222e21] bg-[#faf7f2]/60 dark:bg-[#141b14] space-y-2">
        <div className="flex items-center justify-between text-[11px]">
          <button
            type="button"
            onClick={() => setUseKnowledgeGrounding((prev) => !prev)}
            className={`flex items-center gap-1.5 px-2 py-0.5 rounded border font-medium transition-colors ${
              useKnowledgeGrounding
                ? 'bg-[#eaf1e9] dark:bg-[#202c1f] border-[#3d523c]/40 text-[#3d523c] dark:text-[#7da575]'
                : 'bg-white dark:bg-[#1e271d] border-[#dcd4c8] dark:border-[#2a3829] text-[#6d7768]'
            }`}
          >
            <BookOpen className="w-3 h-3" />
            <span>
              {useKnowledgeGrounding
                ? `RAG Grounding On (${knowledgeDocs.length} docs)`
                : 'RAG Grounding Off'}
            </span>
          </button>
          <span className="text-[10px] font-medium text-[#5e6659] dark:text-[#9aa897]">
            Built-in Arvify AI
          </span>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto text-[11px]">
          <button
            onClick={() => handleSend('Draft an agent system prompt for customer triage')}
            className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#1e271d] border border-[#e2d8cb] dark:border-[#2a3829] text-[#4d574a] dark:text-[#a5b4a2] hover:border-[#3d523c] shrink-0"
          >
            Draft Agent Prompt
          </button>
          <button
            onClick={() => handleSend('Check n8n workflow idempotency rules')}
            className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#1e271d] border border-[#e2d8cb] dark:border-[#2a3829] text-[#4d574a] dark:text-[#a5b4a2] hover:border-[#3d523c] shrink-0"
          >
            Workflow Idempotency
          </button>
        </div>
      </div>

      {/* Messages Scroll Area */}
      <div className="p-4 flex-1 overflow-y-auto space-y-3.5">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}
          >
            <div
              className={`max-w-[90%] p-3 rounded-2xl text-xs leading-relaxed ${
                m.sender === 'user'
                  ? 'bg-[#3d523c] text-white rounded-br-none'
                  : m.actionError
                  ? 'bg-[#fdf2f4] dark:bg-[#2d181e] text-[#5e2a35] dark:text-[#f5c2ce] border border-[#f5c6cb] dark:border-[#521825] rounded-bl-none shadow-2xs'
                  : 'bg-[#faf7f2] dark:bg-[#1c241c] text-[#1c221b] dark:text-[#f0f5ef] border border-[#eadecf] dark:border-[#273526] rounded-bl-none shadow-2xs'
              }`}
            >
              {m.actionError && (
                <div className="flex items-center gap-1.5 font-bold text-[#852137] dark:text-[#f092a8] mb-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{m.actionError.title}</span>
                </div>
              )}
              <p className="whitespace-pre-wrap">{m.text}</p>

              {m.actionError?.showSignInButton && onOpenAuthModal && (
                <div className="flex flex-wrap items-center gap-1.5 mt-2.5 pt-2 border-t border-[#f0c2cd] dark:border-[#521825]">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenAuthModal();
                    }}
                    className="px-2 py-1 bg-[#852137] hover:bg-[#6f192c] text-white text-[10px] font-semibold rounded-md flex items-center gap-1"
                  >
                    <LogIn className="w-3 h-3" />
                    <span>Sign In</span>
                  </button>
                </div>
              )}

              {m.fallbackNote && (
                <div className="mt-2 p-2 rounded-lg bg-[#fdf6ec] dark:bg-[#241c11] border border-[#edd5b4] dark:border-[#4b381d] text-[10px] text-[#8a4c10] dark:text-[#eab05c] flex items-start gap-1.5">
                  <Info className="w-3 h-3 shrink-0 mt-0.5" />
                  <span>{m.fallbackNote}</span>
                </div>
              )}

              {m.code && (
                <div className="mt-2.5 rounded-xl bg-[#191c18] text-[#f0f5ef] p-3 font-mono text-[11px] leading-relaxed relative">
                  <button
                    onClick={() => handleCopy(m.code!, m.id)}
                    className="absolute top-2 right-2 text-[10px] text-[#a5b4a2] hover:text-white flex items-center gap-1 bg-white/10 px-1.5 py-0.5 rounded"
                  >
                    {copiedId === m.id ? <Check className="w-3 h-3 text-[#7da575]" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedId === m.id ? 'Copied' : 'Copy'}</span>
                  </button>
                  <pre className="overflow-x-auto pt-2">{m.code}</pre>
                </div>
              )}
              {m.citations && m.citations.length > 0 && (
                <div className="mt-2 pt-2 border-t border-[#e7dfd5] dark:border-[#273526] space-y-1">
                  <div className="text-[10px] font-bold text-[#3d523c] dark:text-[#7da575] uppercase tracking-wider">
                    Grounded Sources ({m.citations.length})
                  </div>
                  {m.citations.slice(0, 3).map((cite) => (
                    <div
                      key={cite.chunkId}
                      className="text-[10px] font-mono text-[#5e6659] dark:text-[#9aa897] flex items-center justify-between gap-2"
                    >
                      <span className="truncate">[{cite.docTitle}]</span>
                      <span className="text-[#7a1c30] dark:text-[#f092a8] shrink-0">
                        {cite.score.toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <span className="text-[10px] text-[#7d8778] mt-1 px-1">
              {m.timestamp}
              {m.sender === 'assistant' && m.model ? ` · ${getModelDisplayName(m.model)}` : ''}
            </span>
          </div>
        ))}

        {isTyping && (
          <div className="flex items-center gap-2 text-xs text-[#6d7768] dark:text-[#8a9987] px-3 py-2 bg-[#faf7f2] dark:bg-[#1c241c] rounded-xl w-max border border-[#eadecf] dark:border-[#273526]">
            <Loader2 className="w-3.5 h-3.5 text-[#3d523c] dark:text-[#86b37e] animate-spin" />
            <span>Thinking…</span>
          </div>
        )}
      </div>

      {/* Input Composer */}
      <div className="p-3 border-t border-[#ece4da] dark:border-[#243023] bg-[#fbf9f6] dark:bg-[#182018]">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="flex items-center gap-2"
        >
          <input
            type="text"
            value={inputVal}
            onChange={(e) => setInputVal(e.target.value)}
            placeholder="Ask Arvify AI about automations..."
            className="flex-1 px-3 py-2 bg-white dark:bg-[#1f291e] border border-[#dcd4c8] dark:border-[#2d3a2c] text-xs text-[#1c221b] dark:text-[#f0f5ef] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#3d523c]/20"
          />
          <button
            type="submit"
            className="p-2 bg-[#3d523c] hover:bg-[#486047] text-white rounded-xl transition-colors shadow-xs"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
