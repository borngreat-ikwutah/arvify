import type { Database } from '@arvify/db/client';
import type { VerifiedCaller } from '../auth';

export interface Bindings {
  DB: D1Database;
  REALTIME?: DurableObjectNamespace;
  BETTER_AUTH_SECRET: string;
  BETTER_AUTH_URL: string;
  WEB_ORIGIN: string;
  CONNECTIONS_ENCRYPTION_KEY: string;
  ADMIN_EMAILS?: string;
  RESEND_API_KEY?: string;
  MAIL_FROM?: string;
}

export type AppEnv = {
  Bindings: Bindings;
  Variables: {
    caller: VerifiedCaller;
    db: Database | undefined;
    requestId: string;
  };
};
