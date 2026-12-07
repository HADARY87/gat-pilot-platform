import { useEffect, useState } from 'react';
import { Brain, CheckCircle2 } from 'lucide-react';
import {
  ERROR_REASON_OPTIONS,
  errorReasonService,
  type ErrorReasonKey,
} from '../../services/errorReason.service';
import type { UUID } from '../../types/domain';

export interface ErrorReasonQuickCardProps {
  questionId: UUID;
  examSlug?: string | null;
  userId?: UUID;
}

/**
 * Lightweight, 1-click optional self-diagnosis card shown right after a wrong answer.
 * Saves to Supabase (`error_reason`) + `localStorage` so Mistake Notebook can surface
 * actionable behavioral patterns ("أغلب أخطائك بسبب التسرّع في القراءة...").
 */
export function ErrorReasonQuickCard({
  questionId,
  examSlug,
  userId,
}: ErrorReasonQuickCardProps) {
  const [selectedReason, setSelectedReason] = useState<ErrorReasonKey | null>(null);

  useEffect(() => {
    setSelectedReason(null);
  }, [questionId]);

  async function handleSelect(reason: ErrorReasonKey) {
    setSelectedReason(reason);
    await errorReasonService.recordErrorReason({
      questionId,
      examSlug,
      reason,
      userId,
    });
  }

  return (
    <div className="rounded-2xl border border-amber-200/90 bg-amber-50/70 p-3.5 text-start sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-extrabold text-amber-950 sm:text-sm">
          <Brain className="h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
          <span>ما سبب خطئك في هذا السؤال؟</span>
          <span className="text-[11px] font-medium text-amber-700">(اختياري — بضغطة واحدة)</span>
        </div>

        {selectedReason ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            تم تسجيل التشخيص
          </span>
        ) : null}
      </div>

      <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {ERROR_REASON_OPTIONS.map((opt) => {
          const isSelected = selectedReason === opt.key;
          return (
            <button
              key={opt.key}
              type="button"
              onClick={() => void handleSelect(opt.key)}
              aria-pressed={isSelected}
              className={[
                'min-h-[42px] rounded-xl border px-2.5 py-2 text-xs font-bold transition-all',
                isSelected
                  ? 'border-emerald-600 bg-emerald-600 text-white shadow-xs'
                  : 'border-amber-200 bg-white text-slate-800 hover:border-amber-400 hover:bg-amber-50',
              ].join(' ')}
            >
              {opt.labelAr}
            </button>
          );
        })}
      </div>
    </div>
  );
}
