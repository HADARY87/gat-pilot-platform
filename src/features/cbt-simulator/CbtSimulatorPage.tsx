import { useActiveExam } from '../../context/ActiveExamContext';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Flag,
  LayoutGrid,
  Loader2,
  Lock,
  Send,
  ImageOff,
  Clock,
  ShieldAlert,
  Maximize2,
  Minimize2,
  Zap,
  Award,
} from 'lucide-react';
import { examService, practiceService } from '../../services';
import { buildMediaUrl } from '../../lib/media';
import { buildUnifiedStepSections } from '../../lib/stepSections';
import { isEnglishContent } from '../../lib/textDirection';
import {
  extractQuestionAudioUrl,
  extractQuestionListeningScript,
  extractQuestionPassage,
  ReadingPassageCard,
  SmartListeningPlayer,
} from '../../components/quiz/QuestionStimulusPanel';
import type {
  Exam,
  OptionKey,
  PublicQuestion,
  QuizSession,
  Section,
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
} from '../../components/ui';
import { MathText } from '../../components/math/MathText';
import { useAuth } from '../auth';
import { QuestionNavigatorGrid } from './QuestionNavigatorGrid';
import { CbtResultReportView, type CbtGradedItem } from './CbtResultReportView';

const OPTION_KEYS: OptionKey[] = ['A', 'B', 'C', 'D'];

type CbtPresetMode = 'quick' | 'official';

function getCbtPresetConfig(preset: CbtPresetMode, examSlug?: string | null) {
  if (preset === 'quick') {
    return {
      questionCount: 12,
      durationMin: 12,
      labelAr: 'محاكاة سريعة',
      subtitleAr: '12 سؤالاً في 12 دقيقة — مثالية للمراجعة اليومية السريعة.',
    };
  }
  const isStep = examSlug?.toLowerCase() === 'step';
  if (isStep) {
    return {
      questionCount: 100,
      durationMin: 165,
      labelAr: 'محاكاة كاملة رسمية (STEP)',
      subtitleAr: '100 سؤال في 165 دقيقة — مطابقة لزمن اختبار ستيب الرسمي.',
    };
  }
  return {
    questionCount: 120,
    durationMin: 125,
    labelAr: 'محاكاة كاملة رسمية (GAT)',
    subtitleAr: '120 سؤالاً في 125 دقيقة — مطابقة لزمن اختبار القدرات الرسمي.',
  };
}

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

export function CbtSimulatorPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  const { activeExam: contextExam } = useActiveExam();

  // Catalog & setup phase
  const [phase, setPhase] = useState<'setup' | 'running' | 'submitting' | 'finished'>('setup');
  const [exam, setExam] = useState<Exam | null>(null);
  const [sections, setSections] = useState<Section[]>([]);
  const [skillsById, setSkillsById] = useState<Record<UUID, Skill>>({});
  const [selectedPreset, setSelectedPreset] = useState<CbtPresetMode>('quick');
  const [selectedSectionId, setSelectedSectionId] = useState<string>('all');
  const [isZenMode, setIsZenMode] = useState(false);
  const [isLoadingCatalog, setIsLoadingCatalog] = useState(true);
  const [errorState, setErrorState] = useState<{ text: string; isLocked: boolean } | null>(null);

  // Active CBT session state
  const [session, setSession] = useState<QuizSession | null>(null);
  const [questions, setQuestions] = useState<PublicQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answersByQuestionId, setAnswersByQuestionId] = useState<Record<UUID, OptionKey>>({});
  const [flaggedIds, setFlaggedIds] = useState<Set<UUID>>(() => new Set());
  const [struckOptions, setStruckOptions] = useState<Set<OptionKey>>(() => new Set());
  const [timeSpentByQuestionId, setTimeSpentByQuestionId] = useState<Record<UUID, number>>({});
  const [remainingSec, setRemainingSec] = useState(12 * 60);
  const [mediaLoadError, setMediaLoadError] = useState(false);

  // Modals
  const [isNavigatorOpen, setIsNavigatorOpen] = useState(false);
  const [isConfirmSubmitOpen, setIsConfirmSubmitOpen] = useState(false);

  // Graded result state
  const [gradedItems, setGradedItems] = useState<CbtGradedItem[]>([]);
  const [completedSession, setCompletedSession] = useState<QuizSession | null>(null);
  const [wasAutoSubmitted, setWasAutoSubmitted] = useState(false);

  // Guard ref against duplicate auto/manual submissions
  const hasTriggeredSubmitRef = useRef(false);

  // Load exam catalog dynamically (Guardrail 5)
  useEffect(() => {
    let mounted = true;

    async function loadCatalog() {
      setIsLoadingCatalog(true);
      setErrorState(null);
      try {
        let targetExam = contextExam;
        if (!targetExam) {
          const activeExams = await examService.getActiveExams();
          targetExam =
            activeExams.find((e) => e.id === profile?.target_exam_id) ?? activeExams[0] ?? null;
        }
        if (!targetExam) {
          throw new Error('لا يوجد اختبار نشط مفعّل حالياً.');
        }

        const catalog = await examService.getExamCatalog(targetExam.slug);
        if (!mounted) return;

        const skillMap: Record<UUID, Skill> = {};
        for (const sk of catalog.skills) {
          skillMap[sk.id] = sk;
        }

        setExam(catalog.exam);
        setSections(catalog.sections);
        setSkillsById(skillMap);
        setSelectedSectionId('all');
      } catch (err) {
        if (!mounted) return;
        setErrorState({
          text: err instanceof Error ? err.message : 'تعذّر تحميل بيانات الاختبار.',
          isLocked: false,
        });
      } finally {
        if (mounted) setIsLoadingCatalog(false);
      }
    }

    void loadCatalog();
    return () => {
      mounted = false;
    };
  }, [contextExam, profile?.target_exam_id]);

  const startCbtSection = useCallback(async () => {
    if (!exam) return;

    setErrorState(null);
    setIsLoadingCatalog(true);
    hasTriggeredSubmitRef.current = false;

    try {
      const presetConfig = getCbtPresetConfig(selectedPreset, exam.slug);
      let targetSkillIds: UUID[] | null = null;
      if (selectedSectionId !== 'all') {
        if (selectedSectionId.startsWith('step-bucket:')) {
          const bucketKey = selectedSectionId.replace('step-bucket:', '');
          const unified = buildUnifiedStepSections(sections, Object.values(skillsById));
          const matched = unified.find((b) => b.key === bucketKey);
          targetSkillIds = matched ? matched.skillIds : null;
        } else {
          targetSkillIds = Object.values(skillsById)
            .filter((sk) => sk.section_id === selectedSectionId)
            .map((sk) => sk.id);
        }
      }

      const fetchedQuestions = await practiceService.getWeightedCbtQuestions({
        examSlug: exam.slug,
        targetCount: presetConfig.questionCount,
        skillIds: targetSkillIds && targetSkillIds.length > 0 ? targetSkillIds : null,
      });

      if (fetchedQuestions.length === 0) {
        setErrorState({
          text: 'لا توجد أسئلة منشورة كافية لهذا القسم حالياً.',
          isLocked: false,
        });
        return;
      }

      // Proportional anti-hang timer scaling when DB currently holds fewer questions than official count
      const fullDurationSec = presetConfig.durationMin * 60;
      const ratio = Math.min(1, fetchedQuestions.length / presetConfig.questionCount);
      const durationLimitSec = Math.max(60, Math.round(fullDurationSec * ratio));

      const createdSession = await practiceService.createQuizSession({
        examId: exam.id,
        mode: 'cbt_sim',
        totalQuestions: fetchedQuestions.length,
        durationLimitSec,
      });

      setSession(createdSession);
      setQuestions(fetchedQuestions);
      setCurrentIndex(0);
      setAnswersByQuestionId({});
      setFlaggedIds(new Set());
      setStruckOptions(new Set());
      setTimeSpentByQuestionId({});
      setRemainingSec(durationLimitSec);
      setGradedItems([]);
      setCompletedSession(null);
      setWasAutoSubmitted(false);
      setIsZenMode(false);
      setPhase('running');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      const isLocked = msg.toLowerCase().includes('active subscription required');
      setErrorState({
        text: isLocked
          ? 'محاكي اختبار قياس المحوسب (CBT) مخصص للمشتركين. فعّل كود الاشتراك التجريبي من لوحة الطالب لفتحه.'
          : msg || 'تعذّر بدء جلسة المحاكي.',
        isLocked,
      });
    } finally {
      setIsLoadingCatalog(false);
    }
  }, [exam, selectedPreset, selectedSectionId, skillsById]);

  const finalizeAndGradeCbt = useCallback(
    async (autoSubmitted: boolean) => {
      if (hasTriggeredSubmitRef.current || !session) {
        return;
      }
      hasTriggeredSubmitRef.current = true;

      setIsConfirmSubmitOpen(false);
      setIsNavigatorOpen(false);
      setIsZenMode(false);
      setWasAutoSubmitted(autoSubmitted);
      setPhase('submitting');

      try {
        const resultsByQuestionId: Record<UUID, SubmitAnswerResult | null> = {};

        // Submit every answered question to server-side `submit_question_answer` RPC (Guardrail 4)
        for (const q of questions) {
          const selected = answersByQuestionId[q.id] ?? null;
          if (!selected) {
            resultsByQuestionId[q.id] = null;
            continue;
          }

          const spent = Math.min(300, Math.max(1, timeSpentByQuestionId[q.id] ?? 1));
          const isFlagged = flaggedIds.has(q.id);

          const feedback = await practiceService.submitQuestionAnswer({
            sessionId: session.id,
            questionId: q.id,
            selectedOption: selected,
            timeSpentSec: spent,
            flaggedForReview: isFlagged,
          });

          resultsByQuestionId[q.id] = feedback;
        }

        const finalized = await practiceService.completeQuizSession(session.id, questions.length);

        const graded: CbtGradedItem[] = questions.map((q) => ({
          question: q,
          selectedOption: answersByQuestionId[q.id] ?? null,
          flaggedForReview: flaggedIds.has(q.id),
          timeSpentSec: timeSpentByQuestionId[q.id] ?? 0,
          result: resultsByQuestionId[q.id] ?? null,
        }));

        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ['student-analytics-overview'] }),
          queryClient.invalidateQueries({ queryKey: ['student-mistakes'] }),
        ]);

        setCompletedSession(finalized);
        setGradedItems(graded);
        setPhase('finished');
      } catch (err) {
        hasTriggeredSubmitRef.current = false;
        setPhase('running');
        setErrorState({
          text:
            err instanceof Error
              ? err.message
              : 'حدث خطأ أثناء تسليم القسم وتصحيحه؛ يرجى المحاولة مرة أخرى.',
          isLocked: false,
        });
      }
    },
    [answersByQuestionId, flaggedIds, queryClient, questions, session, timeSpentByQuestionId]
  );

  const currentQuestion = questions[currentIndex] ?? null;

  // Section countdown timer + per-question active time tracking
  useEffect(() => {
    if (phase !== 'running' || !currentQuestion) {
      return;
    }

    const activeQId = currentQuestion.id;
    const intervalId = window.setInterval(() => {
      setRemainingSec((prev) => Math.max(0, prev - 1));
      setTimeSpentByQuestionId((prev) => ({
        ...prev,
        [activeQId]: Math.min(300, (prev[activeQId] ?? 0) + 1),
      }));
    }, 1000);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [phase, currentQuestion]);

  // Auto-submit when countdown hits 0
  useEffect(() => {
    if (phase === 'running' && remainingSec === 0 && !hasTriggeredSubmitRef.current) {
      void finalizeAndGradeCbt(true);
    }
  }, [phase, remainingSec, finalizeAndGradeCbt]);

  useEffect(() => {
    setMediaLoadError(false);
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

  // Sync Zen Exam Mode attribute to hide global mobile bottom nav cleanly
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (phase === 'running' && isZenMode) {
      document.documentElement.dataset.zen = 'true';
    } else {
      delete document.documentElement.dataset.zen;
    }
    return () => {
      delete document.documentElement.dataset.zen;
    };
  }, [phase, isZenMode]);

  const isEnglishQuestion = isEnglishContent(currentQuestion?.stem_ar, exam?.slug);
  const currentPassage = extractQuestionPassage(currentQuestion);
  const currentAudioUrl = extractQuestionAudioUrl(currentQuestion);
  const currentListeningScript = extractQuestionListeningScript(currentQuestion);
  const quickPreset = getCbtPresetConfig('quick', exam?.slug);
  const officialPreset = getCbtPresetConfig('official', exam?.slug);
  const activePresetConfig = selectedPreset === 'quick' ? quickPreset : officialPreset;

  const mediaUrl = useMemo(() => {
    if (!currentQuestion?.media_rel_path) return null;
    try {
      return buildMediaUrl(currentQuestion.media_rel_path);
    } catch {
      return null;
    }
  }, [currentQuestion?.media_rel_path]);

  function toggleFlag(questionId: UUID) {
    setFlaggedIds((prev) => {
      const next = new Set(prev);
      if (next.has(questionId)) {
        next.delete(questionId);
      } else {
        next.add(questionId);
      }
      return next;
    });
  }

  const answeredCount = Object.keys(answersByQuestionId).length;
  const unansweredCount = Math.max(0, questions.length - answeredCount);
  const flaggedCount = flaggedIds.size;

  return (
    <div className="min-h-dvh bg-slate-50 text-slate-900">
      {/* Sticky CBT Header (hidden in Zen Exam Mode) */}
      {phase === 'running' && isZenMode ? (
        <div className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 ps-4 pe-4 py-2.5 sm:ps-6 sm:pe-6">
            <TimerBadge seconds={remainingSec} mode="countdown" label="المتبقي" />
            <Button
              variant="outline"
              size="sm"
              startIcon={<Minimize2 className="h-4 w-4" />}
              onClick={() => setIsZenMode(false)}
            >
              إنهاء وضع التركيز
            </Button>
          </div>
        </div>
      ) : (
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 ps-4 pe-4 py-3 sm:ps-6 sm:pe-6">
            <div className="flex items-center gap-2.5">
              {phase !== 'running' ? (
                <Button
                  variant="ghost"
                  size="sm"
                  startIcon={<ArrowRight className="h-4 w-4" />}
                  onClick={() => navigate('/dashboard')}
                >
                  لوحة الطالب
                </Button>
              ) : (
                <Badge variant="primary" size="md">
                  محاكي قياس CBT
                </Badge>
              )}
            </div>

            {phase === 'running' ? (
              <div className="flex flex-wrap items-center gap-2">
                <TimerBadge seconds={remainingSec} mode="countdown" label="المتبقي" />

                <Button
                  variant="outline"
                  size="sm"
                  startIcon={<Maximize2 className="h-4 w-4" />}
                  onClick={() => setIsZenMode(true)}
                >
                  <span className="hidden sm:inline">وضع التركيز (Zen)</span>
                  <span className="sm:hidden">تركيز</span>
                </Button>

                <Button
                  variant="outline"
                  size="sm"
                  className="lg:hidden"
                  startIcon={<LayoutGrid className="h-4 w-4" />}
                  onClick={() => setIsNavigatorOpen(true)}
                >
                  {currentIndex + 1}/{questions.length}
                </Button>

                <Button
                  variant="danger"
                  size="sm"
                  startIcon={<Send className="h-4 w-4" />}
                  onClick={() => setIsConfirmSubmitOpen(true)}
                >
                  تسليم
                </Button>
              </div>
            ) : null}
          </div>
        </header>
      )}

      <main className="mx-auto max-w-6xl ps-4 pe-4 py-6 sm:ps-6 sm:pe-6 sm:py-8">
        {/* Phase 1: Setup / Section Selection */}
        {phase === 'setup' ? (
          <div className="mx-auto max-w-xl">
            <Card padding="lg">
              <CardHeader>
                <div className="space-y-1">
                  <Badge variant="primary" size="md">
                    بيئة محاكاة قياس الحقيقية
                  </Badge>
                  <h1 className="pt-1 text-xl font-bold text-slate-900 sm:text-2xl">
                    محاكي اختبار قياس المحوسب (CBT)
                  </h1>
                  <p className="text-xs leading-relaxed text-slate-600 sm:text-sm">
                    لا تظهر الإجابات أو الشروح أثناء الاختبار. يمكنك التنقل بحرية بين الأسئلة
                    وتمييز ما تريد مراجعته قبل انتهاء المؤقت التنازلي.
                  </p>
                </div>
              </CardHeader>

              <CardContent className="space-y-5">
                {errorState ? (
                  <div
                    role="alert"
                    className={[
                      'flex items-start gap-2.5 rounded-xl border ps-4 pe-4 py-3 text-xs font-medium sm:text-sm',
                      errorState.isLocked
                        ? 'border-amber-200 bg-amber-50 text-amber-950'
                        : 'border-rose-200 bg-rose-50 text-rose-900',
                    ].join(' ')}
                  >
                    {errorState.isLocked ? (
                      <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                    ) : (
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                    )}
                    <span>{errorState.text}</span>
                  </div>
                ) : null}

                {/* 3 Clear Exam Modes: 3-Min Sprint | Quick 12q Sim | Official Full Sim */}
                <div className="space-y-2.5">
                  <p className="text-sm font-bold text-slate-800">اختر نمط الاختبار:</p>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <button
                      type="button"
                      onClick={() => navigate('/practice/sprint')}
                      className="flex min-h-[96px] flex-col items-start justify-between rounded-xl border border-amber-200 bg-gradient-to-b from-amber-50/70 to-white ps-4 pe-4 py-3.5 text-start transition-all hover:border-amber-300 hover:shadow-xs"
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-900">
                          <Zap className="h-4 w-4 text-amber-500" aria-hidden="true" />
                          سبرنت الـ 3 دقائق ⚡
                        </span>
                        <Badge variant="warning">3د</Badge>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                        5 أسئلة سريعة لتنشيط التركيز وسرعة البديهة فوراً.
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSelectedPreset('quick')}
                      className={[
                        'flex min-h-[96px] flex-col items-start justify-between rounded-xl border ps-4 pe-4 py-3.5 text-start transition-all',
                        selectedPreset === 'quick'
                          ? 'border-[var(--brand-primary)] bg-[var(--brand-soft)] ring-1 ring-[var(--brand-primary)]'
                          : 'border-slate-200 bg-white hover:border-slate-300',
                      ].join(' ')}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-900">
                          <Clock className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
                          {quickPreset.labelAr}
                        </span>
                        <Badge variant="primary">12د</Badge>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                        {quickPreset.subtitleAr}
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSelectedPreset('official')}
                      className={[
                        'flex min-h-[96px] flex-col items-start justify-between rounded-xl border ps-4 pe-4 py-3.5 text-start transition-all',
                        selectedPreset === 'official'
                          ? 'border-[var(--brand-primary)] bg-[var(--brand-soft)] ring-1 ring-[var(--brand-primary)]'
                          : 'border-slate-200 bg-white hover:border-slate-300',
                      ].join(' ')}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-900">
                          <Award className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
                          {officialPreset.labelAr}
                        </span>
                        <Badge variant="info">{officialPreset.durationMin}د</Badge>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                        {officialPreset.subtitleAr}
                      </p>
                    </button>
                  </div>
                </div>

                {/* Section Picker */}
                <div className="space-y-2.5">
                  <p className="text-sm font-bold text-slate-800">اختر قسم المحاكاة:</p>
                  {(exam?.slug ?? '').toLowerCase() === 'step' ? (
                    <div className="space-y-2.5">
                      <button
                        type="button"
                        onClick={() => setSelectedSectionId('all')}
                        className={[
                          'min-h-[48px] w-full rounded-xl border ps-4 pe-4 py-2.5 text-sm font-bold transition-all',
                          selectedSectionId === 'all'
                            ? 'border-[var(--brand-primary)] bg-[var(--brand-soft)] text-slate-950 ring-1 ring-[var(--brand-primary)]'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300',
                        ].join(' ')}
                      >
                        اختبار STEP شامل وموزون (40% قراءة • 30% قواعد • 20% استماع • 10% تحليل كتابي)
                      </button>

                      <div className="grid gap-2.5 sm:grid-cols-2">
                        {buildUnifiedStepSections(sections, Object.values(skillsById)).map(
                          (bucket) => {
                            const bucketId = `step-bucket:${bucket.key}`;
                            const isSelected = selectedSectionId === bucketId;
                            return (
                              <button
                                key={bucket.key}
                                type="button"
                                onClick={() => setSelectedSectionId(bucketId)}
                                className={[
                                  'flex min-h-[68px] flex-col items-start justify-between gap-1 rounded-xl border ps-3.5 pe-3.5 py-3 text-start transition-all',
                                  isSelected
                                    ? 'border-[var(--brand-primary)] bg-[var(--brand-soft)] text-slate-950 ring-1 ring-[var(--brand-primary)]'
                                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300',
                                ].join(' ')}
                              >
                                <div className="flex w-full items-center justify-between gap-2">
                                  <span className="text-xs font-extrabold text-slate-900 sm:text-sm">
                                    {bucket.titleAr}
                                  </span>
                                  <Badge variant="primary" size="sm">
                                    {bucket.weightPct}%
                                  </Badge>
                                </div>
                                <span className="text-[11px] text-slate-500">
                                  {bucket.subtitleAr}
                                </span>
                              </button>
                            );
                          }
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="grid gap-2.5 sm:grid-cols-3">
                      <button
                        type="button"
                        onClick={() => setSelectedSectionId('all')}
                        className={[
                          'min-h-[52px] rounded-xl border ps-3.5 pe-3.5 py-2.5 text-sm font-bold transition-all',
                          selectedSectionId === 'all'
                            ? 'border-[var(--brand-primary)] bg-[var(--brand-soft)] text-slate-950 ring-1 ring-[var(--brand-primary)]'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300',
                        ].join(' ')}
                      >
                        قسم شامل (جميع الأقسام)
                      </button>

                      {sections.map((sec) => (
                        <button
                          key={sec.id}
                          type="button"
                          onClick={() => setSelectedSectionId(sec.id)}
                          className={[
                            'min-h-[52px] rounded-xl border ps-3.5 pe-3.5 py-2.5 text-sm font-bold transition-all',
                            selectedSectionId === sec.id
                              ? 'border-[var(--brand-primary)] bg-[var(--brand-soft)] text-slate-950 ring-1 ring-[var(--brand-primary)]'
                              : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300',
                          ].join(' ')}
                        >
                          {sec.title_ar}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Rules Summary */}
                <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 ps-4 pe-4 py-3.5 text-xs text-slate-700 sm:text-sm">
                  <div className="flex items-center gap-2 font-semibold text-slate-900">
                    <Clock className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
                    <span>تفاصيل المحاكاة المختارة ({activePresetConfig.labelAr}):</span>
                  </div>
                  <ul className="list-disc space-y-1 ps-5 text-xs text-slate-600">
                    <li>
                      حتى {activePresetConfig.questionCount} سؤالاً موزونة الصعوبة (25% سهل، 50% متوسط،
                      25% صعب) مع ضبط تلقائي للمؤقت حسب المتاح.
                    </li>
                    <li>التسليم التلقائي فور وصول المؤقت إلى الصفر.</li>
                    <li>يدعم وضع التركيز (Zen) لإخفاء جميع المشتتات أثناء الحل.</li>
                  </ul>
                </div>
              </CardContent>

              <CardFooter className="flex-col items-stretch gap-2.5 sm:flex-row sm:justify-between">
                <Button
                  variant="primary"
                  size="md"
                  fullWidth
                  isLoading={isLoadingCatalog}
                  disabled={!exam}
                  onClick={() => void startCbtSection()}
                >
                  ابدأ المحاكاة الآن
                </Button>
                {errorState?.isLocked ? (
                  <Button variant="outline" fullWidth onClick={() => navigate('/dashboard')}>
                    العودة لتفعيل الكود
                  </Button>
                ) : null}
              </CardFooter>
            </Card>
          </div>
        ) : null}

        {/* Phase 2: Running CBT Exam */}
        {phase === 'running' && currentQuestion ? (
          <div
            className={
              isZenMode
                ? currentPassage
                  ? 'mx-auto grid max-w-5xl gap-6 lg:grid-cols-2 lg:items-start'
                  : 'mx-auto max-w-3xl'
                : 'grid gap-6 lg:grid-cols-[1fr_320px] lg:items-start'
            }
          >
            {/* Desktop Sticky Passage in Zen Mode */}
            {isZenMode && currentPassage ? (
              <ReadingPassageCard
                passage={currentPassage}
                examSlug={exam?.slug}
                variant="desktop-sticky"
              />
            ) : null}

            {/* Active Question Column (splits into 2 cols on desktop when passage exists outside Zen) */}
            <div
              className={
                !isZenMode && currentPassage
                  ? 'grid gap-5 lg:grid-cols-2 lg:items-start'
                  : 'space-y-4'
              }
            >
              {!isZenMode && currentPassage ? (
                <ReadingPassageCard
                  passage={currentPassage}
                  examSlug={exam?.slug}
                  variant="desktop-sticky"
                />
              ) : null}

              <div className="space-y-4">
                {errorState ? (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 ps-4 pe-4 py-3 text-xs font-medium text-rose-800 sm:text-sm"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                    <span>{errorState.text}</span>
                  </div>
                ) : null}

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
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="neutral" size="md">
                      السؤال {currentIndex + 1} من {questions.length}
                    </Badge>
                    <Badge variant="primary">
                      {skillsById[currentQuestion.skill_id]?.title_ar ??
                        ((exam?.slug ?? '').toLowerCase() === 'step' ? 'مهارة STEP' : 'مهارة قدرات')}
                    </Badge>
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleFlag(currentQuestion.id)}
                    aria-pressed={flaggedIds.has(currentQuestion.id)}
                    className={[
                      'inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors',
                      flaggedIds.has(currentQuestion.id)
                        ? 'border-amber-400 bg-amber-100 text-amber-950'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-amber-300 hover:bg-amber-50/50',
                    ].join(' ')}
                  >
                    <Flag
                      className={`h-4 w-4 ${flaggedIds.has(currentQuestion.id) ? 'fill-amber-500 text-amber-700' : ''}`}
                      aria-hidden="true"
                    />
                    <span>
                      {flaggedIds.has(currentQuestion.id) ? 'مميّز للمراجعة' : 'تمييز للمراجعة'}
                    </span>
                  </button>
                </CardHeader>

                <CardContent className="space-y-5">
                  <div
                    dir={isEnglishQuestion ? 'ltr' : 'rtl'}
                    className={
                      isEnglishQuestion ? 'font-en text-left leading-relaxed' : 'text-start'
                    }
                  >
                    <MathText
                      as="div"
                      className="text-base font-semibold leading-loose text-slate-900 sm:text-lg"
                      text={currentQuestion.stem_ar}
                    />
                  </div>

                  {mediaUrl ? (
                    <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-3 text-center">
                      {mediaLoadError ? (
                        <div className="flex flex-col items-center justify-center gap-1 py-6 text-xs text-slate-500">
                          <ImageOff className="h-6 w-6 text-slate-400" />
                          <span>تعذّر تحميل الشكل المرفق</span>
                        </div>
                      ) : (
                        <img
                          src={mediaUrl}
                          alt="شكل توضيحي للسؤال"
                          onError={() => setMediaLoadError(true)}
                          className="mx-auto max-h-64 w-auto rounded-lg object-contain"
                        />
                      )}
                    </div>
                  ) : null}

                  <div className="space-y-2.5" role="radiogroup" aria-label="خيارات الإجابة">
                    {OPTION_KEYS.map((key) => {
                      const isSelected = answersByQuestionId[currentQuestion.id] === key;
                      return (
                        <OptionCard
                          key={key}
                          optionKey={key}
                          contentDir={isEnglishQuestion ? 'ltr' : 'rtl'}
                          isStruck={struckOptions.has(key)}
                          onToggleStrike={() => toggleStrikeOption(key)}
                          state={isSelected ? 'selected' : 'default'}
                          onClick={() =>
                            setAnswersByQuestionId((prev) => ({
                              ...prev,
                              [currentQuestion.id]: key,
                            }))
                          }
                        >
                          <MathText text={getOptionText(currentQuestion, key)} />
                        </OptionCard>
                      );
                    })}
                  </div>
                </CardContent>

                <CardFooter className="justify-between">
                  <Button
                    variant="outline"
                    size="md"
                    disabled={currentIndex === 0}
                    startIcon={<ChevronRight className="h-4 w-4" />}
                    onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                  >
                    السابق
                  </Button>

                  {currentIndex < questions.length - 1 ? (
                    <Button
                      variant="primary"
                      size="md"
                      endIcon={<ChevronLeft className="h-4 w-4" />}
                      onClick={() => setCurrentIndex((i) => Math.min(questions.length - 1, i + 1))}
                    >
                      التالي
                    </Button>
                  ) : (
                    <Button
                      variant="primary"
                      size="md"
                      startIcon={<Send className="h-4 w-4" />}
                      onClick={() => setIsConfirmSubmitOpen(true)}
                    >
                      إنهاء القسم والتسليم
                    </Button>
                  )}
                </CardFooter>
              </Card>
              </div>
            </div>

            {/* Desktop Persistent Question Navigator Sidebar (hidden in Zen Mode) */}
            {!isZenMode ? (
              <aside className="hidden lg:block">
                <Card padding="md" className="sticky top-20">
                  <CardHeader>
                    <h2 className="text-sm font-bold text-slate-900">خريطة التنقل بين الأسئلة</h2>
                  </CardHeader>
                  <CardContent>
                    <QuestionNavigatorGrid
                      questions={questions}
                      currentIndex={currentIndex}
                      answersByQuestionId={answersByQuestionId}
                      flaggedIds={flaggedIds}
                      onSelectIndex={(idx) => setCurrentIndex(idx)}
                    />
                  </CardContent>
                  <CardFooter>
                    <Button
                      variant="danger"
                      fullWidth
                      startIcon={<Send className="h-4 w-4" />}
                      onClick={() => setIsConfirmSubmitOpen(true)}
                    >
                      إنهاء القسم والتسليم
                    </Button>
                  </CardFooter>
                </Card>
              </aside>
            ) : null}
          </div>
        ) : null}

        {/* Phase 3: Grading in Progress */}
        {phase === 'submitting' ? (
          <Card padding="lg" className="mx-auto max-w-md py-14 text-center space-y-3">
            <Loader2 className="mx-auto h-9 w-9 animate-spin text-teal-700" aria-hidden="true" />
            <h2 className="text-base font-bold text-slate-900">جارٍ تصحيح إجاباتك على الخادم...</h2>
            <p className="text-xs text-slate-600">
              يتم الآن التحقق من جميع الإجابات وحساب التقدير التدريبي وتحديث دفتر الأخطاء.
            </p>
          </Card>
        ) : null}

        {/* Phase 4: Final Report & Question Review */}
        {phase === 'finished' ? (
          <CbtResultReportView
            session={completedSession}
            items={gradedItems}
            skillsById={skillsById}
            examSlug={exam?.slug ?? contextExam?.slug ?? null}
            wasAutoSubmitted={wasAutoSubmitted}
            onBackToDashboard={() => navigate('/dashboard')}
            onRestartCbt={() => setPhase('setup')}
          />
        ) : null}
      </main>

      {/* Mobile Navigator Modal Drawer */}
      <Modal
        isOpen={isNavigatorOpen}
        onClose={() => setIsNavigatorOpen(false)}
        title="خريطة التنقل بين الأسئلة"
        description="اضغط على أي رقم للانتقال المباشر إليه"
      >
        <QuestionNavigatorGrid
          questions={questions}
          currentIndex={currentIndex}
          answersByQuestionId={answersByQuestionId}
          flaggedIds={flaggedIds}
          onSelectIndex={(idx) => {
            setCurrentIndex(idx);
            setIsNavigatorOpen(false);
          }}
        />
      </Modal>

      {/* Final Submission Confirmation Modal */}
      <Modal
        isOpen={isConfirmSubmitOpen}
        onClose={() => setIsConfirmSubmitOpen(false)}
        title="تأكيد إنهاء القسم والتسليم"
        description="بعد التسليم سيتم تصحيح جميع الأسئلة وعرض التقرير النهائي ولا يمكنك تعديل إجاباتك."
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setIsConfirmSubmitOpen(false)}>
              العودة للمراجعة
            </Button>
            <Button
              variant="primary"
              startIcon={<Send className="h-4 w-4" />}
              onClick={() => void finalizeAndGradeCbt(false)}
            >
              تأكيد التسليم الآن
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-2.5 text-center">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 py-2.5">
              <p className="text-xs text-emerald-800">مُجاب</p>
              <p className="text-lg font-bold text-emerald-950">{answeredCount}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 py-2.5">
              <p className="text-xs text-slate-600">غير مُجاب</p>
              <p className="text-lg font-bold text-slate-900">{unansweredCount}</p>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50 py-2.5">
              <p className="text-xs text-amber-800">مميّز</p>
              <p className="text-lg font-bold text-amber-950">{flaggedCount}</p>
            </div>
          </div>

          {unansweredCount > 0 || flaggedCount > 0 ? (
            <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/70 ps-3.5 pe-3.5 py-2.5 text-xs text-amber-950">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
              <span>
                {unansweredCount > 0
                  ? `لديك ${unansweredCount} سؤال غير مجاب عنه.`
                  : ''}{' '}
                {flaggedCount > 0
                  ? `ولديك ${flaggedCount} سؤال مميز للمراجعة.`
                  : ''}
              </span>
            </div>
          ) : null}
        </div>
      </Modal>
    </div>
  );
}


