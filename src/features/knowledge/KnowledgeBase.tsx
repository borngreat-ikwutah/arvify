import React, { useState, useMemo } from 'react';
import { authedFetch } from '@/features/auth/authedFetch';
import {
  BookOpen,
  Search,
  Clock,
  ArrowRight,
  ShieldCheck,
  Zap,
  Layers,
  Code2,
  Terminal,
  ChevronRight,
  Sparkles,
  CheckCircle2,
  Copy,
  Check,
  Plus,
  Edit3,
  Trash2,
  Upload,
  FolderGit2,
  Globe,
  GitCommit,
  AlertTriangle,
  Send,
  X,
  FileText,
  Eye,
  EyeOff
} from 'lucide-react';
import {
  KnowledgeCategory,
  KnowledgeCitation,
  KnowledgeDocument,
  KnowledgeScope,
  ProjectWorkspace
} from '@/shared/types/index';
import {
  CATEGORY_LABELS,
  buildKnowledgeChunks,
  estimateReadTime,
  sanitizeKnowledgeContent
} from './knowledgeChunker';
import {
  splitKnowledgeDocs,
  isDemoKnowledgeDoc,
  HIDE_EXAMPLE_KNOWLEDGE_KEY,
  readStoredBoolean,
  writeStoredBoolean
} from '@/shared/workItems';

interface KnowledgeBaseProps {
  documents: KnowledgeDocument[];
  workspaces: ProjectWorkspace[];
  activeWorkspace?: ProjectWorkspace;
  currentUserId: string;
  currentUserName: string;
  onSaveDocument: (doc: KnowledgeDocument) => Promise<void> | void;
  onDeleteDocument: (docId: string, workspaceId?: string) => Promise<void> | void;
  onSyncDocToRepo?: (doc: KnowledgeDocument, workspaceId: string) => Promise<void> | void;
  onNavigateSection?: (sectionKey: string) => void;
}

const getCategoryIcon = (category: KnowledgeCategory) => {
  switch (category) {
    case 'security':
      return ShieldCheck;
    case 'automations':
      return Zap;
    case 'apis':
      return Code2;
    case 'architecture':
      return Layers;
    case 'runbooks':
    default:
      return FileText;
  }
};

export const KnowledgeBase: React.FC<KnowledgeBaseProps> = ({
  documents,
  workspaces,
  activeWorkspace,
  currentUserId,
  currentUserName,
  onSaveDocument,
  onDeleteDocument,
  onSyncDocToRepo,
  onNavigateSection
}) => {
  const { userDocs: allUserDocs } = useMemo(() => splitKnowledgeDocs(documents), [documents]);
  const [selectedDocId, setSelectedDocId] = useState<string>(
    allUserDocs[0]?.id || documents[0]?.id || 'kb_vault_zk'
  );
  const [scopeFilter, setScopeFilter] = useState<'all' | 'global' | 'repository'>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [hideExampleGuides, setHideExampleGuides] = useState<boolean>(() =>
    readStoredBoolean(HIDE_EXAMPLE_KNOWLEDGE_KEY, false)
  );

  const toggleHideExampleGuides = () => {
    setHideExampleGuides((prev) => {
      const next = !prev;
      writeStoredBoolean(HIDE_EXAMPLE_KNOWLEDGE_KEY, next);
      return next;
    });
  };

  // Sub-view mode inside Right Viewport: 'read' | 'edit' | 'ask'
  const [rightMode, setRightMode] = useState<'read' | 'edit' | 'ask'>('read');

  // Author / Import Form State
  const [editingDocId, setEditingDocId] = useState<string | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formSummary, setFormSummary] = useState('');
  const [formCategory, setFormCategory] = useState<KnowledgeCategory>('runbooks');
  const [formScope, setFormScope] = useState<KnowledgeScope>('repository');
  const [formWorkspaceId, setFormWorkspaceId] = useState<string>(activeWorkspace?.id || workspaces[0]?.id || '');
  const [formDifficulty, setFormDifficulty] = useState<'Beginner' | 'Intermediate' | 'Advanced'>('Intermediate');
  const [formTags, setFormTags] = useState('');
  const [formMarkdown, setFormMarkdown] = useState('');
  const [formIsPublic, setFormIsPublic] = useState(true);
  const [secretScanBanner, setSecretScanBanner] = useState<string[] | null>(null);
  const [isSavingDoc, setIsSavingDoc] = useState(false);
  const [syncingRepoId, setSyncingRepoId] = useState<string | null>(null);
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);

  // Grounded Q&A State
  const [qaQuestion, setQaQuestion] = useState('');
  const [isAskingAi, setIsAskingAi] = useState(false);
  const [qaError, setQaError] = useState<string | null>(null);
  const [qaResponse, setQaResponse] = useState<{
    answer: string;
    citations: KnowledgeCitation[];
    usedEmbeddings: boolean;
    latencyMs: number;
    tokensUsed?: number;
  } | null>(null);

  const filteredDocs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return documents.filter((doc) => {
      const matchesScope =
        scopeFilter === 'all' ||
        (scopeFilter === 'global' && doc.scope === 'global') ||
        (scopeFilter === 'repository' &&
          doc.scope === 'repository' &&
          (!activeWorkspace?.id || doc.workspaceId === activeWorkspace.id));

      const matchesCat = selectedCategory === 'all' || doc.category === selectedCategory;

      const matchesSearch =
        !q ||
        doc.title.toLowerCase().includes(q) ||
        doc.summary.toLowerCase().includes(q) ||
        doc.markdownContent.toLowerCase().includes(q) ||
        (doc.tags || []).some((t) => t.toLowerCase().includes(q));

      return matchesScope && matchesCat && matchesSearch;
    });
  }, [documents, scopeFilter, activeWorkspace?.id, selectedCategory, searchQuery]);

  const { userDocs: userFilteredDocs, exampleDocs: exampleFilteredDocs } = useMemo(
    () => splitKnowledgeDocs(filteredDocs),
    [filteredDocs]
  );

  const activeDoc =
    documents.find((d) => d.id === selectedDocId) ||
    userFilteredDocs[0] ||
    filteredDocs[0] ||
    documents[0];

  const scopedChunks = useMemo(() => {
    return filteredDocs.flatMap((d) => d.chunks || []);
  }, [filteredDocs]);

  const showNotice = (msg: string) => {
    setStatusFeedback(msg);
    setTimeout(() => setStatusFeedback(null), 3200);
  };

  const handleCopyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const openNewDocEditor = () => {
    setEditingDocId(null);
    setFormTitle('');
    setFormSummary('');
    setFormCategory('runbooks');
    setFormScope(scopeFilter === 'global' ? 'global' : 'repository');
    setFormWorkspaceId(activeWorkspace?.id || workspaces[0]?.id || '');
    setFormDifficulty('Intermediate');
    setFormTags('runbook, architecture');
    setFormMarkdown(
      `# Operational Runbook\n\n## Trigger & Scope\nDescribe what triggers this workflow or agent and expected SLAs.\n\n## Recovery & Verification Steps\n1. Check webhook signatures and idempotency keys.\n2. Verify vault credential alias mappings before re-running.\n`
    );
    setFormIsPublic(true);
    setSecretScanBanner(null);
    setRightMode('edit');
  };

  const openEditDocEditor = (docItem: KnowledgeDocument) => {
    setEditingDocId(docItem.id);
    setFormTitle(docItem.title);
    setFormSummary(docItem.summary);
    setFormCategory(docItem.category);
    setFormScope(docItem.scope);
    setFormWorkspaceId(docItem.workspaceId || activeWorkspace?.id || workspaces[0]?.id || '');
    setFormDifficulty(docItem.difficulty);
    setFormTags((docItem.tags || []).join(', '));
    setFormMarkdown(docItem.markdownContent);
    setFormIsPublic(docItem.isPublic);
    setSecretScanBanner(null);
    setRightMode('edit');
  };

  const handleImportMarkdownFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result || '');
      const baseTitle = file.name.replace(/\.(md|txt|json|yml|yaml)$/i, '').replace(/[-_]+/g, ' ');
      if (!formTitle.trim()) {
        setFormTitle(baseTitle.charAt(0).toUpperCase() + baseTitle.slice(1));
      }
      if (!formSummary.trim()) {
        setFormSummary(`Imported specification from ${file.name} for grounded team & agent retrieval.`);
      }
      setFormMarkdown(content);
      const scan = sanitizeKnowledgeContent(content);
      setSecretScanBanner(scan.hadSecrets ? scan.warnings : null);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleSanitizeEditorSecrets = () => {
    const res = sanitizeKnowledgeContent(formMarkdown);
    setFormMarkdown(res.sanitized);
    setSecretScanBanner(null);
    showNotice('Sensitive credential patterns redacted safely.');
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim() || !formMarkdown.trim()) return;

    const scan = sanitizeKnowledgeContent(formMarkdown);
    if (scan.hadSecrets) {
      setSecretScanBanner(scan.warnings);
      return;
    }

    setIsSavingDoc(true);
    try {
      const now = new Date().toISOString();
      const docId = editingDocId || `kb_${Date.now()}`;
      const linkedRepo =
        formScope === 'repository'
          ? workspaces.find((w) => w.id === formWorkspaceId) || activeWorkspace
          : undefined;

      const cleanTags = formTags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 12);

      const newDoc: KnowledgeDocument = {
        id: docId,
        title: formTitle.trim(),
        summary: formSummary.trim() || formMarkdown.trim().slice(0, 180),
        markdownContent: formMarkdown.trim(),
        category: formCategory,
        categoryLabel: CATEGORY_LABELS[formCategory],
        scope: formScope,
        ...(linkedRepo ? { workspaceId: linkedRepo.id, workspaceName: linkedRepo.name } : {}),
        tags: cleanTags,
        difficulty: formDifficulty,
        readTime: estimateReadTime(formMarkdown),
        authorId: currentUserId,
        authorName: currentUserName,
        ownerId: currentUserId,
        isPublic: formIsPublic,
        isStarter: false,
        isDemo: false,
        chunks: buildKnowledgeChunks(
          docId,
          formTitle.trim(),
          formScope,
          formMarkdown.trim(),
          linkedRepo?.id,
          linkedRepo?.name
        ),
        createdAt:
          editingDocId
            ? documents.find((d) => d.id === editingDocId)?.createdAt || now
            : now,
        updatedAt: now
      };

      await onSaveDocument(newDoc);
      setSelectedDocId(newDoc.id);
      setRightMode('read');
      showNotice(`Saved "${newDoc.title}" (${newDoc.chunks.length} RAG chunks indexed).`);
    } finally {
      setIsSavingDoc(false);
    }
  };

  const handleDeleteCurrentDoc = async (docItem: KnowledgeDocument) => {
    if (docItem.isStarter) return;
    await onDeleteDocument(docItem.id, docItem.workspaceId);
    const remaining = documents.filter((d) => d.id !== docItem.id);
    if (remaining[0]) setSelectedDocId(remaining[0].id);
    showNotice(`Removed "${docItem.title}" from Knowledge Base.`);
  };

  const handleSyncToRepo = async (docItem: KnowledgeDocument) => {
    if (!onSyncDocToRepo) return;
    const targetRepoId = docItem.workspaceId || activeWorkspace?.id;
    if (!targetRepoId) return;
    setSyncingRepoId(docItem.id);
    try {
      await onSyncDocToRepo(docItem, targetRepoId);
      showNotice(`Committed "${docItem.title}" into repository docs/ directory.`);
    } finally {
      setSyncingRepoId(null);
    }
  };

  const handleAskKnowledge = async (e?: React.FormEvent, presetQuestion?: string) => {
    if (e) e.preventDefault();
    const q = (presetQuestion ?? qaQuestion).trim();
    if (!q || isAskingAi) return;
    if (presetQuestion) setQaQuestion(presetQuestion);

    setIsAskingAi(true);
    setQaError(null);

    try {
      const scopeLabel =
        scopeFilter === 'global'
          ? 'Global Team Library'
          : scopeFilter === 'repository'
          ? `Autoship: ${activeWorkspace?.name || 'Active Autoship'}`
          : 'All Knowledge (Global + Autoships)';

      const res = await authedFetch('/api/knowledge/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: q,
          chunks: scopedChunks,
          scopeLabel
        })
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'Knowledge Q&A synthesis failed.');
      }
      setQaResponse({
        answer: data.answer,
        citations: data.citations || [],
        usedEmbeddings: Boolean(data.usedEmbeddings),
        latencyMs: data.latencyMs || 0,
        tokensUsed: data.tokensUsed
      });
    } catch (err: any) {
      setQaError(err.message || 'Could not query Knowledge Base right now.');
    } finally {
      setIsAskingAi(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Bar Contract: Breadcrumbs + Scope Switcher on left, 2 primary actions on right */}
      <div className="bg-white dark:bg-[#182018] border border-[#e2d8cb] dark:border-[#243023] rounded-xl p-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="text-[11px] font-mono text-[#6d7768] dark:text-[#8a9987] flex items-center gap-1.5">
              <span>Arvify</span>
              <span>/</span>
              <span>Knowledge Hub</span>
              <span>/</span>
              <span className="text-[#3d523c] dark:text-[#7da575] font-semibold">
                {scopeFilter === 'global'
                  ? 'Global Team Library'
                  : scopeFilter === 'repository'
                  ? `Autoship: ${activeWorkspace?.name || 'Active'}`
                  : 'All Runbooks & Guides'}
              </span>
            </div>
            <h1 className="text-lg font-bold text-[#1c221b] dark:text-[#f0f5ef] tracking-tight flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-[#3d523c] dark:text-[#7da575]" />
              <span>Engineering Knowledge Base & RAG Memory</span>
            </h1>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setRightMode(rightMode === 'ask' ? 'read' : 'ask')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                rightMode === 'ask'
                  ? 'bg-[#7a1c30] border-[#7a1c30] text-white'
                  : 'bg-[#fbf9f6] dark:bg-[#1f291e] border-[#dcd4c8] dark:border-[#2d3a2c] text-[#7a1c30] dark:text-[#f092a8] hover:border-[#7a1c30]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Ask Knowledge AI</span>
            </button>

            <button
              type="button"
              onClick={openNewDocEditor}
              className="px-3.5 py-1.5 bg-[#3d523c] hover:bg-[#324331] text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Article</span>
            </button>
          </div>
        </div>

        {/* Scope & Topic Filter Toolbar */}
        <div className="mt-4 pt-3 border-t border-[#ece4da] dark:border-[#243023] flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {[
              { id: 'all', label: 'All Scopes' },
              { id: 'global', label: 'Global Team Library' },
              { id: 'repository', label: `Autoship: ${activeWorkspace?.name || 'Active'}` }
            ].map((sc) => (
              <button
                key={sc.id}
                type="button"
                onClick={() => setScopeFilter(sc.id as any)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                  scopeFilter === sc.id
                    ? 'bg-[#3d523c] border-[#3d523c] text-white'
                    : 'bg-[#faf7f2] dark:bg-[#141b14] border-[#ded5c7] dark:border-[#2a3829] text-[#4d574a] dark:text-[#a5b4a2] hover:border-[#3d523c]'
                }`}
              >
                {sc.label}
              </button>
            ))}

            <span className="text-[#dcd4c8] dark:text-[#2a3829] mx-1">|</span>

            {[
              { id: 'all', label: 'All Topics' },
              { id: 'runbooks', label: 'Runbooks' },
              { id: 'security', label: 'Security' },
              { id: 'automations', label: 'Automations' },
              { id: 'apis', label: 'API Specs' },
              { id: 'architecture', label: 'AI & RAG' }
            ].map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  selectedCategory === cat.id
                    ? 'bg-[#efe8dc] dark:bg-[#243023] text-[#1c221b] dark:text-[#f0f5ef] font-semibold'
                    : 'text-[#5e6659] dark:text-[#9aa897] hover:bg-[#faf7f2] dark:hover:bg-[#1e271d]'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-64 shrink-0">
            <Search className="w-3.5 h-3.5 text-[#7d8778] dark:text-[#839380] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter runbooks, specs, tags..."
              className="w-full pl-8 pr-3 py-1.5 bg-[#faf7f2] dark:bg-[#141b14] border border-[#dcd4c8] dark:border-[#2d3a2c] text-xs text-[#1c221b] dark:text-[#f0f5ef] rounded-lg focus:outline-none focus:border-[#3d523c]"
            />
          </div>
        </div>
      </div>

      {/* Main Split Workbench (Single-Elevation 1px Bordered Panels) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left Rail: Compact Document Index (Your Guides vs Starter Guides) */}
        <div className="lg:col-span-5 bg-white dark:bg-[#182018] border border-[#e2d8cb] dark:border-[#243023] rounded-xl overflow-hidden">
          <div className="px-4 py-2.5 border-b border-[#ece4da] dark:border-[#243023] bg-[#fbf9f6] dark:bg-[#151c15] flex items-center justify-between text-[11px] font-mono tabular-nums text-[#5e6659] dark:text-[#9aa897]">
            <span>YOUR GUIDES ({userFilteredDocs.length})</span>
            <span>{scopedChunks.length} RAG CHUNKS</span>
          </div>

          <div className="max-h-[680px] overflow-y-auto">
            {/* Section 1: Your Guides */}
            <div className="px-4 py-2 bg-[#f7faf6] dark:bg-[#192318] border-b border-[#ece4da] dark:border-[#243023] flex items-center justify-between">
              <span className="text-[11px] font-bold text-[#3d523c] dark:text-[#7da575] uppercase tracking-wider">
                Your Guides
              </span>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#edf3ec] dark:bg-[#202d1f] text-[#3d523c] dark:text-[#7da575] border border-[#cdddc9] dark:border-[#344832]">
                Your Work · {userFilteredDocs.length}
              </span>
            </div>

            {userFilteredDocs.length === 0 ? (
              <div className="p-6 text-center space-y-2.5 border-b border-[#ece4da] dark:border-[#243023]">
                <p className="text-xs text-[#5e6659] dark:text-[#9aa897]">
                  You have no custom guides yet.
                </p>
                <button
                  type="button"
                  onClick={openNewDocEditor}
                  className="px-3 py-1.5 bg-[#3d523c] hover:bg-[#324331] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Article</span>
                </button>
              </div>
            ) : (
              <div className="divide-y divide-[#ece4da] dark:divide-[#243023]">
                {userFilteredDocs.map((docItem) => {
                  const Icon = getCategoryIcon(docItem.category);
                  const isSelected = activeDoc?.id === docItem.id && rightMode === 'read';
                  return (
                    <button
                      key={docItem.id}
                      type="button"
                      onClick={() => {
                        setSelectedDocId(docItem.id);
                        setRightMode('read');
                      }}
                      className={`w-full text-left px-4 py-3 transition-colors flex flex-col gap-1.5 ${
                        isSelected
                          ? 'bg-[#f4f7f3] dark:bg-[#1e291d] border-l-4 border-l-[#3d523c] dark:border-l-[#7da575]'
                          : 'hover:bg-[#faf7f2] dark:hover:bg-[#1c241c]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="flex items-center gap-1.5 font-semibold text-[#7a1c30] dark:text-[#f092a8] truncate">
                          <Icon className="w-3.5 h-3.5 text-[#3d523c] dark:text-[#7da575] shrink-0" />
                          <span className="truncate">{docItem.categoryLabel}</span>
                        </span>
                        <span className="font-mono tabular-nums text-[10px] text-[#6d7768] dark:text-[#8a9987] shrink-0">
                          {docItem.scope === 'repository'
                            ? `repo:${docItem.workspaceName || 'linked'}`
                            : 'global'}
                        </span>
                      </div>

                      <div className="text-xs font-bold text-[#1c221b] dark:text-[#f0f5ef] leading-snug">
                        {docItem.title}
                      </div>

                      <div className="text-[11px] text-[#5e6659] dark:text-[#9aa897] line-clamp-2 leading-relaxed">
                        {docItem.summary}
                      </div>

                      <div className="flex items-center justify-between text-[10px] font-mono tabular-nums text-[#6d7768] dark:text-[#8a9987] pt-0.5">
                        <span>
                          {docItem.readTime} · {(docItem.chunks || []).length} chunks
                        </span>
                        <span className="text-[#3d523c] dark:text-[#7da575] font-sans font-semibold flex items-center gap-0.5">
                          Open <ChevronRight className="w-3 h-3" />
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Section 2: Starter Guides (Collapsible Examples) */}
            <div className="px-4 py-2 bg-[#faf7f2] dark:bg-[#141b14] border-y border-[#ece4da] dark:border-[#243023] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold text-[#5e6659] dark:text-[#8fa08d] uppercase tracking-wider">
                  Starter Guides
                </span>
                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-white dark:bg-[#1c241c] text-[#6d7768] dark:text-[#8fa08d] border border-[#ded5c7] dark:border-[#2b382a]">
                  Examples · {exampleFilteredDocs.length}
                </span>
              </div>

              <button
                type="button"
                onClick={toggleHideExampleGuides}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#50584b] dark:text-[#a3b2a0] hover:text-[#1c221b] dark:hover:text-white px-2 py-0.5 rounded-md hover:bg-[#ece6dc] dark:hover:bg-[#202b1f] transition-colors"
              >
                {hideExampleGuides ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                <span>{hideExampleGuides ? 'Show' : 'Hide'}</span>
              </button>
            </div>

            {!hideExampleGuides && (
              <div className="divide-y divide-[#ece4da] dark:divide-[#243023] bg-[#faf7f2]/55 dark:bg-[#141b14]/55">
                {exampleFilteredDocs.length === 0 ? (
                  <p className="p-4 text-center text-[11px] text-[#6d7768] dark:text-[#8a9987]">
                    No starter guides match this filter.
                  </p>
                ) : (
                  exampleFilteredDocs.map((docItem) => {
                    const Icon = getCategoryIcon(docItem.category);
                    const isSelected = activeDoc?.id === docItem.id && rightMode === 'read';
                    return (
                      <button
                        key={docItem.id}
                        type="button"
                        onClick={() => {
                          setSelectedDocId(docItem.id);
                          setRightMode('read');
                        }}
                        className={`w-full text-left px-4 py-3 transition-colors flex flex-col gap-1.5 ${
                          isSelected
                            ? 'bg-[#f4f7f3] dark:bg-[#1e291d] border-l-4 border-l-[#3d523c] dark:border-l-[#7da575]'
                            : 'hover:bg-[#f4efe7]/70 dark:hover:bg-[#1b231b]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="flex items-center gap-1.5 font-semibold text-[#7a1c30] dark:text-[#f092a8] truncate">
                            <Icon className="w-3.5 h-3.5 text-[#3d523c] dark:text-[#7da575] shrink-0" />
                            <span className="truncate">{docItem.categoryLabel}</span>
                          </span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded bg-[#f4efe7] dark:bg-[#222d21] text-[#6d7768] dark:text-[#8fa08d] border border-[#ded5c7] dark:border-[#2e3d2d]">
                              Example
                            </span>
                            <span className="font-mono tabular-nums text-[10px] text-[#6d7768] dark:text-[#8a9987]">
                              {docItem.scope === 'repository'
                                ? `repo:${docItem.workspaceName || 'linked'}`
                                : 'global'}
                            </span>
                          </div>
                        </div>

                        <div className="text-xs font-semibold text-[#2d332a] dark:text-[#dce6db] leading-snug">
                          {docItem.title}
                        </div>

                        <div className="text-[11px] text-[#5e6659] dark:text-[#9aa897] line-clamp-2 leading-relaxed">
                          {docItem.summary}
                        </div>

                        <div className="flex items-center justify-between text-[10px] font-mono tabular-nums text-[#6d7768] dark:text-[#8a9987] pt-0.5">
                          <span>
                            {docItem.readTime} · {(docItem.chunks || []).length} chunks
                          </span>
                          <span className="text-[#3d523c] dark:text-[#7da575] font-sans font-semibold flex items-center gap-0.5">
                            Open <ChevronRight className="w-3 h-3" />
                          </span>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right Viewport: Reader OR Author/Import OR Ask Knowledge AI */}
        <div className="lg:col-span-7 bg-white dark:bg-[#182018] border border-[#e2d8cb] dark:border-[#243023] rounded-xl p-5 space-y-5">
          {/* MODE 1: ASK KNOWLEDGE AI (Grounded RAG Q&A) */}
          {rightMode === 'ask' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-[#ece4da] dark:border-[#243023]">
                <div>
                  <h2 className="text-sm font-bold text-[#1c221b] dark:text-[#f0f5ef] flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#7a1c30] dark:text-[#f092a8]" />
                    <span>Ask Knowledge AI (Citation-Grounded)</span>
                  </h2>
                  <p className="text-[11px] text-[#5e6659] dark:text-[#9aa897] font-mono tabular-nums mt-0.5">
                    Searching {filteredDocs.length} documents · {scopedChunks.length} indexed passages
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setRightMode('read')}
                  className="p-1.5 rounded-lg text-[#6d7768] hover:text-[#1c221b] dark:hover:text-[#f0f5ef]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleAskKnowledge} className="flex items-center gap-2">
                <input
                  type="text"
                  value={qaQuestion}
                  onChange={(e) => setQaQuestion(e.target.value)}
                  placeholder="Ask about webhook idempotency, Vault keys, API contracts, or repo runbooks..."
                  className="flex-1 px-3 py-2 bg-[#faf7f2] dark:bg-[#141b14] border border-[#dcd4c8] dark:border-[#2d3a2c] text-xs text-[#1c221b] dark:text-[#f0f5ef] rounded-lg focus:outline-none focus:border-[#3d523c]"
                />
                <button
                  type="submit"
                  disabled={isAskingAi || !qaQuestion.trim()}
                  className="px-3.5 py-2 bg-[#7a1c30] hover:bg-[#8c223a] disabled:opacity-50 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{isAskingAi ? 'Retrieving...' : 'Ask'}</span>
                </button>
              </form>

              <div className="flex items-center gap-2 flex-wrap text-[11px]">
                {[
                  'How do we prevent duplicate webhook executions?',
                  'How does Zero-Knowledge Vault derive encryption keys?',
                  'What error format should integration APIs return?'
                ].map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => handleAskKnowledge(undefined, sample)}
                    className="px-2.5 py-1 rounded-md border border-[#ded5c7] dark:border-[#2a3829] bg-[#fbf9f6] dark:bg-[#141b14] text-[#4d574a] dark:text-[#a5b4a2] hover:border-[#3d523c] text-left"
                  >
                    {sample}
                  </button>
                ))}
              </div>

              {isAskingAi && (
                <div className="space-y-2.5 py-4 border-t border-[#ece4da] dark:border-[#243023]">
                  <div className="h-4 w-2/3 bg-[#efe8dc] dark:bg-[#243023] rounded animate-pulse" />
                  <div className="h-3.5 w-full bg-[#f4efe7] dark:bg-[#1f291e] rounded animate-pulse" />
                  <div className="h-3.5 w-5/6 bg-[#f4efe7] dark:bg-[#1f291e] rounded animate-pulse" />
                </div>
              )}

              {qaError && (
                <div className="p-3 rounded-lg border border-[#f5c6cb] dark:border-[#521825] bg-[#fdf2f4] dark:bg-[#2d181e] text-xs text-[#7a1c30] dark:text-[#f092a8]">
                  {qaError}
                </div>
              )}

              {qaResponse && !isAskingAi && (
                <div className="space-y-4 pt-3 border-t border-[#ece4da] dark:border-[#243023]">
                  <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-[#5e6659] dark:text-[#9aa897]">
                    <span className="text-[#3d523c] dark:text-[#7da575] font-semibold">
                      Grounded Answer ({qaResponse.usedEmbeddings ? 'gemini-embedding-2 + lexical' : 'lexical retrieval'})
                    </span>
                    <span>
                      {qaResponse.latencyMs}ms · {qaResponse.citations.length} citations
                    </span>
                  </div>

                  <div className="p-4 rounded-lg bg-[#fbf9f6] dark:bg-[#141b14] border border-[#e7dfd5] dark:border-[#243023] text-xs text-[#1c221b] dark:text-[#e6efe5] leading-relaxed whitespace-pre-wrap">
                    {qaResponse.answer}
                  </div>

                  {qaResponse.citations.length > 0 && (
                    <div className="space-y-2">
                      <h4 className="text-[11px] font-bold uppercase tracking-wider text-[#3d523c] dark:text-[#7da575]">
                        Cited Source Passages
                      </h4>
                      <div className="divide-y divide-[#ece4da] dark:divide-[#243023] border border-[#e2d8cb] dark:border-[#243023] rounded-lg">
                        {qaResponse.citations.map((cite) => (
                          <button
                            key={cite.chunkId}
                            type="button"
                            onClick={() => {
                              setSelectedDocId(cite.docId);
                              setRightMode('read');
                            }}
                            className="w-full text-left p-3 hover:bg-[#faf7f2] dark:hover:bg-[#1c241c] transition-colors space-y-1"
                          >
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="font-bold text-[#1c221b] dark:text-[#f0f5ef]">
                                {cite.docTitle}
                              </span>
                              <span className="font-mono tabular-nums text-[10px] text-[#7a1c30] dark:text-[#f092a8]">
                                {cite.scope === 'repository'
                                  ? `repo:${cite.workspaceName || 'linked'}`
                                  : 'global'}{' '}
                                · score {cite.score.toFixed(2)}
                              </span>
                            </div>
                            <p className="text-[11px] text-[#5e6659] dark:text-[#9aa897] line-clamp-2">
                              “{cite.excerpt}…”
                            </p>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* MODE 2: AUTHOR / IMPORT KNOWLEDGE ARTICLE */}
          {rightMode === 'edit' && (
            <form onSubmit={handleSaveForm} className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-[#ece4da] dark:border-[#243023]">
                <h2 className="text-sm font-bold text-[#1c221b] dark:text-[#f0f5ef]">
                  {editingDocId ? 'Edit Knowledge Base Article' : 'Create or Import Knowledge Article'}
                </h2>
                <div className="flex items-center gap-2">
                  <label className="px-2.5 py-1 rounded-md border border-[#dcd4c8] dark:border-[#2d3a2c] text-[11px] font-semibold text-[#3d523c] dark:text-[#7da575] cursor-pointer hover:bg-[#faf7f2] dark:hover:bg-[#1e271d] flex items-center gap-1 whitespace-nowrap">
                    <Upload className="w-3 h-3" />
                    <span>Import .md/.json</span>
                    <input
                      type="file"
                      accept=".md,.txt,.json,.yml,.yaml"
                      onChange={handleImportMarkdownFile}
                      className="hidden"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => setRightMode('read')}
                    className="p-1 text-[#6d7768] hover:text-[#1c221b]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-[#5e6659] dark:text-[#9aa897] mb-1">
                    Title
                  </label>
                  <input
                    type="text"
                    required
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    placeholder="e.g. Stripe Billing Webhook Retry & Dead-Letter Runbook"
                    className="w-full px-3 py-1.5 bg-[#faf7f2] dark:bg-[#141b14] border border-[#dcd4c8] dark:border-[#2d3a2c] rounded-lg focus:outline-none focus:border-[#3d523c]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#5e6659] dark:text-[#9aa897] mb-1">
                    Library Scope
                  </label>
                  <select
                    value={formScope}
                    onChange={(e) => setFormScope(e.target.value as KnowledgeScope)}
                    className="w-full px-3 py-1.5 bg-[#faf7f2] dark:bg-[#141b14] border border-[#dcd4c8] dark:border-[#2d3a2c] rounded-lg focus:outline-none focus:border-[#3d523c]"
                  >
                    <option value="repository">Repository-Linked Runbook</option>
                    <option value="global">Global Team Library</option>
                  </select>
                </div>

                {formScope === 'repository' ? (
                  <div>
                    <label className="block text-[11px] font-semibold text-[#5e6659] dark:text-[#9aa897] mb-1">
                      Linked Repository
                    </label>
                    <select
                      value={formWorkspaceId}
                      onChange={(e) => setFormWorkspaceId(e.target.value)}
                      className="w-full px-3 py-1.5 bg-[#faf7f2] dark:bg-[#141b14] border border-[#dcd4c8] dark:border-[#2d3a2c] rounded-lg focus:outline-none focus:border-[#3d523c]"
                    >
                      {workspaces.map((ws) => (
                        <option key={ws.id} value={ws.id}>
                          {ws.name}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div>
                    <label className="block text-[11px] font-semibold text-[#5e6659] dark:text-[#9aa897] mb-1">
                      Difficulty
                    </label>
                    <select
                      value={formDifficulty}
                      onChange={(e) => setFormDifficulty(e.target.value as any)}
                      className="w-full px-3 py-1.5 bg-[#faf7f2] dark:bg-[#141b14] border border-[#dcd4c8] dark:border-[#2d3a2c] rounded-lg focus:outline-none focus:border-[#3d523c]"
                    >
                      <option value="Beginner">Beginner</option>
                      <option value="Intermediate">Intermediate</option>
                      <option value="Advanced">Advanced</option>
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-[11px] font-semibold text-[#5e6659] dark:text-[#9aa897] mb-1">
                    Topic Category
                  </label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value as KnowledgeCategory)}
                    className="w-full px-3 py-1.5 bg-[#faf7f2] dark:bg-[#141b14] border border-[#dcd4c8] dark:border-[#2d3a2c] rounded-lg focus:outline-none focus:border-[#3d523c]"
                  >
                    <option value="runbooks">Operational Runbooks</option>
                    <option value="security">Security & Secrets</option>
                    <option value="automations">Automations & n8n</option>
                    <option value="apis">API Engineering</option>
                    <option value="architecture">AI & Architecture</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#5e6659] dark:text-[#9aa897] mb-1">
                    Tags (comma separated)
                  </label>
                  <input
                    type="text"
                    value={formTags}
                    onChange={(e) => setFormTags(e.target.value)}
                    placeholder="n8n, webhook, triage"
                    className="w-full px-3 py-1.5 bg-[#faf7f2] dark:bg-[#141b14] border border-[#dcd4c8] dark:border-[#2d3a2c] rounded-lg focus:outline-none focus:border-[#3d523c]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-[#5e6659] dark:text-[#9aa897] mb-1">
                    Summary
                  </label>
                  <input
                    type="text"
                    value={formSummary}
                    onChange={(e) => setFormSummary(e.target.value)}
                    placeholder="Concise 1-sentence description for search & agent discovery"
                    className="w-full px-3 py-1.5 bg-[#faf7f2] dark:bg-[#141b14] border border-[#dcd4c8] dark:border-[#2d3a2c] rounded-lg focus:outline-none focus:border-[#3d523c]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] font-semibold text-[#5e6659] dark:text-[#9aa897]">
                      Markdown Content (Automatically chunked for RAG)
                    </label>
                    <span className="text-[10px] font-mono tabular-nums text-[#6d7768]">
                      ~{Math.ceil((formMarkdown || '').length / 750)} chunks
                    </span>
                  </div>
                  <textarea
                    rows={10}
                    required
                    value={formMarkdown}
                    onChange={(e) => {
                      setFormMarkdown(e.target.value);
                      if (secretScanBanner) setSecretScanBanner(null);
                    }}
                    className="w-full p-3 bg-[#191c18] text-[#f0f5ef] font-mono text-xs rounded-lg border border-[#2d3a2c] focus:outline-none focus:border-[#5b8753]"
                  />
                </div>
              </div>

              {secretScanBanner && (
                <div className="p-3 rounded-lg bg-[#fdf2f4] dark:bg-[#2d181e] border border-[#f5c6cb] dark:border-[#521825] text-xs space-y-2">
                  <div className="flex items-center gap-2 font-bold text-[#7a1c30] dark:text-[#f092a8]">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>Credential Pattern Detected — Blocked Before Indexing</span>
                  </div>
                  <p className="text-[11px] text-[#7a1c30] dark:text-[#f092a8]">
                    {secretScanBanner.join(' ')} Never store raw keys in Knowledge Base documents.
                  </p>
                  <button
                    type="button"
                    onClick={handleSanitizeEditorSecrets}
                    className="px-3 py-1 bg-[#7a1c30] text-white text-[11px] font-semibold rounded-md"
                  >
                    Auto-Redact Sensitive Tokens
                  </button>
                </div>
              )}

              <div className="flex items-center justify-between pt-3 border-t border-[#ece4da] dark:border-[#243023]">
                <label className="flex items-center gap-2 text-xs text-[#5e6659] dark:text-[#9aa897] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formIsPublic}
                    onChange={(e) => setFormIsPublic(e.target.checked)}
                    className="rounded border-[#dcd4c8]"
                  />
                  <span>Visible to shared repository collaborators</span>
                </label>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setRightMode('read')}
                    className="px-3 py-1.5 rounded-lg border border-[#dcd4c8] dark:border-[#2d3a2c] text-xs font-medium text-[#5e6659] dark:text-[#9aa897]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingDoc}
                    className="px-4 py-1.5 bg-[#3d523c] hover:bg-[#324331] disabled:opacity-50 text-white text-xs font-semibold rounded-lg whitespace-nowrap"
                  >
                    {isSavingDoc ? 'Indexing & Saving...' : 'Save & Index Article'}
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* MODE 3: DOCUMENT READER */}
          {rightMode === 'read' && activeDoc && (
            <div className="space-y-5">
              <div className="space-y-2.5 pb-4 border-b border-[#ece4da] dark:border-[#243023]">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2 text-xs flex-wrap">
                    <span className="px-2 py-0.5 rounded bg-[#f4ecef] dark:bg-[#351821] text-[#7a1c30] dark:text-[#f092a8] font-semibold text-[11px]">
                      {activeDoc.categoryLabel}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                        isDemoKnowledgeDoc(activeDoc)
                          ? 'bg-[#f4efe7] dark:bg-[#222d21] text-[#6d7768] dark:text-[#8fa08d] border-[#ded5c7] dark:border-[#2e3d2d]'
                          : 'bg-[#edf3ec] dark:bg-[#202d1f] text-[#3d523c] dark:text-[#7da575] border-[#cdddc9] dark:border-[#344832]'
                      }`}
                    >
                      {isDemoKnowledgeDoc(activeDoc) ? 'Starter Example' : 'Your Guide'}
                    </span>
                    <span className="flex items-center gap-1 font-mono text-[11px] text-[#3d523c] dark:text-[#7da575]">
                      {activeDoc.scope === 'repository' ? (
                        <>
                          <FolderGit2 className="w-3.5 h-3.5" />
                          <span>{activeDoc.workspaceName || 'Repository Runbook'}</span>
                        </>
                      ) : (
                        <>
                          <Globe className="w-3.5 h-3.5" />
                          <span>Global Team Library</span>
                        </>
                      )}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 text-[11px] font-mono tabular-nums text-[#6d7768] dark:text-[#8a9987]">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" /> {activeDoc.readTime}
                    </span>
                    <span>·</span>
                    <span>{(activeDoc.chunks || []).length} RAG chunks</span>
                  </div>
                </div>

                <h2 className="text-lg font-bold text-[#1c221b] dark:text-[#f0f5ef] leading-tight">
                  {activeDoc.title}
                </h2>
                <p className="text-xs text-[#4d574a] dark:text-[#a5b4a2] leading-relaxed">
                  {activeDoc.summary}
                </p>

                {/* Action Bar for Authored / Repo-Linked Docs */}
                <div className="flex items-center justify-between gap-2 pt-2 flex-wrap">
                  <span className="text-[11px] font-mono text-[#6d7768] dark:text-[#8a9987]">
                    Author: {activeDoc.authorName} · Updated {activeDoc.updatedAt.slice(0, 10)}
                  </span>

                  <div className="flex items-center gap-2">
                    {onSyncDocToRepo && (activeDoc.workspaceId || activeWorkspace?.id) && (
                      <button
                        type="button"
                        onClick={() => handleSyncToRepo(activeDoc)}
                        disabled={syncingRepoId === activeDoc.id}
                        className="px-2.5 py-1 rounded-md border border-[#dcd4c8] dark:border-[#2d3a2c] text-[11px] font-semibold text-[#3d523c] dark:text-[#7da575] hover:bg-[#faf7f2] dark:hover:bg-[#1e271d] flex items-center gap-1 whitespace-nowrap"
                      >
                        <GitCommit className="w-3 h-3" />
                        <span>
                          {syncingRepoId === activeDoc.id ? 'Committing...' : 'Sync to Repo docs/'}
                        </span>
                      </button>
                    )}

                    {!activeDoc.isStarter && (
                      <>
                        <button
                          type="button"
                          onClick={() => openEditDocEditor(activeDoc)}
                          className="px-2.5 py-1 rounded-md border border-[#dcd4c8] dark:border-[#2d3a2c] text-[11px] font-semibold text-[#4d574a] dark:text-[#a5b4a2] hover:border-[#3d523c] flex items-center gap-1 whitespace-nowrap"
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteCurrentDoc(activeDoc)}
                          className="px-2.5 py-1 rounded-md border border-[#f5c6cb] dark:border-[#521825] text-[11px] font-semibold text-[#7a1c30] dark:text-[#f092a8] hover:bg-[#fdf2f4] dark:hover:bg-[#2d181e] flex items-center gap-1 whitespace-nowrap"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Delete</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Structured Sections for Starter Guides or Rich Markdown View for Authored Runbooks */}
              {activeDoc.keyPoints && activeDoc.keyPoints.length > 0 ? (
                <>
                  <div className="space-y-2">
                    <h4 className="text-[11px] font-bold uppercase tracking-wider text-[#3d523c] dark:text-[#7da575]">
                      Key Engineering Specifications
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {activeDoc.keyPoints.map((pt, i) => (
                        <div
                          key={i}
                          className="p-2.5 rounded-lg bg-[#faf7f2] dark:bg-[#141b14] border border-[#eadecf] dark:border-[#222d21] text-xs text-[#2b3329] dark:text-[#d3ddd0] flex items-start gap-2"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#3d523c] dark:text-[#7da575] shrink-0 mt-0.5" />
                          <span>{pt}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {activeDoc.codeExample && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] font-bold text-[#3d523c] dark:text-[#7da575] uppercase tracking-wider">
                        <span className="flex items-center gap-1.5">
                          <Terminal className="w-3.5 h-3.5" /> Snippet ({activeDoc.codeExample.language})
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyCode(activeDoc.codeExample!.code)}
                          className="flex items-center gap-1 text-[11px] font-semibold text-[#7a1c30] dark:text-[#f092a8] hover:underline"
                        >
                          {copiedCode ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                          <span>{copiedCode ? 'Copied' : 'Copy Code'}</span>
                        </button>
                      </div>
                      <div className="bg-[#191c18] text-[#f0f5ef] p-3.5 rounded-lg border border-[#2d3a2c] text-xs font-mono overflow-x-auto leading-relaxed">
                        <pre>{activeDoc.codeExample.code}</pre>
                      </div>
                    </div>
                  )}

                  {activeDoc.bestPractices && (
                    <div className="space-y-2">
                      <h4 className="text-[11px] font-bold uppercase tracking-wider text-[#3d523c] dark:text-[#7da575]">
                        Production Best Practices
                      </h4>
                      <ul className="space-y-1.5 text-xs text-[#384335] dark:text-[#cdd7cb]">
                        {activeDoc.bestPractices.map((bp, i) => (
                          <li key={i} className="flex items-start gap-2">
                            <span className="text-[#7a1c30] dark:text-[#f092a8] font-bold">•</span>
                            <span>{bp}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-[11px] font-bold uppercase tracking-wider text-[#3d523c] dark:text-[#7da575]">
                      Runbook & Specification Content
                    </h4>
                    <button
                      type="button"
                      onClick={() => handleCopyCode(activeDoc.markdownContent)}
                      className="text-[11px] font-semibold text-[#7a1c30] dark:text-[#f092a8] flex items-center gap-1 hover:underline"
                    >
                      {copiedCode ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedCode ? 'Copied' : 'Copy Markdown'}</span>
                    </button>
                  </div>
                  <div className="p-4 rounded-lg bg-[#fbf9f6] dark:bg-[#141b14] border border-[#e7dfd5] dark:border-[#243023] text-xs text-[#1c221b] dark:text-[#d8e3d6] font-mono leading-relaxed whitespace-pre-wrap overflow-x-auto">
                    {activeDoc.markdownContent}
                  </div>
                </div>
              )}

              {/* Indexed Passages Inspection & Deep Link Footer */}
              <div className="pt-4 border-t border-[#ece4da] dark:border-[#243023] flex items-center justify-between flex-wrap gap-3">
                <div className="flex items-center gap-2 flex-wrap">
                  {(activeDoc.tags || []).slice(0, 5).map((tag) => (
                    <span
                      key={tag}
                      className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#f2ede4] dark:bg-[#243023] text-[#4d574a] dark:text-[#a5b4a2]"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>

                {activeDoc.suggestedTool && onNavigateSection && (
                  <button
                    type="button"
                    onClick={() => onNavigateSection(activeDoc.suggestedTool!.sectionKey)}
                    className="px-3.5 py-1.5 bg-[#3d523c] hover:bg-[#486047] text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-colors whitespace-nowrap"
                  >
                    <span>{activeDoc.suggestedTool.label}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {statusFeedback && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#191c18] border border-[#3d523c] text-white px-4 py-2 rounded-lg text-xs font-mono shadow-xl flex items-center gap-2">
          <CheckCircle2 className="w-3.5 h-3.5 text-[#7da575]" />
          <span>{statusFeedback}</span>
        </div>
      )}
    </div>
  );
};
