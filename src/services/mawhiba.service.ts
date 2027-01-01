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
      'id, level_id, domain, sub_skill, language, stem, read_aloud_text, visual_spec, options, correct_option, discovery_explanation, gentle_feedback_by_option'
    )
    .eq('is_published', true)
    .eq('level_id', level);

  if (domain) {
    query = query.eq('domain', domain);
  }

  return await query.order('id', { ascending: true }).limit(limit);
}
