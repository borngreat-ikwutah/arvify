import { DurableObject } from 'cloudflare:workers';
import { createDb } from '@arvify/db/client';
import { createCollabRepository, type ActivityDto, type PresenceDto } from '../collab/repository';
import { upsertPresenceSchema } from '../collab/schemas';

/**
 * One Durable Object per workspace (PR7 spike winner over 5s polling).
 *
 * Presence lives in DO storage + memory and is broadcast over
 * hibernatable sockets as it changes; D1 is only a flushed snapshot,
 * written at most once per minute by alarm (dirty rows only). Activity
 * stays write-through REST: collab routes insert into D1, then call
 * /internal/activity here to broadcast. Identity always comes from the
 * socket attachment stamped at upgrade, never from message bodies.
 */

interface RealtimeEnv {
  DB: D1Database;
  BETTER_AUTH_SECRET?: string;
}

interface SocketAttachment {
  uid: string;
  name?: string;
  email?: string;
}

type ServerMessage =
  | { type: 'snapshot'; presence: PresenceDto[]; activity: ActivityDto[] }
  | { type: 'presence:upsert'; presence: PresenceDto }
  | { type: 'presence:remove'; uid: string }
  | { type: 'activity'; activity: ActivityDto }
  | { type: 'pong' };

const FLUSH_MS = 60_000;
const STALE_MS = 90_000;
const SEED_WINDOW_MS = 5 * 60_000;
const PRESENCE_KEY = 'presence:v1';
const DIRTY_KEY = 'dirty:v1';
const DELETED_KEY = 'deleted:v1';

export class WorkspaceRealtime extends DurableObject<RealtimeEnv> {
  private presence: Map<string, PresenceDto> | null = null;
  private dirty = new Set<string>();
  private deleted = new Set<string>();
  private loaded = false;

  constructor(ctx: DurableObjectState, env: RealtimeEnv) {
    super(ctx, env);
  }

  private workspaceId(): string {
    return this.ctx.id.name ?? '';
  }

  private repo() {
    return createCollabRepository(createDb(this.env.DB));
  }

  private async load(): Promise<Map<string, PresenceDto>> {
    if (this.loaded && this.presence) return this.presence;
    const stored = await this.ctx.storage.get<Record<string, PresenceDto>>(PRESENCE_KEY);
    if (stored) {
      this.presence = new Map(Object.entries(stored));
    } else {
      this.presence = new Map<string, PresenceDto>();
      const wsId = this.workspaceId();
      if (wsId) {
        try {
          const rows = await this.repo().listPresence(wsId);
          const cutoff = Date.now() - SEED_WINDOW_MS;
          for (const row of rows) {
            const ts = new Date(row.lastActiveAt).getTime();
            if (!Number.isNaN(ts) && ts >= cutoff) this.presence.set(row.uid, row);
          }
        } catch {
          // Cold start with an unavailable D1 still serves live sockets;
          // the next flush re-seeds persistence from memory.
        }
      }
    }
    const [dirty, deleted] = await Promise.all([
      this.ctx.storage.get<string[]>(DIRTY_KEY),
      this.ctx.storage.get<string[]>(DELETED_KEY)
    ]);
    this.dirty = new Set(dirty ?? []);
    this.deleted = new Set(deleted ?? []);
    this.loaded = true;
    return this.presence;
  }

  private async persistState(): Promise<void> {
    await Promise.all([
      this.ctx.storage.put(PRESENCE_KEY, Object.fromEntries(this.presence ?? [])),
      this.ctx.storage.put(DIRTY_KEY, [...this.dirty]),
      this.ctx.storage.put(DELETED_KEY, [...this.deleted])
    ]);
  }

  private async scheduleFlushSoon(): Promise<void> {
    const existing = await this.ctx.storage.getAlarm();
    if (!existing) {
      await this.ctx.storage.setAlarm(Date.now() + FLUSH_MS);
    }
  }

  private broadcast(message: ServerMessage): void {
    const text = JSON.stringify(message);
    for (const ws of this.ctx.getWebSockets()) {
      try {
        ws.send(text);
      } catch {
        // Socket died between enumeration and send; close handler prunes.
      }
    }
  }

  private attachmentOf(ws: WebSocket): SocketAttachment | null {
    const attachment = ws.deserializeAttachment() as unknown;
    if (!attachment || typeof attachment !== 'object') return null;
    const candidate = attachment as Partial<SocketAttachment>;
    return typeof candidate.uid === 'string' && candidate.uid ? { ...candidate, uid: candidate.uid } : null;
  }

  private pruneStale(now = Date.now()): string[] {
    if (!this.presence) return [];
    const pruned: string[] = [];
    for (const [uid, row] of this.presence) {
      const ts = new Date(row.lastActiveAt).getTime();
      if (Number.isNaN(ts) || ts < now - STALE_MS) {
        this.presence.delete(uid);
        this.dirty.delete(uid);
        this.deleted.add(uid);
        pruned.push(uid);
      }
    }
    return pruned;
  }

  private async removePresenceFor(uid: string): Promise<void> {
    const presence = await this.load();
    if (!presence.delete(uid)) return;
    this.dirty.delete(uid);
    this.deleted.add(uid);
    await this.persistState();
    await this.scheduleFlushSoon();
    this.broadcast({ type: 'presence:remove', uid });
  }

  private async removeIfLastSocket(uid: string, except?: WebSocket): Promise<void> {
    const others = this.ctx.getWebSockets(uid).filter((ws) => ws !== except);
    if (others.length === 0) await this.removePresenceFor(uid);
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.endsWith('/internal/activity')) {
      if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });
      const body = (await request.json().catch(() => null)) as { activity?: ActivityDto } | null;
      if (!body?.activity) return new Response('Bad activity', { status: 400 });
      this.broadcast({ type: 'activity', activity: body.activity });
      return Response.json({ ok: true });
    }

    if ((request.headers.get('Upgrade') ?? '').toLowerCase() !== 'websocket') {
      return new Response('WebSocket upgrade required.', { status: 400 });
    }
    const uid = request.headers.get('x-arvify-uid');
    if (!uid) return new Response('Unauthorized', { status: 401 });

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair) as [WebSocket, WebSocket];
    const presence = await this.ctx.blockConcurrencyWhile(async () => {
      const loaded = await this.load();
      this.pruneStale();
      return [...loaded.values()];
    });
    this.ctx.acceptWebSocket(server, [uid]);
    const name = request.headers.get('x-arvify-name') ?? undefined;
    const email = request.headers.get('x-arvify-email') ?? undefined;
    server.serializeAttachment({ uid, ...(name ? { name } : {}), ...(email ? { email } : {}) } satisfies SocketAttachment);

    let activity: ActivityDto[] = [];
    const wsId = this.workspaceId();
    if (wsId) {
      try {
        activity = await this.repo().listActivity(wsId, 40);
      } catch {
        activity = [];
      }
    }
    server.send(JSON.stringify({ type: 'snapshot', presence, activity } satisfies ServerMessage));
    await this.scheduleFlushSoon();
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    const attachment = this.attachmentOf(ws);
    if (!attachment) return;
    let parsed: unknown;
    try {
      parsed = JSON.parse(typeof message === 'string' ? message : new TextDecoder().decode(message)) as unknown;
    } catch {
      return;
    }
    if (!parsed || typeof parsed !== 'object') return;
    const candidate = parsed as { type?: unknown; presence?: unknown };

    if (candidate.type === 'ping') {
      const presence = await this.load();
      const existing = presence.get(attachment.uid);
      if (existing) {
        const refreshed = { ...existing, lastActiveAt: new Date().toISOString() };
        presence.set(attachment.uid, refreshed);
      }
      try {
        ws.send(JSON.stringify({ type: 'pong' } satisfies ServerMessage));
      } catch {
        // Close handler prunes.
      }
      return;
    }

    if (candidate.type === 'leave') {
      await this.removeIfLastSocket(attachment.uid, ws);
      return;
    }

    if (candidate.type !== 'presence') return;
    const parsedPresence = upsertPresenceSchema.safeParse(candidate.presence ?? {});
    if (!parsedPresence.success) return;
    const body = parsedPresence.data;
    const dto: PresenceDto = {
      uid: attachment.uid,
      displayName: (body.displayName || attachment.name || 'Collaborator').slice(0, 100),
      avatar: body.avatar ?? null,
      workflowId: body.workflowId ?? null,
      workflowName: body.workflowName ?? null,
      mode: body.mode ?? 'viewing',
      lastActiveAt: new Date().toISOString()
    };
    const presence = await this.load();
    this.pruneStale();
    presence.set(dto.uid, dto);
    this.dirty.add(dto.uid);
    this.deleted.delete(dto.uid);
    await this.persistState();
    await this.scheduleFlushSoon();
    this.broadcast({ type: 'presence:upsert', presence: dto });
  }

  async webSocketClose(ws: WebSocket): Promise<void> {
    const attachment = this.attachmentOf(ws);
    if (attachment) await this.removeIfLastSocket(attachment.uid, ws);
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    const attachment = this.attachmentOf(ws);
    if (attachment) await this.removeIfLastSocket(attachment.uid, ws);
  }

  async alarm(): Promise<void> {
    const presence = await this.load();
    const pruned = this.pruneStale();
    for (const uid of pruned) {
      this.broadcast({ type: 'presence:remove', uid });
    }
    const wsId = this.workspaceId();
    if (wsId && this.env.DB) {
      const repo = this.repo();
      const remainingDeletes = new Set<string>();
      for (const uid of this.deleted) {
        try {
          await repo.deletePresence(wsId, uid);
        } catch {
          remainingDeletes.add(uid);
        }
      }
      this.deleted = remainingDeletes;
      for (const uid of [...this.dirty]) {
        const row = presence.get(uid);
        if (!row) {
          this.dirty.delete(uid);
          continue;
        }
        try {
          await repo.upsertPresence(wsId, row);
          this.dirty.delete(uid);
        } catch {
          // Keep dirty; next alarm retries.
        }
      }
    } else {
      this.dirty.clear();
      this.deleted.clear();
    }
    await this.persistState();
    if (this.ctx.getWebSockets().length > 0 || this.dirty.size > 0 || this.deleted.size > 0) {
      await this.ctx.storage.setAlarm(Date.now() + FLUSH_MS);
    }
  }
}
