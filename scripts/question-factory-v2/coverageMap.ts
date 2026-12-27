import type { CoverageReport, CoverageTarget, QuestionCard, SkillCoverageRow } from './types';

export function buildCoverageReport(
  cards: ReadonlyArray<QuestionCard>,
  targets: ReadonlyArray<CoverageTarget>
): CoverageReport {
  const counts = new Map<string, number>();
  for (const card of cards) {
    counts.set(card.skillSlug, (counts.get(card.skillSlug) ?? 0) + 1);
  }

  const rows: SkillCoverageRow[] = targets.map((target) => {
    const actualCount = counts.get(target.skillSlug) ?? 0;
    const gap = Math.max(0, target.targetCount - actualCount);
    const coveragePct =
      target.targetCount > 0 ? Math.min(100, Math.round((actualCount / target.targetCount) * 100)) : 100;
    return {
      skillSlug: target.skillSlug,
      actualCount,
      targetCount: target.targetCount,
      targetWeight: target.targetWeight,
      gap,
      coveragePct,
    };
  });

  const totalGap = rows.reduce((sum, row) => sum + row.gap, 0);
  const uncoveredSkills = rows.filter((row) => row.actualCount === 0).map((row) => row.skillSlug);

  return {
    totalCards: cards.length,
    rows,
    totalGap,
    uncoveredSkills,
  };
}
