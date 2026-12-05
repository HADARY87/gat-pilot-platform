// ============================================================================
// Practice, Quiz Engine & SRS Mistake Service — Isolated Data Access Layer
// GUARDRAIL 4: Zero-Leak Answer Protection via Server-Side SECURITY DEFINER RPCs
// ============================================================================

import { supabase } from '../lib/supabaseClient';
import { selectWeightedDifficultyQuestions } from '../lib/questionWeighting';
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

function mapQuizSession(row: Record<string, unknown>): QuizSession {
  return {
    ...(row as unknown as QuizSession),
    score_pct:
      row.score_pct !== null && row.score_pct !== undefined
        ? Number(row.score_pct)
        : null,
  };
}

export const practiceService = {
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
      throw new Error(error.message);
    }

    return (data ?? []) as PublicQuestion[];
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
    const uniqueById = new Map<UUID, PublicQuestion>();
    const maxBatches = targetCount > 60 ? 3 : 2;
    const batchLimit = 60;

    for (let attempt = 0; attempt < maxBatches; attempt += 1) {
      const batch = await this.getQuizQuestions({
        examSlug,
        mode: 'cbt_sim',
        limit: batchLimit,
        skillIds,
      });

      const prevSize = uniqueById.size;
      for (const q of batch) {
        if (!uniqueById.has(q.id)) {
          uniqueById.set(q.id, q);
        }
      }

      // Stop early if DB returned fewer than batchLimit or no new unique rows appeared
      if (batch.length < batchLimit || uniqueById.size === prevSize) {
        break;
      }
      if (uniqueById.size >= targetCount * 1.5 && uniqueById.size >= targetCount) {
        break;
      }
    }

    return selectWeightedDifficultyQuestions(Array.from(uniqueById.values()), targetCount);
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
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      throw new Error(authError?.message ?? 'يرجى تسجيل الدخول لبدء الجلسة التدريبية.');
    }

    const { data, error } = await supabase
      .from('quiz_sessions')
      .insert({
        user_id: user.id,
        exam_id: examId,
        mode,
        status: 'in_progress',
        total_questions: totalQuestions,
        duration_limit_sec: durationLimitSec,
      })
      .select('*')
      .single();

    if (error || !data) {
      throw new Error(error?.message ?? 'تعذّر إنشاء جلسة التدريب.');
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
    const clampedTime = Math.min(Math.max(Math.round(timeSpentSec), 0), 300);

    const { data, error } = await supabase.rpc('submit_question_answer', {
      p_session_id: sessionId,
      p_question_id: questionId,
      p_selected_option: selectedOption,
      p_time_spent_sec: clampedTime,
      p_flagged_for_review: flaggedForReview,
    });

    if (error || !data) {
      throw new Error(error?.message ?? 'تعذّر إرسال الإجابة والتحقق منها.');
    }

    const raw = data as Record<string, unknown>;
    const parsedResult: SubmitAnswerResult = {
      is_correct: Boolean(raw.is_correct),
      correct_option: raw.correct_option as SubmitAnswerResult['correct_option'],
      target_time_sec: Number(raw.target_time_sec),
      time_spent_sec: Number(raw.time_spent_sec),
      speed_quadrant: raw.speed_quadrant as SubmitAnswerResult['speed_quadrant'],
      explanation_ar: String(raw.explanation_ar ?? ''),
      selected_distractor_reason: String(raw.selected_distractor_reason ?? ''),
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
    try {
      const { data, error } = await supabase.rpc('get_mistake_question_solution', {
        p_question_id: questionId,
      });

      if (!error && data) {
        const raw = data as Record<string, unknown>;
        if (raw.correct_option) {
          return {
            correct_option: raw.correct_option as OptionKey,
            explanation_ar: String(raw.explanation_ar ?? ''),
            video_url: raw.video_url ? String(raw.video_url) : null,
          };
        }
      }
    } catch {
      // Fall through to local cache and secondary read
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

    // 3. Secondary direct read (succeeds for admin users or policies permitting read on answered questions)
    try {
      const { data, error } = await supabase
        .from('questions')
        .select('correct_option, explanation_ar, video_url')
        .eq('id', questionId)
        .maybeSingle();

      if (!error && data && data.correct_option) {
        return {
          correct_option: data.correct_option as OptionKey,
          explanation_ar: String(data.explanation_ar ?? ''),
          video_url: data.video_url ? String(data.video_url) : null,
        };
      }
    } catch {
      // Safe no-op under strict RLS
    }

    return null;
  },

  /**
   * Finalizes a quiz session by computing `correct_count` and `score_pct` from its recorded attempts.
   */
  async completeQuizSession(sessionId: UUID, totalQuestionsOverride?: number): Promise<QuizSession> {
    const { data: attempts, error: attemptsError } = await supabase
      .from('question_attempts')
      .select('is_correct')
      .eq('session_id', sessionId);

    if (attemptsError) {
      throw new Error(attemptsError.message);
    }

    const attemptsList = attempts ?? [];
    const correctCount = attemptsList.filter((a) => Boolean(a.is_correct)).length;
    const denominator =
      totalQuestionsOverride && totalQuestionsOverride > 0
        ? totalQuestionsOverride
        : attemptsList.length;

    const scorePct =
      denominator > 0
        ? Number(((correctCount / denominator) * 100).toFixed(2))
        : 0;

    const updatePayload: Record<string, unknown> = {
      status: 'completed',
      correct_count: correctCount,
      score_pct: scorePct,
      completed_at: new Date().toISOString(),
    };

    if (totalQuestionsOverride !== undefined) {
      updatePayload.total_questions = totalQuestionsOverride;
    } else if (attemptsList.length > 0) {
      updatePayload.total_questions = attemptsList.length;
    }

    const { data, error } = await supabase
      .from('quiz_sessions')
      .update(updatePayload)
      .eq('id', sessionId)
      .select('*')
      .single();

    if (error || !data) {
      throw new Error(error?.message ?? 'تعذّر إنهاء الجلسة وحفظ النتيجة.');
    }

    return mapQuizSession(data as Record<string, unknown>);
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
      .select('*')
      .order('next_review_at', { ascending: true });

    if (!options?.includeMastered) {
      query = query.eq('is_mastered', false);
    }

    if (options?.onlyDue) {
      query = query.lte('next_review_at', new Date().toISOString());
    }

    const { data, error } = await query;

    if (error) {
      throw new Error(error.message);
    }

    return (data ?? []) as StudentMistake[];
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
      throw new Error(error.message);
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
      })
      .select('*')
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

    const nextReviewDate = new Date(
      Date.now() + nextReviewDays * 24 * 60 * 60 * 1000
    ).toISOString();

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        const { error } = await supabase
          .from('student_mistakes')
          .update({
            srs_stage: nextStage,
            review_stage: nextStage,
            consecutive_correct: nextConsecutive,
            is_mastered: isMastered,
            next_review_at: nextReviewDate,
            updated_at: new Date().toISOString(),
          })
          .eq('user_id', user.id)
          .eq('question_id', questionId);

        // Fallback if Phase 4 optional columns haven't been migrated yet
        if (error) {
          await supabase
            .from('student_mistakes')
            .update({
              srs_stage: nextStage,
              is_mastered: isMastered,
              next_review_at: nextReviewDate,
              updated_at: new Date().toISOString(),
            })
            .eq('user_id', user.id)
            .eq('question_id', questionId);
        }
      }
    } catch {
      // Never block UI progression on optional sync
    }

    return { nextConsecutive, nextStage, isMastered, nextReviewDays };
  },
};
