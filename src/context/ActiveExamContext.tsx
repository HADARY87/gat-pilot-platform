import React, { createContext, useCallback, useContext, useState, useEffect, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { examService } from '../services';
import { useAuth } from '../features/auth/AuthContext';
import type { Exam } from '../types/domain';

const STORAGE_ID_KEY = 'gat_pilot_selected_exam_id';
const STORAGE_SLUG_KEY = 'gat_pilot_selected_exam_slug';

export const EXAM_TRACK_ORDER: Record<string, number> = {
  gat: 0,
  tahsili: 1,
  step: 2,

  mawhiba: 3,
};

export function sortExamsByTrackOrder(list: Exam[]): Exam[] {
  return [...list].sort((a, b) => {
    const orderA = EXAM_TRACK_ORDER[a.slug.toLowerCase()] ?? 99;
    const orderB = EXAM_TRACK_ORDER[b.slug.toLowerCase()] ?? 99;
    return orderA - orderB;
  });
}

export const FALLBACK_EXAMS: Exam[] = [
  {
    id: 'fallback-gat',
    slug: 'gat',
    title_ar: 'اختبار القدرات العامة (GAT)',
    is_active: true,
    created_at: '',
  },
  {
    id: 'fallback-tahsili',
    slug: 'tahsili',
    title_ar: 'اختبار التحصيلي (Tahsili)',
    is_active: true,
    created_at: '',
  },
  {
    id: 'fallback-step',
    slug: 'step',
    title_ar: 'اختبار ستيب (STEP)',
    is_active: true,
    created_at: '',
  },
  {
    id: 'fallback-mawhiba',
    slug: 'mawhiba',
    title_ar: 'مقياس موهبة (Mawhiba)',
    is_active: true,
    created_at: '',
  },
];

export function mergeWithDefaultExams(dbExams: Exam[]): Exam[] {
  const result: Exam[] = [...dbExams];
  const slugs = new Set(dbExams.map((e) => e.slug.toLowerCase()));

  for (const fallback of FALLBACK_EXAMS) {
    if (!slugs.has(fallback.slug)) {
      result.push(fallback);
    }
  }
  return sortExamsByTrackOrder(result);
}

interface ActiveExamContextValue {
  exams: Exam[];
  activeExam: Exam | null;
  setActiveExam: (exam: Exam) => void;
  isLoading: boolean;
}

const ActiveExamContext = createContext<ActiveExamContextValue>({
  exams: FALLBACK_EXAMS,
  activeExam: FALLBACK_EXAMS[0],
  setActiveExam: () => {},
  isLoading: false,
});

export const ActiveExamProvider: React.FC<{
  children: React.ReactNode;
  profileTargetExamId?: string | null;
}> = ({ children, profileTargetExamId }) => {
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const hasSession = Boolean(session?.user?.id);
  const [overrideExamId, setOverrideExamId] = useState<string | null>(() => {
    try {
      return localStorage.getItem(STORAGE_ID_KEY);
    } catch {
      return null;
    }
  });
  const [overrideExamSlug, setOverrideExamSlug] = useState<string | null>(() => {
    try {
      return localStorage.getItem(STORAGE_SLUG_KEY);
    } catch {
      return null;
    }
  });

  const { data: dbExams = [], isLoading } = useQuery<Exam[]>({
    queryKey: ['active-exams', hasSession],
    queryFn: () => examService.getActiveExams(),
    enabled: hasSession,
    staleTime: 10 * 60_000,
  });

  const exams = useMemo(() => mergeWithDefaultExams(dbExams), [dbExams]);

  useEffect(() => {
    if (profileTargetExamId && !overrideExamId && !overrideExamSlug) {
      setOverrideExamId(profileTargetExamId);
    }
  }, [profileTargetExamId, overrideExamId, overrideExamSlug]);

  const activeExam = useMemo(() => {
    // Prefer real DB row matching chosen slug or id
    if (overrideExamSlug) {
      const bySlug =
        dbExams.find((e) => e.slug.toLowerCase() === overrideExamSlug.toLowerCase()) ??
        exams.find((e) => e.slug.toLowerCase() === overrideExamSlug.toLowerCase());
      if (bySlug) return bySlug;
    }
    if (overrideExamId) {
      const byId = exams.find((e) => e.id === overrideExamId);
      if (byId) return byId;
    }
    if (profileTargetExamId) {
      const byProfile = exams.find((e) => e.id === profileTargetExamId);
      if (byProfile) return byProfile;
    }
    return exams[0] ?? null;
  }, [dbExams, exams, overrideExamId, overrideExamSlug, profileTargetExamId]);

  // Sync green-graded 3-track brand color (GAT #047857 -> Tahsili #15803D -> STEP #4D7C0F)
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const slug = activeExam?.slug?.toLowerCase();
    const isMawhiba = slug === 'mawhiba';
    const isStep = slug === 'step';
    const isTahsili = slug === 'tahsili';
    document.documentElement.dataset.exam = isMawhiba
      ? 'mawhiba'
      : isStep
        ? 'step'
        : isTahsili
          ? 'tahsili'
          : 'gat';
    const themeColorMeta = document.querySelector('meta[name="theme-color"]');
    if (themeColorMeta) {
      themeColorMeta.setAttribute(
        'content',
        isMawhiba ? '#4F46E5' : isStep ? '#4D7C0F' : isTahsili ? '#15803D' : '#047857'
      );
    }
  }, [activeExam?.slug]);

  const handleSelectExam = useCallback(
    (exam: Exam) => {
      const resolved =
        dbExams.find((e) => e.slug.toLowerCase() === exam.slug.toLowerCase()) ?? exam;

      setOverrideExamId(resolved.id);
      setOverrideExamSlug(resolved.slug);

      try {
        localStorage.setItem(STORAGE_ID_KEY, resolved.id);
        localStorage.setItem(STORAGE_SLUG_KEY, resolved.slug);
      } catch {
        // تجاهل أخطاء التخزين المحلي
      }

      // If a fallback entry was clicked before DB row loaded, resolve real UUID by slug
      if (resolved.id.startsWith('fallback-')) {
        void examService
          .getExamBySlug(resolved.slug)
          .then((dbExam) => {
            setOverrideExamId(dbExam.id);
            setOverrideExamSlug(dbExam.slug);
            try {
              localStorage.setItem(STORAGE_ID_KEY, dbExam.id);
              localStorage.setItem(STORAGE_SLUG_KEY, dbExam.slug);
            } catch {
              // ignore
            }
            void queryClient.invalidateQueries();
          })
          .catch(() => {
            void queryClient.invalidateQueries();
          });
      } else {
        void queryClient.invalidateQueries();
      }
    },
    [dbExams, queryClient]
  );

  const contextValue = useMemo<ActiveExamContextValue>(
    () => ({
      exams,
      activeExam,
      setActiveExam: handleSelectExam,
      isLoading,
    }),
    [exams, activeExam, handleSelectExam, isLoading]
  );

  return (
    <ActiveExamContext.Provider value={contextValue}>
      {children}
    </ActiveExamContext.Provider>
  );
};

export const useActiveExam = () => useContext(ActiveExamContext);
