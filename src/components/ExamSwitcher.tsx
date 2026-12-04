import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { examService } from '../services';
import type { Exam } from '../types/domain';

interface ExamSwitcherProps {
  selectedExamId?: string | null;
  onSelectExam: (exam: Exam) => void;
}

export const ExamSwitcher: React.FC<ExamSwitcherProps> = ({ selectedExamId, onSelectExam }) => {
  const { data: exams = [] } = useQuery<Exam[]>({
    queryKey: ['active-exams'],
    queryFn: () => examService.getActiveExams(),
  });

  if (exams.length <= 1) return null;

  const currentId = selectedExamId ?? exams[0]?.id;

  return (
    <div className="inline-flex items-center gap-1 rounded-xl bg-emerald-50 p-1 border border-emerald-200" dir="rtl">
      {exams.map((exam) => {
        const active = exam.id === currentId;
        return (
          <button
            key={exam.id}
            type="button"
            onClick={() => onSelectExam(exam)}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
              active
                ? 'bg-emerald-700 text-white shadow-sm'
                : 'text-emerald-800 hover:bg-emerald-100'
            }`}
          >
            {exam.title_ar}
          </button>
        );
      })}
    </div>
  );
};
