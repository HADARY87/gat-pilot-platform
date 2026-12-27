import { describe, expect, it } from 'vitest';
import type { SupabaseAdminAdapter } from '../supabaseStagingWriter';
import type { StagingQuestionRow } from '../types';
import {
  PHYSICS_353_TARGETS,
  runPhysicsCompleteFill,
} from './physicsFillRunner';
import { ALL_PHYSICS_GENERATOR_SLUGS, hasPhysicsGenerator } from './physicsGeneratorsAll';
import { generateDiscoveryQueries } from './queryBank';

describe('Tahsili Physics Complete 353 Fill', () => {
  it('covers all 32 physics skills in queryBank (Arabic + English) and has zero generator gaps', () => {
    expect(ALL_PHYSICS_GENERATOR_SLUGS).toHaveLength(41);
    for (const target of PHYSICS_353_TARGETS) {
      expect(hasPhysicsGenerator(target.skillSlug)).toBe(true);
      const q = generateDiscoveryQueries({ exam: 'tahsili', section: 'physics', skillSlug: target.skillSlug });
      expect(q.some((x) => x.language === 'ar')).toBe(true);
      expect(q.some((x) => x.language === 'en')).toBe(true);
    }

    const g10 = PHYSICS_353_TARGETS.filter((t) => t.grade === 10).reduce((s, t) => s + t.targetCount, 0);
    const g11 = PHYSICS_353_TARGETS.filter((t) => t.grade === 11).reduce((s, t) => s + t.targetCount, 0);
    const g12 = PHYSICS_353_TARGETS.filter((t) => t.grade === 12).reduce((s, t) => s + t.targetCount, 0);
    expect(g10).toBe(70);
    expect(g11).toBe(105);
    expect(g12).toBe(178);
    expect(g10 + g11 + g12).toBe(353);
  });

  it('fills remaining 279 physics questions across 6 hidden staging batches with 0 gap, >=40% figure share, and zero auto-publish', async () => {
    // Simulate 74 already published (60 optics/waves + 14 discovery)
    const existing74: Record<string, number> = {
      phys_11_09: 11,
      phys_11_10: 11,
      phys_12_01: 11,
      phys_12_02: 12,
      phys_12_03: 11,
      phys_12_04: 12,
      phys_12_05: 6,
    };
    expect(Object.values(existing74).reduce((a, b) => a + b, 0)).toBe(74);

    const stored = new Map<string, StagingQuestionRow>();
    const mockAdapter: SupabaseAdminAdapter = {
      async resolveIdsBySlugs({ examSlugs, sectionSlugs, skillSlugs }) {
        return {
          examIdBySlug: Object.fromEntries(examSlugs.map((s) => [s, `uuid-exam-${s}`])),
          sectionIdBySlug: Object.fromEntries(sectionSlugs.map((s) => [s, `uuid-sec-${s}`])),
          skillIdBySlug: Object.fromEntries(skillSlugs.map((s) => [s, `uuid-skill-${s}`])),
        };
      },
      async insertStagingRowsOnConflictIgnore(rows) {
        let insertedCount = 0;
        let skippedDuplicateCount = 0;
        for (const r of rows) {
          if (stored.has(r.content_hash)) skippedDuplicateCount += 1;
          else {
            stored.set(r.content_hash, r);
            insertedCount += 1;
          }
        }
        return { insertedCount, skippedDuplicateCount };
      },
      async publishBatchRows() {
        return 0;
      },
      async rollbackBatchRows() {
        return 0;
      },
      async getBatchVisibilityCounts(batchId) {
        return { batchId, totalInBatch: stored.size, visibleCount: 0, hiddenCount: stored.size };
      },
    };

    const report = await runPhysicsCompleteFill({
      write: true,
      existingPublishedBySkill: existing74,
      env: { SUPABASE_URL: 'https://mock.supabase.invalid', SUPABASE_SERVICE_ROLE_KEY: 'mock' },
      supabaseAdapter: mockAdapter,
    });

    expect(report.publishedNow).toBe(false);
    expect(report.missingGenerators).toHaveLength(0);
    expect(report.totalTarget).toBe(353);
    expect(report.totalPublishedExisting).toBe(74);
    expect(report.totalStagedNew).toBe(279);
    expect(report.totalRemainingGap).toBe(0);
    expect(report.batches).toHaveLength(6);

    for (const b of report.batches) {
      expect(b.deviceQaPassed).toBe(true);
      if (b.staged > 0) {
        expect(b.figureShare).toBeGreaterThanOrEqual(0.4);
      }
      expect(b.publishCommand).toContain(`--batch ${b.batchId}`);
    }

    // Verify every staged row is strictly hidden/unpublished
    for (const row of stored.values()) {
      expect(row.is_active).toBe(false);
      expect(row.is_published).toBe(false);
      expect(row.retired_at).toBeNull();
    }
  });

  it('fills all 9 remaining live physics gap skills (phys_fill_gaps_v1 = 90 questions) with 0 gap, >=40% figures, and zero publish', async () => {
    const stored = new Map<string, StagingQuestionRow>();
    const mockAdapter: SupabaseAdminAdapter = {
      async resolveIdsBySlugs({ examSlugs, sectionSlugs, skillSlugs }) {
        return {
          examIdBySlug: Object.fromEntries(examSlugs.map((s) => [s, `uuid-exam-${s}`])),
          sectionIdBySlug: Object.fromEntries(sectionSlugs.map((s) => [s, `uuid-sec-${s}`])),
          skillIdBySlug: Object.fromEntries(skillSlugs.map((s) => [s, `uuid-skill-${s}`])),
        };
      },
      async insertStagingRowsOnConflictIgnore(rows) {
        let insertedCount = 0;
        for (const r of rows) {
          if (!stored.has(r.content_hash)) {
            stored.set(r.content_hash, r);
            insertedCount += 1;
          }
        }
        return { insertedCount, skippedDuplicateCount: rows.length - insertedCount };
      },
      async publishBatchRows() {
        return 0;
      },
      async rollbackBatchRows() {
        return 0;
      },
      async getBatchVisibilityCounts(batchId) {
        return { batchId, totalInBatch: stored.size, visibleCount: 0, hiddenCount: stored.size };
      },
    };

    const report = await runPhysicsCompleteFill({
      groups: ['gaps'],
      write: true,
      env: { SUPABASE_URL: 'https://mock.supabase.invalid', SUPABASE_SERVICE_ROLE_KEY: 'mock' },
      supabaseAdapter: mockAdapter,
    });

    expect(report.publishedNow).toBe(false);
    expect(report.missingGenerators).toHaveLength(0);
    expect(report.totalTarget).toBe(90);
    expect(report.totalStagedNew).toBe(90);
    expect(report.totalRemainingGap).toBe(0);
    expect(report.batches[0].batchId).toBe('phys_fill_gaps_v1');
    expect(report.batches[0].figureShare).toBeGreaterThanOrEqual(0.4);
    expect(report.batches[0].deviceQaPassed).toBe(true);
  });
});
