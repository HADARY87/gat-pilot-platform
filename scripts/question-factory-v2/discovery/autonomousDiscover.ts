import { extractQuestionLikeBlocks } from '../connectors/webConnector';
import type { FetchFn, SleepFn } from '../connectors/youtubeConnector';
import { buildCoverageReport, evaluateGraphicalQuota } from '../coverageMap';
import { extractDraftCard } from '../extraction';
import { GOLDEN_SET_COVERAGE_TARGETS } from '../fixtures/goldenSet30';
import { DeterministicFixtureSolver, runIndependentSolveGate } from '../solveGate';
import { SourceRegistry } from '../sourceRegistry';
import {
  assertSupabaseEnv,
  writeStagingToSupabase,
  type SupabaseAdminAdapter,
} from '../supabaseStagingWriter';
import type { CoverageTarget, ExamKey, OptionKey, ProcessedItem, QuestionCard, RawIntakeItem } from '../types';
import { validateQuestionCard } from '../validators';
import { scoreAndRegisterCandidates } from './candidateScoring';
import { discoverViaGoogle, type DiscoveredCandidate } from './googleDiscovery';
import { generateOriginalSiblingWithRetry } from './originalSiblingGenerator';
import { generateDiscoveryQueries } from './queryBank';
import { safeFetch } from './resilientFetch';
import { discoverTelegramPublicChannels, KNOWN_PUBLIC_TELEGRAM_SEEDS } from './telegramDiscovery';
import { discoverYouTubeSources } from './youtubeDiscovery';

export interface DiscoveryStateStore {
  lastCheckedBySource: Record<string, string>;
}

export interface AutonomousDiscoverParams {
  exam: ExamKey;
  section: string;
  limit: number;
  dryRun: boolean;
  write?: boolean;
  batchId?: string;
  year?: number;
  verbose?: boolean;
}

export interface AutonomousDiscoverDeps {
  fetchFn?: FetchFn;
  sleepFn?: SleepFn;
  env?: Record<string, string | undefined>;
  rateLimitMs?: number;
  timeoutMs?: number;
  retries?: number;
  registry?: SourceRegistry;
  stateStore?: DiscoveryStateStore;
  coverageTargets?: ReadonlyArray<CoverageTarget>;
  supabaseAdapter?: SupabaseAdminAdapter;
  nowIso?: string;
  verboseLog?: (line: string) => void;
}

export interface AutonomousDiscoverReport {
  exam: ExamKey;
  section: string;
  batchId: string | null;
  dryRun: boolean;
  staged: number;
  skippedDuplicates: number;
  dbWrites: number;
  queriesRun: number;
  candidatesByPlatform: {
    youtube: number;
    telegram: number;
    google_web: number;
  };
  topSources: Array<{ id: string; name: string; url: string; score: number; platform: string }>;
  extractedPatternCards: number;
  validated: number;
  quarantined: number;
  duplicates: number;
  figureShare: number;
  graphicalQuotaPassed: boolean;
  postsByChannel: Record<string, number>;
  deadTelegramChannels: string[];
  youtubeTranscriptStats: { attempted: number; succeeded: number; successRate: number };
  webPagesFetched: number;
  webBlocksExtracted: number;
  quarantineReasons: Record<string, number>;
  zeroExtractionReasons: string[];
  sampleValidatedQuestions: Array<{
    skillSlug: string;
    skillConfidence: number;
    evidenceWords: ReadonlyArray<string>;
    stem: string;
    options: Record<OptionKey, string>;
    answer: OptionKey | null;
    triggerHint: string;
    hasDiagram: boolean;
    similarityToSource: number;
  }>;
  coverageGaps: {
    totalGap: number;
    totalFigureGap: number;
    uncoveredSkills: string[];
  };
  skippedByLastChecked: number;
  warnings: string[];
}

export async function runAutonomousDiscovery(
  params: AutonomousDiscoverParams,
  deps: AutonomousDiscoverDeps = {}
): Promise<AutonomousDiscoverReport> {
  const isWrite = params.write === true;
  const batchId = params.batchId?.trim() || null;

  if (isWrite) {
    if (!batchId) {
      throw new Error('Missing required flag: --batch <batch_id> is required when using --write.');
    }
    assertSupabaseEnv(deps.env ?? process.env);
  }

  const registry = deps.registry ?? new SourceRegistry();
  const stateStore = deps.stateStore ?? { lastCheckedBySource: {} };
  const nowIso = deps.nowIso ?? '2026-12-27T15:00:00.000Z';
  const rateLimitMs = deps.rateLimitMs ?? 250;
  const timeoutMs = deps.timeoutMs ?? 10_000;
  const retries = deps.retries ?? 1;
  const verbose = params.verbose === true;

  const queries = generateDiscoveryQueries({
    exam: params.exam,
    section: params.section,
    year: params.year,
    maxQueries: Math.max(1, Math.min(params.limit, 10)),
  });

  const warnings: string[] = [];

  // 1. Google discovery (isolated — never crashes run)
  let googleRes: Awaited<ReturnType<typeof discoverViaGoogle>> = {
    candidates: [],
    discoveredTelegramChannels: [],
    warnings: [],
    mode: 'public_html_fallback',
  };
  try {
    googleRes = await discoverViaGoogle(queries, {
      fetchFn: deps.fetchFn,
      sleepFn: deps.sleepFn,
      env: deps.env,
      rateLimitMs,
      timeoutMs,
      retries,
      verbose,
      verboseLog: deps.verboseLog,
    });
    warnings.push(...googleRes.warnings);
  } catch (err: unknown) {
    warnings.push(`[google] unexpected error: ${err instanceof Error ? err.message : String(err)}`);
  }

  // 2. YouTube discovery (isolated — never crashes run)
  const ytLastChecked = stateStore.lastCheckedBySource[`yt:${params.exam}:${params.section}`] ?? null;
  let ytRes: Awaited<ReturnType<typeof discoverYouTubeSources>> = {
    candidates: [],
    rawItems: [],
    warnings: [],
    mode: 'public_html_fallback',
    skippedByLastChecked: 0,
    transcriptStats: { attempted: 0, succeeded: 0, successRate: 0 },
  };
  try {
    ytRes = await discoverYouTubeSources(queries, {
      fetchFn: deps.fetchFn,
      sleepFn: deps.sleepFn,
      env: deps.env,
      rateLimitMs,
      timeoutMs,
      retries,
      topNTranscripts: Math.min(5, params.limit),
      lastCheckedIso: ytLastChecked,
      verbose,
      verboseLog: deps.verboseLog,
    });
    warnings.push(...ytRes.warnings);
  } catch (err: unknown) {
    warnings.push(`[youtube] unexpected error: ${err instanceof Error ? err.message : String(err)}`);
  }

  // 3. Telegram public preview discovery (verified real handles + Google-discovered site:t.me channels)
  const seedSlugs = KNOWN_PUBLIC_TELEGRAM_SEEDS.filter((s) => s.exams.includes(params.exam)).map((s) => s.slug);
  const tgChannels = Array.from(new Set([...seedSlugs, ...googleRes.discoveredTelegramChannels])).slice(0, params.limit);
  let tgRes: Awaited<ReturnType<typeof discoverTelegramPublicChannels>> = {
    channelsChecked: [],
    postsByChannel: {},
    deadChannels: [],
    rawItems: [],
    warnings: [],
    skippedByLastChecked: 0,
  };
  try {
    tgRes = await discoverTelegramPublicChannels(tgChannels, {
      fetchFn: deps.fetchFn,
      sleepFn: deps.sleepFn,
      rateLimitMs,
      timeoutMs,
      retries,
      lastCheckedByChannel: stateStore.lastCheckedBySource,
      verbose,
      verboseLog: deps.verboseLog,
    });
    warnings.push(...tgRes.warnings);
  } catch (err: unknown) {
    warnings.push(`[telegram] unexpected error: ${err instanceof Error ? err.message : String(err)}`);
  }

  // 3b. Google web results -> fetch top pages -> extract question-like blocks
  const webRawItems: RawIntakeItem[] = [];
  let webPagesFetched = 0;
  const webCandidates = googleRes.candidates.filter((c) => c.platform === 'google_web').slice(0, 5);
  for (let i = 0; i < webCandidates.length; i += 1) {
    const wc = webCandidates[i];
    const fetched = await safeFetch(wc.url, {
      fetchFn: deps.fetchFn,
      sleepFn: deps.sleepFn,
      timeoutMs,
      retries,
      retryDelayMs: rateLimitMs > 0 ? Math.min(rateLimitMs, 200) : 0,
    });
    if (!fetched.ok) {
      warnings.push(`[web] host=${fetched.host} url=${wc.url} failed: ${fetched.errorCause}`);
      continue;
    }
    webPagesFetched += 1;
    const blocks = extractQuestionLikeBlocks(await fetched.response.text());
    blocks.forEach((block, idx) => {
      webRawItems.push({
        rawId: `disc-web-${i + 1}-${idx + 1}`,
        provenance: {
          sourceId: `discovered-web-${i + 1}`,
          sourceType: 'web',
          sourceName: wc.title,
          sourceRef: `web:${wc.url}#block-${idx + 1}`,
          retrievedAt: nowIso,
          url: wc.url,
        },
        stem: block,
        options: {},
        skillSlugHint: wc.skillSlug,
      });
    });
  }

  // 4. Score, dedupe, and auto-register candidates
  const allCandidates: DiscoveredCandidate[] = [
    ...googleRes.candidates,
    ...ytRes.candidates,
    ...tgRes.channelsChecked.map((slug) => ({
      platform: 'telegram' as const,
      url: `https://t.me/s/${slug}`,
      title: `Telegram Public Channel ${slug} تجميعات أسئلة`,
      snippet: `Public channel ${slug}`,
      channelName: `t.me/${slug}`,
      channelSlug: slug,
      query: `${params.exam} ${params.section}`,
      skillSlug: queries[0]?.skillSlug ?? 'phys_11_09',
      discoveredAt: nowIso,
    })),
  ];

  const scoring = scoreAndRegisterCandidates(allCandidates, registry, {
    exam: params.exam,
    section: params.section,
  });

  // 5. Pattern extraction -> Original sibling generation -> Validators -> Solve gate -> Figure quota
  const allRawItems: RawIntakeItem[] = [...ytRes.rawItems, ...tgRes.rawItems, ...webRawItems].slice(0, params.limit);
  const seenHashes = new Set<string>();
  const solver = new DeterministicFixtureSolver();
  const quarantineReasons: Record<string, number> = {};
  const bumpReason = (code: string) => {
    quarantineReasons[code] = (quarantineReasons[code] ?? 0) + 1;
  };

  let extractedPatternCards = 0;
  let validated = 0;
  let quarantined = scoring.quarantinedCandidates.length;
  for (const qc of scoring.quarantinedCandidates) {
    bumpReason(qc.quarantineReason?.split(':')[0] ?? 'CANDIDATE_QUARANTINED');
  }
  let duplicates = 0;
  const readyCards: QuestionCard[] = [];
  const validatedProcessedItems: ProcessedItem[] = [];

  for (let idx = 0; idx < allRawItems.length; idx += 1) {
    const raw = allRawItems[idx];
    const draft = extractDraftCard(raw);
    extractedPatternCards += 1;

    const gen = await generateOriginalSiblingWithRetry(
      {
        ...raw,
        stem: draft.card.stem,
        options: draft.card.options,
        answer: draft.card.answer ?? undefined,
        skillSlugHint: draft.card.skillSlug !== 'unclassified' ? draft.card.skillSlug : undefined,
        figureSpec: draft.card.figureSpec,
      },
      {
        seedIndex: idx,
        maxAttempts: 3,
        similarityThreshold: 0.72,
        minSkillConfidence: 0.65,
        sectionHint: params.section,
        env: deps.env,
        fetchFn: deps.fetchFn,
      }
    );
    warnings.push(...gen.warnings);

    const v = validateQuestionCard(gen.card, { minSkillConfidence: 0.65, seenHashes });
    if (v.issues.some((i) => i.code === 'DUPLICATE_CONTENT_HASH')) {
      duplicates += 1;
      continue;
    }

    const solveGate = await runIndependentSolveGate(gen.card, solver, { requireTrapNaming: true });
    if (gen.status === 'quarantined' || !v.valid || solveGate.status !== 'verified') {
      quarantined += 1;
      for (const r of gen.quarantineReasons) bumpReason(r.split(':')[0].slice(0, 48));
      for (const issue of v.issues) bumpReason(issue.code);
      if (solveGate.status !== 'verified') bumpReason('SOLVE_GATE_QUARANTINE');
      continue;
    }

    validated += 1;
    readyCards.push(gen.card);
    validatedProcessedItems.push({
      card: gen.card,
      validation: v,
      solveGate,
      status: 'staged_ready',
    });
  }

  let staged = 0;
  let skippedDuplicates = 0;
  let dbWrites = 0;
  if (isWrite && batchId) {
    const stageRes = await writeStagingToSupabase(batchId, validatedProcessedItems, {
      write: true,
      env: deps.env,
      adapter: deps.supabaseAdapter,
    });
    staged = stageRes.insertedCount;
    skippedDuplicates = stageRes.skippedDuplicateCount;
    dbWrites = stageRes.dbWrites;
    for (const u of stageRes.quarantinedUnmapped) {
      quarantined += 1;
      bumpReason('UNMAPPED_LIVE_SKILL_SLUG');
      warnings.push(`[staging] quarantined ${u.rawId}: ${u.reason}`);
    }
  }

  // 6. Update scheduler state (last_checked per source) for idempotent re-runs
  stateStore.lastCheckedBySource[`yt:${params.exam}:${params.section}`] = nowIso;
  for (const slug of tgRes.channelsChecked) {
    stateStore.lastCheckedBySource[slug] = nowIso;
  }

  const coverage = buildCoverageReport(readyCards, deps.coverageTargets ?? GOLDEN_SET_COVERAGE_TARGETS);
  const graphicalQuota = evaluateGraphicalQuota(coverage);
  const withFigures = readyCards.filter((c) => Boolean(c.figureSpec || c.diagramSvg)).length;
  const figureShare = readyCards.length > 0 ? Number((withFigures / readyCards.length).toFixed(2)) : 0;

  const zeroExtractionReasons: string[] = [];
  if (extractedPatternCards === 0) {
    if (ytRes.rawItems.length === 0) {
      zeroExtractionReasons.push(
        `youtube: ${ytRes.candidates.length} candidates, ${ytRes.transcriptStats.succeeded}/${ytRes.transcriptStats.attempted} transcripts fetched`
      );
    }
    if (tgRes.rawItems.length === 0) {
      const totalTgPosts = Object.values(tgRes.postsByChannel).reduce((a, b) => a + b, 0);
      zeroExtractionReasons.push(
        `telegram: ${tgRes.channelsChecked.length} channels checked (${tgRes.deadChannels.length} dead), ${totalTgPosts} posts parsed`
      );
    }
    if (webRawItems.length === 0) {
      zeroExtractionReasons.push(
        `google_web: ${webPagesFetched}/${webCandidates.length} pages fetched, 0 question-like blocks`
      );
    }
  }

  return {
    exam: params.exam,
    section: params.section,
    batchId,
    dryRun: !isWrite,
    staged,
    skippedDuplicates,
    dbWrites,
    queriesRun: queries.length,
    candidatesByPlatform: {
      youtube: allCandidates.filter((c) => c.platform === 'youtube').length,
      telegram: allCandidates.filter((c) => c.platform === 'telegram').length,
      google_web: allCandidates.filter((c) => c.platform === 'google_web').length,
    },
    topSources: scoring.scored
      .filter((s) => s.decision === 'registered_dry_run')
      .slice(0, 5)
      .map((s) => ({
        id: s.canonicalKey,
        name: s.candidate.channelName ?? s.candidate.title,
        url: s.candidate.url,
        score: s.scores.total,
        platform: s.candidate.platform,
      })),
    extractedPatternCards,
    validated,
    quarantined,
    duplicates,
    figureShare,
    graphicalQuotaPassed: graphicalQuota.passed,
    postsByChannel: tgRes.postsByChannel,
    deadTelegramChannels: tgRes.deadChannels,
    youtubeTranscriptStats: ytRes.transcriptStats,
    webPagesFetched,
    webBlocksExtracted: webRawItems.length,
    quarantineReasons,
    zeroExtractionReasons,
    sampleValidatedQuestions: readyCards.slice(0, 5).map((c) => ({
      skillSlug: c.skillSlug,
      skillConfidence: c.skillConfidence,
      evidenceWords: c.skillEvidenceWords ?? [],
      stem: c.stem,
      options: c.options,
      answer: c.answer,
      triggerHint: c.triggerHint,
      hasDiagram: Boolean(c.diagramSvg),
      similarityToSource: c.sourceStemSimilarity ?? 0,
    })),
    coverageGaps: {
      totalGap: coverage.totalGap,
      totalFigureGap: coverage.totalFigureGap,
      uncoveredSkills: coverage.uncoveredSkills,
    },
    skippedByLastChecked: ytRes.skippedByLastChecked + tgRes.skippedByLastChecked,
    warnings: Array.from(new Set(warnings)),
  };
}
