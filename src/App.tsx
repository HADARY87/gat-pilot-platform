import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { ActiveExamProvider } from './context/ActiveExamContext';
import {
  AuthProvider,
  LoginPage,
  OnboardingPage,
  OnboardingRoute,
  ProtectedRoute,
  PublicOnlyRoute,
  RegisterPage,
  useAuth,
} from './features/auth';
import { DashboardPage, PracticeHubPage } from './features/dashboard';
import { LandingPage } from './features/landing/LandingPage';
import { AdminRoute } from './features/admin';
import { NotFoundPage } from './components/NotFoundPage';

// Lazy-load heavy & secondary route modules to keep the initial bundle lean
const PublicParentReportPage = lazy(() => import('./features/parent-report/PublicParentReportPage'));
const QuizSessionPage = lazy(() =>
  import('./features/quiz-engine/QuizSessionPage').then((m) => ({
    default: m.QuizSessionPage,
  }))
);
const MicroSprintPage = lazy(() =>
  import('./features/sprint/MicroSprintPage').then((m) => ({
    default: m.MicroSprintPage,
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

          {/* Public Trust, Pricing & Legal Compliance Routes */}
          <Route path="/pricing" element={<PricingPage />} />
          <Route path="/privacy" element={<PrivacyPolicyPage />} />
          <Route path="/guarantee" element={<GuaranteeTermsPage />} />
            <Route path="/report/:token" element={<PublicParentReportPage />} />

          {/* Unauthenticated-only routes */}
          <Route element={<PublicOnlyRoute />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
          </Route>

          {/* First-time profile setup route (authenticated without full_name) */}
          <Route element={<OnboardingRoute />}>
            <Route path="/onboarding" element={<OnboardingPage />} />
          </Route>

          {/* Authenticated & onboarded student routes */}
          <Route element={<ProtectedRoute />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/practice" element={<PracticeHubPage />} />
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
            <Route path="/practice/sprint" element={<MicroSprintPage />} />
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
