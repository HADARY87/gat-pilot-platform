import { buildCoverageReport, evaluateGraphicalQuota, type GraphicalQuotaEvaluation } from './coverageMap';
import { renderFigureSvg } from './diagramRenderer';
import { normalizeRawItem } from './normalizer';
import { runIndependentSolveGate } from './solveGate';
import type {
  CoverageReport,
  CoverageTarget,
  IndependentSolver,
  ProcessedItem,
  RawIntakeItem,
  RefineryStatus,
  StagingWriteResult,
  StagingWriter,
} from './types';
import { validateQuestionCard } from './validators';

export interface RefineryPipelineOptions {
  batchId: string;
  solver: IndependentSolver;
  stagingWriter: StagingWriter;
  coverageTargets: ReadonlyArray<CoverageTarget>;
  minSkillConfidence?: number;
  enforceGraphicalQuota?: boolean;
  requireTrapNaming?: boolean;
}

export interface RefineryPipelineResult {
  items: ProcessedItem[];
  stagedReadyCount: number;
  quarantinedCount: number;
  rejectedCount: number;
  renderedDiagramCount: number;
  coverage: CoverageReport;
  graphicalQuota: GraphicalQuotaEvaluation;
  batchPassed: boolean;
  staging: StagingWriteResult;
}

export async function runRefineryPipeline(
  rawItems: ReadonlyArray<RawIntakeItem>,
  options: RefineryPipelineOptions
): Promise<RefineryPipelineResult> {
  const seenHashes = new Set<string>();
  const items: ProcessedItem[] = [];
  let renderedDiagramCount = 0;

  for (const raw of rawItems) {
    const card = normalizeRawItem(raw);

    if (card.figureSpec) {
      card.diagramSvg = renderFigureSvg(card.figureSpec);
      renderedDiagramCount += 1;
    }

    const validation = validateQuestionCard(card, {
      minSkillConfidence: options.minSkillConfidence,
      seenHashes,
    });

    const solveGate = await runIndependentSolveGate(card, options.solver, {
      requireTrapNaming: options.requireTrapNaming,
    });

    let status: RefineryStatus;
    if (!validation.valid) {
      status = 'rejected';
    } else if (solveGate.status !== 'verified') {
      status = 'quarantined';
    } else {
      status = 'staged_ready';
    }

    items.push({ card, validation, solveGate, status });
  }

  const staging = await options.stagingWriter.writeStaging(options.batchId, items);
  const readyCards = items.filter((item) => item.status === 'staged_ready').map((item) => item.card);
  const coverage = buildCoverageReport(readyCards, options.coverageTargets);
  const graphicalQuota = evaluateGraphicalQuota(coverage);
  const quarantinedCount = items.filter((i) => i.status === 'quarantined').length;
  const rejectedCount = items.filter((i) => i.status === 'rejected').length;

  const batchPassed =
    quarantinedCount === 0 &&
    rejectedCount === 0 &&
    (!options.enforceGraphicalQuota || graphicalQuota.passed);

  return {
    items,
    stagedReadyCount: readyCards.length,
    quarantinedCount,
    rejectedCount,
    renderedDiagramCount,
    coverage,
    graphicalQuota,
    batchPassed,
    staging,
  };
}
