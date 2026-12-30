import { expandLabIds } from './labIdentity';
import type { LabControlValues } from '../quiz-engine/labs/types';

export type MathLabCategoryId =
  | 'geometry'
  | 'algebra'
  | 'trig-vectors'
  | 'calculus'
  | 'stats';

export interface LabPresetExample {
  labelAr: string;
  values: LabControlValues;
}

export interface LabChallenge {
  promptAr: string;
  hintAr: string;
  check: (values: LabControlValues) => boolean;
}

export interface LabMetaExtras {
  category: MathLabCategoryId;
  gradeLabelAr: string;
  presets: readonly LabPresetExample[];
  challenge: LabChallenge;
}

export const MATH_LAB_CATEGORIES: ReadonlyArray<{
  id: 'all' | MathLabCategoryId;
  labelAr: string;
}> = [
  { id: 'all', labelAr: 'الكل' },
  { id: 'geometry', labelAr: 'الهندسة والتحويلات' },
  { id: 'algebra', labelAr: 'الجبر والمصفوفات والدوال' },
  { id: 'trig-vectors', labelAr: 'المثلثات والمركبة والقطوع' },
  { id: 'stats', labelAr: 'الاحتمال والإحصاء' },
  { id: 'calculus', labelAr: 'النهايات والتفاضل والتكامل' },
];

function num(v: LabControlValues[string] | undefined, fallback = 0): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

function bool(v: LabControlValues[string] | undefined, fallback = false): boolean {
  return typeof v === 'boolean' ? v : fallback;
}

function str(v: LabControlValues[string] | undefined, fallback = ''): string {
  return typeof v === 'string' ? v : fallback;
}

export const TAHSILI_MATH_LAB_EXTRAS: Record<string, LabMetaExtras> = {
  'logic-truth': {
    category: 'geometry',
    gradeLabelAr: 'أول ثانوي',
    presets: [
      { labelAr: 'الحالة الوحيدة الخاطئة للشرط', values: { op: 'imp', p: true, q: false } },
      { labelAr: 'الوصل (T ∧ T)', values: { op: 'and', p: true, q: true } },
      { labelAr: 'الفصل (F ∨ F)', values: { op: 'or', p: false, q: false } },
    ],
    challenge: {
      promptAr: 'اضبط العبارة الشرطية (p → q) حتى تصبح نتيجتها خاطئة (F).',
      hintAr: 'تذكّر: الشرط خاطئ فقط عندما تكون الفرضية صائبة والنتيجة خاطئة.',
      check: (v) => str(v.op) === 'imp' && bool(v.p) === true && bool(v.q) === false,
    },
  },
  'triangle-inequality': {
    category: 'geometry',
    gradeLabelAr: 'أول ثانوي',
    presets: [
      { labelAr: 'مثلث قائم (3, 4, 5)', values: { a: 3, b: 4, c: 5 } },
      { labelAr: 'مثلث منفرج (3, 4, 6)', values: { a: 3, b: 4, c: 6 } },
      { labelAr: 'لا يكوّن مثلثاً (2, 3, 6)', values: { a: 2, b: 3, c: 6 } },
    ],
    challenge: {
      promptAr: 'اضبط الأضلاع لتكوين مثلث قائم الزاوية غير (3, 4, 5) — مثل مضاعفاته.',
      hintAr: 'جرّب (6, 8, 10) أو (5, 12, 13) أو أي ثلاثية فيثاغورية.',
      check: (v) => {
        const s = [num(v.a), num(v.b), num(v.c)].sort((x, y) => x - y);
        return s[0] + s[1] > s[2] && s[0] * s[0] + s[1] * s[1] === s[2] * s[2] && !(s[0] === 3 && s[1] === 4);
      },
    },
  },
  'polygon-angles': {
    category: 'geometry',
    gradeLabelAr: 'أول ثانوي',
    presets: [
      { labelAr: 'خماسي داخلي', values: { n: 5, isExterior: false } },
      { labelAr: 'سداسي داخلي', values: { n: 6, isExterior: false } },
      { labelAr: 'ثماني خارجي', values: { n: 8, isExterior: true } },
    ],
    challenge: {
      promptAr: 'اختر عدد أضلاع مضلع منتظم قياس زاويته الخارجية الواحدة 45°.',
      hintAr: 'اقسم 360° على 45° وبدّل إلى وضع «خارجية».',
      check: (v) => bool(v.isExterior) === true && Math.round(num(v.n)) === 8,
    },
  },
  'reflection-lab': {
    category: 'geometry',
    gradeLabelAr: 'أول ثانوي',
    presets: [
      { labelAr: 'انعكاس (3, 4) حول x', values: { target: 'x-axis', x: 3, y: 4 } },
      { labelAr: 'انعكاس (4, -2) حول y', values: { target: 'y-axis', x: 4, y: -2 } },
      { labelAr: 'حول نقطة الأصل (-2, 5)', values: { target: 'origin', x: -2, y: 5 } },
    ],
    challenge: {
      promptAr: 'اعكس النقطة (2, -3) حول محور y لترى صورتها (-2, -3).',
      hintAr: 'اختر مرجع الانعكاس «محور y» ثم اضبط x=2 وy=-3.',
      check: (v) => str(v.target) === 'y-axis' && num(v.x) === 2 && num(v.y) === -3,
    },
  },
  'line-slope': {
    category: 'geometry',
    gradeLabelAr: 'أول ثانوي',
    presets: [
      { labelAr: 'مستقيم صاعد y = 2x + 1', values: { m: 2, b: 1 } },
      { labelAr: 'مستقيم أفقي y = 3', values: { m: 0, b: 3 } },
      { labelAr: 'مستقيم هابط y = -x + 2', values: { m: -1, b: 2 } },
    ],
    challenge: {
      promptAr: 'اضبط المستقيم ليمرّ بنقطة الأصل ويكون ميل عموديه (-0.5).',
      hintAr: 'لكي يكون ميل العمودي -0.5 يجب أن يكون m = 2 والمقطع b = 0.',
      check: (v) => num(v.m) === 2 && num(v.b) === 0,
    },
  },
  'circle-geometry': {
    category: 'geometry',
    gradeLabelAr: 'أول ثانوي',
    presets: [
      { labelAr: 'ربع دائرة (90°)', values: { r: 4, deg: 90 } },
      { labelAr: 'نصف دائرة (180°)', values: { r: 6, deg: 180 } },
      { labelAr: 'قطاع 60°', values: { r: 6, deg: 60 } },
    ],
    challenge: {
      promptAr: 'اضبط الزاوية المركزية بحيث تصبح الزاوية المحيطية المقابلة لنفس القوس 60°.',
      hintAr: 'المركزية ضعف المحيطية: 2 × 60° = 120°.',
      check: (v) => Math.round(num(v.deg)) === 120,
    },
  },
  'matrices-det': {
    category: 'algebra',
    gradeLabelAr: 'ثاني ثانوي',
    presets: [
      { labelAr: 'مصفوفة مفردة (محدد = 0)', values: { a: 2, b: 4, c: 1, d: 2 } },
      { labelAr: 'مصفوفة الوحدة', values: { a: 1, b: 0, c: 0, d: 1 } },
      { labelAr: 'قابلة للانعكاس', values: { a: 3, b: 2, c: 1, d: 4 } },
    ],
    challenge: {
      promptAr: 'اصنع مصفوفة مفردة (محددها صفر وليس لها نظير ضربي) بعناصر غير صفرية.',
      hintAr: 'اجعل ad = bc مثل a=2, b=4, c=1, d=2 أو a=3, b=3, c=1, d=1.',
      check: (v) => {
        const a = num(v.a);
        const b = num(v.b);
        const c = num(v.c);
        const d = num(v.d);
        return a !== 0 && b !== 0 && c !== 0 && d !== 0 && a * d - b * c === 0;
      },
    },
  },
  'quadratic-roots': {
    category: 'algebra',
    gradeLabelAr: 'ثاني ثانوي',
    presets: [
      { labelAr: 'جذران حقيقيان (Δ > 0)', values: { a: 1, b: -2, c: -3 } },
      { labelAr: 'جذر مكرر (Δ = 0)', values: { a: 1, b: -4, c: 4 } },
      { labelAr: 'جذران مركبان (Δ < 0)', values: { a: 1, b: 0, c: 2 } },
    ],
    challenge: {
      promptAr: 'اضبط المعاملات حتى يصبح المميز صفراً (Δ = 0 — جذر حقيقي مكرر).',
      hintAr: 'اجعل b² = 4ac مثل a=1, b=2, c=1 أو a=1, b=-4, c=4.',
      check: (v) => num(v.a) !== 0 && num(v.b) * num(v.b) - 4 * num(v.a) * num(v.c) === 0,
    },
  },
  'func-composition': {
    category: 'algebra',
    gradeLabelAr: 'ثاني ثانوي',
    presets: [
      { labelAr: 'فحص [f∘g](2)', values: { x: 2, fgFirst: true } },
      { labelAr: 'مقارنة [g∘f](2)', values: { x: 2, fgFirst: false } },
      { labelAr: 'عند x = -2', values: { x: -2, fgFirst: true } },
    ],
    challenge: {
      promptAr: 'اضبط [f∘g](x) لتصبح قيمته 19 (حيث f(x)=2x+1 وg(x)=x²).',
      hintAr: 'حلّ 2x² + 1 = 19 ← x² = 9 ← x = 3 أو x = -3.',
      check: (v) => bool(v.fgFirst) === true && Math.abs(num(v.x)) === 3,
    },
  },
  'functions-variation': {
    category: 'algebra',
    gradeLabelAr: 'ثاني ثانوي',
    presets: [
      { labelAr: 'تغير طردي m = 2', values: { m: 2, x: 3 } },
      { labelAr: 'تغير عكسي الاتجاه m = -1.5', values: { m: -1.5, x: 2 } },
      { labelAr: 'عند الصفر', values: { m: 2, x: 0 } },
    ],
    challenge: {
      promptAr: 'اضبط m وx بحيث يصبح ناتج الدالة f(x) مساوياً لـ 6 تماماً.',
      hintAr: 'مثلاً m=2 وx=3، أو m=3 وx=2.',
      check: (v) => Math.abs(num(v.m) * num(v.x) - 6) < 0.001,
    },
  },
  'sequences-series': {
    category: 'algebra',
    gradeLabelAr: 'ثاني ثانوي',
    presets: [
      { labelAr: 'حسابية (2, 5, 8, ...)', values: { isGeo: false, a1: 2, step: 3, n: 5 } },
      { labelAr: 'هندسية (2, 4, 8, ...)', values: { isGeo: true, a1: 2, step: 2, n: 5 } },
    ],
    challenge: {
      promptAr: 'بدّل إلى متتابعة هندسية بحيث يصبح حدها الرابع a₄ = 16.',
      hintAr: 'استخدم a₁ = 2 والأساس r = 2 وn = 4.',
      check: (v) =>
        bool(v.isGeo) === true &&
        Math.round(num(v.n)) === 4 &&
        num(v.a1) * Math.pow(num(v.step), 3) === 16,
    },
  },
  'exp-log-lab': {
    category: 'algebra',
    gradeLabelAr: 'ثالث ثانوي',
    presets: [
      { labelAr: 'log₂(8) = 3', values: { base: 2, exp: 3, asLog: true } },
      { labelAr: 'log_b(1) = 0', values: { base: 5, exp: 0, asLog: true } },
      { labelAr: 'الصورة الأسية 3² = 9', values: { base: 3, exp: 2, asLog: false } },
    ],
    challenge: {
      promptAr: 'اضبط الأساس والأس للحصول على الصيغة اللوغاريتمية log₃(81) = 4.',
      hintAr: 'اختر «لوغاريتمية» ثم b = 3 وx = 4.',
      check: (v) => bool(v.asLog) === true && num(v.base) === 3 && num(v.exp) === 4,
    },
  },
  'complex-polar': {
    category: 'trig-vectors',
    gradeLabelAr: 'ثالث ثانوي',
    presets: [
      { labelAr: 'z = 1 + i (45°)', values: { a: 1, b: 1, n: 1 } },
      { labelAr: 'الربع الثاني (-2 + 2i)', values: { a: -2, b: 2, n: 1 } },
      { labelAr: 'ديموافر (1 + i)²', values: { a: 1, b: 1, n: 2 } },
    ],
    challenge: {
      promptAr: 'حرّك النقطة z إلى الربع الثاني لتصبح سعتها θ = 135° تماماً.',
      hintAr: 'يجب أن يكون a سالباً وb موجباً وبنفس القيمة المطلقة مثل (-2, 2).',
      check: (v) => num(v.a) < 0 && num(v.b) > 0 && Math.abs(num(v.a)) === num(v.b),
    },
  },
  'trig-unit': {
    category: 'trig-vectors',
    gradeLabelAr: 'ثالث ثانوي',
    presets: [
      { labelAr: 'الزاوية الشهيرة 30°', values: { angle: 30, showTan: false } },
      { labelAr: 'الربع الثاني 120°', values: { angle: 120, showTan: false } },
      { labelAr: 'tan(45°) = 1', values: { angle: 45, showTan: true } },
    ],
    challenge: {
      promptAr: 'اعرض دالة tan(θ) عند زاوية ربعية تكون فيها غير معرّفة (undefined).',
      hintAr: 'بدّل إلى tan(θ) واختر 90° أو 270°.',
      check: (v) => bool(v.showTan) === true && (num(v.angle) === 90 || num(v.angle) === 270),
    },
  },
  'conic-parabola': {
    category: 'trig-vectors',
    gradeLabelAr: 'ثالث ثانوي',
    presets: [
      { labelAr: 'رأس عند الأصل (0, 0)', values: { h: 0, k: 0, up: true } },
      { labelAr: 'مفتوح لأسفل', values: { h: 2, k: 3, up: false } },
    ],
    challenge: {
      promptAr: 'اضبط القطع المكافئ ليصبح رأسه (-2, 1) وفتحته لأسفل.',
      hintAr: 'h = -2 وk = 1 ثم اختر «لأسفل (−)».',
      check: (v) => num(v.h) === -2 && num(v.k) === 1 && bool(v.up) === false,
    },
  },
  'conic-classify': {
    category: 'trig-vectors',
    gradeLabelAr: 'ثالث ثانوي',
    presets: [
      { labelAr: 'دائرة (A=C, B=0)', values: { A: 2, B: 0, C: 2 } },
      { labelAr: 'قطع ناقص', values: { A: 2, B: 0, C: 4 } },
      { labelAr: 'قطع زائد', values: { A: 2, B: 0, C: -3 } },
    ],
    challenge: {
      promptAr: 'اضبط المعاملات (A, B, C) لتكوين دائرة (ليس قطعاً ناقصاً فقط).',
      hintAr: 'يجب أن يكون B = 0 وA = C وA ≠ 0.',
      check: (v) => num(v.B) === 0 && num(v.A) !== 0 && num(v.A) === num(v.C),
    },
  },
  'vectors-dot': {
    category: 'trig-vectors',
    gradeLabelAr: 'ثالث ثانوي',
    presets: [
      { labelAr: 'متجهان متعامدان ⊥', values: { ax: 3, ay: 2, bx: -2, by: 3 } },
      { labelAr: 'متجهان متوازيان', values: { ax: 2, ay: 1, bx: 4, by: 2 } },
    ],
    challenge: {
      promptAr: 'اضبط المتجهين u وv (غير صفريين) بحيث يصبحان متعامدين (u·v = 0).',
      hintAr: 'تأكد أن ax·bx + ay·by = 0 مثل u=(2,1) وv=(-1,2).',
      check: (v) => {
        const ax = num(v.ax);
        const ay = num(v.ay);
        const bx = num(v.bx);
        const by = num(v.by);
        return (ax !== 0 || ay !== 0) && (bx !== 0 || by !== 0) && ax * bx + ay * by === 0;
      },
    },
  },
  'probability-basic': {
    category: 'stats',
    gradeLabelAr: 'ثاني ثانوي',
    presets: [
      { labelAr: 'مكعب مرقم (زوجي 3/6)', values: { fav: 3, total: 6, complement: false } },
      { labelAr: 'الحدث المتمم (3/12)', values: { fav: 3, total: 12, complement: true } },
    ],
    challenge: {
      promptAr: 'اضبط الحالات المواتية وفضاء العينة ليصبح احتمال «عدم الوقوع» P(A′) = 75%.',
      hintAr: 'بدّل إلى «المتمم» واجعل المواتية ربع فضاء العينة (مثل 3 من 12 أو 4 من 16).',
      check: (v) => {
        const t = num(v.total);
        const f = num(v.fav);
        return bool(v.complement) === true && t > 0 && Math.abs((t - f) / t - 0.75) < 0.001;
      },
    },
  },
  'normal-distribution': {
    category: 'stats',
    gradeLabelAr: 'ثالث ثانوي',
    presets: [
      { labelAr: 'مدى 68% (±1σ)', values: { k: '1', mu: 70, sigma: 5 } },
      { labelAr: 'مدى 95% (±2σ)', values: { k: '2', mu: 70, sigma: 5 } },
      { labelAr: 'مدى 99.7% (±3σ)', values: { k: '3', mu: 70, sigma: 5 } },
    ],
    challenge: {
      promptAr: 'اختر المدى الذي يحتوي على 95% من البيانات حول المتوسط μ = 80.',
      hintAr: 'نسبة 95% تقابل ±2σ؛ واضبط μ = 80.',
      check: (v) => str(v.k) === '2' && Math.round(num(v.mu)) === 80,
    },
  },
  'limits-rational': {
    category: 'calculus',
    gradeLabelAr: 'ثالث ثانوي',
    presets: [
      { labelAr: 'قبل التحليل (0/0)', values: { a: 2, factored: false } },
      { labelAr: 'بعد التحليل (a = 3)', values: { a: 3, factored: true } },
    ],
    challenge: {
      promptAr: 'احسب قيمة النهاية بعد التحليل عندما تؤول x إلى 4.',
      hintAr: 'اختر «بعد التحليل» واضبط a = 4 لتحصل على 8.',
      check: (v) => bool(v.factored) === true && Math.round(num(v.a)) === 4,
    },
  },
  'derivative-power': {
    category: 'calculus',
    gradeLabelAr: 'ثالث ثانوي',
    presets: [
      { labelAr: 'قيمة صغرى (ميل = 0)', values: { c: 0.5, x: 0 } },
      { labelAr: 'ميل سالب (x = -2)', values: { c: 0.5, x: -2 } },
      { labelAr: 'ميل موجب حاد (x = 3)', values: { c: 1, x: 3 } },
    ],
    challenge: {
      promptAr: 'اضبط نقطة المماس (x) لتصبح الدالة عند النقطة الحرجة (ميل المماس = 0).',
      hintAr: 'عند رأس القطع x = 0 يكون خط المماس أفقياً تماماً.',
      check: (v) => num(v.x) === 0,
    },
  },
  'integral-power': {
    category: 'calculus',
    gradeLabelAr: 'ثالث ثانوي',
    presets: [
      { labelAr: 'من 0 إلى 2 (k = 1)', values: { b: 2, k: 1 } },
      { labelAr: 'من 0 إلى 3 (k = 1)', values: { b: 3, k: 1 } },
    ],
    challenge: {
      promptAr: 'اضبط k وb لتصبح المساحة المظللة تحت المنحنى 9 تماماً.',
      hintAr: '∫[0→3] 1·x² dx = 3³/3 = 9.',
      check: (v) => Math.abs((num(v.k) * Math.pow(num(v.b), 3)) / 3 - 9) < 0.01,
    },
  },
};

export const LABS_PROGRESS_STORAGE_KEY = 'alsafwa_labs_completed_v1';

export function readCompletedLabs(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LABS_PROGRESS_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? expandLabIds(parsed.filter((x): x is string => typeof x === 'string')) : [];
  } catch {
    return [];
  }
}

export function markLabCompleted(labId: string): string[] {
  const prev = readCompletedLabs();
  const next = expandLabIds([...prev, labId]);
  if (next.length === prev.length) return prev;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(LABS_PROGRESS_STORAGE_KEY, JSON.stringify(next)); window.dispatchEvent(new Event('alsafwa-labs-completed'));
    } catch {
      // Ignore storage quota errors
    }
  }
  return next;
}
