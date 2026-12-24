import { createFileRoute } from '@tanstack/react-router';
import { redactContent } from '@/server/secretScanner';
import { adminDb } from '@/server/firebaseAdmin.server';
import { createCorrelationId, jsonResponse, logServerError } from '@/server/http.server';

type DocData = Record<string, unknown>;

function obj(v: unknown): DocData {
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as DocData) : {};
}

function str(v: unknown): string {
  return typeof v === 'string' ? v : '';
}

function num(v: unknown): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : 0;
}

function timestampStr(v: unknown): string | undefined {
  return typeof v === 'string' ? v : undefined;
}

function redactText(v: unknown): string {
  return typeof v === 'string' ? redactContent(v).content : '';
}

function stringList(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
}

function sanitizeMembers(members: unknown): DocData[] {
  if (!Array.isArray(members)) return [];
  return members.map((mRaw) => {
    const m = obj(mRaw);
    return {
      id: str(m.id) || str(m.userId),
      userId: str(m.userId) || str(m.id),
      name: str(m.name) || str(m.displayName),
      email: '',
      avatar: typeof m.avatar === 'string' ? m.avatar : undefined,
      role: str(m.role),
      joinedAt: timestampStr(m.joinedAt),
    };
  });
}

/**
 * Public allowlists — never spread raw docs to anonymous clients. Only the
 * fields below leave the server; retained free text (description, readme,
 * file contents) is secret-redacted. Full workflow node payloads are not
 * embedded in listings; the public workflow route serves a single workflow.
 */
function toPublicFile(path: string, meta: DocData, content: string): DocData {
  return {
    path: str(meta.path) || path,
    sha: str(meta.sha),
    content: redactContent(content).content,
    ...(typeof meta.size === 'number' ? { size: meta.size } : {}),
    ...(typeof meta.type === 'string' ? { type: meta.type } : {}),
  };
}

function toPublicWorkflow(raw: DocData, docId: string): DocData {
  const forkCount = num(raw.forkCount ?? raw.forksCount ?? raw.forks);
  const visibility = str(raw.visibility) || (raw.isPublic === true ? 'public' : 'private');
  return {
    id: str(raw.id) || docId,
    name: str(raw.name) || str(raw.title),
    title: str(raw.title) || str(raw.name),
    description: redactText(raw.description),
    visibility,
    isPublic: visibility === 'public',
    ownerId: str(raw.ownerId),
    ownerName: str(raw.ownerName) || str(raw.ownerDisplayName) || str(raw.owner),
    category: str(raw.category),
    tags: stringList(raw.tags),
    status: str(raw.status),
    triggerType: str(raw.triggerType),
    workspaceId: str(raw.workspaceId),
    nodesCount: Array.isArray(raw.nodes) ? raw.nodes.length : num(raw.nodesCount),
    forkCount,
    forksCount: forkCount,
    createdAt: timestampStr(raw.createdAt),
    updatedAt: timestampStr(raw.updatedAt),
  };
}

export const Route = createFileRoute('/api/public/workspaces/$id')({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const workspaceId = String(params.id || '').trim();
        if (!workspaceId) {
          return jsonResponse({ ok: false, error: 'Workspace ID is required.' }, 400);
        }
        try {
          const wsRef = adminDb.collection('workspaces').doc(workspaceId);
          const wsSnap = await wsRef.get();
          if (!wsSnap.exists) {
            return jsonResponse({ ok: false, error: 'Shared project not found.' }, 404);
          }
          const wsData = (wsSnap.data() || {}) as DocData;
          const isAccessible =
            wsData.visibility === 'public' || wsData.visibility === 'unlisted' || wsData.isPublic === true;
          if (!isAccessible) {
            return jsonResponse({ ok: false, error: 'This project is private.' }, 403);
          }

          const [wfSnap, commitsSnap, blobsSnap] = await Promise.all([
            wsRef.collection('workflows').get(),
            wsRef.collection('commits').orderBy('timestamp', 'desc').limit(15).get(),
            wsRef.collection('blobs').get(),
          ]);

          const blobsBySha = new Map<string, DocData>();
          blobsSnap.forEach((b) => {
            const bd = (b.data() || {}) as DocData;
            blobsBySha.set(String(bd.sha || b.id), bd);
          });

          const commits = commitsSnap.docs.map((c) => {
            const raw = (c.data() || {}) as DocData;
            const fileIndex = obj(raw.fileIndex ?? raw.tree);
            const tree: DocData = {};
            for (const [fPath, metaRaw] of Object.entries(fileIndex)) {
              const meta = obj(metaRaw);
              const blob = blobsBySha.get(String(meta.sha || ''));
              const rawContent = typeof meta.content === 'string' ? meta.content : String(blob?.content ?? '');
              tree[fPath] = toPublicFile(fPath, meta, rawContent);
            }
            return {
              id: str(raw.id) || c.id,
              message: str(raw.message),
              author: str(raw.author) || str(raw.authorName),
              timestamp: timestampStr(raw.timestamp) ?? timestampStr(raw.createdAt),
              tree,
            };
          });

          const fallbackFiles: DocData = {};
          for (const [fPath, fileRaw] of Object.entries(obj(wsData.files))) {
            const fileObj = obj(fileRaw);
            const content = typeof fileRaw === 'string' ? fileRaw : str(fileObj.content);
            fallbackFiles[fPath] = toPublicFile(fPath, fileObj, content);
          }

          const visibility =
            str(wsData.visibility) || (wsData.isPublic === true ? 'public' : 'private');
          const forkCount = num(wsData.forkCount ?? wsData.forksCount ?? wsData.forks);
          const safeWorkspace = {
            id: str(wsData.id) || wsSnap.id,
            name: str(wsData.name),
            slug: str(wsData.slug),
            description: redactText(wsData.description),
            visibility,
            isPublic: visibility === 'public',
            license: str(wsData.license),
            readme: redactText(wsData.readme),
            tags: stringList(wsData.tags),
            category: str(wsData.category),
            environment: str(wsData.environment),
            ownerId: str(wsData.ownerId),
            ownerName: str(wsData.ownerName) || str(wsData.ownerDisplayName) || str(wsData.owner),
            forkCount,
            forksCount: forkCount,
            starsCount: num(wsData.starsCount),
            defaultBranch: str(wsData.defaultBranch) || 'main',
            currentBranch: str(wsData.currentBranch),
            currentHeadCommit: str(wsData.currentHeadCommit),
            createdAt: timestampStr(wsData.createdAt),
            updatedAt: timestampStr(wsData.updatedAt),
            members: sanitizeMembers(wsData.members),
            commits,
            files: commits[0]?.tree || fallbackFiles,
          };
          const safeWorkflows = wfSnap.docs.map((d) => toPublicWorkflow(d.data() || {}, d.id));

          return jsonResponse({ ok: true, workspace: safeWorkspace, workflows: safeWorkflows });
        } catch (err) {
          const msg = err instanceof Error ? err.message : '';
          const code = (err as { code?: unknown })?.code;
          if (code === 7 || msg.includes('PERMISSION_DENIED')) {
            return jsonResponse(
              { ok: false, source: 'client_fallback', error: 'Shared project not found.' },
              404,
            );
          }
          const correlationId = createCorrelationId();
          logServerError(correlationId, 'public/workspaces/$id', err);
          return jsonResponse(
            { ok: false, error: 'Failed to load shared project. Please try again.', correlationId },
            500,
          );
        }
      },
    },
  },
});
