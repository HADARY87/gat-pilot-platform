import type { LabCheckQuestion, LabControlValues, LabPredictionPrompt, LabSkillDefinition } from './types';
import { PHYSICS_LAB_PREDICTIONS } from './physicsLabPredictions';

function num(values: LabControlValues, key: string, fallback: number): number {
  const v = values[key];
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

function fmt(v: number): string {
  return Number.isInteger(v) ? String(v) : Number(v.toFixed(2)).toString();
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
 * Deterministically shuffles options using an FNV-1a seeded Fisher-Yates shuffle
 * and tracks the exact new index of the correct answer (eliminates position bias).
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

function makeNumericCheck(
  promptAr: string,
  correct: number,
  unit: string,
  wrongVals: [number, number, number],
  feedbackAr: string
): LabCheckQuestion {
  const suffix = unit ? ` ${unit}` : '';
  const distinctWrongs: number[] = [];
  for (const w of wrongVals) {
    const clean = Number(w.toFixed(2));
    if (Math.abs(clean - correct) > 1e-3 && !distinctWrongs.some((x) => Math.abs(x - clean) <= 1e-3)) {
      distinctWrongs.push(clean);
    }
  }
  let bump = 1;
  while (distinctWrongs.length < 3) {
    const cand = Number((correct + bump * 2).toFixed(2));
    if (!distinctWrongs.some((x) => Math.abs(x - cand) <= 1e-3)) distinctWrongs.push(cand);
    bump += 1;
  }
  const baseOptions = [`${fmt(correct)}${suffix}`, ...distinctWrongs.map((w) => `${fmt(w)}${suffix}`)];
  const shuffled = shuffleOptionsDeterministic(baseOptions, 0, `${promptAr}|${fmt(correct)}`);
  return {
    promptAr,
    options: shuffled.options,
    correctIndex: shuffled.correctIndex,
    feedbackAr,
  };
}

/**
 * Complete 32-skill interactive Tahsili Physics labs (`phys_10_01`..`phys_12_16`).
 * Keyed by canonical factory slugs, exact live Supabase slugs (`tahsili-physics_c05`..`c38`,
 * `tahsili-phys_10_04`, `tahsili-phys_11_03`, `tahsili-phys_12_08`), and Arabic titles.
 * Every lab implements: predict -> manipulate sliders -> observe live values -> explain -> dynamic check question.
 */
const RAW_TAHSILI_PHYSICS_LABS: readonly LabSkillDefinition[] = [
  // 1. Measurement & Units
  {
    id: 'phys_10_01',
    track: 'tahsili',
    subject: 'physics',
    titleAr: 'القياس والوحدات وتحليل الأبعاد',
    summaryAr: 'حرّك القيمة والبادئة لترى التحويل الفوري إلى الوحدة الأساسية في النظام الدولي.',
    trapNoteAr: 'الكيلو يضرب في 1000، والملي يقسم على 1000 — لا تعكس اتجاه التحويل.',
    aliases: ['phys_10_01', 'tahsili-physics_c36', 'القياس والوحدات', 'تحليل الأبعاد'],
    controls: [
      { kind: 'slider', id: 'val', labelAr: 'القيمة بالكيلومتر', min: 1, max: 20, step: 1, defaultValue: 5, unit: ' km' },
    ],
    compute(values) {
      const km = num(values, 'val', 5);
      const m = km * 1000;
      return {
        formulaLtr: `${km} km × 1000 = ${m} m`,
        resultLabelAr: 'القيمة بالمتر',
        resultValueLtr: `${m} m`,
        insightAr: 'التحويل من وحدة أكبر إلى أصغر يتطلب الضرب في معامل التحويل.',
        visual: { kind: 'physics-bar-meter', labelLtr: `${km} km -> m`, value: m, max: 20000, unit: 'm' },
        checkQuestion: makeNumericCheck(
          `بناءً على قيمتك الحالية (${km} km)، ما قيمتها بوحدة المتر؟`,
          m, 'm', [km * 100, km * 10, km / 1000],
          `نضرب في 1000 لأن 1 km = 1000 m، فالناتج ${m} m.`
        ),
      };
    },
  },
  // 2. 1D Motion & Position-Velocity-Acceleration Graphs
  {
    id: 'phys_10_02',
    track: 'tahsili',
    subject: 'physics',
    titleAr: 'الحركة ومنحنيات الموقع والسرعة والتسارع',
    summaryAr: 'عدّل السرعة الابتدائية والتسارع والزمن لترى إعادة رسم المنحنى والميل الفوري.',
    trapNoteAr: 'ميل منحنى (x-t) يساوي السرعة، وميل منحنى (v-t) يساوي التسارع.',
    aliases: [
      'phys_10_02',
      'phys_10_04',
      'tahsili-phys_10_04',
      'منحنيات الموقع والسرعة',
      'منحنيات الحركة',
      'الرسوم البيانية للحركة',
      'منحنى الموقع',
      'منحنى السرعة',
      'الموقع والزمن',
      'السرعة والزمن',
      'الحركة في خط مستقيم',
    ],
    controls: [
      { kind: 'slider', id: 'vi', labelAr: 'السرعة الابتدائية vi', min: 0, max: 20, step: 2, defaultValue: 4, unit: ' m/s' },
      { kind: 'slider', id: 'a', labelAr: 'التسارع a (الميل)', min: -4, max: 8, step: 1, defaultValue: 2, unit: ' m/s²' },
      { kind: 'slider', id: 't', labelAr: 'الزمن t', min: 1, max: 10, step: 1, defaultValue: 4, unit: ' s' },
    ],
    compute(values) {
      const vi = num(values, 'vi', 4);
      const a = num(values, 'a', 2);
      const t = num(values, 't', 4);
      const vf = Number((vi + a * t).toFixed(2));
      const x = Number((vi * t + 0.5 * a * t * t).toFixed(2));
      return {
        formulaLtr: `vf = ${vi} + (${a})×${t} = ${fmt(vf)} m/s | x = ${fmt(x)} m`,
        resultLabelAr: 'السرعة النهائية والميل',
        resultValueLtr: `${fmt(vf)} m/s (slope a=${a})`,
        insightAr: 'ميل منحنى السرعة والزمن يساوي التسارع الثابت a، والمساحة تحته تساوي الإزاحة x.',
        visual: { kind: 'physics-motion', v: vf, a, t, x },
        checkQuestion: makeNumericCheck(
          `إذا كانت vi = ${vi} m/s و a = ${a} m/s² لمدة ${t} s، فما السرعة النهائية vf؟`,
          vf, 'm/s', [vi + a + t, vi * t + a, vf + 4],
          `السرعة النهائية = ${vi} + (${a} × ${t}) = ${fmt(vf)} m/s.`
        ),
      };
    },
  },
  // 3. Acceleration & Free Fall
  {
    id: 'phys_10_03',
    track: 'tahsili',
    subject: 'physics',
    titleAr: 'التسارع ومعادلات الحركة والسقوط الحر',
    summaryAr: 'غيّر التسارع والزمن لحساب السرعة النهائية لجسم يبدأ من السكون.',
    trapNoteAr: 'عند السقوط الحر تكون السرعة الابتدائية صفراً والتسارع ثابتاً.',
    aliases: ['phys_10_03', 'التسارع ومعادلات الحركة', 'السقوط الحر'],
    controls: [
      { kind: 'slider', id: 'a', labelAr: 'التسارع a', min: 1, max: 10, step: 1, defaultValue: 4, unit: ' m/s²' },
      { kind: 'slider', id: 't', labelAr: 'الزمن t', min: 1, max: 10, step: 1, defaultValue: 5, unit: ' s' },
    ],
    compute(values) {
      const a = num(values, 'a', 4);
      const t = num(values, 't', 5);
      const vf = a * t;
      return {
        formulaLtr: `vf = 0 + ${a} × ${t}`,
        resultLabelAr: 'السرعة النهائية',
        resultValueLtr: `${vf} m/s`,
        insightAr: 'السرعة تزداد خطياً مع الزمن بمقدار a كل ثانية.',
        visual: { kind: 'physics-motion', v: vf, a, t, x: 0.5 * a * t * t },
        checkQuestion: makeNumericCheck(
          `إذا كان a = ${a} m/s² و t = ${t} s من السكون، فما vf؟`,
          vf, 'm/s', [a + t, a / t, vf * 2],
          `نطبق vf = vi + a·t = 0 + ${a}×${t} = ${vf} m/s.`
        ),
      };
    },
  },
  // 4. Newton's Laws
  {
    id: 'phys_10_04',
    track: 'tahsili',
    subject: 'physics',
    titleAr: 'قوانين نيوتن للحركة والوزن',
    summaryAr: 'غيّر الكتلة والتسارع لمراقبة القوة المحصلة وفق قانون نيوتن الثاني.',
    trapNoteAr: 'الكتلة ثابتة لا تتغير بتغير الكوكب، بينما الوزن يتغير بتغير g.',
    aliases: ['phys_10_04', 'tahsili-physics_c05', 'قوانين نيوتن', 'الوزن'],
    controls: [
      { kind: 'slider', id: 'm', labelAr: 'الكتلة m', min: 1, max: 20, step: 1, defaultValue: 5, unit: ' kg' },
      { kind: 'slider', id: 'a', labelAr: 'التسارع a', min: 1, max: 10, step: 1, defaultValue: 3, unit: ' m/s²' },
    ],
    compute(values) {
      const m = num(values, 'm', 5);
      const a = num(values, 'a', 3);
      const f = m * a;
      return {
        formulaLtr: `F = m · a = ${m} × ${a}`,
        resultLabelAr: 'القوة المحصلة',
        resultValueLtr: `${f} N`,
        insightAr: 'التسارع يتناسب طردياً مع القوة المحصلة وعكسياً مع الكتلة.',
        visual: { kind: 'physics-force', force: f, mass: m, labelLtr: `F=${f}N` },
        checkQuestion: makeNumericCheck(
          `ما القوة المحصلة اللازمة لكتلة ${m} kg بتسارع ${a} m/s²؟`,
          f, 'N', [m + a, m / a, f * 2],
          `حسب قانون نيوتن الثاني: F = m·a = ${m}×${a} = ${f} N.`
        ),
      };
    },
  },
  // 5. Friction & Inclined Plane
  {
    id: 'phys_10_05',
    track: 'tahsili',
    subject: 'physics',
    titleAr: 'الاحتكاك والحركة على سطح مائل',
    summaryAr: 'تحكّم في القوة العمودية ومعامل الاحتكاك لمراقبة قوة الاحتكاك الحركي.',
    trapNoteAr: 'قوة الاحتكاك تعاكس دائماً اتجاه الحركة النسبية وتعتمد على القوة العمودية.',
    aliases: ['phys_10_05', 'tahsili-physics_c06', 'الاحتكاك', 'سطح مائل', 'القوى في بعدين'],
    controls: [
      { kind: 'slider', id: 'fn', labelAr: 'القوة العمودية FN', min: 10, max: 100, step: 10, defaultValue: 50, unit: ' N' },
      { kind: 'slider', id: 'mu', labelAr: 'معامل الاحتكاك μ', min: 0.1, max: 0.8, step: 0.1, defaultValue: 0.4 },
      { kind: 'slider', id: 'tilt', labelAr: 'زاوية ميل السطح θ', min: 5, max: 50, step: 5, defaultValue: 20, unit: '°' },
    ],
    compute(values) {
      const fn = num(values, 'fn', 50);
      const mu = num(values, 'mu', 0.4);
      const tilt = num(values, 'tilt', 20);
      const crit = Math.round((Math.atan(mu) * 180) / Math.PI);
      const fk = Number((fn * mu).toFixed(1));
      return {
        formulaLtr: `fk = μ · FN = ${mu} × ${fn} | θc ≈ ${crit}°`,
        resultLabelAr: tilt > crit ? 'ينزلق الصندوق! (fk)' : 'ساكن (fk القصوى)',
        resultValueLtr: `${fmt(fk)} N`,
        insightAr: `يبدأ الصندوق بالانزلاق عندما تتجاوز زاوية الميل الزاوية الحرجة θc ≈ ${crit}°.`,
        visual: { kind: 'physics-force', subMode: 'incline', force: fk, mass: fn / 10, angleDeg: tilt, criticalAngleDeg: crit, labelLtr: `fk=${fmt(fk)}N` },
        checkQuestion: makeNumericCheck(
          `عند FN = ${fn} N و μ = ${mu}، ما قوة الاحتكاك؟`,
          fk, 'N', [fn / mu, fn + mu, fk * 2],
          `fk = μ·FN = ${mu}×${fn} = ${fmt(fk)} N.`
        ),
      };
    },
  },
  // 6. Projectile Motion
  {
    id: 'phys_10_06',
    track: 'tahsili',
    subject: 'physics',
    titleAr: 'المقذوفات والحركة في بعدين',
    summaryAr: 'جرّب تغيير السرعة الأفقية وزمن التحليق لتحديد المدى الأفقي للمقذوف.',
    trapNoteAr: 'السرعة الأفقية ثابتة بينما الرأسية تتأثر بتسارع الجاذبية g فقط.',
    aliases: ['phys_10_06', 'tahsili-physics_c37', 'المقذوفات', 'حركة المقذوف'],
    controls: [
      { kind: 'slider', id: 'vx', labelAr: 'السرعة الأفقية vx', min: 2, max: 20, step: 2, defaultValue: 10, unit: ' m/s' },
      { kind: 'slider', id: 't', labelAr: 'زمن التحليق t', min: 1, max: 8, step: 1, defaultValue: 4, unit: ' s' },
    ],
    compute(values) {
      const vx = num(values, 'vx', 10);
      const t = num(values, 't', 4);
      const r = vx * t;
      return {
        formulaLtr: `R = vx · t = ${vx} × ${t}`,
        resultLabelAr: 'المدى الأفقي',
        resultValueLtr: `${r} m`,
        insightAr: 'عند إهمال مقاومة الهواء لا يتسارع المقذوف أفقياً.',
        visual: { kind: 'physics-motion', subMode: 'projectile', v: vx, a: -9.8, t, x: r },
        checkQuestion: makeNumericCheck(
          `لمقذوف سرعته الأفقية ${vx} m/s وزمن تحليقه ${t} s، ما المدى الأفقي؟`,
          r, 'm', [vx + t, vx / t, r * 2],
          `المدى الأفقي R = vx·t = ${vx}×${t} = ${r} m.`
        ),
      };
    },
  },
  // 7. Circular Motion & Universal Gravitation
  {
    id: 'phys_11_01',
    track: 'tahsili',
    subject: 'physics',
    titleAr: 'الحركة الدائرية وقانون الجذب الكوني',
    summaryAr: 'عدّل السرعة المدارية ونصف القطر لمراقبة التسارع المركزي.',
    trapNoteAr: 'مضاعفة السرعة تضاعف التسارع المركزي أربع مرات بسبب التربيع.',
    aliases: ['phys_11_01', 'tahsili-physics_c07', 'الجذب الكوني', 'الحركة الدائرية'],
    controls: [
      { kind: 'slider', id: 'v', labelAr: 'السرعة المدارية v', min: 2, max: 16, step: 2, defaultValue: 8, unit: ' m/s' },
      { kind: 'slider', id: 'r', labelAr: 'نصف القطر r', min: 2, max: 8, step: 2, defaultValue: 4, unit: ' m' },
    ],
    compute(values) {
      const v = num(values, 'v', 8);
      const r = num(values, 'r', 4);
      const ac = Number(((v * v) / r).toFixed(2));
      return {
        formulaLtr: `ac = v² / r = ${v}² / ${r}`,
        resultLabelAr: 'التسارع المركزي',
        resultValueLtr: `${fmt(ac)} m/s²`,
        insightAr: 'اتجاه التسارع المركزي دائماً نحو مركز الدائرة.',
        visual: { kind: 'physics-force', subMode: 'orbit', force: ac, mass: r, labelLtr: `ac=${fmt(ac)} m/s²` },
        checkQuestion: makeNumericCheck(
          `بسرعة ${v} m/s ونصف قطر ${r} m، ما التسارع المركزي؟`,
          ac, 'm/s²', [v / r, v * r, ac * 2],
          `ac = v² / r = ${v * v} ÷ ${r} = ${fmt(ac)} m/s².`
        ),
      };
    },
  },
  // 8. Rotational Dynamics & Torque
  {
    id: 'phys_11_02',
    track: 'tahsili',
    subject: 'physics',
    titleAr: 'الديناميكا الدورانية والعزم والاتزان',
    summaryAr: 'تحكّم في القوة وطول ذراع القوة لملاحظة العزم الدوراني.',
    trapNoteAr: 'أكبر عزم يحدث عندما تكون القوة عمودية على ذراع القوة (sin 90° = 1).',
    aliases: ['phys_11_02', 'tahsili-physics_c38', 'الديناميكا الدورانية', 'العزم والاتزان'],
    controls: [
      { kind: 'slider', id: 'f', labelAr: 'القوة F', min: 10, max: 80, step: 10, defaultValue: 30, unit: ' N' },
      { kind: 'slider', id: 'l', labelAr: 'ذراع القوة L', min: 0.2, max: 1.0, step: 0.2, defaultValue: 0.6, unit: ' m' },
    ],
    compute(values) {
      const f = num(values, 'f', 30);
      const l = num(values, 'l', 0.6);
      const tau = Number((f * l).toFixed(1));
      return {
        formulaLtr: `τ = F · L = ${f} × ${l}`,
        resultLabelAr: 'العزم الدوراني',
        resultValueLtr: `${fmt(tau)} N·m`,
        insightAr: 'إطالة ذراع القوة تقلل القوة اللازمة لتدوير الجسم.',
        visual: { kind: 'physics-force', force: f, mass: l * 10, labelLtr: `τ=${fmt(tau)}N·m` },
        checkQuestion: makeNumericCheck(
          `لقوة عمودية ${f} N وذراع ${l} m، ما مقدار العزم؟`,
          tau, 'N·m', [f / l, f + l, tau * 2],
          `τ = F·L = ${f}×${l} = ${fmt(tau)} N·m.`
        ),
      };
    },
  },
  // 9. Momentum & Impulse
  {
    id: 'phys_11_03',
    track: 'tahsili',
    subject: 'physics',
    titleAr: 'الزخم والدفع وحفظ الزخم',
    summaryAr: 'عدّل الكتلة والسرعة لحساب الزخم الخطي ومقارنته بالدفع.',
    trapNoteAr: 'الدفع يساوي التغير في الزخم (F·Δt = Δp) وليس الطاقة الحركية.',
    aliases: ['phys_11_03', 'tahsili-physics_c08', 'tahsili-physics_c09', 'الزخم', 'الدفع والتصادمات'],
    controls: [
      { kind: 'slider', id: 'm', labelAr: 'الكتلة m', min: 2, max: 15, step: 1, defaultValue: 4, unit: ' kg' },
      { kind: 'slider', id: 'v', labelAr: 'السرعة v', min: 2, max: 12, step: 1, defaultValue: 6, unit: ' m/s' },
    ],
    compute(values) {
      const m = num(values, 'm', 4);
      const v = num(values, 'v', 6);
      const p = m * v;
      return {
        formulaLtr: `p = m · v = ${m} × ${v}`,
        resultLabelAr: 'الزخم الخطي',
        resultValueLtr: `${p} kg·m/s`,
        insightAr: 'الزخم كمية متجهة محفوظة في الأنظمة المغلقة والمعزولة.',
        visual: { kind: 'physics-bar-meter', labelLtr: 'p = m·v', value: p, max: 180, unit: 'kg·m/s' },
        checkQuestion: makeNumericCheck(
          `جسم كتلته ${m} kg وسرعته ${v} m/s، ما زخمه؟`,
          p, 'kg·m/s', [m + v, 0.5 * m * v * v, m / v],
          `p = m·v = ${m}×${v} = ${p} kg·m/s.`
        ),
      };
    },
  },
  // 10. Work, Power & Machines
  {
    id: 'phys_11_04',
    track: 'tahsili',
    subject: 'physics',
    titleAr: 'الشغل والقدرة والآلات البسيطة',
    summaryAr: 'حرّك القوة والإزاحة لحساب الشغل المبذول في اتجاه الحركة.',
    trapNoteAr: 'إذا كانت القوة عمودية على الإزاحة فإن الشغل يساوي صفراً.',
    aliases: ['phys_11_04', 'tahsili-phys_11_03', 'الشغل والقدرة', 'الآلات البسيطة'],
    controls: [
      { kind: 'slider', id: 'f', labelAr: 'القوة F', min: 10, max: 100, step: 10, defaultValue: 40, unit: ' N' },
      { kind: 'slider', id: 'd', labelAr: 'الإزاحة d', min: 1, max: 10, step: 1, defaultValue: 5, unit: ' m' },
    ],
    compute(values) {
      const f = num(values, 'f', 40);
      const d = num(values, 'd', 5);
      const w = f * d;
      return {
        formulaLtr: `W = F · d = ${f} × ${d}`,
        resultLabelAr: 'الشغل المبذول',
        resultValueLtr: `${w} J`,
        insightAr: 'الآلة البسيطة تغيّر مقدار أو اتجاه القوة لكنها لا تزيد الشغل.',
        visual: { kind: 'physics-bar-meter', labelLtr: 'W = F·d', value: w, max: 1000, unit: 'J' },
        checkQuestion: makeNumericCheck(
          `لقوة ${f} N وإزاحة ${d} m باتجاهها، ما الشغل المبذول؟`,
          w, 'J', [f + d, f / d, w * 2],
          `W = F·d = ${f}×${d} = ${w} J.`
        ),
      };
    },
  },
  // 11. Mechanical Energy
  {
    id: 'phys_11_05',
    track: 'tahsili',
    subject: 'physics',
    titleAr: 'الطاقة الميكانيكية وحفظ الطاقة',
    summaryAr: 'غيّر الكتلة والسرعة لملاحظة أثر تربيع السرعة على الطاقة الحركية.',
    trapNoteAr: 'لا تنسَ معامل النصف وتربيع السرعة في KE = ½mv².',
    aliases: ['phys_11_05', 'tahsili-physics_c10', 'الطاقة الميكانيكية', 'الطاقة الحركية'],
    controls: [
      { kind: 'slider', id: 'm', labelAr: 'الكتلة m', min: 2, max: 16, step: 2, defaultValue: 4, unit: ' kg' },
      { kind: 'slider', id: 'v', labelAr: 'السرعة v', min: 2, max: 10, step: 1, defaultValue: 5, unit: ' m/s' },
    ],
    compute(values) {
      const m = num(values, 'm', 4);
      const v = num(values, 'v', 5);
      const ke = 0.5 * m * v * v;
      return {
        formulaLtr: `KE = 0.5 × ${m} × ${v}²`,
        resultLabelAr: 'الطاقة الحركية',
        resultValueLtr: `${fmt(ke)} J`,
        insightAr: 'الطاقة الميكانيكية (KE + PE) محفوظة عند غياب الاحتكاك.',
        visual: { kind: 'physics-bar-meter', labelLtr: 'KE = 0.5 m v²', value: ke, max: 800, unit: 'J' },
        checkQuestion: makeNumericCheck(
          `لكتلة ${m} kg وسرعة ${v} m/s، ما الطاقة الحركية؟`,
          ke, 'J', [m * v, m * v * v, 0.5 * m * v],
          `KE = 0.5 × ${m} × ${v}² = ${fmt(ke)} J.`
        ),
      };
    },
  },
  // 12. Heat & Thermodynamics — True Particle Phenomenon Lab
  {
    id: 'phys_11_06',
    track: 'tahsili',
    subject: 'physics',
    titleAr: 'الحرارة والاتزان الحراري والتمدد',
    summaryAr: 'غيّر درجة حرارة الجسم الساخن والبارد لتشاهد سرعة وتباعد الجسيمات، وتدفق الحرارة نحو الاتزان والتمدد الحراري.',
    trapNoteAr: 'تنتقل الحرارة دائماً من الساخن للبارد (وليس البرودة من البارد للساخن)، وتتوقف عند تساوي درجتي الحرارة.',
    aliases: ['phys_11_06', 'tahsili-physics_c11', 'tahsili-physics_c34', 'الديناميكا الحرارية', 'الحرارة', 'الاتزان الحراري', 'التمدد الحراري'],
    controls: [
      { kind: 'slider', id: 'tHot', labelAr: 'حرارة الجسم الساخن', min: 30, max: 100, step: 5, defaultValue: 80, unit: ' °C' },
      { kind: 'slider', id: 'tCold', labelAr: 'حرارة الجسم البارد', min: 0, max: 60, step: 5, defaultValue: 20, unit: ' °C' },
    ],
    compute(values) {
      const tHot = num(values, 'tHot', 80);
      const tCold = num(values, 'tCold', 20);
      const eq = Number(((tHot + tCold) / 2).toFixed(1));
      const expansionPct = Number(((tHot / 100) * 8.5).toFixed(1));
      const newHot = Math.min(100, tHot + 10);
      const transferEq = Number(((newHot + tCold) / 2).toFixed(1));
      return {
        formulaLtr: `T_eq = (${tHot} + ${tCold}) / 2 = ${fmt(eq)} °C  |  T(K) = ${fmt(eq)} + 273`,
        resultLabelAr: 'درجة الاتزان الحراري',
        resultValueLtr: `${fmt(eq)} °C`,
        insightAr: `تتصادم جسيمات الجسم الأعلى حرارة (${tHot}°C) بسرعة أكبر وتنقل طاقة حرارية للجسم الأبرد (${tCold}°C) حتى تتساوى عند ${fmt(eq)}°C، مع تمدد طولي متناسب مع الحرارة.`,
        visual: {
          kind: 'physics-heat',
          tempHotC: tHot,
          tempColdC: tCold,
          eqTempC: eq,
          expansionPct,
        },
        checkQuestion: makeNumericCheck(
          `إذا رفعنا حرارة الجسم الساخن إلى ${newHot} °C وأبقينا البارد عند ${tCold} °C (كتلتان متماثلتان من نفس المادة)، فما درجة الاتزان الجديدة؟`,
          transferEq,
          '°C',
          [newHot + tCold, Math.abs(newHot - tCold), newHot],
          `عند تساوي الكتلة والحرارة النوعية تكون درجة الاتزان متوسط الدرجتين: (${newHot} + ${tCold}) ÷ 2 = ${fmt(transferEq)} °C.`
        ),
      };
    },
  },
  // 13. Fluids, Pressure & Bernoulli
  {
    id: 'phys_11_07',
    track: 'tahsili',
    subject: 'physics',
    titleAr: 'الموائع والضغط وباسكال وبرنولي',
    summaryAr: 'غيّر القوة والمساحة لتلاحظ العلاقة العكسية بين الضغط والمساحة.',
    trapNoteAr: 'حسب مبدأ برنولي: كلما زادت سرعة المائع قلّ ضغطه.',
    aliases: ['phys_11_07', 'tahsili-physics_c25', 'tahsili-physics_c26', 'الموائع', 'برنولي', 'باسكال'],
    controls: [
      { kind: 'slider', id: 'f', labelAr: 'القوة F', min: 20, max: 200, step: 20, defaultValue: 80, unit: ' N' },
      { kind: 'slider', id: 'a', labelAr: 'المساحة A', min: 1, max: 8, step: 1, defaultValue: 4, unit: ' m²' },
    ],
    compute(values) {
      const f = num(values, 'f', 80);
      const a = num(values, 'a', 4);
      const p = Number((f / a).toFixed(2));
      return {
        formulaLtr: `P = F / A = ${f} / ${a}`,
        resultLabelAr: 'الضغط',
        resultValueLtr: `${fmt(p)} Pa`,
        insightAr: 'تقليل مساحة التلامس يضاعف الضغط لنفس القوة.',
        visual: { kind: 'physics-bar-meter', labelLtr: 'P = F / A', value: p, max: 200, unit: 'Pa' },
        checkQuestion: makeNumericCheck(
          `لقوة ${f} N على مساحة ${a} m²، ما الضغط؟`,
          p, 'Pa', [f * a, f + a, f - a],
          `P = F / A = ${f} ÷ ${a} = ${fmt(p)} Pa.`
        ),
      };
    },
  },
  // 14. Oscillations & Hooke's Law
  {
    id: 'phys_11_08',
    track: 'tahsili',
    subject: 'physics',
    titleAr: 'الاهتزازات والبندول وقانون هوك',
    summaryAr: 'تحكّم في ثابت النابض والاستطالة لحساب قوة الإرجاع في قانون هوك.',
    trapNoteAr: 'الزمن الدوري للبندول يعتمد على طوله و g ولا يعتمد على الكتلة.',
    aliases: ['phys_11_08', 'قانون هوك', 'الاهتزازات والبندول'],
    controls: [
      { kind: 'slider', id: 'k', labelAr: 'ثابت النابض k', min: 10, max: 100, step: 10, defaultValue: 40, unit: ' N/m' },
      { kind: 'slider', id: 'x', labelAr: 'الاستطالة x', min: 0.1, max: 0.8, step: 0.1, defaultValue: 0.3, unit: ' m' },
    ],
    compute(values) {
      const k = num(values, 'k', 40);
      const x = num(values, 'x', 0.3);
      const f = Number((k * x).toFixed(1));
      return {
        formulaLtr: `F = k · x = ${k} × ${x}`,
        resultLabelAr: 'قوة النابض',
        resultValueLtr: `${fmt(f)} N`,
        insightAr: 'قوة الإرجاع تتناسب طردياً مع الاستطالة وتعاكسها في الاتجاه.',
        visual: { kind: 'physics-wave', amplitude: x * 5, frequency: 2, wavelength: 2 },
        checkQuestion: makeNumericCheck(
          `لنابض ثابته ${k} N/m واستطالته ${x} m، ما القوة؟`,
          f, 'N', [k / x, k + x, f * 2],
          `F = k·x = ${k}×${x} = ${fmt(f)} N.`
        ),
      };
    },
  },
  // 15. Waves
  {
    id: 'phys_11_09',
    track: 'tahsili',
    subject: 'physics',
    titleAr: 'خصائص الموجات وتداخلها',
    summaryAr: 'غيّر التردد والطول الموجي لتراقب شكل الموجة الجيبية وسرعة انتشارها.',
    trapNoteAr: 'سرعة الموجة تعتمد على الوسط فقط؛ إذا تضاعف التردد نقص الطول الموجي للنصف.',
    aliases: ['phys_11_09', 'tahsili-physics_c12', 'خصائص الموجات', 'الموجات'],
    controls: [
      { kind: 'slider', id: 'f', labelAr: 'التردد f', min: 1, max: 10, step: 1, defaultValue: 4, unit: ' Hz' },
      { kind: 'slider', id: 'lam', labelAr: 'الطول الموجي λ', min: 1, max: 6, step: 1, defaultValue: 3, unit: ' m' },
    ],
    compute(values) {
      const f = num(values, 'f', 4);
      const lam = num(values, 'lam', 3);
      const v = f * lam;
      return {
        formulaLtr: `v = f · λ = ${f} × ${lam}`,
        resultLabelAr: 'سرعة الموجة',
        resultValueLtr: `${v} m/s`,
        insightAr: 'حاصل ضرب التردد في الطول الموجي يعطي سرعة الموجة.',
        visual: { kind: 'physics-wave', amplitude: 4, frequency: f, wavelength: lam },
        checkQuestion: makeNumericCheck(
          `موجة ترددها ${f} Hz وطولها الموجي ${lam} m، ما سرعتها؟`,
          v, 'm/s', [f + lam, f / lam, lam / f],
          `v = f·λ = ${f}×${lam} = ${v} m/s.`
        ),
      };
    },
  },
  // 16. Sound & Resonance
  {
    id: 'phys_11_10',
    track: 'tahsili',
    subject: 'physics',
    titleAr: 'الصوت وتأثير دوبلر والرنين',
    summaryAr: 'جرّب الطول الموجي لملاحظة أقصر عمود هوائي مغلق يحدث رنيناً.',
    trapNoteAr: 'الرنين الأول في العمود المغلق L = λ/4 بينما في المفتوح L = λ/2.',
    aliases: ['phys_11_10', 'tahsili-physics_c13', 'الصوت', 'تأثير دوبلر', 'الرنين'],
    controls: [
      { kind: 'slider', id: 'lam', labelAr: 'الطول الموجي λ', min: 0.4, max: 2.4, step: 0.4, defaultValue: 1.2, unit: ' m' },
    ],
    compute(values) {
      const lam = num(values, 'lam', 1.2);
      const len = Number((lam / 4).toFixed(2));
      return {
        formulaLtr: `L = λ / 4 = ${lam} / 4`,
        resultLabelAr: 'أقصر طول للعمود المغلق',
        resultValueLtr: `${fmt(len)} m`,
        insightAr: 'عند اقتراب مصدر الصوت من المراقب يزداد التردد المسموع (دوبلر).',
        visual: { kind: 'physics-wave', amplitude: 4, frequency: 3, wavelength: lam, standing: true },
        checkQuestion: makeNumericCheck(
          `لطول موجي ${lam} m في عمود هوائي مغلق، ما أقصر طول للرنين؟`,
          len, 'm', [lam, lam / 2, lam * 2],
          `في العمود المغلق L = λ/4 = ${lam} ÷ 4 = ${fmt(len)} m.`
        ),
      };
    },
  },
  // 17. Light Basics & Illumination
  {
    id: 'phys_12_01',
    track: 'tahsili',
    subject: 'physics',
    titleAr: 'أساسيات الضوء والاستقطاب',
    summaryAr: 'غيّر شدة الاستضاءة ومضاعف المسافة لملاحظة قانون التربيع العكسي للضوء.',
    trapNoteAr: 'الاستقطاب يثبت أن الضوء موجة مستعرضة، والاستضاءة تتناسب عكسياً مع r².',
    aliases: ['phys_12_01', 'أساسيات الضوء', 'الاستقطاب'],
    controls: [
      { kind: 'slider', id: 'e1', labelAr: 'الاستضاءة الأصلية E1', min: 16, max: 144, step: 16, defaultValue: 64, unit: ' lux' },
      { kind: 'slider', id: 'k', labelAr: 'مضاعف المسافة', min: 2, max: 4, step: 1, defaultValue: 2, unit: 'x' },
    ],
    compute(values) {
      const e1 = num(values, 'e1', 64);
      const k = num(values, 'k', 2);
      const e2 = Number((e1 / (k * k)).toFixed(2));
      return {
        formulaLtr: `E2 = ${e1} / ${k}²`,
        resultLabelAr: 'الاستضاءة الجديدة',
        resultValueLtr: `${fmt(e2)} lux`,
        insightAr: 'إبعاد المصدر إلى الضعف يقلل الاستضاءة إلى الربع.',
        visual: { kind: 'physics-bar-meter', labelLtr: 'Illumination', value: e2, max: 144, unit: 'lux' },
        checkQuestion: makeNumericCheck(
          `إذا كانت E1 = ${e1} lux وزادت المسافة ${k} مرات، فكم تصبح E2؟`,
          e2, 'lux', [e1 / k, e1 * k, e1],
          `نقسم على مربع عامل المسافة: ${e1} ÷ ${k * k} = ${fmt(e2)} lux.`
        ),
      };
    },
  },
  // 18. Reflection & Mirrors
  {
    id: 'phys_12_02',
    track: 'tahsili',
    subject: 'physics',
    titleAr: 'الانعكاس والمرايا المستوية والكروية',
    summaryAr: 'حرّك نصف قطر التكور لتشاهد البعد البؤري ومسار الأشعة في المرآة المقعرة.',
    trapNoteAr: 'زاوية السقوط تساوي زاوية الانعكاس دائماً، و f = R/2.',
    aliases: ['phys_12_02', 'tahsili-physics_c14', 'الانعكاس والمرايا', 'المرايا'],
    controls: [
      { kind: 'slider', id: 'r', labelAr: 'نصف قطر التكور R', min: 8, max: 40, step: 4, defaultValue: 24, unit: ' cm' },
    ],
    compute(values) {
      const r = num(values, 'r', 24);
      const f = r / 2;
      return {
        formulaLtr: `f = R / 2 = ${r} / 2`,
        resultLabelAr: 'البعد البؤري',
        resultValueLtr: `${f} cm`,
        insightAr: 'المرآة المحدبة تكوّن دائماً صورة خيالية معتدلة مصغرة.',
        visual: { kind: 'physics-optics', mode: 'mirror', focalOrAngle: f },
        checkQuestion: makeNumericCheck(
          `لمرآة كروية نصف قطر تكورها ${r} cm، ما بعدها البؤري؟`,
          f, 'cm', [r * 2, r, r / 4],
          `f = R / 2 = ${r} ÷ 2 = ${f} cm.`
        ),
      };
    },
  },
  // 19. Refraction & Snell's Law
  {
    id: 'phys_12_03',
    track: 'tahsili',
    subject: 'physics',
    titleAr: 'الانكسار وقانون سنل والانعكاس الكلي',
    summaryAr: 'غيّر معامل الانكسار لتشاهد انحراف الشعاع وتغيّر سرعة الضوء داخل الوسط.',
    trapNoteAr: 'يحدث الانعكاس الكلي الداخلي فقط عند الانتقال من وسط أكبر معامل انكسار إلى أصغر.',
    aliases: ['phys_12_03', 'الانكسار وقانون سنل', 'الانعكاس الكلي'],
    controls: [
      { kind: 'slider', id: 'n', labelAr: 'معامل الانكسار n', min: 1.2, max: 2.5, step: 0.1, defaultValue: 1.5 },
    ],
    compute(values) {
      const n = num(values, 'n', 1.5);
      const vRel = Number((30 / n).toFixed(2));
      return {
        formulaLtr: `v = c / n = 30 / ${n}`,
        resultLabelAr: 'السرعة النسبية (×10⁷ m/s)',
        resultValueLtr: `${fmt(vRel)} ×10⁷`,
        insightAr: 'كلما زاد معامل الانكسار قلت سرعة الضوء واقترب الشعاع من العمود المقام.',
        visual: { kind: 'physics-optics', mode: 'refraction', focalOrAngle: n * 20 },
        checkQuestion: makeNumericCheck(
          `إذا كان n = ${n} و c = 30 (×10⁷ m/s)، فما السرعة v؟`,
          vRel, '×10⁷ m/s', [30 * n, n / 30, 30 - n],
          `v = c / n = 30 ÷ ${n} = ${fmt(vRel)} ×10⁷ m/s.`
        ),
      };
    },
  },
  // 20. Lenses & Vision Defects
  {
    id: 'phys_12_04',
    track: 'tahsili',
    subject: 'physics',
    titleAr: 'العدسات المحدبة والمقعرة وعيوب الإبصار',
    summaryAr: 'غيّر البعد البؤري وبعد الجسم لتلاحظ موقع الصورة المتكونة في العدسة المحدبة.',
    trapNoteAr: 'قصر النظر يُصحّح بعدسة مقعرة، وطول النظر يُصحّح بعدسة محدبة.',
    aliases: ['phys_12_04', 'tahsili-physics_c15', 'tahsili-physics_c35', 'العدسات', 'التكبير'],
    controls: [
      { kind: 'slider', id: 'f', labelAr: 'البعد البؤري f', min: 5, max: 20, step: 5, defaultValue: 10, unit: ' cm' },
      { kind: 'slider', id: 'do', labelAr: 'بعد الجسم do', min: 15, max: 40, step: 5, defaultValue: 20, unit: ' cm' },
    ],
    compute(values) {
      const f = num(values, 'f', 10);
      const doVal = Math.max(f + 5, num(values, 'do', 20));
      const di = Number(((f * doVal) / (doVal - f)).toFixed(2));
      return {
        formulaLtr: `di = (f · do) / (do - f) = (${f}×${doVal}) / ${doVal - f}`,
        resultLabelAr: 'بعد الصورة di',
        resultValueLtr: `${fmt(di)} cm`,
        insightAr: 'عند وضع الجسم عند 2f تتكون صورة حقيقية مقلوبة مساوية عند 2f.',
        visual: { kind: 'physics-optics', mode: 'lens', focalOrAngle: f, objectDist: doVal },
        checkQuestion: makeNumericCheck(
          `لعدسة محدبة f = ${f} cm وجسم عند do = ${doVal} cm، ما بعد الصورة di؟`,
          di, 'cm', [f, doVal + f, doVal - f],
          `di = (${f}×${doVal}) ÷ (${doVal} - ${f}) = ${fmt(di)} cm.`
        ),
      };
    },
  },
  // 21. Interference & Diffraction
  {
    id: 'phys_12_05',
    track: 'tahsili',
    subject: 'physics',
    titleAr: 'التداخل والحيود وتجربة شقي يونج',
    summaryAr: 'غيّر رتبة الهدب والطول الموجي لحساب فرق المسار في التداخل البناء.',
    trapNoteAr: 'التداخل البناء ΔL = mλ والهدام ΔL = (m + 0.5)λ.',
    aliases: ['phys_12_05', 'tahsili-physics_c16', 'التداخل والحيود', 'شقي يونج'],
    controls: [
      { kind: 'slider', id: 'm', labelAr: 'رتبة الهدب m', min: 1, max: 5, step: 1, defaultValue: 2 },
      { kind: 'slider', id: 'lam', labelAr: 'الطول الموجي λ', min: 400, max: 700, step: 50, defaultValue: 500, unit: ' nm' },
    ],
    compute(values) {
      const m = num(values, 'm', 2);
      const lam = num(values, 'lam', 500);
      const diff = m * lam;
      return {
        formulaLtr: `ΔL = m · λ = ${m} × ${lam}`,
        resultLabelAr: 'فرق المسار البناء',
        resultValueLtr: `${diff} nm`,
        insightAr: 'يزداد التباعد بين الأهداب بزيادة الطول الموجي أو تقليل المسافة بين الشقين.',
        visual: { kind: 'physics-wave', amplitude: 4, frequency: m + 1, wavelength: lam / 150, standing: true },
        checkQuestion: makeNumericCheck(
          `لرتبة m = ${m} وطول موجي ${lam} nm، ما فرق المسار للهدب المضيء؟`,
          diff, 'nm', [lam + m, diff + lam / 2, lam / m],
          `ΔL = m·λ = ${m}×${lam} = ${diff} nm.`
        ),
      };
    },
  },
  // 22. Electrostatics & Coulomb
  {
    id: 'phys_12_06',
    track: 'tahsili',
    subject: 'physics',
    titleAr: 'الكهرباء الساكنة وقانون كولوم',
    summaryAr: 'حرّك القوة الأصلية ومضاعف المسافة لملاحظة أثر التربيع العكسي في كولوم.',
    trapNoteAr: 'تتناسب القوة الكهربائية طردياً مع حاصل ضرب الشحنتين وعكسياً مع مربع المسافة.',
    aliases: ['phys_12_06', 'tahsili-physics_c17', 'قانون كولوم', 'الكهرباء الساكنة'],
    controls: [
      { kind: 'slider', id: 'f1', labelAr: 'القوة الأصلية F1', min: 18, max: 144, step: 18, defaultValue: 72, unit: ' N' },
      { kind: 'slider', id: 'd', labelAr: 'مضاعف المسافة', min: 2, max: 3, step: 1, defaultValue: 2, unit: 'x' },
    ],
    compute(values) {
      const f1 = num(values, 'f1', 72);
      const d = num(values, 'd', 2);
      const f2 = Number((f1 / (d * d)).toFixed(2));
      return {
        formulaLtr: `F2 = ${f1} / ${d}²`,
        resultLabelAr: 'القوة الجديدة',
        resultValueLtr: `${fmt(f2)} N`,
        insightAr: 'الشحنات المتشابهة تتنافر والمختلفة تتجاذب.',
        visual: { kind: 'physics-force', force: f2, mass: d, labelLtr: `F2=${fmt(f2)}N` },
        checkQuestion: makeNumericCheck(
          `إذا كانت F1 = ${f1} N وتضاعفت المسافة ${d} مرات، فما F2؟`,
          f2, 'N', [f1 / d, f1 * d, f1],
          `F2 = ${f1} ÷ ${d * d} = ${fmt(f2)} N.`
        ),
      };
    },
  },
  // 23. Electric Field, Potential & Capacitors
  {
    id: 'phys_12_07',
    track: 'tahsili',
    subject: 'physics',
    titleAr: 'المجال الكهربائي والجهد والمكثفات',
    summaryAr: 'غيّر سعة المكثف وفرق الجهد لحساب الشحنة الكهربائية المخزنة.',
    trapNoteAr: 'سعة المكثف تعتمد على أبعاده الهندسية والمادة العازلة ولا تتغير بتغير الجهد.',
    aliases: ['phys_12_07', 'tahsili-physics_c18', 'tahsili-physics_c19', 'المجال الكهربائي', 'المكثفات'],
    controls: [
      { kind: 'slider', id: 'c', labelAr: 'السعة C', min: 2, max: 12, step: 2, defaultValue: 6, unit: ' μF' },
      { kind: 'slider', id: 'v', labelAr: 'الجهد V', min: 5, max: 25, step: 5, defaultValue: 10, unit: ' V' },
    ],
    compute(values) {
      const c = num(values, 'c', 6);
      const v = num(values, 'v', 10);
      const q = c * v;
      return {
        formulaLtr: `q = C · V = ${c} × ${v}`,
        resultLabelAr: 'الشحنة المخزنة',
        resultValueLtr: `${q} μC`,
        insightAr: 'زيادة الجهد على نفس المكثف تزيد الشحنة المخزنة طردياً.',
        visual: { kind: 'physics-bar-meter', labelLtr: 'q = C·V', value: q, max: 300, unit: 'μC' },
        checkQuestion: makeNumericCheck(
          `مكثف سعته ${c} μF وجهده ${v} V، ما الشحنة المخزنة؟`,
          q, 'μC', [c + v, v / c, c / v],
          `q = C·V = ${c}×${v} = ${q} μC.`
        ),
      };
    },
  },
  // 24. Current & Ohm's Law
  {
    id: 'phys_12_08',
    track: 'tahsili',
    subject: 'physics',
    titleAr: 'التيار الكهربائي والمقاومة وقانون أوم',
    summaryAr: 'عدّل الجهد والمقاومة لمشاهدة شدة التيار في الدائرة الكهربائية.',
    trapNoteAr: 'التيار I = V/R؛ مضاعفة المقاومة عند ثبات الجهد تنصّف التيار.',
    aliases: ['phys_12_08', 'tahsili-physics_c20', 'قانون أوم', 'التيار الكهربائي'],
    controls: [
      { kind: 'slider', id: 'v', labelAr: 'الجهد V', min: 6, max: 36, step: 6, defaultValue: 12, unit: ' V' },
      { kind: 'slider', id: 'r', labelAr: 'المقاومة R', min: 2, max: 12, step: 2, defaultValue: 4, unit: ' Ω' },
    ],
    compute(values) {
      const v = num(values, 'v', 12);
      const r = num(values, 'r', 4);
      const i = Number((v / r).toFixed(2));
      return {
        formulaLtr: `I = V / R = ${v} / ${r}`,
        resultLabelAr: 'شدة التيار',
        resultValueLtr: `${fmt(i)} A`,
        insightAr: 'القدرة المستهلكة تساوي P = V·I = I²·R.',
        visual: { kind: 'physics-circuit', voltage: v, resistance: r, current: i },
        checkQuestion: makeNumericCheck(
          `في دائرة جهدها ${v} V ومقاومتها ${r} Ω، ما شدة التيار؟`,
          i, 'A', [v * r, v + r, Math.max(1, v - r)],
          `I = V / R = ${v} ÷ ${r} = ${fmt(i)} A.`
        ),
      };
    },
  },
  // 25. Series & Parallel Circuits
  {
    id: 'phys_12_09',
    track: 'tahsili',
    subject: 'physics',
    titleAr: 'دوائر التوالي والتوازي وكيرشوف',
    summaryAr: 'بدّل بين التوالي والتوازي وقيم المقاومتين لمقارنة المقاومة المكافئة.',
    trapNoteAr: 'في التوالي التيار ثابت والمقاومة المكافئة أكبر، وفي التوازي الجهد ثابت والمكافئة أصغر.',
    aliases: ['phys_12_09', 'tahsili-physics_c21', 'التوالي والتوازي', 'كيرشوف'],
    controls: [
      { kind: 'slider', id: 'r1', labelAr: 'المقاومة R1', min: 2, max: 12, step: 2, defaultValue: 6, unit: ' Ω' },
      { kind: 'slider', id: 'r2', labelAr: 'المقاومة R2', min: 2, max: 12, step: 2, defaultValue: 6, unit: ' Ω' },
      { kind: 'toggle', id: 'par', labelAr: 'نوع التوصيل', onLabelAr: 'توازي', offLabelAr: 'توالي', defaultValue: false },
    ],
    compute(values) {
      const r1 = num(values, 'r1', 6);
      const r2 = num(values, 'r2', 6);
      const par = Boolean(values.par);
      const req = par ? Number(((r1 * r2) / (r1 + r2)).toFixed(2)) : r1 + r2;
      return {
        formulaLtr: par ? `Req = (${r1}×${r2}) / (${r1}+${r2})` : `Req = ${r1} + ${r2}`,
        resultLabelAr: 'المقاومة المكافئة',
        resultValueLtr: `${fmt(req)} Ω`,
        insightAr: par ? 'في التوازي تكون المكافئة دائماً أصغر من أصغر مقاومة.' : 'في التوالي نجمع المقاومات مباشرة.',
        visual: { kind: 'physics-circuit', voltage: 12, resistance: req, current: Number((12 / req).toFixed(2)), parallel: par },
        checkQuestion: makeNumericCheck(
          `لمقاومتين ${r1} Ω و ${r2} Ω على ${par ? 'التوازي' : 'التوالي'}، ما المقاومة المكافئة؟`,
          req, 'Ω', [par ? r1 + r2 : (r1 * r2) / (r1 + r2), r1 * r2, Math.abs(r1 - r2) + 1],
          `المقاومة المكافئة = ${fmt(req)} Ω.`
        ),
      };
    },
  },
  // 26. Magnetism
  {
    id: 'phys_12_10',
    track: 'tahsili',
    subject: 'physics',
    titleAr: 'المجالات المغناطيسية والقوة المغناطيسية',
    summaryAr: 'عدّل شدة المجال والتيار لحساب القوة المغناطيسية على سلك طوله 1 متر.',
    trapNoteAr: 'إذا كان السلك موازياً للمجال المغناطيسي فإن القوة تساوي صفراً (sin 0° = 0).',
    aliases: ['phys_12_10', 'tahsili-physics_c22', 'المجالات المغناطيسية', 'القوة المغناطيسية'],
    controls: [
      { kind: 'slider', id: 'b', labelAr: 'المجال B', min: 1, max: 6, step: 1, defaultValue: 3, unit: ' T' },
      { kind: 'slider', id: 'i', labelAr: 'التيار I', min: 2, max: 10, step: 2, defaultValue: 4, unit: ' A' },
    ],
    compute(values) {
      const b = num(values, 'b', 3);
      const i = num(values, 'i', 4);
      const f = b * i;
      return {
        formulaLtr: `F = I · L · B = ${i} × 1 × ${b}`,
        resultLabelAr: 'القوة المغناطيسية',
        resultValueLtr: `${f} N`,
        insightAr: 'تُحدد اتجاه القوة المغناطيسية بقاعدة اليد اليمنى الثالثة.',
        visual: { kind: 'physics-force', force: f, mass: i, labelLtr: `F=${f}N` },
        checkQuestion: makeNumericCheck(
          `لسلك طوله 1 m وتياره ${i} A عمودياً في مجال ${b} T، ما القوة؟`,
          f, 'N', [b + i, b / i, f * 2],
          `F = I·L·B = ${i}×1×${b} = ${f} N.`
        ),
      };
    },
  },
  // 27. Electromagnetic Induction
  {
    id: 'phys_12_11',
    track: 'tahsili',
    subject: 'physics',
    titleAr: 'الحث الكهرومغناطيسي وقانون لنز',
    summaryAr: 'حرّك سرعة السلك والمجال المغناطيسي لملاحظة القوة الدافعة الحثية.',
    trapNoteAr: 'وفق قانون لنز يقاوم التيار الحثي التغير في التدفق المسبب له.',
    aliases: ['phys_12_11', 'tahsili-physics_c23', 'الحث الكهرومغناطيسي', 'قانون لنز'],
    controls: [
      { kind: 'slider', id: 'b', labelAr: 'المجال B', min: 1, max: 5, step: 1, defaultValue: 2, unit: ' T' },
      { kind: 'slider', id: 'v', labelAr: 'السرعة v', min: 2, max: 12, step: 2, defaultValue: 6, unit: ' m/s' },
    ],
    compute(values) {
      const b = num(values, 'b', 2);
      const v = num(values, 'v', 6);
      const emf = b * v;
      return {
        formulaLtr: `EMF = B · L · v = ${b} × 1 × ${v}`,
        resultLabelAr: 'القوة الدافعة الحثية',
        resultValueLtr: `${emf} V`,
        insightAr: 'لا يتولد تيار حثي إلا عند حدوث تغيّر في التدفق المغناطيسي.',
        visual: { kind: 'physics-bar-meter', labelLtr: 'EMF = B·L·v', value: emf, max: 60, unit: 'V' },
        checkQuestion: makeNumericCheck(
          `سلك طوله 1 m يتحرك بسرعة ${v} m/s عمودياً في مجال ${b} T، ما EMF؟`,
          emf, 'V', [b + v, v / b, emf * 2],
          `EMF = B·L·v = ${b}×1×${v} = ${emf} V.`
        ),
      };
    },
  },
  // 28. Transformers & AC
  {
    id: 'phys_12_12',
    track: 'tahsili',
    subject: 'physics',
    titleAr: 'المحولات الكهربائية والتيار المتردد',
    summaryAr: 'عدّل الجهد الابتدائي ونسبة اللفات لملاحظة الجهد الثانوي في المحول المثالي.',
    trapNoteAr: 'يعمل المحول بالتيار المتردد فقط ولا يعمل بالتيار المستمر.',
    aliases: ['phys_12_12', 'tahsili-physics_c24', 'المحولات الكهربائية', 'التيار المتردد'],
    controls: [
      { kind: 'slider', id: 'vp', labelAr: 'الجهد الابتدائي Vp', min: 10, max: 60, step: 10, defaultValue: 20, unit: ' V' },
      { kind: 'slider', id: 'ratio', labelAr: 'نسبة اللفات Ns/Np', min: 2, max: 5, step: 1, defaultValue: 3, unit: 'x' },
    ],
    compute(values) {
      const vp = num(values, 'vp', 20);
      const ratio = num(values, 'ratio', 3);
      const vs = vp * ratio;
      return {
        formulaLtr: `Vs = Vp × (Ns/Np) = ${vp} × ${ratio}`,
        resultLabelAr: 'الجهد الثانوي',
        resultValueLtr: `${vs} V`,
        insightAr: 'المحول الرافع للجهد يخفض التيار بنسبة متكافئة لحفظ القدرة.',
        visual: { kind: 'physics-bar-meter', labelLtr: 'Vs Output', value: vs, max: 300, unit: 'V' },
        checkQuestion: makeNumericCheck(
          `لمحول مثالي Vp = ${vp} V ونسبة اللفات ${ratio}، ما Vs؟`,
          vs, 'V', [vp / ratio, vp + ratio, vs * 2],
          `Vs = ${vp} × ${ratio} = ${vs} V.`
        ),
      };
    },
  },
  // 29. Quantum & Photoelectric Effect
  {
    id: 'phys_12_13',
    track: 'tahsili',
    subject: 'physics',
    titleAr: 'نظرية الكم والتأثير الكهروضوئي',
    summaryAr: 'حرّك التردد لتلاحظ التناسب الطردي لطاقة الفوتون مع التردد.',
    trapNoteAr: 'تحرر الإلكترونات يعتمد على تجاوز تردد العتبة وليس على شدة الضوء.',
    aliases: ['phys_12_13', 'tahsili-physics_c33', 'tahsili-phys_12_08', 'التأثير الكهروضوئي', 'نظرية الكم'],
    controls: [
      { kind: 'slider', id: 'f', labelAr: 'التردد النسبي f', min: 1, max: 12, step: 1, defaultValue: 5 },
    ],
    compute(values) {
      const f = num(values, 'f', 5);
      const e = 6 * f;
      return {
        formulaLtr: `E = h · f ≈ 6 × ${f}`,
        resultLabelAr: 'طاقة الفوتون (نسبية)',
        resultValueLtr: `${e} units`,
        insightAr: 'الطاقة الحركية العظمى للإلكترون = طاقة الفوتون − اقتران الشغل.',
        visual: { kind: 'physics-wave', subMode: 'photoelectric', thresholdFreq: 5, amplitude: 3, frequency: f, wavelength: Number((12 / f).toFixed(1)) },
        checkQuestion: makeNumericCheck(
          `عند تردد f = ${f} وثابت نسبي 6، ما طاقة الفوتون؟`,
          e, 'units', [6 + f, 6 / f, e * 2],
          `E = h·f = 6 × ${f} = ${e} units.`
        ),
      };
    },
  },
  // 30. Bohr Atom & Spectra
  {
    id: 'phys_12_14',
    track: 'tahsili',
    subject: 'physics',
    titleAr: 'الذرة ونموذج بور والأطياف والليزر',
    summaryAr: 'عدّل طاقة المستويين الأعلى والأدنى لحساب طاقة الفوتون المنبعث.',
    trapNoteAr: 'الانتقال إلى المستوى الأول ينتج سلسلة ليمان (فوق بنفسجية) وإلى الثاني بالمر (مرئية).',
    aliases: ['phys_12_14', 'tahsili-physics_c28', 'tahsili-physics_c27', 'نموذج بور', 'طيف الهيدروجين', 'النسبية'],
    controls: [
      { kind: 'slider', id: 'eh', labelAr: 'المستوى الأعلى E_high', min: 8, max: 20, step: 2, defaultValue: 14, unit: ' eV' },
      { kind: 'slider', id: 'el', labelAr: 'المستوى الأدنى E_low', min: 2, max: 6, step: 1, defaultValue: 4, unit: ' eV' },
    ],
    compute(values) {
      const eh = num(values, 'eh', 14);
      const el = num(values, 'el', 4);
      const de = eh - el;
      return {
        formulaLtr: `ΔE = ${eh} - ${el}`,
        resultLabelAr: 'طاقة الفوتون المنبعث',
        resultValueLtr: `${de} eV`,
        insightAr: 'طيف الانبعاث الذري بصمة مميزة لكل عنصر.',
        visual: { kind: 'physics-bar-meter', labelLtr: 'ΔE Photon', value: de, max: 20, unit: 'eV' },
        checkQuestion: makeNumericCheck(
          `عند هبوط إلكترون من ${eh} eV إلى ${el} eV، ما طاقة الفوتون المنبعث؟`,
          de, 'eV', [eh + el, eh * el, eh / el],
          `ΔE = ${eh} − ${el} = ${de} eV.`
        ),
      };
    },
  },
  // 31. Solid-State Electronics & Diode
  {
    id: 'phys_12_15',
    track: 'tahsili',
    subject: 'physics',
    titleAr: 'أشباه الموصلات والدايود والترانزستور',
    summaryAr: 'عدّل جهد البطارية في دائرة دايود سيليكون بانحياز أمامي لملاحظة الجهد المتبقي.',
    trapNoteAr: 'دايود السيليكون يمرّر التيار في الانحياز الأمامي ويستهلك نحو 0.7 V.',
    aliases: ['phys_12_15', 'tahsili-physics_c29', 'أشباه الموصلات', 'الدايود', 'إلكترونيات'],
    controls: [
      { kind: 'slider', id: 'v', labelAr: 'جهد المصدر V', min: 3, max: 15, step: 1, defaultValue: 9, unit: ' V' },
    ],
    compute(values) {
      const v = num(values, 'v', 9);
      const vr = Number((v - 0.7).toFixed(1));
      return {
        formulaLtr: `VR = ${v} - 0.7`,
        resultLabelAr: 'الجهد على المقاومة',
        resultValueLtr: `${fmt(vr)} V`,
        insightAr: 'في الانحياز العكسي تتسع طبقة النضوب ولا يمر تيار.',
        visual: { kind: 'physics-circuit', voltage: v, resistance: 100, current: Number((vr / 100).toFixed(3)) },
        checkQuestion: makeNumericCheck(
          `لدايود سيليكون بانحياز أمامي ومصدر ${v} V، ما الجهد على المقاومة؟`,
          vr, 'V', [v + 0.7, v, 0.7],
          `نطرح هبوط الدايود 0.7 V: ${v} − 0.7 = ${fmt(vr)} V.`
        ),
      };
    },
  },
  // 32. Nuclear Physics & Half-Life
  {
    id: 'phys_12_16',
    track: 'tahsili',
    subject: 'physics',
    titleAr: 'الفيزياء النووية والاضمحلال وعمر النصف',
    summaryAr: 'غيّر الكتلة الأولية وعدد فترات عمر النصف لمراقبة الكتلة المتبقية من النظير المشع.',
    trapNoteAr: 'أشعة جاما لا تغيّر العدد الذري ولا العدد الكتلي، بينما ألفا تنقص الكتلي 4 والذري 2.',
    aliases: ['phys_12_16', 'tahsili-physics_c30', 'tahsili-physics_c31', 'tahsili-physics_c32', 'عمر النصف', 'الفيزياء النووية'],
    controls: [
      { kind: 'slider', id: 'm0', labelAr: 'الكتلة الأولية m0', min: 16, max: 128, step: 16, defaultValue: 64, unit: ' g' },
      { kind: 'slider', id: 'n', labelAr: 'عدد فترات عمر النصف', min: 1, max: 4, step: 1, defaultValue: 2 },
    ],
    compute(values) {
      const m0 = num(values, 'm0', 64);
      const n = num(values, 'n', 2);
      const rem = Number((m0 / Math.pow(2, n)).toFixed(2));
      return {
        formulaLtr: `m = ${m0} / 2^${n}`,
        resultLabelAr: 'الكتلة المتبقية',
        resultValueLtr: `${fmt(rem)} g`,
        insightAr: 'الكتلة تنقص إلى النصف بعد كل فترة عمر نصف بشكل أسي.',
        visual: { kind: 'physics-bar-meter', labelLtr: 'Remaining Mass', value: rem, max: m0, unit: 'g' },
        checkQuestion: makeNumericCheck(
          `لعينة ${m0} g بعد ${n} فترة عمر نصف، كم يتبقى؟`,
          rem, 'g', [m0 / (2 * n), m0 - n, m0 / 2],
          `m = ${m0} ÷ 2^${n} = ${fmt(rem)} g.`
        ),
      };
    },
  },
  // 33. Impulse & Collisions (c09)
  {
    id: 'phys_impulse_collisions',
    track: 'tahsili',
    subject: 'physics',
    titleAr: 'الدفع والتصادمات',
    summaryAr: 'حرّك قوة التصادم وزمن التلامس لمراقبة الدفع وتغيّر الزخم.',
    trapNoteAr: 'الوسائد الهوائية تطيل زمن التلامس فتقلل قوة التصادم لنفس الدفع.',
    aliases: ['phys_impulse_collisions', 'tahsili-physics_c09', 'الدفع والتصادمات'],
    controls: [
      { kind: 'slider', id: 'f', labelAr: 'قوة الدفع F', min: 10, max: 100, step: 10, defaultValue: 40, unit: ' N' },
      { kind: 'slider', id: 'dt', labelAr: 'زمن التلامس Δt', min: 1, max: 6, step: 1, defaultValue: 3, unit: ' s' },
    ],
    compute(values) {
      const f = num(values, 'f', 40);
      const dt = num(values, 'dt', 3);
      const j = f * dt;
      return {
        formulaLtr: `J = F · Δt = ${f} × ${dt}`,
        resultLabelAr: 'مقدار الدفع',
        resultValueLtr: `${j} N·s`,
        insightAr: 'المساحة تحت منحنى (القوة - الزمن) تساوي الدفع.',
        visual: { kind: 'physics-force', force: f, mass: dt * 2, labelLtr: `J=${j}N·s` },
        checkQuestion: makeNumericCheck(`لقوة ${f} N وزمن تلامس ${dt} s، ما الدفع؟`, j, 'N·s', [f + dt, f / dt, j * 2], `J = ${f}×${dt} = ${j} N·s.`),
      };
    },
  },
  // 34. Capacitors (c19)
  {
    id: 'phys_capacitors',
    track: 'tahsili',
    subject: 'physics',
    titleAr: 'المكثفات الكهربائية',
    summaryAr: 'عدّل السعة وفرق الجهد لتشاهد شحن لوحي المكثف.',
    trapNoteAr: 'السعة لا تتغير بتغير الجهد، بل الشحنة المخزنة هي التي تزداد طردياً.',
    aliases: ['phys_capacitors', 'tahsili-physics_c19', 'المكثفات الكهربائية'],
    controls: [
      { kind: 'slider', id: 'c', labelAr: 'السعة C', min: 2, max: 14, step: 2, defaultValue: 6, unit: ' μF' },
      { kind: 'slider', id: 'v', labelAr: 'الجهد V', min: 4, max: 20, step: 2, defaultValue: 10, unit: ' V' },
    ],
    compute(values) {
      const c = num(values, 'c', 6);
      const v = num(values, 'v', 10);
      const q = c * v;
      return {
        formulaLtr: `q = C · V = ${c} × ${v}`,
        resultLabelAr: 'الشحنة المخزنة',
        resultValueLtr: `${q} μC`,
        insightAr: 'المكثف يخزن الطاقة الكهربائية في المجال الكهربائي بين لوحيه.',
        visual: { kind: 'physics-circuit', voltage: v, resistance: c, current: Number((q / 20).toFixed(1)) },
        checkQuestion: makeNumericCheck(`مكثف ${c} μF عند ${v} V، ما شحنته؟`, q, 'μC', [c + v, v / c, q * 2], `q = ${c}×${v} = ${q} μC.`),
      };
    },
  },
  // 35. Bernoulli & Moving Fluids (c26)
  {
    id: 'phys_bernoulli',
    track: 'tahsili',
    subject: 'physics',
    titleAr: 'الموائع المتحركة ومبدأ برنولي',
    summaryAr: 'ضيّق مقطع الأنبوب لتشاهد تسارع تدفق المائع وانخفاض الضغط.',
    trapNoteAr: 'في المقطع الأضيق تزداد السرعة وينخفض الضغط (معادلة الاستمرارية وبرنولي).',
    aliases: ['phys_bernoulli', 'tahsili-physics_c26', 'مبدأ برنولي', 'الموائع المتحركة'],
    controls: [
      { kind: 'slider', id: 'a1', labelAr: 'المساحة A1', min: 4, max: 16, step: 2, defaultValue: 8, unit: ' cm²' },
      { kind: 'slider', id: 'v1', labelAr: 'السرعة v1', min: 1, max: 6, step: 1, defaultValue: 3, unit: ' m/s' },
    ],
    compute(values) {
      const a1 = num(values, 'a1', 8);
      const v1 = num(values, 'v1', 3);
      const v2 = (a1 * v1) / 2;
      return {
        formulaLtr: `v2 = (A1·v1)/2 = (${a1}×${v1})/2`,
        resultLabelAr: 'السرعة في المقطع الضيق (2 cm²)',
        resultValueLtr: `${fmt(v2)} m/s`,
        insightAr: 'حفظ معدل التدفق يجعل السرعة تتناسب عكسياً مع مساحة المقطع.',
        visual: { kind: 'physics-bar-meter', labelLtr: 'Flow Speed v2', value: v2, max: 50, unit: 'm/s' },
        checkQuestion: makeNumericCheck(`عند A1=${a1} cm² و v1=${v1} m/s و A2=2 cm²، ما v2؟`, v2, 'm/s', [a1 + v1, v1, v2 * 2], `v2 = (${a1}×${v1})÷2 = ${fmt(v2)} m/s.`),
      };
    },
  },
  // 36. Special Relativity (c27)
  {
    id: 'phys_relativity',
    track: 'tahsili',
    subject: 'physics',
    titleAr: 'النسبية الخاصة وتكافؤ الكتلة والطاقة',
    summaryAr: 'غيّر الكتلة لمشاهدة طاقة السكون الهائلة وفق معادلة أينشتاين.',
    trapNoteAr: 'سرعة الضوء في الفراغ ثابتة لجميع المراقبين بغض النظر عن حركتهم.',
    aliases: ['phys_relativity', 'tahsili-physics_c27', 'النسبية الخاصة'],
    controls: [
      { kind: 'slider', id: 'm', labelAr: 'الكتلة m', min: 1, max: 12, step: 1, defaultValue: 4, unit: ' kg' },
    ],
    compute(values) {
      const m = num(values, 'm', 4);
      const e = m * 9;
      return {
        formulaLtr: `E0 = m·c² = ${m} × 9 (×10¹⁶ J)`,
        resultLabelAr: 'طاقة السكون (×10¹⁶ J)',
        resultValueLtr: `${e}`,
        insightAr: 'كتلة صغيرة جداً تكافئ طاقة هائلة لأنها مضروبة في مربع سرعة الضوء.',
        visual: { kind: 'physics-bar-meter', labelLtr: 'E0 = mc²', value: e, max: 120, unit: '×10¹⁶J' },
        checkQuestion: makeNumericCheck(`لكتلة ${m} kg (مع c²=9×10¹⁶)، ما E0 بوحدة 10¹⁶ J؟`, e, '', [m + 9, 9 / m, e * 2], `E0 = ${m}×9 = ${e}.`),
      };
    },
  },
  // 37. Nuclear Reactions (c31)
  {
    id: 'phys_nuclear_reactions',
    track: 'tahsili',
    subject: 'physics',
    titleAr: 'التفاعلات النووية والانشطار والاندماج',
    summaryAr: 'تتبّع حفظ العدد الكتلي عند انبعاث جسيم ألفا من النواة.',
    trapNoteAr: 'في كل تفاعل نووي يُحفظ مجموع الأعداد الكتلية ومجموع الأعداد الذرية.',
    aliases: ['phys_nuclear_reactions', 'tahsili-physics_c31', 'التفاعلات النووية'],
    controls: [
      { kind: 'slider', id: 'a', labelAr: 'العدد الكتلي A', min: 210, max: 242, step: 2, defaultValue: 238 },
    ],
    compute(values) {
      const a = num(values, 'a', 238);
      const a2 = a - 4;
      return {
        formulaLtr: `A_new = ${a} - 4`,
        resultLabelAr: 'العدد الكتلي للنواة الناتجة',
        resultValueLtr: `${a2}`,
        insightAr: 'انبعاث ألفا يطرح 4 من العدد الكتلي و2 من العدد الذري.',
        visual: { kind: 'physics-bar-meter', labelLtr: 'Mass Number A', value: a2, max: 250, unit: '' },
        checkQuestion: makeNumericCheck(`نواة عددها الكتلي ${a} أطلقت جسيم ألفا، ما العدد الكتلي الجديد؟`, a2, '', [a + 4, a - 2, a], `${a} − 4 = ${a2}.`),
      };
    },
  },
  // 38. Elementary Particles (c32)
  {
    id: 'phys_particles',
    track: 'tahsili',
    subject: 'physics',
    titleAr: 'فيزياء الجسيمات الأولية والكواركات',
    summaryAr: 'اختر عدد الباريونات لملاحظة تركيبها من الكواركات في النموذج المعياري.',
    trapNoteAr: 'البروتون (uud) والنيوترون (udd) كل منهما باريون من 3 كواركات.',
    aliases: ['phys_particles', 'tahsili-physics_c32', 'الجسيمات الأولية', 'الكواركات'],
    controls: [
      { kind: 'slider', id: 'b', labelAr: 'عدد الباريونات', min: 1, max: 10, step: 1, defaultValue: 4 },
    ],
    compute(values) {
      const b = num(values, 'b', 4);
      const q = b * 3;
      return {
        formulaLtr: `Quarks = ${b} × 3`,
        resultLabelAr: 'عدد الكواركات',
        resultValueLtr: `${q}`,
        insightAr: 'الباريونات تتكون من 3 كواركات بينما الميزونات من كوارك وضديد كوارك.',
        visual: { kind: 'physics-bar-meter', labelLtr: 'Quarks', value: q, max: 30, unit: '' },
        checkQuestion: makeNumericCheck(`كم كواركاً في ${b} باريونات؟`, q, '', [b + 3, b * 2, b * 4], `${b} × 3 = ${q}.`),
      };
    },
  },
  // 39. Gas Expansion & Boyle's Law (c34)
  {
    id: 'phys_gas_expansion',
    track: 'tahsili',
    subject: 'physics',
    titleAr: 'التمدد الحراري وقوانين الغازات',
    summaryAr: 'قلّص حجم الغاز عند ثبوت الحرارة لملاحظة ارتفاع الضغط وفق قانون بويل.',
    trapNoteAr: 'بويل: ضغط × حجم = ثابت عند ثبوت الحرارة؛ شارل: الحجم يتناسب طردياً مع كلفن.',
    aliases: ['phys_gas_expansion', 'tahsili-physics_c34', 'التمدد الحراري', 'قوانين الغازات'],
    controls: [
      { kind: 'slider', id: 'p1', labelAr: 'الضغط الأولي P1', min: 1, max: 6, step: 1, defaultValue: 2, unit: ' atm' },
      { kind: 'slider', id: 'v1', labelAr: 'الحجم الأولي V1', min: 4, max: 16, step: 2, defaultValue: 8, unit: ' L' },
    ],
    compute(values) {
      const p1 = num(values, 'p1', 2);
      const v1 = num(values, 'v1', 8);
      const p2 = (p1 * v1) / 2;
      return {
        formulaLtr: `P2 = (${p1}×${v1}) / 2`,
        resultLabelAr: 'الضغط عند حجم 2 L',
        resultValueLtr: `${fmt(p2)} atm`,
        insightAr: 'تقليص حجم الغاز للنصف يضاعف ضغطه عند ثبوت درجة الحرارة.',
        visual: { kind: 'physics-bar-meter', labelLtr: 'Gas Pressure P2', value: p2, max: 50, unit: 'atm' },
        checkQuestion: makeNumericCheck(`غاز ضغطه ${p1} atm وحجمه ${v1} L ضُغط إلى 2 L، ما P2؟`, p2, 'atm', [p1 + v1, p1, p2 * 2], `P2 = (${p1}×${v1})÷2 = ${fmt(p2)} atm.`),
      };
    },
  },
  // 40. Optical Magnification (c35)
  {
    id: 'phys_magnification',
    track: 'tahsili',
    subject: 'physics',
    titleAr: 'التكبير والآلات البصرية',
    summaryAr: 'غيّر طول الجسم وقوة التكبير لمشاهدة تكوّن الصورة المكبّرة.',
    trapNoteAr: 'الإشارة السالبة للتكبير تعني أن الصورة مقلوبة (حقيقية).',
    aliases: ['phys_magnification', 'tahsili-physics_c35', 'التكبير والآلات البصرية'],
    controls: [
      { kind: 'slider', id: 'ho', labelAr: 'طول الجسم ho', min: 2, max: 10, step: 1, defaultValue: 4, unit: ' cm' },
      { kind: 'slider', id: 'm', labelAr: 'قوة التكبير m', min: 2, max: 6, step: 1, defaultValue: 3, unit: 'x' },
    ],
    compute(values) {
      const ho = num(values, 'ho', 4);
      const m = num(values, 'm', 3);
      const hi = ho * m;
      return {
        formulaLtr: `hi = m · ho = ${m} × ${ho}`,
        resultLabelAr: 'طول الصورة hi',
        resultValueLtr: `${hi} cm`,
        insightAr: 'إذا كان |m| > 1 فالصورة مكبرة، وإذا كان |m| < 1 فالصورة مصغرة.',
        visual: { kind: 'physics-optics', mode: 'lens', focalOrAngle: 10, objectDist: 16 },
        checkQuestion: makeNumericCheck(`جسم طوله ${ho} cm وتكبيره ${m}x، ما طول الصورة؟`, hi, 'cm', [ho + m, ho / m, hi * 2], `hi = ${m}×${ho} = ${hi} cm.`),
      };
    },
  },
  // 41. Quantum & Atom (phys_12_08)
  {
    id: 'phys_quantum_atom',
    track: 'tahsili',
    subject: 'physics',
    titleAr: 'فيزياء الكم والذرة وتكميم الطاقة',
    summaryAr: 'حرّك العدد الكمي لمشاهدة قفزات الطاقة المكمّاة داخل الذرة.',
    trapNoteAr: 'لا يمكن للذرة امتصاص أو إشعاع إلا كمّات محددة من الطاقة (فوتونات).',
    aliases: ['phys_quantum_atom', 'tahsili-phys_12_08', 'فيزياء الكم والذرة'],
    controls: [
      { kind: 'slider', id: 'n', labelAr: 'العدد الكمي n', min: 1, max: 10, step: 1, defaultValue: 4 },
    ],
    compute(values) {
      const n = num(values, 'n', 4);
      const e = n * 4;
      return {
        formulaLtr: `En = ${n} × 4`,
        resultLabelAr: 'الطاقة المكمّاة',
        resultValueLtr: `${e} units`,
        insightAr: 'مبدأ هايزنبرغ ينص على استحالة قياس الموقع والزخم بدقة تامة معاً.',
        visual: { kind: 'physics-wave', subMode: 'photoelectric', thresholdFreq: 3, amplitude: 3, frequency: n, wavelength: 2 },
        checkQuestion: makeNumericCheck(`عند n = ${n} بوحدة طاقة 4، ما الطاقة المكمّاة؟`, e, 'units', [n + 4, n / 4, e * 2], `En = ${n}×4 = ${e}.`),
      };
    },
  },
];

export const TAHSILI_PHYSICS_LABS: readonly LabSkillDefinition[] = RAW_TAHSILI_PHYSICS_LABS.map((lab) => {
  const specPred: LabPredictionPrompt | undefined = lab.prediction ?? PHYSICS_LAB_PREDICTIONS[lab.id];
  if (!specPred) {
    throw new Error(`Missing skill-specific prediction for physics lab '${lab.id}'`);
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
