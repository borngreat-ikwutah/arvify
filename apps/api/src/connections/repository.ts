import { randomUUID } from 'node:crypto';
import { and, desc, eq } from 'drizzle-orm';
import { ensureDbUser, type Database } from '@arvify/db/client';
import { connections } from '@arvify/db/schema/connections';
import {
  buildMaskedFields,
  decryptSecretPayload,
  encryptSecretPayload,
  getEncryptionKey,
} from './crypto';

/**
 * Owner-scoped CRUD for saved connections (PRD §8.5/§9). Secrets are only
 * ever stored AES-256-GCM encrypted in `encryptedPayload`; every function
 * returning a record exposes `maskedFields` previews only — raw secrets
 * must never appear in a route response. Server-only.
 */

export interface ConnectionRecord {
  id: string;
  ownerId: string;
  appId: string;
  name: string;
  maskedFields: Record<string, string>;
  createdAt: string;
  updatedAt: string;
}

export interface CreateConnectionInput {
  appId: string;
  name: string;
  payload: Record<string, unknown>;
}

type ConnectionRow = typeof connections.$inferSelect;

function toRecord(row: ConnectionRow): ConnectionRecord {
  const masked = (
    row.maskedFields && typeof row.maskedFields === 'object' && !Array.isArray(row.maskedFields)
      ? row.maskedFields
      : {}
  ) as Record<string, string>;
  return {
    id: row.id,
    ownerId: row.ownerId,
    appId: row.appId,
    name: row.name,
    maskedFields: masked,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export interface ConnectionsRepository {
  createConnection(ownerId: string, input: CreateConnectionInput, profile?: { displayName?: string; email?: string }): Promise<ConnectionRecord>;
  listConnections(ownerId: string): Promise<ConnectionRecord[]>;
  getConnection(ownerId: string, connectionId: string): Promise<ConnectionRecord | null>;
  renameConnection(ownerId: string, connectionId: string, name: string): Promise<ConnectionRecord | null>;
  deleteConnection(ownerId: string, connectionId: string): Promise<boolean>;
  getConnectionSecretPayload(ownerId: string, connectionId: string): Promise<Record<string, unknown> | null>;
}

export function createConnectionsRepository(database: Database): ConnectionsRepository {
  async function createConnection(
    ownerId: string,
    input: CreateConnectionInput,
    profile?: { displayName?: string; email?: string },
  ): Promise<ConnectionRecord> {
    await ensureDbUser(ownerId, profile, database);
    const db = database;
    const now = new Date().toISOString();
    const [inserted] = await db
      .insert(connections)
      .values({
        id: randomUUID(),
        ownerId,
        appId: input.appId,
        name: input.name,
        encryptedPayload: encryptSecretPayload(input.payload, getEncryptionKey()),
        maskedFields: buildMaskedFields(input.payload),
        createdAt: now,
        updatedAt: now,
      })
      .returning();
    if (!inserted) throw new Error('Insert returned no row.');
    return toRecord(inserted);
  }

  async function listConnections(ownerId: string): Promise<ConnectionRecord[]> {
    const rows = await database
      .select()
      .from(connections)
      .where(eq(connections.ownerId, ownerId))
      .orderBy(desc(connections.createdAt));
    return rows.map(toRecord);
  }

  async function getConnection(
    ownerId: string,
    connectionId: string,
  ): Promise<ConnectionRecord | null> {
    const [row] = await database
      .select()
      .from(connections)
      .where(and(eq(connections.ownerId, ownerId), eq(connections.id, connectionId)))
      .limit(1);
    return row ? toRecord(row) : null;
  }

  /** Rename only — secret rotation is a separate, out-of-scope operation. */
  async function renameConnection(
    ownerId: string,
    connectionId: string,
    name: string,
  ): Promise<ConnectionRecord | null> {
    const [updated] = await database
      .update(connections)
      .set({ name, updatedAt: new Date().toISOString() })
      .where(and(eq(connections.ownerId, ownerId), eq(connections.id, connectionId)))
      .returning();
    return updated ? toRecord(updated) : null;
  }

  async function deleteConnection(ownerId: string, connectionId: string): Promise<boolean> {
    const deleted = await database
      .delete(connections)
      .where(and(eq(connections.ownerId, ownerId), eq(connections.id, connectionId)))
      .returning({ id: connections.id });
    return deleted.length > 0;
  }

  /**
   * Server-only: decrypt a connection's payload for internal use (e.g. a
   * future test-connection/execute call). Throws when the row is missing or
   * the ciphertext fails authentication. Never expose this via a route.
   */
  async function getConnectionSecretPayload(
    ownerId: string,
    connectionId: string,
  ): Promise<Record<string, unknown> | null> {
    const [row] = await database
      .select({ encryptedPayload: connections.encryptedPayload })
      .from(connections)
      .where(and(eq(connections.ownerId, ownerId), eq(connections.id, connectionId)))
      .limit(1);
    if (!row) return null;
    return decryptSecretPayload<Record<string, unknown>>(row.encryptedPayload, getEncryptionKey());
  }

  return { createConnection, listConnections, getConnection, renameConnection, deleteConnection, getConnectionSecretPayload };
}
