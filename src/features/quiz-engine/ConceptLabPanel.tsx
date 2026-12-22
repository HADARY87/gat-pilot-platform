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
  labConfigJson?: unknown;
  distractorMap?: Record<string, string | undefined> | null;
  distractorExplanations?: Record<string, string | undefined> | null;
  stepRuleNote?: string | null;
}

interface ParsedLabConfig extends Record<string, unknown> {
  mode?: string;
  initialValue?: number;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  promptEn?: string;
}

const ConceptLabInner: React.FC<ConceptLabPanelProps> = ({
  track = 'tahsili',
  conceptId,
  skillId,
  labConfigJson,
  distractorMap,
  distractorExplanations,
  stepRuleNote,
}) => {
  const [isOpen, setIsOpen] = useState(false);

  const config = useMemo(
    () => safeJsonParseObject<ParsedLabConfig>(labConfigJson),
    [labConfigJson]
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
          {track === 'step' ? (
            <div className="rounded-lg bg-slate-950/70 p-2.5 text-slate-200">
              <div className="font-medium text-emerald-300">Grammar & Evidence Check</div>
              <p className="mt-1">{stepRuleNote || config.promptEn || 'Isolate subject-verb agreement and tense clues.'}</p>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span>محاكاة المعامل</span>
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