import { createFileRoute } from '@tanstack/react-router';
import { redactContent } from '@/server/secretScanner';
import { adminDb } from '@/server/firebaseAdmin.server';
import { createCorrelationId, jsonResponse, logServerError } from '@/server/http.server';

type DocData = Record<string, unknown>;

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

function visibilityOf(raw: DocData): string {
  return str(raw.visibility) || (raw.isPublic === true ? 'public' : 'private');
}

function ownerNameOf(raw: DocData): string {
  return str(raw.ownerName) || str(raw.ownerDisplayName) || str(raw.owner);
}

/**
 * Public allowlist — never spread raw docs to anonymous clients. Only the
 * fields below leave the server; retained free text is secret-redacted.
 */
function toPublicWorkflow(raw: DocData, docId: string): DocData {
  const forkCount = num(raw.forkCount ?? raw.forksCount ?? raw.forks);
  return {
    id: str(raw.id) || docId,
    name: str(raw.name) || str(raw.title),
    title: str(raw.title) || str(raw.name),
    description: redactText(raw.description),
    visibility: visibilityOf(raw),
    isPublic: visibilityOf(raw) === 'public',
    ownerId: str(raw.ownerId),
    ownerName: ownerNameOf(raw),
    category: str(raw.category),
    tags: stringList(raw.tags),
    active: Boolean(raw.active),
    triggerType: str(raw.triggerType),
    workspaceId: str(raw.workspaceId),
    nodesCount: Array.isArray(raw.nodes) ? raw.nodes.length : num(raw.nodesCount),
    forkCount,
    forksCount: forkCount,
    starsCount: num(raw.starsCount),
    createdAt: timestampStr(raw.createdAt),
    updatedAt: timestampStr(raw.updatedAt),
  };
}

function toPublicMembers(rawMembers: unknown): DocData[] {
  if (!Array.isArray(rawMembers)) return [];
  return rawMembers.map((mRaw) => {
    const m =
      mRaw && typeof mRaw === 'object' && !Array.isArray(mRaw) ? (mRaw as DocData) : {};
    return {
      id: str(m.id) || str(m.userId),
      userId: str(m.userId) || str(m.id),
      name: str(m.name) || str(m.displayName),
      avatar: typeof m.avatar === 'string' ? m.avatar : undefined,
      role: str(m.role),
    };
  });
}

function toPublicWorkspace(raw: DocData, docId: string): DocData {
  const forkCount = num(raw.forkCount ?? raw.forksCount ?? raw.forks);
  return {
    id: str(raw.id) || docId,
    name: str(raw.name),
    slug: str(raw.slug),
    description: redactText(raw.description),
    visibility: visibilityOf(raw),
    isPublic: visibilityOf(raw) === 'public',
    license: str(raw.license),
    readme: redactText(raw.readme),
    tags: stringList(raw.tags),
    category: str(raw.category),
    environment: str(raw.environment),
    ownerId: str(raw.ownerId),
    ownerName: ownerNameOf(raw),
    forkCount,
    forksCount: forkCount,
    starsCount: num(raw.starsCount),
    defaultBranch: str(raw.defaultBranch),
    currentBranch: str(raw.currentBranch),
    members: toPublicMembers(raw.members),
    createdAt: timestampStr(raw.createdAt),
    updatedAt: timestampStr(raw.updatedAt),
  };
}

export const Route = createFileRoute('/api/public/explore')({
  server: {
    handlers: {
      GET: async () => {
        try {
          const [wfSnap, wsSnap] = await Promise.all([
            adminDb.collection('workflows').where('visibility', '==', 'public').limit(25).get(),
            adminDb.collection('workspaces').where('visibility', '==', 'public').limit(20).get(),
          ]);

          const workflows = wfSnap.docs.map((d) => toPublicWorkflow(d.data() as DocData, d.id));
          const workspaces = wsSnap.docs.map((d) =>
            toPublicWorkspace(d.data() as DocData, d.id),
          );

          return jsonResponse({ ok: true, workflows, workspaces });
        } catch (err) {
          const msg = err instanceof Error ? err.message : '';
          const code = (err as { code?: unknown })?.code;
          if (code === 7 || msg.includes('PERMISSION_DENIED')) {
            return jsonResponse({ ok: true, workflows: [], workspaces: [], source: 'client_fallback' });
          }
          const correlationId = createCorrelationId();
          logServerError(correlationId, 'public/explore', err);
          return jsonResponse(
            { ok: false, error: 'Failed to load community projects. Please try again.', correlationId },
            500,
          );
        }
      },
    },
  },
});
