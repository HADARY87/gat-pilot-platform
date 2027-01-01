import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { authService, subscriptionService } from '../../services';
import { hasRecoveryUrlParams, SESSION_KICKED_MESSAGE_AR } from '../../services/auth.service';
import type { AuthSessionInfo, AuthUser, Profile, Subscription } from '../../types/domain';

export interface AuthContextValue {
  session: AuthSessionInfo | null;
  user: AuthUser | null;
  profile: Profile | null;
  subscription: Subscription | null;
  hasActiveSubscription: boolean;
  isLoading: boolean;
  isProfileComplete: boolean;
  isPasswordRecovery: boolean;
  clearPasswordRecovery: () => void;
  sessionConflictMessage: string | null;
  clearSessionConflictMessage: () => void;
  refreshProfile: () => Promise<Profile | null>;
  refreshSubscription: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSessionInfo | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [hasActiveSub, setHasActiveSub] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(() =>
    typeof window !== 'undefined'
      ? hasRecoveryUrlParams(window.location.search, window.location.hash)
      : false
  );
  const [sessionConflictMessage, setSessionConflictMessage] = useState<string | null>(null);
  const isCheckingSessionRef = useRef(false);
  const sessionUserIdRef = useRef<string | null>(null);
  const recordsLoadRef = useRef<{ userId: string; promise: Promise<void> } | null>(null);

  const clearPasswordRecovery = useCallback(() => {
    setIsPasswordRecovery(false);
  }, []);

  const clearSessionConflictMessage = useCallback(() => {
    setSessionConflictMessage(null);
  }, []);

  const isSubValidNow = (sub: { status?: string; starts_at?: string | null; ends_at?: string | null } | null): boolean => {
    if (!sub || sub.status !== 'active') return false;
    const now = Date.now();
    const startMs = sub.starts_at ? new Date(sub.starts_at).getTime() : null;
    const endMs = sub.ends_at ? new Date(sub.ends_at).getTime() : null;
    const startOk = startMs === null || Number.isNaN(startMs) || startMs <= now;
    const endOk = endMs === null || Number.isNaN(endMs) || endMs > now;
    return startOk && endOk;
  };

  const loadUserRecords = useCallback((userId: string): Promise<void> => {
    // Dedupe: concurrent calls for the same user share one load, so a burst
    // of auth events cannot stack duplicate profile/subscription queries.
    if (recordsLoadRef.current?.userId === userId) return recordsLoadRef.current.promise;
    const promise = (async () => {
    const [profileResult, subRes, rpcRes] = await Promise.allSettled([
      authService.getProfile(userId),
      subscriptionService.getCurrentSubscription(userId),
      subscriptionService.hasActiveSubscription(userId),
    ]);

    setProfile(profileResult.status === 'fulfilled' ? profileResult.value : null);

    const sub = subRes.status === 'fulfilled' ? subRes.value : null;
    if (subRes.status === 'fulfilled') {
      setSubscription(sub);
    }

    const rpcActive = rpcRes.status === 'fulfilled' ? Boolean(rpcRes.value) : false;
    setHasActiveSub(rpcActive || isSubValidNow(sub));
    })();
    recordsLoadRef.current = { userId, promise };
    void promise.finally(() => {
      if (recordsLoadRef.current?.promise === promise) recordsLoadRef.current = null;
    });
    return promise;
  }, []);

  const clearUserRecords = useCallback(() => {
    setProfile(null);
    setSubscription(null);
    setHasActiveSub(false);
  }, []);

  useEffect(() => {
    let isMounted = true;

    async function bootstrapAuth() {
      try {
        const currentSession = await authService.getCurrentSession();
        if (!isMounted) return;

        setSession(currentSession);
        sessionUserIdRef.current = currentSession?.user?.id ?? null;
        if (currentSession?.user?.id) {
          await loadUserRecords(currentSession.user.id);
        } else {
          clearUserRecords();
        }
      } catch {
        if (!isMounted) return;
        setSession(null);
        clearUserRecords();
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    void bootstrapAuth();

    const { unsubscribe } = authService.onAuthStateChange((nextSession, event) => {
      // Bootstrap above owns the initial session. Handling INITIAL_SESSION here
      // too raced it: this handler flipped isLoading back on, and whichever
      // finished first cleared it -- possibly before the profile loaded, so
      // guards saw a session with no profile (or none) on cold load.
      if (event === 'INITIAL_SESSION') return;
      // Silent refresh/update for the same signed-in user: update the stored
      // session only. Flipping isLoading here unmounted the current page
      // (labs reset to step 1) on every TOKEN_REFRESHED / USER_UPDATED --
      // the latter is self-generated by persistDeviceSessionId's updateUser.
      if (
        (event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') &&
        nextSession?.user?.id &&
        nextSession.user.id === sessionUserIdRef.current
      ) {
        setSession(nextSession);
        return;
      }
      // Defer out of the Supabase auth lock: loadUserRecords issues Supabase
      // queries, and calling them synchronously inside onAuthStateChange can
      // deadlock session checks on cold load.
      window.setTimeout(() => {
      if (!isMounted) return;

      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true);
      } else if (event === 'SIGNED_OUT') {
        setIsPasswordRecovery(false);
      }

      setSession(nextSession);
      sessionUserIdRef.current = nextSession?.user?.id ?? null;
      if (nextSession?.user?.id) {
        setSessionConflictMessage(null);
        setIsLoading(true);
        void loadUserRecords(nextSession.user.id).finally(() => {
          if (isMounted) {
            setIsLoading(false);
          }
        });
      } else {
        clearUserRecords();
        setIsLoading(false);
      }
      }, 0);
    });

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, [clearUserRecords, loadUserRecords]);

  // Single Session Enforcement: verify active device session_id against Supabase
  // periodically and when returning to the tab; sign out locally if another device logged in.
  useEffect(() => {
    const userId = session?.user?.id;
    if (!userId) return;

    let cancelled = false;

    async function checkDeviceSession() {
      if (!userId || cancelled || isCheckingSessionRef.current) return;
      isCheckingSessionRef.current = true;
      try {
        const status = await authService.verifyActiveDeviceSession(userId);
        if (!cancelled && status === 'kicked') {
          await authService.signOutLocalForDuplicateSession(userId);
          setSession(null);
          clearUserRecords();
          setSessionConflictMessage(SESSION_KICKED_MESSAGE_AR);
        }
      } catch {
        // Ignore transient network errors
      } finally {
        isCheckingSessionRef.current = false;
      }
    }

    const initialTimer = window.setTimeout(() => {
      void checkDeviceSession();
    }, 2500);

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void checkDeviceSession();
      }
    }, 30_000);

    const handleFocus = () => {
      void checkDeviceSession();
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void checkDeviceSession();
      }
    };

    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      cancelled = true;
      window.clearTimeout(initialTimer);
      window.clearInterval(intervalId);
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [session?.user?.id, clearUserRecords]);

  const refreshProfile = useCallback(async (): Promise<Profile | null> => {
    if (!session?.user?.id) {
      setProfile(null);
      return null;
    }

    const latest = await authService.getProfile(session.user.id);
    setProfile(latest);
    return latest;
  }, [session?.user?.id]);

  const refreshSubscription = useCallback(async (): Promise<void> => {
    if (!session?.user?.id) {
      setSubscription(null);
      setHasActiveSub(false);
      return;
    }

    const [subRes, rpcRes] = await Promise.allSettled([
      subscriptionService.getCurrentSubscription(session.user.id),
      subscriptionService.hasActiveSubscription(session.user.id),
    ]);

    const sub = subRes.status === 'fulfilled' ? subRes.value : null;
    const rpcActive = rpcRes.status === 'fulfilled' ? Boolean(rpcRes.value) : false;

    if (subRes.status === 'fulfilled') {
      setSubscription(sub);
    }
    setHasActiveSub(rpcActive || isSubValidNow(sub));
  }, [session?.user?.id]);

  const signOut = useCallback(async () => {
    await authService.signOut();
    setSession(null);
    clearUserRecords();
  }, [clearUserRecords]);

  const isProfileComplete = Boolean(profile?.full_name && profile.full_name.trim().length > 0);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      profile,
      subscription,
      hasActiveSubscription: hasActiveSub,
      isLoading,
      isProfileComplete,
      isPasswordRecovery,
      clearPasswordRecovery,
      sessionConflictMessage,
      clearSessionConflictMessage,
      refreshProfile,
      refreshSubscription,
      signOut,
    }),
    [
      session,
      profile,
      subscription,
      hasActiveSub,
      isLoading,
      isProfileComplete,
      isPasswordRecovery,
      clearPasswordRecovery,
      sessionConflictMessage,
      clearSessionConflictMessage,
      refreshProfile,
      refreshSubscription,
      signOut,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside <AuthProvider>.');
  }
  return ctx;
}
