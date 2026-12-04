import React, { createContext, useContext, useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { examService } from '../services';
import type { Exam } from '../types/domain';

const STORAGE_KEY = 'gat_pilot_selected_exam_id';

interface ActiveExamContextValue {
  exams: Exam[];
  activeExam: Exam | null;
  setActiveExam: (exam: Exam) => void;
  isLoading: boolean;
}

const ActiveExamContext = createContext<ActiveExamContextValue>({
  exams: [],
  activeExam: null,
  setActiveExam: () => {},
  isLoading: false,
});

export const ActiveExamProvider: React.FC<{ children: React.ReactNode; profileTargetExamId?: string | null }> = ({
  children,
  profileTargetExamId,
}) => {
  const queryClient = useQueryClient();
  const [overrideExamId, setOverrideExamId] = useState<string | null>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY);
    } catch {
      return null;
    }
  });

  const { data: exams = [], isLoading } = useQuery<Exam[]>({
    queryKey: ['active-exams'],
    queryFn: () => examService.getActiveExams(),
  });

  useEffect(() => {
    if (profileTargetExamId && !overrideExamId) {
      setOverrideExamId(profileTargetExamId);
    }
  }, [profileTargetExamId, overrideExamId]);

  const activeExam =
    exams.find((e) => e.id === overrideExamId) ??
    exams.find((e) => e.id === profileTargetExamId) ??
    exams[0] ??
    null;

  const handleSelectExam = (exam: Exam) => {
    setOverrideExamId(exam.id);
    try {
      localStorage.setItem(STORAGE_KEY, exam.id);
    } catch {
      // تجاهل أخطاء التخزين المحلي
    }
    void queryClient.invalidateQueries();
  };

  return (
    <ActiveExamContext.Provider
      value={{
        exams,
        activeExam,
        setActiveExam: handleSelectExam,
        isLoading,
      }}
    >
      {children}
    </ActiveExamContext.Provider>
  );
};

export const useActiveExam = () => useContext(ActiveExamContext);
