/**
 * Arvify Connections Service — Abstraction Layer
 *
 * IMPORTANT ARCHITECTURE NOTE:
 * This service is the SINGLE abstraction layer for saving, reading, renaming,
 * and deleting app connections (Telegram bot tokens, SMTP credentials, Slack
 * webhook URLs, HTTP API keys, etc.).
 *
 * Currently, credentials are stored in IN-MEMORY / MOCK storage inside this
 * module only (never written to localStorage, never returned in full after
 * saving, never logged to the console, and never embedded in exported workflow JSON).
 *
 * To swap in a real encrypted backend later (e.g. KMS-backed REST API routes
 * like GET/POST/PATCH/DELETE /api/connections), replace the internal store
 * operations below while keeping the exported function signatures and
 * `ConnectionRecord` shape unchanged.
 */

import {
  APP_CATALOG,
  AppCredentialType,
  CREDENTIAL_SCHEMAS,
  CredentialFieldDefinition,
  getAppById
} from '../data/appCatalog';

export type ConnectionStatus = 'connected' | 'unverified' | 'error';

/**
 * Public, safe-to-display connection record.
 * Raw secrets are NEVER included on this object — only masked previews.
 */
export interface ConnectionRecord {
  id: string;
  name: string;
  appId: string;
  appName: string;
  credentialType: AppCredentialType;
  status: ConnectionStatus;
  /** Non-secret metadata such as SMTP host/port/user or optional base URL */
  publicFields: Record<string, string>;
  /** Masked preview strings for secret fields (e.g. "••••••7890") */
  maskedSecrets: Record<string, string>;
  createdAt: string;
  updatedAt: string;
}

export interface CreateConnectionInput {
  name: string;
  appId: string;
  fields: Record<string, string>;
}

/**
 * Internal in-memory secret store.
 * Never exported, never serialized, and never printed to the console.
 */
interface StoredConnectionSecret {
  record: ConnectionRecord;
  /** Ephemeral in-memory only; replace with encrypted backend storage in production. */
  _rawSecrets: Record<string, string>;
}

const memoryStore = new Map<string, StoredConnectionSecret>();
const listeners = new Set<() => void>();

function notifyListeners(): void {
  listeners.forEach((cb) => {
    try {
      cb();
    } catch {
      // Ignore subscriber errors
    }
  });
}

/**
 * Produces a safe masked display string for any secret value.
 * Always hides the vast majority of the value and never reveals full short tokens.
 */
export function maskSecretValue(value: string): string {
  const trimmed = String(value || '').trim();
  if (!trimmed) return '••••••••';
  if (trimmed.length <= 6) {
    return '••••••••';
  }
  const tail = trimmed.slice(-4);
  return `••••••••${tail}`;
}

export function getCredentialSchemaForApp(appId: string): {
  credentialType: AppCredentialType;
  label: string;
  description: string;
  fields: CredentialFieldDefinition[];
} | null {
  const app = getAppById(appId);
  if (!app || app.credentialType === 'none' || app.credentialType === 'oauth') {
    return null;
  }
  const schema = CREDENTIAL_SCHEMAS[app.credentialType];
  if (!schema) return null;
  return {
    credentialType: app.credentialType,
    ...schema
  };
}

/**
 * Returns apps that support creating reusable connections.
 */
export function getConnectableApps() {
  return APP_CATALOG.filter(
    (app) => !app.comingSoon && app.credentialType !== 'none' && app.credentialType !== 'oauth'
  );
}

/**
 * List all saved connections (safe metadata + masked secret previews only).
 */
export function listConnections(appId?: string): ConnectionRecord[] {
  const all = Array.from(memoryStore.values())
    .map((entry) => ({
      ...entry.record,
      publicFields: { ...entry.record.publicFields },
      maskedSecrets: { ...entry.record.maskedSecrets }
    }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  if (appId) {
    return all.filter((c) => c.appId === appId);
  }
  return all;
}

/**
 * Fetch a single connection's safe record by ID (never returns raw secrets).
 */
export function getConnectionById(id?: string | null): ConnectionRecord | undefined {
  if (!id) return undefined;
  const entry = memoryStore.get(id);
  if (!entry) return undefined;
  return {
    ...entry.record,
    publicFields: { ...entry.record.publicFields },
    maskedSecrets: { ...entry.record.maskedSecrets }
  };
}

/**
 * Create a new connection, immediately masking secret values.
 * Returns ONLY the safe ConnectionRecord (no raw secret values).
 */
export function createConnection(input: CreateConnectionInput): {
  ok: boolean;
  connection?: ConnectionRecord;
  error?: string;
} {
  const app = getAppById(input.appId);
  if (!app) {
    return { ok: false, error: 'Selected app was not found in the catalog.' };
  }
  const schema = getCredentialSchemaForApp(input.appId);
  if (!schema) {
    return { ok: false, error: `${app.name} does not require a saved connection.` };
  }

  const cleanName = input.name.trim();
  if (!cleanName) {
    return { ok: false, error: 'Please give this connection a name.' };
  }

  const publicFields: Record<string, string> = {};
  const maskedSecrets: Record<string, string> = {};
  const rawSecrets: Record<string, string> = {};

  for (const field of schema.fields) {
    const val = String(input.fields[field.key] || '').trim();
    if (field.required && !val) {
      return { ok: false, error: `${field.label} is required.` };
    }
    if (!val) continue;

    if (field.isSecret) {
      rawSecrets[field.key] = val;
      maskedSecrets[field.key] = maskSecretValue(val);
    } else {
      publicFields[field.key] = val;
    }
  }

  const now = new Date().toISOString();
  const id = `conn_${app.id}_${Date.now()}_${Math.floor(Math.random() * 1000)}`;

  const record: ConnectionRecord = {
    id,
    name: cleanName,
    appId: app.id,
    appName: app.name,
    credentialType: app.credentialType,
    status: 'connected',
    publicFields,
    maskedSecrets,
    createdAt: now,
    updatedAt: now
  };

  memoryStore.set(id, {
    record,
    _rawSecrets: rawSecrets
  });
  notifyListeners();

  return {
    ok: true,
    connection: {
      ...record,
      publicFields: { ...record.publicFields },
      maskedSecrets: { ...record.maskedSecrets }
    }
  };
}

/**
 * Rename an existing connection.
 */
export function renameConnection(id: string, newName: string): {
  ok: boolean;
  connection?: ConnectionRecord;
  error?: string;
} {
  const entry = memoryStore.get(id);
  if (!entry) {
    return { ok: false, error: 'Connection not found.' };
  }
  const cleanName = newName.trim();
  if (!cleanName) {
    return { ok: false, error: 'Connection name cannot be empty.' };
  }

  entry.record = {
    ...entry.record,
    name: cleanName,
    updatedAt: new Date().toISOString()
  };
  notifyListeners();

  return {
    ok: true,
    connection: {
      ...entry.record,
      publicFields: { ...entry.record.publicFields },
      maskedSecrets: { ...entry.record.maskedSecrets }
    }
  };
}

/**
 * Delete a connection and wipe its in-memory secrets.
 */
export function deleteConnection(id: string): boolean {
  const entry = memoryStore.get(id);
  if (!entry) return false;
  // Clear references to raw secret strings
  Object.keys(entry._rawSecrets).forEach((k) => {
    entry._rawSecrets[k] = '';
    delete entry._rawSecrets[k];
  });
  const deleted = memoryStore.delete(id);
  if (deleted) notifyListeners();
  return deleted;
}

/**
 * Subscribe to connection list changes so Studio and Connected Apps stay in sync.
 */
export function subscribeConnections(callback: () => void): () => void {
  listeners.add(callback);
  return () => {
    listeners.delete(callback);
  };
}
