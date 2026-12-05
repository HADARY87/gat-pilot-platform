import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  BookOpen,
  ChevronDown,
  Compass,
  Loader2,
  Play,
  Sparkles,
} from 'lucide-react';
import { analyticsService, examService } from '../../services';
import { buildUnifiedStepSections } from '../../lib/stepSections';
import type { QuizMode, SkillPerformanceMetric, UUID } from '../../types/domain';
import { Badge, Button, Card } from '../../components/ui';
import { useActiveExam } from '../../context/ActiveExamContext';
import { useAuth } from '../auth';
import { generateDailyPracticePlan } from './dailyPlanGenerator';
import { WeakestSkillsCard } from './WeakestSkillsCard';

/**
 * Single-Responsibility Training & Foundation Page (`/practice`).
 * Dedicated exclusively to the active exam's sections, sub-skills, mastery levels,
 * and launching focused adaptive practice — zero duplicate CBT or Mistake Vault cards.
 */
export function PracticeHubPage() {
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const { activeExam } = useActiveExam();
  const [expandedSectionId, setExpandedSectionId] = useState<string | null>(null);

  const hasResolvedExamId = Boolean(activeExam?.id && !activeExam.id.startsWith('fallback-'));
  const isStepExam = (activeExam?.slug ?? '').toLowerCase() === 'step';
  const examTitleAr = activeExam?.title_ar ?? 'اختبار القدرات العامة';

  const sectionsQuery = useQuery({
    queryKey: ['practice-hub-sections', activeExam?.id],
    queryFn: () => examService.getSectionsByExam(activeExam!.id),
    enabled: hasResolvedExamId,
    staleTime: 120_000,
  });

  const skillsQuery = useQuery({
    queryKey: ['practice-hub-skills', activeExam?.id],
    queryFn: () => examService.getSkillsByExam(activeExam!.id),
    enabled: hasResolvedExamId,
    staleTime: 120_000,
  });

  const analyticsQuery = useQuery({
    queryKey: ['student-analytics-overview', activeExam?.id, user?.id],
    queryFn: () => analyticsService.getStudentAnalyticsOverview(activeExam!.id, user?.id),
    enabled: Boolean(hasResolvedExamId && user?.id),
  });

  const overview = analyticsQuery.data;

  const dailyPlan = useMemo(
    () =>
      generateDailyPracticePlan({
        targetExamDate: profile?.target_exam_date ?? null,
        dueMistakesCount: overview?.due_mistakes_count ?? 0,
        skillMetrics: overview?.skill_metrics ?? [],
        defaultDailyQuestions: 15,
      }),
    [profile?.target_exam_date, overview?.due_mistakes_count, overview?.skill_metrics]
  );

  const metricsBySkillId = useMemo(() => {
    const map: Record<string, SkillPerformanceMetric> = {};
    for (const metric of overview?.skill_metrics ?? []) {
      map[metric.skill_id] = metric;
    }
    return map;
  }, [overview?.skill_metrics]);

  function launchPractice(
    mode: Extract<QuizMode, 'daily_plan' | 'diagnostic'>,
    recommendedSkillIds?: UUID[]
  ) {
    const route = mode === 'diagnostic' ? '/practice/diagnostic' : '/practice/daily-plan';
    const scopedPlan =
      mode === 'daily_plan' && recommendedSkillIds && recommendedSkillIds.length > 0
        ? { ...dailyPlan, recommendedSkillIds }
        : mode === 'daily_plan'
          ? dailyPlan
          : undefined;

    navigate(route, {
      state: {
        mode,
        examId: activeExam?.id ?? null,
        examSlug: activeExam?.slug ?? 'gat',
        examTitleAr,
        dailyPlan: scopedPlan,
      },
    });
  }

  const sections = sectionsQuery.data ?? [];
  const skills = skillsQuery.data ?? [];
  const unifiedStepSections = useMemo(
    () => (isStepExam ? buildUnifiedStepSections(sections, skills) : []),
    [isStepExam, sections, skills]
  );
  const isLoading = sectionsQuery.isLoading || skillsQuery.isLoading;

  return (
    <main className="mx-auto max-w-4xl space-y-6 ps-4 pe-4 py-6 sm:ps-6 sm:pe-6 sm:py-8">
      {/* Focused Training Header Card */}
      <Card padding="lg" className="border-[var(--brand-border)] bg-white shadow-xs">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3 text-start">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--brand-soft)] text-[var(--brand-primary)] ring-1 ring-[var(--brand-border)]">
              <BookOpen className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-extrabold text-slate-900 sm:text-xl">
                  التدريب والتأسيس
                </h1>
                <Badge variant="primary" size="sm">
                  {examTitleAr}
                </Badge>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 sm:text-sm">
                تدرّب على أقسام ومهارات الاختبار خطوة بخطوة، أو ابدأ جلسة تكيّفية تركز على أضعف
                مهاراتك.
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:shrink-0">
            <Button
              variant="primary"
              size="md"
              className="min-h-[44px]"
              startIcon={<Sparkles className="h-4 w-4" />}
              onClick={() => launchPractice('daily_plan')}
            >
              جلسة تدريب تكيّفية
            </Button>
            <Button
              variant="outline"
              size="md"
              className="min-h-[44px]"
              startIcon={<Compass className="h-4 w-4" />}
              onClick={() => launchPractice('diagnostic')}
            >
              التشخيصي المجاني
            </Button>
          </div>
        </div>
      </Card>

      {/* Sections & Collapsible Sub-Skills */}
      <section aria-label="أقسام ومهارات الاختبار" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-extrabold text-slate-800 sm:text-base">
            أقسام ومهارات {examTitleAr}
          </h2>
          {skills.length > 0 ? (
            <span className="text-xs font-semibold text-slate-500">
              {sections.length} أقسام • {skills.length} مهارة
            </span>
          ) : null}
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white py-12 text-sm text-slate-600">
            <Loader2 className="h-5 w-5 animate-spin text-[var(--brand-primary)]" />
            <span>جارٍ تحميل أقسام ومهارات الاختبار...</span>
          </div>
        ) : isStepExam ? (
          /* Unified 4-Card Weighted STEP Layout (40% Reading / 30% Grammar / 20% Listening / 10% Compositional Analysis) */
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {unifiedStepSections.map((bucket) => {
              const bucketMetrics = bucket.skillIds
                .map((id) => metricsBySkillId[id])
                .filter((m): m is SkillPerformanceMetric => Boolean(m && m.attempts_count > 0));
              const totalAttemptsInBucket = bucketMetrics.reduce(
                (sum, m) => sum + m.attempts_count,
                0
              );
              const avgMasteryPct =
                bucketMetrics.length > 0
                  ? Math.max(
                      0,
                      Math.min(
                        100,
                        Math.round(
                          (bucketMetrics.reduce((sum, m) => sum + (1 - m.wrong_rate), 0) /
                            bucketMetrics.length) *
                            100
                        )
                      )
                    )
                  : 0;
              const targetBankCount = bucket.weightPct * 20; // 800 / 600 / 400 / 200 out of 2000

              return (
                <Card
                  key={bucket.key}
                  padding="md"
                  className="flex flex-col justify-between gap-4 border-slate-200/90 bg-white shadow-xs transition-all hover:border-[var(--brand-border)] hover:shadow-sm"
                >
                  <div className="space-y-2.5 text-start">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-extrabold text-slate-900 sm:text-base">
                        {bucket.titleAr}
                      </h3>
                      <Badge variant="primary" size="md">
                        الوزن {bucket.weightPct}%
                      </Badge>
                    </div>

                    <p className="text-xs leading-relaxed text-slate-600">
                      {bucket.subtitleAr}
                    </p>

                    <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[11px] font-semibold text-slate-500">
                      <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-slate-700">
                        حصة البنك: {targetBankCount} سؤال
                      </span>
                      {bucket.skills.length > 1 ? (
                        <span className="rounded-lg bg-[var(--brand-soft)] px-2 py-0.5 text-[var(--brand-text)]">
                          {bucket.skills.length} مهارات مدمجة
                        </span>
                      ) : null}
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-500">
                          {totalAttemptsInBucket > 0
                            ? `${totalAttemptsInBucket} محاولة مسجّلة`
                            : 'ابدأ أول تدريب في هذا القسم'}
                        </span>
                        <span className="font-extrabold text-[var(--brand-text)]">
                          {totalAttemptsInBucket > 0 ? `إتقان ${avgMasteryPct}%` : 'جديد'}
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-[var(--brand-primary)] transition-all"
                          style={{
                            width: `${totalAttemptsInBucket > 0 ? Math.max(8, avgMasteryPct) : 0}%`,
                          }}
                        />
                      </div>
                    </div>

                    <Button
                      variant="primary"
                      size="md"
                      fullWidth
                      className="min-h-[44px]"
                      startIcon={<Play className="h-4 w-4" />}
                      onClick={() => launchPractice('daily_plan', bucket.skillIds)}
                    >
                      ابدأ التدريب
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        ) : sections.length > 0 ? (
          <div className="space-y-3">
            {sections.map((section) => {
              const sectionSkills = skills.filter((sk) => sk.section_id === section.id);
              const isExpanded =
                expandedSectionId === section.id ||
                (expandedSectionId === null && section.id === sections[0]?.id);

              return (
                <div
                  key={section.id}
                  className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs"
                >
                  <button
                    type="button"
                    onClick={() => setExpandedSectionId(isExpanded ? '__none__' : section.id)}
                    className="flex min-h-[60px] w-full items-center justify-between gap-3 px-4 py-3.5 text-start transition-colors hover:bg-slate-50"
                  >
                    <div className="min-w-0">
                      <h3 className="text-sm font-extrabold text-slate-900 sm:text-base">
                        {section.title_ar}
                      </h3>
                      <p className="text-xs text-slate-500">{sectionSkills.length} مهارة فرعية</p>
                    </div>
                    <ChevronDown
                      className={`h-5 w-5 shrink-0 text-slate-500 transition-transform duration-200 ${
                        isExpanded ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>

                  {isExpanded ? (
                    <div className="space-y-2.5 border-t border-slate-100 bg-slate-50/60 p-4">
                      {sectionSkills.length === 0 ? (
                        <p className="text-xs text-slate-500">
                          لا توجد مهارات مضافة في هذا القسم بعد.
                        </p>
                      ) : (
                        sectionSkills.map((skill) => {
                          const metric = metricsBySkillId[skill.id];
                          const masteryPct =
                            metric && metric.attempts_count > 0
                              ? Math.max(
                                  0,
                                  Math.min(100, Math.round((1 - metric.wrong_rate) * 100))
                                )
                              : 0;

                          return (
                            <div
                              key={skill.id}
                              className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between"
                            >
                              <div className="min-w-0 flex-1 space-y-1.5">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-sm font-bold text-slate-900">
                                    {skill.title_ar}
                                  </span>
                                  <span className="text-xs font-extrabold text-[var(--brand-text)]">
                                    {metric && metric.attempts_count > 0
                                      ? `إتقان ${masteryPct}%`
                                      : 'جديدة'}
                                  </span>
                                </div>
                                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                                  <div
                                    className="h-full rounded-full bg-[var(--brand-primary)] transition-all"
                                    style={{
                                      width: `${metric && metric.attempts_count > 0 ? Math.max(8, masteryPct) : 0}%`,
                                    }}
                                  />
                                </div>
                              </div>

                              <Button
                                variant="outline"
                                size="sm"
                                className="min-h-[44px] shrink-0"
                                startIcon={<Play className="h-3.5 w-3.5" />}
                                onClick={() => launchPractice('daily_plan')}
                              >
                                ابدأ التدريب
                              </Button>
                            </div>
                          );
                        })
                      )}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        ) : null}
      </section>

      {/* Weakest Skills Ranked by Speed × Accuracy */}
      <WeakestSkillsCard
        skills={overview?.skill_metrics ?? []}
        totalAttempts={overview?.total_attempts ?? 0}
        onStartDiagnostic={() => launchPractice('diagnostic')}
      />
    </main>
  );
}
