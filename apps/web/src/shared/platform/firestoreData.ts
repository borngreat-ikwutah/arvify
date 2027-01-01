/**
 * Local data layer (formerly Firestore-backed).
 * One JSON document in localStorage maps path -> record; every exported
 * function keeps its previous name, signature, and return shape.
 */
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
import { apiFetch } from './apiClient';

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

function cloneValue<T>(val: T): T {
  if (val === undefined || val === null || typeof val !== 'object') return val;
  try {
    return structuredClone(val);
  } catch {
    return JSON.parse(JSON.stringify(val)) as T;
  }
}

// --- Local store -------------------------------------------------------

const STORE_KEY = 'arvify-local-store:v1';
type StoreRecord = Record<string, any>;

let cache: StoreRecord | null = null;
let storageListenerRegistered = false;
const listeners = new Set<{ prefix: string; isDoc: boolean; cb: () => void }>();

function storageAvailable(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

function ensureCache(): StoreRecord {
  if (cache) return cache;
  cache = {};
  if (storageAvailable()) {
    try {
      const raw = window.localStorage.getItem(STORE_KEY);
      if (raw) cache = JSON.parse(raw) as StoreRecord;
    } catch {
      cache = {};
    }
    if (!storageListenerRegistered) {
      storageListenerRegistered = true;
      window.addEventListener('storage', (event) => {
        if (event.key !== STORE_KEY) return;
        try {
          cache = event.newValue ? (JSON.parse(event.newValue) as StoreRecord) : {};
        } catch {
          cache = {};
        }
        for (const entry of Array.from(listeners)) entry.cb();
      });
    }
  }
  return cache;
}

function persistCache() {
  if (!storageAvailable() || !cache) return;
  try {
    window.localStorage.setItem(STORE_KEY, JSON.stringify(cache));
  } catch (err) {
    console.warn('Local store persist warning:', err);
  }
}

function notifyListeners(changedPath: string) {
  for (const entry of Array.from(listeners)) {
    const hit = entry.isDoc
      ? changedPath === entry.prefix || changedPath.startsWith(`${entry.prefix}/`)
      : changedPath.startsWith(entry.prefix);
    if (hit) entry.cb();
  }
}

function getLocalDoc<T>(path: string): T | undefined {
  const store = ensureCache();
  return path in store ? (cloneValue(store[path]) as T) : undefined;
}

function setLocalDoc(path: string, value: unknown) {
  const store = ensureCache();
  store[path] = cloneValue(stripUndefinedDeep(value));
  persistCache();
  notifyListeners(path);
}

function deleteLocalDoc(path: string) {
  const store = ensureCache();
  if (!(path in store)) return;
  delete store[path];
  persistCache();
  notifyListeners(path);
}

function patchLocalDoc(path: string, patch: Record<string, any>) {
  const existing = getLocalDoc<Record<string, any>>(path);
  if (!existing) return;
  setLocalDoc(path, { ...existing, ...patch });
}

function listEntries(prefix: string): Array<{ path: string; value: any }> {
  const store = ensureCache();
  const p = prefix.endsWith('/') ? prefix : `${prefix}/`;
  return Object.entries(store)
    .filter(([path]) => path.startsWith(p) && !path.slice(p.length).includes('/'))
    .map(([path, value]) => ({ path, value: cloneValue(value) }));
}

function listCollection<T>(prefix: string): T[] {
  return listEntries(prefix).map((e) => e.value as T);
}

function scanEntries(): Array<{ path: string; value: any }> {
  const store = ensureCache();
  return Object.entries(store).map(([path, value]) => ({ path, value: cloneValue(value) }));
}

function subscribeLocal(prefix: string, isDoc: boolean, cb: () => void): () => void {
  ensureCache();
  const entry = {
    prefix: isDoc || prefix.endsWith('/') ? prefix : `${prefix}/`,
    isDoc,
    cb
  };
  listeners.add(entry);
  queueMicrotask(cb);
  return () => {
    listeners.delete(entry);
  };
}

// --- API transport (PR3: workspaces/workflows on D1) ---------------------
// The five functions below try the api first and mirror the returned
// record into the local cache. On any api failure the original local
// behavior runs unchanged from cache; nothing here throws beyond what
// the original local code threw (these functions only ever warned).

async function apiRequest(path: string, init: RequestInit): Promise<{ status: number; data: any }> {
  const res = await apiFetch(path, init);
  const data = await res.json().catch(() => null);
  return { status: res.status, data };
}

function mergeApiWorkspaceOver(
  base: ProjectWorkspace,
  apiWorkspace: Record<string, any>
): ProjectWorkspace {
  const merged: Record<string, any> = stripUndefinedDeep({ ...base, ...apiWorkspace });
  merged.isPublic = apiWorkspace.visibility === 'public';
  if (merged.currentHeadCommit == null && base.currentHeadCommit) {
    merged.currentHeadCommit = base.currentHeadCommit;
  }
  return merged as ProjectWorkspace;
}

// --- Workspaces ---------------------------------------------------------

export async function bootstrapInitialUserData(_user: UserProfile) {
  return;
}

export async function persistWorkspace(workspace: ProjectWorkspace, userId: string) {
  const now = new Date().toISOString();
  try {
    const existing = getLocalDoc<ProjectWorkspace>(`workspaces/${workspace.id}`);
    const effectiveOwnerId = existing?.ownerId || workspace.ownerId || userId;

    let callerRole: WorkspaceCollabRole | null = effectiveOwnerId === userId ? 'owner' : null;
    if (!callerRole && existing) {
      const member = getLocalDoc<WorkspaceMemberRecord>(
        `workspaces/${workspace.id}/members/${userId}`
      );
      if (member) callerRole = member.role || 'read';
    }

    const visibility: WorkspaceVisibility =
      workspace.visibility || (workspace.isPublic ? 'public' : 'private');
    const license = (workspace.license || 'MIT').slice(0, 64);
    const readme = (workspace.readme || '').slice(0, 32000);

    // Local action, exactly as before; applied only if the api call fails.
    let localPayload: ProjectWorkspace | null = null;
    let localPatch: Record<string, any> | null = null;
    if (!existing) {
      localPayload = {
        ...workspace,
        visibility: 'private',
        isPublic: false,
        license,
        ownerId: effectiveOwnerId,
        readme,
        updatedAt: now
      };
    } else if (callerRole === 'owner' || callerRole === 'maintainer') {
      localPayload = {
        ...workspace,
        visibility,
        isPublic: visibility === 'public',
        license,
        ownerId: effectiveOwnerId,
        readme,
        updatedAt: now
      };
    } else if (callerRole === 'write') {
      const patch: Record<string, any> = { updatedAt: now };
      if (workspace.currentHeadCommit !== undefined) patch.currentHeadCommit = workspace.currentHeadCommit;
      if (workspace.currentBranch !== undefined) patch.currentBranch = workspace.currentBranch;
      if (workspace.defaultBranch !== undefined) patch.defaultBranch = workspace.defaultBranch;
      if (workspace.workflowIds !== undefined) patch.workflowIds = workspace.workflowIds;
      if (workspace.agentIds !== undefined) patch.agentIds = workspace.agentIds;
      if (workspace.snippetIds !== undefined) patch.snippetIds = workspace.snippetIds;
      if (workspace.readme !== undefined) patch.readme = readme;
      localPatch = patch;
    }
    // No role: localPayload/localPatch stay null (original no-write path).

    let mirrored = false;
    try {
      const canSetVisibility = !existing || callerRole === 'owner' || callerRole === 'maintainer';
      const body: Record<string, any> = {
        id: workspace.id,
        name: workspace.name,
        description: workspace.description,
        license,
        readme,
        defaultBranch: workspace.defaultBranch,
        currentBranch: workspace.currentBranch,
        currentHeadCommit: workspace.currentHeadCommit,
        workflowIds: workspace.workflowIds,
        agentIds: workspace.agentIds,
        snippetIds: workspace.snippetIds
      };
      if (canSetVisibility) body.visibility = existing ? visibility : 'private';
      let res = await apiRequest('/api/workspaces', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      if (res.status === 409) {
        res = await apiRequest(`/api/workspaces/${encodeURIComponent(workspace.id)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body)
        });
      }
      if ((res.status === 200 || res.status === 201) && res.data?.workspace) {
        const base = localPayload ?? existing ?? workspace;
        setLocalDoc(`workspaces/${workspace.id}`, mergeApiWorkspaceOver(base, res.data.workspace));
        mirrored = true;
      } else {
        console.warn('persistWorkspace api warning:', res.status, res.data?.error);
      }
    } catch (err) {
      console.warn('persistWorkspace api warning:', err);
    }

    if (!mirrored) {
      if (localPayload) {
        setLocalDoc(`workspaces/${workspace.id}`, localPayload);
      } else if (localPatch) {
        patchLocalDoc(`workspaces/${workspace.id}`, localPatch);
      }
    }
  } catch (err) {
    console.warn('persistWorkspace warning:', err);
  }
}

export async function fetchRepositorySubcollections(
  workspace: ProjectWorkspace
): Promise<ProjectWorkspace> {
  const stored = getLocalDoc<ProjectWorkspace>(`workspaces/${workspace.id}`);
  try {
    const res = await apiRequest(`/api/workspaces/${encodeURIComponent(workspace.id)}`, { method: 'GET' });
    if (res.status === 200 && res.data?.workspace) {
      const merged = mergeApiWorkspaceOver(stored ?? workspace, res.data.workspace);
      setLocalDoc(`workspaces/${workspace.id}`, merged);
      return workspace.updatedAt && merged.updatedAt && workspace.updatedAt > merged.updatedAt
        ? cloneValue(workspace)
        : merged;
    }
    console.warn('fetchRepositorySubcollections api warning:', res.status, res.data?.error);
  } catch (err) {
    console.warn('fetchRepositorySubcollections api warning:', err);
  }
  if (!stored) return cloneValue(workspace);
  // Prefer whichever copy is newer; the full object is stored whole, so
  // there is no subcollection hydration to do.
  return stored.updatedAt && workspace.updatedAt && workspace.updatedAt > stored.updatedAt
    ? cloneValue(workspace)
    : stored;
}

// --- Code resources -----------------------------------------------------

export async function persistCodeResource(resource: CodeResource, userId: string) {
  try {
    setLocalDoc(`code_resources/${resource.id}`, {
      ...resource,
      ownerId: userId,
      updatedAt: new Date().toISOString()
    });
  } catch (err) {
    console.warn('persistCodeResource warning:', err);
  }
}

export async function removeCodeResource(resourceId: string) {
  try {
    deleteLocalDoc(`code_resources/${resourceId}`);
  } catch (err) {
    console.warn('removeCodeResource warning:', err);
  }
}

// --- Workflows ----------------------------------------------------------

export async function persistWorkflow(workflow: N8nWorkflow, userId: string) {
  const now = new Date().toISOString();
  try {
    const existing = getLocalDoc<N8nWorkflow>(`workflows/${workflow.id}`);

    const safeOwnerId = existing?.ownerId || workflow.ownerId || userId;
    const requestedVis = workflow.visibility;
    const safeVisibility: WorkspaceVisibility = existing
      ? requestedVis === 'private'
        ? 'private'
        : existing.visibility || (existing.isPublic ? 'public' : 'private')
      : 'private';

    const payload = stripUndefinedDeep({
      ...workflow,
      ownerId: safeOwnerId,
      visibility: safeVisibility,
      isPublic: safeVisibility === 'public',
      updatedAt: now
    });

    let mirrored = false;
    try {
      const categories = ['notifications', 'lead_capture', 'customer_support', 'content', 'email', 'other'];
      const body = {
        id: workflow.id,
        title: workflow.name,
        name: workflow.name,
        description: workflow.description,
        category: categories.includes(String(workflow.category ?? '')) ? workflow.category : 'other',
        tags: workflow.tags,
        visibility: 'private',
        workspaceId: workflow.workspaceId,
        steps: (workflow.nodes ?? []).map((node, i) => ({
          appId: node.appId || node.type || 'app',
          actionId: node.actionId || node.id || 'action',
          connectionId: node.connectionId ?? null,
          config: node.config ?? node.parameters ?? {},
          position: i
        }))
      };
      let res = await apiRequest('/api/workflows', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      if (res.status === 409) {
        res = await apiRequest(`/api/workflows/${encodeURIComponent(workflow.id)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body)
        });
      }
      if ((res.status === 200 || res.status === 201) && res.data?.workflow) {
        // Local nodes stay authoritative (they carry canvas extras the
        // api does not store); the api record wins on owner/timestamps.
        const merged = stripUndefinedDeep({
          ...payload,
          ownerId: res.data.workflow.ownerId ?? payload.ownerId,
          updatedAt: res.data.workflow.updatedAt ?? payload.updatedAt
        });
        setLocalDoc(`workflows/${workflow.id}`, merged);
        if (workflow.workspaceId && workflow.workspaceId !== 'default') {
          setLocalDoc(`workspaces/${workflow.workspaceId}/workflows/${workflow.id}`, merged);
        }
        mirrored = true;
      } else {
        console.warn('persistWorkflow api warning:', res.status, res.data?.error);
      }
    } catch (err) {
      console.warn('persistWorkflow api warning:', err);
    }

    if (!mirrored) {
      setLocalDoc(`workflows/${workflow.id}`, payload);

      if (workflow.workspaceId && workflow.workspaceId !== 'default') {
        setLocalDoc(`workspaces/${workflow.workspaceId}/workflows/${workflow.id}`, payload);
      }
    }
  } catch (err) {
    console.warn('persistWorkflow warning:', err);
  }
}

export async function removeWorkflow(workflowId: string, userId: string) {
  void userId;
  try {
    try {
      const res = await apiRequest(`/api/workflows/${encodeURIComponent(workflowId)}`, { method: 'DELETE' });
      if (res.status !== 200 && res.status !== 404) {
        console.warn('removeWorkflow api warning:', res.status, res.data?.error);
      }
    } catch (err) {
      console.warn('removeWorkflow api warning:', err);
    }
    deleteLocalDoc(`workflows/${workflowId}`);
  } catch (err) {
    console.warn('removeWorkflow warning:', err);
  }
}

// --- Vault --------------------------------------------------------------

export async function persistVaultSecret(secret: VaultSecret, userId: string) {
  try {
    const { decryptedValue, ...persistedData } = secret;
    void decryptedValue;
    setLocalDoc(`users/${userId}/vault_secrets/${secret.id}`, {
      ...persistedData,
      ownerId: userId
    });
  } catch (err) {
    console.warn('persistVaultSecret warning:', err);
  }
}

export async function removeVaultSecret(secretId: string, userId: string) {
  try {
    deleteLocalDoc(`users/${userId}/vault_secrets/${secretId}`);
  } catch (err) {
    console.warn('removeVaultSecret warning:', err);
  }
}

export async function persistVaultMetadata(metadata: VaultMetadata, userId: string) {
  try {
    setLocalDoc(`users/${userId}/vault_metadata/canary`, {
      ...metadata,
      ownerId: userId,
      updatedAt: new Date().toISOString()
    });
  } catch (err) {
    console.warn('persistVaultMetadata warning:', err);
  }
}

export async function fetchVaultMetadata(userId: string): Promise<VaultMetadata | null> {
  try {
    return getLocalDoc<VaultMetadata>(`users/${userId}/vault_metadata/canary`) ?? null;
  } catch {
    return null;
  }
}

export async function persistVaultAuditLog(log: VaultAuditLog, userId: string) {
  try {
    setLocalDoc(`users/${userId}/vault_audit_logs/${log.id}`, {
      ...log,
      ownerId: userId
    });
  } catch (err) {
    console.error('Non-critical audit log save error:', err);
  }
}

// --- Connected platforms & workflow docs --------------------------------

export async function persistConnectedPlatform(platform: ConnectedPlatform, userId: string) {
  try {
    setLocalDoc(`users/${userId}/connected_platforms/${platform.id}`, {
      ...platform,
      ownerId: userId,
      updatedAt: new Date().toISOString()
    });
  } catch (err) {
    console.warn('persistConnectedPlatform warning:', err);
  }
}

export async function removeConnectedPlatform(platformId: string, userId: string) {
  try {
    deleteLocalDoc(`users/${userId}/connected_platforms/${platformId}`);
  } catch (err) {
    console.warn('removeConnectedPlatform warning:', err);
  }
}

export async function persistWorkflowDoc(docItem: WorkflowDocumentation, userId: string) {
  try {
    setLocalDoc(`users/${userId}/workflow_docs/${docItem.id}`, {
      ...docItem,
      ownerId: userId,
      updatedAt: new Date().toISOString()
    });
  } catch (err) {
    console.warn('persistWorkflowDoc warning:', err);
  }
}

export async function removeWorkflowDoc(docId: string, userId: string) {
  try {
    deleteLocalDoc(`users/${userId}/workflow_docs/${docId}`);
  } catch (err) {
    console.warn('removeWorkflowDoc warning:', err);
  }
}

// --- AI agents & conversations ------------------------------------------

export async function persistAiAgent(agent: AIAgent, userId: string) {
  const now = new Date().toISOString();
  try {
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

    setLocalDoc(`users/${userId}/ai_agents/${agent.id}`, payload);

    if (agent.workspaceId && agent.workspaceId !== 'default') {
      setLocalDoc(`workspaces/${agent.workspaceId}/agents/${agent.id}`, payload);
    }
  } catch (err) {
    console.warn('persistAiAgent warning:', err);
  }
}

export async function removeAiAgent(agentId: string, userId: string) {
  try {
    deleteLocalDoc(`users/${userId}/ai_agents/${agentId}`);
  } catch (err) {
    console.warn('removeAiAgent warning:', err);
  }
}

export async function persistAiConversation(conv: AiConversation, userId: string) {
  try {
    setLocalDoc(`users/${userId}/ai_conversations/${conv.id}`, {
      ...conv,
      ownerId: userId,
      updatedAt: new Date().toISOString()
    });
  } catch (err) {
    console.warn('persistAiConversation warning:', err);
  }
}

export async function removeAiConversation(conversationId: string, userId: string) {
  try {
    deleteLocalDoc(`users/${userId}/ai_conversations/${conversationId}`);
  } catch (err) {
    console.warn('removeAiConversation warning:', err);
  }
}

export async function persistExecutionRun(run: ExecutionRun, userId: string) {
  try {
    setLocalDoc(`users/${userId}/execution_runs/${run.id}`, {
      ...run,
      ownerId: userId
    });
  } catch (err) {
    console.error('Non-critical execution run persistence warning:', err);
  }
}

// --- Knowledge docs -----------------------------------------------------

export async function persistKnowledgeDoc(kbDoc: KnowledgeDocument, userId: string) {
  const now = new Date().toISOString();
  const safeId = kbDoc.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);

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
    setLocalDoc(`users/${userId}/knowledge_docs/${safeId}`, boundedPayload);

    if (boundedPayload.scope === 'repository' && boundedPayload.workspaceId) {
      setLocalDoc(
        `workspaces/${boundedPayload.workspaceId}/knowledge_docs/${safeId}`,
        boundedPayload
      );
    }
  } catch (err) {
    console.warn('persistKnowledgeDoc warning:', err);
  }
}

export async function removeKnowledgeDoc(docId: string, userId: string, workspaceId?: string) {
  const safeId = docId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  try {
    deleteLocalDoc(`users/${userId}/knowledge_docs/${safeId}`);
    if (workspaceId) {
      deleteLocalDoc(`workspaces/${workspaceId}/knowledge_docs/${safeId}`);
    }
  } catch (err) {
    console.warn('removeKnowledgeDoc warning:', err);
  }
}

export async function fetchWorkspaceKnowledgeDocs(workspaceId: string): Promise<KnowledgeDocument[]> {
  try {
    // Local store: the workspace mirror only holds docs persisted locally,
    // so return them all (no auth uid to filter owner/public against).
    return listCollection<KnowledgeDocument>(`workspaces/${workspaceId}/knowledge_docs`);
  } catch (err) {
    console.warn(`Non-blocking workspace knowledge read warning for workspaces/${workspaceId}/knowledge_docs:`, err);
    return [];
  }
}

// --- Members & invites ----------------------------------------------------

export async function addMember(
  workspaceId: string,
  member: Omit<WorkspaceMemberRecord, 'addedAt' | 'role'> & { role: WorkspaceInviteRole; addedAt?: string }
): Promise<WorkspaceMemberRecord> {
  const record: WorkspaceMemberRecord = {
    uid: member.uid.trim(),
    role: member.role,
    addedBy: member.addedBy,
    addedAt: member.addedAt || new Date().toISOString(),
    displayName: (member.displayName || member.email || member.uid).slice(0, 128),
    email: (member.email || '').trim().toLowerCase().slice(0, 255),
    ...(member.inviteId ? { inviteId: member.inviteId } : {})
  };
  setLocalDoc(`workspaces/${workspaceId}/members/${record.uid}`, record);
  return cloneValue(record);
}

export async function updateMemberRole(
  workspaceId: string,
  uid: string,
  role: WorkspaceInviteRole
): Promise<void> {
  patchLocalDoc(`workspaces/${workspaceId}/members/${uid}`, { role });
}

export async function removeMember(workspaceId: string, uid: string): Promise<void> {
  deleteLocalDoc(`workspaces/${workspaceId}/members/${uid}`);
}

export async function leaveWorkspace(workspaceId: string, uid: string): Promise<void> {
  deleteLocalDoc(`workspaces/${workspaceId}/members/${uid}`);
}

export async function listMembers(
  workspaceId: string,
  fallbackOwner?: { ownerId?: string; ownerName?: string; createdAt?: string }
): Promise<WorkspaceMemberRecord[]> {
  const members = listCollection<WorkspaceMemberRecord>(`workspaces/${workspaceId}/members`);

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
  const nowMs = Date.now();
  const normalizedEmail = params.email.trim().toLowerCase().slice(0, 255);

  const inviteDoc: WorkspaceInvite = {
    id: inviteId,
    email: normalizedEmail,
    role: params.role,
    invitedBy: params.invitedBy,
    status: 'pending',
    createdAt: new Date(nowMs).toISOString(),
    expiresAt: new Date(nowMs + INVITE_TTL_MS).toISOString(),
    workspaceId,
    ...(params.workspaceName ? { workspaceName: params.workspaceName.slice(0, 128) } : {})
  };

  setLocalDoc(`workspaces/${workspaceId}/invites/${inviteId}`, inviteDoc);
  return cloneValue(inviteDoc);
}

export async function listInvites(workspaceId: string): Promise<WorkspaceInvite[]> {
  return listEntries(`workspaces/${workspaceId}/invites`)
    .map(({ path, value }) => {
      const invite = value as WorkspaceInvite;
      return { ...invite, id: invite.id || path.split('/').pop() || invite.id };
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export async function revokeInvite(workspaceId: string, inviteId: string): Promise<void> {
  patchLocalDoc(`workspaces/${workspaceId}/invites/${inviteId}`, { status: 'revoked' });
}

export async function acceptInvite(
  workspaceId: string,
  inviteId: string,
  user: { uid: string; displayName: string; email: string }
): Promise<WorkspaceMemberRecord> {
  const invite = getLocalDoc<WorkspaceInvite>(`workspaces/${workspaceId}/invites/${inviteId}`);
  if (!invite) {
    throw new Error('Invitation not found.');
  }
  if (invite.status !== 'pending') {
    throw new Error('This invitation is no longer pending.');
  }
  if (invite.expiresAt && new Date(invite.expiresAt).getTime() <= Date.now()) {
    throw new Error('This invitation has expired.');
  }

  const member = await addMember(workspaceId, {
    uid: user.uid,
    role: invite.role,
    addedBy: invite.invitedBy,
    displayName: user.displayName,
    email: user.email,
    inviteId: invite.id
  });
  patchLocalDoc(`workspaces/${workspaceId}/invites/${inviteId}`, { status: 'accepted' });
  return member;
}

export async function fetchMemberWorkspaces(uid: string): Promise<ProjectWorkspace[]> {
  try {
    // Api first: owned + server-member workspaces, mirrored into cache.
    // Local members stay local until PR5, so local-only results are
    // unioned in below rather than replaced.
    const apiWorkspaces: ProjectWorkspace[] = [];
    try {
      const res = await apiRequest('/api/workspaces', { method: 'GET' });
      if (res.status === 200 && Array.isArray(res.data?.workspaces)) {
        for (const apiWorkspace of res.data.workspaces as Array<Record<string, any>>) {
          const base = getLocalDoc<ProjectWorkspace>(`workspaces/${apiWorkspace.id}`) ?? (apiWorkspace as ProjectWorkspace);
          const merged = mergeApiWorkspaceOver(base, apiWorkspace);
          setLocalDoc(`workspaces/${merged.id}`, merged);
          apiWorkspaces.push(merged);
        }
      } else {
        console.warn('fetchMemberWorkspaces api warning:', res.status, res.data?.error);
      }
    } catch (err) {
      console.warn('fetchMemberWorkspaces api warning:', err);
    }

    const workspaceIds = new Set<string>();
    for (const { path, value } of scanEntries()) {
      const match = /^workspaces\/([^/]+)\/members\/([^/]+)$/.exec(path);
      if (!match) continue;
      if (match[2] === uid || value?.uid === uid) workspaceIds.add(match[1]);
    }

    const fetched = await Promise.all(
      Array.from(workspaceIds).map(async (wsId) => {
        const ws = getLocalDoc<ProjectWorkspace>(`workspaces/${wsId}`);
        return ws ? fetchRepositorySubcollections(ws) : null;
      })
    );

    const localOnly = fetched.filter(
      (ws): ws is ProjectWorkspace =>
        Boolean(ws) && !apiWorkspaces.some((apiWs) => apiWs.id === ws!.id)
    );
    return [...apiWorkspaces, ...localOnly];
  } catch (err) {
    console.warn('Non-blocking member workspace fetch warning:', err);
    return [];
  }
}

export async function listPendingInvitesForEmail(email: string): Promise<WorkspaceInvite[]> {
  if (!email) return [];
  const normalized = email.trim().toLowerCase();
  const now = Date.now();
  return scanEntries()
    .filter(({ path }) => /^workspaces\/[^/]+\/invites\/[^/]+$/.test(path))
    .map(({ value }) => value as WorkspaceInvite)
    .filter(
      (invite) =>
        invite &&
        invite.status === 'pending' &&
        (invite.email || '').trim().toLowerCase() === normalized &&
        (!invite.expiresAt || new Date(invite.expiresAt).getTime() > now)
    )
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

// --- Sharing & public reads ----------------------------------------------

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
  const mirrorLocally = (base: N8nWorkflow): N8nWorkflow => {
    const existing = getLocalDoc<N8nWorkflow>(`workflows/${workflow.id}`);
    const payload = stripUndefinedDeep({
      ...base,
      ownerId: existing?.ownerId || base.ownerId,
      visibility,
      isPublic: visibility === 'public',
      updatedAt: new Date().toISOString()
    });
    setLocalDoc(`workflows/${workflow.id}`, payload);
    if (payload.workspaceId && payload.workspaceId !== 'default') {
      setLocalDoc(`workspaces/${payload.workspaceId}/workflows/${payload.id}`, payload);
    }
    return payload as N8nWorkflow;
  };

  let res: Response;
  try {
    res = await apiFetch(`/api/workflows/${encodeURIComponent(workflow.id)}/share`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ visibility, autoRedact })
    });
  } catch (err: any) {
    // Network failure: keep the offline local mirror behavior.
    console.error('shareWorkflowWithScan error:', err);
    const payload = mirrorLocally(workflow);
    return { ok: true, workflow: cloneValue(payload) as N8nWorkflow, findings: [] };
  }

  const data = await res.json().catch(() => null);
  const findings = Array.isArray(data?.findings) ? data.findings : [];

  if (!res.ok || !data?.ok) {
    return {
      ok: false,
      findings,
      error: data?.error || `Could not update sharing settings (HTTP ${res.status}).`
    };
  }

  // The api workflow is a step-shaped DTO; local nodes stay authoritative
  // for canvas extras. On autoRedact, fold the sanitized step configs
  // back into the local nodes so the mirror matches what was persisted.
  let baseWorkflow: N8nWorkflow = workflow;
  const apiSteps = Array.isArray(data?.workflow?.steps) ? data.workflow.steps : null;
  if (autoRedact && apiSteps && Array.isArray(workflow.nodes)) {
    baseWorkflow = {
      ...workflow,
      nodes: workflow.nodes.map((node, i) => {
        const step = apiSteps[i];
        if (!step || typeof step !== 'object') return node;
        const config = (step as Record<string, any>).config;
        return config && typeof config === 'object' ? { ...node, config, parameters: config } : node;
      })
    };
  }

  const payload = mirrorLocally(baseWorkflow);
  return {
    ok: true,
    workflow: cloneValue(payload) as N8nWorkflow,
    findings
  };
}

export async function fetchPublicWorkflow(workflowId: string): Promise<N8nWorkflow | null> {
  if (!workflowId) return null;
  const data = getLocalDoc<N8nWorkflow>(`workflows/${workflowId}`);
  if (data && (data.visibility === 'public' || data.visibility === 'unlisted' || data.isPublic)) {
    return data;
  }
  return null;
}

export async function fetchPublicWorkspace(
  workspaceId: string
): Promise<{ workspace: ProjectWorkspace; workflows: N8nWorkflow[] } | null> {
  if (!workspaceId) return null;
  const ws = getLocalDoc<ProjectWorkspace>(`workspaces/${workspaceId}`);
  if (!ws || !(ws.visibility === 'public' || ws.visibility === 'unlisted' || ws.isPublic)) {
    return null;
  }
  const hydrated = await fetchRepositorySubcollections(ws);
  const sanitizedMembers = Array.isArray(hydrated.members)
    ? hydrated.members.map((m) => ({ ...m, email: '' }))
    : [];
  return {
    workspace: { ...hydrated, members: sanitizedMembers },
    workflows: []
  };
}

export async function fetchPublicExploreItems(): Promise<{
  workflows: N8nWorkflow[];
  workspaces: ProjectWorkspace[];
}> {
  try {
    const workflows = listCollection<N8nWorkflow>('workflows')
      .filter((w) => w.visibility === 'public')
      .slice(0, 25);

    const workspaces = listEntries('workspaces')
      .filter(({ value }) => value?.visibility === 'public')
      .slice(0, 20)
      .map(({ path, value }) => {
        const raw = value as ProjectWorkspace;
        return {
          ...raw,
          id: raw.id || path.split('/')[1],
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

// --- Presence & activity ---------------------------------------------------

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
    setLocalDoc(`workspaces/${workspaceId}/presence/${presence.uid}`, payload);
  } catch {
    // Non-blocking presence update
  }
}

export async function removeWorkspacePresence(workspaceId: string, uid: string): Promise<void> {
  if (!workspaceId || !uid) return;
  try {
    deleteLocalDoc(`workspaces/${workspaceId}/presence/${uid}`);
  } catch {
    // Non-blocking cleanup
  }
}

export function subscribeWorkspacePresence(
  workspaceId: string,
  onUpdate: (list: WorkspacePresence[]) => void
): () => void {
  if (!workspaceId) return () => {};
  return subscribeLocal(`workspaces/${workspaceId}/presence`, false, () => {
    const fiveMinsAgo = Date.now() - 5 * 60 * 1000;
    const items = listCollection<WorkspacePresence>(`workspaces/${workspaceId}/presence`).filter((p) => {
      const ts = new Date(p.lastActiveAt).getTime();
      return !Number.isNaN(ts) && ts >= fiveMinsAgo;
    });
    onUpdate(items);
  });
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
    setLocalDoc(`workspaces/${workspaceId}/activity/${id}`, entry);
  } catch {
    // Non-blocking activity log
  }
  return cloneValue(entry);
}

export function subscribeWorkspaceActivity(
  workspaceId: string,
  onUpdate: (items: WorkspaceActivityItem[]) => void
): () => void {
  if (!workspaceId) return () => {};
  return subscribeLocal(`workspaces/${workspaceId}/activity`, false, () => {
    const items = listCollection<WorkspaceActivityItem>(`workspaces/${workspaceId}/activity`)
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, 40);
    onUpdate(items);
  });
}

export function subscribeWorkspaceWorkflows(
  workspaceId: string,
  onUpdate: (wfs: N8nWorkflow[]) => void
): () => void {
  if (!workspaceId) return () => {};
  return subscribeLocal(`workspaces/${workspaceId}/workflows`, false, () => {
    onUpdate(listCollection<N8nWorkflow>(`workspaces/${workspaceId}/workflows`));
  });
}

export function subscribeWorkspaceAgents(
  workspaceId: string,
  onUpdate: (agents: AIAgent[]) => void
): () => void {
  if (!workspaceId) return () => {};
  return subscribeLocal(`workspaces/${workspaceId}/agents`, false, () => {
    onUpdate(listCollection<AIAgent>(`workspaces/${workspaceId}/agents`));
  });
}

export function subscribeSharedWorkspaceDoc(
  workspaceId: string,
  onUpdate: (ws: ProjectWorkspace) => void
): () => void {
  if (!workspaceId) return () => {};
  return subscribeLocal(`workspaces/${workspaceId}`, true, async () => {
    const stored = getLocalDoc<ProjectWorkspace>(`workspaces/${workspaceId}`);
    if (!stored) return;
    const baseWs = { ...stored, id: workspaceId };
    const hydrated = await fetchRepositorySubcollections(baseWs);
    onUpdate(hydrated);
  });
}

export function subscribeUserCollection<T>(
  userId: string,
  segment: string,
  onUpdate: (items: T[]) => void
): () => void {
  const prefix = `users/${userId}/${segment}`;
  return subscribeLocal(prefix, false, () => onUpdate(listCollection<T>(prefix)));
}

export function subscribeUserWorkspaces(
  userId: string,
  onUpdate: (workspaces: ProjectWorkspace[]) => void
): () => void {
  return subscribeLocal('workspaces/', false, () => {
    const ownedAndMember = listCollection<ProjectWorkspace>('workspaces').filter(
      (w) =>
        w.ownerId === userId ||
        Boolean(getLocalDoc(`workspaces/${w.id}/members/${userId}`))
    );
    onUpdate(ownedAndMember.map((w) => ({ ...w, isDemo: false })));
  });
}

export function subscribeUserWorkflows(
  userId: string,
  onUpdate: (workflows: N8nWorkflow[]) => void
): () => void {
  return subscribeLocal('workflows/', false, () => {
    onUpdate(
      listCollection<N8nWorkflow>('workflows').filter((w) => w.ownerId === userId)
    );
  });
}
