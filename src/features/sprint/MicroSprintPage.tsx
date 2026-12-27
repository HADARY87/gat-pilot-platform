import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { formatClockTimer, formatUiText as fmtGat } from '../../lib/arabicNotation';
import { useLocation, useNavigate } from 'react-router-dom';
import { getDeepLinkParent, goBackOneStep } from '../../lib/backNavigation';
import { useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  Zap,
  Check,
  Loader2,
  AlertCircle,
  Trophy,
  RotateCcw,
  MessageCircle,
  Copy,
  Award,
} from 'lucide-react';
import { StudentFlexCard } from '../../components/media/StudentFlexCard';
import { examService, practiceService } from '../../services';
import { buildMediaUrl } from '../../lib/media';
import { deduplicateQuestionsByStem } from '../../lib/questionWeighting';
import { ResilientMediaImage } from '../../components/quiz/ResilientMediaImage';
import { isEnglishContent } from '../../lib/textDirection';
import {
  extractAudioTranscript,
  extractQuestionAudioUrl,
  extractQuestionPassage,
  ReadingPassageCard,
  SmartListeningPlayer,
} from '../../components/quiz/QuestionStimulusPanel';
import type {
  Exam,
  OptionKey,
  PublicQuestion,
  QuizSession,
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
} from '../../components/ui';
import { MathText } from '../../components/math/MathText';
import {
  WrongAnswersReviewList,
  type ReviewQuestionItem,
} from '../../components/quiz/WrongAnswersReviewList';
import { useActiveExam } from '../../context/ActiveExamContext';
import { useAuth } from '../auth';

const SPRINT_QUESTIONS_COUNT = 3;
const SPRINT_DURATION_SEC = 60; // 60-second sprint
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

const SPRINT_PERSONAL_BEST_KEY = 'alsafwa_sprint_personal_best_v1';

interface SprintPersonalBest {
  bestAccuracyPct: number;
  fastestElapsedSec: number;
}

function readSprintPersonalBest(): SprintPersonalBest | null {
  try {
    const raw = window.localStorage.getItem(SPRINT_PERSONAL_BEST_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SprintPersonalBest>;
    if (
      typeof parsed.bestAccuracyPct === 'number' &&
      Number.isFinite(parsed.bestAccuracyPct) &&
      typeof parsed.fastestElapsedSec === 'number' &&
      Number.isFinite(parsed.fastestElapsedSec)
    ) {
      return {
        bestAccuracyPct: Math.max(0, Math.min(100, Math.round(parsed.bestAccuracyPct))),
        fastestElapsedSec: Math.max(1, Math.round(parsed.fastestElapsedSec)),
      };
    }
    return null;
  } catch {
    return null;
  }
}

function writeSprintPersonalBest(candidate: SprintPersonalBest): SprintPersonalBest {
  const prev = readSprintPersonalBest();
  const next: SprintPersonalBest = prev
    ? {
        bestAccuracyPct: Math.max(prev.bestAccuracyPct, candidate.bestAccuracyPct),
        fastestElapsedSec:
          candidate.bestAccuracyPct >= prev.bestAccuracyPct
            ? Math.min(prev.fastestElapsedSec, candidate.fastestElapsedSec)
            : prev.fastestElapsedSec,
      }
    : candidate;
  try {
    window.localStorage.setItem(SPRINT_PERSONAL_BEST_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

function getMentorMessage(correct: number, total: number): { title: string; body: string } {
  const ratio = total > 0 ? correct / total : 0;
  if (ratio >= 0.85) {
    return {
      title: 'أداء استثنائي وتركيز عالٍ!',
      body: 'أثبتّ سرعة بديهة ودقة ممتازة تحت ضغط الوقت. استمر على هذا الإيقاع الرائع!',
    };
  }
  if (ratio >= 0.6) {
    return {
      title: 'مجهود رائع وتقدّم ملموس!',
      body: 'أنت على بُعد خطوة بسيطة من الإتقان الكامل؛ مراجعة أخطائك السريعة سترفع درجتك مباشرة.',
    };
  }
  return {
    title: 'أحسنت على المبادرة والتدريب!',
    body: 'كل سبرنت سريع يدرّب عقلك على سرعة القراءة واتخاذ القرار؛ جرّب سبرنت جديداً ولاحظ الفرق.',
  };
}

export function MicroSprintPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  const { activeExam: contextExam } = useActiveExam();

  const [phase, setPhase] = useState<'loading' | 'running' | 'finishing' | 'done' | 'error'>(
    'loading'
  );
  const [errorText, setErrorText] = useState<string | null>(null);
  const [exam, setExam] = useState<Exam | null>(null);
  const [session, setSession] = useState<QuizSession | null>(null);
  const [questions, setQuestions] = useState<PublicQuestion[]>([]);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<OptionKey | null>(null);
  const [struckOptions, setStruckOptions] = useState<Set<OptionKey>>(() => new Set());
  const [remainingSec, setRemainingSec] = useState(SPRINT_DURATION_SEC);
  const [questionElapsedSec, setQuestionElapsedSec] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [reviewItems, setReviewItems] = useState<ReviewQuestionItem[]>([]);
  const [isSubmittingAnswer, setIsSubmittingAnswer] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);
  const [isFlexCardOpen, setIsFlexCardOpen] = useState(false);
  const [runKey, setRunKey] = useState(0);
  const [personalBest, setPersonalBest] = useState<SprintPersonalBest | null>(() => readSprintPersonalBest());

  useEffect(() => {
    if (phase !== 'done') return;
    const total = questions.length;
    const accuracyPct = total > 0 ? Math.round((correctCount / total) * 100) : 0;
    const elapsedForBest = Math.max(1, SPRINT_DURATION_SEC - remainingSec);
    const updatedBest = writeSprintPersonalBest({
      bestAccuracyPct: accuracyPct,
      fastestElapsedSec: elapsedForBest,
    });
    setPersonalBest(updatedBest);
  }, [phase, questions.length, correctCount, remainingSec]);

  const hasFinishedRef = useRef(false);
  const endsAtMsRef = useRef<number | null>(null);
  const questionEnteredAtMsRef = useRef<number | null>(null);
  const selectedOptionRef = useRef<OptionKey | null>(null);

  const startSprint = useCallback(async () => {
    setPhase('loading');
    setErrorText(null);
    hasFinishedRef.current = false;
    endsAtMsRef.current = null;
    questionEnteredAtMsRef.current = null;
    selectedOptionRef.current = null;
    setSession(null);
    setQuestions([]);
    setCurrentIndex(0);
    setSelectedOption(null);
    setStruckOptions(new Set());
    setRemainingSec(SPRINT_DURATION_SEC);
    setQuestionElapsedSec(0);
    setCorrectCount(0);
    setReviewItems([]);
    setCopiedShare(false);

    try {
      let targetExam = contextExam;
      if (!targetExam || targetExam.id.startsWith('fallback-')) {
        const slugToResolve = targetExam?.slug ?? 'gat';
        try {
          targetExam = await examService.getExamBySlug(slugToResolve);
        } catch {
          const allExams = await examService.getActiveExams();
          targetExam =
            allExams.find((e) => e.id === profile?.target_exam_id) ?? allExams[0] ?? null;
        }
      }

      if (!targetExam) {
        throw new Error('لا يوجد اختبار نشط مفعّل حالياً.');
      }

      const rawFetched = await practiceService.getQuizQuestions({
        examSlug: targetExam.slug,
        mode: 'diagnostic',
        limit: SPRINT_QUESTIONS_COUNT * 3,
      });
      const fetched = deduplicateQuestionsByStem(rawFetched, SPRINT_QUESTIONS_COUNT);

      if (fetched.length === 0) {
        throw new Error('لا توجد أسئلة منشورة كافية لبدء السبرنت لهذا الاختبار حالياً.');
      }

      const created = await practiceService.createQuizSession({
        examId: targetExam.id,
        mode: 'diagnostic',
        totalQuestions: fetched.length,
        durationLimitSec: SPRINT_DURATION_SEC,
      });

      endsAtMsRef.current = Date.now() + SPRINT_DURATION_SEC * 1000;
      questionEnteredAtMsRef.current = Date.now();
      setExam(targetExam);
      setSession(created);
      setQuestions(fetched);
      setPhase('running');
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'تعذّر بدء سبرنت الـ 3 دقائق.');
      setPhase('error');
    }
  }, [contextExam, profile?.target_exam_id]);

  useEffect(() => {
    void startSprint();
  }, [startSprint, runKey]);

  const finishSprint = useCallback(async () => {
    if (hasFinishedRef.current) return;
    hasFinishedRef.current = true;
    setPhase('finishing');

    try {
      if (session) {
        await practiceService.completeQuizSession(session.id, questions.length);
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['student-analytics-overview'] }),
        queryClient.invalidateQueries({ queryKey: ['student-mistakes'] }),
      ]);
    } catch {
      // Show achievement card gracefully even if summary finalize fails
    } finally {
      setPhase('done');
    }
  }, [queryClient, questions.length, session]);

  const currentQuestion = questions[currentIndex] ?? null;

  // Wall-clock sprint countdown + per-question elapsed counter
  useEffect(() => {
    if (phase !== 'running' || !currentQuestion) return;

    if (endsAtMsRef.current === null) {
      endsAtMsRef.current = Date.now() + remainingSec * 1000;
    }
    if (questionEnteredAtMsRef.current === null) {
      questionEnteredAtMsRef.current = Date.now();
    }

    const syncClock = () => {
      if (endsAtMsRef.current !== null) {
        setRemainingSec(Math.max(0, Math.ceil((endsAtMsRef.current - Date.now()) / 1000)));
      }
      if (questionEnteredAtMsRef.current !== null) {
        setQuestionElapsedSec(
          Math.min(180, Math.max(0, Math.round((Date.now() - questionEnteredAtMsRef.current) / 1000)))
        );
      }
    };

    syncClock();
    const id = window.setInterval(syncClock, 500);
    window.addEventListener('visibilitychange', syncClock);
    window.addEventListener('focus', syncClock);

    return () => {
      window.clearInterval(id);
      window.removeEventListener('visibilitychange', syncClock);
      window.removeEventListener('focus', syncClock);
    };
  }, [phase, currentQuestion]);

  useEffect(() => {
    if (phase === 'running' && remainingSec === 0 && !hasFinishedRef.current) {
      void finishSprint();
    }
  }, [phase, remainingSec, finishSprint]);

  useEffect(() => {
    setStruckOptions(new Set());
  }, [currentQuestion?.id]);

  function toggleStrike(key: OptionKey) {
    setStruckOptions((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  async function handleSubmitAndAdvance() {
    const activeChoice = selectedOptionRef.current ?? selectedOption;
    if (!session || !currentQuestion || !activeChoice || isSubmittingAnswer) return;

    const elapsedSec =
      questionEnteredAtMsRef.current !== null
        ? Math.max(1, Math.round((Date.now() - questionEnteredAtMsRef.current) / 1000))
        : Math.max(1, questionElapsedSec);

    setIsSubmittingAnswer(true);
    try {
      const res = await practiceService.submitQuestionAnswer({
        sessionId: session.id,
        questionId: currentQuestion.id,
        selectedOption: activeChoice,
        timeSpentSec: elapsedSec,
      });

      if (res.is_correct) {
        setCorrectCount((c) => c + 1);
      }

      setReviewItems((prev) => [
        ...prev,
        {
          question: currentQuestion,
          selectedOption: activeChoice,
          correctOption: res.correct_option,
          isCorrect: res.is_correct,
          explanationAr: res.explanation_ar,
          distractorReason: res.selected_distractor_reason,
          timeSpentSec: res.time_spent_sec,
        },
      ]);

      if (currentIndex < questions.length - 1) {
        selectedOptionRef.current = null;
        questionEnteredAtMsRef.current = Date.now();
        setCurrentIndex((i) => i + 1);
        setSelectedOption(null);
        setQuestionElapsedSec(0);
      } else {
        await finishSprint();
      }
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'تعذّر حفظ الإجابة؛ حاول مرة أخرى.');
    } finally {
      setIsSubmittingAnswer(false);
    }
  }

  const isEnglish = isEnglishContent(currentQuestion?.stem_ar, exam?.slug);
  const { transcript: currentListeningScript, cleanedStem: currentDisplayedStem } =
    extractAudioTranscript(currentQuestion, false);
  const currentPassage = extractQuestionPassage(
    currentQuestion,
    Boolean(currentListeningScript)
  );
  const currentAudioUrl = extractQuestionAudioUrl(currentQuestion);

  const mediaUrl = useMemo(() => {
    if (!currentQuestion?.media_rel_path) return null;
    try {
      return buildMediaUrl(currentQuestion.media_rel_path);
    } catch {
      return null;
    }
  }, [currentQuestion?.media_rel_path]);

  const isGatSprint = (exam?.slug ?? contextExam?.slug ?? '').toLowerCase() === 'gat';
  const timeSpentTotal = SPRINT_DURATION_SEC - remainingSec;
  const mentor = getMentorMessage(correctCount, questions.length);
  const shareText = `أكملت سبرنت الـ 60 ثانية ⚡ في ${exam?.title_ar ?? 'الاختبار التدريبي'} عبر منصة الصفوة التعليمية!\nالنتيجة: ${correctCount} من ${questions.length} خلال ${formatClockTimer(timeSpentTotal)} دقيقة.`;
  const whatsappShareUrl = `https://wa.me/?text=${encodeURIComponent(shareText)}`;

  async function handleCopyShare() {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopiedShare(true);
      window.setTimeout(() => setCopiedShare(false), 2500);
    } catch {
      // Ignore clipboard failure
    }
  }

  return (
    <div className="min-h-dvh overflow-x-hidden bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-2 ps-4 pe-4 py-2.5 sm:ps-6 sm:pe-6 sm:py-3">
          <div className="flex min-w-0 items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              aria-label="العودة إلى لوحة الطالب"
              startIcon={<ArrowRight className="h-4 w-4" />}
              onClick={() => goBackOneStep(navigate, location, getDeepLinkParent(location.pathname))}
            >
              لوحة الطالب
            </Button>
            <Badge variant="warning" size="md" icon={<Zap className="h-3.5 w-3.5" />}>
              <span className="hidden sm:inline">سبرنت الـ 60 ثانية</span>
              <span className="sm:hidden">60 ثانية</span>
            </Badge>
          </div>

          {phase === 'running' && currentQuestion ? (
            <div className="flex shrink-0 items-center gap-2">
              <Badge variant="neutral" size="md">
                {fmtGat(`${currentIndex + 1} / ${questions.length}`)}
              </Badge>
              <TimerBadge
                seconds={remainingSec}
                mode="countdown"
                label="المتبقي"
                arabicNotation={isGatSprint}
              />
            </div>
          ) : null}
        </div>
      </header>

      <main
        className={`mx-auto ps-4 pe-4 py-6 sm:ps-6 sm:pe-6 sm:py-8 ${
          currentPassage && phase === 'running' ? 'max-w-5xl' : 'max-w-3xl'
        }`}
      >
        {phase === 'loading' || phase === 'finishing' ? (
          <Card padding="lg" className="py-14 text-center space-y-3">
            <Loader2 className="mx-auto h-8 w-8 animate-spin text-[var(--brand-primary)]" />
            <p className="text-sm font-semibold text-slate-700">
              {phase === 'loading' ? 'جارٍ تجهيز أسئلة السبرنت السريع...' : 'جارٍ احتساب نتيجتك...'}
            </p>
          </Card>
        ) : phase === 'error' ? (
          <Card padding="lg" className="text-center space-y-4">
            <AlertCircle className="mx-auto h-10 w-10 text-[#E11D48]" />
            <h1 className="text-base font-bold text-slate-900">تعذّر تشغيل السبرنت</h1>
            <p className="text-sm text-slate-600">{errorText}</p>
            <div className="flex flex-col gap-2.5 sm:flex-row sm:justify-center">
              <Button variant="primary" onClick={() => goBackOneStep(navigate, location, getDeepLinkParent(location.pathname))}>
                العودة إلى لوحة الطالب
              </Button>
              <Button variant="outline" onClick={() => setRunKey((k) => k + 1)}>
                إعادة المحاولة
              </Button>
            </div>
          </Card>
        ) : phase === 'done' ? (
          <div className="space-y-6">
            <Card
              padding="lg"
              className="border-amber-200 bg-gradient-to-b from-amber-50/50 via-white to-white text-center"
            >
              <CardContent className="space-y-5">
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-500 text-white shadow-sm">
                  <Trophy className="h-8 w-8" aria-hidden="true" />
                </div>

                <div className="space-y-1.5">
                  <Badge variant="warning" size="md">
                    {fmtGat('أتممت سبرنت الـ 60 ثانية ⚡')}
                  </Badge>
                  <h1 className="pt-1 text-xl font-bold text-slate-900 sm:text-2xl">
                    {mentor.title}
                  </h1>
                  <p className="mx-auto max-w-md text-sm leading-relaxed text-slate-600">
                    {mentor.body}
                  </p>
                </div>

                <div className="mx-auto grid max-w-sm grid-cols-2 gap-3">
                  <div className="rounded-2xl border border-slate-200 bg-white py-4">
                    <p className="text-xs text-slate-500">النتيجة</p>
                    <p className="mt-1 text-2xl font-extrabold text-[var(--brand-primary)]">
                      {fmtGat(`${correctCount} / ${questions.length}`)}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-slate-200 bg-white py-4">
                    <p className="text-xs text-slate-500">الوقت المستغرق</p>
                    <p dir="ltr" className="mt-1 font-mono text-2xl font-extrabold text-slate-900">
                      {fmtGat(formatClockTimer(timeSpentTotal))}
                    </p>
                  </div>
                </div>

                              <div className="rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-2 text-xs text-slate-700">
                رقمك القياسي الشخصي:{' '}
                <bdi dir="ltr" className="font-en font-bold text-slate-900 tabular-nums">
                  {personalBest ? `${personalBest.bestAccuracyPct}% • ${formatClockTimer(personalBest.fastestElapsedSec)}` : `0% • ${formatClockTimer(SPRINT_DURATION_SEC)}`}
                </bdi>
              </div>
              <div className="flex flex-col gap-2.5 pt-2 sm:flex-row">
                  <a
                    href={whatsappShareUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white shadow-sm transition-colors hover:bg-emerald-700"
                  >
                    <MessageCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
                    <span>مشاركة الإنجاز</span>
                  </a>

                  <Button
                    variant="outline"
                    size="md"
                    startIcon={<Copy className="h-4 w-4" />}
                    onClick={() => void handleCopyShare()}
                  >
                    {copiedShare ? 'تم النسخ!' : 'نسخ النتيجة'}
                  </Button>
                </div>

                <div className="flex flex-col gap-2.5 sm:flex-row">
                  <Button
                    variant="primary"
                    fullWidth
                    startIcon={<Award className="h-4 w-4" />}
                    onClick={() => setIsFlexCardOpen(true)}
                  >
                    بطاقة الفخر الشخصية
                  </Button>
                  <Button
                    variant="outline"
                    fullWidth
                    startIcon={<RotateCcw className="h-4 w-4" />}
                    onClick={() => setRunKey((k) => k + 1)}
                  >
                    سبرنت جديد ⚡
                  </Button>
                  <Button variant="ghost" fullWidth onClick={() => goBackOneStep(navigate, location, getDeepLinkParent(location.pathname))}>
                    العودة إلى مساري
                  </Button>
                </div>
              </CardContent>
            </Card>

            <StudentFlexCard
              isOpen={isFlexCardOpen}
              onClose={() => setIsFlexCardOpen(false)}
              achievementTitleAr="سبرنت الـ 60 ثانية ⚡"
              examTitleAr={exam?.title_ar ?? 'منصة الصفوة التعليمية'}
              accuracyPct={questions.length > 0 ? Math.round((correctCount / questions.length) * 100) : 0}
              avgSpeedSec={questions.length > 0 ? Math.round(timeSpentTotal / questions.length) : null}
              studentName={profile?.full_name ?? null}
            />

            {reviewItems.length > 0 ? (
              <WrongAnswersReviewList items={reviewItems} examSlug={exam?.slug} />
            ) : null}
          </div>
        ) : currentQuestion ? (
          <div
            className={
              currentPassage ? 'grid gap-6 lg:grid-cols-2 lg:items-start' : 'space-y-4'
            }
          >
            {currentPassage ? (
              <ReadingPassageCard
                passage={currentPassage}
                examSlug={exam?.slug}
                variant="desktop-sticky"
              />
            ) : null}

            <div className="space-y-4">
              {currentPassage ? (
                <ReadingPassageCard
                  passage={currentPassage}
                  examSlug={exam?.slug}
                  variant="mobile-collapsible"
                />
              ) : null}

              {currentAudioUrl || currentListeningScript ? (
                <SmartListeningPlayer
                  audioUrl={currentAudioUrl}
                  listeningScript={currentListeningScript}
                  revealScript={false}
                />
              ) : null}

              <Card padding="md">
                <CardHeader>
                  <Badge variant="primary">{exam?.title_ar ?? 'سبرنت سريع'}</Badge>
                  <span className="text-xs font-semibold text-slate-500">
                    {fmtGat(`السؤال ${currentIndex + 1} من ${questions.length}`)}
                  </span>
                </CardHeader>

                <CardContent className="space-y-5">
                  <div
                    dir={isEnglish ? 'ltr' : 'rtl'}
                    className={isEnglish ? 'font-en text-left leading-relaxed' : 'text-start'}
                  >
                    <MathText
                      as="div"
                      className="text-base font-semibold leading-loose text-slate-900 sm:text-lg"
                      text={currentDisplayedStem}
                      arabicNotation={isGatSprint && !isEnglish}
                    />
                  </div>

                  {mediaUrl ? (
                    <ResilientMediaImage
                      src={mediaUrl}
                      alt="شكل توضيحي للسؤال"
                      arabicNotation={isGatSprint && !isEnglish}
                      className="mx-auto max-h-60 w-auto rounded-lg object-contain"
                    />
                  ) : null}

                  <div className="space-y-2.5" role="radiogroup" aria-label="خيارات السبرنت">
                    {OPTION_KEYS.map((key) => (
                      <OptionCard
                        key={key}
                        optionKey={key}
                        contentDir={isEnglish ? 'ltr' : 'rtl'}
                        arabicLabels={isGatSprint && !isEnglish}
                        isStruck={struckOptions.has(key)}
                        onToggleStrike={() => toggleStrike(key)}
                        state={selectedOption === key ? 'selected' : 'default'}
                        disabled={isSubmittingAnswer}
                        onClick={() => {
                          selectedOptionRef.current = key;
                          setSelectedOption(key);
                        }}
                      >
                        <MathText
                          text={getOptionText(currentQuestion, key)}
                          arabicNotation={isGatSprint && !isEnglish}
                        />
                      </OptionCard>
                    ))}
                  </div>
                </CardContent>

                <CardFooter>
                  <Button
                    variant="primary"
                    fullWidth
                    disabled={!selectedOption}
                    isLoading={isSubmittingAnswer}
                    startIcon={<Check className="h-4 w-4" />}
                    onClick={() => void handleSubmitAndAdvance()}
                  >
                    {currentIndex < questions.length - 1
                      ? 'تأكيد والانتقال للتالي'
                      : 'إنهاء السبرنت وعرض الإنجاز ⚡'}
                  </Button>
                </CardFooter>
              </Card>
            </div>
          </div>
        ) : null}
      </main>
    </div>
  );
}
