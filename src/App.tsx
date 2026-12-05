import { Navigate, Route, Routes } from 'react-router-dom';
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
import { DashboardPage } from './features/dashboard';
import { QuizSessionPage } from './features/quiz-engine';
import { MistakeNotebookPage } from './features/mistakes';
import { CbtSimulatorPage } from './features/cbt-simulator';
import { MicroSprintPage } from './features/sprint';
import { ParentPortalPage, PublicParentReportPage } from './features/parent-portal';
import { AdminPanelPage, AdminRoute } from './features/admin';

function AppRoutesWithActiveExam() {
  const { profile } = useAuth();

  return (
    <ActiveExamProvider profileTargetExamId={profile?.target_exam_id}>
      <Routes>
        {/* Smart root entry: delegates to ProtectedRoute -> /login, /onboarding, or /dashboard */}
        <Route path="/" element={<Navigate to="/dashboard" replace />} />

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
