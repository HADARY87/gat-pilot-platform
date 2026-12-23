// ============================================================================
// Exam & Catalog Service — Isolated Data Access Layer
// GUARDRAIL 5: Modular Multi-Exam Hierarchy (`exams` -> `sections` -> `skills`)
// ============================================================================

import { supabase } from '../lib/supabaseClient';
import { translateDbErrorToArabic } from '../lib/dbErrors';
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

const EXAM_COLUMNS = 'id, slug, title_ar, is_active, created_at';
const SECTION_COLUMNS = 'id, exam_id, slug, title_ar, default_question_sec, sort_order, weight, created_at';
const ADMIN_QUESTION_COLUMNS =
  'id, exam_id, section_id, skill_id, question_type, stem_ar, media_rel_path, option_a, option_b, option_c, option_d, correct_option, explanation_ar, distractor_explanations, target_time_sec, difficulty_level, is_diagnostic_eligible, is_published, passage_text, audio_url, video_url, listening_script, quick_trick, audio_lang, is_explanation_complete, created_at';

export const examService = {
  async getActiveExams(): Promise<Exam[]> {
    const { data, error } = await supabase
      .from('exams')
      .select(EXAM_COLUMNS)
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
      .select(EXAM_COLUMNS)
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
      .select(SECTION_COLUMNS)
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
      .select(
        'id, exam_id, section_id, slug, title_ar, axis_ar, axis_order, sort_order, target_time_sec, video_url, video_start_sec, video_end_sec, video_duration_sec, is_video_ready, created_at'
      )
      .eq('exam_id', examId)
      .order('axis_order', { ascending: true, nullsFirst: false })
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true });

    if (!error) {
      return (data ?? []) as Skill[];
    }

    // Safe fallback if `axis_ar` / `axis_order` / `sort_order` columns are not yet migrated
    const fallback = await supabase
      .from('skills')
      .select(
        'id, exam_id, section_id, slug, title_ar, target_time_sec, video_url, video_start_sec, video_end_sec, video_duration_sec, is_video_ready, created_at'
      )
      .eq('exam_id', examId)
      .order('created_at', { ascending: true });

    if (fallback.error) {
      throw new Error(fallback.error.message);
    }

    return (fallback.data ?? []) as Skill[];
  },

  /**
   * Returns active, published `public.questions` counts grouped by `skill_id` for an exam
   * via the read-only `get_exam_skill_question_counts` RPC (zero answer leak).
   */
  async getSkillQuestionCounts(examId: UUID): Promise<Record<UUID, number>> {
    const { data, error } = await supabase.rpc('get_exam_skill_question_counts', {
      p_exam_id: examId,
    });

    if (error || !Array.isArray(data)) {
      return {};
    }

    const counts: Record<UUID, number> = {};
    for (const row of data as Array<{ skill_id?: string | null; question_count?: number | null }>) {
      if (row?.skill_id) {
        counts[row.skill_id] = Math.max(0, Number(row.question_count ?? 0));
      }
    }
    return counts;
  },

  /**
   * Fetches decoupled interactive lab configuration from `public.concept_labs`
   * keyed by `concept_id` or `skill_id` (returns null safely if unavailable).
   */
  async getConceptLabConfig(params: {
    conceptId?: string | null;
    skillId?: string | null;
  }): Promise<Record<string, unknown> | null> {
    const cid = params.conceptId?.trim();
    const sid = params.skillId?.trim();
    if (!cid && !sid) return null;

    const mapLabRow = (row: {
      lab_type?: string | null;
      lab_config_json?: Record<string, unknown> | null;
    }): Record<string, unknown> => {
      const baseCfg =
        row.lab_config_json && typeof row.lab_config_json === 'object'
          ? row.lab_config_json
          : {};
      return {
        ...baseCfg,
        mode: (baseCfg.mode as string | undefined) ?? row.lab_type ?? undefined,
      };
    };

    const queryByField = async (
      field: 'concept_id' | 'skill_id',
      value: string
    ): Promise<Record<string, unknown> | null> => {
      const { data, error } = await supabase
        .from('concept_labs')
        .select('lab_type, lab_config_json, explanation_summary_ar, video_url')
        .eq('is_active', true)
        .eq(field, value)
        .limit(1);

      if (error || !Array.isArray(data) || data.length === 0) {
        return null;
      }
      return mapLabRow(
        data[0] as {
          lab_type?: string | null;
          lab_config_json?: Record<string, unknown> | null;
        }
      );
    };

    if (cid) {
      const byConcept = await queryByField('concept_id', cid);
      if (byConcept) return byConcept;
    }

    if (sid) {
      return queryByField('skill_id', sid);
    }

    return null;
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
        'id, exam_id, section_id, skill_id, question_type, stem_ar, media_rel_path, option_a, option_b, option_c, option_d, target_time_sec, difficulty_level, passage_text, audio_url, video_url, listening_script'
      )
      .eq('is_published', true)
      .or('lifecycle_status.eq.active,lifecycle_status.is.null')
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
      throw new Error(
        translateDbErrorToArabic(fallback.error.message, 'تعذّر تحميل بيانات الأسئلة حالياً.')
      );
    }

    return (fallback.data ?? []) as PublicQuestion[];
  },

  // --------------------------------------------------------------------------
  // Admin-Only Catalog Operations (Protected by PostgreSQL RLS `is_admin`)
  // --------------------------------------------------------------------------

  async listAdminQuestions(examId: UUID): Promise<AdminQuestion[]> {
    const allRows: AdminQuestion[] = [];
    const pageSize = 1000;
    let from = 0;

    while (true) {
      const { data, error } = await supabase
        .from('questions')
        .select(ADMIN_QUESTION_COLUMNS)
        .eq('exam_id', examId)
        .order('created_at', { ascending: false })
        .range(from, from + pageSize - 1);

      if (error) {
        throw new Error(error.message);
      }

      const chunk = (data ?? []) as AdminQuestion[];
      allRows.push(...chunk);
      if (chunk.length < pageSize) {
        break;
      }
      from += pageSize;
    }

    return allRows;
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
      quick_trick: input.quick_trick?.trim() || null,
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
      .select(ADMIN_QUESTION_COLUMNS)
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
      if (input.listening_script?.trim()) row.listening_script = input.listening_script.trim();
      if (input.content_hash?.trim()) row.content_hash = input.content_hash.trim();
      if (input.batch_label?.trim()) row.batch_label = input.batch_label.trim();
      if (input.lifecycle_status) row.lifecycle_status = input.lifecycle_status;
      return row;
    });

    // Insert in chunks of 100 so even 2,000-question unified STEP banks import smoothly
    const insertedAll: AdminQuestion[] = [];
    const chunkSize = 100;

    for (let i = 0; i < rows.length; i += chunkSize) {
      const chunk = rows.slice(i, i + chunkSize);
      const { data, error } = await supabase
        .from('questions')
        .insert(chunk)
        .select(ADMIN_QUESTION_COLUMNS);

      if (error) {
        throw new Error(error.message);
      }

      if (data) {
        insertedAll.push(...(data as AdminQuestion[]));
      }
    }

    return insertedAll;
  },

  /**
   * Loads lightweight existing question fingerprints for an exam so QuickQuestionImporter
   * can detect & skip duplicates before inserting.
   */
  async getExistingQuestionFingerprints(
    examId: UUID
  ): Promise<{ contentHashes: Set<string>; normalizedStems: Set<string> }> {
    const contentHashes = new Set<string>();
    const normalizedStems = new Set<string>();

    try {
      const { data, error } = await supabase
        .from('questions')
        .select('section_id, stem_ar, content_hash')
        .eq('exam_id', examId);

      if (!error && data) {
        for (const row of data as Array<{
          section_id?: string;
          stem_ar?: string;
          content_hash?: string | null;
        }>) {
          if (row.content_hash) {
            contentHashes.add(`${row.section_id ?? ''}::${row.content_hash}`);
          }
          if (row.stem_ar) {
            const norm = row.stem_ar.trim().toLowerCase().replace(/\s+/g, ' ');
            normalizedStems.add(`${row.section_id ?? ''}::${norm}`);
          }
        }
        return { contentHashes, normalizedStems };
      }
    } catch {
      // Fall through to safe column subset if content_hash isn't migrated yet
    }

    try {
      const { data } = await supabase
        .from('questions')
        .select('section_id, stem_ar')
        .eq('exam_id', examId);

      for (const row of (data ?? []) as Array<{ section_id?: string; stem_ar?: string }>) {
        if (row.stem_ar) {
          const norm = row.stem_ar.trim().toLowerCase().replace(/\s+/g, ' ');
          normalizedStems.add(`${row.section_id ?? ''}::${norm}`);
        }
      }
    } catch {
      // Safe empty fallback
    }

    return { contentHashes, normalizedStems };
  },

  async publishAdminQuestion(questionId: UUID): Promise<AdminQuestion> {
    const { data, error } = await supabase
      .from('questions')
      .update({ is_published: true })
      .eq('id', questionId)
      .select(ADMIN_QUESTION_COLUMNS)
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
    delete payload.is_explanation_complete;

    if ('media_rel_path' in input) {
      payload.media_rel_path = normalizeMediaRelPath(input.media_rel_path);
    }

    const { data, error } = await supabase
      .from('questions')
      .update(payload)
      .eq('id', questionId)
      .select(ADMIN_QUESTION_COLUMNS)
      .single();

    if (error || !data) {
      throw new Error(error?.message ?? 'تعذّر تحديث السؤال.');
    }

    return data as AdminQuestion;
  },
};
