import { createAuthClient } from 'better-auth/react';
import { API_BASE_URL } from '@/shared/platform/apiClient';

export const authClient = createAuthClient({ baseURL: API_BASE_URL });

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  image: string | null;
  emailVerified: boolean;
}

export function toSessionUser(user: {
  id: string;
  email: string;
  name: string;
  image?: string | null;
  emailVerified?: boolean;
}): SessionUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    image: user.image ?? null,
    emailVerified: Boolean(user.emailVerified)
  };
}
