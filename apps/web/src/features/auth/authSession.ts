import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth } from '@/shared/platform/firebase';

/**
 * Single-read session probe for route guards (TanStack beforeLoad).
 * Resolves with the first auth-state emission; concurrent callers share
 * one in-flight promise instead of each subscribing separately.
 */
let inFlight: Promise<User | null> | null = null;

export function getCurrentUserOnce(): Promise<User | null> {
  if (!inFlight) {
    inFlight = new Promise<User | null>((resolve) => {
      const unsubscribe = onAuthStateChanged(
        auth,
        (user) => {
          unsubscribe();
          inFlight = null;
          resolve(user);
        },
        () => {
          inFlight = null;
          resolve(null);
        },
      );
    });
  }
  return inFlight;
}

/** Only same-origin absolute paths are valid post-login targets. */
export function sanitizeRedirect(value: unknown, fallback = '/app'): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return fallback;
  return trimmed;
}
