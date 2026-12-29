import React, { useState, useMemo } from 'react';
import { authedFetch } from '@/features/auth/authedFetch';
import {
  GitPullRequest,
  GitMerge,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  ShieldCheck,
  Plus,
  ArrowRight,
  Sparkles,
  RefreshCw,
  Check,
  FileCode
} from 'lucide-react';
import {
  ProjectWorkspace,
  PullRequest,
  UserProfile,
  AiPrReview,
  WorkspaceCollabRole
} from '@/shared/types/index';
import {
  createPullRequest,
  mergePullRequest,
  calculateLineDiff,
  generateInitialsAvatar
} from './versionControl';
import { DiffViewer } from './DiffViewer';

interface PullRequestViewProps {
  repo: ProjectWorkspace;
  onUpdateRepo: (updatedRepo: ProjectWorkspace) => void;
  currentUser: UserProfile | null;
  currentUserRole?: WorkspaceCollabRole;
}

export const PullRequestView: React.FC<PullRequestViewProps> = ({
  repo,
  onUpdateRepo,
  currentUser,
  currentUserRole
}) => {
  const effectiveRole: WorkspaceCollabRole =
    currentUserRole ||
    (!repo.ownerId || currentUser?.id === repo.ownerId ? 'owner' : 'read');
  const canMaintainPr = effectiveRole === 'owner' || effectiveRole === 'maintainer';

  const [selectedPR, setSelectedPR] = useState<PullRequest | null>(null);
  const [isCreatingPR, setIsCreatingPR] = useState(false);

  // New PR form states
  const [prTitle, setPrTitle] = useState('');
  const [prDesc, setPrDesc] = useState('');
  const [sourceBranch, setSourceBranch] = useState(
    (repo.branches || [])[1]?.name || repo.currentBranch || 'feature/automation-update'
  );
  const [targetBranch, setTargetBranch] = useState('main');

  // Structured AI Review loading & fallback states
  const [aiReviewLoading, setAiReviewLoading] = useState(false);
  const [aiReviewError, setAiReviewError] = useState<string | null>(null);

  const pullRequests = repo.pullRequests || [];
  const branches = repo.branches || [
    { name: 'main', headCommitId: 'head', createdBy: 'System', createdAt: '', updatedAt: '', isDefault: true }
  ];

  // Compute live file-by-file diffs for currently selected PR
  const selectedPrFileDiffs = useMemo(() => {
    if (!selectedPR) return [];
    const sourceB = branches.find((b) => b.name === selectedPR.sourceBranch);
    const targetB = branches.find((b) => b.name === selectedPR.targetBranch);

    const sourceCommit = (repo.commits || []).find((c) => c.id === sourceB?.headCommitId);
    const targetCommit = (repo.commits || []).find((c) => c.id === targetB?.headCommitId);

    const sourceTree = sourceCommit?.tree || repo.files || {};
    const targetTree = targetCommit?.tree || {};
    const allPaths = Array.from(new Set([...Object.keys(sourceTree), ...Object.keys(targetTree)]));

    const diffs: Array<{
      path: string;
      oldContent: string;
      newContent: string;
      additions: number;
      deletions: number;
    }> = [];

    for (const filePath of allPaths) {
      const oldContent = targetTree[filePath]?.content || '';
      const newContent = sourceTree[filePath]?.content || '';
      if (oldContent !== newContent) {
        const calc = calculateLineDiff(oldContent, newContent);
        diffs.push({
          path: filePath,
          oldContent,
          newContent,
          additions: calc.stats.additions,
          deletions: calc.stats.deletions
        });
      }
    }
    return diffs;
  }, [selectedPR, branches, repo.commits, repo.files]);

  const handleCreatePR = (e: React.FormEvent) => {
    e.preventDefault();
    if (!prTitle.trim()) return;

    const author = {
      id: currentUser?.id || 'usr_dev_01',
      name: currentUser?.name || 'Lead Builder',
      avatar: currentUser?.avatar || generateInitialsAvatar(currentUser?.name || 'Lead Builder')
    };

    const { updatedRepo, pullRequest } = createPullRequest(
      repo,
      prTitle,
      prDesc,
      sourceBranch,
      targetBranch,
      author
    );

    onUpdateRepo(updatedRepo);
    setIsCreatingPR(false);
    setSelectedPR(pullRequest);
    setPrTitle('');
    setPrDesc('');
  };

  const handleMerge = (prId: string) => {
    if (!canMaintainPr) return;
    const updated = mergePullRequest(repo, prId, currentUser?.name || 'Lead Builder');
    onUpdateRepo(updated);
    if (selectedPR && selectedPR.id === prId) {
      setSelectedPR({
        ...selectedPR,
        status: 'merged',
        mergedAt: new Date().toISOString(),
        mergedBy: currentUser?.name || 'Lead Builder'
      });
    }
  };

  const handleClosePR = (prId: string) => {
    if (!canMaintainPr) return;
    const now = new Date().toISOString();
    const updatedRepo: ProjectWorkspace = {
      ...repo,
      pullRequests: (repo.pullRequests || []).map((pr) =>
        pr.id === prId ? { ...pr, status: 'closed', updatedAt: now } : pr
      ),
      updatedAt: now
    };
    onUpdateRepo(updatedRepo);
    if (selectedPR && selectedPR.id === prId) {
      setSelectedPR({
        ...selectedPR,
        status: 'closed',
        updatedAt: now
      });
    }
  };

  const handleRunAiCodeReview = async (pr: PullRequest) => {
    setAiReviewLoading(true);
    setAiReviewError(null);

    try {
      const changedFilesPayload = selectedPrFileDiffs.map((d) => ({
        path: d.path,
        additions: d.additions,
        deletions: d.deletions,
        diffSnippet: d.newContent.slice(0, 1400)
      }));

      const res = await authedFetch('/api/copilot/review-pr', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: pr.title,
          description: pr.description,
          sourceBranch: pr.sourceBranch,
          targetBranch: pr.targetBranch,
          diffSummary: pr.diffSummary,
          changedFiles: changedFilesPayload
        })
      });

      const data = await res.json();
      if (res.ok && data.ok && data.review) {
        const review: AiPrReview = data.review;
        const updatedPR: PullRequest = {
          ...pr,
          aiReview: review,
          aiReviewSummary: review.summary,
          updatedAt: new Date().toISOString()
        };

        const updatedRepo: ProjectWorkspace = {
          ...repo,
          pullRequests: (repo.pullRequests || []).map((item) =>
            item.id === pr.id ? updatedPR : item
          ),
          updatedAt: new Date().toISOString()
        };

        setSelectedPR(updatedPR);
        onUpdateRepo(updatedRepo);
      } else {
        setAiReviewError(data.error || 'Built-in AI PR review is temporarily unavailable. Please try again in a few minutes.');
      }
    } catch (err: any) {
      setAiReviewError(err.message || 'Network error running AI Pull Request review.');
    } finally {
      setAiReviewLoading(false);
    }
  };

  const activeReview = selectedPR?.aiReview;

  return (
    <div className="space-y-6">
      {/* PR Header Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef] uppercase tracking-wider">
            Pull Requests ({pullRequests.length})
          </h2>
          <p className="text-xs text-[#5e6659] dark:text-[#9aa897] mt-0.5">
            Review automation graph changes, Dify DSL diffs, and merge into production branches
          </p>
        </div>

        {!isCreatingPR && (
          <button
            onClick={() => setIsCreatingPR(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-[#7a1c30] hover:bg-[#661728] text-white text-xs font-semibold rounded-xl shadow-xs transition-colors shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Pull Request</span>
          </button>
        )}
      </div>

      {/* New PR Form Modal/Inline */}
      {isCreatingPR && (
        <div className="bg-white dark:bg-[#1e271e] border border-[#e6dfd5] dark:border-[#2c3a2b] rounded-2xl p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-[#e6dfd5] dark:border-[#2c3a2b] pb-3 text-xs">
            <h3 className="font-bold text-[#191c18] dark:text-[#f0f5ef]">
              Open a New Pull Request
            </h3>
            <button
              onClick={() => setIsCreatingPR(false)}
              className="text-[#5e6659] hover:text-[#191c18] dark:hover:text-white"
            >
              Cancel
            </button>
          </div>

          {/* Branch Comparator Strip */}
          <div className="p-3 rounded-xl bg-[#faf8f5] dark:bg-[#141b14] border border-[#e6dfd5] dark:border-[#2c3a2b] flex flex-wrap items-center gap-3 text-xs">
            <div className="flex items-center gap-2">
              <span className="text-[#5e6659] dark:text-[#9aa897]">base:</span>
              <select
                value={targetBranch}
                onChange={(e) => setTargetBranch(e.target.value)}
                className="bg-white dark:bg-[#1c241c] border border-[#ded5c7] dark:border-[#2c3a2b] rounded-lg px-2.5 py-1 font-mono text-xs text-[#191c18] dark:text-[#f0f5ef]"
              >
                {branches.map((b) => (
                  <option key={b.name} value={b.name}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>

            <ArrowRight className="w-3.5 h-3.5 text-[#5e6659]" />

            <div className="flex items-center gap-2">
              <span className="text-[#5e6659] dark:text-[#9aa897]">compare:</span>
              <select
                value={sourceBranch}
                onChange={(e) => setSourceBranch(e.target.value)}
                className="bg-white dark:bg-[#1c241c] border border-[#ded5c7] dark:border-[#2c3a2b] rounded-lg px-2.5 py-1 font-mono text-xs text-[#191c18] dark:text-[#f0f5ef]"
              >
                {branches.map((b) => (
                  <option key={b.name} value={b.name}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <form onSubmit={handleCreatePR} className="space-y-3.5 text-xs">
            <div>
              <label className="block font-semibold text-[#191c18] dark:text-[#f0f5ef] mb-1">
                Title
              </label>
              <input
                type="text"
                required
                value={prTitle}
                onChange={(e) => setPrTitle(e.target.value)}
                placeholder="e.g. Add webhook retry exponential backoff & Gemini prompt tuning"
                className="w-full bg-[#faf8f5] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2c3a2b] rounded-xl px-3 py-2 text-[#191c18] dark:text-[#f0f5ef] focus:outline-none focus:ring-2 focus:ring-[#3d523c]/20"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#191c18] dark:text-[#f0f5ef] mb-1">
                Description / Release Notes
              </label>
              <textarea
                rows={3}
                value={prDesc}
                onChange={(e) => setPrDesc(e.target.value)}
                placeholder="Explain what was modified in the automation DAG or agent prompt..."
                className="w-full bg-[#faf8f5] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2c3a2b] rounded-xl px-3 py-2 text-[#191c18] dark:text-[#f0f5ef] focus:outline-none focus:ring-2 focus:ring-[#3d523c]/20"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsCreatingPR(false)}
                className="px-4 py-2 text-xs text-[#5e6659] dark:text-[#9aa897]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 bg-[#7a1c30] hover:bg-[#661728] text-white font-semibold rounded-xl shadow-xs transition-colors"
              >
                Create Pull Request
              </button>
            </div>
          </form>
        </div>
      )}

      {/* PR List Table */}
      <div className="bg-white dark:bg-[#1e271e] border border-[#e6dfd5] dark:border-[#2c3a2b] rounded-2xl overflow-hidden shadow-xs">
        <div className="bg-[#faf8f5] dark:bg-[#141b14] px-4 py-2.5 border-b border-[#e6dfd5] dark:border-[#2c3a2b] flex items-center justify-between text-xs font-semibold text-[#5e6659] dark:text-[#9aa897]">
          <span>Pull Requests</span>
          <span>Status & Author</span>
        </div>

        {pullRequests.length > 0 ? (
          <div className="divide-y divide-[#f0eae1] dark:divide-[#243023]">
            {pullRequests.map((pr) => {
              const isSelected = selectedPR?.id === pr.id;

              return (
                <div
                  key={pr.id}
                  onClick={() => {
                    setSelectedPR(isSelected ? null : pr);
                    setAiReviewError(null);
                  }}
                  className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-[#edf3ec]/70 dark:bg-[#202d1f]/70'
                      : 'hover:bg-[#faf8f5] dark:hover:bg-[#182018]'
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    {pr.status === 'merged' ? (
                      <GitMerge className="w-4 h-4 text-[#7a1c30] dark:text-[#f092a8] shrink-0 mt-0.5" />
                    ) : pr.status === 'closed' ? (
                      <AlertCircle className="w-4 h-4 text-[#8c6d48] shrink-0 mt-0.5" />
                    ) : (
                      <GitPullRequest className="w-4 h-4 text-[#3d523c] dark:text-[#7da575] shrink-0 mt-0.5" />
                    )}

                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2">
                        <h4 className="font-bold text-[#191c18] dark:text-[#f0f5ef] truncate">
                          {pr.title}
                        </h4>
                        <span className="text-[11px] font-mono tabular-nums text-[#5e6659] dark:text-[#9aa897]">
                          #{pr.number}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#5e6659] dark:text-[#9aa897]">
                        <span>
                          {pr.author.name} wants to merge{' '}
                          <code className="font-mono text-[#3d523c] dark:text-[#7da575]">
                            {pr.sourceBranch}
                          </code>{' '}
                          into{' '}
                          <code className="font-mono text-[#3d523c] dark:text-[#7da575]">
                            {pr.targetBranch}
                          </code>
                        </span>
                        <span>·</span>
                        <span className="text-[#3d523c] dark:text-[#7da575] font-mono tabular-nums font-semibold">
                          +{pr.diffSummary.additions}
                        </span>
                        <span className="text-[#7a1c30] dark:text-[#f092a8] font-mono tabular-nums font-semibold">
                          -{pr.diffSummary.deletions}
                        </span>
                      </div>
                    </div>
                  </div>

                  <span
                    className={`text-[11px] uppercase font-bold tracking-wider self-start sm:self-center shrink-0 ${
                      pr.status === 'merged'
                        ? 'text-[#7a1c30] dark:text-[#f092a8]'
                        : pr.status === 'open'
                        ? 'text-[#3d523c] dark:text-[#7da575]'
                        : 'text-[#8d9688]'
                    }`}
                  >
                    {pr.status}
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="p-8 text-center space-y-2 text-xs text-[#5e6659] dark:text-[#9aa897]">
            <GitPullRequest className="w-8 h-8 text-[#5e6659] mx-auto opacity-50" />
            <p>No pull requests have been opened yet.</p>
            <button
              onClick={() => setIsCreatingPR(true)}
              className="text-xs font-semibold text-[#3d523c] dark:text-[#7da575] hover:underline"
            >
              Open the first pull request &rarr;
            </button>
          </div>
        )}
      </div>

      {/* Selected PR Detail View */}
      {selectedPR && (
        <div className="bg-white dark:bg-[#1e271e] border border-[#e6dfd5] dark:border-[#2c3a2b] rounded-2xl p-6 shadow-xs space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#e6dfd5] dark:border-[#2c3a2b] pb-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-lg font-bold text-[#191c18] dark:text-[#f0f5ef]">
                  {selectedPR.title}
                </span>
                <span className="text-sm font-mono tabular-nums text-[#5e6659]">#{selectedPR.number}</span>
              </div>
              <p className="text-xs text-[#5e6659] dark:text-[#9aa897] mt-1">
                {selectedPR.description || 'No description provided.'}
              </p>
            </div>

            {selectedPR.status === 'open' ? (
              canMaintainPr ? (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => handleClosePR(selectedPR.id)}
                    className="px-3 py-2 bg-[#faf7f2] dark:bg-[#202b20] hover:bg-[#ede7dd] text-[#5e6659] dark:text-[#cdd7cb] border border-[#ded5c7] dark:border-[#2d3b2c] text-xs font-semibold rounded-xl transition-colors"
                  >
                    Close PR
                  </button>
                  <button
                    onClick={() => handleMerge(selectedPR.id)}
                    className="flex items-center gap-1.5 px-4 py-2 bg-[#7a1c30] hover:bg-[#661728] text-white text-xs font-semibold rounded-xl shadow-xs transition-colors"
                  >
                    <GitMerge className="w-3.5 h-3.5" />
                    <span>Merge Pull Request</span>
                  </button>
                </div>
              ) : (
                <span className="text-[11px] font-medium text-[#5e6659] dark:text-[#9aa897] bg-[#faf7f2] dark:bg-[#141b14] border border-[#e6dfd5] dark:border-[#2c3a2b] px-3 py-1.5 rounded-xl shrink-0">
                  Maintainer or owner required to merge or close
                </span>
              )
            ) : selectedPR.status === 'closed' ? (
              <span className="flex items-center gap-1.5 text-xs font-semibold text-[#8c6d48]">
                <AlertCircle className="w-4 h-4" />
                <span>Closed</span>
              </span>
            ) : (
              <span className="flex items-center gap-1.5 text-xs font-semibold text-[#3d523c] dark:text-[#7da575]">
                <Check className="w-4 h-4" />
                <span>Merged into {selectedPR.targetBranch}</span>
              </span>
            )}
          </div>

          {/* Structured AI Automated Code Review */}
          <div className="p-4 rounded-xl bg-[#faf8f5] dark:bg-[#141b14] border border-[#e6dfd5] dark:border-[#2c3a2b] space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs font-bold text-[#191c18] dark:text-[#f0f5ef]">
                <Sparkles className="w-4 h-4 text-[#7a1c30] dark:text-[#f092a8]" />
                <span>Arvify AI Code Review & Security Audit</span>
              </div>

              <button
                onClick={() => handleRunAiCodeReview(selectedPR)}
                disabled={aiReviewLoading}
                className="text-xs text-[#3d523c] dark:text-[#7da575] font-semibold hover:underline flex items-center gap-1.5 disabled:opacity-50"
              >
                {aiReviewLoading ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Analyzing branch diff...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{activeReview ? 'Re-run AI Review' : 'Run AI Review'}</span>
                  </>
                )}
              </button>
            </div>

            {aiReviewError && (
              <div className="p-3 rounded-lg bg-[#fdf2f4] dark:bg-[#2d181e] text-[#7a1c30] dark:text-[#f092a8] text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{aiReviewError}</span>
              </div>
            )}

            {activeReview ? (
              <div className="space-y-3 border-t border-[#e6dfd5] dark:border-[#2c3a2b] pt-3 text-xs">
                <div className="flex flex-wrap items-center gap-4">
                  <span
                    className={`flex items-center gap-1.5 font-bold uppercase tracking-wider text-[11px] ${
                      activeReview.verdict === 'approve'
                        ? 'text-[#3d523c] dark:text-[#7da575]'
                        : activeReview.verdict === 'request_changes'
                        ? 'text-[#7a1c30] dark:text-[#f092a8]'
                        : 'text-[#8c6d48] dark:text-[#d3a875]'
                    }`}
                  >
                    {activeReview.verdict === 'approve' ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : (
                      <AlertTriangle className="w-3.5 h-3.5" />
                    )}
                    <span>Verdict: {activeReview.verdict.replace('_', ' ')}</span>
                  </span>

                  <span className="text-[#8d9688]">·</span>

                  <span
                    className={`flex items-center gap-1.5 font-semibold text-[11px] ${
                      activeReview.securityChecksPassed
                        ? 'text-[#3d523c] dark:text-[#7da575]'
                        : 'text-[#7a1c30] dark:text-[#f092a8]'
                    }`}
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>
                      {activeReview.securityChecksPassed
                        ? 'No leaked credentials detected'
                        : 'Potential secret or security risk flagged'}
                    </span>
                  </span>
                </div>

                <p className="text-[#2d332a] dark:text-[#d3ddd0] leading-relaxed">
                  {activeReview.summary}
                </p>

                {activeReview.suggestions && activeReview.suggestions.length > 0 && (
                  <div className="space-y-2 pt-1">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#5e6659] dark:text-[#9aa897]">
                      Actionable Findings ({activeReview.suggestions.length})
                    </div>
                    <div className="space-y-1.5">
                      {activeReview.suggestions.map((s, idx) => (
                        <div
                          key={idx}
                          className="p-2.5 rounded-lg bg-white dark:bg-[#1e271e] border border-[#e6dfd5] dark:border-[#2c3a2b] flex items-start gap-2.5"
                        >
                          <span
                            className={`text-[10px] font-mono uppercase font-bold shrink-0 mt-0.5 ${
                              s.severity === 'critical'
                                ? 'text-[#7a1c30] dark:text-[#f092a8]'
                                : s.severity === 'warning'
                                ? 'text-[#8c6d48] dark:text-[#d3a875]'
                                : 'text-[#3d523c] dark:text-[#7da575]'
                            }`}
                          >
                            [{s.severity}]
                          </span>
                          <div className="min-w-0 space-y-0.5">
                            <div className="font-mono text-[11px] font-semibold text-[#191c18] dark:text-[#f0f5ef]">
                              {s.file}
                            </div>
                            <p className="text-xs text-[#5e6659] dark:text-[#9aa897]">{s.comment}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : selectedPR.aiReviewSummary ? (
              <div className="text-xs text-[#2d332a] dark:text-[#d3ddd0] leading-relaxed whitespace-pre-line border-t border-[#e6dfd5] dark:border-[#2c3a2b] pt-3">
                {selectedPR.aiReviewSummary}
              </div>
            ) : (
              <p className="text-xs text-[#5e6659] dark:text-[#9aa897]">
                Click &ldquo;Run AI Review&rdquo; to inspect this pull request with Gemini for leaked credentials, unhandled webhook errors, and prompt safety.
              </p>
            )}
          </div>

          {/* Changed Files Line-by-Line Diff Preview */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-[#191c18] dark:text-[#f0f5ef]">
              <FileCode className="w-4 h-4 text-[#3d523c] dark:text-[#7da575]" />
              <span>Changed Files ({selectedPrFileDiffs.length})</span>
            </div>

            {selectedPrFileDiffs.length > 0 ? (
              <div className="space-y-4">
                {selectedPrFileDiffs.map((diffItem) => (
                  <DiffViewer
                    key={diffItem.path}
                    filePath={diffItem.path}
                    oldContent={diffItem.oldContent}
                    newContent={diffItem.newContent}
                  />
                ))}
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-[#faf8f5] dark:bg-[#141b14] border border-[#e6dfd5] dark:border-[#2c3a2b] text-xs text-[#5e6659] dark:text-[#9aa897]">
                No line differences detected between <code className="font-mono">{selectedPR.sourceBranch}</code> and <code className="font-mono">{selectedPR.targetBranch}</code>.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
