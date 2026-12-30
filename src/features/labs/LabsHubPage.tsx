import React, { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Lightbulb,
  RotateCcw,
  Target,
} from 'lucide-react';
import { clampFiniteNumber } from '../../lib/questionRenderGuard';
import {
  getDeepLinkParent,
  goBackOneStep,
  type BackNavState,
} from '../../lib/backNavigation';
import { RICH_MODEL_LABS } from './richModelLabs.data';
import { RichModelLabView } from './RichModelLabView';
import { SURGICAL_SAMPLE_LABS } from './surgicalSamples.data';
import { SurgicalSampleLabView } from './SurgicalSampleLabView';
import { REGISTERED_SKILL_LABS } from '../quiz-engine/labs/registry';
import { shuffleOptionsDeterministic } from '../quiz-engine/labs/tahsiliPhysicsLabs';
import { LabVisualPreview } from '../quiz-engine/labs/LabVisualPreview';
import {
  getInitialLabValues,
  type LabControlValues,
  type LabSkillDefinition,
} from '../quiz-engine/labs/types';
import {
  TAHSILI_MATH_LAB_EXTRAS,
  markLabCompleted,
  readCompletedLabs,
  LABS_PROGRESS_STORAGE_KEY,
} from './LabChallenges';
import { LabFormulaLtr, LabInlineText } from './labMathText';

interface LabStudioViewProps {
  lab: LabSkillDefinition;
  completedIds: readonly string[];
  backLabel: string;
  onComplete: (labId: string) => void;
  onBack: () => void;
}

const LabStudioView: React.FC<LabStudioViewProps> = ({
  lab,
  completedIds,
  backLabel,
  onComplete,
  onBack,
}) => {
  const extras = TAHSILI_MATH_LAB_EXTRAS[lab.id];
  const [values, setValues] = useState<LabControlValues>(() => getInitialLabValues(lab));
  const [showHint, setShowHint] = useState(false);
  const [showRule, setShowRule] = useState(false);
  const [predictionChoice, setPredictionChoice] = useState<number | null>(null);
  const [hasObserved, setHasObserved] = useState(false);
  const [selectedCheckIndex, setSelectedCheckIndex] = useState<number | null>(null);
  const [attemptSeed, setAttemptSeed] = useState<number>(() => Math.floor(Math.random() * 1_000_000) + 1);

  const controlsLocked = Boolean(lab.prediction && predictionChoice === null);

  useEffect(() => {
    setValues(getInitialLabValues(lab));
    setShowHint(false);
    setShowRule(false);
    setPredictionChoice(null);
    setHasObserved(false);
    setSelectedCheckIndex(null);
    setAttemptSeed((s) => s + 1);
  }, [lab]);

  const shuffledPrediction = useMemo(() => {
    if (!lab.prediction) return null;
    const shuffled = shuffleOptionsDeterministic(
      lab.prediction.choices,
      lab.prediction.correctIndex,
      `${lab.id}|pred-attempt:${attemptSeed}`
    );
    const choices: readonly [string, string, string] = [
      shuffled.options[0],
      shuffled.options[1],
      shuffled.options[2],
    ];
    const correctIndex: 0 | 1 | 2 =
      shuffled.correctIndex === 1 ? 1 : shuffled.correctIndex === 2 ? 2 : 0;
    return {
      ...lab.prediction,
      choices,
      correctIndex,
    };
  }, [lab.id, lab.prediction, attemptSeed]);

  useEffect(() => {
    setSelectedCheckIndex(null);
  }, [values]);

  const output = useMemo(() => {
    try {
      const raw = lab.compute(values);
      if (!raw?.checkQuestion) return raw;
      const shuffled = shuffleOptionsDeterministic(
        raw.checkQuestion.options,
        raw.checkQuestion.correctIndex,
        `${lab.id}|attempt:${attemptSeed}|${raw.checkQuestion.promptAr}`
      );
      return {
        ...raw,
        checkQuestion: {
          ...raw.checkQuestion,
          options: shuffled.options,
          correctIndex: shuffled.correctIndex,
        },
      };
    } catch {
      return null;
    }
  }, [lab, values, attemptSeed]);

  const isChallengeSolved = useMemo(() => {
    if (!extras) return false;
    try {
      return extras.challenge.check(values);
    } catch {
      return false;
    }
  }, [extras, values]);

  const isAlreadyCompleted = completedIds.includes(lab.id);

  useEffect(() => {
    if (isChallengeSolved && !isAlreadyCompleted) {
      onComplete(lab.id);
    }
  }, [isChallengeSolved, isAlreadyCompleted, lab.id, onComplete]);

  return (
    <div className="space-y-3 sm:space-y-4">
      {/* Mobile-first top bar: large back target + completion badge */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-extrabold text-slate-700 transition active:scale-[0.98] hover:bg-slate-50 sm:text-sm"
        >
          <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{backLabel}</span>
        </button>

        {isAlreadyCompleted || isChallengeSolved ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1.5 text-xs font-extrabold text-emerald-900">
            <CheckCircle2 className="h-3.5 w-3.5 text-[#059669]" aria-hidden="true" />
            <span>مكتمل</span>
          </span>
        ) : null}
      </div>

      {/* Main Single-Lab Studio Card */}
      <div className="rounded-2xl border border-emerald-200/80 bg-white p-3.5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-2.5 pb-3.5 sm:pb-4">
          <div className="min-w-0 flex-1 space-y-1">
            <h1 className="text-lg font-black leading-snug text-slate-900 sm:text-2xl">
              {lab.titleAr}
            </h1>
            <p className="text-xs leading-relaxed text-slate-600 sm:text-sm">
              <LabInlineText text={lab.summaryAr} />
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setValues(getInitialLabValues(lab));
              setPredictionChoice(null);
              setSelectedCheckIndex(null);
              setAttemptSeed((s) => s + 1);
            }}
            className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 transition active:scale-[0.98] hover:bg-slate-100"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>إعادة ضبط</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-5">
          {/* Interactive Stage */}
          <div className="min-w-0 space-y-3 lg:col-span-7 sm:space-y-3.5">
            {/* Step 1: Predict Before Manipulating (shuffled per attempt) */}
            {shuffledPrediction ? (
              <div
                data-testid="lab-prediction-gate"
                className={`space-y-2 rounded-2xl border p-3.5 ${
                  predictionChoice === null
                    ? 'border-amber-300 bg-amber-50/80'
                    : 'border-emerald-200 bg-emerald-50/50'
                }`}
              >
                <div className="text-xs font-extrabold text-slate-900">
                  {predictionChoice === null
                    ? '١. توقّع الظاهرة أولاً قبل تحريك المشهد:'
                    : '✓ تم تسجيل توقّعك — اختبره الآن في المشهد:'}
                </div>
                <p className="text-xs font-semibold leading-relaxed text-slate-800 sm:text-sm">
                  <LabInlineText text={shuffledPrediction.promptAr} />
                </p>
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
                  {shuffledPrediction.choices.map((choice, idx) => {
                    const picked = predictionChoice === idx;
                    const correct = idx === shuffledPrediction.correctIndex;
                    return (
                      <button
                        key={`${attemptSeed}-${idx}-${choice}`}
                        type="button"
                        onClick={() => setPredictionChoice(idx)}
                        className={`min-h-[40px] rounded-xl border px-2.5 py-2 text-xs font-bold transition ${
                          predictionChoice === null
                            ? 'border-amber-200 bg-white text-slate-800 hover:border-amber-400 hover:bg-amber-50'
                            : picked
                              ? correct
                                ? 'border-emerald-500 bg-emerald-100 text-emerald-950'
                                : 'border-rose-400 bg-rose-50 text-rose-900'
                              : 'border-slate-200 bg-white/60 text-slate-500'
                        }`}
                      >
                        <LabInlineText text={choice} />
                      </button>
                    );
                  })}
                </div>
                {predictionChoice !== null ? (
                  <p className="rounded-lg bg-white/85 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700">
                    <LabInlineText text={shuffledPrediction.revealAr} />
                  </p>
                ) : null}
              </div>
            ) : null}

            {/* Primary Animated Phenomenon Visual Stage (hidden until prediction answered) */}
            {!controlsLocked && output?.visual ? (
              lab.subject === 'gat-verbal' ? (
                <div
                  data-testid="verbal-scene-card"
                  className="mx-auto w-full rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4 text-right"
                >
                  <div className="mb-1 text-[11px] font-extrabold text-emerald-800">
                    المشهد اللفظي
                  </div>
                  <p className="text-sm font-black leading-relaxed text-slate-900">
                    <LabInlineText text={output.resultValueLtr} />
                  </p>
                </div>
              ) : (
                <div className="mx-auto w-full max-w-[360px] sm:max-w-md">
                  <LabVisualPreview visual={output.visual} />
                </div>
              )
            ) : null}

            {/* Secondary Compact Formula + Live Reading Strip (hidden until prediction answered) */}
            {!controlsLocked && output ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-2 text-xs">
                {hasObserved ? (
                  <LabFormulaLtr
                    text={output.formulaLtr}
                    className="text-xs font-semibold text-slate-600"
                  />
                ) : (
                  <span className="text-[11px] font-bold text-amber-800">
                    حرّك المشهد وراقب الظاهرة أولاً لإظهار القانون
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-white px-2.5 py-1 font-extrabold text-emerald-900">
                  <span className="text-[11px] text-emerald-700">
                    <LabInlineText text={output.resultLabelAr} />:
                  </span>
                  <LabFormulaLtr text={output.resultValueLtr} className="tabular-nums" />
                </span>
              </div>
            ) : null}

            {/* Touch-Friendly Controls (hidden until prediction is chosen) */}
            {!controlsLocked ? (
            <div
              className="grid grid-cols-1 gap-3.5 rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 sm:grid-cols-2 sm:p-4"
            >
              {lab.controls.map((ctrl) => {
                if (ctrl.kind === 'slider') {
                  const current =
                    typeof values[ctrl.id] === 'number'
                      ? (values[ctrl.id] as number)
                      : ctrl.defaultValue;
                  return (
                    <label key={ctrl.id} className="flex min-w-0 flex-col gap-1.5">
                      <span className="flex items-center justify-between gap-2 text-xs font-bold text-slate-800 sm:text-[13px]">
                        <LabInlineText text={ctrl.labelAr} />
                        <bdi
                          dir="ltr"
                          style={{ unicodeBidi: 'isolate' }}
                          className="rounded border border-emerald-200 bg-white px-2 py-0.5 font-mono text-xs text-emerald-800 tabular-nums"
                        >
                          {current}
                          {ctrl.unit ?? ''}
                        </bdi>
                      </span>
                      <input
                        type="range"
                        min={ctrl.min}
                        max={ctrl.max}
                        step={ctrl.step}
                        value={clampFiniteNumber(current, ctrl.defaultValue, ctrl.min, ctrl.max)}
                        onChange={(e) => {
                          setHasObserved(true);
                          setValues((prev) => ({
                            ...prev,
                            [ctrl.id]: clampFiniteNumber(
                              e.target.value,
                              ctrl.defaultValue,
                              ctrl.min,
                              ctrl.max
                            ),
                          }));
                        }}
                        className="h-7 w-full cursor-pointer accent-[#059669] touch-pan-x"
                      />
                    </label>
                  );
                }

                if (ctrl.kind === 'choice') {
                  const selected =
                    typeof values[ctrl.id] === 'string'
                      ? (values[ctrl.id] as string)
                      : ctrl.defaultValue;
                  return (
                    <div key={ctrl.id} className="flex min-w-0 flex-col gap-1.5 sm:col-span-2">
                      <span className="text-xs font-bold text-slate-800 sm:text-[13px]">
                        <LabInlineText text={ctrl.labelAr} />
                      </span>
                      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
                        {ctrl.options.map((opt) => {
                          const isActive = selected === opt.value;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              aria-pressed={isActive}
                              onClick={() => {
                                setHasObserved(true);
                                setValues((prev) => ({ ...prev, [ctrl.id]: opt.value }));
                              }}
                              className={`min-h-[42px] rounded-xl border px-3 py-2 text-xs font-bold transition active:scale-[0.98] sm:min-w-[88px] sm:flex-1 ${
                                isActive
                                  ? 'border-[#059669] bg-[#059669] text-white'
                                  : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-300 hover:bg-emerald-50'
                              }`}
                            >
                              <LabInlineText text={opt.labelAr} />
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                }

                const active =
                  typeof values[ctrl.id] === 'boolean'
                    ? (values[ctrl.id] as boolean)
                    : ctrl.defaultValue;
                return (
                  <div key={ctrl.id} className="flex min-w-0 flex-col gap-1.5">
                    <span className="text-xs font-bold text-slate-800 sm:text-[13px]">
                      <LabInlineText text={ctrl.labelAr} />
                    </span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setValues((prev) => ({ ...prev, [ctrl.id]: false }))}
                        className={`min-h-[42px] flex-1 rounded-xl border px-2.5 py-2 text-xs font-bold transition active:scale-[0.98] ${
                          !active
                            ? 'border-[#059669] bg-[#059669] text-white'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-emerald-50'
                        }`}
                      >
                        <LabInlineText text={ctrl.offLabelAr} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setValues((prev) => ({ ...prev, [ctrl.id]: true }))}
                        className={`min-h-[42px] flex-1 rounded-xl border px-2.5 py-2 text-xs font-bold transition active:scale-[0.98] ${
                          active
                            ? 'border-[#059669] bg-[#059669] text-white'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-emerald-50'
                        }`}
                      >
                        <LabInlineText text={ctrl.onLabelAr} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
            ) : null}

            {/* Compact Quick Presets */}
            {extras && extras.presets.length > 0 ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-slate-500">أمثلة سريعة:</span>
                {extras.presets.map((preset) => (
                  <button
                    key={preset.labelAr}
                    type="button"
                    onClick={() => setValues({ ...getInitialLabValues(lab), ...preset.values })}
                    className="min-h-[36px] rounded-xl border border-emerald-200 bg-white px-3 py-1.5 text-xs font-bold text-emerald-900 transition active:scale-[0.98] hover:border-[#059669] hover:bg-emerald-50"
                  >
                    <LabInlineText text={preset.labelAr} />
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          {/* Focused Side Column: Challenge + Collapsible Rule/Trap */}
          <div className="min-w-0 space-y-3 lg:col-span-5 sm:space-y-3.5">
            {extras ? (
              <div
                className={`space-y-2.5 rounded-2xl border p-4 transition ${
                  isChallengeSolved
                    ? 'border-emerald-400 bg-emerald-50'
                    : 'border-amber-200 bg-amber-50/70'
                }`}
              >
                <div
                  className={`inline-flex items-center gap-1.5 text-xs font-extrabold ${
                    isChallengeSolved ? 'text-emerald-900' : 'text-amber-900'
                  }`}
                >
                  {isChallengeSolved ? (
                    <CheckCircle2 className="h-4 w-4 text-[#059669]" aria-hidden="true" />
                  ) : (
                    <Target className="h-4 w-4 text-amber-600" aria-hidden="true" />
                  )}
                  <span>{isChallengeSolved ? 'أحسنت! أتقنت التحدي' : 'تحدّي سريع'}</span>
                </div>
                <p className="text-sm font-semibold leading-relaxed text-slate-800">
                  <LabInlineText text={extras.challenge.promptAr} />
                </p>
                {isChallengeSolved ? (
                  <button
                    type="button"
                    onClick={onBack}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#059669] px-4 py-2.5 text-xs font-extrabold text-white transition active:scale-[0.98] hover:bg-emerald-700 sm:text-sm"
                  >
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    <span>تمام! ارجع للمهارة</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowHint((prev) => !prev)}
                    className="inline-flex min-h-[36px] items-center gap-1 text-xs font-bold text-amber-800 underline underline-offset-2 hover:text-amber-950"
                  >
                    <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{showHint ? 'إخفاء التلميح' : 'تلميح'}</span>
                  </button>
                )}
                {showHint && !isChallengeSolved ? (
                  <p className="rounded-xl border border-amber-200 bg-white/85 px-3 py-2 text-xs leading-relaxed text-slate-700">
                    <LabInlineText text={extras.challenge.hintAr} />
                  </p>
                ) : null}
              </div>
            ) : null}

            {/* Dynamic Check Question from Student's Chosen Values (Physics & Interactive Labs) */}
            {output?.checkQuestion ? (
              <div className="space-y-2.5 rounded-2xl border border-emerald-200 bg-emerald-50/55 p-4">
                <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-900">
                  <Target className="h-4 w-4 text-[#059669]" aria-hidden="true" />
                  <span>تحقّق من فهمك (من قيمك الحالية)</span>
                </div>
                <p className="text-sm font-semibold leading-relaxed text-slate-800">
                  <LabInlineText text={output.checkQuestion.promptAr} />
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {output.checkQuestion.options.map((opt, idx) => {
                    const isPicked = selectedCheckIndex === idx;
                    const isCorrect = idx === output.checkQuestion!.correctIndex;
                    const showResult = selectedCheckIndex !== null;
                    const style = showResult
                      ? isCorrect
                        ? 'border-emerald-500 bg-emerald-100 text-emerald-950'
                        : isPicked
                          ? 'border-rose-400 bg-rose-50 text-rose-900'
                          : 'border-slate-200 bg-white text-slate-500'
                      : 'border-slate-200 bg-white text-slate-800 hover:border-emerald-400 hover:bg-emerald-50';
                    return (
                      <button
                        key={`${idx}-${opt}`}
                        type="button"
                        onClick={() => {
                          setSelectedCheckIndex(idx);
                          if (idx === output.checkQuestion!.correctIndex && !isAlreadyCompleted) {
                            onComplete(lab.id);
                          }
                        }}
                        className={`min-h-[42px] rounded-xl border px-3 py-2 text-xs font-bold transition ${style}`}
                      >
                        <bdi dir="ltr" style={{ unicodeBidi: 'isolate' }}>{opt}</bdi>
                      </button>
                    );
                  })}
                </div>
                {selectedCheckIndex !== null ? (
                  <p
                    className={`rounded-xl border px-3 py-2 text-xs font-semibold leading-relaxed ${
                      selectedCheckIndex === output.checkQuestion.correctIndex
                        ? 'border-emerald-300 bg-emerald-100/70 text-emerald-950'
                        : 'border-rose-200 bg-rose-50 text-rose-900'
                    }`}
                  >
                    {selectedCheckIndex === output.checkQuestion.correctIndex ? 'إجابة صحيحة! ' : 'جرّب مراجعة القاعدة: '}
                    <LabInlineText text={output.checkQuestion.feedbackAr} />
                  </p>
                ) : null}
              </div>
            ) : null}

            {/* Progressive Disclosure: Rule & Trap collapsed by default */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70">
              <button
                type="button"
                aria-expanded={showRule}
                onClick={() => setShowRule((prev) => !prev)}
                className="flex min-h-[44px] w-full items-center justify-between gap-2 px-4 py-3 text-xs font-extrabold text-slate-700 transition hover:text-[#059669]"
              >
                <span>أرني القاعدة والفخ</span>
                {showRule ? (
                  <ChevronUp className="h-4 w-4 shrink-0" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
                )}
              </button>

              {showRule ? (
                <div className="space-y-3 border-t border-slate-200/80 px-4 pb-4 pt-3">
                  {output ? (
                    <div className="space-y-1">
                      <div className="text-xs font-extrabold text-[#059669]">القاعدة</div>
                      <p className="text-sm leading-relaxed text-slate-800">
                        <LabInlineText text={output.insightAr} />
                      </p>
                    </div>
                  ) : null}
                  <div className="space-y-1 border-t border-slate-200/80 pt-3">
                    <div className="text-xs font-extrabold text-slate-700">انتبه من هذا الفخ</div>
                    <p className="text-xs leading-relaxed text-slate-600 sm:text-sm">
                      <LabInlineText text={lab.trapNoteAr} />
                    </p>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const LabsHubPage: React.FC = () => {
  const { labId } = useParams<{ labId?: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const [completedIds, setCompletedIds] = useState<string[]>(() => readCompletedLabs());

  useEffect(() => {
    const reread = () => setCompletedIds(readCompletedLabs());
    reread();
    const onStorage = (e: StorageEvent) => { if (!e.key || e.key === LABS_PROGRESS_STORAGE_KEY) reread(); };
    window.addEventListener('storage', onStorage);
    window.addEventListener('focus', reread);
    window.addEventListener('alsafwa-labs-completed', reread);
    document.addEventListener('visibilitychange', reread);
    return () => { window.removeEventListener('storage', onStorage); window.removeEventListener('focus', reread); window.removeEventListener('alsafwa-labs-completed', reread); document.removeEventListener('visibilitychange', reread); };
  }, [location.pathname]);
  const navState = (location.state as BackNavState | null) ?? null;
  const backLabel = navState?.returnLabel?.trim() || 'العودة إلى الشاشة السابقة';

  const activeRichLab = useMemo(
    () => (labId ? RICH_MODEL_LABS.find((item) => item.id === labId) ?? null : null),
    [labId]
  );

  const activeLab = useMemo(
    () => (labId ? REGISTERED_SKILL_LABS.find((item) => item.id === labId) ?? null : null),
    [labId]
  );

  const activeSurgicalLab = useMemo(
    () => (labId ? SURGICAL_SAMPLE_LABS.find((item) => item.id === labId) ?? null : null),
    [labId]
  );

  function handleMarkCompleted(id: string) {
    setCompletedIds(markLabCompleted(id));
  }

  function handleBackToPrevious() {
    goBackOneStep(navigate, location, getDeepLinkParent(location.pathname));
  }

  return (
    <div dir="rtl" className="text-slate-900">
      <main className="mx-auto max-w-5xl px-3 pb-24 pt-3 sm:px-5 sm:pb-8 sm:pt-6">
        {activeSurgicalLab ? (
          <SurgicalSampleLabView
            key={activeSurgicalLab.id}
            lab={activeSurgicalLab}
            completed={completedIds.includes(activeSurgicalLab.id)}
            onComplete={handleMarkCompleted}
            onBack={handleBackToPrevious}
          />
        ) : activeRichLab ? (
          <RichModelLabView lab={activeRichLab} onBack={handleBackToPrevious} />
        ) : activeLab ? (
          <LabStudioView
            lab={activeLab}
            completedIds={completedIds}
            backLabel={backLabel}
            onComplete={handleMarkCompleted}
            onBack={handleBackToPrevious}
          />
        ) : !labId || labId.trim().toLowerCase() === 'labs' ? (
          <section className="space-y-5">
            <header className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-lg font-extrabold text-slate-900 sm:text-xl">
                    مختبرات الصفوة التفاعلية ({REGISTERED_SKILL_LABS.length} مختبر مهارة)
                  </h1>
                  <p className="mt-1 text-xs font-medium text-slate-600 sm:text-sm">
                    توقّع الفخ أولاً، ثم حرّك المشهد وراقب الظاهرة قبل كشف القانون. العينات المطوّرة والمختبرات النموذجية أدناه نسخ عرض مكررة من مختبرات المهارات نفسها، فلا تُضاف إلى العدد الكلي.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleBackToPrevious}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
                >
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  <span>{backLabel}</span>
                </button>
              </div>
            </header>

            <div className="space-y-2.5" data-testid="surgical-samples-section">
              <h2 className="text-sm font-extrabold text-emerald-800 sm:text-base">
                العينات المطوّرة ({SURGICAL_SAMPLE_LABS.length})
              </h2>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {SURGICAL_SAMPLE_LABS.map((sample) => {
                  const isDone = completedIds.includes(sample.id);
                  return (
                    <button
                      key={sample.id}
                      type="button"
                      data-testid={`surgical-sample-${sample.id}`}
                      onClick={() =>
                        navigate(`/labs/${encodeURIComponent(sample.id)}`, {
                          state: { returnLabel: 'العودة إلى مركز المختبرات' },
                        })
                      }
                      className={`flex flex-col items-start gap-1 rounded-2xl border p-3.5 text-start shadow-xs transition hover:border-emerald-400 hover:bg-emerald-50 ${
                        isDone ? 'border-emerald-400 bg-emerald-50/40' : 'border-emerald-200 bg-white'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-emerald-700">{sample.section}</span>
                        {isDone ? (
                          <span
                            data-testid={`surgical-badge-done-${sample.id}`}
                            className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-800"
                          >
                            <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                            مكتمل
                          </span>
                        ) : null}
                      </div>
                      <span className="text-xs font-extrabold text-slate-900 sm:text-sm">
                        {sample.predictionPrompt}
                      </span>
                      <p className="text-[11px] font-medium text-slate-600">{sample.scene}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2.5">
              <h2 className="text-sm font-extrabold text-emerald-800 sm:text-base">
                المختبرات النموذجية التفاعلية ({RICH_MODEL_LABS.length})
              </h2>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {RICH_MODEL_LABS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      navigate(`/labs/${encodeURIComponent(item.id)}`, {
                        state: { returnLabel: 'العودة إلى مركز المختبرات' },
                      })
                    }
                    className="flex flex-col items-start gap-1 rounded-2xl border border-emerald-200 bg-emerald-50/40 p-3.5 text-start shadow-xs transition hover:border-emerald-400 hover:bg-emerald-50"
                  >
                    <span className="text-xs font-extrabold text-slate-900 sm:text-sm">
                      {item.order}. {item.titleAr}
                    </span>
                    <p className="line-clamp-1 text-[11px] font-medium text-slate-600">{item.hookAr}</p>
                  </button>
                ))}
              </div>
            </div>

            {(['physics', 'math', 'chemistry', 'biology', 'gat-quant'] as const).map((subj) => {
              const items = REGISTERED_SKILL_LABS.filter((item) => item.subject === subj);
              const heading =
                subj === 'physics'
                  ? `مختبرات الفيزياء (${items.length})`
                  : subj === 'math'
                    ? `مختبرات الرياضيات (${items.length})`
                    : subj === 'chemistry'
                      ? `مختبرات الكيمياء (${items.length})`
                      : subj === 'biology'
                        ? `مختبرات الأحياء (${items.length})`
                        : subj === 'gat-quant'
                          ? `القدرات — الكمي (${items.length})`
                          : `القدرات — اللفظي (${items.length})`;
              return (
                <div key={subj} className="space-y-2.5">
                  <h2 className="text-sm font-extrabold text-slate-800 sm:text-base">
                    {heading}
                  </h2>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                    {items.map((item) => {
                      const done = completedIds.includes(item.id);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => navigate(`/labs/${encodeURIComponent(item.id)}`, { state: { returnLabel: 'العودة إلى مركز المختبرات' } })}
                          className="flex flex-col items-start gap-1.5 rounded-2xl border border-slate-200 bg-white p-3.5 text-start shadow-xs transition hover:border-emerald-300 hover:bg-emerald-50/40"
                        >
                          <div className="flex w-full items-center justify-between gap-2">
                            <span className="text-xs font-extrabold text-slate-900 sm:text-sm">
                              {item.titleAr}
                            </span>
                            {done ? (
                              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                                مكتمل
                              </span>
                            ) : null}
                          </div>
                          <p className="line-clamp-2 text-[11px] font-medium leading-relaxed text-slate-600">
                            {item.summaryAr}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </section>
        ) : (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-xs sm:p-8">
            <h1 className="text-base font-extrabold text-slate-900 sm:text-lg">
              المختبر غير متاح لهذه المهارة
            </h1>
            <p className="mt-1.5 text-xs font-medium text-slate-500 sm:text-sm">
              ارجع إلى مسارك وافتح المختبر مباشرة من داخل المهارة المخصصة.
            </p>
            <button
              type="button"
              onClick={handleBackToPrevious}
              className="mt-4 inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#059669] px-5 py-2.5 text-xs font-extrabold text-white transition active:scale-[0.98] hover:bg-emerald-700 sm:text-sm"
            >
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
              <span>{backLabel}</span>
            </button>
          </section>
        )}
      </main>
    </div>
  );
};
