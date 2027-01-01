import React, { createContext, useContext, useMemo, useState } from 'react';
import { authClient, toSessionUser, type SessionUser } from './apiAuth';
import { generateInitialsAvatar } from '@/features/repository/versionControl';
import { UserProfile } from '@/shared/types/index';

export type AuthErrorReason =
  | 'popup_blocked'
  | 'cancelled'
  | 'unauthorized_domain'
  | 'network'
  | 'provider_disabled'
  | 'unknown'
  | null;

interface AuthContextType {
  user: SessionUser | null;
  userProfile: UserProfile | null;
  loading: boolean;
  error: string | null;
  errorReason: AuthErrorReason;
  loginWithEmail: (email: string, password: string) => Promise<boolean>;
  signupWithEmail: (name: string, email: string, password: string) => Promise<boolean>;
  sendPasswordReset: (email: string) => Promise<boolean>;
  logout: () => Promise<void>;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function mapAuthError(err: { code?: string; message?: string } | null, fallback: string): string {
  const code = String(err?.code || '').toUpperCase();
  if (code.includes('INVALID_EMAIL_OR_PASSWORD') || code.includes('INVALID_PASSWORD')) {
    return 'Email or password is incorrect. Check both and try again.';
  }
  if (code.includes('USER_ALREADY_EXISTS') || code.includes('EMAIL_ALREADY')) {
    return 'An account with this email already exists. Try signing in instead.';
  }
  if (code.includes('PASSWORD_TOO_WEAK') || code.includes('PASSWORD_TOO_SHORT')) {
    return 'Password is too weak. Use at least 8 characters.';
  }
  if (code.includes('INVALID_EMAIL')) {
    return 'That email address does not look valid.';
  }
  if (code.includes('TOO_MANY_REQUESTS')) {
    return 'Too many attempts. Wait a few minutes and try again.';
  }
  return fallback;
}

function toUserProfile(user: SessionUser): UserProfile {
  const displayName = (user.name || user.email.split('@')[0] || 'Arvify Builder').slice(0, 120);
  return {
    id: user.id,
    name: displayName,
    username: user.email.split('@')[0] || `builder_${user.id.substring(0, 6)}`,
    email: user.email,
    avatar: user.image || generateInitialsAvatar(displayName),
    role: 'Automation Builder',
    reputation: 250,
    bio: 'Building automated workflows and AI assistants in Arvify.',
    badges: ['Verified Builder'],
    skills: ['Workflows', 'AI Assistants'],
    contributionsCount: 1
  };
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const session = authClient.useSession();
  const [error, setError] = useState<string | null>(null);
  const [errorReason, setErrorReason] = useState<AuthErrorReason>(null);

  const user = useMemo(
    () => (session.data?.user ? toSessionUser(session.data.user) : null),
    [session.data]
  );
  const userProfile = useMemo(() => (user ? toUserProfile(user) : null), [user]);

  const loginWithEmail = async (email: string, password: string): Promise<boolean> => {
    setError(null);
    setErrorReason(null);
    try {
      const res = await authClient.signIn.email({ email: email.trim(), password });
      if (res.error) {
        setError(mapAuthError(res.error, 'Could not sign in right now. Please try again.'));
        return false;
      }
      return true;
    } catch {
      setError('Could not sign in right now. Check your connection and try again.');
      return false;
    }
  };

  const signupWithEmail = async (name: string, email: string, password: string): Promise<boolean> => {
    setError(null);
    setErrorReason(null);
    try {
      const res = await authClient.signUp.email({
        email: email.trim(),
        password,
        name: name.trim() || email.trim().split('@')[0]
      });
      if (res.error) {
        setError(mapAuthError(res.error, 'Could not create your account right now. Please try again.'));
        return false;
      }
      return true;
    } catch {
      setError('Could not create your account right now. Check your connection and try again.');
      return false;
    }
  };

  const sendPasswordReset = async (email: string): Promise<boolean> => {
    setError(null);
    setErrorReason(null);
    try {
      const res = await authClient.requestPasswordReset({ email: email.trim() });
      if (res.error) {
        setError(mapAuthError(res.error, 'Could not send a reset link right now. Please try again.'));
        return false;
      }
      return true;
    } catch {
      setError('Could not send a reset link right now. Check your connection and try again.');
      return false;
    }
  };

  const logout = async () => {
    try {
      await authClient.signOut();
    } catch {
      // Ignore logout errors
    }
  };

  const clearError = () => {
    setError(null);
    setErrorReason(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        userProfile,
        loading: session.isPending,
        error,
        errorReason,
        loginWithEmail,
        signupWithEmail,
        sendPasswordReset,
        logout,
        clearError
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
