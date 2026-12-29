import { createAuthClient } from 'better-auth/react';
import { API_BASE_URL } from '@/shared/platform/apiClient';

export const authClient = createAuthClient({ baseURL: API_BASE_URL });

/**
 * Transitional bridge. Web still uses Firebase Auth for Firestore and the
 * copilot routes. The Hono api uses Better Auth cookie sessions. An
 * email/password sign-in mirrors into the api (sign-in, or sign-up when the
 * api has no account yet) so credits and connections work in both. Delete
 * this once Firestore identity moves off Firebase. Google sign-in is
 * Firebase-only until Better Auth gets a Google provider.
 */
export async function signInApiSession(email: string, password: string, name?: string): Promise<void> {
  try {
    const signedIn = await authClient.signIn.email({ email, password });
    if (!signedIn.error) return;
    await authClient.signUp.email({ email, password, name: name?.trim() || email.split('@')[0] });
  } catch {
    // The api may be offline. Firebase sign-in already succeeded.
  }
}

export async function signOutApiSession(): Promise<void> {
  try {
    await authClient.signOut();
  } catch {
    // Ignore. The local session is gone either way on next api response.
  }
}
