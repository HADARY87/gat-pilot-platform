import React from 'react';
import { FALLBACK_EXAMS, sortExamsByTrackOrder, useActiveExam } from '../context/ActiveExamContext';
import type { Exam } from '../types/domain';

interface ExamSwitcherProps {
  selectedExamId?: string | null;
  selectedExamSlug?: string | null;
  onSelectExam: (exam: Exam) => void;
}

function renderExamChipLabel(titleAr: string, slug: string): React.ReactNode {
  const lowerSlug = slug.toLowerCase();
  if (lowerSlug === 'gat' || /\bGAT\b/i.test(titleAr)) {
    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
        <span>قدرات</span>
        <bdi
          dir="ltr"
          style={{ unicodeBidi: 'isolate' }}
          className="hidden font-en text-xs opacity-90 tabular-nums sm:inline-block"
        >
          GAT
        </bdi>
      </span>
    );
  }
  if (lowerSlug === 'tahsili' || /تحصيلي|tahsili/i.test(titleAr)) {
    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
        <span>تحصيلي</span>
        <bdi
          dir="ltr"
          style={{ unicodeBidi: 'isolate' }}
          className="hidden font-en text-xs opacity-90 tabular-nums sm:inline-block"
        >
          Tahsili
        </bdi>
      </span>
    );
  }
  if (lowerSlug === 'step' || /\bSTEP\b/i.test(titleAr)) {
    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
        <span>ستيب</span>
        <bdi
          dir="ltr"
          style={{ unicodeBidi: 'isolate' }}
          className="hidden font-en text-xs opacity-90 tabular-nums sm:inline-block"
        >
          STEP
        </bdi>
      </span>
    );
  }
  if (lowerSlug === 'mawhiba' || /موهبة|mawhiba/i.test(titleAr)) {
    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
        <span>موهبة</span>
        <bdi
          dir="ltr"
          style={{ unicodeBidi: 'isolate' }}
          className="hidden font-en text-xs opacity-90 tabular-nums sm:inline-block"
        >
          Mawhiba
        </bdi>
      </span>
    );
  }
  return <span className="whitespace-nowrap">{titleAr}</span>;
}

export const ExamSwitcher: React.FC<ExamSwitcherProps> = ({
  selectedExamId,
  selectedExamSlug,
  onSelectExam,
}) => {
  const { exams: contextExams } = useActiveExam();
  const exams = sortExamsByTrackOrder(contextExams.length > 0 ? contextExams : FALLBACK_EXAMS);
  const currentId = selectedExamId ?? exams[0]?.id;
  const currentSlug = selectedExamSlug?.toLowerCase();

  return (
    <div
      dir="rtl"
      className="inline-flex max-w-full items-center gap-0.5 overflow-hidden rounded-full border border-[var(--brand-border)] bg-[var(--brand-soft)] p-0.5 sm:gap-1 sm:rounded-xl sm:p-1"
      role="group"
      aria-label="التبديل بين الاختبارات"
    >
      {exams.map((exam) => {
        const active =
          exam.id === currentId ||
          (Boolean(currentSlug) && exam.slug.toLowerCase() === currentSlug);
        return (
          <button
            key={exam.slug}
            type="button"
            aria-pressed={active}
            onClick={() => onSelectExam(exam)}
            className={`min-h-[32px] cursor-pointer rounded-full px-2.5 py-1 text-xs font-bold leading-none whitespace-nowrap transition-all sm:min-h-[36px] sm:rounded-lg sm:px-3 sm:py-1.5 ${
              active
                ? 'bg-[var(--brand-primary)] text-white shadow-xs'
                : 'text-[var(--brand-text)] hover:bg-white/70'
            }`}
          >
            {renderExamChipLabel(exam.title_ar, exam.slug)}
          </button>
        );
      })}
    </div>
  );
};