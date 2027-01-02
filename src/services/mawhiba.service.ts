import { supabase } from '../lib/supabaseClient';

export type MawhibaOptionKey = 'A' | 'B' | 'C' | 'D';
export const MAWHIBA_OPTION_KEYS: readonly MawhibaOptionKey[] = ['A', 'B', 'C', 'D'];

export function normalizeOptionKey(
  raw: string | null | undefined
): MawhibaOptionKey | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().toUpperCase();
  if (cleaned === 'A' || cleaned === 'B' || cleaned === 'C' || cleaned === 'D') {
    return cleaned;
  }
  return null;
}

export interface MawhibaEvaluatableQuestion {
  id: string;
  options: Record<MawhibaOptionKey, string>;
  correct_option: string;
  gentle_feedback_by_option?: Record<MawhibaOptionKey, string> | null;
}

export interface MawhibaAnswerEvaluation {
  selectedKey: MawhibaOptionKey;
  correctKey: MawhibaOptionKey;
  isCorrect: boolean;
  selectedText: string;
  correctText: string;
  feedbackText: string;
}

/**
 * Single canonical source of truth for grading a Mawhiba answer,
 * resolving option labels, feedback text, and mistake-recording keys.
 */
export function evaluateMawhibaAnswer(
  question: MawhibaEvaluatableQuestion,
  rawSelected: string | null | undefined
): MawhibaAnswerEvaluation | null {
  const selectedKey = normalizeOptionKey(rawSelected);
  const correctKey = normalizeOptionKey(question.correct_option);
  if (!selectedKey || !correctKey) return null;

  const selectedText = question.options?.[selectedKey] ?? '';
  const correctText = question.options?.[correctKey] ?? '';
  const feedbackText = question.gentle_feedback_by_option?.[selectedKey] ?? '';
  const isCorrect = selectedKey === correctKey;

  return {
    selectedKey,
    correctKey,
    isCorrect,
    selectedText,
    correctText,
    feedbackText,
  };
}

export interface FetchMawhibaQuestionsParams {
  level: 'L1' | 'L2' | 'L3' | string;
  domain?: string | null;
  limit: number;
}

export async function fetchMawhibaQuestions({
  level,
  domain,
  limit,
}: FetchMawhibaQuestionsParams) {
  let query = supabase
    .from('mawhiba_questions')
    .select(
      'id, level_id, domain, sub_skill, batch_id, language, stem, read_aloud_text, visual_spec, options, correct_option, discovery_explanation, gentle_feedback_by_option'
    )
    .eq('is_published', true)
    .eq('level_id', level);

  if (domain) {
    query = query.eq('domain', domain);
  }

  return await query.order('id', { ascending: true }).limit(limit);
}

export interface MawhibaMistakeInput {
  question_id: string;
  level_id: string | null;
  sub_skill: string | null;
  batch_id: string | null;
  chosen_option: string | null;
  correct_option: string | null;
}

export interface MawhibaMistakeRow extends MawhibaMistakeInput {
  id: string;
  user_id: string;
  attempts: number;
  is_mastered: boolean;
  last_wrong_at: string;
  created_at: string;
}

export interface MawhibaMistakeWithQuestion extends MawhibaMistakeRow {
  stem: string | null;
  options: Record<MawhibaOptionKey, string> | null;
  discovery_explanation: string | null;
}

/**
 * Records wrong Mawhiba answers for the mistake notebook.
 * Canonical keys are normalized and any row where chosen_option === correct_option
 * is strictly excluded so correct answers can never be stored as mistakes.
 */
export async function recordMawhibaMistakes(
  userId: string,
  mistakes: MawhibaMistakeInput[]
): Promise<void> {
  if (!userId || mistakes.length === 0) return;

  const validMistakes = mistakes
    .map((m) => ({
      ...m,
      chosen_option: normalizeOptionKey(m.chosen_option),
      correct_option: normalizeOptionKey(m.correct_option),
    }))
    .filter(
      (m) =>
        m.chosen_option !== null &&
        m.correct_option !== null &&
        m.chosen_option !== m.correct_option
    );

  if (validMistakes.length === 0) return;

  try {
    const questionIds = validMistakes.map((m) => m.question_id);
    const { data: existing, error: selectError } = await supabase
      .from('mawhiba_student_mistakes')
      .select('question_id, attempts')
      .eq('user_id', userId)
      .in('question_id', questionIds);
    if (selectError) throw selectError;

    const attemptsByQuestion = new Map<string, number>(
      (existing ?? []).map((row: { question_id: string; attempts: number }) => [
        row.question_id,
        row.attempts ?? 0,
      ])
    );
    const now = new Date().toISOString();
    const rows = validMistakes.map((m) => ({
      user_id: userId,
      question_id: m.question_id,
      level_id: m.level_id,
      sub_skill: m.sub_skill,
      batch_id: m.batch_id,
      chosen_option: m.chosen_option,
      correct_option: m.correct_option,
      attempts: (attemptsByQuestion.get(m.question_id) ?? 0) + 1,
      is_mastered: false,
      last_wrong_at: now,
    }));

    const { error: upsertError } = await supabase
      .from('mawhiba_student_mistakes')
      .upsert(rows, { onConflict: 'user_id,question_id' });
    if (upsertError) throw upsertError;
  } catch (err) {
    console.error('[Mawhiba] recordMawhibaMistakes failed:', err);
  }
}

/**
 * Fetches the user's Mawhiba mistakes merged with live canonical question content.
 * Always prefers public.mawhiba_questions.correct_option over any stale cached key
 * and excludes rows where the recorded answer equals the canonical correct answer.
 */
export async function fetchMawhibaMistakes(
  userId: string
): Promise<MawhibaMistakeWithQuestion[]> {
  if (!userId) return [];
  try {
    const { data: mistakes, error } = await supabase
      .from('mawhiba_student_mistakes')
      .select(
        'id, user_id, question_id, level_id, sub_skill, batch_id, chosen_option, correct_option, attempts, is_mastered, last_wrong_at, created_at'
      )
      .eq('user_id', userId)
      .order('last_wrong_at', { ascending: false });
    if (error) throw error;
    if (!mistakes || mistakes.length === 0) return [];

    const ids = mistakes.map((m: { question_id: string }) => m.question_id);
    const { data: questions, error: questionsError } = await supabase
      .from('mawhiba_questions')
      .select('id, stem, options, correct_option, discovery_explanation')
      .in('id', ids);
    if (questionsError) throw questionsError;

    const questionById = new Map(
      (questions ?? []).map((q: { id: string }) => [q.id, q])
    );

    const merged: MawhibaMistakeWithQuestion[] = [];
    for (const m of mistakes as MawhibaMistakeRow[]) {
      const q = questionById.get(m.question_id) as
        | {
            stem?: string;
            options?: Record<MawhibaOptionKey, string>;
            correct_option?: string;
            discovery_explanation?: string;
          }
        | undefined;
      const chosenKey = normalizeOptionKey(m.chosen_option);
      const canonicalCorrectKey =
        normalizeOptionKey(q?.correct_option) ?? normalizeOptionKey(m.correct_option);

      // Guard: never display a row as a mistake if chosen answer matches canonical correct key.
      if (chosenKey && canonicalCorrectKey && chosenKey === canonicalCorrectKey) {
        continue;
      }

      merged.push({
        ...m,
        chosen_option: chosenKey ?? m.chosen_option,
        correct_option: canonicalCorrectKey ?? m.correct_option,
        stem: q?.stem ?? null,
        options: q?.options ?? null,
        discovery_explanation: q?.discovery_explanation ?? null,
      });
    }
    return merged;
  } catch (err) {
    console.error('[Mawhiba] fetchMawhibaMistakes failed:', err);
    return [];
  }
}
