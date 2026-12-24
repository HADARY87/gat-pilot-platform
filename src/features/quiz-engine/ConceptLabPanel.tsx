import React, { useEffect, useMemo, useState } from 'react';
import { PanelErrorBoundary } from '../../components/common/PanelErrorBoundary';
import { examService } from '../../services';
import {
  clampFiniteNumber,
  normalizeDistractorMap,
  resolveTrackDirection,
  safeJsonParseObject,
  type ExamTrack,
} from '../../lib/questionRenderGuard';
import { resolveSkillLab } from './labs/registry';
import { getInitialLabValues, type LabControlValues } from './labs/types';

export interface ConceptLabPanelProps {
  track?: ExamTrack | string;
  conceptId?: string | null;
  skillId?: string | null;
  subject?: string | null;
  labConfigJson?: unknown;
  defaultOpen?: boolean;
  distractorMap?: Record<string, string | undefined> | null;
  distractorExplanations?: Record<string, string | undefined> | null;
  stepRuleNote?: string | null;
}

interface ParsedLabConfig extends Record<string, unknown> {
  mode?: string;
  family?: string;
  source?: string;
  initialValue?: number;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  promptEn?: string;
}

type LabFamily =
  | 'grammar-evidence'
  | 'equilibrium-systems'
  | 'compare-hotspot'
  | 'numeric-proportional'
  | 'universal-fallback';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function buildLocalConceptFallback(
  track: string,
  conceptId?: string | null,
  skillId?: string | null,
  subject?: string | null
): ParsedLabConfig {
  const key = `${conceptId ?? ''} ${skillId ?? ''} ${subject ?? ''} ${track}`.toLowerCase();
  if (/step|grammar|reading|listening/.test(key)) {
    return {
      mode: 'grammar-evidence',
      family: 'grammar-evidence',
      source: 'skill_fallback',
      promptEn: 'Isolate subject-verb agreement, tense clues, and direct textual evidence.',
    };
  }
  if (/chem|bio|كيمي|أحياء|احياء/.test(key)) {
    return {
      mode: 'reaction-explorer',
      family: 'equilibrium-systems',
      source: 'skill_fallback',
      min: 0,
      max: 100,
      step: 5,
      initialValue: 50,
      unit: '%',
    };
  }
  if (/verbal|لفظي|تناظر|قراءة/.test(key)) {
    return {
      mode: 'compare-hotspot',
      family: 'compare-hotspot',
      source: 'skill_fallback',
    };
  }
  if (/math|phys|quant|رياض|فيزي|كمي/.test(key)) {
    return {
      mode: 'numeric-proportional',
      family: 'numeric-proportional',
      source: 'skill_fallback',
      min: 0,
      max: 100,
      step: 1,
      initialValue: 50,
      unit: '',
    };
  }
  return {
    mode: 'interactive',
    family: 'universal-fallback',
    source: 'skill_fallback',
    min: 0,
    max: 100,
    step: 1,
    initialValue: 50,
    unit: '%',
  };
}

function resolveLabFamily(
  track: string,
  subject?: string | null,
  explicitMode?: string
): LabFamily {
  const normalizedTrack = String(track || '').toLowerCase();
  const normalizedSubject = String(subject || '').toLowerCase();
  const normalizedMode = String(explicitMode || '').toLowerCase();

  if (normalizedTrack === 'step' || normalizedMode === 'grammar-evidence') {
    return 'grammar-evidence';
  }
  if (
    normalizedMode === 'reaction-explorer' ||
    normalizedMode === 'equilibrium-systems' ||
    /chem|bio|كيمي|أحياء|احياء/.test(normalizedSubject)
  ) {
    return 'equilibrium-systems';
  }
  if (
    normalizedMode === 'compare-hotspot' ||
    /verbal|لفظي|reading|تناظر/.test(normalizedSubject)
  ) {
    return 'compare-hotspot';
  }
  if (
    normalizedMode === 'graph-sandbox' ||
    normalizedMode === 'law-proportionality' ||
    normalizedMode === 'numeric-proportional' ||
    /math|phys|quant|رياض|فيزي|كمي/.test(normalizedSubject)
  ) {
    return 'numeric-proportional';
  }
  return 'universal-fallback';
}

const ConceptLabInner: React.FC<ConceptLabPanelProps> = ({
  track = 'tahsili',
  conceptId,
  skillId,
  subject,
  labConfigJson,
  defaultOpen,
  distractorMap,
  distractorExplanations,
  stepRuleNote,
}) => {
  const safeTrack = String(track || 'tahsili');
  const hasLabIdentity = Boolean(conceptId || skillId);
  const [isOpen, setIsOpen] = useState<boolean>(() => defaultOpen ?? hasLabIdentity);
  const [remoteLabConfig, setRemoteLabConfig] = useState<unknown>(null);

  const registeredLab = useMemo(
    () => resolveSkillLab({ track: safeTrack, conceptId, skillId, subject }),
    [safeTrack, conceptId, skillId, subject]
  );

  const [labValues, setLabValues] = useState<LabControlValues>(() =>
    registeredLab ? getInitialLabValues(registeredLab) : {}
  );

  useEffect(() => {
    setLabValues(registeredLab ? getInitialLabValues(registeredLab) : {});
  }, [registeredLab]);

  useEffect(() => {
    setIsOpen(defaultOpen ?? Boolean(conceptId || skillId));
  }, [conceptId, skillId, defaultOpen]);

  useEffect(() => {
    if (registeredLab || labConfigJson || !hasLabIdentity) {
      setRemoteLabConfig(null);
      return;
    }
    let cancelled = false;
    void examService
      .getConceptLabConfig({ conceptId, skillId })
      .then((cfg) => {
        if (!cancelled && cfg) {
          setRemoteLabConfig(cfg);
        }
      })
      .catch(() => {
        // Non-blocking: local skill_fallback keeps the lab safe and interactive
      });
    return () => {
      cancelled = true;
    };
  }, [registeredLab, labConfigJson, hasLabIdentity, conceptId, skillId]);

  const config = useMemo<ParsedLabConfig>(() => {
    const fromQuestion = safeJsonParseObject<ParsedLabConfig>(labConfigJson);
    if (fromQuestion) return fromQuestion;
    const fromRemote = safeJsonParseObject<ParsedLabConfig>(remoteLabConfig);
    if (fromRemote) return fromRemote;
    return buildLocalConceptFallback(safeTrack, conceptId, skillId, subject);
  }, [labConfigJson, remoteLabConfig, safeTrack, conceptId, skillId, subject]);

  const family = useMemo(
    () =>
      resolveLabFamily(
        safeTrack,
        subject,
        typeof config.family === 'string'
          ? config.family
          : typeof config.mode === 'string'
            ? config.mode
            : undefined
      ),
    [safeTrack, subject, config.family, config.mode]
  );

  const minVal = clampFiniteNumber(config.min, 0, -1000, 1000);
  const maxVal = Math.max(minVal + 1, clampFiniteNumber(config.max, 100, -1000, 10000));
  const stepVal = clampFiniteNumber(config.step, 1, 0.1, 100);
  const initialClamped = clampFiniteNumber(
    config.initialValue,
    Math.round((minVal + maxVal) / 2),
    minVal,
    maxVal
  );

  const [sliderValue, setSliderValue] = useState<number>(initialClamped);

  useEffect(() => {
    setSliderValue(initialClamped);
  }, [initialClamped, conceptId, skillId]);

  const distractors = useMemo(
    () => normalizeDistractorMap(distractorMap, distractorExplanations),
    [distractorMap, distractorExplanations]
  );

  const registeredOutput = useMemo(() => {
    if (!registeredLab) return null;
    try {
      return registeredLab.compute(labValues);
    } catch {
      return null;
    }
  }, [registeredLab, labValues]);

  const safePromptEn = typeof config.promptEn === 'string' ? config.promptEn : '';
  const safeUnit = typeof config.unit === 'string' ? config.unit : '';
  const direction = resolveTrackDirection(
    safeTrack,
    safePromptEn || stepRuleNote || undefined
  );
  const trapEntries = Object.entries(distractors).slice(0, 3);

  const labIdentity = String(registeredLab?.id || conceptId || skillId || safeTrack);
  const isRawUuid = UUID_RE.test(labIdentity);

  return (
    <div
      data-concept-lab="true"
      data-lab-id={labIdentity}
      className="mt-3 w-full min-w-0 rounded-xl border border-emerald-200 bg-emerald-50/75 p-2.5 text-emerald-950 shadow-xs"
    >
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
        className="flex w-full min-w-0 flex-wrap items-center justify-between gap-2 text-start text-xs font-extrabold text-emerald-900 transition hover:text-emerald-700 sm:text-sm"
      >
        <span className="min-w-0 flex-1 truncate">
          {registeredLab ? `المختبر التفاعلي: ${registeredLab.titleAr}` : 'المختبر التفاعلي'}
        </span>
        <span className="inline-flex shrink-0 items-center gap-1.5 text-xs">
          <span className="shrink-0 rounded-md border border-emerald-300 bg-white px-2 py-0.5 font-semibold text-emerald-800">
            {isOpen ? 'إخفاء' : 'فتح'}
          </span>
          {!isRawUuid ? (
            <bdi
              dir="ltr"
              style={{ unicodeBidi: 'isolate' }}
              className="hidden max-w-[180px] truncate text-[11px] font-medium text-emerald-700 sm:block"
              title={labIdentity}
            >
              {labIdentity}
            </bdi>
          ) : (
            <span className="sr-only">{labIdentity}</span>
          )}
        </span>
      </button>

      {isOpen ? (
        <div
          dir={registeredLab ? 'rtl' : direction}
          style={{ unicodeBidi: 'isolate' }}
          className="mt-2.5 w-full min-w-0 space-y-2.5 overflow-x-auto border-t border-emerald-200/80 pt-2.5 text-xs text-emerald-950"
        >
          {registeredLab && registeredOutput ? (
            <div className="w-full min-w-0 space-y-2.5 rounded-lg border border-emerald-200 bg-white p-3">
              <p className="leading-relaxed text-emerald-900/90">{registeredLab.summaryAr}</p>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200/80 bg-emerald-50/70 px-3 py-2">
                <bdi
                  dir="ltr"
                  style={{ unicodeBidi: 'isolate' }}
                  className="max-w-full overflow-x-auto font-mono text-xs font-bold text-emerald-900 sm:text-sm"
                >
                  {registeredOutput.formulaLtr}
                </bdi>
                <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-bold text-emerald-800">
                  <span>{registeredOutput.resultLabelAr}:</span>
                  <bdi
                    dir="ltr"
                    style={{ unicodeBidi: 'isolate' }}
                    className="rounded border border-emerald-300 bg-white px-2 py-0.5 font-mono text-emerald-900 tabular-nums"
                  >
                    {registeredOutput.resultValueLtr}
                  </bdi>
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {registeredLab.controls.map((ctrl) => {
                  if (ctrl.kind === 'slider') {
                    const current =
                      typeof labValues[ctrl.id] === 'number'
                        ? (labValues[ctrl.id] as number)
                        : ctrl.defaultValue;
                    return (
                      <label key={ctrl.id} className="flex min-w-0 flex-col gap-1">
                        <span className="flex items-center justify-between gap-2 font-semibold text-emerald-900">
                          <span>{ctrl.labelAr}</span>
                          <bdi
                            dir="ltr"
                            style={{ unicodeBidi: 'isolate' }}
                            className="font-mono text-emerald-700 tabular-nums"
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
                          onChange={(e) =>
                            setLabValues((prev) => ({
                              ...prev,
                              [ctrl.id]: clampFiniteNumber(
                                e.target.value,
                                ctrl.defaultValue,
                                ctrl.min,
                                ctrl.max
                              ),
                            }))
                          }
                          className="w-full accent-emerald-600"
                        />
                      </label>
                    );
                  }

                  if (ctrl.kind === 'choice') {
                    const selected =
                      typeof labValues[ctrl.id] === 'string'
                        ? (labValues[ctrl.id] as string)
                        : ctrl.defaultValue;
                    return (
                      <div key={ctrl.id} className="flex min-w-0 flex-col gap-1 sm:col-span-2">
                        <span className="font-semibold text-emerald-900">{ctrl.labelAr}</span>
                        <div className="flex flex-wrap gap-1.5">
                          {ctrl.options.map((opt) => {
                            const isActive = selected === opt.value;
                            return (
                              <button
                                key={opt.value}
                                type="button"
                                aria-pressed={isActive}
                                onClick={() =>
                                  setLabValues((prev) => ({ ...prev, [ctrl.id]: opt.value }))
                                }
                                className={`min-w-[84px] flex-1 rounded-md border px-2 py-1 font-semibold transition ${
                                  isActive
                                    ? 'border-emerald-600 bg-emerald-600 text-white'
                                    : 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                                }`}
                              >
                                {opt.labelAr}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  }

                  const active =
                    typeof labValues[ctrl.id] === 'boolean'
                      ? (labValues[ctrl.id] as boolean)
                      : ctrl.defaultValue;
                  return (
                    <div key={ctrl.id} className="flex min-w-0 flex-col gap-1">
                      <span className="font-semibold text-emerald-900">{ctrl.labelAr}</span>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => setLabValues((prev) => ({ ...prev, [ctrl.id]: false }))}
                          className={`flex-1 rounded-md border px-2 py-1 font-semibold transition ${
                            !active
                              ? 'border-emerald-600 bg-emerald-600 text-white'
                              : 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                          }`}
                        >
                          {ctrl.offLabelAr}
                        </button>
                        <button
                          type="button"
                          onClick={() => setLabValues((prev) => ({ ...prev, [ctrl.id]: true }))}
                          className={`flex-1 rounded-md border px-2 py-1 font-semibold transition ${
                            active
                              ? 'border-emerald-600 bg-emerald-600 text-white'
                              : 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                          }`}
                        >
                          {ctrl.onLabelAr}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <p className="leading-relaxed text-emerald-900">{registeredOutput.insightAr}</p>
              <p className="rounded-md border border-emerald-200 bg-emerald-50/80 px-2.5 py-1.5 font-medium leading-relaxed text-emerald-950">
                {registeredLab.trapNoteAr}
              </p>
            </div>
          ) : (
            <>
              {family === 'grammar-evidence' ? (
                <div className="w-full min-w-0 rounded-lg border border-emerald-200 bg-white p-2.5">
                  <div className="font-bold text-emerald-800">Grammar &amp; Evidence Check</div>
                  <p className="mt-1 leading-relaxed text-emerald-950/90">
                    {stepRuleNote ||
                      safePromptEn ||
                      'Isolate subject-verb agreement, tense clues, and direct textual evidence.'}
                  </p>
                </div>
              ) : null}

              {family === 'equilibrium-systems' ? (
                <div className="w-full min-w-0 space-y-2 rounded-lg border border-emerald-200 bg-white p-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="min-w-0 flex-1 font-bold text-emerald-800">
                      محاكاة الاتزان والأنظمة
                    </span>
                    <bdi
                      dir="ltr"
                      style={{ unicodeBidi: 'isolate' }}
                      className="shrink-0 font-mono font-bold text-emerald-700 tabular-nums"
                    >
                      {sliderValue} {safeUnit || '%'}
                    </bdi>
                  </div>
                  <input
                    type="range"
                    min={minVal}
                    max={maxVal}
                    step={stepVal}
                    value={clampFiniteNumber(sliderValue, minVal, minVal, maxVal)}
                    onChange={(e) =>
                      setSliderValue(clampFiniteNumber(e.target.value, minVal, minVal, maxVal))
                    }
                    className="w-full accent-emerald-600"
                  />
                  <p className="leading-relaxed text-emerald-900/90">
                    راقب اتجاه الإزاحة عند تغيّر التركيز أو العامل المؤثر قبل تثبيت القاعدة.
                  </p>
                </div>
              ) : null}

              {family === 'compare-hotspot' ? (
                <div className="w-full min-w-0 rounded-lg border border-emerald-200 bg-white p-2.5">
                  <div className="font-bold text-emerald-800">مقارنة العلاقة والمصيدة</div>
                  <p className="mt-1 leading-relaxed text-emerald-900/90">
                    قارن نوع العلاقة الأساسية (ترادف، تضاد، جزء إلى كل، أو سبب ونتيجة) مع الخيارات المستبعدة.
                  </p>
                </div>
              ) : null}

              {family === 'numeric-proportional' ? (
                <div className="w-full min-w-0 space-y-2 rounded-lg border border-emerald-200 bg-white p-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="min-w-0 flex-1 font-bold text-emerald-800">
                      محاكاة المعامل والتناسب
                    </span>
                    <bdi
                      dir="ltr"
                      style={{ unicodeBidi: 'isolate' }}
                      className="shrink-0 font-mono font-bold text-emerald-700 tabular-nums"
                    >
                      {sliderValue} {safeUnit}
                    </bdi>
                  </div>
                  <input
                    type="range"
                    min={minVal}
                    max={maxVal}
                    step={stepVal}
                    value={clampFiniteNumber(sliderValue, minVal, minVal, maxVal)}
                    onChange={(e) =>
                      setSliderValue(clampFiniteNumber(e.target.value, minVal, minVal, maxVal))
                    }
                    className="w-full accent-emerald-600"
                  />
                </div>
              ) : null}

              {family === 'universal-fallback' ? (
                <div className="w-full min-w-0 rounded-lg border border-emerald-200 bg-white p-2.5">
                  <div className="font-bold text-emerald-800">استعرض الفكرة المحورية للسؤال وقارن سبب استبعاد المشتتات قبل الانتقال للسؤال التالي.</div>
                  <p className="mt-1 leading-relaxed text-emerald-900/90">
                    استعرض الفكرة المحورية للسؤال وقارن سبب استبعاد المشتتات قبل الانتقال للسؤال التالي.
                  </p>
                </div>
              ) : null}
            </>
          )}

          {trapEntries.length > 0 ? (
            <div className="w-full min-w-0 space-y-1">
              <div className="font-bold text-emerald-800">مرجع المصائد</div>
              {trapEntries.map(([key, note]) => (
                <div
                  key={key}
                  className="w-full min-w-0 rounded-md border border-emerald-200/80 bg-white px-2.5 py-1.5 leading-relaxed text-emerald-950"
                >
                  <span
                    dir="ltr"
                    style={{ unicodeBidi: 'isolate' }}
                    className="font-mono font-bold text-emerald-700"
                  >
                    {key}:
                  </span>{' '}
                  {String(note ?? '')}
                </div>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
};

export const ConceptLabPanel: React.FC<ConceptLabPanelProps> = (props) => (
  <PanelErrorBoundary label="المختبر التفاعلي">
    <ConceptLabInner {...props} />
  </PanelErrorBoundary>
);
