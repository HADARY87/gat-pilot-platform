import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Clock, Sparkles } from 'lucide-react';
import {
  evaluateMawhibaAnswer,
  fetchMawhibaQuestions,
  formatArabicUnansweredCount,
  formatMawhibaDomainLabel,
  formatMawhibaLevelLabel,
  formatMawhibaSkillLabel,
  MAWHIBA_OPTION_KEYS,
  normalizeOptionKey,
  recordMawhibaMistakes,
  type MawhibaOptionKey,
} from '../../services/mawhiba.service';
import { useAuth } from '../auth';
import { isMawhibaLabSkill, MawhibaMiniLab } from './MawhibaMiniLab';

interface MawhibaQuestionRow {
  id: string;
  level_id: 'L1' | 'L2' | 'L3';
  domain: string;
  sub_skill: string;
  batch_id?: string | null;
  language: 'ar' | 'en';
  stem: string;
  read_aloud_text: string | null;
  visual_spec?: { type?: string; sceneId?: string; svgPath?: string } | null;
  options: Record<MawhibaOptionKey, string>;
  correct_option: MawhibaOptionKey;
  discovery_explanation: string;
  gentle_feedback_by_option: Record<MawhibaOptionKey, string>;
}

function toArabicIndicDigits(text: string): string {
  const map = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  return text.replace(/[0-9]/g, (d) => map[Number(d)] ?? d);
}

function resolveMawhibaSvgUrl(
  spec?: { type?: string; sceneId?: string; svgPath?: string } | null
): string | null {
  const raw = spec?.svgPath?.trim();
  if (raw) {
    const file = raw.split(/[\\/]/).pop();
    if (file) return `/mawhiba/scenes/${file.endsWith('.svg') ? file : `${file}.svg`}`;
  }
  const sceneId = spec?.sceneId?.trim();
  if (sceneId) return `/mawhiba/scenes/${sceneId.endsWith('.svg') ? sceneId : `${sceneId}.svg`}`;
  return null;
}

const PILOT_SAMPLE_QUESTION: MawhibaQuestionRow = {
  id: 'MWB-L1-SCI-0001',
  level_id: 'L1',
  domain: 'MAWHIBA_SCI',
  sub_skill: 'gears_and_belts',
  batch_id: 'pilot-sample',
  language: 'ar',
  stem: 'إذا دار الترس الصغير المتشابك مع ترس أكبر منه، فأيهما يدور عدداً أكبر من الدورات في نفس الزمن؟',
  read_aloud_text: null,
  options: {
    A: 'الترس الصغير يدور دورات أكثر',
    B: 'الترس الكبير يدور دورات أكثر',
    C: 'يدور الاثنان نفس عدد الدورات',
    D: 'لا يتحرك الترس الكبير',
  },
  correct_option: 'A',
  discovery_explanation:
    'الترس الصغير يحتوي على أسنان أقل، لذلك يكمل دورة كاملة بينما يقطع الترس الكبير جزءاً من دورته فقط.',
  gentle_feedback_by_option: {
    A: 'رائع! اكتشفت أن الترس الأصغر أسرع في إكمال دوراته.',
    B: 'فكرة تستحق التجربة! تذكّر أن الترس الكبير أسنانه أكثر فيحتاج وقتاً أطول لإكمال دورة واحدة.',
    C: 'قريب جداً! يتساوى عدد الأسنان المارة فقط، لكن لأن الصغير أصغر فهو يكمل دورات أكثر.',
    D: 'محاولة طيبة! تشابك الأسنان ينقل الحركة مباشرةً من الترس الصغير إلى الكبير.',
  },
};

const LEVEL_DURATION_MIN: Record<'L1' | 'L2' | 'L3', number> = {
  L1: 103,
  L2: 120,
  L3: 168,
};
const LEVEL_OFFICIAL_COUNT: Record<'L1' | 'L2' | 'L3', number> = {
  L1: 64,
  L2: 96,
  L3: 120,
};

function formatTimer(totalSec: number): string {
  const safe = Math.max(0, totalSec);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function MawhibaPracticePage() {
  const { user } = useAuth();
  const recordedMistakeIdsRef = useRef<Set<string>>(new Set());
  const [searchParams] = useSearchParams();
  const rawLevel = (searchParams.get('level') ?? 'L1').toUpperCase();
  const level: 'L1' | 'L2' | 'L3' =
    rawLevel === 'L2' || rawLevel === 'L3' ? rawLevel : 'L1';
  const mode = (searchParams.get('mode') ?? 'sprint').toLowerCase();
  const isCbt = mode === 'cbt';
  const domain = searchParams.get('domain')?.trim() || '';
  const targetQuestionId = searchParams.get('questionId')?.trim() || '';

  const [questions, setQuestions] = useState<MawhibaQuestionRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [usedFallback, setUsedFallback] = useState(false);
  const [fallbackReason, setFallbackReason] = useState<string | null>(null);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, MawhibaOptionKey>>({});
  const [cbtSubmitted, setCbtSubmitted] = useState(false);
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);
  const [remainingSec, setRemainingSec] = useState(LEVEL_DURATION_MIN[level] * 60);

  useEffect(() => {
    setQuestions([]);
    setIsLoading(true);
    setRemainingSec(LEVEL_DURATION_MIN[level] * 60);
    setCbtSubmitted(false);
    setShowSubmitConfirm(false);
    setAnswers({});
    setIndex(0);
    recordedMistakeIdsRef.current = new Set();
  }, [level, mode, domain, targetQuestionId]);

  useEffect(() => {
    if (!isCbt || cbtSubmitted) return;
    const id = window.setInterval(() => {
      setRemainingSec((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [isCbt, cbtSubmitted]);

  useEffect(() => {
    let active = true;
    async function load() {
      setIsLoading(true);
      try {
        const { data, error } = await fetchMawhibaQuestions({
          level,
          domain,
          questionId: targetQuestionId || undefined,
          limit: targetQuestionId ? 1 : mode === 'sprint' ? 5 : isCbt ? LEVEL_OFFICIAL_COUNT[level] : 20,
        });
        if (!active) return;
        if (error) {
          console.error('[Mawhiba] fetchMawhibaQuestions failed:', error);
          setFallbackReason(error.message || 'Supabase query error');
          setQuestions([PILOT_SAMPLE_QUESTION]);
          setUsedFallback(true);
          return;
        }
        if (!data || data.length === 0) {
          setFallbackReason(`No published rows found for level=${level}${domain ? `, domain=${domain}` : ''}`);
          setQuestions([PILOT_SAMPLE_QUESTION]);
          setUsedFallback(true);
          return;
        }
        const normalizedRows = (data as unknown as MawhibaQuestionRow[]).map((row) => ({
          ...row,
          correct_option: normalizeOptionKey(row.correct_option) ?? row.correct_option,
        }));
        setFallbackReason(null);
        setQuestions(normalizedRows);
        setUsedFallback(false);
      } catch (err) {
        if (!active) return;
        const msg = err instanceof Error ? err.message : String(err);
        console.error('[Mawhiba] unexpected fetch error:', msg);
        setFallbackReason(msg);
        setQuestions([PILOT_SAMPLE_QUESTION]);
        setUsedFallback(true);
      } finally {
        if (active) setIsLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [level, domain, mode, isCbt, targetQuestionId]);

  const current = questions[index] ?? PILOT_SAMPLE_QUESTION;
  const selected = answers[current.id] ?? null;
  const evalResult = useMemo(
    () => (selected ? evaluateMawhibaAnswer(current, selected) : null),
    [current, selected]
  );
  const canonicalCorrectKey = normalizeOptionKey(current.correct_option) ?? current.correct_option;
  const isCorrect = evalResult?.isCorrect ?? false;
  const showFeedback = !isCbt && evalResult !== null;
  const touchTargetClass = level === 'L1' ? 'min-h-[52px]' : 'min-h-[44px]';
  const fmtAr = (text: string) =>
    current.language === 'ar' ? toArabicIndicDigits(text) : text;

  const modeLabel = useMemo(() => {
    if (mode === 'diagnostic') return 'تشخيص سريع';
    if (isCbt) return 'محاكي الاختبار الرسمي';
    return 'جولة سريعة';
  }, [mode, isCbt]);

  const cbtScore = useMemo(
    () =>
      questions.reduce((acc, q) => {
        const res = evaluateMawhibaAnswer(q, answers[q.id]);
        return acc + (res?.isCorrect ? 1 : 0);
      }, 0),
    [questions, answers]
  );

  const unansweredCount = useMemo(
    () => questions.filter((q) => !answers[q.id]).length,
    [questions, answers]
  );

  const toMistakeInput = (
    q: MawhibaQuestionRow,
    chosenKey: MawhibaOptionKey,
    correctKey: MawhibaOptionKey
  ) => ({
    question_id: q.id,
    level_id: q.level_id,
    sub_skill: q.sub_skill ?? null,
    batch_id: q.batch_id ?? null,
    chosen_option: chosenKey,
    correct_option: correctKey,
  });

  const handleSelectOption = (key: MawhibaOptionKey) => {
    const res = evaluateMawhibaAnswer(current, key);
    if (!res) return;
    setAnswers((prev) => ({ ...prev, [current.id]: res.selectedKey }));
    // Sprint/diagnostic: record wrong answers once per question per session using canonical keys.
    if (
      !isCbt &&
      !usedFallback &&
      user?.id &&
      !res.isCorrect &&
      !recordedMistakeIdsRef.current.has(current.id)
    ) {
      recordedMistakeIdsRef.current.add(current.id);
      void recordMawhibaMistakes(user.id, [
        toMistakeInput(current, res.selectedKey, res.correctKey),
      ]);
    }
  };

  const handleCbtSubmit = () => {
    setShowSubmitConfirm(false);
    setCbtSubmitted(true);
    if (!usedFallback && user?.id) {
      const wrong = questions.flatMap((q) => {
        if (recordedMistakeIdsRef.current.has(q.id)) return [];
        const res = evaluateMawhibaAnswer(q, answers[q.id]);
        if (!res || res.isCorrect) return [];
        recordedMistakeIdsRef.current.add(q.id);
        return [toMistakeInput(q, res.selectedKey, res.correctKey)];
      });
      if (wrong.length > 0) {
        void recordMawhibaMistakes(user.id, wrong);
      }
    }
  };

  const requestCbtSubmit = () => {
    if (unansweredCount > 0) {
      setShowSubmitConfirm(true);
      return;
    }
    handleCbtSubmit();
  };

  return (
    <div dir="rtl" className="min-h-screen bg-indigo-50/35 px-3 py-4 sm:px-6 sm:py-8">
      <div className="mx-auto max-w-2xl space-y-4">
        <header className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-indigo-200 bg-white px-4 py-3 shadow-xs">
          <div className="flex items-center gap-2">
            <Link
              to="/tracks"
              className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-indigo-100 bg-indigo-50 px-3 text-xs font-extrabold text-[#4F46E5] hover:bg-indigo-100"
            >
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
              <span>المسارات</span>
            </Link>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-extrabold text-[#4F46E5]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>موهبة · {formatMawhibaLevelLabel(level)} · {targetQuestionId ? 'مراجعة سؤال' : modeLabel}</span>
            </span>
          </div>

          {isCbt && !cbtSubmitted ? (
            <div className="flex items-center gap-2">
              <span
                data-testid="mawhiba-cbt-timer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-xs font-extrabold text-slate-900 tabular-nums"
              >
                <Clock className="h-3.5 w-3.5 text-[#4F46E5]" aria-hidden="true" />
                <bdi dir="ltr">{toArabicIndicDigits(formatTimer(remainingSec))}</bdi>
              </span>
              <button
                type="button"
                data-testid="mawhiba-cbt-header-submit"
                onClick={requestCbtSubmit}
                className="inline-flex min-h-[38px] items-center rounded-xl bg-emerald-600 px-3.5 text-xs font-extrabold text-white transition hover:bg-emerald-700"
              >
                تسليم الاختبار
              </button>
            </div>
          ) : null}
        </header>

        {isLoading ? (
          <section className="rounded-3xl border border-indigo-200/80 bg-white p-8 text-center shadow-xs">
            <p className="text-sm font-extrabold text-[#4F46E5]">جارٍ تحميل الأسئلة…</p>
          </section>
        ) : isCbt && cbtSubmitted ? (
          <section
            data-testid="mawhiba-cbt-result"
            className="space-y-3 rounded-3xl border border-emerald-200 bg-white p-6 text-center shadow-xs"
          >
            <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" aria-hidden="true" />
            <h1 className="text-xl font-black text-slate-900">تم تسليم الاختبار</h1>
            <p className="text-sm font-bold text-slate-700">
              الدرجة: {toArabicIndicDigits(`${cbtScore} / ${questions.length}`)}
            </p>
            <div className="space-y-3 pt-2 text-start" data-testid="mawhiba-cbt-review">
              <h2 className="text-base font-black text-slate-900">مراجعة الأسئلة</h2>
              {questions.map((q, qi) => {
                const chosen = answers[q.id] ?? null;
                const qEval = chosen ? evaluateMawhibaAnswer(q, chosen) : null;
                const qCorrectKey = normalizeOptionKey(q.correct_option) ?? q.correct_option;
                const fmtQ = (text: string) =>
                  q.language === 'ar' ? toArabicIndicDigits(text) : text;
                return (
                  <article
                    key={q.id}
                    className="space-y-2 rounded-2xl border border-slate-200 bg-slate-50/60 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
                      <span className="text-indigo-800">
                        سؤال {fmtQ(String(qi + 1))}
                      </span>
                      <span className="text-[11px] font-bold text-slate-600">
                        {formatMawhibaDomainLabel(q.domain)} · {formatMawhibaSkillLabel(q.sub_skill)}
                      </span>
                    </div>
                    <p className="text-sm font-black leading-relaxed text-slate-900">
                      {fmtQ(q.stem)}
                    </p>
                    <div className="grid grid-cols-1 gap-1.5">
                      {MAWHIBA_OPTION_KEYS.map((key) => {
                        const isAnswer = key === qCorrectKey;
                        const isChosen = qEval?.selectedKey === key;
                        let cls = 'border-slate-200 bg-white text-slate-700';
                        if (isAnswer) cls = 'border-emerald-500 bg-emerald-50 text-emerald-950';
                        else if (isChosen) cls = 'border-amber-400 bg-amber-50 text-amber-950';
                        return (
                          <div
                            key={key}
                            className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold ${cls}`}
                          >
                            <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-white text-[11px] font-black text-[#4F46E5] ring-1 ring-indigo-100">
                              {key}
                            </span>
                            <span className="leading-snug">{fmtQ(q.options[key])}</span>
                            {isChosen ? (
                              <span className="ms-auto text-[11px] font-extrabold">إجابتك</span>
                            ) : null}
                            {isAnswer ? (
                              <span className="ms-auto text-[11px] font-extrabold text-emerald-700">
                                الإجابة الصحيحة
                              </span>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                    {qEval === null ? (
                      <span
                        data-testid={`mawhiba-unanswered-${q.id}`}
                        className="inline-flex items-center rounded-full border border-amber-300 bg-amber-100 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-950"
                      >
                        لم تتم الإجابة
                      </span>
                    ) : null}
                    {qEval !== null && !qEval.isCorrect ? (
                      <p className="text-xs font-bold leading-relaxed text-slate-900">
                        {fmtQ(qEval.feedbackText)}
                      </p>
                    ) : null}
                    <p className="text-xs font-semibold leading-relaxed text-slate-800">
                      <strong className="text-slate-950">اكتشاف الفكرة:</strong>{' '}
                      {fmtQ(q.discovery_explanation)}
                    </p>
                    {isMawhibaLabSkill(q.sub_skill) ? (
                      <details
                        data-testid={`mawhiba-cbt-lab-toggle-${q.id}`}
                        className="rounded-xl border border-indigo-200 bg-white/90 p-2.5"
                      >
                        <summary className="cursor-pointer text-xs font-extrabold text-[#4F46E5]">
                          جرّب المختبر التفاعلي لهذا السؤال
                        </summary>
                        <MawhibaMiniLab subSkill={q.sub_skill} />
                      </details>
                    ) : null}
                  </article>
                );
              })}
            </div>
            <Link
              to="/tracks"
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#4F46E5] px-5 text-sm font-extrabold text-white hover:bg-indigo-700"
            >
              العودة للمسارات
            </Link>
          </section>
        ) : (
          <section className="space-y-4 rounded-3xl border border-indigo-200/80 bg-white p-5 shadow-xs sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-indigo-700">
              <span>
                سؤال {fmtAr(String(index + 1))} من {fmtAr(String(questions.length))}
              </span>
              {isCbt && !usedFallback && questions.length < LEVEL_OFFICIAL_COUNT[level] ? (
                <span
                  data-testid="mawhiba-cbt-shortfall-note"
                  className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-900"
                >
                  المتاح حالياً: {fmtAr(String(questions.length))} / {fmtAr(String(LEVEL_OFFICIAL_COUNT[level]))}
                </span>
              ) : null}
              {usedFallback ? (
                <span
                  title={fallbackReason ?? undefined}
                  className="rounded-lg bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-950"
                >
                  نموذج تجريبي — {formatMawhibaSkillLabel(current.sub_skill)}
                </span>
              ) : (
                <span className="text-[11px] font-bold text-slate-700">
                  {formatMawhibaDomainLabel(current.domain)} · {formatMawhibaSkillLabel(current.sub_skill)}
                </span>
              )}
            </div>

            {isCbt && questions.length > 1 ? (
              <div className="flex flex-wrap gap-1.5" aria-label="التنقل بين الأسئلة">
                {questions.map((q, i) => {
                  const answered = Boolean(answers[q.id]);
                  const active = i === index;
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => setIndex(i)}
                      className={`h-8 w-8 rounded-lg border text-xs font-extrabold transition ${
                        active
                          ? 'border-[#4F46E5] bg-[#4F46E5] text-white'
                          : answered
                            ? 'border-indigo-300 bg-indigo-50 text-[#4F46E5]'
                            : 'border-slate-200 bg-white text-slate-600'
                      }`}
                    >
                      {toArabicIndicDigits(String(i + 1))}
                    </button>
                  );
                })}
              </div>
            ) : null}

            <h1 className="text-base font-black leading-relaxed text-slate-900 sm:text-lg">
              {fmtAr(current.stem)}
            </h1>

            {resolveMawhibaSvgUrl(current.visual_spec) ? (
              <img
                src={resolveMawhibaSvgUrl(current.visual_spec)!}
                alt=""
                className="max-h-56 mx-auto rounded-lg bg-white p-2 border border-slate-200"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
              />
            ) : null}

            <div className="grid grid-cols-1 gap-2.5">
              {MAWHIBA_OPTION_KEYS.map((key) => {
                const picked = selected === key;
                const isAnswer = key === canonicalCorrectKey;
                let cardClass =
                  'border-slate-200 bg-slate-50/60 text-slate-900 hover:border-[#4F46E5]/50 hover:bg-indigo-50/40';
                if (isCbt) {
                  if (picked) {
                    cardClass = 'border-[#4F46E5] bg-indigo-50 text-indigo-950';
                  }
                } else if (selected !== null) {
                  if (picked && isAnswer) {
                    cardClass = 'border-emerald-500 bg-emerald-50 text-emerald-950';
                  } else if (picked && !isAnswer) {
                    cardClass = 'border-amber-400 bg-amber-50 text-amber-950';
                  } else if (isAnswer) {
                    cardClass = 'border-emerald-300 bg-emerald-50/50 text-emerald-900';
                  }
                }

                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => handleSelectOption(key)}
                    className={`flex w-full ${touchTargetClass} items-center gap-3 rounded-2xl border px-4 py-3 text-start text-sm font-bold transition ${cardClass}`}
                  >
                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white text-xs font-black text-[#4F46E5] ring-1 ring-indigo-100">
                      {key}
                    </span>
                    <span className="leading-snug">{fmtAr(current.options[key])}</span>
                  </button>
                );
              })}
            </div>

            {isCbt ? (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <button
                  type="button"
                  disabled={index === 0}
                  onClick={() => setIndex((i) => Math.max(0, i - 1))}
                  className="inline-flex min-h-[42px] items-center rounded-xl border border-slate-200 bg-white px-4 text-xs font-extrabold text-slate-700 disabled:opacity-40"
                >
                  السابق
                </button>
                {index < questions.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setIndex((i) => Math.min(questions.length - 1, i + 1))}
                    className="inline-flex min-h-[42px] items-center rounded-xl bg-[#4F46E5] px-5 text-xs font-extrabold text-white hover:bg-indigo-700"
                  >
                    التالي
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={requestCbtSubmit}
                    className="inline-flex min-h-[42px] items-center rounded-xl bg-emerald-600 px-5 text-xs font-extrabold text-white hover:bg-emerald-700"
                  >
                    تسليم الاختبار
                  </button>
                )}
              </div>
            ) : null}

            {showSubmitConfirm && isCbt && !cbtSubmitted ? (
              <div
                className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
                onClick={() => setShowSubmitConfirm(false)}
              >
                <div
                  role="alertdialog"
                  aria-modal="true"
                  data-testid="mawhiba-cbt-submit-confirm"
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-w-md space-y-4 rounded-2xl border-2 border-amber-400 bg-white p-5 text-start shadow-2xl"
                >
                  <p className="text-sm font-black leading-relaxed text-amber-950">
                    لديك {formatArabicUnansweredCount(unansweredCount)}. هل تريد تسليم الاختبار الآن؟
                  </p>
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <button
                      type="button"
                      data-testid="mawhiba-cbt-continue-btn"
                      onClick={() => setShowSubmitConfirm(false)}
                      className="inline-flex min-h-[42px] items-center rounded-xl border border-amber-300 bg-amber-50 px-4 text-xs font-extrabold text-amber-950 hover:bg-amber-100"
                    >
                      متابعة الحل
                    </button>
                    <button
                      type="button"
                      data-testid="mawhiba-cbt-confirm-submit-btn"
                      onClick={handleCbtSubmit}
                      className="inline-flex min-h-[42px] items-center rounded-xl bg-emerald-600 px-5 text-xs font-extrabold text-white hover:bg-emerald-700"
                    >
                      تأكيد التسليم
                    </button>
                  </div>
                </div>
              </div>
            ) : null}

            {showFeedback && evalResult ? (
              <div
                data-testid="mawhiba-gentle-feedback"
                className={`space-y-2 rounded-2xl border p-4 text-sm ${
                  isCorrect
                    ? 'border-emerald-200 bg-emerald-50/70 text-emerald-950'
                    : 'border-indigo-200 bg-indigo-50/70 text-slate-900'
                }`}
              >
                <div className={`flex items-center gap-2 font-extrabold ${isCorrect ? 'text-emerald-900' : 'text-indigo-950'}`}>
                  {isCorrect ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                  ) : (
                    <Sparkles className="h-4 w-4 text-indigo-700" aria-hidden="true" />
                  )}
                  <span>{fmtAr(evalResult.feedbackText)}</span>
                </div>
                {!isCorrect ? (
                  <p className="text-xs font-extrabold text-emerald-950">
                    الإجابة الصحيحة: {evalResult.correctKey} ({fmtAr(evalResult.correctText)})
                  </p>
                ) : null}
                <p className="text-xs font-semibold leading-relaxed text-slate-900">
                  <strong className="text-slate-950">اكتشاف الفكرة:</strong>{' '}
                  {fmtAr(current.discovery_explanation)}
                </p>
                <MawhibaMiniLab subSkill={current.sub_skill} />
                {index < questions.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setIndex((i) => i + 1)}
                    className={`mt-1 inline-flex ${touchTargetClass} items-center justify-center rounded-xl bg-[#4F46E5] px-5 text-sm font-extrabold text-white hover:bg-indigo-700`}
                  >
                    السؤال التالي
                  </button>
                ) : (
                  <Link
                    to="/tracks"
                    className={`mt-1 inline-flex ${touchTargetClass} items-center justify-center rounded-xl bg-emerald-600 px-5 text-sm font-extrabold text-white hover:bg-emerald-700`}
                  >
                    إنهاء الجولة والعودة للمسارات
                  </Link>
                )}
              </div>
            ) : null}
          </section>
        )}
      </div>
    </div>
  );
}
export default MawhibaPracticePage;
