import { createFileRoute } from '@tanstack/react-router';
import { verifyFirebaseBearerToken } from '@/server/firebaseAdmin.server';
import { jsonResponse } from '@/server/http.server';
import { isDbConfigured } from '@/server/db/client';
import { isEncryptionConfigured } from '@/server/connections/crypto';
import {
  createConnection,
  deleteConnection,
  listConnections,
  renameConnection,
} from '@/server/connections/repository';

function str(v: unknown): string {
  return typeof v === 'string' ? v.trim() : '';
}

function payloadFromBody(body: Record<string, unknown>): Record<string, unknown> | null {
  const candidate = body.payload ?? body.secrets;
  if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) return null;
  const entries = Object.entries(candidate as Record<string, unknown>);
  return entries.length > 0 ? (candidate as Record<string, unknown>) : null;
}

export const Route = createFileRoute('/api/connections/')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const caller = await verifyFirebaseBearerToken(request);
        if (!caller) {
          return jsonResponse({ ok: false, error: 'Sign in to view your connections.' }, 401);
        }
        if (!isDbConfigured() || !isEncryptionConfigured()) {
          return jsonResponse({ ok: false, error: 'Connections store not configured.' }, 503);
        }
        try {
          const all = await listConnections(caller.uid);
          return jsonResponse({ ok: true, connections: all });
        } catch (err) {
          console.error('connections/list failed:', err instanceof Error ? err.message : 'unknown error');
          return jsonResponse({ ok: false, error: 'Could not load your connections. Please try again.' }, 500);
        }
      },
      POST: async ({ request }) => {
        const caller = await verifyFirebaseBearerToken(request);
        if (!caller) {
          return jsonResponse({ ok: false, error: 'Sign in to save a connection.' }, 401);
        }
        if (!isDbConfigured() || !isEncryptionConfigured()) {
          return jsonResponse({ ok: false, error: 'Connections store not configured.' }, 503);
        }
        const body: Record<string, unknown> = await request.json().catch(() => ({}));
        const appId = str(body.appId);
        const name = str(body.name);
        const payload = payloadFromBody(body);
        if (!appId) return jsonResponse({ ok: false, error: 'appId is required.' }, 400);
        if (!name) return jsonResponse({ ok: false, error: 'name is required.' }, 400);
        if (!payload) {
          return jsonResponse({ ok: false, error: 'payload object is required.' }, 400);
        }
        try {
          const connection = await createConnection(
            caller.uid,
            { appId, name, payload },
            { displayName: caller.name, email: caller.email },
          );
          return jsonResponse({ ok: true, connection }, 201);
        } catch (err) {
          console.error('connections/create failed:', err instanceof Error ? err.message : 'unknown error');
          return jsonResponse({ ok: false, error: 'Could not save this connection. Please try again.' }, 500);
        }
      },
      PATCH: async ({ request }) => {
        const caller = await verifyFirebaseBearerToken(request);
        if (!caller) {
          return jsonResponse({ ok: false, error: 'Sign in to update a connection.' }, 401);
        }
        if (!isDbConfigured() || !isEncryptionConfigured()) {
          return jsonResponse({ ok: false, error: 'Connections store not configured.' }, 503);
        }
        const body: Record<string, unknown> = await request.json().catch(() => ({}));
        const id = str(body.id);
        const name = str(body.name);
        if (!id) return jsonResponse({ ok: false, error: 'id is required.' }, 400);
        if (!name) return jsonResponse({ ok: false, error: 'name is required.' }, 400);
        try {
          const connection = await renameConnection(caller.uid, id, name);
          if (!connection) {
            return jsonResponse({ ok: false, error: 'Connection not found.' }, 404);
          }
          return jsonResponse({ ok: true, connection });
        } catch (err) {
          console.error('connections/rename failed:', err instanceof Error ? err.message : 'unknown error');
          return jsonResponse({ ok: false, error: 'Could not update this connection. Please try again.' }, 500);
        }
      },
      DELETE: async ({ request }) => {
        const caller = await verifyFirebaseBearerToken(request);
        if (!caller) {
          return jsonResponse({ ok: false, error: 'Sign in to delete a connection.' }, 401);
        }
        if (!isDbConfigured() || !isEncryptionConfigured()) {
          return jsonResponse({ ok: false, error: 'Connections store not configured.' }, 503);
        }
        const body: Record<string, unknown> = await request.json().catch(() => ({}));
        const id = str(body.id) || new URL(request.url).searchParams.get('id')?.trim() || '';
        if (!id) return jsonResponse({ ok: false, error: 'id is required.' }, 400);
        try {
          const deleted = await deleteConnection(caller.uid, id);
          if (!deleted) {
            return jsonResponse({ ok: false, error: 'Connection not found.' }, 404);
          }
          return jsonResponse({ ok: true, deleted: true });
        } catch (err) {
          console.error('connections/delete failed:', err instanceof Error ? err.message : 'unknown error');
          return jsonResponse({ ok: false, error: 'Could not delete this connection. Please try again.' }, 500);
        }
      },
    },
  },
});
