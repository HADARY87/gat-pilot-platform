import type { LabControlValue, LabPredictionPrompt, LabSkillDefinition } from './types';
import { MATH_LAB_PREDICTIONS } from './mathLabPredictions';
import { shuffleOptionsDeterministic } from './tahsiliPhysicsLabs';

function readNum(raw: LabControlValue | undefined, fallback: number): number {
  return typeof raw === 'number' && Number.isFinite(raw) ? raw : fallback;
}

function readBool(raw: LabControlValue | undefined, fallback: boolean): boolean {
  return typeof raw === 'boolean' ? raw : fallback;
}

function readStr(raw: LabControlValue | undefined, fallback: string): string {
  return typeof raw === 'string' && raw.length > 0 ? raw : fallback;
}

function cleanZero(n: number): number {
  return n === 0 || Object.is(n, -0) ? 0 : n;
}

function fmtSigned(n: number): string {
  return n >= 0 ? `+ ${n}` : `- ${Math.abs(n)}`;
}

const TRIG_TABLE: Record<number, { sin: string; cos: string; tan: string }> = {
  0: { sin: '0', cos: '1', tan: '0' },
  30: { sin: '1/2', cos: '√3/2', tan: '√3/3' },
  45: { sin: '√2/2', cos: '√2/2', tan: '1' },
  60: { sin: '√3/2', cos: '1/2', tan: '√3' },
  90: { sin: '1', cos: '0', tan: 'undefined' },
  120: { sin: '√3/2', cos: '-1/2', tan: '-√3' },
  135: { sin: '√2/2', cos: '-√2/2', tan: '-1' },
  150: { sin: '1/2', cos: '-√3/2', tan: '-√3/3' },
  180: { sin: '0', cos: '-1', tan: '0' },
  210: { sin: '-1/2', cos: '-√3/2', tan: '√3/3' },
  225: { sin: '-√2/2', cos: '-√2/2', tan: '1' },
  240: { sin: '-√3/2', cos: '-1/2', tan: '√3' },
  270: { sin: '-1', cos: '0', tan: 'undefined' },
  300: { sin: '-√3/2', cos: '1/2', tan: '-√3' },
  315: { sin: '-√2/2', cos: '√2/2', tan: '-1' },
  330: { sin: '-1/2', cos: '√3/2', tan: '-√3/3' },
  360: { sin: '0', cos: '1', tan: '0' },
};

const TRIG_ANGLES = Object.keys(TRIG_TABLE).map(Number);

function nearestTrigAngle(deg: number): number {
  let best = 0;
  let bestDist = Number.POSITIVE_INFINITY;
  for (const a of TRIG_ANGLES) {
    const d = Math.abs(deg - a);
    if (d < bestDist) {
      bestDist = d;
      best = a;
    }
  }
  return best;
}

const RAW_TAHSILI_MATH_LABS: readonly LabSkillDefinition[] = [
  {
    id: 'reflection-lab',
    track: 'tahsili',
    subject: 'math',
    titleAr: 'الانعكاس والتحويلات الهندسية',
    summaryAr: 'بدّل مرجع الانعكاس وراقب انتقال النقطة P إلى صورتها P′ على المستوى الإحداثي.',
    trapNoteAr: 'فخ شائع: عكس الإحداثي x بدلاً من y عند الانعكاس حول محور x؛ محور الانعكاس يبقى ثابتاً.',
    aliases: [
      'reflection-lab',
      'math_10_06',
      'math_12_03',
      'reflection',
      'reflect',
      'axis',
      'origin',
      'transformation',
      'symmetry',
      'انعكاس',
      'الانعكاس',
      'تناظر',
      'التناظر',
      'التحويلات الهندسية',
      'التشابه والتحويلات الهندسية',
      'الدوال الرئيسية والتحويلات',
      'الازاحه',
      'الدوران',
      'التمدد',
    ],
    controls: [
      {
        kind: 'choice',
        id: 'target',
        labelAr: 'مرجع الانعكاس',
        defaultValue: 'x-axis',
        options: [
          { value: 'x-axis', labelAr: 'محور x' },
          { value: 'y-axis', labelAr: 'محور y' },
          { value: 'origin', labelAr: 'نقطة الأصل' },
        ],
      },
      { kind: 'slider', id: 'x', labelAr: 'الإحداثي (x)', min: -6, max: 6, step: 1, defaultValue: 3 },
      { kind: 'slider', id: 'y', labelAr: 'الإحداثي (y)', min: -6, max: 6, step: 1, defaultValue: 4 },
    ],
    compute: (values) => {
      const target = readStr(values.target, 'x-axis');
      const x = cleanZero(Math.round(readNum(values.x, 3)));
      const y = cleanZero(Math.round(readNum(values.y, 4)));

      if (target === 'y-axis') {
        const nx = cleanZero(-x);
        return {
          formulaLtr: '(x, y) → (-x, y)',
          resultLabelAr: 'الصورة P′',
          resultValueLtr: `(${nx}, ${y})`,
          insightAr: 'نعكس إشارة x فقط ويبقى y كما هو.',
          visual: { kind: 'coordinate-point', px: x, py: y, rx: nx, ry: y, mode: 'y-axis' },
        };
      }
      if (target === 'origin') {
        const nx = cleanZero(-x);
        const ny = cleanZero(-y);
        return {
          formulaLtr: '(x, y) → (-x, -y)',
          resultLabelAr: 'الصورة P′',
          resultValueLtr: `(${nx}, ${ny})`,
          insightAr: 'نعكس إشارة x وy معاً (يكافئ دوراناً 180°).',
          visual: { kind: 'coordinate-point', px: x, py: y, rx: nx, ry: ny, mode: 'origin' },
        };
      }
      const ny = cleanZero(-y);
      return {
        formulaLtr: '(x, y) → (x, -y)',
        resultLabelAr: 'الصورة P′',
        resultValueLtr: `(${x}, ${ny})`,
        insightAr: 'يبقى x ثابتاً ونعكس إشارة y فقط.',
        visual: { kind: 'coordinate-point', px: x, py: y, rx: x, ry: ny, mode: 'x-axis' },
      };
    },
  },
  {
    id: 'logic-truth',
    track: 'tahsili',
    subject: 'math',
    titleAr: 'المنطق الرياضي وجداول الصدق',
    summaryAr: 'غيّر قيمة الصواب للعبارتين p وq والرابط المنطقي لمعرفة قيمة الصدق فوراً.',
    trapNoteAr: 'فخ شائع: العبارة الشرطية (p → q) تكون خاطئة في حالة واحدة فقط: p صائبة وq خاطئة.',
    aliases: [
      'logic-truth',
      'math_10_01',
      'logic',
      'التبرير والبرهان',
      'المنطق الرياضي',
      'جداول الصدق',
      'العباره الشرطيه',
      'المعاكس الايجابي',
    ],
    controls: [
      {
        kind: 'choice',
        id: 'op',
        labelAr: 'الرابط المنطقي',
        defaultValue: 'imp',
        options: [
          { value: 'and', labelAr: 'و (p ∧ q)' },
          { value: 'or', labelAr: 'أو (p ∨ q)' },
          { value: 'imp', labelAr: 'شرط (p → q)' },
          { value: 'iff', labelAr: 'ثنائي (p ↔ q)' },
        ],
      },
      { kind: 'toggle', id: 'p', labelAr: 'العبارة p', onLabelAr: 'صائبة (T)', offLabelAr: 'خاطئة (F)', defaultValue: true },
      { kind: 'toggle', id: 'q', labelAr: 'العبارة q', onLabelAr: 'صائبة (T)', offLabelAr: 'خاطئة (F)', defaultValue: false },
    ],
    compute: (values) => {
      const op = readStr(values.op, 'imp');
      const p = readBool(values.p, true);
      const q = readBool(values.q, false);
      const res =
        op === 'and'
          ? p && q
          : op === 'or'
            ? p || q
            : op === 'iff'
              ? p === q
              : !p || q;
      const sym = op === 'and' ? '∧' : op === 'or' ? '∨' : op === 'iff' ? '↔' : '→';
      return {
        formulaLtr: `${p ? 'T' : 'F'} ${sym} ${q ? 'T' : 'F'}`,
        resultLabelAr: 'قيمة الصدق',
        resultValueLtr: res ? 'T (صائبة)' : 'F (خاطئة)',
        insightAr:
          op === 'imp'
            ? 'العبارة الشرطية p → q خاطئة فقط عندما تكون p صائبة وq خاطئة.'
            : op === 'and'
              ? 'الوصل (∧) صائب فقط إذا كانت العبارتان معاً صائبتين.'
              : op === 'or'
                ? 'الفصل (∨) خاطئ فقط إذا كانت العبارتان معاً خاطئتين.'
                : 'الشرط الثنائي (↔) صائب عندما تتفق p وq في قيمة الصدق.',
      };
    },
  },
  {
    id: 'triangle-inequality',
    track: 'tahsili',
    subject: 'math',
    titleAr: 'متباينة المثلث وتصنيف المثلثات',
    summaryAr: 'غيّر أطوال الأضلاع (a, b, c) وتحقق فوراً هل تكوّن مثلثاً وما نوعه من حيث الزوايا.',
    trapNoteAr: 'فخ شائع: طول الضلع الثالث c يجب أن يقع تماماً بين الفرق |a − b| والمجموع (a + b) (المساواة لا تكوّن مثلثاً).',
    aliases: [
      'triangle-inequality',
      'math_10_04',
      'triangle-inequality-lab',
      'العلاقات في المثلث',
      'متباينه المثلث',
      'المنصفات',
    ],
    controls: [
      { kind: 'slider', id: 'a', labelAr: 'الضلع (a)', min: 1, max: 10, step: 1, defaultValue: 3 },
      { kind: 'slider', id: 'b', labelAr: 'الضلع (b)', min: 1, max: 10, step: 1, defaultValue: 4 },
      { kind: 'slider', id: 'c', labelAr: 'الضلع (c)', min: 1, max: 12, step: 1, defaultValue: 5 },
    ],
    compute: (values) => {
      const a = Math.round(readNum(values.a, 3));
      const b = Math.round(readNum(values.b, 4));
      const c = Math.round(readNum(values.c, 5));
      const sorted = [a, b, c].sort((x, y) => x - y);
      const valid = sorted[0] + sorted[1] > sorted[2];
      const s0 = sorted[0] * sorted[0] + sorted[1] * sorted[1];
      const s2 = sorted[2] * sorted[2];
      const kind = !valid
        ? 'لا تكوّن مثلثاً'
        : s2 === s0
          ? 'مثلث قائم الزاوية'
          : s2 < s0
            ? 'مثلث حاد الزوايا'
            : 'مثلث منفرج الزاوية';
      return {
        formulaLtr: `${Math.abs(a - b)} < c < ${a + b}`,
        resultLabelAr: 'الحالة',
        resultValueLtr: kind,
        insightAr: valid
          ? `مجموع الضلعين الأصغرين (${sorted[0] + sorted[1]}) أكبر من الضلع الأطول (${sorted[2]}).`
          : `مجموع الضلعين الأصغرين (${sorted[0] + sorted[1]}) لا يتجاوز الضلع الأطول (${sorted[2]}).`,
      };
    },
  },
  {
    id: 'polygon-angles',
    track: 'tahsili',
    subject: 'math',
    titleAr: 'زوايا المضلعات والمثلثات',
    summaryAr: 'غيّر عدد الأضلاع وشاهد الشكل ومجموع الزوايا الداخلية أو قياس الزاوية الخارجية.',
    trapNoteAr: 'فخ شائع: الخلط بين مجموع الداخلية (n−2)×180° ومجموع الخارجية الثابت 360°.',
    aliases: [
      'polygon-angles',
      'math_10_05',
      'math_10_03',
      'polygon',
      'quadrilaterals',
      'triangles',
      'مضلعات',
      'مضلع',
      'الاشكال الرباعيه',
      'متوازي الاضلاع',
      'المثلثات المتطابقه',
      'زوايا المضلع',
    ],
    controls: [
      { kind: 'slider', id: 'n', labelAr: 'عدد الأضلاع (n)', min: 3, max: 12, step: 1, defaultValue: 6 },
      { kind: 'toggle', id: 'isExterior', labelAr: 'نوع الزاوية', onLabelAr: 'خارجية', offLabelAr: 'داخلية', defaultValue: false },
    ],
    compute: (values) => {
      const n = Math.max(3, Math.round(readNum(values.n, 6)));
      const isExterior = readBool(values.isExterior, false);
      if (isExterior) {
        const oneExt = +(360 / n).toFixed(1);
        return {
          formulaLtr: `θ_ext = 360° / ${n}`,
          resultLabelAr: 'الخارجية الواحدة',
          resultValueLtr: `${oneExt}°`,
          insightAr: 'مجموع الزوايا الخارجية لأي مضلع محدّب ثابت دائماً ويساوي 360°.',
          visual: { kind: 'polygon', sides: n },
        };
      }
      const sum = (n - 2) * 180;
      const oneInt = +(sum / n).toFixed(1);
      return {
        formulaLtr: `S = (${n} - 2) × 180°`,
        resultLabelAr: 'المجموع / الواحدة',
        resultValueLtr: `${sum}° | ${oneInt}°`,
        insightAr: 'كل ضلع إضافي يزيد مجموع الزوايا الداخلية بمقدار 180°.',
        visual: { kind: 'polygon', sides: n },
      };
    },
  },
  {
    id: 'line-slope',
    track: 'tahsili',
    subject: 'math',
    titleAr: 'الميل ومعادلة المستقيم والتعامد',
    summaryAr: 'حرّك الميل (m) والمقطع الصادي (b) وشاهد انحدار المستقيم وميل العمودي عليه.',
    trapNoteAr: 'فخ شائع: ميل العمودي هو المقلوب السالب (-1/m) وليس مجرد تغيير الإشارة.',
    aliases: [
      'line-slope',
      'math_10_02',
      'math_11_01',
      'slope',
      'parallel',
      'perpendicular',
      'التوازي والتعامد',
      'الميل',
      'معادله المستقيم',
      'البرمجه الخطيه',
      'المتباينات',
    ],
    controls: [
      { kind: 'slider', id: 'm', labelAr: 'الميل (m)', min: -4, max: 4, step: 0.5, defaultValue: 1 },
      { kind: 'slider', id: 'b', labelAr: 'المقطع الصادي (b)', min: -4, max: 4, step: 1, defaultValue: 1 },
    ],
    compute: (values) => {
      const m = cleanZero(readNum(values.m, 1));
      const b = cleanZero(Math.round(readNum(values.b, 1)));
      const perp = m === 0 ? 'undefined' : `${cleanZero(+(-1 / m).toFixed(2))}`;
      const xInt = m === 0 ? '—' : `${cleanZero(+(-b / m).toFixed(2))}`;
      return {
        formulaLtr: `y = ${m}x ${fmtSigned(b)}`,
        resultLabelAr: 'ميل العمودي / تقاطع x',
        resultValueLtr: `${perp} | ${xInt}`,
        insightAr: 'المستقيم الموازي يحتفظ بنفس الميل m، ويقطع محور y عند (0, b).',
        visual: { kind: 'line-plot', slope: m, intercept: b },
      };
    },
  },
  {
    id: 'circle-geometry',
    track: 'tahsili',
    subject: 'math',
    titleAr: 'الدائرة والأقواس والمحيط والمساحة',
    summaryAr: 'عدّل نصف القطر والزاوية المركزية لحساب طول القوس ومساحة القطاع الدائري.',
    trapNoteAr: 'فخ شائع: الزاوية المحيطية تساوي نصف القوس المقابل، والمركزية تساوي القوس كاملاً.',
    aliases: [
      'circle-geometry',
      'math_10_07',
      'circle',
      'arcs',
      'tangents',
      'الدائره',
      'الاقواس',
      'المماسات',
      'الدائره والاقواس',
    ],
    controls: [
      { kind: 'slider', id: 'r', labelAr: 'نصف القطر (r)', min: 1, max: 10, step: 1, defaultValue: 4 },
      { kind: 'slider', id: 'deg', labelAr: 'الزاوية المركزية (θ)', min: 30, max: 330, step: 15, defaultValue: 90, unit: '°' },
    ],
    compute: (values) => {
      const r = Math.max(1, Math.round(readNum(values.r, 4)));
      const deg = Math.round(readNum(values.deg, 90));
      const arcCoeff = +((deg / 180) * r).toFixed(2);
      const areaCoeff = +((deg / 360) * r * r).toFixed(2);
      return {
        formulaLtr: `L = (${deg}°/360°)·2πr`,
        resultLabelAr: 'القوس / المساحة / المحيطية',
        resultValueLtr: `${arcCoeff}π | ${areaCoeff}π | ${deg / 2}°`,
        insightAr: 'تضاعف نصف القطر يضاعف المحيط مرتين بينما يضاعف المساحة أربع مرات.',
        visual: { kind: 'circle-sector', radius: r, angleDeg: deg },
      };
    },
  },
  {
    id: 'trig-unit',
    track: 'tahsili',
    subject: 'math',
    titleAr: 'دائرة الوحدة والنسب المثلثية',
    summaryAr: 'تحقق من قيم sin وcos وtan والإشارة حسب الربع على دائرة الوحدة.',
    trapNoteAr: 'فخ شائع: إهمال إشارة الربع (ASTC) عند حساب cos في الربع الثاني أو sin في الثالث.',
    aliases: [
      'trig-unit',
      'math_11_11',
      'math_12_06',
      'math_12_07',
      'trig',
      'حساب المثلثات',
      'المتطابقات المثلثيه',
      'دائره الوحده',
      'ضعف الزاويه',
      'نصف الزاويه',
    ],
    controls: [
      { kind: 'slider', id: 'angle', labelAr: 'الزاوية (θ)', min: 0, max: 360, step: 15, defaultValue: 60, unit: '°' },
      { kind: 'toggle', id: 'showTan', labelAr: 'الدالة المعروضة', onLabelAr: 'tan(θ)', offLabelAr: 'sin / cos', defaultValue: false },
    ],
    compute: (values) => {
      const snapped = nearestTrigAngle(readNum(values.angle, 60));
      const row = TRIG_TABLE[snapped];
      const showTan = readBool(values.showTan, false);
      const quad =
        snapped === 0 || snapped === 90 || snapped === 180 || snapped === 270 || snapped === 360
          ? 'زاوية ربعية على المحاور'
          : snapped < 90
            ? 'الربع الأول (+,+)'
            : snapped < 180
              ? 'الربع الثاني (−,+)'
              : snapped < 270
                ? 'الربع الثالث (−,−)'
                : 'الربع الرابع (+,−)';
      return {
        formulaLtr: showTan
          ? `tan(${snapped}°)`
          : `sin(${snapped}°), cos(${snapped}°)`,
        resultLabelAr: 'القيمة الدقيقة',
        resultValueLtr: showTan ? row.tan : `${row.sin} , ${row.cos}`,
        insightAr: `${quad}. عند cos(θ) = 0 تكون tan(θ) غير معرّفة.`,
        visual: { kind: 'unit-circle', angleDeg: snapped },
      };
    },
  },
  {
    id: 'matrices-det',
    track: 'tahsili',
    subject: 'math',
    titleAr: 'المصفوفات والمحدد 2×2 والنظير الضربي',
    summaryAr: 'غيّر عناصر المصفوفة لحساب المحدد |A| = ad − bc والتحقق من وجود نظير ضربي.',
    trapNoteAr: 'فخ شائع: البحث عن نظير ضربي لمصفوفة محددها صفر (مصفوفة مفردة).',
    aliases: [
      'matrices-det',
      'math_11_02',
      'math_11_03',
      'matrices',
      'determinant',
      'المصفوفات',
      'المحددات',
      'قاعده كرامر',
      'النظير الضربي',
    ],
    controls: [
      { kind: 'slider', id: 'a', labelAr: 'العنصر (a)', min: -5, max: 5, step: 1, defaultValue: 3 },
      { kind: 'slider', id: 'b', labelAr: 'العنصر (b)', min: -5, max: 5, step: 1, defaultValue: 2 },
      { kind: 'slider', id: 'c', labelAr: 'العنصر (c)', min: -5, max: 5, step: 1, defaultValue: 1 },
      { kind: 'slider', id: 'd', labelAr: 'العنصر (d)', min: -5, max: 5, step: 1, defaultValue: 4 },
    ],
    compute: (values) => {
      const a = Math.round(readNum(values.a, 3));
      const b = Math.round(readNum(values.b, 2));
      const c = Math.round(readNum(values.c, 1));
      const d = Math.round(readNum(values.d, 4));
      const det = a * d - b * c;
      return {
        formulaLtr: `|A| = (${a})(${d}) - (${b})(${c})`,
        resultLabelAr: 'المحدد |A|',
        resultValueLtr: `${det}`,
        insightAr:
          det === 0
            ? 'المصفوفة مفردة؛ ليس لها نظير ضربي.'
            : 'قابلة للانعكاس: بدّل a مع d واعكس إشارة b وc ثم اقسم على المحدد.',
      };
    },
  },
  {
    id: 'complex-polar',
    track: 'tahsili',
    subject: 'math',
    titleAr: 'الأعداد المركبة والصورة القطبية وديموافر',
    summaryAr: 'حرّك الجزء الحقيقي (a) والتخيلي (b) والأس (n) لمشاهدة المقياس r والسعة θ على المستوى المركب.',
    trapNoteAr: 'فخ شائع: تحديد السعة θ من tan(b/a) فقط دون تعديل الربع عندما يكون الجزء الحقيقي a سالباً.',
    aliases: [
      'complex-polar',
      'math_11_04',
      'math_12_13',
      'complex',
      'demoivre',
      'de-moivre',
      'polar',
      'الاعداد المركبه',
      'العدد المركب',
      'الاعداد المركبه ونظريه ديموافر',
      'ديموافر',
      'نظريه ديموافر',
      'الاحداثيات القطبيه',
      'الصوره القطبيه',
      'المستوي المركب',
      'سعه العدد المركب',
      'مقياس العدد المركب',
    ],
    controls: [
      { kind: 'slider', id: 'a', labelAr: 'الجزء الحقيقي (a)', min: -5, max: 5, step: 1, defaultValue: 1 },
      { kind: 'slider', id: 'b', labelAr: 'الجزء التخيلي (b)', min: -5, max: 5, step: 1, defaultValue: 1 },
      { kind: 'slider', id: 'n', labelAr: 'الأس (n) لديموافر', min: 1, max: 4, step: 1, defaultValue: 1 },
    ],
    compute: (values) => {
      const a = cleanZero(Math.round(readNum(values.a, 1)));
      const b = cleanZero(Math.round(readNum(values.b, 1)));
      const n = Math.max(1, Math.min(4, Math.round(readNum(values.n, 1))));
      const rSq = a * a + b * b;
      const rNum = Math.sqrt(rSq);
      const rText = rSq === 0 ? '0' : Number.isInteger(rNum) ? `${rNum}` : `√${rSq}`;
      const rawDeg = rSq === 0 ? 0 : (Math.atan2(b, a) * 180) / Math.PI;
      const theta = +((rawDeg + 360) % 360).toFixed(1);
      const nTheta = +((theta * n) % 360).toFixed(1);
      const bSign = b >= 0 ? '+' : '-';

      if (n > 1) {
        const rn = Math.pow(rNum, n);
        const rnText = Number.isInteger(Math.round(rn * 100) / 100)
          ? `${+(rn.toFixed(2))}`
          : `${rn.toFixed(2)}`;
        return {
          formulaLtr: `z^${n} = r^${n}(cos ${n}θ + i sin ${n}θ)`,
          resultLabelAr: `المقياس r^${n} / السعة`,
          resultValueLtr: `${rnText} | ${nTheta}°`,
          insightAr: `بنظرية ديموافر نرفع المقياس للأس ${n} ونضرب السعة الأصلية (${theta}°) في ${n}.`,
          visual: { kind: 'complex-plane', re: a, im: b, angleDeg: theta },
        };
      }

      return {
        formulaLtr: `z = ${a} ${bSign} ${Math.abs(b)}i  |  r = √(a² + b²)`,
        resultLabelAr: 'المقياس r / السعة θ',
        resultValueLtr: `${rText} | ${theta}°`,
        insightAr:
          a < 0
            ? 'الجزء الحقيقي سالب: نضيف 180° عند حساب السعة من tan⁻¹(b/a).'
            : a === 0 && b === 0
              ? 'العدد يقع في نقطة الأصل؛ مقياسه صفر وسعته غير معرّفة.'
              : 'العدد في النصف الأيمن: السعة مباشرة من atan2(b, a).',
        visual: { kind: 'complex-plane', re: a, im: b, angleDeg: theta },
      };
    },
  },
  {
    id: 'quadratic-roots',
    track: 'tahsili',
    subject: 'math',
    titleAr: 'الدوال التربيعية والمميز والجذور',
    summaryAr: 'غيّر معاملات f(x) = ax² + bx + c لمشاهدة المنحنى وقيمة المميز Δ ونوع الجذور.',
    trapNoteAr: 'فخ شائع: الخلط بين إشارة المميز (Δ < 0 جذران مركبان) وقيمة c.',
    aliases: [
      'quadratic-roots',
      'math_11_05',
      'math_11_06',
      'quadratic',
      'polynomial',
      'كثيرات الحدود',
      'القسمه التركيبيه',
      'الجذور والاصفار',
      'نظريه الباقي',
      'المميز',
      'المعادله التربيعيه',
    ],
    controls: [
      { kind: 'slider', id: 'a', labelAr: 'المعامل (a)', min: -2, max: 2, step: 1, defaultValue: 1 },
      { kind: 'slider', id: 'b', labelAr: 'المعامل (b)', min: -4, max: 4, step: 1, defaultValue: -2 },
      { kind: 'slider', id: 'c', labelAr: 'الثابت (c)', min: -4, max: 4, step: 1, defaultValue: -3 },
    ],
    compute: (values) => {
      let a = Math.round(readNum(values.a, 1));
      if (a === 0) a = 1;
      const b = Math.round(readNum(values.b, -2));
      const c = Math.round(readNum(values.c, -3));
      const disc = b * b - 4 * a * c;
      const rootsLabel =
        disc > 0
          ? 'جذران حقيقيان مختلفان'
          : disc === 0
            ? 'جذر حقيقي مكرر'
            : 'جذران مركبان مترافقان';
      return {
        formulaLtr: 'Δ = b² - 4ac',
        resultLabelAr: 'قيمة المميز Δ',
        resultValueLtr: `${disc}`,
        insightAr: `${rootsLabel}. محور التماثل x = ${cleanZero(+(-b / (2 * a)).toFixed(2))}.`,
        visual: { kind: 'parabola', a, b, c },
      };
    },
  },
  {
    id: 'sequences-series',
    track: 'tahsili',
    subject: 'math',
    titleAr: 'المتتابعات والمتسلسلات الحسابية والهندسية',
    summaryAr: 'بدّل بين الحسابية والهندسية لحساب الحد النوني ومجموع أول n حدود.',
    trapNoteAr: 'فخ شائع: استخدام أس n بدلاً من (n − 1) في قانون الحد النوني.',
    aliases: [
      'sequences-series',
      'math_11_09',
      'sequence',
      'series',
      'المتتابعات',
      'المتسلسلات',
      'الحسابيه',
      'الهندسيه',
    ],
    controls: [
      {
        kind: 'toggle',
        id: 'isGeo',
        labelAr: 'نوع المتتابعة',
        onLabelAr: 'هندسية',
        offLabelAr: 'حسابية',
        defaultValue: false,
      },
      { kind: 'slider', id: 'a1', labelAr: 'الحد الأول (a₁)', min: 1, max: 10, step: 1, defaultValue: 2 },
      { kind: 'slider', id: 'step', labelAr: 'الأساس (d أو r)', min: 1, max: 5, step: 1, defaultValue: 3 },
      { kind: 'slider', id: 'n', labelAr: 'رتبة الحد (n)', min: 1, max: 8, step: 1, defaultValue: 5 },
    ],
    compute: (values) => {
      const isGeo = readBool(values.isGeo, false);
      const a1 = Math.round(readNum(values.a1, 2));
      const d = Math.round(readNum(values.step, 3));
      const n = Math.max(1, Math.round(readNum(values.n, 5)));
      if (isGeo) {
        const an = a1 * Math.pow(d, n - 1);
        const sn = d === 1 ? a1 * n : (a1 * (Math.pow(d, n) - 1)) / (d - 1);
        return {
          formulaLtr: `a_${n} = a₁·r^(n-1)`,
          resultLabelAr: `a_${n} / المجموع S_${n}`,
          resultValueLtr: `${an} | ${Math.round(sn)}`,
          insightAr: 'في الهندسية نضرب في الأساس الثابت r في كل خطوة.',
        };
      }
      const an = a1 + (n - 1) * d;
      const sn = (n / 2) * (a1 + an);
      return {
        formulaLtr: `a_${n} = a₁ + (n - 1)d`,
        resultLabelAr: `a_${n} / المجموع S_${n}`,
        resultValueLtr: `${an} | ${sn}`,
        insightAr: 'في الحسابية الفرق بين أي حدين متتاليين ثابت ويساوي d.',
      };
    },
  },
  {
    id: 'exp-log-lab',
    track: 'tahsili',
    subject: 'math',
    titleAr: 'الدوال الأسية واللوغاريتمية',
    summaryAr: 'استكشف التحويل المباشر بين الصيغة الأسية واللوغاريتمية بضغطة واحدة.',
    trapNoteAr: 'فخ شائع: نسيان أن log_b(1) = 0 دائماً، ومجال اللوغاريتم أعداد موجبة فقط.',
    aliases: [
      'exp-log-lab',
      'math_12_04',
      'math_12_05',
      'log',
      'logarithm',
      'exponential',
      'الاسيه',
      'اللوغاريتميه',
      'اللوغاريتمات',
    ],
    controls: [
      { kind: 'slider', id: 'base', labelAr: 'الأساس (b)', min: 2, max: 5, step: 1, defaultValue: 2 },
      { kind: 'slider', id: 'exp', labelAr: 'الأس (x)', min: 0, max: 5, step: 1, defaultValue: 3 },
      { kind: 'toggle', id: 'asLog', labelAr: 'طريقة العرض', onLabelAr: 'لوغاريتمية', offLabelAr: 'أسية', defaultValue: true },
    ],
    compute: (values) => {
      const b = Math.round(readNum(values.base, 2));
      const x = Math.round(readNum(values.exp, 3));
      const val = Math.pow(b, x);
      const asLog = readBool(values.asLog, true);
      return {
        formulaLtr: asLog ? `log_${b}(${val}) = ${x}` : `${b}^${x} = ${val}`,
        resultLabelAr: 'الصورة العكسية',
        resultValueLtr: asLog ? `${b}^${x} = ${val}` : `log_${b}(${val}) = ${x}`,
        insightAr: 'الدالة اللوغاريتمية هي عكس الدالة الأسية لنفس الأساس.',
      };
    },
  },
  {
    id: 'conic-parabola',
    track: 'tahsili',
    subject: 'math',
    titleAr: 'القطع المكافئ ورأسه وفتحته',
    summaryAr: 'غيّر إحداثيات الرأس (h, k) وشاهد انزياح القطع المكافئ واتجاه فتحته.',
    trapNoteAr: 'فخ شائع: عكس إشارة h عند قراءة الرأس من الصورة القياسية (x − h)².',
    aliases: [
      'conic-parabola',
      'math_12_08',
      'parabola',
      'القطع المكافئ',
      'القطع المكافئ وخصائصه',
    ],
    controls: [
      { kind: 'slider', id: 'h', labelAr: 'إحداثي الرأس (h)', min: -4, max: 4, step: 1, defaultValue: 1 },
      { kind: 'slider', id: 'k', labelAr: 'إحداثي الرأس (k)', min: -4, max: 4, step: 1, defaultValue: -2 },
      { kind: 'toggle', id: 'up', labelAr: 'اتجاه الفتحة', onLabelAr: 'لأعلى (+)', offLabelAr: 'لأسفل (−)', defaultValue: true },
    ],
    compute: (values) => {
      const h = cleanZero(Math.round(readNum(values.h, 1)));
      const k = cleanZero(Math.round(readNum(values.k, -2)));
      const a = readBool(values.up, true) ? 0.5 : -0.5;
      const b = -2 * a * h;
      const c = a * h * h + k;
      return {
        formulaLtr: `y = ${a}(x - ${h})² ${fmtSigned(k)}`,
        resultLabelAr: 'الرأس (h, k)',
        resultValueLtr: `(${h}, ${k})`,
        insightAr: `الفتحة ${a > 0 ? 'لأعلى' : 'لأسفل'} ومحور التماثل x = ${h}.`,
        visual: { kind: 'parabola', a, b, c },
      };
    },
  },
  {
    id: 'vectors-dot',
    track: 'tahsili',
    subject: 'math',
    titleAr: 'المتجهات والضرب الداخلي والتعامد',
    summaryAr: 'حرّك مركبات المتجهين u وv وشاهد اتجاههما وقيمة الضرب الداخلي u·v.',
    trapNoteAr: 'فخ شائع: يتعامد المتجهان فقط عندما يساوي الضرب الداخلي u·v = 0.',
    aliases: [
      'vectors-dot',
      'math_12_11',
      'math_12_12',
      'vector',
      'vectors',
      'المتجهات',
      'الضرب الداخلي',
      'الضرب الاتجاهي',
    ],
    controls: [
      { kind: 'slider', id: 'ax', labelAr: 'مركبة u_x', min: -5, max: 5, step: 1, defaultValue: 3 },
      { kind: 'slider', id: 'ay', labelAr: 'مركبة u_y', min: -5, max: 5, step: 1, defaultValue: 2 },
      { kind: 'slider', id: 'bx', labelAr: 'مركبة v_x', min: -5, max: 5, step: 1, defaultValue: -2 },
      { kind: 'slider', id: 'by', labelAr: 'مركبة v_y', min: -5, max: 5, step: 1, defaultValue: 3 },
    ],
    compute: (values) => {
      const ax = Math.round(readNum(values.ax, 3));
      const ay = Math.round(readNum(values.ay, 2));
      const bx = Math.round(readNum(values.bx, -2));
      const by = Math.round(readNum(values.by, 3));
      const dot = ax * bx + ay * by;
      const lenU = Math.sqrt(ax * ax + ay * ay).toFixed(2);
      return {
        formulaLtr: 'u·v = u_x·v_x + u_y·v_y',
        resultLabelAr: 'الضرب الداخلي / طول u',
        resultValueLtr: `${dot} | ${lenU}`,
        insightAr:
          dot === 0
            ? 'الضرب الداخلي صفر — المتجهان متعامدان ⊥.'
            : 'كلما اقترب الضرب الداخلي من الصفر اقتربت الزاوية بينهما من 90°.',
        visual: { kind: 'vector-2d', ax, ay, bx, by },
      };
    },
  },
  {
    id: 'limits-rational',
    track: 'tahsili',
    subject: 'math',
    titleAr: 'النهايات الكسرية وإزالة عدم التعيين',
    summaryAr: 'قارن التعويض المباشر مع التحليل الجبري لإيجاد النهاية عند الثقب.',
    trapNoteAr: 'فخ شائع: اعتبار 0/0 يعني عدم وجود نهاية بدلاً من التحليل واختصار العامل المشترك.',
    aliases: ['limits-rational', 'math_12_15', 'limits', 'تقدير النهايات', 'النهايات', 'النهايه'],
    controls: [
      { kind: 'slider', id: 'a', labelAr: 'قيمة الاقتراب (a)', min: 1, max: 4, step: 1, defaultValue: 2 },
      { kind: 'toggle', id: 'factored', labelAr: 'طريقة الحل', onLabelAr: 'بعد التحليل', offLabelAr: 'تعويض مباشر', defaultValue: true },
    ],
    compute: (values) => {
      const a = Math.round(readNum(values.a, 2));
      const factored = readBool(values.factored, true);
      if (!factored) {
        return {
          formulaLtr: `lim (x → ${a}) (x² - ${a * a}) / (x - ${a})`,
          resultLabelAr: 'التعويض المباشر',
          resultValueLtr: '0 / 0',
          insightAr: 'صورة غير معينة؛ بدّل إلى «بعد التحليل» لاختصار العامل المشترك (x − a).',
          visual: { kind: 'line-plot', slope: 1, intercept: a, holeX: a },
        };
      }
      const limitVal = 2 * a;
      return {
        formulaLtr: `lim (x → ${a}) (x + ${a})`,
        resultLabelAr: 'قيمة النهاية',
        resultValueLtr: `${limitVal}`,
        insightAr: 'الدالة مستمرة عند جميع النقاط عدا الثقب عند x = a.',
        visual: { kind: 'line-plot', slope: 1, intercept: a, holeX: a },
      };
    },
  },
  {
    id: 'derivative-power',
    track: 'tahsili',
    subject: 'math',
    titleAr: 'مشتقة دالة القوة وميل المماس',
    summaryAr: 'عدّل المعامل ونقطة التعويض وشاهد المنحنى وخط المماس يتحركان لحظياً.',
    trapNoteAr: 'فخ شائع: نسيان ضرب المعامل في الأس أو طرح 1 من الأس عند الاشتقاق.',
    aliases: ['derivative-power', 'math_12_16', 'math_12_17', 'derivative', 'المشتقه', 'الاشتقاق', 'تطبيقات الاشتقاق', 'ميل المماس'],
    controls: [
      { kind: 'slider', id: 'c', labelAr: 'المعامل (c)', min: 0.5, max: 2, step: 0.5, defaultValue: 0.5 },
      { kind: 'slider', id: 'x', labelAr: 'نقطة المماس (x)', min: -3, max: 3, step: 1, defaultValue: 2 },
    ],
    compute: (values) => {
      const c = readNum(values.c, 0.5);
      const x = Math.round(readNum(values.x, 2));
      const newC = +(2 * c).toFixed(1);
      const slope = +(newC * x).toFixed(1);
      return {
        formulaLtr: `f(x) = ${c}x² ⇒ f'(x) = ${newC}x`,
        resultLabelAr: `ميل المماس f'(${x})`,
        resultValueLtr: `${slope}`,
        insightAr: 'عندما يكون الميل صفراً تكون الدالة عند قيمة عظمى أو صغرى محلية.',
        visual: { kind: 'parabola', a: c, b: 0, c: 0, tangentAtX: x },
      };
    },
  },
  {
    id: 'integral-power',
    track: 'tahsili',
    subject: 'math',
    titleAr: 'التكامل المحدد والمساحة تحت المنحنى',
    summaryAr: 'غيّر الحد الأعلى (b) وشاهد المنطقة المظللة تحت المنحنى تتغير قيمتها فورياً.',
    trapNoteAr: 'فخ شائع: في التكامل المحدد نطرح قيمة الأصلية عند الحد الأدنى من الحد الأعلى.',
    aliases: ['integral-power', 'math_12_18', 'integral', 'التكامل', 'المساحه تحت المنحني'],
    controls: [
      { kind: 'slider', id: 'b', labelAr: 'الحد الأعلى (b)', min: 1, max: 4, step: 1, defaultValue: 3 },
      { kind: 'slider', id: 'k', labelAr: 'المعامل (k)', min: 0.5, max: 1.5, step: 0.5, defaultValue: 0.5 },
    ],
    compute: (values) => {
      const b = Math.round(readNum(values.b, 3));
      const k = readNum(values.k, 0.5);
      const area = +((k * b * b * b) / 3).toFixed(2);
      return {
        formulaLtr: `∫[0→${b}] ${k}x² dx`,
        resultLabelAr: 'المساحة المظللة',
        resultValueLtr: `${area}`,
        insightAr: 'الدالة الأصلية هي (k/3)x³ ويُعوض بحدي التكامل من 0 إلى b.',
        visual: { kind: 'parabola', a: k, b: 0, c: 0, shadeFrom: 0, shadeTo: b },
      };
    },
  },
  {
    id: 'conic-classify',
    track: 'tahsili',
    subject: 'math',
    titleAr: 'تصنيف القطوع المخروطية (المميز B²−4AC)',
    summaryAr: 'غيّر معاملات المعادلة العامة Ax² + Bxy + Cy² لتحديد نوع القطع المخروطي فوراً.',
    trapNoteAr: 'فخ شائع: عندما يكون Δ < 0 يكون دائرة فقط إذا كان A = C وB = 0، وإلا فهو قطع ناقص.',
    aliases: [
      'conic-classify',
      'math_12_09',
      'math_12_10',
      'ellipse',
      'hyperbola',
      'conic',
      'القطع الناقص',
      'القطع الناقص والدائره',
      'القطع الزائد',
      'القطوع المخروطيه',
      'تحديد نوع القطع المخروطي',
    ],
    controls: [
      { kind: 'slider', id: 'A', labelAr: 'المعامل (A)', min: -4, max: 4, step: 1, defaultValue: 2 },
      { kind: 'slider', id: 'B', labelAr: 'المعامل (B)', min: -4, max: 4, step: 1, defaultValue: 0 },
      { kind: 'slider', id: 'C', labelAr: 'المعامل (C)', min: -4, max: 4, step: 1, defaultValue: 3 },
    ],
    compute: (values) => {
      const A = Math.round(readNum(values.A, 2));
      const B = Math.round(readNum(values.B, 0));
      const C = Math.round(readNum(values.C, 3));
      const disc = B * B - 4 * A * C;
      const typeAr =
        disc > 0
          ? 'قطع زائد'
          : disc === 0
            ? 'قطع مكافئ'
            : A === C && B === 0
              ? 'دائرة'
              : 'قطع ناقص';
      return {
        formulaLtr: `Δ = B² - 4AC = (${B})² - 4(${A})(${C})`,
        resultLabelAr: 'نوع القطع',
        resultValueLtr: `${typeAr} (${disc})`,
        insightAr:
          disc > 0
            ? 'المميز موجب (Δ > 0): يمثل قطعاً زائداً.'
            : disc === 0
              ? 'المميز صفر (Δ = 0): يمثل قطعاً مكافئاً.'
              : A === C && B === 0
                ? 'المميز سالب مع A = C وB = 0: يمثل دائرة.'
                : 'المميز سالب (Δ < 0): يمثل قطعاً ناقصاً.',
      };
    },
  },
  {
    id: 'normal-distribution',
    track: 'tahsili',
    subject: 'math',
    titleAr: 'التوزيع الطبيعي والقاعدة التجريبية',
    summaryAr: 'غيّر المتوسط (μ) والانحراف المعياري (σ) ومدى الانحراف لمشاهدة نسبة البيانات تحت المنحنى الجرسي.',
    trapNoteAr: 'فخ شائع: تذكّر النسب الثابتة: 68% ضمن ±1σ، 95% ضمن ±2σ، و99.7% ضمن ±3σ.',
    aliases: [
      'normal-distribution',
      'math_12_14',
      'normal',
      'binomial',
      'التوزيع الطبيعي',
      'ذات الحدين',
      'الاحصاء',
      'الانحراف المعياري',
    ],
    controls: [
      {
        kind: 'choice',
        id: 'k',
        labelAr: 'المدى حول المتوسط',
        defaultValue: '1',
        options: [
          { value: '1', labelAr: '±1σ (68%)' },
          { value: '2', labelAr: '±2σ (95%)' },
          { value: '3', labelAr: '±3σ (99.7%)' },
        ],
      },
      { kind: 'slider', id: 'mu', labelAr: 'المتوسط (μ)', min: 50, max: 100, step: 5, defaultValue: 70 },
      { kind: 'slider', id: 'sigma', labelAr: 'الانحراف (σ)', min: 2, max: 12, step: 1, defaultValue: 5 },
    ],
    compute: (values) => {
      const kNum = Number(readStr(values.k, '1'));
      const k: 1 | 2 | 3 = kNum === 2 ? 2 : kNum === 3 ? 3 : 1;
      const mu = Math.round(readNum(values.mu, 70));
      const sigma = Math.round(readNum(values.sigma, 5));
      const low = mu - k * sigma;
      const high = mu + k * sigma;
      const pct = k === 1 ? '68%' : k === 2 ? '95%' : '99.7%';
      return {
        formulaLtr: `[μ - ${k}σ , μ + ${k}σ] = [${low} , ${high}]`,
        resultLabelAr: 'النسبة ضمن المدى',
        resultValueLtr: pct,
        insightAr: `${pct} من القيم تقع بين ${low} و${high} في التوزيع الطبيعي المتماثل.`,
        visual: { kind: 'bell-curve', kSigma: k },
      };
    },
  },
  {
    id: 'func-composition',
    track: 'tahsili',
    subject: 'math',
    titleAr: 'تركيب الدوال والدالة العكسية',
    summaryAr: 'قارن بين [f∘g](x) و[g∘f](x) عند تغيير قيمة x لترى أن التركيب غير إبدالي.',
    trapNoteAr: 'فخ شائع: البدء بالتعويض في الدالة الخارجية بدلاً من الداخلية (في [f∘g](x) نبدأ بـ g(x) أولاً).',
    aliases: [
      'func-composition',
      'math_11_07',
      'composition',
      'inverse',
      'تركيب الدوال',
      'الداله العكسيه',
      'الداله الجذريه',
    ],
    controls: [
      { kind: 'slider', id: 'x', labelAr: 'المدخلة (x)', min: -3, max: 4, step: 1, defaultValue: 2 },
      { kind: 'toggle', id: 'fgFirst', labelAr: 'الترتيب', onLabelAr: '[f∘g](x)', offLabelAr: '[g∘f](x)', defaultValue: true },
    ],
    compute: (values) => {
      const x = Math.round(readNum(values.x, 2));
      const fgFirst = readBool(values.fgFirst, true);
      if (fgFirst) {
        const gx = x * x;
        const res = 2 * gx + 1;
        return {
          formulaLtr: `f(g(${x})) = f(${gx}) = 2(${gx}) + 1`,
          resultLabelAr: 'الناتج [f∘g]',
          resultValueLtr: `${res}`,
          insightAr: 'نحسب الدالة الداخلية g(x) = x² أولاً ثم نعوّض الناتج داخل f(x) = 2x + 1.',
        };
      }
      const fx = 2 * x + 1;
      const res = fx * fx;
      return {
        formulaLtr: `g(f(${x})) = g(${fx}) = (${fx})²`,
        resultLabelAr: 'الناتج [g∘f]',
        resultValueLtr: `${res}`,
        insightAr: 'لاحظ اختلاف الناتج عن [f∘g](x) لأن تركيب الدوال غير إبدالي غالباً.',
      };
    },
  },
  {
    id: 'probability-basic',
    track: 'tahsili',
    subject: 'math',
    titleAr: 'الاحتمال الأساسي والحدث المتمم',
    summaryAr: 'قارن احتمال وقوع الحدث P(A) باحتمال عدم وقوعه P(A′) عند تغيير الحالات.',
    trapNoteAr: 'فخ شائع: نسيان طرح احتمال الحدث من 1 عند طلب احتمال «عدم» الوقوع.',
    aliases: [
      'probability-basic',
      'math_11_10',
      'probability',
      'الاحتمالات',
      'الاحتمال',
      'التباديل والتوافيق',
    ],
    controls: [
      { kind: 'slider', id: 'fav', labelAr: 'الحالات المواتية', min: 0, max: 12, step: 1, defaultValue: 3 },
      { kind: 'slider', id: 'total', labelAr: 'فضاء العينة الكلي', min: 4, max: 20, step: 1, defaultValue: 12 },
      { kind: 'toggle', id: 'complement', labelAr: 'المطلوب', onLabelAr: 'المتمم P(A′)', offLabelAr: 'الحدث P(A)', defaultValue: false },
    ],
    compute: (values) => {
      const total = Math.max(1, Math.round(readNum(values.total, 12)));
      const fav = Math.min(total, Math.max(0, Math.round(readNum(values.fav, 3))));
      const complement = readBool(values.complement, false);
      const num = complement ? total - fav : fav;
      const pct = +((num / total) * 100).toFixed(1);
      return {
        formulaLtr: complement ? `1 - ${fav}/${total}` : `${fav}/${total}`,
        resultLabelAr: complement ? 'احتمال عدم الوقوع' : 'احتمال الوقوع',
        resultValueLtr: `${pct}%`,
        insightAr: 'مجموع P(A) + P(A′) يساوي دائماً 1 (100%).',
        visual: { kind: 'probability-bar', fav, total, complement },
      };
    },
  },
  {
    id: 'functions-variation',
    track: 'tahsili',
    subject: 'math',
    titleAr: 'الدوال النسبية والتغير ومعدل التغير',
    summaryAr: 'استكشف العلاقة الطردية ومعدل التغير على الخط المستقيم.',
    trapNoteAr: 'فخ شائع: في التغير العكسي (xy = k) تزداد y عندما تقل x وليس العكس.',
    aliases: [
      'functions-variation',
      'math_11_08',
      'math_12_02',
      'variation',
      'الدوال النسبيه',
      'التغير',
      'معدل التغير',
      'القيم القصوي',
    ],
    controls: [
      { kind: 'slider', id: 'm', labelAr: 'معدل التغير (m)', min: -3, max: 3, step: 0.5, defaultValue: 2 },
      { kind: 'slider', id: 'x', labelAr: 'المدخلة (x)', min: -4, max: 4, step: 1, defaultValue: 2 },
    ],
    compute: (values) => {
      const m = cleanZero(readNum(values.m, 2));
      const x = cleanZero(Math.round(readNum(values.x, 2)));
      const y = cleanZero(+(m * x).toFixed(2));
      return {
        formulaLtr: `f(x) = ${m}x`,
        resultLabelAr: `f(${x})`,
        resultValueLtr: `${y}`,
        insightAr: 'مضاعفة x تضاعف الناتج مباشرة بنفس معامل التناسب m.',
        visual: { kind: 'line-plot', slope: m, intercept: 0 },
      };
    },
  },
];

export const TAHSILI_MATH_LABS: readonly LabSkillDefinition[] = RAW_TAHSILI_MATH_LABS.map((lab) => {
  const specPred: LabPredictionPrompt | undefined = lab.prediction ?? MATH_LAB_PREDICTIONS[lab.id];
  if (!specPred) {
    throw new Error(`Missing skill-specific POET prediction for math lab '${lab.id}'`);
  }
  const shuffled = shuffleOptionsDeterministic<string>(
    specPred.choices,
    specPred.correctIndex,
    `${lab.id}:prediction`
  );
  const choices: readonly [string, string, string] = [
    shuffled.options[0],
    shuffled.options[1],
    shuffled.options[2],
  ];
  const correctIndex: 0 | 1 | 2 =
    shuffled.correctIndex === 1 ? 1 : shuffled.correctIndex === 2 ? 2 : 0;
  return {
    ...lab,
    prediction: {
      ...specPred,
      choices,
      correctIndex,
    },
  };
});
