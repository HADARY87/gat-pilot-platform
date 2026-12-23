import type { PublicQuestion, Section } from '../types/domain';

export const STEP_SECTION_WEIGHTS: Record<string, number> = {
  'step-reading': 0.4,
  'step-grammar': 0.3,
  'step-listening': 0.2,
  'step-compositional': 0.1,
};

export function normalizeQuestionStem(stem: string | null | undefined): string {
  return String(stem ?? '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

export function isPublishedActiveQuestion(q: {
  is_published?: boolean | null;
  lifecycle_status?: string | null;
  batch_label?: string | null;
}): boolean {
  if (q.is_published === false) {
    return false;
  }
  const status = String(q.lifecycle_status ?? '').trim().toLowerCase();
  if (status && status !== 'active') {
    return false;
  }
  if (status.startsWith('quarantined_')) {
    return false;
  }
  const batch = String(q.batch_label ?? '').trim().toLowerCase();
  if (batch.startsWith('quarantined_')) {
    return false;
  }
  return true;
}

/**
 * Deduplicates questions by both `id` and normalized `stem_ar`
 * (`trim().replace(/\s+/g, ' ').toLowerCase()`), preserving order.
 */
export function deduplicateQuestionsByStem<
  T extends { id?: string; stem_ar?: string | null },
>(questions: T[], maxLimit?: number): T[] {
  const seenIds = new Set<string>();
  const seenStems = new Set<string>();
  const result: T[] = [];

  for (const q of questions) {
    if (q.id && seenIds.has(q.id)) {
      continue;
    }
    const normStem = normalizeQuestionStem(q.stem_ar);
    if (normStem && seenStems.has(normStem)) {
      continue;
    }
    if (q.id) {
      seenIds.add(q.id);
    }
    if (normStem) {
      seenStems.add(normStem);
    }
    result.push(q);
    if (typeof maxLimit === 'number' && maxLimit > 0 && result.length >= maxLimit) {
      break;
    }
  }

  return result;
}

let shuffleFallbackState = 0;

function secureRandomIndex(maxExclusive: number): number {
  if (maxExclusive <= 1) return 0;
  const cryptoApi = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;
  if (cryptoApi && typeof cryptoApi.getRandomValues === 'function') {
    const buf = new Uint32Array(1);
    const limit = Math.floor(0x100000000 / maxExclusive) * maxExclusive;
    let value: number;
    do {
      cryptoApi.getRandomValues(buf);
      value = buf[0];
    } while (value >= limit);
    return value % maxExclusive;
  }

  if (shuffleFallbackState === 0) {
    const perf = typeof performance !== 'undefined' ? Math.floor(performance.now() * 1000) : 0;
    shuffleFallbackState = (Date.now() ^ perf ^ 0x9e3779b9) >>> 0 || 1;
  }
  shuffleFallbackState = (Math.imul(shuffleFallbackState, 1664525) + 1013904223) >>> 0;
  return shuffleFallbackState % maxExclusive;
}

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = secureRandomIndex(i + 1);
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

  // Filter published+active and deduplicate by both question id and normalized stem_ar
  const uniquePool = deduplicateQuestionsByStem(
    pool.filter((q) => isPublishedActiveQuestion(q as PublicQuestion & { is_published?: boolean }))
  );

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

/**
 * Classifies a Listening question's difficulty using `target_time_sec` (<=45 easy, 46-60 medium, >60 hard)
 * with fallback to `difficulty_level` (1 easy, 2 medium, >=3 hard).
 */
function resolveListeningDifficultyTier(q: PublicQuestion): 'easy' | 'medium' | 'hard' {
  const sec = Number(q.target_time_sec);
  if (Number.isFinite(sec) && sec > 0) {
    if (sec <= 45) return 'easy';
    if (sec <= 60) return 'medium';
    return 'hard';
  }
  if (q.difficulty_level <= 1) return 'easy';
  if (q.difficulty_level === 2) return 'medium';
  return 'hard';
}

/**
 * Selects a randomized, mixed-difficulty set of STEP Listening questions (never ascending easy -> hard).
 * Mixes Easy (target_time_sec <= 45), Medium (46–60), and Hard (> 60) and shuffles the final order.
 */
export function selectBalancedListeningQuestions(
  pool: PublicQuestion[],
  targetCount: number
): PublicQuestion[] {
  const activePool = pool.filter((q) =>
    isPublishedActiveQuestion(q as PublicQuestion & { is_published?: boolean })
  );
  if (activePool.length === 0 || targetCount <= 0) {
    return [];
  }

  const uniquePool = deduplicateQuestionsByStem(activePool);

  if (uniquePool.length <= targetCount) {
    return shuffleArray(uniquePool);
  }

  const easy = shuffleArray(uniquePool.filter((q) => resolveListeningDifficultyTier(q) === 'easy'));
  const medium = shuffleArray(
    uniquePool.filter((q) => resolveListeningDifficultyTier(q) === 'medium')
  );
  const hard = shuffleArray(uniquePool.filter((q) => resolveListeningDifficultyTier(q) === 'hard'));

  const easyQuota = Math.round(targetCount * 0.3);
  const hardQuota = Math.round(targetCount * 0.3);
  const mediumQuota = Math.max(0, targetCount - easyQuota - hardQuota);

  const selected: PublicQuestion[] = [
    ...easy.slice(0, easyQuota),
    ...medium.slice(0, mediumQuota),
    ...hard.slice(0, hardQuota),
  ];

  const selectedIds = new Set(selected.map((q) => q.id));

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

/**
 * Selects up to `targetCount` active STEP questions strictly respecting official STEP weights:
 * - 40% Reading Comprehension (`step-reading`)
 * - 30% Grammar & Structure (`step-grammar`)
 * - 20% Listening Comprehension (`step-listening`)
 * - 10% Compositional Analysis (`step-compositional`)
 *
 * Excludes retired questions (`lifecycle_status === 'retired'`), applies 25/50/25 difficulty
 * weighting inside each section, and backfills smoothly if any section has fewer questions.
 */
export function selectProportionalStepQuestions(
  pool: PublicQuestion[],
  sections: Section[],
  targetCount: number
): PublicQuestion[] {
  const activePool = deduplicateQuestionsByStem(
    pool.filter((q) => isPublishedActiveQuestion(q as PublicQuestion & { is_published?: boolean }))
  );
  if (activePool.length === 0 || targetCount <= 0) {
    return [];
  }

  const sectionSlugById = new Map<string, string>();
  const sectionWeightById = new Map<string, number>();
  for (const sec of sections) {
    const slug = sec.slug.toLowerCase();
    sectionSlugById.set(sec.id, slug);
    const weight =
      typeof sec.weight === 'number' && sec.weight > 0
        ? sec.weight
        : STEP_SECTION_WEIGHTS[slug] ?? 0;
    if (weight > 0) {
      sectionWeightById.set(sec.id, weight);
    }
  }

  if (sectionWeightById.size === 0) {
    return selectWeightedDifficultyQuestions(activePool, targetCount);
  }

  const selected: PublicQuestion[] = [];
  const selectedIds = new Set<string>();
  const selectedStems = new Set<string>();

  for (const [sectionId, weight] of sectionWeightById.entries()) {
    const quota = Math.max(1, Math.round(targetCount * weight));
    const bucket = activePool.filter((q) => q.section_id === sectionId);
    const isListeningBucket = (sectionSlugById.get(sectionId) ?? '').includes('listen');
    const picked = isListeningBucket
      ? selectBalancedListeningQuestions(bucket, quota)
      : selectWeightedDifficultyQuestions(bucket, quota);
    for (const q of picked) {
      const normStem = normalizeQuestionStem(q.stem_ar);
      if (
        !selectedIds.has(q.id) &&
        (!normStem || !selectedStems.has(normStem)) &&
        selected.length < targetCount
      ) {
        selected.push(q);
        selectedIds.add(q.id);
        if (normStem) selectedStems.add(normStem);
      }
    }
  }

  if (selected.length < targetCount) {
    const remaining = activePool.filter((q) => {
      const normStem = normalizeQuestionStem(q.stem_ar);
      return !selectedIds.has(q.id) && (!normStem || !selectedStems.has(normStem));
    });
    const filler = selectWeightedDifficultyQuestions(remaining, targetCount - selected.length);
    selected.push(...filler);
  }

  return selected.slice(0, targetCount);
}

/**
 * Selects up to `targetCount` active GAT questions balanced 50% Quantitative / 50% Verbal
 * across the official exam sections, with 25%/50%/25% difficulty weighting inside each section.
 */
export function selectProportionalGatQuestions(
  pool: PublicQuestion[],
  sections: Section[],
  targetCount: number
): PublicQuestion[] {
  const activePool = deduplicateQuestionsByStem(
    pool.filter((q) => isPublishedActiveQuestion(q as PublicQuestion & { is_published?: boolean }))
  );
  if (activePool.length === 0 || targetCount <= 0) {
    return [];
  }

  const quantSectionIds = new Set<string>();
  const verbalSectionIds = new Set<string>();

  for (const sec of sections) {
    const slug = `${sec.slug ?? ''} ${sec.title_ar ?? ''}`.toLowerCase();
    if (slug.includes('quant') || slug.includes('كمي')) {
      quantSectionIds.add(sec.id);
    } else if (slug.includes('verbal') || slug.includes('لفظي')) {
      verbalSectionIds.add(sec.id);
    }
  }

  if (quantSectionIds.size === 0 || verbalSectionIds.size === 0) {
    return selectWeightedDifficultyQuestions(activePool, targetCount);
  }

  const quantQuota = Math.ceil(targetCount / 2);
  const verbalQuota = targetCount - quantQuota;

  const quantPool = activePool.filter((q) => quantSectionIds.has(q.section_id));
  const verbalPool = activePool.filter((q) => verbalSectionIds.has(q.section_id));

  // Prioritize official/core questions over marginal/experimental batch labels without deleting DB rows
  const isMarginal = (q: PublicQuestion) =>
    /marginal|experimental|trial|غير رسمي|هامشي/i.test(String(q.batch_label ?? ''));
  const coreQuant = quantPool.filter((q) => !isMarginal(q));
  const coreVerbal = verbalPool.filter((q) => !isMarginal(q));

  const quantPicked = selectWeightedDifficultyQuestions(
    coreQuant.length >= quantQuota ? coreQuant : quantPool,
    quantQuota
  );
  const verbalPicked = selectWeightedDifficultyQuestions(
    coreVerbal.length >= verbalQuota ? coreVerbal : verbalPool,
    verbalQuota
  );

  // Interleave into 5 balanced sections (~24 questions each for 120-question official GAT)
  const combined: PublicQuestion[] = [];
  const sectionCount = 5;
  const qPerSec = Math.ceil(quantPicked.length / sectionCount);
  const vPerSec = Math.ceil(verbalPicked.length / sectionCount);

  for (let secIdx = 0; secIdx < sectionCount; secIdx += 1) {
    combined.push(
      ...quantPicked.slice(secIdx * qPerSec, (secIdx + 1) * qPerSec),
      ...verbalPicked.slice(secIdx * vPerSec, (secIdx + 1) * vPerSec)
    );
  }

  const deduped = deduplicateQuestionsByStem(combined, targetCount);
  if (deduped.length < targetCount) {
    const usedIds = new Set(deduped.map((q) => q.id));
    const leftovers = selectWeightedDifficultyQuestions(
      activePool.filter((q) => !usedIds.has(q.id)),
      targetCount - deduped.length
    );
    return deduplicateQuestionsByStem([...deduped, ...leftovers], targetCount);
  }
  return deduped;
}
