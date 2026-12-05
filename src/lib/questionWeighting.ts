import type { PublicQuestion } from '../types/domain';

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Selects up to `targetCount` unique questions weighted by difficulty:
 * - 25% Easy (difficulty_level === 1)
 * - 50% Medium (difficulty_level === 2)
 * - 25% Hard (difficulty_level >= 3)
 *
 * Gracefully fills remaining slots from whatever difficulties are available
 * so it never hangs or errors when the question bank has fewer items than requested.
 */
export function selectWeightedDifficultyQuestions(
  pool: PublicQuestion[],
  targetCount: number
): PublicQuestion[] {
  if (pool.length === 0 || targetCount <= 0) {
    return [];
  }

  // Deduplicate defensively by question id
  const uniqueMap = new Map<string, PublicQuestion>();
  for (const q of pool) {
    if (!uniqueMap.has(q.id)) {
      uniqueMap.set(q.id, q);
    }
  }
  const uniquePool = Array.from(uniqueMap.values());

  if (uniquePool.length <= targetCount) {
    return shuffleArray(uniquePool);
  }

  const easy = shuffleArray(uniquePool.filter((q) => q.difficulty_level <= 1));
  const medium = shuffleArray(uniquePool.filter((q) => q.difficulty_level === 2));
  const hard = shuffleArray(uniquePool.filter((q) => q.difficulty_level >= 3));

  const easyQuota = Math.round(targetCount * 0.25);
  const hardQuota = Math.round(targetCount * 0.25);
  const mediumQuota = Math.max(0, targetCount - easyQuota - hardQuota);

  const selected: PublicQuestion[] = [
    ...easy.slice(0, easyQuota),
    ...medium.slice(0, mediumQuota),
    ...hard.slice(0, hardQuota),
  ];

  const selectedIds = new Set(selected.map((q) => q.id));

  // Backfill any shortfall smoothly from remaining unused questions
  if (selected.length < targetCount) {
    const leftovers = shuffleArray([
      ...medium.slice(mediumQuota),
      ...easy.slice(easyQuota),
      ...hard.slice(hardQuota),
    ]);
    for (const q of leftovers) {
      if (!selectedIds.has(q.id)) {
        selected.push(q);
        selectedIds.add(q.id);
        if (selected.length >= targetCount) break;
      }
    }
  }

  return shuffleArray(selected);
}
