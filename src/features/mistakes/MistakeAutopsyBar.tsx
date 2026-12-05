import { useEffect, useState } from 'react';
import { Radar, CheckCircle2 } from 'lucide-react';
import { practiceService } from '../../services';
import type { MistakeReason, UUID } from '../../types/domain';
import { MISTAKE_REASON_OPTIONS, saveLocalMistakeReason } from './mistakeAutopsy';

export interface MistakeAutopsyBarProps {
  questionId: UUID;
}

/**
 * 1-tap Mistake Autopsy bar shown after an incorrect answer.
 * Saves immediately to localStorage AND asynchronously to Supabase `student_mistakes`.
 */
export function MistakeAutopsyBar({ questionId }: MistakeAutopsyBarProps) {
  const [selected, setSelected] = useState<MistakeReason | null>(null);

  useEffect(() => {
    setSelected(null);
  }, [questionId]);

  function handleSelectReason(reason: MistakeReason) {
    setSelected(reason);
    saveLocalMistakeReason(questionId, reason);
    void practiceService.recordMistakeReason(questionId, reason);
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white ps-4 pe-4 py-3.5 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800 sm:text-sm">
          <Radar className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
          <span>ما سبب الخطأ برأيك؟ (تشريح سريع)</span>
        </span>
        {selected ? (
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            تم تسجيل السبب في رادار الفخاخ
          </span>
        ) : null}
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {MISTAKE_REASON_OPTIONS.map((opt) => {
          const isActive = selected === opt.key;
          return (
            <button
              key={opt.key}
              type="button"
              aria-pressed={isActive}
              onClick={() => handleSelectReason(opt.key)}
              className={[
                'min-h-[44px] rounded-xl border px-3 py-2 text-xs font-bold transition-all',
                isActive
                  ? 'border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white shadow-sm'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-[var(--brand-primary)] hover:bg-[var(--brand-soft)]',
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
