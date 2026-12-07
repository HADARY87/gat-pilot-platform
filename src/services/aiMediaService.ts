// ============================================================================
// Phase 7.1: Lightweight AI Media & Daily Drip Service — Isolated DAL
// - Strict Column Projection everywhere (zero `select('*')`)
// - React Query caching helpers with high `staleTime` to minimize Egress
// ============================================================================

import { useQuery } from '@tanstack/react-query';
import { supabase } from '../lib/supabaseClient';
import type {
  DailyLesson,
  ExamCompletenessStats,
  OptionKey,
  QuestionSolutionPayload,
  StudentDailyProgress,
  UUID,
} from '../types/domain';

const DAILY_LESSON_COLUMNS =
  'id, exam_id, skill_id, title_ar, summary_ar, question_ids, scheduled_at, is_published, created_at';

const DAILY_PROGRESS_COLUMNS = 'id, user_id, lesson_id, completed_at, score_percent';

async function resolveCurrentUserId(): Promise<UUID | null> {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) {
    return null;
  }
  return data.user.id;
}

export async function fetchTodayLesson(examId: UUID): Promise<DailyLesson | null> {
  const nowIso = new Date().toISOString();

  const { data: lessonRow, error: lessonError } = await supabase
    .from('daily_lessons')
    .select(DAILY_LESSON_COLUMNS)
    .eq('exam_id', examId)
    .eq('is_published', true)
    .lte('scheduled_at', nowIso)
    .order('scheduled_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (lessonError) {
    throw new Error(lessonError.message);
  }

  if (!lessonRow) {
    return null;
  }

  const lesson = lessonRow as DailyLesson;
  const userId = await resolveCurrentUserId();

  if (!userId) {
    return {
      ...lesson,
      is_completed: false,
      score_percent: null,
    };
  }

  const { data: progressRow } = await supabase
    .from('student_daily_progress')
    .select('lesson_id, score_percent')
    .eq('user_id', userId)
    .eq('lesson_id', lesson.id)
    .maybeSingle();

  return {
    ...lesson,
    is_completed: Boolean(progressRow),
    score_percent: progressRow ? Number((progressRow as { score_percent: number }).score_percent) : null,
  };
}

export async function fetchQuestionSolution(
  questionId: UUID
): Promise<QuestionSolutionPayload | null> {
  const { data, error } = await supabase.rpc('get_question_solution', {
    p_question_id: questionId,
  });

  if (error) {
    throw new Error(error.message);
  }

  const row = (Array.isArray(data) ? data[0] : data) as Record<string, unknown> | undefined;
  if (!row || !row.question_id) {
    return null;
  }

  const rawAnswer = String(row.correct_answer ?? 'A').toUpperCase();
  const correctAnswer: OptionKey =
    rawAnswer === 'A' || rawAnswer === 'B' || rawAnswer === 'C' || rawAnswer === 'D'
      ? rawAnswer
      : 'A';

  return {
    question_id: String(row.question_id),
    correct_answer: correctAnswer,
    explanation_ar: String(row.explanation_ar ?? ''),
    quick_trick: row.quick_trick ? String(row.quick_trick) : null,
    audio_url: row.audio_url ? String(row.audio_url) : null,
    audio_lang: row.audio_lang ? String(row.audio_lang) : 'ar-SA',
    skill_id: row.skill_id ? String(row.skill_id) : null,
    skill_title_ar: row.skill_title_ar ? String(row.skill_title_ar) : null,
    video_url: row.video_url ? String(row.video_url) : null,
    video_start_sec: Number(row.video_start_sec ?? 0),
    video_end_sec:
      row.video_end_sec !== null && row.video_end_sec !== undefined
        ? Number(row.video_end_sec)
        : null,
    video_duration_sec:
      row.video_duration_sec !== null && row.video_duration_sec !== undefined
        ? Number(row.video_duration_sec)
        : null,
    is_video_ready: Boolean(row.is_video_ready),
  };
}

export async function getCompletenessStats(examId: UUID): Promise<ExamCompletenessStats> {
  const [
    { data: questionRows, error: qError },
    { data: skillRows, error: sError },
  ] = await Promise.all([
    supabase
      .from('questions')
      .select('id, is_published, is_explanation_complete, audio_url')
      .eq('exam_id', examId),
    supabase
      .from('skills')
      .select('id, is_video_ready')
      .eq('exam_id', examId),
  ]);

  if (qError) {
    throw new Error(qError.message);
  }
  if (sError) {
    throw new Error(sError.message);
  }

  const questions = (questionRows ?? []) as Array<{
    id: UUID;
    is_published?: boolean | null;
    is_explanation_complete?: boolean | null;
    audio_url?: string | null;
  }>;
  const skills = (skillRows ?? []) as Array<{
    id: UUID;
    is_video_ready?: boolean | null;
  }>;

  const totalQuestions = questions.length;
  const publishedQuestions = questions.filter((q) => Boolean(q.is_published)).length;
  const draftQuestions = totalQuestions - publishedQuestions;
  const completeExplanations = questions.filter((q) => Boolean(q.is_explanation_complete)).length;
  const withAudio = questions.filter(
    (q) => typeof q.audio_url === 'string' && q.audio_url.trim().length > 0
  ).length;
  const skillsTotal = skills.length;
  const skillsWithVideo = skills.filter((s) => Boolean(s.is_video_ready)).length;

  return {
    exam_id: examId,
    total_questions: totalQuestions,
    published_questions: publishedQuestions,
    draft_questions: draftQuestions,
    complete_explanations: completeExplanations,
    with_audio: withAudio,
    skills_total: skillsTotal,
    skills_with_video: skillsWithVideo,
    explanation_pct:
      totalQuestions > 0 ? Math.round((completeExplanations / totalQuestions) * 100) : 0,
    audio_pct: totalQuestions > 0 ? Math.round((withAudio / totalQuestions) * 100) : 0,
    video_pct: skillsTotal > 0 ? Math.round((skillsWithVideo / skillsTotal) * 100) : 0,
  };
}

export async function markDailyLessonComplete(
  lessonId: UUID,
  scorePercent = 100
): Promise<StudentDailyProgress> {
  const userId = await resolveCurrentUserId();
  if (!userId) {
    throw new Error('يرجى تسجيل الدخول لحفظ تقدم الدرس اليومي.');
  }

  const safeScore = Math.min(100, Math.max(0, Math.round(scorePercent)));

  const { data, error } = await supabase
    .from('student_daily_progress')
    .upsert(
      {
        user_id: userId,
        lesson_id: lessonId,
        score_percent: safeScore,
        completed_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,lesson_id' }
    )
    .select(DAILY_PROGRESS_COLUMNS)
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? 'تعذّر حفظ إتمام الدرس اليومي.');
  }

  return data as StudentDailyProgress;
}

// ----------------------------------------------------------------------------
// Phase 7.3: Admin Content Studio Operations (Strict Column Projection)
// ----------------------------------------------------------------------------

export interface StudioIncompleteQuestionRow {
  id: UUID;
  skill_id: UUID | null;
  stem_ar: string;
  explanation_ar: string | null;
  quick_trick: string | null;
  audio_url: string | null;
  audio_lang: string | null;
  is_published: boolean;
  is_explanation_complete: boolean | null;
}

export interface StudioSkillVideoRow {
  id: UUID;
  title_ar: string;
  slug: string;
  video_url: string | null;
  video_start_sec: number | null;
  video_end_sec: number | null;
  is_video_ready: boolean;
}

export interface SkillQuestionPickRow {
  id: UUID;
  stem_ar: string;
  is_published: boolean;
}

export async function listQuestionsNeedingMedia(
  examId: UUID,
  limit = 25
): Promise<StudioIncompleteQuestionRow[]> {
  const { data, error } = await supabase
    .from('questions')
    .select(
      'id, skill_id, stem_ar, explanation_ar, quick_trick, audio_url, audio_lang, is_published, is_explanation_complete'
    )
    .eq('exam_id', examId)
    .or('quick_trick.is.null,quick_trick.eq.,audio_url.is.null,audio_url.eq.')
    .order('is_published', { ascending: true })
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) {
    throw new Error(error.message);
  }

  return (data ?? []) as StudioIncompleteQuestionRow[];
}

export async function updateQuestionAiMedia(
  questionId: UUID,
  updates: {
    quick_trick?: string | null;
    audio_url?: string | null;
    audio_lang?: string | null;
  }
): Promise<void> {
  const payload: Record<string, unknown> = {};
  if (updates.quick_trick !== undefined) {
    payload.quick_trick = updates.quick_trick?.trim() || null;
  }
  if (updates.audio_url !== undefined) {
    payload.audio_url = updates.audio_url?.trim() || null;
  }
  if (updates.audio_lang !== undefined) {
    payload.audio_lang = updates.audio_lang?.trim() || 'ar-SA';
  }

  const { error } = await supabase
    .from('questions')
    .update(payload)
    .eq('id', questionId);

  if (error) {
    throw new Error(error.message);
  }
}

export async function autoPublishReadyQuestions(examId: UUID): Promise<number> {
  const { data, error } = await supabase
    .from('questions')
    .update({ is_published: true })
    .eq('exam_id', examId)
    .eq('is_published', false)
    .eq('is_explanation_complete', true)
    .not('skill_id', 'is', null)
    .select('id');

  if (error) {
    throw new Error(error.message);
  }

  return (data ?? []).length;
}

export async function listSkillsForVideoBinder(examId: UUID): Promise<StudioSkillVideoRow[]> {
  const { data, error } = await supabase
    .from('skills')
    .select('id, title_ar, slug, video_url, video_start_sec, video_end_sec, is_video_ready')
    .eq('exam_id', examId)
    .order('title_ar', { ascending: true });

  if (error) {
    throw new Error(error.message);
  }

  return (data ?? []) as StudioSkillVideoRow[];
}

export async function updateSkillVideoMetadata(
  skillId: UUID,
  payload: {
    video_url: string | null;
    video_start_sec: number;
    video_end_sec: number | null;
  }
): Promise<void> {
  const cleanUrl = payload.video_url?.trim() || null;
  const safeStart = Math.max(0, Math.floor(payload.video_start_sec || 0));
  const safeEnd =
    payload.video_end_sec !== null && payload.video_end_sec > safeStart
      ? Math.floor(payload.video_end_sec)
      : null;

  const { error } = await supabase
    .from('skills')
    .update({
      video_url: cleanUrl,
      video_start_sec: safeStart,
      video_end_sec: safeEnd,
      is_video_ready: Boolean(cleanUrl),
    })
    .eq('id', skillId);

  if (error) {
    throw new Error(error.message);
  }
}

export async function listSkillQuestionSummaries(
  examId: UUID,
  skillId: UUID
): Promise<SkillQuestionPickRow[]> {
  const { data, error } = await supabase
    .from('questions')
    .select('id, stem_ar, is_published')
    .eq('exam_id', examId)
    .eq('skill_id', skillId)
    .order('is_published', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(20);

  if (error) {
    throw new Error(error.message);
  }

  return (data ?? []) as SkillQuestionPickRow[];
}

export async function listDailyLessonsAdmin(examId: UUID): Promise<DailyLesson[]> {
  const { data, error } = await supabase
    .from('daily_lessons')
    .select(DAILY_LESSON_COLUMNS)
    .eq('exam_id', examId)
    .order('scheduled_at', { ascending: false })
    .limit(30);

  if (error) {
    throw new Error(error.message);
  }

  return (data ?? []) as DailyLesson[];
}

export async function createDailyLesson(input: {
  exam_id: UUID;
  skill_id: UUID | null;
  title_ar: string;
  summary_ar: string | null;
  question_ids: UUID[];
  scheduled_at: string;
  is_published?: boolean;
}): Promise<DailyLesson> {
  const { data, error } = await supabase
    .from('daily_lessons')
    .insert({
      exam_id: input.exam_id,
      skill_id: input.skill_id,
      title_ar: input.title_ar.trim(),
      summary_ar: input.summary_ar?.trim() || null,
      question_ids: input.question_ids,
      scheduled_at: input.scheduled_at,
      is_published: input.is_published ?? true,
    })
    .select(DAILY_LESSON_COLUMNS)
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? 'تعذّر جدولة الدرس اليومي.');
  }

  return data as DailyLesson;
}

export async function toggleDailyLessonPublish(
  lessonId: UUID,
  isPublished: boolean
): Promise<void> {
  const { error } = await supabase
    .from('daily_lessons')
    .update({ is_published: isPublished })
    .eq('id', lessonId);

  if (error) {
    throw new Error(error.message);
  }
}

export async function deleteDailyLesson(lessonId: UUID): Promise<void> {
  const { error } = await supabase
    .from('daily_lessons')
    .delete()
    .eq('id', lessonId);

  if (error) {
    throw new Error(error.message);
  }
}

export const aiMediaService = {
  fetchTodayLesson,
  fetchQuestionSolution,
  getCompletenessStats,
  markDailyLessonComplete,
  listQuestionsNeedingMedia,
  updateQuestionAiMedia,
  autoPublishReadyQuestions,
  listSkillsForVideoBinder,
  updateSkillVideoMetadata,
  listSkillQuestionSummaries,
  listDailyLessonsAdmin,
  createDailyLesson,
  toggleDailyLessonPublish,
  deleteDailyLesson,
};

// ----------------------------------------------------------------------------
// React Query Cached Hooks (High staleTime to minimize Supabase Egress)
// ----------------------------------------------------------------------------

export function useTodayLessonQuery(examId: UUID | undefined) {
  return useQuery({
    queryKey: ['daily-lesson-today', examId],
    queryFn: () => fetchTodayLesson(examId!),
    enabled: Boolean(examId && !examId.startsWith('fallback-')),
    staleTime: 10 * 60 * 1000, // 10 minutes
    gcTime: 30 * 60 * 1000,
  });
}

export function useQuestionSolutionQuery(questionId: UUID | undefined, enabled = true) {
  return useQuery({
    queryKey: ['question-solution', questionId],
    queryFn: () => fetchQuestionSolution(questionId!),
    enabled: Boolean(questionId && enabled),
    staleTime: 30 * 60 * 1000, // 30 minutes (solutions rarely change)
    gcTime: 60 * 60 * 1000,
  });
}

export function useCompletenessStatsQuery(examId: UUID | undefined) {
  return useQuery({
    queryKey: ['exam-completeness-stats', examId],
    queryFn: () => getCompletenessStats(examId!),
    enabled: Boolean(examId && !examId.startsWith('fallback-')),
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}
