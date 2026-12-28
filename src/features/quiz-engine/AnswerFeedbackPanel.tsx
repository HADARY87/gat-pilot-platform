import React, { useEffect, useState } from 'react';
import type { DistractorExplanations } from '../../types/domain';
import { normalizeDistractorMap } from '../../lib/questionRenderGuard';
import { BiDiSafeText } from '../../components/math/BiDiSafeText';

export type OptionKey = 'A' | 'B' | 'C' | 'D';

export interface QuestionAnatomyFields {
  id?: string;
  correct_option?: OptionKey | string | null;
  trigger_hint?: string | null;
  core_solution?: string | null;
  distractor_map?: DistractorExplanations | Record<string, string> | null;
  distractor_explanations?: DistractorExplanations | Record<string, string> | null;
  explanation_ar?: string | null;
  quick_trick?: string | null;
}

export interface FeedbackResultLike {
  is_correct?: boolean;
  isCorrect?: boolean;
  correct_option?: OptionKey | string | null;
  explanation_ar?: string | null;
  trigger_hint?: string | null;
  core_solution?: string | null;
  distractor_map?: DistractorExplanations | Record<string, string> | null;
  distractor_explanations?: DistractorExplanations | Record<string, string> | null;
}

export interface AnswerFeedbackPanelProps {
  question?: QuestionAnatomyFields | null;
  questionId?: string;
  selectedOption?: OptionKey | null;
  isCorrect?: boolean;
  result?: FeedbackResultLike | null;
  triggerHint?: string | null;
  coreSolution?: string | null;
  examSlug?: string;
  videoUrl?: string | null;
  track?: 'tahsili' | 'gat' | 'step';
  renderMath?: (text: string) => React.ReactNode;
  onOpenLab?: () => void;
  onReviewExplanation?: () => void | Promise<void>;
}

const defaultRenderMath = (text: string): React.ReactNode => text;

export const AnswerFeedbackPanel: React.FC<AnswerFeedbackPanelProps> = ({
  question,
  selectedOption,
  isCorrect,
  result,
  triggerHint: triggerHintProp,
  coreSolution: coreSolutionProp,
  examSlug,
  videoUrl,
  track,
  renderMath = defaultRenderMath,
  onOpenLab,
  onReviewExplanation,
}) => {
  const resolvedCorrect =
    typeof isCorrect === 'boolean'
      ? isCorrect
      : Boolean(result?.is_correct ?? result?.isCorrect);

  const [showFullDetails, setShowFullDetails] = useState(resolvedCorrect);

  useEffect(() => {
    setShowFullDetails(resolvedCorrect);
  }, [resolvedCorrect, question?.id, selectedOption]);

  const resolvedTrack: 'tahsili' | 'gat' | 'step' =
    track ??
    (examSlug?.toLowerCase().includes('step')
      ? 'step'
      : examSlug?.toLowerCase().includes('gat')
      ? 'gat'
      : 'tahsili');

  const isolate = (raw?: string | null): React.ReactNode => {
    const trimmed = raw?.trim();
    if (!trimmed) return null;
    if (renderMath !== defaultRenderMath) {
      return (
        <span
          dir={resolvedTrack === 'step' ? 'ltr' : 'auto'}
          style={{ unicodeBidi: 'isolate' }}
        >
          {renderMath(trimmed)}
        </span>
      );
    }
    return (
      <BiDiSafeText
        text={trimmed}
        forceLtr={resolvedTrack === 'step'}
        arabicNotation={resolvedTrack === 'gat'}
      />
    );
  };

  const triggerHint =
    triggerHintProp?.trim() ||
    question?.trigger_hint?.trim() ||
    result?.trigger_hint?.trim() ||
    question?.quick_trick?.trim() ||
    null;

  const coreSolution =
    coreSolutionProp?.trim() ||
    question?.core_solution?.trim() ||
    result?.core_solution?.trim() ||
    question?.explanation_ar?.trim() ||
    result?.explanation_ar?.trim() ||
    null;


  const rawMap = normalizeDistractorMap(
    {
      ...((question?.distractor_explanations as Record<string, string | undefined> | undefined) ?? {}),
      ...((result?.distractor_explanations as Record<string, string | undefined> | undefined) ?? {}),
    },
    {
      ...((question?.distractor_map as Record<string, string | undefined> | undefined) ?? {}),
      ...((result?.distractor_map as Record<string, string | undefined> | undefined) ?? {}),
    }
  );
  const entries: Array<[string, string]> = Object.entries(rawMap);

  const orderedDistractors: Array<[string, string]> =
    !resolvedCorrect && selectedOption && rawMap[selectedOption]?.trim()
      ? [
          [selectedOption, rawMap[selectedOption]!.trim()],
          ...entries.filter(([key]) => key !== selectedOption),
        ]
      : entries;

  if (!triggerHint && !coreSolution && orderedDistractors.length === 0 && !videoUrl) {
    return null;
  }

  return (
    <section
      dir={resolvedTrack === 'step' ? 'ltr' : 'rtl'}
      aria-label="Answer feedback"
      className="mt-3 w-full min-w-0 rounded-xl border border-emerald-700/50 bg-emerald-950/90 p-3.5 text-sm text-emerald-50 shadow-sm"
    >
      <div className="mb-2 flex min-w-0 flex-wrap items-center justify-between gap-2">
        <span
          className={
            resolvedCorrect
              ? 'min-w-0 flex-1 font-semibold text-emerald-300'
              : 'min-w-0 flex-1 font-semibold text-emerald-200'
          }
        >
          {resolvedCorrect
            ? 'إجابة صحيحة — تشريح سريع'
            : 'مراجعة الخطأ — تشريح المشتتات'}
        </span>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {onReviewExplanation && (
            <button
              type="button"
              onClick={() => void onReviewExplanation()}
              className="shrink-0 rounded-lg border border-emerald-500/50 bg-emerald-800/50 px-2.5 py-1 text-xs font-medium text-emerald-100 hover:bg-emerald-800/80"
            >
              مراجعة الشرح
            </button>
          )}
          {onOpenLab && (
            <button
              type="button"
              onClick={onOpenLab}
              className="shrink-0 rounded-lg border border-emerald-400/50 bg-emerald-600/30 px-2.5 py-1 text-xs font-medium text-emerald-100 hover:bg-emerald-600/50"
            >
              فتح المعمل المصغّر
            </button>
          )}
        </div>
      </div>

      <dl className="w-full min-w-0 space-y-2 overflow-x-auto">
        {triggerHint && (
          <div className="w-full min-w-0 rounded-lg border border-emerald-800/50 bg-emerald-900/50 px-3 py-2">
            <dt className="text-xs font-semibold text-emerald-300">
              1. مفتاح الانطلاق
            </dt>
            <dd className="mt-0.5 leading-relaxed text-emerald-50">{isolate(triggerHint)}</dd>
          </div>
        )}

        {!resolvedCorrect && orderedDistractors.length > 0 && selectedOption && rawMap[selectedOption]?.trim() && (
          <div className="flex min-w-0 items-start gap-2 rounded-lg border border-rose-400/50 bg-rose-950/60 px-3 py-2 text-xs text-rose-100">
            <span
              dir="ltr"
              style={{ unicodeBidi: 'isolate' }}
              className="shrink-0 rounded bg-rose-800/80 px-1.5 py-0.5 font-mono text-[11px] font-bold text-rose-100"
            >
              {selectedOption} (اختيارك)
            </span>
            <span className="min-w-0 flex-1 leading-relaxed">{isolate(rawMap[selectedOption])}</span>
          </div>
        )}

        {(coreSolution || orderedDistractors.length > 0) && !showFullDetails && (
          <button
            type="button"
            onClick={() => setShowFullDetails(true)}
            className="min-h-[40px] w-full rounded-lg border border-emerald-500/50 bg-emerald-800/40 px-3 py-2 text-xs font-bold text-emerald-100 transition hover:bg-emerald-800/70"
          >
            افتح الحل الكامل وبقية الخيارات
          </button>
        )}

        {showFullDetails && coreSolution && (
          <div className="w-full min-w-0 rounded-lg border border-emerald-800/50 bg-emerald-900/50 px-3 py-2">
            <dt className="text-xs font-semibold text-emerald-300">
              2. الحل الجوهري
            </dt>
            <dd className="mt-0.5 leading-relaxed text-emerald-50">{isolate(coreSolution)}</dd>
          </div>
        )}

        {showFullDetails && orderedDistractors.length > 0 && (
          <div className="w-full min-w-0 rounded-lg border border-emerald-800/50 bg-emerald-900/50 px-3 py-2">
            <dt className="text-xs font-semibold text-emerald-300">
              3. خريطة المشتتات
            </dt>
            <dd className="mt-1 space-y-1.5">
              {orderedDistractors.slice(0, 3).map(([optionKey, reason]) => {
                const pickedByStudent = !resolvedCorrect && selectedOption === optionKey;
                return (
                  <div
                    key={optionKey}
                    className={
                      pickedByStudent
                        ? 'flex min-w-0 items-start gap-2 rounded border border-rose-400/50 bg-rose-950/60 px-2 py-1.5 text-xs text-rose-100'
                        : 'flex min-w-0 items-start gap-2 rounded border border-emerald-800/40 bg-emerald-950/50 px-2 py-1.5 text-xs text-emerald-100'
                    }
                  >
                    <span
                      dir="ltr"
                      style={{ unicodeBidi: 'isolate' }}
                      className={
                        pickedByStudent
                          ? 'shrink-0 rounded bg-rose-800/80 px-1.5 py-0.5 font-mono text-[11px] font-bold text-rose-100'
                          : 'shrink-0 rounded bg-emerald-800/80 px-1.5 py-0.5 font-mono text-[11px] font-bold text-emerald-200'
                      }
                    >
                      {optionKey}
                      {pickedByStudent ? ' (اختيارك)' : ''}
                    </span>
                    <span className="min-w-0 flex-1 leading-relaxed">{isolate(reason)}</span>
                  </div>
                );
              })}
            </dd>
          </div>
        )}
      </dl>

      {videoUrl && (
        <div className="mt-2.5">
          <a
            href={videoUrl}
            target="_blank"
            rel="noreferrer"
            className="text-xs font-medium text-emerald-300 underline hover:text-emerald-200"
          >
            مشاهدة شرح المفهوم / المهارة
          </a>
        </div>
      )}
    </section>
  );
};
