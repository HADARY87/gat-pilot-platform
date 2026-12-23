import { supabase } from './supabaseClient';

export const EXAM_IDS = {
  gat: '0aed56c8-4bd7-4d37-b5f7-1698306a0429',
  step: 'f27e248b-0c70-478b-8787-e4aa28e0632d',
  tahsili: '9b62f663-4008-4e14-966a-08245201e714',
} as const;

export type ExamKey = keyof typeof EXAM_IDS;

export async function fetchActiveQuestions(examKey: ExamKey, limit = 40) {
  const examId = EXAM_IDS[examKey];

  const { data, error } = await supabase
    .from('questions')
    .select(
      'id, exam_id, section_id, skill_id, subject, grade_level, concept_id, cognitive_mode, question_type, difficulty_level, target_time_sec, stem_ar, option_a, option_b, option_c, option_d, diagram_svg, batch_id, retired_at'
    )
    .eq('exam_id', examId)
    .eq('is_active', true)
    .is('retired_at', null)
    .limit(limit);

  if (error) throw error;
  return data ?? [];
}

export async function fetchQuestionSolution(questionId: string) {
  const { data, error } = await supabase.rpc('get_question_solution', {
    p_question_id: questionId,
  });

  if (error) throw error;
  return data;
}
