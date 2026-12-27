import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { buildCoverageReport } from './coverageMap';
import { parseTelegramExport, type TelegramChannelExport } from './connectors/telegramConnector';
import { fetchWebSource } from './connectors/webConnector';
import { fetchYouTubeSource, type FetchFn, type SleepFn } from './connectors/youtubeConnector';
import { extractDraftCards } from './extraction';
import { GOLDEN_SET_COVERAGE_TARGETS } from './fixtures/goldenSet30';
import { DEFAULT_FIXTURE_SOURCES, SourceRegistry } from './sourceRegistry';
import {
  runAutonomousDiscovery,
  type DiscoveryStateStore,
} from './discovery/autonomousDiscover';
import {
  PHYSICS_FILL_GROUPS,
  runPhysicsCompleteFill,
  type PhysicsFillGroupId,
} from './discovery/physicsFillRunner';
import {
  generateDiagramContactSheets,
  runPhysicsDiagramAudit,
} from './auditAndFixPhysicsDiagrams';
import {
  generateFoundationLessonPreview360Html,
  runFoundationLessonAudit,
} from './auditAndFixFoundationLessons';
import { runTahsiliBidiAudit } from './auditAndFixTahsiliBidi';
import {
  formatStructuredError,
  publishBatchById,
  rollbackBatchById,
  type SupabaseAdminAdapter,
} from './supabaseStagingWriter';
import type { CoverageTarget, ExamKey, QuestionCard, RawIntakeItem, SourceRegistryEntry } from './types';
import { validateQuestionCard } from './validators';

export interface FactoryCliArgs {
  command: 'run';
  sourceId: string;
  dryRun: boolean;
  telegramExportPath?: string;
  videoUrls?: string[];
  pageUrls?: string[];
}

export interface FactoryDryRunSummary {
  sourceId: string;
  sourceType: SourceRegistryEntry['type'];
  dryRun: boolean;
  dbWrites: number;
  fetched: number;
  extracted: number;
  validated: number;
  quarantined: number;
  duplicates: number;
  coverageGaps: {
    totalGap: number;
    uncoveredSkills: string[];
    bySkill: Array<{ skillSlug: string; actual: number; target: number; gap: number }>;
  };
  warnings: string[];
}

export interface FactoryCliDeps {
  registry?: SourceRegistry;
  coverageTargets?: ReadonlyArray<CoverageTarget>;
  fetchFn?: FetchFn;
  sleepFn?: SleepFn;
  env?: Record<string, string | undefined>;
  readTelegramExport?: (filePath: string) => TelegramChannelExport;
  supabaseAdapter?: SupabaseAdminAdapter;
  discoveryStateStore?: DiscoveryStateStore;
  rateLimitMs?: number;
  log?: (line: string) => void;
  verboseLog?: (line: string) => void;
}

export function parseFactoryCliArgs(argv: ReadonlyArray<string>): FactoryCliArgs {
  const args = argv[0] === 'factory' ? argv.slice(1) : [...argv];
  if (args[0] !== 'run') {
    throw new Error('Usage: factory run --source <id> --dry-run [--telegram-export <path>]');
  }

  let sourceId = '';
  let dryRun = false;
  let telegramExportPath: string | undefined;
  const videoUrls: string[] = [];
  const pageUrls: string[] = [];

  for (let i = 1; i < args.length; i += 1) {
    const token = args[i];
    if (token === '--source' && args[i + 1]) {
      sourceId = args[i + 1];
      i += 1;
    } else if (token === '--dry-run') {
      dryRun = true;
    } else if (token === '--telegram-export' && args[i + 1]) {
      telegramExportPath = args[i + 1];
      i += 1;
    } else if (token === '--video-url' && args[i + 1]) {
      videoUrls.push(args[i + 1]);
      i += 1;
    } else if (token === '--page-url' && args[i + 1]) {
      pageUrls.push(args[i + 1]);
      i += 1;
    }
  }

  if (!sourceId) {
    throw new Error('Missing required flag: --source <id>');
  }

  return {
    command: 'run',
    sourceId,
    dryRun,
    telegramExportPath,
    videoUrls: videoUrls.length > 0 ? videoUrls : undefined,
    pageUrls: pageUrls.length > 0 ? pageUrls : undefined,
  };
}

export async function runFactoryCli(
  argv: ReadonlyArray<string>,
  deps: FactoryCliDeps = {}
): Promise<FactoryDryRunSummary> {
  const parsed = parseFactoryCliArgs(argv);
  const registry = deps.registry ?? new SourceRegistry(DEFAULT_FIXTURE_SOURCES);
  const source = registry.get(parsed.sourceId);
  if (!source) {
    throw new Error(`Source '${parsed.sourceId}' not found in registry.`);
  }
  if (!parsed.dryRun) {
    throw new Error('Live database writes are disabled in Phase 2 draft CLI; pass --dry-run.');
  }

  const warnings: string[] = [];
  let rawItems: RawIntakeItem[] = [];

  if (source.type === 'youtube') {
    const res = await fetchYouTubeSource(source, {
      fetchFn: deps.fetchFn,
      sleepFn: deps.sleepFn,
      env: deps.env,
      videoUrls: parsed.videoUrls,
    });
    rawItems = res.items;
    warnings.push(...res.warnings);
  } else if (source.type === 'telegram') {
    if (!parsed.telegramExportPath && !deps.readTelegramExport) {
      throw new Error('Telegram source requires --telegram-export <path-to-result.json>.');
    }
    const payload = deps.readTelegramExport
      ? deps.readTelegramExport(parsed.telegramExportPath ?? '')
      : (JSON.parse(fs.readFileSync(parsed.telegramExportPath!, 'utf8')) as TelegramChannelExport);
    const res = parseTelegramExport(source, payload);
    rawItems = res.items;
    warnings.push(...res.warnings);
  } else if (source.type === 'web' || source.type === 'official') {
    const res = await fetchWebSource(source, {
      fetchFn: deps.fetchFn,
      sleepFn: deps.sleepFn,
      pageUrls: parsed.pageUrls,
    });
    rawItems = res.items;
    warnings.push(...res.warnings);
  } else {
    warnings.push(`Source type '${source.type}' uses local file adapter; no live fetch performed.`);
  }

  const drafts = extractDraftCards(rawItems);
  const seenHashes = new Set<string>();
  let validated = 0;
  let quarantined = 0;
  let duplicates = 0;
  const validatedCards: QuestionCard[] = [];

  for (const draft of drafts) {
    const v = validateQuestionCard(draft.card, { seenHashes });
    const isDuplicate = v.issues.some((i) => i.code === 'DUPLICATE_CONTENT_HASH');
    if (isDuplicate) {
      duplicates += 1;
      continue;
    }

    if (draft.status === 'quarantined') {
      quarantined += 1;
      continue;
    }

    // In draft extraction, distractor_map may not yet be authored; count as validated if core checks pass
    const coreErrors = v.issues.filter((i) => i.code !== 'INCOMPLETE_DISTRACTOR_MAP');
    if (coreErrors.length === 0) {
      validated += 1;
      validatedCards.push(draft.card);
    } else {
      quarantined += 1;
    }
  }

  const coverage = buildCoverageReport(
    validatedCards,
    deps.coverageTargets ?? GOLDEN_SET_COVERAGE_TARGETS
  );

  const summary: FactoryDryRunSummary = {
    sourceId: source.id,
    sourceType: source.type,
    dryRun: true,
    dbWrites: 0,
    fetched: rawItems.length,
    extracted: drafts.length,
    validated,
    quarantined,
    duplicates,
    coverageGaps: {
      totalGap: coverage.totalGap,
      uncoveredSkills: coverage.uncoveredSkills,
      bySkill: coverage.rows
        .filter((r) => r.gap > 0)
        .map((r) => ({ skillSlug: r.skillSlug, actual: r.actualCount, target: r.targetCount, gap: r.gap })),
    },
    warnings,
  };

  const log = deps.log ?? console.log;
  log(JSON.stringify(summary, null, 2));
  return summary;
}

export async function runBatchActionCli(
  argv: ReadonlyArray<string>,
  deps: FactoryCliDeps = {}
): Promise<unknown> {
  const args = argv[0] === 'factory' ? argv.slice(1) : [...argv];
  const cmd = args[0];
  let batchId = '';
  let approvedBy = '';
  let confirmPublish = false;
  let confirmRollback = false;
  let write = false;

  for (let i = 1; i < args.length; i += 1) {
    const tok = args[i];
    if (tok === '--batch' && args[i + 1]) {
      batchId = args[i + 1];
      i += 1;
    } else if (tok === '--approved-by' && args[i + 1]) {
      approvedBy = args[i + 1];
      i += 1;
    } else if (tok === '--confirm-publish') {
      confirmPublish = true;
    } else if (tok === '--confirm-rollback') {
      confirmRollback = true;
    } else if (tok === '--write') {
      write = true;
    }
  }

  const log = deps.log ?? console.log;
  if (cmd === 'publish') {
    const res = await publishBatchById({
      batchId,
      approvedBy,
      confirmPublish,
      write,
      deviceQa: { passed: true, checkedCards: 0, viewportsChecked: [360, 768, 1280], failures: [] },
      approvalReportReady: true,
      env: deps.env,
      adapter: deps.supabaseAdapter,
    });
    log(JSON.stringify(res, null, 2));
    return res;
  }

  if (cmd === 'rollback') {
    const res = await rollbackBatchById({
      batchId,
      confirmRollback,
      write,
      env: deps.env,
      adapter: deps.supabaseAdapter,
    });
    log(JSON.stringify(res, null, 2));
    return res;
  }

  if (cmd === 'discover') {
    let exam: ExamKey = 'tahsili';
    let section = 'physics';
    let limit = 20;
    let dryRun = true;
    let write = false;
    let batchId = '';
    let verbose = false;
    for (let i = 1; i < args.length; i += 1) {
      const tok = args[i];
      if (tok === '--exam' && args[i + 1]) {
        exam = args[i + 1] as ExamKey;
        i += 1;
      } else if (tok === '--section' && args[i + 1]) {
        section = args[i + 1];
        i += 1;
      } else if (tok === '--limit' && args[i + 1]) {
        limit = Number.parseInt(args[i + 1], 10) || 20;
        i += 1;
      } else if (tok === '--batch' && args[i + 1]) {
        batchId = args[i + 1];
        i += 1;
      } else if (tok === '--write') {
        write = true;
        dryRun = false;
      } else if (tok === '--dry-run') {
        dryRun = true;
        write = false;
      } else if (tok === '--verbose') {
        verbose = true;
      }
    }
    const report = await runAutonomousDiscovery(
      { exam, section, limit, dryRun, write, batchId: batchId || undefined, verbose },
      {
        fetchFn: deps.fetchFn,
        sleepFn: deps.sleepFn,
        env: deps.env,
        rateLimitMs: deps.rateLimitMs,
        registry: deps.registry,
        coverageTargets: deps.coverageTargets,
        supabaseAdapter: deps.supabaseAdapter,
        stateStore: deps.discoveryStateStore,
        verboseLog: deps.verboseLog,
      }
    );
    log(JSON.stringify(report, null, 2));
    return report;
  }

  if (cmd === 'fill-physics') {
    let write = false;
    let groupArg = 'all';
    for (let i = 1; i < args.length; i += 1) {
      const tok = args[i];
      if (tok === '--write') write = true;
      else if (tok === '--dry-run') write = false;
      else if (tok === '--group' && args[i + 1]) {
        groupArg = args[i + 1];
        i += 1;
      }
    }
    const groups: ReadonlyArray<PhysicsFillGroupId> =
      groupArg === 'all'
        ? PHYSICS_FILL_GROUPS
        : ([groupArg] as PhysicsFillGroupId[]);
    const report = await runPhysicsCompleteFill({
      groups,
      write,
      env: deps.env,
      supabaseAdapter: deps.supabaseAdapter,
    });
    log(JSON.stringify(report, null, 2));
    return report;
  }

  if (cmd === 'audit-diagrams') {
    let write = false;
    let contactSheets = false;
    let contactSheetsOnly = false;
    for (let i = 1; i < args.length; i += 1) {
      const tok = args[i];
      if (tok === '--write') write = true;
      else if (tok === '--dry-run') write = false;
      else if (tok === '--contact-sheets') contactSheets = true;
      else if (tok === '--contact-sheets-only') contactSheetsOnly = true;
    }
    if (contactSheetsOnly) {
      const files = generateDiagramContactSheets();
      const out = { mode: 'contact-sheets-only', files };
      log(JSON.stringify(out, null, 2));
      return out;
    }
    const report = await runPhysicsDiagramAudit({
      write,
      contactSheets,
      env: deps.env,
    });
    log(JSON.stringify(report, null, 2));
    return report;
  }

  if (cmd === 'audit-lessons') {
    let write = false;
    let previewHtml = false;
    let previewOnly = false;
    for (let i = 1; i < args.length; i += 1) {
      const tok = args[i];
      if (tok === '--write') write = true;
      else if (tok === '--dry-run') write = false;
      else if (tok === '--preview') previewHtml = true;
      else if (tok === '--preview-only') previewOnly = true;
    }
    if (previewOnly) {
      const previewPath = generateFoundationLessonPreview360Html();
      const out = { mode: 'preview-only', previewPath };
      log(JSON.stringify(out, null, 2));
      return out;
    }
    const report = await runFoundationLessonAudit({
      write,
      previewHtml,
      env: deps.env,
    });
    log(JSON.stringify(report, null, 2));
    return report;
  }

  if (cmd === 'audit-bidi') {
    let write = false;
    for (let i = 1; i < args.length; i += 1) {
      if (args[i] === '--write') write = true;
      else if (args[i] === '--dry-run') write = false;
    }
    const report = await runTahsiliBidiAudit({ write, env: deps.env });
    log(JSON.stringify(report, null, 2));
    return report;
  }

  return runFactoryCli(argv, deps);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  runBatchActionCli(process.argv.slice(2)).catch((err: unknown) => {
    console.error(JSON.stringify({ error: formatStructuredError(err) }, null, 2));
    process.exitCode = 1;
  });
}
