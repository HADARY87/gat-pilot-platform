import type { GraphicalQuotaEvaluation } from './coverageMap';
import { renderStagedQuestionHtml } from './devicePreviewHarness';
import type { DeviceQaGateResult } from './deviceQaGate';
import type { CoverageReport, ExamKey, ProcessedItem } from './types';

export interface ApprovalSamplePreview {
  rawId: string;
  skillSlug: string;
  stem: string;
  hasDiagram: boolean;
  mobileHtml360: string;
  desktopHtml1280: string;
}

export interface BatchApprovalReport {
  batchId: string;
  generatedAt: string;
  totalProcessed: number;
  stagedReadyCount: number;
  quarantinedCount: number;
  rejectedCount: number;
  countsByExam: Record<ExamKey, number>;
  countsBySkill: Record<string, number>;
  overallFigureShare: number;
  graphicalQuota: GraphicalQuotaEvaluation;
  deviceQa: DeviceQaGateResult;
  quarantinedReasons: Array<{ rawId: string; skillSlug: string; reasons: string[] }>;
  coverageGaps: {
    totalGap: number;
    totalFigureGap: number;
    uncoveredSkills: string[];
  };
  sampleStudentPreviews: ApprovalSamplePreview[];
  readyForMohamedApproval: boolean;
  blockingReasons: string[];
  publishCommandTemplate: string;
  rollbackCommandTemplate: string;
}

function inferExamFromSubject(subject: string): ExamKey {
  if (subject === 'gat') return 'gat';
  if (subject === 'step') return 'step';
  return 'tahsili';
}

export interface BuildApprovalReportInput {
  batchId: string;
  items: ReadonlyArray<ProcessedItem>;
  coverage: CoverageReport;
  graphicalQuota: GraphicalQuotaEvaluation;
  deviceQa: DeviceQaGateResult;
  sampleLimit?: number;
}

export function buildApprovalReport(input: BuildApprovalReportInput): BatchApprovalReport {
  const sampleLimit = input.sampleLimit ?? 3;
  const countsByExam: Record<ExamKey, number> = { gat: 0, tahsili: 0, step: 0 };
  const countsBySkill: Record<string, number> = {};
  const quarantinedReasons: Array<{ rawId: string; skillSlug: string; reasons: string[] }> = [];

  let stagedReadyCount = 0;
  let quarantinedCount = 0;
  let rejectedCount = 0;
  let readyWithFigures = 0;
  const readyCards = [];

  for (const item of input.items) {
    if (item.status === 'staged_ready') {
      stagedReadyCount += 1;
      readyCards.push(item.card);
      const exam = inferExamFromSubject(item.card.subject);
      countsByExam[exam] += 1;
      countsBySkill[item.card.skillSlug] = (countsBySkill[item.card.skillSlug] ?? 0) + 1;
      if (item.card.figureSpec || item.card.diagramSvg) {
        readyWithFigures += 1;
      }
    } else if (item.status === 'quarantined') {
      quarantinedCount += 1;
      quarantinedReasons.push({
        rawId: item.card.rawId,
        skillSlug: item.card.skillSlug,
        reasons: [item.solveGate.reason, ...item.validation.issues.map((i) => `${i.code}: ${i.message}`)],
      });
    } else {
      rejectedCount += 1;
      quarantinedReasons.push({
        rawId: item.card.rawId,
        skillSlug: item.card.skillSlug,
        reasons: item.validation.issues.map((i) => `${i.code}: ${i.message}`),
      });
    }
  }

  const overallFigureShare =
    stagedReadyCount > 0 ? Number((readyWithFigures / stagedReadyCount).toFixed(2)) : 0;

  const sampleStudentPreviews: ApprovalSamplePreview[] = readyCards.slice(0, sampleLimit).map((card) => ({
    rawId: card.rawId,
    skillSlug: card.skillSlug,
    stem: card.stem,
    hasDiagram: Boolean(card.diagramSvg),
    mobileHtml360: renderStagedQuestionHtml(card, 360),
    desktopHtml1280: renderStagedQuestionHtml(card, 1280),
  }));

  const blockingReasons: string[] = [];
  if (stagedReadyCount === 0) blockingReasons.push('No staged_ready questions in batch.');
  if (quarantinedCount > 0) blockingReasons.push(`${quarantinedCount} quarantined item(s) require resolution.`);
  if (rejectedCount > 0) blockingReasons.push(`${rejectedCount} rejected item(s) failed validation.`);
  if (!input.graphicalQuota.passed) {
    blockingReasons.push(
      `Graphical quota failed for: ${input.graphicalQuota.failingSkills.map((s) => s.skillSlug).join(', ')}`
    );
  }
  if (!input.deviceQa.passed) {
    blockingReasons.push(`Device QA gate failed on ${input.deviceQa.failures.length} card(s).`);
  }

  return {
    batchId: input.batchId,
    generatedAt: new Date().toISOString(),
    totalProcessed: input.items.length,
    stagedReadyCount,
    quarantinedCount,
    rejectedCount,
    countsByExam,
    countsBySkill,
    overallFigureShare,
    graphicalQuota: input.graphicalQuota,
    deviceQa: input.deviceQa,
    quarantinedReasons,
    coverageGaps: {
      totalGap: input.coverage.totalGap,
      totalFigureGap: input.coverage.totalFigureGap,
      uncoveredSkills: input.coverage.uncoveredSkills,
    },
    sampleStudentPreviews,
    readyForMohamedApproval: blockingReasons.length === 0,
    blockingReasons,
    publishCommandTemplate: `npx tsx scripts/question-factory-v2/cli.ts publish --batch ${input.batchId} --approved-by "Mohamed" --confirm-publish --write`,
    rollbackCommandTemplate: `npx tsx scripts/question-factory-v2/cli.ts rollback --batch ${input.batchId} --confirm-rollback --write`,
  };
}

export function renderApprovalReportMarkdown(report: BatchApprovalReport): string {
  const lines: string[] = [
    `# Batch Approval Report: \`${report.batchId}\``,
    `- Ready for Mohamed approval: **${report.readyForMohamedApproval ? 'YES' : 'NO'}**`,
    `- Processed: ${report.totalProcessed} | Staged Ready: ${report.stagedReadyCount} | Quarantined: ${report.quarantinedCount} | Rejected: ${report.rejectedCount}`,
    `- Counts by exam: GAT=${report.countsByExam.gat}, Tahsili=${report.countsByExam.tahsili}, STEP=${report.countsByExam.step}`,
    `- Overall figure share: ${(report.overallFigureShare * 100).toFixed(0)}% | Graphical quota passed: ${report.graphicalQuota.passed}`,
    `- Device QA (360/768/1280) passed: ${report.deviceQa.passed} (${report.deviceQa.checkedCards} cards)`,
    `- Coverage gaps: totalGap=${report.coverageGaps.totalGap}, totalFigureGap=${report.coverageGaps.totalFigureGap}`,
  ];
  if (report.blockingReasons.length > 0) {
    lines.push('## Blocking Reasons', ...report.blockingReasons.map((r) => `- ${r}`));
  }
  lines.push(
    '## Commands (After Mohamed Approval)',
    `- Publish: \`${report.publishCommandTemplate}\``,
    `- Rollback: \`${report.rollbackCommandTemplate}\``
  );
  return lines.join('\n');
}
