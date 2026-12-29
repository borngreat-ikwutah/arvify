import { authClient, toSessionUser, type SessionUser } from './apiAuth';

/** Single-read session probe for route guards (TanStack beforeLoad). */
export function getCurrentUserOnce(): Promise<SessionUser | null> {
  return authClient
    .getSession()
    .then((session) => (session.data?.user ? toSessionUser(session.data.user) : null))
    .catch(() => null);
}

/** Only same-origin absolute paths are valid post-login targets. */
export function sanitizeRedirect(value: unknown, fallback = '/app'): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return fallback;
  return trimmed;
}
