/**
 * Google Workspace access is not available yet. The previous implementation
 * depended on Firebase Auth popups for OAuth tokens. It returns to the
 * roadmap once sign-in runs on Better Auth OAuth. Every entry point keeps
 * its old signature so callers fail with a clear message instead of
 * breaking at import time.
 */

export const WORKSPACE_SCOPES: string[] = [
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/gmail.send',
  'https://www.googleapis.com/auth/spreadsheets'
];

const UNAVAILABLE = 'Google Workspace is not available yet.';

export function subscribeWorkspaceAuth(_callback: () => void): () => void {
  return () => {};
}

export function isWorkspaceConnected(): boolean {
  return false;
}

export function getWorkspaceUserEmail(): string | null {
  return null;
}

export function getWorkspaceAccessToken(): string | null {
  return null;
}

export function clearWorkspaceToken(): void {}

export async function connectGoogleWorkspace(): Promise<{
  email: string | null;
  accessToken: string;
}> {
  throw new Error(UNAVAILABLE);
}

export function disconnectGoogleWorkspace(): void {}

export async function listRecentGmailMessages(
  _query = '',
  _maxResults = 5
): Promise<{ messages: Array<{ id: string; subject: string; from: string; date: string; snippet: string }> }> {
  throw new Error(UNAVAILABLE);
}

export async function sendGmailMessage(_params: {
  to: string;
  subject: string;
  body: string;
}): Promise<{ id: string; threadId?: string; ok: boolean }> {
  throw new Error(UNAVAILABLE);
}

export async function getSpreadsheetMetadata(
  _spreadsheetId: string
): Promise<{ title: string; sheetNames: string[] }> {
  throw new Error(UNAVAILABLE);
}

export async function readSheetRange(
  _spreadsheetId: string,
  _range: string
): Promise<{ range: string; values: string[][] }> {
  throw new Error(UNAVAILABLE);
}

export async function appendSheetRow(_params: {
  spreadsheetId: string;
  sheetName: string;
  values: string[];
}): Promise<{ updatedRange: string; updatedRows: number; ok: boolean }> {
  throw new Error(UNAVAILABLE);
}
