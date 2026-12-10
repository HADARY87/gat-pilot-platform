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
      className="inline-flex flex-wrap items-center gap-1 rounded-full border border-[var(--brand-border)] bg-[var(--brand-soft)] p-0.5 sm:rounded-xl sm:p-1"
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
            className={`min-h-[32px] cursor-pointer rounded-full px-2.5 py-1.5 text-xs font-bold transition-all sm:min-h-[38px] sm:rounded-lg sm:px-3 ${
              active
                ? 'bg-[var(--brand-primary)] text-white shadow-sm'
                : 'text-[var(--brand-text)] hover:bg-white/70'
            }`}
          >
            {exam.title_ar}
          </button>
        );
      })}
    </div>
  );
};
