import { describe, expect, it } from 'vitest';
import { buildCoverageReport } from './coverageMap';
import { computeStemSimilarity, extractMimicryDraft } from './mimicryExtractor';
import { normalizeRawItem } from './normalizer';
import { classifySkillWithEvidence } from './skillClassifier';
import { CURATED_SAUDI_EXAM_SOURCES, SourceRegistry } from './sourceRegistry';
import type { CoverageTarget, RawIntakeItem } from './types';
import { validateQuestionCard } from './validators';

function prov(id: string) {
  return {
    sourceId: id,
    sourceType: 'youtube' as const,
    sourceName: 'Stage 1 Fixture',
    sourceRef: `fixture:${id}`,
    retrievedAt: '2026-12-27T00:00:00Z',
  };
}

describe('Question Factory v2 — Stage 1 Modifications', () => {
  it('seeds curated GAT quant/verbal, Tahsili (4 subjects + channels), and STEP sources all disabled pending approval', () => {
    const registry = new SourceRegistry(CURATED_SAUDI_EXAM_SOURCES);
    const all = registry.list();
    expect(all.length).toBeGreaterThanOrEqual(19);
    expect(all.every((s) => s.enabled === false)).toBe(true);
    expect(all.every((s) => s.rightsNote === 'pattern/mimicry reference only, no verbatim copying')).toBe(true);
    expect(all.every((s) => Boolean(s.exam && s.section && s.updateCadence && s.skillsCovered?.length))).toBe(true);

    const names = all.map((s) => s.name).join(' | ');
    for (const expected of [
      'Fahad Al-Tamimi',
      'Emad Al-Jaziri',
      'Al-Munsif',
      'Mazalla Quant',
      'Sahab',
      'Ghasham',
      'Ihab Abdelazim',
      'Mazalla Verbal',
      'Nasser Abdulkarim — Tahsili Math',
      'Nasser Abdulkarim — Tahsili Physics',
      'Nasser Abdulkarim — Tahsili Chemistry',
      'Nasser Abdulkarim — Tahsili Biology',
      'Einstein',
      'Rakan Ali',
      'Mohandisat Al-Tahsili',
      'Dabour',
      'Wameed Physics',
      'STEP',
    ]) {
      expect(names).toContain(expected);
    }
  });

  it('classifies fixtures across GAT quant, GAT verbal, STEP, and Tahsili with evidence words and witness flag', () => {
    const fixtures: ReadonlyArray<{ raw: RawIntakeItem; expectedSlug: string }> = [
      {
        raw: {
          rawId: 'gat-q-1',
          provenance: prov('gat-q'),
          stem: 'احسب قيمة الخصم إذا كانت النسبة المئوية للخصم $20\\%$ من السعر الأصلي $200$ ريال.',
          options: { A: '$40$ ريال', B: '$20$ ريال', C: '$160$ ريال', D: '$180$ ريال' },
          answer: 'A',
        },
        expectedSlug: 'quant-percentages',
      },
      {
        raw: {
          rawId: 'gat-v-1',
          provenance: prov('gat-v'),
          stem: 'في سؤال التناظر اللفظي اختر الزوج ذو العلاقة المشابهة: عرين : أسد',
          options: { A: 'خلية : نحل', B: 'سماء : نجم', C: 'كتاب : ورق', D: 'قلم : حبر' },
          answer: 'A',
        },
        expectedSlug: 'gat-analogy',
      },
      {
        raw: {
          rawId: 'step-g-1',
          provenance: prov('step-g'),
          stem: 'Choose the correct verb tense in this conditional clause: If she had studied, she ___ passed.',
          options: { A: 'would have', B: 'will have', C: 'has', D: 'had' },
          answer: 'A',
        },
        expectedSlug: 'step-grammar-core',
      },
      {
        raw: {
          rawId: 'tahsili-p-1',
          provenance: prov('tahsili-p'),
          stem: 'موجة ترددها $5$ هرتز وطول موجي $2$ متر، ما سرعتها؟',
          options: { A: '$10$ م/ث', B: '$2.5$ م/ث', C: '$7$ م/ث', D: '$0.4$ م/ث' },
          answer: 'A',
        },
        expectedSlug: 'phys_11_09',
      },
    ];

    for (const f of fixtures) {
      const res = classifySkillWithEvidence(f.raw);
      expect(res.skillSlug).toBe(f.expectedSlug);
      expect(res.evidenceWords.length).toBeGreaterThanOrEqual(2);
      expect(res.ambiguous).toBe(false);
      expect(res.isWitnessQuestion).toBe(true);
    }
  });

  it('quarantines ambiguous multi-skill stems with candidate skills list', () => {
    const ambiguousItem: RawIntakeItem = {
      rawId: 'amb-1',
      provenance: prov('amb'),
      stem: 'تفاعل حمض مع إنزيم داخل خلية حية',
      options: { A: 'أ', B: 'ب', C: 'ج', D: 'د' },
      answer: 'A',
      distractorMap: { B: 'خطأ', C: 'خطأ', D: 'خطأ' },
    };

    const card = normalizeRawItem(ambiguousItem);
    expect(card.skillAmbiguous).toBe(true);
    expect((card.candidateSkills ?? []).length).toBeGreaterThanOrEqual(2);
    const validation = validateQuestionCard(card);
    expect(validation.valid).toBe(false);
    expect(validation.issues.some((i) => i.code === 'AMBIGUOUS_SKILL_LINK')).toBe(true);
  });

  it('mimicry extractor quarantines verbatim/near-verbatim copy and approves original sibling with changed context', () => {
    const sourceRaw: RawIntakeItem = {
      rawId: 'comm-src-1',
      provenance: prov('gat-quant-almoasser'),
      stem: 'اشترى تاجر سلعة بسعر $200$ ريال وباعها بخصم $20\\%$، ما مقدار الخصم؟',
      options: { A: '$40$', B: '$20$', C: '$160$', D: '$180$' },
      answer: 'A',
      triggerHint: 'لا تخلط بين مقدار الخصم والسعر بعد الخصم.',
    };

    // Verbatim copy -> quarantined!
    const verbatim = extractMimicryDraft(sourceRaw, {
      customSiblingStem: sourceRaw.stem,
    });
    expect(verbatim.similarityToSource).toBe(1);
    expect(verbatim.status).toBe('quarantined');
    expect(verbatim.quarantineReasons.some((r) => r.includes('TOO_SIMILAR_TO_SOURCE'))).toBe(true);

    // Original sibling with changed context & numbers -> draft_ready!
    const original = extractMimicryDraft(sourceRaw, {
      customSiblingStem: 'خُفّض اشتراك نادٍ رياضي بنسبة $15\\%$ من قيمته البالغة $400$ ريال، كم يوفّر المشترك؟',
      customSiblingOptions: { A: '$60$', B: '$340$', C: '$45$', D: '$15$' },
    });
    expect(computeStemSimilarity(sourceRaw.stem, original.siblingDraft.stem)).toBeLessThan(0.72);
    expect(original.status).toBe('draft_ready');
    expect(original.pattern.skillSlug).toBe('quant-percentages');
  });

  it('tracks per-skill graphical quota share and figure gap in coverage report and enforces figure_spec for tables/graphs', () => {
    const targets: CoverageTarget[] = [
      { skillSlug: 'phys_11_09', targetWeight: 0.5, targetCount: 4, targetFigureShare: 0.5 },
      { skillSlug: 'gat-analogy', targetWeight: 0.5, targetCount: 4, targetFigureShare: 0 },
    ];

    const textWaveCard = normalizeRawItem({
      rawId: 'w-text-1',
      provenance: prov('p'),
      stem: 'موجة ترددها $5$ هرتز وطول موجي $2$ متر، ما سرعتها؟',
      options: { A: '$10$ م/ث', B: '$2.5$ م/ث', C: '$7$ م/ث', D: '$0.4$ م/ث' },
      answer: 'A',
      skillSlugHint: 'phys_11_09',
    });

    const report = buildCoverageReport([textWaveCard], targets);
    const waveRow = report.rows.find((r) => r.skillSlug === 'phys_11_09')!;
    expect(waveRow.figureCount).toBe(0);
    expect(waveRow.actualFigureShare).toBe(0);
    expect(waveRow.targetFigureShare).toBe(0.5);
    expect(waveRow.figureGap).toBe(2);
    expect(report.totalFigureGap).toBe(2);

    // Table reference without figure_spec must fail validation
    const tableMissingSpec = normalizeRawItem({
      rawId: 'tbl-1',
      provenance: prov('p'),
      stem: 'من البيانات في الجدول المجاور، ما متوسط السرعة؟',
      options: { A: '$2$ م/ث', B: '$4$ م/ث', C: '$6$ م/ث', D: '$8$ م/ث' },
      answer: 'B',
      skillSlugHint: 'phys_10_02',
      distractorMap: { A: 'خطأ', C: 'خطأ', D: 'خطأ' },
      figureSpec: null,
    });
    expect(validateQuestionCard(tableMissingSpec).issues.some((i) => i.code === 'MISSING_FIGURE_SPEC')).toBe(true);
  });

  it('enforces cleanliness validators: RTL/LTR direction error, mixed numerals, duplicate options, and unit consistency', () => {
    const dirtyCard = normalizeRawItem({
      rawId: 'dirty-1',
      provenance: prov('p'),
      stem: 'إذا كانت العلاقة v = 10 متر لكل ثانية والزمن ٥ ثوانٍ فما المسافة؟',
      options: { A: '50 م', B: '50 م', C: '25', D: '10 م' },
      answer: 'A',
      skillSlugHint: 'phys_10_02',
      distractorMap: { B: 'خطأ', C: 'خطأ', D: 'خطأ' },
    });

    const res = validateQuestionCard(dirtyCard);
    expect(res.valid).toBe(false);
    const codes = new Set(res.issues.map((i) => i.code));
    expect(codes.has('DIRECTION_ERROR')).toBe(true);
    expect(codes.has('NUMERAL_MIXED')).toBe(true);
    expect(codes.has('DUPLICATE_OPTIONS')).toBe(true);
    expect(codes.has('UNIT_INCONSISTENCY')).toBe(true);
  });
});
