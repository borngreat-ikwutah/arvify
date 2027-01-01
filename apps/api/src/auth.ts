import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { bearer } from 'better-auth/plugins';
import { getDb, isDbConfigured } from '@arvify/db/client';
import * as schema from '@arvify/db/schema';
import { sendWaitlistMail } from './waitlist/mail';

/**
 * Better Auth server instance (replaces Firebase Auth on the API).
 * Lazy: constructing it requires DATABASE_URL, so routes must check
 * isDbConfigured() first and fail closed with 503 like the web routes did.
 * Runs on Bun locally and on Cloudflare Workers (no Node-only APIs).
 */
function createAuth() {
  const googleClientId = process.env.GOOGLE_CLIENT_ID;
  const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET;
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
    ...(googleClientId && googleClientSecret
      ? {
          socialProviders: {
            google: {
              clientId: googleClientId,
              clientSecret: googleClientSecret,
            },
          },
        }
      : {}),
    emailAndPassword: {
      enabled: true,
      sendResetPassword: async ({ user, url }) => {
        const apiKey = process.env.RESEND_API_KEY;
        const from = process.env.MAIL_FROM;
        if (!apiKey || !from) {
          console.warn('[auth] password reset mail not configured; skipping reset email.');
          return;
        }
        const sent = await sendWaitlistMail(
          { apiKey, from },
          user.email,
          'Reset your Arvify password',
          `We received a request to reset your Arvify password.\n\nOpen this link to choose a new password:\n${url}\n\nIf you did not request this, you can ignore this email.`
        );
        if (!sent.ok) {
          console.error(`[auth] password reset mail failed: provider status ${sent.providerStatus}`);
        }
      },
    },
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
