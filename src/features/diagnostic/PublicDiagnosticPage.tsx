import { applyPageSeo } from '../../lib/pageSeo';
import { formatUiText as fmtGat } from '../../lib/arabicNotation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { getDeepLinkParent, goBackOneStep } from '../../lib/backNavigation';
import { stripAnswerHintSuffix } from '../../lib/answerHint';
import { resolveTrackBadgeLabel, stripBackticks } from '../../utils/textSanitizer';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  Gauge,
  Loader2,
  RotateCcw,
  Sparkles,
  TrendingDown,
  UserPlus,
} from 'lucide-react';
import { diagnosticService } from '../../services';
import type {
  DiagnosticExamSlug,
  PublicDiagnosticQuestion,
  PublicDiagnosticResult,
} from '../../services/diagnostic.service';
import type { OptionKey, PublicQuestion } from '../../types/domain';
import { buildMediaUrl } from '../../lib/media';
import { isEnglishContent } from '../../lib/textDirection';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  ComplianceFooter,
  OptionCard,
  TimerBadge,
} from '../../components/ui';
import { MathText } from '../../components/math/MathText';
import {
  extractAudioTranscript,
  extractQuestionPassage,
  ReadingPassageCard,
  SmartListeningPlayer,
} from '../../components/quiz/QuestionStimulusPanel';
import { ResilientMediaImage } from '../../components/quiz/ResilientMediaImage';
import { InlineDiagramSvg } from '../../components/quiz/InlineDiagramSvg';
import { useAuth } from '../auth';
import { useActiveExam } from '../../context/ActiveExamContext';
import { diagnosticRemainingSeconds } from './diagnosticClock';

type DiagnosticLength = 10 | 20 | 24;

const DIAGNOSTIC_LENGTH_OPTIONS: Array<{
  count: DiagnosticLength;
  durationSec: number;
  labelAr: string;
  durationLabelAr: string;
  outputNoteAr: string;
}> = [
  {
    count: 10,
    durationSec: 8 * 60,
    labelAr: '10 أسئلة (سريع)',
    durationLabelAr: '8 دقائق',
    outputNoteAr: 'مؤشر أولي سريع للمستوى • أثره على الضمان: لا يستوفي شرط التشخيص الأولي للضمان (للاستكشاف السريع فقط).',
  },
  {
    count: 20,
    durationSec: 15 * 60,
    labelAr: '20 سؤالاً (قياسي)',
    durationLabelAr: '15 دقيقة',
    outputNoteAr: 'الخيار الافتراضي المتوازن + تحليل أضعف 3 مهارات • أثره على الضمان: يبني خطتك فوراً، ولا يستوفي وحده شرط التشخيص الأولي دون جلسة 24 سؤالاً في حسابك.',
  },
  {
    count: 24,
    durationSec: 20 * 60,
    labelAr: '24 سؤالاً (شامل)',
    durationLabelAr: '20 دقيقة',
    outputNoteAr: 'تغطية أوسع للمهارات والمحاور • أثره على الضمان: يستوفي بند الاختبار التشخيصي الأولي للضمان عند إكماله وربط الحساب.',
  },
];

const DEFAULT_DIAGNOSTIC_LENGTH: DiagnosticLength = 20;
const DIAGNOSTIC_DURATION_SEC = 15 * 60;
const OPTION_KEYS: OptionKey[] = ['A', 'B', 'C', 'D'];

type DiagnosticPhase = 'setup' | 'loading' | 'running' | 'grading' | 'result';

function getOptionText(q: PublicDiagnosticQuestion, key: OptionKey): string {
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

export function PublicDiagnosticPage() {
  useEffect(() => { applyPageSeo({ title: 'الاختبار التشخيصي المجاني | منصة الصفوة التعليمية', description: 'ابدأ اختباراً تشخيصياً سريعاً لتحديد مستوى جاهزيتك في القدرات وستيب وتوجيه خطة التدريب.', path: '/diagnostic' }); }, []);
  const navigate = useNavigate();
  const location = useLocation();
  const { session } = useAuth();
  const { activeExam } = useActiveExam();

  const resolveInitialExam = (): DiagnosticExamSlug => {
    const params = new URLSearchParams(location.search);
    const paramSlug = (params.get('track') ?? params.get('exam') ?? '').trim().toLowerCase();
    if (paramSlug === 'step' || paramSlug === 'gat') {
      return paramSlug;
    }
    const ctxSlug = (activeExam?.slug ?? '').trim().toLowerCase();
    if (ctxSlug === 'step' || ctxSlug === 'gat') {
      return ctxSlug;
    }
    return 'gat';
  };

  const [selectedExam, setSelectedExam] = useState<DiagnosticExamSlug>(resolveInitialExam);
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);
  const [selectedLength, setSelectedLength] = useState<DiagnosticLength>(DEFAULT_DIAGNOSTIC_LENGTH);
  const [phase, setPhase] = useState<DiagnosticPhase>('setup');

  useEffect(() => {
    if (phase !== 'setup') return;
    const params = new URLSearchParams(location.search);
    const paramSlug = (params.get('track') ?? params.get('exam') ?? '').trim().toLowerCase();
    if (paramSlug === 'step' || paramSlug === 'gat') {
      setSelectedExam(paramSlug);
      return;
    }
    const ctxSlug = (activeExam?.slug ?? '').trim().toLowerCase();
    if (ctxSlug === 'step' || ctxSlug === 'gat') {
      setSelectedExam(ctxSlug);
    }
  }, [activeExam?.slug, location.search, phase]);
  const [questions, setQuestions] = useState<PublicDiagnosticQuestion[]>([]);
  const [questionSource, setQuestionSource] = useState<'supabase' | 'fallback'>('fallback');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answersByQuestionId, setAnswersByQuestionId] = useState<Record<string, OptionKey>>({});
  const [remainingSec, setRemainingSec] = useState(DIAGNOSTIC_DURATION_SEC);
  const [endsAtMs, setEndsAtMs] = useState<number | null>(null);
  const autoSubmittedRef = useRef(false);
  const gradingRef = useRef(false);
  const [result, setResult] = useState<PublicDiagnosticResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const finishAndGrade = useCallback(async () => {
    if (phase !== 'running' || questions.length === 0 || gradingRef.current) return;
    gradingRef.current = true;
    setPhase('grading');
    try {
      const graded = await diagnosticService.gradePublicDiagnostic({
        examSlug: selectedExam,
        questions,
        answersByQuestionId,
        source: questionSource,
      });
      setResult(graded);
      setPhase('result');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'تعذّر احتساب النتيجة؛ يرجى المحاولة مرة أخرى.'
      );
      setPhase('running');
    } finally {
      gradingRef.current = false;
    }
  }, [answersByQuestionId, phase, questionSource, questions, selectedExam]);

  // Recompute from the deadline rather than counting timer callbacks.
  useEffect(() => {
    if (phase !== 'running' || endsAtMs === null) return;
    const sync = () => setRemainingSec(diagnosticRemainingSeconds(endsAtMs));
    sync();
    const timer = window.setInterval(sync, 1000);
    document.addEventListener('visibilitychange', sync);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', sync);
    };
  }, [endsAtMs, phase]);

  // Try automatic grading once. A failed request stays available for a manual retry.
  useEffect(() => {
    if (phase === 'running' && remainingSec === 0 && !autoSubmittedRef.current) {
      autoSubmittedRef.current = true;
      void finishAndGrade();
    }
  }, [finishAndGrade, phase, remainingSec]);

  async function handleStartDiagnostic() {
    setErrorMessage(null);
    setPhase('loading');
    const activeLengthMeta =
      DIAGNOSTIC_LENGTH_OPTIONS.find((opt) => opt.count === selectedLength) ??
      DIAGNOSTIC_LENGTH_OPTIONS[1];
    try {
      const { questions: fetched, source } = await diagnosticService.getPublicDiagnosticQuestions(
        selectedExam,
        activeLengthMeta.count
      );
      setQuestions(fetched);
      setQuestionSource(source);
      setCurrentIndex(0);
      setAnswersByQuestionId({});
      autoSubmittedRef.current = false;
      setEndsAtMs(Date.now() + activeLengthMeta.durationSec * 1000);
      setRemainingSec(activeLengthMeta.durationSec);
      setResult(null);
      setPhase('running');
      navigate({ pathname: location.pathname, search: '?phase=running' }, { state: location.state });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'تعذّر تحميل أسئلة التشخيص حالياً؛ حاول مرة أخرى.'
      );
      setPhase('setup');
    }
  }

  // Sync browser Back during running diagnostic back to setup cleanly
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (phase === 'running' && params.get('phase') !== 'running') {
      setPhase('setup');
    }
  }, [location.search, phase]);

  const handleDiagnosticBack = useCallback(() => {
    if (phase === 'running') {
      goBackOneStep(navigate, location, location.pathname);
      setPhase('setup');
      return;
    }
    goBackOneStep(
      navigate,
      location,
      session ? '/dashboard' : getDeepLinkParent(location.pathname)
    );
  }, [location, navigate, phase, session]);

  const currentQuestion = questions[currentIndex] ?? null;
  const currentPublicQuestion: PublicQuestion | null = useMemo(
    () =>
      currentQuestion
        ? {
            id: currentQuestion.id,
            exam_id: selectedExam,
            section_id: currentQuestion.skill_id,
            skill_id: currentQuestion.skill_id,
            question_type: currentQuestion.question_type,
            stem_ar: currentQuestion.stem_ar,
            media_rel_path: currentQuestion.media_rel_path,
            option_a: currentQuestion.option_a,
            option_b: currentQuestion.option_b,
            option_c: currentQuestion.option_c,
            option_d: currentQuestion.option_d,
            target_time_sec: currentQuestion.target_time_sec,
            difficulty_level: 2,
            passage_text: currentQuestion.passage_text,
            audio_url: currentQuestion.audio_url,
            listening_script: currentQuestion.listening_script,
          }
        : null,
    [currentQuestion, selectedExam]
  );

  const isGatDiagnostic = selectedExam.toLowerCase() === 'gat';

  const isEnglishQuestion = useMemo(
    () =>
      currentQuestion
        ? isEnglishContent(currentQuestion.stem_ar, selectedExam)
        : selectedExam === 'step',
    [currentQuestion, selectedExam]
  );

  const currentPassage = useMemo(
    () => (currentPublicQuestion ? extractQuestionPassage(currentPublicQuestion) : null),
    [currentPublicQuestion]
  );

  const extractedAudio = useMemo(
    () =>
      currentPublicQuestion
        ? extractAudioTranscript(currentPublicQuestion)
        : { transcript: null, cleanedStem: '' },
    [currentPublicQuestion]
  );

  const currentMediaUrl = useMemo(
    () => (currentQuestion?.media_rel_path ? buildMediaUrl(currentQuestion.media_rel_path) : null),
    [currentQuestion?.media_rel_path]
  );

  const selectedLengthMeta = DIAGNOSTIC_LENGTH_OPTIONS.find((opt) => opt.count === selectedLength) ?? DIAGNOSTIC_LENGTH_OPTIONS[0];
  const selectedCountLabelAr = selectedLength === 10 ? '10 أسئلة' : `${selectedLength} سؤالاً`;
  const answeredCount = Object.keys(answersByQuestionId).length;
  const progressPct =
    questions.length > 0 ? Math.round(((currentIndex + 1) / questions.length) * 100) : 0;

  return (
    <div className="flex min-h-dvh flex-col overflow-x-hidden bg-[#F8FAFC] text-slate-900">
      {/* Top Bar */}
      <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-2 px-4 py-2.5 sm:px-6 sm:py-3">
          <Link
            to="/"
            className="flex min-h-[42px] items-center gap-2 rounded-xl px-1 text-start"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--brand-primary,#059669)] text-white shadow-xs">
              <Gauge className="h-5 w-5" aria-hidden="true" />
            </div>
            <span className="text-sm font-extrabold text-slate-900">منصة الصفوة التعليمية</span>
          </Link>

          {phase === 'running' && currentQuestion ? (
            <div className="flex shrink-0 items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                className="min-h-[36px] px-2"
                aria-label="العودة لإعداد التشخيص"
                startIcon={<ArrowRight className="h-4 w-4" />}
                onClick={handleDiagnosticBack}
              >
                رجوع
              </Button>
              <Badge variant="neutral" size="md">
                {fmtGat(`${currentIndex + 1} / ${questions.length}`)}
              </Badge>
              <TimerBadge
                seconds={remainingSec}
                mode="countdown"
                label="المتبقي"
                arabicNotation={isGatDiagnostic}
              />
            </div>
          ) : (
            <Button
              variant="outline"
              size="sm"
              className="min-h-[40px]"
              startIcon={<ArrowRight className="h-4 w-4" />}
              onClick={handleDiagnosticBack}
            >
              العودة
            </Button>
          )}
        </div>

        {phase === 'running' && questions.length > 0 ? (
          <div className="h-1 w-full bg-slate-100">
            <div
              className="h-full bg-[var(--brand-primary,#059669)] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        ) : null}
      </header>

      <main id="main-content" className="mx-auto w-full max-w-4xl flex-1 px-3.5 py-2.5 sm:px-6 sm:py-8">
        {/* Phase 1: Exam Picker Setup */}
        {phase === 'setup' ? (
          <div className="mx-auto max-w-2xl space-y-2.5 sm:space-y-5">
            <div className="space-y-2.5 text-center">
              <Badge variant="primary" size="md" className="max-w-full whitespace-normal text-center leading-snug" icon={<Compass className="h-3.5 w-3.5 shrink-0" />}>
                التشخيص العام المجاني ({selectedCountLabelAr}) — بدون تسجيل أو بطاقة دفع
              </Badge>
              <h1 className="text-lg font-extrabold leading-snug text-slate-900 sm:text-3xl">
                اعرف نطاق تقديرك التدريبي وأضعف 3 مهارات لديك في {selectedLengthMeta.durationLabelAr}
              </h1>
              <p className="text-sm leading-relaxed text-slate-600">
                اختر الاختبار الذي تستعد له الآن وابدأ فوراً:
              </p>

              <div className="flex flex-wrap items-center justify-center gap-2 pt-1 text-xs font-bold text-slate-700">
                <span className="rounded-full border border-slate-200 bg-white px-3 py-1">
                  {selectedCountLabelAr}
                </span>
                <span className="rounded-full border border-slate-200 bg-white px-3 py-1">
                  {selectedLengthMeta.durationLabelAr}
                </span>
                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-emerald-800">
                  بدون تسجيل
                </span>
                <span className="rounded-full border border-slate-200 bg-white px-3 py-1">
                  نتيجة فورية + أضعف 3 مهارات
                </span>
              </div>
            </div>

            {errorMessage ? (
              <div
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800"
              >
                {errorMessage}
              </div>
            ) : null}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                aria-pressed={selectedExam === 'gat'}
                onClick={() => setSelectedExam('gat')}
                className={[
                  'flex flex-col justify-between rounded-2xl border-2 p-4 text-start transition-all',
                  selectedExam === 'gat'
                    ? 'border-emerald-600 bg-emerald-50/80 ring-2 ring-emerald-600/25 shadow-sm'
                    : 'border-slate-200 bg-white hover:border-slate-300',
                ].join(' ')}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="success" size="sm">
                      GAT
                    </Badge>
                    {selectedExam === 'gat' ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-600" aria-hidden="true" />
                    ) : null}
                  </div>
                  <h2 className="text-lg font-extrabold text-slate-900">
                    اختبار القدرات العامة (GAT)
                  </h2>
                  <p className="text-sm leading-relaxed text-slate-700">
                    يقيس مهاراتك الأساسية في الحساب، الجبر، الهندسة، والتناظر اللفظي وإكمال الجمل.
                  </p>
                </div>
                <p className="mt-3 text-sm font-bold text-emerald-800">{selectedCountLabelAr} • {selectedLengthMeta.durationLabelAr}</p>
              </button>

              <button
                type="button"
                aria-pressed={selectedExam === 'step'}
                onClick={() => setSelectedExam('step')}
                className={[
                  'flex flex-col justify-between rounded-2xl border-2 p-4 text-start transition-all',
                  selectedExam === 'step'
                    ? 'border-blue-600 bg-blue-50/80 ring-2 ring-blue-600/25 shadow-sm'
                    : 'border-slate-200 bg-white hover:border-slate-300',
                ].join(' ')}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="info" size="sm">
                      STEP
                    </Badge>
                    {selectedExam === 'step' ? (
                      <CheckCircle2 className="h-5 w-5 text-blue-600" aria-hidden="true" />
                    ) : null}
                  </div>
                  <h2 className="text-lg font-extrabold text-slate-900">
                    اختبار ستيب (STEP)
                  </h2>
                  <p className="text-sm leading-relaxed text-slate-700">توزيع تدريبي للمنصة (منفصل عن المواصفة الرسمية للهيئة): القراءة (40%)، القواعد (30%)، الاستماع (20%)، التحليل الكتابي (10%).</p>
                </div>
                <p className="mt-3 text-sm font-bold text-blue-800">{selectedCountLabelAr} • {selectedLengthMeta.durationLabelAr}</p>
              </button>
            </div>

            <Button variant="primary" size="lg" fullWidth className="min-h-[52px] text-base" startIcon={<Sparkles className="h-5 w-5" />} onClick={() => void handleStartDiagnostic()}>
              ابدأ التشخيص المجاني الآن ({selectedCountLabelAr} • {selectedLengthMeta.durationLabelAr})
            </Button>
            <details className="group rounded-2xl border border-slate-200 bg-slate-50/80 text-start">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 text-xs font-extrabold text-slate-700 hover:text-slate-900">
                <span>خيارات أخرى (10 أو 24 سؤالاً) — المحدد: {selectedLengthMeta.labelAr}</span>
                <span className="text-[11px] font-bold text-emerald-700 group-open:hidden">خيارات أخرى ▾</span>
                <span className="hidden text-[11px] font-bold text-slate-500 group-open:inline">إخفاء ▴</span>
              </summary>
              <div className="space-y-2.5 border-t border-slate-200 p-4">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {DIAGNOSTIC_LENGTH_OPTIONS.map((opt) => {
                    const active = selectedLength === opt.count;
                    return (
                      <button key={opt.count} type="button" aria-pressed={active} onClick={() => setSelectedLength(opt.count)} className={['rounded-xl border p-3 text-start transition-all', active ? 'border-emerald-600 bg-white ring-1 ring-emerald-600 shadow-xs' : 'border-slate-200 bg-white/80 hover:border-slate-300'].join(' ')}>
                        <div className="text-xs font-extrabold text-slate-900">{opt.labelAr}</div>
                        <div className="mt-0.5 text-[11px] font-bold text-emerald-700">المدة: {opt.durationLabelAr}</div>
                        <p className="mt-1 text-[11px] leading-relaxed text-slate-600">{opt.outputNoteAr}</p>
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] font-medium text-slate-600">احتساب الضمان: يفي خيار 24 سؤالاً (الشامل) وحده ببند الاختبار التشخيصي الأولي للضمان، ويلزم إكماله داخل حسابك أو ربطه بحسابك بعد الإنهاء؛ أما خيارا 10 و20 سؤالاً فللتقييم السريع والقياسي فقط.</p>
              </div>
            </details>
          </div>
        ) : null}

        {/* Loading / Grading Phase */}
        {phase === 'loading' || phase === 'grading' ? (
          <Card padding="lg" className="mx-auto max-w-xl py-16 text-center space-y-3">
            <Loader2
              className="mx-auto h-9 w-9 animate-spin text-[var(--brand-primary,#059669)]"
              aria-hidden="true"
            />
            <p className="text-sm font-bold text-slate-800">
              {phase === 'loading'
                ? `جارٍ تجهيز ${selectedLength} سؤالاً تشخيصياً موزعاً على المهارات الأساسية...`
                : 'جارٍ تحليل إجاباتك وحساب نطاق تقديرك التدريبي وأضعف 3 مهارات...'}
            </p>
          </Card>
        ) : null}

        {/* Phase 2: Running 20-Question Diagnostic */}
        {phase === 'running' && currentQuestion ? (
          <div className="mx-auto max-w-3xl space-y-4">
            {currentPassage ? (
              <ReadingPassageCard
                passage={currentPassage}
                examSlug={selectedExam}
                variant="mobile-collapsible"
              />
            ) : null}

            {currentQuestion.audio_url || extractedAudio.transcript ? (
              <SmartListeningPlayer
                audioUrl={currentQuestion.audio_url}
                listeningScript={extractedAudio.transcript}
                isListeningQuestion={Boolean(
                  currentQuestion.audio_url || extractedAudio.transcript
                )}
                revealScript={false}
              />
            ) : null}

            <Card padding="md">
              <CardHeader>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="primary">
                    {resolveTrackBadgeLabel({
                      skillTitleAr: currentQuestion.skill_title_ar
                        ? stripAnswerHintSuffix(currentQuestion.skill_title_ar)
                        : null,
                      examSlug: selectedExam,
                    })}
                  </Badge>
                  <Badge variant="neutral">
                    {fmtGat(`السؤال ${currentIndex + 1} من ${questions.length}`)}
                  </Badge>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  {fmtGat(`أُجيب: ${answeredCount}/${questions.length}`)}
                </span>
              </CardHeader>

              <CardContent className="space-y-5">
                <div
                  dir={isEnglishQuestion ? 'ltr' : 'rtl'}
                  className={isEnglishQuestion ? 'font-en text-left leading-relaxed' : 'text-start'}
                >
                  <MathText
                    as="div"
                    className="text-base font-semibold leading-loose text-slate-900 sm:text-lg"
                    text={stripBackticks(extractedAudio.cleanedStem || currentQuestion.stem_ar)}
                    arabicNotation={isGatDiagnostic && !isEnglishQuestion}
                  />
                </div>

                {currentQuestion.diagram_svg ? (
                  <InlineDiagramSvg
                    svg={currentQuestion.diagram_svg}
                    alt="شكل توضيحي للسؤال"
                  />
                ) : null}

                {currentMediaUrl ? (
                  <ResilientMediaImage
                    src={currentMediaUrl}
                    alt="شكل توضيحي للسؤال"
                    arabicNotation={isGatDiagnostic && !isEnglishQuestion}
                  />
                ) : null}

                <div className="space-y-2.5" role="radiogroup" aria-label="خيارات الإجابة">
                  {OPTION_KEYS.map((key) => {
                    const isSelected = answersByQuestionId[currentQuestion.id] === key;
                    return (
                      <OptionCard
                        key={key}
                        optionKey={key}
                        contentDir={isEnglishQuestion ? 'ltr' : 'rtl'}
                        arabicLabels={isGatDiagnostic && !isEnglishQuestion}
                        state={isSelected ? 'selected' : 'default'}
                        disabled={remainingSec === 0}
                        onClick={() => {
                          if (endsAtMs === null || diagnosticRemainingSeconds(endsAtMs) === 0) return;
                          setAnswersByQuestionId((prev) => ({ ...prev, [currentQuestion.id]: key }));
                        }}
                      >
                        <MathText
                          text={stripBackticks(getOptionText(currentQuestion, key))}
                          arabicNotation={isGatDiagnostic && !isEnglishQuestion}
                        />
                      </OptionCard>
                    );
                  })}
                </div>
              </CardContent>

              <CardFooter className="flex flex-wrap items-center justify-between gap-2.5">
                <Button
                  variant="outline"
                  size="md"
                  disabled={currentIndex === 0}
                  aria-label="السؤال السابق"
                  startIcon={<ChevronRight className="h-4 w-4" />}
                  onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
                >
                  السابق
                </Button>

                {remainingSec > 0 && currentIndex < questions.length - 1 ? (
                  <Button
                    variant="primary"
                    size="md"
                    aria-label="السؤال التالي"
                    endIcon={<ChevronLeft className="h-4 w-4" />}
                    onClick={() =>
                      setCurrentIndex((prev) => Math.min(questions.length - 1, prev + 1))
                    }
                  >
                    التالي
                  </Button>
                ) : (
                  <Button
                    variant="primary"
                    size="md"
                    data-testid="diagnostic-finish-btn"
                    startIcon={<CheckCircle2 className="h-4 w-4" />}
                    onClick={() => {
                      const unanswered = Math.max(
                        0,
                        questions.length - Object.keys(answersByQuestionId).length
                      );
                      if (unanswered > 0) {
                        setShowSubmitConfirm(true);
                        return;
                      }
                      void finishAndGrade();
                    }}
                  >
                    إنهاء وعرض النتيجة الفورية
                  </Button>
                )}
              </CardFooter>
            </Card>
            {showSubmitConfirm ? (
              <div
                className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
                onClick={() => setShowSubmitConfirm(false)}
              >
                <div
                  role="alertdialog"
                  aria-modal="true"
                  data-testid="diagnostic-submit-confirm"
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-w-md space-y-4 rounded-2xl border-2 border-amber-400 bg-white p-5 text-start shadow-2xl"
                >
                  <p className="text-sm font-black leading-relaxed text-amber-950">
                    لديك {Math.max(0, questions.length - Object.keys(answersByQuestionId).length)} سؤالاً غير مجاب. هل تريد تسليم الاختبار التشخيصي الآن؟
                  </p>
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowSubmitConfirm(false)}
                      className="inline-flex min-h-[42px] items-center rounded-xl border border-amber-300 bg-amber-50 px-4 text-xs font-extrabold text-amber-950 hover:bg-amber-100"
                    >
                      متابعة الحل
                    </button>
                    <button
                      type="button"
                      data-testid="diagnostic-confirm-submit-btn"
                      onClick={() => {
                        setShowSubmitConfirm(false);
                        void finishAndGrade();
                      }}
                      className="inline-flex min-h-[42px] items-center rounded-xl bg-emerald-600 px-5 text-xs font-extrabold text-white hover:bg-emerald-700"
                    >
                      تأكيد التسليم
                    </button>
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        ) : null}

        {/* Phase 3: Smart Result Screen */}
        {phase === 'result' && result ? (
          <div className="mx-auto max-w-2xl space-y-2.5 sm:space-y-5">
            <Card
              padding="lg"
              className="border-emerald-200 bg-gradient-to-b from-emerald-50/60 via-white to-white text-center shadow-sm"
            >
              <div className="space-y-3">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-sm">
                  <Award className="h-7 w-7" aria-hidden="true" />
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2">
                  <Badge variant="primary" size="md">
                    {result.examTitleAr}
                  </Badge>
                  <Badge variant="warning" size="md">
                    {fmtGat(`مؤشر تدريبي تقديري بناءً على ${result.totalQuestions} سؤالاً (ليس درجة رسمية)`)}
                  </Badge>
                </div>

                <div className="pt-1">
                  <p className="text-xs font-bold text-slate-500">نطاق تقديرك التدريبي</p>
                  <p className="mt-1 text-3xl font-extrabold text-slate-900 sm:text-4xl">
                    بين{' '}
                    <span className="font-en text-emerald-700">{fmtGat(String(result.scoreRangeMin))}</span> و{' '}
                    <span className="font-en text-emerald-700">{fmtGat(String(result.scoreRangeMax))}</span>
                    <span className="text-base font-semibold text-slate-400"> {fmtGat('/ 100')}</span>
                  </p>
                </div>

                <div className="mx-auto grid max-w-md grid-cols-2 gap-3 pt-2">
                  <div className="rounded-xl border border-slate-200 bg-white px-3 py-2.5">
                    <p className="text-xs text-slate-500">نسبة الدقة</p>
                    <p className="mt-0.5 font-en text-xl font-extrabold text-slate-900">
                      {fmtGat(`${result.accuracyPct}%`)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white px-3 py-2.5">
                    <p className="text-xs text-slate-500">الإجابات الصحيحة</p>
                    <p className="mt-0.5 font-en text-xl font-extrabold text-emerald-700">
                      {fmtGat(`${result.correctCount} / ${result.totalQuestions}`)}
                    </p>
                  </div>
                </div>
              </div>
            </Card>

            {/* Weakest 3 Skills */}
            <Card padding="md">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <TrendingDown className="h-5 w-5 text-rose-600" aria-hidden="true" />
                  <h2 className="text-base font-extrabold text-slate-900 sm:text-lg">
                    أضعف 3 مهارات تحتاج تركيزك الآن
                  </h2>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {result.weakestThreeSkills.map((sk, idx) => (
                  <div
                    key={sk.skill_id}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-start"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-700">
                          {fmtGat(String(idx + 1))}
                        </span>
                        <div>
                          <p className="text-sm font-bold text-slate-900">{stripAnswerHintSuffix(sk.skill_title_ar)}</p>
                          <p className="text-xs text-slate-500">
                            {fmtGat(`أجبت بشكل صحيح على ${sk.correct} من ${sk.total} أسئلة`)}
                          </p>
                        </div>
                      </div>

                      <Badge variant={sk.accuracy_pct < 50 ? 'danger' : 'warning'}>
                        {fmtGat(`الدقة ${sk.accuracy_pct}%`)}
                      </Badge>
                    </div>

                    <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                      <div
                        className={`h-full rounded-full ${
                          sk.accuracy_pct < 50 ? 'bg-rose-500' : 'bg-amber-500'
                        }`}
                        style={{ width: `${Math.max(8, sk.accuracy_pct)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            {/* Primary Conversion CTA */}
            <div className="space-y-3">
              <Button
                variant="primary"
                size="lg"
                fullWidth
                className="min-h-[54px] text-sm sm:text-base"
                startIcon={<UserPlus className="h-5 w-5" />}
                onClick={() => navigate(session ? '/dashboard' : '/register')}
              >
                {session
                  ? 'العودة إلى لوحة الطالب وتفعيل خطتك اليومية'
                  : 'سجّل مجاناً الآن لحفظ نتيجتك وتفعيل خطتك اليومية'}
              </Button>

              <Button
                variant="outline"
                fullWidth
                className="min-h-[46px]"
                startIcon={<RotateCcw className="h-4 w-4" />}
                onClick={() => setPhase('setup')}
              >
                إعادة التشخيص أو تجربة اختبار آخر
              </Button>

              {!session ? (
                <Button
                  variant="ghost"
                  fullWidth
                  className="min-h-[44px] text-slate-600"
                  onClick={() => navigate('/pricing')}
                >
                  المتابعة كضيف واستعراض الباقات
                </Button>
              ) : null}
            </div>
          </div>
        ) : null}
      </main>

      {phase !== 'running' ? <ComplianceFooter /> : null}
    </div>
  );
}