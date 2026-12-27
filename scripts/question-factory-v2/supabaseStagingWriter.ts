import type { DeviceQaGateResult } from './deviceQaGate';
import { matchLiveSkillRecord, resolveLiveSkillSlug } from './liveSkillSlugMap';
import type { ExamKey, ProcessedItem, StagingQuestionRow } from './types';

export interface StructuredErrorPayload {
  message: string;
  code: string | null;
  details: string | null;
  hint: string | null;
  status: number | null;
  operation?: string | null;
  stackTop: string | null;
}

export class SupabaseWriteError extends Error {
  readonly code: string | null;
  readonly details: string | null;
  readonly hint: string | null;
  readonly status: number | null;
  readonly operation: string;

  constructor(operation: string, rawErr: unknown) {
    const formatted = formatStructuredError(rawErr, operation);
    super(formatted.message);
    this.name = 'SupabaseWriteError';
    this.operation = operation;
    this.code = formatted.code;
    this.details = formatted.details;
    this.hint = formatted.hint;
    this.status = formatted.status;
  }

  toJSON(): StructuredErrorPayload {
    return formatStructuredError(this, this.operation);
  }
}

export function formatStructuredError(
  err: unknown,
  operation?: string
): StructuredErrorPayload {
  if (err && typeof err === 'object') {
    const rec = err as Record<string, unknown>;
    const message =
      typeof rec.message === 'string' && rec.message.trim()
        ? rec.message
        : err instanceof Error
          ? err.message
          : JSON.stringify(rec);
    const code = rec.code !== undefined && rec.code !== null ? String(rec.code) : null;
    const details = rec.details !== undefined && rec.details !== null ? String(rec.details) : null;
    const hint = rec.hint !== undefined && rec.hint !== null ? String(rec.hint) : null;
    const status = typeof rec.status === 'number' ? rec.status : null;
    const op =
      operation ?? (typeof rec.operation === 'string' ? rec.operation : null);
    const stackRaw = typeof rec.stack === 'string' ? rec.stack : err instanceof Error ? err.stack : null;
    const stackTop = stackRaw
      ? stackRaw
          .split(/\r?\n/)
          .slice(0, 4)
          .join(' | ')
      : null;

    return { message, code, details, hint, status, operation: op, stackTop };
  }

  return {
    message: String(err),
    code: null,
    details: null,
    hint: null,
    status: null,
    operation: operation ?? null,
    stackTop: null,
  };
}

/**
 * Governance protected question IDs (AGENTS.md) — NEVER mutated by batch publish/rollback.
 */
export const PROTECTED_QUESTION_IDS: ReadonlyArray<string> = [
  '0184f84a-b58b-401e-909c-dfa92219b899',
  '01a17901-c4d9-40d0-a170-78935cddbff8',
];

export interface LiveSlugIds {
  examIdBySlug: Record<string, string>;
  sectionIdBySlug: Record<string, string>;
  skillIdBySlug: Record<string, string>;
}

export interface BatchVisibilityCounts {
  batchId: string;
  totalInBatch: number;
  visibleCount: number;
  hiddenCount: number;
}

export interface SupabaseAdminAdapter {
  resolveIdsBySlugs(params: {
    examSlugs: ReadonlyArray<string>;
    sectionSlugs: ReadonlyArray<string>;
    skillSlugs: ReadonlyArray<string>;
  }): Promise<LiveSlugIds>;
  insertStagingRowsOnConflictIgnore(
    rows: ReadonlyArray<StagingQuestionRow>
  ): Promise<{ insertedCount: number; skippedDuplicateCount: number }>;
  publishBatchRows(batchId: string, protectedIds: ReadonlyArray<string>): Promise<number>;
  rollbackBatchRows(batchId: string, retiredAtIso: string, protectedIds: ReadonlyArray<string>): Promise<number>;
  getBatchVisibilityCounts(batchId: string): Promise<BatchVisibilityCounts>;
}

export interface SupabaseStagingOptions {
  env?: Record<string, string | undefined>;
  write?: boolean;
  adapter?: SupabaseAdminAdapter;
  examSlugForSubject?: (subject: string) => ExamKey;
  sectionSlugForSkill?: (skillSlug: string) => string;
}

export interface SupabaseStagingWriteResult {
  batchId: string;
  dryRun: boolean;
  dbWrites: number;
  insertedCount: number;
  skippedDuplicateCount: number;
  blockedCount: number;
  quarantinedUnmapped: Array<{ rawId: string; factorySlug: string; mappedLiveSlug: string; reason: string }>;
  previewRows: StagingQuestionRow[];
}

export function assertSupabaseEnv(env: Record<string, string | undefined>): {
  supabaseUrl: string;
  serviceRoleKey: string;
} {
  const supabaseUrl = env.SUPABASE_URL?.trim() ?? '';
  const serviceRoleKey = env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? '';
  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error(
      'Missing required environment variables for live DB write: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.'
    );
  }
  return { supabaseUrl, serviceRoleKey };
}

function defaultExamSlugForSubject(subject: string): ExamKey {
  if (subject === 'gat') return 'gat';
  if (subject === 'step') return 'step';
  return 'tahsili';
}

function defaultSectionSlugForSkill(skillSlug: string): string {
  if (skillSlug.startsWith('phys_')) return 'tahsili-physics';
  if (skillSlug.startsWith('math_')) return 'tahsili-math';
  if (skillSlug.startsWith('chem_')) return 'tahsili-chemistry';
  if (skillSlug.startsWith('bio_')) return 'tahsili-biology';
  if (skillSlug.startsWith('quant-')) return 'quant';
  if (skillSlug.startsWith('gat-')) return 'verbal';
  if (skillSlug.startsWith('step-')) return 'step-grammar';
  return 'tahsili-physics';
}

export interface PartialIndexInsertOps {
  findExistingHashes(hashes: ReadonlyArray<string>): Promise<ReadonlySet<string>>;
  insertBatch(rows: ReadonlyArray<StagingQuestionRow>): Promise<{ insertedCount: number; error?: { code?: string; message?: string; details?: string; hint?: string } | null }>;
  insertSingle(row: StagingQuestionRow): Promise<{ inserted: boolean; error?: { code?: string; message?: string; details?: string; hint?: string } | null }>;
}

/**
 * Partial-index-safe staging insert (avoids PostgREST `42P10` on partial unique indexes):
 * 1) Dedupes intra-batch by `content_hash`
 * 2) Pre-queries existing `content_hash` rows and filters them out
 * 3) Runs plain INSERT for remaining rows
 * 4) On concurrent `23505` race duplicate, falls back to single-row INSERT skipping `23505` rows.
 */
export async function insertStagingRowsWithPartialIndexDedup(
  rows: ReadonlyArray<StagingQuestionRow>,
  ops: PartialIndexInsertOps
): Promise<{ insertedCount: number; skippedDuplicateCount: number }> {
  if (rows.length === 0) return { insertedCount: 0, skippedDuplicateCount: 0 };

  let skippedDuplicateCount = 0;
  const dedupedMap = new Map<string, StagingQuestionRow>();
  for (const row of rows) {
    if (dedupedMap.has(row.content_hash)) {
      skippedDuplicateCount += 1;
    } else {
      dedupedMap.set(row.content_hash, row);
    }
  }

  const candidateRows = Array.from(dedupedMap.values());
  const existingHashes = await ops.findExistingHashes(candidateRows.map((r) => r.content_hash));

  const toInsert: StagingQuestionRow[] = [];
  for (const row of candidateRows) {
    if (existingHashes.has(row.content_hash)) {
      skippedDuplicateCount += 1;
    } else {
      toInsert.push(row);
    }
  }

  if (toInsert.length === 0) {
    return { insertedCount: 0, skippedDuplicateCount };
  }

  const batchRes = await ops.insertBatch(toInsert);
  if (!batchRes.error) {
    return { insertedCount: batchRes.insertedCount, skippedDuplicateCount };
  }

  if (batchRes.error.code !== '23505') {
    throw new SupabaseWriteError('insert_staging_questions', batchRes.error);
  }

  // Handle concurrent race duplicate (23505) row-by-row so valid rows still stage cleanly
  let insertedCount = 0;
  for (const row of toInsert) {
    const singleRes = await ops.insertSingle(row);
    if (!singleRes.error) {
      if (singleRes.inserted) insertedCount += 1;
    } else if (singleRes.error.code === '23505') {
      skippedDuplicateCount += 1;
    } else {
      throw new SupabaseWriteError('insert_staging_questions', singleRes.error);
    }
  }

  return { insertedCount, skippedDuplicateCount };
}

export async function createLiveSupabaseAdminAdapter(
  env: Record<string, string | undefined> = process.env
): Promise<SupabaseAdminAdapter> {
  const { supabaseUrl, serviceRoleKey } = assertSupabaseEnv(env);
  const { createClient } = await import('@supabase/supabase-js');
  const client = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } });

  return {
    async resolveIdsBySlugs({ examSlugs, sectionSlugs, skillSlugs }) {
      const expandedSkillSlugs = Array.from(
        new Set(skillSlugs.flatMap((s) => [s, resolveLiveSkillSlug(s)]))
      );

      const [examsRes, sectionsRes, directSkillsRes] = await Promise.all([
        client.from('exams').select('id, slug').in('slug', [...examSlugs]),
        client.from('sections').select('id, slug').in('slug', [...sectionSlugs]),
        client.from('skills').select('id, slug, title_ar, section_id').in('slug', expandedSkillSlugs),
      ]);
      if (examsRes.error) throw new SupabaseWriteError('resolve_exams', examsRes.error);
      if (sectionsRes.error) throw new SupabaseWriteError('resolve_sections', sectionsRes.error);
      if (directSkillsRes.error) throw new SupabaseWriteError('resolve_skills', directSkillsRes.error);

      const examIdBySlug: Record<string, string> = {};
      for (const row of examsRes.data ?? []) examIdBySlug[row.slug as string] = row.id as string;

      const sectionIdBySlug: Record<string, string> = {};
      for (const row of sectionsRes.data ?? []) sectionIdBySlug[row.slug as string] = row.id as string;

      const sectionIds = Object.values(sectionIdBySlug);
      let allSectionSkills: Array<{ id: string; slug: string; title_ar?: string | null }> = (
        directSkillsRes.data ?? []
      ).map((r) => ({
        id: r.id as string,
        slug: r.slug as string,
        title_ar: (r.title_ar as string | null) ?? null,
      }));

      if (sectionIds.length > 0) {
        const secSkillsRes = await client
          .from('skills')
          .select('id, slug, title_ar')
          .in('section_id', sectionIds);
        if (!secSkillsRes.error && secSkillsRes.data) {
          allSectionSkills = secSkillsRes.data.map((r) => ({
            id: r.id as string,
            slug: r.slug as string,
            title_ar: (r.title_ar as string | null) ?? null,
          }));
        }
      }

      const skillIdBySlug: Record<string, string> = {};
      for (const row of allSectionSkills) {
        skillIdBySlug[row.slug] = row.id;
      }
      for (const factorySlug of skillSlugs) {
        const matched = matchLiveSkillRecord(factorySlug, allSectionSkills);
        if (matched) {
          skillIdBySlug[factorySlug] = matched.id;
          skillIdBySlug[matched.slug] = matched.id;
        }
      }

      return { examIdBySlug, sectionIdBySlug, skillIdBySlug };
    },

    async insertStagingRowsOnConflictIgnore(rows) {
      return insertStagingRowsWithPartialIndexDedup(rows, {
        async findExistingHashes(hashes) {
          if (hashes.length === 0) return new Set<string>();
          const { data, error } = await client
            .from('questions')
            .select('content_hash')
            .in('content_hash', [...hashes]);
          if (error) throw new SupabaseWriteError('precheck_existing_content_hash', error);
          return new Set(
            (data ?? [])
              .map((r) => (r.content_hash as string | null) ?? '')
              .filter(Boolean)
          );
        },
        async insertBatch(batchRows) {
          const { data, error } = await client
            .from('questions')
            .insert([...batchRows])
            .select('id');
          if (error) return { insertedCount: 0, error };
          return { insertedCount: (data ?? []).length, error: null };
        },
        async insertSingle(row) {
          const { data, error } = await client
            .from('questions')
            .insert(row)
            .select('id');
          if (error) return { inserted: false, error };
          return { inserted: (data ?? []).length > 0, error: null };
        },
      });
    },

    async publishBatchRows(batchId, protectedIds) {
      const { data, error } = await client
        .from('questions')
        .update({ is_active: true, is_published: true, retired_at: null })
        .eq('batch_id', batchId)
        .not('id', 'in', `(${protectedIds.join(',')})`)
        .select('id');
      if (error) throw new SupabaseWriteError('publish_batch_questions', error);
      return (data ?? []).length;
    },

    async rollbackBatchRows(batchId, retiredAtIso, protectedIds) {
      const { data, error } = await client
        .from('questions')
        .update({ is_active: false, is_published: false, retired_at: retiredAtIso })
        .eq('batch_id', batchId)
        .not('id', 'in', `(${protectedIds.join(',')})`)
        .select('id');
      if (error) throw new SupabaseWriteError('rollback_batch_questions', error);
      return (data ?? []).length;
    },

    async getBatchVisibilityCounts(batchId) {
      const { data, error } = await client
        .from('questions')
        .select('id, is_active, is_published, retired_at')
        .eq('batch_id', batchId);
      if (error) throw new SupabaseWriteError('verify_batch_visibility', error);
      const rows = data ?? [];
      const visibleCount = rows.filter(
        (r) => r.is_active === true && r.is_published === true && r.retired_at === null
      ).length;
      return {
        batchId,
        totalInBatch: rows.length,
        visibleCount,
        hiddenCount: rows.length - visibleCount,
      };
    },
  };
}

export async function writeStagingToSupabase(
  batchId: string,
  items: ReadonlyArray<ProcessedItem>,
  options: SupabaseStagingOptions = {}
): Promise<SupabaseStagingWriteResult> {
  if (!batchId.trim()) throw new Error('batchId is required');
  const write = options.write === true;
  const env = options.env ?? process.env;
  const examSlugFn = options.examSlugForSubject ?? defaultExamSlugForSubject;
  const sectionSlugFn = options.sectionSlugForSkill ?? defaultSectionSlugForSkill;

  if (write) {
    assertSupabaseEnv(env);
  }

  const readyItems = items.filter((i) => i.status === 'staged_ready' && Boolean(i.card.answer));
  const blockedCount = items.length - readyItems.length;

  const examSlugs = Array.from(new Set(readyItems.map((i) => examSlugFn(i.card.subject))));
  const sectionSlugs = Array.from(new Set(readyItems.map((i) => sectionSlugFn(i.card.skillSlug))));
  const skillSlugs = Array.from(new Set(readyItems.map((i) => i.card.skillSlug)));

  const adapter = options.adapter ?? (write ? await createLiveSupabaseAdminAdapter(env) : null);
  const resolved: LiveSlugIds = adapter
    ? await adapter.resolveIdsBySlugs({ examSlugs, sectionSlugs, skillSlugs })
    : {
        examIdBySlug: Object.fromEntries(examSlugs.map((s) => [s, `<live-exam:${s}>`])),
        sectionIdBySlug: Object.fromEntries(sectionSlugs.map((s) => [s, `<live-section:${s}>`])),
        skillIdBySlug: Object.fromEntries(skillSlugs.map((s) => [s, `<live-skill:${s}>`])),
      };

  const previewRows: StagingQuestionRow[] = [];
  const quarantinedUnmapped: Array<{
    rawId: string;
    factorySlug: string;
    mappedLiveSlug: string;
    reason: string;
  }> = [];

  for (const item of readyItems) {
    const examSlug = examSlugFn(item.card.subject);
    const sectionSlug = sectionSlugFn(item.card.skillSlug);
    const mappedLiveSlug = resolveLiveSkillSlug(item.card.skillSlug);
    const examId = resolved.examIdBySlug[examSlug];
    const sectionId = resolved.sectionIdBySlug[sectionSlug];
    const skillId = resolved.skillIdBySlug[item.card.skillSlug] ?? resolved.skillIdBySlug[mappedLiveSlug];

    if (!examId || !sectionId || !skillId) {
      const missing = !examId
        ? `exam '${examSlug}'`
        : !sectionId
          ? `section '${sectionSlug}'`
          : `skill '${item.card.skillSlug}' (mapped '${mappedLiveSlug}')`;
      quarantinedUnmapped.push({
        rawId: item.card.rawId,
        factorySlug: item.card.skillSlug,
        mappedLiveSlug,
        reason: `UNMAPPED_LIVE_SLUG: unresolved ${missing}`,
      });
      continue;
    }

    previewRows.push({
      exam_id: examId,
      section_id: sectionId,
      skill_id: skillId,
      subject: item.card.subject,
      grade_level: item.card.grade,
      concept_id: item.card.conceptId ?? null,
      cognitive_mode: item.card.cognitiveMode,
      question_type: 'mcq',
      difficulty_level: item.card.difficultyLevel,
      target_time_sec: 68,
      stem_ar: item.card.stem,
      option_a: item.card.options.A,
      option_b: item.card.options.B,
      option_c: item.card.options.C,
      option_d: item.card.options.D,
      correct_option: item.card.answer!,
      explanation_ar: item.card.coreSolution || item.card.triggerHint || 'شرح المهارة المعتمدة.',
      core_solution: item.card.coreSolution,
      trigger_hint: item.card.triggerHint,
      distractor_map: item.card.distractorMap,
      media_rel_path: null,
      diagram_svg: item.card.diagramSvg,
      batch_id: batchId,
      is_active: false,
      is_published: false,
      retired_at: null,
      content_hash: item.card.contentHash,
    });
  }

  const totalBlocked = blockedCount + quarantinedUnmapped.length;

  if (!write) {
    return {
      batchId,
      dryRun: true,
      dbWrites: 0,
      insertedCount: 0,
      skippedDuplicateCount: 0,
      blockedCount: totalBlocked,
      quarantinedUnmapped,
      previewRows,
    };
  }

  const writeRes = await adapter!.insertStagingRowsOnConflictIgnore(previewRows);
  return {
    batchId,
    dryRun: false,
    dbWrites: writeRes.insertedCount,
    insertedCount: writeRes.insertedCount,
    skippedDuplicateCount: writeRes.skippedDuplicateCount,
    blockedCount: totalBlocked,
    quarantinedUnmapped,
    previewRows,
  };
}

export interface PublishByBatchParams {
  batchId: string;
  approvedBy: string;
  confirmPublish: boolean;
  write?: boolean;
  deviceQa: DeviceQaGateResult;
  approvalReportReady: boolean;
  env?: Record<string, string | undefined>;
  adapter?: SupabaseAdminAdapter;
}

export interface PublishByBatchResult {
  batchId: string;
  dryRun: boolean;
  status: 'published' | 'dry_run_ready' | 'blocked';
  reason?: string;
  updatedCount: number;
  verification?: BatchVisibilityCounts;
}

export async function publishBatchById(params: PublishByBatchParams): Promise<PublishByBatchResult> {
  if (!params.batchId.trim()) {
    return { batchId: params.batchId, dryRun: !params.write, status: 'blocked', reason: 'batchId is required.', updatedCount: 0 };
  }
  if (!params.confirmPublish || !params.approvedBy.trim()) {
    return {
      batchId: params.batchId,
      dryRun: !params.write,
      status: 'blocked',
      reason: 'Explicit flags --approved-by <name> and --confirm-publish are required.',
      updatedCount: 0,
    };
  }
  if (!params.deviceQa.passed) {
    return {
      batchId: params.batchId,
      dryRun: !params.write,
      status: 'blocked',
      reason: `Device QA gate failed on ${params.deviceQa.failures.length} card(s); batch cannot publish.`,
      updatedCount: 0,
    };
  }
  if (!params.approvalReportReady) {
    return {
      batchId: params.batchId,
      dryRun: !params.write,
      status: 'blocked',
      reason: 'Approval report has unresolved blockers; batch cannot publish.',
      updatedCount: 0,
    };
  }

  if (!params.write) {
    return { batchId: params.batchId, dryRun: true, status: 'dry_run_ready', updatedCount: 0 };
  }

  assertSupabaseEnv(params.env ?? process.env);
  const adapter = params.adapter ?? (await createLiveSupabaseAdminAdapter(params.env ?? process.env));
  const updatedCount = await adapter.publishBatchRows(params.batchId, PROTECTED_QUESTION_IDS);
  const verification = await adapter.getBatchVisibilityCounts(params.batchId);

  return {
    batchId: params.batchId,
    dryRun: false,
    status: 'published',
    updatedCount,
    verification,
  };
}

export interface RollbackByBatchParams {
  batchId: string;
  confirmRollback: boolean;
  write?: boolean;
  env?: Record<string, string | undefined>;
  adapter?: SupabaseAdminAdapter;
}

export interface RollbackByBatchResult {
  batchId: string;
  dryRun: boolean;
  status: 'rolled_back' | 'dry_run_ready' | 'blocked';
  reason?: string;
  updatedCount: number;
  verification?: BatchVisibilityCounts;
}

export async function rollbackBatchById(params: RollbackByBatchParams): Promise<RollbackByBatchResult> {
  if (!params.batchId.trim() || !params.confirmRollback) {
    return {
      batchId: params.batchId,
      dryRun: !params.write,
      status: 'blocked',
      reason: 'Explicit --batch <id> and --confirm-rollback are required.',
      updatedCount: 0,
    };
  }
  if (!params.write) {
    return { batchId: params.batchId, dryRun: true, status: 'dry_run_ready', updatedCount: 0 };
  }

  assertSupabaseEnv(params.env ?? process.env);
  const adapter = params.adapter ?? (await createLiveSupabaseAdminAdapter(params.env ?? process.env));
  const updatedCount = await adapter.rollbackBatchRows(
    params.batchId,
    new Date().toISOString(),
    PROTECTED_QUESTION_IDS
  );
  const verification = await adapter.getBatchVisibilityCounts(params.batchId);

  return {
    batchId: params.batchId,
    dryRun: false,
    status: 'rolled_back',
    updatedCount,
    verification,
  };
}
