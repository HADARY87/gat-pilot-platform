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
    { data: sectionRows, error: secError },
  ] = await Promise.all([
    supabase
      .from('questions')
      .select('id, section_id, is_published, is_explanation_complete, audio_url')
      .eq('exam_id', examId),
    supabase
      .from('skills')
      .select('id, is_video_ready')
      .eq('exam_id', examId),
    supabase
      .from('sections')
      .select('id, slug, title_ar')
      .eq('exam_id', examId),
  ]);

  if (qError) {
    throw new Error(qError.message);
  }
  if (sError) {
    throw new Error(sError.message);
  }
  if (secError) {
    throw new Error(secError.message);
  }

  const questions = (questionRows ?? []) as Array<{
    id: UUID;
    section_id?: UUID | null;
    is_published?: boolean | null;
    is_explanation_complete?: boolean | null;
    audio_url?: string | null;
  }>;
  const skills = (skillRows ?? []) as Array<{
    id: UUID;
    is_video_ready?: boolean | null;
  }>;
  const sections = (sectionRows ?? []) as Array<{
    id: UUID;
    slug?: string | null;
    title_ar?: string | null;
  }>;

  const listeningSectionIds = new Set<UUID>(
    sections
      .filter(
        (sec) =>
          (sec.slug ?? '').toLowerCase().includes('listening') ||
          /listening|مسموع|استماع/i.test(sec.title_ar ?? '')
      )
      .map((sec) => sec.id)
  );

  const totalQuestions = questions.length;
  const publishedQuestions = questions.filter((q) => Boolean(q.is_published)).length;
  const draftQuestions = totalQuestions - publishedQuestions;
  const completeExplanations = questions.filter((q) => Boolean(q.is_explanation_complete)).length;

  const publishedListening = questions.filter(
    (q) => Boolean(q.is_published) && Boolean(q.section_id) && listeningSectionIds.has(q.section_id!)
  );
  const listeningPool =
    publishedListening.length > 0
      ? publishedListening
      : questions.filter(
          (q) => Boolean(q.section_id) && listeningSectionIds.has(q.section_id!)
        );

  const listeningTotal = listeningPool.length;
  const listeningWithAudio = listeningPool.filter(
    (q) => typeof q.audio_url === 'string' && q.audio_url.trim().length > 0
  ).length;
  const allWithAudio = questions.filter(
    (q) => typeof q.audio_url === 'string' && q.audio_url.trim().length > 0
  ).length;

  const audioDenominator = listeningSectionIds.size > 0 ? listeningTotal : totalQuestions;
  const audioCount = listeningSectionIds.size > 0 ? listeningWithAudio : allWithAudio;
  const audioPct = audioDenominator > 0 ? Math.round((audioCount / audioDenominator) * 100) : 0;

  const skillsTotal = skills.length;
  const skillsWithVideo = skills.filter((s) => Boolean(s.is_video_ready)).length;

  return {
    exam_id: examId,
    total_questions: totalQuestions,
    published_questions: publishedQuestions,
    draft_questions: draftQuestions,
    complete_explanations: completeExplanations,
    with_audio: audioCount,
    skills_total: skillsTotal,
    skills_with_video: skillsWithVideo,
    explanation_pct:
      totalQuestions > 0 ? Math.round((completeExplanations / totalQuestions) * 100) : 0,
    audio_pct: audioPct,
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

const OPTION_KEYS: readonly OptionKey[] = ['A', 'B', 'C', 'D'];
const INFERENCE_MISSING_PASSAGE_RE =
  /(?:according to the passage|based on the passage|from the passage|in the passage|في القطعة|من النص|في النص أعلاه|وفقاً للقطعة|بناءً على النص)/i;
const DISTRACTOR_CORRECT_CLAIM_RE =
  /(?:الإجابة الصحيحة|خيار صحيح|هو الصحيح|تعد صحيحة|يعد صحيحاً|صحيحة لأنها|صحيح لأن|this is correct|is the correct answer|correct option|correct answer|\bcorrect\b|صحيح)/gi;

/**
 * Strips stray leading `?` or `.` at the start of English strings caused by RTL/LTR mixing.
 */
export function sanitizeMixedRtlEnglishText(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return '';
  const match = /^([?.،؛!]+)\s*([A-Za-z0-9"'(\[].*)$/.exec(trimmed);
  if (!match) return trimmed;
  const [, leadingPunct, rest] = match;
  const cleanRest = rest.trim();
  if (!cleanRest) return '';
  if (/[?.!]$/.test(cleanRest)) return cleanRest;
  const asciiPunct = leadingPunct.includes('?') ? '?' : '.';
  return `${cleanRest}${asciiPunct}`;
}

export function sanitizeDistractorExplanations(
  raw: Record<string, unknown> | null | undefined,
  correctOption: OptionKey
): {
  cleaned: Partial<Record<OptionKey, string>>;
  hadCorrectClaim: boolean;
} {
  const cleaned: Partial<Record<OptionKey, string>> = {};
  let hadCorrectClaim = false;
  if (!raw || typeof raw !== 'object') {
    return { cleaned, hadCorrectClaim };
  }

  for (const key of OPTION_KEYS) {
    if (key === correctOption) continue;
    const val = raw[key];
    if (typeof val !== 'string') continue;
    const trimmed = sanitizeMixedRtlEnglishText(val);
    if (!trimmed) continue;
    if (DISTRACTOR_CORRECT_CLAIM_RE.test(trimmed)) {
      hadCorrectClaim = true;
    }
    DISTRACTOR_CORRECT_CLAIM_RE.lastIndex = 0;
    const sanitized = trimmed
      .replace(DISTRACTOR_CORRECT_CLAIM_RE, '')
      .replace(/\s{2,}/g, ' ')
      .replace(/^[,،.\-:\s]+/, '')
      .trim();
    if (sanitized) {
      cleaned[key] = sanitized;
    }
  }

  return { cleaned, hadCorrectClaim };
}

export interface QuestionQualityCandidate {
  id?: UUID;
  exam_id: UUID;
  section_id: UUID;
  skill_id: UUID | null;
  question_type?: string | null;
  stem_ar: string;
  passage_text?: string | null;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correct_option: string;
  difficulty_level?: number | null;
  explanation_ar?: string | null;
  distractor_explanations?: Record<string, unknown> | null;
  is_explanation_complete?: boolean | null;
  skill_title?: string | null;
}

export function preserveReplacementSlot<T extends Partial<QuestionQualityCandidate>>(
  sourceSlot: Pick<
    QuestionQualityCandidate,
    'exam_id' | 'section_id' | 'skill_id' | 'difficulty_level' | 'question_type'
  >,
  generated: T
): T & {
  exam_id: UUID;
  section_id: UUID;
  skill_id: UUID | null;
  difficulty_level: 1 | 2 | 3;
  question_type: string;
} {
  const rawDiff = Number(sourceSlot.difficulty_level ?? 2);
  const difficulty_level: 1 | 2 | 3 = rawDiff === 1 ? 1 : rawDiff === 3 ? 3 : 2;
  return {
    ...generated,
    exam_id: sourceSlot.exam_id,
    section_id: sourceSlot.section_id,
    skill_id: sourceSlot.skill_id,
    difficulty_level,
    question_type: sourceSlot.question_type || 'mcq',
  };
}

export function validateQuestionQuality(candidate: QuestionQualityCandidate): {
  valid: boolean;
  isExplanationComplete: boolean;
  sanitizedStem: string;
  sanitizedOptions: Record<OptionKey, string>;
  sanitizedDistractors: Partial<Record<OptionKey, string>>;
  reasons: string[];
} {
  const reasons: string[] = [];
  const sanitizedStem = sanitizeMixedRtlEnglishText(candidate.stem_ar ?? '');
  const sanitizedPassage = sanitizeMixedRtlEnglishText(candidate.passage_text ?? '');
  const sanitizedExplanation = sanitizeMixedRtlEnglishText(candidate.explanation_ar ?? '');

  const sanitizedOptions: Record<OptionKey, string> = {
    A: sanitizeMixedRtlEnglishText(candidate.option_a ?? ''),
    B: sanitizeMixedRtlEnglishText(candidate.option_b ?? ''),
    C: sanitizeMixedRtlEnglishText(candidate.option_c ?? ''),
    D: sanitizeMixedRtlEnglishText(candidate.option_d ?? ''),
  };

  const upperCorrect = String(candidate.correct_option ?? '').trim().toUpperCase();
  const validCorrectOption = OPTION_KEYS.includes(upperCorrect as OptionKey)
    ? (upperCorrect as OptionKey)
    : null;

  if (!validCorrectOption || !sanitizedOptions[validCorrectOption]) {
    reasons.push('missing_or_unaligned_correct_option');
  }

  const nonEmptyOptions = OPTION_KEYS.map((k) => sanitizedOptions[k].toLowerCase()).filter(Boolean);
  if (nonEmptyOptions.length < 4 || new Set(nonEmptyOptions).size < 4) {
    reasons.push('invalid_or_duplicate_options');
  }

  const isInference =
    /inference|استنتاج/i.test(candidate.skill_title ?? '') ||
    /inference|infer|imply|conclude|استنتاج|يُستنتج/i.test(sanitizedStem);
  if (isInference && !sanitizedPassage) {
    if (INFERENCE_MISSING_PASSAGE_RE.test(sanitizedStem) || sanitizedStem.length < 45) {
      reasons.push('inference_missing_passage_or_facts');
    }
  }

  const { cleaned: sanitizedDistractors, hadCorrectClaim } = sanitizeDistractorExplanations(
    candidate.distractor_explanations,
    validCorrectOption ?? 'A'
  );
  if (hadCorrectClaim) {
    reasons.push('distractor_contains_correct_claim');
  }

  const hasAllNonAnswerDistractors = validCorrectOption
    ? OPTION_KEYS.filter((k) => k !== validCorrectOption).every(
        (k) => typeof sanitizedDistractors[k] === 'string' && sanitizedDistractors[k]!.length > 0
      )
    : false;

  const isExplanationComplete =
    Boolean(sanitizedExplanation) &&
    reasons.length === 0 &&
    (hasAllNonAnswerDistractors || Object.keys(sanitizedDistractors).length > 0);

  return {
    valid: reasons.length === 0,
    isExplanationComplete,
    sanitizedStem,
    sanitizedOptions,
    sanitizedDistractors,
    reasons,
  };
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
    const cleanTrick = updates.quick_trick ? sanitizeMixedRtlEnglishText(updates.quick_trick) : '';
    payload.quick_trick = cleanTrick || null;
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
  const { data: candidates, error: fetchError } = await supabase
    .from('questions')
    .select(
      'id, exam_id, section_id, skill_id, question_type, stem_ar, passage_text, option_a, option_b, option_c, option_d, correct_option, difficulty_level, explanation_ar, distractor_explanations, is_explanation_complete'
    )
    .eq('exam_id', examId)
    .eq('is_published', false)
    .eq('is_explanation_complete', true)
    .not('skill_id', 'is', null)
    .limit(200);

  if (fetchError) {
    throw new Error(fetchError.message);
  }

  const rows = (candidates ?? []) as Array<QuestionQualityCandidate & { id: UUID }>;
  if (rows.length === 0) {
    return 0;
  }

  const readyIds: UUID[] = [];
  const invalidIds: UUID[] = [];

  for (const row of rows) {
    const check = validateQuestionQuality(row);
    if (check.valid && check.isExplanationComplete) {
      readyIds.push(row.id);
    } else {
      invalidIds.push(row.id);
    }
  }

  if (invalidIds.length > 0) {
    await supabase
      .from('questions')
      .update({ is_explanation_complete: false })
      .in('id', invalidIds);
  }

  if (readyIds.length === 0) {
    return 0;
  }

  const { data, error } = await supabase
    .from('questions')
    .update({ is_published: true })
    .in('id', readyIds)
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

export interface MissingReplacementSlot {
  exam_id: UUID;
  section_id: UUID;
  skill_id: UUID;
  difficulty_level: 1 | 2 | 3;
  question_type: string;
  backup_count: number;
  missing_count: number;
}

export async function fetchMissingReplacementSlots(
  examId?: UUID
): Promise<MissingReplacementSlot[]> {
  const { data, error } = await supabase.rpc('get_missing_replacement_slots');
  if (error) {
    throw new Error(error.message);
  }

  const rows = Array.isArray(data) ? (data as Record<string, unknown>[]) : [];
  const mapped: MissingReplacementSlot[] = rows
    .map((row) => {
      const rawDiff = Number(row.difficulty_level ?? 2);
      const difficulty_level: 1 | 2 | 3 = rawDiff === 1 ? 1 : rawDiff === 3 ? 3 : 2;
      return {
        exam_id: String(row.exam_id ?? ''),
        section_id: String(row.section_id ?? ''),
        skill_id: String(row.skill_id ?? ''),
        difficulty_level,
        question_type: String(row.question_type ?? 'mcq'),
        backup_count: Math.max(0, Number(row.backup_count ?? 0)),
        missing_count: Math.max(0, Number(row.missing_count ?? 0)),
      };
    })
    .filter((slot) => Boolean(slot.exam_id && slot.section_id && slot.skill_id && slot.missing_count > 0));

  return examId ? mapped.filter((slot) => slot.exam_id === examId) : mapped;
}

const REPLACEMENT_ENDPOINT = '/api/admin/generate-replacement-question';

export async function generateAndSaveReplacementForSlot(
  slot: MissingReplacementSlot
): Promise<{ status: 'inserted' | 'skipped' | 'failed'; reason?: string }> {
  try {
    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    const accessToken = sessionData?.session?.access_token?.trim();
    if (sessionError || !accessToken) {
      return {
        status: 'failed',
        reason: `fn=${REPLACEMENT_ENDPOINT} | Missing authenticated admin session`,
      };
    }

    const res = await fetch(REPLACEMENT_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        exam_id: slot.exam_id,
        section_id: slot.section_id,
        skill_id: slot.skill_id,
        difficulty_level: slot.difficulty_level,
        question_type: slot.question_type,
      }),
    });

    const rawText = await res.text().catch(() => '');
    let data: unknown = null;
    if (rawText) {
      try {
        data = JSON.parse(rawText);
      } catch {
        data = null;
      }
    }

    if (!res.ok) {
      const serverErr =
        data && typeof data === 'object' && 'error' in data && (data as { error?: unknown }).error
          ? String((data as { error?: unknown }).error)
          : rawText.trim().slice(0, 240);
      return {
        status: 'failed',
        reason: `fn=${REPLACEMENT_ENDPOINT} | status=${res.status}${res.statusText ? ` ${res.statusText}` : ''}${serverErr ? ` | ${serverErr}` : ''}`,
      };
    }

    if (!data || typeof data !== 'object') {
      return {
        status: 'failed',
        reason: `fn=${REPLACEMENT_ENDPOINT} | empty_generation_response`,
      };
    }

    if ('error' in data && (data as { error?: unknown }).error) {
      return {
        status: 'failed',
        reason: `fn=${REPLACEMENT_ENDPOINT} | ${String((data as { error?: unknown }).error)}`,
      };
    }

    const rawCandidate = (
      'question' in (data as Record<string, unknown>) &&
      (data as Record<string, unknown>).question &&
      typeof (data as Record<string, unknown>).question === 'object'
        ? (data as Record<string, unknown>).question
        : data
    ) as Partial<QuestionQualityCandidate> & {
      quick_trick?: string | null;
      quick_trick_ar?: string | null;
    };

    const slotted = preserveReplacementSlot(slot, {
      stem_ar: String(rawCandidate.stem_ar ?? ''),
      passage_text: rawCandidate.passage_text ?? null,
      option_a: String(rawCandidate.option_a ?? ''),
      option_b: String(rawCandidate.option_b ?? ''),
      option_c: String(rawCandidate.option_c ?? ''),
      option_d: String(rawCandidate.option_d ?? ''),
      correct_option: String(rawCandidate.correct_option ?? ''),
      explanation_ar: rawCandidate.explanation_ar ?? null,
      distractor_explanations: rawCandidate.distractor_explanations ?? {},
      skill_title: rawCandidate.skill_title ?? null,
    });

    const quality = validateQuestionQuality(slotted);
    if (!quality.valid || !quality.isExplanationComplete) {
      return { status: 'skipped', reason: quality.reasons.join(',') || 'quality_gate_failed' };
    }

    const cleanCorrect = String(slotted.correct_option).trim().toUpperCase() as OptionKey;
    const { cleaned: cleanDistractors } = sanitizeDistractorExplanations(
      slotted.distractor_explanations,
      cleanCorrect
    );
    const cleanExplanation = sanitizeMixedRtlEnglishText(slotted.explanation_ar ?? '');
    const cleanPassage = slotted.passage_text
      ? sanitizeMixedRtlEnglishText(slotted.passage_text)
      : null;
    const rawQuickTrick = rawCandidate.quick_trick ?? rawCandidate.quick_trick_ar ?? null;
    const cleanQuickTrick = rawQuickTrick
      ? sanitizeMixedRtlEnglishText(String(rawQuickTrick))
      : null;

    const { error: insertError } = await supabase.from('questions').insert({
      exam_id: slotted.exam_id,
      section_id: slotted.section_id,
      skill_id: slotted.skill_id,
      difficulty_level: slotted.difficulty_level,
      question_type: slotted.question_type,
      stem_ar: quality.sanitizedStem,
      passage_text: cleanPassage,
      option_a: quality.sanitizedOptions.A,
      option_b: quality.sanitizedOptions.B,
      option_c: quality.sanitizedOptions.C,
      option_d: quality.sanitizedOptions.D,
      correct_option: cleanCorrect,
      explanation_ar: cleanExplanation,
      quick_trick: cleanQuickTrick,
      distractor_explanations: cleanDistractors,
      is_published: true,
      lifecycle_status: 'active',
    });

    if (insertError) {
      return { status: 'failed', reason: insertError.message };
    }

    return { status: 'inserted' };
  } catch (err) {
    return {
      status: 'failed',
      reason: `fn=${REPLACEMENT_ENDPOINT} | ${err instanceof Error ? err.message : String(err)}`,
    };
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
  fetchMissingReplacementSlots,
  generateAndSaveReplacementForSlot,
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
