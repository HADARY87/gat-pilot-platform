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
import { QuizSessionPage } from './features/quiz-engine';
import { MicroSprintPage } from './features/sprint';
import { ParentPortalPage, PublicParentReportPage } from './features/parent-portal';
import { GuaranteeTermsPage, PricingPage, PrivacyPolicyPage } from './features/legal';
import { PublicDiagnosticPage } from './features/diagnostic';
import { AdminRoute } from './features/admin';

// Phase 6: Lazy-load heavy routes (/admin, /cbt, /mistakes) for instant mobile startup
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
          <Route path="/" element={<Navigate to="/dashboard" replace />} />

          {/* Public Free Diagnostic Exam (No Login Required) */}
          <Route path="/diagnostic" element={<PublicDiagnosticPage />} />

          {/* Public Trust, Pricing & Legal Compliance Routes */}
          <Route path="/pricing" element={<PricingPage />} />
          <Route path="/privacy" element={<PrivacyPolicyPage />} />
          <Route path="/guarantee" element={<GuaranteeTermsPage />} />

          {/* Public read-only Parent Report (no login required — accessible in incognito) */}
          <Route path="/report/:share_token" element={<PublicParentReportPage />} />
          <Route path="/parent/:share_token" element={<PublicParentReportPage />} />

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
            <Route path="/parent" element={<ParentPortalPage />} />
          </Route>

          {/* Admin-only route (verified server-side via `is_admin` RPC) */}
          <Route element={<AdminRoute />}>
            <Route path="/admin" element={<AdminPanelPage />} />
          </Route>

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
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
