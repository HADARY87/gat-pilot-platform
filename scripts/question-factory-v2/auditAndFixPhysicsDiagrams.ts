import fs from 'node:fs';
import path from 'node:path';
import { renderFigureSvg } from './diagramRenderer';
import { generatePhysicsBlueprintAll } from './discovery/physicsGeneratorsAll';
import { PHYSICS_FACTORY_TO_LIVE_SLUG_MAP } from './liveSkillSlugMap';
import type { FigureSpec } from './types';

export const PHYSICS_AUDIT_BATCHES = [
  'phys_optics_waves_v1',
  'phys_discovery_v1',
  'phys_fill_g10_v1',
  'phys_fill_g11_mech_v1',
  'phys_fill_g11_therm_waves_v1',
  'phys_fill_g12_optics_v1',
  'phys_fill_g12_elec_mag_v1',
  'phys_fill_g12_modern_v1',
  'phys_fill_gaps_v1',
] as const;

export const PROTECTED_QUESTION_IDS = new Set([
  '0184f84a-b58b-401e-909c-dfa92219b899',
  '01a17901-c4d9-40d0-a170-78935cddbff8',
]);

export interface LivePhysicsQuestionRow {
  id: string;
  batch_id: string | null;
  skill_id: string | null;
  skill_slug?: string | null;
  stem_ar: string;
  option_a?: string | null;
  option_b?: string | null;
  option_c?: string | null;
  option_d?: string | null;
  options_json?: Record<string, string> | null;
  correct_option: string | null;
  diagram_svg: string | null;
  is_active?: boolean;
  is_published?: boolean;
}

export function normalizeLiveQuestionRow(
  raw: LivePhysicsQuestionRow,
  slugById?: Map<string, string>
): LivePhysicsQuestionRow {
  const options_json: Record<string, string> = raw.options_json ?? {
    A: raw.option_a ?? '',
    B: raw.option_b ?? '',
    C: raw.option_c ?? '',
    D: raw.option_d ?? '',
  };
  return {
    ...raw,
    options_json,
    skill_slug: raw.skill_slug ?? (raw.skill_id && slugById ? (slugById.get(raw.skill_id) ?? null) : null),
  };
}

export type DiagramDefectCode =
  | 'MALFORMED_SVG'
  | 'FONT_TOO_SMALL'
  | 'ENGLISH_LABEL_IN_ARABIC'
  | 'FORMULA_GIVEAWAY'
  | 'ANSWER_GIVEAWAY'
  | 'STEM_OPTIONS_DEFECT';

export interface DiagramAuditFinding {
  code: DiagramDefectCode;
  detail: string;
}

export interface RowAuditResult {
  id: string;
  batchId: string;
  skillSlug: string;
  templateKind: string;
  defects: DiagramAuditFinding[];
  action: 'keep' | 'update' | 'quarantine' | 'skip_protected';
  newSvg?: string;
  quarantineReason?: string;
}

export interface AuditInventoryRow {
  templateKind: string;
  totalRows: number;
  defectiveRows: number;
  updatedRows: number;
  quarantinedRows: number;
  defectBreakdown: Record<string, number>;
}

export interface PhysicsDiagramAuditReport {
  dryRun: boolean;
  batchesAudited: readonly string[];
  totalRowsScanned: number;
  totalWithDiagram: number;
  defectiveCount: number;
  updatedCount: number;
  quarantinedCount: number;
  protectedSkipped: number;
  byBatch: Record<string, { total: number; withDiagram: number; updated: number; quarantined: number }>;
  inventory: AuditInventoryRow[];
  quarantinedItems: Array<{ id: string; batchId: string; skillSlug: string; reason: string }>;
  contactSheetsGenerated: string[];
}

const ENGLISH_FORBIDDEN_WORDS =
  /\b(Ohm|Law|Circuit|Wave|Speed|Lab|Convex|Concave|Mirror|Lens|Force|Area|Dist|Factor|Order|Lambda|Capacitor|Charge|Storage|Magnetic|Induced|EMF|Transformer|Ratio|Photon|Energy|Bohr|Levels|Forward|Biased|Diode|Half-Life|Decay|Impulse|Bernoulli|Continuity|Rest|Nuclear|Conservation|Parent|Emitted|Quark|Count|Baryons|Boyle|Optical|Magnification|Quantized|Kelvin|Scale|Fluid|Pressure|Hooke|Torque|Lever|Arm|Momentum|Data|Work|Calculation|Kinetic|Params|Projectile|Motion|Graph|Newton|Friction|Orbit|Acceleration|series circuit|parallel circuit|plane mirror|concave mirror|convex mirror|convex lens|concave lens|outside:)\b/i;

const FORMULA_GIVEAWAY_PATTERNS = [
  /R\s*=\s*vx\s*\*\s*t/i,
  /E\s*=\s*h\s*f/i,
  /E\s*=\s*m\s*c\s*[²2]/i,
  /F\s*[·*]\s*Δt/i,
  /V\s*=\s*I\s*R/i,
  /F\s*=\s*m\s*a/i,
];

const ALLOWED_READING_STEM = /(اقرأ|من الرسم|من الشكل البياني|قراءة المقياس|قراءة التدريج)/;

export function extractNumbersFromText(text: string): number[] {
  const normalized = text.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
  const matches = normalized.match(/\d+(?:\.\d+)?/g) ?? [];
  return matches.map((m) => Number.parseFloat(m)).filter((n) => Number.isFinite(n));
}

export function extractSvgTextNodes(svg: string): string[] {
  const out: string[] = [];
  const regex = /<text\b[^>]*>([\s\S]*?)<\/text>/gi;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(svg)) !== null) {
    out.push(m[1].replace(/<[^>]+>/g, '').trim());
  }
  return out;
}

export function detectSvgTemplateKind(svg: string): string {
  if (/مسار حركة المقذوف|R = \?.*t =/.test(svg)) return 'projectile_motion';
  if (/اتجاه الحركة|FN =|k = .*N\/m/.test(svg)) return 'free_body_forces';
  if (/محور الدوران|τ = \?/.test(svg)) return 'torque_lever';
  if (/Δt = .*J = \?|p = \?/.test(svg)) return 'momentum_collision';
  if (/W = \?|KE = \?/.test(svg)) return 'work_energy_scene';
  if (/ضغط أعلى|P = \?/.test(svg)) return 'fluid_bernoulli';
  if (/S₁|S₂|m=0/.test(svg)) return 'double_slit_interference';
  if (/الفراغ|E₁ = .*lux/.test(svg)) return 'optics_ray_concept';
  if (/\+q₁|\+q₂/.test(svg)) return 'electric_field_charges';
  if (/µF.*V = .*q = \?/.test(svg)) return 'capacitor_plates';
  if (/ε = \?|EMF = \?|B = .*T.*L =/.test(svg)) return 'magnetism_induction';
  if (/الابتدائي|Ns \/ Np/.test(svg)) return 'transformer_ac';
  if (/انبعاث فوتون|e⁻|En = \?/.test(svg)) return 'atom_photoelectric';
  if (/منحنى الاضمحلال|النواة الأم|باريون واحد|E₀ = \?/.test(svg)) return 'nuclear_decay';
  if (/0 °C = 273 K|T ثابتة|= \? m/.test(svg)) return 'instrument_scale';
  if (/مرآة|mirror/i.test(svg)) return 'mirror_reflection';
  if (/عدسة|lens/i.test(svg) || />F'</.test(svg)) return 'lens_ray';
  if (/عقدة|بطن|n\s*=\s*\d+.*L\s*=/i.test(svg)) return 'standing_wave';
  if (/λ\s*=|lambda\s*=/i.test(svg)) return 'sine_wave';
  if (/دائرة توالي|دائرة توازي|circuit|ohm|Ω/i.test(svg)) return 'circuit';
  if (/ac<\/text>|stroke-dasharray="5 4"/.test(svg) && /r\s*=/.test(svg)) return 'geometry_circle';
  if (/<polygon\b/.test(svg)) return 'geometry_triangle';
  if (/<rect[^>]+fill="#ecfdf5"/.test(svg)) return 'data_table';
  if (/<rect[^>]+fill="#047857"/.test(svg)) return 'bar_chart';
  if (/<polyline[^>]+stroke="#047857"/.test(svg)) return 'displacement_time';
  if (/<polyline[^>]+stroke="#0284c7"/.test(svg)) return 'line_graph';
  if (/<circle[^>]+fill="#e11d48"/.test(svg) && /<line[^>]+stroke="#334155"/.test(svg)) return 'number_line';
  return 'other_svg';
}

export function auditDiagramRow(row: LivePhysicsQuestionRow): DiagramAuditFinding[] {
  const findings: DiagramAuditFinding[] = [];
  const svg = row.diagram_svg ?? '';
  const stem = row.stem_ar ?? '';

  // Check options integrity
  const opts: Record<string, string> = row.options_json ?? {
    A: row.option_a ?? '',
    B: row.option_b ?? '',
    C: row.option_c ?? '',
    D: row.option_d ?? '',
  };
  const optValues = ['A', 'B', 'C', 'D'].map((k) => (opts[k] ?? '').trim());
  const nonEmptyOpts = optValues.filter(Boolean);
  const uniqueOpts = new Set(nonEmptyOpts);
  if (
    nonEmptyOpts.length < 4 ||
    uniqueOpts.size < 4 ||
    !row.correct_option ||
    !['A', 'B', 'C', 'D'].includes(row.correct_option)
  ) {
    findings.push({ code: 'STEM_OPTIONS_DEFECT', detail: 'Options incomplete, duplicated, or invalid correct_option' });
  }

  if (!svg) return findings;

  if (!svg.includes('<svg') || !svg.includes('</svg>') || !svg.includes('viewBox=')) {
    findings.push({ code: 'MALFORMED_SVG', detail: 'SVG missing <svg>, </svg>, or viewBox attribute' });
  }

  const fontMatches = svg.matchAll(/font-size="(\d+(?:\.\d+)?)"/g);
  for (const fm of fontMatches) {
    const size = Number.parseFloat(fm[1]);
    if (size < 10) {
      findings.push({ code: 'FONT_TOO_SMALL', detail: `Found font-size="${size}" (< 10px)` });
      break;
    }
  }

  const textNodes = extractSvgTextNodes(svg);
  const joinedText = textNodes.join(' | ');
  const isArabicStem = /[\u0600-\u06FF]/.test(stem);

  if (isArabicStem) {
    const engMatch = joinedText.match(ENGLISH_FORBIDDEN_WORDS);
    if (engMatch) {
      findings.push({ code: 'ENGLISH_LABEL_IN_ARABIC', detail: `English token "${engMatch[0]}" in Arabic question SVG` });
    }
  }

  for (const pat of FORMULA_GIVEAWAY_PATTERNS) {
    if (pat.test(joinedText)) {
      findings.push({ code: 'FORMULA_GIVEAWAY', detail: `Formula giveaway matched ${pat}` });
      break;
    }
  }

  // Answer giveaway check (skip if stem explicitly asks student to read value from graph)
  if (!ALLOWED_READING_STEM.test(stem) && row.correct_option && opts[row.correct_option]) {
    const ansNums = extractNumbersFromText(opts[row.correct_option]);
    const stemNums = new Set(extractNumbersFromText(stem).map((n) => String(n)));
    if (ansNums.length === 1) {
      const ansVal = ansNums[0];
      const ansStr = String(ansVal);
      if (ansVal > 1 && !stemNums.has(ansStr)) {
        // Check if answer appears as a standalone numeric token inside SVG text nodes
        const leaked = textNodes.some((t) => {
          const nums = extractNumbersFromText(t).map((n) => String(n));
          return nums.includes(ansStr);
        });
        if (leaked) {
          findings.push({ code: 'ANSWER_GIVEAWAY', detail: `Correct numeric answer "${ansStr}" leaked in SVG text` });
        }
      }
    }
  }

  return findings;
}

const FACTORY_TO_LIVE_BY_KEY: Record<string, string> = Object.fromEntries(
  PHYSICS_FACTORY_TO_LIVE_SLUG_MAP.map((entry) => [entry.factorySlug, entry.liveSlug])
);

export function buildCleanSpecFromRow(row: LivePhysicsQuestionRow): FigureSpec | null {
  const nums = extractNumbersFromText(row.stem_ar);
  const slug = row.skill_slug ?? '';
  const n0 = nums[0];
  const n1 = nums[1];
  const n2 = nums[2];

  // 1. Waves & Hooke's spring (c12)
  if (slug === 'tahsili-physics_c12' && nums.length >= 2) {
    if (/نابض|هوك|استطال/.test(row.stem_ar)) {
      return {
        kind: 'free_body_forces',
        title: 'نابض قانون هوك والاستطالة',
        mode: 'spring',
        springK: n0,
        springX: n1,
      };
    }
    const amp = nums.length >= 3 ? n0 : 2;
    const lambda = nums.length >= 3 ? n1 : n0;
    return {
      kind: 'sine_wave',
      title: 'تمثيل الموجة الجيبية',
      amplitude: amp,
      wavelength: lambda,
      unitX: 'm',
      unitY: 'cm',
    };
  }

  // 2. Sound / Closed pipe (c13)
  if (slug === 'tahsili-physics_c13' && nums.length >= 1) {
    const isOpen = /مفتوح/.test(row.stem_ar);
    return {
      kind: 'standing_wave',
      title: isOpen ? 'الرنين في عمود هوائي مفتوح' : 'الرنين في عمود هوائي مغلق',
      harmonics: 1,
      length: Number((n0 / (isOpen ? 2 : 4)).toFixed(2)),
      wavelength: n0,
      pipeMode: isOpen ? 'open_pipe' : 'closed_pipe',
      unit: 'm',
    };
  }

  // 3. Mirrors & Light (c14)
  if (slug === 'tahsili-physics_c14' && nums.length >= 1) {
    if (/استضاءة|لوكس/.test(row.stem_ar) && nums.length >= 2) {
      return {
        kind: 'optics_ray_concept',
        title: 'قانون التربيع العكسي للاستضاءة',
        mode: 'inverse_square',
        initialLux: n0,
        distFactor: n1,
      };
    }
    const isConvex = /محدبة/.test(row.stem_ar);
    const isPlane = /مستوية/.test(row.stem_ar);
    return {
      kind: 'mirror_reflection',
      title: 'الانعكاس في المرآة الكروية',
      mirrorType: isPlane ? 'plane' : isConvex ? 'convex' : 'concave',
      incidenceAngleDeg: 30,
      radiusOfCurvature: n0,
    };
  }

  // 4. Refraction & Lenses (c15)
  if (slug === 'tahsili-physics_c15' && nums.length >= 2) {
    if (/انكسار|سنل/.test(row.stem_ar) && !/عدسة/.test(row.stem_ar)) {
      return {
        kind: 'optics_ray_concept',
        title: 'انكسار الضوء ومعامل الانكسار',
        mode: 'refraction_snell',
        cRel: n0,
        vRel: n1,
      };
    }
    const isConcave = /مقعرة/.test(row.stem_ar);
    return {
      kind: 'lens_ray',
      title: isConcave ? 'تكون الصورة في العدسة المقعرة' : 'تكون الصورة في العدسة المحدبة',
      lensType: isConcave ? 'concave' : 'convex',
      focalLength: n0,
      objectDistance: n1,
      unit: 'cm',
    };
  }

  // 5. Circuits — Ohm's law (c20), Series/Parallel (c21), Diode (c29)
  if (slug === 'tahsili-physics_c20' && nums.length >= 2) {
    return {
      kind: 'circuit',
      title: 'دائرة قانون أوم',
      voltageV: n0,
      resistorOhm: n1,
      layout: 'series',
      showAmmeter: true,
    };
  }
  if (slug === 'tahsili-physics_c21' && nums.length >= 2) {
    const isParallel = /توازي|التوازي/.test(row.stem_ar);
    return {
      kind: 'circuit',
      title: isParallel ? 'دائرة المقاومات على التوازي' : 'دائرة المقاومات على التوالي',
      voltageV: 12,
      resistorOhm: n0,
      resistor2Ohm: n1,
      layout: isParallel ? 'parallel' : 'series',
    };
  }
  if (slug === 'tahsili-physics_c29' && nums.length >= 1) {
    return {
      kind: 'circuit',
      title: 'دائرة الدايود بانحياز أمامي',
      voltageV: n0,
      resistorOhm: 100,
      layout: 'series',
      hasDiode: true,
      diodeDropV: 0.7,
    };
  }

  // 6. Circular / Gravity (c07)
  if (slug === 'tahsili-physics_c07' && nums.length >= 2) {
    return {
      kind: 'geometry_circle',
      title: 'المدار والحركة الدائرية',
      radius: n1,
      orbitVelocity: n0,
      unit: 'm',
    };
  }

  // 7. Projectile (c37)
  if (slug === 'tahsili-physics_c37' && nums.length >= 2) {
    return {
      kind: 'projectile_motion',
      title: 'مسار حركة المقذوف',
      vx: n0,
      flightTime: n1,
      markApex: /أقصى ارتفاع/.test(row.stem_ar),
    };
  }

  // 8. Motion graphs (phys_10_04)
  if (slug === 'tahsili-phys_10_04' && nums.length >= 2) {
    if (/تسارع/.test(row.stem_ar)) {
      return {
        kind: 'displacement_time',
        title: 'منحنى السرعة والزمن (تسارع ثابت)',
        points: [
          { t: 0, x: 0 },
          { t: n1, x: 10 },
        ],
        xLabel: 'الزمن t (s)',
        yLabel: 'السرعة v (m/s)',
        slopeLabel: `a = ${n0} m/s²`,
        unknownEndY: true,
      };
    }
    return {
      kind: 'displacement_time',
      title: 'منحنى الموقع والزمن',
      points: [
        { t: 0, x: 0 },
        { t: n1 / 2, x: n0 / 2 },
        { t: n1, x: n0 },
      ],
      xLabel: 'الزمن t (s)',
      yLabel: 'الموقع x (m)',
    };
  }

  // 9. Scientific scenes for all remaining physics skills
  if (slug === 'tahsili-physics_c36' && nums.length >= 1) {
    return { kind: 'instrument_scale', title: 'مقياس تحويل الوحدات الدولية', mode: 'ruler', value: n0, unitFrom: 'km', unitTo: 'm' };
  }
  if (slug === 'tahsili-physics_c05' && nums.length >= 2) {
    return { kind: 'free_body_forces', title: 'مخطط القوة والتسارع (نيوتن الثاني)', mode: 'horizontal', massKg: n0, accelMs2: n1 };
  }
  if (slug === 'tahsili-physics_c06' && nums.length >= 2) {
    return { kind: 'free_body_forces', title: 'مخطط القوى والاحتكاك الحركي', mode: 'incline', normalForceN: n0, frictionCoeff: n1 };
  }
  if (slug === 'tahsili-physics_c38' && nums.length >= 2) {
    return { kind: 'torque_lever', title: 'ذراع القوة والعزم الدوراني', forceN: n0, armLengthM: n1 };
  }
  if (slug === 'tahsili-physics_c08' && nums.length >= 2) {
    return { kind: 'momentum_collision', title: 'مخطط الزخم الخطي', mode: 'cart_momentum', massKg: n0, velocityMs: n1 };
  }
  if (slug === 'tahsili-physics_c09' && nums.length >= 2) {
    return { kind: 'momentum_collision', title: 'مخطط الدفع وزمن التلامس', mode: 'impulse_force', forceN: n0, deltaTS: n1 };
  }
  if (slug === 'tahsili-phys_11_03' && nums.length >= 2) {
    return { kind: 'work_energy_scene', title: 'مخطط الشغل والإزاحة', mode: 'work_displacement', forceN: n0, distanceM: n1 };
  }
  if (slug === 'tahsili-physics_c10' && nums.length >= 2) {
    return { kind: 'work_energy_scene', title: 'مخطط الطاقة الحركية', mode: 'kinetic_bars', massKg: n0, velocityMs: n1 };
  }
  if (slug === 'tahsili-physics_c11' && nums.length >= 1) {
    return { kind: 'instrument_scale', title: 'التحويل بين سيلسيوس وكلفن', mode: 'thermometer', value: n0 };
  }
  if (slug === 'tahsili-physics_c25' && nums.length >= 2) {
    return { kind: 'fluid_bernoulli', title: 'مخطط الضغط في الموائع الساكنة', mode: 'piston_pressure', forceN: n0, areaM2: n1 };
  }
  if (slug === 'tahsili-physics_c26' && nums.length >= 3) {
    return { kind: 'fluid_bernoulli', title: 'مبدأ برنولي ومعادلة الاستمرارية', mode: 'venturi', area1Cm2: n0, velocity1Ms: n1, area2Cm2: n2 };
  }
  if (slug === 'tahsili-physics_c16' && nums.length >= 2) {
    return { kind: 'double_slit_interference', title: 'تجربة شقي يونج للتداخل', wavelengthNm: n0, orderM: n1 };
  }
  if (slug === 'tahsili-physics_c17' && nums.length >= 2) {
    return { kind: 'electric_field_charges', title: 'قانون كولوم والمجال الكهربائي', initialForceN: n0, distScale: n1 };
  }
  if ((slug === 'tahsili-physics_c18' || slug === 'tahsili-physics_c19') && nums.length >= 2) {
    return { kind: 'capacitor_plates', title: 'المكثف ذو اللوحين المتوازيين', capacitanceUf: n0, voltageV: n1 };
  }
  if (slug === 'tahsili-physics_c22' && nums.length >= 3) {
    return { kind: 'magnetism_induction', title: 'القوة المغناطيسية على سلك تيار', mode: 'wire_force', currentA: n0, lengthM: n1, fieldT: n2 };
  }
  if (slug === 'tahsili-physics_c23' && nums.length >= 3) {
    return { kind: 'magnetism_induction', title: 'الحث الكهرومغناطيسي وقانون لنز', mode: 'induction_rod', lengthM: n0, velocityMs: n1, fieldT: n2 };
  }
  if (slug === 'tahsili-physics_c24' && nums.length >= 2) {
    return { kind: 'transformer_ac', title: 'المحول الكهربائي المثالي', primaryV: n0, turnsRatio: n1 };
  }
  if (slug === 'tahsili-physics_c33' && nums.length >= 2) {
    return { kind: 'atom_photoelectric', title: 'التأثير الكهروضوئي وطاقة الفوتون', mode: 'photoelectric', hConst: n0, frequency: n1 };
  }
  if (slug === 'tahsili-physics_c28' && nums.length >= 2) {
    return { kind: 'atom_photoelectric', title: 'مستويات الطاقة في نموذج بور', mode: 'bohr_levels', eHighEv: n0, eLowEv: n1 };
  }
  if (slug === 'tahsili-physics_c30' && nums.length >= 1) {
    return { kind: 'nuclear_decay', title: 'منحنى عمر النصف والاضمحلال', mode: 'half_life', initialMassG: n0, halfLives: 2 };
  }
  if (slug === 'tahsili-physics_c31' && nums.length >= 1) {
    return { kind: 'nuclear_decay', title: 'حفظ العدد الكتلي في التفاعل النووي', mode: 'reaction', parentA: n0, emittedA: n1 ?? 4 };
  }
  if (slug === 'tahsili-physics_c32' && nums.length >= 1) {
    return { kind: 'nuclear_decay', title: 'الكواركات في تركيب الباريونات', mode: 'baryon_quarks', baryonCount: nums[nums.length - 1] };
  }
  if (slug === 'tahsili-physics_c27' && nums.length >= 1) {
    return { kind: 'nuclear_decay', title: 'تكافؤ الكتلة وطاقة السكون النسبية', mode: 'relativity_mass', massKg: n0, c2Factor: 9 };
  }
  if (slug === 'tahsili-physics_c34' && nums.length >= 3) {
    return { kind: 'instrument_scale', title: 'انضغاط الغاز وفق قانون بويل', mode: 'gas_piston', value: n0, p1Atm: n0, v1L: n1, v2L: n2 };
  }
  if (slug === 'tahsili-physics_c35' && nums.length >= 2) {
    return { kind: 'lens_ray', title: 'التكبير في العدسة المحدبة', lensType: 'convex', focalLength: 10, objectDistance: 15, objectHeight: n0, magnification: n1, unit: 'cm' };
  }
  if (slug === 'tahsili-phys_12_08' && nums.length >= 2) {
    return { kind: 'atom_photoelectric', title: 'تكميم مستويات الطاقة الذرية', mode: 'quantum_levels', quantumN: n0, unitE: n1 };
  }

  return null;
}

export function evaluateRowForFix(row: LivePhysicsQuestionRow): RowAuditResult {
  const batchId = row.batch_id ?? 'unknown';
  const skillSlug = row.skill_slug ?? 'unknown';
  const svg = row.diagram_svg ?? '';
  const templateKind = svg ? detectSvgTemplateKind(svg) : 'none';

  if (PROTECTED_QUESTION_IDS.has(row.id)) {
    return {
      id: row.id,
      batchId,
      skillSlug,
      templateKind,
      defects: [],
      action: 'skip_protected',
    };
  }

  const defects = auditDiagramRow(row);
  if (defects.length === 0) {
    return { id: row.id, batchId, skillSlug, templateKind, defects: [], action: 'keep' };
  }

  // If options/answer itself is broken, quarantine immediately
  if (defects.some((d) => d.code === 'STEM_OPTIONS_DEFECT')) {
    return {
      id: row.id,
      batchId,
      skillSlug,
      templateKind,
      defects,
      action: 'quarantine',
      quarantineReason: defects.map((d) => `${d.code}: ${d.detail}`).join('; '),
    };
  }

  // Try deterministic regeneration
  const cleanSpec = buildCleanSpecFromRow(row);
  if (!cleanSpec) {
    return {
      id: row.id,
      batchId,
      skillSlug,
      templateKind,
      defects,
      action: 'quarantine',
      quarantineReason: `No deterministic clean template for skill '${skillSlug}'`,
    };
  }

  const newSvg = renderFigureSvg(cleanSpec);
  const reAudit = auditDiagramRow({ ...row, diagram_svg: newSvg });
  if (reAudit.length > 0) {
    return {
      id: row.id,
      batchId,
      skillSlug,
      templateKind: cleanSpec.kind,
      defects,
      action: 'quarantine',
      quarantineReason: `Regenerated SVG still failed audit: ${reAudit.map((d) => d.code).join(', ')}`,
    };
  }

  return {
    id: row.id,
    batchId,
    skillSlug,
    templateKind: cleanSpec.kind,
    defects,
    action: 'update',
    newSvg,
  };
}

export function generateDiagramContactSheets(outDir = path.resolve(process.cwd(), 'reports/diagram_contact_sheets')): string[] {
  fs.mkdirSync(outDir, { recursive: true });

  const groups: Array<{ filename: string; heading: string; skillKeys: string[] }> = [
    {
      filename: '01_mechanics_motion.html',
      heading: 'الميكانيكا والحركة والقوى والطاقة (عرض 360px)',
      skillKeys: [
        'phys_10_01',
        'phys_10_02',
        'phys_10_03',
        'phys_10_04',
        'phys_10_05',
        'phys_10_06',
        'phys_11_01',
        'phys_11_02',
        'phys_11_03',
        'phys_11_04',
        'phys_11_05',
        'phys_impulse_collisions',
      ],
    },
    {
      filename: '02_waves_sound_optics.html',
      heading: 'الموجات والصوت والضوء والمرايا والعدسات (عرض 360px)',
      skillKeys: [
        'phys_11_08',
        'phys_11_09',
        'phys_11_10',
        'phys_12_01',
        'phys_12_02',
        'phys_12_03',
        'phys_12_04',
        'phys_12_05',
        'phys_magnification',
      ],
    },
    {
      filename: '03_electricity_magnetism.html',
      heading: 'الكهرباء والمغناطيسية والدوائر والإلكترونيات (عرض 360px)',
      skillKeys: [
        'phys_12_06',
        'phys_12_07',
        'phys_capacitors',
        'phys_12_08',
        'phys_12_09',
        'phys_12_10',
        'phys_12_11',
        'phys_12_12',
        'phys_12_15',
      ],
    },
    {
      filename: '04_thermal_fluids_modern_nuclear.html',
      heading: 'الحرارة والموائع والفيزياء الحديثة والنووية (عرض 360px)',
      skillKeys: [
        'phys_11_06',
        'phys_11_07',
        'phys_bernoulli',
        'phys_gas_expansion',
        'phys_12_13',
        'phys_12_14',
        'phys_12_16',
        'phys_nuclear_reactions',
        'phys_particles',
        'phys_relativity',
        'phys_quantum_atom',
      ],
    },
  ];

  const written: string[] = [];

  for (const g of groups) {
    const cardsHtml: string[] = [];
    for (const key of g.skillKeys) {
      // variant 0 always requests wantFig = true
      const q = generatePhysicsBlueprintAll(key, 0);
      if (!q || !q.figureSpec) continue;
      const svg = renderFigureSvg(q.figureSpec);
      const liveSlug = FACTORY_TO_LIVE_BY_KEY[key] ?? key;
      const audit = auditDiagramRow({
        id: `preview-${key}`,
        batch_id: 'preview',
        skill_id: null,
        skill_slug: liveSlug,
        stem_ar: q.stem,
        options_json: q.options,
        correct_option: q.answer,
        diagram_svg: svg,
      });
      const badge =
        audit.length === 0
          ? `<span style="background:#dcfce7;color:#166534;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:700">PASS • 0 عيوب</span>`
          : `<span style="background:#fee2e2;color:#991b1b;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:700">DEFECT: ${audit.map((a) => a.code).join(', ')}</span>`;

      const cleanMath = (s: string) =>
        s.replace(/\$([^$]+)\$/g, '<bdi dir="ltr" style="unicode-bidi:isolate;font-weight:600">$1</bdi>');
      cardsHtml.push(`
        <article style="width:360px;background:#fff;border:1px solid #cbd5e1;border-radius:14px;padding:14px;box-sizing:border-box;display:flex;flex-direction:column;gap:10px">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
            <code style="font-size:11px;color:#475569">${liveSlug} (${q.figureSpec.kind})</code>
            ${badge}
          </div>
          <p style="margin:0;font-size:13px;line-height:1.65;color:#0f172a">${cleanMath(q.stem)}</p>
          <div dir="ltr" style="width:100%">${svg}</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;font-size:12px">
            ${(['A', 'B', 'C', 'D'] as const)
              .map(
                (opt) =>
                  `<div style="padding:6px 8px;border-radius:8px;border:1px solid ${
                    opt === q.answer ? '#059669' : '#e2e8f0'
                  };background:${opt === q.answer ? '#ecfdf5' : '#f8fafc'}"><strong>${opt}:</strong> ${cleanMath(q.options[opt])}</div>`
              )
              .join('')}
          </div>
        </article>
      `);
    }

    const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${g.heading}</title>
</head>
<body style="margin:0;padding:20px;background:#f1f5f9;font-family:system-ui,-apple-system,sans-serif">
  <h1 style="margin:0 0 16px;font-size:20px;color:#0f172a">${g.heading}</h1>
  <section style="display:flex;flex-wrap:wrap;gap:16px;align-items:flex-start">
    ${cardsHtml.join('\n')}
  </section>
</body>
</html>`;

    const filePath = path.join(outDir, g.filename);
    fs.writeFileSync(filePath, html, 'utf8');
    written.push(filePath);
  }

  return written;
}

export interface LiveDiagramAuditAdapter {
  fetchBatchQuestions: (batches: readonly string[]) => Promise<LivePhysicsQuestionRow[]>;
  updateQuestionDiagram: (id: string, diagramSvg: string) => Promise<void>;
  quarantineQuestion: (id: string, reason: string) => Promise<void>;
}

export function createSupabaseDiagramAuditAdapter(
  env: Record<string, string | undefined>,
  fetchImpl: typeof fetch = fetch
): LiveDiagramAuditAdapter {
  const url = (env.SUPABASE_URL ?? env.VITE_SUPABASE_URL ?? '').replace(/\/+$/, '');
  const key = env.SUPABASE_SERVICE_ROLE_KEY ?? '';
  if (!url || !key) {
    throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in environment (session-only, never stored in repo).');
  }

  const headers = {
    apikey: key,
    Authorization: `Bearer ${key}`,
    'Content-Type': 'application/json',
  };

  return {
    async fetchBatchQuestions(batches) {
      // 1. Fetch skill id -> slug map
      const skillsRes = await fetchImpl(`${url}/rest/v1/skills?select=id,slug&limit=1000`, { headers });
      if (!skillsRes.ok) {
        throw new Error(`Failed to fetch skills: HTTP ${skillsRes.status} ${await skillsRes.text()}`);
      }
      const skills = (await skillsRes.json()) as Array<{ id: string; slug: string }>;
      const slugById = new Map(skills.map((s) => [s.id, s.slug]));

      // 2. Fetch questions in batches using live columns option_a..option_d
      const inList = batches.map((b) => `"${b}"`).join(',');
      const qRes = await fetchImpl(
        `${url}/rest/v1/questions?select=id,batch_id,skill_id,stem_ar,option_a,option_b,option_c,option_d,correct_option,diagram_svg,is_active,is_published&batch_id=in.(${encodeURIComponent(
          inList
        )})&limit=2000`,
        { headers }
      );
      if (!qRes.ok) {
        throw new Error(`Failed to fetch questions: HTTP ${qRes.status} ${await qRes.text()}`);
      }
      const rows = (await qRes.json()) as LivePhysicsQuestionRow[];
      return rows.map((r) => normalizeLiveQuestionRow(r, slugById));
    },

    async updateQuestionDiagram(id, diagramSvg) {
      const res = await fetchImpl(`${url}/rest/v1/questions?id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ diagram_svg: diagramSvg }),
      });
      if (!res.ok) {
        throw new Error(`Failed to update diagram_svg for ${id}: HTTP ${res.status} ${await res.text()}`);
      }
    },

    async quarantineQuestion(id) {
      const res = await fetchImpl(`${url}/rest/v1/questions?id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ is_active: false, is_published: false }),
      });
      if (!res.ok) {
        throw new Error(`Failed to quarantine ${id}: HTTP ${res.status} ${await res.text()}`);
      }
    },
  };
}

export async function runPhysicsDiagramAudit(options: {
  write: boolean;
  contactSheets?: boolean;
  env?: Record<string, string | undefined>;
  adapter?: LiveDiagramAuditAdapter;
  batches?: readonly string[];
}): Promise<PhysicsDiagramAuditReport> {
  const batches = options.batches ?? PHYSICS_AUDIT_BATCHES;
  const contactSheetsGenerated = options.contactSheets ? generateDiagramContactSheets() : [];

  const adapter = options.adapter ?? createSupabaseDiagramAuditAdapter(options.env ?? process.env);
  const rows = await adapter.fetchBatchQuestions(batches);

  const byBatch: PhysicsDiagramAuditReport['byBatch'] = {};
  const invMap = new Map<string, AuditInventoryRow>();
  const quarantinedItems: PhysicsDiagramAuditReport['quarantinedItems'] = [];

  let totalWithDiagram = 0;
  let defectiveCount = 0;
  let updatedCount = 0;
  let quarantinedCount = 0;
  let protectedSkipped = 0;

  for (const row of rows) {
    const b = row.batch_id ?? 'unknown';
    if (!byBatch[b]) {
      byBatch[b] = { total: 0, withDiagram: 0, updated: 0, quarantined: 0 };
    }
    byBatch[b].total += 1;
    if (row.diagram_svg) {
      totalWithDiagram += 1;
      byBatch[b].withDiagram += 1;
    }

    const res = evaluateRowForFix(row);
    const inv = invMap.get(res.templateKind) ?? {
      templateKind: res.templateKind,
      totalRows: 0,
      defectiveRows: 0,
      updatedRows: 0,
      quarantinedRows: 0,
      defectBreakdown: {},
    };
    inv.totalRows += 1;

    if (res.defects.length > 0) {
      defectiveCount += 1;
      inv.defectiveRows += 1;
      for (const d of res.defects) {
        inv.defectBreakdown[d.code] = (inv.defectBreakdown[d.code] ?? 0) + 1;
      }
    }

    if (res.action === 'skip_protected') {
      protectedSkipped += 1;
    } else if (res.action === 'update' && res.newSvg) {
      if (options.write) {
        await adapter.updateQuestionDiagram(row.id, res.newSvg);
      }
      updatedCount += 1;
      byBatch[b].updated += 1;
      inv.updatedRows += 1;
    } else if (res.action === 'quarantine') {
      const reason = res.quarantineReason ?? 'Audit failure';
      if (options.write) {
        await adapter.quarantineQuestion(row.id, reason);
      }
      quarantinedCount += 1;
      byBatch[b].quarantined += 1;
      inv.quarantinedRows += 1;
      quarantinedItems.push({ id: row.id, batchId: b, skillSlug: res.skillSlug, reason });
    }

    invMap.set(res.templateKind, inv);
  }

  return {
    dryRun: !options.write,
    batchesAudited: batches,
    totalRowsScanned: rows.length,
    totalWithDiagram,
    defectiveCount,
    updatedCount,
    quarantinedCount,
    protectedSkipped,
    byBatch,
    inventory: [...invMap.values()].sort((a, b) => b.totalRows - a.totalRows),
    quarantinedItems,
    contactSheetsGenerated,
  };
}
