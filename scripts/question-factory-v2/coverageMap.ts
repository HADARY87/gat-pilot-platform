import type { CoverageReport, CoverageTarget, QuestionCard, SkillCoverageRow } from './types';

export function buildCoverageReport(
  cards: ReadonlyArray<QuestionCard>,
  targets: ReadonlyArray<CoverageTarget>
): CoverageReport {
  const counts = new Map<string, number>();
  const figureCounts = new Map<string, number>();

  for (const card of cards) {
    counts.set(card.skillSlug, (counts.get(card.skillSlug) ?? 0) + 1);
    if (card.figureSpec || card.diagramSvg) {
      figureCounts.set(card.skillSlug, (figureCounts.get(card.skillSlug) ?? 0) + 1);
    }
  }

  const rows: SkillCoverageRow[] = targets.map((target) => {
    const actualCount = counts.get(target.skillSlug) ?? 0;
    const figureCount = figureCounts.get(target.skillSlug) ?? 0;
    const gap = Math.max(0, target.targetCount - actualCount);
    const coveragePct =
      target.targetCount > 0 ? Math.min(100, Math.round((actualCount / target.targetCount) * 100)) : 100;

    const targetFigureShare = target.targetFigureShare ?? 0;
    const actualFigureShare = actualCount > 0 ? Number((figureCount / actualCount).toFixed(2)) : 0;
    const requiredFigures = Math.ceil(target.targetCount * targetFigureShare);
    const figureGap = Math.max(0, requiredFigures - figureCount);

    return {
      skillSlug: target.skillSlug,
      actualCount,
      targetCount: target.targetCount,
      targetWeight: target.targetWeight,
      gap,
      coveragePct,
      figureCount,
      actualFigureShare,
      targetFigureShare,
      figureGap,
    };
  });

  const totalGap = rows.reduce((sum, row) => sum + row.gap, 0);
  const totalFigureGap = rows.reduce((sum, row) => sum + row.figureGap, 0);
  const uncoveredSkills = rows.filter((row) => row.actualCount === 0).map((row) => row.skillSlug);

  return {
    totalCards: cards.length,
    rows,
    totalGap,
    totalFigureGap,
    uncoveredSkills,
  };
}

export interface GraphicalQuotaEvaluation {
  passed: boolean;
  failingSkills: Array<{
    skillSlug: string;
    actualFigureShare: number;
    targetFigureShare: number;
    figureCount: number;
    figureGap: number;
  }>;
}

export function evaluateGraphicalQuota(report: CoverageReport): GraphicalQuotaEvaluation {
  const failingSkills = report.rows
    .filter((row) => row.targetFigureShare > 0 && (row.actualFigureShare < row.targetFigureShare || row.figureGap > 0))
    .map((row) => ({
      skillSlug: row.skillSlug,
      actualFigureShare: row.actualFigureShare,
      targetFigureShare: row.targetFigureShare,
      figureCount: row.figureCount,
      figureGap: row.figureGap,
    }));

  return {
    passed: failingSkills.length === 0,
    failingSkills,
  };
}
