import { useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  BookOpen,
  Clock,
  Flame,
  Gauge,
  LogOut,
  ShieldCheck,
  Target,
  TrendingUp,
} from 'lucide-react';
import { analyticsService } from '../../services';
import { ExamSwitcher } from '../ExamSwitcher';
import { useActiveExam } from '../../context/ActiveExamContext';
import { useAuth } from '../../features/auth';

export const UNIFIED_NAV_ITEMS = [
  {
    to: '/dashboard',
    label: 'الشروحات',
    icon: BookOpen,
    match: (path: string) => path === '/' || path === '/dashboard',
  },
  {
    to: '/practice',
    label: 'الأسئلة',
    icon: Target,
    match: (path: string) =>
      path === '/practice' ||
      path.startsWith('/practice/daily-plan') ||
      path.startsWith('/practice/diagnostic'),
  },
  {
    to: '/practice/cbt',
    label: 'المحاكي',
    icon: Clock,
    match: (path: string) =>
      path === '/cbt' ||
      path.startsWith('/practice/cbt') ||
      path.startsWith('/practice/sprint'),
  },
  {
    to: '/mistakes',
    label: 'تطويري',
    icon: TrendingUp,
    match: (path: string) => path.startsWith('/mistakes'),
  },
] as const;

/**
 * Smart Compact Top Bar (Bright iPad Studio):
 * - 3 Core Header Items:
 *   1) Active Exam Switcher pill (قدرات / تحصيلي / STEP)
 *   2) Live Readiness Counter ("جاهزيتك الآن")
 *   3) Streak badge + Admin button (shown ONLY if user is admin)
 * - Centered 3 unified tabs on desktop; MobileBottomNav handles mobile.
 */
export function AppTopNav() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { activeExam, setActiveExam } = useActiveExam();
  const { user, profile, signOut } = useAuth();
  const [isSigningOut, setIsSigningOut] = useState(false);

  const hasResolvedExamId = Boolean(activeExam?.id && !activeExam.id.startsWith('fallback-'));
  const analyticsQuery = useQuery({
    queryKey: ['student-analytics-overview', activeExam?.id, user?.id],
    queryFn: () => analyticsService.getStudentAnalyticsOverview(activeExam!.id, user?.id),
    enabled: Boolean(hasResolvedExamId && user?.id),
    staleTime: 5 * 60_000,
  });

  const activityQuery = useQuery({
    queryKey: ['student-recent-activity', user?.id],
    queryFn: () => analyticsService.getRecentActivitySummary(user?.id),
    enabled: Boolean(user?.id),
    staleTime: 5 * 60_000,
  });

  const totalAttempts = analyticsQuery.data?.total_attempts ?? 0;
  const liveReadinessPct =
    analyticsQuery.data && totalAttempts >= 10
      ? analyticsQuery.data.estimated_score
      : null;

  const streakDays = activityQuery.data?.todayAttempts
    ? activityQuery.data.yesterdayAttempts
      ? 2
      : 1
    : 0;

  async function handleSignOut() {
    setIsSigningOut(true);
    try {
      await signOut();
    } finally {
      setIsSigningOut(false);
    }
  }

  return (
    <header
      data-app-nav="true"
      className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-white/95 backdrop-blur-md"
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 ps-3 pe-3 py-2.5 sm:ps-6 sm:pe-6">
        {/* 1) Active Exam Switcher Pill */}
        <div className="flex items-center gap-2">
          <ExamSwitcher
            selectedExamId={activeExam?.id}
            selectedExamSlug={activeExam?.slug}
            onSelectExam={setActiveExam}
          />
        </div>

        {/* Center: Clear Track & Tab Navigation (الشروحات | الأسئلة | المحاكي | تطويري) */}
        <nav
          aria-label="التنقل الرئيسي"
          className="hidden items-center gap-1 rounded-2xl border border-[#E2E8F0] bg-[#FAF8F5] p-1 md:flex"
        >
          {UNIFIED_NAV_ITEMS.map(({ to, label, icon: Icon, match }) => {
            const isActive = match(pathname);
            const activeClass =
              to === '/practice'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'bg-[var(--brand-primary)] text-white shadow-xs';
            return (
              <NavLink
                key={to}
                to={to}
                className={[
                  'inline-flex min-h-[40px] items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition-all lg:px-4 lg:text-sm',
                  isActive
                    ? activeClass
                    : 'text-slate-600 hover:bg-white hover:text-[#090D16]',
                ].join(' ')}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* 2) Live Readiness Pulse + 3) Streak (+ Admin if admin) */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Live Score Pulse */}
          <div
            title={
              liveReadinessPct !== null
                ? 'جاهزيتك التقديرية الآن'
                : 'أجب عن 10 أسئلة لحساب جاهزيتك بدقة'
            }
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#FAF8F5] px-2.5 py-1.5 sm:px-3"
          >
            <Gauge className="h-4 w-4 shrink-0 text-[var(--brand-primary)]" aria-hidden="true" />
            <span className="hidden text-[11px] font-semibold text-slate-600 sm:inline">
              جاهزيتك
            </span>
            {liveReadinessPct !== null ? (
              <span
                dir="ltr"
                className="font-en tabular-nums text-xs font-extrabold text-[#090D16] sm:text-sm"
              >
                {liveReadinessPct}%
              </span>
            ) : (
              <span className="text-[11px] font-bold text-slate-500 sm:text-xs">
                <span className="sm:hidden">—</span>
                <span className="hidden sm:inline">قيد المعايرة</span>
              </span>
            )}
          </div>

          {/* Streak Badge */}
          <div
            title="سلسلة الأيام المتتالية"
            className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-extrabold text-amber-800"
          >
            <Flame className="h-4 w-4 shrink-0 text-amber-500" aria-hidden="true" />
            <span dir="ltr" className="font-en">
              {streakDays}
            </span>
          </div>

          {/* Admin shortcut (ONLY if user is admin) */}
          {profile?.role === 'admin' ? (
            <button
              type="button"
              onClick={() => navigate('/admin')}
              aria-label="لوحة المشرف"
              title="لوحة المشرف"
              className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-[#E2E8F0] bg-white px-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <ShieldCheck className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
              <span className="hidden lg:inline">المشرف</span>
            </button>
          ) : null}

          <button
            type="button"
            disabled={isSigningOut}
            onClick={() => void handleSignOut()}
            aria-label="تسجيل الخروج"
            title="تسجيل الخروج"
            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-slate-500 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </header>
  );
}
