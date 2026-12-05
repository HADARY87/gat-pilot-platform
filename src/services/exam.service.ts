// ============================================================================
// Exam & Catalog Service — Isolated Data Access Layer
// GUARDRAIL 5: Modular Multi-Exam Hierarchy (`exams` -> `sections` -> `skills`)
// ============================================================================

import { supabase } from '../lib/supabaseClient';
import { normalizeMediaRelPath } from '../lib/media';
import type {
  AdminQuestion,
  CreateQuestionInput,
  Exam,
  ExamCatalog,
  PublicQuestion,
  Section,
  Skill,
  UUID,
  UpdateQuestionInput,
} from '../types/domain';

export const examService = {
  async getActiveExams(): Promise<Exam[]> {
    const { data, error } = await supabase
      .from('exams')
      .select('*')
      .eq('is_active', true)
      .order('created_at', { ascending: true });

    if (error) {
      throw new Error(error.message);
    }

    return (data ?? []) as Exam[];
  },

  async getExamBySlug(slug: string): Promise<Exam> {
    const { data, error } = await supabase
      .from('exams')
      .select('*')
      .eq('slug', slug.trim().toLowerCase())
      .eq('is_active', true)
      .single();

    if (error || !data) {
      throw new Error(error?.message ?? `لم يتم العثور على الاختبار المطلوب (${slug}).`);
    }

    return data as Exam;
  },

  async getSectionsByExam(examId: UUID): Promise<Section[]> {
    const { data, error } = await supabase
      .from('sections')
      .select('*')
      .eq('exam_id', examId)
      .order('sort_order', { ascending: true });

    if (error) {
      throw new Error(error.message);
    }

    return (data ?? []) as Section[];
  },

  async getSkillsByExam(examId: UUID): Promise<Skill[]> {
    const { data, error } = await supabase
      .from('skills')
      .select('*')
      .eq('exam_id', examId)
      .order('created_at', { ascending: true });

    if (error) {
      throw new Error(error.message);
    }

    return (data ?? []) as Skill[];
  },

  async getExamCatalog(examSlug: string): Promise<ExamCatalog> {
    const exam = await this.getExamBySlug(examSlug);
    const [sections, skills] = await Promise.all([
      this.getSectionsByExam(exam.id),
      this.getSkillsByExam(exam.id),
    ]);

    return {
      exam,
      sections,
      skills,
    };
  },

  /**
   * Fetches sanitized public questions by IDs via `public_questions_view`
   * (e.g., for displaying question stems in Mistake Notebook without leaking answers).
   */
  async getPublicQuestionsByIds(questionIds: UUID[]): Promise<PublicQuestion[]> {
    if (questionIds.length === 0) {
      return [];
    }

    const { data, error } = await supabase
      .from('public_questions_view')
      .select(
        'id, exam_id, section_id, skill_id, question_type, stem_ar, media_rel_path, option_a, option_b, option_c, option_d, target_time_sec, difficulty_level, passage_text, audio_url, video_url'
      )
      .in('id', questionIds);

    if (!error && data) {
      return data as PublicQuestion[];
    }

    // Safe fallback if optional Phase 3 columns (passage_text/audio_url/video_url) aren't in view yet
    const fallback = await supabase
      .from('public_questions_view')
      .select(
        'id, exam_id, section_id, skill_id, question_type, stem_ar, media_rel_path, option_a, option_b, option_c, option_d, target_time_sec, difficulty_level'
      )
      .in('id', questionIds);

    if (fallback.error) {
      throw new Error(fallback.error.message);
    }

    return (fallback.data ?? []) as PublicQuestion[];
  },

  // --------------------------------------------------------------------------
  // Admin-Only Catalog Operations (Protected by PostgreSQL RLS `is_admin`)
  // --------------------------------------------------------------------------

  async listAdminQuestions(examId: UUID): Promise<AdminQuestion[]> {
    const { data, error } = await supabase
      .from('questions')
      .select('*')
      .eq('exam_id', examId)
      .order('created_at', { ascending: false });

    if (error) {
      throw new Error(error.message);
    }

    return (data ?? []) as AdminQuestion[];
  },

  async createAdminQuestion(input: CreateQuestionInput): Promise<AdminQuestion> {
    const payload: Record<string, unknown> = {
      exam_id: input.exam_id,
      section_id: input.section_id,
      skill_id: input.skill_id,
      question_type: input.question_type,
      stem_ar: input.stem_ar,
      media_rel_path: normalizeMediaRelPath(input.media_rel_path),
      option_a: input.option_a,
      option_b: input.option_b,
      option_c: input.option_c,
      option_d: input.option_d,
      correct_option: input.correct_option,
      target_time_sec: input.target_time_sec ?? 45,
      difficulty_level: input.difficulty_level ?? 2,
      explanation_ar: input.explanation_ar,
      distractor_explanations: input.distractor_explanations ?? {},
      is_diagnostic_eligible: input.is_diagnostic_eligible ?? true,
      is_published: input.is_published ?? true,
    };

    if (input.passage_text?.trim()) payload.passage_text = input.passage_text.trim();
    if (input.audio_url?.trim()) payload.audio_url = input.audio_url.trim();
    if (input.video_url?.trim()) payload.video_url = input.video_url.trim();

    const { data, error } = await supabase
      .from('questions')
      .insert(payload)
      .select('*')
      .single();

    if (error || !data) {
      throw new Error(error?.message ?? 'تعذّر إنشاء السؤال.');
    }

    return data as AdminQuestion;
  },

  async bulkCreateAdminQuestions(inputs: CreateQuestionInput[]): Promise<AdminQuestion[]> {
    if (inputs.length === 0) return [];

    const rows = inputs.map((input) => {
      const row: Record<string, unknown> = {
        exam_id: input.exam_id,
        section_id: input.section_id,
        skill_id: input.skill_id,
        question_type: input.question_type,
        stem_ar: input.stem_ar,
        media_rel_path: normalizeMediaRelPath(input.media_rel_path),
        option_a: input.option_a,
        option_b: input.option_b,
        option_c: input.option_c,
        option_d: input.option_d,
        correct_option: input.correct_option,
        target_time_sec: input.target_time_sec ?? 45,
        difficulty_level: input.difficulty_level ?? 2,
        explanation_ar: input.explanation_ar,
        distractor_explanations: input.distractor_explanations ?? {},
        is_diagnostic_eligible: input.is_diagnostic_eligible ?? true,
        is_published: input.is_published ?? false,
      };

      if (input.passage_text?.trim()) row.passage_text = input.passage_text.trim();
      if (input.audio_url?.trim()) row.audio_url = input.audio_url.trim();
      if (input.video_url?.trim()) row.video_url = input.video_url.trim();
      return row;
    });

    const { data, error } = await supabase
      .from('questions')
      .insert(rows)
      .select('*');

    if (error) {
      throw new Error(error.message);
    }

    return (data ?? []) as AdminQuestion[];
  },

  async publishAdminQuestion(questionId: UUID): Promise<AdminQuestion> {
    const { data, error } = await supabase
      .from('questions')
      .update({ is_published: true })
      .eq('id', questionId)
      .select('*')
      .single();

    if (error || !data) {
      throw new Error(error?.message ?? 'تعذّر اعتماد ونشر السؤال.');
    }

    return data as AdminQuestion;
  },

  async updateAdminQuestion(
    questionId: UUID,
    input: UpdateQuestionInput
  ): Promise<AdminQuestion> {
    const payload: Record<string, unknown> = { ...input };

    if ('media_rel_path' in input) {
      payload.media_rel_path = normalizeMediaRelPath(input.media_rel_path);
    }

    const { data, error } = await supabase
      .from('questions')
      .update(payload)
      .eq('id', questionId)
      .select('*')
      .single();

    if (error || !data) {
      throw new Error(error?.message ?? 'تعذّر تحديث السؤال.');
    }

    return data as AdminQuestion;
  },
};
