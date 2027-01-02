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
    supabase.rpc('admin_get_completeness_stats', {
      p_exam_id: examId,
    }),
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
  section_id?: UUID | null;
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
  const { data, error } = await supabase.rpc('admin_list_questions_needing_media', {
    p_exam_id: examId,
    p_limit: limit,
  });

  if (error) {
    throw new Error(error.message);
  }

  return (Array.isArray(data) ? data : []) as StudioIncompleteQuestionRow[];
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
  listening_script?: string | null;
  audio_url?: string | null;
  batch_label?: string | null;
  content_hash?: string | null;
  quick_trick?: string | null;
}

// ----------------------------------------------------------------------------
// STEP content factory: staged drafts, set generation, dedupe + quality gates
// Factory output is ALWAYS inserted as a draft (is_published = false) and is
// published only through approveStagedDrafts() after human review.
// ----------------------------------------------------------------------------

export const TODO_AUDIO_PREFIX = 'TODO://step-audio/';

export function isTodoAudioUrl(audioUrl: string | null | undefined): boolean {
  return typeof audioUrl === 'string' && audioUrl.trim().startsWith(TODO_AUDIO_PREFIX);
}

/** A listening draft is publishable only once real (non-TODO) audio exists. */
export function listeningAudioBlocksPublish(candidate: {
  listening_script?: string | null;
  audio_url?: string | null;
}): boolean {
  if (!candidate.listening_script?.trim()) return false;
  return !candidate.audio_url?.trim() || isTodoAudioUrl(candidate.audio_url);
}

export type FactorySetKind =
  | 'listening_dialogue'
  | 'listening_lecture'
  | 'listening_announcement'
  | 'reading_set';

export interface FactorySetSpec {
  kind: FactorySetKind;
  /** Spoken-duration band in seconds (listening kinds only). */
  durationSec: [number, number] | null;
  questionCount: [number, number];
  /** Word-count gate for the shared script (listening) or passage (reading). */
  stimulusWords: [number, number];
  batchPrefix: 'STEP-LF' | 'STEP-RD';
}

export const FACTORY_SET_SPECS: Record<FactorySetKind, FactorySetSpec> = {
  // ~130-150 wpm speech: 40-60s ≈ 90-150 words.
  listening_dialogue: {
    kind: 'listening_dialogue',
    durationSec: [40, 60],
    questionCount: [3, 4],
    stimulusWords: [90, 150],
    batchPrefix: 'STEP-LF',
  },
  // 60-120s ≈ 130-300 words.
  listening_lecture: {
    kind: 'listening_lecture',
    durationSec: [60, 120],
    questionCount: [4, 5],
    stimulusWords: [130, 300],
    batchPrefix: 'STEP-LF',
  },
  // 30-50s ≈ 65-125 words.
  listening_announcement: {
    kind: 'listening_announcement',
    durationSec: [30, 50],
    questionCount: [2, 3],
    stimulusWords: [65, 125],
    batchPrefix: 'STEP-LF',
  },
  reading_set: {
    kind: 'reading_set',
    durationSec: null,
    questionCount: [4, 5],
    stimulusWords: [180, 320],
    batchPrefix: 'STEP-RD',
  },
};

export function countWords(text: string | null | undefined): number {
  if (!text?.trim()) return 0;
  return text.trim().split(/\s+/).filter(Boolean).length;
}

/**
 * Normalizes a stem for dedupe: lowercase, strip Arabic diacritics/tatweel and
 * punctuation, collapse whitespace.
 */
export function normalizeStemForDedupe(stem: string): string {
  return stem
    .toLowerCase()
    .replace(/[ً-ٰٟـ]/g, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Token-Jaccard similarity of two stems after normalization (0..1). */
export function stemSimilarity(a: string, b: string): number {
  const tokensA = new Set(normalizeStemForDedupe(a).split(' ').filter(Boolean));
  const tokensB = new Set(normalizeStemForDedupe(b).split(' ').filter(Boolean));
  if (tokensA.size === 0 || tokensB.size === 0) return 0;
  let intersection = 0;
  for (const token of tokensA) {
    if (tokensB.has(token)) intersection += 1;
  }
  return intersection / (tokensA.size + tokensB.size - intersection);
}

/**
 * Content hash over normalized stem + options. Same FNV-1a `q_<hex>_<len>`
 * format as questionImportParser.computeQuestionContentHash so the unique
 * (section_id, content_hash) index dedupes factory and imported items alike.
 */
export function computeFactoryContentHash(
  stem: string,
  optionA: string,
  optionB: string,
  optionC: string,
  optionD: string
): string {
  const normalized = [stem, optionA, optionB, optionC, optionD]
    .map((s) => normalizeStemForDedupe(s))
    .join('|');
  let hash = 2166136261;
  for (let i = 0; i < normalized.length; i += 1) {
    hash ^= normalized.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `q_${(hash >>> 0).toString(16).padStart(8, '0')}_${normalized.length}`;
}

export interface QuestionFingerprint {
  section_id: UUID | null;
  stem_ar: string;
  content_hash: string | null;
}

export async function fetchQuestionFingerprints(
  examId: UUID
): Promise<QuestionFingerprint[]> {
  const { data, error } = await supabase.rpc('admin_get_question_fingerprints', {
    p_exam_id: examId,
  });
  if (error) {
    throw new Error(error.message);
  }
  const rows = Array.isArray(data) ? (data as Record<string, unknown>[]) : [];
  return rows.map((row) => ({
    section_id: row.section_id ? String(row.section_id) : null,
    stem_ar: String(row.stem_ar ?? ''),
    content_hash: row.content_hash ? String(row.content_hash) : null,
  }));
}

/**
 * Returns a duplicate reason when the candidate matches an existing fingerprint
 * (same section: identical content_hash, identical normalized stem, or
 * token-Jaccard similarity >= 0.85), else null.
 */
export function findDuplicateReason(
  candidate: { section_id: UUID; stem_ar: string; content_hash: string },
  fingerprints: QuestionFingerprint[]
): string | null {
  const normalizedStem = normalizeStemForDedupe(candidate.stem_ar);
  for (const fp of fingerprints) {
    if (fp.section_id && fp.section_id !== candidate.section_id) continue;
    if (fp.content_hash && fp.content_hash === candidate.content_hash) {
      return 'duplicate_content_hash';
    }
    if (!fp.stem_ar) continue;
    if (normalizeStemForDedupe(fp.stem_ar) === normalizedStem) {
      return 'duplicate_stem_exact';
    }
    if (stemSimilarity(candidate.stem_ar, fp.stem_ar) >= 0.85) {
      return 'duplicate_stem_similarity>=0.85';
    }
  }
  return null;
}

/**
 * Answer-distribution sanity for a set/batch: not all questions share one
 * correct letter, and no letter exceeds 60% of the set.
 */
export function answerDistributionReasons(correctOptions: string[]): string[] {
  const letters = correctOptions.map((l) => String(l).trim().toUpperCase()).filter(Boolean);
  if (letters.length < 2) return [];
  const counts = new Map<string, number>();
  for (const letter of letters) counts.set(letter, (counts.get(letter) ?? 0) + 1);
  const reasons: string[] = [];
  if (counts.size === 1) reasons.push('answer_distribution_all_same_letter');
  const maxShare = Math.max(...counts.values()) / letters.length;
  if (maxShare > 0.6) reasons.push('answer_distribution_letter_over_60pct');
  return reasons;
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

export interface QuestionQualityGateOptions {
  /** Word-count range enforced when a passage is present. */
  passageWords?: [number, number];
  /** Word-count range enforced when a listening script is present. */
  scriptWords?: [number, number];
  /** Require a passage / listening script respectively. */
  requirePassage?: boolean;
  requireScript?: boolean;
}

export function validateQuestionQuality(
  candidate: QuestionQualityCandidate,
  gate: QuestionQualityGateOptions = {}
): {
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

  // Factory gate: explanation present and ALL 3 distractor traps named.
  if (!sanitizedExplanation) {
    reasons.push('missing_explanation');
  }
  if (!hasAllNonAnswerDistractors) {
    reasons.push('missing_distractor_rationales_all_3_required');
  }

  // Stimulus length gates (passage / listening script word counts).
  const passageWordCount = countWords(sanitizedPassage);
  if (gate.requirePassage && passageWordCount === 0) {
    reasons.push('missing_passage');
  } else if (
    gate.passageWords &&
    passageWordCount > 0 &&
    (passageWordCount < gate.passageWords[0] || passageWordCount > gate.passageWords[1])
  ) {
    reasons.push(
      `passage_word_count_${passageWordCount}_outside_${gate.passageWords[0]}_${gate.passageWords[1]}`
    );
  }
  const scriptWordCount = countWords(candidate.listening_script);
  if (gate.requireScript && scriptWordCount === 0) {
    reasons.push('missing_listening_script');
  } else if (
    gate.scriptWords &&
    scriptWordCount > 0 &&
    (scriptWordCount < gate.scriptWords[0] || scriptWordCount > gate.scriptWords[1])
  ) {
    reasons.push(
      `script_word_count_${scriptWordCount}_outside_${gate.scriptWords[0]}_${gate.scriptWords[1]}`
    );
  }

  const isExplanationComplete =
    Boolean(sanitizedExplanation) && reasons.length === 0 && hasAllNonAnswerDistractors;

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

  const { error } = await supabase.rpc('admin_update_question', {
    p_question_id: questionId,
    p_payload: payload,
  });

  if (error) {
    throw new Error(error.message);
  }
}

export async function autoPublishReadyQuestions(examId: UUID): Promise<number> {
  const { data: candidates, error: fetchError } = await supabase.rpc('admin_list_questions', {
    p_exam_id: examId,
    p_limit: 200,
    p_offset: 0,
  });

  if (fetchError) {
    throw new Error(fetchError.message);
  }

  const rows = ((Array.isArray(candidates) ? candidates : []) as Array<
    QuestionQualityCandidate & { id: UUID; is_published?: boolean | null; is_explanation_complete?: boolean | null; skill_id?: UUID | null }
  >).filter(
    (r) =>
      !r.is_published &&
      r.is_explanation_complete &&
      r.skill_id &&
      // Never auto-publish a listening draft whose audio is still the TODO
      // placeholder (or missing): factory drafts need human approval.
      !listeningAudioBlocksPublish(r)
  );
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

  if (readyIds.length === 0 && invalidIds.length === 0) {
    return 0;
  }

  const { data, error } = await supabase.rpc('admin_auto_publish_questions', {
    p_ready_ids: readyIds,
    p_invalid_ids: invalidIds,
  });

  if (error) {
    throw new Error(error.message);
  }

  return typeof data === 'number' ? data : Number(data ?? 0);
}

export async function listSkillsForVideoBinder(examId: UUID): Promise<StudioSkillVideoRow[]> {
  const { data, error } = await supabase
    .from('skills')
    .select('id, section_id, title_ar, slug, video_url, video_start_sec, video_end_sec, is_video_ready')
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
  const { data, error } = await supabase.rpc('admin_list_skill_question_summaries', {
    p_exam_id: examId,
    p_skill_id: skillId,
    p_limit: 20,
  });

  if (error) {
    throw new Error(error.message);
  }

  return (Array.isArray(data) ? data : []) as SkillQuestionPickRow[];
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

type RawGeneratedQuestion = Partial<QuestionQualityCandidate> & {
  quick_trick?: string | null;
  quick_trick_ar?: string | null;
};

async function postGenerationRequest(
  body: Record<string, unknown>
): Promise<{ data: Record<string, unknown> } | { error: string }> {
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  const accessToken = sessionData?.session?.access_token?.trim();
  if (sessionError || !accessToken) {
    return { error: `fn=${REPLACEMENT_ENDPOINT} | Missing authenticated admin session` };
  }

  const res = await fetch(REPLACEMENT_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(body),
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
      error: `fn=${REPLACEMENT_ENDPOINT} | status=${res.status}${res.statusText ? ` ${res.statusText}` : ''}${serverErr ? ` | ${serverErr}` : ''}`,
    };
  }

  if (!data || typeof data !== 'object') {
    return { error: `fn=${REPLACEMENT_ENDPOINT} | empty_generation_response` };
  }
  if ('error' in data && (data as { error?: unknown }).error) {
    return { error: `fn=${REPLACEMENT_ENDPOINT} | ${String((data as { error?: unknown }).error)}` };
  }
  return { data: data as Record<string, unknown> };
}

/**
 * Builds the admin_create_question payload for a generated candidate that has
 * already passed validateQuestionQuality. Factory inserts are ALWAYS staged
 * drafts (is_published = false); publishing happens only via
 * approveStagedDrafts() after human review. listening_script / audio_url /
 * batch_label / content_hash are carried end-to-end (Worker -> here -> RPC).
 */
function buildFactoryInsertPayload(
  slotted: ReturnType<typeof preserveReplacementSlot<RawGeneratedQuestion & {
    stem_ar: string;
    option_a: string;
    option_b: string;
    option_c: string;
    option_d: string;
    correct_option: string;
  }>>,
  quality: ReturnType<typeof validateQuestionQuality>
): Record<string, unknown> {
  const cleanCorrect = String(slotted.correct_option).trim().toUpperCase() as OptionKey;
  const { cleaned: cleanDistractors } = sanitizeDistractorExplanations(
    slotted.distractor_explanations,
    cleanCorrect
  );
  const rawQuickTrick = slotted.quick_trick ?? slotted.quick_trick_ar ?? null;
  // Recompute the hash here so dedupe is consistent even if the Worker omitted
  // or miscomputed it; the Worker emits the same value for traceability.
  const contentHash = computeFactoryContentHash(
    quality.sanitizedStem,
    quality.sanitizedOptions.A,
    quality.sanitizedOptions.B,
    quality.sanitizedOptions.C,
    quality.sanitizedOptions.D
  );
  return {
    exam_id: slotted.exam_id,
    section_id: slotted.section_id,
    skill_id: slotted.skill_id,
    difficulty_level: slotted.difficulty_level,
    question_type: slotted.question_type,
    stem_ar: quality.sanitizedStem,
    passage_text: slotted.passage_text
      ? sanitizeMixedRtlEnglishText(slotted.passage_text)
      : null,
    listening_script: slotted.listening_script?.trim() || null,
    audio_url: slotted.audio_url?.trim() || null,
    batch_label: slotted.batch_label?.trim() || null,
    content_hash: contentHash,
    option_a: quality.sanitizedOptions.A,
    option_b: quality.sanitizedOptions.B,
    option_c: quality.sanitizedOptions.C,
    option_d: quality.sanitizedOptions.D,
    correct_option: cleanCorrect,
    explanation_ar: sanitizeMixedRtlEnglishText(slotted.explanation_ar ?? ''),
    quick_trick: rawQuickTrick ? sanitizeMixedRtlEnglishText(String(rawQuickTrick)) : null,
    distractor_explanations: cleanDistractors,
    is_published: false,
    lifecycle_status: 'active',
  };
}

function slotCandidate(
  slot: Pick<MissingReplacementSlot, 'exam_id' | 'section_id' | 'skill_id' | 'difficulty_level' | 'question_type'>,
  raw: RawGeneratedQuestion
) {
  return preserveReplacementSlot(slot, {
    stem_ar: String(raw.stem_ar ?? ''),
    passage_text: raw.passage_text ?? null,
    listening_script: raw.listening_script ?? null,
    audio_url: raw.audio_url ?? null,
    batch_label: raw.batch_label ?? null,
    content_hash: raw.content_hash ?? null,
    option_a: String(raw.option_a ?? ''),
    option_b: String(raw.option_b ?? ''),
    option_c: String(raw.option_c ?? ''),
    option_d: String(raw.option_d ?? ''),
    correct_option: String(raw.correct_option ?? ''),
    explanation_ar: raw.explanation_ar ?? null,
    distractor_explanations: raw.distractor_explanations ?? {},
    skill_title: raw.skill_title ?? null,
    quick_trick: raw.quick_trick ?? null,
    quick_trick_ar: raw.quick_trick_ar ?? null,
  });
}

export async function generateAndSaveReplacementForSlot(
  slot: MissingReplacementSlot,
  options: { fingerprints?: QuestionFingerprint[] } = {}
): Promise<{ status: 'inserted' | 'skipped' | 'failed'; reason?: string }> {
  try {
    const response = await postGenerationRequest({
      exam_id: slot.exam_id,
      section_id: slot.section_id,
      skill_id: slot.skill_id,
      difficulty_level: slot.difficulty_level,
      question_type: slot.question_type,
    });
    if ('error' in response) {
      return { status: 'failed', reason: response.error };
    }

    const rawCandidate = (
      response.data.question && typeof response.data.question === 'object'
        ? response.data.question
        : response.data
    ) as RawGeneratedQuestion;

    const slotted = slotCandidate(slot, rawCandidate);

    // Single-question gates: STEP-grade passage length when a passage is
    // present (prompt asks 150-220 words), listening script 65-300 words
    // (announcement..lecture band) when a script is present.
    const quality = validateQuestionQuality(slotted, {
      passageWords: slotted.passage_text ? [120, 260] : undefined,
      scriptWords: slotted.listening_script ? [65, 300] : undefined,
    });
    if (!quality.valid || !quality.isExplanationComplete) {
      return { status: 'skipped', reason: quality.reasons.join(',') || 'quality_gate_failed' };
    }

    const payload = buildFactoryInsertPayload(slotted, quality);

    // Dedupe against the existing bank (fingerprints fetched once per run by
    // the caller; fetched here when not supplied).
    const fingerprints =
      options.fingerprints ?? (await fetchQuestionFingerprints(slot.exam_id));
    const duplicateReason = findDuplicateReason(
      {
        section_id: slot.section_id,
        stem_ar: quality.sanitizedStem,
        content_hash: String(payload.content_hash),
      },
      fingerprints
    );
    if (duplicateReason) {
      return { status: 'skipped', reason: duplicateReason };
    }

    const { error: insertError } = await supabase.rpc('admin_create_question', {
      p_payload: payload,
    });

    if (insertError) {
      return { status: 'failed', reason: insertError.message };
    }

    // Keep the caller's fingerprint list current within a batch run.
    fingerprints.push({
      section_id: slot.section_id,
      stem_ar: quality.sanitizedStem,
      content_hash: String(payload.content_hash),
    });

    return { status: 'inserted' };
  } catch (err) {
    return {
      status: 'failed',
      reason: `fn=${REPLACEMENT_ENDPOINT} | ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

export interface GenerateQuestionSetInput {
  exam_id: UUID;
  section_id: UUID;
  skill_id: UUID;
  difficulty_level: 1 | 2 | 3;
  set_kind: FactorySetKind;
}

export interface GenerateQuestionSetResult {
  status: 'inserted' | 'skipped' | 'failed';
  batch_label?: string;
  inserted: number;
  reason?: string;
}

/**
 * Set-based generation: one shared stimulus (listening script or reading
 * passage) with several questions, inserted as staged drafts sharing one
 * batch_label. The WHOLE set is rejected as a unit on any gate failure —
 * count, stimulus word range, per-question quality, answer distribution, or
 * dedupe (vs bank fingerprints and within the set). No partial sets are
 * inserted by the gates; if an insert itself fails mid-set, the result says
 * exactly how many rows landed so they can be reviewed/removed manually.
 */
export async function generateAndSaveQuestionSet(
  input: GenerateQuestionSetInput,
  options: { fingerprints?: QuestionFingerprint[] } = {}
): Promise<GenerateQuestionSetResult> {
  const spec = FACTORY_SET_SPECS[input.set_kind];
  try {
    const response = await postGenerationRequest({
      mode: 'set',
      set_kind: input.set_kind,
      exam_id: input.exam_id,
      section_id: input.section_id,
      skill_id: input.skill_id,
      difficulty_level: input.difficulty_level,
      question_type: 'mcq',
    });
    if ('error' in response) {
      return { status: 'failed', inserted: 0, reason: response.error };
    }

    const setMeta = (
      response.data.set && typeof response.data.set === 'object'
        ? response.data.set
        : {}
    ) as Record<string, unknown>;
    const rawQuestions = Array.isArray(response.data.questions)
      ? (response.data.questions as RawGeneratedQuestion[])
      : [];

    const batchLabel = String(setMeta.batch_label ?? '').trim();
    const sharedScript = setMeta.listening_script
      ? String(setMeta.listening_script).trim()
      : null;
    const sharedPassage = setMeta.passage_text ? String(setMeta.passage_text).trim() : null;
    const sharedAudioUrl = setMeta.audio_url ? String(setMeta.audio_url).trim() : null;
    const isListening = input.set_kind !== 'reading_set';

    const reject = (reason: string): GenerateQuestionSetResult => ({
      status: 'skipped',
      inserted: 0,
      batch_label: batchLabel || undefined,
      reason,
    });

    if (!batchLabel.startsWith(`${spec.batchPrefix}-`)) {
      return reject(`missing_or_invalid_batch_label:${batchLabel || '(empty)'}`);
    }
    if (
      rawQuestions.length < spec.questionCount[0] ||
      rawQuestions.length > spec.questionCount[1]
    ) {
      return reject(
        `set_question_count_${rawQuestions.length}_outside_${spec.questionCount[0]}_${spec.questionCount[1]}`
      );
    }
    if (isListening) {
      if (!sharedScript) return reject('missing_shared_listening_script');
      const words = countWords(sharedScript);
      if (words < spec.stimulusWords[0] || words > spec.stimulusWords[1]) {
        return reject(
          `script_word_count_${words}_outside_${spec.stimulusWords[0]}_${spec.stimulusWords[1]}`
        );
      }
      // Listening audio does not exist yet: the placeholder must be the
      // clearly-non-real TODO pattern for this exact set.
      const expectedTodo = `${TODO_AUDIO_PREFIX}${batchLabel}.mp3`;
      if (sharedAudioUrl !== expectedTodo) {
        return reject(`audio_url_not_todo_placeholder:${sharedAudioUrl ?? '(empty)'}`);
      }
    } else {
      if (!sharedPassage) return reject('missing_shared_passage');
      const words = countWords(sharedPassage);
      if (words < spec.stimulusWords[0] || words > spec.stimulusWords[1]) {
        return reject(
          `passage_word_count_${words}_outside_${spec.stimulusWords[0]}_${spec.stimulusWords[1]}`
        );
      }
    }

    const slot = {
      exam_id: input.exam_id,
      section_id: input.section_id,
      skill_id: input.skill_id,
      difficulty_level: input.difficulty_level,
      question_type: 'mcq',
    };

    // Force the identical shared stimulus / batch / audio on every question,
    // whatever the model echoed per-question.
    const candidates = rawQuestions.map((raw) =>
      slotCandidate(slot, {
        ...raw,
        listening_script: isListening ? sharedScript : null,
        passage_text: isListening ? null : sharedPassage,
        audio_url: isListening ? sharedAudioUrl : null,
        batch_label: batchLabel,
      })
    );

    const payloads: Record<string, unknown>[] = [];
    for (let i = 0; i < candidates.length; i += 1) {
      const quality = validateQuestionQuality(candidates[i], {
        passageWords: isListening ? undefined : spec.stimulusWords,
        scriptWords: isListening ? spec.stimulusWords : undefined,
        requirePassage: !isListening,
        requireScript: isListening,
      });
      if (!quality.valid || !quality.isExplanationComplete) {
        return reject(`question_${i + 1}:${quality.reasons.join(',') || 'quality_gate_failed'}`);
      }
      payloads.push(buildFactoryInsertPayload(candidates[i], quality));
    }

    const distributionReasons = answerDistributionReasons(
      candidates.map((c) => c.correct_option)
    );
    if (distributionReasons.length > 0) {
      return reject(distributionReasons.join(','));
    }

    // Dedupe: vs bank fingerprints and within the set itself.
    const fingerprints =
      options.fingerprints ?? (await fetchQuestionFingerprints(input.exam_id));
    const setFingerprints: QuestionFingerprint[] = [];
    for (const payload of payloads) {
      const probe = {
        section_id: input.section_id,
        stem_ar: String(payload.stem_ar),
        content_hash: String(payload.content_hash),
      };
      const duplicateReason =
        findDuplicateReason(probe, fingerprints) ??
        findDuplicateReason(probe, setFingerprints);
      if (duplicateReason) {
        return reject(duplicateReason);
      }
      setFingerprints.push({
        section_id: input.section_id,
        stem_ar: probe.stem_ar,
        content_hash: probe.content_hash,
      });
    }

    let inserted = 0;
    for (const payload of payloads) {
      const { error: insertError } = await supabase.rpc('admin_create_question', {
        p_payload: payload,
      });
      if (insertError) {
        return {
          status: 'failed',
          inserted,
          batch_label: batchLabel,
          reason: `insert_failed_after_${inserted}_of_${payloads.length}:${insertError.message}`,
        };
      }
      inserted += 1;
    }

    fingerprints.push(...setFingerprints);
    return { status: 'inserted', inserted, batch_label: batchLabel };
  } catch (err) {
    return {
      status: 'failed',
      inserted: 0,
      reason: `fn=${REPLACEMENT_ENDPOINT} | ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

// ----------------------------------------------------------------------------
// Staged factory drafts: review + approve/publish
// ----------------------------------------------------------------------------

export interface StagedFactoryDraft extends QuestionQualityCandidate {
  id: UUID;
  is_published: boolean;
  created_at?: string | null;
}

export interface StagedDraftGroup {
  /** batch_label when the RPC returns it, else derived from shared stimulus. */
  key: string;
  batch_label: string | null;
  listening_script: string | null;
  passage_text: string | null;
  audio_url: string | null;
  drafts: StagedFactoryDraft[];
}

/**
 * Lists unpublished drafts for the exam, grouped by set. Grouping uses
 * batch_label when present; until the additive admin_list_questions migration
 * (batch_label/content_hash) is applied, drafts sharing an identical
 * listening_script/passage_text group together, singles stand alone.
 */
export async function listStagedFactoryDrafts(
  examId: UUID,
  limit = 1000
): Promise<StagedDraftGroup[]> {
  const { data, error } = await supabase.rpc('admin_list_questions', {
    p_exam_id: examId,
    p_limit: limit,
    p_offset: 0,
  });
  if (error) {
    throw new Error(error.message);
  }

  const rows = ((Array.isArray(data) ? data : []) as StagedFactoryDraft[]).filter(
    (row) => !row.is_published
  );

  const groups = new Map<string, StagedDraftGroup>();
  for (const row of rows) {
    const batchLabel = row.batch_label?.trim() || null;
    const stimulus = row.listening_script?.trim() || row.passage_text?.trim() || null;
    const key = batchLabel
      ? `batch:${batchLabel}`
      : stimulus
        ? `stimulus:${computeFactoryContentHash(stimulus, '', '', '', '')}`
        : `single:${row.id}`;
    const existing = groups.get(key);
    if (existing) {
      existing.drafts.push(row);
    } else {
      groups.set(key, {
        key,
        batch_label: batchLabel,
        listening_script: row.listening_script?.trim() || null,
        passage_text: row.passage_text?.trim() || null,
        audio_url: row.audio_url?.trim() || null,
        drafts: [row],
      });
    }
  }
  return Array.from(groups.values());
}

export interface ApproveStagedDraftsResult {
  approved: UUID[];
  refused: Array<{ id: UUID; reason: string }>;
}

/**
 * Approves (publishes) staged drafts after re-running the quality gate.
 * Refuses any listening draft whose audio_url is still the TODO placeholder
 * (or missing) — real audio must be attached first. Each id is decided
 * independently and reported; nothing is published silently.
 */
export async function approveStagedDrafts(
  examId: UUID,
  ids: UUID[]
): Promise<ApproveStagedDraftsResult> {
  const groups = await listStagedFactoryDrafts(examId);
  const byId = new Map<UUID, StagedFactoryDraft>();
  for (const group of groups) {
    for (const draft of group.drafts) byId.set(draft.id, draft);
  }

  const approved: UUID[] = [];
  const refused: Array<{ id: UUID; reason: string }> = [];

  for (const id of ids) {
    const draft = byId.get(id);
    if (!draft) {
      refused.push({ id, reason: 'draft_not_found_or_already_published' });
      continue;
    }
    if (listeningAudioBlocksPublish(draft)) {
      refused.push({
        id,
        reason: isTodoAudioUrl(draft.audio_url)
          ? 'listening_audio_still_todo_placeholder'
          : 'listening_audio_missing',
      });
      continue;
    }
    const quality = validateQuestionQuality(draft);
    if (!quality.valid || !quality.isExplanationComplete) {
      refused.push({ id, reason: quality.reasons.join(',') || 'quality_gate_failed' });
      continue;
    }
    const { error } = await supabase.rpc('admin_update_question', {
      p_question_id: id,
      p_payload: { is_published: true },
    });
    if (error) {
      refused.push({ id, reason: error.message });
    } else {
      approved.push(id);
    }
  }

  return { approved, refused };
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
  generateAndSaveQuestionSet,
  fetchQuestionFingerprints,
  listStagedFactoryDrafts,
  approveStagedDrafts,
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
