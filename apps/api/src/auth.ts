import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { bearer } from 'better-auth/plugins';
import { getDb, isDbConfigured } from '@arvify/db/client';
import * as schema from '@arvify/db/schema';

/**
 * Better Auth server instance (replaces Firebase Auth on the API).
 * Lazy: constructing it requires DATABASE_URL, so routes must check
 * isDbConfigured() first and fail closed with 503 like the web routes did.
 * Runs on Bun locally and on Cloudflare Workers (no Node-only APIs).
 */
function createAuth() {
  return betterAuth({
    appName: 'Arvify',
    secret: process.env.BETTER_AUTH_SECRET,
    baseURL: process.env.BETTER_AUTH_URL,
    trustedOrigins: [
      process.env.WEB_ORIGIN ?? 'http://localhost:3000',
    ],
    database: drizzleAdapter(getDb(), {
      provider: 'sqlite',
      // The adapter looks tables up by Better Auth model name
      // (user/session/account/verification); our tables export as authUser*.
      schema: {
        user: schema.authUsers,
        session: schema.authSessions,
        account: schema.authAccounts,
        verification: schema.authVerifications,
      },
    }),
    emailAndPassword: { enabled: true },
    // Lets the web Worker verify sessions with an Authorization bearer token
    // instead of the api-domain cookie, which never reaches the web origin.
    plugins: [bearer()],
  });
}

type AuthInstance = ReturnType<typeof createAuth>;
let instance: AuthInstance | null = null;

export function getAuth(): AuthInstance {
  if (instance) return instance;
  if (!isDbConfigured()) {
    throw new Error('DATABASE_URL is required for Better Auth.');
  }
  instance = createAuth();
  return instance;
}

export interface VerifiedCaller {
  uid: string;
  email?: string;
  emailVerified: boolean;
  name?: string;
}

/** Resolve the Better Auth session for a request, or null when signed out. */
export async function getCaller(request: Request): Promise<VerifiedCaller | null> {
  if (!isDbConfigured()) return null;
  try {
    const session = await getAuth().api.getSession({ headers: request.headers });
    const user = session?.user;
    if (!user) return null;
    return {
      uid: user.id,
      email: user.email,
      emailVerified: Boolean(user.emailVerified),
      name: user.name,
    };
  } catch {
    return null;
  }
}
