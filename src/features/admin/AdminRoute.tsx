import { Navigate, Outlet, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Loader2, ShieldAlert, ArrowRight } from 'lucide-react';
import { authService } from '../../services';
import { Button, Card } from '../../components/ui';
import { useAuth } from '../auth';

/**
 * Protects `/admin` route via server-side `is_admin` RPC check.
 * Non-admin users are strictly blocked from viewing admin screens.
 */
export function AdminRoute() {
  const navigate = useNavigate();
  const { session, user, isLoading: authLoading } = useAuth();

  const adminQuery = useQuery({
    queryKey: ['is-admin', user?.id],
    queryFn: () => authService.checkIsAdmin(user?.id),
    enabled: Boolean(user?.id),
    retry: false,
  });

  if (authLoading || (session && adminQuery.isLoading)) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-slate-50 px-4">
        <Loader2 className="h-8 w-8 animate-spin text-teal-700" aria-hidden="true" />
        <p className="text-sm font-medium text-slate-600">جارٍ التحقق من صلاحيات المشرف...</p>
      </div>
    );
  }

  if (!session) {
    return <Navigate to="/login" replace />;
  }

  if (!adminQuery.data) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-slate-50 ps-4 pe-4 py-8">
        <Card padding="lg" className="w-full max-w-md text-center space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-100 text-rose-700">
            <ShieldAlert className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="text-lg font-bold text-slate-900">دخول غير مصرّح به</h1>
          <p className="text-sm text-slate-600">
            هذه الصفحة مخصصة لمشرفي المنصة فقط. لا تملك صلاحية الوصول إلى لوحة الإدارة.
          </p>
          <Button
            variant="primary"
            fullWidth
            startIcon={<ArrowRight className="h-4 w-4" />}
            onClick={() => navigate('/dashboard', { replace: true })}
          >
            العودة إلى لوحة الطالب
          </Button>
        </Card>
      </div>
    );
  }

  return <Outlet />;
}
