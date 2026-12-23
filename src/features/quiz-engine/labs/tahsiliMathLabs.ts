import type { LabSkillDefinition } from './types';

function readNum(raw: number | boolean | undefined, fallback: number): number {
  return typeof raw === 'number' && Number.isFinite(raw) ? raw : fallback;
}

function readBool(raw: number | boolean | undefined, fallback: boolean): boolean {
  return typeof raw === 'boolean' ? raw : fallback;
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

export const TAHSILI_MATH_LABS: readonly LabSkillDefinition[] = [
  {
    id: 'polygon-angles',
    track: 'tahsili',
    subject: 'math',
    titleAr: 'زوايا المضلعات المنتظمة',
    summaryAr: 'استكشف مجموع الزوايا الداخلية والزاوية الداخلية الواحدة بتغيير عدد الأضلاع.',
    trapNoteAr: 'فخ شائع: الخلط بين مجموع الزوايا الداخلية (n−2)×180° ومجموع الزوايا الخارجية الثابت 360°.',
    aliases: ['polygon-angles', 'math_10_05', 'math_10_03', 'مضلعات', 'الأشكال الرباعية', 'زوايا المضلع'],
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
          resultLabelAr: 'الزاوية الخارجية الواحدة',
          resultValueLtr: `${oneExt}°`,
          insightAr: 'مجموع الزوايا الخارجية لأي مضلع محدّب ثابت دائماً ويساوي 360°.',
        };
      }
      const sum = (n - 2) * 180;
      const oneInt = +(sum / n).toFixed(1);
      return {
        formulaLtr: `S = (${n} - 2) × 180° = ${sum}°`,
        resultLabelAr: 'الزاوية الداخلية الواحدة (منتظم)',
        resultValueLtr: `${oneInt}°`,
        insightAr: `زيادة عدد الأضلاع إلى ${n} تجعل مجموع الزوايا الداخلية ${sum}°.`,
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
    aliases: ['trig-unit', 'math_11_11', 'math_12_06', 'math_12_07', 'حساب المثلثات', 'المتطابقات المثلثية', 'دائرة الوحدة'],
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
          ? `tan(${snapped}°) = ${row.tan}`
          : `sin(${snapped}°) = ${row.sin}, cos(${snapped}°) = ${row.cos}`,
        resultLabelAr: 'الموقع على دائرة الوحدة',
        resultValueLtr: `${snapped}°`,
        insightAr: `${quad}. عند cos(θ)=0 تكون tan(θ) غير معرّفة.`,
      };
    },
  },
  {
    id: 'limits-rational',
    track: 'tahsili',
    subject: 'math',
    titleAr: 'النهايات الكسرية وإزالة عدم التعيين',
    summaryAr: 'قارن التعويض المباشر مع التحليل الجبري لإيجاد النهاية عند القيمة الحرجة.',
    trapNoteAr: 'فخ شائع: اعتبار الناتج 0/0 يعني عدم وجود نهاية بدلاً من تحليل البسط واختصار العامل المشترك.',
    aliases: ['limits-rational', 'math_12_15', 'تقدير النهايات', 'النهايات'],
    controls: [
      { kind: 'slider', id: 'a', labelAr: 'القيمة التي تقترب منها x (a)', min: 1, max: 6, step: 1, defaultValue: 2 },
      { kind: 'toggle', id: 'factored', labelAr: 'طريقة الحل', onLabelAr: 'بعد التحليل', offLabelAr: 'تعويض مباشر', defaultValue: true },
    ],
    compute: (values) => {
      const a = Math.round(readNum(values.a, 2));
      const factored = readBool(values.factored, true);
      if (!factored) {
        return {
          formulaLtr: `lim (x → ${a}) (x² - ${a * a}) / (x - ${a}) = 0 / 0`,
          resultLabelAr: 'الحالة الأولية',
          resultValueLtr: '0 / 0',
          insightAr: 'صورة غير معينة؛ بدّل إلى «بعد التحليل» لاختصار العامل المشترك (x−a).',
        };
      }
      const limitVal = 2 * a;
      return {
        formulaLtr: `lim (x → ${a}) (x + ${a}) = ${limitVal}`,
        resultLabelAr: 'قيمة النهاية',
        resultValueLtr: `${limitVal}`,
        insightAr: `بعد تحليل (x²−${a * a})=(x−${a})(x+${a}) واختصار (x−${a}) تصبح النهاية ${limitVal}.`,
      };
    },
  },
  {
    id: 'derivative-power',
    track: 'tahsili',
    subject: 'math',
    titleAr: 'مشتقة دالة القوة وميل المماس',
    summaryAr: 'عدّل المعامل والأس ونقطة التعويض لملاحظة قاعدة القوة وميل المماس فوراً.',
    trapNoteAr: 'فخ شائع: نسيان ضرب المعامل في الأس القديم أو نسيان طرح 1 من الأس عند الاشتقاق.',
    aliases: ['derivative-power', 'math_12_16', 'math_12_17', 'المشتقة', 'الاشتقاق', 'تطبيقات الاشتقاق'],
    controls: [
      { kind: 'slider', id: 'c', labelAr: 'المعامل (c)', min: 1, max: 6, step: 1, defaultValue: 3 },
      { kind: 'slider', id: 'p', labelAr: 'الأس (p)', min: 1, max: 4, step: 1, defaultValue: 2 },
      { kind: 'slider', id: 'x', labelAr: 'نقطة التعويض (x)', min: -2, max: 4, step: 1, defaultValue: 2 },
    ],
    compute: (values) => {
      const c = Math.round(readNum(values.c, 3));
      const p = Math.round(readNum(values.p, 2));
      const x = Math.round(readNum(values.x, 2));
      const newC = c * p;
      const newP = p - 1;
      const slope = newC * Math.pow(x, newP);
      const derivTerm = newP === 0 ? `${newC}` : newP === 1 ? `${newC}x` : `${newC}x^${newP}`;
      return {
        formulaLtr: `f(x)=${c}x^${p}  ⇒  f'(x)=${derivTerm}`,
        resultLabelAr: 'ميل المماس عند x',
        resultValueLtr: `f'(${x}) = ${slope}`,
        insightAr: `بقاعدة القوة: اضرب (${c}×${p}=${newC}) واطرح 1 من الأس ليصبح ${newP}.`,
      };
    },
  },
  {
    id: 'probability-basic',
    track: 'tahsili',
    subject: 'math',
    titleAr: 'الاحتمال الأساسي والحدث المتمم',
    summaryAr: 'قارن احتمال وقوع الحدث P(A) باحتمال عدم وقوعه P(A′) عند تغيير عدد الحالات.',
    trapNoteAr: 'فخ شائع: نسيان طرح احتمال الحدث من 1 عند طلب احتمال «عدم» الوقوع.',
    aliases: ['probability-basic', 'math_11_10', 'math_12_14', 'الاحتمالات', 'التباديل والتوافيق', 'التوزيع الطبيعي'],
    controls: [
      { kind: 'slider', id: 'fav', labelAr: 'الحالات المواتية', min: 0, max: 12, step: 1, defaultValue: 3 },
      { kind: 'slider', id: 'total', labelAr: 'فضاء العينة الكلي', min: 4, max: 20, step: 1, defaultValue: 12 },
      { kind: 'toggle', id: 'complement', labelAr: 'المطلوب', onLabelAr: "المتمم P(A')", offLabelAr: 'الحدث P(A)', defaultValue: false },
    ],
    compute: (values) => {
      const total = Math.max(1, Math.round(readNum(values.total, 12)));
      const fav = Math.min(total, Math.max(0, Math.round(readNum(values.fav, 3))));
      const complement = readBool(values.complement, false);
      const num = complement ? total - fav : fav;
      const pct = +((num / total) * 100).toFixed(1);
      return {
        formulaLtr: complement
          ? `P(A') = 1 - ${fav}/${total} = ${num}/${total}`
          : `P(A) = ${fav}/${total}`,
        resultLabelAr: complement ? 'احتمال عدم الوقوع' : 'احتمال الوقوع',
        resultValueLtr: `${pct}%`,
        insightAr: 'يجب أن يبقى مجموع P(A)+P(A′) مساوياً لـ 1 دائماً (100%).',
      };
    },
  },
];
