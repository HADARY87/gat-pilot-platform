import { lazy, Suspense } from 'react';
import { Link, Navigate, Route, Routes } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { ActiveExamProvider } from './context/ActiveExamContext';
import { AuthProvider, useAuth } from './features/auth/AuthContext';
import { hasRecoveryUrlParams } from './services/auth.service';
import { LandingPage } from './features/landing/LandingPage';

const PublicOnlyRoute = lazy(() =>
  import('./features/auth/RouteGuards').then((m) => ({
    default: m.PublicOnlyRoute,
  }))
);
const OnboardingRoute = lazy(() =>
  import('./features/auth/RouteGuards').then((m) => ({
    default: m.OnboardingRoute,
  }))
);
const ProtectedRoute = lazy(() =>
  import('./features/auth/RouteGuards').then((m) => ({
    default: m.ProtectedRoute,
  }))
);

const NotFoundPage = lazy(() =>
  import('./components/NotFoundPage').then((m) => ({
    default: m.NotFoundPage,
  }))
);

// Lazy-load non-landing routes & secondary UI to minimize initial FCP/LCP bundle
const PwaInstallPrompt = lazy(() =>
  import('./components/ui/PwaInstallPrompt').then((m) => ({
    default: m.PwaInstallPrompt,
  }))
);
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
const PublicSkillsPage = lazy(() => import('./features/skills/PublicSkillsPage'));
const LabsHubPage = lazy(() =>
  import('./features/labs/LabsHubPage').then((m) => ({
    default: m.LabsHubPage,
  }))
);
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
            <Route path="/practice" element={<Navigate to="/dashboard" replace />} />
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
      <div className="sticky top-0 z-40 flex items-center justify-end border-b border-emerald-100 bg-white/95 px-3 py-1.5 backdrop-blur-xs">
        <Link
          to="/labs"
          data-testid="global-top-nav-labs"
          className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-extrabold text-emerald-800 hover:bg-emerald-100"
        >
          المختبرات
        </Link>
      </div>
      <AppRoutesWithActiveExam />
      <Suspense fallback={null}>
        <PwaInstallPrompt />
      </Suspense>
    </AuthProvider>
  );
}
