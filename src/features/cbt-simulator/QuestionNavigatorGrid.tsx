import { Flag } from 'lucide-react';
import type { OptionKey, PublicQuestion, UUID } from '../../types/domain';

export interface QuestionNavigatorGridProps {
  questions: PublicQuestion[];
  currentIndex: number;
  answersByQuestionId: Record<UUID, OptionKey>;
  flaggedIds: Set<UUID>;
  onSelectIndex: (index: number) => void;
  activeSectionRange?: [number, number];
  /** Optional GAT Arabic digits override; auto-enabled when activeExam is `gat`, untouched for `step`. */
  arabicNotation?: boolean;
}

/**
 * Qiyas CBT Question Navigator Grid (PRD 3.5):
 * - Answered: Green (emerald)
 * - Flagged for Review: Amber
 * - Unanswered (`غير مُجاب`): Gray (slate), always clickable
 */
export function QuestionNavigatorGrid({
  questions,
  currentIndex,
  answersByQuestionId,
  flaggedIds,
  onSelectIndex,
  activeSectionRange,
  arabicNotation: _arabicNotation,
}: QuestionNavigatorGridProps) {
  void _arabicNotation;

  const answeredCount = Object.keys(answersByQuestionId).length;
  const flaggedCount = flaggedIds.size;
  const unansweredCount = Math.max(0, questions.length - answeredCount);

  return (
    <div className="space-y-4 text-start">
      {/* Legend */}
      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-sm bg-emerald-500" aria-hidden="true" />
          {`مُجاب (${answeredCount})`}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-sm bg-amber-400" aria-hidden="true" />
          {`مميّز للمراجعة (${flaggedCount})`}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-sm bg-slate-200 border border-slate-300" aria-hidden="true" />
          {`غير مُجاب (${unansweredCount})`}
        </span>
      </div>

      {/* Interactive Grid */}
      <div className="grid grid-cols-5 gap-2 sm:grid-cols-6">
        {questions.map((q, idx) => {
          const isCurrent = idx === currentIndex;
          const isFlagged = flaggedIds.has(q.id);
          const isAnswered = Boolean(answersByQuestionId[q.id]);
          const isOutsideActiveSection = Boolean(
            activeSectionRange &&
              (idx < activeSectionRange[0] || idx > activeSectionRange[1])
          );

          let colorClasses =
            'border-slate-200 bg-slate-100 text-slate-700 hover:border-slate-400';

          if (isFlagged) {
            colorClasses =
              'border-amber-400 bg-amber-100 text-amber-950 hover:border-amber-500';
          } else if (isAnswered) {
            colorClasses =
              'border-emerald-500 bg-emerald-100 text-emerald-950 hover:border-emerald-600';
          }

          const statusTitle = isFlagged
            ? isAnswered
              ? 'مُجاب ومميّز للمراجعة'
              : 'غير مُجاب • مميّز للمراجعة'
            : isAnswered
              ? 'تمت الإجابة'
              : 'غير مُجاب';

          return (
            <button
              key={q.id}
              type="button"
              onClick={() => onSelectIndex(idx)}
              title={`السؤال ${idx + 1}: ${statusTitle}`}
              aria-label={`السؤال ${idx + 1} (${statusTitle})`}
              aria-current={isCurrent ? 'step' : undefined}
              className={[
                'relative flex min-h-[48px] items-center justify-center rounded-xl border text-sm font-bold transition-all',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600',
                colorClasses,
                isOutsideActiveSection ? 'opacity-65' : '',
                isCurrent ? 'ring-2 ring-teal-700 ring-offset-1' : '',
              ]
                .filter(Boolean)
                .join(' ')}
            >
              <span dir="ltr" className="font-en tabular-nums">
                {idx + 1}
              </span>
              {isFlagged ? (
                <Flag
                  className="absolute end-1 top-1 h-3 w-3 fill-amber-600 text-amber-700"
                  aria-hidden="true"
                />
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
