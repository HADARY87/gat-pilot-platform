import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  BookOpen,
  CheckCircle2,
  Clapperboard,
  KeyRound,
  Loader2,
  Play,
  Sparkles,
  Target,
} from 'lucide-react';
import { analyticsService, examService } from '../../services';
import type { Skill, SkillPerformanceMetric } from '../../types/domain';
import { Badge, Button, Card, SmartHubModal } from '../../components/ui';
import { GuaranteeTrackerCard } from '../../components/GuaranteeTrackerCard';
import { StudyPlanCard } from '../../components/StudyPlanCard';
import { formatStudentDisplayName } from '../../lib/privacy';
import { useActiveExam } from '../../context/ActiveExamContext';
import { AccessCodeRedemptionCard, useAuth } from '../auth';
import { SkillCapsuleJourney } from './SkillCapsuleJourney';

/**
 * Tab 1: "مساري" (The Live Path)
 * - Clean Bright iPad Studio vertical path of the active exam's skills.
 * - Distinguishes: Completed (#059669), Active Now (+1.5% عند الإتقان), Upcoming.
 * - Clicking any capsule opens the seamless 3-stage journey in place.
 */
export function DashboardPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, profile, hasActiveSubscription } = useAuth();
  const { activeExam, isLoading: examsLoading } = useActiveExam();

  const [selectedSkill, setSelectedSkill] = useState<Skill | null>(null);
  const [capsuleInitialStage, setCapsuleInitialStage] = useState<'foundation' | 'questions'>('foundation');
  const [stageRequestKey, setStageRequestKey] = useState(0);
  const [selectedSectionId, setSelectedSectionId] = useState<string>('all');
  const [isRedeemOpen, setIsRedeemOpen] = useState(false);
  const [continueTomorrowScheduled, setContinueTomorrowScheduled] = useState(false);

  function openSkillCapsule(skill: Skill, stage: 'foundation' | 'questions') {
    setCapsuleInitialStage(stage);
    setStageRequestKey((prev) => prev + 1);
    setSelectedSkill(skill);
  }

  const hasResolvedExamId = Boolean(activeExam?.id && !activeExam.id.startsWith('fallback-'));
  const examTitleAr = activeExam?.title_ar ?? 'اختبار القدرات العامة';

  const sectionsQuery = useQuery({
    queryKey: ['exam-sections', activeExam?.id],
    queryFn: () => examService.getSectionsByExam(activeExam!.id),
    enabled: hasResolvedExamId,
    staleTime: 15 * 60_000,
  });

  const skillsQuery = useQuery({
    queryKey: ['exam-skills', activeExam?.id],
    queryFn: () => examService.getSkillsByExam(activeExam!.id),
    enabled: hasResolvedExamId,
    staleTime: 15 * 60_000,
  });

  const analyticsQuery = useQuery({
    queryKey: ['student-analytics-overview', activeExam?.id, user?.id],
    queryFn: () => analyticsService.getStudentAnalyticsOverview(activeExam!.id, user?.id),
    enabled: Boolean(hasResolvedExamId && user?.id),
    staleTime: 5 * 60_000,
  });

  const overview = analyticsQuery.data;
  const readinessPct =
    overview && overview.total_attempts > 0 ? overview.estimated_score : 0;

  const metricsBySkillId = useMemo(() => {
    const map: Record<string, SkillPerformanceMetric> = {};
    for (const m of overview?.skill_metrics ?? []) {
      map[m.skill_id] = m;
    }
    return map;
  }, [overview?.skill_metrics]);

  const sections = sectionsQuery.data ?? [];
  const skills = skillsQuery.data ?? [];
  const filteredSkills = useMemo(
    () =>
      selectedSectionId === 'all'
        ? skills
        : skills.filter((sk) => sk.section_id === selectedSectionId),
    [skills, selectedSectionId]
  );

  // Reverse Bridge support: open a specific skill's foundation card when returning from a drill or "راجع الشرح"
  useEffect(() => {
    const state = location.state as { openFoundationSkillId?: string } | null;
    const targetId = state?.openFoundationSkillId;
    if (!targetId || skills.length === 0) return;
    const matched = skills.find((sk) => sk.id === targetId);
    if (matched) {
      openSkillCapsule(matched, 'foundation');
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.pathname, location.state, navigate, skills]);

  // Reset selected skill and section filter when switching active exam
  useEffect(() => {
    setSelectedSkill(null);
    setCapsuleInitialStage('foundation');
    setSelectedSectionId('all');
  }, [activeExam?.id]);

  // Scroll to top only when opening directly into questions stage (foundation mode handles its own worked-example scroll/focus)
  useEffect(() => {
    if (!selectedSkill || capsuleInitialStage !== 'questions') return;
    window.requestAnimationFrame(() => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }, [selectedSkill, capsuleInitialStage, stageRequestKey]);

  // Determine the first non-completed skill as "Active Now"
  const { activeSkillId, completedIds } = useMemo(() => {
    const done = new Set<string>();
    let firstIncomplete: string | null = null;

    for (const sk of skills) {
      const m = metricsBySkillId[sk.id];
      const accuracyPct =
        m && m.attempts_count > 0 ? Math.round((m.correct_count / m.attempts_count) * 100) : 0;
      const isMastered = Boolean(m && m.attempts_count >= 3 && accuracyPct >= 75);
      if (isMastered) {
        done.add(sk.id);
      } else if (!firstIncomplete) {
        firstIncomplete = sk.id;
      }
    }

    return { activeSkillId: firstIncomplete, completedIds: done };
  }, [skills, metricsBySkillId]);

  const activeSkill = useMemo(
    () => skills.find((sk) => sk.id === activeSkillId) ?? skills[0] ?? null,
    [skills, activeSkillId]
  );
  const dueMistakesCount = overview?.due_mistakes_count ?? 0;

  const watermarkText =
    formatStudentDisplayName(profile?.full_name) || user?.email || null;

  return (
    <div className="min-h-dvh pb-8">
      <main className="mx-auto max-w-3xl ps-4 pe-4 py-6 sm:ps-6 sm:pe-6 sm:py-8">
        {selectedSkill && hasResolvedExamId ? (
          <SkillCapsuleJourney
            examId={activeExam!.id}
            examSlug={activeExam!.slug}
            examTitleAr={examTitleAr}
            skill={selectedSkill}
            allSkills={skills.filter((sk) => sk.section_id === selectedSkill.section_id)}
            onSelectSkill={(sk) => openSkillCapsule(sk, 'foundation')}
            initialStage={capsuleInitialStage}
            stageRequestKey={stageRequestKey}
            currentReadinessPct={readinessPct}
            studentName={formatStudentDisplayName(profile?.full_name)}
            watermarkText={watermarkText}
            onExit={() => setSelectedSkill(null)}
          />
        ) : (
          <div className="space-y-6">
            {/* Calm Explanations Track Header */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1 text-start">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="primary" size="sm" icon={<BookOpen className="h-3.5 w-3.5" />}>
                    مسار الشروحات والتأسيس
                  </Badge>
                  <h1 className="text-xl font-extrabold text-[#090D16] sm:text-2xl">
                    شروحات وكبسولات المهارات
                  </h1>
                </div>
                <p className="text-xs font-medium text-slate-600 sm:text-sm">
                  {examTitleAr} • تصفّح القواعد الذهبية ومفاتيح الحل السريع بهدوء، ثم انتقل لجزء الأسئلة للتطبيق
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  startIcon={<Target className="h-4 w-4 text-blue-600" />}
                  onClick={() => navigate('/practice')}
                >
                  الانتقال إلى الأسئلة
                </Button>
                {!hasActiveSubscription ? (
                  <Button
                    variant="outline"
                    size="sm"
                    startIcon={<KeyRound className="h-4 w-4" />}
                    onClick={() => setIsRedeemOpen(true)}
                  >
                    تفعيل كود
                  </Button>
                ) : null}
              </div>
            </div>

            {/* Focused Unified Card: "مهمتك دلوقتي" (1) Worked Example -> (2) 3 Practice Questions -> (3) Spaced Mistake Review */}
            <Card
              padding="md"
              className="border-[var(--brand-primary)]/30 bg-gradient-to-b from-[var(--brand-soft)]/50 to-white shadow-xs"
            >
              <div className="space-y-4 text-start">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <Badge variant="primary" size="sm" icon={<Sparkles className="h-3 w-3" />}>
                        مهمتك دلوقتي
                      </Badge>
                      {activeSkill ? (
                        <span className="text-xs font-bold text-slate-600">
                          {activeSkill.title_ar}
                        </span>
                      ) : null}
                    </div>
                    <h2 className="text-base font-extrabold text-[#090D16] sm:text-lg">
                      مسار إنجازك السريع في 3 خطوات متتابعة
                    </h2>
                  </div>

                  <Button
                    variant="primary"
                    size="sm"
                    startIcon={<Play className="h-3.5 w-3.5 fill-current" />}
                    onClick={() => {
                      if (activeSkill) {
                        openSkillCapsule(activeSkill, 'foundation');
                      } else {
                        navigate('/practice');
                      }
                    }}
                  >
                    ابدأ مهمتك الآن
                  </Button>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  {/* Step 1: Worked Example */}
                  <button
                    type="button"
                    onClick={() => {
                      if (activeSkill) {
                        openSkillCapsule(activeSkill, 'foundation');
                      } else {
                        navigate('/practice');
                      }
                    }}
                    className="flex flex-col justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-white p-3.5 text-start transition-colors hover:border-[var(--brand-primary)] hover:bg-[var(--brand-soft)]/30"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[var(--brand-soft)] font-en text-xs font-extrabold text-[var(--brand-primary)] tabular-nums">
                        1
                      </span>
                      <span className="text-[11px] font-bold text-[var(--brand-primary)]">
                        مثال محلول
                      </span>
                    </div>
                    <div className="space-y-0.5">
                      <p className="text-xs font-extrabold text-[#090D16]">
                        افهم القاعدة والمثال المحلول
                      </p>
                      <p className="text-[11px] leading-relaxed text-slate-500">
                        {activeSkill
                          ? `بطاقة تأسيس «${activeSkill.title_ar}»`
                          : 'استعرض القاعدة الذهبية ومفتاح الحل السريع'}
                      </p>
                    </div>
                  </button>

                  {/* Step 2: 3 Practice Questions */}
                  <button
                    type="button"
                    onClick={() => {
                      if (activeSkill) {
                        openSkillCapsule(activeSkill, 'questions');
                      } else {
                        navigate('/practice/daily-plan');
                      }
                    }}
                    className="flex flex-col justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-white p-3.5 text-start transition-colors hover:border-[var(--brand-primary)] hover:bg-[var(--brand-soft)]/30"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-blue-50 font-en text-xs font-extrabold text-blue-700 tabular-nums">
                        2
                      </span>
                      <span className="text-[11px] font-bold text-blue-700">
                        3 أسئلة تطبيقية
                      </span>
                    </div>
                    <div className="space-y-0.5">
                      <p className="text-xs font-extrabold text-[#090D16]">
                        طبّق فوراً على 3 أسئلة
                      </p>
                      <p className="text-[11px] leading-relaxed text-slate-500">
                        تثبيت فوري للمهارة مع تصحيح وشرح لكل خطوة
                      </p>
                    </div>
                  </button>

                  {/* Step 3: Spaced / Scheduled Mistake Review */}
                  <button
                    type="button"
                    onClick={() => navigate('/mistakes')}
                    className="flex flex-col justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-white p-3.5 text-start transition-colors hover:border-amber-300 hover:bg-amber-50/40"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-amber-50 font-en text-xs font-extrabold text-amber-700 tabular-nums">
                        3
                      </span>
                      <span className="text-[11px] font-bold text-amber-800">
                        مراجعة مجدولة (SRS)
                      </span>
                    </div>
                    <div className="space-y-0.5">
                      <p className="text-xs font-extrabold text-[#090D16]">
                        راجع أخطاءك المستحقة
                      </p>
                      <p className="text-[11px] leading-relaxed text-slate-500">
                        {dueMistakesCount > 0 ? (
                          <>
                            لديك{' '}
                            <span dir="ltr" className="font-en font-bold text-amber-800 tabular-nums">
                              {dueMistakesCount}
                            </span>{' '}
                            أسئلة جاهزة للاستعادة اليوم
                          </>
                        ) : (
                          'لا توجد أخطاء متأخرة — دفتر أخطائك محدث بالكامل'
                        )}
                      </p>
                    </div>
                  </button>
                </div>

                <div className="flex flex-col justify-between gap-2.5 rounded-xl border border-[#E2E8F0] bg-slate-50/80 px-3.5 py-2.5 sm:flex-row sm:items-center">
                  <p className="text-[11px] leading-relaxed text-slate-600">
                    التركيز على مهارة واحدة يومياً يبني الإتقان دون إرهاق؛ وإن اكتفيت اليوم فخطة الغد جاهزة لاستئناف نفس المسار.
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setContinueTomorrowScheduled(true)}
                  >
                    {continueTomorrowScheduled ? 'تم ضبط الاستكمال لغداً ✓' : 'كمّل بكرة'}
                  </Button>
                </div>
              </div>
            </Card>

            {/* Active-Exam Scoped Student Study Plan Card */}
            <StudyPlanCard key={activeExam?.id ?? 'default'} />

            {/* Five-condition Guarantee Progress Tracker */}
            <GuaranteeTrackerCard />

            {/* Section Filter Bar for Skills Map */}
            {sections.length > 1 ? (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedSectionId('all')}
                  className={[
                    'min-h-[38px] rounded-xl px-3 text-xs font-bold transition-colors',
                    selectedSectionId === 'all'
                      ? 'bg-[var(--brand-primary)] text-white'
                      : 'border border-[#E2E8F0] bg-white text-slate-700 hover:bg-slate-50',
                  ].join(' ')}
                >
                  جميع الأقسام ({skills.length})
                </button>
                {sections.map((sec) => {
                  const secCount = skills.filter((s) => s.section_id === sec.id).length;
                  return (
                    <button
                      key={sec.id}
                      type="button"
                      onClick={() => setSelectedSectionId(sec.id)}
                      className={[
                        'min-h-[38px] rounded-xl px-3 text-xs font-bold transition-colors',
                        selectedSectionId === sec.id
                          ? 'bg-[var(--brand-primary)] text-white'
                          : 'border border-[#E2E8F0] bg-white text-slate-700 hover:bg-slate-50',
                      ].join(' ')}
                    >
                      {sec.title_ar} ({secCount})
                    </button>
                  );
                })}
              </div>
            ) : null}

            {/* Vertical Live Path */}
            {examsLoading || skillsQuery.isLoading ? (
              <Card padding="lg" className="flex flex-col items-center justify-center gap-3 border-[#E2E8F0] bg-white py-14 text-center">
                <Loader2 className="h-7 w-7 animate-spin text-[var(--brand-primary)]" />
                <p className="text-sm font-semibold text-slate-600">جارٍ تحميل خريطة المهارات...</p>
              </Card>
            ) : filteredSkills.length === 0 ? (
              <Card padding="lg" className="border-[#E2E8F0] bg-white text-center text-sm text-slate-600">
                لا توجد مهارات مضافة لهذا القسم حتى الآن.
              </Card>
            ) : (
              <div className="relative space-y-4 ps-6 sm:ps-8">
                {/* Connecting Vertical Spine */}
                <div
                  aria-hidden="true"
                  className="absolute bottom-6 start-[15px] top-6 w-0.5 bg-[#E2E8F0] sm:start-[19px]"
                />

                {filteredSkills.map((skill, idx) => {
                  const metric = metricsBySkillId[skill.id];
                  const isCompleted = completedIds.has(skill.id);
                  const isActive = skill.id === activeSkillId;
                  const hasVideo = Boolean(skill.video_url?.trim());

                  return (
                    <div key={skill.id} className="relative">
                      {/* Path Node Indicator */}
                      <span
                        aria-hidden="true"
                        className={[
                          'absolute -start-6 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border-2 text-xs font-extrabold transition-all sm:-start-8 sm:h-9 sm:w-9',
                          isCompleted
                            ? 'border-emerald-600 bg-emerald-600 text-white'
                            : isActive
                              ? 'border-[var(--brand-primary)] bg-white text-[var(--brand-primary)] ring-4 ring-[var(--brand-ring)]'
                              : 'border-[#CBD5E1] bg-white text-slate-500',
                        ].join(' ')}
                      >
                        {isCompleted ? (
                          <CheckCircle2 className="h-4 w-4" />
                        ) : (
                          <span dir="ltr" className="font-en">
                            {idx + 1}
                          </span>
                        )}
                      </span>

                      {/* Capsule Card */}
                      <button
                        type="button"
                        onClick={() => openSkillCapsule(skill, 'foundation')}
                        className={[
                          'group flex w-full items-center justify-between gap-3 rounded-2xl border bg-white p-4 text-start transition-all hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)] sm:p-5',
                          isCompleted
                            ? 'border-emerald-200 bg-emerald-50/35'
                            : isActive
                              ? 'border-[var(--brand-primary)] shadow-[0_8px_24px_var(--brand-ring)]'
                              : 'border-[#E2E8F0]',
                        ].join(' ')}
                      >
                        <div className="min-w-0 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="text-sm font-extrabold text-[#090D16] sm:text-base">
                              {skill.title_ar}
                            </h2>

                            {isActive ? (
                              <Badge
                                variant="primary"
                                size="sm"
                                icon={<Sparkles className="h-3 w-3" />}
                              >
                                +1.5% عند الإتقان
                              </Badge>
                            ) : isCompleted ? (
                              <Badge variant="success" size="sm">
                                مكتملة ✓
                              </Badge>
                            ) : null}
                          </div>

                          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                            {hasVideo ? (
                              <span className="inline-flex items-center gap-1 font-semibold text-[var(--brand-primary)]">
                                <Clapperboard className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>فيديو شرح في دقيقة</span>
                              </span>
                            ) : null}
                            <span>
                              {metric && metric.attempts_count > 0
                                ? `دقتك: ${Math.round(
                                    (metric.correct_count / metric.attempts_count) * 100
                                  )}% (${metric.attempts_count} أسئلة)`
                                : '3 أسئلة تطبيقية مباشرة'}
                            </span>
                          </div>
                        </div>

                        <span
                          className={[
                            'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors',
                            isCompleted
                              ? 'bg-emerald-100 text-emerald-700'
                              : isActive
                                ? 'bg-[var(--brand-primary)] text-white'
                                : 'bg-slate-100 text-slate-600 group-hover:bg-[var(--brand-soft)] group-hover:text-[var(--brand-primary)]',
                          ].join(' ')}
                        >
                          <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                        </span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>

      <SmartHubModal
        isOpen={isRedeemOpen}
        onClose={() => setIsRedeemOpen(false)}
        title="تفعيل كود الاشتراك"
      >
        <AccessCodeRedemptionCard />
      </SmartHubModal>
    </div>
  );
}
