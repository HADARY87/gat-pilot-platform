export interface SkillTimingEntry {
  skillId: string;
  skillNameAr: string;
  avgTimeSec: number;
  targetTimeSec: number;
  trapLabel?: string | null;
  trapCount?: number;
}

export interface WeeklyTelemetrySummary {
  generatedAt: string;
  slowestSkills: Array<{ skillId: string; skillNameAr: string; avgTimeSec: number; deltaSec: number }>;
  topTraps: Array<{ label: string; count: number }>;
  paceComparison: {
    practiceAvgSec: number;
    simulatorTargetSec: number;
    status: 'faster' | 'on_pace' | 'slower';
  };
}

export function buildWeeklyTelemetrySummary(
  entries: SkillTimingEntry[],
  simulatorTargetSec = 60
): WeeklyTelemetrySummary {
  const safeEntries = entries.filter((e) => Number.isFinite(e.avgTimeSec) && e.avgTimeSec >= 0);

  const slowestSkills = [...safeEntries]
    .sort((a, b) => b.avgTimeSec - a.avgTimeSec)
    .slice(0, 5)
    .map((e) => ({
      skillId: e.skillId,
      skillNameAr: e.skillNameAr,
      avgTimeSec: Math.round(e.avgTimeSec),
      deltaSec: Math.round(e.avgTimeSec - e.targetTimeSec),
    }));

  const trapTotals = new Map<string, number>();
  for (const e of safeEntries) {
    const label = e.trapLabel?.trim();
    if (!label) continue;
    trapTotals.set(label, (trapTotals.get(label) ?? 0) + (e.trapCount ?? 1));
  }

  const topTraps = [...trapTotals.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([label, count]) => ({ label, count }));

  const practiceAvgSec = safeEntries.length
    ? Math.round(safeEntries.reduce((sum, e) => sum + e.avgTimeSec, 0) / safeEntries.length)
    : 0;

  const status =
    practiceAvgSec <= simulatorTargetSec - 5
      ? 'faster'
      : practiceAvgSec <= simulatorTargetSec + 5
      ? 'on_pace'
      : 'slower';

  return {
    generatedAt: new Date().toISOString(),
    slowestSkills,
    topTraps,
    paceComparison: { practiceAvgSec, simulatorTargetSec, status },
  };
}