import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeftRight,
  Award,
  BookOpen,
  CalendarClock,
  Clock,
  CreditCard,
  FlaskConical,
  Gauge,
  LogOut,
  ShieldCheck,
  TrendingUp,
  User,
} from 'lucide-react';
import { analyticsService } from '../../services';
import { useActiveExam } from '../../context/ActiveExamContext';
import { formatStudentDisplayName } from '../../lib/privacy';
import { useAuth } from '../../features/auth';
import { calculateDaysRemaining } from '../../lib/studyPlan';
import { getRankFromStreak } from '../../utils/rankHelper';

export const UNIFIED_NAV_ITEMS = [
  {
    to: '/dashboard',
    label: 'المسار الكامل',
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
    label: 'قاعة الاختبار',
    icon: Clock,
    match: (path: string) =>
      path === '/cbt' ||
      path.startsWith('/practice/cbt') ||
      path.startsWith('/practice/sprint'),
  },
  {
    to: '/labs',
    label: 'المختبرات',
    icon: FlaskConical,
    match: (path: string) => path.startsWith('/labs'),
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
  const { activeExam } = useActiveExam();
  const activeTrackSlug = activeExam?.slug?.toLowerCase() ?? 'gat';
  const activeTrackLabel = (() => {
    if (activeTrackSlug === 'tahsili') return 'التحصيلي';
    if (activeTrackSlug === 'step') return 'ستيب';
    if (activeTrackSlug === 'mawhiba') return 'موهبة';
    return 'القدرات';
  })();
  const activeTrackDot = (() => {
    if (activeTrackSlug === 'tahsili') return 'bg-[#0D9488]';
    if (activeTrackSlug === 'step') return 'bg-[#0284C7]';
    if (activeTrackSlug === 'mawhiba') return 'bg-[#4F46E5]';
    return 'bg-[#059669]';
  })();
  const { user, profile, signOut } = useAuth();
  const [isSigningOut, setIsSigningOut] = useState(false);

  const hasResolvedExamId = Boolean(activeExam?.id && !activeExam.id.startsWith('fallback-'));
  const analyticsQuery = useQuery({
    queryKey: ['student-analytics-overview', activeExam?.id, user?.id],
    queryFn: () => analyticsService.getStudentAnalyticsOverview(activeExam!.id, user?.id),
    enabled: Boolean(hasResolvedExamId && user?.id),
    staleTime: 5 * 60_000,
    refetchOnMount: 'always',
    retry: 2,
  });

  const streakQuery = useQuery({
    queryKey: ['student-login-streak', user?.id],
    queryFn: () => analyticsService.getConsecutiveLoginStreak(user?.id),
    enabled: Boolean(user?.id),
    staleTime: 5 * 60_000,
  });

  const overview = analyticsQuery.data;
  const progressCacheKey = user?.id ? `alsafwa_progress_pct_${user.id}` : null;
  const [cachedProgressPct, setCachedProgressPct] = useState<number|null>(()=>{
    try{ const v=progressCacheKey?localStorage.getItem(progressCacheKey):null; const n=v==null?NaN:Number(v); return Number.isFinite(n)?n:null; }catch{ return null; }
  });
  useEffect(()=>{ try{ const v=progressCacheKey?localStorage.getItem(progressCacheKey):null; const n=v==null?NaN:Number(v); setCachedProgressPct(Number.isFinite(n)?n:null);}catch{} },[progressCacheKey]);
  const liveProgressPct = overview && overview.total_attempts > 0 ? Math.min(100, Math.max(0, Math.round(overview.accuracy_pct))) : null;
  useEffect(()=>{ if(liveProgressPct!=null && progressCacheKey){ setCachedProgressPct(liveProgressPct); try{localStorage.setItem(progressCacheKey,String(liveProgressPct));}catch{} } },[liveProgressPct,progressCacheKey]);
  const progressPct = liveProgressPct ?? cachedProgressPct ?? 0;
  const progressLabel = liveProgressPct==null && cachedProgressPct==null ? '—' : `${progressPct}%`;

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
  const isTracksHub = pathname.startsWith('/tracks');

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
        {/* Right cluster (RTL start): Brand logo + title */}
        <div className="flex min-w-0 shrink-0 items-center gap-2 sm:gap-3">
          <Link
            to="/tracks"
            title="كل المسارات"
            className="flex min-h-[40px] shrink-0 items-center gap-2 rounded-xl px-1 text-start"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#059669] text-white shadow-xs sm:h-9 sm:w-9">
              <Gauge className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
            </div>
            <span className="hidden whitespace-nowrap text-sm font-extrabold text-slate-900 sm:inline">
              منصة الصفوة التعليمية
            </span>
          </Link>

          {!isTracksHub ? (
            <Link
              to="/tracks"
              title="العودة لكل المسارات"
              aria-label={`أنت داخل مسار ${activeTrackLabel} — اضغط للعودة لكل المسارات`}
              className="inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-extrabold text-slate-800 transition-colors hover:border-[#059669]/40 hover:bg-[#ECFDF5]/60 hover:text-[#059669] md:hidden"
            >
              <span className={`h-2 w-2 shrink-0 rounded-full ${activeTrackDot}`} aria-hidden="true" />
              <span>{activeTrackLabel}</span>
              <ArrowLeftRight className="h-3 w-3 shrink-0 opacity-70" aria-hidden="true" />
            </Link>
          ) : null}
        </div>

        {/* Center: Active Track Workspace Capsule (Track Name + its 3 Tabs clearly grouped together) */}
        {!isTracksHub ? (
          <nav
            aria-label={`أقسام مسار ${activeTrackLabel}`}
            className="hidden min-w-0 items-center gap-1 overflow-x-auto whitespace-nowrap rounded-2xl border border-slate-200/90 bg-slate-50/80 p-1 md:flex"
          >
            <Link
              to="/tracks"
              title="تبديل المسار"
              className="inline-flex min-h-[34px] items-center gap-1.5 whitespace-nowrap rounded-xl bg-white px-2.5 py-1 text-xs font-extrabold text-slate-900 shadow-2xs ring-1 ring-slate-200/80 transition-colors hover:text-[#059669]"
            >
              <span className={`h-2 w-2 shrink-0 rounded-full ${activeTrackDot}`} aria-hidden="true" />
              <span>{activeTrackLabel}</span>
              <ArrowLeftRight className="h-3 w-3 shrink-0 text-slate-400" aria-hidden="true" />
            </Link>

            <span aria-hidden="true" className="mx-0.5 h-5 w-px bg-slate-200" />

            {UNIFIED_NAV_ITEMS.map(({ to, label, icon: Icon, match }) => {
              const isActive = match(pathname);
              return (
                <NavLink
                  key={to}
                  to={to}
                  end={to === '/labs'}
                  data-testid={to === '/labs' ? 'main-nav-labs-link' : undefined}
                  className={[
                    'inline-flex min-h-[34px] items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669] lg:text-[13px]',
                    isActive
                      ? 'bg-[#ECFDF5] text-[#059669] ring-1 ring-[#059669]/20'
                      : 'text-slate-600 hover:bg-white hover:text-slate-900',
                  ].join(' ')}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{label}</span>
                </NavLink>
              );
            })}
          </nav>
        ) : null}

        {/* Left cluster (RTL end): Subscriptions + Rank Badge (inside track only) + Greeting & Logout */}
        <div className="flex shrink-0 items-center gap-2">
          {!isTracksHub ? (
            <NavLink
              to="/pricing"
              className={[
                'hidden min-h-[36px] items-center gap-1 whitespace-nowrap rounded-xl px-2.5 py-1.5 text-xs font-bold transition-colors lg:inline-flex',
                isPricingActive
                  ? 'border border-[#059669]/20 bg-[#ECFDF5] text-[#059669]'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900',
              ].join(' ')}
            >
              <CreditCard className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>الاشتراكات</span>
            </NavLink>
          ) : null}

          {/* Single Unified Rank Badge (hidden on /tracks hub for pure calm entry) */}
          {!isTracksHub ? (
          <div className="hidden min-w-[168px] flex-col gap-1 rounded-xl border border-emerald-200/80 bg-[#ECFDF5]/70 px-2.5 py-1.5 xl:flex">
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
                  {progressLabel}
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
          ) : null}

          {/* Personalized Greeting Chip + Profile/Admin + Logout */}
          <div className="flex items-center gap-1.5">
            <div className="hidden max-w-[150px] items-center gap-1.5 overflow-hidden whitespace-nowrap rounded-xl border border-slate-200 bg-slate-50/80 px-2.5 py-1.5 text-xs font-bold text-slate-700 xl:inline-flex">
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
