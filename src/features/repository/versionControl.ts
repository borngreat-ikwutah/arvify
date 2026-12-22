/**
 * DevMatrix Version Control Engine
 * Provides content-addressable commit trees, branch pointers, and PR diff/merging
 */
import {
  ProjectWorkspace,
  RepositoryFile,
  RepositoryCommit,
  RepositoryBranch,
  PullRequest,
  CommitStats,
  N8nWorkflow,
  AIAgent
} from '../../shared/types/index';

/**
 * Fast deterministic content hash (SHA-1 simulation for web browser)
 */
export function generateHash(input: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  const part1 = (4294967296 + (h1 >>> 0)).toString(16).substring(1);
  const part2 = (4294967296 + (h2 >>> 0)).toString(16).substring(1);
  return `${part1}${part2}`.padEnd(40, '0').slice(0, 40);
}

/**
 * Deterministic inline SVG avatar generator (zero external CDN dependencies)
 */
export function generateInitialsAvatar(name: string): string {
  const clean = (name || 'DM').trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  const initials =
    parts.length >= 2
      ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
      : clean.slice(0, 2).toUpperCase();
  const palettes = [
    ['#3d523c', '#f5f2eb'],
    ['#7a1c30', '#fdfbf7'],
    ['#2c3a2b', '#e8efe6'],
    ['#4f664b', '#f9f6f0']
  ];
  let sum = 0;
  for (let i = 0; i < clean.length; i++) sum += clean.charCodeAt(i);
  const [bg, fg] = palettes[sum % palettes.length];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96"><rect width="96" height="96" rx="16" fill="${bg}"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="${fg}" font-family="system-ui,sans-serif" font-weight="700" font-size="34">${initials}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

/**
 * Line-by-line LCS diff calculation (handles multi-line YAML/JSON insertions cleanly)
 */
export function calculateLineDiff(
  oldContent: string,
  newContent: string
): {
  stats: CommitStats;
  diffLines: Array<{ type: 'add' | 'del' | 'same'; text: string; oldLine?: number; newLine?: number }>;
} {
  const oldLines = oldContent ? oldContent.split('\n') : [];
  const newLines = newContent ? newContent.split('\n') : [];

  const diffLines: Array<{ type: 'add' | 'del' | 'same'; text: string; oldLine?: number; newLine?: number }> = [];
  let additions = 0;
  let deletions = 0;

  // Guard DP memory for huge files (> 1200 lines)
  if (oldLines.length * newLines.length > 450000) {
    let o = 0;
    let n = 0;
    while (o < oldLines.length || n < newLines.length) {
      if (o < oldLines.length && n < newLines.length && oldLines[o] === newLines[n]) {
        diffLines.push({ type: 'same', text: oldLines[o], oldLine: o + 1, newLine: n + 1 });
        o++;
        n++;
      } else if (o < oldLines.length) {
        diffLines.push({ type: 'del', text: oldLines[o], oldLine: o + 1 });
        deletions++;
        o++;
      } else if (n < newLines.length) {
        diffLines.push({ type: 'add', text: newLines[n], newLine: n + 1 });
        additions++;
        n++;
      }
    }
    return { stats: { additions, deletions, filesChanged: 1 }, diffLines };
  }

  const m = oldLines.length;
  const n = newLines.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));

  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (oldLines[i] === newLines[j]) {
        dp[i][j] = 1 + dp[i + 1][j + 1];
      } else {
        dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1];
      }
    }
  }

  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (oldLines[i] === newLines[j]) {
      diffLines.push({ type: 'same', text: oldLines[i], oldLine: i + 1, newLine: j + 1 });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      diffLines.push({ type: 'del', text: oldLines[i], oldLine: i + 1 });
      deletions++;
      i++;
    } else {
      diffLines.push({ type: 'add', text: newLines[j], newLine: j + 1 });
      additions++;
      j++;
    }
  }

  while (i < m) {
    diffLines.push({ type: 'del', text: oldLines[i], oldLine: i + 1 });
    deletions++;
    i++;
  }
  while (j < n) {
    diffLines.push({ type: 'add', text: newLines[j], newLine: j + 1 });
    additions++;
    j++;
  }

  return {
    stats: {
      additions,
      deletions,
      filesChanged: 1
    },
    diffLines
  };
}

/**
 * Initialize repository file tree from existing workspace and attached workflows
 */
export function initializeRepositoryTree(
  repo: ProjectWorkspace,
  workflows: N8nWorkflow[] = [],
  agents: AIAgent[] = []
): {
  tree: Record<string, RepositoryFile>;
  initialCommit: RepositoryCommit;
  mainBranch: RepositoryBranch;
} {
  const tree: Record<string, RepositoryFile> = {};
  const now = new Date().toISOString();

  // 1. README.md
  const readmeContent =
    repo.readme ||
    `# ${repo.name}\n\n> ${repo.description || 'AI Automation Repository'}\n\n## Overview\nDocument your automated workflows, trigger endpoints, and credentials here.`;
  tree['README.md'] = {
    path: 'README.md',
    name: 'README.md',
    type: 'doc',
    content: readmeContent,
    sha: generateHash(readmeContent),
    sizeBytes: new Blob([readmeContent]).size,
    updatedAt: now
  };

  // 2. devmatrix.config.json
  const configContent = JSON.stringify(
    {
      name: repo.name,
      slug: repo.slug,
      version: repo.version || '1.0.0',
      environment: repo.environment,
      category: repo.category || 'Business Automation',
      isPublic: repo.isPublic !== false,
      tags: repo.tags || ['automation']
    },
    null,
    2
  );
  tree['devmatrix.config.json'] = {
    path: 'devmatrix.config.json',
    name: 'devmatrix.config.json',
    type: 'config',
    content: configContent,
    sha: generateHash(configContent),
    sizeBytes: new Blob([configContent]).size,
    updatedAt: now
  };

  // 3. Workflows in workflows/ folder
  const repoWorkflows = workflows.filter(
    (w) => repo.workflowIds?.includes(w.id) || w.workspaceId === repo.id
  );
  repoWorkflows.forEach((wf) => {
    const fileName = `workflows/${(wf.name || 'workflow').toLowerCase().replace(/[^a-z0-9_-]/g, '_')}.json`;
    const wfContent = JSON.stringify(
      {
        id: wf.id,
        name: wf.name,
        description: wf.description,
        triggerType: wf.triggerType,
        active: wf.active,
        nodes: wf.nodes,
        connections: wf.connections
      },
      null,
      2
    );
    tree[fileName] = {
      path: fileName,
      name: `${wf.name}.json`,
      type: 'workflow',
      content: wfContent,
      sha: generateHash(wfContent),
      sizeBytes: new Blob([wfContent]).size,
      updatedAt: now
    };
  });

  // 4. Agents in agents/ folder
  const repoAgents = agents.filter(
    (a) => repo.agentIds?.includes(a.id) || a.workspaceId === repo.id
  );
  repoAgents.forEach((ag) => {
    const fileName = `agents/${(ag.name || 'agent').toLowerCase().replace(/[^a-z0-9_-]/g, '_')}.json`;
    const agContent = JSON.stringify(
      {
        id: ag.id,
        name: ag.name,
        model: ag.model,
        systemPrompt: ag.systemPrompt,
        tools: ag.tools,
        instructions: ag.instructions
      },
      null,
      2
    );
    tree[fileName] = {
      path: fileName,
      name: `${ag.name}.json`,
      type: 'agent',
      content: agContent,
      sha: generateHash(agContent),
      sizeBytes: new Blob([agContent]).size,
      updatedAt: now
    };
  });

  const commitId = generateHash(`initial_commit_${repo.id}_${now}`);
  const initialCommit: RepositoryCommit = {
    id: commitId,
    parentCommitId: null,
    branch: 'main',
    author: {
      id: repo.ownerId || 'usr_dev_01',
      name: repo.ownerName || 'Lead Builder',
      avatar: generateInitialsAvatar(repo.ownerName || 'Lead Builder')
    },
    message: 'Initial repository scaffold (workflows, agents, configuration)',
    timestamp: now,
    tree,
    stats: {
      additions: Object.keys(tree).length * 15,
      deletions: 0,
      filesChanged: Object.keys(tree).length
    }
  };

  const mainBranch: RepositoryBranch = {
    name: 'main',
    headCommitId: commitId,
    createdBy: repo.ownerName || 'Lead Builder',
    createdAt: now,
    updatedAt: now,
    isDefault: true
  };

  return { tree, initialCommit, mainBranch };
}

/**
 * Creates a new commit in the repository and advances the branch pointer
 */
export function commitChanges(
  repo: ProjectWorkspace,
  branchName: string,
  message: string,
  updatedFiles: Record<string, string>, // path -> new content
  author: { id: string; name: string; avatar: string }
): { updatedRepo: ProjectWorkspace; newCommit: RepositoryCommit } {
  const currentBranch = (repo.branches || []).find((b) => b.name === branchName) || {
    name: branchName,
    headCommitId: repo.currentHeadCommit || 'initial',
    createdBy: author.name,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    isDefault: branchName === 'main'
  };

  const parentCommit = (repo.commits || []).find((c) => c.id === currentBranch.headCommitId);
  const baseTree: Record<string, RepositoryFile> = parentCommit
    ? { ...parentCommit.tree }
    : { ...(repo.files || {}) };

  let totalAdditions = 0;
  let totalDeletions = 0;
  let filesChanged = 0;
  const now = new Date().toISOString();

  // Apply changes to tree
  for (const [path, newContent] of Object.entries(updatedFiles)) {
    const existingFile = baseTree[path];
    const diff = calculateLineDiff(existingFile?.content || '', newContent);
    totalAdditions += diff.stats.additions;
    totalDeletions += diff.stats.deletions;
    filesChanged++;

    let fileType: RepositoryFile['type'] = 'doc';
    if (path.endsWith('.yml') || path.endsWith('.yaml')) fileType = 'dsl';
    else if (path.startsWith('prompts/')) fileType = 'prompt';
    else if (path.startsWith('workflows/')) fileType = 'workflow';
    else if (path.startsWith('agents/')) fileType = 'agent';
    else if (path.endsWith('.json')) fileType = 'config';

    baseTree[path] = {
      path,
      name: path.split('/').pop() || path,
      type: fileType,
      content: newContent,
      sha: generateHash(newContent),
      sizeBytes: new Blob([newContent]).size,
      updatedAt: now
    };
  }

  const newCommitId = generateHash(`commit_${repo.id}_${branchName}_${now}_${message}`);
  const newCommit: RepositoryCommit = {
    id: newCommitId,
    parentCommitId: parentCommit?.id || null,
    branch: branchName,
    author,
    message: message.trim() || 'Update automation files',
    timestamp: now,
    tree: baseTree,
    stats: {
      additions: totalAdditions,
      deletions: totalDeletions,
      filesChanged
    }
  };

  const updatedBranches = (repo.branches || []).map((b) => {
    if (b.name === branchName) {
      return {
        ...b,
        headCommitId: newCommitId,
        updatedAt: now
      };
    }
    return b;
  });

  if (!updatedBranches.some((b) => b.name === branchName)) {
    updatedBranches.push({
      name: branchName,
      headCommitId: newCommitId,
      createdBy: author.name,
      createdAt: now,
      updatedAt: now,
      isDefault: branchName === 'main'
    });
  }

  const updatedRepo: ProjectWorkspace = {
    ...repo,
    currentHeadCommit: newCommitId,
    currentBranch: branchName,
    branches: updatedBranches,
    commits: [newCommit, ...(repo.commits || [])],
    files: baseTree,
    readme: baseTree['README.md'] ? baseTree['README.md'].content : repo.readme,
    updatedAt: now
  };

  return { updatedRepo, newCommit };
}

/**
 * Creates a new branch pointing to an existing branch's HEAD commit
 */
export function createBranch(
  repo: ProjectWorkspace,
  newBranchName: string,
  sourceBranchName = 'main',
  createdBy = 'Lead Builder'
): ProjectWorkspace {
  const cleanName = newBranchName.trim().toLowerCase().replace(/[^a-z0-9/_-]/g, '-');
  const sourceBranch = (repo.branches || []).find((b) => b.name === sourceBranchName);
  const headCommitId = sourceBranch?.headCommitId || repo.currentHeadCommit || 'head';

  const newBranch: RepositoryBranch = {
    name: cleanName,
    headCommitId,
    createdBy,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    isDefault: false
  };

  return {
    ...repo,
    currentBranch: cleanName,
    branches: [...(repo.branches || []).filter((b) => b.name !== cleanName), newBranch],
    updatedAt: new Date().toISOString()
  };
}

/**
 * Creates a Pull Request comparing two branches
 */
export function createPullRequest(
  repo: ProjectWorkspace,
  title: string,
  description: string,
  sourceBranch: string,
  targetBranch: string,
  author: { id: string; name: string; avatar: string }
): { updatedRepo: ProjectWorkspace; pullRequest: PullRequest } {
  const source = (repo.branches || []).find((b) => b.name === sourceBranch);
  const target = (repo.branches || []).find((b) => b.name === targetBranch);

  const sourceCommit = (repo.commits || []).find((c) => c.id === source?.headCommitId);
  const targetCommit = (repo.commits || []).find((c) => c.id === target?.headCommitId);

  const sourceTree = sourceCommit?.tree || {};
  const targetTree = targetCommit?.tree || {};

  let additions = 0;
  let deletions = 0;
  let filesChanged = 0;

  const allPaths = Array.from(new Set([...Object.keys(sourceTree), ...Object.keys(targetTree)]));
  for (const path of allPaths) {
    const sContent = sourceTree[path]?.content || '';
    const tContent = targetTree[path]?.content || '';
    if (sContent !== tContent) {
      const diff = calculateLineDiff(tContent, sContent);
      additions += diff.stats.additions;
      deletions += diff.stats.deletions;
      filesChanged++;
    }
  }

  const prNumber = (repo.pullRequests?.length || 0) + 1;
  const newPR: PullRequest = {
    id: `pr_${Date.now()}`,
    number: prNumber,
    title: title.trim() || `Merge ${sourceBranch} into ${targetBranch}`,
    description: description.trim(),
    author,
    sourceBranch,
    targetBranch,
    status: 'open',
    diffSummary: {
      additions,
      deletions,
      filesChanged
    },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  const updatedRepo: ProjectWorkspace = {
    ...repo,
    pullRequests: [newPR, ...(repo.pullRequests || [])],
    updatedAt: new Date().toISOString()
  };

  return { updatedRepo, pullRequest: newPR };
}

/**
 * Merges a Pull Request and creates a merge commit on the target branch
 */
export function mergePullRequest(
  repo: ProjectWorkspace,
  prId: string,
  mergedBy = 'Lead Builder'
): ProjectWorkspace {
  const pr = (repo.pullRequests || []).find((p) => p.id === prId);
  if (!pr || pr.status !== 'open') return repo;

  const sourceBranch = (repo.branches || []).find((b) => b.name === pr.sourceBranch);
  const sourceCommit = (repo.commits || []).find((c) => c.id === sourceBranch?.headCommitId);

  if (!sourceCommit) return repo;

  const mergeAuthor = {
    id: 'usr_merger',
    name: mergedBy,
    avatar: generateInitialsAvatar(mergedBy)
  };

  // Perform commit on target branch with source branch tree
  const updatedFiles: Record<string, string> = {};
  for (const [path, file] of Object.entries(sourceCommit.tree)) {
    updatedFiles[path] = file.content;
  }

  const { updatedRepo } = commitChanges(
    repo,
    pr.targetBranch,
    `Merge pull request #${pr.number} from ${pr.sourceBranch}\n\n${pr.title}`,
    updatedFiles,
    mergeAuthor
  );

  const finalPRs = (updatedRepo.pullRequests || []).map((p) => {
    if (p.id === prId) {
      return {
        ...p,
        status: 'merged' as const,
        mergedAt: new Date().toISOString(),
        mergedBy
      };
    }
    return p;
  });

  return {
    ...updatedRepo,
    pullRequests: finalPRs,
    currentBranch: pr.targetBranch
  };
}

/**
 * Scans content for hardcoded secrets, API keys, or access tokens
 */
export function scanContentForSecrets(content: string): {
  found: boolean;
  matches: string[];
  message: string;
} {
  if (!content) return { found: false, matches: [], message: '' };

  const matches: string[] = [];
  const patterns: Array<{ regex: RegExp; name: string }> = [
    { regex: /sk-ant-[a-zA-Z0-9_-]{16,}/g, name: 'Anthropic API Key' },
    { regex: /sk-[a-zA-Z0-9_-]{20,}/g, name: 'OpenAI Secret Key' },
    { regex: /AIza[a-zA-Z0-9_-]{20,}/g, name: 'Google API Key' },
    { regex: /n8n_[a-zA-Z0-9]{16,}/g, name: 'n8n API Key' },
    { regex: /app-[a-zA-Z0-9]{16,}/g, name: 'Dify App Service Key' },
    { regex: /dataset-[a-zA-Z0-9]{16,}/g, name: 'Dify Knowledge Token' },
    { regex: /dify-[a-zA-Z0-9_-]{16,}/g, name: 'Dify API Token' },
    { regex: /gsk_[a-zA-Z0-9]{20,}/g, name: 'Groq API Key' },
    { regex: /ghp_[a-zA-Z0-9]{36}/g, name: 'GitHub Personal Token' },
    { regex: /Bearer\s+[a-zA-Z0-9._-]{20,}/gi, name: 'Bearer Auth Token' },
    { regex: /DEV_SECRET_[a-zA-Z0-9_-]+/g, name: 'DevMatrix Vault Secret' }
  ];

  for (const p of patterns) {
    const hits = content.match(p.regex);
    if (hits && hits.length > 0) {
      matches.push(...hits.map((h) => `${p.name}: ${h.slice(0, 10)}...`));
    }
  }

  return {
    found: matches.length > 0,
    matches,
    message: matches.length > 0
      ? `Detected ${matches.length} sensitive secret(s) in staged file: ${matches.slice(0, 3).join(', ')}`
      : ''
  };
}

/**
 * Automatically sanitizes content by replacing plaintext keys with vault tokens
 */
export function sanitizeContentSecrets(content: string): {
  sanitized: string;
  redactedCount: number;
} {
  let sanitized = content;
  let redactedCount = 0;

  const patterns = [
    /sk-ant-[a-zA-Z0-9_-]{16,}/g,
    /sk-[a-zA-Z0-9_-]{20,}/g,
    /AIza[a-zA-Z0-9_-]{20,}/g,
    /n8n_[a-zA-Z0-9]{16,}/g,
    /app-[a-zA-Z0-9]{16,}/g,
    /dataset-[a-zA-Z0-9]{16,}/g,
    /dify-[a-zA-Z0-9_-]{16,}/g,
    /gsk_[a-zA-Z0-9]{20,}/g,
    /ghp_[a-zA-Z0-9]{36}/g,
    /Bearer\s+[a-zA-Z0-9._-]{20,}/gi,
    /DEV_SECRET_[a-zA-Z0-9_-]+/g
  ];

  for (const regex of patterns) {
    const hits = sanitized.match(regex);
    if (hits) {
      redactedCount += hits.length;
      sanitized = sanitized.replace(regex, '{{VAULT_SECRET_TOKEN}}');
    }
  }

  return { sanitized, redactedCount };
}

