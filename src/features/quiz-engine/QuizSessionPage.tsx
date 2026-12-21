import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  AlertCircle,
  BookOpen,
  ChevronLeft,
  Clapperboard,
  Flag,
  Loader2,
  Lock,
  Quote,
  Sparkles,
} from 'lucide-react';
import { examService, practiceService } from '../../services';
import { buildMediaUrl } from '../../lib/media';
import { translateDbErrorToArabic } from '../../lib/dbErrors';
import { deduplicateQuestionsByStem } from '../../lib/questionWeighting';
import { formatStudentDisplayName } from '../../lib/privacy';
import {
  buildStudyPlanFromDiagnostic,
  createQuickDiagnosticResult,
  loadStudyPlan,
  saveStudyPlan,
} from '../../lib/studyPlan';
import { ResilientMediaImage } from '../../components/quiz/ResilientMediaImage';
import { ErrorReasonQuickCard } from '../../components/quiz/ErrorReasonQuickCard';
import { isEnglishContent } from '../../lib/textDirection';
import {
  extractAudioTranscript,
  extractQuestionAudioUrl,
  extractQuestionPassage,
  isListeningSkill,
  ReadingPassageCard,
  SmartListeningPlayer,
} from '../../components/quiz/QuestionStimulusPanel';
import type {
  DistractorExplanations,
  OptionKey,
  PublicQuestion,
  QuizMode,
  QuizSession,
  Skill,
  SubmitAnswerResult,
  UUID,
} from '../../types/domain';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  Modal,
  OptionCard,
  TimerBadge,
  type OptionCardState,
} from '../../components/ui';
import { MathText } from '../../components/math/MathText';
import { LiteSkillVideoPlayer } from '../../components/media/LiteSkillVideoPlayer';
import { useActiveExam } from '../../context/ActiveExamContext';
import { GAT_ARABIC_OPTION_LABELS, formatUiText as fmtGat } from '../../lib/arabicNotation';
import { useAuth } from '../auth';
import type { DailyPracticePlan } from '../dashboard';
import { AnswerFeedbackPanel } from './AnswerFeedbackPanel';
import { SessionSummaryView, type SessionAttemptRecord } from './SessionSummaryView';
import { ReportQuestionModal } from '../mistakes/ReportQuestionModal';

interface QuizLocationState {
  examId?: UUID | null;
  examSlug?: string;
  dailyPlan?: DailyPracticePlan;
  /** When set, fetches ONLY questions belonging to these skill IDs (dedicated section practice) */
  focusSkillIds?: UUID[];
  focusSectionTitleAr?: string;
  /** Optional quick diagnostic limit (e.g., 10 questions from StudyPlanCard) */
  quickDiagnosticLimit?: number;
  /** Optional skill ID for Reverse Bridge return to Foundation Card */
  returnToFoundationSkillId?: UUID;
}

type ExtendedSubmitAnswerResult = SubmitAnswerResult & {
  evidence_quote?: string | null;
  distractor_explanations?: DistractorExplanations | null;
};

type ExtendedPublicQuestion = PublicQuestion & {
  evidence_quote?: string | null;
  distractor_explanations?: DistractorExplanations | null;
};

export interface QuizSessionPageProps {
  mode: Extract<QuizMode, 'diagnostic' | 'daily_plan'>;
}

const OPTION_KEYS: OptionKey[] = ['A', 'B', 'C', 'D'];
const QUIZ_STORAGE_PREFIX = 'alsafwa_quiz_active_session_v1:';

interface SavedQuizSnapshot {
  examSlug: string;
  mode: Extract<QuizMode, 'diagnostic' | 'daily_plan'>;
  session: QuizSession;
  questions: PublicQuestion[];
  skillsById: Record<UUID, Skill>;
  currentIndex: number;
  selectedOption: OptionKey | null;
  currentFeedback: SubmitAnswerResult | null;
  elapsedSec: number;
  attempts: SessionAttemptRecord[];
  savedAt: string;
}

function getQuizStorageKey(
  examSlug: string,
  mode: Extract<QuizMode, 'diagnostic' | 'daily_plan'>,
  userId?: string | null
): string {
  return `${QUIZ_STORAGE_PREFIX}${userId || 'anon'}:${examSlug.toLowerCase()}:${mode}`;
}

function readSavedQuizSnapshot(
  examSlug: string,
  mode: Extract<QuizMode, 'diagnostic' | 'daily_plan'>,
  userId?: string | null
): SavedQuizSnapshot | null {
  if (typeof window === 'undefined' || !examSlug) return null;
  try {
    const raw = window.localStorage.getItem(getQuizStorageKey(examSlug, mode, userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedQuizSnapshot;
    if (!parsed?.session?.id || !Array.isArray(parsed.questions) || parsed.questions.length === 0) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeSavedQuizSnapshot(snapshot: SavedQuizSnapshot, userId?: string | null): void {
  if (typeof window === 'undefined' || !snapshot.examSlug) return;
  try {
    window.localStorage.setItem(
      getQuizStorageKey(snapshot.examSlug, snapshot.mode, userId),
      JSON.stringify(snapshot)
    );
  } catch {
    // Ignore storage quota errors
  }
}

function clearSavedQuizSnapshot(
  examSlug?: string | null,
  mode?: Extract<QuizMode, 'diagnostic' | 'daily_plan'>,
  userId?: string | null
): void {
  if (typeof window === 'undefined' || !examSlug || !mode) return;
  try {
    window.localStorage.removeItem(getQuizStorageKey(examSlug, mode, userId));
  } catch {
    // Ignore storage errors
  }
}

function getOptionText(question: PublicQuestion, key: OptionKey): string {
  switch (key) {
    case 'A':
      return question.option_a;
    case 'B':
      return question.option_b;
    case 'C':
      return question.option_c;
    case 'D':
      return question.option_d;
  }
}

function deduplicateQuestions(lists: PublicQuestion[][], maxLimit: number): PublicQuestion[] {
  return deduplicateQuestionsByStem(lists.flat(), maxLimit);
}

function translateQuizError(rawMessage: string): { text: string; isSubscriptionLocked: boolean } {
  const lower = rawMessage.toLowerCase();
  if (
    lower.includes('active subscription required') ||
    lower.includes('permission denied') ||
    lower.includes('row-level security') ||
    lower.includes('403') ||
    lower.includes('forbidden')
  ) {
    return {
      text: 'هذا الوضع يتطلب اشتراكاً نشطاً. يمكنك تفعيل كود الاشتراك من لوحة الطالب لفتح الجلسة والتدريب فوراً.',
      isSubscriptionLocked: true,
    };
  }
  if (lower.includes('unauthorized')) {
    return {
      text: 'انتهت جلسة تسجيل الدخول؛ يرجى تسجيل الدخول مرة أخرى.',
      isSubscriptionLocked: false,
    };
  }
  return {
    text: translateDbErrorToArabic(rawMessage, 'حدث خطأ أثناء تحميل أسئلة الجلسة؛ يرجى إعادة المحاولة.'),
    isSubscriptionLocked: false,
  };
}

export function QuizSessionPage({ mode }: QuizSessionPageProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const { user, profile } = useAuth();
  const { activeExam: contextExam } = useActiveExam();

  const routeState = (location.state as QuizLocationState | null) ?? null;

  const [isInitializing, setIsInitializing] = useState(true);
  const [initError, setInitError] = useState<{ text: string; isSubscriptionLocked: boolean } | null>(
    null
  );
  const [session, setSession] = useState<QuizSession | null>(null);
  const [questions, setQuestions] = useState<PublicQuestion[]>([]);
  const [skillsById, setSkillsById] = useState<Record<UUID, Skill>>({});

  // Current question state
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<OptionKey | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [currentFeedback, setCurrentFeedback] = useState<SubmitAnswerResult | null>(null);
  const [isSkillVideoOpen, setIsSkillVideoOpen] = useState(false);

  // Completed session state
  const [attempts, setAttempts] = useState<SessionAttemptRecord[]>([]);
  const [isCompleting, setIsCompleting] = useState(false);
  const [completedSession, setCompletedSession] = useState<QuizSession | null>(null);
  const [sessionRunKey, setSessionRunKey] = useState(0);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);

  const initializeSession = useCallback(async () => {
    setIsInitializing(true);
    setInitError(null);
    setSession(null);
    setCompletedSession(null);
    setQuestions([]);
    setAttempts([]);
    setCurrentIndex(0);
    setSelectedOption(null);
    setCurrentFeedback(null);
    setSubmitError(null);
    setElapsedSec(0);

    try {
      const resolvedExamSlug = routeState?.examSlug ?? contextExam?.slug ?? '';
      if (sessionRunKey > 0 && resolvedExamSlug) {
        clearSavedQuizSnapshot(resolvedExamSlug, mode, user?.id);
      } else if (sessionRunKey === 0 && resolvedExamSlug) {
        const restored = readSavedQuizSnapshot(resolvedExamSlug, mode, user?.id);
        if (restored) {
          setSkillsById(restored.skillsById ?? {});
          setQuestions(restored.questions);
          setSession(restored.session);
          setCurrentIndex(
            Math.max(0, Math.min(restored.questions.length - 1, restored.currentIndex))
          );
          setSelectedOption(restored.selectedOption ?? null);
          setCurrentFeedback(restored.currentFeedback ?? null);
          setElapsedSec(restored.elapsedSec ?? 0);
          setAttempts(Array.isArray(restored.attempts) ? restored.attempts : []);
          return;
        }
      }

      // 1. Resolve exam dynamically (Guardrail 5: no hardcoded GAT ID)
      let examSlug = routeState?.examSlug ?? contextExam?.slug;
      if (!examSlug) {
        const activeExams = await examService.getActiveExams();
        const matched =
          activeExams.find((e) => e.id === profile?.target_exam_id) ?? activeExams[0];
        if (!matched) {
          throw new Error('لا يوجد اختبار نشط مفعّل في النظام حالياً.');
        }
        examSlug = matched.slug;
      }

      const catalog = await examService.getExamCatalog(examSlug);
      const skillMap: Record<UUID, Skill> = {};
      for (const sk of catalog.skills) {
        skillMap[sk.id] = sk;
      }
      setSkillsById(skillMap);

      // 2. Fetch sanitized questions via server-side `get_quiz_questions` RPC (Guardrail 4)
      let fetchedQuestions: PublicQuestion[] = [];

      if (mode === 'diagnostic') {
        const raw = await practiceService.getQuizQuestions({
          examSlug: catalog.exam.slug,
          mode: 'diagnostic',
          limit: routeState?.quickDiagnosticLimit ?? 24,
        });
        fetchedQuestions = deduplicateQuestionsByStem(raw, routeState?.quickDiagnosticLimit ?? 24);
      } else if (routeState?.focusSkillIds && routeState.focusSkillIds.length > 0) {
        // Dedicated section-focused practice: fetch ONLY questions from the selected section's skills
        const raw = await practiceService.getQuizQuestions({
          examSlug: catalog.exam.slug,
          mode: 'daily_plan',
          limit: 15,
          skillIds: routeState.focusSkillIds,
        });
        fetchedQuestions = deduplicateQuestionsByStem(raw, 15);
      } else {
        const plan = routeState?.dailyPlan;
        const totalLimit = plan?.totalQuestions ?? 15;

        if (plan) {
          const [dueQuestions, weakSkillQuestions, mixedQuestions] = await Promise.all([
            plan.buckets.dueMistakes.count > 0
              ? practiceService.getQuizQuestions({
                  examSlug: catalog.exam.slug,
                  mode: 'mistake_review',
                  limit: plan.buckets.dueMistakes.count,
                })
              : Promise.resolve([]),
            plan.buckets.weakestSkills.count > 0 && plan.recommendedSkillIds.length > 0
              ? practiceService.getQuizQuestions({
                  examSlug: catalog.exam.slug,
                  mode: 'daily_plan',
                  limit: plan.buckets.weakestSkills.count,
                  skillIds: plan.recommendedSkillIds,
                })
              : Promise.resolve([]),
            practiceService.getQuizQuestions({
              examSlug: catalog.exam.slug,
              mode: 'daily_plan',
              limit: totalLimit,
            }),
          ]);

          fetchedQuestions = deduplicateQuestions(
            [dueQuestions, weakSkillQuestions, mixedQuestions],
            totalLimit
          );
        } else {
          const raw = await practiceService.getQuizQuestions({
            examSlug: catalog.exam.slug,
            mode: 'daily_plan',
            limit: totalLimit,
          });
          fetchedQuestions = deduplicateQuestionsByStem(raw, totalLimit);
        }
      }

      if (fetchedQuestions.length === 0) {
        setQuestions([]);
        return;
      }

      // 3. Create `quiz_sessions` row
      const createdSession = await practiceService.createQuizSession({
        examId: catalog.exam.id,
        mode,
        totalQuestions: fetchedQuestions.length,
      });

      setQuestions(fetchedQuestions);
      setSession(createdSession);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      setInitError(translateQuizError(msg));
    } finally {
      setIsInitializing(false);
    }
  }, [
    contextExam?.slug,
    mode,
    profile?.target_exam_id,
    routeState?.dailyPlan,
    routeState?.examSlug,
    routeState?.focusSkillIds,
    routeState?.quickDiagnosticLimit,
    sessionRunKey,
    user?.id,
  ]);

  useEffect(() => {
    void initializeSession();
  }, [initializeSession]);

  // Persist active quiz session state locally so student can resume automatically after reload
  useEffect(() => {
    const activeSlug = routeState?.examSlug ?? contextExam?.slug;
    if (!activeSlug || !session || questions.length === 0 || completedSession || isInitializing) {
      return;
    }
    writeSavedQuizSnapshot(
      {
        examSlug: activeSlug,
        mode,
        session,
        questions,
        skillsById,
        currentIndex,
        selectedOption,
        currentFeedback,
        elapsedSec,
        attempts,
        savedAt: new Date().toISOString(),
      },
      user?.id
    );
  }, [
    attempts,
    completedSession,
    contextExam?.slug,
    currentFeedback,
    currentIndex,
    elapsedSec,
    isInitializing,
    mode,
    questions,
    routeState?.examSlug,
    selectedOption,
    session,
    skillsById,
    user?.id,
  ]);

  const currentQuestion = questions[currentIndex] ?? null;

  // Per-question independent live elapsed timer (capped at 300s per PRD 3.2)
  useEffect(() => {
    if (!currentQuestion || currentFeedback || completedSession || isInitializing) {
      return;
    }

    const timerId = window.setInterval(() => {
      setElapsedSec((prev) => (prev < 300 ? prev + 1 : 300));
    }, 1000);

    return () => {
      window.clearInterval(timerId);
    };
  }, [currentQuestion, currentFeedback, completedSession, isInitializing]);

  // Reset skill video toggle whenever question changes
  useEffect(() => {
    setIsSkillVideoOpen(false);
  }, [currentQuestion?.id]);

  const isEnglishQuestion = isEnglishContent(
    currentQuestion?.stem_ar,
    routeState?.examSlug ?? contextExam?.slug
  );
  const isCurrentListening = isListeningSkill(
    currentQuestion ? skillsById[currentQuestion.skill_id] : null
  );
  const { transcript: currentListeningScript, cleanedStem: currentDisplayedStem } =
    extractAudioTranscript(currentQuestion, isCurrentListening);
  const currentPassage = extractQuestionPassage(
    currentQuestion,
    isCurrentListening || Boolean(currentListeningScript)
  );
  const currentAudioUrl = extractQuestionAudioUrl(currentQuestion);

  const mediaUrl = useMemo(() => {
    if (!currentQuestion?.media_rel_path) {
      return null;
    }
    try {
      return buildMediaUrl(currentQuestion.media_rel_path);
    } catch {
      return null;
    }
  }, [currentQuestion?.media_rel_path]);

  async function handleSelectAndSubmitOption(option: OptionKey) {
    if (!session || !currentQuestion || isSubmitting || currentFeedback) {
      return;
    }

    setSelectedOption(option);
    setSubmitError(null);
    setIsSubmitting(true);
    try {
      const feedback = await practiceService.submitQuestionAnswer({
        sessionId: session.id,
        questionId: currentQuestion.id,
        selectedOption: option,
        timeSpentSec: elapsedSec,
      });

      setCurrentFeedback(feedback);
      setAttempts((prev) => [
        ...prev,
        {
          questionId: currentQuestion.id,
          skillId: currentQuestion.skill_id,
          question: currentQuestion,
          selectedOption: option,
          result: feedback,
        },
      ]);
      // Keep live readiness & analytics fresh after every answered question
      void queryClient.invalidateQueries({ queryKey: ['student-analytics-overview'] });
    } catch (err) {
      setSelectedOption(null);
      setSubmitError(
        err instanceof Error ? err.message : 'تعذّر التحقق من الإجابة؛ يرجى المحاولة مجدداً.'
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleNextOrFinish() {
    if (!session) return;

    const isLastQuestion = currentIndex >= questions.length - 1;
    if (!isLastQuestion) {
      setCurrentIndex((prev) => prev + 1);
      setSelectedOption(null);
      setCurrentFeedback(null);
      setSubmitError(null);
      setElapsedSec(0);
      return;
    }

    setIsCompleting(true);
    try {
      const finalized = await practiceService.completeQuizSession(session.id, questions.length);
      clearSavedQuizSnapshot(routeState?.examSlug ?? contextExam?.slug ?? 'gat', mode, user?.id);
      setCompletedSession(finalized);

      // Sync diagnostic accuracy into active-exam StudyPlan so readiness & plan update immediately
      const activeSlug = routeState?.examSlug ?? contextExam?.slug ?? 'gat';
      const activeId = routeState?.examId ?? contextExam?.id ?? finalized.exam_id;
      const activeTitle =
        contextExam?.title_ar ??
        (activeSlug.toLowerCase() === 'step' ? 'اختبار ستيب (STEP)' : 'اختبار القدرات العامة (GAT)');
      if (mode === 'diagnostic' && questions.length > 0) {
        const correctTotal = attempts.filter((a) => a.result.is_correct).length;
        const diagResult = createQuickDiagnosticResult(correctTotal, questions.length);
        const existingPlan = loadStudyPlan(activeSlug);
        const updatedPlan = buildStudyPlanFromDiagnostic({
          examId: activeId,
          examSlug: activeSlug,
          examTitleAr: activeTitle,
          accuracyPct: diagResult.accuracyPct,
          targetExamDate: profile?.target_exam_date ?? null,
          existingPlan,
          lastDiagnostic: diagResult,
          defaultEmail: user?.email ?? '',
          preserveCustomMinutes: Boolean(existingPlan),
        });
        saveStudyPlan(updatedPlan);
      }

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['student-analytics-overview'] }),
        queryClient.invalidateQueries({ queryKey: ['student-recent-activity'] }),
        queryClient.invalidateQueries({ queryKey: ['guarantee-sessions'] }),
        queryClient.invalidateQueries({ queryKey: ['guarantee-attempts'] }),
      ]);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'تعذّر حفظ ملخص الجلسة؛ يرجى المحاولة مرة أخرى.'
      );
    } finally {
      setIsCompleting(false);
    }
  }

  function resolveOptionState(key: OptionKey): OptionCardState {
    if (!currentFeedback) {
      return selectedOption === key ? 'selected' : 'default';
    }
    if (key === currentFeedback.correct_option) {
      return 'correct';
    }
    if (selectedOption === key) {
      return 'wrong';
    }
    return 'default';
  }

  const extendedFeedback = currentFeedback as ExtendedSubmitAnswerResult | null;
  const extendedQuestion = currentQuestion as ExtendedPublicQuestion | null;

  const evidenceQuote =
    extendedFeedback?.evidence_quote?.trim() ||
    extendedQuestion?.evidence_quote?.trim() ||
    null;

  const distractorEntries = useMemo(() => {
    const map =
      extendedFeedback?.distractor_explanations ??
      extendedQuestion?.distractor_explanations ??
      null;
    if (!map || typeof map !== 'object') return [];
    return OPTION_KEYS.map((key) => ({
      key,
      reason: typeof map[key] === 'string' ? map[key]!.trim() : '',
    })).filter((entry) => entry.reason.length > 0);
  }, [extendedFeedback?.distractor_explanations, extendedQuestion?.distractor_explanations]);

  const activeExamSlugLower = (routeState?.examSlug ?? contextExam?.slug ?? 'gat').toLowerCase();
  const isGatSession = activeExamSlugLower === 'gat';
  const activeExamSlugUpper = activeExamSlugLower.toUpperCase();
  const modeHeading =
    mode === 'diagnostic'
      ? `الاختبار التشخيصي (${activeExamSlugUpper})`
      : routeState?.focusSectionTitleAr
        ? `تدريب: ${routeState.focusSectionTitleAr}`
        : 'جلسة التدريب اليومي التكيّفي';

  return (
    <div className="min-h-dvh bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-2 ps-4 pe-4 py-2.5 sm:ps-6 sm:pe-6 sm:py-3">
          <div className="flex min-w-0 items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              aria-label="العودة إلى لوحة الطالب"
              startIcon={<ArrowRight className="h-4 w-4" />}
              onClick={() => navigate('/dashboard')}
            >
              لوحة الطالب
            </Button>
            <span className="hidden truncate text-sm font-bold text-slate-800 sm:inline">{modeHeading}</span>
          </div>

          {currentQuestion && !completedSession ? (
            <div className="flex shrink-0 items-center gap-2">
              <Badge variant="neutral" size="md">
                {fmtGat(`${currentIndex + 1} / ${questions.length}`)}
              </Badge>
              <TimerBadge
                seconds={elapsedSec}
                targetSeconds={currentQuestion.target_time_sec}
                mode="elapsed"
              />
            </div>
          ) : null}
        </div>

        {/* Thin Progress Bar */}
        {questions.length > 0 && !completedSession ? (
          <div className="h-1 w-full bg-slate-100">
            <div
              className="h-full bg-teal-600 transition-all duration-300"
              style={{
                width: `${Math.round(
                  ((currentIndex + (currentFeedback ? 1 : 0)) / questions.length) * 100
                )}%`,
              }}
            />
          </div>
        ) : null}
      </header>

      <main
        className={`mx-auto ps-4 pe-4 pt-6 pb-[calc(7rem+env(safe-area-inset-bottom))] sm:ps-6 sm:pe-6 sm:pt-8 sm:pb-10 ${
          currentPassage && !completedSession ? 'max-w-5xl' : 'max-w-3xl'
        }`}
      >
        {isInitializing ? (
          <Card padding="lg" className="flex flex-col items-center justify-center gap-3 py-14 text-center">
            <Loader2 className="h-8 w-8 animate-spin text-teal-700" aria-hidden="true" />
            <p className="text-sm font-semibold text-slate-700">جارٍ تجهيز أسئلة الجلسة...</p>
          </Card>
        ) : initError ? (
          <Card padding="lg" className="border-rose-200 bg-white">
            <div className="flex flex-col items-center gap-3 text-center">
              <div
                className={[
                  'flex h-12 w-12 items-center justify-center rounded-full',
                  initError.isSubscriptionLocked
                    ? 'bg-amber-100 text-amber-700'
                    : 'bg-rose-100 text-rose-700',
                ].join(' ')}
              >
                {initError.isSubscriptionLocked ? (
                  <Lock className="h-6 w-6" aria-hidden="true" />
                ) : (
                  <AlertCircle className="h-6 w-6" aria-hidden="true" />
                )}
              </div>
              <h2 className="text-base font-bold text-slate-900">
                {initError.isSubscriptionLocked ? 'وضع مخصص للمشتركين' : 'تعذّر بدء الجلسة'}
              </h2>
              <p className="max-w-md text-sm leading-relaxed text-slate-600">{initError.text}</p>
              <div className="mt-2 flex w-full max-w-xs flex-col gap-2.5">
                {initError.isSubscriptionLocked ? (
                  <>
                    <Button
                      variant="primary"
                      fullWidth
                      onClick={() => navigate('/dashboard?redeem=1')}
                    >
                      تفعيل كود الاشتراك من لوحة الطالب
                    </Button>
                    <Button
                      variant="outline"
                      fullWidth
                      onClick={() => navigate('/pricing')}
                    >
                      استعراض الباقات المتاحة
                    </Button>
                  </>
                ) : (
                  <>
                    <Button variant="primary" fullWidth onClick={() => navigate('/dashboard')}>
                      العودة إلى لوحة الطالب
                    </Button>
                    <Button
                      variant="outline"
                      fullWidth
                      onClick={() => setSessionRunKey((k) => k + 1)}
                    >
                      إعادة المحاولة
                    </Button>
                  </>
                )}
              </div>
            </div>
          </Card>
        ) : completedSession ? (
          <SessionSummaryView
            mode={mode}
            session={completedSession}
            attempts={attempts}
            skillsById={skillsById}
            examSlug={contextExam?.slug ?? null}
            onBackToDashboard={() => navigate('/dashboard')}
            onRestartSession={() => setSessionRunKey((k) => k + 1)}
          />
        ) : !currentQuestion ? (
          <Card padding="lg" className="text-center space-y-4">
            <h2 className="text-base font-bold text-slate-900">
              {routeState?.focusSectionTitleAr
                ? `لا توجد أسئلة منشورة متاحة حالياً لمهارة «${routeState.focusSectionTitleAr}»`
                : 'لا توجد أسئلة منشورة متاحة حالياً'}
            </h2>
            <p className="text-sm text-slate-600">
              يمكنك العودة إلى مسارك واختيار مهارة أخرى أو مراجعة بطاقة التأسيس.
            </p>
            <div className="flex flex-wrap justify-center gap-2.5">
              {routeState?.returnToFoundationSkillId ? (
                <Button
                  variant="outline"
                  onClick={() =>
                    navigate('/dashboard', {
                      state: { openFoundationSkillId: routeState.returnToFoundationSkillId },
                    })
                  }
                >
                  العودة إلى بطاقة التأسيس
                </Button>
              ) : null}
              <Button variant="primary" onClick={() => navigate('/dashboard')}>
                العودة إلى لوحة الطالب
              </Button>
            </div>
          </Card>
        ) : (
          <div
            className={
              currentPassage
                ? 'grid gap-6 lg:grid-cols-2 lg:items-start'
                : 'space-y-5'
            }
          >
            {currentPassage ? (
              <ReadingPassageCard
                passage={currentPassage}
                examSlug={routeState?.examSlug ?? contextExam?.slug}
                variant="desktop-sticky"
              />
            ) : null}

            <div className="space-y-5">
              {currentPassage ? (
                <ReadingPassageCard
                  passage={currentPassage}
                  examSlug={routeState?.examSlug ?? contextExam?.slug}
                  variant="mobile-collapsible"
                />
              ) : null}

              {currentAudioUrl || currentListeningScript || isCurrentListening ? (
                <SmartListeningPlayer
                  audioUrl={currentAudioUrl}
                  listeningScript={currentListeningScript}
                  isListeningQuestion={isCurrentListening}
                  revealScript={Boolean(currentFeedback)}
                />
              ) : null}

              <Card padding="md">
              <CardHeader>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="primary">
                    {skillsById[currentQuestion.skill_id]?.title_ar ??
                      ((routeState?.examSlug ?? contextExam?.slug ?? '').toLowerCase() === 'step'
                        ? 'مهارة STEP'
                        : 'مهارة قدرات')}
                  </Badge>
                  <Badge variant="neutral">
                    {currentQuestion.question_type === 'comparison' ? 'سؤال مقارنة' : 'اختيار من متعدد'}
                  </Badge>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {skillsById[currentQuestion.skill_id]?.video_url?.trim() ? (
                    <button
                      type="button"
                      onClick={() => setIsSkillVideoOpen(true)}
                      aria-expanded={isSkillVideoOpen}
                      aria-label="جسر فيديو المهارة: شاهد الشرح التأسيسي"
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-800 transition-colors hover:border-emerald-300 hover:bg-emerald-100"
                    >
                      <Clapperboard className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>شاهد شرح المهارة</span>
                    </button>
                  ) : null}
                  <span className="text-xs font-medium text-slate-500">
                    {fmtGat(`الزمن المعياري: ${currentQuestion.target_time_sec} ث`)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsReportModalOpen(true)}
                    aria-label="أبلغ عن خطأ في هذا السؤال"
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
                  >
                    <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>أبلغ عن خطأ</span>
                  </button>
                </div>
              </CardHeader>

              <CardContent className="space-y-5">
                {/* Question Stem (RTL/LTR + Inter/IBM Plex + KaTeX) */}
                <div
                  dir={isEnglishQuestion ? 'ltr' : 'rtl'}
                  className={
                    isEnglishQuestion ? 'font-en text-left leading-relaxed' : 'text-start'
                  }
                >
                  <MathText
                    as="div"
                    className="text-base font-semibold leading-loose text-slate-900 sm:text-lg"
                    text={currentDisplayedStem}
                    arabicNotation={isGatSession && !isEnglishQuestion}
                  />
                </div>

                {/* Optional Geometry / Question Diagram from Cloudflare R2 */}
                {mediaUrl ? (
                  <ResilientMediaImage
                    src={mediaUrl}
                    alt="شكل توضيحي للسؤال"
                    arabicNotation={isGatSession && !isEnglishQuestion}
                  />
                ) : null}

                {/* 4 Options with >= 52px Mobile Touch Targets (Single-Click Immediate Selection) */}
                <div className="space-y-2.5" role="radiogroup" aria-label="خيارات الإجابة">
                  {OPTION_KEYS.map((key) => (
                    <OptionCard
                      key={key}
                      optionKey={key}
                      contentDir={isEnglishQuestion ? 'ltr' : 'rtl'}
                      arabicLabels={isGatSession && !isEnglishQuestion}
                      state={resolveOptionState(key)}
                      disabled={Boolean(currentFeedback) || isSubmitting}
                      onClick={() => void handleSelectAndSubmitOption(key)}
                    >
                      <MathText
                        text={getOptionText(currentQuestion, key)}
                        arabicNotation={isGatSession && !isEnglishQuestion}
                      />
                    </OptionCard>
                  ))}
                </div>

                {submitError ? (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 ps-3.5 pe-3.5 py-3 text-xs font-medium text-amber-900 sm:text-sm"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                    <span>{submitError}</span>
                  </div>
                ) : null}
              </CardContent>

              {isSubmitting || currentFeedback ? (
                <CardFooter className="justify-between">
                  {isSubmitting ? (
                    <div className="flex w-full items-center justify-center gap-2 py-2 text-xs font-semibold text-slate-600 sm:text-sm">
                      <Loader2 className="h-4 w-4 animate-spin text-[var(--brand-primary)]" aria-hidden="true" />
                      <span>جارٍ اعتماد إجابتك...</span>
                    </div>
                  ) : (
                    <Button
                      variant="primary"
                      size="md"
                      fullWidth
                      isLoading={isCompleting}
                      endIcon={<ChevronLeft className="h-4 w-4" />}
                      onClick={() => void handleNextOrFinish()}
                    >
                      {currentIndex < questions.length - 1
                        ? 'السؤال التالي'
                        : 'إنهاء الجلسة وعرض التقرير التشخيصي'}
                    </Button>
                  )}
                </CardFooter>
              ) : null}
            </Card>

            {/* Immediate Server-Validated Feedback + Evidence Quote + Distractor Explanations */}
            {currentFeedback && selectedOption ? (
              <div className="space-y-3">
                <AnswerFeedbackPanel
                  questionId={currentQuestion.id}
                  selectedOption={selectedOption}
                  result={currentFeedback}
                  question={extendedQuestion}
                  examSlug={routeState?.examSlug ?? contextExam?.slug}
                  videoUrl={
                    currentQuestion.video_url ||
                    skillsById[currentQuestion.skill_id]?.video_url ||
                    null
                  }
                  onReviewExplanation={() =>
                    navigate('/dashboard', {
                      state: {
                        openFoundationSkillId:
                          routeState?.returnToFoundationSkillId ?? currentQuestion.skill_id,
                      },
                    })
                  }
                />

                {evidenceQuote ? (
                  <Card padding="md" className="border-sky-200/80 bg-sky-50/50">
                    <CardContent className="space-y-1.5">
                      <div className="flex items-center gap-1.5 text-xs font-extrabold text-sky-900">
                        <Quote className="h-3.5 w-3.5 text-sky-700" aria-hidden="true" />
                        <span>الدليل النصي (Evidence Quote)</span>
                      </div>
                      <div
                        dir={isEnglishQuestion ? 'ltr' : 'rtl'}
                        className={
                          isEnglishQuestion
                            ? 'font-en text-left text-xs leading-relaxed text-slate-800 sm:text-sm'
                            : 'text-start text-xs leading-relaxed text-slate-800 sm:text-sm'
                        }
                      >
                        <MathText
                          text={evidenceQuote}
                          arabicNotation={isGatSession && !isEnglishQuestion}
                        />
                      </div>
                    </CardContent>
                  </Card>
                ) : null}

                {distractorEntries.length > 0 ? (
                  <Card padding="md" className="border-slate-200 bg-white">
                    <CardContent className="space-y-2.5">
                      <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
                        <Sparkles className="h-3.5 w-3.5 text-[var(--brand-primary)]" aria-hidden="true" />
                        <span>تحليل المشتتات (لماذا استُبعدت الخيارات الأخرى)</span>
                      </div>
                      <div className="space-y-2">
                        {distractorEntries.map(({ key, reason }) => {
                          const isChosen = key === selectedOption;
                          return (
                            <div
                              key={key}
                              className={[
                                'rounded-xl border px-3 py-2 text-xs leading-relaxed sm:text-sm',
                                isChosen
                                  ? 'border-amber-200 bg-amber-50/60 text-amber-950'
                                  : 'border-slate-200 bg-slate-50/70 text-slate-700',
                              ].join(' ')}
                            >
                              <span
                                className={[
                                  'font-extrabold text-slate-900',
                                  isGatSession && !isEnglishQuestion ? '' : 'font-en',
                                ]
                                  .filter(Boolean)
                                  .join(' ')}
                                dir={isGatSession && !isEnglishQuestion ? 'rtl' : 'ltr'}
                              >
                                ({isGatSession && !isEnglishQuestion ? GAT_ARABIC_OPTION_LABELS[key] : key})
                              </span>{' '}
                              <MathText
                                text={reason}
                                arabicNotation={isGatSession && !isEnglishQuestion}
                              />
                            </div>
                          );
                        })}
                      </div>
                    </CardContent>
                  </Card>
                ) : null}

                {!currentFeedback.is_correct ? (
                  <div className="space-y-2.5">
                    <ErrorReasonQuickCard
                      questionId={currentQuestion.id}
                      examSlug={routeState?.examSlug ?? contextExam?.slug}
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      {skillsById[currentQuestion.skill_id]?.video_url?.trim() ? (
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          startIcon={<Clapperboard className="h-3.5 w-3.5" />}
                          onClick={() => setIsSkillVideoOpen(true)}
                        >
                          جسر فيديو المهارة التأسيسي
                        </Button>
                      ) : null}
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        startIcon={<BookOpen className="h-3.5 w-3.5" />}
                        onClick={() =>
                          navigate('/dashboard', {
                            state: {
                              openFoundationSkillId:
                                routeState?.returnToFoundationSkillId ?? currentQuestion.skill_id,
                            },
                          })
                        }
                      >
                        مراجعة بطاقة التأسيس لهذه المهارة
                      </Button>
                    </div>
                  </div>
                ) : null}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50/70 px-3 py-1 text-[11px] font-bold text-emerald-800">
                    برنامج صياد الأخطاء • أسئلة مدققة باستمرار
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsReportModalOpen(true)}
                    aria-label="أبلغ عن خطأ في هذا السؤال"
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-600 transition-colors hover:bg-rose-50 hover:text-rose-700"
                  >
                    <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>أبلغ عن خطأ في السؤال</span>
                  </button>
                </div>
              </div>
            ) : null}

            <ReportQuestionModal
              questionId={currentQuestion.id}
              isOpen={isReportModalOpen}
              onClose={() => setIsReportModalOpen(false)}
            />

            {/* Smart Skill Video Bridge Modal (preserves question & session state) */}
            {skillsById[currentQuestion.skill_id]?.video_url?.trim() ? (
              <Modal
                isOpen={isSkillVideoOpen}
                onClose={() => setIsSkillVideoOpen(false)}
                title={`جسر المهارة: ${skillsById[currentQuestion.skill_id].title_ar}`}
                description="شاهد الشرح التأسيسي للمهارة ثم عُد مباشرة لإكمال نفس السؤال دون فقدان تقدمك."
                size="lg"
                footer={
                  <Button
                    type="button"
                    variant="primary"
                    fullWidth
                    startIcon={<ArrowRight className="h-4 w-4" />}
                    onClick={() => setIsSkillVideoOpen(false)}
                  >
                    العودة للسؤال
                  </Button>
                }
              >
                <LiteSkillVideoPlayer
                  videoUrl={skillsById[currentQuestion.skill_id].video_url!.trim()}
                  startSec={skillsById[currentQuestion.skill_id].video_start_sec ?? 0}
                  endSec={skillsById[currentQuestion.skill_id].video_end_sec ?? null}
                  title={`شرح مهارة: ${skillsById[currentQuestion.skill_id].title_ar}`}
                  watermarkText={
                    formatStudentDisplayName(profile?.full_name) || user?.email || null
                  }
                />
              </Modal>
            ) : null}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
