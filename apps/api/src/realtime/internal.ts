import type { ActivityDto } from '../collab/repository';

/**
 * Activity broadcast from the REST activity route. The route writes D1
 * first (activity is append-only and must persist per event), then this
 * internal fetch asks the workspace object to fan the row out over its
 * sockets. A missing binding or a failed stub call never fails the REST
 * write: connected clients also re-sync from the socket snapshot and
 * the REST activity list on reconnect.
 */
export async function notifyWorkspaceActivity(
  realtime: DurableObjectNamespace | undefined,
  workspaceId: string,
  activity: ActivityDto
): Promise<void> {
  if (!realtime) return;
  try {
    const stub = realtime.get(realtime.idFromName(workspaceId));
    await stub.fetch(
      new Request('https://realtime/internal/activity', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ activity })
      })
    );
  } catch (err) {
    console.warn('realtime activity broadcast failed:', err instanceof Error ? err.message : 'unknown error');
  }
}
