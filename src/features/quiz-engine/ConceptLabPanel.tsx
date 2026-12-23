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

/** Local decoupled concept/skill defaults so labs always work even if question payloads are empty. */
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
  const normalizedTrack = track.toLowerCase();
  const normalizedSubject = (subject || '').toLowerCase();
  const normalizedMode = (explicitMode || '').toLowerCase();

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
  const hasLabIdentity = Boolean(conceptId || skillId);
  const [isOpen, setIsOpen] = useState<boolean>(() => defaultOpen ?? hasLabIdentity);
  const [remoteLabConfig, setRemoteLabConfig] = useState<unknown>(null);

  // Sync open state when switching questions/skills or when defaultOpen changes
  useEffect(() => {
    setIsOpen(defaultOpen ?? Boolean(conceptId || skillId));
  }, [conceptId, skillId, defaultOpen]);

  // Fetch decoupled lab config from public.concept_labs when absent on question payload
  useEffect(() => {
    if (labConfigJson || !hasLabIdentity) {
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
        // Non-blocking: local skill_fallback keeps the lab functional offline or before migration
      });
    return () => {
      cancelled = true;
    };
  }, [labConfigJson, hasLabIdentity, conceptId, skillId]);

  // Priority: valid question labConfigJson -> public.concept_labs row -> local skill_fallback generator
  const config = useMemo<ParsedLabConfig>(() => {
    const fromQuestion = safeJsonParseObject<ParsedLabConfig>(labConfigJson);
    if (fromQuestion) return fromQuestion;
    const fromRemote = safeJsonParseObject<ParsedLabConfig>(remoteLabConfig);
    if (fromRemote) return fromRemote;
    return buildLocalConceptFallback(String(track), conceptId, skillId, subject);
  }, [labConfigJson, remoteLabConfig, track, conceptId, skillId, subject]);

  const family = useMemo(
    () => resolveLabFamily(String(track), subject, config.family || config.mode),
    [track, subject, config.family, config.mode]
  );

  const minVal = clampFiniteNumber(config.min, 0, -1000, 1000);
  const maxVal = Math.max(minVal + 1, clampFiniteNumber(config.max, 100, -1000, 10000));
  const stepVal = clampFiniteNumber(config.step, 1, 0.1, 100);
  const [sliderValue, setSliderValue] = useState<number>(() =>
    clampFiniteNumber(config.initialValue, Math.round((minVal + maxVal) / 2), minVal, maxVal)
  );

  // Reset slider to each skill/lab config's clamped initial value when config changes
  useEffect(() => {
    setSliderValue(
      clampFiniteNumber(config.initialValue, Math.round((minVal + maxVal) / 2), minVal, maxVal)
    );
  }, [config.initialValue, minVal, maxVal, conceptId, skillId]);

  const distractors = useMemo(
    () => normalizeDistractorMap(distractorMap, distractorExplanations),
    [distractorMap, distractorExplanations]
  );

  const direction = resolveTrackDirection(track, config.promptEn || stepRuleNote || undefined);
  const trapEntries = Object.entries(distractors).slice(0, 3);

  return (
    <div className="mt-3 rounded-xl border border-slate-700/70 bg-slate-900/60 p-3">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="flex w-full items-center justify-between text-right text-sm font-semibold text-sky-300"
      >
        <span>المختبر التفاعلي</span>
        <span className="inline-flex items-center gap-1.5 text-xs text-slate-400">
          <span>{isOpen ? 'إخفاء' : 'فتح'}</span>
          <bdi dir="ltr" style={{ unicodeBidi: 'isolate' }}>
            · {conceptId || skillId || String(track)}
          </bdi>
        </span>
      </button>

      {isOpen && (
        <div
          dir={direction}
          style={{ unicodeBidi: 'isolate' }}
          className="mt-3 space-y-3 border-t border-slate-800 pt-3 text-xs text-slate-200"
        >
          {family === 'grammar-evidence' && (
            <div className="rounded-lg bg-slate-950/70 p-2.5 text-slate-200">
              <div className="font-medium text-emerald-300">Grammar &amp; Evidence Check</div>
              <p className="mt-1">
                {stepRuleNote ||
                  config.promptEn ||
                  'Isolate subject-verb agreement, tense clues, and direct textual evidence.'}
              </p>
            </div>
          )}

          {family === 'equilibrium-systems' && (
            <div className="space-y-2 rounded-lg bg-slate-950/70 p-2.5">
              <div className="flex items-center justify-between">
                <span className="font-medium text-teal-300">محاكاة الاتزان والأنظمة</span>
                <bdi dir="ltr" style={{ unicodeBidi: 'isolate' }} className="font-mono text-teal-200 tabular-nums">
                  {sliderValue} {config.unit || '%'}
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
                className="w-full accent-teal-400"
              />
              <p className="text-slate-300">
                راقب اتجاه الإزاحة عند تغيّر التركيز أو العامل المؤثر قبل تثبيت القاعدة.
              </p>
            </div>
          )}

          {family === 'compare-hotspot' && (
            <div className="rounded-lg bg-slate-950/70 p-2.5 text-slate-200">
              <div className="font-medium text-indigo-300">مقارنة العلاقة والمصيدة</div>
              <p className="mt-1">
                قارن نوع العلاقة الأساسية (ترادف، تضاد، جزء إلى كل، أو سبب ونتيجة) مع الخيارات المستبعدة.
              </p>
            </div>
          )}

          {family === 'numeric-proportional' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span>محاكاة المعامل والتناسب</span>
                <bdi dir="ltr" style={{ unicodeBidi: 'isolate' }} className="font-mono text-sky-300 tabular-nums">
                  {sliderValue} {config.unit || ''}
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
                className="w-full accent-sky-400"
              />
            </div>
          )}

          {family === 'universal-fallback' && (
            <div className="rounded-lg bg-slate-950/70 p-2.5 text-slate-200">
              <div className="font-medium text-sky-300">مراجعة المفهوم السريعة</div>
              <p className="mt-1">
                استعرض الفكرة المحورية للسؤال وقارن سبب استبعاد المشتتات قبل الانتقال للسؤال التالي.
              </p>
            </div>
          )}

          {trapEntries.length > 0 && (
            <div className="space-y-1">
              <div className="font-medium text-amber-300">مرجع المصائد</div>
              {trapEntries.map(([key, note]) => (
                <div key={key} className="rounded bg-slate-950/50 px-2 py-1 text-slate-300">
                  <span className="font-mono text-amber-200">{key}:</span> {note}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export const ConceptLabPanel: React.FC<ConceptLabPanelProps> = (props) => (
  <PanelErrorBoundary label="المختبر التفاعلي">
    <ConceptLabInner {...props} />
  </PanelErrorBoundary>
);
