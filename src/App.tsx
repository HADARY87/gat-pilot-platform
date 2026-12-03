import { Navigate, Route, Routes } from 'react-router-dom';
import {
  AuthProvider,
  LoginPage,
  OnboardingPage,
  OnboardingRoute,
  ProtectedRoute,
  PublicOnlyRoute,
  RegisterPage,
} from './features/auth';
import { DashboardPage } from './features/dashboard';
import { QuizSessionPage } from './features/quiz-engine';
import { MistakeNotebookPage } from './features/mistakes';
import { CbtSimulatorPage } from './features/cbt-simulator';

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        {/* Smart root entry: delegates to ProtectedRoute -> /login, /onboarding, or /dashboard */}
        <Route path="/" element={<Navigate to="/dashboard" replace />} />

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
        </Route>

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthProvider>
  );
}
