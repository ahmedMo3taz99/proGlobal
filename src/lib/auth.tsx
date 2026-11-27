import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, getToken, onTokenChange, setToken, tokenChangedElsewhere } from './api';
import type { ApiUser, AuthResult } from './types';

const USER_KEY = 'pg_user';

interface AuthValue {
  token: string | null;
  user: ApiUser | null;
  isSignedIn: boolean;
  /** Store the session returned by login / OTP verification / password set. */
  signIn: (result: AuthResult | { token: string; user?: ApiUser }) => void;
  signOut: () => Promise<void>;
  setUser: (u: ApiUser) => void;
}

const AuthContext = createContext<AuthValue | null>(null);

function readUser(): ApiUser | null {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as ApiUser) : null;
  } catch { return null; }
}

function writeUser(u: ApiUser | null) {
  try {
    if (u) localStorage.setItem(USER_KEY, JSON.stringify({ id: u.id, name: u.name, email: u.email, phone: u.phone, avatar: u.avatar ?? null }));
    else localStorage.removeItem(USER_KEY);
  } catch { /* ignore */ }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setTok] = useState<string | null>(() => getToken());
  const [user, setUserState] = useState<ApiUser | null>(() => (getToken() ? readUser() : null));

  // The API client clears the token on an unrecoverable 401.
  useEffect(() => onTokenChange(t => {
    setTok(t);
    if (!t) { setUserState(null); writeUser(null); }
  }), []);

  // Other tabs.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== 'pg_token' || e.newValue === e.oldValue) return;
      // Another tab signed in / out / as someone else: drop cached account data too.
      tokenChangedElsewhere(e.newValue);
      setTok(e.newValue);
      setUserState(e.newValue ? readUser() : null);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const setUser = useCallback((u: ApiUser) => { setUserState(u); writeUser(u); }, []);

  // Signed in without a user object (password reset returns only a token): load it.
  useEffect(() => {
    if (!token || user) return;
    let alive = true;
    api.profile().then(r => { if (alive && r?.user) setUser(r.user); }).catch(() => { /* 401 handled by the client */ });
    return () => { alive = false; };
  }, [token, user, setUser]);

  const signIn = useCallback<AuthValue['signIn']>(result => {
    setToken(result.token);
    if (result.user) setUser(result.user);
  }, [setUser]);

  const signOut = useCallback(async () => {
    if (getToken()) { try { await api.logout(); } catch { /* token may already be invalid */ } }
    setToken(null);
    // Drop any half-finished crypto checkout (guest name/phone) with the session.
    try { sessionStorage.removeItem('pg_checkout_draft'); } catch { /* storage blocked */ }
  }, []);

  const value = useMemo<AuthValue>(() => ({
    token, user, isSignedIn: !!token, signIn, signOut, setUser,
  }), [token, user, signIn, signOut, setUser]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
