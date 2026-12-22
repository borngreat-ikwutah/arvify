import React, { useState } from 'react';
import {
  Layers,
  Search,
  Copy,
  Star,
  Check,
  ExternalLink,
  Workflow,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  Filter,
  SlidersHorizontal,
  Bot,
  Zap,
  Tag,
  Eye,
  EyeOff,
  Trash2,
  Plus
} from 'lucide-react';
import {
  AutomationTemplate,
  AutomationTemplateCategory,
  ProjectWorkspace,
  N8nWorkflow
} from '../../shared/types/index';
import { EXAMPLE_AUTOMATION_TEMPLATES } from '../../shared/data/examples';
import { splitTemplates, isDemoWorkspace } from '../../shared/workItems';

interface AutomationTemplateLibraryProps {
  activeWorkspace?: ProjectWorkspace;
  onDuplicateTemplate: (template: AutomationTemplate, targetWorkspaceId: string) => void;
  onNavigateSection: (sectionKey: string) => void;
  customTemplates?: AutomationTemplate[];
  onDeleteCustomTemplate?: (templateId: string) => void;
  hideExampleTemplates?: boolean;
  onToggleHideExampleTemplates?: () => void;
}

const CATEGORIES: Array<'All' | AutomationTemplateCategory> = [
  'All',
  'Business Automation',
  'Accounting and Finance',
  'Marketing',
  'Customer Management',
  'Human Resources',
  'Productivity',
  'AI Agents',
  'Data Processing',
  'Content Automation',
  'E-commerce'
];

export const AutomationTemplateLibrary: React.FC<AutomationTemplateLibraryProps> = ({
  activeWorkspace,
  onDuplicateTemplate,
  onNavigateSection,
  customTemplates = [],
  onDeleteCustomTemplate,
  hideExampleTemplates: controlledHideExamples,
  onToggleHideExampleTemplates
}) => {
  const [selectedCategory, setSelectedCategory] = useState<'All' | AutomationTemplateCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTemplate, setSelectedTemplate] = useState<AutomationTemplate | null>(null);
  const [starredTemplates, setStarredTemplates] = useState<Set<string>>(new Set());
  const [duplicatedToast, setDuplicatedToast] = useState<string | null>(null);
  const [justDuplicatedId, setJustDuplicatedId] = useState<string | null>(null);
  const [localHideExamples, setLocalHideExamples] = useState(false);

  const isExamplesHidden = controlledHideExamples ?? localHideExamples;
  const handleToggleExamples = () => {
    if (onToggleHideExampleTemplates) onToggleHideExampleTemplates();
    else setLocalHideExamples((prev) => !prev);
  };

  const { userTemplates } = splitTemplates(customTemplates);
  const exampleTemplates = EXAMPLE_AUTOMATION_TEMPLATES;

  const matchesFilters = (tpl: AutomationTemplate) => {
    const matchesCategory = selectedCategory === 'All' || tpl.category === selectedCategory;
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      !q ||
      tpl.title.toLowerCase().includes(q) ||
      tpl.description.toLowerCase().includes(q) ||
      tpl.requiredIntegrations.some((int) => int.toLowerCase().includes(q));
    return matchesCategory && matchesSearch;
  };

  const filteredUserTemplates = userTemplates.filter(matchesFilters);
  const filteredExampleTemplates = exampleTemplates.filter(matchesFilters);

  const handleStarToggle = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setStarredTemplates((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const targetWorkspaceId =
    activeWorkspace && !isDemoWorkspace(activeWorkspace) ? activeWorkspace.id : 'personal';
  const targetWorkspaceName =
    activeWorkspace && !isDemoWorkspace(activeWorkspace) ? activeWorkspace.name : 'Personal Workspace';

  const handleDuplicate = (tpl: AutomationTemplate) => {
    onDuplicateTemplate(tpl, targetWorkspaceId);
    setJustDuplicatedId(tpl.id);
    setDuplicatedToast(`"${tpl.title}" added to ${targetWorkspaceName}`);
    setTimeout(() => setJustDuplicatedId((prev) => (prev === tpl.id ? null : prev)), 1800);
    setTimeout(() => setDuplicatedToast(null), 3200);
    setSelectedTemplate(null);
  };

  const renderTemplateCard = (tpl: AutomationTemplate, isExample: boolean) => {
    const isStarred = starredTemplates.has(tpl.id);
    const isJustDuplicated = justDuplicatedId === tpl.id;

    return (
      <div
        key={tpl.id}
        onClick={() => setSelectedTemplate(tpl)}
        className={`rounded-2xl p-4.5 arvify-card-interactive cursor-pointer flex flex-col justify-between group transition-all ${
          isExample
            ? 'bg-[#fbf9f5] dark:bg-[#141b14] border border-[#e5ddd1] dark:border-[#243023] hover:border-[#b9c5b4] dark:hover:border-[#3b4e3a] opacity-95'
            : 'bg-white dark:bg-[#1a221a] border border-[#ded5c7] dark:border-[#2c3a2b] hover:border-[#3d523c] dark:hover:border-[#5b8753] shadow-warm-sm'
        }`}
      >
        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-xs text-[#50584b] dark:text-[#a3b2a0]">
            <div className="flex items-center gap-1.5 font-semibold text-[#3d523c] dark:text-[#7da575] min-w-0">
              {isExample && (
                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#efeae0] dark:bg-[#222b22] text-[#677264] dark:text-[#96a694] border border-[#ded5c7] dark:border-[#2d3a2c] shrink-0">
                  Example
                </span>
              )}
              <span className="truncate">{tpl.category}</span>
              <span aria-hidden="true" className="text-[#8e988b]">·</span>
              <span className="font-mono tabular-nums text-[#50584b] dark:text-[#a3b2a0] font-medium shrink-0">
                {tpl.workflowStructure.nodeCount} steps
              </span>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {!isExample && onDeleteCustomTemplate && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteCustomTemplate(tpl.id);
                  }}
                  className="p-1 rounded-md text-[#677264] hover:text-[#852137] dark:hover:text-[#f092a8] transition-colors"
                  title="Delete saved template"
                  aria-label="Delete saved template"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                onClick={(e) => handleStarToggle(tpl.id, e)}
                className="p-1 rounded-md text-[#50584b] hover:text-[#b4691e] transition-colors"
                aria-label={isStarred ? 'Unstar template' : 'Star template'}
              >
                <Star
                  className={`w-3.5 h-3.5 ${
                    isStarred ? 'fill-amber-500 text-amber-500' : 'text-[#8d9688]'
                  }`}
                />
              </button>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef] group-hover:text-[#3d523c] dark:group-hover:text-[#7da575] transition-colors leading-snug">
              {tpl.title}
            </h3>
            <p className="text-xs text-[#50584b] dark:text-[#a3b2a0] mt-1 line-clamp-2 leading-relaxed">
              {tpl.description}
            </p>
          </div>

          {/* Integrations Required */}
          <div className="pt-0.5 text-[11px] text-[#50584b] dark:text-[#a3b2a0] font-mono truncate">
            {tpl.requiredIntegrations.join(' · ')}
          </div>
        </div>

        {/* Card Footer: Creator info + 1-Click Duplicate */}
        <div className="pt-3.5 mt-3.5 border-t border-[#ece4da] dark:border-[#2b382a] flex items-center justify-between text-xs">
          <div className="flex items-center gap-2 min-w-0">
            {tpl.creator.avatar && (
              <img
                src={tpl.creator.avatar}
                alt={tpl.creator.name}
                className="w-5 h-5 rounded-full object-cover shrink-0"
              />
            )}
            <span className="text-[11px] text-[#50584b] dark:text-[#a3b2a0] truncate">
              {tpl.creator.name}
            </span>
          </div>

          <button
            onClick={(e) => {
              e.stopPropagation();
              handleDuplicate(tpl);
            }}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap shrink-0 ${
              isJustDuplicated
                ? 'bg-[#1f7a67] hover:bg-[#196656] text-white shadow-olive-cta'
                : isExample
                ? 'bg-[#f4f0e8] hover:bg-[#e9e1d2] dark:bg-[#202c1f] text-[#3d523c] dark:text-[#86b37e]'
                : 'bg-[#3d523c] hover:bg-[#324331] text-white shadow-olive-cta'
            }`}
          >
            {isJustDuplicated ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
            <span>{isJustDuplicated ? 'Cloned!' : isExample ? 'Copy to Your Work' : 'Clone this Workflow'}</span>
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* 1. Header Banner - Clean Modular Workspace Header */}
      <div
        data-tour="templates-library-main"
        className="bg-gradient-to-br from-white via-white to-[#f9f4eb] dark:from-[#1a221a] dark:via-[#1a221a] dark:to-[#202a1f] border border-[#dfd6c8] dark:border-[#2c3a2b] rounded-2xl p-6 shadow-warm-md transition-colors"
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#50584b] dark:text-[#a3b2a0]">
              <span>Templates</span>
              <span>/</span>
              <span className="text-[#3d523c] dark:text-[#7da575]">Your Saved Templates &amp; Starter Examples</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-[#191c18] dark:text-[#f0f5ef] tracking-tight">
              Templates Library
            </h1>
            <p className="text-xs text-[#50584b] dark:text-[#a3b2a0] max-w-2xl leading-relaxed">
              Reuse workflows you saved as templates or copy starter examples straight into your autoship in one click.
            </p>
          </div>

          <div className="flex items-center gap-3 text-xs text-[#50584b] dark:text-[#a3b2a0] shrink-0">
            <span className="px-2.5 py-1 rounded-lg bg-[#eaf1e9] dark:bg-[#202c1f] text-[#3d523c] dark:text-[#86b37e] font-semibold tabular-nums">
              {userTemplates.length} Yours
            </span>
            <span className="font-mono tabular-nums">
              {exampleTemplates.length} starter examples
            </span>
          </div>
        </div>

        {/* Search & Filter Toolbar */}
        <div className="mt-5 pt-4 border-t border-[#e5ddd1] dark:border-[#2b382a] flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#50584b] dark:text-[#a3b2a0] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by keyword, app (e.g. Slack, Shopify), or category..."
              className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl pl-9 pr-3 py-2 text-xs text-[#191c18] dark:text-[#f0f5ef] focus:outline-none focus:ring-2 focus:ring-[#3d523c]/20"
            />
          </div>

          <div className="flex items-center gap-2 text-xs text-[#50584b] dark:text-[#a3b2a0]">
            <span>Saving to:</span>
            <span className="font-semibold text-[#191c18] dark:text-[#f0f5ef] bg-[#f4f0e8] dark:bg-[#202b20] px-2.5 py-1 rounded-lg border border-[#e5ddd1] dark:border-[#2c3a2b]">
              {targetWorkspaceName}
            </span>
          </div>
        </div>

        {/* Horizontal Category Segmented Buttons */}
        <div className="mt-3 flex items-center gap-1.5 overflow-x-auto pb-1 custom-scrollbar">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-xl whitespace-nowrap shrink-0 transition-all ${
                selectedCategory === cat
                  ? 'bg-[#3d523c] text-white shadow-olive-cta'
                  : 'bg-[#faf7f2] dark:bg-[#141b14] hover:bg-[#ede7dd] text-[#50584b] dark:text-[#a3b2a0] border border-[#ded5c7] dark:border-[#2b382a]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Toast Notification */}
      {duplicatedToast && (
        <div className="p-3 bg-[#eef8f5] dark:bg-[#142b25] border border-[#bfe2d8] dark:border-[#245246] text-[#1f7a67] dark:text-[#5cc9b0] rounded-xl text-xs font-semibold flex items-center justify-between shadow-warm-sm arvify-section-enter">
          <div className="flex items-center gap-2">
            <Check className="w-4 h-4 shrink-0" />
            <span>{duplicatedToast}</span>
          </div>
          <button
            onClick={() => onNavigateSection('automation')}
            className="underline font-bold text-xs hover:text-[#191c18] dark:hover:text-white whitespace-nowrap shrink-0"
          >
            Open in Studio →
          </button>
        </div>
      )}

      {/* SECTION 1: YOUR SAVED TEMPLATES (Primary) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#3d523c] dark:bg-[#86b37e]" />
            <h2 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef]">Your Saved Templates</h2>
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#eaf1e9] text-[#3d523c] dark:bg-[#202c1f] dark:text-[#86b37e] tabular-nums">
              {userTemplates.length}
            </span>
          </div>
          <span className="text-[11px] text-[#5e6659] dark:text-[#9aa897]">
            Templates you saved from Automation Studio
          </span>
        </div>

        {userTemplates.length === 0 ? (
          <div className="bg-[#fbf9f6] dark:bg-[#182018] border-2 border-dashed border-[#d8cec0] dark:border-[#2e3c2d] rounded-2xl p-7 text-center shadow-warm-sm">
            <Layers className="w-8 h-8 text-[#3d523c] dark:text-[#7da575] mx-auto mb-2" />
            <p className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef]">
              You have no saved templates yet.
            </p>
            <p className="text-xs text-[#5e6659] dark:text-[#9aa897] mt-1 max-w-md mx-auto">
              Open any workflow in Automation Studio and choose <strong>More → Save as Template</strong> to build your personal template collection.
            </p>
            <button
              type="button"
              onClick={() => onNavigateSection('automation')}
              className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 bg-[#3d523c] hover:bg-[#324331] text-white text-xs font-semibold rounded-xl shadow-olive-cta transition-colors"
            >
              <Workflow className="w-4 h-4" />
              <span>Open Automation Studio</span>
            </button>
          </div>
        ) : filteredUserTemplates.length === 0 ? (
          <div className="bg-[#fbf9f6] dark:bg-[#182018] border border-[#e5dcd0] dark:border-[#243023] rounded-2xl p-5 text-center">
            <p className="text-xs text-[#5e6659] dark:text-[#9aa897]">
              No saved templates match this search or category filter.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredUserTemplates.map((tpl) => renderTemplateCard(tpl, false))}
          </div>
        )}
      </section>

      {/* SECTION 2: STARTER TEMPLATES / EXAMPLES (Secondary, Collapsible) */}
      <section className="pt-4 border-t border-[#e5ddd1] dark:border-[#263325] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold text-[#50584b] dark:text-[#9eb09a]">Starter Examples</span>
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#f4f0e8] dark:bg-[#202c1f] text-[#5e6659] dark:text-[#9aa897] tabular-nums">
              {exampleTemplates.length} Examples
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
          filteredExampleTemplates.length === 0 ? (
            <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl p-10 text-center space-y-3">
              <Layers className="w-9 h-9 text-[#5e6659] mx-auto opacity-50" />
              <h3 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef]">
                No Starter Examples Match Filter
              </h3>
              <button
                onClick={() => {
                  setSelectedCategory('All');
                  setSearchQuery('');
                }}
                className="px-3.5 py-1.5 bg-[#3d523c] text-white text-xs font-semibold rounded-xl"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredExampleTemplates.map((tpl) => renderTemplateCard(tpl, true))}
            </div>
          )
        )}
      </section>

      {/* 3. Detailed Template Modal */}
      {selectedTemplate && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl max-w-2xl w-full p-6 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto custom-scrollbar">
            {/* Modal Header */}
            <div className="flex items-start justify-between border-b border-[#e7dfd5] dark:border-[#2b382a] pb-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs text-[#5e6659] dark:text-[#9aa897]">
                  <span>{selectedTemplate.category}</span>
                  <span>·</span>
                  <span>{selectedTemplate.workflowStructure.nodeCount} steps</span>
                  <span>·</span>
                  <span>{selectedTemplate.downloadsCount} copies</span>
                </div>
                <h2 className="text-lg font-bold text-[#191c18] dark:text-[#f0f5ef]">
                  {selectedTemplate.title}
                </h2>
              </div>

              <button
                onClick={() => setSelectedTemplate(null)}
                className="text-xs text-[#5e6659] hover:text-[#191c18] dark:hover:text-white"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-[#5e6659] dark:text-[#9aa897] leading-relaxed">
              {selectedTemplate.description}
            </p>

            {/* Workflow Blueprint DAG Preview */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-[#191c18] dark:text-[#f0f5ef] uppercase tracking-wider">
                Steps Included
              </h4>
              <div className="p-4 bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl space-y-2">
                {selectedTemplate.workflowStructure.nodes.map((node, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between p-2 rounded-lg bg-white dark:bg-[#1c241c] border border-[#eadecf] dark:border-[#243023] text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span className="w-5 h-5 rounded-full bg-[#edf3ec] dark:bg-[#202d1f] text-[#3d523c] dark:text-[#7da575] flex items-center justify-center font-mono text-[10px] font-bold">
                        {i + 1}
                      </span>
                      <span className="font-semibold text-[#191c18] dark:text-[#f0f5ef]">
                        {node.name}
                      </span>
                    </div>
                    <span className="text-[10px] font-mono text-[#5e6659] dark:text-[#9aa897]">
                      {node.type}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Step-by-step Setup Instructions */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-[#191c18] dark:text-[#f0f5ef] uppercase tracking-wider">
                How to Set It Up
              </h4>
              <ol className="list-decimal pl-5 space-y-1.5 text-xs text-[#5e6659] dark:text-[#9aa897]">
                {selectedTemplate.setupInstructions.map((step, idx) => (
                  <li key={idx} className="leading-relaxed">
                    {step}
                  </li>
                ))}
              </ol>
            </div>

            {/* Configuration Requirements */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-[#191c18] dark:text-[#f0f5ef] uppercase tracking-wider">
                Keys Needed
              </h4>
              <div className="flex flex-wrap gap-1.5">
                {selectedTemplate.configurationRequirements.map((req, idx) => (
                  <span
                    key={idx}
                    className="text-[11px] font-mono px-2 py-0.5 rounded bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] text-[#384335] dark:text-[#d3ddd0]"
                  >
                    {req}
                  </span>
                ))}
              </div>
            </div>

            {/* Actions Bar */}
            <div className="pt-4 border-t border-[#e7dfd5] dark:border-[#2b382a] flex items-center justify-between">
              <div className="text-xs text-[#5e6659] dark:text-[#9aa897]">
                Saving to: <strong className="text-[#191c18] dark:text-[#f0f5ef]">{targetWorkspaceName}</strong>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setSelectedTemplate(null)}
                  className="px-4 py-2 text-xs text-[#5e6659] hover:text-[#191c18] dark:hover:text-white"
                >
                  Close
                </button>
                <button
                  onClick={() => handleDuplicate(selectedTemplate)}
                  className="flex items-center gap-1.5 px-4 py-2 bg-[#3d523c] hover:bg-[#466c40] text-white text-xs font-semibold rounded-xl shadow-xs transition-colors"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Clone this Workflow</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
