import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  BookOpen,
  ChevronDown,
  Clock,
  Compass,
  Loader2,
  Play,
  Sparkles,
  Target,
  Zap,
} from 'lucide-react';
import { analyticsService, examService } from '../../services';
import { aggregateStepSkillMetrics, buildUnifiedStepSections } from '../../lib/stepSections';
import type { QuizMode, SkillPerformanceMetric, UUID } from '../../types/domain';
import { Badge, Button, Card } from '../../components/ui';
import { StepSectionCardsGrid } from '../../components/quiz/StepSectionCardsGrid';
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
  const [selectedSectionFilter, setSelectedSectionFilter] = useState<string>('all');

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
    focusSkillIds?: UUID[],
    focusSectionTitleAr?: string
  ) {
    const route = mode === 'diagnostic' ? '/practice/diagnostic' : '/practice/daily-plan';
    const isSectionFocused = Boolean(focusSkillIds && focusSkillIds.length > 0);

    navigate(route, {
      state: {
        mode,
        examId: activeExam?.id ?? null,
        examSlug: activeExam?.slug ?? 'gat',
        examTitleAr,
        dailyPlan: mode === 'daily_plan' && !isSectionFocused ? dailyPlan : undefined,
        focusSkillIds: isSectionFocused ? focusSkillIds : undefined,
        focusSectionTitleAr: isSectionFocused ? focusSectionTitleAr : undefined,
      },
    });
  }

  const sections = sectionsQuery.data ?? [];
  const visibleSections = useMemo(
    () =>
      selectedSectionFilter === 'all'
        ? sections
        : sections.filter((s) => s.id === selectedSectionFilter),
    [sections, selectedSectionFilter]
  );
  const skills = skillsQuery.data ?? [];
  const visibleSkillIds = useMemo(() => {
    if (selectedSectionFilter === 'all') return null;
    return new Set(
      skills.filter((sk) => sk.section_id === selectedSectionFilter).map((sk) => sk.id)
    );
  }, [skills, selectedSectionFilter]);

  const unifiedStepSections = useMemo(
    () => (isStepExam ? buildUnifiedStepSections(sections, skills) : []),
    [isStepExam, sections, skills]
  );
  const displayedSkillMetrics = useMemo(() => {
    const base = isStepExam
      ? aggregateStepSkillMetrics(sections, skills, overview?.skill_metrics ?? [])
      : overview?.skill_metrics ?? [];
    if (!visibleSkillIds) return base;
    return base.filter((m) => visibleSkillIds.has(m.skill_id));
  }, [isStepExam, sections, skills, overview?.skill_metrics, visibleSkillIds]);
  const isLoading = sectionsQuery.isLoading || skillsQuery.isLoading;

  return (
    <main className="mx-auto max-w-4xl space-y-6 ps-4 pe-4 py-6 sm:ps-6 sm:pe-6 sm:py-8">
      {/* Focused Questions Track Header Card */}
      <Card padding="lg" className="border-blue-200/80 bg-white shadow-xs overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 min-w-0 max-w-full">
          <div className="flex min-w-0 items-start gap-3 text-start">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-blue-700 ring-1 ring-blue-200">
              <Target className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="info" size="sm">
                  مسار الأسئلة والتدريب
                </Badge>
                <h1 className="text-lg font-extrabold text-slate-900 sm:text-xl">
                  بنك الأسئلة والاختبارات
                </h1>
                <Badge variant="primary" size="sm">
                  {examTitleAr}
                </Badge>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 sm:text-sm">
                اختر جلسة تدريب مركّزة على مهارة محددة، أو خُض السبرنت، التشخيصي، أو محاكي قياس.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full">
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
              startIcon={<Zap className="h-4 w-4 text-amber-600" />}
              onClick={() => navigate('/practice/sprint')}
            >
              سبرنت 60ث
            </Button>
            <Button
              variant="outline"
              size="md"
              className="min-h-[44px]"
              startIcon={<Compass className="h-4 w-4" />}
              onClick={() => launchPractice('diagnostic')}
            >
              {isStepExam ? 'التشخيصي الكامل (24 سؤالاً)' : 'تشخيص القدرات (24 سؤالاً)'}
            </Button>
            <Button
              variant="outline"
              size="md"
              className="min-h-[44px]"
              startIcon={<Clock className="h-4 w-4" />}
              onClick={() => navigate('/practice/cbt')}
            >
              المحاكي CBT
            </Button>
            <Button
              variant="ghost"
              size="md"
              className="min-h-[44px]"
              startIcon={<BookOpen className="h-4 w-4 text-[var(--brand-primary)]" />}
              onClick={() => navigate('/dashboard')}
            >
              مسار الشروحات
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
          <StepSectionCardsGrid
            unifiedSections={unifiedStepSections}
            metricsBySkillId={metricsBySkillId}
            fullExamCtaLabel="ابدأ الاختبار الشامل"
            sectionCtaLabel="ابدأ القسم"
            onStartFullExam={() => navigate('/practice/cbt')}
            onSelectSection={(bucket) =>
              launchPractice('daily_plan', bucket.skillIds, bucket.fullTitleAr)
            }
            onSelectSubSkill={(subSkill, bucket) =>
              launchPractice(
                'daily_plan',
                subSkill.skillIds,
                `${bucket.titleAr} — ${subSkill.titleAr}`
              )
            }
          />
        ) : sections.length > 0 ? (
          <div className="space-y-3">
            {/* Section Filter Pills */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedSectionFilter('all')}
                className={[
                  'min-h-[38px] rounded-xl px-3 text-xs font-bold transition-colors',
                  selectedSectionFilter === 'all'
                    ? 'bg-[var(--brand-primary)] text-white'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50',
                ].join(' ')}
              >
                جميع الأقسام ({sections.length})
              </button>
              {sections.map((sec) => (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => {
                    setSelectedSectionFilter(sec.id);
                    setExpandedSectionId(sec.id);
                  }}
                  className={[
                    'min-h-[38px] rounded-xl px-3 text-xs font-bold transition-colors',
                    selectedSectionFilter === sec.id
                      ? 'bg-[var(--brand-primary)] text-white'
                      : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50',
                  ].join(' ')}
                >
                  {sec.title_ar}
                </button>
              ))}
            </div>

            {visibleSections.map((section) => {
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

                              <div className="flex flex-wrap items-center gap-2 shrink-0">
                                <Button
                                  variant="primary"
                                  size="sm"
                                  className="min-h-[42px]"
                                  startIcon={<Play className="h-3.5 w-3.5" />}
                                  onClick={() =>
                                    launchPractice('daily_plan', [skill.id], skill.title_ar)
                                  }
                                >
                                  تدرب على هذه المهارة
                                </Button>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="min-h-[42px]"
                                  startIcon={<BookOpen className="h-3.5 w-3.5" />}
                                  onClick={() =>
                                    navigate('/dashboard', {
                                      state: { openFoundationSkillId: skill.id },
                                    })
                                  }
                                >
                                  راجع الشرح
                                </Button>
                              </div>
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

      {/* Weakest Skills Ranked by Speed × Accuracy (4 unified sections for STEP, zero GAT leak) */}
      <WeakestSkillsCard
        skills={displayedSkillMetrics}
        totalAttempts={overview?.total_attempts ?? 0}
        onStartDiagnostic={() => launchPractice('diagnostic')}
      />
    </main>
  );
}
