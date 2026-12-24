import { createFileRoute } from '@tanstack/react-router';
import { verifyFirebaseBearerToken } from '@/server/firebaseAdmin.server';
import { jsonResponse } from '@/server/http.server';
import { isDbConfigured } from '@/server/db/client';
import { isEncryptionConfigured } from '@/server/connections/crypto';
import {
  deleteConnection,
  getConnection,
  renameConnection,
} from '@/server/connections/repository';

export const Route = createFileRoute('/api/connections/$id')({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const caller = await verifyFirebaseBearerToken(request);
        if (!caller) {
          return jsonResponse({ ok: false, error: 'Sign in to view your connections.' }, 401);
        }
        if (!isDbConfigured() || !isEncryptionConfigured()) {
          return jsonResponse({ ok: false, error: 'Connections store not configured.' }, 503);
        }
        const id = String(params.id || '').trim();
        if (!id) return jsonResponse({ ok: false, error: 'Connection id is required.' }, 400);
        try {
          const connection = await getConnection(caller.uid, id);
          if (!connection) {
            return jsonResponse({ ok: false, error: 'Connection not found.' }, 404);
          }
          return jsonResponse({ ok: true, connection });
        } catch (err) {
          console.error('connections/get failed:', err instanceof Error ? err.message : 'unknown error');
          return jsonResponse({ ok: false, error: 'Could not load this connection. Please try again.' }, 500);
        }
      },
      PATCH: async ({ request, params }) => {
        const caller = await verifyFirebaseBearerToken(request);
        if (!caller) {
          return jsonResponse({ ok: false, error: 'Sign in to update a connection.' }, 401);
        }
        if (!isDbConfigured() || !isEncryptionConfigured()) {
          return jsonResponse({ ok: false, error: 'Connections store not configured.' }, 503);
        }
        const id = String(params.id || '').trim();
        if (!id) return jsonResponse({ ok: false, error: 'Connection id is required.' }, 400);
        const body: Record<string, unknown> = await request.json().catch(() => ({}));
        const name = typeof body.name === 'string' ? body.name.trim() : '';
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
      DELETE: async ({ request, params }) => {
        const caller = await verifyFirebaseBearerToken(request);
        if (!caller) {
          return jsonResponse({ ok: false, error: 'Sign in to delete a connection.' }, 401);
        }
        if (!isDbConfigured() || !isEncryptionConfigured()) {
          return jsonResponse({ ok: false, error: 'Connections store not configured.' }, 503);
        }
        const id = String(params.id || '').trim();
        if (!id) return jsonResponse({ ok: false, error: 'Connection id is required.' }, 400);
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
