import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { authService, subscriptionService } from '../../services';
import type { AuthSessionInfo, AuthUser, Profile, Subscription } from '../../types/domain';

export interface AuthContextValue {
  session: AuthSessionInfo | null;
  user: AuthUser | null;
  profile: Profile | null;
  subscription: Subscription | null;
  hasActiveSubscription: boolean;
  isLoading: boolean;
  isProfileComplete: boolean;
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

  const loadUserRecords = useCallback(async (userId: string) => {
    const [profileResult, subscriptionResult, activeFlagResult] = await Promise.allSettled([
      authService.getProfile(userId),
      subscriptionService.getCurrentSubscription(userId),
      subscriptionService.hasActiveSubscription(userId),
    ]);

    if (profileResult.status === 'fulfilled') {
      setProfile(profileResult.value);
    } else {
      setProfile(null);
    }

    if (subscriptionResult.status === 'fulfilled') {
      setSubscription(subscriptionResult.value);
    } else {
      setSubscription(null);
    }

    if (activeFlagResult.status === 'fulfilled') {
      setHasActiveSub(activeFlagResult.value);
    } else {
      setHasActiveSub(false);
    }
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

    const { unsubscribe } = authService.onAuthStateChange((nextSession) => {
      if (!isMounted) return;

      setSession(nextSession);
      if (nextSession?.user?.id) {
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
    });

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, [clearUserRecords, loadUserRecords]);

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

    const [currentSub, isActive] = await Promise.all([
      subscriptionService.getCurrentSubscription(session.user.id),
      subscriptionService.hasActiveSubscription(session.user.id),
    ]);
    setSubscription(currentSub);
    setHasActiveSub(isActive);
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
