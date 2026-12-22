import { createFileRoute } from '@tanstack/react-router';
import { redactContent } from '@/server/secretScanner';
import { adminDb } from '@/server/firebaseAdmin.server';
import { jsonResponse } from '@/server/http.server';

type DocData = Record<string, unknown>;

function obj(v: unknown): DocData {
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as DocData) : {};
}

function sanitizeMembers(members: unknown): DocData[] {
  if (!Array.isArray(members)) return [];
  return members.map((mRaw) => {
    const m = obj(mRaw);
    return {
      id: m.id,
      userId: m.userId,
      name: m.name,
      email: '',
      avatar: m.avatar,
      role: m.role,
      joinedAt: m.joinedAt,
    };
  });
}

function redactJsonParse(value: unknown): DocData {
  return JSON.parse(redactContent(JSON.stringify(value)).content) as DocData;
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
              tree[fPath] = { ...meta, content: redactContent(rawContent).content };
            }
            return { ...raw, id: raw.id || c.id, tree };
          });

          const safeWorkspace = {
            ...wsData,
            id: wsData.id || wsSnap.id,
            members: sanitizeMembers(wsData.members),
            commits,
            files: commits[0]?.tree || wsData.files || {},
          };
          const safeWorkflows = wfSnap.docs.map((d) => redactJsonParse(d.data() || {}));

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
          return jsonResponse({ ok: false, error: msg || 'Failed to load shared project.' }, 500);
        }
      },
    },
  },
});
