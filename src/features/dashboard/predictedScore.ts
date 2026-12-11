import type { StudentAnalyticsOverview } from '../../types/domain';

export const MIN_ATTEMPTS_FOR_ESTIMATE = 10;
export const PRELIMINARY_OVERALL_THRESHOLD = 30;
export const PRELIMINARY_SKILL_THRESHOLD = 5;
export const PRELIMINARY_BADGE_LABEL_AR = 'تقدير مبدئي — يحتاج مزيداً من التدريب لدقة أعلى';
export const INSUFFICIENT_DATA_LABEL_AR = 'بيانات غير كافية';

export interface PredictedScoreSummary {
  hasData: boolean;
  predictedScore: number;
  accuracyPct: number;
  speedIndexPct: number;
  totalAttempts: number;
  isPreliminary: boolean;
  potentialGainPoints: number;
  weakestTwoNames: string[];
  mentorInsight: string;
}

/**
 * Single Source of Truth formula for Estimated / Predicted Score (0–99, or 0 when no attempts).
 * Reflects actual student performance without an artificial 40-point floor.
 */
export function computeUnifiedEstimatedScore(params: {
  totalAttempts: number;
  correctAttempts: number;
  fastCorrectCount: number;
  slowCorrectCount: number;
}): number {
  const { totalAttempts, correctAttempts, fastCorrectCount, slowCorrectCount } = params;
  if (totalAttempts <= 0) {
    return 0;
  }
  const accuracyRate = correctAttempts / totalAttempts;
  const fastCorrectRate = fastCorrectCount / totalAttempts;
  const slowCorrectRate = slowCorrectCount / totalAttempts;
  const rawScore = accuracyRate * 96 + fastCorrectRate * 6 - slowCorrectRate * 7;
  return Math.min(99, Math.max(0, Math.round(rawScore)));
}

/**
 * Computes a clean, reliable Predicted Score (0–99) for the active exam
 * factoring in:
 * 1. Overall accuracy
 * 2. Speed vs. target_time_sec (`fast_correct` boost & `slow_correct` penalty)
 * 3. Skill weakness distribution (estimating realistic points gainable by mastering weakest 2 skills)
 * Returns `hasData: false` when fewer than `MIN_ATTEMPTS_FOR_ESTIMATE` attempts exist.
 */
export function computePredictedScoreSummary(
  overview: StudentAnalyticsOverview | undefined
): PredictedScoreSummary {
  const total = overview?.total_attempts ?? 0;
  if (!overview || total < MIN_ATTEMPTS_FOR_ESTIMATE) {
    const remaining = Math.max(1, MIN_ATTEMPTS_FOR_ESTIMATE - total);
    return {
      hasData: false,
      predictedScore: 0,
      accuracyPct: overview?.accuracy_pct ?? 0,
      speedIndexPct: 0,
      totalAttempts: total,
      isPreliminary: total > 0,
      potentialGainPoints: 0,
      weakestTwoNames: [],
      mentorInsight:
        total > 0
          ? `${INSUFFICIENT_DATA_LABEL_AR} — أجبت عن ${total} من ${MIN_ATTEMPTS_FOR_ESTIMATE} أسئلة. أجب عن ${remaining} أسئلة إضافية لحساب تقدير التدريب بدقة.`
          : `${INSUFFICIENT_DATA_LABEL_AR} — ابدأ بالسبرنت أو الاختبار التشخيصي (10 أسئلة على الأقل) لحساب تقديرك التدريبي بناءً على أدائك الفعلي.`,
    };
  }

  const predictedScore = computeUnifiedEstimatedScore({
    totalAttempts: total,
    correctAttempts: overview.correct_attempts,
    fastCorrectCount: overview.quadrant_counts.fast_correct,
    slowCorrectCount: overview.quadrant_counts.slow_correct,
  });

  const speedIndexPct =
    overview.correct_attempts > 0
      ? Math.round((overview.quadrant_counts.fast_correct / overview.correct_attempts) * 100)
      : 0;

  const attemptedSkills = overview.skill_metrics.filter((s) => s.attempts_count > 0);
  const weakestTwo = attemptedSkills.slice(0, 2);
  const weakestTwoNames = weakestTwo.map((s) => s.skill_title_ar);

  // Estimate gainable points if the student raises their weakest 2 skills to ~85% mastery
  const avgWeakness =
    weakestTwo.length > 0
      ? weakestTwo.reduce((sum, s) => sum + s.weakness_weight, 0) / weakestTwo.length
      : 0;

  const rawGain = Math.round(avgWeakness * 18);
  const maxHeadroom = Math.max(0, 99 - predictedScore);
  const potentialGainPoints = Math.min(maxHeadroom, Math.max(weakestTwo.length > 0 ? 3 : 0, rawGain));

  const mentorInsight =
    weakestTwoNames.length >= 2 && potentialGainPoints > 0
      ? `إتقانك لمهارتي «${weakestTwoNames[0]}» و«${weakestTwoNames[1]}» يرفع تقديرك التدريبي بحوالي +${potentialGainPoints} درجة بإذن الله.`
      : weakestTwoNames.length === 1 && potentialGainPoints > 0
        ? `تركيزك على مهارة «${weakestTwoNames[0]}» يمنحك دفعة تقديرية تصل إلى +${potentialGainPoints} درجة.`
        : 'مستواك متوازن ومبشّر جداً! حافظ على وتيرة السبرنت اليومي لتثبيت سرعتك ودقتك.';

  return {
    hasData: true,
    predictedScore,
    accuracyPct: overview.accuracy_pct,
    speedIndexPct,
    totalAttempts: total,
    isPreliminary: total > 0 && total < PRELIMINARY_OVERALL_THRESHOLD,
    potentialGainPoints,
    weakestTwoNames,
    mentorInsight,
  };
}
