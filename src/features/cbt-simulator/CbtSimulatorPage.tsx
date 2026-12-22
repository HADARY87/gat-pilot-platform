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
  RotateCcw,
  Send,
  Clock,
  ShieldAlert,
  Maximize2,
  Minimize2,
  Zap,
  Award,
} from 'lucide-react';
import { examService, practiceService } from '../../services';
import { buildMediaUrl } from '../../lib/media';
import { PracticeRpcError, translateDbErrorToArabic } from '../../lib/dbErrors';
import { applyPageSeo } from '../../lib/pageSeo';
import {
  normalizeOptionText,
  resolveExamDisplayNameAr,
  resolveTrackBadgeLabel,
} from '../../utils/textSanitizer';
import { deduplicateQuestionsByStem } from '../../lib/questionWeighting';
import { ResilientMediaImage } from '../../components/quiz/ResilientMediaImage';
import { buildUnifiedStepSections } from '../../lib/stepSections';
import { StepSectionCardsGrid } from '../../components/quiz/StepSectionCardsGrid';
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
import { MathText, isNumericOrMathOption } from '../../components/math/MathText';
import { BiDiSafeText } from '../../components/math/BiDiSafeText';
import { useAuth } from '../auth';
import { QuestionNavigatorGrid } from './QuestionNavigatorGrid';
import { CbtResultReportView, type CbtGradedItem } from './CbtResultReportView';

const OPTION_KEYS: OptionKey[] = ['A', 'B', 'C', 'D'];
const CBT_STORAGE_PREFIX = 'alsafwa_cbt_active_session_v1:';
const GAT_OFFICIAL_SECTION_COUNT = 5;

interface SavedCbtSnapshot {
  examSlug: string;
  selectedPreset: CbtPresetMode;
  selectedSectionId?: string;
  session: QuizSession;
  questions: PublicQuestion[];
  currentIndex: number;
  answersByQuestionId: Record<UUID, OptionKey>;
  flaggedIds: UUID[];
  timeSpentByQuestionId: Record<UUID, number>;
  startedAtMs?: number;
  durationLimitSec?: number;
  endsAtMs?: number;
  remainingSec: number;
  savedAt: string;
}

function computeRemainingFromReference(
  startedAtMs: number,
  durationLimitSec: number,
  nowMs: number = Date.now()
): number {
  const elapsedSec = Math.max(0, Math.floor((nowMs - startedAtMs) / 1000));
  return Math.max(0, durationLimitSec - elapsedSec);
}

function getCbtStorageKey(
  examSlug: string,
  preset: CbtPresetMode,
  userId?: string | null
): string {
  return `${CBT_STORAGE_PREFIX}${userId || 'anon'}:${examSlug.toLowerCase()}:${preset}`;
}

function getLegacyCbtStorageKey(examSlug: string, userId?: string | null): string {
  return `${CBT_STORAGE_PREFIX}${userId || 'anon'}:${examSlug.toLowerCase()}`;
}

function hydrateSnapshotRemaining(parsed: SavedCbtSnapshot): SavedCbtSnapshot | null {
  if (!parsed?.session?.id || !Array.isArray(parsed.questions) || parsed.questions.length === 0) {
    return null;
  }
  const nowMs = Date.now();
  let remainingSec = parsed.remainingSec;
  let startedAtMs = parsed.startedAtMs;
  let durationLimitSec = parsed.durationLimitSec;

  if (typeof startedAtMs === 'number' && typeof durationLimitSec === 'number' && durationLimitSec > 0) {
    remainingSec = computeRemainingFromReference(startedAtMs, durationLimitSec, nowMs);
  } else if (typeof parsed.endsAtMs === 'number') {
    remainingSec = Math.max(0, Math.ceil((parsed.endsAtMs - nowMs) / 1000));
    durationLimitSec = parsed.session.duration_limit_sec ?? Math.max(remainingSec, 60);
    startedAtMs = parsed.endsAtMs - durationLimitSec * 1000;
  } else if (parsed.savedAt) {
    const savedAtMs = Date.parse(parsed.savedAt);
    if (!Number.isNaN(savedAtMs)) {
      const elapsedSinceSave = Math.max(0, Math.floor((nowMs - savedAtMs) / 1000));
      remainingSec = Math.max(0, parsed.remainingSec - elapsedSinceSave);
      durationLimitSec = parsed.session.duration_limit_sec ?? Math.max(parsed.remainingSec, 60);
      startedAtMs = nowMs - Math.max(0, durationLimitSec - remainingSec) * 1000;
    }
  }

  if (remainingSec <= 0) return null;
  return {
    ...parsed,
    startedAtMs,
    durationLimitSec,
    endsAtMs:
      typeof startedAtMs === 'number' && typeof durationLimitSec === 'number'
        ? startedAtMs + durationLimitSec * 1000
        : parsed.endsAtMs,
    remainingSec,
  };
}

function readSavedCbtSnapshot(
  examSlug: string,
  preset: CbtPresetMode,
  userId?: string | null
): SavedCbtSnapshot | null {
  if (typeof window === 'undefined' || !examSlug) return null;
  try {
    const raw = window.localStorage.getItem(getCbtStorageKey(examSlug, preset, userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedCbtSnapshot;
    if (parsed.selectedPreset !== preset) return null;
    return hydrateSnapshotRemaining(parsed);
  } catch {
    return null;
  }
}

function writeSavedCbtSnapshot(snapshot: SavedCbtSnapshot, userId?: string | null): void {
  if (typeof window === 'undefined' || !snapshot.examSlug) return;
  try {
    window.localStorage.setItem(
      getCbtStorageKey(snapshot.examSlug, snapshot.selectedPreset, userId),
      JSON.stringify(snapshot)
    );
  } catch {
    // Ignore quota errors
  }
}

function clearSavedCbtSnapshot(
  examSlug?: string | null,
  userId?: string | null,
  preset?: CbtPresetMode
): void {
  if (typeof window === 'undefined' || !examSlug) return;
  try {
    if (preset) {
      window.localStorage.removeItem(getCbtStorageKey(examSlug, preset, userId));
    } else {
      window.localStorage.removeItem(getCbtStorageKey(examSlug, 'quick', userId));
      window.localStorage.removeItem(getCbtStorageKey(examSlug, 'official', userId));
    }
    window.localStorage.removeItem(getLegacyCbtStorageKey(examSlug, userId));
  } catch {
    // Ignore storage errors
  }
}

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
    subtitleAr: '120 سؤالاً موزعة على 5 أقسام في 125 دقيقة — مطابقة لاختبار القدرات الرسمي.',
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
  const { user, profile } = useAuth();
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
  const [timeSpentByQuestionId, setTimeSpentByQuestionId] = useState<Record<UUID, number>>({});
  const [remainingSec, setRemainingSec] = useState(12 * 60);

  // Modals
  const [isNavigatorOpen, setIsNavigatorOpen] = useState(false);
  const [isConfirmSubmitOpen, setIsConfirmSubmitOpen] = useState(false);

  // Graded result state
  const [gradedItems, setGradedItems] = useState<CbtGradedItem[]>([]);
  const [completedSession, setCompletedSession] = useState<QuizSession | null>(null);
  const [wasAutoSubmitted, setWasAutoSubmitted] = useState(false);
  const [savedSnapshot, setSavedSnapshot] = useState<SavedCbtSnapshot | null>(null);
  const [wasResumedFromReload, setWasResumedFromReload] = useState(false);

  // Guard ref against duplicate auto/manual submissions
  const hasTriggeredSubmitRef = useRef(false);
  // Synchronous refs to guarantee fast clicks & wall-clock reference-timestamp accuracy across tab switches
  const answersRef = useRef<Record<UUID, OptionKey>>({});
  const timeSpentRef = useRef<Record<UUID, number>>({});
  const sessionStartedAtMsRef = useRef<number | null>(null);
  const durationLimitSecRef = useRef<number | null>(null);
  const endsAtMsRef = useRef<number | null>(null);
  const questionEnteredAtMsRef = useRef<number | null>(null);
  const questionStartMsMapRef = useRef<Map<UUID, number>>(new Map());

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

        const restored =
          readSavedCbtSnapshot(catalog.exam.slug, 'official', user?.id) ??
          readSavedCbtSnapshot(catalog.exam.slug, 'quick', user?.id);
        setSavedSnapshot(restored);
        if (restored) {
          const refDuration =
            restored.durationLimitSec ??
            restored.session.duration_limit_sec ??
            Math.max(restored.remainingSec, 60);
          const refStart =
            restored.startedAtMs ??
            Date.now() - Math.max(0, refDuration - restored.remainingSec) * 1000;
          const liveRemaining = computeRemainingFromReference(refStart, refDuration);

          if (liveRemaining > 0) {
            hasTriggeredSubmitRef.current = false;
            answersRef.current = { ...restored.answersByQuestionId };
            timeSpentRef.current = { ...restored.timeSpentByQuestionId };
            sessionStartedAtMsRef.current = refStart;
            durationLimitSecRef.current = refDuration;
            endsAtMsRef.current = refStart + refDuration * 1000;
            questionEnteredAtMsRef.current = Date.now();
            setSelectedPreset(restored.selectedPreset);
            setSelectedSectionId(restored.selectedSectionId ?? 'all');
            setSession(restored.session);
            setQuestions(restored.questions);
            setCurrentIndex(
              Math.max(0, Math.min(restored.questions.length - 1, restored.currentIndex))
            );
            setAnswersByQuestionId(restored.answersByQuestionId);
            setFlaggedIds(new Set(restored.flaggedIds));
            setTimeSpentByQuestionId(restored.timeSpentByQuestionId);
            setRemainingSec(liveRemaining);
            setWasResumedFromReload(true);
            setPhase('running');
          } else {
            clearSavedCbtSnapshot(catalog.exam.slug, user?.id, restored.selectedPreset);
            setSavedSnapshot(null);
          }
        }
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

  const startCbtSection = useCallback(
    async (overrideSelectionId?: string, overridePreset?: CbtPresetMode) => {
      if (!exam) return;
      const effectivePreset = overridePreset ?? selectedPreset;
      // Official full GAT simulation always covers all official sections unless a specific section is explicitly passed
      const effectiveSectionId =
        overrideSelectionId ??
        (effectivePreset === 'official' && exam.slug.toLowerCase() === 'gat'
          ? 'all'
          : selectedSectionId);

      setErrorState(null);
      setIsLoadingCatalog(true);
      hasTriggeredSubmitRef.current = false;

      // Isolate & clear all previous Quick/Official snapshots and stale state immediately
      clearSavedCbtSnapshot(exam.slug, user?.id);
      setSavedSnapshot(null);
      setWasResumedFromReload(false);
      setSelectedPreset(effectivePreset);
      setSelectedSectionId(effectiveSectionId);
      setSession(null);
      setQuestions([]);
      setCurrentIndex(0);
      setAnswersByQuestionId({});
      setFlaggedIds(new Set());
      setTimeSpentByQuestionId({});
      answersRef.current = {};
      timeSpentRef.current = {};
      sessionStartedAtMsRef.current = null;
      durationLimitSecRef.current = null;
      endsAtMsRef.current = null;
      questionEnteredAtMsRef.current = null;
      questionStartMsMapRef.current.clear();

      try {
        const presetConfig = getCbtPresetConfig(effectivePreset, exam.slug);
        let targetSkillIds: UUID[] | null = null;
        if (effectiveSectionId !== 'all') {
          if (effectiveSectionId.startsWith('step-bucket:')) {
            const bucketKey = effectiveSectionId.replace('step-bucket:', '');
            const unified = buildUnifiedStepSections(sections, Object.values(skillsById));
            const matched = unified.find((b) => b.key === bucketKey);
            targetSkillIds = matched ? matched.skillIds : null;
          } else if (effectiveSectionId.startsWith('step-sub:')) {
            const subKey = effectiveSectionId.replace('step-sub:', '');
            const unified = buildUnifiedStepSections(sections, Object.values(skillsById));
            const compBucket = unified.find((b) => b.key === 'compositional');
            const matchedSub = compBucket?.subSkills.find((s) => s.key === subKey);
            targetSkillIds = matchedSub ? matchedSub.skillIds : compBucket?.skillIds ?? null;
          } else {
            targetSkillIds = Object.values(skillsById)
              .filter((sk) => sk.section_id === effectiveSectionId)
              .map((sk) => sk.id);
          }
        }

        const rawFetchedQuestions = await practiceService.getWeightedCbtQuestions({
          examSlug: exam.slug,
          targetCount: presetConfig.questionCount,
          skillIds: targetSkillIds && targetSkillIds.length > 0 ? targetSkillIds : null,
        });

        const fetchedQuestions = deduplicateQuestionsByStem(
          rawFetchedQuestions,
          presetConfig.questionCount
        );

        if (fetchedQuestions.length === 0) {
          setErrorState({
            text: 'لا توجد أسئلة منشورة كافية لهذا القسم حالياً.',
            isLocked: false,
          });
          return;
        }

        // Proportional anti-hang timer scaling only when DB holds fewer questions than official count
        const fullDurationSec = presetConfig.durationMin * 60;
        const ratio = Math.min(1, fetchedQuestions.length / presetConfig.questionCount);
        const durationLimitSec =
          fetchedQuestions.length >= presetConfig.questionCount
            ? fullDurationSec
            : Math.max(60, Math.round(fullDurationSec * ratio));

        const createdSession = await practiceService.createQuizSession({
          examId: exam.id,
          mode: 'cbt_sim',
          totalQuestions: fetchedQuestions.length,
          durationLimitSec,
        });

        const startedAtMs = Date.now();
        sessionStartedAtMsRef.current = startedAtMs;
        durationLimitSecRef.current = durationLimitSec;
        endsAtMsRef.current = startedAtMs + durationLimitSec * 1000;
        questionEnteredAtMsRef.current = startedAtMs;
        if (fetchedQuestions[0]) {
          questionStartMsMapRef.current.set(fetchedQuestions[0].id, startedAtMs);
        }
        setSession(createdSession);
        setQuestions(fetchedQuestions);
        setCurrentIndex(0);
        setAnswersByQuestionId({});
        setFlaggedIds(new Set());
        setTimeSpentByQuestionId({});
        setRemainingSec(durationLimitSec);
        setGradedItems([]);
        setCompletedSession(null);
        setWasAutoSubmitted(false);
        setIsZenMode(false);
        setPhase('running');
      } catch (err) {
        if (err instanceof PracticeRpcError && err.kind === 'auth') {
          navigate('/login');
          return;
        }
        const isLocked =
          err instanceof PracticeRpcError
            ? err.kind === 'subscription' || err.kind === 'permission'
            : (err instanceof Error ? err.message : '').toLowerCase().includes('active subscription required');
        const msg = err instanceof Error ? err.message : '';
        setErrorState({
          text: isLocked
            ? 'محاكي اختبار قياس المحوسب (CBT) مخصص للمشتركين. فعّل اشتراكك أو رمز التفعيل من لوحة الطالب أو صفحة الباقات لفتحه.'
            : translateDbErrorToArabic(msg, 'تعذّر بدء جلسة المحاكي؛ يرجى إعادة المحاولة.'),
          isLocked,
        });
      } finally {
        setIsLoadingCatalog(false);
      }
    },
    [exam, sections, selectedPreset, selectedSectionId, skillsById, user?.id]
  );

  const currentQuestion = questions[currentIndex] ?? null;

  const flushCurrentQuestionElapsed = useCallback(() => {
    if (!currentQuestion || questionEnteredAtMsRef.current === null) return;
    const now = Date.now();
    const deltaSec = Math.max(0, Math.round((now - questionEnteredAtMsRef.current) / 1000));
    questionEnteredAtMsRef.current = now;
    if (deltaSec <= 0) return;
    const prevSpent = timeSpentRef.current[currentQuestion.id] ?? 0;
    const nextSpent = Math.min(300, prevSpent + deltaSec);
    timeSpentRef.current = {
      ...timeSpentRef.current,
      [currentQuestion.id]: nextSpent,
    };
    setTimeSpentByQuestionId((prev) => ({
      ...prev,
      [currentQuestion.id]: nextSpent,
    }));
  }, [currentQuestion]);

  const navigateToQuestion = useCallback(
    (targetIndex: number) => {
      flushCurrentQuestionElapsed();
      const clamped = Math.max(0, Math.min(questions.length - 1, targetIndex));
      setCurrentIndex(clamped);
      const now = Date.now();
      questionEnteredAtMsRef.current = now;
      const nextQ = questions[clamped];
      if (nextQ && !questionStartMsMapRef.current.has(nextQ.id)) {
        questionStartMsMapRef.current.set(nextQ.id, now);
      }
    },
    [flushCurrentQuestionElapsed, questions]
  );

  const finalizeAndGradeCbt = useCallback(
    async (autoSubmitted: boolean) => {
      if (hasTriggeredSubmitRef.current || !session) {
        return;
      }
      hasTriggeredSubmitRef.current = true;
      flushCurrentQuestionElapsed();

      const latestAnswers = { ...answersRef.current, ...answersByQuestionId };
      const latestTimeSpent = { ...timeSpentRef.current, ...timeSpentByQuestionId };

      setIsConfirmSubmitOpen(false);
      setIsNavigatorOpen(false);
      setIsZenMode(false);
      setWasAutoSubmitted(autoSubmitted);
      setPhase('submitting');

      try {
        const resultsByQuestionId: Record<UUID, SubmitAnswerResult | null> = {};

        // Submit answered questions in controlled concurrent batches of 8 for fast grading
        const answeredQuestions = questions.filter((q) => Boolean(latestAnswers[q.id]));
        const SUBMIT_CONCURRENCY = 8;
        for (let i = 0; i < answeredQuestions.length; i += SUBMIT_CONCURRENCY) {
          const chunk = answeredQuestions.slice(i, i + SUBMIT_CONCURRENCY);
          const chunkResults = await Promise.all(
            chunk.map(async (q) => {
              const selected = latestAnswers[q.id]!;
              const spent = Math.min(300, Math.max(1, latestTimeSpent[q.id] ?? 1));
              const isFlagged = flaggedIds.has(q.id);
              const feedback = await practiceService.submitQuestionAnswer({
                sessionId: session.id,
                questionId: q.id,
                selectedOption: selected,
                timeSpentSec: spent,
                flaggedForReview: isFlagged,
              });
              return { id: q.id, feedback };
            })
          );
          for (const item of chunkResults) {
            resultsByQuestionId[item.id] = item.feedback;
          }
        }
        for (const q of questions) {
          if (!latestAnswers[q.id]) {
            resultsByQuestionId[q.id] = null;
          }
        }

        const finalized = await practiceService.completeQuizSession(session.id, questions.length);

        const graded: CbtGradedItem[] = questions.map((q) => ({
          question: q,
          selectedOption: latestAnswers[q.id] ?? null,
          flaggedForReview: flaggedIds.has(q.id),
          timeSpentSec: latestTimeSpent[q.id] ?? 0,
          result: resultsByQuestionId[q.id] ?? null,
        }));

        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ['student-analytics-overview'] }),
          queryClient.invalidateQueries({ queryKey: ['student-mistakes'] }),
        ]);

        clearSavedCbtSnapshot(exam?.slug, user?.id);
        sessionStartedAtMsRef.current = null;
        durationLimitSecRef.current = null;
        endsAtMsRef.current = null;
        questionEnteredAtMsRef.current = null;
        setSavedSnapshot(null);
        setWasResumedFromReload(false);
        setCompletedSession(finalized);
        setGradedItems(graded);
        setPhase('finished');
      } catch (err) {
        hasTriggeredSubmitRef.current = false;
        setPhase('running');
        setErrorState({
          text: translateDbErrorToArabic(
            err instanceof Error ? err.message : '',
            'حدث خطأ أثناء تسليم القسم وتصحيحه؛ يرجى المحاولة مرة أخرى.'
          ),
          isLocked: false,
        });
      }
    },
    [
      answersByQuestionId,
      exam?.slug,
      flaggedIds,
      flushCurrentQuestionElapsed,
      queryClient,
      questions,
      session,
      timeSpentByQuestionId,
      user?.id,
    ]
  );

  // Reference-timestamp countdown timer (accurate across tab switches, sleep, and reloads without drift or reset)
  useEffect(() => {
    if (phase !== 'running' || !currentQuestion) {
      return;
    }

    if (sessionStartedAtMsRef.current === null || durationLimitSecRef.current === null) {
      const fallbackDuration = session?.duration_limit_sec ?? Math.max(remainingSec, 60);
      const fallbackStart = Date.now() - Math.max(0, fallbackDuration - remainingSec) * 1000;
      sessionStartedAtMsRef.current = fallbackStart;
      durationLimitSecRef.current = fallbackDuration;
      endsAtMsRef.current = fallbackStart + fallbackDuration * 1000;
    }
    if (questionEnteredAtMsRef.current === null) {
      questionEnteredAtMsRef.current = Date.now();
    }

    const syncClock = () => {
      if (sessionStartedAtMsRef.current !== null && durationLimitSecRef.current !== null) {
        const nextRemaining = computeRemainingFromReference(
          sessionStartedAtMsRef.current,
          durationLimitSecRef.current
        );
        setRemainingSec(nextRemaining);
      } else if (endsAtMsRef.current !== null) {
        const nextRemaining = Math.max(0, Math.ceil((endsAtMsRef.current - Date.now()) / 1000));
        setRemainingSec(nextRemaining);
      }
    };

    syncClock();
    const intervalId = window.setInterval(syncClock, 500);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncClock();
      } else {
        flushCurrentQuestionElapsed();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', syncClock);
    window.addEventListener('pageshow', syncClock);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', syncClock);
      window.removeEventListener('pageshow', syncClock);
    };
  }, [phase, currentQuestion, session?.duration_limit_sec, flushCurrentQuestionElapsed]);

  // Auto-submit when countdown hits 0
  useEffect(() => {
    if (phase === 'running' && remainingSec === 0 && !hasTriggeredSubmitRef.current) {
      void finalizeAndGradeCbt(true);
    }
  }, [phase, remainingSec, finalizeAndGradeCbt]);

  // Keep browser document.title synced with active CBT route & exam track
  useEffect(() => {
    const examNameAr = resolveExamDisplayNameAr(exam?.slug ?? contextExam?.slug);
    applyPageSeo({
      title: `محاكي الاختبار (${examNameAr}) | منصة الصفوة التعليمية`,
      description: `محاكي اختبار ${examNameAr} المحوسب بالزمن الرسمي على منصة الصفوة التعليمية.`,
      path: '/practice/cbt',
    });
  }, [exam?.slug, contextExam?.slug]);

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

  // Persist running CBT session state locally with reference timestamps so reload/tab-switch never resets time
  useEffect(() => {
    if (phase !== 'running' || !exam?.slug || !session || questions.length === 0) return;
    writeSavedCbtSnapshot(
      {
        examSlug: exam.slug,
        selectedPreset,
        selectedSectionId,
        session,
        questions,
        currentIndex,
        answersByQuestionId,
        flaggedIds: Array.from(flaggedIds),
        timeSpentByQuestionId,
        startedAtMs: sessionStartedAtMsRef.current ?? undefined,
        durationLimitSec: durationLimitSecRef.current ?? session.duration_limit_sec ?? undefined,
        endsAtMs: endsAtMsRef.current ?? undefined,
        remainingSec,
        savedAt: new Date().toISOString(),
      },
      user?.id
    );
  }, [
    phase,
    exam?.slug,
    user?.id,
    selectedPreset,
    selectedSectionId,
    session,
    questions,
    currentIndex,
    answersByQuestionId,
    flaggedIds,
    timeSpentByQuestionId,
    remainingSec,
  ]);

  function handleResumeSavedSession() {
    if (!savedSnapshot) return;
    const refDuration =
      savedSnapshot.durationLimitSec ??
      savedSnapshot.session.duration_limit_sec ??
      Math.max(savedSnapshot.remainingSec, 60);
    const refStart =
      savedSnapshot.startedAtMs ??
      Date.now() - Math.max(0, refDuration - savedSnapshot.remainingSec) * 1000;
    const liveRemaining = computeRemainingFromReference(refStart, refDuration);
    if (liveRemaining <= 0) {
      clearSavedCbtSnapshot(exam?.slug, user?.id, savedSnapshot.selectedPreset);
      setSavedSnapshot(null);
      return;
    }

    hasTriggeredSubmitRef.current = false;
    answersRef.current = { ...savedSnapshot.answersByQuestionId };
    timeSpentRef.current = { ...savedSnapshot.timeSpentByQuestionId };
    sessionStartedAtMsRef.current = refStart;
    durationLimitSecRef.current = refDuration;
    endsAtMsRef.current = refStart + refDuration * 1000;
    questionEnteredAtMsRef.current = Date.now();
    setSelectedPreset(savedSnapshot.selectedPreset);
    setSelectedSectionId(savedSnapshot.selectedSectionId ?? 'all');
    setSession(savedSnapshot.session);
    setQuestions(savedSnapshot.questions);
    setCurrentIndex(
      Math.max(0, Math.min(savedSnapshot.questions.length - 1, savedSnapshot.currentIndex))
    );
    setAnswersByQuestionId(savedSnapshot.answersByQuestionId);
    setFlaggedIds(new Set(savedSnapshot.flaggedIds));
    setTimeSpentByQuestionId(savedSnapshot.timeSpentByQuestionId);
    setRemainingSec(liveRemaining);
    setGradedItems([]);
    setCompletedSession(null);
    setWasAutoSubmitted(false);
    setIsZenMode(false);
    setWasResumedFromReload(true);
    setPhase('running');
  }

  function handleDiscardSavedSession() {
    clearSavedCbtSnapshot(exam?.slug, user?.id);
    sessionStartedAtMsRef.current = null;
    durationLimitSecRef.current = null;
    endsAtMsRef.current = null;
    questionEnteredAtMsRef.current = null;
    setSavedSnapshot(null);
    setWasResumedFromReload(false);
    setSession(null);
    setQuestions([]);
    setAnswersByQuestionId({});
    setFlaggedIds(new Set());
    setTimeSpentByQuestionId({});
    setIsZenMode(false);
    setPhase('setup');
  }

  // Warn student before accidental page refresh/close while CBT exam is running
  useEffect(() => {
    if (phase !== 'running') return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [phase]);

  const answeredCount = Object.keys(answersByQuestionId).length;
  const unansweredCount = Math.max(0, questions.length - answeredCount);
  const flaggedCount = flaggedIds.size;
  const progressPct =
    questions.length > 0 ? Math.round((answeredCount / questions.length) * 100) : 0;

  const isGatExam = (exam?.slug ?? '').toLowerCase() === 'gat';

  // Organize Official GAT (120 Q / 125 Min) into 5 distinct sections
  const isFiveSectionGat =
    isGatExam &&
    selectedPreset === 'official' &&
    questions.length >= 25;
  const sectionSize = isFiveSectionGat
    ? Math.ceil(questions.length / GAT_OFFICIAL_SECTION_COUNT)
    : questions.length;
  const currentGatSectionIdx = isFiveSectionGat
    ? Math.min(GAT_OFFICIAL_SECTION_COUNT - 1, Math.floor(currentIndex / sectionSize))
    : 0;
  const indexInsideGatSection = isFiveSectionGat
    ? currentIndex - currentGatSectionIdx * sectionSize + 1
    : currentIndex + 1;
  const currentGatSectionTotal = isFiveSectionGat
    ? Math.min(sectionSize, questions.length - currentGatSectionIdx * sectionSize)
    : questions.length;
  const sectionStartIndex = isFiveSectionGat ? currentGatSectionIdx * sectionSize : 0;
  const sectionEndIndex = isFiveSectionGat
    ? Math.min(questions.length - 1, sectionStartIndex + currentGatSectionTotal - 1)
    : Math.max(0, questions.length - 1);

  const {
    unansweredInSectionCount,
    flaggedInSectionCount,
    nextUnansweredInSectionIndex,
    nextFlaggedInSectionIndex,
  } = useMemo(() => {
    if (questions.length === 0) {
      return {
        unansweredInSectionCount: 0,
        flaggedInSectionCount: 0,
        nextUnansweredInSectionIndex: null as number | null,
        nextFlaggedInSectionIndex: null as number | null,
      };
    }
    let unansweredCountInSec = 0;
    let flaggedCountInSec = 0;
    for (let i = sectionStartIndex; i <= sectionEndIndex; i += 1) {
      const q = questions[i];
      if (!q) continue;
      if (!answersByQuestionId[q.id]) unansweredCountInSec += 1;
      if (flaggedIds.has(q.id)) flaggedCountInSec += 1;
    }
    const findNextInSection = (predicate: (qId: UUID) => boolean): number | null => {
      for (let i = currentIndex + 1; i <= sectionEndIndex; i += 1) {
        const q = questions[i];
        if (q && predicate(q.id)) return i;
      }
      for (let i = sectionStartIndex; i < currentIndex && i <= sectionEndIndex; i += 1) {
        const q = questions[i];
        if (q && predicate(q.id)) return i;
      }
      return null;
    };
    return {
      unansweredInSectionCount: unansweredCountInSec,
      flaggedInSectionCount: flaggedCountInSec,
      nextUnansweredInSectionIndex: findNextInSection((id) => !answersByQuestionId[id]),
      nextFlaggedInSectionIndex: findNextInSection((id) => flaggedIds.has(id)),
    };
  }, [
    questions,
    sectionStartIndex,
    sectionEndIndex,
    currentIndex,
    answersByQuestionId,
    flaggedIds,
  ]);

  return (
    <div className="min-h-dvh pb-8">
      {phase === 'setup' ? null : phase === 'running' && isZenMode ? (
        <div className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 ps-4 pe-4 py-2.5 sm:ps-6 sm:pe-6">
            <div className="flex items-center gap-2">
              <TimerBadge
                seconds={remainingSec}
                mode="countdown"
                label="المتبقي"
                arabicNotation={isGatExam}
              />
              <Badge variant="neutral" size="sm">
                <bdi dir="ltr" className="font-en tabular-nums">
                  {`${currentIndex + 1}/${questions.length}`}
                </bdi>
              </Badge>
            </div>
            <Button
              variant="outline"
              size="sm"
              aria-label="إنهاء وضع التركيز"
              startIcon={<Minimize2 className="h-4 w-4" />}
              onClick={() => setIsZenMode(false)}
            >
              إنهاء وضع التركيز
            </Button>
          </div>
          <div className="h-1 w-full bg-slate-100">
            <div
              className="h-full bg-[var(--brand-primary,#0F766E)] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      ) : (
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur-sm overflow-x-clip">
          <div className="mx-auto flex w-full max-w-6xl min-w-0 flex-wrap items-center justify-between gap-2 ps-4 pe-4 py-3 sm:ps-6 sm:pe-6">
            <div className="flex items-center gap-2.5">
              {phase !== 'running' ? (
                <Button
                  variant="ghost"
                  size="sm"
                  startIcon={<ArrowRight className="h-4 w-4" />}
                  onClick={() => navigate('/dashboard')}
                >
                  مساري
                </Button>
              ) : (
                <Badge variant="primary" size="md">
                  محاكي قياس CBT
                </Badge>
              )}
            </div>

            {phase === 'running' ? (
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                {wasResumedFromReload ? (
                  <Badge variant="info" size="sm">
                    تمت استعادة الجلسة المحفوظة
                  </Badge>
                ) : null}
                <TimerBadge
                  seconds={remainingSec}
                  mode="countdown"
                  label="المتبقي"
                  arabicNotation={isGatExam}
                />

                <Button
                  variant="outline"
                  size="sm"
                  aria-label="تفعيل وضع التركيز"
                  startIcon={<Maximize2 className="h-4 w-4" />}
                  onClick={() => setIsZenMode(true)}
                >
                  <span className="hidden sm:inline">وضع التركيز</span>
                  <span className="sm:hidden">تركيز</span>
                </Button>

                <Button
                  variant="ghost"
                  size="sm"
                  aria-label="بدء محاكاة جديدة"
                  startIcon={<RotateCcw className="h-4 w-4" />}
                  onClick={handleDiscardSavedSession}
                >
                  <span className="hidden sm:inline">محاكاة جديدة</span>
                </Button>

                <Button
                  variant="outline"
                  size="sm"
                  aria-label="فتح خريطة الأسئلة"
                  className="lg:hidden"
                  startIcon={<LayoutGrid className="h-4 w-4" />}
                  onClick={() => setIsNavigatorOpen(true)}
                >
                  <bdi dir="ltr" className="font-en tabular-nums">
                    {`${currentIndex + 1}/${questions.length}`}
                  </bdi>
                </Button>

                <Button
                  variant="danger"
                  size="sm"
                  aria-label="تسليم الاختبار"
                  startIcon={<Send className="h-4 w-4" />}
                  onClick={() => setIsConfirmSubmitOpen(true)}
                >
                  تسليم
                </Button>
              </div>
            ) : null}
          </div>
          {phase === 'running' && questions.length > 0 ? (
            <div className="h-1 w-full bg-slate-100">
              <div
                className="h-full bg-[var(--brand-primary,#0F766E)] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          ) : null}
        </header>
      )}

      <main className="mx-auto max-w-6xl ps-4 pe-4 py-6 sm:ps-6 sm:pe-6 sm:py-8">
        {/* Phase 1: Setup — 2 Clear Options Only (60s Sprint | Official Qiyas Hall) */}
        {phase === 'setup' ? (
          <div className="mx-auto max-w-3xl space-y-5">
            {errorState ? (
              <div
                role="alert"
                className={[
                  'flex items-start gap-2.5 rounded-2xl border ps-4 pe-4 py-3 text-xs font-medium sm:text-sm',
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

            {savedSnapshot ? (
              <Card
                padding="md"
                className="border-blue-200 bg-blue-50/70 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-0.5 text-start">
                  <p className="text-sm font-extrabold text-blue-950">
                    لديك جلسة محاكاة محفوظة قيد التقدم
                  </p>
                  <p className="text-xs text-blue-900">
                    السؤال {savedSnapshot.currentIndex + 1} من {savedSnapshot.questions.length} • تم
                    حل {Object.keys(savedSnapshot.answersByQuestionId).length} إجابة
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Button variant="primary" size="sm" onClick={handleResumeSavedSession}>
                    استكمال الجلسة السابقة
                  </Button>
                  <Button variant="outline" size="sm" onClick={handleDiscardSavedSession}>
                    بدء جلسة جديدة
                  </Button>
                </div>
              </Card>
            ) : null}

            <div className="grid gap-5 md:grid-cols-5">
              {/* Card 1: 60-Second Sprint */}
              <Card
                padding="lg"
                className="flex flex-col justify-between border-amber-200 bg-gradient-to-b from-amber-50/70 to-white md:col-span-2"
              >
                <div className="space-y-3 text-start">
                  <div className="flex items-center justify-between">
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-500 text-white shadow-xs">
                      <Zap className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <Badge variant="warning">60 ثانية</Badge>
                  </div>
                  <h1 className="text-lg font-extrabold text-[#090D16] sm:text-xl">
                    معك 60 ثانية؟
                  </h1>
                  <p className="text-xs leading-relaxed text-slate-600 sm:text-sm">
                    سبرنت خاطف من 3 أسئلة بمؤقت تنازلي حي لمدة 60 ثانية لكسر حاجز التردد وبدء
                    الإنجاز فوراً.
                  </p>
                </div>

                <div className="pt-5">
                  <Button
                    variant="primary"
                    fullWidth
                    startIcon={<Zap className="h-4 w-4" />}
                    onClick={() => navigate('/practice/sprint')}
                  >
                    ابدأ سبرنت 60 ثانية
                  </Button>
                </div>
              </Card>

              {/* Card 2: Official Qiyas Simulator Hall */}
              <Card padding="lg" className="space-y-5 border-[#E2E8F0] bg-white md:col-span-3">
                <div className="space-y-1 text-start">
                  <Badge variant="primary" size="sm">
                    محاكاة رسمية + وضع التركيز الصامت
                  </Badge>
                  <h2 className="pt-1 text-lg font-extrabold text-[#090D16] sm:text-xl">
                    قاعة قياس (محاكاة رسمية)
                  </h2>
                  <p className="text-xs leading-relaxed text-slate-600">
                    اختبار حقيقي بدون إجابات فورية، مع مؤقت تنازلي وخريطة أسئلة ووضع التركيز الصامت.
                  </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setSelectedPreset('quick')}
                    className={[
                      'flex min-h-[88px] flex-col items-start justify-between rounded-xl border ps-4 pe-4 py-3 text-start transition-all',
                      selectedPreset === 'quick'
                        ? 'border-[var(--brand-primary)] bg-[var(--brand-soft)] ring-1 ring-[var(--brand-primary)]'
                        : 'border-[#E2E8F0] bg-white hover:border-slate-300',
                    ].join(' ')}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#090D16]">
                        <Clock className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
                        الاختبار السريع
                      </span>
                      <Badge variant="primary">12د</Badge>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">12 سؤالاً في 12 دقيقة</p>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedPreset('official');
                      setSelectedSectionId('all');
                    }}
                    className={[
                      'flex min-h-[88px] flex-col items-start justify-between rounded-xl border ps-4 pe-4 py-3 text-start transition-all',
                      selectedPreset === 'official'
                        ? 'border-[var(--brand-primary)] bg-[var(--brand-soft)] ring-1 ring-[var(--brand-primary)]'
                        : 'border-[#E2E8F0] bg-white hover:border-slate-300',
                    ].join(' ')}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#090D16]">
                        <Award className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
                        المحاكاة الكاملة
                      </span>
                      <Badge variant="info">{officialPreset.durationMin}د</Badge>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">{officialPreset.subtitleAr}</p>
                  </button>
                </div>

                {/* Section Picker */}
                <div className="space-y-3">
                  <p className="text-sm font-bold text-slate-800">اختر قسم المحاكاة:</p>
                  {(exam?.slug ?? '').toLowerCase() === 'step' ? (
                    <StepSectionCardsGrid
                      unifiedSections={buildUnifiedStepSections(
                        sections,
                        Object.values(skillsById)
                      )}
                      selectedId={selectedSectionId}
                      fullExamCtaLabel="ابدأ الاختبار الشامل"
                      sectionCtaLabel="ابدأ القسم"
                      onStartFullExam={() => {
                        setSelectedSectionId('all');
                        void startCbtSection('all');
                      }}
                      onSelectSection={(bucket) => {
                        const nextId = `step-bucket:${bucket.key}`;
                        setSelectedSectionId(nextId);
                        void startCbtSection(nextId);
                      }}
                      onSelectSubSkill={(subSkill) => {
                        const nextId = `step-sub:${subSkill.key}`;
                        setSelectedSectionId(nextId);
                        void startCbtSection(nextId);
                      }}
                    />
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
                    <li>يدعم وضع التركيز لإخفاء جميع المشتتات أثناء الحل.</li>
                  </ul>
                </div>

                <div className="flex flex-col items-stretch gap-2.5 sm:flex-row sm:justify-between">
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
                </div>
              </Card>
            </div>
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

                {currentAudioUrl || currentListeningScript || isCurrentListening ? (
                  <SmartListeningPlayer
                    audioUrl={currentAudioUrl}
                    listeningScript={currentListeningScript}
                    isListeningQuestion={isCurrentListening}
                    revealScript={false}
                  />
                ) : null}

                {isFiveSectionGat ? (
                  <div className="rounded-2xl border border-[#E2E8F0] bg-white p-3 space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                      <span>
                        {`أقسام المحاكاة الرسمية (${GAT_OFFICIAL_SECTION_COUNT} أقسام — 125 دقيقة)`}
                      </span>
                      <span className="text-[var(--brand-primary)]">
                        {`القسم ${currentGatSectionIdx + 1} من ${GAT_OFFICIAL_SECTION_COUNT} (سؤال ${indexInsideGatSection} من ${currentGatSectionTotal})`}
                      </span>
                    </div>
                    <div className="grid grid-cols-5 gap-1.5">
                      {Array.from({ length: GAT_OFFICIAL_SECTION_COUNT }, (_, secIdx) => {
                        const startIdx = secIdx * sectionSize;
                        const active = secIdx === currentGatSectionIdx;
                        return (
                          <button
                            key={secIdx}
                            type="button"
                            onClick={() => navigateToQuestion(startIdx)}
                            className={[
                              'rounded-lg border py-1.5 text-xs font-bold transition-colors',
                              active
                                ? 'border-[var(--brand-primary)] bg-[var(--brand-soft)] text-[var(--brand-primary)]'
                                : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100',
                            ].join(' ')}
                          >
                            {`قسم ${secIdx + 1}`}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : null}

                <Card padding="md">
                <CardHeader>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="neutral" size="md">
                      {`السؤال ${currentIndex + 1} من ${questions.length}`}
                    </Badge>
                    <Badge variant="primary">
                      {resolveTrackBadgeLabel({
                        skillTitleAr: skillsById[currentQuestion.skill_id]?.title_ar,
                        examSlug: exam?.slug,
                        subject: currentQuestion.subject,
                      })}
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
                    dir={isEnglishQuestion ? 'ltr' : 'auto'}
                    style={{ unicodeBidi: 'isolate' }}
                    className={
                      isEnglishQuestion ? 'font-en text-left leading-relaxed' : 'text-start'
                    }
                  >
                    <MathText
                      as="div"
                      className="text-base font-semibold leading-loose text-slate-900 sm:text-lg"
                      text={normalizeOptionText(currentDisplayedStem)}
                      arabicNotation={isGatExam && !isEnglishQuestion}
                    />
                  </div>

                  {mediaUrl ? (
                    <ResilientMediaImage
                      src={mediaUrl}
                      alt="شكل توضيحي للسؤال"
                      arabicNotation={isGatExam && !isEnglishQuestion}
                    />
                  ) : null}

                  <div className="space-y-2.5" role="radiogroup" aria-label="خيارات الإجابة">
                    {OPTION_KEYS.map((key) => {
                      const isSelected = answersByQuestionId[currentQuestion.id] === key;
                      const optText = normalizeOptionText(getOptionText(currentQuestion, key));
                      const isLtrMathOpt =
                        isEnglishQuestion || (!isGatExam && isNumericOrMathOption(optText));
                      return (
                        <OptionCard
                          key={key}
                          optionKey={key}
                          contentDir={isLtrMathOpt ? 'ltr' : 'rtl'}
                          arabicLabels={isGatExam && !isEnglishQuestion}
                          state={isSelected ? 'selected' : 'default'}
                          onClick={() => {
                            const updated = {
                              ...answersRef.current,
                              [currentQuestion.id]: key,
                            };
                            answersRef.current = updated;
                            setAnswersByQuestionId(updated);
                          }}
                        >
                          <span
                            dir={isLtrMathOpt ? 'ltr' : 'auto'}
                            style={{ unicodeBidi: 'isolate' }}
                            className={isLtrMathOpt ? 'inline-block max-w-full tabular-nums' : undefined}
                          >
                            <BiDiSafeText
                              text={optText}
                              forceLtr={isLtrMathOpt}
                              arabicNotation={isGatExam && !isEnglishQuestion && !isLtrMathOpt}
                            />
                          </span>
                        </OptionCard>
                      );
                    })}
                  </div>
                </CardContent>

                <CardFooter className="flex-col gap-3">
                  <div className="flex w-full items-center justify-between gap-2">
                    <Button
                      variant="outline"
                      size="md"
                      disabled={currentIndex === 0}
                      startIcon={<ChevronRight className="h-4 w-4" />}
                      onClick={() => navigateToQuestion(currentIndex - 1)}
                    >
                      السابق
                    </Button>

                    {currentIndex < questions.length - 1 ? (
                      <Button
                        variant="primary"
                        size="md"
                        endIcon={<ChevronLeft className="h-4 w-4" />}
                        onClick={() => navigateToQuestion(currentIndex + 1)}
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
                  </div>

                  {nextUnansweredInSectionIndex !== null || nextFlaggedInSectionIndex !== null ? (
                    <div className="flex w-full flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs">
                      <span className="text-slate-500">
                        مراجعة القسم الحالي:
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        {nextUnansweredInSectionIndex !== null ? (
                          <button
                            type="button"
                            onClick={() => navigateToQuestion(nextUnansweredInSectionIndex)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-bold text-slate-700 transition-colors hover:border-teal-300 hover:bg-teal-50 hover:text-teal-900"
                          >
                            <span>السؤال غير المجاب التالي</span>
                            <span className="font-en tabular-nums text-slate-500">
                              ({unansweredInSectionCount})
                            </span>
                          </button>
                        ) : null}
                        {nextFlaggedInSectionIndex !== null ? (
                          <button
                            type="button"
                            onClick={() => navigateToQuestion(nextFlaggedInSectionIndex)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 font-bold text-amber-900 transition-colors hover:border-amber-300 hover:bg-amber-100"
                          >
                            <Flag className="h-3 w-3 shrink-0 fill-amber-500 text-amber-600" aria-hidden="true" />
                            <span>السؤال المميّز التالي</span>
                            <span className="font-en tabular-nums text-amber-800">
                              ({flaggedInSectionCount})
                            </span>
                          </button>
                        ) : null}
                      </div>
                    </div>
                  ) : null}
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
                  <CardContent className="space-y-3">
                    <QuestionNavigatorGrid
                      questions={questions}
                      currentIndex={currentIndex}
                      answersByQuestionId={answersByQuestionId}
                      flaggedIds={flaggedIds}
                      activeSectionRange={
                        isFiveSectionGat ? [sectionStartIndex, sectionEndIndex] : undefined
                      }
                      onSelectIndex={(idx) => navigateToQuestion(idx)}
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
          activeSectionRange={
            isFiveSectionGat ? [sectionStartIndex, sectionEndIndex] : undefined
          }
          onSelectIndex={(idx) => {
            navigateToQuestion(idx);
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
              <p className="text-lg font-bold font-en tabular-nums text-emerald-950">{answeredCount}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 py-2.5">
              <p className="text-xs text-slate-600">غير مُجاب</p>
              <p className="text-lg font-bold font-en tabular-nums text-slate-900">{unansweredCount}</p>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50 py-2.5">
              <p className="text-xs text-amber-800">مميّز</p>
              <p className="text-lg font-bold font-en tabular-nums text-amber-950">{flaggedCount}</p>
            </div>
          </div>

          {unansweredCount > 0 || flaggedCount > 0 ? (
            <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/70 ps-3.5 pe-3.5 py-2.5 text-xs text-amber-950">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
              <span>
                {unansweredCount > 0 ? `لديك ${unansweredCount} سؤال غير مجاب عنه.` : ''}{' '}
                {flaggedCount > 0 ? `ولديك ${flaggedCount} سؤال مميز للمراجعة.` : ''}
              </span>
            </div>
          ) : null}
        </div>
      </Modal>
    </div>
  );
}


