import { describe, expect, it } from 'vitest';
import {
  auditDiagramRow,
  createSupabaseDiagramAuditAdapter,
  evaluateRowForFix,
  extractSvgTextNodes,
  generateDiagramContactSheets,
  PROTECTED_QUESTION_IDS,
  runPhysicsDiagramAudit,
  type LiveDiagramAuditAdapter,
  type LivePhysicsQuestionRow,
} from './auditAndFixPhysicsDiagrams';
import { renderFigureSvg } from './diagramRenderer';
import { generatePhysicsBlueprintAll } from './discovery/physicsGeneratorsAll';
import { PHYSICS_FACTORY_TO_LIVE_SLUG_MAP } from './liveSkillSlugMap';

describe('Physics diagram scientific audit & template fixes', () => {
  it('all 41 physics generators produce zero-defect Arabic diagrams without answer or formula giveaways', () => {
    expect(PHYSICS_FACTORY_TO_LIVE_SLUG_MAP.length).toBe(41);

    for (const entry of PHYSICS_FACTORY_TO_LIVE_SLUG_MAP) {
      const key = entry.factorySlug;
      const q = generatePhysicsBlueprintAll(key, 0);
      expect(q, `missing generator for ${key}`).not.toBeNull();
      expect(q!.figureSpec, `missing figureSpec for ${key} variant 0`).not.toBeNull();
      const svg = renderFigureSvg(q!.figureSpec!);
      const findings = auditDiagramRow({
        id: `test-${key}`,
        batch_id: 'test',
        skill_id: null,
        skill_slug: entry.liveSlug,
        stem_ar: q!.stem,
        options_json: q!.options,
        correct_option: q!.answer,
        diagram_svg: svg,
      });
      expect(findings, `defects in ${key}: ${JSON.stringify(findings)}`).toEqual([]);
    }
  });

  it('scientific templates render expected geometric/physical elements in Arabic', () => {
    const pipeSvg = renderFigureSvg({
      kind: 'standing_wave',
      title: 'الرنين في عمود هوائي مغلق',
      harmonics: 1,
      length: 0.4,
      wavelength: 1.6,
      pipeMode: 'closed_pipe',
      unit: 'm',
    });
    expect(pipeSvg).toContain('عقدة');
    expect(pipeSvg).toContain('بطن');
    expect(pipeSvg).toContain('L = ?');
    expect(pipeSvg).not.toContain('L = 0.4');

    const lensSvg = renderFigureSvg({
      kind: 'lens_ray',
      title: 'تكون الصورة في العدسة المحدبة',
      lensType: 'convex',
      focalLength: 10,
      objectDistance: 20,
      unit: 'cm',
    });
    expect(lensSvg).toContain('عدسة محدبة');
    expect(lensSvg).toContain('>F<');
    expect(lensSvg).toContain(">F'<");

    const circuitSvg = renderFigureSvg({
      kind: 'circuit',
      title: 'دائرة المقاومات على التوازي',
      voltageV: 12,
      resistorOhm: 6,
      resistor2Ohm: 3,
      layout: 'parallel',
    });
    expect(circuitSvg).toContain('دائرة توازي');
    expect(circuitSvg).toContain('6 Ω');
    expect(circuitSvg).toContain('3 Ω');

    const orbitSvg = renderFigureSvg({
      kind: 'geometry_circle',
      title: 'المدار والحركة الدائرية',
      radius: 5,
      orbitVelocity: 10,
      unit: 'm',
    });
    expect(orbitSvg).toContain('v=10');
    expect(orbitSvg).toContain('>ac<');

    const projSvg = renderFigureSvg({
      kind: 'projectile_motion',
      title: 'مسار حركة المقذوف',
      vx: 8,
      flightTime: 3,
      markApex: false,
    });
    expect(projSvg).toContain('vx = 8 m/s');
    expect(projSvg).toContain('R = ?');
    expect(extractSvgTextNodes(projSvg).join(' ')).not.toContain('24');

    const fbdSvg = renderFigureSvg({
      kind: 'free_body_forces',
      title: 'مخطط القوى والاحتكاك الحركي',
      mode: 'incline',
      normalForceN: 40,
      frictionCoeff: 0.3,
    });
    expect(fbdSvg).toContain('FN = 40 N');
    expect(fbdSvg).toContain('fk = ?');
    expect(fbdSvg).toContain('اتجاه الحركة');

    const venturiSvg = renderFigureSvg({
      kind: 'fluid_bernoulli',
      title: 'مبدأ برنولي ومعادلة الاستمرارية',
      mode: 'venturi',
      area1Cm2: 8,
      velocity1Ms: 2,
      area2Cm2: 2,
    });
    expect(venturiSvg).toContain('ضغط أعلى');
    expect(venturiSvg).toContain('ضغط أقل');
    expect(venturiSvg).toContain('v₂ = ?');

    const slitsSvg = renderFigureSvg({
      kind: 'double_slit_interference',
      title: 'تجربة شقي يونج للتداخل',
      wavelengthNm: 500,
      orderM: 2,
    });
    expect(slitsSvg).toContain('m=0');
    expect(slitsSvg).toContain('λ = 500 nm');
    expect(slitsSvg).toContain('ΔL = ?');

    const capSvg = renderFigureSvg({
      kind: 'capacitor_plates',
      title: 'المكثف ذو اللوحين المتوازيين',
      capacitanceUf: 6,
      voltageV: 10,
    });
    expect(capSvg).toContain('C = 6 µF');
    expect(capSvg).toContain('q = ?');

    const halfLifeSvg = renderFigureSvg({
      kind: 'nuclear_decay',
      title: 'منحنى عمر النصف والاضمحلال',
      mode: 'half_life',
      initialMassG: 32,
      halfLives: 2,
    });
    expect(halfLifeSvg).toContain('32 g');
    expect(halfLifeSvg).toContain('2 t½');
    expect(halfLifeSvg).not.toContain('8 g');
  });

  it('detects English labels, formula giveaways, answer giveaways, and tiny fonts', () => {
    const badRow: LivePhysicsQuestionRow = {
      id: 'q-bad-1',
      batch_id: 'phys_fill_g12_elec_mag_v1',
      skill_id: 's1',
      skill_slug: 'tahsili-physics_c20',
      stem_ar: 'في الدائرة الكهربائية، بطارية 12 فولت ومقاومة 4 أوم؛ احسب شدة التيار.',
      options_json: { A: '$48$ أمبير', B: '$3$ أمبير', C: '$8$ أمبير', D: '$16$ أمبير' },
      correct_option: 'B',
      diagram_svg:
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 240"><text font-size="8">Ohm Law Circuit V=IR 3 A</text></svg>',
    };

    const findings = auditDiagramRow(badRow);
    const codes = findings.map((f) => f.code);
    expect(codes).toContain('FONT_TOO_SMALL');
    expect(codes).toContain('ENGLISH_LABEL_IN_ARABIC');
    expect(codes).toContain('FORMULA_GIVEAWAY');
    expect(codes).toContain('ANSWER_GIVEAWAY');

    const fix = evaluateRowForFix(badRow);
    expect(fix.action).toBe('update');
    expect(fix.newSvg).toContain('دائرة قانون أوم');
    expect(fix.newSvg).toContain('12 V');
    expect(fix.newSvg).toContain('4 Ω');
    expect(auditDiagramRow({ ...badRow, diagram_svg: fix.newSvg! })).toEqual([]);
  });

  it('runs dry-run and write audit safely, skipping protected IDs and quarantining broken rows', async () => {
    const protectedId = [...PROTECTED_QUESTION_IDS][0];
    const rows: LivePhysicsQuestionRow[] = [
      {
        id: protectedId,
        batch_id: 'phys_fill_g12_elec_mag_v1',
        skill_id: 's1',
        skill_slug: 'tahsili-physics_c20',
        stem_ar: 'سؤال محمي 12 فولت و 4 أوم',
        options_json: { A: '1', B: '2', C: '3', D: '4' },
        correct_option: 'C',
        diagram_svg: '<svg viewBox="0 0 400 240"><text font-size="8">Ohm Law</text></svg>',
      },
      {
        id: 'q-fixable',
        batch_id: 'phys_fill_g12_optics_v1',
        skill_id: 's2',
        skill_slug: 'tahsili-physics_c14',
        stem_ar: 'مرآة مقعرة نصف قطر تكورها 20 سم؛ ما البعد البؤري؟',
        options_json: { A: '$10$ سم', B: '$20$ سم', C: '$40$ سم', D: '$5$ سم' },
        correct_option: 'A',
        diagram_svg: '<svg viewBox="0 0 400 240"><text font-size="11">concave mirror f=10</text></svg>',
      },
      {
        id: 'q-broken-options',
        batch_id: 'phys_fill_g10_v1',
        skill_id: 's3',
        skill_slug: 'tahsili-physics_c05',
        stem_ar: 'سؤال بخيارات مكررة',
        options_json: { A: '5', B: '5', C: '10', D: '20' },
        correct_option: 'A',
        diagram_svg: '<svg viewBox="0 0 400 240"><text font-size="11">Newton</text></svg>',
      },
    ];

    const updated: string[] = [];
    const quarantined: string[] = [];
    const adapter: LiveDiagramAuditAdapter = {
      async fetchBatchQuestions() {
        return rows;
      },
      async updateQuestionDiagram(id) {
        updated.push(id);
      },
      async quarantineQuestion(id) {
        quarantined.push(id);
      },
    };

    const dry = await runPhysicsDiagramAudit({ write: false, adapter });
    expect(dry.dryRun).toBe(true);
    expect(dry.protectedSkipped).toBe(1);
    expect(dry.updatedCount).toBe(1);
    expect(dry.quarantinedCount).toBe(1);
    expect(updated).toEqual([]);
    expect(quarantined).toEqual([]);

    const live = await runPhysicsDiagramAudit({ write: true, adapter });
    expect(live.dryRun).toBe(false);
    expect(updated).toEqual(['q-fixable']);
    expect(quarantined).toEqual(['q-broken-options']);
  });

  it('fetches live-shaped rows using option_a..option_d (no options_json) and maps them cleanly', async () => {
    const requestedUrls: string[] = [];
    const mockFetch: typeof fetch = async (input) => {
      const urlStr = String(input);
      requestedUrls.push(urlStr);
      if (urlStr.includes('/rest/v1/skills')) {
        return new Response(JSON.stringify([{ id: 'skill-uuid-c20', slug: 'tahsili-physics_c20' }]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(
        JSON.stringify([
          {
            id: 'live-q-1',
            batch_id: 'phys_fill_g12_elec_mag_v1',
            skill_id: 'skill-uuid-c20',
            stem_ar: 'في الدائرة الكهربائية، بطارية جهدها $12$ فولت ومقاومة $4$ أوم؛ احسب شدة التيار.',
            option_a: '$48$ أمبير',
            option_b: '$3$ أمبير',
            option_c: '$8$ أمبير',
            option_d: '$16$ أمبير',
            correct_option: 'B',
            diagram_svg: '<svg viewBox="0 0 400 240"><text font-size="11">Ohm Law Circuit 12 V 4 ohm 36 W</text></svg>',
            is_active: true,
            is_published: true,
          },
        ]),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    };

    const adapter = createSupabaseDiagramAuditAdapter(
      { SUPABASE_URL: 'https://mock.supabase.invalid', SUPABASE_SERVICE_ROLE_KEY: 'mock-key' },
      mockFetch
    );
    const report = await runPhysicsDiagramAudit({
      write: false,
      adapter,
      batches: ['phys_fill_g12_elec_mag_v1'],
    });

    const questionsUrl = requestedUrls.find((u) => u.includes('/rest/v1/questions')) ?? '';
    expect(questionsUrl).toContain('option_a,option_b,option_c,option_d');
    expect(questionsUrl).not.toContain('options_json');
    expect(report.totalRowsScanned).toBe(1);
    expect(report.updatedCount).toBe(1);
    expect(report.quarantinedCount).toBe(0);
  });

  it('generates 4 mobile 360px contact sheets for visual review', () => {
    const files = generateDiagramContactSheets();
    expect(files.length).toBe(4);
  });
});
