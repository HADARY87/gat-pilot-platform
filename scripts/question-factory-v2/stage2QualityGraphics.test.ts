import { describe, expect, it } from 'vitest';
import { evaluateGraphicalQuota } from './coverageMap';
import { evaluateQuestionDevicePreview } from './devicePreviewHarness';
import { renderFigureSvg } from './diagramRenderer';
import { normalizeRawItem } from './normalizer';
import { runRefineryPipeline } from './pipeline';
import { DeterministicFixtureSolver, runIndependentSolveGate } from './solveGate';
import { InMemoryStagingWriter } from './stagingWriter';
import type { CoverageTarget, FigureSpec, RawIntakeItem } from './types';
import { validateQuestionCard } from './validators';

function prov(id: string) {
  return {
    sourceId: id,
    sourceType: 'teacher_file' as const,
    sourceName: 'Stage 2 Golden Fixture',
    sourceRef: `fixture:stage2#${id}`,
    retrievedAt: '2026-12-27T00:00:00Z',
  };
}

function resolver() {
  return {
    examId: '9b62f663-4008-4e14-966a-08245201e714',
    sectionIdForSkill: (slug: string) => (slug.startsWith('step') ? 'sec-step' : 'sec-tahsili'),
    skillIdForSkill: (slug: string) => `skill-${slug}`,
  };
}

describe('Question Factory v2 — Stage 2 Quality & Graphics', () => {
  it('renders all 11 newly added SVG templates + parallel circuit with exact figure_spec values and mobile legibility', () => {
    const specs: ReadonlyArray<{ spec: FigureSpec; tokens: string[] }> = [
      { spec: { kind: 'geometry_triangle', title: 'Right Triangle', sideA: 6, sideB: 8, sideC: 10, rightAngle: true, unit: 'cm' }, tokens: ['6 cm', '8 cm', '10 cm'] },
      { spec: { kind: 'geometry_circle', title: 'Circle Sector', radius: 7, centralAngleDeg: 60, unit: 'cm' }, tokens: ['r = 7 cm', '60°'] },
      { spec: { kind: 'geometry_angles', title: 'Parallel Angles', angleA: 65, angleB: 115, parallelLines: true }, tokens: ['65°', '115°'] },
      { spec: { kind: 'coordinate_graph', title: 'Points', points: [{ label: 'A', x: 2, y: 3 }, { label: 'B', x: -4, y: 1 }] }, tokens: ['A(2,3)', 'B(-4,1)'] },
      { spec: { kind: 'function_graph', title: 'Quadratic', expressionLabel: 'f(x) = x^2 - 4', points: [{ x: -2, y: 0 }, { x: 0, y: -4 }, { x: 2, y: 0 }] }, tokens: ['f(x) = x^2 - 4'] },
      { spec: { kind: 'number_line', title: 'Inequality', min: -5, max: 5, markedValues: [-1, 3], highlightRange: { from: -1, to: 3 } }, tokens: ['-5', '5', '-1', '3'] },
      { spec: { kind: 'data_table', title: 'Speed Table', headers: ['Time', 'Dist'], rows: [['2 s', '10 m'], ['4 s', '20 m']] }, tokens: ['Time', 'Dist', '10 m', '20 m'] },
      { spec: { kind: 'venn_diagram', title: 'Clubs', labelA: 'Math', labelB: 'Physics', onlyA: 12, both: 5, onlyB: 8, outside: 3 }, tokens: ['Math', 'Physics', '12', '5', '8', 'outside: 3'] },
      { spec: { kind: 'probability_tree', title: 'Coins', rootLabel: 'Start', branches: [{ label: 'H', probability: '1/2', children: [{ label: 'H', probability: '1/2' }] }, { label: 'T', probability: '1/2' }] }, tokens: ['Start', '1/2', 'H', 'T'] },
      { spec: { kind: 'chemistry_apparatus', title: 'Titration', apparatus: 'flask', reagentLabel: 'HCl', volumeMl: 50, temperatureC: 25, phValue: 2 }, tokens: ['HCl', '50 mL', '25 °C', 'pH=2'] },
      { spec: { kind: 'biology_diagram', title: 'Animal Cell', organOrCell: 'Cell', labels: [{ part: 'Nucleus', role: 'DNA' }, { part: 'Mitochondria', role: 'ATP' }] }, tokens: ['Cell', 'Nucleus', 'DNA', 'Mitochondria', 'ATP'] },
      { spec: { kind: 'circuit', title: 'Parallel Circuit', voltageV: 24, resistorOhm: 6, bulbPowerW: 96, layout: 'parallel' }, tokens: ['24 V', '6 ohm', '96 W', 'parallel circuit'] },
    ];

    for (const entry of specs) {
      const svg = renderFigureSvg(entry.spec);
      expect(svg).toContain('<svg');
      expect(svg).toContain('width="100%"');
      for (const tok of entry.tokens) {
        expect(svg).toContain(tok);
      }
    }
  });

  it('enforces graphical quota: batch fails when figure-applicable skills are below target share and passes once met', async () => {
    const targets: CoverageTarget[] = [
      { skillSlug: 'phys_11_09', targetWeight: 0.5, targetCount: 2, targetFigureShare: 0.5 },
      { skillSlug: 'step-grammar-core', targetWeight: 0.5, targetCount: 1, targetFigureShare: 0 },
    ];

    const textOnlyWave: RawIntakeItem = {
      rawId: 'q-wave-text',
      provenance: prov('w1'),
      stem: 'موجة ترددها $5$ هرتز وطول موجي $2$ متر، ما سرعتها؟',
      options: { A: '$10$ م/ث', B: '$2.5$ م/ث', C: '$7$ م/ث', D: '$0.4$ م/ث' },
      answer: 'A',
      skillSlugHint: 'phys_11_09',
      distractorMap: { B: 'قسمة التردد على الطول', C: 'جمع القيمتين', D: 'قلب القانون' },
      calcSpec: { formula: 'product', operands: [5, 2] },
    };

    const stepItem: RawIntakeItem = {
      rawId: 'q-step-1',
      provenance: prov('s1'),
      subjectHint: 'step',
      stem: 'Choose the correct verb tense in this conditional clause: If she had studied, she ___ passed.',
      options: { A: 'would have', B: 'will have', C: 'has', D: 'had' },
      answer: 'A',
      skillSlugHint: 'step-grammar-core',
      distractorMap: { B: 'future conditional trap', C: 'present perfect trap', D: 'past perfect trap' },
    };

    const failRun = await runRefineryPipeline([textOnlyWave, stepItem], {
      batchId: 'quota_fail_batch',
      solver: new DeterministicFixtureSolver(),
      stagingWriter: new InMemoryStagingWriter(resolver()),
      coverageTargets: targets,
      enforceGraphicalQuota: true,
    });

    expect(failRun.graphicalQuota.passed).toBe(false);
    expect(failRun.batchPassed).toBe(false);
    expect(failRun.graphicalQuota.failingSkills[0].skillSlug).toBe('phys_11_09');
    expect(failRun.graphicalQuota.failingSkills[0].figureGap).toBe(1);

    const graphicWave: RawIntakeItem = {
      rawId: 'q-wave-fig',
      provenance: prov('w2'),
      stem: 'في الشكل المجاور، ما سعة الموجة وطولها الموجي؟',
      options: { A: '$4$ سم و$2$ م', B: '$2$ سم و$4$ م', C: '$8$ سم و$2$ م', D: '$4$ سم و$1$ م' },
      answer: 'A',
      skillSlugHint: 'phys_11_09',
      figureSpec: { kind: 'sine_wave', title: 'Wave', amplitude: 4, wavelength: 2, unitX: 'm', unitY: 'cm' },
      distractorMap: { B: 'عكس القيمتين', C: 'مضاعفة السعة', D: 'تنصيف الطول الموجي' },
    };

    const passRun = await runRefineryPipeline([textOnlyWave, graphicWave, stepItem], {
      batchId: 'quota_pass_batch',
      solver: new DeterministicFixtureSolver(),
      stagingWriter: new InMemoryStagingWriter(resolver()),
      coverageTargets: targets,
      enforceGraphicalQuota: true,
    });

    expect(evaluateGraphicalQuota(passRun.coverage).passed).toBe(true);
    expect(passRun.batchPassed).toBe(true);
  });

  it('strengthens independent solve gate with numeric recomputation, uniqueness, and trap naming', async () => {
    const solver = new DeterministicFixtureSolver();

    // Wrong key caught by numeric recomputation (I = V/R = 12/4 = 3 -> option B, but key says A)
    const wrongNumeric = normalizeRawItem({
      rawId: 'ohm-wrong',
      provenance: prov('ohm'),
      stem: 'دائرة جهدها $12$ فولت ومقاومتها $4$ أوم، ما التيار؟',
      options: { A: '$2$ A', B: '$3$ A', C: '$8$ A', D: '$48$ A' },
      answer: 'A',
      skillSlugHint: 'phys_12_08',
      calcSpec: { formula: 'ohm_current', operands: [12, 4] },
      distractorMap: { B: 'صحيح', C: 'طرح الجهد والمقاومة', D: 'ضرب الجهد في المقاومة' },
    });
    const wrongRes = await runIndependentSolveGate(wrongNumeric, solver, { requireTrapNaming: true });
    expect(wrongRes.status).toBe('quarantined');
    expect(wrongRes.recomputedValue).toBe(3);

    // Non-unique answer (two options both equal 3) -> quarantined
    const nonUnique = normalizeRawItem({
      rawId: 'ohm-dup',
      provenance: prov('ohm2'),
      stem: 'دائرة جهدها $12$ فولت ومقاومتها $4$ أوم، ما التيار؟',
      options: { A: '$3$ A', B: '$3.0$ A', C: '$8$ A', D: '$48$ A' },
      answer: 'A',
      skillSlugHint: 'phys_12_08',
      calcSpec: { formula: 'ohm_current', operands: [12, 4] },
      distractorMap: { B: 'مكرر', C: 'طرح', D: 'ضرب' },
    });
    const dupRes = await runIndependentSolveGate(nonUnique, solver);
    expect(dupRes.status).toBe('quarantined');
    expect(dupRes.reason).toContain('unique answer required');
  });

  it('validates direction cleanliness: passes STEP English LTR and quarantines reversed arithmetic & mixed numerals', () => {
    const cleanStep = normalizeRawItem({
      rawId: 'step-ltr-clean',
      provenance: prov('step'),
      subjectHint: 'step',
      stem: 'According to the passage, what is the main idea of paragraph 2?',
      options: { A: 'Energy conservation', B: 'Ocean currents', C: 'Urban transit', D: 'Solar flares' },
      answer: 'A',
      skillSlugHint: 'step-reading-core',
      distractorMap: { B: 'minor detail', C: 'off-topic', D: 'unsupported claim' },
    });
    expect(validateQuestionCard(cleanStep).valid).toBe(true);

    const reversedArith = normalizeRawItem({
      rawId: 'dir-trap-1',
      provenance: prov('dir'),
      stem: 'احسب ناتج المعادلة = 5 + 3 ثم أضف ٤',
      options: { A: '12', B: '10', C: '8', D: '15' },
      answer: 'A',
      skillSlugHint: 'quant-powers',
      distractorMap: { B: 'خطأ جمع', C: 'نسيان الإضافة', D: 'ضرب بدل جمع' },
    });
    const res = validateQuestionCard(reversedArith);
    expect(res.valid).toBe(false);
    const codes = new Set(res.issues.map((i) => i.code));
    expect(codes.has('DIRECTION_ERROR')).toBe(true);
    expect(codes.has('NUMERAL_MIXED')).toBe(true);
  });

  it('device preview harness validates 360px, 768px, 1280px viewports and catches sticky overlap & horizontal scroll', () => {
    const stagedCard = normalizeRawItem({
      rawId: 'preview-1',
      provenance: prov('prev'),
      stem: 'في الشكل المجاور، أوجد وتر المثلث القائم.',
      options: { A: '$10$ سم', B: '$12$ سم', C: '$14$ سم', D: '$8$ سم' },
      answer: 'A',
      skillSlugHint: 'quant-triangles-pythagoras',
      figureSpec: { kind: 'geometry_triangle', title: 'Right Triangle', sideA: 6, sideB: 8, sideC: 10, rightAngle: true, unit: 'cm' },
    });
    stagedCard.diagramSvg = renderFigureSvg(stagedCard.figureSpec!);

    const cleanPreview = evaluateQuestionDevicePreview(stagedCard);
    expect(cleanPreview.allPassed).toBe(true);
    expect(cleanPreview.viewports.map((v) => v.viewportWidth)).toEqual([360, 768, 1280]);
    expect(cleanPreview.viewports.every((v) => v.optionDClearsStickyButton && v.diagramLegible && !v.hasHorizontalScroll)).toBe(true);

    // Deliberately broken layout: insufficient bottom padding & overflowing fixed diagram
    const brokenPreview = evaluateQuestionDevicePreview(stagedCard, {
      bottomSafePaddingPx: 20,
      forceOverflowWidthPx: 500,
    });
    expect(brokenPreview.allPassed).toBe(false);
    const mobile = brokenPreview.viewports[0];
    expect(mobile.optionDClearsStickyButton).toBe(false);
    expect(mobile.hasHorizontalScroll).toBe(true);
  });
});
