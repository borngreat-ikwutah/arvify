import React, { createContext, useContext, useEffect, useState, useRef } from 'react';
import {
  User as FirebaseUser,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as fbSignOut,
  updateProfile
} from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { auth, db, googleProvider } from '@/shared/platform/firebase';
import { signInApiSession, signOutApiSession } from './apiAuth';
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
  firebaseUser: FirebaseUser | null;
  userProfile: UserProfile | null;
  loading: boolean;
  error: string | null;
  errorReason: AuthErrorReason;
  loginWithGoogle: () => Promise<boolean>;
  loginWithEmail: (email: string, password: string) => Promise<boolean>;
  signupWithEmail: (name: string, email: string, password: string) => Promise<boolean>;
  sendPasswordReset: (email: string) => Promise<boolean>;
  logout: () => Promise<void>;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function mapFirebaseAuthError(err: any): { message: string; reason: AuthErrorReason } {
  const code = String(err?.code || '').toLowerCase();
  const rawMessage = String(err?.message || '').toLowerCase();

  if (code === 'auth/popup-blocked' || rawMessage.includes('popup-blocked')) {
    return {
      reason: 'popup_blocked',
      message:
        'Your browser blocked the Google sign-in window. Allow popups for this site or open Arvify in a new tab to sign in.'
    };
  }

  if (
    code === 'auth/popup-closed-by-user' ||
    code === 'auth/cancelled-popup-request' ||
    rawMessage.includes('popup-closed-by-user') ||
    rawMessage.includes('cancelled-popup-request')
  ) {
    return {
      reason: 'cancelled',
      message: 'Google sign-in was closed before finishing. Click "Continue with Google" to try again.'
    };
  }

  if (code === 'auth/unauthorized-domain' || rawMessage.includes('unauthorized-domain')) {
    return {
      reason: 'unauthorized_domain',
      message:
        'Google sign-in is only enabled on approved app URLs (such as localhost or your published Arvify link). Open the app from that URL to sign in.'
    };
  }

  if (code === 'auth/network-request-failed' || rawMessage.includes('network-request-failed')) {
    return {
      reason: 'network',
      message: 'Could not reach Google sign-in right now. Check your connection and try again.'
    };
  }

  if (
    code === 'auth/operation-not-allowed' ||
    code === 'auth/admin-restricted-operation' ||
    rawMessage.includes('operation-not-allowed') ||
    rawMessage.includes('admin-restricted-operation')
  ) {
    return {
      reason: 'provider_disabled',
      message: 'That sign-in method is not enabled for this workspace. Please use "Continue with Google" instead.'
    };
  }

  if (rawMessage.includes('internal assertion failed')) {
    return {
      reason: 'popup_blocked',
      message:
        'Sign-in could not open inside this embedded window. Try opening Arvify in a new browser tab to sign in with Google.'
    };
  }

  return {
    reason: 'unknown',
    message: 'Could not complete Google sign-in right now. Please try again or continue in Guest Mode.'
  };
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [errorReason, setErrorReason] = useState<AuthErrorReason>(null);
  const isGoogleLoginInProgress = useRef(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        try {
          const userDocRef = doc(db, 'users', user.uid);
          const userSnap = await getDoc(userDocRef);

          if (userSnap.exists()) {
            setUserProfile(userSnap.data() as UserProfile);
          } else {
            const displayName = (user.displayName || user.email?.split('@')[0] || 'Arvify Builder').slice(0, 120);
            const initialProfile: UserProfile = {
              id: user.uid,
              name: displayName,
              username: user.email?.split('@')[0] || `builder_${user.uid.substring(0, 6)}`,
              email: user.email || `${user.uid.substring(0, 8)}@arvify.app`,
              avatar: user.photoURL || generateInitialsAvatar(displayName),
              role: 'Automation Builder',
              reputation: 250,
              bio: 'Building automated workflows and AI assistants in Arvify.',
              badges: ['Verified Builder'],
              skills: ['Workflows', 'AI Assistants'],
              contributionsCount: 1
            };

            await setDoc(userDocRef, initialProfile);
            setUserProfile(initialProfile);
          }
          setError(null);
          setErrorReason(null);
        } catch {
          const displayName = (user.displayName || user.email?.split('@')[0] || 'Arvify Builder').slice(0, 120);
          setUserProfile({
            id: user.uid,
            name: displayName,
            username: user.email?.split('@')[0] || `builder_${user.uid.substring(0, 6)}`,
            email: user.email || `${user.uid.substring(0, 8)}@arvify.app`,
            avatar: user.photoURL || generateInitialsAvatar(displayName),
            role: 'Automation Builder',
            reputation: 250,
            bio: 'Building automated workflows and AI assistants in Arvify.',
            badges: ['Verified Builder'],
            skills: ['Workflows', 'AI Assistants'],
            contributionsCount: 1
          });
        }
      } else {
        setUserProfile(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const loginWithGoogle = async (): Promise<boolean> => {
    if (isGoogleLoginInProgress.current) return false;
    isGoogleLoginInProgress.current = true;
    setError(null);
    setErrorReason(null);

    try {
      await signInWithPopup(auth, googleProvider);
      return true;
    } catch (err: any) {
      const mapped = mapFirebaseAuthError(err);
      setError(mapped.message);
      setErrorReason(mapped.reason);
      return false;
    } finally {
      setTimeout(() => {
        isGoogleLoginInProgress.current = false;
      }, 600);
    }
  };

  const mapEmailAuthError = (err: any): string => {
    const code = String(err?.code || '').toLowerCase();
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
      return 'Email or password is incorrect. Check both and try again.';
    }
    if (code === 'auth/email-already-in-use') {
      return 'An account with this email already exists. Try signing in instead.';
    }
    if (code === 'auth/weak-password') {
      return 'Password is too weak. Use at least 6 characters.';
    }
    if (code === 'auth/invalid-email') {
      return 'That email address does not look valid.';
    }
    if (code === 'auth/too-many-requests') {
      return 'Too many attempts. Wait a few minutes and try again.';
    }
    if (code === 'auth/network-request-failed') {
      return 'Could not reach sign-in right now. Check your connection and try again.';
    }
    if (code === 'auth/operation-not-allowed') {
      return 'Email sign-in is not enabled for this project. Use Continue with Google instead.';
    }
    return 'Could not complete that right now. Please try again.';
  };

  const loginWithEmail = async (email: string, password: string): Promise<boolean> => {
    setError(null);
    setErrorReason(null);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      await signInApiSession(email.trim(), password);
      return true;
    } catch (err: any) {
      setError(mapEmailAuthError(err));
      return false;
    }
  };

  const signupWithEmail = async (name: string, email: string, password: string): Promise<boolean> => {
    setError(null);
    setErrorReason(null);
    try {
      const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
      const displayName = name.trim();
      if (displayName) {
        await updateProfile(credential.user, { displayName });
      }
      await signInApiSession(email.trim(), password, displayName);
      return true;
    } catch (err: any) {
      setError(mapEmailAuthError(err));
      return false;
    }
  };

  const sendPasswordReset = async (email: string): Promise<boolean> => {
    setError(null);
    setErrorReason(null);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      return true;
    } catch (err: any) {
      setError(mapEmailAuthError(err));
      return false;
    }
  };

  const logout = async () => {
    await signOutApiSession();
    try {
      await fbSignOut(auth);
      setUserProfile(null);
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
        firebaseUser,
        userProfile,
        loading,
        error,
        errorReason,
        loginWithGoogle,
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
