import React, { useMemo, useState } from 'react';
import { PanelErrorBoundary } from '../../components/common/PanelErrorBoundary';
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
  distractorMap?: Record<string, string | undefined> | null;
  distractorExplanations?: Record<string, string | undefined> | null;
  stepRuleNote?: string | null;
}

interface ParsedLabConfig extends Record<string, unknown> {
  mode?: string;
  family?: string;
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
  distractorMap,
  distractorExplanations,
  stepRuleNote,
}) => {
  const hasLabIdentity = Boolean(conceptId || skillId);
  const [isOpen, setIsOpen] = useState(false);

  const config = useMemo(
    () => safeJsonParseObject<ParsedLabConfig>(labConfigJson) ?? (hasLabIdentity ? ({ mode: "interactive", source: "skill_fallback", conceptId, skillId, track } as ParsedLabConfig) : null),
    [labConfigJson]
  );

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
        <span className="text-xs text-slate-400">
          {isOpen ? 'إخفاء' : 'فتح'} · {conceptId || skillId || String(track)}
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
              <div className="font-medium text-emerald-300">Grammar & Evidence Check</div>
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
                <span className="font-mono text-teal-200">
                  {sliderValue} {config.unit || '%'}
                </span>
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
                <span className="font-mono text-sky-300">
                  {sliderValue} {config.unit || ''}
                </span>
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
    <ConceptLabInner {...props}/>
  </PanelErrorBoundary>
);