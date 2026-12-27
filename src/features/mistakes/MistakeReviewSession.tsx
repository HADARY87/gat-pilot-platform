import { useEffect, useMemo, useRef, useState } from 'react';
import { formatUiText as fmtGat } from '../../lib/arabicNotation';
import { PracticeRpcError } from '../../lib/dbErrors';
import { resolveTrackBadgeLabel } from '../../utils/textSanitizer';
import { useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  AlertCircle,
  Check,
  ChevronLeft,
  Flag,
  Loader2,
  Lock,
  Sparkles,
} from 'lucide-react';
import { examService, practiceService } from '../../services';
import { buildMediaUrl } from '../../lib/media';
import { isEnglishContent } from '../../lib/textDirection';
import type {
  Exam,
  OptionKey,
  PublicQuestion,
  QuizSession,
  Skill,
  StudentMistake,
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
  OptionCard,
  TimerBadge,
  type OptionCardState,
} from '../../components/ui';
import { MathText } from '../../components/math/MathText';
import { AnswerFeedbackPanel } from '../quiz-engine';
import { LabShortcutLink } from '../labs/LabShortcutLink';
import { ResilientMediaImage } from '../../components/quiz/ResilientMediaImage';
import { InlineDiagramSvg } from '../../components/quiz/InlineDiagramSvg';
import { ErrorReasonQuickCard } from '../../components/quiz/ErrorReasonQuickCard';
import { ReportQuestionModal } from './ReportQuestionModal';

export interface MistakeReviewSessionProps {
  exam: Exam;
  skillsById: Record<UUID, Skill>;
  mistakesByQuestionId: Record<UUID, StudentMistake>;
  focusQuestionId?: UUID | null;
  preloadedQuestions?: PublicQuestion[];
  /** Optional cap for short daily habit sessions (e.g., Morning 5-question SRS review) */
  maxQuestions?: number;
  onExitToNotebook: () => void;
}

const OPTION_KEYS: OptionKey[] = ['A', 'B', 'C', 'D'];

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

function getSrsAdvanceMessage(
  isCorrect: boolean,
  isFast: boolean,
  nextConsecutive: number,
  isMastered: boolean,
  nextReviewDays: number
): string {
  if (!isCorrect) {
    return 'أُعيدت جدولة هذا السؤال للمراجعة غداً (+1 يوم) لتثبيت المفهوم.';
  }
  if (!isFast) {
    return 'إجابة صحيحة لكنها تجاوزت الزمن المستهدف؛ أُعيدت الجدولة غداً (+1 يوم) لتدريب السرعة حتى تُتقنه تحت الزمن.';
  }
  if (isMastered) {
    return 'أحسنت! إجابتان صحيحتان متتاليتان تحت الزمن المستهدف — تم إغلاق هذا الخطأ ونقله إلى «تم إتقانها ✅».';
  }
  return `ممتاز! إجابة صحيحة تحت الزمن (${nextConsecutive}/2 للإتقان) — المراجعة القادمة بعد ${nextReviewDays} أيام.`;
}

export function MistakeReviewSession({
  exam,
  skillsById,
  mistakesByQuestionId,
  focusQuestionId = null,
  preloadedQuestions = [],
  maxQuestions = 20,
  onExitToNotebook,
}: MistakeReviewSessionProps) {
  const queryClient = useQueryClient();
  const isGatExam = exam.slug.toLowerCase() === 'gat';

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<{ text: string; isLocked: boolean } | null>(null);
  const [session, setSession] = useState<QuizSession | null>(null);
  const [questions, setQuestions] = useState<PublicQuestion[]>([]);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<OptionKey | null>(null);
  const [struckOptions, setStruckOptions] = useState<Set<OptionKey>>(() => new Set());
  const [elapsedSec, setElapsedSec] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<SubmitAnswerResult | null>(null);
  const [srsOutcomeMessage, setSrsOutcomeMessage] = useState<string | null>(null);

  const [correctCount, setCorrectCount] = useState(0);
  const [masteredInSession, setMasteredInSession] = useState(0);
  const [isCompleted, setIsCompleted] = useState(false);
  const [isFinishing, setIsFinishing] = useState(false);
  const [isReportOpen, setIsReportOpen] = useState(false);
  const labSectionRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;

    async function startReview() {
      setIsLoading(true);
      setLoadError(null);
      try {
        let fetched: PublicQuestion[] = [];
        try {
          fetched = await practiceService.getQuizQuestions({
            examSlug: exam.slug,
            mode: 'mistake_review',
            limit: maxQuestions,
          });
        } catch (err) {
          // If locked by subscription, surface the subscription error immediately
          const msg = err instanceof Error ? err.message : '';
          if (msg.toLowerCase().includes('active subscription required')) {
            throw err;
          }
          fetched = [];
        }

        // Merge with preloaded active mistake questions so clicking "أعد اختباري فيها" works
        // even for active mistakes whose next_review_at is scheduled for a future day.
        const byId = new Map<UUID, PublicQuestion>();
        for (const q of fetched) {
          byId.set(q.id, q);
        }
        for (const q of preloadedQuestions) {
          if (!byId.has(q.id)) {
            byId.set(q.id, q);
          }
        }

        // If the specifically clicked question isn't loaded yet, fetch via detailed RPC / snapshots / view
        if (focusQuestionId && !byId.has(focusQuestionId)) {
          try {
            const detailed = await practiceService.getStudentMistakesWithDetails({
              examId: exam.id,
              includeMastered: true,
            });
            for (const m of detailed) {
              if (m.stem_ar && m.option_a && m.option_b && m.option_c && m.option_d && !byId.has(m.question_id)) {
                byId.set(m.question_id, {
                  id: m.question_id,
                  exam_id: m.exam_id || exam.id,
                  section_id: m.section_id || '',
                  skill_id: m.skill_id,
                  question_type: 'mcq',
                  stem_ar: m.stem_ar,
                  media_rel_path: m.media_rel_path ?? null,
                  option_a: m.option_a,
                  option_b: m.option_b,
                  option_c: m.option_c,
                  option_d: m.option_d,
                  target_time_sec: 45,
                  difficulty_level: 2,
                  passage_text: m.passage_text ?? null,
                  audio_url: m.audio_url ?? null,
                  video_url: m.video_url ?? null,
                });
              }
            }
          } catch {
            // Fall through to direct view fetch
          }
        }

        if (focusQuestionId && !byId.has(focusQuestionId)) {
          try {
            const direct = await examService.getPublicQuestionsByIds([focusQuestionId]);
            for (const q of direct) {
              byId.set(q.id, q);
            }
          } catch {
            // Keep whatever questions we already have
          }
        }

        let ordered = Array.from(byId.values());
        if (focusQuestionId) {
          const targetIdx = ordered.findIndex((q) => q.id === focusQuestionId);
          if (targetIdx > 0) {
            const [targetQ] = ordered.splice(targetIdx, 1);
            ordered = [targetQ, ...ordered];
          }
        }
        if (maxQuestions > 0 && ordered.length > maxQuestions) {
          ordered = ordered.slice(0, maxQuestions);
        }

        if (!active) return;

        if (ordered.length === 0) {
          setQuestions([]);
          return;
        }

        const created = await practiceService.createQuizSession({
          examId: exam.id,
          mode: 'mistake_review',
          totalQuestions: ordered.length,
        });

        if (!active) return;
        setQuestions(ordered);
        setSession(created);
      } catch (err) {
        if (!active) return;
        const msg = err instanceof Error ? err.message : '';
        const isLocked =
          err instanceof PracticeRpcError
            ? err.kind === 'subscription' || err.kind === 'permission'
            : msg.toLowerCase().includes('active subscription required');
        setLoadError({
          text: isLocked
            ? 'جلسة مراجعة دفتر الأخطاء تتطلب اشتراكاً نشطاً. يمكنك تفعيل كود الاشتراك من لوحة الطالب.'
            : msg || 'تعذّر تحميل أسئلة المراجعة المستحقة.',
          isLocked,
        });
      } finally {
        if (active) setIsLoading(false);
      }
    }

    void startReview();
    return () => {
      active = false;
    };
  }, [exam.id, exam.slug, focusQuestionId]);

  const currentQuestion = questions[currentIndex] ?? null;

  useEffect(() => {
    if (!currentQuestion || feedback || isCompleted || isLoading) return;
    const id = window.setInterval(() => {
      setElapsedSec((prev) => (prev < 300 ? prev + 1 : 300));
    }, 1000);
    return () => window.clearInterval(id);
  }, [currentQuestion, feedback, isCompleted, isLoading]);

  useEffect(() => {
    setStruckOptions(new Set());
  }, [currentQuestion?.id]);

  function toggleStrikeOption(key: OptionKey) {
    setStruckOptions((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  }

  const isEnglishQuestion = isEnglishContent(currentQuestion?.stem_ar, exam.slug);

  const mediaUrl = useMemo(() => {
    if (!currentQuestion?.media_rel_path) return null;
    try {
      return buildMediaUrl(currentQuestion.media_rel_path);
    } catch {
      return null;
    }
  }, [currentQuestion?.media_rel_path]);

  async function handleConfirm() {
    if (!session || !currentQuestion || !selectedOption || isSubmitting || feedback) return;

    setSubmitError(null);
    setIsSubmitting(true);
    try {
      const result = await practiceService.submitQuestionAnswer({
        sessionId: session.id,
        questionId: currentQuestion.id,
        selectedOption,
        timeSpentSec: elapsedSec,
      });

      const prevMistake = mistakesByQuestionId[currentQuestion.id];
      const srsSync = await practiceService.syncSpacedRepetitionProgress({
        questionId: currentQuestion.id,
        isCorrect: result.is_correct,
        timeSpentSec: result.time_spent_sec,
        targetTimeSec: result.target_time_sec,
        prevConsecutive: prevMistake?.consecutive_correct ?? prevMistake?.srs_stage ?? 0,
        prevStage: prevMistake?.review_stage ?? prevMistake?.srs_stage ?? 0,
      });

      setFeedback(result);
      setSrsOutcomeMessage(
        getSrsAdvanceMessage(
          result.is_correct,
          result.time_spent_sec <= result.target_time_sec,
          srsSync.nextConsecutive,
          srsSync.isMastered,
          srsSync.nextReviewDays
        )
      );

      if (result.is_correct) {
        setCorrectCount((c) => c + 1);
        if (srsSync.isMastered) {
          setMasteredInSession((m) => m + 1);
        }
      }
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'تعذّر التحقق من الإجابة.');
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleNextOrComplete() {
    if (!session) return;

    if (currentIndex < questions.length - 1) {
      setCurrentIndex((i) => i + 1);
      setSelectedOption(null);
      setFeedback(null);
      setSrsOutcomeMessage(null);
      setSubmitError(null);
      setElapsedSec(0);
      return;
    }

    setIsFinishing(true);
    try {
      await practiceService.completeQuizSession(session.id, questions.length);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['student-mistakes'] }),
        queryClient.invalidateQueries({ queryKey: ['student-analytics-overview'] }),
      ]);
      setIsCompleted(true);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'تعذّر حفظ إنهاء جلسة المراجعة.');
    } finally {
      setIsFinishing(false);
    }
  }

  function resolveOptionState(key: OptionKey): OptionCardState {
    if (!feedback) {
      return selectedOption === key ? 'selected' : 'default';
    }
    if (key === feedback.correct_option) return 'correct';
    if (selectedOption === key && !feedback.is_correct) return 'wrong';
    return 'default';
  }

  if (isLoading) {
    return (
      <Card padding="lg" className="flex flex-col items-center justify-center gap-3 py-14 text-center">
        <Loader2 className="h-8 w-8 animate-spin text-teal-700" aria-hidden="true" />
        <p className="text-sm font-semibold text-slate-700">جارٍ تجهيز أسئلة المراجعة المتباعدة...</p>
      </Card>
    );
  }

  if (loadError) {
    return (
      <Card padding="lg" className="text-center space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-amber-700">
          {loadError.isLocked ? <Lock className="h-6 w-6" /> : <AlertCircle className="h-6 w-6" />}
        </div>
        <p className="text-sm leading-relaxed text-slate-700">{loadError.text}</p>
        <Button variant="primary" onClick={onExitToNotebook}>
          العودة لدفتر الأخطاء
        </Button>
      </Card>
    );
  }

  if (isCompleted) {
    return (
      <Card padding="lg" className="border-emerald-200 bg-gradient-to-b from-emerald-50/50 to-white">
        <CardContent className="space-y-4 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-600 text-white">
            <Sparkles className="h-7 w-7" aria-hidden="true" />
          </div>
          <h2 className="text-xl font-bold text-slate-900">اكتملت جلسة مراجعة الأخطاء!</h2>
          <p className="text-sm text-slate-600">
            أجبت بشكل صحيح على <strong>{fmtGat(String(correctCount))}</strong> من أصل{' '}
            <strong>{fmtGat(String(questions.length))}</strong> سؤالاً، وتم تحديث جدول التكرار المتباعد (SRS) تلقائياً.
          </p>
          {masteredInSession > 0 ? (
            <Badge variant="success" size="md">
              {fmtGat(`أتممت إتقان ${masteredInSession} سؤال بالكامل في هذه الجلسة!`)}
            </Badge>
          ) : null}
          <div className="pt-2">
            <Button
              variant="primary"
              fullWidth
              startIcon={<ArrowRight className="h-4 w-4" />}
              onClick={onExitToNotebook}
            >
              العودة إلى دفتر الأخطاء الذكي
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!currentQuestion) {
    return (
      <Card padding="lg" className="text-center space-y-4">
        <h2 className="text-base font-bold text-slate-900">لا توجد أخطاء مستحقة للمراجعة الآن</h2>
        <p className="text-sm text-slate-600">عمل رائع! لقد أتممت جميع مراجعاتك المستحقة لليوم.</p>
        <Button variant="primary" onClick={onExitToNotebook}>
          العودة إلى دفتر الأخطاء
        </Button>
      </Card>
    );
  }

  const currentMistake = mistakesByQuestionId[currentQuestion.id];
  const prevStage = currentMistake?.srs_stage ?? 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button
          variant="ghost"
          size="sm"
          startIcon={<ArrowRight className="h-4 w-4" />}
          onClick={onExitToNotebook}
        >
          إنهاء والعودة للدفتر
        </Button>

        <div className="flex items-center gap-2">
          <Badge variant="warning">
            {fmtGat(`المراجعة ${currentIndex + 1} / ${questions.length}`)}
          </Badge>
          <TimerBadge
            seconds={elapsedSec}
            targetSeconds={currentQuestion.target_time_sec}
            mode="elapsed"
            arabicNotation={isGatExam}
          />
        </div>
      </div>

      <Card padding="md">
        <CardHeader>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="primary">
              {resolveTrackBadgeLabel({
                skillTitleAr: skillsById[currentQuestion.skill_id]?.title_ar,
                examSlug: exam.slug,
                subject: currentQuestion.subject,
              })}
            </Badge>
            <Badge variant="info">{fmtGat(`المرحلة الحالية: ${prevStage} / 3`)}</Badge>
          </div>

          <button
            type="button"
            onClick={() => setIsReportOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-rose-700"
          >
            <Flag className="h-3.5 w-3.5" aria-hidden="true" />
            <span>تبليغ عن خطأ</span>
          </button>
        </CardHeader>

        <CardContent className="space-y-5">
          <div
            dir={isEnglishQuestion ? 'ltr' : 'rtl'}
            className={isEnglishQuestion ? 'font-en text-left leading-relaxed' : 'text-start'}
          >
            <MathText
              as="div"
              className="text-base font-semibold leading-loose text-slate-900 sm:text-lg"
              text={currentQuestion.stem_ar}
              arabicNotation={isGatExam && !isEnglishQuestion}
            />
          </div>

          {currentQuestion.diagram_svg ? (
            <InlineDiagramSvg
              svg={currentQuestion.diagram_svg}
              alt="رسم توضيحي للسؤال"
            />
          ) : null}

          {mediaUrl ? (
            <ResilientMediaImage
              src={mediaUrl}
              alt="شكل توضيحي للسؤال"
              arabicNotation={isGatExam && !isEnglishQuestion}
            />
          ) : null}

          <div className="space-y-2.5" role="radiogroup" aria-label="خيارات المراجعة">
            {OPTION_KEYS.map((key) => (
              <OptionCard
                key={key}
                optionKey={key}
                contentDir={isEnglishQuestion ? 'ltr' : 'rtl'}
                arabicLabels={isGatExam && !isEnglishQuestion}
                isStruck={struckOptions.has(key)}
                onToggleStrike={!feedback ? () => toggleStrikeOption(key) : undefined}
                state={resolveOptionState(key)}
                disabled={Boolean(feedback) || isSubmitting}
                onClick={() => setSelectedOption(key)}
              >
                <MathText
                  text={getOptionText(currentQuestion, key)}
                  arabicNotation={isGatExam && !isEnglishQuestion}
                />
              </OptionCard>
            ))}
          </div>

          {submitError ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 ps-3.5 pe-3.5 py-3 text-xs font-medium text-rose-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{submitError}</span>
            </div>
          ) : null}
        </CardContent>

        <CardFooter>
          {!feedback ? (
            <Button
              variant="primary"
              fullWidth
              disabled={!selectedOption}
              isLoading={isSubmitting}
              startIcon={<Check className="h-4 w-4" />}
              onClick={() => void handleConfirm()}
            >
              تأكيد الإجابة وتحديث الجدولة
            </Button>
          ) : (
            <Button
              variant="primary"
              fullWidth
              isLoading={isFinishing}
              endIcon={<ChevronLeft className="h-4 w-4" />}
              onClick={() => void handleNextOrComplete()}
            >
              {currentIndex < questions.length - 1 ? 'السؤال التالي' : 'إنهاء جلسة المراجعة'}
            </Button>
          )}
        </CardFooter>
      </Card>

      {feedback && selectedOption ? (
        <>
          {srsOutcomeMessage ? (
            <div className="rounded-xl border border-[var(--brand-border)] bg-[var(--brand-soft)] ps-4 pe-4 py-3 text-xs font-semibold text-[var(--brand-text)] sm:text-sm">
              {fmtGat(srsOutcomeMessage)}
            </div>
          ) : null}
          <AnswerFeedbackPanel
            questionId={currentQuestion.id}
            selectedOption={selectedOption}
            result={feedback}
            examSlug={exam.slug}
            videoUrl={
              currentQuestion.video_url ||
              skillsById[currentQuestion.skill_id]?.video_url ||
              null
            }
            onOpenLab={() =>
              labSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
            }
          />
          <div ref={labSectionRef} className="scroll-mt-24">
            <LabShortcutLink
              track={exam.slug}
              conceptId={currentQuestion.concept_id ?? null}
              skillId={currentQuestion.skill_id ?? null}
              skillTitle={skillsById[currentQuestion.skill_id]?.title_ar ?? null}
              skillSlug={skillsById[currentQuestion.skill_id]?.slug ?? null}
              subject={
                currentQuestion.subject ??
                skillsById[currentQuestion.skill_id]?.axis_ar ??
                null
              }
              returnLabel="العودة إلى مراجعة الخطأ"
            />
          </div>
          {!feedback.is_correct ? (
            <ErrorReasonQuickCard
              questionId={currentQuestion.id}
              examSlug={exam.slug}
            />
          ) : null}
        </>
      ) : null}

      <ReportQuestionModal
        questionId={currentQuestion.id}
        isOpen={isReportOpen}
        onClose={() => setIsReportOpen(false)}
      />
    </div>
  );
}
