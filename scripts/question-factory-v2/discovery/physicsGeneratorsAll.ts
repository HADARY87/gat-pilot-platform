import type { FigureSpec, OptionKey, RawIntakeItem } from '../types';

export interface PhysicsBlueprint {
  stem: string;
  options: Record<OptionKey, string>;
  answer: OptionKey;
  explanation: string;
  triggerHint: string;
  distractorMap: Partial<Record<OptionKey, string>>;
  figureSpec?: FigureSpec | null;
  calcSpec?: RawIntakeItem['calcSpec'];
  grade: 10 | 11 | 12;
  subject: 'physics';
}

const ACTORS = ['سلمان', 'نورة', 'خالد', 'ليان', 'طارق', 'سارة', 'عمر', 'ريم', 'فيصل', 'هند', 'ماجد', 'دانة'];
const SETTINGS = ['مختبر المدرسة', 'تجربة عملية', 'نشاط صفي', 'مشروع علمي', 'اختبار تجريبي', 'معمل الفيزياء'];

function pick<T>(arr: ReadonlyArray<T>, idx: number): T {
  return arr[Math.abs(idx) % arr.length];
}

export const ALL_PHYSICS_GENERATOR_SLUGS: ReadonlyArray<string> = [
  'phys_10_01', 'phys_10_02', 'phys_10_03', 'phys_10_04', 'phys_10_05', 'phys_10_06',
  'phys_11_01', 'phys_11_02', 'phys_11_03', 'phys_11_04', 'phys_11_05',
  'phys_11_06', 'phys_11_07', 'phys_11_08', 'phys_11_09', 'phys_11_10',
  'phys_12_01', 'phys_12_02', 'phys_12_03', 'phys_12_04', 'phys_12_05',
  'phys_12_06', 'phys_12_07', 'phys_12_08', 'phys_12_09', 'phys_12_10',
  'phys_12_11', 'phys_12_12', 'phys_12_13', 'phys_12_14', 'phys_12_15', 'phys_12_16',
  'phys_impulse_collisions', 'phys_capacitors', 'phys_bernoulli', 'phys_relativity',
  'phys_nuclear_reactions', 'phys_particles', 'phys_gas_expansion', 'phys_magnification',
  'phys_quantum_atom',
];

export function hasPhysicsGenerator(skillSlug: string): boolean {
  return ALL_PHYSICS_GENERATOR_SLUGS.includes(skillSlug);
}

/**
 * Generates a unique, numerically verified, Arabic Tahsili Physics blueprint for ANY of the 32
 * canonical physics skills (`phys_10_01`..`phys_12_16`), with >=50% figure share when `seed` varies.
 */
export function generatePhysicsBlueprintAll(
  skillSlug: string,
  seed: number,
  attempt = 0
): PhysicsBlueprint | null {
  const n = seed + attempt * 13;
  const actor = pick(ACTORS, n);
  const setting = pick(SETTINGS, n + 2);
  const wantFig = n % 2 === 0;

  switch (skillSlug) {
    case 'phys_10_01': {
      const km = 2 + (n % 15);
      const meters = km * 1000;
      return {
        subject: 'physics',
        grade: 10,
        stem: wantFig
          ? `في الجدول المجاور للقياس والوحدات في النظام الدولي أثناء ${setting}، سجل ${actor} مسافة مقدارها $${km}$ كيلومتر؛ كم تساوي هذه المسافة بوحدة المتر؟`
          : `في درس القياس والوحدات وتحليل الأبعاد، حوّل ${actor} مسافة $${km}$ كيلومتر إلى وحدة المتر في النظام الدولي، ما الناتج الصحيح؟`,
        options: { A: `$${meters}$ متر`, B: `$${km * 100}$ متر`, C: `$${km * 10}$ متر`, D: `$${Number((km / 1000).toFixed(4))}$ متر` },
        answer: 'A',
        explanation: `البادئة كيلو تعني $10^3$، إذن $${km} \\times 1000 = ${meters}$ متر.`,
        triggerHint: 'التحويل من كيلومتر إلى متر يتم بالضرب في 1000.',
        distractorMap: { B: 'فخ الضرب في 100 بدل 1000.', C: 'فخ الضرب في 10 فقط.', D: 'فخ القسمة بدل الضرب.' },
        figureSpec: wantFig ? { kind: 'instrument_scale', title: 'مقياس تحويل الوحدات الدولية', mode: 'ruler', value: km, unitFrom: 'km', unitTo: 'm' } : null,
        calcSpec: { formula: 'product', operands: [km, 1000] },
      };
    }

    case 'phys_10_02': {
      const t = 2 + (n % 8);
      const v = 3 + ((n + 3) % 9);
      const x = t * v;
      return {
        subject: 'physics',
        grade: 10,
        stem: wantFig
          ? `من الرسم البياني لمنحنى الموقع والزمن، سجل ${actor} إزاحة جسم مقدارها $${x}$ متر خلال زمن $${t}$ ثوانٍ؛ احسب السرعة المتوسطة.`
          : `في ${setting} عن الحركة المنتظمة، قطع جسم إزاحة $${x}$ متر خلال $${t}$ ثوانٍ؛ ما مقدار السرعة المتوسطة؟`,
        options: { A: `$${v}$ م/ث`, B: `$${x * t}$ م/ث`, C: `$${x + t}$ م/ث`, D: `$${Math.max(1, x - t)}$ م/ث` },
        answer: 'A',
        explanation: `السرعة المتوسطة $v = \\frac{\\Delta x}{\\Delta t} = \\frac{${x}}{${t}} = ${v}$ م/ث.`,
        triggerHint: 'ميل منحنى الموقع والزمن يساوي السرعة المتوسطة.',
        distractorMap: { B: 'فخ الضرب: ضرب الإزاحة في الزمن.', C: 'فخ الجمع: جمع الإزاحة والزمن.', D: 'فخ الطرح: طرح الزمن من الإزاحة.' },
        figureSpec: wantFig ? { kind: 'displacement_time', title: 'منحنى الموقع والزمن', points: [{ t: 0, x: 0 }, { t: t / 2, x: x / 2 }, { t, x }], xLabel: 'الزمن t (s)', yLabel: 'الموقع x (m)' } : null,
        calcSpec: { formula: 'quotient', operands: [x, t] },
      };
    }

    case 'phys_10_03': {
      const a = 2 + (n % 7);
      const t = 3 + ((n + 1) % 8);
      const vf = a * t;
      return {
        subject: 'physics',
        grade: 10,
        stem: wantFig
          ? `في التمثيل البياني للسرعة والزمن، انطلق جسم من السكون بتسارع ثابت $${a}$ م/ث$^2$ لمدة $${t}$ ثوانٍ في ${setting}؛ ما السرعة النهائية؟`
          : `في معادلات الحركة والسقوط الحر، قاس ${actor} تسارع جسم انطلق من السكون بمعدل $${a}$ م/ث$^2$ خلال $${t}$ ثوانٍ؛ احسب السرعة النهائية.`,
        options: { A: `$${a + t}$ م/ث`, B: `$${vf}$ م/ث`, C: `$${Number((a / t).toFixed(2))}$ م/ث`, D: `$${vf * 2}$ م/ث` },
        answer: 'B',
        explanation: `بتطبيق $v_f = v_i + a t = 0 + ${a} \\times ${t} = ${vf}$ م/ث.`,
        triggerHint: 'عند الانطلاق من السكون تكون السرعة الابتدائية صفراً و$v_f = a t$.',
        distractorMap: { A: 'فخ الجمع بدل الضرب.', C: 'فخ القسمة بدل الضرب.', D: 'فخ مضاعفة الناتج.' },
        figureSpec: wantFig ? { kind: 'displacement_time', title: 'منحنى السرعة والزمن (تسارع ثابت)', points: [{ t: 0, x: 0 }, { t, x: 10 }], xLabel: 'الزمن t (s)', yLabel: 'السرعة v (m/s)', slopeLabel: `a = ${a} m/s²`, unknownEndY: true } : null,
        calcSpec: { formula: 'product', operands: [a, t] },
      };
    }

    case 'phys_10_04': {
      const m = 2 + (n % 9);
      const a = 3 + ((n + 2) % 7);
      const f = m * a;
      return {
        subject: 'physics',
        grade: 10,
        stem: wantFig
          ? `في الجدول المجاور لقوانين نيوتن، أثر ${actor} بقوة محصلة على جسم كتلته $${m}$ كجم فأكسبته تسارعاً $${a}$ م/ث$^2$؛ ما مقدار القوة المحصلة؟`
          : `وفق قانون نيوتن الثاني في ${setting}، جسم كتلته $${m}$ كجم يتحرك بتسارع $${a}$ م/ث$^2$؛ احسب القوة المحصلة المؤثرة عليه.`,
        options: { A: `$${f}$ نيوتن`, B: `$${m + a}$ نيوتن`, C: `$${Number((m / a).toFixed(2))}$ نيوتن`, D: `$${f * 2}$ نيوتن` },
        answer: 'A',
        explanation: `من قانون نيوتن الثاني: $F = m a = ${m} \\times ${a} = ${f}$ نيوتن.`,
        triggerHint: 'القوة المحصلة تساوي الكتلة مضروبة في التسارع.',
        distractorMap: { B: 'فخ الجمع بين الكتلة والتسارع.', C: 'فخ القسمة بدل الضرب.', D: 'فخ مضاعفة القوة.' },
        figureSpec: wantFig ? { kind: 'free_body_forces', title: 'مخطط القوة والتسارع (نيوتن الثاني)', mode: 'horizontal', massKg: m, accelMs2: a } : null,
        calcSpec: { formula: 'product', operands: [m, a] },
      };
    }

    case 'phys_10_05': {
      const mu = Number((0.1 * (2 + (n % 5))).toFixed(1));
      const fn = 20 + (n % 7) * 10;
      const fk = Number((mu * fn).toFixed(1));
      return {
        subject: 'physics',
        grade: 10,
        stem: wantFig
          ? `في الشكل المجاور للاحتكاك الحركي على سطح أفقي، سحب ${actor} صندوقاً قوته العمودية $${fn}$ نيوتن ومعامل الاحتكاك $${mu}$؛ احسب قوة الاحتكاك.`
          : `في ${setting} عن الاحتكاك والقوة العمودية، جسم قوته العمودية $${fn}$ نيوتن ومعامل الاحتكاك الحركي $${mu}$؛ ما مقدار قوة الاحتكاك؟`,
        options: { A: `$${Number((fn / mu).toFixed(1))}$ نيوتن`, B: `$${fk}$ نيوتن`, C: `$${Number((fn + mu).toFixed(1))}$ نيوتن`, D: `$${Number((fk * 2).toFixed(1))}$ نيوتن` },
        answer: 'B',
        explanation: `قوة الاحتكاك الحركي $f_k = \\mu_k F_N = ${mu} \\times ${fn} = ${fk}$ نيوتن.`,
        triggerHint: 'قوة الاحتكاك تساوي معامل الاحتكاك مضروباً في القوة العمودية.',
        distractorMap: { A: 'فخ القسمة على معامل الاحتكاك.', C: 'فخ الجمع بدل الضرب.', D: 'فخ مضاعفة قوة الاحتكاك.' },
        figureSpec: wantFig ? { kind: 'free_body_forces', title: 'مخطط القوى والاحتكاك الحركي', mode: 'incline', normalForceN: fn, frictionCoeff: mu } : null,
        calcSpec: { formula: 'product', operands: [mu, fn] },
      };
    }

    case 'phys_10_06': {
      const vx = 4 + (n % 8);
      const t = 2 + ((n + 1) % 6);
      const range = vx * t;
      return {
        subject: 'physics',
        grade: 10,
        stem: wantFig
          ? `في الشكل المجاور لحركة المقذوف في بعدين، أطلق ${actor} كرة بسرعة أفقية ثابتة $${vx}$ م/ث وبقيت في الهواء $${t}$ ثوانٍ؛ احسب المدى الأفقي.`
          : `في درس المقذوفات والحركة في بعدين، انطلق مقذوف بسرعة أفقية $${vx}$ م/ث لزمن تحليق $${t}$ ثوانٍ؛ ما المدى الأفقي للمقذوف؟`,
        options: { A: `$${vx + t}$ متر`, B: `$${Number((vx / t).toFixed(2))}$ متر`, C: `$${range}$ متر`, D: `$${range * 2}$ متر` },
        answer: 'C',
        explanation: `المدى الأفقي للمقذوف $R = v_x \\cdot t = ${vx} \\times ${t} = ${range}$ متر.`,
        triggerHint: 'السرعة الأفقية للمقذوف ثابتة، لذا المدى يساوي $v_x \\times t$.',
        distractorMap: { A: 'فخ الجمع بين السرعة والزمن.', B: 'فخ القسمة بدل الضرب.', D: 'فخ مضاعفة زمن التحليق.' },
        figureSpec: wantFig ? { kind: 'projectile_motion', title: 'مسار حركة المقذوف', vx, flightTime: t, markApex: false } : null,
        calcSpec: { formula: 'product', operands: [vx, t] },
      };
    }

    case 'phys_11_01': {
      const v = 4 + (n % 12) * 2;
      const r = 2 + ((n + 1) % 7);
      const ac = Number(((v * v) / r).toFixed(2));
      return {
        subject: 'physics',
        grade: 11,
        stem: wantFig
          ? `في الشكل المجاور لقانون الجذب الكوني والحركة الدائرية والجاذبية، يدور قمر بسرعة مدارية $${v}$ م/ث على مدار نصف بعده $${r}$ متر؛ احسب التسارع المركزي.`
          : `في ${setting} عن قانون الجذب الكوني وقوانين كبلر والجاذبية، يتحرك كوكب بسرعة مدارية $${v}$ م/ث على مدار بعده $${r}$ متر؛ ما التسارع المركزي؟`,
        options: { A: `$${ac}$ م/ث$^2$`, B: `$${Number((v / r).toFixed(2))}$ م/ث$^2$`, C: `$${v * r + 1}$ م/ث$^2$`, D: `$${v * v * r + 2}$ م/ث$^2$` },
        answer: 'A',
        explanation: `التسارع المركزي $a_c = \\frac{v^2}{r} = \\frac{${v}^2}{${r}} = ${ac}$ م/ث$^2$.`,
        triggerHint: 'لا تنسَ تربيع السرعة المدارية في قانون التسارع المركزي $v^2/r$.',
        distractorMap: { B: 'فخ نسيان تربيع السرعة.', C: 'فخ ضرب السرعة في البعد.', D: 'فخ الضرب بدل القسمة.' },
        figureSpec: wantFig ? { kind: 'geometry_circle', title: 'المدار والحركة الدائرية', radius: r, orbitVelocity: v, unit: 'm' } : null,
        calcSpec: { formula: 'quotient', operands: [v * v, r] },
      };
    }

    case 'phys_11_02': {
      const f = 5 + (n % 8) * 5;
      const l = Number((0.2 * (1 + (n % 5))).toFixed(1));
      const tau = Number((f * l).toFixed(1));
      return {
        subject: 'physics',
        grade: 11,
        stem: wantFig
          ? `في الجدول المجاور للديناميكا الدورانية والعزم، أثر ${actor} بقوة عمودية $${f}$ نيوتن على ذراع القوة بطول $${l}$ متر؛ ما مقدار العزم؟`
          : `في ${setting} عن العزم والاتزان الدوراني، أثرت قوة عمودية مقدارها $${f}$ نيوتن على ذراع القوة طولها $${l}$ متر؛ احسب العزم.`,
        options: { A: `$${Number((f / l).toFixed(1))}$ نيوتن.متر`, B: `$${tau}$ نيوتن.متر`, C: `$${Number((f + l).toFixed(1))}$ نيوتن.متر`, D: `$${Number((tau * 2).toFixed(1))}$ نيوتن.متر` },
        answer: 'B',
        explanation: `العزم $\\tau = F \\cdot L = ${f} \\times ${l} = ${tau}$ نيوتن.متر.`,
        triggerHint: 'العزم العمودي يساوي القوة مضروبة في ذراع القوة.',
        distractorMap: { A: 'فخ القسمة بدل الضرب.', C: 'فخ الجمع بدل الضرب.', D: 'فخ مضاعفة العزم.' },
        figureSpec: wantFig ? { kind: 'torque_lever', title: 'ذراع القوة والعزم الدوراني', forceN: f, armLengthM: l } : null,
        calcSpec: { formula: 'product', operands: [f, l] },
      };
    }

    case 'phys_11_03': {
      const m = 2 + (n % 8);
      const v = 3 + ((n + 2) % 7);
      const p = m * v;
      return {
        subject: 'physics',
        grade: 11,
        stem: wantFig
          ? `في الجدول المجاور للزخم وحفظ الزخم، قاس ${actor} كتلة عربة $${m}$ كجم تتحرك بسرعة $${v}$ م/ث؛ احسب مقدار الزخم.`
          : `في درس الزخم والدفع وحفظ الزخم، جسم كتلته $${m}$ كجم يتحرك بسرعة $${v}$ م/ث؛ ما مقدار زخمه الخطي؟`,
        options: { A: `$${p}$ كجم.م/ث`, B: `$${m + v}$ كجم.م/ث`, C: `$${Number((m / v).toFixed(2))}$ كجم.م/ث`, D: `$${0.5 * m * v * v}$ كجم.م/ث` },
        answer: 'A',
        explanation: `الزخم الخطي $p = m v = ${m} \\times ${v} = ${p}$ كجم.م/ث.`,
        triggerHint: 'الزخم يساوي الكتلة × السرعة دون تربيع السرعة.',
        distractorMap: { B: 'فخ الجمع بدل الضرب.', C: 'فخ القسمة بدل الضرب.', D: 'فخ الخلط مع الطاقة الحركية.' },
        figureSpec: wantFig ? { kind: 'momentum_collision', title: 'مخطط الزخم الخطي', mode: 'cart_momentum', massKg: m, velocityMs: v } : null,
        calcSpec: { formula: 'product', operands: [m, v] },
      };
    }

    case 'phys_11_04': {
      const f = 10 + (n % 7) * 5;
      const d = 2 + (n % 6);
      const w = f * d;
      return {
        subject: 'physics',
        grade: 11,
        stem: wantFig
          ? `في الجدول المجاور للشغل والقدرة الميكانيكية، دفع ${actor} صندوقاً بقوة $${f}$ نيوتن لمسافة $${d}$ متر في اتجاه القوة؛ احسب الشغل المبذول.`
          : `في درس الشغل والقدرة الميكانيكية والآلات البسيطة، أثرت قوة $${f}$ نيوتن فحرّكت جسماً مسافة $${d}$ متر باتجاهها؛ ما مقدار الشغل؟`,
        options: { A: `$${f + d}$ جول`, B: `$${Number((f / d).toFixed(2))}$ جول`, C: `$${w}$ جول`, D: `$${w * 2}$ جول` },
        answer: 'C',
        explanation: `الشغل $W = F \\cdot d = ${f} \\times ${d} = ${w}$ جول.`,
        triggerHint: 'الشغل يساوي حاصل ضرب القوة في الإزاحة باتجاهها.',
        distractorMap: { A: 'فخ الجمع بدل الضرب.', B: 'فخ القسمة بدل الضرب.', D: 'فخ مضاعفة الشغل.' },
        figureSpec: wantFig ? { kind: 'work_energy_scene', title: 'مخطط الشغل والإزاحة', mode: 'work_displacement', forceN: f, distanceM: d } : null,
        calcSpec: { formula: 'product', operands: [f, d] },
      };
    }

    case 'phys_11_05': {
      const m = 2 * (2 + (n % 8));
      const v = 3 + (n % 10);
      const ke = 0.5 * m * v * v;
      return {
        subject: 'physics',
        grade: 11,
        stem: wantFig
          ? `في الرسم البياني للطاقة الميكانيكية وحفظ الطاقة أثناء ${setting}، يتحرك جسم كتلته $${m}$ كجم بسرعة $${v}$ م/ث؛ احسب الطاقة الحركية.`
          : `في درس حفظ الطاقة والطاقة الحركية والطاقة الميكانيكية، قاس ${actor} جسم كتلته $${m}$ كجم يتحرك بسرعة $${v}$ م/ث؛ ما مقدار طاقته الحركية؟`,
        options: { A: `$${m * v}$ جول`, B: `$${m * v * v}$ جول`, C: `$${ke}$ جول`, D: `$${0.5 * m * v}$ جول` },
        answer: 'C',
        explanation: `الطاقة الحركية $KE = \\frac{1}{2} m v^2 = \\frac{1}{2} \\times ${m} \\times ${v}^2 = ${ke}$ جول.`,
        triggerHint: 'لا تنسَ معامل النصف وتربيع السرعة في قانون الطاقة الحركية.',
        distractorMap: { A: 'فخ الزخم بدل الطاقة.', B: 'فخ نسيان النصف.', D: 'فخ نسيان تربيع السرعة.' },
        figureSpec: wantFig ? { kind: 'work_energy_scene', title: 'مخطط الطاقة الحركية', mode: 'kinetic_bars', massKg: m, velocityMs: v } : null,
        calcSpec: { formula: 'product', operands: [0.5 * m, v * v] },
      };
    }

    case 'phys_11_06': {
      const cDeg = 10 + (n % 12) * 5;
      const kelvin = cDeg + 273;
      return {
        subject: 'physics',
        grade: 11,
        stem: wantFig
          ? `في الجدول المجاور للحرارة والديناميكا الحرارية، سجل ${actor} درجة حرارة عينة تساوي $${cDeg}$ درجة سيلسيوس؛ كم تساوي بوحدة كلفن؟`
          : `في درس الديناميكا الحرارية والتحويل إلى كلفن، درجة حرارة غاز تساوي $${cDeg}$ سيلسيوس؛ ما قيمتها على مقياس كلفن؟`,
        options: { A: `$${kelvin}$ كلفن`, B: `$${cDeg - 273}$ كلفن`, C: `$${cDeg + 100}$ كلفن`, D: `$${273 - cDeg}$ كلفن` },
        answer: 'A',
        explanation: `التحويل من سيلسيوس إلى كلفن: $T_K = T_C + 273 = ${cDeg} + 273 = ${kelvin}$ كلفن.`,
        triggerHint: 'للتحويل من سيلسيوس إلى كلفن نجمع 273 دائماً.',
        distractorMap: { B: 'فخ الطرح بدل الجمع.', C: 'فخ إضافة 100 بدل 273.', D: 'فخ عكس الطرح.' },
        figureSpec: wantFig ? { kind: 'instrument_scale', title: 'التحويل بين سيلسيوس وكلفن', mode: 'thermometer', value: cDeg } : null,
        calcSpec: { formula: 'sum', operands: [cDeg, 273] },
      };
    }

    case 'phys_11_07': {
      const f = 40 + (n % 8) * 20;
      const a = 2 + (n % 5);
      const p = Number((f / a).toFixed(2));
      return {
        subject: 'physics',
        grade: 11,
        stem: wantFig
          ? `في الجدول المجاور للموائع الساكنة والضغط الهيدروستاتيكي ومبدأ باسكال، أثرت قوة عمودية $${f}$ نيوتن على مساحة $${a}$ م$^2$؛ احسب الضغط.`
          : `في ${setting} عن الموائع الساكنة والضغط الهيدروستاتيكي ومبدأ باسكال وأرخميدس، أثرت قوة $${f}$ نيوتن على مساحة $${a}$ م$^2$؛ ما مقدار الضغط؟`,
        options: { A: `$${f * a}$ باسكال`, B: `$${p}$ باسكال`, C: `$${f - a}$ باسكال`, D: `$${f + a}$ باسكال` },
        answer: 'B',
        explanation: `الضغط $P = \\frac{F}{A} = \\frac{${f}}{${a}} = ${p}$ باسكال.`,
        triggerHint: 'الضغط يساوي القوة العمودية مقسومة على المساحة.',
        distractorMap: { A: 'فخ الضرب بدل القسمة.', C: 'فخ الطرح بدل القسمة.', D: 'فخ الجمع بدل القسمة.' },
        figureSpec: wantFig ? { kind: 'fluid_bernoulli', title: 'مخطط الضغط في الموائع الساكنة', mode: 'piston_pressure', forceN: f, areaM2: a } : null,
        calcSpec: { formula: 'quotient', operands: [f, a] },
      };
    }

    case 'phys_11_08': {
      const k = 20 + (n % 7) * 10;
      const x = Number((0.1 * (2 + (n % 5))).toFixed(1));
      const f = Number((k * x).toFixed(1));
      return {
        subject: 'physics',
        grade: 11,
        stem: wantFig
          ? `في الرسم البياني لقانون هوك والنابض، استطال نابض ثابته $${k}$ نيوتن/متر مسافة $${x}$ متر؛ احسب قوة النابض.`
          : `في درس قانون هوك والاهتزازات والحركة التوافقية، نابض ثابته $${k}$ نيوتن/متر واستطالته $${x}$ متر؛ ما مقدار القوة المؤثرة؟`,
        options: { A: `$${f}$ نيوتن`, B: `$${Number((k / x).toFixed(1))}$ نيوتن`, C: `$${Number((k + x).toFixed(1))}$ نيوتن`, D: `$${Number((f * 2).toFixed(1))}$ نيوتن` },
        answer: 'A',
        explanation: `من قانون هوك: $F = k x = ${k} \\times ${x} = ${f}$ نيوتن.`,
        triggerHint: 'قوة النابض تتناسب طردياً مع الاستطالة ($F = kx$).',
        distractorMap: { B: 'فخ القسمة بدل الضرب.', C: 'فخ الجمع بدل الضرب.', D: 'فخ مضاعفة القوة.' },
        figureSpec: wantFig ? { kind: 'free_body_forces', title: 'نابض قانون هوك والاستطالة', mode: 'spring', springK: k, springX: x } : null,
        calcSpec: { formula: 'product', operands: [k, x] },
      };
    }

    case 'phys_11_09': {
      const f = 5 + (n % 7);
      const lambda = 2 + (n % 3);
      const v = f * lambda;
      const amp = 2 + (n % 6);
      return {
        subject: 'physics',
        grade: 11,
        stem: wantFig
          ? `في الشكل المجاور أثناء ${setting}، رصد ${actor} موجة جيبية سعتها $${amp}$ سم وطولها الموجي $${lambda}$ م وترددها $${f}$ هرتز؛ احسب سرعة الموجة.`
          : `في درس خصائص الموجات، قاس ${actor} موجة ترددها $${f}$ هرتز وطولها الموجي $${lambda}$ م؛ ما سرعة انتشار الموجة؟`,
        options: { A: `$${v}$ م/ث`, B: `$${f + lambda}$ م/ث`, C: `$${Number((f / lambda).toFixed(2))}$ م/ث`, D: `$${Number((lambda / f).toFixed(2))}$ م/ث` },
        answer: 'A',
        explanation: `سرعة الموجة $v = f \\lambda = ${f} \\times ${lambda} = ${v}$ م/ث.`,
        triggerHint: 'سرعة الموجة تساوي التردد مضروباً في الطول الموجي.',
        distractorMap: { B: 'فخ الجمع بدل الضرب.', C: 'فخ قسمة التردد على الطول الموجي.', D: 'فخ عكس القسمة.' },
        figureSpec: wantFig ? { kind: 'sine_wave', title: 'تمثيل الموجة الجيبية', amplitude: amp, wavelength: lambda, unitX: 'm', unitY: 'cm' } : null,
        calcSpec: { formula: 'product', operands: [f, lambda] },
      };
    }

    case 'phys_11_10': {
      const lambda = Number((0.4 * (1 + (n % 14))).toFixed(1));
      const pipeLen = Number((lambda / 4).toFixed(2));
      return {
        subject: 'physics',
        grade: 11,
        stem: wantFig
          ? `في الشكل المجاور للرنين في عمود هوائي مغلق عن الصوت وتأثير دوبلر، نتجت موجة صوتية طولها $${lambda}$ م؛ ما أقصر طول للعمود يحدث رنيناً؟`
          : `في ${setting} عن الصوت وتأثير دوبلر والرنين في الأعمدة الهوائية المغلقة، طول موجة صوتية $${lambda}$ م؛ ما أقصر طول رنين؟`,
        options: { A: `$${lambda}$ م`, B: `$${pipeLen}$ م`, C: `$${Number((lambda / 2).toFixed(2))}$ م`, D: `$${Number((lambda * 2).toFixed(1))}$ م` },
        answer: 'B',
        explanation: `للعمود المغلق $L = \\frac{\\lambda}{4} = \\frac{${lambda}}{4} = ${pipeLen}$ م.`,
        triggerHint: 'أقصر عمود مغلق يساوي ربع الطول الموجي.',
        distractorMap: { A: 'فخ طول موجي كامل.', C: 'فخ العمود المفتوح (نصف الطول).', D: 'فخ المضاعفة.' },
        figureSpec: wantFig ? { kind: 'standing_wave', title: 'الرنين في عمود هوائي مغلق', harmonics: 1, length: pipeLen, wavelength: lambda, pipeMode: 'closed_pipe', unit: 'm' } : null,
        calcSpec: { formula: 'quotient', operands: [lambda, 4] },
      };
    }

    case 'phys_12_01': {
      const dFactor = 2 + (n % 3);
      const newLux = 2 + (n % 14);
      const initialLux = newLux * dFactor * dFactor;
      return {
        subject: 'physics',
        grade: 12,
        stem: wantFig
          ? `في الجدول المجاور لأساسيات الضوء والاستقطاب وشدة الاستضاءة، كانت الاستضاءة $${initialLux}$ لوكس؛ كم تصبح عند إبعاد المصدر $${dFactor}$ أمثال المسافة؟`
          : `قاس ${actor} شدة الاستضاءة للضوء والاستقطاب فوجدها $${initialLux}$ لوكس؛ إذا زادت المسافة إلى $${dFactor}$ أمثالها فكم تصبح الاستضاءة؟`,
        options: { A: `$${newLux * dFactor}$ لوكس`, B: `$${initialLux * dFactor}$ لوكس`, C: `$${newLux}$ لوكس`, D: `$${initialLux}$ لوكس` },
        answer: 'C',
        explanation: `وفق قانون التربيع العكسي للضوء: $E_2 = \\frac{${initialLux}}{${dFactor}^2} = ${newLux}$ لوكس.`,
        triggerHint: 'ربّع عامل المسافة دائماً في قانون الاستضاءة.',
        distractorMap: { A: 'فخ نسيان التربيع.', B: 'فخ التناسب الطردي.', D: 'فخ الثبات.' },
        figureSpec: wantFig ? { kind: 'optics_ray_concept', title: 'قانون التربيع العكسي للاستضاءة', mode: 'inverse_square', initialLux, distFactor: dFactor } : null,
        calcSpec: { formula: 'quotient', operands: [initialLux, dFactor * dFactor] },
      };
    }

    case 'phys_12_02': {
      const r = 10 + (n % 14) * 4;
      const f = r / 2;
      const inc = 20 + (n % 6) * 5;
      return {
        subject: 'physics',
        grade: 12,
        stem: wantFig
          ? `في الشكل المجاور لمرآة كروية مقعرة نصف قطر تكورها $${r}$ سم، اختبر ${actor} الانعكاس والمرايا عليها؛ ما البعد البؤري للمرآة؟`
          : `في درس الانعكاس والمرايا الكروية، مرآة مقعرة نصف قطر تكورها $${r}$ سم؛ احسب بؤرة المرآة وبعدها البؤري.`,
        options: { A: `$${f}$ سم`, B: `$${r * 2}$ سم`, C: `$${r}$ سم`, D: `$${Number((r / 4).toFixed(1))}$ سم` },
        answer: 'A',
        explanation: `البعد البؤري $f = \\frac{R}{2} = \\frac{${r}}{2} = ${f}$ سم.`,
        triggerHint: 'البعد البؤري نصف نصف قطر التكور.',
        distractorMap: { B: 'فخ المضاعفة بدل التنصيف.', C: 'فخ المساواة مع نصف القطر.', D: 'فخ القسمة على 4.' },
        figureSpec: wantFig ? { kind: 'mirror_reflection', title: 'الانعكاس في المرآة الكروية', mirrorType: 'concave', incidenceAngleDeg: inc, radiusOfCurvature: r } : null,
        calcSpec: { formula: 'mirror_focal', operands: [r] },
      };
    }

    case 'phys_12_03': {
      const indexVal = Number((1.2 + (n % 14) * 0.1).toFixed(1));
      const vSpeed = 10;
      const cScaled = Number((vSpeed * indexVal).toFixed(1));
      return {
        subject: 'physics',
        grade: 12,
        stem: wantFig
          ? `في الجدول المجاور للانكسار وقانون سنل ومعامل الانكسار والانعكاس الكلي، نسبة سرعة الشعاع في الفراغ $${cScaled}$ إلى سرعته في الوسط $${vSpeed}$؛ ما معامل الانكسار؟`
          : `في تجربة الانكسار وقانون سنل والزاوية الحرجة، قاس ${actor} نسبة السرعة $${cScaled}$ إلى $${vSpeed}$؛ احسب معامل الانكسار.`,
        options: { A: `$${Number((vSpeed / cScaled).toFixed(2))}$`, B: `$${indexVal}$`, C: `$${Number((cScaled - vSpeed).toFixed(1))}$`, D: `$${Number((cScaled + vSpeed).toFixed(1))}$` },
        answer: 'B',
        explanation: `معامل الانكسار $n = \\frac{c}{v} = \\frac{${cScaled}}{${vSpeed}} = ${indexVal}$.`,
        triggerHint: 'معامل الانكسار أكبر من 1 لأن $c$ في البسط.',
        distractorMap: { A: 'فخ قلب الكسر.', C: 'فخ الطرح.', D: 'فخ الجمع.' },
        figureSpec: wantFig ? { kind: 'optics_ray_concept', title: 'انكسار الضوء ومعامل الانكسار', mode: 'refraction_snell', cRel: cScaled, vRel: vSpeed } : null,
        calcSpec: { formula: 'quotient', operands: [cScaled, vSpeed] },
      };
    }

    case 'phys_12_04': {
      const f = 6 + (n % 14) * 2;
      const doVal = f * 2;
      const diVal = (f * doVal) / (doVal - f);
      return {
        subject: 'physics',
        grade: 12,
        stem: wantFig
          ? `في الشكل المجاور لعدسة محدبة بعدها البؤري $${f}$ سم، وضع ${actor} جسماً على بعد $${doVal}$ سم منها؛ على أي بعد تتكون الصورة؟`
          : `في درس العدسات المحدبة والمقعرة وعيوب الإبصار، عدسة محدبة بعدها البؤري $${f}$ سم وجسم على بعد $${doVal}$ سم؛ احسب بعد الصورة.`,
        options: { A: `$${f}$ سم`, B: `$${f / 2}$ سم`, C: `$${diVal}$ سم`, D: `$${doVal + f}$ سم` },
        answer: 'C',
        explanation: `$d_i = \\frac{f d_o}{d_o - f} = \\frac{${f} \\times ${doVal}}{${doVal} - ${f}} = ${diVal}$ سم.`,
        triggerHint: 'جسم عند $2f$ يعطي صورة حقيقية عند $2f$.',
        distractorMap: { A: 'فخ البؤرة.', B: 'فخ التنصيف.', D: 'فخ الجمع.' },
        figureSpec: wantFig ? { kind: 'lens_ray', title: 'تكون الصورة في العدسة المحدبة', lensType: 'convex', focalLength: f, objectDistance: doVal, unit: 'cm' } : null,
        calcSpec: { formula: 'lens_image', operands: [f, doVal] },
      };
    }

    case 'phys_12_05': {
      const mOrder = 1 + (n % 4);
      const lambda = 400 + (n % 6) * 50;
      const pathDiff = mOrder * lambda;
      return {
        subject: 'physics',
        grade: 12,
        stem: wantFig
          ? `في الجدول المجاور لتجربة شقي يونج للتداخل والحيود، استُخدم ضوء طوله الموجي $${lambda}$ نانومتر؛ ما فرق المسار للهدب المضيء $m = ${mOrder}$؟`
          : `في تجربة شقي يونج للتداخل والحيود، استخدم ${actor} ضوءاً طوله الموجي $${lambda}$ نانومتر؛ احسب فرق المسار للهدب المضيء ذي الرتبة $${mOrder}$.`,
        options: { A: `$${pathDiff}$ نانومتر`, B: `$${lambda + mOrder}$ نانومتر`, C: `$${Number((lambda / (mOrder + 1)).toFixed(1))}$ نانومتر`, D: `$${pathDiff + lambda / 2}$ نانومتر` },
        answer: 'A',
        explanation: `شرط التداخل البناء $\\Delta L = m \\lambda = ${mOrder} \\times ${lambda} = ${pathDiff}$ نانومتر.`,
        triggerHint: 'التداخل البناء مضاعف صحيح للطول الموجي.',
        distractorMap: { B: 'فخ الجمع.', C: 'فخ القسمة.', D: 'فخ التداخل الهدام.' },
        figureSpec: wantFig ? { kind: 'double_slit_interference', title: 'تجربة شقي يونج للتداخل', wavelengthNm: lambda, orderM: mOrder } : null,
        calcSpec: { formula: 'product', operands: [mOrder, lambda] },
      };
    }

    case 'phys_12_06': {
      const dScale = 2 + (n % 3);
      const fNew = 2 + (n % 14);
      const fBase = fNew * dScale * dScale;
      return {
        subject: 'physics',
        grade: 12,
        stem: wantFig
          ? `في الجدول المجاور للكهرباء الساكنة وقانون كولوم والشحنة الكهربائية، القوة بين شحنتين $${fBase}$ نيوتن؛ كم تصبح إذا زادت المسافة بينهما $${dScale}$ أمثالها؟`
          : `في درس الكهرباء الساكنة وقانون كولوم والشحنة الكهربائية، قوة التنافر بين شحنتين $${fBase}$ نيوتن؛ ما مقدارها عند زيادة المسافة $${dScale}$ مرات؟`,
        options: { A: `$${fNew}$ نيوتن`, B: `$${fNew * dScale}$ نيوتن`, C: `$${fBase * dScale}$ نيوتن`, D: `$${fBase}$ نيوتن` },
        answer: 'A',
        explanation: `قوة كولوم تتناسب عكسياً مع مربع المسافة: $F_2 = \\frac{${fBase}}{${dScale}^2} = ${fNew}$ نيوتن.`,
        triggerHint: 'في قانون كولوم تتناسب القوة عكسياً مع مربع المسافة.',
        distractorMap: { B: 'فخ نسيان التربيع.', C: 'فخ التناسب الطردي.', D: 'فخ الثبات.' },
        figureSpec: wantFig ? { kind: 'electric_field_charges', title: 'قانون كولوم والمجال الكهربائي', initialForceN: fBase, distScale: dScale } : null,
        calcSpec: { formula: 'quotient', operands: [fBase, dScale * dScale] },
      };
    }

    case 'phys_12_07': {
      const c = 2 + (n % 8);
      const v = 5 + ((n + 1) % 6) * 2;
      const q = c * v;
      return {
        subject: 'physics',
        grade: 12,
        stem: wantFig
          ? `في الجدول المجاور للمجال الكهربائي والمكثف، سعة مكثف $${c}$ ميكروفاراد وفرق الجهد الكهربائي $${v}$ فولت؛ احسب الشحنة المخزنة.`
          : `في درس المجال الكهربائي والجهد والمكثفات، مكثف سعته $${c}$ ميكروفاراد وُصل بفرق جهد كهربائي $${v}$ فولت؛ ما شحنته؟`,
        options: { A: `$${c + v}$ ميكروكولوم`, B: `$${q}$ ميكروكولوم`, C: `$${Number((v / c).toFixed(2))}$ ميكروكولوم`, D: `$${Number((c / v).toFixed(2))}$ ميكروكولوم` },
        answer: 'B',
        explanation: `شحنة المكثف $q = C \\cdot V = ${c} \\times ${v} = ${q}$ ميكروكولوم.`,
        triggerHint: 'تذكّر علاقة المكثف $q = C V$.',
        distractorMap: { A: 'فخ الجمع بدل الضرب.', C: 'فخ قسمة الجهد على السعة.', D: 'فخ قسمة السعة على الجهد.' },
        figureSpec: wantFig ? { kind: 'capacitor_plates', title: 'المكثف ذو اللوحين المتوازيين', capacitanceUf: c, voltageV: v } : null,
        calcSpec: { formula: 'product', operands: [c, v] },
      };
    }

    case 'phys_12_08': {
      const r = 2 + (n % 7);
      const iVal = 2 + ((n + 2) % 6);
      const v = r * iVal;
      return {
        subject: 'physics',
        grade: 12,
        stem: wantFig
          ? `في الدائرة الكهربائية المجاورة داخل ${setting}، وصل ${actor} بطارية جهدها $${v}$ فولت بمقاومة كهربائية $${r}$ أوم؛ احسب شدة التيار الكهربائي.`
          : `في درس قانون أوم والتيار الكهربائي، مقاومة كهربائية $${r}$ أوم وفرق جهد بطارية $${v}$ فولت؛ ما شدة التيار الكهربائي؟`,
        options: { A: `$${v * r}$ أمبير`, B: `$${iVal}$ أمبير`, C: `$${Math.max(1, v - r)}$ أمبير`, D: `$${v + r}$ أمبير` },
        answer: 'B',
        explanation: `بتطبيق قانون أوم: $I = \\frac{V}{R} = \\frac{${v}}{${r}} = ${iVal}$ أمبير.`,
        triggerHint: 'التيار يساوي الجهد مقسوماً على المقاومة ($I = V/R$).',
        distractorMap: { A: 'فخ الضرب بدل القسمة.', C: 'فخ الطرح.', D: 'فخ الجمع.' },
        figureSpec: wantFig ? { kind: 'circuit', title: 'دائرة قانون أوم', voltageV: v, resistorOhm: r, layout: 'series', showAmmeter: true } : null,
        calcSpec: { formula: 'ohm_current', operands: [v, r] },
      };
    }

    case 'phys_12_09': {
      const r1 = 3 + (n % 6);
      const r2 = 4 + ((n + 2) % 7);
      const rEq = r1 + r2;
      return {
        subject: 'physics',
        grade: 12,
        stem: wantFig
          ? `في الدائرة الكهربائية المجاورة لتوصيل التوالي، وصل ${actor} مقاومتين $${r1}$ أوم و$${r2}$ أوم؛ احسب المقاومة المكافئة.`
          : `في درس توصيل التوالي والتوازي وكيرشوف، مقاومتان $${r1}$ أوم و$${r2}$ أوم متصلتان على التوالي؛ ما المقاومة المكافئة؟`,
        options: { A: `$${rEq}$ أوم`, B: `$${r1 * r2}$ أوم`, C: `$${Number(((r1 * r2) / (r1 + r2)).toFixed(2))}$ أوم`, D: `$${Math.abs(r1 - r2) + 1}$ أوم` },
        answer: 'A',
        explanation: `في توصيل التوالي نجمع المقاومات: $R_{eq} = ${r1} + ${r2} = ${rEq}$ أوم.`,
        triggerHint: 'في التوالي المقاومة المكافئة مجموع المقاومات، وفي التوازي أصغر من أصغر مقاومة.',
        distractorMap: { B: 'فخ الضرب بدل الجمع.', C: 'فخ استخدام قانون التوازي.', D: 'فخ الطرح.' },
        figureSpec: wantFig ? { kind: 'circuit', title: 'دائرة المقاومات على التوالي', voltageV: 12, resistorOhm: r1, resistor2Ohm: r2, layout: 'series' } : null,
        calcSpec: { formula: 'sum', operands: [r1, r2] },
      };
    }

    case 'phys_12_10': {
      const b = 2 + (n % 5);
      const iVal = 3 + ((n + 1) % 6);
      const l = 1 + (n % 3);
      const force = b * iVal * l;
      return {
        subject: 'physics',
        grade: 12,
        stem: wantFig
          ? `في الجدول المجاور للمجال المغناطيسي، سلك يمر به تيار $${iVal}$ أمبير وطوله $${l}$ متر عمودياً في مجال مغناطيسي $${b}$ تسلا؛ احسب القوة المغناطيسية.`
          : `في درس القوة المغناطيسية، سلك طوله $${l}$ متر يمر به تيار $${iVal}$ أمبير عمودياً على مجال مغناطيسي $${b}$ تسلا؛ ما القوة المغناطيسية؟`,
        options: { A: `$${b + iVal + l}$ نيوتن`, B: `$${force}$ نيوتن`, C: `$${Number((force / 2).toFixed(1))}$ نيوتن`, D: `$${force * 2}$ نيوتن` },
        answer: 'B',
        explanation: `القوة المغناطيسية $F = I L B = ${iVal} \\times ${l} \\times ${b} = ${force}$ نيوتن.`,
        triggerHint: 'للسلك العمودي على المجال: $F = ILB$.',
        distractorMap: { A: 'فخ الجمع بدل الضرب.', C: 'فخ التنصيف.', D: 'فخ المضاعفة.' },
        figureSpec: wantFig ? { kind: 'magnetism_induction', title: 'القوة المغناطيسية على سلك تيار', mode: 'wire_force', fieldT: b, lengthM: l, currentA: iVal } : null,
        calcSpec: { formula: 'product', operands: [b * l, iVal] },
      };
    }

    case 'phys_12_11': {
      const b = 2 + (n % 7);
      const l = Number((0.5 * (1 + (n % 5))).toFixed(1));
      const v = 4 + (n % 9) * 2;
      const emf = Number((b * l * v).toFixed(1));
      return {
        subject: 'physics',
        grade: 12,
        stem: wantFig
          ? `في الجدول المجاور للحث الكهرومغناطيسي وقانون لنز وفاراداي، يتحرك موصل طوله $${l}$ متر بسرعة $${v}$ م/ث في تدفق مغناطيسي $${b}$ T؛ احسب القوة الدافعة الحثية.`
          : `في درس الحث الكهرومغناطيسي وقانون لنز وفاراداي والتدفق المغناطيسي، موصل طوله $${l}$ متر يتحرك بسرعة $${v}$ م/ث في شدة $${b}$ T؛ ما القوة الدافعة الحثية؟`,
        options: { A: `$${emf}$ V`, B: `$${Number((b + l + v).toFixed(1))}$ V`, C: `$${Number((v / b).toFixed(2))}$ V`, D: `$${Number((emf * 2).toFixed(1))}$ V` },
        answer: 'A',
        explanation: `القوة الدافعة الحثية $EMF = B L v = ${b} \\times ${l} \\times ${v} = ${emf}$ V.`,
        triggerHint: 'تذكّر قانون الموصل المتحرك في الحث الكهرومغناطيسي: $EMF = BLv$.',
        distractorMap: { B: 'فخ الجمع بدل الضرب.', C: 'فخ القسمة.', D: 'فخ المضاعفة.' },
        figureSpec: wantFig ? { kind: 'magnetism_induction', title: 'الحث الكهرومغناطيسي وقانون لنز', mode: 'induction_rod', fieldT: b, lengthM: l, velocityMs: v } : null,
        calcSpec: { formula: 'product', operands: [b * l, v] },
      };
    }

    case 'phys_12_12': {
      const vp = 20 + (n % 5) * 10;
      const ratio = 2 + (n % 4);
      const vs = vp * ratio;
      return {
        subject: 'physics',
        grade: 12,
        stem: wantFig
          ? `في الجدول المجاور للمحول الكهربائي والتيار المتردد، جهد الملف الابتدائي $${vp}$ فولت ونسبة لفات الثانوي إلى الابتدائي $${ratio}$؛ احسب جهد الملف الثانوي.`
          : `في درس المحول الكهربائي المثالي، محول رافع جهد ملفه الابتدائي $${vp}$ فولت ونسبة اللفات $N_s/N_p = ${ratio}$؛ ما جهد الملف الثانوي؟`,
        options: { A: `$${Number((vp / ratio).toFixed(1))}$ فولت`, B: `$${vp + ratio}$ فولت`, C: `$${vs}$ فولت`, D: `$${vs * 2}$ فولت` },
        answer: 'C',
        explanation: `في المحول المثالي $V_s = V_p \\cdot \\frac{N_s}{N_p} = ${vp} \\times ${ratio} = ${vs}$ فولت.`,
        triggerHint: 'المحول الرافع يرفع الجهد بنسبة $N_s / N_p$.',
        distractorMap: { A: 'فخ القسمة بدل الضرب (محول خافض).', B: 'فخ الجمع.', D: 'فخ المضاعفة.' },
        figureSpec: wantFig ? { kind: 'transformer_ac', title: 'المحول الكهربائي المثالي', primaryV: vp, turnsRatio: ratio } : null,
        calcSpec: { formula: 'product', operands: [vp, ratio] },
      };
    }

    case 'phys_12_13': {
      const fScaled = 2 + (n % 14);
      const hScaled = 6;
      const eVal = hScaled * fScaled;
      return {
        subject: 'physics',
        grade: 12,
        stem: wantFig
          ? `في الرسم البياني للتأثير الكهروضوئي وطاقة الفوتون وثابت بلانك، إذا كان ثابت التناسب $${hScaled}$ وحدة والتردد $${fScaled}$ وحدة؛ احسب طاقة الفوتون.`
          : `في درس التأثير الكهروضوئي وثابت بلانك وطاقة الفوتون وتردد العتبة، فوتون تردده $${fScaled}$ وحدة وثابت التناسب $${hScaled}$؛ ما طاقة الفوتون؟`,
        options: { A: `$${eVal}$ وحدة`, B: `$${hScaled + fScaled}$ وحدة`, C: `$${Number((hScaled / fScaled).toFixed(2))}$ وحدة`, D: `$${eVal * 2}$ وحدة` },
        answer: 'A',
        explanation: `طاقة الفوتون $E = h f = ${hScaled} \\times ${fScaled} = ${eVal}$ وحدة.`,
        triggerHint: 'طاقة الفوتون تتناسب طردياً مع التردد ($E = hf$).',
        distractorMap: { B: 'فخ الجمع بدل الضرب.', C: 'فخ القسمة.', D: 'فخ المضاعفة.' },
        figureSpec: wantFig ? { kind: 'atom_photoelectric', title: 'التأثير الكهروضوئي وطاقة الفوتون', mode: 'photoelectric', hConst: hScaled, frequency: fScaled } : null,
        calcSpec: { formula: 'product', operands: [hScaled, fScaled] },
      };
    }

    case 'phys_12_14': {
      const eHigh = 10 + (n % 7) * 2;
      const eLow = 2 + (n % 4);
      const deltaE = eHigh - eLow;
      return {
        subject: 'physics',
        grade: 12,
        stem: wantFig
          ? `في الجدول المجاور لنموذج بور ومستويات الطاقة في طيف الهيدروجين، انتقل الإلكترون من مستوى طاقته $${eHigh}$ eV إلى $${eLow}$ eV؛ ما طاقة الفوتون المنبعث؟`
          : `في درس نموذج بور وانتقال الإلكترون بين مستويات الطاقة، هبط إلكترون من $${eHigh}$ eV إلى $${eLow}$ eV؛ احسب طاقة الفوتون المنبعث.`,
        options: { A: `$${eHigh + eLow}$ eV`, B: `$${deltaE}$ eV`, C: `$${eHigh * eLow}$ eV`, D: `$${Number((eHigh / eLow).toFixed(2))}$ eV` },
        answer: 'B',
        explanation: `طاقة الفوتون المنبعث تساوي فرق الطاقة بين المستويين: $\\Delta E = ${eHigh} - ${eLow} = ${deltaE}$ eV.`,
        triggerHint: 'عند الانتقال بين مستويين نطرح طاقة المستوى الأدنى من الأعلى.',
        distractorMap: { A: 'فخ جمع طاقتي المستويين.', C: 'فخ الضرب.', D: 'فخ القسمة.' },
        figureSpec: wantFig ? { kind: 'atom_photoelectric', title: 'مستويات الطاقة في نموذج بور', mode: 'bohr_levels', eHighEv: eHigh, eLowEv: eLow } : null,
        calcSpec: { formula: 'diff', operands: [eHigh, eLow] },
      };
    }

    case 'phys_12_15': {
      const vSupply = 4 + (n % 12);
      const vDiode = 0.7;
      const vRes = Number((vSupply - vDiode).toFixed(1));
      return {
        subject: 'physics',
        grade: 12,
        stem: wantFig
          ? `في الشكل المجاور للدايود والوصلة الثنائية وأشباه الموصلات في حالة انحياز أمامي، جهد المصدر $${vSupply}$ V وهبوط الدايود $0.7$ V؛ ما الجهد المتبقي؟`
          : `في درس أشباه الموصلات والدايود والوصلة الثنائية والترانزستور بانحياز أمامي، مصدر $${vSupply}$ V ودايود سيليكون هبوطه $0.7$ V؛ احسب الجهد المتبقي.`,
        options: { A: `$${Number((vSupply + vDiode).toFixed(1))}$ V`, B: `$${vSupply}$ V`, C: `$${vRes}$ V`, D: `$${vDiode}$ V` },
        answer: 'C',
        explanation: `في الانحياز الأمامي للوصلة الثنائية نطرح هبوط الدايود: $V = ${vSupply} - 0.7 = ${vRes}$ V.`,
        triggerHint: 'دايود السيليكون في الانحياز الأمامي يستهلك $0.7$ V.',
        distractorMap: { A: 'فخ جمع هبوط الدايود بدل طرحه.', B: 'فخ تجاهل هبوط الدايود.', D: 'فخ أخذ هبوط الدايود كإجابة.' },
        figureSpec: wantFig ? { kind: 'circuit', title: 'دائرة الدايود بانحياز أمامي', voltageV: vSupply, resistorOhm: 100, layout: 'series', hasDiode: true, diodeDropV: 0.7 } : null,
        calcSpec: { formula: 'diff', operands: [vSupply, vDiode] },
      };
    }

    case 'phys_12_16': {
      const initialMass = 16 * (1 + (n % 5));
      const remaining = initialMass / 4; // 2 half-lives
      return {
        subject: 'physics',
        grade: 12,
        stem: wantFig
          ? `في الجدول المجاور للفيزياء النووية وعمر النصف والاضمحلال الإشعاعي، عينة نظير مشع كتلتها $${initialMass}$ جم؛ كم يتبقى منها بعد فترتي عمر نصف؟`
          : `في درس الفيزياء النووية وعمر النصف والاضمحلال الإشعاعي، عينة كتلتها $${initialMass}$ جم؛ ما الكتلة المتبقية بعد مرور فترتي عمر نصف؟`,
        options: { A: `$${remaining}$ جم`, B: `$${initialMass / 2}$ جم`, C: `$${initialMass / 8}$ جم`, D: `$${initialMass - 2}$ جم` },
        answer: 'A',
        explanation: `بعد فترتي عمر نصف يتبقى الربع: $m = \\frac{${initialMass}}{2^2} = ${remaining}$ جم.`,
        triggerHint: 'بعد $n$ فترة عمر نصف نقسم الكتلة على $2^n$.',
        distractorMap: { B: 'فخ فترة عمر نصف واحدة فقط.', C: 'فخ ثلاث فترات عمر نصف.', D: 'فخ طرح عدد الفترات من الكتلة.' },
        figureSpec: wantFig ? { kind: 'nuclear_decay', title: 'منحنى عمر النصف والاضمحلال', mode: 'half_life', initialMassG: initialMass, halfLives: 2 } : null,
        calcSpec: { formula: 'quotient', operands: [initialMass, 4] },
      };
    }

    case 'phys_impulse_collisions': {
      const f = 10 + (n % 12) * 5;
      const dt = 2 + (n % 5);
      const j = f * dt;
      return {
        subject: 'physics',
        grade: 11,
        stem: wantFig
          ? `في الجدول المجاور للدفع والتصادمات، أثرت قوة الدفع $${f}$ نيوتن خلال زمن التلامس $${dt}$ ثوانٍ؛ احسب مقدار الدفع.`
          : `في درس الدفع والتصادمات، أثر ${actor} بقوة الدفع $${f}$ نيوتن لزمن التلامس $${dt}$ ثوانٍ؛ ما مقدار الدفع؟`,
        options: { A: `$${j}$ N.s`, B: `$${f + dt}$ N.s`, C: `$${Number((f / dt).toFixed(2))}$ N.s`, D: `$${j * 2}$ N.s` },
        answer: 'A',
        explanation: `مقدار الدفع $J = F \\cdot \\Delta t = ${f} \\times ${dt} = ${j}$ N.s.`,
        triggerHint: 'الدفع يساوي متوسط القوة مضروباً في زمن التلامس.',
        distractorMap: { B: 'فخ الجمع بدل الضرب.', C: 'فخ القسمة بدل الضرب.', D: 'فخ مضاعفة الدفع.' },
        figureSpec: wantFig ? { kind: 'momentum_collision', title: 'مخطط الدفع وزمن التلامس', mode: 'impulse_force', forceN: f, deltaTS: dt } : null,
        calcSpec: { formula: 'product', operands: [f, dt] },
      };
    }

    case 'phys_capacitors': {
      const c = 3 + (n % 12);
      const v = 4 + ((n + 1) % 7) * 2;
      const q = c * v;
      return {
        subject: 'physics',
        grade: 12,
        stem: wantFig
          ? `في الجدول المجاور للمكثفات الكهربائية وسعة المكثف، سعة مكثف $${c}$ ميكروفاراد وُصل بجهد $${v}$ V؛ احسب تخزين الشحنة على لوحي المكثف.`
          : `في درس المكثفات الكهربائية وسعة المكثف وتخزين الشحنة، مكثف سعته $${c}$ ميكروفاراد وجهده $${v}$ V؛ ما الشحنة على لوحي المكثف؟`,
        options: { A: `$${c + v}$ μC`, B: `$${q}$ μC`, C: `$${Number((v / c).toFixed(2))}$ μC`, D: `$${q * 2}$ μC` },
        answer: 'B',
        explanation: `شحنة المكثف $q = C \\cdot V = ${c} \\times ${v} = ${q}$ μC.`,
        triggerHint: 'في المكثفات $q = C V$.',
        distractorMap: { A: 'فخ الجمع.', C: 'فخ القسمة.', D: 'فخ المضاعفة.' },
        figureSpec: wantFig ? { kind: 'capacitor_plates', title: 'تخزين الشحنة في المكثف', capacitanceUf: c, voltageV: v } : null,
        calcSpec: { formula: 'product', operands: [c, v] },
      };
    }

    case 'phys_bernoulli': {
      const a1 = 4 + (n % 8) * 2;
      const v1 = 2 + (n % 6);
      const a2 = 2;
      const v2 = (a1 * v1) / a2;
      return {
        subject: 'physics',
        grade: 11,
        stem: wantFig
          ? `في الجدول المجاور لمبدأ برنولي والموائع المتحركة ومعادلة الاستمرارية، يتدفق سائل في أنبوب تدفق مساحته $${a1}$ سم$^2$ بسرعة $${v1}$ م/ث ثم يضيق إلى $${a2}$ سم$^2$؛ ما سرعته الجديدة؟`
          : `في درس مبدأ برنولي والموائع المتحركة ومعادلة الاستمرارية ومعدل التدفق، مساحة الأنبوب $${a1}$ سم$^2$ وسرعة السائل $${v1}$ م/ث فإذا ضاق إلى $${a2}$ سم$^2$ فما السرعة الجديدة؟`,
        options: { A: `$${v2}$ م/ث`, B: `$${a1 + v1}$ م/ث`, C: `$${Number((v2 / 4).toFixed(2))}$ م/ث`, D: `$${v1}$ م/ث` },
        answer: 'A',
        explanation: `من معادلة الاستمرارية $v_2 = \\frac{A_1 v_1}{A_2} = \\frac{${a1} \\times ${v1}}{${a2}} = ${v2}$ م/ث.`,
        triggerHint: 'كلما ضاق مقطع الأنبوب زادت سرعة المائع وقل ضغطه (برنولي).',
        distractorMap: { B: 'فخ الجمع.', C: 'فخ القسمة العكسية.', D: 'فخ افتراض ثبات السرعة.' },
        figureSpec: wantFig ? { kind: 'fluid_bernoulli', title: 'مبدأ برنولي ومعادلة الاستمرارية', mode: 'venturi', area1Cm2: a1, velocity1Ms: v1, area2Cm2: a2 } : null,
        calcSpec: { formula: 'quotient', operands: [a1 * v1, a2] },
      };
    }

    case 'phys_relativity': {
      const m = 2 + (n % 12);
      const c2 = 9; // relative units (×10^16 J)
      const e = m * c2;
      return {
        subject: 'physics',
        grade: 12,
        stem: wantFig
          ? `في الجدول المجاور للنسبية الخاصة وأينشتاين وطاقة السكون، جسم كتلته $${m}$ كجم ومعامل $c^2 = 9$ (بوحدة $10^{16}$ J)؛ احسب طاقة السكون.`
          : `في درس النسبية الخاصة لأينشتاين وتمدد الزمن وطاقة السكون، جسم كتلته $${m}$ كجم ومعامل $c^2 = 9$ (×$10^{16}$ J)؛ ما طاقة السكون؟`,
        options: { A: `$${m + c2}$ (×10¹⁶ J)`, B: `$${e}$ (×10¹⁶ J)`, C: `$${Number((c2 / m).toFixed(2))}$ (×10¹⁶ J)`, D: `$${e * 2}$ (×10¹⁶ J)` },
        answer: 'B',
        explanation: `طاقة السكون لأينشتاين $E_0 = m c^2 = ${m} \\times 9 = ${e} \\times 10^{16}$ J.`,
        triggerHint: 'معادلة تكافؤ الكتلة والطاقة هي $E = m c^2$.',
        distractorMap: { A: 'فخ الجمع.', C: 'فخ القسمة.', D: 'فخ المضاعفة.' },
        figureSpec: wantFig ? { kind: 'nuclear_decay', title: 'تكافؤ الكتلة وطاقة السكون النسبية', mode: 'relativity_mass', massKg: m, c2Factor: c2 } : null,
        calcSpec: { formula: 'product', operands: [m, c2] },
      };
    }

    case 'phys_nuclear_reactions': {
      const a1 = 220 + (n % 15) * 2;
      const a2 = a1 - 4;
      return {
        subject: 'physics',
        grade: 12,
        stem: wantFig
          ? `في الجدول المجاور للتفاعلات النووية والانشطار النووي والاندماج النووي، نواة عددها الكتلي $${a1}$ أطلقت جسيماً كتلته 4 في معادلة نووية؛ ما العدد الكتلي للنواة الناتجة؟`
          : `في درس التفاعلات النووية والانشطار النووي والاندماج النووي، نواة عددها الكتلي $${a1}$ أطلقت جسيماً كتلته 4 في معادلة نووية؛ احسب العدد الكتلي الجديد.`,
        options: { A: `$${a2}$`, B: `$${a1 + 4}$`, C: `$${a1 - 2}$`, D: `$${a1}$` },
        answer: 'A',
        explanation: `حفظ العدد الكتلي في المعادلة النووية: $A_2 = ${a1} - 4 = ${a2}$.`,
        triggerHint: 'مجموع الأعداد الكتلية قبل التفاعل النووي يساوي مجموعها بعده.',
        distractorMap: { B: 'فخ الجمع بدل الطرح.', C: 'فخ طرح 2 بدل 4.', D: 'فخ افتراض ثبات العدد الكتلي.' },
        figureSpec: wantFig ? { kind: 'nuclear_decay', title: 'حفظ العدد الكتلي في التفاعل النووي', mode: 'reaction', parentA: a1, emittedA: 4 } : null,
        calcSpec: { formula: 'diff', operands: [a1, 4] },
      };
    }

    case 'phys_particles': {
      const protons = 2 + (n % 12);
      const quarks = protons * 3;
      return {
        subject: 'physics',
        grade: 12,
        stem: wantFig
          ? `في الجدول المجاور للجسيمات الأولية والكواركات والباريونات في النموذج المعياري، يحتوي كل باريون على 3 كواركات؛ كم كواركاً في $${protons}$ باريونات؟`
          : `في درس الجسيمات الأولية والكواركات والباريونات والليبتونات في النموذج المعياري، كم عدد الكواركات في $${protons}$ باريونات؟`,
        options: { A: `$${protons + 3}$ كوارك`, B: `$${quarks}$ كوارك`, C: `$${protons * 2}$ كوارك`, D: `$${protons * 4}$ كوارك` },
        answer: 'B',
        explanation: `كل باريون يتكون من 3 كواركات، إذن $${protons} \\times 3 = ${quarks}$ كوارك.`,
        triggerHint: 'الباريونات (كالبروتون والنيوترون) تتكون من 3 كواركات، والميزونات من 2.',
        distractorMap: { A: 'فخ الجمع بدل الضرب.', C: 'فخ الخلط مع الميزونات (2 كوارك).', D: 'فخ الضرب في 4.' },
        figureSpec: wantFig ? { kind: 'nuclear_decay', title: 'الكواركات في تركيب الباريونات', mode: 'baryon_quarks', baryonCount: protons } : null,
        calcSpec: { formula: 'product', operands: [protons, 3] },
      };
    }

    case 'phys_gas_expansion': {
      const p1 = 2 + (n % 6);
      const v1 = 4 + ((n + 1) % 7) * 2;
      const v2 = 2;
      const p2 = (p1 * v1) / v2;
      return {
        subject: 'physics',
        grade: 11,
        stem: wantFig
          ? `في الجدول المجاور لقانون بويل والتمدد الحراري والغاز المثالي، ضغط الغاز وحجمه عند ثبوت الحرارة هما $${p1}$ atm و$${v1}$ L؛ ما الضغط عند تقليص الحجم إلى $${v2}$ L؟`
          : `في درس قانون بويل وقانون شارل والغاز المثالي، غاز ضغطه $${p1}$ atm وحجمه $${v1}$ L عند ثبوت الحرارة؛ احسب ضغط الغاز وحجمه الجديد $${v2}$ L.`,
        options: { A: `$${p2}$ atm`, B: `$${p1 + v1}$ atm`, C: `$${Number((p2 / 4).toFixed(2))}$ atm`, D: `$${p1}$ atm` },
        answer: 'A',
        explanation: `حسب قانون بويل $P_2 = \\frac{P_1 V_1}{V_2} = \\frac{${p1} \\times ${v1}}{${v2}} = ${p2}$ atm.`,
        triggerHint: 'في قانون بويل يتناسب الضغط عكسياً مع الحجم عند ثبوت درجة الحرارة.',
        distractorMap: { B: 'فخ الجمع.', C: 'فخ القسمة العكسية.', D: 'فخ الثبات.' },
        figureSpec: wantFig ? { kind: 'instrument_scale', title: 'انضغاط الغاز وفق قانون بويل', mode: 'gas_piston', value: p1, p1Atm: p1, v1L: v1, v2L: v2 } : null,
        calcSpec: { formula: 'quotient', operands: [p1 * v1, v2] },
      };
    }

    case 'phys_magnification': {
      const ho = 3 + (n % 11);
      const m = 2 + ((n + 2) % 6);
      const hi = ho * m;
      return {
        subject: 'physics',
        grade: 12,
        stem: wantFig
          ? `في الشكل المجاور للتكبير البصري والآلات البصرية، جسم طوله $${ho}$ سم وقوة التكبير $${m}$؛ احسب طول الصورة المتكونة.`
          : `في درس التكبير البصري وقوة التكبير والآلات البصرية، طول الجسم $${ho}$ سم وقوة التكبير $${m}$؛ ما طول الصورة؟`,
        options: { A: `$${ho + m}$ سم`, B: `$${hi}$ سم`, C: `$${Number((ho / m).toFixed(2))}$ سم`, D: `$${hi + ho}$ سم` },
        answer: 'B',
        explanation: `من قانون التكبير البصري: $h_i = m \\cdot h_o = ${m} \\times ${ho} = ${hi}$ سم.`,
        triggerHint: 'طول الصورة يساوي قوة التكبير مضروبة في طول الجسم.',
        distractorMap: { A: 'فخ الجمع.', C: 'فخ القسمة.', D: 'فخ إضافة طول الجسم.' },
        figureSpec: wantFig ? { kind: 'lens_ray', title: 'التكبير في العدسة المحدبة', lensType: 'convex', focalLength: 10, objectDistance: 15, objectHeight: ho, magnification: m, unit: 'cm' } : null,
        calcSpec: { formula: 'product', operands: [ho, m] },
      };
    }

    case 'phys_quantum_atom': {
      const level = 2 + (n % 12);
      const unitE = 4;
      const totalE = level * unitE;
      return {
        subject: 'physics',
        grade: 12,
        stem: wantFig
          ? `في الرسم البياني لفيزياء الكم والذرة وتكميم الطاقة ومبدأ هايزنبرغ، ذرة عند العدد الكمي $n = ${level}$ بوحدة طاقة $${unitE}$؛ احسب الطاقة المكمّاة.`
          : `في درس فيزياء الكم والذرة وتكميم الطاقة وموجات دي برولي، ما الطاقة المكمّاة عند العدد الكمي $${level}$ لوحدة طاقة $${unitE}$؟`,
        options: { A: `$${totalE}$ وحدة`, B: `$${level + unitE}$ وحدة`, C: `$${Number((level / unitE).toFixed(2))}$ وحدة`, D: `$${totalE * 2}$ وحدة` },
        answer: 'A',
        explanation: `تكميم الطاقة يعطي $E_n = n \\cdot E_0 = ${level} \\times ${unitE} = ${totalE}$ وحدة.`,
        triggerHint: 'الطاقة في فيزياء الكم مكمّاة وتأخذ مضاعفات صحيحة فقط.',
        distractorMap: { B: 'فخ الجمع.', C: 'فخ القسمة.', D: 'فخ المضاعفة.' },
        figureSpec: wantFig ? { kind: 'atom_photoelectric', title: 'تكميم مستويات الطاقة الذرية', mode: 'quantum_levels', quantumN: level, unitE } : null,
        calcSpec: { formula: 'product', operands: [level, unitE] },
      };
    }

    default:
      return null;
  }
}
