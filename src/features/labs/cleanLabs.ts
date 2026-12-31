import { SURGICAL_SAMPLE_LABS, type SurgicalSampleLab } from './surgicalSamples.data';
import { LAB_SKILL_KEYWORDS, LAB_SKILL_SLUG_ALIASES, exactTitleLabId } from './labIdentity';

/**
 * Clean-generation labs registry — the single source of truth for labs.
 * Only labs built to the approved clean formula live here. New batches of
 * 15 are appended to SURGICAL_SAMPLE_LABS (same data shape) after review;
 * the hub list and every skill embedding read from this registry only.
 */
export const CLEAN_LAB_TITLES: Record<string, string> = {
  phys_projectile: 'المقذوفات وزاوية الإطلاق',
  phys_circuits: 'المقاومة في دائرة على التوالي',
  phys_measurement: 'التحويل بين الوحدات',
  math_derivative: 'المشتقة بوصفها ميلًا',
  math_reflection: 'انعكاس النقطة حول المحاور',
  math_limits: 'النهايات والثقب في المنحنى',
  chem_isotopes: 'النظائر والعدد الكتلي',
  chem_ph: 'مقياس الرقم الهيدروجيني',
  chem_bonds: 'أنواع الروابط الكيميائية',
  bio_punnett: 'مربع بانيت والوراثة',
  bio_photosynthesis: 'البناء الضوئي وشدة الإضاءة',
  bio_scientific: 'خطوات الطريقة العلمية',
  quant_percent: 'النسبة المئوية للزيادة',
  quant_ratio: 'تقسيم مقدار بنسبة',
  quant_speed: 'السرعة المتوسطة',
  phys_motion_graph: 'التمثيل البياني للحركة', phys_acceleration: 'الحركة في بعد واحد والتسارع', phys_newton: 'قوانين نيوتن للحركة',
  math_functions: 'الدوال والعلاقات', math_trig: 'النسب المثلثية في المثلث القائم', math_sequences: 'المتتابعات والمتسلسلات',
  chem_mole: 'المول والحسابات الكيميائية', chem_gas: 'قوانين الغازات والغاز المثالي', chem_concentration: 'المحاليل والذائبية والتركيز',
  bio_osmosis: 'النقل الخلوي والأسموزية', bio_respiration: 'التنفس الخلوي', bio_population: 'ديناميكية الجماعات الحيوية',
  quant_fractions: 'الكسور الاعتيادية والعشرية', quant_divisibility: 'قابلية القسمة والأعداد الأولية', quant_mean: 'المتوسط والوسيط والمنوال والمدى',
  phys_friction: 'القوى في بعدين والاحتكاك', phys_work: 'الشغل والطاقة والآلات', phys_energy: 'الطاقة الميكانيكية وحفظها',
  math_logic: 'المنطق الرياضي والبرهان', math_exponents: 'العبارات الجبرية والأسس', math_equations: 'المعادلات والمتباينات',
  chem_periodic: 'تركيب الذرة والجدول الدوري', chem_trends: 'الاتجاهات الدورية والكهروسالبية', chem_yield: 'الحسابات الكيميائية والمردود',
  bio_cell: 'تركيب الخلية وعضياتها', bio_ecology: 'المبادئ الأساسية لعلم البيئة', bio_biomes: 'المجتمعات والمناطق الحيوية',
  quant_rounding: 'التقدير والتقريب والقيمة المنزلية', quant_currency: 'التحويل بين العملات ووحدات القياس', quant_work_age: 'مسائل العمل المشترك والأعمار',
  phys_momentum:'الزخم وحفظ الزخم', phys_impulse:'الدفع والتصادمات', phys_circular:'الحركة الدائرية والجاذبية',
  math_linear_programming:'البرمجة الخطية والمتباينات', math_polygons:'الهندسة المستوية والمضلعات', math_circle:'الدائرة ومماساتها',
  chem_states:'حالات المادة والغازات', chem_colligative:'الخواص الجامعة للمحاليل', chem_rate:'سرعة التفاعلات الكيميائية',
  bio_cycles:'دورات المواد والاتزان البيئي', bio_biodiversity:'التنوع الحيوي وحماية البيئة', bio_behavior:'السلوك الحيواني والتواصل',
  quant_cycles:'المسائل المهارية والدوريات', quant_trial:'التجريب بالخيارات والتعويض بأرقام صغيرة', quant_pythagoras:'المثلثات المشهورة وفيثاغورس',
  phys_fluids:'الموائع الساكنة والضغط', phys_bernoulli:'الموائع المتحركة ومبدأ برنولي', phys_thermo:'الديناميكا الحرارية وانتقال الحرارة', phys_gas_expansion:'تمدد الغازات', phys_waves:'الموجات والخصائص الموجية', phys_sound:'الصوت وتأثير دوبلر', phys_mirrors:'الضوء والانعكاس والمرايا', phys_lenses:'الانكسار والعدسات', phys_optics:'البصريات الهندسية وحسابات التكبير', phys_interference:'التداخل والحيود والاستقطاب', phys_coulomb:'الكهرباء الساكنة وقانون كولوم',
  math_solids:'المجسمات والحجوم والمساحات', math_transformations:'التحويلات الهندسية والتماثل', math_probability:'الاحتمالات والتوافيق', math_polynomials:'كثيرات الحدود ودوالها', math_exp_log:'الدوال الأسية واللوغاريتمية', math_matrices:'المصفوفات والمحددات', math_trig_identities:'حساب المثلثات والمتطابقات', math_sine_law:'قانون الجيب وجيب التمام', math_circular_functions:'الدوال الدائرية والتمثيل البياني', math_trig_equations:'المعادلات المثلثية', math_conics:'القطوع المخروطية',
  chem_vsepr:'الروابط الكيميائية ونظرية VSEPR', chem_equilibrium:'الاتزان الكيميائي ومبدأ لوشاتلييه', chem_titration:'المعايرة والأملاح المنظمة', chem_analysis:'التحليل الكيميائي والمعايرة', chem_thermochem:'الكيمياء الحرارية والإنتروبي', chem_heat_reactions:'الحرارة والطاقة في التفاعلات', chem_redox:'الأكسدة والاختزال والخلايا الكهروكيميائية', chem_galvanic:'الخلايا الجلفانية والتحليل الكهربائي', chem_electrochem:'الكيمياء الكهربائية وتطبيقاتها', chem_organic_intro:'مقدمة في الكيمياء العضوية', chem_functional_groups:'المجموعات الوظيفية والعضوية',
  bio_mendel:'الوراثة المندلية والارتباط', bio_dna:'الحمض النووي والهندسة الوراثية', bio_mutations:'علم الوراثة الجزيئية والطفرات', bio_evolution:'التطور والانتخاب الطبيعي', bio_classification:'تصنيف الكائنات الحية والفيروسات', bio_bacteria:'البكتيريا والبدائيات', bio_protists:'الطلائعيات', bio_fungi:'الفطريات', bio_plants:'النباتات اللاوعائية والوعائية', bio_plant_hormones:'تركيب النبات وهرموناته', bio_invertebrates:'اللافقاريات والإسفنجيات واللاسعات',
  quant_angles: 'الزوايا والتوازي والمضلعات',
  quant_areas: 'مساحات ومحيطات الأشكال المركبة والمظللة',
  quant_circle_angles: 'الدائرة والأوتار والزوايا المحيطية والمركزية',
  quant_solids: 'المجسمات (المكعب والأسطوانة والمنشور)',
  quant_similarity: 'تشابه المثلثات وخصائص الأشكال الرباعية',
  quant_coordinate: 'الهندسة الإحداثية والميل',
  quant_scale: 'مقياس الرسم',
  quant_graphs: 'قراءة الرسوم البيانية والجداول والمنحنيات',
  quant_comparison: 'استراتيجية أسئلة المقارنة الكمية',
  quant_insufficient: 'كشف المعطيات غير الكافية',
  quant_counting: 'مبدأ العد والاحتمالات',
};

export interface CleanLab extends SurgicalSampleLab {
  titleAr: string;
}

export const CLEAN_LABS: readonly CleanLab[] = SURGICAL_SAMPLE_LABS.map((lab) => ({
  ...lab,
  titleAr: CLEAN_LAB_TITLES[lab.id] ?? lab.scene,
}));

const CLEAN_LAB_IDS = new Set(CLEAN_LABS.map((lab) => lab.id));

export function findCleanLab(labId: string | null | undefined): CleanLab | null {
  if (!labId) return null;
  return CLEAN_LABS.find((lab) => lab.id === labId) ?? null;
}

/**
 * Skill embedding resolver: returns a clean lab only when the skill truly
 * matches it. STEP never gets a lab; quantitative labs belong to GAT and
 * Tahsili labs to Tahsili, so a same-named skill in the other track can
 * never open the wrong lab.
 */
export function resolveSkillLab(params: {
  track?: string | null;
  conceptId?: string | null;
  skillId?: string | null;
  skillTitle?: string | null;
  skillSlug?: string | null;
  subject?: string | null;
}): CleanLab | null {
  const track = (params.track ?? '').trim().toLowerCase();
  if (track === 'step') return null;

  const exactTitle = findCleanLab(exactTitleLabId(params.skillTitle));
  if (exactTitle) { if (track === 'tahsili' && exactTitle.section === 'QUANT') return null; if (track === 'gat' && exactTitle.section !== 'QUANT') return null; return exactTitle; }
  const slugLower = (params.skillSlug ?? '').toLowerCase();
  const aliasLabId = Object.entries(LAB_SKILL_SLUG_ALIASES).find(([, slugs]) =>
    slugs.includes(slugLower)
  )?.[0];
  const exact =
    findCleanLab(params.conceptId) ?? findCleanLab(params.skillSlug) ?? findCleanLab(aliasLabId);
  if (exact) {
    if (track === 'tahsili' && exact.section === 'QUANT') return null;
    if (track === 'gat' && exact.section !== 'QUANT') return null;
    return exact;
  }

  const title = (params.skillTitle ?? '').toLowerCase();
  const subject = (params.subject ?? '').toLowerCase();
  const slugTokens = (params.skillSlug ?? '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  if (!title && !subject && slugTokens.length === 0) return null;

  let best: CleanLab | null = null;
  let bestScore = 0;
  for (const lab of CLEAN_LABS) {
    if (track === 'tahsili' && lab.section === 'QUANT') continue;
    if (track === 'gat' && lab.section !== 'QUANT') continue;
    let score = 0;
    for (const keyword of LAB_SKILL_KEYWORDS[lab.id] ?? []) {
      const key = keyword.toLowerCase();
      if (/^[a-z]+$/.test(key)) {
        if (slugTokens.includes(key)) score += 2;
      } else if (title.includes(key)) {
        score += 3;
      } else if (subject.includes(key)) {
        score += 1;
      }
    }
    if (lab.id.startsWith('chem_') && /قياس|وحدات|أبعاد/.test(title)) score = 0;
    if (lab.id==='bio_photosynthesis' && title.includes('النقل الخلوي')) score = 0;
    if (lab.id==='math_functions' && /كثيرات|أسية|لوغاريتمية|دائرية/.test(title)) score = 0;
    if (lab.id==='math_trig' && title.includes('معادلات')) score = 0;
    if (lab.id==='chem_gas' && /حالات المادة|تمدد/.test(title)) score = 0;
    if (lab.id==='chem_concentration' && title.includes('خواص جامعة')) score = 0;
    if (lab.id==='chem_gas' && title.includes('حالات المادة')) score = 0;
    if (lab.id==='math_equations' && title.includes('برمجة خطية')) score = 0;
    if (lab.id==='bio_ecology' && /دورات المواد|تنوع حيوي|سلوك حيواني/.test(title)) score = 0;
    if (score > bestScore) {
      bestScore = score;
      best = lab;
    }
  }
  return bestScore >= 3 ? best : null;
}

export const LABS_PROGRESS_STORAGE_KEY = 'alsafwa_labs_completed_v1';

export function readCompletedLabs(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LABS_PROGRESS_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    // Only clean-generation labs count; any older stored id is dropped.
    return [...new Set(parsed.filter(
      (x): x is string => typeof x === 'string' && CLEAN_LAB_IDS.has(x)
    ))];
  } catch {
    return [];
  }
}

export function markLabCompleted(labId: string): string[] {
  const prev = readCompletedLabs();
  if (!CLEAN_LAB_IDS.has(labId)) return prev;
  if (prev.includes(labId)) { if (typeof window !== 'undefined') window.dispatchEvent(new Event('alsafwa-labs-completed')); return prev; }
  const next = [...prev, labId];
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(LABS_PROGRESS_STORAGE_KEY, JSON.stringify(next));
      window.dispatchEvent(new Event('alsafwa-labs-completed'));
    } catch {
      // Ignore storage quota errors
    }
  }
  return next;
}

function hashStringFNV1a(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/**
 * Deterministically shuffles options using an FNV-1a seeded Fisher-Yates
 * shuffle and tracks the exact new index of the correct answer
 * (eliminates position bias).
 */
export function shuffleOptionsDeterministic<T>(
  options: readonly T[],
  correctIndex: number,
  seed: string
): { options: T[]; correctIndex: number } {
  const indexed = options.map((opt, idx) => ({ opt, isCorrect: idx === correctIndex }));
  let state = hashStringFNV1a(seed) || 1;
  const nextRand = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x100000000;
  };
  for (let i = indexed.length - 1; i > 0; i -= 1) {
    const j = Math.floor(nextRand() * (i + 1));
    const tmp = indexed[i];
    indexed[i] = indexed[j];
    indexed[j] = tmp;
  }
  return {
    options: indexed.map((x) => x.opt),
    correctIndex: indexed.findIndex((x) => x.isCorrect),
  };
}
