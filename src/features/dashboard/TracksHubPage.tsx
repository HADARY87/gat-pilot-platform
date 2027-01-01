import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowLeftRight,
  BookOpenCheck,
  Brain,
  CalendarClock,
  Clock,
  Languages,
  TrendingUp,
} from 'lucide-react';
import { useActiveExam } from '../../context/ActiveExamContext';
import { useAuth } from '../auth';
import { analyticsService } from '../../services';
import { formatStudentDisplayName } from '../../lib/privacy';
import { calculateDaysRemaining } from '../../lib/studyPlan';
import type { Exam } from '../../types/domain';

interface TrackMeta {
  title: string;
  shortTitle: string;
  code: string;
  subtitle: string;
  icon: typeof Brain;
  iconBg: string;
  iconText: string;
  accentGradient: string;
}

function getTrackMeta(slug: string): TrackMeta {
  const s = slug.toLowerCase();
  if (s === 'tahsili') {
    return {
      title: 'التحصيلي',
      shortTitle: 'التحصيلي',
      code: 'Tahsili',
      subtitle: 'رياضيات • فيزياء • كيمياء • أحياء وبيئة',
      icon: BookOpenCheck,
      iconBg: 'bg-teal-50',
      iconText: 'text-[#0D9488]',
      accentGradient: 'from-[#115E59] via-[#0F766E] to-[#0D9488]',
    };
  }
  if (s === 'step') {
    return {
      title: 'ستيب',
      shortTitle: 'ستيب',
      code: 'STEP',
      subtitle: 'قراءة • قواعد • استماع',
      icon: Languages,
      iconBg: 'bg-sky-50',
      iconText: 'text-[#0284C7]',
      accentGradient: 'from-[#0C4A6E] via-[#0369A1] to-[#0284C7]',
    };
  }
  if (s === 'mawhiba') {
    return {
      title: 'مقياس موهبة',
      shortTitle: 'موهبة',
      code: 'Mawhiba',
      subtitle: 'استدلال رياضي • استدلال علمي • استدلال لغوي • مرونة عقلية',
      icon: Brain,
      iconBg: 'bg-indigo-50',
      iconText: 'text-[#4F46E5]',
      accentGradient: 'from-[#312E81] via-[#4338CA] to-[#4F46E5]',
    };
  }
  return {
    title: 'القدرات العامة',
    shortTitle: 'القدرات',
    code: 'GAT',
    subtitle: 'كمي • لفظي',
    icon: Brain,
    iconBg: 'bg-emerald-50',
    iconText: 'text-[#059669]',
    accentGradient: 'from-[#064E3B] via-[#047857] to-[#059669]',
  };
}

export function TracksHubPage() {
  const navigate = useNavigate();
  const { exams, activeExam, setActiveExam } = useActiveExam();
  const { user, profile } = useAuth();

  const firstName = formatStudentDisplayName(profile?.full_name);
  const daysRemaining = calculateDaysRemaining(profile?.target_exam_date);

  const currentExam =
    exams.find((e) => e.slug.toLowerCase() === activeExam?.slug?.toLowerCase()) ??
    exams[0] ??
    null;

  const otherExams = exams.filter((e) => e.id !== currentExam?.id);

  const hasResolvedExamId = Boolean(currentExam?.id && !currentExam.id.startsWith('fallback-'));
  const analyticsQuery = useQuery({
    queryKey: ['student-analytics-overview', currentExam?.id, user?.id],
    queryFn: () => analyticsService.getStudentAnalyticsOverview(currentExam!.id, user?.id),
    enabled: Boolean(hasResolvedExamId && user?.id),
    staleTime: 5 * 60_000,
  });

  const overview = analyticsQuery.data;
  const hasAttempts = Boolean(overview && overview.total_attempts > 0);
  const accuracyPct = hasAttempts
    ? Math.min(100, Math.max(0, Math.round(overview!.accuracy_pct)))
    : 0;

  function handleEnterCurrent() {
    if (currentExam) setActiveExam(currentExam);
    navigate('/dashboard');
  }

  function handleQuickNavigate(path: '/practice/cbt' | '/mistakes') {
    if (currentExam) setActiveExam(currentExam);
    navigate(path);
  }

  function handleSwitchTrack(exam: Exam) {
    setActiveExam(exam);
    navigate('/dashboard');
  }

  const currentMeta = currentExam ? getTrackMeta(currentExam.slug) : getTrackMeta('gat');
  const CurrentIcon = currentMeta.icon;

  return (
    <div dir="rtl" className="min-h-dvh bg-[#FAF8F5] text-[#090D16]">
      <main className="mx-auto max-w-3xl px-4 py-7 pb-24 sm:px-6 sm:py-12">
        {/* Top Greeting Row */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5 text-start">
            <h1 className="text-xl font-extrabold tracking-tight text-[#090D16] sm:text-2xl">
              {firstName ? `هلا، ${firstName}` : 'هلا بك'}
            </h1>
            <p className="text-xs text-slate-500 sm:text-sm">
              وش ودك تذاكر اليوم؟
            </p>
          </div>

          {daysRemaining !== null ? (
            <div className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 shadow-2xs">
              <CalendarClock className="h-3.5 w-3.5 text-[#059669]" aria-hidden="true" />
              <bdi dir="ltr" className="font-en tabular-nums">
                {daysRemaining}
              </bdi>
              <span>يوم على اختبارك</span>
            </div>
          ) : null}
        </div>

        {/* Bento Layout: 1 Hero Spotlight + 2 Calm Secondary Cards */}
        <div className="space-y-4">
          {currentExam ? (
            <section
              aria-label="مسارك الحالي"
              className={`relative overflow-hidden rounded-3xl bg-gradient-to-l ${currentMeta.accentGradient} p-6 text-white shadow-lg sm:p-8`}
            >
              {/* Subtle soft highlight */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-20 -left-20 h-56 w-56 rounded-full bg-white/10 blur-2xl"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-16 -right-16 h-44 w-44 rounded-full bg-black/10 blur-2xl"
              />

              <div className="relative space-y-6">
                {/* Badge + Icon */}
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-2 text-start">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold text-white backdrop-blur-xs">
                        مسارك الحالي
                      </span>
                      <span
                        dir="ltr"
                        className="font-en rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-bold text-white/90"
                      >
                        {currentMeta.code}
                      </span>
                    </div>

                    <h2 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                      {currentMeta.title}
                    </h2>
                    <p className="text-xs font-medium text-white/85 sm:text-sm">
                      {currentMeta.subtitle}
                    </p>
                  </div>

                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/15 text-white backdrop-blur-xs sm:h-14 sm:w-14">
                    <CurrentIcon className="h-6 w-6 sm:h-7 sm:w-7" aria-hidden="true" />
                  </div>
                </div>

                {/* Live Progress Bar */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-white/90">
                    <span>{hasAttempts ? 'دقتك الحالية في المسار' : 'جاهز للانطلاق'}</span>
                    {hasAttempts ? (
                      <bdi dir="ltr" className="font-en tabular-nums text-white">
                        {accuracyPct}%
                      </bdi>
                    ) : null}
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-white/20">
                    <div
                      className="h-full rounded-full bg-white transition-all duration-500"
                      style={{ width: `${hasAttempts ? Math.max(accuracyPct, 6) : 0}%` }}
                    />
                  </div>
                </div>

                {/* Primary CTA + 2 Quiet Secondary Links */}
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <button
                    type="button"
                    onClick={handleEnterCurrent}
                    className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-white px-6 py-3 text-sm font-extrabold text-[#064E3B] shadow-sm transition-all hover:bg-emerald-50 active:scale-[0.98]"
                  >
                    <span>أكمل مذاكرتك</span>
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  </button>

                  <div className="flex items-center justify-center gap-2 sm:justify-end">
                    <button
                      type="button"
                      onClick={() => handleQuickNavigate('/practice/cbt')}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-white/12 px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-white/20"
                    >
                      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>قاعة الاختبار</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickNavigate('/mistakes')}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-white/12 px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-white/20"
                    >
                      <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>أخطائي</span>
                    </button>
                  </div>
                </div>
              </div>
            </section>
          ) : null}

          {/* 2 Calm Secondary Track Cards */}
          {otherExams.length > 0 ? (
            <div className="grid grid-cols-2 gap-3 sm:gap-4">
              {otherExams.map((exam) => {
                const meta = getTrackMeta(exam.slug);
                const Icon = meta.icon;

                return (
                  <button
                    key={exam.id}
                    type="button"
                    onClick={() => handleSwitchTrack(exam)}
                    className="group flex min-h-[146px] flex-col justify-between rounded-3xl border border-slate-200/80 bg-white p-4 text-start shadow-xs transition-all hover:border-slate-300 hover:shadow-md active:scale-[0.98] sm:p-5"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${meta.iconBg} ${meta.iconText}`}
                        >
                          <Icon className="h-5 w-5" aria-hidden="true" />
                        </div>
                        <span
                          dir="ltr"
                          className="font-en rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-500"
                        >
                          {meta.code}
                        </span>
                      </div>

                      <div className="space-y-1">
                        <h3 className="text-base font-extrabold text-[#090D16] sm:text-lg">
                          {meta.shortTitle}
                        </h3>
                        <p className="line-clamp-2 text-[11px] leading-relaxed text-slate-500 sm:text-xs">
                          {meta.subtitle}
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 transition-colors group-hover:text-[#059669]">
                      <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>حوّل للمسار</span>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>
      </main>
    </div>
  );
}
