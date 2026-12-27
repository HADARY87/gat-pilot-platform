import { buildCoverageReport, evaluateGraphicalQuota } from '../coverageMap';
import { runDeviceQaGate } from '../deviceQaGate';
import { resolveLiveSkillSlug } from '../liveSkillSlugMap';
import { DeterministicFixtureSolver, runIndependentSolveGate } from '../solveGate';
import {
  assertSupabaseEnv,
  writeStagingToSupabase,
  type SupabaseAdminAdapter,
} from '../supabaseStagingWriter';
import type { CoverageTarget, ProcessedItem, QuestionCard } from '../types';
import { validateQuestionCard } from '../validators';
import { generateOriginalSiblingWithRetry } from './originalSiblingGenerator';
import { hasPhysicsGenerator } from './physicsGeneratorsAll';

export interface PhysicsSkillTarget extends CoverageTarget {
  grade: 10 | 11 | 12;
  group: PhysicsFillGroupId;
  liveSlug: string;
}

export type PhysicsFillGroupId =
  | 'g10'
  | 'g11_mech'
  | 'g11_therm_waves'
  | 'g12_optics'
  | 'g12_elec_mag'
  | 'g12_modern'
  | 'gaps';

/**
 * Target = 353 approved Tahsili Physics questions weighted by grade:
 * Grade 10 = 70 | Grade 11 = 105 | Grade 12 = 178
 */
export const PHYSICS_353_TARGETS: ReadonlyArray<PhysicsSkillTarget> = [
  // Grade 10 (70)
  { skillSlug: 'phys_10_01', liveSlug: resolveLiveSkillSlug('phys_10_01'), grade: 10, group: 'g10', targetWeight: 0.034, targetCount: 12, targetFigureShare: 0.4 },
  { skillSlug: 'phys_10_02', liveSlug: resolveLiveSkillSlug('phys_10_02'), grade: 10, group: 'g10', targetWeight: 0.034, targetCount: 12, targetFigureShare: 0.5 },
  { skillSlug: 'phys_10_03', liveSlug: resolveLiveSkillSlug('phys_10_03'), grade: 10, group: 'g10', targetWeight: 0.034, targetCount: 12, targetFigureShare: 0.4 },
  { skillSlug: 'phys_10_04', liveSlug: resolveLiveSkillSlug('phys_10_04'), grade: 10, group: 'g10', targetWeight: 0.034, targetCount: 12, targetFigureShare: 0.4 },
  { skillSlug: 'phys_10_05', liveSlug: resolveLiveSkillSlug('phys_10_05'), grade: 10, group: 'g10', targetWeight: 0.031, targetCount: 11, targetFigureShare: 0.4 },
  { skillSlug: 'phys_10_06', liveSlug: resolveLiveSkillSlug('phys_10_06'), grade: 10, group: 'g10', targetWeight: 0.031, targetCount: 11, targetFigureShare: 0.4 },

  // Grade 11 Mechanics (52)
  { skillSlug: 'phys_11_01', liveSlug: resolveLiveSkillSlug('phys_11_01'), grade: 11, group: 'g11_mech', targetWeight: 0.028, targetCount: 10, targetFigureShare: 0.4 },
  { skillSlug: 'phys_11_02', liveSlug: resolveLiveSkillSlug('phys_11_02'), grade: 11, group: 'g11_mech', targetWeight: 0.031, targetCount: 11, targetFigureShare: 0.4 },
  { skillSlug: 'phys_11_03', liveSlug: resolveLiveSkillSlug('phys_11_03'), grade: 11, group: 'g11_mech', targetWeight: 0.028, targetCount: 10, targetFigureShare: 0.4 },
  { skillSlug: 'phys_11_04', liveSlug: resolveLiveSkillSlug('phys_11_04'), grade: 11, group: 'g11_mech', targetWeight: 0.028, targetCount: 10, targetFigureShare: 0.4 },
  { skillSlug: 'phys_11_05', liveSlug: resolveLiveSkillSlug('phys_11_05'), grade: 11, group: 'g11_mech', targetWeight: 0.031, targetCount: 11, targetFigureShare: 0.4 },

  // Grade 11 Thermal, Fluids & Waves (53)
  { skillSlug: 'phys_11_06', liveSlug: resolveLiveSkillSlug('phys_11_06'), grade: 11, group: 'g11_therm_waves', targetWeight: 0.028, targetCount: 10, targetFigureShare: 0.4 },
  { skillSlug: 'phys_11_07', liveSlug: resolveLiveSkillSlug('phys_11_07'), grade: 11, group: 'g11_therm_waves', targetWeight: 0.031, targetCount: 11, targetFigureShare: 0.4 },
  { skillSlug: 'phys_11_08', liveSlug: resolveLiveSkillSlug('phys_11_08'), grade: 11, group: 'g11_therm_waves', targetWeight: 0.028, targetCount: 10, targetFigureShare: 0.4 },
  { skillSlug: 'phys_11_09', liveSlug: resolveLiveSkillSlug('phys_11_09'), grade: 11, group: 'g11_therm_waves', targetWeight: 0.031, targetCount: 11, targetFigureShare: 0.5 },
  { skillSlug: 'phys_11_10', liveSlug: resolveLiveSkillSlug('phys_11_10'), grade: 11, group: 'g11_therm_waves', targetWeight: 0.031, targetCount: 11, targetFigureShare: 0.4 },

  // Grade 12 Optics (57)
  { skillSlug: 'phys_12_01', liveSlug: resolveLiveSkillSlug('phys_12_01'), grade: 12, group: 'g12_optics', targetWeight: 0.031, targetCount: 11, targetFigureShare: 0.4 },
  { skillSlug: 'phys_12_02', liveSlug: resolveLiveSkillSlug('phys_12_02'), grade: 12, group: 'g12_optics', targetWeight: 0.034, targetCount: 12, targetFigureShare: 0.5 },
  { skillSlug: 'phys_12_03', liveSlug: resolveLiveSkillSlug('phys_12_03'), grade: 12, group: 'g12_optics', targetWeight: 0.031, targetCount: 11, targetFigureShare: 0.4 },
  { skillSlug: 'phys_12_04', liveSlug: resolveLiveSkillSlug('phys_12_04'), grade: 12, group: 'g12_optics', targetWeight: 0.034, targetCount: 12, targetFigureShare: 0.5 },
  { skillSlug: 'phys_12_05', liveSlug: resolveLiveSkillSlug('phys_12_05'), grade: 12, group: 'g12_optics', targetWeight: 0.031, targetCount: 11, targetFigureShare: 0.4 },

  // Grade 12 Electricity & Magnetism (79)
  { skillSlug: 'phys_12_06', liveSlug: resolveLiveSkillSlug('phys_12_06'), grade: 12, group: 'g12_elec_mag', targetWeight: 0.031, targetCount: 11, targetFigureShare: 0.4 },
  { skillSlug: 'phys_12_07', liveSlug: resolveLiveSkillSlug('phys_12_07'), grade: 12, group: 'g12_elec_mag', targetWeight: 0.031, targetCount: 11, targetFigureShare: 0.4 },
  { skillSlug: 'phys_12_08', liveSlug: resolveLiveSkillSlug('phys_12_08'), grade: 12, group: 'g12_elec_mag', targetWeight: 0.034, targetCount: 12, targetFigureShare: 0.5 },
  { skillSlug: 'phys_12_09', liveSlug: resolveLiveSkillSlug('phys_12_09'), grade: 12, group: 'g12_elec_mag', targetWeight: 0.034, targetCount: 12, targetFigureShare: 0.5 },
  { skillSlug: 'phys_12_10', liveSlug: resolveLiveSkillSlug('phys_12_10'), grade: 12, group: 'g12_elec_mag', targetWeight: 0.031, targetCount: 11, targetFigureShare: 0.4 },
  { skillSlug: 'phys_12_11', liveSlug: resolveLiveSkillSlug('phys_12_11'), grade: 12, group: 'g12_elec_mag', targetWeight: 0.031, targetCount: 11, targetFigureShare: 0.4 },
  { skillSlug: 'phys_12_12', liveSlug: resolveLiveSkillSlug('phys_12_12'), grade: 12, group: 'g12_elec_mag', targetWeight: 0.031, targetCount: 11, targetFigureShare: 0.4 },

  // Grade 12 Modern & Nuclear (42)
  { skillSlug: 'phys_12_13', liveSlug: resolveLiveSkillSlug('phys_12_13'), grade: 12, group: 'g12_modern', targetWeight: 0.031, targetCount: 11, targetFigureShare: 0.4 },
  { skillSlug: 'phys_12_14', liveSlug: resolveLiveSkillSlug('phys_12_14'), grade: 12, group: 'g12_modern', targetWeight: 0.031, targetCount: 11, targetFigureShare: 0.4 },
  { skillSlug: 'phys_12_15', liveSlug: resolveLiveSkillSlug('phys_12_15'), grade: 12, group: 'g12_modern', targetWeight: 0.028, targetCount: 10, targetFigureShare: 0.4 },
  { skillSlug: 'phys_12_16', liveSlug: resolveLiveSkillSlug('phys_12_16'), grade: 12, group: 'g12_modern', targetWeight: 0.028, targetCount: 10, targetFigureShare: 0.4 },
];

/**
 * 9 specialized live Supabase physics skills (`c09, c19, c26, c27, c31, c32, c34, c35, phys_12_08`)
 * staged in `phys_fill_gaps_v1` (target 10 each = 90 questions) so ZERO live physics skills remain empty.
 */
export const PHYSICS_GAP_TARGETS: ReadonlyArray<PhysicsSkillTarget> = [
  { skillSlug: 'phys_impulse_collisions', liveSlug: resolveLiveSkillSlug('phys_impulse_collisions'), grade: 11, group: 'gaps', targetWeight: 0.02, targetCount: 10, targetFigureShare: 0.4 },
  { skillSlug: 'phys_capacitors', liveSlug: resolveLiveSkillSlug('phys_capacitors'), grade: 12, group: 'gaps', targetWeight: 0.02, targetCount: 10, targetFigureShare: 0.4 },
  { skillSlug: 'phys_bernoulli', liveSlug: resolveLiveSkillSlug('phys_bernoulli'), grade: 11, group: 'gaps', targetWeight: 0.02, targetCount: 10, targetFigureShare: 0.4 },
  { skillSlug: 'phys_relativity', liveSlug: resolveLiveSkillSlug('phys_relativity'), grade: 12, group: 'gaps', targetWeight: 0.02, targetCount: 10, targetFigureShare: 0.4 },
  { skillSlug: 'phys_nuclear_reactions', liveSlug: resolveLiveSkillSlug('phys_nuclear_reactions'), grade: 12, group: 'gaps', targetWeight: 0.02, targetCount: 10, targetFigureShare: 0.4 },
  { skillSlug: 'phys_particles', liveSlug: resolveLiveSkillSlug('phys_particles'), grade: 12, group: 'gaps', targetWeight: 0.02, targetCount: 10, targetFigureShare: 0.4 },
  { skillSlug: 'phys_gas_expansion', liveSlug: resolveLiveSkillSlug('phys_gas_expansion'), grade: 11, group: 'gaps', targetWeight: 0.02, targetCount: 10, targetFigureShare: 0.4 },
  { skillSlug: 'phys_magnification', liveSlug: resolveLiveSkillSlug('phys_magnification'), grade: 12, group: 'gaps', targetWeight: 0.02, targetCount: 10, targetFigureShare: 0.4 },
  { skillSlug: 'phys_quantum_atom', liveSlug: resolveLiveSkillSlug('phys_quantum_atom'), grade: 12, group: 'gaps', targetWeight: 0.02, targetCount: 10, targetFigureShare: 0.4 },
];

export const ALL_PHYSICS_TARGETS: ReadonlyArray<PhysicsSkillTarget> = [
  ...PHYSICS_353_TARGETS,
  ...PHYSICS_GAP_TARGETS,
];

export const PHYSICS_FILL_GROUPS: ReadonlyArray<PhysicsFillGroupId> = [
  'g10',
  'g11_mech',
  'g11_therm_waves',
  'g12_optics',
  'g12_elec_mag',
  'g12_modern',
];

export interface PhysicsBatchSummary {
  group: PhysicsFillGroupId;
  batchId: string;
  targetDelta: number;
  validated: number;
  staged: number;
  skippedDuplicates: number;
  quarantined: number;
  figureShare: number;
  graphicalQuotaPassed: boolean;
  deviceQaPassed: boolean;
  quarantineReasons: Record<string, number>;
  publishCommand: string;
  rollbackCommand: string;
}

export interface PhysicsSkillCoverageEntry {
  skillSlug: string;
  liveSlug: string;
  grade: 10 | 11 | 12;
  publishedExisting: number;
  stagedNew: number;
  target: number;
  gap: number;
  figureShare: number;
}

export interface PhysicsFillCompleteReport {
  dryRun: boolean;
  publishedNow: false;
  totalTarget: number;
  totalPublishedExisting: number;
  totalStagedNew: number;
  totalRemainingGap: number;
  missingGenerators: string[];
  batches: PhysicsBatchSummary[];
  coverageTable: PhysicsSkillCoverageEntry[];
}

export interface RunPhysicsFillOptions {
  groups?: ReadonlyArray<PhysicsFillGroupId>;
  write?: boolean;
  existingPublishedBySkill?: Record<string, number>;
  env?: Record<string, string | undefined>;
  supabaseAdapter?: SupabaseAdminAdapter;
}

async function fetchLivePublishedPhysicsCounts(
  env: Record<string, string | undefined>
): Promise<Record<string, number>> {
  const { supabaseUrl, serviceRoleKey } = assertSupabaseEnv(env);
  const { createClient } = await import('@supabase/supabase-js');
  const client = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } });

  const { data: secData } = await client
    .from('sections')
    .select('id')
    .eq('slug', 'tahsili-physics')
    .limit(1);
  const sectionId = secData?.[0]?.id as string | undefined;
  if (!sectionId) return {};

  const [{ data: skills }, { data: questions }] = await Promise.all([
    client.from('skills').select('id, slug').eq('section_id', sectionId),
    client
      .from('questions')
      .select('skill_id')
      .eq('section_id', sectionId)
      .eq('is_active', true)
      .eq('is_published', true)
      .is('retired_at', null),
  ]);

  const slugBySkillId = new Map<string, string>();
  for (const s of skills ?? []) slugBySkillId.set(s.id as string, s.slug as string);

  const countByLiveSlug: Record<string, number> = {};
  for (const q of questions ?? []) {
    const liveSlug = slugBySkillId.get(q.skill_id as string);
    if (liveSlug) countByLiveSlug[liveSlug] = (countByLiveSlug[liveSlug] ?? 0) + 1;
  }

  // Distribute live counts back across factory slugs sharing a live slug
  const result: Record<string, number> = {};
  const remainingByLive: Record<string, number> = { ...countByLiveSlug };
  for (const t of ALL_PHYSICS_TARGETS) {
    const avail = remainingByLive[t.liveSlug] ?? 0;
    const assigned = Math.min(avail, t.targetCount);
    result[t.skillSlug] = assigned;
    remainingByLive[t.liveSlug] = Math.max(0, avail - assigned);
  }
  return result;
}

export async function runPhysicsCompleteFill(
  options: RunPhysicsFillOptions = {}
): Promise<PhysicsFillCompleteReport> {
  const isWrite = options.write === true;
  const env = options.env ?? process.env;
  if (isWrite) {
    assertSupabaseEnv(env);
  }

  const selectedGroups = options.groups && options.groups.length > 0 ? options.groups : PHYSICS_FILL_GROUPS;
  const activeTargetPool = ALL_PHYSICS_TARGETS.filter((t) => selectedGroups.includes(t.group));
  const missingGenerators = activeTargetPool.map((t) => t.skillSlug).filter((s) => !hasPhysicsGenerator(s));
  const existingMap =
    options.existingPublishedBySkill ??
    (isWrite && !options.supabaseAdapter ? await fetchLivePublishedPhysicsCounts(env) : {});
  const solver = new DeterministicFixtureSolver();
  const globalSeenHashes = new Set<string>();

  const batches: PhysicsBatchSummary[] = [];
  const stagedBySkill = new Map<string, number>();
  const figuresBySkill = new Map<string, number>();

  for (const group of selectedGroups) {
    const batchId = `phys_fill_${group}_v1`;
    const groupTargets = ALL_PHYSICS_TARGETS.filter((t) => t.group === group);
    const items: ProcessedItem[] = [];
    const cards: QuestionCard[] = [];
    const quarantineReasons: Record<string, number> = {};
    let targetDelta = 0;
    let quarantined = 0;

    for (const target of groupTargets) {
      const existing = existingMap[target.skillSlug] ?? 0;
      const needed = Math.max(0, target.targetCount - existing);
      targetDelta += needed;

      let generatedForSkill = 0;
      let seed = 0;
      while (generatedForSkill < needed && seed < needed * 4 + 20) {
        const currentSeed = seed;
        seed += 1;

        const gen = await generateOriginalSiblingWithRetry(
          {
            rawId: `${batchId}-${target.skillSlug}-${currentSeed}`,
            provenance: {
              sourceId: 'physics-fill-blueprint',
              sourceType: 'official',
              sourceName: 'Al-Safwa Tahsili Physics Blueprint',
              sourceRef: `blueprint:${target.skillSlug}#${currentSeed}`,
              retrievedAt: '2026-12-27T00:00:00Z',
            },
            stem: `نمط تدريبي أصيل لمهارة ${target.skillSlug} رقم ${currentSeed}`,
            options: {},
            skillSlugHint: target.skillSlug,
            subjectHint: 'physics',
            gradeHint: target.grade,
          },
          {
            seedIndex: currentSeed,
            maxAttempts: 3,
            similarityThreshold: 0.72,
            minSkillConfidence: 0.65,
            sectionHint: 'physics',
            env: options.env,
          }
        );

        const v = validateQuestionCard(gen.card, { minSkillConfidence: 0.65, seenHashes: globalSeenHashes });
        if (v.issues.some((i) => i.code === 'DUPLICATE_CONTENT_HASH')) {
          continue;
        }

        const solveGate = await runIndependentSolveGate(gen.card, solver, { requireTrapNaming: true });
        if (gen.status === 'quarantined' || !v.valid || solveGate.status !== 'verified') {
          quarantined += 1;
          for (const r of gen.quarantineReasons) quarantineReasons[r] = (quarantineReasons[r] ?? 0) + 1;
          for (const i of v.issues) quarantineReasons[i.code] = (quarantineReasons[i.code] ?? 0) + 1;
          if (solveGate.status !== 'verified') quarantineReasons['SOLVE_GATE'] = (quarantineReasons['SOLVE_GATE'] ?? 0) + 1;
          continue;
        }

        generatedForSkill += 1;
        cards.push(gen.card);
        items.push({ card: gen.card, validation: v, solveGate, status: 'staged_ready' });
        stagedBySkill.set(target.skillSlug, (stagedBySkill.get(target.skillSlug) ?? 0) + 1);
        if (gen.card.figureSpec || gen.card.diagramSvg) {
          figuresBySkill.set(target.skillSlug, (figuresBySkill.get(target.skillSlug) ?? 0) + 1);
        }
      }
    }

    const stageRes = await writeStagingToSupabase(batchId, items, {
      write: isWrite,
      env: options.env,
      adapter: options.supabaseAdapter,
    });

    const cov = buildCoverageReport(cards, groupTargets);
    const quota = evaluateGraphicalQuota(cov);
    const deviceQa = runDeviceQaGate(cards);
    const figCount = cards.filter((c) => Boolean(c.figureSpec || c.diagramSvg)).length;
    const figureShare = cards.length > 0 ? Number((figCount / cards.length).toFixed(2)) : 0;

    batches.push({
      group,
      batchId,
      targetDelta,
      validated: items.length,
      staged: isWrite ? stageRes.insertedCount : items.length,
      skippedDuplicates: stageRes.skippedDuplicateCount,
      quarantined: quarantined + stageRes.quarantinedUnmapped.length,
      figureShare,
      graphicalQuotaPassed: quota.passed,
      deviceQaPassed: deviceQa.passed,
      quarantineReasons,
      publishCommand: `npm run factory -- publish --batch ${batchId} --approved-by "Mohamed" --confirm-publish --write`,
      rollbackCommand: `npm run factory -- rollback --batch ${batchId} --confirm-rollback --write`,
    });
  }

  const coverageTable: PhysicsSkillCoverageEntry[] = activeTargetPool.map((t) => {
    const publishedExisting = existingMap[t.skillSlug] ?? 0;
    const stagedNew = stagedBySkill.get(t.skillSlug) ?? 0;
    const figs = figuresBySkill.get(t.skillSlug) ?? 0;
    const gap = Math.max(0, t.targetCount - (publishedExisting + stagedNew));
    return {
      skillSlug: t.skillSlug,
      liveSlug: t.liveSlug,
      grade: t.grade,
      publishedExisting,
      stagedNew,
      target: t.targetCount,
      gap,
      figureShare: stagedNew > 0 ? Number((figs / stagedNew).toFixed(2)) : 0,
    };
  });

  return {
    dryRun: !isWrite,
    publishedNow: false,
    totalTarget: activeTargetPool.reduce((s, t) => s + t.targetCount, 0),
    totalPublishedExisting: coverageTable.reduce((s, r) => s + r.publishedExisting, 0),
    totalStagedNew: coverageTable.reduce((s, r) => s + r.stagedNew, 0),
    totalRemainingGap: coverageTable.reduce((s, r) => s + r.gap, 0),
    missingGenerators,
    batches,
    coverageTable,
  };
}
