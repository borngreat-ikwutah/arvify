/**
 * Firestore Real-time Persistence & Synchronization Service
 * Handles Workspaces, Code Resources, Workflows, and User-Isolated Vault Secrets
 */
import {
  collection,
  collectionGroup,
  doc,
  query,
  where,
  onSnapshot,
  setDoc,
  updateDoc,
  deleteDoc,
  getDocs,
  getDoc,
  orderBy,
  limit
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import {
  ProjectWorkspace,
  CodeResource,
  N8nWorkflow,
  VaultSecret,
  UserProfile,
  VaultMetadata,
  VaultAuditLog,
  ConnectedPlatform,
  WorkflowDocumentation,
  AIAgent,
  AiConversation,
  ExecutionRun,
  KnowledgeDocument,
  WorkspaceCollabRole,
  WorkspaceInviteRole,
  WorkspaceInvite,
  WorkspaceMemberRecord,
  WorkspaceVisibility,
  WorkspacePresence,
  WorkspaceActivityItem
} from '@/shared/types/index';

function stripUndefinedDeep<T>(val: T): T {
  if (Array.isArray(val)) {
    return val.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (val && typeof val === 'object') {
    const result: Record<string, any> = {};
    for (const [k, v] of Object.entries(val)) {
      if (v !== undefined) {
        result[k] = stripUndefinedDeep(v);
      }
    }
    return result as T;
  }
  return val;
}

/**
 * Bootstrap starter data for newly registered users.
 * Intentionally leaves user workspaces and workflows empty so pre-loaded
 * examples remain separated in the "Examples" section until the user creates their own work.
 */
export async function bootstrapInitialUserData(_user: UserProfile) {
  return;
}

/**
 * Save or update lightweight workspace metadata in Firestore AND persist
 * content-addressable blobs, commit indexes, branches, and PRs into subcollections
 * to bypass Firestore's 1 MiB document ceiling.
 */
export async function persistWorkspace(workspace: ProjectWorkspace, userId: string) {
  const path = `workspaces/${workspace.id}`;
  const now = new Date().toISOString();

  try {
    // 1. Strip large inline trees/blobs from root workspace document
    const {
      commits = [],
      branches = [],
      pullRequests = [],
      files = {},
      ...rootMeta
    } = workspace;

    const visibility: WorkspaceVisibility =
      workspace.visibility || (workspace.isPublic ? 'public' : 'private');
    const isPublic = visibility === 'public';
    const license = (workspace.license || 'MIT').slice(0, 64);

    const wsRef = doc(db, 'workspaces', workspace.id);
    const wsSnap = await getDoc(wsRef);
    const effectiveOwnerId = (wsSnap.exists() ? wsSnap.data()?.ownerId : undefined) || workspace.ownerId || userId;

    let callerRole: WorkspaceCollabRole | null = effectiveOwnerId === userId ? 'owner' : null;
    if (!callerRole && wsSnap.exists()) {
      try {
        const memSnap = await getDoc(doc(db, 'workspaces', workspace.id, 'members', userId));
        if (memSnap.exists()) {
          callerRole = (memSnap.data()?.role as WorkspaceCollabRole) || 'read';
        }
      } catch {
        callerRole = null;
      }
    }

    if (!wsSnap.exists()) {
      await setDoc(wsRef, {
        ...rootMeta,
        visibility: 'private',
        isPublic: false,
        license,
        ownerId: effectiveOwnerId,
        readme: (rootMeta.readme || '').slice(0, 32000),
        updatedAt: now
      });

      callerRole = 'owner';
    } else if (callerRole === 'owner' || callerRole === 'maintainer') {
      await setDoc(wsRef, {
        ...rootMeta,
        visibility,
        isPublic,
        license,
        ownerId: effectiveOwnerId,
        readme: (rootMeta.readme || '').slice(0, 32000),
        updatedAt: now
      });
    } else if (callerRole === 'write') {
      const writePatch: Record<string, any> = { updatedAt: now };
      if (rootMeta.currentHeadCommit !== undefined) writePatch.currentHeadCommit = rootMeta.currentHeadCommit;
      if (rootMeta.currentBranch !== undefined) writePatch.currentBranch = rootMeta.currentBranch;
      if (rootMeta.defaultBranch !== undefined) writePatch.defaultBranch = rootMeta.defaultBranch;
      if (rootMeta.workflowIds !== undefined) writePatch.workflowIds = rootMeta.workflowIds;
      if (rootMeta.agentIds !== undefined) writePatch.agentIds = rootMeta.agentIds;
      if (rootMeta.snippetIds !== undefined) writePatch.snippetIds = rootMeta.snippetIds;
      if (rootMeta.readme !== undefined) writePatch.readme = (rootMeta.readme || '').slice(0, 32000);
      await updateDoc(wsRef, writePatch);
    } else if (!callerRole) {
      return;
    }

    const canWriteRepo = callerRole === 'owner' || callerRole === 'maintainer' || callerRole === 'write';
    const canMaintainRepo = callerRole === 'owner' || callerRole === 'maintainer';

    // 2. Collect deduplicated file blobs from active files & commits (write/maintainer/owner only)
    const blobWrites: Promise<void>[] = [];
    const commitWrites: Promise<void>[] = [];
    const branchWrites: Promise<void>[] = [];

    if (canWriteRepo) {
      const blobMap = new Map<string, { sha: string; content: string; sizeBytes: number; updatedAt: string }>();

      for (const file of Object.values(files)) {
        if (file && file.sha && typeof file.content === 'string') {
          blobMap.set(file.sha, {
            sha: file.sha,
            content: file.content,
            sizeBytes: file.sizeBytes || file.content.length,
            updatedAt: file.updatedAt || now
          });
        }
      }

      for (const commit of commits.slice(0, 30)) {
        if (commit.tree) {
          for (const file of Object.values(commit.tree)) {
            if (file && file.sha && typeof file.content === 'string' && !blobMap.has(file.sha)) {
              blobMap.set(file.sha, {
                sha: file.sha,
                content: file.content,
                sizeBytes: file.sizeBytes || file.content.length,
                updatedAt: file.updatedAt || commit.timestamp || now
              });
            }
          }
        }
      }

      for (const blob of blobMap.values()) {
        if (blob.sizeBytes <= 850000) {
          blobWrites.push(
            setDoc(doc(db, 'workspaces', workspace.id, 'blobs', blob.sha), {
              ...blob,
              ownerId: effectiveOwnerId
            })
          );
        }
      }

      // 3. Persist commit records with fileIndex metadata (omitting raw file content)
      for (const commit of commits.slice(0, 50)) {
        const fileIndex: Record<string, any> = {};
        if (commit.tree) {
          for (const [fPath, file] of Object.entries(commit.tree)) {
            fileIndex[fPath] = {
              path: file.path,
              name: file.name,
              type: file.type,
              ...(file.platform ? { platform: file.platform } : {}),
              sha: file.sha,
              sizeBytes: file.sizeBytes,
              updatedAt: file.updatedAt
            };
          }
        } else if (commit.fileIndex) {
          Object.assign(fileIndex, commit.fileIndex);
        }

        commitWrites.push(
          setDoc(doc(db, 'workspaces', workspace.id, 'commits', commit.id), {
            id: commit.id,
            parentCommitId: commit.parentCommitId ?? null,
            branch: commit.branch,
            author: commit.author,
            message: commit.message,
            timestamp: commit.timestamp,
            stats: commit.stats,
            fileIndex,
            ownerId: commit.author?.id || effectiveOwnerId
          })
        );
      }

      // 4. Persist branches (encode slashes in branch names for safe Firestore document IDs)
      for (const branch of branches) {
        const safeBranchId = encodeURIComponent(branch.name).replace(/%/g, '_');
        branchWrites.push(
          setDoc(doc(db, 'workspaces', workspace.id, 'branches', safeBranchId), {
            ...branch,
            ownerId: effectiveOwnerId
          })
        );
      }
    }

    // 5. Persist pull requests (any member can create open PRs; maintainers/owners can update/merge/close)
    let existingPrIds: Set<string> | null = null;
    if (!canMaintainRepo && pullRequests.length > 0) {
      try {
        const existingPrSnap = await getDocs(collection(db, 'workspaces', workspace.id, 'pull_requests'));
        existingPrIds = new Set(existingPrSnap.docs.map((d) => d.id));
      } catch {
        existingPrIds = null;
      }
    }

    const prWrites = pullRequests
      .filter((pr) => {
        if (canMaintainRepo) return true;
        if (pr.status !== 'open') return false;
        return existingPrIds ? !existingPrIds.has(pr.id) : pr.author?.id === userId;
      })
      .map((pr) =>
        setDoc(doc(db, 'workspaces', workspace.id, 'pull_requests', pr.id), {
          ...pr,
          ownerId: pr.author?.id || effectiveOwnerId
        })
      );

    await Promise.all([...blobWrites, ...commitWrites, ...branchWrites, ...prWrites]);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

/**
 * Hydrate full commit trees, branches, pull requests, and active file tree
 * from Firestore subcollections (falling back gracefully for legacy single-doc workspaces)
 */
export async function fetchRepositorySubcollections(
  workspace: ProjectWorkspace
): Promise<ProjectWorkspace> {
  try {
    const [blobsSnap, commitsSnap, branchesSnap, prsSnap] = await Promise.all([
      getDocs(collection(db, 'workspaces', workspace.id, 'blobs')),
      getDocs(query(collection(db, 'workspaces', workspace.id, 'commits'), orderBy('timestamp', 'desc'), limit(50))),
      getDocs(collection(db, 'workspaces', workspace.id, 'branches')),
      getDocs(collection(db, 'workspaces', workspace.id, 'pull_requests'))
    ]);

    // If subcollections are empty and workspace already carries legacy inline data, return as-is
    if (commitsSnap.empty && branchesSnap.empty && prsSnap.empty) {
      return workspace;
    }

    const blobsBySha = new Map<string, { content: string; sizeBytes: number; updatedAt: string }>();
    blobsSnap.forEach((bDoc) => {
      const data = bDoc.data() as any;
      blobsBySha.set(data.sha || bDoc.id, {
        content: data.content || '',
        sizeBytes: data.sizeBytes || 0,
        updatedAt: data.updatedAt || workspace.updatedAt
      });
    });

    const hydratedCommits = commitsSnap.docs.map((cDoc) => {
      const raw = cDoc.data() as any;
      const tree: Record<string, any> = {};
      const sourceIndex = raw.fileIndex || raw.tree || {};

      for (const [fPath, meta] of Object.entries<any>(sourceIndex)) {
        const blob = blobsBySha.get(meta.sha);
        tree[fPath] = {
          path: meta.path || fPath,
          name: meta.name || fPath.split('/').pop() || fPath,
          type: meta.type || 'doc',
          ...(meta.platform ? { platform: meta.platform } : {}),
          content: typeof meta.content === 'string' ? meta.content : (blob?.content ?? ''),
          sha: meta.sha,
          sizeBytes: meta.sizeBytes ?? blob?.sizeBytes ?? 0,
          updatedAt: meta.updatedAt || blob?.updatedAt || raw.timestamp
        };
      }

      return {
        id: raw.id || cDoc.id,
        parentCommitId: raw.parentCommitId ?? null,
        branch: raw.branch || 'main',
        author: raw.author,
        message: raw.message,
        timestamp: raw.timestamp,
        stats: raw.stats,
        fileIndex: raw.fileIndex,
        tree
      };
    });

    const hydratedBranches = branchesSnap.docs.map((bDoc) => bDoc.data() as any);
    const hydratedPrs = prsSnap.docs
      .map((pDoc) => pDoc.data() as any)
      .sort((a, b) => (b.number || 0) - (a.number || 0));

    // Resolve active branch HEAD tree
    const activeBranchName = workspace.currentBranch || workspace.defaultBranch || 'main';
    const activeBranch = hydratedBranches.find((b) => b.name === activeBranchName) || hydratedBranches[0];
    const headCommit =
      hydratedCommits.find((c) => c.id === activeBranch?.headCommitId) ||
      hydratedCommits.find((c) => c.id === workspace.currentHeadCommit) ||
      hydratedCommits[0];

    return {
      ...workspace,
      branches: hydratedBranches.length > 0 ? hydratedBranches : workspace.branches,
      commits: hydratedCommits.length > 0 ? hydratedCommits : workspace.commits,
      pullRequests: hydratedPrs.length > 0 ? hydratedPrs : workspace.pullRequests,
      files: headCommit?.tree || workspace.files || {}
    };
  } catch (err) {
    console.warn(`Non-blocking subcollection hydration notice for ${workspace.id}:`, err);
    return workspace;
  }
}

/**
 * Save or update code resource in Firestore
 */
export async function persistCodeResource(resource: CodeResource, userId: string) {
  const path = `code_resources/${resource.id}`;
  try {
    await setDoc(doc(db, 'code_resources', resource.id), {
      ...resource,
      ownerId: userId,
      updatedAt: new Date().toISOString()
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

/**
 * Delete code resource in Firestore
 */
export async function removeCodeResource(resourceId: string) {
  const path = `code_resources/${resourceId}`;
  try {
    await deleteDoc(doc(db, 'code_resources', resourceId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

/**
 * Save or update workflow in Firestore
 */
export async function persistWorkflow(workflow: N8nWorkflow, userId: string) {
  const path = `workflows/${workflow.id}`;
  const now = new Date().toISOString();
  try {
    const wfRef = doc(db, 'workflows', workflow.id);
    const existingSnap = await getDoc(wfRef);
    const existingData = existingSnap.exists() ? (existingSnap.data() as Record<string, any>) : null;

    // Preserve ownerId and obey firestore.rules client visibility guard:
    // clients can create as private or downgrade to private, while upgrading to public/unlisted goes via /api/workflows/share
    const safeOwnerId = existingData?.ownerId || workflow.ownerId || userId;
    const requestedVis = workflow.visibility;
    const safeVisibility: WorkspaceVisibility = existingData
      ? requestedVis === 'private'
        ? 'private'
        : ((existingData.visibility as WorkspaceVisibility) || (existingData.isPublic ? 'public' : 'private'))
      : 'private';

    const payload = stripUndefinedDeep({
      ...workflow,
      ownerId: safeOwnerId,
      visibility: safeVisibility,
      isPublic: safeVisibility === 'public',
      updatedAt: now
    });

    await setDoc(wfRef, payload);

    if (workflow.workspaceId && workflow.workspaceId !== 'default') {
      try {
        await setDoc(
          doc(db, 'workspaces', workflow.workspaceId, 'workflows', workflow.id),
          payload
        );
      } catch (wsErr) {
        console.warn('Non-blocking workspace workflow mirror notice:', wsErr);
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

/**
 * Save or update vault secret in user's isolated subcollection
 */
export async function persistVaultSecret(secret: VaultSecret, userId: string) {
  const path = `users/${userId}/vault_secrets/${secret.id}`;
  try {
    // Only store ciphertext metadata, never unencrypted plaintext
    const { decryptedValue, ...persistedData } = secret;
    await setDoc(doc(db, 'users', userId, 'vault_secrets', secret.id), {
      ...persistedData,
      ownerId: userId
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

/**
 * Delete vault secret in Firestore
 */
export async function removeVaultSecret(secretId: string, userId: string) {
  const path = `users/${userId}/vault_secrets/${secretId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'vault_secrets', secretId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

/**
 * Save or update vault validation metadata (canary & PBKDF2 parameters)
 */
export async function persistVaultMetadata(metadata: VaultMetadata, userId: string) {
  const path = `users/${userId}/vault_metadata/canary`;
  try {
    await setDoc(doc(db, 'users', userId, 'vault_metadata', 'canary'), {
      ...metadata,
      ownerId: userId,
      updatedAt: new Date().toISOString()
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

/**
 * Fetch vault validation metadata (canary & PBKDF2 parameters)
 */
export async function fetchVaultMetadata(userId: string): Promise<VaultMetadata | null> {
  const path = `users/${userId}/vault_metadata/canary`;
  try {
    const docSnap = await getDoc(doc(db, 'users', userId, 'vault_metadata', 'canary'));
    if (docSnap.exists()) {
      return docSnap.data() as VaultMetadata;
    }
    return null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
    return null;
  }
}

/**
 * Record a security audit event in Firestore (strictly sanitized - no secrets or passphrases)
 */
export async function persistVaultAuditLog(log: VaultAuditLog, userId: string) {
  const path = `users/${userId}/vault_audit_logs/${log.id}`;
  try {
    await setDoc(doc(db, 'users', userId, 'vault_audit_logs', log.id), {
      ...log,
      ownerId: userId
    });
  } catch (err) {
    console.error('Non-critical audit log save error:', err);
  }
}

/**
 * Save or update connected automation platform configuration (n8n, Make, Zapier)
 */
export async function persistConnectedPlatform(platform: ConnectedPlatform, userId: string) {
  const path = `users/${userId}/connected_platforms/${platform.id}`;
  try {
    await setDoc(doc(db, 'users', userId, 'connected_platforms', platform.id), {
      ...platform,
      ownerId: userId,
      updatedAt: new Date().toISOString()
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

/**
 * Remove connected platform from Firestore
 */
export async function removeConnectedPlatform(platformId: string, userId: string) {
  const path = `users/${userId}/connected_platforms/${platformId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'connected_platforms', platformId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

/**
 * Save or update generated workflow documentation
 */
export async function persistWorkflowDoc(docItem: WorkflowDocumentation, userId: string) {
  const path = `users/${userId}/workflow_docs/${docItem.id}`;
  try {
    await setDoc(doc(db, 'users', userId, 'workflow_docs', docItem.id), {
      ...docItem,
      ownerId: userId,
      updatedAt: new Date().toISOString()
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

/**
 * Remove workflow documentation
 */
export async function removeWorkflowDoc(docId: string, userId: string) {
  const path = `users/${userId}/workflow_docs/${docId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'workflow_docs', docId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

/**
 * Persist Autonomous AI Agent configuration to user-isolated Firestore subcollection
 * Sanitizes agent instructions to ensure no raw passwords or access keys are persisted
 */
export async function persistAiAgent(agent: AIAgent, userId: string) {
  const path = `users/${userId}/ai_agents/${agent.id}`;
  const now = new Date().toISOString();
  try {
    // Sanitization: Ensure instructions and prompts don't leak secrets
    const sanitizedPrompt = (agent.systemPrompt || '')
      .replace(/bearer\s+[a-zA-Z0-9_\-\.]+/gi, '[PROTECTED_TOKEN]')
      .replace(/sk-[a-zA-Z0-9]+/g, '[PROTECTED_API_KEY]');

    const sanitizedInstructions = (agent.instructions || []).map((ins) =>
      ins
        .replace(/bearer\s+[a-zA-Z0-9_\-\.]+/gi, '[PROTECTED_TOKEN]')
        .replace(/sk-[a-zA-Z0-9]+/g, '[PROTECTED_API_KEY]')
    );

    const payload = stripUndefinedDeep({
      ...agent,
      systemPrompt: sanitizedPrompt,
      instructions: sanitizedInstructions,
      ownerId: agent.ownerId || userId,
      updatedAt: now
    });

    await setDoc(doc(db, 'users', userId, 'ai_agents', agent.id), payload);

    if (agent.workspaceId && agent.workspaceId !== 'default') {
      try {
        await setDoc(
          doc(db, 'workspaces', agent.workspaceId, 'agents', agent.id),
          payload
        );
      } catch (wsErr) {
        console.warn('Non-blocking workspace agent mirror notice:', wsErr);
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

/**
 * Remove AI agent from Firestore
 */
export async function removeAiAgent(agentId: string, userId: string) {
  const path = `users/${userId}/ai_agents/${agentId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'ai_agents', agentId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

/**
 * Remove workflow from Firestore
 */
export async function removeWorkflow(workflowId: string, userId: string) {
  const path = `workflows/${workflowId}`;
  try {
    await deleteDoc(doc(db, 'workflows', workflowId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

/**
 * Persist DevMatrix AI multi-turn conversation
 */
export async function persistAiConversation(conv: AiConversation, userId: string) {
  const path = `users/${userId}/ai_conversations/${conv.id}`;
  try {
    await setDoc(doc(db, 'users', userId, 'ai_conversations', conv.id), {
      ...conv,
      ownerId: userId,
      updatedAt: new Date().toISOString()
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

/**
 * Remove AI conversation
 */
export async function removeAiConversation(conversationId: string, userId: string) {
  const path = `users/${userId}/ai_conversations/${conversationId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'ai_conversations', conversationId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

/**
 * Persist workflow execution run
 */
export async function persistExecutionRun(run: ExecutionRun, userId: string) {
  const path = `users/${userId}/execution_runs/${run.id}`;
  try {
    await setDoc(doc(db, 'users', userId, 'execution_runs', run.id), {
      ...run,
      ownerId: userId
    });
  } catch (err) {
    console.error('Non-critical execution run persistence warning:', err);
  }
}

/**
 * Persist a Knowledge Base document & bounded passages to user library
 * and optionally mirror to repository-linked workspace knowledge_docs subcollection
 */
export async function persistKnowledgeDoc(kbDoc: KnowledgeDocument, userId: string) {
  const now = new Date().toISOString();
  const safeId = kbDoc.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `users/${userId}/knowledge_docs/${safeId}`;

  const boundedPayload: Record<string, any> = {
    ...kbDoc,
    id: safeId,
    ownerId: kbDoc.ownerId || userId,
    authorId: kbDoc.authorId || userId,
    title: (kbDoc.title || 'Untitled Runbook').slice(0, 200),
    summary: (kbDoc.summary || '').slice(0, 600),
    markdownContent: (kbDoc.markdownContent || '').slice(0, 120000),
    tags: Array.isArray(kbDoc.tags) ? kbDoc.tags.slice(0, 15).map((t) => String(t).slice(0, 48)) : [],
    chunks: Array.isArray(kbDoc.chunks) ? kbDoc.chunks.slice(0, 40) : [],
    isPublic: Boolean(kbDoc.isPublic),
    createdAt: kbDoc.createdAt || now,
    updatedAt: now
  };

  if (boundedPayload.workspaceId) {
    boundedPayload.workspaceId = String(boundedPayload.workspaceId).slice(0, 128);
  } else {
    delete boundedPayload.workspaceId;
  }
  if (boundedPayload.workspaceName) {
    boundedPayload.workspaceName = String(boundedPayload.workspaceName).slice(0, 128);
  } else {
    delete boundedPayload.workspaceName;
  }

  try {
    await setDoc(doc(db, 'users', userId, 'knowledge_docs', safeId), boundedPayload);

    if (boundedPayload.scope === 'repository' && boundedPayload.workspaceId) {
      try {
        await setDoc(
          doc(db, 'workspaces', boundedPayload.workspaceId, 'knowledge_docs', safeId),
          boundedPayload
        );
      } catch (wsErr) {
        console.warn('Workspace knowledge mirror skipped (non-owner or offline):', wsErr);
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

/**
 * Delete a Knowledge Base document from user library (and workspace mirror if linked)
 */
export async function removeKnowledgeDoc(docId: string, userId: string, workspaceId?: string) {
  const safeId = docId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `users/${userId}/knowledge_docs/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'knowledge_docs', safeId));
    if (workspaceId) {
      try {
        await deleteDoc(doc(db, 'workspaces', workspaceId, 'knowledge_docs', safeId));
      } catch (wsErr) {
        console.warn('Workspace knowledge mirror cleanup notice:', wsErr);
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

/**
 * Fetch repository-linked shared knowledge documents from a workspace subcollection
 */
export async function fetchWorkspaceKnowledgeDocs(workspaceId: string): Promise<KnowledgeDocument[]> {
  const path = `workspaces/${workspaceId}/knowledge_docs`;
  try {
    const colRef = collection(db, 'workspaces', workspaceId, 'knowledge_docs');
    const uid = auth.currentUser?.uid;
    const queries = [getDocs(query(colRef, where('isPublic', '==', true)))];
    if (uid) {
      queries.push(getDocs(query(colRef, where('ownerId', '==', uid))));
    }
    const snaps = await Promise.all(queries);
    const byId = new Map<string, KnowledgeDocument>();
    snaps.forEach((snap) => {
      snap.docs.forEach((d) => {
        const data = d.data() as KnowledgeDocument;
        byId.set(data.id || d.id, data);
      });
    });
    return Array.from(byId.values());
  } catch (err) {
    console.warn(`Non-blocking workspace knowledge read warning for ${path}:`, err);
    return [];
  }
}

/**
 * Workspace Collaboration: Members & Invites
 */

export async function addMember(
  workspaceId: string,
  member: Omit<WorkspaceMemberRecord, 'addedAt' | 'role'> & { role: WorkspaceInviteRole; addedAt?: string }
): Promise<WorkspaceMemberRecord> {
  const path = `workspaces/${workspaceId}/members/${member.uid}`;
  const record: WorkspaceMemberRecord = {
    uid: member.uid.trim(),
    role: member.role,
    addedBy: member.addedBy,
    addedAt: member.addedAt || new Date().toISOString(),
    displayName: (member.displayName || member.email || member.uid).slice(0, 128),
    email: (member.email || '').trim().toLowerCase().slice(0, 255),
    ...(member.inviteId ? { inviteId: member.inviteId } : {})
  };
  try {
    await setDoc(doc(db, 'workspaces', workspaceId, 'members', record.uid), record);
    return record;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateMemberRole(
  workspaceId: string,
  uid: string,
  role: WorkspaceInviteRole
): Promise<void> {
  const path = `workspaces/${workspaceId}/members/${uid}`;
  try {
    await updateDoc(doc(db, 'workspaces', workspaceId, 'members', uid), { role });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function removeMember(workspaceId: string, uid: string): Promise<void> {
  const path = `workspaces/${workspaceId}/members/${uid}`;
  try {
    await deleteDoc(doc(db, 'workspaces', workspaceId, 'members', uid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function leaveWorkspace(workspaceId: string, uid: string): Promise<void> {
  const path = `workspaces/${workspaceId}/members/${uid}`;
  try {
    await deleteDoc(doc(db, 'workspaces', workspaceId, 'members', uid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function listMembers(
  workspaceId: string,
  fallbackOwner?: { ownerId?: string; ownerName?: string; createdAt?: string }
): Promise<WorkspaceMemberRecord[]> {
  const path = `workspaces/${workspaceId}/members`;
  try {
    const snap = await getDocs(collection(db, 'workspaces', workspaceId, 'members'));
    const members = snap.docs.map((d) => d.data() as WorkspaceMemberRecord);

    // Treat workspace owner as an implicit owner member if no member doc exists yet
    if (fallbackOwner?.ownerId && !members.some((m) => m.uid === fallbackOwner.ownerId)) {
      members.unshift({
        uid: fallbackOwner.ownerId,
        role: 'owner',
        addedBy: fallbackOwner.ownerId,
        addedAt: fallbackOwner.createdAt || new Date().toISOString(),
        displayName: fallbackOwner.ownerName || 'Repository Owner',
        email: ''
      });
    }
    return members;
  } catch (err) {
    console.warn(`Non-blocking member list read warning for ${path}:`, err);
    if (fallbackOwner?.ownerId) {
      return [
        {
          uid: fallbackOwner.ownerId,
          role: 'owner',
          addedBy: fallbackOwner.ownerId,
          addedAt: fallbackOwner.createdAt || new Date().toISOString(),
          displayName: fallbackOwner.ownerName || 'Repository Owner',
          email: ''
        }
      ];
    }
    return [];
  }
}

const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export async function createInvite(
  workspaceId: string,
  params: {
    email: string;
    role: WorkspaceInviteRole;
    invitedBy: string;
    workspaceName?: string;
  }
): Promise<WorkspaceInvite> {
  const inviteId = `inv_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const path = `workspaces/${workspaceId}/invites/${inviteId}`;
  const nowMs = Date.now();
  const createdAt = new Date(nowMs).toISOString();
  const expiresAt = new Date(nowMs + INVITE_TTL_MS).toISOString();
  const normalizedEmail = params.email.trim().toLowerCase().slice(0, 255);

  const inviteDoc: WorkspaceInvite = {
    id: inviteId,
    email: normalizedEmail,
    role: params.role,
    invitedBy: params.invitedBy,
    status: 'pending',
    createdAt,
    expiresAt,
    workspaceId,
    ...(params.workspaceName ? { workspaceName: params.workspaceName.slice(0, 128) } : {})
  };

  try {
    await setDoc(doc(db, 'workspaces', workspaceId, 'invites', inviteId), inviteDoc);
    return inviteDoc;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function listInvites(workspaceId: string): Promise<WorkspaceInvite[]> {
  const path = `workspaces/${workspaceId}/invites`;
  try {
    const snap = await getDocs(collection(db, 'workspaces', workspaceId, 'invites'));
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<WorkspaceInvite, 'id'>) }))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch (err) {
    console.warn(`Non-blocking invite list warning for ${path}:`, err);
    return [];
  }
}

export async function revokeInvite(workspaceId: string, inviteId: string): Promise<void> {
  const path = `workspaces/${workspaceId}/invites/${inviteId}`;
  try {
    await updateDoc(doc(db, 'workspaces', workspaceId, 'invites', inviteId), {
      status: 'revoked'
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function acceptInvite(
  workspaceId: string,
  inviteId: string,
  user: { uid: string; displayName: string; email: string }
): Promise<WorkspaceMemberRecord> {
  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) {
    throw new Error('Authentication required to accept workspace invitation.');
  }

  const res = await fetch('/api/invites/accept', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`
    },
    body: JSON.stringify({
      workspaceId,
      inviteId,
      displayName: user.displayName
    })
  });

  const data = await res.json();
  if (!res.ok || !data?.ok || !data?.member) {
    throw new Error(data?.error || `Failed to accept invitation (HTTP ${res.status}).`);
  }

  return data.member as WorkspaceMemberRecord;
}

export async function fetchMemberWorkspaces(uid: string): Promise<ProjectWorkspace[]> {
  try {
    const memSnap = await getDocs(query(collectionGroup(db, 'members'), where('uid', '==', uid)));
    const workspaceIds = Array.from(
      new Set(
        memSnap.docs
          .map((d) => d.ref.parent.parent?.id)
          .filter((id): id is string => Boolean(id))
      )
    );

    const fetched = await Promise.all(
      workspaceIds.map(async (wsId) => {
        try {
          const wsDoc = await getDoc(doc(db, 'workspaces', wsId));
          if (!wsDoc.exists()) return null;
          const wsData = wsDoc.data() as ProjectWorkspace;
          return await fetchRepositorySubcollections(wsData);
        } catch {
          return null;
        }
      })
    );

    return fetched.filter((ws): ws is ProjectWorkspace => Boolean(ws));
  } catch (err) {
    console.warn('Non-blocking member workspace fetch warning:', err);
    return [];
  }
}

export async function listPendingInvitesForEmail(email: string): Promise<WorkspaceInvite[]> {
  if (!email) return [];
  try {
    const idToken = await auth.currentUser?.getIdToken();
    if (!idToken) return [];

    const res = await fetch('/api/invites/pending', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${idToken}`
      }
    });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data?.invites) ? (data.invites as WorkspaceInvite[]) : [];
  } catch (err) {
    console.warn('Non-blocking pending invites query warning:', err);
    return [];
  }
}

/**
 * Multi-Platform Hub: Sharing, Public Access, Real-Time Presence & Project Activity Feed
 */

export async function shareWorkflowWithScan(
  workflow: N8nWorkflow,
  visibility: WorkspaceVisibility,
  autoRedact = false
): Promise<{
  ok: boolean;
  workflow?: N8nWorkflow;
  findings?: Array<{ path: string; type: string; severity: 'high' | 'medium'; preview: string }>;
  error?: string;
}> {
  try {
    const idToken = await auth.currentUser?.getIdToken();
    if (!idToken) {
      return { ok: false, error: 'Please sign in to create a public or unlisted link.' };
    }

    const res = await fetch('/api/workflows/share', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`
      },
      body: JSON.stringify({ workflow, visibility, autoRedact })
    });

    const data = await res.json();
    if (!res.ok || !data?.ok) {
      return {
        ok: false,
        findings: Array.isArray(data?.findings) ? data.findings : [],
        error: data?.error || `Could not update sharing settings (HTTP ${res.status}).`
      };
    }

    return {
      ok: true,
      workflow: data.workflow as N8nWorkflow,
      findings: Array.isArray(data?.findings) ? data.findings : []
    };
  } catch (err: any) {
    console.error('shareWorkflowWithScan error:', err);
    return {
      ok: false,
      error: 'Could not connect to the sharing service. Please check your connection and try again.'
    };
  }
}

export async function fetchPublicWorkflow(workflowId: string): Promise<N8nWorkflow | null> {
  if (!workflowId) return null;
  try {
    const snap = await getDoc(doc(db, 'workflows', workflowId));
    if (snap.exists()) {
      const data = snap.data() as N8nWorkflow;
      if (data.visibility === 'public' || data.visibility === 'unlisted' || data.isPublic) {
        return data;
      }
    }
  } catch {
    // Non-blocking fallback when offline or restricted
  }
  return null;
}

export async function fetchPublicWorkspace(
  workspaceId: string
): Promise<{ workspace: ProjectWorkspace; workflows: N8nWorkflow[] } | null> {
  if (!workspaceId) return null;
  try {
    const snap = await getDoc(doc(db, 'workspaces', workspaceId));
    if (snap.exists()) {
      const ws = snap.data() as ProjectWorkspace;
      if (ws.visibility === 'public' || ws.visibility === 'unlisted' || ws.isPublic) {
        const hydrated = await fetchRepositorySubcollections(ws);
        const sanitizedMembers = Array.isArray(hydrated.members)
          ? hydrated.members.map((m) => ({ ...m, email: '' }))
          : [];
        return {
          workspace: { ...hydrated, members: sanitizedMembers },
          workflows: []
        };
      }
    }
  } catch {
    // Non-blocking fallback when offline or restricted
  }
  return null;
}

export async function fetchPublicExploreItems(): Promise<{
  workflows: N8nWorkflow[];
  workspaces: ProjectWorkspace[];
}> {
  try {
    const [wfSnap, wsSnap] = await Promise.all([
      getDocs(query(collection(db, 'workflows'), where('visibility', '==', 'public'), limit(25))),
      getDocs(query(collection(db, 'workspaces'), where('visibility', '==', 'public'), limit(20)))
    ]);

    const workflows = wfSnap.docs.map((d) => d.data() as N8nWorkflow);
    const workspaces = wsSnap.docs.map((d) => {
      const raw = d.data() as ProjectWorkspace;
      return {
        ...raw,
        id: raw.id || d.id,
        members: Array.isArray(raw.members)
          ? raw.members.map((m) => ({ ...m, email: '' }))
          : []
      };
    });

    return { workflows, workspaces };
  } catch {
    return { workflows: [], workspaces: [] };
  }
}

export async function upsertWorkspacePresence(
  workspaceId: string,
  presence: WorkspacePresence
): Promise<void> {
  if (!workspaceId || !presence?.uid) return;
  try {
    const payload = stripUndefinedDeep({
      uid: presence.uid,
      displayName: (presence.displayName || 'Collaborator').slice(0, 100),
      avatar: presence.avatar,
      workflowId: presence.workflowId,
      workflowName: presence.workflowName,
      mode: presence.mode === 'editing' ? 'editing' : 'viewing',
      lastActiveAt: presence.lastActiveAt || new Date().toISOString()
    });
    await setDoc(doc(db, 'workspaces', workspaceId, 'presence', presence.uid), payload);
  } catch {
    // Non-blocking presence update (ignored for non-members or offline mode)
  }
}

export async function removeWorkspacePresence(workspaceId: string, uid: string): Promise<void> {
  if (!workspaceId || !uid) return;
  try {
    await deleteDoc(doc(db, 'workspaces', workspaceId, 'presence', uid));
  } catch {
    // Non-blocking cleanup
  }
}

export function subscribeWorkspacePresence(
  workspaceId: string,
  onUpdate: (list: WorkspacePresence[]) => void
): () => void {
  if (!workspaceId) return () => {};
  const colRef = collection(db, 'workspaces', workspaceId, 'presence');
  return onSnapshot(
    colRef,
    (snap) => {
      const fiveMinsAgo = Date.now() - 5 * 60 * 1000;
      const items = snap.docs
        .map((d) => d.data() as WorkspacePresence)
        .filter((p) => {
          const ts = new Date(p.lastActiveAt).getTime();
          return !Number.isNaN(ts) && ts >= fiveMinsAgo;
        });
      onUpdate(items);
    },
    () => {
      // Non-blocking listener skip when user isn't a workspace member yet
      onUpdate([]);
    }
  );
}

export async function logWorkspaceActivity(
  workspaceId: string,
  item: Omit<WorkspaceActivityItem, 'id' | 'workspaceId' | 'timestamp'>
): Promise<WorkspaceActivityItem> {
  const id = `act_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const entry: WorkspaceActivityItem = stripUndefinedDeep({
    id,
    workspaceId,
    actorId: item.actorId,
    actorName: (item.actorName || 'Team Member').slice(0, 120),
    actorAvatar: item.actorAvatar,
    action: item.action,
    targetName: (item.targetName || 'Workspace').slice(0, 200),
    details: item.details ? item.details.slice(0, 400) : undefined,
    timestamp: new Date().toISOString()
  });

  try {
    await setDoc(doc(db, 'workspaces', workspaceId, 'activity', id), entry);
  } catch {
    // Non-blocking activity log
  }
  return entry;
}

export function subscribeWorkspaceActivity(
  workspaceId: string,
  onUpdate: (items: WorkspaceActivityItem[]) => void
): () => void {
  if (!workspaceId) return () => {};
  const q = query(
    collection(db, 'workspaces', workspaceId, 'activity'),
    orderBy('timestamp', 'desc'),
    limit(40)
  );
  return onSnapshot(
    q,
    (snap) => {
      onUpdate(snap.docs.map((d) => d.data() as WorkspaceActivityItem));
    },
    () => {
      onUpdate([]);
    }
  );
}

export function subscribeWorkspaceWorkflows(
  workspaceId: string,
  onUpdate: (wfs: N8nWorkflow[]) => void
): () => void {
  if (!workspaceId) return () => {};
  const colRef = collection(db, 'workspaces', workspaceId, 'workflows');
  return onSnapshot(
    colRef,
    (snap) => {
      onUpdate(snap.docs.map((d) => d.data() as N8nWorkflow));
    },
    () => {
      // Non-blocking skip
    }
  );
}

export function subscribeWorkspaceAgents(
  workspaceId: string,
  onUpdate: (agents: AIAgent[]) => void
): () => void {
  if (!workspaceId) return () => {};
  const colRef = collection(db, 'workspaces', workspaceId, 'agents');
  return onSnapshot(
    colRef,
    (snap) => {
      onUpdate(snap.docs.map((d) => d.data() as AIAgent));
    },
    () => {
      // Non-blocking skip
    }
  );
}

export function subscribeSharedWorkspaceDoc(
  workspaceId: string,
  onUpdate: (ws: ProjectWorkspace) => void
): () => void {
  if (!workspaceId) return () => {};
  return onSnapshot(
    doc(db, 'workspaces', workspaceId),
    async (snap) => {
      if (!snap.exists()) return;
      const baseWs = { ...(snap.data() as ProjectWorkspace), id: snap.id };
      const hydrated = await fetchRepositorySubcollections(baseWs);
      onUpdate(hydrated);
    },
    () => {
      // Non-blocking skip
    }
  );
}





