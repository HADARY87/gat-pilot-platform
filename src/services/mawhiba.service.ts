import { supabase } from '../lib/supabaseClient';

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
  options: Record<'A' | 'B' | 'C' | 'D', string> | null;
  discovery_explanation: string | null;
}

/**
 * Records wrong Mawhiba answers for the mistake notebook.
 * Non-fatal by design: any failure is logged and swallowed so the
 * practice flow never breaks (e.g. before the migration is applied).
 */
export async function recordMawhibaMistakes(
  userId: string,
  mistakes: MawhibaMistakeInput[]
): Promise<void> {
  if (!userId || mistakes.length === 0) return;
  try {
    const questionIds = mistakes.map((m) => m.question_id);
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
    const rows = mistakes.map((m) => ({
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
 * Fetches the user's Mawhiba mistakes merged with question content.
 * Returns [] on any failure so the notebook renders normally.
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
    return (mistakes as MawhibaMistakeRow[]).map((m) => {
      const q = questionById.get(m.question_id) as
        | {
            stem?: string;
            options?: Record<'A' | 'B' | 'C' | 'D', string>;
            discovery_explanation?: string;
          }
        | undefined;
      return {
        ...m,
        stem: q?.stem ?? null,
        options: q?.options ?? null,
        discovery_explanation: q?.discovery_explanation ?? null,
      };
    });
  } catch (err) {
    console.error('[Mawhiba] fetchMawhibaMistakes failed:', err);
    return [];
  }
}
