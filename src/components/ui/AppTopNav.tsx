import { useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Award,
  BookOpen,
  CalendarClock,
  Clock,
  CreditCard,
  Gauge,
  LogOut,
  ShieldCheck,
  TrendingUp,
  User,
} from 'lucide-react';
import { analyticsService } from '../../services';
import { ExamSwitcher } from '../ExamSwitcher';
import { useActiveExam } from '../../context/ActiveExamContext';
import { formatStudentDisplayName } from '../../lib/privacy';
import { useAuth } from '../../features/auth';
import { calculateDaysRemaining } from '../../lib/studyPlan';
import { getRankFromStreak } from '../../utils/rankHelper';

export const UNIFIED_NAV_ITEMS = [
  {
    to: '/dashboard',
    label: 'مساري',
    icon: BookOpen,
    match: (path: string) =>
      path === '/' ||
      path === '/dashboard' ||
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

  const streakQuery = useQuery({
    queryKey: ['student-login-streak', user?.id],
    queryFn: () => analyticsService.getConsecutiveLoginStreak(user?.id),
    enabled: Boolean(user?.id),
    staleTime: 5 * 60_000,
  });

  const overview = analyticsQuery.data;
  const progressPct =
    overview && overview.total_attempts > 0
      ? Math.min(100, Math.max(0, Math.round(overview.accuracy_pct)))
      : 0;

  const profileRecord = profile as unknown as Record<string, unknown> | null;
  const profileStreak =
    typeof profileRecord?.streak_days === 'number' && Number.isFinite(profileRecord.streak_days)
      ? Math.max(0, Math.floor(profileRecord.streak_days))
      : 0;
  const streakDays = user?.id ? Math.max(streakQuery.data ?? 0, profileStreak) : 0;
  const rankInfo = getRankFromStreak(streakDays);

  const firstName = formatStudentDisplayName(profile?.full_name);
  const greetingText = firstName ? `مرحباً، ${firstName}` : 'مرحباً بك';

  const daysRemaining = calculateDaysRemaining(profile?.target_exam_date);
  const isPricingActive = pathname.startsWith('/pricing');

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
      dir="rtl"
      data-app-nav="true"
      className="sticky top-0 z-30 border-b border-slate-200/80 bg-[#FFFFFF]"
    >
      <div className="mx-auto flex max-w-7xl min-w-0 items-center justify-between gap-2 px-3 py-2 sm:px-5">
        {/* Right cluster (RTL start): Brand logo + title + Track Switcher */}
        <div className="flex min-w-0 shrink-0 items-center gap-2 sm:gap-3">
          <Link
            to="/dashboard"
            className="flex min-h-[40px] shrink-0 items-center gap-2 rounded-xl px-1 text-start"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#059669] text-white shadow-xs sm:h-9 sm:w-9">
              <Gauge className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
            </div>
            <span className="hidden whitespace-nowrap text-sm font-extrabold text-slate-900 sm:inline">
              منصة الصفوة التعليمية
            </span>
          </Link>

          <ExamSwitcher
            selectedExamId={activeExam?.id}
            selectedExamSlug={activeExam?.slug}
            onSelectExam={setActiveExam}
          />
        </div>

        {/* Center: Single-line navigation links */}
        <nav
          aria-label="التنقل الرئيسي"
          className="hidden items-center gap-1 whitespace-nowrap md:flex"
        >
          {UNIFIED_NAV_ITEMS.map(({ to, label, icon: Icon, match }) => {
            const isActive = match(pathname);
            return (
              <NavLink
                key={to}
                to={to}
                className={[
                  'inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669] lg:px-3.5 lg:text-sm',
                  isActive
                    ? 'border border-[#059669]/20 bg-[#ECFDF5] text-[#059669]'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900',
                ].join(' ')}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </NavLink>
            );
          })}

          <NavLink
            to="/pricing"
            className={[
              'inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669] lg:px-3.5 lg:text-sm',
              isPricingActive
                ? 'border border-[#059669]/20 bg-[#ECFDF5] text-[#059669]'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900',
            ].join(' ')}
          >
            <CreditCard className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>الاشتراكات</span>
          </NavLink>
        </nav>

        {/* Left cluster (RTL end): Unified Rank Badge + Greeting & Profile/Logout + Static Countdown on far left */}
        <div className="flex shrink-0 items-center gap-2">
          {/* Single Unified Rank Badge */}
          <div className="hidden min-w-[168px] flex-col gap-1 rounded-xl border border-emerald-200/80 bg-[#ECFDF5]/70 px-2.5 py-1.5 sm:flex">
            <div className="flex items-center gap-1 whitespace-nowrap text-[11px] font-extrabold text-slate-900">
              <Award className="h-3.5 w-3.5 shrink-0 text-[#059669]" aria-hidden="true" />
              <span>{rankInfo.titleAr}</span>
              <span className="text-[10px] font-semibold text-slate-500">
                •{' '}
                <bdi dir="ltr" className="font-en font-bold text-slate-700 tabular-nums">
                  {streakDays}
                </bdi>{' '}
                {streakDays === 1 ? 'يوم دراسة متواصل' : 'أيام دراسة متواصلة'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="whitespace-nowrap text-[10px] font-bold text-[#059669]">
                التقدم:{' '}
                <bdi
                  dir="ltr"
                  style={{ unicodeBidi: 'isolate' }}
                  className="inline-block font-en font-extrabold tabular-nums"
                >
                  {progressPct}%
                </bdi>
              </span>
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-emerald-100">
                <div
                  className="h-full rounded-full bg-[#059669] transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          </div>

          {/* Personalized Greeting Chip + Profile/Admin + Logout */}
          <div className="flex items-center gap-1.5">
            <div className="hidden items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-slate-50/80 px-2.5 py-1.5 text-xs font-bold text-slate-700 lg:inline-flex">
              <User className="h-3.5 w-3.5 shrink-0 text-[#059669]" aria-hidden="true" />
              <span>{greetingText}</span>
            </div>

            {profile?.role === 'admin' ? (
              <button
                type="button"
                onClick={() => navigate('/admin')}
                aria-label="لوحة المشرف"
                title="لوحة المشرف"
                className="inline-flex h-9 items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-50"
              >
                <ShieldCheck className="h-4 w-4 shrink-0 text-[#059669]" aria-hidden="true" />
                <span className="hidden xl:inline">المشرف</span>
              </button>
            ) : null}

            <button
              type="button"
              disabled={isSigningOut}
              onClick={() => void handleSignOut()}
              aria-label="تسجيل الخروج"
              title="تسجيل الخروج"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {/* Far left edge: Static non-interactive exam countdown status indicator */}
          {daysRemaining !== null ? (
            <span
              aria-label="العد التنازلي لموعد الاختبار"
              className="hidden select-none items-center gap-1.5 whitespace-nowrap rounded-lg bg-slate-100 px-2.5 py-1.5 text-[11px] font-medium text-slate-500 md:inline-flex"
            >
              <CalendarClock className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
              <span>
                {daysRemaining === 0 ? (
                  'موعد الاختبار اليوم'
                ) : (
                  <>
                    <bdi dir="ltr" className="font-en tabular-nums">
                      {daysRemaining}
                    </bdi>{' '}
                    يوم على اختبارك
                  </>
                )}
              </span>
            </span>
          ) : null}
        </div>
      </div>
    </header>
  );
}
