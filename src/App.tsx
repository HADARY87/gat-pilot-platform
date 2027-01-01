import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes, useSearchParams } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { ActiveExamProvider } from './context/ActiveExamContext';
import { AuthProvider, useAuth } from './features/auth/AuthContext';
import { hasRecoveryUrlParams } from './services/auth.service';
import { LandingPage } from './features/landing/LandingPage';
// Eager: the session guard is on every cold-load path (e.g. direct /labs).
// Lazy-loading it made cold loads depend on a separate chunk that a fresh
// deploy/service-worker swap could delete mid-load -> false offline error.
import { OnboardingRoute, ProtectedRoute, PublicOnlyRoute } from './features/auth/RouteGuards';

/**
 * KILL SWITCH (2026-12-30): no service worker may survive. The old worker
 * served a stale app shell on cold loads (direct /labs false offline
 * error). vite.config.ts now ships a self-destroying /sw.js for clients
 * trapped on the old build; this is the in-app half for clients that boot
 * the new build while an old registration/caches still exist. Unregister
 * every registration and delete every Cache Storage entry. No reload:
 * this page already came from the network, and reloading could loop.
 * Auth/session storage (localStorage) is untouched. Remove together with
 * selfDestroying/injectRegister in vite.config.ts if the PWA returns.
 */
async function killServiceWorkerAndCaches(): Promise<void> {
  try {
    const regs = await navigator.serviceWorker?.getRegistrations();
    await Promise.all((regs ?? []).map((r) => r.unregister()));
  } catch {}
  try {
    const keys = (await caches?.keys()) ?? [];
    await Promise.all(keys.map((k) => caches.delete(k)));
  } catch {}
}

if (typeof window !== 'undefined') {
  void killServiceWorkerAndCaches();
  // Catch any registration a leftover register script creates during load.
  window.addEventListener('load', () => void killServiceWorkerAndCaches(), {
    once: true,
  });
}


const NotFoundPage = lazy(() =>
  import('./components/NotFoundPage').then((m) => ({
    default: m.NotFoundPage,
  }))
);

// Lazy-load non-landing routes & secondary UI to minimize initial FCP/LCP bundle
const LoginPage = lazy(() =>
  import('./features/auth/LoginPage').then((m) => ({
    default: m.LoginPage,
  }))
);
const RegisterPage = lazy(() =>
  import('./features/auth/RegisterPage').then((m) => ({
    default: m.RegisterPage,
  }))
);
const OnboardingPage = lazy(() =>
  import('./features/auth/OnboardingPage').then((m) => ({
    default: m.OnboardingPage,
  }))
);
const DashboardPage = lazy(() =>
  import('./features/dashboard/DashboardPage').then((m) => ({
    default: m.DashboardPage,
  }))
);
const TracksHubPage = lazy(() =>
  import('./features/dashboard/TracksHubPage').then((m) => ({
    default: m.TracksHubPage,
  }))
);
const AdminRoute = lazy(() =>
  import('./features/admin/AdminRoute').then((m) => ({
    default: m.AdminRoute,
  }))
);

// Lazy-load heavy & secondary route modules to keep the initial bundle lean
const MawhibaPracticePage = lazy(() =>
  import('./features/mawhiba/MawhibaPracticePage').then((m) => ({
    default: m.MawhibaPracticePage,
  }))
);

function PracticeEntryRoute() {
  const [searchParams] = useSearchParams();
  if ((searchParams.get('track') ?? '').toLowerCase() === 'mawhiba') {
    return <MawhibaPracticePage />;
  }
  return <Navigate to="/dashboard" replace />;
}

const PublicSkillsPage = lazy(() => import('./features/skills/PublicSkillsPage'));
import { LabsHubPage } from './features/labs/LabsHubPage';
const QuizSessionPage = lazy(() =>
  import('./features/quiz-engine/QuizSessionPage').then((m) => ({
    default: m.QuizSessionPage,
  }))
);
const PublicDiagnosticPage = lazy(() =>
  import('./features/diagnostic/PublicDiagnosticPage').then((m) => ({
    default: m.PublicDiagnosticPage,
  }))
);
const PricingPage = lazy(() =>
  import('./features/legal/PricingPage').then((m) => ({
    default: m.PricingPage,
  }))
);
const PrivacyPolicyPage = lazy(() =>
  import('./features/legal/PrivacyPolicyPage').then((m) => ({
    default: m.PrivacyPolicyPage,
  }))
);
const GuaranteeTermsPage = lazy(() =>
  import('./features/legal/GuaranteeTermsPage').then((m) => ({
    default: m.GuaranteeTermsPage,
  }))
);
const MistakeNotebookPage = lazy(() =>
  import('./features/mistakes/MistakeNotebookPage').then((m) => ({
    default: m.MistakeNotebookPage,
  }))
);
const CbtSimulatorPage = lazy(() =>
  import('./features/cbt-simulator/CbtSimulatorPage').then((m) => ({
    default: m.CbtSimulatorPage,
  }))
);
const AdminPanelPage = lazy(() =>
  import('./features/admin/AdminPanelPage').then((m) => ({
    default: m.AdminPanelPage,
  }))
);

function RouteLoadingFallback() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-[#F8FAFC] px-4 text-center text-slate-700">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
        <Loader2 className="h-6 w-6 animate-spin text-[var(--brand-primary)]" aria-hidden="true" />
      </div>
      <p className="text-sm font-semibold text-slate-700">جارٍ تحميل الصفحة...</p>
    </div>
  );
}

function LoginEntryRoute() {
  const { session, isLoading, isProfileComplete, isPasswordRecovery } = useAuth();
  const recoveryInUrl =
    typeof window !== 'undefined' &&
    hasRecoveryUrlParams(window.location.search, window.location.hash);

  if (isPasswordRecovery || recoveryInUrl) {
    return <LoginPage />;
  }
  if (isLoading) {
    return <RouteLoadingFallback />;
  }
  if (session) {
    return <Navigate to={isProfileComplete ? '/tracks' : '/onboarding'} replace />;
  }
  return <LoginPage />;
}

function AppRoutesWithActiveExam() {
  const { profile } = useAuth();

  return (
    <ActiveExamProvider profileTargetExamId={profile?.target_exam_id}>
      <Suspense fallback={<RouteLoadingFallback />}>
        <Routes>
          {/* Smart root entry: delegates to ProtectedRoute -> /login, /onboarding, or /dashboard */}
          <Route path="/" element={<LandingPage />} />

          {/* Public Free Diagnostic Exam (No Login Required) */}
          <Route path="/diagnostic" element={<PublicDiagnosticPage />} />
          <Route path="/skills" element={<PublicSkillsPage />} />
          <Route path="/skills/:slug" element={<PublicSkillsPage />} />

          {/* Public Trust, Pricing & Legal Compliance Routes */}
          <Route path="/pricing" element={<PricingPage />} />
          <Route path="/privacy" element={<PrivacyPolicyPage />} />
          <Route path="/guarantee" element={<GuaranteeTermsPage />} />

          {/* Login route (allows staying on /login during password recovery) */}
          <Route path="/login" element={<LoginEntryRoute />} />

          {/* Unauthenticated-only routes */}
          <Route element={<PublicOnlyRoute />}>
            <Route path="/register" element={<RegisterPage />} />
          </Route>

          {/* First-time profile setup route (authenticated without full_name) */}
          <Route element={<OnboardingRoute />}>
            <Route path="/onboarding" element={<OnboardingPage />} />
          </Route>

          {/* Authenticated & onboarded student routes */}
          <Route element={<ProtectedRoute />}>
            <Route path="/tracks" element={<TracksHubPage />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/practice" element={<PracticeEntryRoute />} />
            <Route
              path="/practice/diagnostic"
              element={<QuizSessionPage key="diagnostic" mode="diagnostic" />}
            />
            <Route
              path="/practice/daily-plan"
              element={<QuizSessionPage key="daily_plan" mode="daily_plan" />}
            />
            <Route path="/mistakes" element={<MistakeNotebookPage />} />
            <Route path="/practice/mistakes" element={<Navigate to="/mistakes" replace />} />
            <Route path="/practice/cbt" element={<CbtSimulatorPage />} />
            <Route path="/cbt" element={<Navigate to="/practice/cbt" replace />} />
            <Route
              path="/practice/sprint"
              element={<QuizSessionPage key="sprint" mode="daily_plan" sprintLimit={5} />}
            />
            <Route path="/labs" element={<LabsHubPage />} />
          <Route path="/labs/:labId" element={<LabsHubPage />} />
          </Route>

          {/* Admin-only route (verified server-side via `is_admin` RPC) */}
          <Route element={<AdminRoute />}>
            <Route path="/admin" element={<AdminPanelPage />} />
          </Route>

          {/* 404 Not Found */}
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </ActiveExamProvider>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppRoutesWithActiveExam />
    </AuthProvider>
  );
}
