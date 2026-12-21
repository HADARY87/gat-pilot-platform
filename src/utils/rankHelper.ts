export type RankTier =
  | 'salik'
  | 'muqdim'
  | 'thabit'
  | 'sai'
  | 'rasi'
  | 'mutamakkin'
  | 'safwa';

export interface RankInfo {
  tier: RankTier;
  titleAr: string;
  minDays: number;
}

/**
 * Maps consecutive login streak days strictly to an Arabic progression rank,
 * completely independent of academic scores or progress percentages.
 */
export function getRankFromStreak(streakDays: number | null | undefined): RankInfo {
  const days =
    typeof streakDays === 'number' && Number.isFinite(streakDays) && streakDays > 0
      ? Math.floor(streakDays)
      : 0;

  if (days >= 30) {
    return { tier: 'safwa', titleAr: 'رتبة: صفوة', minDays: 30 };
  }
  if (days >= 21) {
    return { tier: 'mutamakkin', titleAr: 'رتبة: متمكن', minDays: 21 };
  }
  if (days >= 14) {
    return { tier: 'rasi', titleAr: 'رتبة: راسي', minDays: 14 };
  }
  if (days >= 7) {
    return { tier: 'sai', titleAr: 'رتبة: ساعي', minDays: 7 };
  }
  if (days >= 3) {
    return { tier: 'thabit', titleAr: 'رتبة: ثابت', minDays: 3 };
  }
  if (days >= 1) {
    return { tier: 'muqdim', titleAr: 'رتبة: مُقدم', minDays: 1 };
  }
  return { tier: 'salik', titleAr: 'رتبة: سالك', minDays: 0 };
}
