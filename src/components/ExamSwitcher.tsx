import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { examService } from '../services';
import { mergeWithDefaultExams } from '../context/ActiveExamContext';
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
      <span className="inline-flex items-center gap-1 whitespace-nowrap">
        <span>قدرات</span>
        <span dir="ltr" className="hidden font-en text-xs opacity-90 sm:inline-block">
          GAT
        </span>
      </span>
    );
  }
  if (lowerSlug === 'step' || /\bSTEP\b/i.test(titleAr)) {
    return (
      <span className="inline-flex items-center gap-1 whitespace-nowrap">
        <span>ستيب</span>
        <span dir="ltr" className="hidden font-en text-xs opacity-90 sm:inline-block">
          STEP
        </span>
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
  const { data: dbExams = [] } = useQuery<Exam[]>({
    queryKey: ['active-exams'],
    queryFn: () => examService.getActiveExams(),
  });

  const exams = mergeWithDefaultExams(dbExams);
  const currentId = selectedExamId ?? exams[0]?.id;
  const currentSlug = selectedExamSlug?.toLowerCase();

  return (
    <div
      className="inline-flex max-w-full items-center gap-0.5 overflow-hidden rounded-full border border-[var(--brand-border)] bg-[var(--brand-soft)] p-0.5 sm:gap-1 sm:rounded-xl sm:p-1"
      dir="rtl"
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
