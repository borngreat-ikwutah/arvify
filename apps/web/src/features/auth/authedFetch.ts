import { authClient } from './apiAuth';
import { API_BASE_URL } from '@/shared/platform/apiClient';

/**
 * Attach the Better Auth bearer token. Web server routes verify it by
 * forwarding the header to the api get-session endpoint. The session
 * cookie lives on the api domain and never reaches this origin.
 */
export async function authedFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const session = await authClient.getSession();
  const token = session.data?.session?.token;
  if (!token) {
    throw new Error('Sign in to continue.');
  }
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (!headers.has('content-type')) headers.set('content-type', 'application/json');
  const url = input.startsWith('/api/') ? `${API_BASE_URL}${input}` : input;
  return fetch(url, { ...init, headers });
}
