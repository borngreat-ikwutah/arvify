import {
  APP_CATALOG,
  AppCredentialType,
  CREDENTIAL_SCHEMAS,
  CredentialFieldDefinition,
  getAppById
} from './appCatalog';
import { apiFetch } from '@/shared/platform/apiClient';

export type ConnectionStatus = 'connected' | 'unverified' | 'error';

export interface ConnectionRecord {
  id: string;
  name: string;
  appId: string;
  appName: string;
  credentialType: AppCredentialType;
  status: ConnectionStatus;
  publicFields: Record<string, string>;
  maskedSecrets: Record<string, string>;
  createdAt: string;
  updatedAt: string;
}

export interface CreateConnectionInput {
  name: string;
  appId: string;
  fields: Record<string, string>;
}

interface ApiConnection {
  id: string;
  name: string;
  appId: string;
  maskedFields: Record<string, string>;
  createdAt: string;
  updatedAt: string;
}

const cache = new Map<string, ConnectionRecord>();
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

export function maskSecretValue(value: string): string {
  const trimmed = String(value || '').trim();
  if (trimmed.length <= 6) return '••••••••';
  return `••••••••${trimmed.slice(-4)}`;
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

export function getConnectableApps() {
  return APP_CATALOG.filter(
    (app) => !app.comingSoon && app.credentialType !== 'none' && app.credentialType !== 'oauth'
  );
}

function toRecord(api: ApiConnection, publicFields: Record<string, string> = {}): ConnectionRecord {
  const app = getAppById(api.appId);
  const schema = getCredentialSchemaForApp(api.appId);
  const secretKeys = new Set(schema?.fields.filter((f) => f.isSecret).map((f) => f.key) ?? []);
  const maskedSecrets: Record<string, string> = {};
  for (const [key, value] of Object.entries(api.maskedFields ?? {})) {
    if (secretKeys.size === 0 || secretKeys.has(key)) maskedSecrets[key] = value;
  }
  return {
    id: api.id,
    name: api.name,
    appId: api.appId,
    appName: app?.name ?? api.appId,
    credentialType: app?.credentialType ?? 'apiKey',
    status: 'connected',
    publicFields,
    maskedSecrets,
    createdAt: api.createdAt,
    updatedAt: api.updatedAt
  };
}

export async function refreshConnections(): Promise<void> {
  try {
    const res = await apiFetch('/api/connections');
    if (res.status === 401) {
      cache.clear();
      notifyListeners();
      return;
    }
    if (!res.ok) return;
    const body = (await res.json()) as { connections: ApiConnection[] };
    cache.clear();
    for (const conn of body.connections) {
      const record = toRecord(conn);
      cache.set(record.id, record);
    }
    notifyListeners();
  } catch {
    // Api offline. Keep the last known cache.
  }
}

export function listConnections(appId?: string): ConnectionRecord[] {
  const all = Array.from(cache.values())
    .map((entry) => ({
      ...entry,
      publicFields: { ...entry.publicFields },
      maskedSecrets: { ...entry.maskedSecrets }
    }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  if (appId) {
    return all.filter((c) => c.appId === appId);
  }
  return all;
}

export function getConnectionById(id?: string | null): ConnectionRecord | undefined {
  if (!id) return undefined;
  const entry = cache.get(id);
  if (!entry) return undefined;
  return {
    ...entry,
    publicFields: { ...entry.publicFields },
    maskedSecrets: { ...entry.maskedSecrets }
  };
}

export async function createConnection(input: CreateConnectionInput): Promise<{
  ok: boolean;
  connection?: ConnectionRecord;
  error?: string;
}> {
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

  const payload: Record<string, string> = {};
  const publicFields: Record<string, string> = {};
  for (const field of schema.fields) {
    const val = String(input.fields[field.key] || '').trim();
    if (field.required && !val) {
      return { ok: false, error: `${field.label} is required.` };
    }
    if (!val) continue;
    payload[field.key] = val;
    if (!field.isSecret) publicFields[field.key] = val;
  }

  try {
    const res = await apiFetch('/api/connections', {
      method: 'POST',
      body: JSON.stringify({ appId: app.id, name: cleanName, payload })
    });
    const body = (await res.json().catch(() => ({}))) as {
      ok: boolean;
      error?: string;
      connection?: ApiConnection;
    };
    if (!res.ok || !body.connection) {
      return { ok: false, error: body.error || 'Could not save this connection. Sign in and try again.' };
    }
    const record = toRecord(body.connection, publicFields);
    cache.set(record.id, record);
    notifyListeners();
    return { ok: true, connection: { ...record } };
  } catch {
    return { ok: false, error: 'Could not reach the api. Is it running on port 8787?' };
  }
}

export async function renameConnection(id: string, newName: string): Promise<{
  ok: boolean;
  connection?: ConnectionRecord;
  error?: string;
}> {
  const cleanName = newName.trim();
  if (!cleanName) {
    return { ok: false, error: 'Connection name cannot be empty.' };
  }
  try {
    const res = await apiFetch(`/api/connections/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ name: cleanName })
    });
    const body = (await res.json().catch(() => ({}))) as {
      ok: boolean;
      error?: string;
      connection?: ApiConnection;
    };
    if (!res.ok || !body.connection) {
      return { ok: false, error: body.error || 'Connection not found.' };
    }
    const existing = cache.get(id);
    const record = toRecord(body.connection, existing?.publicFields ?? {});
    cache.set(record.id, record);
    notifyListeners();
    return { ok: true, connection: { ...record } };
  } catch {
    return { ok: false, error: 'Could not reach the api. Is it running on port 8787?' };
  }
}

export async function deleteConnection(id: string): Promise<boolean> {
  try {
    const res = await apiFetch(`/api/connections/${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (!res.ok) return false;
    const deleted = cache.delete(id);
    notifyListeners();
    return deleted;
  } catch {
    return false;
  }
}

export function subscribeConnections(callback: () => void): () => void {
  listeners.add(callback);
  return () => {
    listeners.delete(callback);
  };
}
