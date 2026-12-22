import React, { useState } from 'react';
import {
  GitCommit,
  GitBranch,
  Copy,
  Check,
  ChevronRight,
  Clock,
  ArrowRight
} from 'lucide-react';
import { RepositoryCommit } from '../../types';
import { DiffViewer } from './DiffViewer';
import { generateInitialsAvatar } from '../../services/versionControl';

interface CommitHistoryProps {
  commits: RepositoryCommit[];
  currentBranch: string;
}

export const CommitHistory: React.FC<CommitHistoryProps> = ({
  commits,
  currentBranch
}) => {
  const [selectedCommit, setSelectedCommit] = useState<RepositoryCommit | null>(null);
  const [copiedSha, setCopiedSha] = useState<string | null>(null);

  const handleCopySha = (sha: string, e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(sha);
    setCopiedSha(sha);
    setTimeout(() => setCopiedSha(null), 2000);
  };

  const branchCommits = commits.filter(
    (c) => c.branch === currentBranch || c.branch === 'main'
  );

  return (
    <div className="space-y-4">
      {/* Commit List Container */}
      <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl overflow-hidden shadow-xs">
        <div className="bg-[#faf7f2] dark:bg-[#141b14] px-5 py-3 border-b border-[#e7dfd5] dark:border-[#2b382a] flex items-center justify-between text-xs font-semibold text-[#5e6659] dark:text-[#9aa897]">
          <div className="flex items-center gap-2">
            <GitCommit className="w-4 h-4 text-[#3d523c] dark:text-[#7da575]" />
            <span>Commits on {currentBranch}</span>
          </div>
          <span className="font-mono text-[11px]">{branchCommits.length} commits</span>
        </div>

        <div className="divide-y divide-[#f0eae1] dark:divide-[#222e21]">
          {branchCommits.map((commit) => {
            const isSelected = selectedCommit?.id === commit.id;

            return (
              <div
                key={commit.id}
                onClick={() => setSelectedCommit(isSelected ? null : commit)}
                className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs cursor-pointer transition-colors ${
                  isSelected
                    ? 'bg-[#edf3ec]/70 dark:bg-[#202d1f]/70'
                    : 'hover:bg-[#faf7f2] dark:hover:bg-[#151c15]'
                }`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  <img
                    src={commit.author.avatar || generateInitialsAvatar(commit.author.name)}
                    alt={commit.author.name}
                    className="w-7 h-7 rounded-full object-cover shrink-0 mt-0.5"
                  />
                  <div className="min-w-0 space-y-0.5">
                    <h4 className="font-bold text-[#191c18] dark:text-[#f0f5ef] truncate">
                      {commit.message.split('\n')[0]}
                    </h4>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#5e6659] dark:text-[#9aa897]">
                      <span className="font-medium text-[#2d332a] dark:text-[#d3ddd0]">
                        {commit.author.name}
                      </span>
                      <span>committed on</span>
                      <span>{new Date(commit.timestamp).toLocaleDateString()}</span>
                      <span>·</span>
                      <span className="font-mono text-emerald-600 font-semibold">
                        +{commit.stats.additions}
                      </span>
                      <span className="font-mono text-rose-600 font-semibold">
                        -{commit.stats.deletions}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                  <button
                    onClick={(e) => handleCopySha(commit.id, e)}
                    className="flex items-center gap-1 font-mono text-[11px] px-2 py-1 bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-lg text-[#3d523c] dark:text-[#7da575] hover:bg-[#ede7dd] transition-colors"
                  >
                    {copiedSha === commit.id ? (
                      <Check className="w-3 h-3 text-emerald-600" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                    <span>{commit.id.substring(0, 7)}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Selected Commit Details & Diff Inspection */}
      {selectedCommit && (
        <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-[#e7dfd5] dark:border-[#2b382a] pb-3 text-xs">
            <div>
              <span className="text-[10px] uppercase font-bold text-[#5e6659] dark:text-[#9aa897] tracking-wider block">
                Commit Snapshot
              </span>
              <h3 className="font-bold text-sm text-[#191c18] dark:text-[#f0f5ef]">
                {selectedCommit.message}
              </h3>
            </div>
            <span className="font-mono text-xs text-[#3d523c] dark:text-[#7da575]">
              SHA: {selectedCommit.id}
            </span>
          </div>

          <div className="space-y-3">
            <h4 className="text-xs font-semibold text-[#191c18] dark:text-[#f0f5ef]">
              Files in this Commit Tree ({Object.keys(selectedCommit.tree).length}):
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-mono">
              {Object.values(selectedCommit.tree).map((f) => (
                <div
                  key={f.path}
                  className="p-2.5 rounded-xl bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] flex items-center justify-between"
                >
                  <span className="truncate">{f.path}</span>
                  <span className="text-[10px] text-[#5e6659] shrink-0">{f.sizeBytes} B</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
