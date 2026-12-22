import React, { useState } from 'react';
import {
  Activity,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  AlertCircle,
  Play,
  RotateCw,
  ChevronRight,
  Terminal,
  Server,
  Zap,
  ArrowRight,
  Eye,
  EyeOff,
  RefreshCw
} from 'lucide-react';
import { ExecutionRun } from '../../shared/types/index';
import { isDemoExecutionRun, splitExecutionRuns } from '../../shared/workItems';
import { EXAMPLE_EXECUTION_RUNS } from '../../shared/data/examples';

interface ExecutionMonitorProps {
  executionRuns: ExecutionRun[];
  onNavigateSection?: (sectionKey: string) => void;
  hideExampleRuns?: boolean;
  onToggleHideExampleRuns?: () => void;
}

type PlatformFilter = 'all' | 'arvify' | 'n8n' | 'make' | 'zapier' | 'dify';

function normalizePlatformKey(raw?: ExecutionRun['platform']): 'arvify' | 'n8n' | 'make' | 'zapier' | 'dify' {
  if (!raw || raw === 'custom' || raw === 'arvify') return 'arvify';
  return raw;
}

function getPlatformMeta(raw?: ExecutionRun['platform']) {
  const key = normalizePlatformKey(raw);
  switch (key) {
    case 'n8n':
      return {
        key,
        label: 'n8n',
        badgeClass: 'bg-[#fdf2f4] text-[#9b223d] border-[#ecc2cc] dark:bg-[#351821] dark:text-[#f092a8] dark:border-[#5b2837]'
      };
    case 'make':
      return {
        key,
        label: 'Make',
        badgeClass: 'bg-[#f4f1fb] text-[#5e3ea1] border-[#d8cef2] dark:bg-[#231b36] dark:text-[#c2b0f7] dark:border-[#3e3061]'
      };
    case 'zapier':
      return {
        key,
        label: 'Zapier',
        badgeClass: 'bg-[#fdf5ed] text-[#b45309] border-[#f2d3b1] dark:bg-[#2e1f10] dark:text-[#f6ad6d] dark:border-[#593a1a]'
      };
    case 'dify':
      return {
        key,
        label: 'Dify',
        badgeClass: 'bg-[#edf4fb] text-[#1d5fa7] border-[#c4dbf3] dark:bg-[#142538] dark:text-[#7db9f5] dark:border-[#244363]'
      };
    default:
      return {
        key: 'arvify' as const,
        label: 'Arvify',
        badgeClass: 'bg-[#eaf1e9] text-[#3d523c] border-[#c7d9c4] dark:bg-[#202c1f] dark:text-[#86b37e] dark:border-[#344832]'
      };
  }
}

export const ExecutionMonitor: React.FC<ExecutionMonitorProps> = ({
  executionRuns,
  onNavigateSection,
  hideExampleRuns = false,
  onToggleHideExampleRuns
}) => {
  const { userRuns: allUserRuns } = splitExecutionRuns(executionRuns);
  const allExampleRuns = EXAMPLE_EXECUTION_RUNS;
  const [selectedRunId, setSelectedRunId] = useState<string>(
    allUserRuns[0]?.id || ''
  );
  const [statusFilter, setStatusFilter] = useState<'all' | 'success' | 'running' | 'error'>('all');
  const [platformFilter, setPlatformFilter] = useState<PlatformFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [localHideExamples, setLocalHideExamples] = useState(false);

  const examplesHidden = onToggleHideExampleRuns ? hideExampleRuns : localHideExamples;
  const toggleExamplesHidden = onToggleHideExampleRuns || (() => setLocalHideExamples((prev) => !prev));

  const matchesFilters = (r: ExecutionRun) => {
    const matchesStatus = statusFilter === 'all' || r.status === statusFilter;
    const matchesPlatform =
      platformFilter === 'all' || normalizePlatformKey(r.platform) === platformFilter;
    const matchesSearch =
      r.workflowName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.trigger.toLowerCase().includes(searchQuery.toLowerCase()) ||
      normalizePlatformKey(r.platform).includes(searchQuery.toLowerCase()) ||
      r.id.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesStatus && matchesPlatform && matchesSearch;
  };

  const filteredUserRuns = allUserRuns.filter(matchesFilters);
  const filteredExampleRuns = allExampleRuns.filter(matchesFilters);
  const filteredRuns = examplesHidden
    ? filteredUserRuns
    : [...filteredUserRuns, ...filteredExampleRuns];

  const allRunsCombined = [...allUserRuns, ...allExampleRuns];
  const activeRun =
    filteredRuns.find((r) => r.id === selectedRunId) ||
    filteredUserRuns[0] ||
    filteredRuns[0] ||
    allRunsCombined.find((r) => r.id === selectedRunId) ||
    allUserRuns[0] ||
    allRunsCombined[0];

  const runningCount = allUserRuns.filter((r) => r.status === 'running').length;

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div
        data-tour="execution-monitor-main"
        className="bg-gradient-to-br from-white via-white to-[#f9f4eb] dark:from-[#182018] dark:via-[#182018] dark:to-[#1f291e] border border-[#dfd6c8] dark:border-[#2c3a2b] rounded-2xl p-6 shadow-warm-md"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="p-2.5 rounded-xl bg-[#3d523c] text-white shadow-olive-cta">
              <Activity className="w-5 h-5" />
            </span>
            <div>
              <h1 className="text-xl font-bold text-[#191c18] dark:text-[#f0f5ef] tracking-tight">
                Run History · Unified Timeline
              </h1>
              <p className="text-xs text-[#50584b] dark:text-[#a3b2a0] mt-0.5">
                Track runs across Arvify, n8n, Make, Zapier, and Dify in one chronological timeline.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="px-3 py-1 rounded-lg text-xs font-semibold bg-[#eef8f5] dark:bg-[#142b25] text-[#1f7a67] dark:text-[#5cc9b0] border border-[#bfe2d8] dark:border-[#245246] flex items-center gap-1.5 whitespace-nowrap">
              <Activity className={`w-3.5 h-3.5 ${runningCount > 0 ? 'animate-pulse' : ''}`} />
              <span>{runningCount > 0 ? `${runningCount} Active Run` : 'Ready'}</span>
            </span>
          </div>
        </div>

        {/* Filter and Search Bar */}
        <div className="flex flex-col gap-3 mt-5 pt-4 border-t border-[#ece4da] dark:border-[#243023]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {[
                { id: 'all', label: 'All Runs' },
                { id: 'success', label: 'Succeeded' },
                { id: 'running', label: 'Running' },
                { id: 'error', label: 'Failed' }
              ].map((f) => (
                <button
                  key={f.id}
                  onClick={() => setStatusFilter(f.id as any)}
                  className={`px-3 py-1 rounded-xl text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                    statusFilter === f.id
                      ? 'bg-[#3d523c] text-white shadow-olive-cta'
                      : 'bg-white dark:bg-[#1c241c] text-[#50584b] dark:text-[#a3b2a0] border border-[#ded5c7] dark:border-[#2a3829] hover:bg-[#ece6dc]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-[#50584b] dark:text-[#a3b2a0] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search runs or platforms..."
                className="w-full pl-8 pr-3 py-1.5 bg-white dark:bg-[#1f291e] border border-[#dcd4c8] dark:border-[#2d3a2c] text-xs text-[#191c18] dark:text-[#f0f5ef] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#3d523c]/20"
              />
            </div>
          </div>

          {/* Platform Filter Row */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 text-xs">
            <span className="text-[11px] font-semibold text-[#50584b] dark:text-[#a3b2a0] mr-1 shrink-0">
              Platform:
            </span>
            {[
              { id: 'all', label: 'All Apps' },
              { id: 'arvify', label: 'Arvify' },
              { id: 'n8n', label: 'n8n' },
              { id: 'make', label: 'Make' },
              { id: 'zapier', label: 'Zapier' },
              { id: 'dify', label: 'Dify' }
            ].map((pf) => (
              <button
                key={pf.id}
                onClick={() => setPlatformFilter(pf.id as PlatformFilter)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all whitespace-nowrap shrink-0 border ${
                  platformFilter === pf.id
                    ? 'bg-[#852137] text-white border-[#852137] shadow-xs'
                    : 'bg-white dark:bg-[#1c241c] text-[#50584b] dark:text-[#a3b2a0] border-[#ded5c7] dark:border-[#2a3829] hover:bg-[#ece6dc]'
                }`}
              >
                {pf.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Grid: Run Logs (5 cols) & Trace Detail (7 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: List of Execution Runs (Your Runs vs Example Runs) */}
        <div className="lg:col-span-5 space-y-4">
          {/* Section 1: Your Runs */}
          <div className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-[#191c18] dark:text-[#f0f5ef] uppercase tracking-wider">
                  Your Runs
                </span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#edf3ec] dark:bg-[#202d1f] text-[#3d523c] dark:text-[#7da575] border border-[#cdddc9] dark:border-[#344832]">
                  {filteredUserRuns.length}
                </span>
              </div>
              <span className="text-[10px] font-semibold text-[#50584b] dark:text-[#a3b2a0]">
                Your Work
              </span>
            </div>

            {filteredUserRuns.length === 0 ? (
              <div className="bg-white dark:bg-[#182018] border border-dashed border-[#d2c8b8] dark:border-[#2c3a2b] rounded-2xl p-6 text-center space-y-2.5 shadow-warm-sm">
                <Activity className="w-7 h-7 text-[#3d523c] dark:text-[#7da575] mx-auto opacity-80" />
                <h3 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef]">
                  No workflow runs yet
                </h3>
                <p className="text-xs text-[#50584b] dark:text-[#a3b2a0]">
                  Test a workflow in Automation Studio to see your own run results here.
                </p>
                {onNavigateSection && (
                  <button
                    onClick={() => onNavigateSection('automation')}
                    className="px-3.5 py-1.5 bg-[#852137] hover:bg-[#6f192c] text-white text-xs font-semibold rounded-xl shadow-burgundy-cta transition-all inline-flex items-center gap-1.5"
                  >
                    <Play className="w-3 h-3" />
                    <span>Open Automation Studio</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-1.5">
                {filteredUserRuns.map((run) => {
                  const isSelected = activeRun?.id === run.id;
                  const pMeta = getPlatformMeta(run.platform);
                  return (
                    <div
                      key={run.id}
                      onClick={() => setSelectedRunId(run.id)}
                      className={`p-3 rounded-xl border cursor-pointer ${
                        isSelected
                          ? 'bg-white dark:bg-[#202b1f] border-[#3d523c] dark:border-[#5b8753] border-l-4 border-l-[#3d523c] dark:border-l-[#7da575] ring-1 ring-[#3d523c]/15 shadow-warm-md'
                          : 'bg-white dark:bg-[#182018] border-[#ded5c7] dark:border-[#243023] hover:border-[#3d523c]/45 shadow-warm-sm arvify-card-interactive'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <div className="flex items-center gap-2 min-w-0">
                          {run.status === 'success' ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#1f7a67] dark:text-[#5cc9b0] shrink-0" />
                          ) : run.status === 'running' ? (
                            <RotateCw className="w-3.5 h-3.5 text-[#b4691e] dark:text-[#eab05c] animate-spin shrink-0" />
                          ) : (
                            <AlertCircle className="w-3.5 h-3.5 text-[#852137] dark:text-[#f092a8] shrink-0" />
                          )}
                          <span className="text-xs font-bold text-[#191c18] dark:text-[#f0f5ef] truncate">
                            {run.workflowName}
                          </span>
                          <span
                            className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-md border shrink-0 ${pMeta.badgeClass}`}
                          >
                            {pMeta.label}
                          </span>
                        </div>
                        <span className="text-[11px] font-mono tabular-nums font-medium text-[#50584b] dark:text-[#a3b2a0] shrink-0">
                          {run.durationMs}ms
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-[#50584b] dark:text-[#a3b2a0] pl-5.5 gap-2">
                        <span className="truncate">{run.trigger}</span>
                        <div className="flex items-center gap-2 shrink-0">
                          {typeof run.creditCost === 'number' && (
                            <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-[#fbf3f5] dark:bg-[#351821] text-[#852137] dark:text-[#f092a8] border border-[#ebd7dc] dark:border-[#542131] tabular-nums">
                              {run.creditCost} cr
                            </span>
                          )}
                          <span className="tabular-nums">{run.startedAt}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Section 2: Example Runs (Collapsible, Secondary Styling) */}
          {allExampleRuns.length > 0 && (
            <div className="pt-2 border-t border-[#e5dcd0] dark:border-[#243023] space-y-2">
              <div className="flex items-center justify-between px-1">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-bold text-[#5e6659] dark:text-[#8fa08d] uppercase tracking-wider">
                    Example Runs
                  </span>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#f4efe7] dark:bg-[#1f291e] text-[#6d7768] dark:text-[#8fa08d] border border-[#ded5c7] dark:border-[#2c3a2b]">
                    {filteredExampleRuns.length}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={toggleExamplesHidden}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#50584b] dark:text-[#a3b2a0] hover:text-[#191c18] dark:hover:text-white px-2 py-1 rounded-lg hover:bg-[#ece6dc] dark:hover:bg-[#202b1f] transition-colors"
                >
                  {examplesHidden ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                  <span>{examplesHidden ? 'Show Examples' : 'Hide Examples'}</span>
                </button>
              </div>

              {!examplesHidden && (
                <div className="space-y-1.5">
                  {filteredExampleRuns.length === 0 ? (
                    <p className="text-[11px] text-[#6d7768] dark:text-[#8a9987] px-2 py-3 text-center bg-[#faf7f2] dark:bg-[#141b14] rounded-xl border border-[#e7dfd5] dark:border-[#243023]">
                      No example runs match your current filters.
                    </p>
                  ) : (
                    filteredExampleRuns.map((run) => {
                      const isSelected = activeRun?.id === run.id;
                      const pMeta = getPlatformMeta(run.platform);
                      return (
                        <div
                          key={run.id}
                          onClick={() => setSelectedRunId(run.id)}
                          className={`p-3 rounded-xl border cursor-pointer ${
                            isSelected
                              ? 'bg-[#faf7f2] dark:bg-[#1d271c] border-[#3d523c] dark:border-[#5b8753] border-l-4 border-l-[#3d523c] dark:border-l-[#7da575] shadow-warm-sm'
                              : 'bg-[#faf7f2]/75 dark:bg-[#141b14]/75 border-[#e7dfd5] dark:border-[#243023] hover:border-[#3d523c]/35'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <div className="flex items-center gap-2 min-w-0">
                              {run.status === 'success' ? (
                                <CheckCircle2 className="w-3.5 h-3.5 text-[#1f7a67] dark:text-[#5cc9b0] shrink-0" />
                              ) : run.status === 'running' ? (
                                <RotateCw className="w-3.5 h-3.5 text-[#b4691e] dark:text-[#eab05c] animate-spin shrink-0" />
                              ) : (
                                <AlertCircle className="w-3.5 h-3.5 text-[#852137] dark:text-[#f092a8] shrink-0" />
                              )}
                              <span className="text-xs font-semibold text-[#2d332a] dark:text-[#dce6db] truncate">
                                {run.workflowName}
                              </span>
                              <span
                                className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-md border shrink-0 ${pMeta.badgeClass}`}
                              >
                                {pMeta.label}
                              </span>
                              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-[#f4efe7] dark:bg-[#222d21] text-[#6d7768] dark:text-[#8fa08d] border border-[#ded5c7] dark:border-[#2e3d2d] shrink-0">
                                Example
                              </span>
                            </div>
                            <span className="text-[11px] font-mono tabular-nums font-medium text-[#6d7768] dark:text-[#8fa08d] shrink-0">
                              {run.durationMs}ms
                            </span>
                          </div>

                          <div className="flex items-center justify-between text-[11px] text-[#6d7768] dark:text-[#8fa08d] pl-5.5 gap-2">
                            <span className="truncate">{run.trigger}</span>
                            <div className="flex items-center gap-2 shrink-0">
                              {typeof run.creditCost === 'number' && (
                                <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-[#f4efe7] dark:bg-[#222d21] text-[#6d7768] dark:text-[#8fa08d] border border-[#ded5c7] dark:border-[#2e3d2d] tabular-nums">
                                  {run.creditCost} cr
                                </span>
                              )}
                              <span className="tabular-nums">{run.startedAt}</span>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Column: Active Trace Inspection */}
        {activeRun && (
          <div className="lg:col-span-7 bg-white dark:bg-[#182018] border border-[#ded5c7] dark:border-[#2c3a2b] rounded-2xl p-6 shadow-warm-md space-y-5 arvify-section-enter">
            <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#ece4da] dark:border-[#243023]">
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-mono font-bold text-[#3d523c] dark:text-[#7da575] bg-[#eaf1e9] dark:bg-[#202c1f] px-2 py-0.5 rounded">
                    {activeRun.id}
                  </span>
                  <span
                    className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border ${
                      getPlatformMeta(activeRun.platform).badgeClass
                    }`}
                  >
                    {getPlatformMeta(activeRun.platform).label}
                  </span>
                  {isDemoExecutionRun(activeRun) && (
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-[#f4efe7] dark:bg-[#222d21] text-[#6d7768] dark:text-[#8fa08d] border border-[#ded5c7] dark:border-[#2e3d2d]">
                      Example Run
                    </span>
                  )}
                  {typeof activeRun.creditCost === 'number' && (
                    <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-md bg-[#fbf3f5] dark:bg-[#351821] text-[#852137] dark:text-[#f092a8] border border-[#ebd7dc] dark:border-[#542131] tabular-nums">
                      Cost: {activeRun.creditCost} credit{activeRun.creditCost === 1 ? '' : 's'}
                    </span>
                  )}
                </div>
                <h2 className="text-base font-bold text-[#191c18] dark:text-[#f0f5ef] truncate">
                  {activeRun.workflowName}
                </h2>
              </div>

              <span
                className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-lg border shrink-0 ${
                  activeRun.status === 'success'
                    ? 'bg-[#eef8f5] text-[#1f7a67] border-[#bfe2d8] dark:bg-[#142b25] dark:text-[#5cc9b0] dark:border-[#245246]'
                    : activeRun.status === 'running'
                    ? 'bg-[#fdf6ec] text-[#9b5514] border-[#edd5b4] dark:bg-[#2b2012] dark:text-[#eab05c] dark:border-[#523b1c]'
                    : 'bg-[#fbf3f5] text-[#852137] border-[#e2b0bc] dark:bg-[#351821] dark:text-[#f092a8] dark:border-[#542131]'
                }`}
              >
                {activeRun.status === 'success' ? (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                ) : activeRun.status === 'running' ? (
                  <RotateCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <AlertCircle className="w-3.5 h-3.5" />
                )}
                <span>{activeRun.status.toUpperCase()}</span>
              </span>
            </div>

            {/* Error Message Alert if Failed */}
            {activeRun.errorMessage && (
              <div className="p-3.5 rounded-xl bg-[#fbf3f5] dark:bg-[#2b161c] border border-[#f0c2cd] dark:border-[#4d1f2b] text-xs text-[#852137] dark:text-[#f092a8] flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <strong className="block font-semibold">What Went Wrong:</strong>
                  <span>{activeRun.errorMessage}</span>
                </div>
              </div>
            )}

            {/* Step Trace Progression */}
            <div className="space-y-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#3d523c] dark:text-[#7da575] tabular-nums">
                Step-by-Step Results ({activeRun.stepsCompleted ?? activeRun.stepsExecuted ?? 0} /{' '}
                {activeRun.stepsTotal ?? activeRun.stepsExecuted ?? 0} steps)
              </h4>

              <div className="space-y-1.5">
                {(activeRun.nodeExecutions || [
                  { nodeId: 'n_1', nodeName: 'Started Workflow', status: 'success', durationMs: 40 },
                  { nodeId: 'n_2', nodeName: 'Cleaned & Checked Data', status: 'success', durationMs: 85 },
                  { nodeId: 'n_3', nodeName: 'AI Step Completed', status: activeRun.status, durationMs: Math.max(20, activeRun.durationMs - 125) }
                ]).map((node, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between p-2.5 rounded-xl bg-[#faf7f2] dark:bg-[#141b14] border border-[#e5ddd1] dark:border-[#243023] text-xs"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="w-5 h-5 rounded-full bg-[#3d523c]/12 text-[#3d523c] dark:text-[#7da575] flex items-center justify-center font-bold text-[10px] tabular-nums">
                        {i + 1}
                      </span>
                      <span className="font-semibold text-[#191c18] dark:text-[#f0f5ef]">
                        {node.nodeName}
                      </span>
                    </div>

                    <div className="flex items-center gap-2.5 font-mono tabular-nums text-[11px] text-[#50584b] dark:text-[#a3b2a0]">
                      <span>{node.durationMs}ms</span>
                      {node.status === 'error' ? (
                        <AlertCircle className="w-4 h-4 text-[#852137]" />
                      ) : node.status === 'running' ? (
                        <RotateCw className="w-4 h-4 text-[#b4691e] dark:text-[#eab05c] animate-spin" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4 text-[#1f7a67] dark:text-[#5cc9b0]" />
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Inbound & Outbound Payload Inspection */}
            <div className="space-y-2 pt-2 border-t border-[#ece4da] dark:border-[#243023]">
              <div className="flex items-center justify-between text-xs font-bold text-[#3d523c] dark:text-[#7da575] uppercase tracking-wider">
                <span className="flex items-center gap-1.5">
                  <Terminal className="w-4 h-4" /> Run Summary
                </span>
              </div>
              <div className="p-3.5 bg-[#191c18] text-[#f0f5ef] text-xs font-mono rounded-xl leading-relaxed overflow-x-auto shadow-warm-sm">
                <pre>
{JSON.stringify(
  {
    executionId: activeRun.id,
    trigger: activeRun.trigger,
    status: activeRun.status,
    totalDurationMs: activeRun.durationMs,
    environment: 'production'
  },
  null,
  2
)}
                </pre>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
