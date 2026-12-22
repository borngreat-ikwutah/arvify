import React, { useState } from 'react';
import {
  Workflow,
  Search,
  Filter,
  Plus,
  Play,
  Download,
  Upload,
  Share2,
  Tag,
  Sparkles,
  Layers,
  ArrowRight,
  ExternalLink,
  ChevronRight,
  ShieldCheck,
  Check,
  Server,
  FolderPlus,
  Clock,
  Radio,
  FileCode,
  X,
  Copy,
  Globe,
  EyeOff,
  Eye,
  Lock
} from 'lucide-react';
import { Trash2, AlertCircle } from 'lucide-react';
import { N8nWorkflow, ProjectWorkspace, ExecutionRun, WorkspaceVisibility } from '../../types';
import { parseAnyAutomationFile } from '../../services/platformAdapters';
import { splitWorkflows, isDemoWorkspace } from '../../utils/workItems';
import { EXAMPLE_WORKFLOWS } from '../../data/examples';
import { exportArvifyWorkflowJson } from '../../utils/workflowExport';

interface WorkflowLibraryProps {
  workflows: N8nWorkflow[];
  workspaces?: ProjectWorkspace[];
  activeWorkspace?: ProjectWorkspace;
  onSelectWorkflowForStudio: (workflow: N8nWorkflow) => void;
  onNavigateSection: (sectionKey: string) => void;
  onSaveWorkflow?: (workflow: N8nWorkflow) => void;
  onDeleteWorkflow?: (workflowId: string) => void;
  onRecordExecutionRun?: (run: ExecutionRun) => void;
  onExportTemplate?: (workflow: N8nWorkflow) => void;
  onCloneWorkflow?: (workflow: N8nWorkflow) => void;
  onShareWorkflow?: (
    workflow: N8nWorkflow,
    visibility: WorkspaceVisibility,
    autoRedact?: boolean
  ) => Promise<{ ok: boolean; shareUrl?: string; error?: string }>;
  unopenedWorkflowIds?: string[];
  hideExampleWorkflows?: boolean;
  onToggleHideExampleWorkflows?: () => void;
  onOpenNewWorkflow?: () => void;
}

export const WorkflowLibrary: React.FC<WorkflowLibraryProps> = ({
  workflows,
  workspaces = [],
  activeWorkspace,
  onSelectWorkflowForStudio,
  onNavigateSection,
  onSaveWorkflow,
  onDeleteWorkflow,
  onExportTemplate,
  onCloneWorkflow,
  onShareWorkflow,
  unopenedWorkflowIds = [],
  hideExampleWorkflows: controlledHideExamples,
  onToggleHideExampleWorkflows,
  onOpenNewWorkflow
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [localHideExamples, setLocalHideExamples] = useState(false);
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const [workflowToDelete, setWorkflowToDelete] = useState<N8nWorkflow | null>(null);
  const [sharingWfId, setSharingWfId] = useState<string | null>(null);

  const isExamplesHidden = controlledHideExamples ?? localHideExamples;
  const handleToggleExamples = () => {
    if (onToggleHideExampleWorkflows) onToggleHideExampleWorkflows();
    else setLocalHideExamples((prev) => !prev);
  };

  const unopenedSet = new Set(unopenedWorkflowIds);
  const { userWorkflows } = splitWorkflows(workflows, unopenedWorkflowIds);
  const exampleWorkflows = EXAMPLE_WORKFLOWS;

  const categories = [
    { id: 'all', label: 'All Categories' },
    { id: 'DevOps & SRE', label: 'Tech & Alerts' },
    { id: 'Customer Ops', label: 'Customer Support' },
    { id: 'Data & AI', label: 'Data & AI' },
    { id: 'Fintech', label: 'Finance' },
    { id: 'Security & Auth', label: 'Security' }
  ];

  const handleToggleActive = (wf: N8nWorkflow) => {
    if (onSaveWorkflow) {
      onSaveWorkflow({
        ...wf,
        active: !wf.active,
        updatedAt: new Date().toISOString()
      });
    }
  };

  const matchesFilters = (w: N8nWorkflow) => {
    const matchesSearch =
      w.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      w.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (w.tags && w.tags.some((t) => t.toLowerCase().includes(searchQuery.toLowerCase())));

    const matchesCategory =
      selectedCategory === 'all' ||
      (w.category && w.category.toLowerCase() === selectedCategory.toLowerCase());

    return matchesSearch && matchesCategory;
  };

  const filteredUserWorkflows = userWorkflows.filter(matchesFilters);
  const filteredExampleWorkflows = exampleWorkflows.filter(matchesFilters);

  // Handle Export Workflow JSON (Arvify canonical format, zero secrets)
  const handleExportJson = (wf: N8nWorkflow) => {
    const res = exportArvifyWorkflowJson(wf);
    const blob = new Blob([res.content], { type: res.mimeType });
    const url = URL.createObjectURL(blob);
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', url);
    downloadAnchor.setAttribute('download', res.filename);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    URL.revokeObjectURL(url);
    setImportNotice(`Exported "${res.filename}" (no secrets included).`);
  };

  // Export all user workflows (or active filtered set) as a single JSON bundle without secrets
  const handleExportAllJson = () => {
    const targetList = filteredUserWorkflows.length > 0 ? filteredUserWorkflows : userWorkflows;
    if (targetList.length === 0) {
      setImportNotice('Create or import a workflow first before exporting.');
      return;
    }
    if (targetList.length === 1) {
      handleExportJson(targetList[0]);
      return;
    }
    const bundle = {
      format: 'arvify-workflow-bundle',
      version: '1.0',
      exportedAt: new Date().toISOString(),
      count: targetList.length,
      workflows: targetList.map((w) => exportArvifyWorkflowJson(w).data),
      notes: 'Exported from Arvify without secrets.'
    };
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `arvify-workflows-${targetList.length}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setImportNotice(`Exported ${targetList.length} workflows (no secrets included).`);
  };

  // Handle Import Workflow (n8n JSON, Make Blueprint JSON, Zapier JSON, Dify YAML)
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const rawText = String(event.target?.result || '');
        const imported = parseAnyAutomationFile(rawText, file.name);
        const nowIso = new Date().toISOString();
        const newWf: N8nWorkflow = {
          ...imported.workflow,
          id: `wf_import_${Date.now()}`,
          workspaceId: activeWorkspace && !isDemoWorkspace(activeWorkspace) ? activeWorkspace.id : 'personal',
          source: 'user',
          isDemo: false,
          createdAt: nowIso,
          updatedAt: nowIso
        };

        if (onSaveWorkflow) {
          onSaveWorkflow(newWf);
        }
        const warnNote =
          imported.redactedCount > 0
            ? ` (${imported.redactedCount} secret key(s) removed automatically for safety)`
            : '';
        setImportNotice(
          `Imported "${newWf.name}" from ${imported.platform.toUpperCase()} (${newWf.nodes.length} steps)${warnNote}.`
        );
      } catch (err: any) {
        setImportNotice(
          `Could not import file: ${err?.message || 'Please upload a valid n8n, Make, Zapier, or Dify workflow file.'}`
        );
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleQuickShare = async (wf: N8nWorkflow) => {
    const targetVisibility: WorkspaceVisibility =
      wf.visibility === 'public' || wf.isPublic ? 'public' : wf.visibility === 'unlisted' ? 'unlisted' : 'public';
    if (onShareWorkflow) {
      setSharingWfId(wf.id);
      try {
        const result = await onShareWorkflow(wf, targetVisibility);
        if (result.ok) {
          setImportNotice(`Public link copied for "${wf.name}"!`);
        } else if (result.error) {
          setImportNotice(result.error);
        }
      } finally {
        setSharingWfId(null);
      }
    } else {
      const shareUrl = `${window.location.origin}/?workflow=${encodeURIComponent(wf.id)}`;
      navigator.clipboard?.writeText(shareUrl);
      setImportNotice(`Copied link for "${wf.name}"!`);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-[#fbf9f6] dark:bg-[#182018] border border-[#e5dcd0] dark:border-[#243023] rounded-2xl p-6 shadow-warm-md">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="p-2.5 rounded-xl bg-[#3d523c] text-white shadow-olive-cta">
              <Workflow className="w-5 h-5" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold text-[#1c221b] dark:text-[#f0f5ef] tracking-tight">
                  Workflows
                </h1>
                <span className="text-xs px-2 py-0.5 rounded-full bg-[#eaf1e9] text-[#3d523c] dark:bg-[#202c1f] dark:text-[#86b37e] font-bold tabular-nums">
                  {userWorkflows.length} Your Work
                </span>
              </div>
              <p className="text-xs text-[#50584b] dark:text-[#a3b2a0] mt-0.5">
                Build and manage your own workflows, kept separate from starter examples.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <label className="cursor-pointer px-3.5 py-2 bg-[#f4f0e8] hover:bg-[#eadecf] dark:bg-[#202c1f] text-[#3d523c] dark:text-[#86b37e] border border-[#ded5c7] dark:border-[#2e3e2d] text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0">
              <Upload className="w-3.5 h-3.5" />
              <span>Import JSON</span>
              <input type="file" accept=".json,.yml,.yaml" onChange={handleFileUpload} className="hidden" />
            </label>

            <button
              type="button"
              disabled={userWorkflows.length === 0}
              onClick={handleExportAllJson}
              title={userWorkflows.length === 0 ? 'Create or import a workflow first' : 'Export workflow(s) as JSON without secrets'}
              className="px-3.5 py-2 bg-[#faf7f2] hover:bg-[#eadecf] dark:bg-[#1c261c] dark:hover:bg-[#243223] disabled:opacity-45 disabled:cursor-not-allowed text-[#1c221b] dark:text-[#f0f5ef] border border-[#ded5c7] dark:border-[#2e3e2d] text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5 text-[#3d523c] dark:text-[#86b37e]" />
              <span>Export JSON</span>
            </button>

            <button
              onClick={() => (onOpenNewWorkflow ? onOpenNewWorkflow() : onNavigateSection('automation'))}
              className="px-4 py-2 bg-[#3d523c] hover:bg-[#324331] text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 shadow-olive-cta transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Workflow</span>
            </button>
          </div>
        </div>

        {/* Filter Controls Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mt-5 pt-4 border-t border-[#ece4da] dark:border-[#243023]">
          <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
            {categories.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-3 py-1.5 rounded-xl font-medium transition-colors shrink-0 ${
                  selectedCategory === cat.id
                    ? 'bg-[#3d523c] text-white'
                    : 'bg-white dark:bg-[#1c241c] text-[#5e6659] dark:text-[#9aa897] border border-[#ded5c7] dark:border-[#2a3829] hover:bg-[#ece6dc]'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-3.5 h-3.5 text-[#7d8778] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search workflows..."
                className="w-full pl-8 pr-3 py-1.5 bg-white dark:bg-[#1f291e] border border-[#dcd4c8] dark:border-[#2d3a2c] text-xs text-[#1c221b] dark:text-[#f0f5ef] rounded-xl focus:outline-none focus:border-[#3d523c]"
              />
            </div>
          </div>
        </div>
      </div>

      {importNotice && (
        <div className="p-3 bg-[#eaf1e9] dark:bg-[#202c1f] border border-[#cdddc9] dark:border-[#384936] text-[#3d523c] dark:text-[#7da575] text-xs font-semibold rounded-xl flex items-center justify-between">
          <span>{importNotice}</span>
          <button onClick={() => setImportNotice(null)} className="text-[#5e6659] hover:text-[#1c221b]">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Section 1: Your Work (Primary) */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#3d523c] dark:text-[#86b37e]">
              Your Work
            </h2>
            <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#eaf1e9] dark:bg-[#202c1f] text-[#3d523c] dark:text-[#86b37e] tabular-nums">
              {userWorkflows.length}
            </span>
          </div>
        </div>

        {userWorkflows.length === 0 ? (
          <div className="p-8 rounded-2xl bg-[#fbf9f6] dark:bg-[#182018] border-2 border-dashed border-[#d7ccb8] dark:border-[#2e3c2d] text-center space-y-3.5 shadow-warm-sm">
            <div className="w-11 h-11 rounded-2xl bg-[#eaf1e9] dark:bg-[#202c1f] text-[#3d523c] dark:text-[#86b37e] flex items-center justify-center mx-auto">
              <Workflow className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef]">
                You have no workflows yet. Create your first one.
              </h3>
              <p className="text-xs text-[#50584b] dark:text-[#a3b2a0]">
                Start from scratch or copy one of the examples below to make it yours.
              </p>
            </div>
            <button
              type="button"
              onClick={() => (onOpenNewWorkflow ? onOpenNewWorkflow() : onNavigateSection('automation'))}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-[#3d523c] hover:bg-[#324331] text-white text-xs font-bold rounded-xl shadow-olive-cta transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>New Workflow</span>
            </button>
          </div>
        ) : filteredUserWorkflows.length === 0 ? (
          <div className="p-6 rounded-2xl bg-white dark:bg-[#182018] border border-[#e5dcd0] dark:border-[#243023] text-center text-xs text-[#50584b] dark:text-[#a3b2a0]">
            No workflows in Your Work match your current search or category filter.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredUserWorkflows.map((wf) => {
              const isNew = unopenedSet.has(wf.id);
              return (
                <div
                  key={wf.id}
                  className={`p-5 rounded-2xl arvify-card-interactive flex flex-col justify-between space-y-4 ${
                    isNew
                      ? 'bg-[#fdf8eb] dark:bg-[#242416] border-2 border-[#b4691e]/80 dark:border-[#e29a4b]/80 shadow-warm-md'
                      : 'bg-white dark:bg-[#182018] border border-[#e5dcd0] dark:border-[#243023] shadow-warm-sm hover:border-[#3d523c]/50'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-sm font-bold text-[#1c221b] dark:text-[#f0f5ef] truncate">
                            {wf.name}
                          </h3>
                          {isNew && (
                            <span className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-md bg-[#852137] text-white shadow-2xs shrink-0">
                              New
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 flex-wrap mt-1 text-[10px] text-[#7d8778] font-mono">
                          {wf.source === 'cluster' ? (
                            <span className="flex items-center gap-1 text-[#3d523c] dark:text-[#7da575] font-semibold">
                              <span className="w-1.5 h-1.5 rounded-full bg-[#3d523c] dark:bg-[#7da575]" />
                              <span>Connected n8n</span>
                            </span>
                          ) : wf.sourcePlatform && wf.sourcePlatform !== 'arvify' ? (
                            <span className="uppercase font-semibold text-[#852137] dark:text-[#f092a8]">
                              {wf.sourcePlatform}
                            </span>
                          ) : (
                            <span className="flex items-center gap-1 text-[#3d523c] dark:text-[#86b37e] font-semibold">
                              <span className="w-1.5 h-1.5 rounded-full bg-[#3d523c] dark:bg-[#86b37e]" />
                              <span>Your Work</span>
                            </span>
                          )}
                          <span>·</span>
                          <span>{wf.nodes.length} steps</span>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1 capitalize">
                            {wf.visibility === 'public' || wf.isPublic ? (
                              <Globe className="w-2.5 h-2.5 text-[#1f7a67]" />
                            ) : wf.visibility === 'unlisted' ? (
                              <EyeOff className="w-2.5 h-2.5 text-[#b4691e]" />
                            ) : (
                              <Lock className="w-2.5 h-2.5" />
                            )}
                            <span>{wf.visibility || (wf.isPublic ? 'public' : 'private')}</span>
                          </span>
                        </div>
                      </div>

                      <button
                        onClick={() => handleToggleActive(wf)}
                        className={`text-[9px] uppercase font-bold px-2 py-0.5 rounded-full border transition-colors shrink-0 ${
                          wf.active
                            ? 'bg-[#eaf1e9] text-[#3d523c] border-[#b4d2b0] dark:bg-[#202c1f] dark:text-[#7da575] dark:border-[#344832]'
                            : 'bg-[#f4f0e8] text-[#7d8778] border-[#ded5c7]'
                        }`}
                        title="Click to turn on or pause"
                      >
                        {wf.active ? 'On' : 'Paused'}
                      </button>
                    </div>

                    <p className="text-xs text-[#5e6659] dark:text-[#9aa897] leading-relaxed line-clamp-2">
                      {wf.description}
                    </p>

                    <div className="flex items-center gap-1.5 flex-wrap">
                      {wf.tags?.map((tag) => (
                        <span
                          key={tag}
                          className="text-[10px] px-2 py-0.5 rounded-lg bg-[#faf7f2] dark:bg-[#141b14] border border-[#eadecf] dark:border-[#222d21] text-[#6d7768] dark:text-[#9aa897] font-mono"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[#ece4da] dark:border-[#243023] flex items-center justify-between text-xs gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleQuickShare(wf)}
                        disabled={sharingWfId === wf.id}
                        className="text-[#50584b] hover:text-[#3d523c] dark:text-[#a3b2a0] dark:hover:text-[#7da575] flex items-center gap-1 text-[11px] font-medium transition-colors"
                        title="Share & Copy Link"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                        <span>{sharingWfId === wf.id ? 'Sharing...' : 'Share'}</span>
                      </button>

                      {onCloneWorkflow && (
                        <button
                          onClick={() => onCloneWorkflow(wf)}
                          className="text-[#50584b] hover:text-[#3d523c] dark:text-[#a3b2a0] dark:hover:text-[#7da575] flex items-center gap-1 text-[11px] font-medium transition-colors"
                          title="Duplicate Workflow"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy</span>
                        </button>
                      )}

                      <button
                        onClick={() => handleExportJson(wf)}
                        className="text-[#50584b] hover:text-[#3d523c] dark:text-[#a3b2a0] dark:hover:text-[#7da575] flex items-center gap-1 text-[11px] font-medium transition-colors"
                        title="Export Workflow JSON (no secrets)"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Export</span>
                      </button>

                      {onDeleteWorkflow && (
                        <button
                          onClick={() => setWorkflowToDelete(wf)}
                          className="text-[#7a1c30] hover:text-[#9e2c48] p-1 rounded hover:bg-[#fdf2f4] dark:hover:bg-[#351821] transition-colors"
                          title="Delete Workflow"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    <button
                      onClick={() => {
                        onSelectWorkflowForStudio(wf);
                        onNavigateSection('automation');
                      }}
                      className="px-3.5 py-1.5 bg-[#3d523c] hover:bg-[#324331] text-white font-semibold rounded-xl flex items-center gap-1 shadow-olive-cta transition-colors whitespace-nowrap shrink-0"
                    >
                      <span>Open in Studio</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Section 2: Examples (Secondary, Collapsible) */}
      {exampleWorkflows.length > 0 && (
        <section className="pt-4 border-t border-[#e5dcd0] dark:border-[#243023] space-y-3.5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#677264] dark:text-[#8fa08d]">
                Examples
              </h2>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#f4f0e8] dark:bg-[#1e261e] text-[#677264] dark:text-[#8fa08d] tabular-nums">
                {exampleWorkflows.length}
              </span>
            </div>

            <button
              type="button"
              onClick={handleToggleExamples}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#f4f0e8] dark:bg-[#1c241c] hover:bg-[#eae3d6] text-xs font-semibold text-[#50584b] dark:text-[#9aa897] border border-[#ded5c7] dark:border-[#2a3829] transition-colors"
            >
              {isExamplesHidden ? (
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

          {!isExamplesHidden && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredExampleWorkflows.map((wf) => (
                <div
                  key={wf.id}
                  className="p-4.5 rounded-2xl bg-[#faf7f2]/80 dark:bg-[#151c15]/85 border border-[#e7dfd5] dark:border-[#243023] flex flex-col justify-between space-y-3.5 hover:border-[#c8bea9] transition-colors"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-sm font-semibold text-[#323c30] dark:text-[#d6e0d4] truncate">
                            {wf.name}
                          </h3>
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-[#efeae0] dark:bg-[#222b22] text-[#677264] dark:text-[#96a694] border border-[#ded5c7] dark:border-[#2d3a2c] shrink-0">
                            Example
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 flex-wrap mt-1 text-[10px] text-[#7d8778] font-mono">
                          <span>{wf.nodes.length} steps</span>
                          <span>·</span>
                          <span className="uppercase">{wf.triggerType}</span>
                        </div>
                      </div>
                    </div>

                    <p className="text-xs text-[#677264] dark:text-[#8fa08d] leading-relaxed line-clamp-2">
                      {wf.description}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-[#ece4da] dark:border-[#243023] flex items-center justify-between text-xs gap-2">
                    {onCloneWorkflow ? (
                      <button
                        onClick={() => onCloneWorkflow(wf)}
                        className="px-3 py-1.5 bg-white dark:bg-[#1c241c] hover:bg-[#efeae0] text-[#3d523c] dark:text-[#86b37e] border border-[#dcd4c8] dark:border-[#2d3a2c] font-semibold rounded-xl flex items-center gap-1 text-[11px] transition-colors"
                      >
                        <Copy className="w-3 h-3" />
                        <span>Copy to Your Work</span>
                      </button>
                    ) : (
                      <span />
                    )}

                    <button
                      onClick={() => {
                        onSelectWorkflowForStudio(wf);
                        onNavigateSection('automation');
                      }}
                      className="px-3 py-1.5 text-[#50584b] dark:text-[#a3b2a0] hover:text-[#1c221b] dark:hover:text-white font-semibold flex items-center gap-1 text-[11px] transition-colors"
                    >
                      <span>Try Example</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Delete Confirmation Modal */}
      {workflowToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-[#182018] border border-[#ded5c7] dark:border-[#243023] rounded-2xl max-w-md w-full p-6 shadow-warm-lg arvify-section-enter space-y-4">
            <div className="flex items-center gap-3 text-[#7a1c30] dark:text-[#f092a8]">
              <AlertCircle className="w-6 h-6 shrink-0" />
              <h3 className="text-base font-bold text-[#1c221b] dark:text-[#f0f5ef]">
                Delete Workflow
              </h3>
            </div>
            <p className="text-xs text-[#5e6659] dark:text-[#9aa897] leading-relaxed">
              Are you sure you want to delete <strong className="text-[#1c221b] dark:text-[#f0f5ef]">"{workflowToDelete.name}"</strong>? This will permanently remove all of its steps and settings.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setWorkflowToDelete(null)}
                className="px-4 py-2 text-xs font-semibold text-[#5e6659] dark:text-[#9aa897] hover:bg-[#ece6dc] dark:hover:bg-[#202c1f] rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  if (onDeleteWorkflow) {
                    onDeleteWorkflow(workflowToDelete.id);
                  }
                  setWorkflowToDelete(null);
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
