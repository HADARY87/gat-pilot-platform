// ============================================================================
// Practice, Quiz Engine & SRS Mistake Service — Isolated Data Access Layer
// GUARDRAIL 4: Zero-Leak Answer Protection via Server-Side SECURITY DEFINER RPCs
// ============================================================================

import { hasDuplicateOptions } from '../lib/questionRenderGuard';
import { withTimeout } from '../lib/asyncTimeout';
import { supabase } from '../lib/supabaseClient';
import {
  classifyDbError,
  computeSessionScorePct,
  PracticeRpcError,
  translateDbErrorToArabic,
} from '../lib/dbErrors';
import { stripBackticks } from '../utils/textSanitizer';
import {
  deduplicateQuestionsByStem,
  isPublishedActiveQuestion,
  selectBalancedListeningQuestions,
  selectProportionalGatQuestions,
  selectProportionalStepQuestions,
  selectWeightedDifficultyQuestions,
} from '../lib/questionWeighting';
import type {
  CreateQuestionReportInput,
  CreateQuizSessionInput,
  GetQuizQuestionsParams,
  MistakeReason,
  OptionKey,
  PublicQuestion,
  QuestionReport,
  QuizSession,
  StudentMistake,
  SubmitAnswerResult,
  SubmitQuestionAnswerParams,
  UUID,
} from '../types/domain';

// Session-scoped cache for get_mistake_question_solution RPC signature availability
// Prevents repeated PGRST202 404s when the deployed RPC signature differs or is pending migration.
let mistakeSolutionRpcMode: 'p_question_id' | 'question_id' | 'unavailable' = 'p_question_id';

function isRpcSignatureMissingError(err: { code?: string | null; message?: string | null } | null | undefined): boolean {
  if (!err) return false;
  const code = String(err.code ?? '').toUpperCase();
  const msg = String(err.message ?? '').toLowerCase();
  return (
    code === 'PGRST202' ||
    code === '42883' ||
    msg.includes('pgrst202') ||
    msg.includes('could not find the function') ||
    msg.includes('schema cache') ||
    (msg.includes('function') && msg.includes('does not exist'))
  );
}

function parseMistakeSolutionPayload(data: unknown): {
  correct_option: OptionKey;
  explanation_ar: string;
  video_url: string | null;
} | null {
  const row = Array.isArray(data) ? data[0] : data;
  if (!row || typeof row !== 'object') return null;
  const raw = row as Record<string, unknown>;
  const opt = raw.correct_option;
  if (opt !== 'A' && opt !== 'B' && opt !== 'C' && opt !== 'D') {
    return null;
  }
  return {
    correct_option: opt,
    explanation_ar: String(raw.explanation_ar ?? ''),
    video_url: raw.video_url ? String(raw.video_url) : null,
  };
}

export interface DetailedStudentMistake extends StudentMistake {
  exam_id?: UUID | null;
  section_id?: UUID | null;
  stem_ar?: string | null;
  media_rel_path?: string | null;
  option_a?: string | null;
  option_b?: string | null;
  option_c?: string | null;
  option_d?: string | null;
  correct_option?: OptionKey | null;
  explanation_ar?: string | null;
  passage_text?: string | null;
  audio_url?: string | null;
  video_url?: string | null;
  skill_title_ar?: string | null;
  skill_video_url?: string | null;
  section_title_ar?: string | null;
}

function mapQuizSession(row: Record<string, unknown>): QuizSession {
  return {
    ...(row as unknown as QuizSession),
    score_pct: computeSessionScorePct(row),
  };
}

const QUESTION_SNAPSHOT_KEY = 'gat_pilot_question_snapshots_v1';

function saveQuestionSnapshots(questions: PublicQuestion[]) {
  if (typeof window === 'undefined' || questions.length === 0) return;
  try {
    const raw = window.localStorage.getItem(QUESTION_SNAPSHOT_KEY);
    const map: Record<string, PublicQuestion> = raw ? (JSON.parse(raw) as Record<string, PublicQuestion>) : {};
    for (const q of questions) {
      if (q.id && q.stem_ar) {
        map[q.id] = q;
      }
    }
    const entries = Object.entries(map);
    const trimmed = entries.length > 300 ? Object.fromEntries(entries.slice(-300)) : map;
    window.localStorage.setItem(QUESTION_SNAPSHOT_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore storage quota errors safely
  }
}

function readQuestionSnapshots(): Record<string, PublicQuestion> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(QUESTION_SNAPSHOT_KEY);
    return raw ? (JSON.parse(raw) as Record<string, PublicQuestion>) : {};
  } catch {
    return {};
  }
}

function normalizeOptionFields(row: Record<string, unknown> | undefined): {
  option_a: string | null;
  option_b: string | null;
  option_c: string | null;
  option_d: string | null;
} {
  if (!row) {
    return { option_a: null, option_b: null, option_c: null, option_d: null };
  }

  let option_a = row.option_a ? String(row.option_a) : null;
  let option_b = row.option_b ? String(row.option_b) : null;
  let option_c = row.option_c ? String(row.option_c) : null;
  let option_d = row.option_d ? String(row.option_d) : null;

  if (!option_a && !option_b) {
    const rawOpts = row.options ?? row.choices;
    if (Array.isArray(rawOpts)) {
      option_a = rawOpts[0] != null ? String(rawOpts[0]) : null;
      option_b = rawOpts[1] != null ? String(rawOpts[1]) : null;
      option_c = rawOpts[2] != null ? String(rawOpts[2]) : null;
      option_d = rawOpts[3] != null ? String(rawOpts[3]) : null;
    } else if (rawOpts && typeof rawOpts === 'object') {
      const obj = rawOpts as Record<string, unknown>;
      option_a = (obj.A ?? obj.a) != null ? String(obj.A ?? obj.a) : null;
      option_b = (obj.B ?? obj.b) != null ? String(obj.B ?? obj.b) : null;
      option_c = (obj.C ?? obj.c) != null ? String(obj.C ?? obj.c) : null;
      option_d = (obj.D ?? obj.d) != null ? String(obj.D ?? obj.d) : null;
    }
  }

  return { option_a, option_b, option_c, option_d };
}

const QUIZ_SESSION_COLUMNS =
  'id, user_id, exam_id, mode, total_questions, correct_count, score_pct, duration_limit_sec, started_at, completed_at';
const MISTAKE_COLUMNS =
  'id, user_id, question_id, skill_id, srs_stage, wrong_count, last_selected_option, next_review_at, is_mastered, updated_at';
const REPORT_COLUMNS = 'id, question_id, user_id, reason, notes, status, created_at';

export const practiceService = {
  async getSkillsBySectionIds(sectionIds: string[]): Promise<Record<string, unknown>[]> {
    if (!Array.isArray(sectionIds) || sectionIds.length === 0) return [];
    const { data, error } = await supabase
      .from('skills')
      .select('*')
      .in('section_id', sectionIds);
    if (error) throw error;
    return (data ?? []) as Record<string, unknown>[];
  },
  /**
   * Fetches sanitized quiz questions via `get_quiz_questions` RPC.
   * Never exposes `correct_option`, `explanation_ar`, or `distractor_explanations`.
   */
  async getQuizQuestions({
    examSlug,
    mode,
    limit = 15,
    skillIds = null,
  }: GetQuizQuestionsParams): Promise<PublicQuestion[]> {
    const { data, error } = await supabase.rpc('get_quiz_questions', {
      p_exam_slug: examSlug.trim().toLowerCase(),
      p_mode: mode,
      p_limit: limit,
      p_skill_ids: skillIds && skillIds.length > 0 ? skillIds : null,
    });

    if (error) {
      const classified = classifyDbError(
        error.message,
        'تعذّر تحميل أسئلة الجلسة؛ يرجى المحاولة مجدداً.'
      );
      throw new PracticeRpcError(classified.message, classified.kind, error.code);
    }

    const rawQuestions: PublicQuestion[] = ((data ?? []) as PublicQuestion[]).map((q) => ({
      ...q,
      stem_ar: stripBackticks(q.stem_ar),
      option_a: stripBackticks(q.option_a),
      option_b: stripBackticks(q.option_b),
      option_c: stripBackticks(q.option_c),
      option_d: stripBackticks(q.option_d),
      quick_trick_ar: q.quick_trick_ar ? stripBackticks(q.quick_trick_ar) : q.quick_trick_ar,
      core_solution: q.core_solution ? stripBackticks(q.core_solution) : q.core_solution,
    }));

    // Hydrate optional STEP stimulus fields (listening_script, audio_url, passage_text, video_url)
    // in case the deployed get_quiz_questions RPC only returns the core columns.
    let questions = rawQuestions;
    const ids = rawQuestions.map((q) => q.id).filter(Boolean);
    const needsStimulusHydration =
      ids.length > 0 &&
      rawQuestions.some(
        (q) =>
          q.passage_text === undefined ||
          q.listening_script === undefined ||
          q.audio_url === undefined
      );

    if (needsStimulusHydration) {
      try {
        const { data: extraRows, error: extraErr } = await supabase
          .from('public_questions_view')
          .select('id, passage_text, audio_url, video_url, listening_script')
          .eq('is_published', true)
          .or('lifecycle_status.eq.active,lifecycle_status.is.null')
          .in('id', ids);

        if (!extraErr && extraRows && extraRows.length > 0) {
          const extraById = new Map<string, Record<string, unknown>>();
          for (const row of extraRows as Record<string, unknown>[]) {
            if (row.id) extraById.set(String(row.id), row);
          }
          questions = rawQuestions.map((q) => {
            const extra = extraById.get(q.id);
            if (!extra) return q;
            return {
              ...q,
              passage_text:
                q.passage_text ?? (extra.passage_text ? String(extra.passage_text) : null),
              audio_url: q.audio_url ?? (extra.audio_url ? String(extra.audio_url) : null),
              video_url: q.video_url ?? (extra.video_url ? String(extra.video_url) : null),
              listening_script:
                q.listening_script ??
                (extra.listening_script ? String(extra.listening_script) : null),
            };
          });
        }
      } catch {
        // Safe no-op if view columns aren't migrated yet
      }
    }

    // Hydrate optional inline `diagram_svg` from the safe `public_questions_view`
    // in case a deployed `get_quiz_questions` RPC only returns the core columns.
    // Never queries `public.questions` directly.
    const needsDiagramHydration =
      ids.length > 0 && questions.some((q) => q.diagram_svg === undefined);

    if (needsDiagramHydration) {
      try {
        const { data: svgRows, error: svgErr } = await supabase
          .from('public_questions_view')
          .select('id, diagram_svg')
          .eq('is_published', true)
          .or('lifecycle_status.eq.active,lifecycle_status.is.null')
          .in('id', ids);

        if (!svgErr && svgRows && svgRows.length > 0) {
          const svgById = new Map<string, string | null>();
          for (const row of svgRows as Array<{ id?: string; diagram_svg?: string | null }>) {
            if (row.id && typeof row.diagram_svg === 'string' && row.diagram_svg.trim()) {
              svgById.set(String(row.id), row.diagram_svg);
            }
          }
          if (svgById.size > 0) {
            questions = questions.map((q) => ({
              ...q,
              diagram_svg: q.diagram_svg ?? svgById.get(q.id) ?? null,
            }));
          }
        }
      } catch {
        // Safe no-op if column or policy unavailable
      }
    }

    // For STEP Listening practice sessions, guarantee a shuffled mixed-difficulty set (never ascending)
    const isStepListeningBatch =
      examSlug.trim().toLowerCase() === 'step' &&
      mode !== 'mistake_review' &&
      questions.length > 1 &&
      questions.some(
        (q) =>
          Boolean(q.listening_script) ||
          Boolean(q.audio_url) ||
          /audio\s+transcript\s*:/i.test(q.stem_ar ?? '')
      );

    if (isStepListeningBatch) {
      questions = selectBalancedListeningQuestions(questions, questions.length);
    }

    questions = deduplicateQuestionsByStem(
      questions.filter(
        (q) =>
          isPublishedActiveQuestion(q as PublicQuestion & { is_published?: boolean }) &&
          !hasDuplicateOptions(q)
      )
    );

    saveQuestionSnapshots(questions);
    return questions;
  },

  /**
   * Fetches unique CBT questions for the active exam and applies 25%/50%/25%
   * easy/medium/hard difficulty weighting. Gracefully returns all available
   * unique questions if the bank currently holds fewer than `targetCount`.
   */
  async getWeightedCbtQuestions({
    examSlug,
    targetCount,
    skillIds = null,
  }: {
    examSlug: string;
    targetCount: number;
    skillIds?: UUID[] | null;
  }): Promise<PublicQuestion[]> {
    const normalizedSlug = examSlug.trim().toLowerCase();
    const uniqueById = new Map<UUID, PublicQuestion>();

    const mergeIntoUnique = (rows: PublicQuestion[]) => {
      for (const q of rows) {
        if (
          isPublishedActiveQuestion(q as PublicQuestion & { is_published?: boolean }) &&
          !hasDuplicateOptions(q) &&
          !uniqueById.has(q.id)
        ) {
          uniqueById.set(q.id, q);
        }
      }
    };

    // When no specific skillIds filter is passed, fetch per-section so official
    // quotas (e.g. STEP 40/30/20/10 with 20 Listening, GAT 50/50 Quant/Verbal up to 120)
    // are reliably met instead of starving smaller sections under random sampling.
    if (!skillIds || skillIds.length === 0) {
      try {
        const { data: examRow } = await supabase
          .from('exams')
          .select('id')
          .eq('slug', normalizedSlug)
          .maybeSingle();

        if (examRow?.id) {
          const [{ data: sectionRows }, { data: skillRows }] = await Promise.all([
            supabase
              .from('sections')
              .select('id, exam_id, slug, title_ar, sort_order')
              .eq('exam_id', examRow.id)
              .order('sort_order', { ascending: true }),
            supabase
              .from('skills')
              .select('id, section_id')
              .eq('exam_id', examRow.id),
          ]);

          if (sectionRows && sectionRows.length > 0 && skillRows && skillRows.length > 0) {
            const skillsBySection = new Map<UUID, UUID[]>();
            for (const sk of skillRows as Array<{ id: UUID; section_id: UUID }>) {
              const list = skillsBySection.get(sk.section_id) ?? [];
              list.push(sk.id);
              skillsBySection.set(sk.section_id, list);
            }

            const perSectionTarget = Math.max(
              25,
              Math.ceil((targetCount / sectionRows.length) * 1.4)
            );

            await Promise.all(
              (sectionRows as Array<{ id: UUID; slug: string }>).map(async (sec) => {
                const secSkillIds = skillsBySection.get(sec.id) ?? [];
                if (secSkillIds.length === 0) return;
                const desiredForSec =
                  normalizedSlug === 'step' && sec.slug.toLowerCase().includes('listening')
                    ? Math.max(25, Math.ceil(targetCount * 0.25))
                    : perSectionTarget;
                const batch = await this.getQuizQuestions({
                  examSlug: normalizedSlug,
                  mode: 'cbt_sim',
                  limit: Math.min(100, desiredForSec),
                  skillIds: secSkillIds,
                });
                mergeIntoUnique(batch);
              })
            );

            const sectionPool = deduplicateQuestionsByStem(Array.from(uniqueById.values()));
            if (normalizedSlug === 'step') {
              const selected = selectProportionalStepQuestions(
                sectionPool,
                sectionRows as never,
                targetCount
              );
              if (selected.length >= Math.min(targetCount, sectionPool.length) && selected.length > 0) {
                return deduplicateQuestionsByStem(selected, targetCount);
              }
            }
            if (normalizedSlug === 'gat') {
              const selected = selectProportionalGatQuestions(
                sectionPool,
                sectionRows as never,
                targetCount
              );
              if (selected.length >= Math.min(targetCount, sectionPool.length) && selected.length > 0) {
                return deduplicateQuestionsByStem(selected, targetCount);
              }
            }
          }
        }
      } catch {
        // Fall through to general batching below
      }
    }

    const maxBatches = targetCount > 60 ? 6 : 3;
    const batchLimit = 80;

    for (let attempt = 0; attempt < maxBatches; attempt += 1) {
      const batch = await this.getQuizQuestions({
        examSlug: normalizedSlug,
        mode: 'cbt_sim',
        limit: batchLimit,
        skillIds,
      });

      const prevSize = uniqueById.size;
      mergeIntoUnique(batch);

      if (batch.length < batchLimit || uniqueById.size === prevSize) {
        break;
      }
      if (uniqueById.size >= targetCount * 1.5 && uniqueById.size >= targetCount) {
        break;
      }
    }

    const pool = deduplicateQuestionsByStem(Array.from(uniqueById.values()));

    // Enforce official STEP proportional weights (40% Reading / 30% Grammar / 20% Listening / 10% Compositional)
    if (normalizedSlug === 'step' && (!skillIds || skillIds.length === 0)) {
      try {
        const { data: examRow } = await supabase
          .from('exams')
          .select('id')
          .eq('slug', 'step')
          .maybeSingle();

        if (examRow?.id) {
          const { data: sectionRows } = await supabase
            .from('sections')
            .select('id, exam_id, slug, title_ar, sort_order')
            .eq('exam_id', examRow.id);

          if (sectionRows && sectionRows.length > 0) {
            return deduplicateQuestionsByStem(
              selectProportionalStepQuestions(pool, sectionRows as never, targetCount),
              targetCount
            );
          }
        }
      } catch {
        // Fallback to standard difficulty weighting below
      }
    }

    // Enforce official GAT 50/50 Quant & Verbal balance organized into 5 sections
    if (normalizedSlug === 'gat' && (!skillIds || skillIds.length === 0)) {
      try {
        const { data: examRow } = await supabase
          .from('exams')
          .select('id')
          .eq('slug', 'gat')
          .maybeSingle();

        if (examRow?.id) {
          const { data: sectionRows } = await supabase
            .from('sections')
            .select('id, exam_id, slug, title_ar, sort_order')
            .eq('exam_id', examRow.id);

          if (sectionRows && sectionRows.length > 0) {
            return deduplicateQuestionsByStem(
              selectProportionalGatQuestions(pool, sectionRows as never, targetCount),
              targetCount
            );
          }
        }
      } catch {
        // Fallback to standard difficulty weighting below
      }
    }

    const isListeningPool =
      examSlug.trim().toLowerCase() === 'step' &&
      pool.some(
        (q) =>
          Boolean(q.listening_script) ||
          Boolean(q.audio_url) ||
          /audio\s+transcript\s*:/i.test(q.stem_ar ?? '')
      );

    if (isListeningPool) {
      return selectBalancedListeningQuestions(pool, targetCount);
    }

    return selectWeightedDifficultyQuestions(pool, targetCount);
  },

  /**
   * Creates a new `quiz_sessions` row for the authenticated student.
   */
  async createQuizSession({
    examId,
    mode,
    totalQuestions = 0,
    durationLimitSec = null,
  }: CreateQuizSessionInput): Promise<QuizSession> {
    const { data: sessionRes } = await supabase.auth.getSession();
    let user = sessionRes.session?.user ?? null;
    if (!user) {
      const {
        data: { user: fetchedUser },
        error: authError,
      } = await supabase.auth.getUser();
      if (authError || !fetchedUser) {
        throw new PracticeRpcError(
          'انتهت جلسة تسجيل الدخول أو أنك غير مسجل الدخول؛ يرجى تسجيل الدخول لبدء الجلسة التدريبية.',
          'auth',
          authError?.name
        );
      }
      user = fetchedUser;
    }

    let { data, error } = await supabase
      .from('quiz_sessions')
      .insert({
        user_id: user.id,
        exam_id: examId,
        mode,
        status: 'in_progress',
        total_questions: totalQuestions,
        duration_limit_sec: durationLimitSec,
      })
      .select(QUIZ_SESSION_COLUMNS)
      .single();

    if (error && /column .* does not exist|schema cache|400|bad request/i.test(error.message)) {
      const minimalInsert = await supabase
        .from('quiz_sessions')
        .insert({
          user_id: user.id,
          exam_id: examId,
          mode,
          status: 'in_progress',
        })
        .select('id, user_id, exam_id, mode, status')
        .single();
      data = minimalInsert.data as typeof data;
      error = minimalInsert.error;
    }

    if (error || !data) {
      const classified = classifyDbError(
        error?.message,
        'تعذّر إنشاء جلسة التدريب؛ يرجى إعادة المحاولة.'
      );
      throw new PracticeRpcError(classified.message, classified.kind, error?.code);
    }

    return mapQuizSession(data as Record<string, unknown>);
  },

  /**
   * Validates a single question answer server-side via `submit_question_answer` RPC,
   * records `question_attempts`, updates SRS `student_mistakes`, and returns feedback.
   */
  async submitQuestionAnswer({
    sessionId,
    questionId,
    selectedOption,
    timeSpentSec,
    flaggedForReview = false,
  }: SubmitQuestionAnswerParams): Promise<SubmitAnswerResult> {
    const { data: sessionRes } = await supabase.auth.getSession();
    let user = sessionRes.session?.user ?? null;
    if (!user) {
      const {
        data: { user: fetchedUser },
        error: authError,
      } = await supabase.auth.getUser();
      if (authError || !fetchedUser) {
        throw new PracticeRpcError(
          'انتهت جلسة تسجيل الدخول أو أنك غير مسجل الدخول؛ يرجى تسجيل الدخول لاعتماد إجابتك.',
          'auth',
          authError?.name
        );
      }
      user = fetchedUser;
    }

    const clampedTime = Math.min(Math.max(Math.round(timeSpentSec), 0), 300);

    let data: unknown;
    let error: { code?: string; message?: string } | null = null;
    try {
      const res = await withTimeout(
        supabase.rpc('submit_question_answer', {
          p_session_id: sessionId,
          p_question_id: questionId,
          p_selected_option: selectedOption,
          p_time_spent_sec: clampedTime,
          p_flagged_for_review: flaggedForReview,
        }),
        10_000,
        'انتهت مهلة التحقق من الإجابة؛ اضغط إعادة المحاولة.'
      );
      data = res.data;
      error = res.error;
    } catch (timeoutErr) {
      throw new PracticeRpcError(
        timeoutErr instanceof Error
          ? timeoutErr.message
          : 'انتهت مهلة التحقق من الإجابة؛ اضغط إعادة المحاولة.',
        'network',
        'TIMEOUT'
      );
    }

    if (error || !data) {
      const classified = classifyDbError(
        error?.message,
        'تعذّر إرسال الإجابة والتحقق منها؛ يرجى المحاولة مرة أخرى.'
      );
      console.error('[submit_question_answer] RPC error', {
        kind: classified.kind,
        code: error?.code,
        message: error?.message,
      });
      throw new PracticeRpcError(classified.message, classified.kind, error?.code || 'RPC_ERROR');
    }

    const raw = data as Record<string, unknown>;
    const serverTime = Number(raw.time_spent_sec);
    const effectiveTime =
      Number.isFinite(serverTime) && serverTime > 0 ? serverTime : clampedTime;
    const parsedResult: SubmitAnswerResult = {
      is_correct: Boolean(raw.is_correct),
      correct_option: raw.correct_option as SubmitAnswerResult['correct_option'],
      target_time_sec: Number(raw.target_time_sec),
      time_spent_sec: effectiveTime,
      speed_quadrant: raw.speed_quadrant as SubmitAnswerResult['speed_quadrant'],
      explanation_ar: stripBackticks(String(raw.explanation_ar ?? '')),
      selected_distractor_reason: stripBackticks(String(raw.selected_distractor_reason ?? '')),
      quick_trick: typeof raw.quick_trick === 'string' && raw.quick_trick.trim() ? stripBackticks(raw.quick_trick) : null,
      core_solution: typeof raw.core_solution === 'string' && raw.core_solution.trim() ? stripBackticks(raw.core_solution) : null,
    };

    // Cache server-verified solution locally for already-answered questions (used in Mistake Notebook reveal)
    try {
      if (typeof window !== 'undefined' && parsedResult.correct_option) {
        const storageKey = 'gat_pilot_revealed_answers_v1';
        const existingRaw = window.localStorage.getItem(storageKey);
        const map = existingRaw
          ? (JSON.parse(existingRaw) as Record<
              string,
              { correct_option: OptionKey; explanation_ar: string }
            >)
          : {};
        map[questionId] = {
          correct_option: parsedResult.correct_option,
          explanation_ar: parsedResult.explanation_ar,
        };
        window.localStorage.setItem(storageKey, JSON.stringify(map));
      }
    } catch {
      // Ignore storage quota errors safely
    }

    return parsedResult;
  },

  /**
   * Safely reveals the correct option & explanation for a question already in the student's Mistake Notebook.
   * Uses `get_mistake_question_solution` RPC (which verifies ownership in `student_mistakes`)
   * with immediate fallback to locally cached post-submission results.
   */
  async getMistakeQuestionSolution(questionId: UUID): Promise<{
    correct_option: OptionKey;
    explanation_ar: string;
    video_url: string | null;
  } | null> {
    // 1. Primary secure path: SECURITY DEFINER RPC verifying student ownership in `student_mistakes`
    if (mistakeSolutionRpcMode !== 'unavailable') {
      try {
        const primaryParam =
          mistakeSolutionRpcMode === 'question_id'
            ? { question_id: questionId }
            : { p_question_id: questionId };

        const { data, error } = await supabase.rpc('get_mistake_question_solution', primaryParam);

        if (!error) {
          const parsed = parseMistakeSolutionPayload(data);
          if (parsed) return parsed;
        } else if (isRpcSignatureMissingError(error)) {
          if (mistakeSolutionRpcMode === 'p_question_id') {
            // Try alternate parameter name once in case the deployed DB signature uses `question_id`
            const alt = await supabase.rpc('get_mistake_question_solution', {
              question_id: questionId,
            });
            if (!alt.error) {
              mistakeSolutionRpcMode = 'question_id';
              const parsedAlt = parseMistakeSolutionPayload(alt.data);
              if (parsedAlt) return parsedAlt;
            } else if (isRpcSignatureMissingError(alt.error)) {
              mistakeSolutionRpcMode = 'unavailable';
              console.warn(
                '[MistakeSolution RPC] get_mistake_question_solution unavailable (PGRST202/signature mismatch); falling back to local cache & RLS read.',
                alt.error.message
              );
            } else {
              console.warn('[MistakeSolution RPC] alternate call failed:', alt.error.message);
            }
          } else {
            mistakeSolutionRpcMode = 'unavailable';
            console.warn(
              '[MistakeSolution RPC] get_mistake_question_solution unavailable; falling back.',
              error.message
            );
          }
        } else {
          console.warn('[MistakeSolution RPC] error:', error.message);
        }
      } catch (err) {
        console.warn('[MistakeSolution RPC] unexpected failure:', err);
      }
    }

    // 2. Instant local post-submission cache (zero latency, works before SQL RPC migration)
    try {
      if (typeof window !== 'undefined') {
        const rawCache = window.localStorage.getItem('gat_pilot_revealed_answers_v1');
        if (rawCache) {
          const parsed = JSON.parse(rawCache) as Record<
            string,
            { correct_option: OptionKey; explanation_ar: string }
          >;
          const hit = parsed[questionId];
          if (hit?.correct_option) {
            return {
              correct_option: hit.correct_option,
              explanation_ar: hit.explanation_ar ?? '',
              video_url: null,
            };
          }
        }
      }
    } catch {
      // Ignore storage read errors
    }

    // 3. Secondary RPC read (uses SECURITY DEFINER get_question_solution instead of direct column SELECT)
    try {
      const { data, error } = await supabase.rpc('get_question_solution', {
        p_question_id: questionId,
      });

      const row = Array.isArray(data) ? data[0] : data;
      if (!error && row && row.correct_option) {
        return {
          correct_option: row.correct_option as OptionKey,
          explanation_ar: String(row.explanation_ar ?? ''),
          video_url: row.video_url ? String(row.video_url) : null,
        };
      }
    } catch {
      // Safe no-op under strict RLS
    }

    return null;
  },

  /**
   * Finalizes a quiz session server-side via `finish_session_secure` SECURITY DEFINER RPC
   * instead of directly updating `quiz_sessions` or `student_mistakes` from the client.
   */
  async completeQuizSession(sessionId: UUID, _totalQuestionsOverride?: number): Promise<QuizSession> {
    const { data, error } = await supabase.rpc('finish_session_secure', {
      p_session_id: sessionId,
    });

    if (error) {
      throw new Error(
        translateDbErrorToArabic(error.message, 'تعذّر إنهاء الجلسة وحفظ النتيجة.')
      );
    }

    const rawRow = (Array.isArray(data) ? data[0] : data) as Record<string, unknown> | null | undefined;
    if (rawRow && typeof rawRow === 'object' && rawRow.id && rawRow.exam_id) {
      return mapQuizSession(rawRow);
    }

    // If the RPC returned a compact summary payload or void, read the finalized session row
    const { data: sessionRow, error: fetchError } = await supabase
      .from('quiz_sessions')
      .select(QUIZ_SESSION_COLUMNS)
      .eq('id', sessionId)
      .single();

    if (fetchError || !sessionRow) {
      throw new Error(
        translateDbErrorToArabic(fetchError?.message, 'تعذّر إنهاء الجلسة وحفظ النتيجة.')
      );
    }

    const mergedRow: Record<string, unknown> = {
      ...(sessionRow as Record<string, unknown>),
      ...(rawRow && typeof rawRow === 'object' ? rawRow : {}),
      id: (sessionRow as Record<string, unknown>).id,
    };

    return mapQuizSession(mergedRow);
  },

  /**
   * Lists items in the student's Smart Mistake Notebook.
   * - Default: active unmastered items (`is_mastered = false`)
   * - `onlyDue = true`: filters `next_review_at <= NOW()`
   * - `includeMastered = true`: returns all rows including mastered items
   */
  async getStudentMistakes(options?: {
    onlyDue?: boolean;
    includeMastered?: boolean;
  }): Promise<StudentMistake[]> {
    let query = supabase
      .from('student_mistakes')
      .select(MISTAKE_COLUMNS)
      .order('next_review_at', { ascending: true });

    if (!options?.includeMastered) {
      query = query.eq('is_mastered', false);
    }

    if (options?.onlyDue) {
      query = query.lte('next_review_at', new Date().toISOString());
    }

    query = query.limit(500);

    const { data, error } = await query;

    if (error) {
      throw new Error(
        translateDbErrorToArabic(error.message, 'تعذّر تحميل أسئلة الجلسة؛ يرجى المحاولة مجدداً.')
      );
    }

    return (data ?? []) as StudentMistake[];
  },

  /**
   * Loads the authenticated student's mistakes with full question text, options A-D,
   * correct_option, explanation_ar, and skill/section titles.
   * 1. Primary: `get_student_mistakes_with_details` SECURITY DEFINER RPC.
   * 2. Fallback (before SQL RPC is applied): `student_mistakes` + `.in('id', questionIds)` from `public_questions_view` + local revealed-answer cache.
   */
  async getStudentMistakesWithDetails(options?: {
    examId?: UUID | null;
    includeMastered?: boolean;
  }): Promise<DetailedStudentMistake[]> {
    const includeMastered = options?.includeMastered ?? true;

    // 1. Primary secure RPC (returns JSONB array with full question text, options, correct_option & explanation)
    try {
      const { data, error } = await supabase.rpc('get_student_mistakes_with_details', {
        p_exam_id: options?.examId ?? null,
      });

      if (error) {
        console.error('[get_student_mistakes_with_details] RPC error:', error.message);
      } else {
        const parsedRows = Array.isArray(data)
          ? data
          : typeof data === 'string'
            ? (JSON.parse(data) as unknown[])
            : [];

        if (Array.isArray(parsedRows)) {
          const mapped: DetailedStudentMistake[] = parsedRows.map((entry) => {
            const row = entry as Record<string, unknown>;
            const rawLast = row.last_selected_option
              ? String(row.last_selected_option).trim()
              : null;
            const rawCorrect = row.correct_option
              ? String(row.correct_option).trim()
              : row.correct_answer
                ? String(row.correct_answer).trim()
                : null;
            const opts = normalizeOptionFields(row);
            const stemText = row.stem_ar ?? row.question_text ?? row.stem ?? null;

            return {
              id: String(row.id),
              user_id: String(row.user_id),
              question_id: String(row.question_id),
              skill_id: String(row.skill_id),
              srs_stage: Number(row.srs_stage ?? 0),
              review_stage: Number(row.review_stage ?? row.srs_stage ?? 0),
              consecutive_correct: Number(row.consecutive_correct ?? 0),
              wrong_count: Number(row.wrong_count ?? 1),
              last_selected_option:
                rawLast === 'A' || rawLast === 'B' || rawLast === 'C' || rawLast === 'D'
                  ? rawLast
                  : null,
              mistake_reason: (row.mistake_reason as MistakeReason | null) ?? null,
              next_review_at: String(row.next_review_at ?? new Date().toISOString()),
              is_mastered: Boolean(row.is_mastered),
              updated_at: String(row.updated_at ?? new Date().toISOString()),
              exam_id: row.exam_id ? String(row.exam_id) : null,
              section_id: row.section_id ? String(row.section_id) : null,
              stem_ar: stemText ? String(stemText) : null,
              media_rel_path: row.media_rel_path ? String(row.media_rel_path) : null,
              option_a: opts.option_a,
              option_b: opts.option_b,
              option_c: opts.option_c,
              option_d: opts.option_d,
              correct_option:
                rawCorrect === 'A' || rawCorrect === 'B' || rawCorrect === 'C' || rawCorrect === 'D'
                  ? rawCorrect
                  : null,
              explanation_ar: row.explanation_ar ? String(row.explanation_ar) : null,
              passage_text: row.passage_text ? String(row.passage_text) : null,
              audio_url: row.audio_url ? String(row.audio_url) : null,
              video_url: row.video_url ? String(row.video_url) : null,
              skill_title_ar: row.skill_title_ar ? String(row.skill_title_ar) : null,
              skill_video_url: row.skill_video_url ? String(row.skill_video_url) : null,
              section_title_ar: row.section_title_ar ? String(row.section_title_ar) : null,
            };
          });

          return includeMastered ? mapped : mapped.filter((m) => !m.is_mastered);
        }
      }
    } catch (rpcErr) {
      console.error('[get_student_mistakes_with_details] Unexpected failure:', rpcErr);
    }

    // 2. Fallback: fetch base student_mistakes + batch fetch from public_questions_view + local snapshots
    const baseMistakes = await this.getStudentMistakes({ includeMastered });
    if (baseMistakes.length === 0) {
      return [];
    }

    const questionIds = Array.from(new Set(baseMistakes.map((m) => m.question_id)));
    const qById = new Map<string, Record<string, unknown>>();

    const viewRes = await supabase
      .from('public_questions_view')
      .select(
        'id, exam_id, section_id, skill_id, stem_ar, media_rel_path, option_a, option_b, option_c, option_d, passage_text, audio_url, video_url'
      )
      .eq('is_published', true)
      .or('lifecycle_status.eq.active,lifecycle_status.is.null')
      .in('id', questionIds);

    if (!viewRes.error && viewRes.data) {
      for (const row of viewRes.data as Record<string, unknown>[]) {
        if (row.id) qById.set(String(row.id), row);
      }
    } else {
      const safeRes = await supabase
        .from('public_questions_view')
        .select(
          'id, exam_id, section_id, skill_id, stem_ar, media_rel_path, option_a, option_b, option_c, option_d'
        )
        .in('id', questionIds);
      if (!safeRes.error && safeRes.data) {
        for (const row of safeRes.data as Record<string, unknown>[]) {
          if (row.id) qById.set(String(row.id), row);
        }
      }
    }

    const snapshots = readQuestionSnapshots();

    let localCache: Record<string, { correct_option: OptionKey; explanation_ar: string }> = {};
    try {
      if (typeof window !== 'undefined') {
        const raw = window.localStorage.getItem('gat_pilot_revealed_answers_v1');
        if (raw) {
          localCache = JSON.parse(raw) as typeof localCache;
        }
      }
    } catch {
      // ignore storage errors
    }

    return baseMistakes.map((m) => {
      const q = qById.get(m.question_id);
      const snap = snapshots[m.question_id];
      const opts = normalizeOptionFields(q ?? (snap as unknown as Record<string, unknown> | undefined));
      const cached = localCache[m.question_id];
      const stemText = q?.stem_ar ?? q?.question_text ?? snap?.stem_ar ?? null;

      return {
        ...m,
        exam_id: q?.exam_id ? String(q.exam_id) : snap?.exam_id ?? null,
        section_id: q?.section_id ? String(q.section_id) : snap?.section_id ?? null,
        stem_ar: stemText ? String(stemText) : null,
        media_rel_path: q?.media_rel_path ? String(q.media_rel_path) : snap?.media_rel_path ?? null,
        option_a: opts.option_a,
        option_b: opts.option_b,
        option_c: opts.option_c,
        option_d: opts.option_d,
        correct_option: cached?.correct_option ?? null,
        explanation_ar: cached?.explanation_ar ?? null,
        passage_text: q?.passage_text ? String(q.passage_text) : snap?.passage_text ?? null,
        audio_url: q?.audio_url ? String(q.audio_url) : snap?.audio_url ?? null,
        video_url: q?.video_url ? String(q.video_url) : snap?.video_url ?? null,
      };
    });
  },

  /**
   * Returns count of due SRS mistake items (`is_mastered = false` AND `next_review_at <= NOW()`).
   */
  async getDueMistakesCount(): Promise<number> {
    const { count, error } = await supabase
      .from('student_mistakes')
      .select('id', { count: 'exact', head: true })
      .eq('is_mastered', false)
      .lte('next_review_at', new Date().toISOString());

    if (error) {
      throw new Error(
        translateDbErrorToArabic(error.message, 'تعذّر تحميل أسئلة الجلسة؛ يرجى المحاولة مجدداً.')
      );
    }

    return count ?? 0;
  },

  /**
   * Submits a student quality-control error report ("تبليغ عن خطأ في السؤال")
   * into `public.question_reports`.
   */
  async submitQuestionReport({
    questionId,
    reason,
    notes = null,
  }: CreateQuestionReportInput): Promise<QuestionReport> {
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      throw new Error(authError?.message ?? 'يرجى تسجيل الدخول لإرسال البلاغ.');
    }

    const { data, error } = await supabase
      .from('question_reports')
      .insert({
        question_id: questionId,
        user_id: user.id,
        reason,
        notes: notes?.trim() ? notes.trim() : null,
        status: 'open',
      })
      .select(REPORT_COLUMNS)
      .single();

    if (error || !data) {
      throw new Error(error?.message ?? 'تعذّر إرسال البلاغ؛ يرجى المحاولة مرة أخرى.');
    }

    return data as QuestionReport;
  },

  /**
   * Saves a student's self-diagnosed mistake reason (`rushed` | `forgot_rule` | `misread_stem` | `time_out`)
   * to `student_mistakes` safely without throwing if optional Phase 4 migration columns aren't applied yet.
   */
  async recordMistakeReason(questionId: UUID, reason: MistakeReason): Promise<void> {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      await supabase
        .from('student_mistakes')
        .update({
          mistake_reason: reason,
          updated_at: new Date().toISOString(),
        })
        .eq('user_id', user.id)
        .eq('question_id', questionId);
    } catch {
      // Safe no-op: localStorage fallback preserves the tag even before SQL migration is run
    }
  },

  /**
   * Applies Phase 4 Spaced-Repetition Vault rule (1d -> 3d -> 7d):
   * - Correct AND under `target_time_sec`: increments `consecutive_correct` & `review_stage`,
   *   and marks `is_mastered = true` ONLY after 2 consecutive correct answers under target time.
   * - Correct but slow (> target_time_sec): keeps active (`is_mastered = false`, +1 day) for speed mastery.
   * - Wrong: resets `consecutive_correct = 0`, `review_stage = 0`, `+1 day`.
   */
  async syncSpacedRepetitionProgress({
    questionId,
    isCorrect,
    timeSpentSec,
    targetTimeSec,
    prevConsecutive = 0,
    prevStage = 0,
  }: {
    questionId: UUID;
    isCorrect: boolean;
    timeSpentSec: number;
    targetTimeSec: number;
    prevConsecutive?: number;
    prevStage?: number;
  }): Promise<{
    nextConsecutive: number;
    nextStage: number;
    isMastered: boolean;
    nextReviewDays: number;
  }> {
    const isFastCorrect = isCorrect && timeSpentSec <= targetTimeSec;
    const nextConsecutive = isFastCorrect ? prevConsecutive + 1 : 0;
    const isMastered = isFastCorrect && nextConsecutive >= 2;
    const nextStage = isFastCorrect ? Math.min(3, prevStage + 1) : 0;
    const nextReviewDays = isMastered ? 30 : nextStage === 2 ? 7 : nextStage === 1 ? 3 : 1;

    try {
      const { data, error } = await supabase.rpc('sync_spaced_repetition_progress', {
        p_question_id: questionId,
        p_is_correct: isCorrect,
        p_time_spent_sec: Math.round(timeSpentSec),
        p_target_time_sec: Math.round(targetTimeSec),
        p_prev_consecutive: prevConsecutive,
        p_prev_stage: prevStage,
      });

      const resolved = Array.isArray(data) ? data[0] : data;
      if (!error && resolved && typeof resolved === 'object') {
        const row = resolved as Record<string, unknown>;
        return {
          nextConsecutive: Number(row.next_consecutive ?? row.nextConsecutive ?? nextConsecutive),
          nextStage: Number(row.next_stage ?? row.nextStage ?? nextStage),
          isMastered: Boolean(row.is_mastered ?? row.isMastered ?? isMastered),
          nextReviewDays: Number(row.next_review_days ?? row.nextReviewDays ?? nextReviewDays),
        };
      }
    } catch {
      // Never block UI progression on optional sync
    }

    return { nextConsecutive, nextStage, isMastered, nextReviewDays };
  },
};


export type AdminQuestionReportRow = Record<string, unknown>;

export async function listQuestionReportsForAdmin(limit = 100): Promise<AdminQuestionReportRow[]> {
  const { data, error } = await supabase
    .from('question_reports')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []) as AdminQuestionReportRow[];
}

export async function verifyQuestionReportAndReward(
  reportId: UUID,
  rewardDays = 3
): Promise<unknown> {
  const safeDays = Number.isFinite(rewardDays) && rewardDays >= 1 ? Math.round(rewardDays) : 3;
  const { data, error } = await supabase.rpc('verify_question_report_and_reward', {
    p_report_id: reportId,
    p_reward_days: safeDays,
  });
  if (error) {
    throw new Error(error.message);
  }
  return data;
}

export function subscribeToQuestionReportsInsert(
  onInsert: (payload: { new?: Record<string, unknown> }) => void
): () => void {
  const channel = supabase
    .channel('admin-live-question-reports')
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'question_reports' },
      (payload) => {
        onInsert({ new: (payload?.new ?? {}) as Record<string, unknown> });
      }
    )
    .subscribe();

  return () => {
    void supabase.removeChannel(channel);
  };
}
