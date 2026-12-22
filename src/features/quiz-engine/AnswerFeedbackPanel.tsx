import React from 'react';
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
      dir="rtl"
      aria-label="Answer feedback"
      className="mt-3 rounded-xl border border-emerald-700/40 bg-slate-950/85 p-3.5 text-sm text-slate-100"
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <span
          className={
            resolvedCorrect
              ? 'font-semibold text-emerald-400'
              : 'font-semibold text-amber-300'
          }
        >
          {resolvedCorrect
            ? 'إجابة صحيحة — تشريح سريع'
            : 'مراجعة الخطأ — تشريح المشتتات'}
        </span>
        <div className="flex items-center gap-2">
          {onReviewExplanation && (
            <button
              type="button"
              onClick={() => void onReviewExplanation()}
              className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-200 hover:bg-emerald-500/20"
            >
              مراجعة الشرح
            </button>
          )}
          {onOpenLab && (
            <button
              type="button"
              onClick={onOpenLab}
              className="rounded-lg border border-amber-400/40 bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-200 hover:bg-amber-500/20"
            >
              فتح المعمل المصغّر
            </button>
          )}
        </div>
      </div>

      <dl className="space-y-2">
        {triggerHint && (
          <div className="rounded-lg bg-slate-900/80 px-3 py-2">
            <dt className="text-xs font-semibold text-emerald-300">
              1. مفتاح الانطلاق
            </dt>
            <dd className="mt-0.5 leading-relaxed">{isolate(triggerHint)}</dd>
          </div>
        )}

        {coreSolution && (
          <div className="rounded-lg bg-slate-900/80 px-3 py-2">
            <dt className="text-xs font-semibold text-emerald-300">
              2. الحل الجوهري
            </dt>
            <dd className="mt-0.5 leading-relaxed">{isolate(coreSolution)}</dd>
          </div>
        )}

        {orderedDistractors.length > 0 && (
          <div className="rounded-lg bg-slate-900/80 px-3 py-2">
            <dt className="text-xs font-semibold text-amber-300">
              3. خريطة المشتتات
            </dt>
            <dd className="mt-1 space-y-1">
              {orderedDistractors.slice(0, 3).map(([optionKey, reason]) => {
                const pickedByStudent = !resolvedCorrect && selectedOption === optionKey;
                return (
                  <div
                    key={optionKey}
                    className={
                      pickedByStudent
                        ? 'flex items-start gap-2 rounded border border-rose-500/40 bg-rose-950/40 px-2 py-1 text-xs text-rose-100'
                        : 'flex items-start gap-2 rounded px-2 py-1 text-xs text-slate-300'
                    }
                  >
                    <span
                      dir="ltr"
                      style={{ unicodeBidi: 'isolate' }}
                      className="shrink-0 rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[11px] text-amber-200"
                    >
                      {optionKey}
                      {pickedByStudent ? ' (اختيارك)' : ''}
                    </span>
                    <span className="leading-relaxed">{isolate(reason)}</span>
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
