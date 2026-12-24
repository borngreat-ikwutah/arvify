import { auth } from '@/shared/platform/firebase';

/**
 * Fetch wrapper that attaches the caller's Firebase ID token.
 * Throws when nobody is signed in — the gated /api routes reject anonymous calls.
 */
export async function authedFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) {
    throw new Error('Sign in to continue.');
  }
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${idToken}`);
  return fetch(input, { ...init, headers });
}
