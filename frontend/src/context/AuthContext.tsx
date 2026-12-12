import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { auth } from '../lib/firebase';
import { api } from '../lib/api';
import type { UserGroupSummary, UserProfile } from '../types';

interface AuthContextValue {
  user: UserProfile | null;
  groups: UserGroupSummary[];
  loading: boolean;
  loginWithUsername: (username: string, password: string) => Promise<UserGroupSummary[]>;
  registerWithUsername: (username: string, codeName: string, password: string, email?: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<UserGroupSummary[]>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [groups, setGroups] = useState<UserGroupSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const refreshProfile = useCallback(async () => {
    if (!auth.currentUser) {
      setUser(null);
      setGroups([]);
      return [];
    }
    const res = await api.me();
    setUser(res.user);
    setGroups(res.groups);
    return res.groups;
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setUser(null);
        setGroups([]);
        setLoading(false);
        return;
      }
      try {
        await refreshProfile();
      } catch {
        setUser(null);
        setGroups([]);
      } finally {
        setLoading(false);
      }
    });
    return unsub;
  }, [refreshProfile]);

  const loginWithUsername = useCallback(async (username: string, password: string) => {
    const { authEmail } = await api.resolveUsername(username);
    await signInWithEmailAndPassword(auth, authEmail, password);
    return refreshProfile();
  }, [refreshProfile]);

  const registerWithUsername = useCallback(async (username: string, codeName: string, password: string, email?: string) => {
    const { authEmail } = await api.register({ username, codeName, password, email });
    await signInWithEmailAndPassword(auth, authEmail, password);
    await refreshProfile();
  }, [refreshProfile]);

  const logout = useCallback(async () => {
    await signOut(auth);
    setUser(null);
    setGroups([]);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        groups,
        loading,
        loginWithUsername,
        registerWithUsername,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
