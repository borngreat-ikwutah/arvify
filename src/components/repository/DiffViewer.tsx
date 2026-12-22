import React, { useState, useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  GitBranch,
  KeyRound,
  Minus,
  Pencil,
  Plus,
  Workflow
} from 'lucide-react';
import { calculateLineDiff } from '../../services/versionControl';
import { diffWorkflows, isWorkflowJson } from '../../services/workflowDiff';

interface DiffViewerProps {
  filePath: string;
  oldContent: string;
  newContent: string;
}

function formatDiffValue(val: any): string {
  if (val === undefined) return '(unset)';
  if (typeof val === 'string') return val;
  try {
    return JSON.stringify(val);
  } catch {
    return String(val);
  }
}

export const DiffViewer: React.FC<DiffViewerProps> = ({
  filePath,
  oldContent,
  newContent
}) => {
  const [viewMode, setViewMode] = useState<'workflow' | 'raw'>('workflow');

  const isWorkflowDiffSupported = useMemo(() => {
    const hasOld = Boolean(oldContent && oldContent.trim());
    const hasNew = Boolean(newContent && newContent.trim());
    const oldIsWf = isWorkflowJson(oldContent);
    const newIsWf = isWorkflowJson(newContent);
    return (oldIsWf && newIsWf) || (!hasOld && newIsWf) || (oldIsWf && !hasNew);
  }, [oldContent, newContent]);

  const workflowDiff = useMemo(() => {
    if (!isWorkflowDiffSupported) return null;
    return diffWorkflows(oldContent, newContent);
  }, [isWorkflowDiffSupported, oldContent, newContent]);

  const { stats, diffLines } = useMemo(
    () => calculateLineDiff(oldContent, newContent),
    [oldContent, newContent]
  );

  const showWorkflowView = isWorkflowDiffSupported && workflowDiff !== null && viewMode === 'workflow';
  const hasWarnings = Boolean(
    workflowDiff && (workflowDiff.hasSensitiveChanges || workflowDiff.credentialChanges.length > 0)
  );

  return (
    <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl overflow-hidden shadow-xs text-xs font-mono">
      {/* File Diff Header */}
      <div className="bg-[#faf7f2] dark:bg-[#141b14] px-4 py-2.5 border-b border-[#e7dfd5] dark:border-[#2b382a] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-bold text-[#191c18] dark:text-[#f0f5ef] truncate">{filePath}</span>
          {isWorkflowDiffSupported && hasWarnings && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800 text-[10px] font-sans font-semibold">
              <AlertTriangle className="w-3 h-3" />
              <span>Sensitive / Credential Change</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-3">
          {isWorkflowDiffSupported && (
            <div className="inline-flex items-center rounded-lg bg-[#ece6dc] dark:bg-[#202b20] p-0.5 font-sans text-[11px]">
              <button
                type="button"
                onClick={() => setViewMode('workflow')}
                className={`px-2.5 py-1 rounded-md font-semibold transition-colors ${
                  viewMode === 'workflow'
                    ? 'bg-[#3d523c] text-white shadow-2xs'
                    : 'text-[#5e6659] dark:text-[#9aa897] hover:text-[#191c18] dark:hover:text-white'
                }`}
              >
                Workflow view
              </button>
              <button
                type="button"
                onClick={() => setViewMode('raw')}
                className={`px-2.5 py-1 rounded-md font-semibold transition-colors ${
                  viewMode === 'raw'
                    ? 'bg-[#3d523c] text-white shadow-2xs'
                    : 'text-[#5e6659] dark:text-[#9aa897] hover:text-[#191c18] dark:hover:text-white'
                }`}
              >
                Raw diff
              </button>
            </div>
          )}

          <div className="flex items-center gap-2 text-[11px]">
            <span className="text-emerald-600 font-bold">+{stats.additions}</span>
            <span className="text-rose-600 font-bold">-{stats.deletions}</span>
          </div>
        </div>
      </div>

      {showWorkflowView && workflowDiff ? (
        <div className="p-4 space-y-3 font-sans max-h-[480px] overflow-y-auto custom-scrollbar">
          {/* Summary Banner */}
          <div className="px-3.5 py-2.5 rounded-xl bg-[#faf7f2] dark:bg-[#141b14] border border-[#e7dfd5] dark:border-[#2b382a] flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 font-semibold text-[#191c18] dark:text-[#f0f5ef]">
              <Workflow className="w-4 h-4 text-[#3d523c] dark:text-[#7da575]" />
              <span>{workflowDiff.summary}</span>
            </div>
            {hasWarnings && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Sensitive fields redacted</span>
              </span>
            )}
          </div>

          {/* Added Nodes (Green) */}
          {workflowDiff.added.length > 0 && (
            <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/70 bg-emerald-50/70 dark:bg-emerald-950/25 p-3 space-y-2">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                <Plus className="w-3.5 h-3.5" />
                <span>Added Nodes ({workflowDiff.added.length})</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {workflowDiff.added.map((node, idx) => (
                  <div
                    key={`${node.id || node.name}_${idx}`}
                    className="px-3 py-2 rounded-lg bg-white/80 dark:bg-[#141b14] border border-emerald-200 dark:border-emerald-900/60 flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="font-semibold text-emerald-950 dark:text-emerald-100 truncate">
                      {node.name}
                    </span>
                    <span className="text-[10px] font-mono text-emerald-700 dark:text-emerald-400 shrink-0">
                      {node.type}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Removed Nodes (Red) */}
          {workflowDiff.removed.length > 0 && (
            <div className="rounded-xl border border-rose-200 dark:border-rose-900/70 bg-rose-50/70 dark:bg-rose-950/25 p-3 space-y-2">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-rose-800 dark:text-rose-300">
                <Minus className="w-3.5 h-3.5" />
                <span>Removed Nodes ({workflowDiff.removed.length})</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {workflowDiff.removed.map((node, idx) => (
                  <div
                    key={`${node.id || node.name}_${idx}`}
                    className="px-3 py-2 rounded-lg bg-white/80 dark:bg-[#141b14] border border-rose-200 dark:border-rose-900/60 flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="font-semibold text-rose-950 dark:text-rose-100 truncate">
                      {node.name}
                    </span>
                    <span className="text-[10px] font-mono text-rose-700 dark:text-rose-400 shrink-0">
                      {node.type}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Renamed Nodes */}
          {workflowDiff.renamed.length > 0 && (
            <div className="rounded-xl border border-[#e7dfd5] dark:border-[#2b382a] bg-[#faf7f2] dark:bg-[#141b14] p-3 space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#5e6659] dark:text-[#9aa897]">
                Renamed Nodes ({workflowDiff.renamed.length})
              </div>
              <div className="space-y-1">
                {workflowDiff.renamed.map((item, idx) => (
                  <div key={idx} className="flex items-center gap-2 text-xs font-mono">
                    <span className="text-rose-700 dark:text-rose-300 line-through">{item.from}</span>
                    <ArrowRight className="w-3 h-3 text-[#5e6659]" />
                    <span className="text-emerald-700 dark:text-emerald-300 font-semibold">{item.to}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Modified Nodes (Amber) */}
          {workflowDiff.modified.length > 0 && (
            <div className="rounded-xl border border-amber-200 dark:border-amber-900/70 bg-amber-50/70 dark:bg-amber-950/20 p-3 space-y-2.5">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                <Pencil className="w-3.5 h-3.5" />
                <span>Modified Nodes ({workflowDiff.modified.length})</span>
              </div>
              <div className="space-y-2">
                {workflowDiff.modified.map((mod, idx) => (
                  <div
                    key={`${mod.node}_${idx}`}
                    className="rounded-lg bg-white/90 dark:bg-[#141b14] border border-amber-200 dark:border-amber-900/60 p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-xs text-amber-950 dark:text-amber-100">
                        {mod.node}
                      </span>
                      <span className="text-[10px] font-mono text-amber-700 dark:text-amber-400">
                        {mod.type}
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      {mod.changes.map((chg, cIdx) => (
                        <div
                          key={`${chg.path}_${cIdx}`}
                          className="text-[11px] font-mono bg-[#faf7f2] dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-lg px-2.5 py-1.5 space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-[#191c18] dark:text-[#f0f5ef]">
                              {chg.path}
                            </span>
                            {chg.sensitive && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 font-sans text-[10px] font-semibold">
                                <AlertTriangle className="w-2.5 h-2.5" />
                                <span>Sensitive</span>
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 break-all">
                            <span className="text-rose-700 dark:text-rose-300">
                              {formatDiffValue(chg.before)}
                            </span>
                            <ArrowRight className="w-3 h-3 text-[#5e6659] shrink-0" />
                            <span className="text-emerald-700 dark:text-emerald-300 font-semibold">
                              {formatDiffValue(chg.after)}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Connections */}
          {(workflowDiff.connections.added.length > 0 || workflowDiff.connections.removed.length > 0) && (
            <div className="rounded-xl border border-[#e7dfd5] dark:border-[#2b382a] bg-[#faf7f2] dark:bg-[#141b14] p-3 space-y-2">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#5e6659] dark:text-[#9aa897]">
                <GitBranch className="w-3.5 h-3.5 text-[#3d523c] dark:text-[#7da575]" />
                <span>
                  Connections ({workflowDiff.connections.added.length + workflowDiff.connections.removed.length})
                </span>
              </div>
              <div className="space-y-1 font-mono text-[11px]">
                {workflowDiff.connections.added.map((edge) => (
                  <div
                    key={`add_${edge}`}
                    className="px-2.5 py-1 rounded bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200"
                  >
                    + {edge}
                  </div>
                ))}
                {workflowDiff.connections.removed.map((edge) => (
                  <div
                    key={`rem_${edge}`}
                    className="px-2.5 py-1 rounded bg-rose-50 dark:bg-rose-950/30 text-rose-800 dark:text-rose-200"
                  >
                    - {edge}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Credential Reference Changes */}
          {workflowDiff.credentialChanges.length > 0 && (
            <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>Credential Reference Changes ({workflowDiff.credentialChanges.length})</span>
                </div>
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-800 dark:text-amber-300">
                  <AlertTriangle className="w-3 h-3" />
                  <span>Review Auth Bindings</span>
                </span>
              </div>
              <div className="space-y-1.5 text-[11px] font-mono">
                {workflowDiff.credentialChanges.map((cred, idx) => (
                  <div
                    key={`${cred.node}_${idx}`}
                    className="px-2.5 py-1.5 rounded-lg bg-white/90 dark:bg-[#141b14] border border-amber-200 dark:border-amber-900/60 flex flex-wrap items-center gap-1.5"
                  >
                    <span className="font-bold text-[#191c18] dark:text-[#f0f5ef]">{cred.node}:</span>
                    <span className="text-rose-700 dark:text-rose-300">{cred.before || '(none)'}</span>
                    <ArrowRight className="w-3 h-3 text-[#5e6659]" />
                    <span className="text-emerald-700 dark:text-emerald-300 font-semibold">
                      {cred.after || '(none)'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Existing LCS Line Diff Table */
        <div className="overflow-x-auto max-h-[420px] custom-scrollbar">
          <table className="w-full border-collapse">
            <tbody>
              {diffLines.map((line, idx) => (
                <tr
                  key={idx}
                  className={
                    line.type === 'add'
                      ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200'
                      : line.type === 'del'
                      ? 'bg-rose-50 dark:bg-rose-950/30 text-rose-900 dark:text-rose-200'
                      : 'text-[#2d332a] dark:text-[#d3ddd0]'
                  }
                >
                  <td className="w-8 pr-2 text-right select-none opacity-40 text-[10px]">
                    {line.oldLine || ' '}
                  </td>
                  <td className="w-8 pr-2 text-right select-none opacity-40 text-[10px]">
                    {line.newLine || ' '}
                  </td>
                  <td className="w-6 select-none font-bold text-center">
                    {line.type === 'add' ? '+' : line.type === 'del' ? '-' : ' '}
                  </td>
                  <td className="whitespace-pre pl-2 py-0.5">{line.text || ' '}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
