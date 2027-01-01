import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { AppTopNav, ComplianceFooter, MobileBottomNav } from '../../components/ui';
import { useAuth } from './AuthContext';

function AuthLoadingScreen() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-slate-50 px-4 text-center">
      <Loader2 className="h-8 w-8 animate-spin text-teal-700" aria-hidden="true" />
      <p className="text-sm font-medium text-slate-600">جارٍ التحقق من الجلسة...</p>
    </div>
  );
}

/**
 * Only accessible to unauthenticated visitors (`/login`, `/register`).
 * Redirects authenticated users to `/onboarding` or `/dashboard` depending on profile completion.
 */
export function PublicOnlyRoute() {
  const { session, isLoading, isProfileComplete } = useAuth();

  // While records load, profile completeness is unknown: wait instead of
  // treating an unloaded profile as incomplete (onboarding redirect).
  // A known-complete profile renders through reloads without unmounting.
  if (isLoading && !isProfileComplete) {
    return <AuthLoadingScreen />;
  }

  if (session) {
    return <Navigate to={isProfileComplete ? '/tracks' : '/onboarding'} replace />;
  }

  return <Outlet />;
}

/**
 * Only accessible to authenticated users who have NOT completed their profile (`full_name`).
 */
export function OnboardingRoute() {
  const { session, isLoading, isProfileComplete } = useAuth();

  // While records load, profile completeness is unknown: wait instead of
  // treating an unloaded profile as incomplete (onboarding redirect).
  // A known-complete profile renders through reloads without unmounting.
  if (isLoading && !isProfileComplete) {
    return <AuthLoadingScreen />;
  }

  if (!session) {
    return <Navigate to="/login" replace />;
  }

  if (isProfileComplete) {
    return <Navigate to="/tracks" replace />;
  }

  return <Outlet />;
}

/**
 * Protects authenticated student routes (`/dashboard`, etc.).
 * - Unauthenticated -> `/login`
 * - Authenticated without `full_name` -> `/onboarding`
 * - Complete -> renders requested route
 */
export function ProtectedRoute() {
  const { session, isLoading, isProfileComplete } = useAuth();
  const location = useLocation();

  // While records load, profile completeness is unknown: wait instead of
  // treating an unloaded profile as incomplete (onboarding redirect).
  // A known-complete profile renders through reloads without unmounting.
  if (isLoading && !isProfileComplete) {
    return <AuthLoadingScreen />;
  }

  if (!session) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (!isProfileComplete) {
    return <Navigate to="/onboarding" replace />;
  }

  const hideFooterOnActiveQuiz =
    location.pathname.startsWith('/practice/diagnostic') ||
    location.pathname.startsWith('/practice/daily-plan') ||
    location.pathname.startsWith('/practice/cbt') ||
    location.pathname.startsWith('/practice/sprint');

  return (
    <div className="flex min-h-dvh flex-col overflow-x-hidden bg-[#F8FAFC] pb-24 md:pb-0">
      <AppTopNav />
      <div className="flex-1">
        <Outlet />
      </div>
      {!hideFooterOnActiveQuiz ? <ComplianceFooter /> : null}
      <MobileBottomNav />
    </div>
  );
}
