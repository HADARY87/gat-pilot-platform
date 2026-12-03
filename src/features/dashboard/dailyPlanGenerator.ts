// ============================================================================
// Auto Daily Practice Plan Generator (PRD 3.3)
// Weighted distribution: 40% due SRS mistakes, 45% weakest 2 skills, 15% mixed
// ============================================================================

import type { SkillPerformanceMetric, UUID } from '../../types/domain';

export type PlanUrgencyLevel = 'relaxed' | 'focused' | 'intensive';

export interface DailyPracticePlan {
  totalQuestions: number;
  daysRemaining: number | null;
  urgencyLevel: PlanUrgencyLevel;
  dueMistakesAvailable: number;
  buckets: {
    dueMistakes: {
      targetPct: 40;
      count: number;
    };
    weakestSkills: {
      targetPct: 45;
      count: number;
      skills: SkillPerformanceMetric[];
    };
    mixedReview: {
      targetPct: 15;
      count: number;
    };
  };
  recommendedSkillIds: UUID[];
  estimatedDurationMin: number;
}

export function calculateDaysRemaining(targetExamDate: string | null | undefined): number | null {
  if (!targetExamDate) {
    return null;
  }

  const target = new Date(`${targetExamDate}T00:00:00`);
  if (Number.isNaN(target.getTime())) {
    return null;
  }

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffMs = target.getTime() - todayStart.getTime();
  return Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
}

export function resolveUrgencyLevel(daysRemaining: number | null): PlanUrgencyLevel {
  if (daysRemaining === null) {
    return 'focused';
  }
  if (daysRemaining <= 14) {
    return 'intensive';
  }
  if (daysRemaining <= 45) {
    return 'focused';
  }
  return 'relaxed';
}

export interface GenerateDailyPlanInput {
  targetExamDate: string | null;
  dueMistakesCount: number;
  skillMetrics: SkillPerformanceMetric[];
  defaultDailyQuestions?: number;
}

/**
 * Generates a daily focused practice plan (default 15 questions/day):
 * - 40% from due items in Smart Mistake Notebook (`next_review_at <= NOW()`)
 * - 45% from the student's weakest 2 skills (ranked by `weakness_weight`)
 * - 15% mixed retention review
 *
 * Unused due-mistake slots (when student has fewer due mistakes than 40%) are
 * automatically reallocated to weakest skills & mixed review so the daily set
 * always stays full and productive.
 */
export function generateDailyPracticePlan({
  targetExamDate,
  dueMistakesCount,
  skillMetrics,
  defaultDailyQuestions = 15,
}: GenerateDailyPlanInput): DailyPracticePlan {
  const daysRemaining = calculateDaysRemaining(targetExamDate);
  const urgencyLevel = resolveUrgencyLevel(daysRemaining);
  const totalQuestions = Math.max(5, defaultDailyQuestions);

  // Base PRD ratios: 40% / 45% / 15%
  const idealDueMistakes = Math.round(totalQuestions * 0.4);
  const baseMixedReview = Math.max(1, Math.round(totalQuestions * 0.15));

  const actualDueMistakes = Math.min(Math.max(0, dueMistakesCount), idealDueMistakes);
  const weakestSkillsCount = Math.max(0, totalQuestions - actualDueMistakes - baseMixedReview);
  const mixedReviewCount = Math.max(0, totalQuestions - actualDueMistakes - weakestSkillsCount);

  // Rank skills descending by weakness_weight (already sorted by analyticsService, re-sorted defensively)
  const sortedSkills = [...skillMetrics].sort((a, b) => {
    if (b.weakness_weight !== a.weakness_weight) {
      return b.weakness_weight - a.weakness_weight;
    }
    return b.attempts_count - a.attempts_count;
  });

  // Prefer skills with recorded attempts first; fallback to available exam skills if brand new
  const attemptedWeakSkills = sortedSkills.filter((s) => s.attempts_count > 0).slice(0, 2);
  const weakestTwoSkills =
    attemptedWeakSkills.length > 0 ? attemptedWeakSkills : sortedSkills.slice(0, 2);

  // Estimate duration in minutes using skill benchmarks (avg ~50s per question)
  const avgBenchmarkSec =
    weakestTwoSkills.length > 0
      ? weakestTwoSkills.reduce((sum, s) => sum + s.target_time_sec, 0) / weakestTwoSkills.length
      : 50;
  const estimatedDurationMin = Math.max(5, Math.ceil((totalQuestions * avgBenchmarkSec) / 60));

  return {
    totalQuestions,
    daysRemaining,
    urgencyLevel,
    dueMistakesAvailable: Math.max(0, dueMistakesCount),
    buckets: {
      dueMistakes: {
        targetPct: 40,
        count: actualDueMistakes,
      },
      weakestSkills: {
        targetPct: 45,
        count: weakestSkillsCount,
        skills: weakestTwoSkills,
      },
      mixedReview: {
        targetPct: 15,
        count: mixedReviewCount,
      },
    },
    recommendedSkillIds: weakestTwoSkills.map((s) => s.skill_id),
    estimatedDurationMin,
  };
}
