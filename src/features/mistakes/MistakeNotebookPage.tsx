import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  BookOpenCheck,
  CheckCircle2,
  Clock,
  Flag,
  Lock,
  Play,
  RefreshCw,
} from 'lucide-react';
import { analyticsService, examService, practiceService } from '../../services';
import type { PublicQuestion, Skill, StudentMistake, UUID } from '../../types/domain';
import { Badge, Button, Card, CardContent, CardHeader } from '../../components/ui';
import { MathText } from '../../components/math/MathText';
import { useActiveExam } from '../../context/ActiveExamContext';
import { useAuth } from '../auth';
import { ARABIC_OPTION_NAMES } from '../quiz-engine';
import { MistakeReviewSession } from './MistakeReviewSession';
import { ReportQuestionModal } from './ReportQuestionModal';
import { TrapRadarCard } from './TrapRadarCard';
import { SpeedAccuracyRadarCard } from './SpeedAccuracyRadarCard';

type MistakeFilter = 'due' | 'active' | 'mastered';

function formatReviewDate(isoString: string): { label: string; isDue: boolean } {
  const target = new Date(isoString);
  const now = new Date();
  if (Number.isNaN(target.getTime())) {
    return { label: isoString, isDue: false };
  }

  if (target.getTime() <= now.getTime()) {
    return { label: 'مستحق للمراجعة الآن', isDue: true };
  }

  const formatted = new Intl.DateTimeFormat('ar-SA-u-ca-gregory', {
    month: 'short',
    day: 'numeric',
  }).format(target);
  return { label: `المراجعة القادمة: ${formatted}`, isDue: false };
}

function getSrsStageBadge(stage: number): { label: string; variant: 'danger' | 'warning' | 'info' | 'success' } {
  if (stage >= 3) return { label: 'متقن', variant: 'success' };
  if (stage === 2) return { label: 'المرحلة 2 (+7 أيام)', variant: 'info' };
  if (stage === 1) return { label: 'المرحلة 1 (+3 أيام)', variant: 'warning' };
  return { label: 'المرحلة 0 (+1 يوم)', variant: 'danger' };
}

export function MistakeNotebookPage() {
  const navigate = useNavigate();
  const { hasActiveSubscription } = useAuth();
  const { activeExam, isLoading: examsLoading } = useActiveExam();

  const [filter, setFilter] = useState<MistakeFilter>('due');
  const [isReviewing, setIsReviewing] = useState(false);
  const [reportingQuestionId, setReportingQuestionId] = useState<UUID | null>(null);

  const skillsQuery = useQuery({
    queryKey: ['exam-skills', activeExam?.id],
    queryFn: () => examService.getSkillsByExam(activeExam!.id),
    enabled: Boolean(activeExam?.id),
  });

  const mistakesQuery = useQuery({
    queryKey: ['student-mistakes'],
    queryFn: () => practiceService.getStudentMistakes({ includeMastered: true }),
  });

  const attemptsQuery = useQuery({
    queryKey: ['student-attempts-radar', activeExam?.id],
    queryFn: () => analyticsService.getUserAttempts({ limit: 300 }),
  });

  const allMistakes = mistakesQuery.data ?? [];
  const activeMistakes = useMemo(
    () => allMistakes.filter((m) => !m.is_mastered),
    [allMistakes]
  );
  const masteredMistakes = useMemo(
    () => allMistakes.filter((m) => m.is_mastered),
    [allMistakes]
  );
  const masteredCount = masteredMistakes.length;

  const dueMistakes = useMemo(() => {
    const nowMs = Date.now();
    return activeMistakes.filter((m) => new Date(m.next_review_at).getTime() <= nowMs);
  }, [activeMistakes]);

  const displayedMistakes =
    filter === 'due' ? dueMistakes : filter === 'mastered' ? masteredMistakes : activeMistakes;

  const questionIds = useMemo(
    () => allMistakes.map((m) => m.question_id),
    [allMistakes]
  );

  const questionsQuery = useQuery({
    queryKey: ['mistake-public-questions', questionIds],
    queryFn: () => examService.getPublicQuestionsByIds(questionIds),
    enabled: questionIds.length > 0,
  });

  const questionsById = useMemo(() => {
    const map: Record<UUID, PublicQuestion> = {};
    for (const q of questionsQuery.data ?? []) {
      map[q.id] = q;
    }
    return map;
  }, [questionsQuery.data]);

  const skillsById = useMemo(() => {
    const map: Record<UUID, Skill> = {};
    for (const sk of skillsQuery.data ?? []) {
      map[sk.id] = sk;
    }
    return map;
  }, [skillsQuery.data]);

  const mistakesByQuestionId = useMemo(() => {
    const map: Record<UUID, StudentMistake> = {};
    for (const m of activeMistakes) {
      map[m.question_id] = m;
    }
    return map;
  }, [activeMistakes]);

  const isLoading =
    examsLoading || mistakesQuery.isLoading || (questionIds.length > 0 && questionsQuery.isLoading);

  return (
    <div className="min-h-dvh bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 ps-4 pe-4 py-3 sm:ps-6 sm:pe-6">
          <div className="flex items-center gap-2.5">
            <Button
              variant="ghost"
              size="sm"
              startIcon={<ArrowRight className="h-4 w-4" />}
              onClick={() => navigate('/dashboard')}
            >
              لوحة الطالب
            </Button>
            <h1 className="text-sm font-bold text-slate-900 sm:text-base">
              دفتر الأخطاء الذكي (SRS)
            </h1>
          </div>

          <Button
            variant="ghost"
            size="sm"
            aria-label="تحديث دفتر الأخطاء"
            onClick={() => void mistakesQuery.refetch()}
            startIcon={
              <RefreshCw
                className={`h-4 w-4 ${mistakesQuery.isFetching ? 'animate-spin' : ''}`}
              />
            }
          >
            <span className="hidden sm:inline">تحديث</span>
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-6 ps-4 pe-4 py-6 sm:ps-6 sm:pe-6 sm:py-8">
        {isReviewing && activeExam ? (
          <MistakeReviewSession
            exam={activeExam}
            skillsById={skillsById}
            mistakesByQuestionId={mistakesByQuestionId}
            onExitToNotebook={() => {
              setIsReviewing(false);
              void mistakesQuery.refetch();
            }}
          />
        ) : (
          <>
            {/* SRS Summary & Action Banner */}
            <Card padding="md" className="border-teal-200 bg-gradient-to-b from-teal-50/40 to-white">
              <CardHeader>
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <BookOpenCheck className="h-5 w-5 text-teal-700" aria-hidden="true" />
                    <h2 className="text-base font-bold text-slate-900 sm:text-lg">
                      نظام التكرار المتباعد لإتقان أخطائك
                    </h2>
                  </div>
                  <p className="text-xs leading-relaxed text-slate-600 sm:text-sm">
                    كل سؤال تخطئ فيه يُجدول تلقائياً بدورة التكرار المتباعد (يوم واحد ← 3 أيام ← 7
                    أيام)، ويُغلَق كـ «متقَن ✅» بعد إجابتين صحيحتين متتاليتين تحت الزمن المستهدف.
                  </p>
                </div>
              </CardHeader>

              <CardContent className="space-y-4">
                <div className="grid grid-cols-3 gap-3">
                  <div className="rounded-xl border border-amber-200 bg-white ps-3 pe-3 py-3 text-center">
                    <p className="text-xs text-slate-500">مستحق اليوم</p>
                    <p className="mt-1 text-xl font-bold text-amber-700">{dueMistakes.length}</p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white ps-3 pe-3 py-3 text-center">
                    <p className="text-xs text-slate-500">نشط قيد التثبيت</p>
                    <p className="mt-1 text-xl font-bold text-slate-900">{activeMistakes.length}</p>
                  </div>
                  <div className="rounded-xl border border-emerald-200 bg-white ps-3 pe-3 py-3 text-center">
                    <p className="text-xs text-slate-500">تم إتقانها</p>
                    <p className="mt-1 text-xl font-bold text-emerald-700">{masteredCount}</p>
                  </div>
                </div>

                {hasActiveSubscription ? (
                  <Button
                    variant="primary"
                    size="md"
                    fullWidth
                    disabled={dueMistakes.length === 0 || !activeExam}
                    startIcon={<Play className="h-4 w-4" />}
                    onClick={() => setIsReviewing(true)}
                  >
                    {dueMistakes.length > 0
                      ? `ابدأ مراجعة اليوم (${dueMistakes.length} سؤال مستحق)`
                      : 'لا توجد أخطاء مستحقة للمراجعة اليوم'}
                  </Button>
                ) : (
                  <div className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50/70 ps-4 pe-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-start gap-2 text-xs text-amber-950 sm:text-sm">
                      <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                      <span>مراجعة دفتر الأخطاء تتطلب اشتراكاً نشطاً؛ فعّل كودك من لوحة الطالب.</span>
                    </div>
                    <Button variant="outline" size="sm" onClick={() => navigate('/dashboard')}>
                      تفعيل الكود
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Phase 4 Analytical Radars: Trap Radar & Speed vs. Accuracy Radar */}
            <TrapRadarCard mistakes={allMistakes} />

            <SpeedAccuracyRadarCard
              examTitleAr={activeExam?.title_ar ?? 'الاختبار النشط'}
              attempts={attemptsQuery.data ?? []}
              skillsById={skillsById}
            />

            {/* 3-Tab Filter: Due Today | All Active | Mastered */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setFilter('due')}
                className={[
                  'min-h-[44px] rounded-xl px-4 text-xs font-bold transition-colors sm:text-sm',
                  filter === 'due'
                    ? 'bg-[var(--brand-primary)] text-white shadow-sm'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100',
                ].join(' ')}
              >
                مستحق للمراجعة اليوم ({dueMistakes.length})
              </button>
              <button
                type="button"
                onClick={() => setFilter('active')}
                className={[
                  'min-h-[44px] rounded-xl px-4 text-xs font-bold transition-colors sm:text-sm',
                  filter === 'active'
                    ? 'bg-[var(--brand-primary)] text-white shadow-sm'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100',
                ].join(' ')}
              >
                كل الأخطاء النشطة ({activeMistakes.length})
              </button>
              <button
                type="button"
                onClick={() => setFilter('mastered')}
                className={[
                  'min-h-[44px] rounded-xl px-4 text-xs font-bold transition-colors sm:text-sm',
                  filter === 'mastered'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100',
                ].join(' ')}
              >
                تم إتقانها ✅ ({masteredCount})
              </button>
            </div>

            {/* Mistake Items List */}
            {isLoading ? (
              <div className="space-y-3 animate-pulse">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="h-32 rounded-2xl border border-slate-200 bg-white" />
                ))}
              </div>
            ) : displayedMistakes.length === 0 ? (
              <Card padding="lg" className="text-center space-y-2 py-10">
                <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" aria-hidden="true" />
                <h3 className="text-base font-bold text-slate-900">
                  {filter === 'due'
                    ? 'رائع! لا توجد أخطاء مستحقة للمراجعة اليوم'
                    : filter === 'mastered'
                      ? 'لم تُغلق أخطاء كمتقَنة بعد'
                      : 'دفتر أخطائك نظيف تماماً'}
                </h3>
                <p className="text-xs text-slate-600 sm:text-sm">
                  {filter === 'due' && activeMistakes.length > 0
                    ? 'لديك أخطاء قيد التثبيت مجدولة لأيام قادمة، يمكنك عرضها من تبويب «جميع الأخطاء النشطة».'
                    : 'كل خطأ تقع فيه أثناء التدريب سيُحفظ هنا تلقائياً لمساعدتك على إتقانه.'}
                </p>
              </Card>
            ) : (
              <div className="space-y-3">
                {displayedMistakes.map((mistake) => {
                  const question = questionsById[mistake.question_id];
                  const skill = skillsById[mistake.skill_id];
                  const reviewInfo = formatReviewDate(mistake.next_review_at);
                  const stageBadge = getSrsStageBadge(mistake.srs_stage);

                  return (
                    <Card key={mistake.id} padding="md">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="primary">{skill?.title_ar ?? 'مهارة قدرات'}</Badge>
                          <Badge variant={stageBadge.variant}>{stageBadge.label}</Badge>
                        </div>

                        <button
                          type="button"
                          onClick={() => setReportingQuestionId(mistake.question_id)}
                          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-rose-700"
                        >
                          <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>تبليغ عن خطأ</span>
                        </button>
                      </div>

                      <div className="mt-3">
                        {question ? (
                          <MathText
                            as="div"
                            className="text-sm font-medium leading-relaxed text-slate-900 sm:text-base"
                            text={question.stem_ar}
                          />
                        ) : (
                          <p className="text-sm text-slate-500">سؤال قيد المراجعة...</p>
                        )}
                      </div>

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
                        <div className="flex flex-wrap items-center gap-3">
                          <span>
                            عدد الأخطاء: <strong className="text-slate-900">{mistake.wrong_count}</strong>
                          </span>
                          {mistake.last_selected_option ? (
                            <span>
                              آخر خيار خاطئ:{' '}
                              <strong className="text-rose-700">
                                ({ARABIC_OPTION_NAMES[mistake.last_selected_option]})
                              </strong>
                            </span>
                          ) : null}
                        </div>

                        <span
                          className={[
                            'inline-flex items-center gap-1 font-semibold',
                            reviewInfo.isDue ? 'text-amber-700' : 'text-slate-500',
                          ].join(' ')}
                        >
                          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                          {reviewInfo.label}
                        </span>
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
          </>
        )}
      </main>

      <ReportQuestionModal
        questionId={reportingQuestionId}
        isOpen={Boolean(reportingQuestionId)}
        onClose={() => setReportingQuestionId(null)}
      />
    </div>
  );
}
