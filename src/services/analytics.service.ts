// ============================================================================
// Analytics & Daily Plan Ranking Service — Isolated Data Access Layer
// Implements PRD 3.3 Weakness Weight & PRD 3.6 Estimated Qiyas Score
// ============================================================================

import { supabase } from '../lib/supabaseClient';
import { computeSessionScorePct, translateDbErrorToArabic } from '../lib/dbErrors';
import type {
  QuestionAttempt,
  QuizSession,
  Skill,
  SkillPerformanceMetric,
  SpeedQuadrant,
  StudentAnalyticsOverview,
  UUID,
} from '../types/domain';

async function resolveUserId(explicitUserId?: UUID): Promise<UUID> {
  if (explicitUserId) {
    return explicitUserId;
  }

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    throw new Error(error?.message ?? 'يرجى تسجيل الدخول لعرض التحليلات.');
  }

  return user.id;
}

const QUESTION_ATTEMPT_COLUMNS =
  'id, user_id, session_id, question_id, skill_id, selected_option, is_correct, time_spent_sec, speed_quadrant, created_at';
const QUIZ_SESSION_COLUMNS =
  'id, user_id, exam_id, mode, total_questions, correct_count, score_pct, duration_limit_sec, started_at, completed_at';

export const analyticsService = {
  async getUserAttempts(options?: {
    userId?: UUID;
    sessionId?: UUID;
    limit?: number;
  }): Promise<QuestionAttempt[]> {
    const targetUserId = await resolveUserId(options?.userId);

    let query = supabase
      .from('question_attempts')
      .select(QUESTION_ATTEMPT_COLUMNS)
      .eq('user_id', targetUserId)
      .order('created_at', { ascending: false });

    if (options?.sessionId) {
      query = query.eq('session_id', options.sessionId);
    }

    const effectiveLimit = options?.limit && options.limit > 0 ? options.limit : 500;
    query = query.limit(effectiveLimit);

    const { data, error } = await query;

    if (error) {
      throw new Error(error.message);
    }

    return (data ?? []) as QuestionAttempt[];
  },

  async getUserSessions(options?: {
    userId?: UUID;
    examId?: UUID;
    limit?: number;
  }): Promise<QuizSession[]> {
    const targetUserId = await resolveUserId(options?.userId);

    let query = supabase
      .from('quiz_sessions')
      .select(QUIZ_SESSION_COLUMNS)
      .eq('user_id', targetUserId)
      .order('started_at', { ascending: false });

    if (options?.examId) {
      query = query.eq('exam_id', options.examId);
    }

    const effectiveLimit = options?.limit && options.limit > 0 ? options.limit : 500;
    query = query.limit(effectiveLimit);

    const { data, error } = await query;

    if (error) {
      throw new Error(
        translateDbErrorToArabic(error.message, 'تعذّر تحميل سجل الجلسات حالياً.')
      );
    }

    return ((data ?? []) as Record<string, unknown>[]).map((row) => ({
      ...(row as unknown as QuizSession),
      score_pct: computeSessionScorePct(row),
    }));
  },

  /**
   * Computes per-skill performance and ranks skills descending by weakness score:
   * `weakness_weight = (wrong_rate * 0.7) + (slow_correct_rate * 0.3)` (PRD 3.3).
   */
  async getSkillPerformance(
    examId: UUID,
    userId?: UUID
  ): Promise<SkillPerformanceMetric[]> {
    const targetUserId = await resolveUserId(userId);

    const [
      { data: skillsData, error: skillsError },
      { data: attemptsData, error: attemptsError },
      { data: publishedQuestionsData },
    ] = await Promise.all([
      supabase
        .from('skills')
        .select(
          'id, exam_id, section_id, slug, title_ar, target_time_sec, video_url, is_video_ready, created_at'
        )
        .eq('exam_id', examId),
      supabase
        .from('question_attempts')
        .select(QUESTION_ATTEMPT_COLUMNS)
        .eq('user_id', targetUserId)
        .order('created_at', { ascending: false })
        .limit(1000),
      Promise.resolve({
        data: [] as Array<{
          id: UUID;
          lifecycle_status?: string | null;
          batch_label?: string | null;
        }>,
        error: null,
      }),
    ]);

    if (skillsError) {
      throw new Error(skillsError.message);
    }
    if (attemptsError) {
      throw new Error(attemptsError.message);
    }

    const skills = (skillsData ?? []) as Skill[];
    const skillIdSet = new Set(skills.map((s) => s.id));
    const publishedRows = (publishedQuestionsData ?? []) as Array<{
      id: UUID;
      lifecycle_status?: string | null;
      batch_label?: string | null;
    }>;
    const activeQuestionIdSet =
      publishedRows.length > 0
        ? new Set(
            publishedRows
              .filter((q) => {
                const st = String(q.lifecycle_status ?? '').toLowerCase();
                const bl = String(q.batch_label ?? '').toLowerCase();
                return (
                  (!st || st === 'active') &&
                  !st.startsWith('quarantined_') &&
                  !bl.startsWith('quarantined_')
                );
              })
              .map((q) => q.id)
          )
        : null;

    const attempts = ((attemptsData ?? []) as QuestionAttempt[]).filter(
      (a) =>
        skillIdSet.has(a.skill_id) &&
        (!activeQuestionIdSet || activeQuestionIdSet.has(a.question_id))
    );

    const grouped = new Map<UUID, QuestionAttempt[]>();
    for (const attempt of attempts) {
      const bucket = grouped.get(attempt.skill_id);
      if (bucket) {
        bucket.push(attempt);
      } else {
        grouped.set(attempt.skill_id, [attempt]);
      }
    }

    const metrics: SkillPerformanceMetric[] = skills.map((skill) => {
      const skillAttempts = grouped.get(skill.id) ?? [];
      const count = skillAttempts.length;

      if (count === 0) {
        return {
          skill_id: skill.id,
          section_id: skill.section_id,
          skill_slug: skill.slug,
          skill_title_ar: skill.title_ar,
          target_time_sec: skill.target_time_sec,
          attempts_count: 0,
          correct_count: 0,
          wrong_rate: 0,
          slow_correct_rate: 0,
          avg_time_sec: 0,
          weakness_weight: 0,
        };
      }

      const correctCount = skillAttempts.filter((a) => a.is_correct).length;
      const wrongCount = count - correctCount;
      const slowCorrectCount = skillAttempts.filter(
        (a) => a.speed_quadrant === 'slow_correct'
      ).length;
      const totalTime = skillAttempts.reduce((sum, a) => sum + a.time_spent_sec, 0);

      const wrongRate = wrongCount / count;
      const slowCorrectRate = slowCorrectCount / count;
      const weaknessWeight = wrongRate * 0.7 + slowCorrectRate * 0.3;

      return {
        skill_id: skill.id,
        section_id: skill.section_id,
        skill_slug: skill.slug,
        skill_title_ar: skill.title_ar,
        target_time_sec: skill.target_time_sec,
        attempts_count: count,
        correct_count: correctCount,
        wrong_rate: Number(wrongRate.toFixed(4)),
        slow_correct_rate: Number(slowCorrectRate.toFixed(4)),
        avg_time_sec: Number((totalTime / count).toFixed(1)),
        weakness_weight: Number(weaknessWeight.toFixed(4)),
      };
    });

    return metrics.sort((a, b) => {
      const aHasAttempts = a.attempts_count > 0;
      const bHasAttempts = b.attempts_count > 0;
      if (aHasAttempts !== bHasAttempts) {
        return aHasAttempts ? -1 : 1;
      }
      if (aHasAttempts && bHasAttempts) {
        const aMastery = a.correct_count / a.attempts_count;
        const bMastery = b.correct_count / b.attempts_count;
        if (aMastery !== bMastery) {
          return aMastery - bMastery; // Lowest mastery (e.g. 0%) first
        }
        if (b.weakness_weight !== a.weakness_weight) {
          return b.weakness_weight - a.weakness_weight;
        }
        return b.attempts_count - a.attempts_count;
      }
      return a.skill_title_ar.localeCompare(b.skill_title_ar, 'ar');
    });
  },

  /**
   * Computes comprehensive student analytics overview for the Dashboard.
   */
  async getStudentAnalyticsOverview(
    examId: UUID,
    userId?: UUID
  ): Promise<StudentAnalyticsOverview> {
    const targetUserId = await resolveUserId(userId);
    const nowIso = new Date().toISOString();

    const [
      { data: skillsData, error: skillsError },
      { data: attemptsData, error: attemptsError },
      { data: dueMistakesData, error: mistakesError },
    ] = await Promise.all([
      supabase
        .from('skills')
        .select(
          'id, exam_id, section_id, slug, title_ar, target_time_sec, video_url, is_video_ready, created_at'
        )
        .eq('exam_id', examId),
      supabase
        .from('question_attempts')
        .select(QUESTION_ATTEMPT_COLUMNS)
        .eq('user_id', targetUserId)
        .order('created_at', { ascending: false })
        .limit(1000),
      supabase
        .from('student_mistakes')
        .select('id, skill_id')
        .eq('user_id', targetUserId)
        .eq('is_mastered', false)
        .lte('next_review_at', nowIso)
        .limit(500),
    ]);

    if (skillsError) {
      throw new Error(skillsError.message);
    }
    if (attemptsError) {
      throw new Error(attemptsError.message);
    }
    if (mistakesError) {
      throw new Error(mistakesError.message);
    }

    const skills = (skillsData ?? []) as Skill[];
    const skillIdSet = new Set(skills.map((s) => s.id));
    const attempts = ((attemptsData ?? []) as QuestionAttempt[]).filter((a) =>
      skillIdSet.has(a.skill_id)
    );
    const examDueMistakesCount = ((dueMistakesData ?? []) as Array<{ id: UUID; skill_id: UUID }>).filter(
      (m) => skillIdSet.has(m.skill_id)
    ).length;

    const quadrantCounts: Record<SpeedQuadrant, number> = {
      fast_correct: 0,
      slow_correct: 0,
      rushed_wrong: 0,
      slow_wrong: 0,
    };

    let correctAttempts = 0;
    let totalTimeSec = 0;

    for (const attempt of attempts) {
      quadrantCounts[attempt.speed_quadrant] += 1;
      if (attempt.is_correct) {
        correctAttempts += 1;
      }
      totalTimeSec += attempt.time_spent_sec;
    }

    const totalAttempts = attempts.length;
    let accuracyPct = 0;
    let avgTimeSec = 0;
    let estimatedScore = 0;

    if (totalAttempts > 0) {
      const accuracyRate = correctAttempts / totalAttempts;
      const fastCorrectRate = quadrantCounts.fast_correct / totalAttempts;
      const slowCorrectRate = quadrantCounts.slow_correct / totalAttempts;
      accuracyPct = Number((accuracyRate * 100).toFixed(1));
      avgTimeSec = Number((totalTimeSec / totalAttempts).toFixed(1));
      // Exact Single Source of Truth formula without misleading 40-floor clamp
      const rawScore = accuracyRate * 96 + fastCorrectRate * 6 - slowCorrectRate * 7;
      estimatedScore = Math.min(99, Math.max(0, Math.round(rawScore)));
    }

    const skillMetrics = await this.getSkillPerformance(examId, targetUserId);

    return {
      total_attempts: totalAttempts,
      correct_attempts: correctAttempts,
      accuracy_pct: accuracyPct,
      avg_time_sec: avgTimeSec,
      estimated_score: estimatedScore,
      due_mistakes_count: examDueMistakesCount,
      quadrant_counts: quadrantCounts,
      skill_metrics: skillMetrics,
    };
  },

  /**
   * Fetches today's and yesterday's attempt counts for Target-Score GPS progress
   * and Auto-Recalculate Route detection.
   */
  async getRecentActivitySummary(userId?: UUID): Promise<{
    todayAttempts: number;
    yesterdayAttempts: number;
    hasPriorHistory: boolean;
  }> {
    try {
      const targetUserId = await resolveUserId(userId);
      const now = new Date();
      const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const startOfYesterday = new Date(startOfToday.getTime() - 24 * 60 * 60 * 1000);

      const [{ data: recentRows }, { count: priorCount }] = await Promise.all([
        supabase
          .from('question_attempts')
          .select('created_at')
          .eq('user_id', targetUserId)
          .gte('created_at', startOfYesterday.toISOString()),
        supabase
          .from('question_attempts')
          .select('id', { count: 'exact', head: true })
          .eq('user_id', targetUserId)
          .lt('created_at', startOfToday.toISOString()),
      ]);

      let todayAttempts = 0;
      let yesterdayAttempts = 0;
      const todayMs = startOfToday.getTime();

      for (const row of recentRows ?? []) {
        const ts = new Date(String(row.created_at)).getTime();
        if (ts >= todayMs) {
          todayAttempts += 1;
        } else {
          yesterdayAttempts += 1;
        }
      }

      return {
        todayAttempts,
        yesterdayAttempts,
        hasPriorHistory: (priorCount ?? 0) > 0,
      };
    } catch {
      return { todayAttempts: 0, yesterdayAttempts: 0, hasPriorHistory: false };
    }
  },

  /**
   * Computes consecutive login/activity streak days for the rank progression badge.
   */
  async getConsecutiveLoginStreak(userId?: UUID): Promise<number> {
    try {
      const targetUserId = await resolveUserId(userId);
      const dayKeys = new Set<string>();
      const now = new Date();
      const toLocalDayKey = (d: Date) =>
        `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

      dayKeys.add(toLocalDayKey(now));

      const storageKey = `safwa_login_days_${targetUserId}`;
      try {
        const raw = localStorage.getItem(storageKey);
        if (raw) {
          const parsed = JSON.parse(raw) as unknown;
          if (Array.isArray(parsed)) {
            for (const item of parsed) {
              if (typeof item === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item)) {
                dayKeys.add(item);
              }
            }
          }
        }
      } catch {
        // Ignore storage errors
      }

      try {
        const lookbackStart = new Date(now.getTime() - 45 * 24 * 60 * 60 * 1000);
        const { data } = await supabase
          .from('question_attempts')
          .select('created_at')
          .eq('user_id', targetUserId)
          .gte('created_at', lookbackStart.toISOString())
          .limit(1000);

        for (const row of data ?? []) {
          const ts = new Date(String(row.created_at ?? ''));
          if (!Number.isNaN(ts.getTime())) {
            dayKeys.add(toLocalDayKey(ts));
          }
        }
      } catch {
        // Keep local login day history if attempts query fails
      }

      try {
        const recentSorted = Array.from(dayKeys).sort().slice(-60);
        localStorage.setItem(storageKey, JSON.stringify(recentSorted));
      } catch {
        // Ignore storage errors
      }

      let streak = 0;
      for (let offset = 0; offset < 90; offset += 1) {
        const probe = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset);
        if (dayKeys.has(toLocalDayKey(probe))) {
          streak += 1;
        } else {
          break;
        }
      }
      return streak;
    } catch {
      return 0;
    }
  },

  /**
   * Reads saved Target-Score GPS settings from `student_exam_goals` (returns null safely if not migrated yet).
   */
  async getExamGoal(
    examId: UUID,
    userId?: UUID
  ): Promise<{ targetScore: number; examDate: string | null; dailyMinutes: number } | null> {
    try {
      const targetUserId = await resolveUserId(userId);
      const { data, error } = await supabase
        .from('student_exam_goals')
        .select('target_score, exam_date, daily_minutes')
        .eq('user_id', targetUserId)
        .eq('exam_id', examId)
        .maybeSingle();

      if (error || !data) return null;
      return {
        targetScore: Number(data.target_score ?? 90),
        examDate: data.exam_date ? String(data.exam_date) : null,
        dailyMinutes: Number(data.daily_minutes ?? 30),
      };
    } catch {
      return null;
    }
  },

  /**
   * Upserts Target-Score GPS settings into `student_exam_goals` safely (localStorage fallback always active).
   */
  async upsertExamGoal(
    input: {
      examId: UUID;
      targetScore: number;
      examDate: string | null;
      dailyMinutes: number;
    },
    userId?: UUID
  ): Promise<void> {
    try {
      const targetUserId = await resolveUserId(userId);
      await supabase.from('student_exam_goals').upsert(
        {
          user_id: targetUserId,
          exam_id: input.examId,
          target_score: input.targetScore,
          exam_date: input.examDate,
          daily_minutes: input.dailyMinutes,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id,exam_id' }
      );
    } catch {
      // Safe no-op: localStorage dual-persistence ensures zero UI errors
    }
  },
};
