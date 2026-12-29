import React, { useState, useEffect } from 'react';
import {
  FolderTree,
  GitBranch,
  GitCommit,
  GitPullRequest,
  Star,
  GitFork,
  Share2,
  Check,
  Plus,
  Workflow,
  Bot,
  Settings,
  Code2,
  FileText,
  Lock,
  Globe,
  ArrowRight,
  ExternalLink,
  ChevronDown,
  Layers,
  Terminal,
  Upload,
  Download,
  AlertTriangle,
  ShieldCheck,
  FileCode,
  Sparkles,
  RefreshCw,
  X,
  BookOpen,
  Users,
  Mail,
  Trash2,
  EyeOff,
  Copy,
  Activity,
  Clock,
  Eye
} from 'lucide-react';
import JSZip from 'jszip';
import { isDemoWorkspace, splitWorkspaces } from '@/shared/workItems';
import { EXAMPLE_WORKSPACES } from '@/shared/data/examples';
import {
  ProjectWorkspace,
  RepositoryFile,
  RepositoryCommit,
  RepositoryBranch,
  PullRequest,
  N8nWorkflow,
  AIAgent,
  VaultSecret,
  UserProfile,
  KnowledgeDocument,
  WorkspaceCollabRole,
  WorkspaceInviteRole,
  WorkspaceInvite,
  WorkspaceMemberRecord,
  WorkspaceVisibility,
  WorkspacePresence,
  WorkspaceActivityItem
} from '@/shared/types/index';
import {
  initializeRepositoryTree,
  commitChanges,
  createBranch,
  generateInitialsAvatar,
  scanContentForSecrets
} from './versionControl';
import { auth } from '@/shared/platform/firebase';
import { authedFetch } from '@/features/auth/authedFetch';
import {
  listMembers,
  updateMemberRole,
  removeMember,
  leaveWorkspace,
  createInvite,
  listInvites,
  revokeInvite,
  acceptInvite
} from '@/shared/platform/firestoreData';
import { parseAnyAutomationFile } from '@/features/automation/platformAdapters';
import { FileExplorer } from './FileExplorer';
import { FileViewer } from './FileViewer';
import { CommitHistory } from './CommitHistory';
import { PullRequestView } from './PullRequestView';

interface PublishFinding {
  file?: string;
  path: string;
  type: string;
  severity: 'high' | 'medium';
  preview: string;
}

interface RepositoryViewProps {
  workspaces: ProjectWorkspace[];
  activeWorkspace?: ProjectWorkspace;
  onSelectWorkspace: (ws: ProjectWorkspace) => void;
  onSaveWorkspace: (ws: ProjectWorkspace) => void | Promise<void>;
  onDeleteWorkspace?: (id: string) => void;
  onForkProject?: (ws: ProjectWorkspace) => void;
  onNavigateSection: (sectionKey: string) => void;
  workflows: N8nWorkflow[];
  agents: AIAgent[];
  vaultSecrets: VaultSecret[];
  knowledgeDocs?: KnowledgeDocument[];
  currentUser: UserProfile | null;
  onSelectWorkflowForStudio?: (wf: N8nWorkflow) => void;
  onSelectAgentForBuilder?: (agent: AIAgent) => void;
  onCloneWorkflow?: (wf: N8nWorkflow) => void;
  pendingInvitesForUser?: WorkspaceInvite[];
  onAcceptUserInvite?: (invite: WorkspaceInvite) => Promise<void>;
  onLeaveWorkspace?: (workspaceId: string) => void;
  workspacePresence?: WorkspacePresence[];
  workspaceActivity?: WorkspaceActivityItem[];
  unopenedProjectIds?: string[];
  hideExampleProjects?: boolean;
  onToggleHideExampleProjects?: () => void;
  onMarkProjectOpened?: (id: string) => void;
}

function formatCollabRoleLabel(role: WorkspaceCollabRole | string): string {
  switch (role) {
    case 'owner':
      return 'Owner';
    case 'maintainer':
      return 'Maintainer';
    case 'write':
      return 'Editor (Write)';
    case 'read':
      return 'Viewer (Read)';
    default:
      return String(role || 'Viewer');
  }
}

export const RepositoryView: React.FC<RepositoryViewProps> = ({
  workspaces,
  activeWorkspace,
  onSelectWorkspace,
  onSaveWorkspace,
  onDeleteWorkspace,
  onForkProject,
  onNavigateSection,
  workflows,
  agents,
  vaultSecrets,
  knowledgeDocs = [],
  currentUser,
  onSelectWorkflowForStudio,
  onSelectAgentForBuilder,
  onCloneWorkflow,
  pendingInvitesForUser = [],
  onAcceptUserInvite,
  onLeaveWorkspace,
  workspacePresence = [],
  workspaceActivity = [],
  unopenedProjectIds = [],
  hideExampleProjects: controlledHideExamples,
  onToggleHideExampleProjects,
  onMarkProjectOpened
}) => {
  const [localHideExamples, setLocalHideExamples] = useState(false);
  const isExamplesHidden = controlledHideExamples ?? localHideExamples;
  const handleToggleExamples = () => {
    if (onToggleHideExampleProjects) onToggleHideExampleProjects();
    else setLocalHideExamples((prev) => !prev);
  };

  const { userWorkspaces } = splitWorkspaces(workspaces, unopenedProjectIds);
  const exampleWorkspaces = EXAMPLE_WORKSPACES;
  const unopenedProjectSet = new Set(unopenedProjectIds);

  const [activeTab, setActiveTab] = useState<
    'code' | 'workflows' | 'agents' | 'knowledge' | 'commits' | 'prs' | 'members' | 'activity' | 'settings'
  >('code');
  const [selectedFilePath, setSelectedFilePath] = useState<string | null>('README.md');
  const [currentBranch, setCurrentBranch] = useState<string>(activeWorkspace?.currentBranch || 'main');
  const [showDeleteWorkspaceConfirm, setShowDeleteWorkspaceConfirm] = useState(false);
  const [isBranchDropdownOpen, setIsBranchDropdownOpen] = useState(false);
  const [showNewBranchModal, setShowNewBranchModal] = useState(false);
  const [newBranchInput, setNewBranchInput] = useState('');

  // Collaboration (Members & Invites)
  const [collabMembers, setCollabMembers] = useState<WorkspaceMemberRecord[]>([]);
  const [collabInvites, setCollabInvites] = useState<WorkspaceInvite[]>([]);
  const [isLoadingMembers, setIsLoadingMembers] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<WorkspaceInviteRole>('write');
  const [collabFeedback, setCollabFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  
  // Quick Commit Modal
  const [showCommitModal, setShowCommitModal] = useState(false);
  const [commitMessage, setCommitMessage] = useState('');
  const [commitFilePath, setCommitFilePath] = useState('README.md');
  const [commitFileContent, setCommitFileContent] = useState('');
  const [commitSecurityWarning, setCommitSecurityWarning] = useState<string | null>(null);

  // New Repository Modal
  const [showNewRepoModal, setShowNewRepoModal] = useState(false);
  const [newRepoName, setNewRepoName] = useState('');
  const [newRepoDesc, setNewRepoDesc] = useState('');
  const [newRepoCategory, setNewRepoCategory] = useState('Business Automation');
  const [newRepoVisibility, setNewRepoVisibility] = useState<WorkspaceVisibility>('private');
  const [newRepoLicense, setNewRepoLicense] = useState('MIT');

  // Add File Modal
  const [showAddFileModal, setShowAddFileModal] = useState(false);
  const [newFileType, setNewFileType] = useState<'workflow' | 'agent' | 'doc'>('workflow');
  const [newFileName, setNewFileName] = useState('');

  // Import DSL / Blueprint Modal (n8n JSON, Dify YAML, Make Blueprint)
  const [showImportDslModal, setShowImportDslModal] = useState(false);
  const [importFilename, setImportFilename] = useState('customer-triage.dify.yml');
  const [importRawContent, setImportRawContent] = useState('');
  const [importStatusMsg, setImportStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [difySyncUrl, setDifySyncUrl] = useState('https://api.dify.ai');
  const [difyConsoleToken, setDifyConsoleToken] = useState('');
  const [difyRemoteApps, setDifyRemoteApps] = useState<Array<{ id: string; name: string; mode: string; dslYaml: string }>>([]);
  const [isFetchingDifyApps, setIsFetchingDifyApps] = useState(false);

  // AI README Generation
  const [isGeneratingReadme, setIsGeneratingReadme] = useState(false);
  const [readmeFeedback, setReadmeFeedback] = useState<string | null>(null);

  // Star & Copied states
  const [isStarred, setIsStarred] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  // Server-enforced Publish Dialog state
  const [showPublishModal, setShowPublishModal] = useState(false);
  const [publishTargetVisibility, setPublishTargetVisibility] = useState<'public' | 'unlisted'>('public');
  const [publishChecking, setPublishChecking] = useState(false);
  const [publishRedacting, setPublishRedacting] = useState(false);
  const [publishSubmitting, setPublishSubmitting] = useState(false);
  const [publishCheckResult, setPublishCheckResult] = useState<{ ok: boolean; findings: PublishFinding[] } | null>(null);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [publishSuccessUrl, setPublishSuccessUrl] = useState<string | null>(null);
  const [copiedShareUrl, setCopiedShareUrl] = useState(false);

  useEffect(() => {
    setCurrentBranch(activeWorkspace?.currentBranch || 'main');
  }, [activeWorkspace?.id, activeWorkspace?.currentBranch]);

  // Initialize repository tree if empty (only for user-created workspaces)
  useEffect(() => {
    if (!activeWorkspace || isDemoWorkspace(activeWorkspace)) return;
    if (!activeWorkspace.files || Object.keys(activeWorkspace.files).length === 0) {
      const { tree, initialCommit, mainBranch } = initializeRepositoryTree(activeWorkspace, workflows, agents);
      const initializedRepo: ProjectWorkspace = {
        ...activeWorkspace,
        defaultBranch: 'main',
        currentBranch: 'main',
        currentHeadCommit: initialCommit.id,
        branches: [mainBranch],
        commits: [initialCommit],
        files: tree,
        updatedAt: new Date().toISOString()
      };
      onSaveWorkspace(initializedRepo);
    }
  }, [activeWorkspace?.id]);

  // Load workspace collaboration members & invites
  const refreshCollaboration = async () => {
    if (!activeWorkspace?.id) return;
    setIsLoadingMembers(true);
    try {
      const [mList, iList] = await Promise.all([
        listMembers(activeWorkspace.id, {
          ownerId: activeWorkspace.ownerId,
          ownerName: activeWorkspace.ownerName,
          createdAt: activeWorkspace.createdAt
        }),
        listInvites(activeWorkspace.id)
      ]);
      setCollabMembers(mList);
      setCollabInvites(iList);
    } finally {
      setIsLoadingMembers(false);
    }
  };

  useEffect(() => {
    refreshCollaboration();
  }, [activeWorkspace?.id, currentUser?.id]);

  // Derive current user's role (treating workspace owner as implicit 'owner',
  // while signed-out visitors opening another user's public/shared workspace are read-only viewers)
  const currentUserRole: WorkspaceCollabRole = React.useMemo(() => {
    if (!activeWorkspace) return 'read';
    if (!currentUser) {
      if (activeWorkspace.ownerId && activeWorkspace.ownerId !== 'usr_dev_01') {
        return 'read';
      }
      return 'owner'; // guest/local mode
    }
    if (!activeWorkspace.ownerId || activeWorkspace.ownerId === currentUser.id) return 'owner';
    const found = collabMembers.find((m) => m.uid === currentUser.id);
    return found?.role || 'read';
  }, [currentUser, activeWorkspace?.ownerId, collabMembers]);

  const isCurrentActiveDemo = Boolean(activeWorkspace && isDemoWorkspace(activeWorkspace));
  const canWriteRepo =
    !isCurrentActiveDemo &&
    (currentUserRole === 'owner' || currentUserRole === 'maintainer' || currentUserRole === 'write');
  const canMaintainRepo =
    !isCurrentActiveDemo && (currentUserRole === 'owner' || currentUserRole === 'maintainer');
  const effectiveVisibility: WorkspaceVisibility =
    activeWorkspace?.visibility || (activeWorkspace?.isPublic ? 'public' : 'private');
  const effectiveLicense = activeWorkspace?.license || 'MIT';

  const handleRoleChange = async (uid: string, nextRole: WorkspaceInviteRole) => {
    if (!activeWorkspace?.id || !canMaintainRepo || uid === currentUser?.id) return;
    setCollabFeedback(null);
    try {
      await updateMemberRole(activeWorkspace.id, uid, nextRole);
      setCollabMembers((prev) => prev.map((m) => (m.uid === uid ? { ...m, role: nextRole } : m)));
      setCollabFeedback({ ok: true, text: `Updated member role to ${nextRole}.` });
    } catch (err: any) {
      setCollabFeedback({ ok: false, text: err?.message || 'Could not update member role.' });
    }
  };

  const handleRemoveMember = async (uid: string) => {
    if (!activeWorkspace?.id || !canMaintainRepo || uid === activeWorkspace.ownerId || uid === currentUser?.id) return;
    setCollabFeedback(null);
    try {
      await removeMember(activeWorkspace.id, uid);
      setCollabMembers((prev) => prev.filter((m) => m.uid !== uid));
      setCollabFeedback({ ok: true, text: 'Member removed from workspace.' });
    } catch (err: any) {
      setCollabFeedback({ ok: false, text: err?.message || 'Could not remove member.' });
    }
  };

  const handleLeaveWorkspace = async () => {
    if (!currentUser || !activeWorkspace?.id || currentUser.id === activeWorkspace.ownerId) return;
    setCollabFeedback(null);
    try {
      await leaveWorkspace(activeWorkspace.id, currentUser.id);
      setCollabMembers((prev) => prev.filter((m) => m.uid !== currentUser.id));
      setCollabFeedback({ ok: true, text: 'You have left this workspace.' });
      onLeaveWorkspace?.(activeWorkspace.id);
    } catch (err: any) {
      setCollabFeedback({ ok: false, text: err?.message || 'Could not leave workspace.' });
    }
  };

  const handleSendInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeWorkspace?.id || !canMaintainRepo || !inviteEmail.trim()) return;
    setCollabFeedback(null);
    try {
      const created = await createInvite(activeWorkspace.id, {
        email: inviteEmail.trim(),
        role: inviteRole,
        invitedBy: currentUser?.id || activeWorkspace.ownerId || 'usr_dev_01',
        workspaceName: activeWorkspace.name
      });
      setCollabInvites((prev) => [created, ...prev]);
      setInviteEmail('');
      setCollabFeedback({ ok: true, text: `Invite sent to ${created.email} (${created.role}).` });
    } catch (err: any) {
      setCollabFeedback({ ok: false, text: err?.message || 'Could not create invite.' });
    }
  };

  const handleRevokeInvite = async (inviteId: string) => {
    if (!activeWorkspace?.id || !canMaintainRepo) return;
    setCollabFeedback(null);
    try {
      await revokeInvite(activeWorkspace.id, inviteId);
      setCollabInvites((prev) => prev.map((inv) => (inv.id === inviteId ? { ...inv, status: 'revoked' } : inv)));
      setCollabFeedback({ ok: true, text: 'Invitation revoked.' });
    } catch (err: any) {
      setCollabFeedback({ ok: false, text: err?.message || 'Could not revoke invitation.' });
    }
  };

  const handleAcceptLocalInvite = async (inv: WorkspaceInvite) => {
    if (!currentUser) return;
    setCollabFeedback(null);
    try {
      if (onAcceptUserInvite) {
        await onAcceptUserInvite(inv);
      } else if (inv.workspaceId || activeWorkspace?.id) {
        await acceptInvite(inv.workspaceId || activeWorkspace!.id, inv.id, {
          uid: currentUser.id,
          displayName: currentUser.name,
          email: currentUser.email
        });
      }
      await refreshCollaboration();
      setCollabFeedback({ ok: true, text: `Accepted invitation as ${inv.role}.` });
    } catch (err: any) {
      setCollabFeedback({ ok: false, text: err?.message || 'Could not accept invitation.' });
    }
  };

  const files = activeWorkspace?.files || {};
  const commits = activeWorkspace?.commits || [];
  const branches = activeWorkspace?.branches || [
    { name: 'main', headCommitId: activeWorkspace?.currentHeadCommit || 'head', createdBy: 'System', createdAt: '', updatedAt: '', isDefault: true }
  ];
  const pullRequests = activeWorkspace?.pullRequests || [];

  const latestCommit = commits[0] || {
    id: activeWorkspace?.currentHeadCommit || 'initial',
    message: 'Initial repository setup',
    timestamp: activeWorkspace?.updatedAt || new Date().toISOString(),
    author: { name: activeWorkspace?.ownerName || 'Lead Builder', avatar: '' },
    stats: { additions: 15, deletions: 0, filesChanged: 3 }
  };

  const handleCreateBranch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeWorkspace || isDemoWorkspace(activeWorkspace) || !newBranchInput.trim()) return;

    const updated = createBranch(
      activeWorkspace,
      newBranchInput.trim(),
      currentBranch,
      currentUser?.name || 'Lead Builder'
    );
    onSaveWorkspace(updated);
    setCurrentBranch(newBranchInput.trim().toLowerCase().replace(/[^a-z0-9/_-]/g, '-'));
    setShowNewBranchModal(false);
    setNewBranchInput('');
  };

  // Pre-commit secret detector
  const checkSecretsInContent = (text: string): string | null => {
    const patterns = [
      { regex: /ghp_[A-Za-z0-9_]{30,}/i, label: 'GitHub Personal Access Token' },
      { regex: /sk-[A-Za-z0-9_]{30,}/i, label: 'OpenAI API Secret Key' },
      { regex: /AIza[0-9A-Za-z-_]{35}/i, label: 'Google Cloud / Firebase API Key' },
      { regex: /bearer\s+[A-Za-z0-9_\-\.]{25,}/i, label: 'Bearer Authorization Token' },
      { regex: /password\s*[:=]\s*["'][^"']+["']/i, label: 'Hardcoded Plaintext Password' }
    ];

    for (const p of patterns) {
      if (p.regex.test(text)) {
        return `Security Warning: Potential ${p.label} detected in staged content. Store credentials in DevMatrix Secure Vault instead of committing in repository files.`;
      }
    }
    return null;
  };

  const handleCommitSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeWorkspace || isDemoWorkspace(activeWorkspace) || !commitMessage.trim() || !commitFilePath.trim()) return;

    const secretWarning = checkSecretsInContent(commitFileContent);
    if (secretWarning && !commitSecurityWarning) {
      setCommitSecurityWarning(secretWarning);
      return;
    }

    const author = {
      id: currentUser?.id || 'usr_dev_01',
      name: currentUser?.name || 'Lead Builder',
      avatar: currentUser?.avatar || generateInitialsAvatar(currentUser?.name || 'Lead Builder')
    };

    const { updatedRepo } = commitChanges(
      activeWorkspace,
      currentBranch,
      commitMessage.trim(),
      { [commitFilePath]: commitFileContent },
      author
    );

    onSaveWorkspace(updatedRepo);
    setShowCommitModal(false);
    setCommitMessage('');
    setCommitSecurityWarning(null);
  };

  const handleCreateNewRepo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRepoName.trim()) return;

    const newRepo: ProjectWorkspace = {
      id: `repo_${Date.now()}`,
      name: newRepoName.trim(),
      slug: newRepoName.trim().toLowerCase().replace(/\s+/g, '-'),
      description: newRepoDesc.trim() || 'AI Automation autoship repository.',
      environment: 'development',
      ownerId: currentUser?.id || 'usr_dev_01',
      ownerName: currentUser?.name || 'Lead Builder',
      visibility: newRepoVisibility,
      isPublic: newRepoVisibility === 'public',
      license: newRepoLicense.trim() || 'MIT',
      category: newRepoCategory,
      tags: ['automation', newRepoCategory.toLowerCase().replace(/\s+/g, '-')],
      members: [
        {
          id: `wm_${Date.now()}`,
          userId: currentUser?.id || 'usr_dev_01',
          name: currentUser?.name || 'Lead Builder',
          email: currentUser?.email || 'builder@devmatrix.io',
          avatar: currentUser?.avatar || generateInitialsAvatar(currentUser?.name || 'Lead Builder'),
          role: 'owner',
          joinedAt: new Date().toISOString().split('T')[0]
        }
      ],
      apiEndpointIds: [],
      vaultSecretIds: [],
      workflowIds: [],
      snippetIds: [],
      agentIds: [],
      starsCount: 1,
      forksCount: 0,
      version: '1.0.0',
      isDemo: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    const { tree, initialCommit, mainBranch } = initializeRepositoryTree(newRepo, [], []);
    const completeRepo: ProjectWorkspace = {
      ...newRepo,
      defaultBranch: 'main',
      currentBranch: 'main',
      currentHeadCommit: initialCommit.id,
      branches: [mainBranch],
      commits: [initialCommit],
      files: tree
    };

    onSaveWorkspace(completeRepo);
    onSelectWorkspace(completeRepo);
    setShowNewRepoModal(false);
    setNewRepoName('');
    setNewRepoDesc('');
  };

  const handleAddNewFileSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeWorkspace || isDemoWorkspace(activeWorkspace) || !newFileName.trim()) return;

    let targetPath = newFileName.trim();
    let initialContent = '';

    if (newFileType === 'workflow') {
      if (!targetPath.startsWith('workflows/')) targetPath = `workflows/${targetPath}`;
      if (!targetPath.endsWith('.json')) targetPath += '.json';
      initialContent = JSON.stringify(
        {
          name: newFileName.replace(/\.[^/.]+$/, ''),
          triggerType: 'webhook',
          active: true,
          nodes: [
            {
              id: 'node_1',
              name: 'Inbound Webhook Trigger',
              type: 'webhook',
              status: 'ready',
              parameters: { path: '/webhook' }
            }
          ],
          connections: []
        },
        null,
        2
      );
    } else if (newFileType === 'agent') {
      if (!targetPath.startsWith('agents/')) targetPath = `agents/${targetPath}`;
      if (!targetPath.endsWith('.json')) targetPath += '.json';
      initialContent = JSON.stringify(
        {
          name: newFileName.replace(/\.[^/.]+$/, ''),
          model: 'gemini-4-hydrogen',
          systemPrompt: 'You are an autonomous AI reasoning agent configured in DevMatrix.',
          tools: [],
          instructions: ['Analyze incoming payloads', 'Synthesize structured responses']
        },
        null,
        2
      );
    } else {
      if (!targetPath.endsWith('.md')) targetPath += '.md';
      initialContent = `# ${newFileName}\n\nTechnical specification and operational runbook.`;
    }

    const author = {
      id: currentUser?.id || 'usr_dev_01',
      name: currentUser?.name || 'Lead Builder',
      avatar: currentUser?.avatar || generateInitialsAvatar(currentUser?.name || 'Lead Builder')
    };

    const { updatedRepo } = commitChanges(
      activeWorkspace,
      currentBranch,
      `Add file ${targetPath}`,
      { [targetPath]: initialContent },
      author
    );

    onSaveWorkspace(updatedRepo);
    setSelectedFilePath(targetPath);
    setShowAddFileModal(false);
    setNewFileName('');
  };

  const handleDownloadArchive = async () => {
    if (!activeWorkspace) return;
    const zip = new JSZip();
    const currentFiles = activeWorkspace.files || {};
    Object.values(currentFiles).forEach((file) => {
      zip.file(file.path, file.content || '');
    });
    const zipBlob = await zip.generateAsync({ type: 'blob' });
    const url = URL.createObjectURL(zipBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeWorkspace.slug || 'repository'}-${currentBranch}.zip`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportAutomationContent = (raw: string, filename: string) => {
    if (!activeWorkspace || isDemoWorkspace(activeWorkspace)) {
      setImportStatusMsg({ ok: false, text: 'Copy this example to Your Work or create a new autoship before importing files.' });
      return;
    }
    if (!raw.trim()) {
      setImportStatusMsg({ ok: false, text: 'Paste or upload a valid Dify YAML DSL, n8n JSON, or Make Blueprint file.' });
      return;
    }

    try {
      const result = parseAnyAutomationFile(raw, filename || 'automation.yml');
      const author = {
        id: currentUser?.id || 'usr_dev_01',
        name: currentUser?.name || 'Lead Builder',
        avatar: currentUser?.avatar || generateInitialsAvatar(currentUser?.name || 'Lead Builder')
      };

      const { updatedRepo } = commitChanges(
        activeWorkspace,
        currentBranch,
        `feat(import): import ${result.platform} workflow ${result.normalizedFilePath}`,
        { [result.normalizedFilePath]: result.sanitizedContent },
        author
      );

      onSaveWorkspace(updatedRepo);
      setSelectedFilePath(result.normalizedFilePath);
      setImportStatusMsg({
        ok: true,
        text: `Imported ${result.platform.toUpperCase()} artifact (${result.workflow.nodes.length} nodes)${
          result.redactedCount > 0 ? ` — redacted ${result.redactedCount} secret(s)` : ''
        }. Committed to ${result.normalizedFilePath}.`
      });
      setTimeout(() => {
        setShowImportDslModal(false);
        setImportStatusMsg(null);
        setImportRawContent('');
      }, 1200);
    } catch (err: any) {
      setImportStatusMsg({ ok: false, text: `Parse failed: ${err.message || 'Invalid YAML/JSON structure.'}` });
    }
  };

  const handleFetchDifyAppsForRepo = async () => {
    if (!difySyncUrl.trim() || !difyConsoleToken.trim()) {
      setImportStatusMsg({ ok: false, text: 'Provide Dify Instance URL and Console Bearer Token.' });
      return;
    }
    setIsFetchingDifyApps(true);
    setImportStatusMsg(null);
    try {
      const res = await authedFetch('/api/integrations/dify/fetch-apps', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          instanceUrl: difySyncUrl.trim(),
          apiKey: difyConsoleToken.trim()
        })
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setDifyRemoteApps(data.apps || []);
        setImportStatusMsg({ ok: true, text: `Retrieved ${data.apps?.length || 0} Dify app(s). Select one below to commit its DSL.` });
      } else {
        setImportStatusMsg({ ok: false, text: data.error || 'Could not retrieve Dify apps.' });
      }
    } catch (err: any) {
      setImportStatusMsg({ ok: false, text: err.message || 'Network error reaching Dify API.' });
    } finally {
      setIsFetchingDifyApps(false);
    }
  };

  const handleGenerateAiReadme = async () => {
    if (!activeWorkspace || isDemoWorkspace(activeWorkspace)) return;
    setIsGeneratingReadme(true);
    setReadmeFeedback(null);
    try {
      const filesSummary = Object.values(files).map((f) => ({
        path: f.path,
        type: f.type,
        preview: f.content.slice(0, 600)
      }));

      const res = await authedFetch('/api/copilot/generate-readme', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          repoName: activeWorkspace.name,
          description: activeWorkspace.description,
          filesSummary
        })
      });

      const data = await res.json();
      if (res.ok && data.ok && data.markdown) {
        const author = {
          id: currentUser?.id || 'usr_dev_01',
          name: currentUser?.name || 'Lead Builder',
          avatar: currentUser?.avatar || generateInitialsAvatar(currentUser?.name || 'Lead Builder')
        };

        const { updatedRepo } = commitChanges(
          activeWorkspace,
          currentBranch,
          'docs: generate architectural README.md with Gemini',
          { 'README.md': data.markdown },
          author
        );
        onSaveWorkspace(updatedRepo);
        setSelectedFilePath('README.md');
        setReadmeFeedback('Generated & committed README.md');
        setTimeout(() => setReadmeFeedback(null), 3000);
      } else {
        setReadmeFeedback(data.error || 'README generation failed');
      }
    } catch (err: any) {
      setReadmeFeedback(err.message || 'Failed to generate README');
    } finally {
      setIsGeneratingReadme(false);
    }
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const runPublishCheck = async (filesOverride?: Record<string, RepositoryFile>) => {
    if (!activeWorkspace) return;
    setPublishChecking(true);
    setPublishError(null);
    try {
      const idToken = await auth.currentUser?.getIdToken();
      if (!idToken) {
        setPublishCheckResult(null);
        setPublishError('Sign in with Firebase Auth to run server-side secret scanning and publish.');
        return;
      }

      const sourceFiles = filesOverride || activeWorkspace.files || {};
      const payloadFiles = Object.values(sourceFiles).map((f) => ({
        path: f.path,
        content: f.content || ''
      }));

      const res = await fetch('/api/publish/check', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`
        },
        body: JSON.stringify({ files: payloadFiles })
      });

      const data = await res.json();
      if (!res.ok) {
        setPublishCheckResult(null);
        setPublishError(data.error || `Secret check failed (HTTP ${res.status}).`);
        return;
      }

      setPublishCheckResult({
        ok: Boolean(data.ok),
        findings: Array.isArray(data.findings) ? data.findings : []
      });
    } catch (err: any) {
      setPublishCheckResult(null);
      setPublishError(err?.message || 'Failed to reach secret scanning service.');
    } finally {
      setPublishChecking(false);
    }
  };

  const openPublishDialog = (targetVis: 'public' | 'unlisted' = 'public') => {
    setPublishTargetVisibility(targetVis);
    setPublishSuccessUrl(null);
    setPublishError(null);
    setPublishCheckResult(null);
    setCopiedShareUrl(false);
    setShowPublishModal(true);
    void runPublishCheck();
  };

  const handleAutoRedactAndRecheck = async () => {
    if (!activeWorkspace || isDemoWorkspace(activeWorkspace)) return;
    setPublishRedacting(true);
    setPublishError(null);
    try {
      const idToken = await auth.currentUser?.getIdToken();
      if (!idToken) {
        setPublishError('Sign in with Firebase Auth to redact and commit repository changes.');
        return;
      }

      const currentFiles = activeWorkspace.files || {};
      const flaggedFilePaths = new Set(
        (publishCheckResult?.findings || [])
          .map((f) => f.file)
          .filter((p): p is string => Boolean(p && currentFiles[p]))
      );
      const targetFiles =
        flaggedFilePaths.size > 0
          ? Array.from(flaggedFilePaths).map((p) => currentFiles[p])
          : Object.values(currentFiles);

      const redactedChanges: Record<string, string> = {};
      for (const file of targetFiles) {
        const res = await fetch('/api/templates/sanitize', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`
          },
          body: JSON.stringify({
            filePath: file.path,
            content: file.content || ''
          })
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || `Auto-redaction failed for ${file.path}`);
        }
        if (typeof data.sanitized === 'string' && data.sanitized !== file.content) {
          redactedChanges[file.path] = data.sanitized;
        }
      }

      if (Object.keys(redactedChanges).length > 0) {
        const author = {
          id: currentUser?.id || 'usr_dev_01',
          name: currentUser?.name || 'Lead Builder',
          avatar: currentUser?.avatar || generateInitialsAvatar(currentUser?.name || 'Lead Builder')
        };

        const { updatedRepo } = commitChanges(
          activeWorkspace,
          currentBranch,
          'chore(security): auto-redact secrets before publish',
          redactedChanges,
          author
        );

        await onSaveWorkspace(updatedRepo);
        await runPublishCheck(updatedRepo.files || {});
      } else {
        await runPublishCheck(currentFiles);
      }
    } catch (err: any) {
      setPublishError(err?.message || 'Failed to auto-redact repository files.');
    } finally {
      setPublishRedacting(false);
    }
  };

  const handleConfirmPublish = async () => {
    if (!activeWorkspace || isDemoWorkspace(activeWorkspace) || !publishCheckResult?.ok) return;
    setPublishSubmitting(true);
    setPublishError(null);
    try {
      const idToken = await auth.currentUser?.getIdToken();
      if (!idToken) {
        setPublishError('Sign in with Firebase Auth to publish.');
        return;
      }

      await onSaveWorkspace(activeWorkspace);

      const res = await fetch('/api/publish', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`
        },
        body: JSON.stringify({
          workspaceId: activeWorkspace.id,
          visibility: publishTargetVisibility,
          branch: currentBranch
        })
      });

      const data = await res.json();
      if (!res.ok) {
        if (res.status === 422 && Array.isArray(data.findings)) {
          setPublishCheckResult({ ok: false, findings: data.findings });
        }
        setPublishError(data.error || `Publish blocked (HTTP ${res.status}).`);
        return;
      }

      const nextVisibility: WorkspaceVisibility = data.visibility === 'unlisted' ? 'unlisted' : 'public';
      await onSaveWorkspace({
        ...activeWorkspace,
        visibility: nextVisibility,
        isPublic: nextVisibility === 'public',
        updatedAt: new Date().toISOString()
      });

      setPublishSuccessUrl(`${window.location.origin}/?workspace=${encodeURIComponent(activeWorkspace.id)}`);
    } catch (err: any) {
      setPublishError(err?.message || 'Failed to publish repository.');
    } finally {
      setPublishSubmitting(false);
    }
  };

  const selectedFile = selectedFilePath ? files[selectedFilePath] : null;
  const isCurrentActiveNew = Boolean(activeWorkspace && unopenedProjectSet.has(activeWorkspace.id));

  return (
    <div className="space-y-6">
      {/* Autoships Header */}
      <div
        data-tour="projects-overview"
        className="bg-gradient-to-br from-white via-white to-[#f9f4eb] dark:from-[#182018] dark:via-[#182018] dark:to-[#1f291e] border border-[#dfd6c8] dark:border-[#2c3a2b] rounded-2xl p-5 sm:p-6 shadow-warm-md"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="p-2.5 rounded-xl bg-[#3d523c] text-white shadow-olive-cta shrink-0">
              <FolderTree className="w-5 h-5" />
            </span>
            <div className="space-y-1">
              <h1 className="text-xl font-bold text-[#191c18] dark:text-[#f0f5ef] tracking-tight">
                Autoships
              </h1>
              <p className="text-xs text-[#50584b] dark:text-[#a3b2a0] leading-relaxed">
                An autoship groups the workflows and AI assistants for one goal, like &lsquo;Customer Support&rsquo;.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowNewRepoModal(true)}
            className="flex items-center gap-1.5 px-4 py-2 bg-[#3d523c] hover:bg-[#324331] text-white text-xs font-bold rounded-xl shadow-olive-cta transition-colors self-start sm:self-auto shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>New Autoship</span>
          </button>
        </div>
      </div>

      {/* 0. Autoships Directory: Your Work vs Examples */}
      <div className="bg-[#fbf9f6] dark:bg-[#161e16] border border-[#e5dcd0] dark:border-[#243023] rounded-2xl p-5 shadow-warm-sm space-y-5">
        {/* Section 1: Your Work (Primary) */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold uppercase tracking-wider text-[#3d523c] dark:text-[#86b37e]">
                Your Work
              </h2>
              <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-[#eaf1e9] dark:bg-[#202c1f] text-[#3d523c] dark:text-[#86b37e] tabular-nums">
                {userWorkspaces.length}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowNewRepoModal(true)}
              className="flex items-center gap-1.5 px-3.5 py-1.5 bg-[#3d523c] hover:bg-[#324331] text-white text-xs font-bold rounded-xl shadow-olive-cta transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Autoship</span>
            </button>
          </div>

          {userWorkspaces.length === 0 ? (
            <div className="p-6 rounded-2xl bg-white dark:bg-[#1a221a] border-2 border-dashed border-[#d7ccb8] dark:border-[#2e3c2d] text-center space-y-3">
              <p className="text-xs font-medium text-[#50584b] dark:text-[#a3b2a0]">
                You have no autoships yet. Create your first one.
              </p>
              <button
                type="button"
                onClick={() => setShowNewRepoModal(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#3d523c] hover:bg-[#324331] text-white text-xs font-bold rounded-xl shadow-olive-cta transition-all"
              >
                <Plus className="w-4 h-4" />
                <span>New Autoship</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {userWorkspaces.map((ws) => {
                const isSelected = ws.id === activeWorkspace?.id;
                const isNew = unopenedProjectSet.has(ws.id);
                return (
                  <button
                    key={ws.id}
                    type="button"
                    onClick={() => {
                      onSelectWorkspace(ws);
                      onMarkProjectOpened?.(ws.id);
                    }}
                    className={`text-left p-3.5 rounded-xl border transition-all arvify-card-interactive ${
                      isNew
                        ? 'bg-[#fdf8eb] dark:bg-[#242416] border-2 border-[#b4691e]/80 dark:border-[#e29a4b]/80 shadow-warm-md'
                        : isSelected
                        ? 'bg-[#edf3ec] dark:bg-[#1e2c1d] border-[#3d523c] dark:border-[#7da575] border-l-4 shadow-warm-sm'
                        : 'bg-white dark:bg-[#1a221a] border-[#ded5c7] dark:border-[#2c3a2b] hover:border-[#3d523c]/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#191c18] dark:text-[#f0f5ef] truncate">
                        {ws.name}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        {isNew && (
                          <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-[#852137] text-white">
                            New
                          </span>
                        )}
                        {isSelected && (
                          <span className="text-[10px] font-semibold text-[#3d523c] dark:text-[#86b37e]">
                            Open
                          </span>
                        )}
                      </div>
                    </div>
                    <p className="text-[11px] text-[#50584b] dark:text-[#a3b2a0] line-clamp-1 mt-1">
                      {ws.description}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Section 2: Examples (Secondary, Collapsible) */}
        {exampleWorkspaces.length > 0 && (
          <div className="pt-4 border-t border-[#e5dcd0] dark:border-[#243023] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#677264] dark:text-[#8fa08d]">
                  Examples
                </h3>
                <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-[#efeae0] dark:bg-[#1e261e] text-[#677264] dark:text-[#8fa08d] tabular-nums">
                  {exampleWorkspaces.length}
                </span>
              </div>
              <button
                type="button"
                onClick={handleToggleExamples}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#677264] dark:text-[#8fa08d] hover:text-[#191c18] dark:hover:text-white transition-colors"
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
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {exampleWorkspaces.map((ws) => {
                  const isSelected = ws.id === activeWorkspace?.id;
                  return (
                    <div
                      key={ws.id}
                      onClick={() => onSelectWorkspace(ws)}
                      className={`p-3 rounded-xl border cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-[#f1ece2] dark:bg-[#1d251d] border-[#b7ad9a] dark:border-[#3e4e3d]'
                          : 'bg-white/65 dark:bg-[#141b14]/70 border-[#e7dfd5] dark:border-[#232e22] hover:border-[#c8bea9]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="text-xs font-semibold text-[#323c30] dark:text-[#d1dbd0] truncate">
                          {ws.name}
                        </span>
                        <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded bg-[#efeae0] dark:bg-[#222b22] text-[#677264] dark:text-[#96a694] border border-[#ded5c7] dark:border-[#2d3a2c] shrink-0">
                          Example
                        </span>
                      </div>
                      <p className="text-[11px] text-[#677264] dark:text-[#8fa08d] line-clamp-1 mt-1">
                        {ws.description}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {!activeWorkspace ? (
        <div className="bg-white dark:bg-[#1a221a] border border-dashed border-[#d7ccb8] dark:border-[#2e3c2d] rounded-2xl p-8 text-center space-y-3 shadow-xs">
          <div className="w-11 h-11 rounded-xl bg-[#eaf1e9] dark:bg-[#202c1f] text-[#3d523c] dark:text-[#86b37e] flex items-center justify-center mx-auto">
            <FolderTree className="w-5 h-5" />
          </div>
          <h3 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef]">
            No autoship open right now
          </h3>
          <p className="text-xs text-[#50584b] dark:text-[#a3b2a0] max-w-md mx-auto">
            Create your own autoship using <strong>New Autoship</strong> above, or click any starter example to inspect its files and fork it into Your Work.
          </p>
        </div>
      ) : (
        <>
      {/* 1. GitHub Repository Header */}
      <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl p-5 shadow-xs transition-colors">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-[#edf3ec] dark:bg-[#202d1f] border border-[#cdddc9] dark:border-[#384936] text-[#3d523c] dark:text-[#7da575] flex items-center justify-center shrink-0 mt-0.5 shadow-xs">
              <FolderTree className="w-5 h-5" />
            </div>

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-[#5e6659] dark:text-[#9aa897] font-medium">
                  {activeWorkspace.ownerName || 'Arvify Community'}
                </span>
                <span className="text-[#5e6659] dark:text-[#9aa897]">/</span>
                <h1 className="text-base sm:text-lg font-bold text-[#191c18] dark:text-[#f0f5ef] tracking-tight">
                  {activeWorkspace.name}
                </h1>
                {isCurrentActiveDemo ? (
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-[#efeae0] dark:bg-[#222b22] text-[#677264] dark:text-[#96a694] border border-[#ded5c7] dark:border-[#2d3a2c]">
                    Example
                  </span>
                ) : isCurrentActiveNew ? (
                  <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-md bg-[#852137] text-white">
                    New
                  </span>
                ) : null}

                <span
                  className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                    effectiveVisibility === 'public'
                      ? 'text-[#3d523c] dark:text-[#7da575]'
                      : effectiveVisibility === 'unlisted'
                      ? 'text-[#8c6d48] dark:text-[#d3a875]'
                      : 'text-[#7a1c30] dark:text-[#f092a8]'
                  }`}
                >
                  {effectiveVisibility === 'public' ? (
                    <Globe className="w-3 h-3" />
                  ) : effectiveVisibility === 'unlisted' ? (
                    <EyeOff className="w-3 h-3" />
                  ) : (
                    <Lock className="w-3 h-3" />
                  )}
                  <span className="capitalize">{effectiveVisibility}</span>
                </span>

                <span className="text-[#8d9688]">·</span>

                <span className="text-[11px] font-mono text-[#5e6659] dark:text-[#9aa897]">
                  {effectiveLicense}
                </span>

                <span className="text-[#8d9688]">·</span>

                <span className="text-[11px] font-mono tabular-nums text-[#5e6659] dark:text-[#9aa897]">
                  v{activeWorkspace.version || '1.0.0'}
                </span>
              </div>

              <p className="text-xs text-[#5e6659] dark:text-[#9aa897] mt-1 max-w-3xl leading-relaxed">
                {activeWorkspace.description}
              </p>

              {workspacePresence.length > 0 && (
                <div className="flex items-center gap-2 mt-2 text-[11px] text-[#3d523c] dark:text-[#7da575]">
                  <span className="w-2 h-2 rounded-full bg-[#1f7a67] animate-pulse" />
                  <span className="font-semibold">
                    Live now:{' '}
                    {workspacePresence
                      .map((p) => `${p.displayName} (${p.mode})`)
                      .slice(0, 3)
                      .join(', ')}
                    {workspacePresence.length > 3 ? ` +${workspacePresence.length - 3} more` : ''}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* GitHub Star, Fork, ZIP Export, New Repo buttons */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              onClick={() => {
                const url = `${window.location.origin}/?workspace=${encodeURIComponent(activeWorkspace.id)}`;
                navigator.clipboard?.writeText(url);
                setCopiedLink(true);
                setTimeout(() => setCopiedLink(false), 2000);
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border bg-[#faf7f2] dark:bg-[#202b20] hover:bg-[#ede7dd] text-[#384335] dark:text-[#d3ddd0] border-[#ded5c7] dark:border-[#2d3b2c] transition-colors"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5 text-[#1f7a67]" /> : <Share2 className="w-3.5 h-3.5" />}
              <span>{copiedLink ? 'Link Copied' : 'Share'}</span>
            </button>

            <button
              onClick={() => setIsStarred(!isStarred)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                isStarred
                  ? 'bg-[#fef9c3] text-[#854d0e] border-[#fde047] dark:bg-[#2e2609] dark:text-[#facc15]'
                  : 'bg-[#faf7f2] dark:bg-[#202b20] hover:bg-[#ede7dd] text-[#384335] dark:text-[#d3ddd0] border-[#ded5c7] dark:border-[#2d3b2c]'
              }`}
            >
              <Star className={`w-3.5 h-3.5 ${isStarred ? 'fill-current' : ''}`} />
              <span>{isStarred ? 'Starred' : 'Star'}</span>
              <span className="text-[10px] font-mono tabular-nums border-l border-current/20 pl-1.5">
                {(activeWorkspace.starsCount || 0) + (isStarred ? 1 : 0)}
              </span>
            </button>

            <button
              onClick={() => onForkProject?.(activeWorkspace)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-[#faf7f2] dark:bg-[#202b20] hover:bg-[#ede7dd] text-[#384335] dark:text-[#d3ddd0] text-xs font-semibold rounded-xl border border-[#ded5c7] dark:border-[#2d3b2c] transition-colors"
            >
              <GitFork className="w-3.5 h-3.5" />
              <span>Fork</span>
              <span className="text-[10px] font-mono tabular-nums border-l border-[#ded5c7] pl-1.5">
                {activeWorkspace.forksCount || 0}
              </span>
            </button>

            <button
              onClick={handleDownloadArchive}
              title="Download repository files as ZIP archive"
              className="flex items-center gap-1.5 px-3 py-1.5 bg-[#faf7f2] dark:bg-[#202b20] hover:bg-[#ede7dd] text-[#384335] dark:text-[#d3ddd0] text-xs font-semibold rounded-xl border border-[#ded5c7] dark:border-[#2d3b2c] transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download ZIP</span>
            </button>

            <button
              onClick={() => setShowNewRepoModal(true)}
              title="Create a new autoship (Ctrl/Cmd + Alt + P or C then P)"
              className="flex items-center gap-1.5 px-3.5 py-1.5 bg-[#7a1c30] hover:bg-[#661728] text-white text-xs font-semibold rounded-xl shadow-xs transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Autoship</span>
              <kbd className="hidden xl:inline-block text-[10px] font-mono px-1.5 py-0.2 rounded bg-white/15 text-white/90">
                ⌥P
              </kbd>
            </button>
          </div>
        </div>

        {/* 2. Repository Sub-Navigation Tabs */}
        <div className="flex items-center gap-1 border-t border-[#e7dfd5] dark:border-[#2b382a] mt-4 pt-3 overflow-x-auto custom-scrollbar">
          <button
            onClick={() => setActiveTab('code')}
            className={`flex items-center gap-2 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors shrink-0 ${
              activeTab === 'code'
                ? 'bg-[#3d523c] text-white shadow-xs'
                : 'text-[#5e6659] dark:text-[#9aa897] hover:bg-[#f4f0e8] dark:hover:bg-[#1f291f]'
            }`}
          >
            <Code2 className="w-3.5 h-3.5" />
            <span>Code & Files</span>
            <span className="text-[10px] font-mono tabular-nums opacity-80">
              {Object.keys(files).length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('commits')}
            className={`flex items-center gap-2 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors shrink-0 ${
              activeTab === 'commits'
                ? 'bg-[#3d523c] text-white shadow-xs'
                : 'text-[#5e6659] dark:text-[#9aa897] hover:bg-[#f4f0e8] dark:hover:bg-[#1f291f]'
            }`}
          >
            <GitCommit className="w-3.5 h-3.5" />
            <span>Commits</span>
            <span className="text-[10px] font-mono tabular-nums opacity-80">
              {commits.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('prs')}
            className={`flex items-center gap-2 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors shrink-0 ${
              activeTab === 'prs'
                ? 'bg-[#3d523c] text-white shadow-xs'
                : 'text-[#5e6659] dark:text-[#9aa897] hover:bg-[#f4f0e8] dark:hover:bg-[#1f291f]'
            }`}
          >
            <GitPullRequest className="w-3.5 h-3.5" />
            <span>Pull Requests</span>
            <span className="text-[10px] font-mono tabular-nums opacity-80">
              {pullRequests.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('workflows')}
            className={`flex items-center gap-2 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors shrink-0 ${
              activeTab === 'workflows'
                ? 'bg-[#3d523c] text-white shadow-xs'
                : 'text-[#5e6659] dark:text-[#9aa897] hover:bg-[#f4f0e8] dark:hover:bg-[#1f291f]'
            }`}
          >
            <Workflow className="w-3.5 h-3.5" />
            <span>Workflows in Studio</span>
          </button>

          <button
            onClick={() => setActiveTab('agents')}
            className={`flex items-center gap-2 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors shrink-0 ${
              activeTab === 'agents'
                ? 'bg-[#3d523c] text-white shadow-xs'
                : 'text-[#5e6659] dark:text-[#9aa897] hover:bg-[#f4f0e8] dark:hover:bg-[#1f291f]'
            }`}
          >
            <Bot className="w-3.5 h-3.5" />
            <span>AI Agents</span>
          </button>

          <button
            onClick={() => setActiveTab('knowledge')}
            className={`flex items-center gap-2 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors shrink-0 ${
              activeTab === 'knowledge'
                ? 'bg-[#3d523c] text-white shadow-xs'
                : 'text-[#5e6659] dark:text-[#9aa897] hover:bg-[#f4f0e8] dark:hover:bg-[#1f291f]'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Runbooks</span>
            <span className="text-[10px] font-mono tabular-nums opacity-80">
              {knowledgeDocs.filter((d) => d.scope === 'repository' && d.workspaceId === activeWorkspace.id).length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('members')}
            className={`flex items-center gap-2 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors shrink-0 ${
              activeTab === 'members'
                ? 'bg-[#3d523c] text-white shadow-xs'
                : 'text-[#5e6659] dark:text-[#9aa897] hover:bg-[#f4f0e8] dark:hover:bg-[#1f291f]'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Members</span>
            <span className="text-[10px] font-mono tabular-nums opacity-80">
              {collabMembers.length || 1}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('activity')}
            className={`flex items-center gap-2 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors shrink-0 ${
              activeTab === 'activity'
                ? 'bg-[#3d523c] text-white shadow-xs'
                : 'text-[#5e6659] dark:text-[#9aa897] hover:bg-[#f4f0e8] dark:hover:bg-[#1f291f]'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            <span>Activity</span>
            {workspaceActivity.length > 0 && (
              <span className="text-[10px] font-mono tabular-nums opacity-80">
                {workspaceActivity.length}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('settings')}
            className={`flex items-center gap-2 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors shrink-0 ${
              activeTab === 'settings'
                ? 'bg-[#3d523c] text-white shadow-xs'
                : 'text-[#5e6659] dark:text-[#9aa897] hover:bg-[#f4f0e8] dark:hover:bg-[#1f291f]'
            }`}
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Settings</span>
          </button>
        </div>
      </div>

      {/* 3. TAB: CODE & REPOSITORY FILE TREE */}
      {activeTab === 'code' && (
        <div className="space-y-4">
          {/* Action Toolbar: Branch Selector + Add File + Commit Changes Button */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {/* Branch Selector Dropdown */}
              <div className="relative">
                <button
                  onClick={() => setIsBranchDropdownOpen(!isBranchDropdownOpen)}
                  className="flex items-center gap-2 px-3 py-1.5 bg-white dark:bg-[#1a221a] hover:bg-[#faf7f2] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl text-xs font-semibold shadow-2xs"
                >
                  <GitBranch className="w-3.5 h-3.5 text-[#3d523c] dark:text-[#7da575]" />
                  <span className="font-mono">{currentBranch}</span>
                  <ChevronDown className="w-3 h-3 text-[#5e6659]" />
                </button>

                {isBranchDropdownOpen && (
                  <div className="absolute left-0 top-full mt-1.5 w-56 bg-white dark:bg-[#1c241c] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl shadow-xl z-30 p-2 space-y-1 text-xs">
                    <div className="text-[10px] font-bold text-[#5e6659] uppercase px-2 py-1">
                      Branches ({branches.length})
                    </div>
                    {branches.map((b) => (
                      <button
                        key={b.name}
                        onClick={() => {
                          setCurrentBranch(b.name);
                          setIsBranchDropdownOpen(false);
                        }}
                        className={`w-full text-left px-2.5 py-1.5 rounded-lg font-mono text-xs flex items-center justify-between ${
                          currentBranch === b.name
                            ? 'bg-[#edf3ec] dark:bg-[#202d1f] text-[#3d523c] dark:text-[#7da575] font-bold'
                            : 'hover:bg-[#faf7f2] text-[#2d332a] dark:text-[#d3ddd0]'
                        }`}
                      >
                        <span>{b.name}</span>
                        {b.isDefault && <span className="text-[10px] font-sans font-normal opacity-70">default</span>}
                      </button>
                    ))}
                    {canWriteRepo && (
                      <div className="border-t border-[#ded5c7] dark:border-[#2b382a] pt-1 mt-1">
                        <button
                          onClick={() => {
                            setIsBranchDropdownOpen(false);
                            setShowNewBranchModal(true);
                          }}
                          className="w-full text-left px-2.5 py-1.5 text-xs text-[#3d523c] dark:text-[#7da575] font-semibold hover:underline flex items-center gap-1"
                        >
                          <Plus className="w-3 h-3" /> New Branch
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <span className="text-xs text-[#5e6659] dark:text-[#9aa897]">
                <strong className="font-mono text-[#191c18] dark:text-[#f0f5ef]">{branches.length}</strong> branches ·{' '}
                <strong className="font-mono text-[#191c18] dark:text-[#f0f5ef]">{commits.length}</strong> commits
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={handleGenerateAiReadme}
                disabled={isGeneratingReadme || !canWriteRepo}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-[#faf7f2] dark:bg-[#202b20] hover:bg-[#ede7dd] text-[#7a1c30] dark:text-[#f092a8] text-xs font-semibold rounded-xl border border-[#ded5c7] dark:border-[#2d3b2c] transition-colors disabled:opacity-50"
              >
                <Sparkles className={`w-3.5 h-3.5 ${isGeneratingReadme ? 'animate-spin' : ''}`} />
                <span>{isGeneratingReadme ? 'Drafting README...' : 'AI Generate README'}</span>
              </button>

              <button
                onClick={() => {
                  setImportStatusMsg(null);
                  setShowImportDslModal(true);
                }}
                disabled={!canWriteRepo}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-[#faf7f2] dark:bg-[#202b20] hover:bg-[#ede7dd] text-[#384335] dark:text-[#d3ddd0] text-xs font-semibold rounded-xl border border-[#ded5c7] dark:border-[#2d3b2c] transition-colors disabled:opacity-50"
              >
                <Upload className="w-3.5 h-3.5 text-[#3d523c] dark:text-[#7da575]" />
                <span>Import DSL / Blueprint</span>
              </button>

              <button
                onClick={() => setShowAddFileModal(true)}
                disabled={!canWriteRepo}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-[#faf7f2] dark:bg-[#202b20] hover:bg-[#ede7dd] text-[#384335] dark:text-[#d3ddd0] text-xs font-semibold rounded-xl border border-[#ded5c7] dark:border-[#2d3b2c] transition-colors disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add File</span>
              </button>

              <button
                onClick={() => {
                  if (selectedFile) {
                    setCommitFilePath(selectedFile.path);
                    setCommitFileContent(selectedFile.content);
                  }
                  setShowCommitModal(true);
                }}
                disabled={!canWriteRepo}
                className="flex items-center gap-1.5 px-3.5 py-1.5 bg-[#3d523c] hover:bg-[#466c40] text-white text-xs font-semibold rounded-xl shadow-xs transition-colors shrink-0 disabled:opacity-50"
              >
                <GitCommit className="w-3.5 h-3.5" />
                <span>Commit Changes</span>
              </button>
            </div>
          </div>

          {readmeFeedback && (
            <div className="px-3.5 py-2 rounded-xl bg-[#edf3ec] dark:bg-[#202d1f] border border-[#cdddc9] dark:border-[#384936] text-xs text-[#3d523c] dark:text-[#7da575] font-medium">
              {readmeFeedback}
            </div>
          )}

          {/* Latest Commit Banner */}
          <div className="bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="font-medium text-[#191c18] dark:text-[#f0f5ef] truncate">
                {latestCommit.message.split('\n')[0]}
              </span>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-mono text-[#5e6659] dark:text-[#9aa897] shrink-0">
              <span>{latestCommit.author.name}</span>
              <span>·</span>
              <span className="text-[#3d523c] dark:text-[#7da575] font-bold">
                {latestCommit.id.substring(0, 7)}
              </span>
            </div>
          </div>

          {/* File Explorer Table */}
          <FileExplorer
            files={files}
            selectedPath={selectedFilePath}
            onSelectFile={(path) => setSelectedFilePath(path)}
            onAddFile={() => setShowAddFileModal(true)}
          />

          {/* Active File Content Viewer */}
          {selectedFile && (
            <div className="pt-2">
              <FileViewer
                file={selectedFile}
                onOpenInStudio={() => onNavigateSection('automation')}
                onOpenInAgentBuilder={() => onNavigateSection('agents')}
              />
            </div>
          )}
        </div>
      )}

      {/* 4. TAB: COMMITS */}
      {activeTab === 'commits' && (
        <CommitHistory commits={commits} currentBranch={currentBranch} />
      )}

      {/* 5. TAB: PULL REQUESTS */}
      {activeTab === 'prs' && (
        <PullRequestView
          repo={activeWorkspace}
          onUpdateRepo={onSaveWorkspace}
          currentUser={currentUser}
          currentUserRole={currentUserRole}
        />
      )}

      {/* 5a. TAB: MEMBERS & COLLABORATION */}
      {activeTab === 'members' && (
        <div className="space-y-6">
          {pendingInvitesForUser.length > 0 && (
            <div className="bg-[#edf3ec] dark:bg-[#202d1f] border border-[#cdddc9] dark:border-[#384936] rounded-2xl p-4 space-y-2.5 text-xs">
              <div className="font-bold text-[#3d523c] dark:text-[#7da575] flex items-center gap-2">
                <Mail className="w-4 h-4" />
                <span>Pending Workspace Invitations for {currentUser?.email}</span>
              </div>
              <div className="space-y-2">
                {pendingInvitesForUser.map((inv) => (
                  <div
                    key={inv.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl px-3.5 py-2.5"
                  >
                    <div>
                      <span className="font-semibold text-[#191c18] dark:text-[#f0f5ef]">
                        {inv.workspaceName || inv.workspaceId}
                      </span>
                      <span className="text-[#5e6659] dark:text-[#9aa897] ml-2">
                        Role: <strong className="font-mono uppercase">{inv.role}</strong>
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleAcceptLocalInvite(inv)}
                      className="px-3 py-1.5 bg-[#3d523c] hover:bg-[#466c40] text-white text-xs font-semibold rounded-lg shrink-0"
                    >
                      Accept Invite
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {collabFeedback && (
            <div
              className={`px-4 py-2.5 rounded-xl text-xs font-medium border ${
                collabFeedback.ok
                  ? 'bg-[#edf3ec] dark:bg-[#202d1f] border-[#cdddc9] dark:border-[#384936] text-[#3d523c] dark:text-[#7da575]'
                  : 'bg-[#fdf2f4] dark:bg-[#2d181e] border-[#f0c2cb] dark:border-[#521b25] text-[#7a1c30] dark:text-[#f092a8]'
              }`}
            >
              {collabFeedback.text}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Member List */}
            <div className="lg:col-span-2 bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl overflow-hidden shadow-xs">
              <div className="bg-[#faf7f2] dark:bg-[#141b14] px-5 py-3 border-b border-[#e7dfd5] dark:border-[#2b382a] flex items-center justify-between text-xs">
                <div className="flex items-center gap-2 font-bold text-[#191c18] dark:text-[#f0f5ef]">
                  <Users className="w-4 h-4 text-[#3d523c] dark:text-[#7da575]" />
                  <span>Workspace Members ({collabMembers.length})</span>
                </div>
                <span className="text-[11px] font-mono text-[#5e6659] dark:text-[#9aa897]">
                  Your role: <strong className="text-[#3d523c] dark:text-[#7da575]">{formatCollabRoleLabel(currentUserRole)}</strong>
                </span>
              </div>

              {isLoadingMembers ? (
                <div className="p-6 text-xs text-[#5e6659] dark:text-[#9aa897] flex items-center gap-2">
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Loading workspace members...</span>
                </div>
              ) : (
                <div className="divide-y divide-[#f0eae1] dark:divide-[#243023]">
                  {collabMembers.map((member) => {
                    const isRepoOwner = currentUserRole === 'owner';
                    const isWorkspaceOwnerRow = member.uid === activeWorkspace.ownerId || member.role === 'owner';
                    const isSelfRow = Boolean(currentUser && member.uid === currentUser.id);
                    const canEditMemberRow =
                      canMaintainRepo &&
                      !isWorkspaceOwnerRow &&
                      !isSelfRow &&
                      (member.role !== 'maintainer' || isRepoOwner);
                    return (
                      <div
                        key={member.uid}
                        className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <img
                            src={generateInitialsAvatar(member.displayName || member.email || 'Member')}
                            alt={member.displayName}
                            className="w-8 h-8 rounded-full object-cover shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="font-bold text-[#191c18] dark:text-[#f0f5ef] truncate">
                              {member.displayName || member.uid}
                              {isSelfRow && (
                                <span className="ml-1.5 text-[10px] font-mono text-[#5e6659] dark:text-[#9aa897]">
                                  (you)
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-[#5e6659] dark:text-[#9aa897] truncate">
                              {member.email || `UID: ${member.uid}`}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {canEditMemberRow ? (
                            <>
                              <select
                                value={member.role}
                                onChange={(e) => handleRoleChange(member.uid, e.target.value as WorkspaceInviteRole)}
                                aria-label={`Role for ${member.displayName}`}
                                className="bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[#191c18] dark:text-[#f0f5ef]"
                              >
                                <option value="maintainer">Maintainer</option>
                                <option value="write">Editor (Write)</option>
                                <option value="read">Viewer (Read)</option>
                              </select>
                              <button
                                type="button"
                                onClick={() => handleRemoveMember(member.uid)}
                                title="Remove member"
                                className="p-1.5 text-[#5e6659] hover:text-[#7a1c30] rounded-lg hover:bg-[#fdf2f4] dark:hover:bg-[#2d181e] transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          ) : (
                            <>
                              <span
                                className={`text-[11px] font-semibold px-2.5 py-1 rounded-lg ${
                                  isWorkspaceOwnerRow
                                    ? 'bg-[#f4ecef] text-[#7a1c30] dark:bg-[#351821] dark:text-[#f092a8]'
                                    : 'bg-[#edf3ec] text-[#3d523c] dark:bg-[#202d1f] dark:text-[#7da575]'
                                }`}
                              >
                                {formatCollabRoleLabel(member.role)}
                              </span>
                              {isSelfRow && !isWorkspaceOwnerRow && (
                                <button
                                  type="button"
                                  onClick={handleLeaveWorkspace}
                                  className="px-2.5 py-1 text-[11px] font-semibold text-[#7a1c30] dark:text-[#f092a8] border border-[#f0c2cb] dark:border-[#521b25] rounded-lg hover:bg-[#fdf2f4] dark:hover:bg-[#2d181e] transition-colors"
                                >
                                  Leave
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Invite by Email Form & Invites List */}
            <div className="space-y-4">
              {canMaintainRepo ? (
                <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl p-5 shadow-xs space-y-4 text-xs">
                  <div>
                    <h3 className="font-bold text-sm text-[#191c18] dark:text-[#f0f5ef]">
                      Invite Collaborator
                    </h3>
                    <p className="text-[11px] text-[#5e6659] dark:text-[#9aa897] mt-0.5">
                      Invite engineers by email with scoped repository permissions.
                    </p>
                  </div>

                  <form onSubmit={handleSendInvite} className="space-y-3">
                    <div>
                      <label className="block font-semibold mb-1">Email Address</label>
                      <input
                        type="email"
                        required
                        value={inviteEmail}
                        onChange={(e) => setInviteEmail(e.target.value)}
                        placeholder="engineer@company.com"
                        className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl px-3 py-2 text-[#191c18] dark:text-[#f0f5ef]"
                      />
                    </div>

                    <div>
                      <label className="block font-semibold mb-1">Role</label>
                      <select
                        value={inviteRole}
                        onChange={(e) => setInviteRole(e.target.value as WorkspaceInviteRole)}
                        className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl px-3 py-2 text-[#191c18] dark:text-[#f0f5ef]"
                      >
                        <option value="read">Viewer (Read) — View files, commits, & open PRs</option>
                        <option value="write">Editor (Write) — Edit workflows, push commits & branches</option>
                        <option value="maintainer">Maintainer — Merge PRs, manage members & settings</option>
                      </select>
                    </div>

                    <button
                      type="submit"
                      className="w-full flex items-center justify-center gap-1.5 px-4 py-2 bg-[#3d523c] hover:bg-[#466c40] text-white font-semibold rounded-xl shadow-xs transition-colors"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      <span>Send Invite</span>
                    </button>
                  </form>
                </div>
              ) : (
                <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl p-5 text-xs text-[#5e6659] dark:text-[#9aa897]">
                  Only repository maintainers and owners can invite members or change roles.
                </div>
              )}

              {/* Invitations List */}
              <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl p-5 shadow-xs space-y-3 text-xs">
                <h4 className="font-bold text-[#191c18] dark:text-[#f0f5ef]">
                  Invitations ({collabInvites.length})
                </h4>
                {collabInvites.length === 0 ? (
                  <p className="text-[11px] text-[#5e6659] dark:text-[#9aa897]">
                    No invitations sent yet.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {collabInvites.map((inv) => {
                      const isExpired =
                        inv.status === 'pending' &&
                        Boolean(inv.expiresAt) &&
                        new Date(inv.expiresAt).getTime() <= Date.now();
                      return (
                        <div
                          key={inv.id}
                          className="p-2.5 rounded-xl bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="font-semibold text-[#191c18] dark:text-[#f0f5ef] truncate">
                              {inv.email}
                            </div>
                            <div className="text-[10px] font-mono text-[#5e6659] dark:text-[#9aa897]">
                              {inv.role} · {isExpired ? 'expired' : inv.status}
                              {inv.expiresAt ? ` · exp ${new Date(inv.expiresAt).toLocaleDateString()}` : ''}
                            </div>
                          </div>
                          {canMaintainRepo && inv.status === 'pending' && (
                            <button
                              type="button"
                              onClick={() => handleRevokeInvite(inv.id)}
                              className="text-[11px] font-semibold text-[#7a1c30] dark:text-[#f092a8] hover:underline shrink-0"
                            >
                              Revoke
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5a-bis. TAB: PROJECT ACTIVITY FEED */}
      {activeTab === 'activity' && (
        <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-[#e7dfd5] dark:border-[#2b382a] pb-3">
            <div>
              <h2 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef] flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#3d523c] dark:text-[#7da575]" />
                <span>Team Activity Feed</span>
              </h2>
              <p className="text-xs text-[#5e6659] dark:text-[#9aa897] mt-0.5">
                Live updates showing who edited, cloned, shared, or exported inside {activeWorkspace.name}.
              </p>
            </div>
            <span className="text-[11px] font-mono text-[#5e6659] dark:text-[#9aa897]">
              {workspaceActivity.length} event(s)
            </span>
          </div>

          {workspaceActivity.length === 0 ? (
            <div className="p-8 text-center space-y-2 bg-[#faf7f2] dark:bg-[#141b14] rounded-xl border border-[#ded5c7] dark:border-[#2b382a]">
              <Clock className="w-7 h-7 text-[#5e6659] mx-auto opacity-60" />
              <h3 className="text-xs font-bold text-[#191c18] dark:text-[#f0f5ef]">No Team Activity Yet</h3>
              <p className="text-[11px] text-[#5e6659] dark:text-[#9aa897]">
                Changes to workflows, clones, exports, shares, and invites will show up here automatically.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {workspaceActivity.map((item) => (
                <div
                  key={item.id}
                  className="p-3.5 rounded-xl bg-[#faf7f2] dark:bg-[#141b14] border border-[#e5ddd1] dark:border-[#243023] flex items-start justify-between gap-3 text-xs"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <img
                      src={item.actorAvatar || generateInitialsAvatar(item.actorName)}
                      alt={item.actorName}
                      className="w-7 h-7 rounded-full object-cover shrink-0 mt-0.5"
                    />
                    <div className="min-w-0">
                      <div className="text-[#191c18] dark:text-[#f0f5ef]">
                        <strong className="font-bold">{item.actorName}</strong>{' '}
                        <span className="text-[#5e6659] dark:text-[#9aa897]">
                          {item.action.replace(/_/g, ' ')}
                        </span>{' '}
                        <strong className="font-semibold text-[#3d523c] dark:text-[#7da575]">
                          {item.targetName}
                        </strong>
                      </div>
                      {item.details && (
                        <p className="text-[11px] text-[#5e6659] dark:text-[#9aa897] mt-0.5 truncate">
                          {item.details}
                        </p>
                      )}
                    </div>
                  </div>
                  <span className="text-[11px] text-[#5e6659] dark:text-[#9aa897] font-mono whitespace-nowrap shrink-0">
                    {new Date(item.timestamp).toLocaleString([], {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit'
                    })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 5b. TAB: LINKED KNOWLEDGE RUNBOOKS */}
      {activeTab === 'knowledge' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef]">
                Autoship Runbooks &amp; Grounded Knowledge Docs
              </h2>
              <p className="text-xs text-[#5e6659] dark:text-[#9aa897]">
                Documents linked to {activeWorkspace.name} automatically ground assistants and Ask Arvify.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateSection('knowledge')}
              className="px-3 py-1.5 bg-[#3d523c] text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0"
            >
              Manage in Knowledge Hub →
            </button>
          </div>

          {knowledgeDocs.filter((d) => d.scope === 'repository' && d.workspaceId === activeWorkspace.id).length === 0 ? (
            <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-xl p-8 text-center space-y-3">
              <p className="text-xs text-[#5e6659] dark:text-[#9aa897]">
                No autoship-scoped runbooks linked to {activeWorkspace.name} yet. Global Team Library docs are still active for RAG grounding.
              </p>
              <button
                type="button"
                onClick={() => onNavigateSection('knowledge')}
                className="px-3.5 py-1.5 bg-[#3d523c] text-white text-xs font-semibold rounded-lg"
              >
                Author Autoship Runbook
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {knowledgeDocs
                .filter((d) => d.scope === 'repository' && d.workspaceId === activeWorkspace.id)
                .map((kd) => (
                  <div
                    key={kd.id}
                    className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-xl p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-[#7a1c30] dark:text-[#f092a8]">
                        {kd.categoryLabel}
                      </span>
                      <span className="font-mono tabular-nums text-[#5e6659] dark:text-[#9aa897]">
                        {(kd.chunks || []).length} chunks · {kd.readTime}
                      </span>
                    </div>
                    <h3 className="text-xs font-bold text-[#191c18] dark:text-[#f0f5ef]">
                      {kd.title}
                    </h3>
                    <p className="text-[11px] text-[#5e6659] dark:text-[#9aa897] line-clamp-2">
                      {kd.summary}
                    </p>
                  </div>
                ))}
            </div>
          )}
        </div>
      )}

      {/* 6. TAB: WORKFLOWS */}
      {activeTab === 'workflows' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef] uppercase tracking-wider">
              Workflows in this Autoship
            </h2>
            <button
              onClick={() => onNavigateSection('automation')}
              className="px-3 py-1.5 bg-[#3d523c] text-white text-xs font-semibold rounded-xl shadow-xs"
            >
              Open Studio Canvas →
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {workflows.map((wf) => (
              <div
                key={wf.id}
                className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl p-5 shadow-xs space-y-3"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-[#edf3ec] dark:bg-[#202d1f] text-[#3d523c] dark:text-[#7da575]">
                    {wf.triggerType}
                  </span>
                  <span className="font-mono text-[#5e6659]">{wf.nodes?.length || 0} nodes</span>
                </div>
                <h3 className="font-bold text-sm text-[#191c18] dark:text-[#f0f5ef]">{wf.name}</h3>
                <p className="text-xs text-[#5e6659] line-clamp-2">{wf.description}</p>
                <div className="pt-2 border-t border-[#ded5c7] dark:border-[#2b382a] flex items-center justify-between gap-2">
                  {onCloneWorkflow ? (
                    <button
                      onClick={() => onCloneWorkflow(wf)}
                      className="text-xs font-semibold text-[#50584b] dark:text-[#a3b2a0] hover:text-[#3d523c] flex items-center gap-1"
                    >
                      <Copy className="w-3 h-3" />
                      <span>Clone</span>
                    </button>
                  ) : (
                    <span />
                  )}
                  <button
                    onClick={() => {
                      onSelectWorkflowForStudio?.(wf);
                      onNavigateSection('automation');
                    }}
                    className="text-xs font-semibold text-[#3d523c] dark:text-[#7da575] hover:underline flex items-center gap-1"
                  >
                    <span>Edit in Studio</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 7. TAB: AGENTS */}
      {activeTab === 'agents' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef] uppercase tracking-wider">
              AI Assistants in this Autoship
            </h2>
            <button
              onClick={() => onNavigateSection('agents')}
              className="px-3 py-1.5 bg-[#7a1c30] text-white text-xs font-semibold rounded-xl shadow-xs"
            >
              Open Agent Builder →
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {agents.map((ag) => (
              <div
                key={ag.id}
                className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl p-5 shadow-xs space-y-3"
              >
                <div className="flex items-center gap-3">
                  <img src={ag.avatar} alt={ag.name} className="w-8 h-8 rounded-lg object-cover" />
                  <div>
                    <h3 className="font-bold text-sm text-[#191c18] dark:text-[#f0f5ef]">{ag.name}</h3>
                    <span className="text-[10px] font-mono text-[#7a1c30]">{ag.model}</span>
                  </div>
                </div>
                <p className="text-xs text-[#5e6659] line-clamp-2">{ag.description}</p>
                <div className="pt-2 border-t border-[#ded5c7] dark:border-[#2b382a] flex items-center justify-end">
                  <button
                    onClick={() => {
                      onSelectAgentForBuilder?.(ag);
                      onNavigateSection('agents');
                    }}
                    className="text-xs font-semibold text-[#7a1c30] dark:text-[#f092a8] hover:underline flex items-center gap-1"
                  >
                    <span>Configure Agent</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 8. TAB: SETTINGS & DANGER ZONE */}
      {activeTab === 'settings' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl p-6 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-xs font-bold text-[#191c18] dark:text-[#f0f5ef] uppercase tracking-wider">
                Autoship Settings
              </h3>
              <button
                type="button"
                disabled={!canMaintainRepo}
                onClick={() => openPublishDialog(effectiveVisibility === 'unlisted' ? 'unlisted' : 'public')}
                className="flex items-center gap-1.5 px-3.5 py-2 bg-[#3d523c] hover:bg-[#466c40] text-white text-xs font-semibold rounded-xl shadow-xs transition-colors disabled:opacity-50"
              >
                <Globe className="w-3.5 h-3.5" />
                <span>{effectiveVisibility === 'private' ? 'Publish' : 'Publish / Re-verify'}</span>
              </button>
            </div>

            <div className="space-y-4 max-w-xl text-xs">
              <div>
                <label className="block font-semibold mb-1">Autoship Name</label>
                <input
                  type="text"
                  disabled={!canMaintainRepo}
                  value={activeWorkspace.name}
                  onChange={(e) =>
                    onSaveWorkspace({
                      ...activeWorkspace,
                      name: e.target.value,
                      updatedAt: new Date().toISOString()
                    })
                  }
                  className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl px-3 py-2 text-[#191c18] dark:text-[#f0f5ef] disabled:opacity-60"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">Visibility</label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <select
                    value={effectiveVisibility}
                    disabled={!canMaintainRepo}
                    onChange={(e) => {
                      const nextVis = e.target.value as WorkspaceVisibility;
                      if (nextVis === 'private') {
                        onSaveWorkspace({
                          ...activeWorkspace,
                          visibility: 'private',
                          isPublic: false,
                          updatedAt: new Date().toISOString()
                        });
                      } else if (nextVis !== effectiveVisibility) {
                        openPublishDialog(nextVis);
                      }
                    }}
                    className="flex-1 bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl px-3 py-2 text-xs font-semibold text-[#191c18] dark:text-[#f0f5ef] disabled:opacity-60"
                  >
                    <option value="private">Private — Only autoship members can access</option>
                    <option value="unlisted">Unlisted — Accessible via direct link (requires secret scan)</option>
                    <option value="public">Public — Visible to everyone on Explore (requires secret scan)</option>
                  </select>
                </div>
                <p className="text-[11px] text-[#5e6659] dark:text-[#9aa897] mt-1">
                  Public and Unlisted publishing is server-verified after scanning all files for secrets. You can revert to Private anytime.
                </p>
              </div>

              <div>
                <label className="block font-semibold mb-1">License</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    disabled={!canMaintainRepo}
                    value={activeWorkspace.license ?? 'MIT'}
                    onChange={(e) =>
                      onSaveWorkspace({
                        ...activeWorkspace,
                        license: e.target.value,
                        updatedAt: new Date().toISOString()
                      })
                    }
                    placeholder="MIT"
                    className="flex-1 bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl px-3 py-2 font-mono text-[#191c18] dark:text-[#f0f5ef] disabled:opacity-60"
                  />
                  <select
                    aria-label="License preset"
                    disabled={!canMaintainRepo}
                    value={['MIT', 'Apache-2.0', 'GPL-3.0', 'BSD-3-Clause', 'ISC', 'Proprietary'].includes(effectiveLicense) ? effectiveLicense : ''}
                    onChange={(e) => {
                      if (!e.target.value) return;
                      onSaveWorkspace({
                        ...activeWorkspace,
                        license: e.target.value,
                        updatedAt: new Date().toISOString()
                      });
                    }}
                    className="bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl px-3 py-2 text-xs font-semibold text-[#191c18] dark:text-[#f0f5ef] disabled:opacity-60"
                  >
                    <option value="" disabled>Presets</option>
                    <option value="MIT">MIT</option>
                    <option value="Apache-2.0">Apache-2.0</option>
                    <option value="GPL-3.0">GPL-3.0</option>
                    <option value="BSD-3-Clause">BSD-3-Clause</option>
                    <option value="ISC">ISC</option>
                    <option value="Proprietary">Proprietary</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-[#fdf2f4] dark:bg-[#201013] border border-[#f0c2cb] dark:border-[#521b25] rounded-2xl p-6 shadow-xs space-y-4">
            <h3 className="text-xs font-bold text-[#7a1c30] dark:text-[#f092a8] uppercase tracking-wider">
              Danger Zone
            </h3>
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-xs font-bold">Delete Autoship</h4>
                <p className="text-[11px] text-[#5e6659]">Permanently delete this autoship and its files.</p>
              </div>
              <button
                disabled={currentUserRole !== 'owner' || isCurrentActiveDemo}
                onClick={() => setShowDeleteWorkspaceConfirm(true)}
                className="px-4 py-2 bg-[#7a1c30] text-white text-xs font-semibold rounded-xl disabled:opacity-50"
              >
                Delete Autoship
              </button>
            </div>
          </div>
        </div>
      )}
        </>
      )}

      {/* New Autoship Modal */}
      {showNewRepoModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-[#e7dfd5] dark:border-[#2b382a] pb-3">
              <h3 className="font-bold text-sm text-[#191c18] dark:text-[#f0f5ef]">
                Create a New Autoship
              </h3>
              <button onClick={() => setShowNewRepoModal(false)}>✕</button>
            </div>

            <form onSubmit={handleCreateNewRepo} className="space-y-3.5">
              <div>
                <label className="block font-semibold mb-1">Autoship Name</label>
                <input
                  type="text"
                  required
                  value={newRepoName}
                  onChange={(e) => setNewRepoName(e.target.value)}
                  placeholder="e.g. customer-support-pipeline"
                  className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl px-3 py-2 font-mono text-xs"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">Category</label>
                <select
                  value={newRepoCategory}
                  onChange={(e) => setNewRepoCategory(e.target.value)}
                  className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl px-3 py-2"
                >
                  <option value="Business Automation">Business Automation</option>
                  <option value="Accounting and Finance">Accounting and Finance</option>
                  <option value="Marketing">Marketing</option>
                  <option value="Customer Management">Customer Management</option>
                  <option value="Human Resources">Human Resources</option>
                  <option value="Productivity">Productivity</option>
                  <option value="AI Agents">AI Agents</option>
                  <option value="Data Processing">Data Processing</option>
                  <option value="Content Automation">Content Automation</option>
                  <option value="E-commerce">E-commerce</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold mb-1">Description</label>
                <textarea
                  rows={2}
                  value={newRepoDesc}
                  onChange={(e) => setNewRepoDesc(e.target.value)}
                  placeholder="Describe the automation workflows and AI agents in this repo..."
                  className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl px-3 py-2"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Visibility</label>
                  <select
                    value="private"
                    disabled
                    className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl px-3 py-2 opacity-75"
                  >
                    <option value="private">Private (publish via Settings scan)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">License</label>
                  <input
                    type="text"
                    value={newRepoLicense}
                    onChange={(e) => setNewRepoLicense(e.target.value)}
                    placeholder="MIT"
                    className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl px-3 py-2 font-mono text-xs"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[#e7dfd5] dark:border-[#2b382a]">
                <button
                  type="button"
                  onClick={() => setShowNewRepoModal(false)}
                  className="px-3 py-1.5 text-[#5e6659]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-[#3d523c] text-white font-semibold rounded-xl shadow-xs"
                >
                  Create Autoship
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add File Modal */}
      {showAddFileModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-[#e7dfd5] dark:border-[#2b382a] pb-3">
              <h3 className="font-bold text-sm text-[#191c18] dark:text-[#f0f5ef]">
                Add New File to Autoship
              </h3>
              <button onClick={() => setShowAddFileModal(false)}>✕</button>
            </div>

            <form onSubmit={handleAddNewFileSubmit} className="space-y-3.5">
              <div>
                <label className="block font-semibold mb-1">Asset Type</label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setNewFileType('workflow')}
                    className={`p-2 rounded-xl border text-center font-medium ${
                      newFileType === 'workflow'
                        ? 'bg-[#edf3ec] dark:bg-[#202d1f] text-[#3d523c] dark:text-[#7da575] border-[#3d523c]'
                        : 'border-[#ded5c7] text-[#5e6659]'
                    }`}
                  >
                    Workflow
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewFileType('agent')}
                    className={`p-2 rounded-xl border text-center font-medium ${
                      newFileType === 'agent'
                        ? 'bg-[#edf3ec] dark:bg-[#202d1f] text-[#3d523c] dark:text-[#7da575] border-[#3d523c]'
                        : 'border-[#ded5c7] text-[#5e6659]'
                    }`}
                  >
                    AI Agent
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewFileType('doc')}
                    className={`p-2 rounded-xl border text-center font-medium ${
                      newFileType === 'doc'
                        ? 'bg-[#edf3ec] dark:bg-[#202d1f] text-[#3d523c] dark:text-[#7da575] border-[#3d523c]'
                        : 'border-[#ded5c7] text-[#5e6659]'
                    }`}
                  >
                    Doc / Spec
                  </button>
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1">File Name</label>
                <input
                  type="text"
                  required
                  value={newFileName}
                  onChange={(e) => setNewFileName(e.target.value)}
                  placeholder={
                    newFileType === 'workflow'
                      ? 'triage_pipeline.json'
                      : newFileType === 'agent'
                      ? 'support_assistant.json'
                      : 'architecture.md'
                  }
                  className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl px-3 py-2 font-mono text-xs"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[#e7dfd5] dark:border-[#2b382a]">
                <button
                  type="button"
                  onClick={() => setShowAddFileModal(false)}
                  className="px-3 py-1.5 text-[#5e6659]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-[#3d523c] text-white font-semibold rounded-xl shadow-xs"
                >
                  Commit New File
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* New Branch Modal */}
      {showNewBranchModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4 text-xs">
            <h3 className="font-bold text-sm text-[#191c18] dark:text-[#f0f5ef]">Create New Branch</h3>
            <p className="text-[#5e6659]">Branch off from <strong className="font-mono">{currentBranch}</strong></p>
            <form onSubmit={handleCreateBranch} className="space-y-3">
              <input
                type="text"
                required
                value={newBranchInput}
                onChange={(e) => setNewBranchInput(e.target.value)}
                placeholder="e.g. feature/slack-error-channel"
                className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl px-3 py-2 font-mono text-xs"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewBranchModal(false)}
                  className="px-3 py-1.5 text-[#5e6659]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-[#3d523c] text-white font-semibold rounded-xl"
                >
                  Create Branch
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick Commit Modal */}
      {showCommitModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-[#e7dfd5] dark:border-[#2b382a] pb-3">
              <h3 className="font-bold text-sm text-[#191c18] dark:text-[#f0f5ef]">
                Commit Changes to {currentBranch}
              </h3>
              <button onClick={() => {
                setShowCommitModal(false);
                setCommitSecurityWarning(null);
              }}>✕</button>
            </div>

            {commitSecurityWarning && (
              <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 rounded-xl flex items-start gap-2.5 text-amber-800 dark:text-amber-200">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-semibold">{commitSecurityWarning}</p>
                  <p className="text-[11px] opacity-90">
                    Click "Commit Anyway" if you understand the risks, or close to remove secrets.
                  </p>
                </div>
              </div>
            )}

            <form onSubmit={handleCommitSubmit} className="space-y-3.5">
              <div>
                <label className="block font-semibold mb-1">Target File</label>
                <input
                  type="text"
                  required
                  value={commitFilePath}
                  onChange={(e) => setCommitFilePath(e.target.value)}
                  className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl px-3 py-2 font-mono"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block font-semibold">Commit Message</label>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        const prompt = `Generate a concise git commit message for file "${commitFilePath}" with content:
${commitFileContent.slice(0, 300)}
Output ONLY the one-line conventional commit message (e.g. feat(...): ... or fix(...): ...). No quotes, no markdown.`;
                        const res = await authedFetch('/api/copilot/chat', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ messages: [{ role: 'user', text: prompt }] })
                        });
                        if (res.ok) {
                          const data = await res.json();
                          setCommitMessage(data.text.trim().replace(/^["']|["']$/g, ''));
                        }
                      } catch {
                        setCommitMessage(`update ${commitFilePath}`);
                      }
                    }}
                    className="flex items-center gap-1 text-[11px] text-[#3d523c] dark:text-[#7da575] hover:underline font-medium"
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>AI Generate</span>
                  </button>
                </div>
                <input
                  type="text"
                  required
                  value={commitMessage}
                  onChange={(e) => setCommitMessage(e.target.value)}
                  placeholder="e.g. Update retry tolerance and add Gemini extraction prompt"
                  className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl px-3 py-2"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">File Content</label>
                <textarea
                  rows={8}
                  value={commitFileContent}
                  onChange={(e) => setCommitFileContent(e.target.value)}
                  className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl p-3 font-mono text-xs"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowCommitModal(false);
                    setCommitSecurityWarning(null);
                  }}
                  className="px-3 py-1.5 text-[#5e6659]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-[#3d523c] text-white font-semibold rounded-xl shadow-xs"
                >
                  {commitSecurityWarning ? 'Commit Anyway' : `Commit to ${currentBranch}`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Import DSL / Blueprint Modal (n8n, Dify YAML, Make Blueprint) */}
      {showImportDslModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl max-w-2xl w-full p-6 shadow-2xl space-y-4 text-xs max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#e7dfd5] dark:border-[#2b382a] pb-3">
              <div>
                <h3 className="font-bold text-sm text-[#191c18] dark:text-[#f0f5ef]">
                  Import Automation DSL or Blueprint into {currentBranch}
                </h3>
                <p className="text-[11px] text-[#5e6659] dark:text-[#9aa897] mt-0.5">
                  Supports Dify YAML DSL (.yml), n8n Workflow JSON (.json), and Make Scenario Blueprints. Plaintext secrets are automatically scrubbed.
                </p>
              </div>
              <button onClick={() => setShowImportDslModal(false)} className="text-[#5e6659] hover:text-[#191c18]">
                <X className="w-4 h-4" />
              </button>
            </div>

            {importStatusMsg && (
              <div
                className={`p-3 rounded-xl text-xs font-medium ${
                  importStatusMsg.ok
                    ? 'bg-[#edf3ec] text-[#3d523c] dark:bg-[#202d1f] dark:text-[#7da575]'
                    : 'bg-[#fdf2f4] text-[#7a1c30] dark:bg-[#2d181e] dark:text-[#f092a8]'
                }`}
              >
                {importStatusMsg.text}
              </div>
            )}

            {/* Option A: Upload or Paste File */}
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Target Filename</label>
                  <input
                    type="text"
                    value={importFilename}
                    onChange={(e) => setImportFilename(e.target.value)}
                    placeholder="e.g. triage-agent.dify.yml"
                    className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl px-3 py-2 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Upload .yml / .json File</label>
                  <input
                    type="file"
                    accept=".yml,.yaml,.json"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      setImportFilename(file.name);
                      const reader = new FileReader();
                      reader.onload = () => setImportRawContent(String(reader.result || ''));
                      reader.readAsText(file);
                    }}
                    className="w-full text-[11px] file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-[#3d523c] file:text-white file:font-semibold"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1">Paste Dify YAML / n8n JSON / Make Blueprint</label>
                <textarea
                  rows={7}
                  value={importRawContent}
                  onChange={(e) => setImportRawContent(e.target.value)}
                  placeholder="version: 0.1.3&#10;kind: app&#10;app:&#10;  name: Support Triage Workflow&#10;  mode: workflow"
                  className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl p-3 font-mono text-xs"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => handleImportAutomationContent(importRawContent, importFilename)}
                  className="px-4 py-2 bg-[#7a1c30] hover:bg-[#661728] text-white font-semibold rounded-xl shadow-xs transition-colors"
                >
                  Sanitize, Parse & Commit to {currentBranch}
                </button>
              </div>
            </div>

            {/* Option B: Pull directly from live Dify Console API */}
            <div className="pt-4 border-t border-[#e7dfd5] dark:border-[#2b382a] space-y-3">
              <div className="font-bold text-[#191c18] dark:text-[#f0f5ef]">
                Or Pull App DSLs Directly from Live Dify Instance
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={difySyncUrl}
                  onChange={(e) => setDifySyncUrl(e.target.value)}
                  placeholder="https://api.dify.ai"
                  className="bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl px-3 py-1.5 font-mono text-xs"
                />
                <input
                  type="password"
                  value={difyConsoleToken}
                  onChange={(e) => setDifyConsoleToken(e.target.value)}
                  placeholder="Dify Console Bearer Token"
                  className="bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl px-3 py-1.5 font-mono text-xs"
                />
              </div>
              <button
                type="button"
                onClick={handleFetchDifyAppsForRepo}
                disabled={isFetchingDifyApps}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-[#3d523c] hover:bg-[#324331] text-white font-semibold rounded-xl text-xs"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isFetchingDifyApps ? 'animate-spin' : ''}`} />
                <span>{isFetchingDifyApps ? 'Fetching Dify Apps...' : 'Fetch Apps from Dify'}</span>
              </button>

              {difyRemoteApps.length > 0 && (
                <div className="space-y-2 max-h-40 overflow-y-auto">
                  {difyRemoteApps.map((appItem) => (
                    <div
                      key={appItem.id}
                      className="p-2.5 rounded-xl bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="font-bold truncate">{appItem.name}</div>
                        <div className="text-[10px] text-[#5e6659] font-mono">{appItem.mode}</div>
                      </div>
                      <button
                        type="button"
                        disabled={!appItem.dslYaml}
                        onClick={() =>
                          handleImportAutomationContent(
                            appItem.dslYaml,
                            `${appItem.name.toLowerCase().replace(/[^a-z0-9_-]/g, '_')}.dify.yml`
                          )
                        }
                        className="px-3 py-1 bg-[#7a1c30] text-white rounded-lg font-semibold text-[11px] shrink-0 disabled:opacity-40"
                      >
                        Commit DSL
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Server-Enforced Publish & Secret Scan Modal */}
      {showPublishModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl max-w-2xl w-full p-6 shadow-2xl space-y-4 text-xs max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#e7dfd5] dark:border-[#2b382a] pb-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#3d523c] dark:text-[#7da575]" />
                <h3 className="font-bold text-sm text-[#191c18] dark:text-[#f0f5ef]">
                  Publish Autoship — {activeWorkspace?.name || 'Autoship'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowPublishModal(false)}
                className="text-[#5e6659] hover:text-[#191c18] dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {publishSuccessUrl ? (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-[#edf3ec] dark:bg-[#202d1f] border border-[#cdddc9] dark:border-[#384936] space-y-2">
                  <div className="flex items-center gap-2 font-bold text-[#3d523c] dark:text-[#7da575] text-sm">
                    <Check className="w-4 h-4" />
                    <span>
                      Published as <span className="uppercase font-mono">{publishTargetVisibility}</span>
                    </span>
                  </div>
                  <p className="text-[11px] text-[#384335] dark:text-[#d3ddd0]">
                    Server secret scan passed with zero high-severity findings. Your autoship is now live.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label className="block font-semibold text-[#191c18] dark:text-[#f0f5ef]">
                    Share Link
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={publishSuccessUrl}
                      className="flex-1 bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl px-3 py-2 font-mono text-[11px] text-[#191c18] dark:text-[#f0f5ef]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(publishSuccessUrl);
                        setCopiedShareUrl(true);
                        setTimeout(() => setCopiedShareUrl(false), 2000);
                      }}
                      className="flex items-center gap-1.5 px-3 py-2 bg-[#3d523c] hover:bg-[#466c40] text-white font-semibold rounded-xl shrink-0"
                    >
                      {copiedShareUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedShareUrl ? 'Copied' : 'Copy Link'}</span>
                    </button>
                  </div>
                </div>

                <div className="flex justify-end pt-2 border-t border-[#e7dfd5] dark:border-[#2b382a]">
                  <button
                    type="button"
                    onClick={() => setShowPublishModal(false)}
                    className="px-4 py-2 bg-[#3d523c] text-white font-semibold rounded-xl"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="space-y-1.5">
                  <label className="block font-semibold text-[#191c18] dark:text-[#f0f5ef]">
                    Target Visibility
                  </label>
                  <select
                    value={publishTargetVisibility}
                    onChange={(e) => setPublishTargetVisibility(e.target.value as 'public' | 'unlisted')}
                    className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl px-3 py-2 font-semibold text-[#191c18] dark:text-[#f0f5ef]"
                  >
                    <option value="public">Public — Listed on Explore & accessible to signed-in builders</option>
                    <option value="unlisted">Unlisted — Accessible via direct share link only</option>
                  </select>
                </div>

                {publishError && (
                  <div className="p-3 rounded-xl bg-[#fdf2f4] dark:bg-[#2d181e] border border-[#f0c2cb] dark:border-[#521b25] text-[#7a1c30] dark:text-[#f092a8] font-medium flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{publishError}</span>
                  </div>
                )}

                {publishChecking ? (
                  <div className="p-6 rounded-xl bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] flex items-center justify-center gap-2 text-[#5e6659] dark:text-[#9aa897]">
                    <RefreshCw className="w-4 h-4 animate-spin text-[#3d523c] dark:text-[#7da575]" />
                    <span>Scanning {Object.keys(files).length} repository file(s) for secrets & internal targets...</span>
                  </div>
                ) : publishCheckResult ? (
                  <div className="space-y-3">
                    <div
                      className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${
                        publishCheckResult.ok
                          ? 'bg-[#edf3ec] dark:bg-[#202d1f] border-[#cdddc9] dark:border-[#384936] text-[#3d523c] dark:text-[#7da575]'
                          : 'bg-[#fdf2f4] dark:bg-[#2d181e] border-[#f0c2cb] dark:border-[#521b25] text-[#7a1c30] dark:text-[#f092a8]'
                      }`}
                    >
                      <div className="flex items-center gap-2 font-semibold">
                        {publishCheckResult.ok ? (
                          <ShieldCheck className="w-4 h-4" />
                        ) : (
                          <AlertTriangle className="w-4 h-4" />
                        )}
                        <span>
                          {publishCheckResult.findings.length === 0
                            ? 'Clean: No secrets or internal targets detected.'
                            : publishCheckResult.ok
                            ? `${publishCheckResult.findings.length} medium-severity advisory item(s) found (publishing allowed).`
                            : `Publishing blocked: ${publishCheckResult.findings.filter((f) => f.severity === 'high').length} high-severity secret(s) detected.`}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => void runPublishCheck()}
                        className="text-[11px] font-semibold underline shrink-0"
                      >
                        Re-run check
                      </button>
                    </div>

                    {publishCheckResult.findings.length > 0 && (
                      <div className="border border-[#e7dfd5] dark:border-[#2b382a] rounded-xl overflow-hidden max-h-64 overflow-y-auto">
                        <table className="w-full text-left border-collapse text-[11px]">
                          <thead className="bg-[#faf7f2] dark:bg-[#141b14] text-[#5e6659] dark:text-[#9aa897] uppercase text-[10px]">
                            <tr>
                              <th className="px-3 py-2">File</th>
                              <th className="px-3 py-2">Path / Line</th>
                              <th className="px-3 py-2">Type</th>
                              <th className="px-3 py-2">Severity</th>
                              <th className="px-3 py-2">Masked Preview</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#f0eae1] dark:divide-[#243023]">
                            {publishCheckResult.findings.map((finding, idx) => (
                              <tr key={`${finding.file}_${finding.path}_${idx}`}>
                                <td className="px-3 py-2 font-mono text-[#191c18] dark:text-[#f0f5ef]">
                                  {finding.file || '-'}
                                </td>
                                <td className="px-3 py-2 font-mono text-[#5e6659] dark:text-[#9aa897]">
                                  {finding.path}
                                </td>
                                <td className="px-3 py-2 font-semibold text-[#191c18] dark:text-[#f0f5ef]">
                                  {finding.type}
                                </td>
                                <td className="px-3 py-2">
                                  <span
                                    className={`inline-block px-2 py-0.5 rounded font-bold uppercase text-[10px] ${
                                      finding.severity === 'high'
                                        ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                                        : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                    }`}
                                  >
                                    {finding.severity}
                                  </span>
                                </td>
                                <td className="px-3 py-2 font-mono text-[#7a1c30] dark:text-[#f092a8]">
                                  {finding.preview}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                ) : null}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#e7dfd5] dark:border-[#2b382a]">
                  <div>
                    {publishCheckResult && publishCheckResult.findings.length > 0 && canWriteRepo && (
                      <button
                        type="button"
                        disabled={publishRedacting || publishChecking || publishSubmitting}
                        onClick={handleAutoRedactAndRecheck}
                        className="flex items-center gap-1.5 px-3.5 py-2 bg-amber-600 hover:bg-amber-700 text-white font-semibold rounded-xl shadow-xs disabled:opacity-50"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${publishRedacting ? 'animate-spin' : ''}`} />
                        <span>{publishRedacting ? 'Redacting & Committing...' : 'Auto-redact and re-check'}</span>
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowPublishModal(false)}
                      className="px-3 py-2 text-[#5e6659] dark:text-[#9aa897]"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={
                        publishChecking ||
                        publishRedacting ||
                        publishSubmitting ||
                        !publishCheckResult?.ok
                      }
                      onClick={handleConfirmPublish}
                      className="flex items-center gap-1.5 px-4 py-2 bg-[#3d523c] hover:bg-[#466c40] text-white font-semibold rounded-xl shadow-xs disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <Globe className="w-3.5 h-3.5" />
                      <span>{publishSubmitting ? 'Publishing...' : 'Publish'}</span>
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}
      {/* Delete Autoship Confirmation Modal */}
      {showDeleteWorkspaceConfirm && activeWorkspace && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4 text-xs">
            <div className="flex items-center gap-2 text-[#7a1c30] dark:text-[#f092a8]">
              <AlertTriangle className="w-5 h-5" />
              <h3 className="font-bold text-sm text-[#191c18] dark:text-[#f0f5ef]">
                Delete Autoship
              </h3>
            </div>
            <p className="text-[#50584b] dark:text-[#a3b2a0] leading-relaxed">
              Are you sure you want to permanently delete <strong>{activeWorkspace.name}</strong> and its repository files? This cannot be undone.
            </p>
            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#e7dfd5] dark:border-[#2b382a]">
              <button
                type="button"
                onClick={() => setShowDeleteWorkspaceConfirm(false)}
                className="px-4 py-2 bg-[#f4f0e8] dark:bg-[#202c1f] text-[#50584b] dark:text-[#a3b2a0] font-semibold rounded-xl"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const targetId = activeWorkspace.id;
                  setShowDeleteWorkspaceConfirm(false);
                  onDeleteWorkspace?.(targetId);
                }}
                className="px-4 py-2 bg-[#7a1c30] hover:bg-[#661728] text-white font-semibold rounded-xl flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Autoship</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
