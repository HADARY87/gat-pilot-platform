import { useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  Award,
  Check,
  CheckCircle2,
  ChevronLeft,
  Clapperboard,
  Loader2,
  Play,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { aiMediaService, practiceService } from '../../services';
import { buildMediaUrl } from '../../lib/media';
import { isEnglishContent } from '../../lib/textDirection';
import { ResilientMediaImage } from '../../components/quiz/ResilientMediaImage';
import { LiteSkillVideoPlayer } from '../../components/media/LiteSkillVideoPlayer';
import { StudentFlexCard } from '../../components/media/StudentFlexCard';
import { MathText } from '../../components/math/MathText';
import { Badge, Button, Card, CardContent, CardHeader, OptionCard } from '../../components/ui';
import type {
  OptionKey,
  PublicQuestion,
  QuizSession,
  Skill,
  SubmitAnswerResult,
} from '../../types/domain';

const OPTION_KEYS: OptionKey[] = ['A', 'B', 'C', 'D'];

function getOptionText(q: PublicQuestion, key: OptionKey): string {
  switch (key) {
    case 'A':
      return q.option_a;
    case 'B':
      return q.option_b;
    case 'C':
      return q.option_c;
    case 'D':
      return q.option_d;
  }
}

export interface SkillCapsuleJourneyProps {
  examId: string;
  examSlug: string;
  examTitleAr: string;
  skill: Skill;
  currentReadinessPct: number;
  studentName?: string | null;
  watermarkText?: string | null;
  onExit: () => void;
}

export function SkillCapsuleJourney({
  examId,
  examSlug,
  examTitleAr,
  skill,
  currentReadinessPct,
  studentName = null,
  watermarkText = null,
  onExit,
}: SkillCapsuleJourneyProps) {
  const queryClient = useQueryClient();
  const hasVideo = Boolean(skill.video_url?.trim());

  const [stage, setStage] = useState<'video' | 'questions' | 'done'>(
    hasVideo ? 'video' : 'questions'
  );
  const [questions, setQuestions] = useState<PublicQuestion[]>([]);
  const [session, setSession] = useState<QuizSession | null>(null);
  const [isLoadingQuestions, setIsLoadingQuestions] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedOption, setSelectedOption] = useState<OptionKey | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<SubmitAnswerResult | null>(null);
  const [quickTrick, setQuickTrick] = useState<string | null>(null);
  const [showReplayVideo, setShowReplayVideo] = useState(false);

  const [correctCount, setCorrectCount] = useState(0);
  const [totalTimeSec, setTotalTimeSec] = useState(0);
  const [questionStartMs, setQuestionStartMs] = useState<number>(() => Date.now());
  const [isFlexCardOpen, setIsFlexCardOpen] = useState(false);

  // Preload 3 skill-focused questions when entering questions stage
  useEffect(() => {
    if (stage !== 'questions' || questions.length > 0 || isLoadingQuestions) return;
    let cancelled = false;

    async function loadSkillQuestions() {
      setIsLoadingQuestions(true);
      setLoadError(null);
      try {
        const fetched = await practiceService.getQuizQuestions({
          examSlug,
          mode: 'daily_plan',
          skillIds: [skill.id],
          limit: 3,
        });
        if (cancelled) return;
        if (fetched.length === 0) {
          setLoadError('لا توجد أسئلة منشورة لهذه المهارة حالياً.');
          return;
        }
        const createdSession = await practiceService.createQuizSession({
          examId,
          mode: 'daily_plan',
          totalQuestions: fetched.length,
        });
        if (cancelled) return;
        setQuestions(fetched);
        setSession(createdSession);
        setQuestionStartMs(Date.now());
      } catch (err) {
        if (!cancelled) {
          setLoadError(
            err instanceof Error ? err.message : 'تعذّر تحميل أسئلة المهارة؛ حاول مجدداً.'
          );
        }
      } finally {
        if (!cancelled) setIsLoadingQuestions(false);
      }
    }

    void loadSkillQuestions();
    return () => {
      cancelled = true;
    };
  }, [stage, questions.length, isLoadingQuestions, examSlug, examId, skill.id]);

  const currentQuestion = questions[currentIdx] ?? null;
  const isEnglish = isEnglishContent(currentQuestion?.stem_ar, examSlug);

  const mediaUrl = useMemo(() => {
    if (!currentQuestion?.media_rel_path) return null;
    try {
      return buildMediaUrl(currentQuestion.media_rel_path);
    } catch {
      return null;
    }
  }, [currentQuestion?.media_rel_path]);

  async function handleCheckAnswer() {
    if (!session || !currentQuestion || !selectedOption || isSubmitting || feedback) return;
    setIsSubmitting(true);
    const spentSec = Math.max(1, Math.min(300, Math.round((Date.now() - questionStartMs) / 1000)));
    try {
      const res = await practiceService.submitQuestionAnswer({
        sessionId: session.id,
        questionId: currentQuestion.id,
        selectedOption,
        timeSpentSec: spentSec,
      });
      setFeedback(res);
      setTotalTimeSec((prev) => prev + spentSec);
      if (res.is_correct) {
        setCorrectCount((prev) => prev + 1);
      }
      // Securely fetch quick_trick via SECURITY DEFINER RPC only after answering
      try {
        const sol = await aiMediaService.fetchQuestionSolution(currentQuestion.id);
        setQuickTrick(sol?.quick_trick?.trim() || null);
      } catch {
        setQuickTrick(null);
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleNextQuestion() {
    if (!session) return;
    const isLast = currentIdx >= questions.length - 1;
    if (!isLast) {
      setCurrentIdx((prev) => prev + 1);
      setSelectedOption(null);
      setFeedback(null);
      setQuickTrick(null);
      setShowReplayVideo(false);
      setQuestionStartMs(Date.now());
      return;
    }

    try {
      await practiceService.completeQuizSession(session.id, questions.length);
      await queryClient.invalidateQueries({ queryKey: ['student-analytics-overview'] });
    } catch {
      // Non-blocking completion sync
    }
    setStage('done');
  }

  const accuracyPct =
    questions.length > 0 ? Math.round((correctCount / questions.length) * 100) : 0;
  const avgSpeedSec =
    questions.length > 0 ? Math.round(totalTimeSec / questions.length) : null;
  const boostedReadiness = Math.min(
    100,
    Math.round(currentReadinessPct + (accuracyPct >= 66 ? 1.5 : 0.5))
  );

  return (
    <div className="mx-auto w-full max-w-2xl space-y-5">
      {/* Focused Journey Header */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onExit}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-bold text-slate-700 hover:bg-slate-50"
        >
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
          <span>العودة إلى مساري</span>
        </button>

        <Badge variant="primary" size="md">
          {skill.title_ar}
        </Badge>
      </div>

      {/* Stage A: 1-Minute Skill Video */}
      {stage === 'video' && hasVideo ? (
        <Card padding="md" className="space-y-5 border-[#E2E8F0] bg-white text-center shadow-xs">
          <div className="space-y-1">
            <p className="text-xs font-bold text-[var(--brand-primary)]">المرحلة 1 من 2 • الفكرة</p>
            <h2 className="text-lg font-extrabold text-[#090D16] sm:text-xl">
              شاهد شرح المهارة في دقيقة
            </h2>
          </div>

          <LiteSkillVideoPlayer
            videoUrl={skill.video_url!.trim()}
            startSec={skill.video_start_sec ?? 0}
            endSec={skill.video_end_sec ?? null}
            title={`شرح مهارة: ${skill.title_ar}`}
            watermarkText={watermarkText}
          />

          <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
            <Button
              variant="primary"
              size="md"
              startIcon={<Play className="h-4 w-4 fill-current" />}
              onClick={() => setStage('questions')}
            >
              فهمت الفكرة — ابدأ الـ 3 أسئلة
            </Button>
            <Button variant="ghost" size="md" onClick={() => setStage('questions')}>
              تخطّي للتطبيق مباشرة
            </Button>
          </div>
        </Card>
      ) : null}

      {/* Stage B: 3 Live Skill Application Questions */}
      {stage === 'questions' ? (
        isLoadingQuestions ? (
          <Card padding="lg" className="flex flex-col items-center justify-center gap-3 border-[#E2E8F0] bg-white py-14 text-center">
            <Loader2 className="h-8 w-8 animate-spin text-[var(--brand-primary)]" />
            <p className="text-sm font-semibold text-slate-700">
              جارٍ تجهيز 3 أسئلة تطبيقية لمهارة «{skill.title_ar}»...
            </p>
          </Card>
        ) : loadError ? (
          <Card padding="lg" className="space-y-4 border-rose-200 bg-white text-center">
            <p className="text-sm font-bold text-rose-700">{loadError}</p>
            <Button variant="outline" onClick={onExit}>
              العودة إلى مساري
            </Button>
          </Card>
        ) : currentQuestion ? (
          <Card padding="md" className="space-y-5 border-[#E2E8F0] bg-white shadow-xs">
            <CardHeader>
              <span className="text-xs font-extrabold text-[var(--brand-primary)]">
                السؤال {currentIdx + 1} من {questions.length}
              </span>
              {hasVideo ? (
                <button
                  type="button"
                  onClick={() => setShowReplayVideo((p) => !p)}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#FAF8F5] px-3 text-xs font-bold text-slate-700 hover:bg-slate-100"
                >
                  <Clapperboard className="h-3.5 w-3.5 text-[var(--brand-primary)]" />
                  <span>{showReplayVideo ? 'إخفاء الفيديو' : 'شاهد شرح المهارة في دقيقة'}</span>
                </button>
              ) : null}
            </CardHeader>

            <CardContent className="space-y-5">
              {showReplayVideo && hasVideo ? (
                <LiteSkillVideoPlayer
                  videoUrl={skill.video_url!.trim()}
                  startSec={skill.video_start_sec ?? 0}
                  endSec={skill.video_end_sec ?? null}
                  title={`شرح مهارة: ${skill.title_ar}`}
                  watermarkText={watermarkText}
                />
              ) : null}

              <div
                dir={isEnglish ? 'ltr' : 'rtl'}
                className={isEnglish ? 'font-en text-left leading-relaxed' : 'text-start'}
              >
                <MathText
                  as="div"
                  className="text-base font-semibold leading-loose text-[#090D16] sm:text-lg"
                  text={currentQuestion.stem_ar}
                />
              </div>

              {mediaUrl ? (
                <ResilientMediaImage
                  src={mediaUrl}
                  alt="رسم توضيحي للسؤال"
                  className="mx-auto max-h-60 rounded-xl border border-[#E2E8F0] bg-white object-contain"
                />
              ) : null}

              <div className="space-y-2.5">
                {OPTION_KEYS.map((key) => {
                  const state = !feedback
                    ? selectedOption === key
                      ? 'selected'
                      : 'default'
                    : key === feedback.correct_option
                      ? 'correct'
                      : selectedOption === key && !feedback.is_correct
                        ? 'wrong'
                        : 'default';

                  return (
                    <OptionCard
                      key={key}
                      optionKey={key}
                      contentDir={isEnglish ? 'ltr' : 'rtl'}
                      state={state}
                      disabled={Boolean(feedback)}
                      onClick={() => setSelectedOption(key)}
                    >
                      <MathText
                        text={getOptionText(currentQuestion, key)}
                        className="text-sm font-medium text-[#090D16] sm:text-base"
                      />
                    </OptionCard>
                  );
                })}
              </div>

              {/* Post-Answer Secure RPC Feedback */}
              {feedback ? (
                <div
                  className={[
                    'space-y-3 rounded-2xl border p-4 text-start',
                    feedback.is_correct
                      ? 'border-emerald-200 bg-emerald-50/70'
                      : 'border-rose-200 bg-rose-50/70',
                  ].join(' ')}
                >
                  <div className="flex items-center gap-2 text-sm font-extrabold text-[#090D16]">
                    {feedback.is_correct ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                    ) : (
                      <XCircle className="h-5 w-5 text-rose-600" />
                    )}
                    <span>
                      {feedback.is_correct
                        ? 'إجابة صحيحة! أحسنت'
                        : `الإجابة الصحيحة هي (${feedback.correct_option})`}
                    </span>
                  </div>

                  {quickTrick ? (
                    <div className="rounded-xl border border-emerald-200 bg-white p-3">
                      <div className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-800">
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>تريكّة الحل السريع</span>
                      </div>
                      <MathText
                        as="div"
                        className="mt-1 text-xs font-semibold text-[#090D16] sm:text-sm"
                        text={quickTrick}
                      />
                    </div>
                  ) : null}

                  <MathText
                    as="div"
                    className="text-xs leading-relaxed text-slate-800 sm:text-sm"
                    text={feedback.explanation_ar}
                  />

                  {hasVideo && !showReplayVideo ? (
                    <button
                      type="button"
                      onClick={() => setShowReplayVideo(true)}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--brand-primary)] underline"
                    >
                      <Clapperboard className="h-3.5 w-3.5" />
                      <span>إعادة مشاهدة فيديو المهارة</span>
                    </button>
                  ) : null}
                </div>
              ) : null}

              <div className="pt-1">
                {!feedback ? (
                  <Button
                    variant="primary"
                    fullWidth
                    disabled={!selectedOption}
                    isLoading={isSubmitting}
                    startIcon={<Check className="h-4 w-4" />}
                    onClick={() => void handleCheckAnswer()}
                  >
                    تحقق من إجابتي
                  </Button>
                ) : (
                  <Button
                    variant="primary"
                    fullWidth
                    endIcon={<ChevronLeft className="h-4 w-4" />}
                    onClick={() => void handleNextQuestion()}
                  >
                    {currentIdx < questions.length - 1 ? 'السؤال التالي' : 'إنهاء الكبسولة'}
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        ) : null
      ) : null}

      {/* Stage C: Concise Completion Screen + Optional Student Flex Card */}
      {stage === 'done' ? (
        <Card padding="lg" className="space-y-5 border-[#E2E8F0] bg-white text-center shadow-xs">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200">
            <CheckCircle2 className="h-9 w-9" aria-hidden="true" />
          </div>

          <div className="space-y-1">
            <h2 className="text-xl font-extrabold text-[#090D16]">
              أحسنت! أتممت كبسولة «{skill.title_ar}»
            </h2>
            <p className="text-sm text-slate-600">
              جاهزيتك التقديرية الآن:{' '}
              <span dir="ltr" className="font-en font-extrabold text-emerald-700">
                {boostedReadiness}%
              </span>
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 rounded-2xl border border-[#E2E8F0] bg-[#FAF8F5] p-4">
            <div>
              <p dir="ltr" className="font-en text-2xl font-extrabold text-[#090D16]">
                {accuracyPct}%
              </p>
              <p className="text-xs font-medium text-slate-600">
                {correctCount} من {questions.length} صحيحة
              </p>
            </div>
            <div>
              <p dir="ltr" className="font-en text-2xl font-extrabold text-[#090D16]">
                {avgSpeedSec ? `${avgSpeedSec}s` : '—'}
              </p>
              <p className="text-xs font-medium text-slate-600">متوسط زمن الحل</p>
            </div>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row sm:justify-center">
            <Button
              variant="primary"
              startIcon={<Award className="h-4 w-4" />}
              onClick={() => setIsFlexCardOpen(true)}
            >
              بطاقة الفخر الشخصية
            </Button>
            <Button variant="outline" onClick={onExit}>
              العودة إلى مساري
            </Button>
          </div>
        </Card>
      ) : null}

      <StudentFlexCard
        isOpen={isFlexCardOpen}
        onClose={() => setIsFlexCardOpen(false)}
        achievementTitleAr={`إتقان مهارة: ${skill.title_ar}`}
        examTitleAr={examTitleAr}
        accuracyPct={accuracyPct}
        avgSpeedSec={avgSpeedSec}
        readinessPct={boostedReadiness}
        studentName={profileName(studentName)}
      />
    </div>
  );
}

function profileName(v: string | null): string | null {
  const t = v?.trim();
  return t ? t : null;
}
