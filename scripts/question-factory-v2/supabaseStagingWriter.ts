import type { DeviceQaGateResult } from './deviceQaGate';
import type { ExamKey, ProcessedItem, StagingQuestionRow } from './types';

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

export async function createLiveSupabaseAdminAdapter(
  env: Record<string, string | undefined> = process.env
): Promise<SupabaseAdminAdapter> {
  const { supabaseUrl, serviceRoleKey } = assertSupabaseEnv(env);
  const { createClient } = await import('@supabase/supabase-js');
  const client = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } });

  return {
    async resolveIdsBySlugs({ examSlugs, sectionSlugs, skillSlugs }) {
      const [examsRes, sectionsRes, skillsRes] = await Promise.all([
        client.from('exams').select('id, slug').in('slug', [...examSlugs]),
        client.from('sections').select('id, slug').in('slug', [...sectionSlugs]),
        client.from('skills').select('id, slug').in('slug', [...skillSlugs]),
      ]);
      if (examsRes.error) throw examsRes.error;
      if (sectionsRes.error) throw sectionsRes.error;
      if (skillsRes.error) throw skillsRes.error;

      const examIdBySlug: Record<string, string> = {};
      for (const row of examsRes.data ?? []) examIdBySlug[row.slug as string] = row.id as string;

      const sectionIdBySlug: Record<string, string> = {};
      for (const row of sectionsRes.data ?? []) sectionIdBySlug[row.slug as string] = row.id as string;

      const skillIdBySlug: Record<string, string> = {};
      for (const row of skillsRes.data ?? []) skillIdBySlug[row.slug as string] = row.id as string;

      return { examIdBySlug, sectionIdBySlug, skillIdBySlug };
    },

    async insertStagingRowsOnConflictIgnore(rows) {
      if (rows.length === 0) return { insertedCount: 0, skippedDuplicateCount: 0 };
      const { data, error } = await client
        .from('questions')
        .upsert([...rows], { onConflict: 'content_hash', ignoreDuplicates: true })
        .select('id');
      if (error) throw error;
      const insertedCount = (data ?? []).length;
      return { insertedCount, skippedDuplicateCount: rows.length - insertedCount };
    },

    async publishBatchRows(batchId, protectedIds) {
      const { data, error } = await client
        .from('questions')
        .update({ is_active: true, is_published: true, retired_at: null })
        .eq('batch_id', batchId)
        .not('id', 'in', `(${protectedIds.join(',')})`)
        .select('id');
      if (error) throw error;
      return (data ?? []).length;
    },

    async rollbackBatchRows(batchId, retiredAtIso, protectedIds) {
      const { data, error } = await client
        .from('questions')
        .update({ is_active: false, is_published: false, retired_at: retiredAtIso })
        .eq('batch_id', batchId)
        .not('id', 'in', `(${protectedIds.join(',')})`)
        .select('id');
      if (error) throw error;
      return (data ?? []).length;
    },

    async getBatchVisibilityCounts(batchId) {
      const { data, error } = await client
        .from('questions')
        .select('id, is_active, is_published, retired_at')
        .eq('batch_id', batchId);
      if (error) throw error;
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
  for (const item of readyItems) {
    const examSlug = examSlugFn(item.card.subject);
    const sectionSlug = sectionSlugFn(item.card.skillSlug);
    const examId = resolved.examIdBySlug[examSlug];
    const sectionId = resolved.sectionIdBySlug[sectionSlug];
    const skillId = resolved.skillIdBySlug[item.card.skillSlug];

    if (!examId) throw new Error(`Unresolved live exam slug: '${examSlug}'`);
    if (!sectionId) throw new Error(`Unresolved live section slug: '${sectionSlug}'`);
    if (!skillId) throw new Error(`Unresolved live skill slug: '${item.card.skillSlug}'`);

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

  if (!write) {
    return {
      batchId,
      dryRun: true,
      dbWrites: 0,
      insertedCount: 0,
      skippedDuplicateCount: 0,
      blockedCount,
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
    blockedCount,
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
