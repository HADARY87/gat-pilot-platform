import { describe, expect, it } from 'vitest';
import {
  FileIntakeAdapter,
  TelegramIntakeAdapter,
  WebPageIntakeAdapter,
  YouTubeIntakeAdapter,
} from './adapters';
import { buildCoverageReport } from './coverageMap';
import { renderFigureSvg } from './diagramRenderer';
import { GOLDEN_SET_30, GOLDEN_SET_COVERAGE_TARGETS } from './fixtures/goldenSet30';
import { computeContentHash, normalizeRawItem } from './normalizer';
import { runRefineryPipeline } from './pipeline';
import { DEFAULT_FIXTURE_SOURCES, SourceRegistry } from './sourceRegistry';
import { DeterministicFixtureSolver, runIndependentSolveGate } from './solveGate';
import { InMemoryStagingWriter, buildStagingInsertSqlPreview } from './stagingWriter';
import type { FigureSpec, RawIntakeItem } from './types';
import { validateQuestionCard } from './validators';

function makeResolver() {
  return {
    examId: '9b62f663-4008-4e14-966a-08245201e714',
    sectionIdForSkill: (slug: string) => (slug.startsWith('math_') ? 'sec-math' : 'sec-physics'),
    skillIdForSkill: (slug: string) => `skill-${slug}`,
  };
}

describe('Question Factory v2 — Phase 1 Refinery Pipeline', () => {
  it('manages source registry entries across all 5 source types', () => {
    const registry = new SourceRegistry(DEFAULT_FIXTURE_SOURCES);
    expect(registry.list()).toHaveLength(5);
    registry.setEnabled('src-web-edu-01', false);
    expect(registry.list({ enabledOnly: true })).toHaveLength(4);
    const checked = registry.markChecked('src-yt-physics-01', '2026-12-27T10:00:00.000Z');
    expect(checked.lastChecked).toBe('2026-12-27T10:00:00.000Z');
  });

  it('extracts raw items with provenance from all 4 offline intake adapters', async () => {
    const registry = new SourceRegistry(DEFAULT_FIXTURE_SOURCES);

    const yt = new YouTubeIntakeAdapter(() => ({
      videoId: 'vid-123',
      title: 'Waves Lesson',
      channelTitle: 'Physics Hub',
      cues: [{ startSec: 30, endSec: 60, text: 'v equals f times lambda' }],
      items: [{ rawId: 'yt-1', timestampSec: 30, stem: 'ما سرعة الموجة؟', options: { A: '10', B: '5', C: '2', D: '1' }, answer: 'A' }],
    }));
    const tg = new TelegramIntakeAdapter(() => [
      { messageId: 'm-99', date: '2026-12-27T08:00:00Z', text: 'Q', item: { rawId: 'tg-1', stem: 'سؤال تليجرام', options: { A: '1', B: '2', C: '3', D: '4' }, answer: 'B' } },
    ]);
    const file = new FileIntakeAdapter(() => ({
      fileName: 'teacher-set.pdf',
      format: 'pdf',
      items: [{ rawId: 'f-1', pageNumber: 3, stem: 'سؤال ملف', options: { A: 'a', B: 'b', C: 'c', D: 'd' }, answer: 'C' }],
    }));
    const web = new WebPageIntakeAdapter(() => ({
      pageUrl: 'https://web.example.invalid/optics',
      pageTitle: 'Optics',
      items: [{ rawId: 'w-1', stem: 'سؤال ويب', options: { A: 'x', B: 'y', C: 'z', D: 'w' }, answer: 'D' }],
    }));

    const ytItems = await yt.fetchItems(registry.get('src-yt-physics-01')!);
    expect(ytItems[0].provenance.sourceRef).toBe('yt:vid-123@30s');
    expect(ytItems[0].audioTranscript).toContain('[30s]');

    const tgItems = await tg.fetchItems(registry.get('src-tg-tahsili-01')!);
    expect(tgItems[0].provenance.sourceRef).toContain('m-99');

    const fileItems = await file.fetchItems(registry.get('src-file-teacher-01')!);
    expect(fileItems[0].provenance.pageNumber).toBe(3);

    const webItems = await web.fetchItems(registry.get('src-web-edu-01')!);
    expect(webItems[0].provenance.url).toBe('https://web.example.invalid/optics');
  });

  it('normalizes raw items and computes deterministic SHA-256 content_hash', () => {
    const raw: RawIntakeItem = {
      rawId: 'n-1',
      provenance: {
        sourceId: 's1',
        sourceType: 'teacher_file',
        sourceName: 'Test',
        sourceRef: 'file:t#1',
        retrievedAt: '2026-12-27T00:00:00Z',
      },
      stem: 'موجة ترددها 5 وطولها الموجي 2، احسب سرعتها',
      options: { A: '10', B: '2.5', C: '7', D: '3' },
      answer: 'A',
      explanation: 'السرعة = التردد × الطول الموجي',
    };
    const card = normalizeRawItem(raw);
    expect(card.skillSlug).toBe('phys_11_09');
    expect(card.conceptId).toBeNull();
    expect(card.contentHash).toBe(computeContentHash(raw.stem, card.options));
  });

  it('enforces all validator rules including KaTeX, duplicates, distractors, and missing figure_spec', () => {
    const base = normalizeRawItem({
      rawId: 'v-1',
      provenance: { sourceId: 's', sourceType: 'teacher_file', sourceName: 't', sourceRef: 'r', retrievedAt: '2026-12-27T00:00:00Z' },
      stem: 'في الشكل المجاور قيمة $x = 2',
      options: { A: '1', B: '2', C: '3', D: '4' },
      answer: undefined,
      skillSlugHint: 'unclassified',
      distractorMap: { B: 'only B' },
      figureSpec: null,
    });
    const seen = new Set<string>([base.contentHash]);
    const res = validateQuestionCard(base, { seenHashes: seen });
    expect(res.valid).toBe(false);
    const codes = new Set(res.issues.map((i) => i.code));
    expect(codes.has('LOW_SKILL_CONFIDENCE')).toBe(true);
    expect(codes.has('KATEX_UNBALANCED')).toBe(true);
    expect(codes.has('DUPLICATE_CONTENT_HASH')).toBe(true);
    expect(codes.has('MISSING_ANSWER')).toBe(true);
    expect(codes.has('MISSING_FIGURE_SPEC')).toBe(true);
  });

  it('quarantines items when independent solver disagrees with answer key', async () => {
    const card = normalizeRawItem(GOLDEN_SET_30[GOLDEN_SET_30.length - 1]);
    const gate = await runIndependentSolveGate(card, new DeterministicFixtureSolver());
    expect(gate.status).toBe('quarantined');
    expect(gate.keyOption).toBe('B');
    expect(gate.solvedOption).toBe('A');
  });

  it('renders all 10 deterministic SVG diagram templates with exact spec labels/values', () => {
    const cases: ReadonlyArray<{ spec: FigureSpec; expectedTokens: string[] }> = [
      { spec: { kind: 'sine_wave', amplitude: 4, wavelength: 2, unitX: 'm', unitY: 'cm' }, expectedTokens: ['+4 cm', 'lambda = 2 m'] },
      { spec: { kind: 'standing_wave', harmonics: 3, length: 1.5, unit: 'm' }, expectedTokens: ['n = 3', 'L = 1.5 m'] },
      { spec: { kind: 'displacement_time', points: [{ t: 0, x: 0 }, { t: 4, x: 12 }], xLabel: 't(s)', yLabel: 'x(m)' }, expectedTokens: ['(4,12)', 't(s)', 'x(m)'] },
      { spec: { kind: 'mirror_reflection', mirrorType: 'plane', incidenceAngleDeg: 35, focalLength: 10 }, expectedTokens: ['35°', 'plane mirror', 'f=10'] },
      { spec: { kind: 'lens_ray', lensType: 'convex', focalLength: 10, objectDistance: 20, unit: 'cm' }, expectedTokens: ['convex lens', 'f=10 cm', 'd_o=20 cm'] },
      { spec: { kind: 'bar_chart', bars: [{ label: 'Q1', value: 25 }, { label: 'Q3', value: 60 }], unit: 'pts' }, expectedTokens: ['Q1', '25 pts', 'Q3', '60 pts'] },
      { spec: { kind: 'pie_chart', slices: [{ label: 'Math', value: 40 }, { label: 'Physics', value: 30 }] }, expectedTokens: ['Math: 40', 'Physics: 30'] },
      { spec: { kind: 'line_graph', points: [{ x: 2, y: 4 }, { x: 4, y: 8 }], xLabel: 'Time', yLabel: 'Dist' }, expectedTokens: ['2,4', '4,8', 'Time', 'Dist'] },
      { spec: { kind: 'circuit', voltageV: 12, resistorOhm: 4, bulbPowerW: 36, layout: 'series' }, expectedTokens: ['12 V', '4 ohm', '36 W', 'series circuit'] },
      { spec: { kind: 'geometry_shaded_area', shape: 'square_minus_circle', outerWidth: 10, innerRadius: 5, unit: 'cm' }, expectedTokens: ['10 cm', 'r=5 cm'] },
    ];

    for (const c of cases) {
      const svg = renderFigureSvg(c.spec);
      expect(svg).toContain('<svg');
      for (const token of c.expectedTokens) {
        expect(svg).toContain(token);
      }
    }
  });

  it('builds coverage report with counts and gaps per skill', () => {
    const cards = GOLDEN_SET_30.slice(0, 5).map(normalizeRawItem);
    const report = buildCoverageReport(cards, GOLDEN_SET_COVERAGE_TARGETS);
    expect(report.totalCards).toBe(5);
    expect(report.totalGap).toBeGreaterThan(0);
    expect(report.uncoveredSkills).toContain('phys_12_08');
  });

  it('stages golden set of 30 items, renders 10 SVGs, quarantines wrong key, and blocks publish', async () => {
    const writer = new InMemoryStagingWriter(makeResolver());
    const result = await runRefineryPipeline(GOLDEN_SET_30, {
      batchId: 'golden_v2_phase1',
      solver: new DeterministicFixtureSolver(),
      stagingWriter: writer,
      coverageTargets: GOLDEN_SET_COVERAGE_TARGETS,
    });

    expect(result.items).toHaveLength(30);
    expect(result.stagedReadyCount).toBe(29);
    expect(result.quarantinedCount).toBe(1);
    expect(result.rejectedCount).toBe(0);
    expect(result.renderedDiagramCount).toBe(10);
    expect(result.staging.insertedCount).toBe(29);
    expect(result.staging.blockedCount).toBe(1);

    const stagedRows = writer.listBatch('golden_v2_phase1');
    expect(stagedRows.every((r) => r.is_active === false && r.is_published === false && r.retired_at === null)).toBe(true);
    expect(buildStagingInsertSqlPreview(stagedRows[0])).toContain('ON CONFLICT (content_hash) DO NOTHING');

    // Duplicate re-write skips all 29
    const dupWrite = await writer.writeStaging('golden_v2_phase1', result.items);
    expect(dupWrite.insertedCount).toBe(0);
    expect(dupWrite.skippedDuplicateCount).toBe(29);

    // Publish is blocked because batch has a quarantined item AND requires explicit approval
    const unapproved = await writer.publishBatch('golden_v2_phase1', { approvedBy: '', confirmed: false });
    expect(unapproved.status).toBe('blocked');
    const approvedWhileQuarantined = await writer.publishBatch('golden_v2_phase1', { approvedBy: 'Mohamed', confirmed: true });
    expect(approvedWhileQuarantined.status).toBe('blocked');

    // Rollback cleanly soft-retires all staged rows
    const rolled = await writer.rollbackBatch('golden_v2_phase1');
    expect(rolled.rolledBackCount).toBe(29);
  });
});
