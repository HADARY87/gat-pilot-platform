import { describe, expect, it } from 'vitest';
import { buildApprovalReport, renderApprovalReportMarkdown } from './approvalReport';
import { buildCoverageReport, evaluateGraphicalQuota } from './coverageMap';
import { runDeviceQaGate } from './deviceQaGate';
import { renderFigureSvg } from './diagramRenderer';
import { extractMimicryDraft } from './mimicryExtractor';
import { DeterministicFixtureSolver, runIndependentSolveGate } from './solveGate';
import {
  publishBatchById,
  rollbackBatchById,
  writeStagingToSupabase,
  type SupabaseAdminAdapter,
} from './supabaseStagingWriter';
import type { CoverageTarget, ProcessedItem, RawIntakeItem, StagingQuestionRow } from './types';
import { validateQuestionCard } from './validators';

function createMockSupabaseAdapter(): {
  adapter: SupabaseAdminAdapter;
  stored: Map<string, StagingQuestionRow & { is_active: boolean; is_published: boolean; retired_at: string | null }>;
} {
  const stored = new Map<
    string,
    StagingQuestionRow & { is_active: boolean; is_published: boolean; retired_at: string | null }
  >();

  const adapter: SupabaseAdminAdapter = {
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
      for (const row of rows) {
        if (stored.has(row.content_hash)) {
          skippedDuplicateCount += 1;
        } else {
          stored.set(row.content_hash, { ...row });
          insertedCount += 1;
        }
      }
      return { insertedCount, skippedDuplicateCount };
    },
    async publishBatchRows(batchId) {
      let count = 0;
      for (const row of stored.values()) {
        if (row.batch_id === batchId) {
          row.is_active = true;
          row.is_published = true;
          row.retired_at = null;
          count += 1;
        }
      }
      return count;
    },
    async rollbackBatchRows(batchId, retiredAtIso) {
      let count = 0;
      for (const row of stored.values()) {
        if (row.batch_id === batchId) {
          row.is_active = false;
          row.is_published = false;
          row.retired_at = retiredAtIso;
          count += 1;
        }
      }
      return count;
    },
    async getBatchVisibilityCounts(batchId) {
      const rows = Array.from(stored.values()).filter((r) => r.batch_id === batchId);
      const visibleCount = rows.filter((r) => r.is_active && r.is_published && r.retired_at === null).length;
      return {
        batchId,
        totalInBatch: rows.length,
        visibleCount,
        hiddenCount: rows.length - visibleCount,
      };
    },
  };

  return { adapter, stored };
}

describe('Question Factory v2 — Stage 3 Display & Automated Publishing', () => {
  it('runs full end-to-end fixture flow: source -> mimicry -> validate -> solve gate -> diagram -> device QA -> stage dry-run -> approval report', async () => {
    const sourceWave: RawIntakeItem = {
      rawId: 'src-yt-wave-01',
      provenance: {
        sourceId: 'tahsili-wameed-physics',
        sourceType: 'youtube',
        sourceName: 'Wameed Physics',
        sourceRef: 'yt:demo123@45s',
        retrievedAt: '2026-12-27T10:00:00Z',
      },
      stem: 'في الشكل المجاور لموجة جيبية سعتها $4$ سم وطولها الموجي $2$ م، ما سعة الموجة وطولها الموجي؟',
      options: { A: '$4$ سم و$2$ م', B: '$2$ سم و$4$ م', C: '$8$ سم و$2$ م', D: '$4$ سم و$1$ م' },
      answer: 'A',
      explanation: 'نقرأ السعة من أقصى إزاحة رأسية والطول الموجي من مسافة دورة كاملة.',
      triggerHint: 'لا تخلط بين السعة والقمة إلى القاع.',
      distractorMap: { B: 'عكس السعة والطول الموجي', C: 'حساب القمة إلى القاع', D: 'أخذ نصف الطول الموجي' },
      skillSlugHint: 'phys_11_09',
      gradeHint: 11,
      figureSpec: { kind: 'sine_wave', title: 'Wave', amplitude: 4, wavelength: 2, unitX: 'm', unitY: 'cm' },
    };

    const mimicry = extractMimicryDraft(sourceWave, {
      customSiblingStem: 'في الشكل المجاور لموجة مستعرضة في حبل، ما سعة الاهتزاز وطول الدورة الكاملة؟',
      customSiblingOptions: { A: '$6$ سم و$3$ م', B: '$3$ سم و$6$ م', C: '$12$ سم و$3$ م', D: '$6$ سم و$1.5$ م' },
    });
    expect(mimicry.status).toBe('draft_ready');

    const card = mimicry.siblingDraft;
    card.figureSpec = { kind: 'sine_wave', title: 'Rope Wave', amplitude: 6, wavelength: 3, unitX: 'm', unitY: 'cm' };
    card.diagramSvg = renderFigureSvg(card.figureSpec);

    const validation = validateQuestionCard(card);
    expect(validation.valid).toBe(true);

    const solveGate = await runIndependentSolveGate(card, new DeterministicFixtureSolver(), { requireTrapNaming: true });
    expect(solveGate.status).toBe('verified');

    const processed: ProcessedItem[] = [{ card, validation, solveGate, status: 'staged_ready' }];
    const targets: CoverageTarget[] = [
      { skillSlug: 'phys_11_09', targetWeight: 1, targetCount: 1, targetFigureShare: 0.5 },
    ];
    const coverage = buildCoverageReport([card], targets);
    const graphicalQuota = evaluateGraphicalQuota(coverage);
    const deviceQa = runDeviceQaGate([card]);
    expect(deviceQa.passed).toBe(true);

    // Stage dry-run (default: zero DB writes)
    const dryStage = await writeStagingToSupabase('phys_stage3_e2e_v1', processed);
    expect(dryStage.dryRun).toBe(true);
    expect(dryStage.dbWrites).toBe(0);
    expect(dryStage.previewRows).toHaveLength(1);
    expect(dryStage.previewRows[0].concept_id).toBeNull();
    expect(dryStage.previewRows[0].is_active).toBe(false);
    expect(dryStage.previewRows[0].is_published).toBe(false);

    // Approval report
    const report = buildApprovalReport({
      batchId: 'phys_stage3_e2e_v1',
      items: processed,
      coverage,
      graphicalQuota,
      deviceQa,
    });
    expect(report.readyForMohamedApproval).toBe(true);
    expect(report.countsByExam.tahsili).toBe(1);
    expect(report.countsBySkill.phys_11_09).toBe(1);
    expect(report.overallFigureShare).toBe(1);
    expect(report.sampleStudentPreviews[0].mobileHtml360).toContain('dir="rtl"');
    expect(renderApprovalReportMarkdown(report)).toContain('Ready for Mohamed approval: **YES**');
  });

  it('requires env vars on --write, resolves slugs live, inserts inactive/unpublished with ON CONFLICT DO NOTHING, and guards publish/rollback', async () => {
    const { adapter, stored } = createMockSupabaseAdapter();
    const cardItem: RawIntakeItem = {
      rawId: 'stage3-ohm-1',
      provenance: { sourceId: 's', sourceType: 'teacher_file', sourceName: 't', sourceRef: 'f:1', retrievedAt: '2026-12-27T00:00:00Z' },
      stem: 'دائرة كهربائية جهدها $12$ فولت ومقاومتها $4$ أوم، ما شدة التيار؟',
      options: { A: '$3$ A', B: '$2$ A', C: '$8$ A', D: '$48$ A' },
      answer: 'A',
      skillSlugHint: 'phys_12_08',
      distractorMap: { B: 'خطأ قسمة', C: 'طرح بدل قسمة', D: 'ضرب بدل قسمة' },
      calcSpec: { formula: 'ohm_current', operands: [12, 4] },
    };

    const mimicry = extractMimicryDraft(cardItem, {
      customSiblingStem: 'في مختبر المدرسة وُصلت مقاومة $4$ أوم ببطارية $12$ فولت، كم يمر من تيار؟',
      customSiblingOptions: cardItem.options,
    });
    const card = mimicry.siblingDraft;
    const processed: ProcessedItem[] = [
      {
        card,
        validation: validateQuestionCard(card),
        solveGate: await runIndependentSolveGate(card, new DeterministicFixtureSolver()),
        status: 'staged_ready',
      },
    ];

    // 1. Missing env vars -> throws on --write
    await expect(
      writeStagingToSupabase('batch_stage3_test', processed, { write: true, env: {}, adapter })
    ).rejects.toThrow(/SUPABASE_URL/);

    // 2. Real --write with mocked Supabase -> resolves slugs, inserts inactive/unpublished
    const fakeEnv = { SUPABASE_URL: 'https://mock.supabase.invalid', SUPABASE_SERVICE_ROLE_KEY: 'mock-key' };
    const write1 = await writeStagingToSupabase('batch_stage3_test', processed, {
      write: true,
      env: fakeEnv,
      adapter,
    });
    expect(write1.insertedCount).toBe(1);
    expect(write1.previewRows[0].exam_id).toBe('uuid-exam-tahsili');
    expect(write1.previewRows[0].section_id).toBe('uuid-sec-tahsili-physics');
    expect(write1.previewRows[0].skill_id).toBe('uuid-skill-phys_12_08');
    expect(stored.size).toBe(1);

    // 3. Duplicate write -> ON CONFLICT (content_hash) DO NOTHING
    const write2 = await writeStagingToSupabase('batch_stage3_test', processed, {
      write: true,
      env: fakeEnv,
      adapter,
    });
    expect(write2.insertedCount).toBe(0);
    expect(write2.skippedDuplicateCount).toBe(1);

    // 4. Device QA gate failure blocks publish
    const failedDeviceQa = runDeviceQaGate([card], { bottomSafePaddingPx: 10, forceOverflowWidthPx: 500 });
    expect(failedDeviceQa.passed).toBe(false);
    const blockedByQa = await publishBatchById({
      batchId: 'batch_stage3_test',
      approvedBy: 'Mohamed',
      confirmPublish: true,
      write: true,
      deviceQa: failedDeviceQa,
      approvalReportReady: true,
      env: fakeEnv,
      adapter,
    });
    expect(blockedByQa.status).toBe('blocked');
    expect(blockedByQa.reason).toContain('Device QA gate failed');

    // 5. Publish with clean Device QA + explicit approval -> verifies visibleCount = 1, hiddenCount = 0
    const cleanDeviceQa = runDeviceQaGate([card]);
    const published = await publishBatchById({
      batchId: 'batch_stage3_test',
      approvedBy: 'Mohamed',
      confirmPublish: true,
      write: true,
      deviceQa: cleanDeviceQa,
      approvalReportReady: true,
      env: fakeEnv,
      adapter,
    });
    expect(published.status).toBe('published');
    expect(published.verification).toEqual({
      batchId: 'batch_stage3_test',
      totalInBatch: 1,
      visibleCount: 1,
      hiddenCount: 0,
    });

    // 6. Rollback by batch_id only -> verifies visibleCount = 0, hiddenCount = 1
    const rolled = await rollbackBatchById({
      batchId: 'batch_stage3_test',
      confirmRollback: true,
      write: true,
      env: fakeEnv,
      adapter,
    });
    expect(rolled.status).toBe('rolled_back');
    expect(rolled.verification).toEqual({
      batchId: 'batch_stage3_test',
      totalInBatch: 1,
      visibleCount: 0,
      hiddenCount: 1,
    });
  });
});
