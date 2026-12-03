import { Navigate, Route, Routes } from 'react-router-dom';
import {
  AuthProvider,
  LoginPage,
  OnboardingPage,
  OnboardingRoute,
  ProtectedRoute,
  PublicOnlyRoute,
  RegisterPage,
  StudentHomeShell,
} from './features/auth';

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
          <Route path="/dashboard" element={<StudentHomeShell />} />
        </Route>

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthProvider>
  );
}
