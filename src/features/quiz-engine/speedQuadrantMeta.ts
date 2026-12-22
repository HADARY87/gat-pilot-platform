import type { OptionKey, SpeedQuadrant } from '../../types/domain';
import type { BadgeVariant } from '../../components/ui';

export const OPTION_LABELS: Record<OptionKey, string> = {
  A: 'A',
  B: 'B',
  C: 'C',
  D: 'D',
};

/** Alias retained for backward compatibility across feature modules */
export const ARABIC_OPTION_NAMES: Record<OptionKey, string> = OPTION_LABELS;

export interface QuadrantMeta {
  key: SpeedQuadrant;
  titleAr: string;
  shortDescAr: string;
  badgeVariant: BadgeVariant;
  cardBorderClass: string;
  cardBgClass: string;
}

export const SPEED_QUADRANT_META: Record<SpeedQuadrant, QuadrantMeta> = {
  fast_correct: {
    key: 'fast_correct',
    titleAr: 'إتقان سريع',
    shortDescAr: 'إجابة صحيحة ضمن الزمن المعياري — مهارة متقنة.',
    badgeVariant: 'success',
    cardBorderClass: 'border-emerald-200',
    cardBgClass: 'bg-emerald-50/70',
  },
  slow_correct: {
    key: 'slow_correct',
    titleAr: 'بطء في الحل',
    shortDescAr: 'إجابة صحيحة لكنها تجاوزت الزمن المعياري — تحتاج لتدريب تسريع.',
    badgeVariant: 'warning',
    cardBorderClass: 'border-amber-200',
    cardBgClass: 'bg-amber-50/70',
  },
  rushed_wrong: {
    key: 'rushed_wrong',
    titleAr: 'تسرّع خاطئ',
    shortDescAr: 'خطأ بزمن سريع جداً — تمهّل في قراءة المعطيات وتجنّب التخمين.',
    badgeVariant: 'warning',
    cardBorderClass: 'border-orange-200',
    cardBgClass: 'bg-orange-50/70',
  },
  slow_wrong: {
    key: 'slow_wrong',
    titleAr: 'تعثّر وبطء',
    shortDescAr: 'فجوة مفاهيمية ذات أولوية قصوى — أُضيف السؤال تلقائياً لدفتر أخطائك.',
    badgeVariant: 'danger',
    cardBorderClass: 'border-rose-200',
    cardBgClass: 'bg-rose-50/70',
  },
};

export const ORDERED_QUADRANTS: SpeedQuadrant[] = [
  'fast_correct',
  'slow_correct',
  'rushed_wrong',
  'slow_wrong',
];

/**
 * Matches the DB rushing threshold (`target_time_sec * 0.5`) while guaranteeing
 * that `rushed_wrong` is NEVER assigned when `elapsedSec <= 0`.
 */
export function resolveRushedThresholdSec(targetTimeSec: number): number {
  const safeTarget = Number.isFinite(targetTimeSec) && targetTimeSec > 0 ? targetTimeSec : 60;
  return safeTarget * 0.5;
}

export function normalizeSpeedQuadrant(params: {
  isCorrect: boolean;
  elapsedSec: number;
  targetTimeSec: number;
  serverQuadrant?: SpeedQuadrant | null;
}): SpeedQuadrant {
  const safeElapsed = Number.isFinite(params.elapsedSec) ? Math.max(0, Math.round(params.elapsedSec)) : 0;
  const safeTarget =
    Number.isFinite(params.targetTimeSec) && params.targetTimeSec > 0 ? params.targetTimeSec : 60;

  if (params.isCorrect) {
    if (safeElapsed > 0) {
      return safeElapsed <= safeTarget ? 'fast_correct' : 'slow_correct';
    }
    return params.serverQuadrant === 'slow_correct' ? 'slow_correct' : 'fast_correct';
  }

  // Only classify as `rushed_wrong` when elapsedSec is strictly positive and below threshold
  const threshold = resolveRushedThresholdSec(safeTarget);
  if (safeElapsed > 0 && safeElapsed < threshold) {
    return 'rushed_wrong';
  }
  return 'slow_wrong';
}
