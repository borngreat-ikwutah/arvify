/**
 * Google Workspace Client-Side Integration (Gmail & Google Sheets)
 *
 * Uses the EXISTING Firebase app/auth instance from `./firebase` (never calls
 * `initializeApp` a second time). The Google OAuth access token is cached
 * STRICTLY in memory and cleared on sign-out or 401 responses — never stored
 * in localStorage or sessionStorage.
 */

import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup } from 'firebase/auth';
import { auth } from '../../shared/platform/firebase';

export const WORKSPACE_SCOPES: string[] = [
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/gmail.send',
  'https://www.googleapis.com/auth/spreadsheets'
];

const workspaceProvider = new GoogleAuthProvider();
WORKSPACE_SCOPES.forEach((scope) => workspaceProvider.addScope(scope));
workspaceProvider.setCustomParameters({ prompt: 'select_account' });

// In-memory token state only — NEVER persisted to localStorage/sessionStorage
let cachedAccessToken: string | null = null;
let cachedUserEmail: string | null = null;
let isConnecting = false;
const listeners = new Set<() => void>();

function notifyListeners() {
  listeners.forEach((cb) => {
    try {
      cb();
    } catch {
      // Ignore subscriber errors
    }
  });
}

// Clear cached access token when Firebase user signs out
onAuthStateChanged(auth, (user) => {
  if (!user && !isConnecting) {
    cachedAccessToken = null;
    cachedUserEmail = null;
    notifyListeners();
  } else if (user && cachedAccessToken) {
    cachedUserEmail = user.email || cachedUserEmail;
    notifyListeners();
  }
});

export function subscribeWorkspaceAuth(callback: () => void): () => void {
  listeners.add(callback);
  return () => {
    listeners.delete(callback);
  };
}

export function isWorkspaceConnected(): boolean {
  return Boolean(cachedAccessToken);
}

export function getWorkspaceUserEmail(): string | null {
  return cachedUserEmail;
}

export function getWorkspaceAccessToken(): string | null {
  return cachedAccessToken;
}

export function clearWorkspaceToken(): void {
  cachedAccessToken = null;
  cachedUserEmail = null;
  notifyListeners();
}

/**
 * Triggers the Google Sign-In popup requesting Gmail & Sheets permissions.
 * Must be called from a user click handler.
 */
export async function connectGoogleWorkspace(): Promise<{
  email: string | null;
  accessToken: string;
}> {
  isConnecting = true;
  try {
    const result = await signInWithPopup(auth, workspaceProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Google did not return an access token. Please try connecting again.');
    }
    cachedAccessToken = credential.accessToken;
    cachedUserEmail = result.user.email || null;
    notifyListeners();
    return { email: cachedUserEmail, accessToken: cachedAccessToken };
  } finally {
    isConnecting = false;
  }
}

export function disconnectGoogleWorkspace(): void {
  clearWorkspaceToken();
}

function requireToken(): string {
  if (!cachedAccessToken) {
    throw new Error('Google Workspace is not connected. Sign in with Google first.');
  }
  return cachedAccessToken;
}

async function workspaceFetch(url: string, options: RequestInit = {}): Promise<any> {
  const token = requireToken();
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(options.headers || {})
    }
  });

  if (res.status === 401) {
    clearWorkspaceToken();
    throw new Error('Your Google session expired. Please reconnect with Google.');
  }

  const text = await res.text();
  let json: any = null;
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    json = { raw: text };
  }

  if (!res.ok) {
    const msg = json?.error?.message || `Google API request failed (${res.status}).`;
    throw new Error(msg);
  }
  return json;
}

function encodeBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * List recent Gmail messages (metadata only for lightweight previews).
 */
export async function listRecentGmailMessages(
  query = '',
  maxResults = 5
): Promise<{ messages: Array<{ id: string; subject: string; from: string; date: string; snippet: string }> }> {
  const qParam = query.trim() ? `&q=${encodeURIComponent(query.trim())}` : '';
  const listRes = await workspaceFetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=${Math.min(maxResults, 10)}${qParam}`
  );
  const refs: Array<{ id: string }> = listRes?.messages || [];
  if (refs.length === 0) {
    return { messages: [] };
  }

  const details = await Promise.all(
    refs.map(async (ref) => {
      const msg = await workspaceFetch(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(
          ref.id
        )}?format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=Date`
      );
      const headers: Array<{ name: string; value: string }> = msg?.payload?.headers || [];
      const getHeader = (name: string) =>
        headers.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value || '';
      return {
        id: ref.id,
        subject: getHeader('Subject') || '(No subject)',
        from: getHeader('From') || 'Unknown sender',
        date: getHeader('Date') || '',
        snippet: msg?.snippet || ''
      };
    })
  );

  return { messages: details };
}

/**
 * Send an email through the connected user's Gmail account.
 * CALLER MUST obtain explicit user confirmation before invoking this function.
 */
export async function sendGmailMessage(params: {
  to: string;
  subject: string;
  body: string;
}): Promise<{ id: string; threadId?: string; ok: boolean }> {
  const cleanTo = params.to.trim();
  const cleanSubject = params.subject.trim();
  if (!cleanTo || !cleanSubject) {
    throw new Error('Recipient email and subject are required.');
  }

  const mime = [
    `To: ${cleanTo}`,
    `Subject: ${cleanSubject}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    '',
    params.body || ''
  ].join('\r\n');

  const raw = encodeBase64Url(mime);
  const data = await workspaceFetch(
    'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
    {
      method: 'POST',
      body: JSON.stringify({ raw })
    }
  );
  return {
    id: data.id || '',
    threadId: data.threadId,
    ok: true
  };
}

/**
 * Fetches spreadsheet metadata so we never hardcode "Sheet1".
 */
export async function getSpreadsheetMetadata(spreadsheetId: string): Promise<{
  title: string;
  sheetNames: string[];
}> {
  const cleanId = spreadsheetId.trim();
  if (!cleanId) throw new Error('Spreadsheet ID is required.');
  const data = await workspaceFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      cleanId
    )}?fields=properties.title,sheets.properties.title`
  );
  const title = data?.properties?.title || 'Untitled Spreadsheet';
  const sheetNames: string[] = (data?.sheets || [])
    .map((s: any) => s?.properties?.title)
    .filter(Boolean);
  return { title, sheetNames };
}

/**
 * Reads values from a spreadsheet range.
 */
export async function readSheetRange(
  spreadsheetId: string,
  range: string
): Promise<{ range: string; values: string[][] }> {
  const cleanId = spreadsheetId.trim();
  const cleanRange = range.trim();
  if (!cleanId || !cleanRange) {
    throw new Error('Spreadsheet ID and range are required.');
  }
  const data = await workspaceFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      cleanId
    )}/values/${encodeURIComponent(cleanRange)}`
  );
  return {
    range: data?.range || cleanRange,
    values: Array.isArray(data?.values) ? data.values : []
  };
}

/**
 * Appends a row to a Google Sheet.
 * CALLER MUST obtain explicit user confirmation before invoking this function.
 */
export async function appendSheetRow(params: {
  spreadsheetId: string;
  sheetName: string;
  values: string[];
}): Promise<{ updatedRange: string; updatedRows: number; ok: boolean }> {
  const cleanId = params.spreadsheetId.trim();
  const cleanSheet = params.sheetName.trim();
  if (!cleanId || !cleanSheet) {
    throw new Error('Spreadsheet ID and sheet tab name are required.');
  }
  const data = await workspaceFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      cleanId
    )}/values/${encodeURIComponent(cleanSheet)}:append?valueInputOption=USER_ENTERED`,
    {
      method: 'POST',
      body: JSON.stringify({
        values: [params.values]
      })
    }
  );
  return {
    updatedRange: data?.updates?.updatedRange || cleanSheet,
    updatedRows: data?.updates?.updatedRows || 1,
    ok: true
  };
}
