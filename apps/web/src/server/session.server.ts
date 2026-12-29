export interface VerifiedCaller {
  uid: string;
  email?: string;
  emailVerified: boolean;
  name?: string;
}

function apiBaseUrl(): string {
  return (
    process.env.API_BASE_URL ??
    (import.meta.env.VITE_API_URL as string | undefined) ??
    'https://arvify-api.arvify.workers.dev'
  ).replace(/\/$/, '');
}

/**
 * Verifies a Better Auth session by forwarding the caller's credentials to
 * the api session probe. The session cookie lives on the api domain, so
 * browser requests to web routes carry the bearer token instead
 * (see authedFetch).
 */
export async function verifySessionBearer(request: Request): Promise<VerifiedCaller | null> {
  const headers: Record<string, string> = {};
  const authorization = request.headers.get('authorization');
  const cookie = request.headers.get('cookie');
  if (authorization) headers.authorization = authorization;
  if (cookie) headers.cookie = cookie;
  if (!authorization && !cookie) return null;
  try {
    const res = await fetch(`${apiBaseUrl()}/api/session`, {
      headers,
      signal: AbortSignal.timeout(10_000)
    });
    if (!res.ok) return null;
    const body = (await res.json().catch(() => null)) as {
      user?: { uid?: string; email?: string; emailVerified?: boolean; name?: string } | null;
    } | null;
    const user = body?.user;
    if (!user?.uid) return null;
    return {
      uid: user.uid,
      email: typeof user.email === 'string' ? user.email.trim().toLowerCase() : undefined,
      emailVerified: Boolean(user.emailVerified),
      name: typeof user.name === 'string' ? user.name : undefined
    };
  } catch {
    return null;
  }
}
