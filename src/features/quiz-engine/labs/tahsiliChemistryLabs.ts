import type { LabCheckQuestion, LabControlValues, LabPredictionPrompt, LabSkillDefinition } from './types';
import { shuffleOptionsDeterministic } from './tahsiliPhysicsLabs';

function num(values: LabControlValues, key: string, fallback: number): number {
  const v = values[key];
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

function fmt(v: number): string {
  return Number.isInteger(v) ? String(v) : Number(v.toFixed(2)).toString();
}

function makeChemCheck(
  promptAr: string,
  correctVal: number,
  unit: string,
  distractors: readonly [number, number, number],
  feedbackAr: string
): LabCheckQuestion {
  const fmtOpt = (n: number) => `${fmt(n)}${unit ? ` ${unit}` : ''}`;
  const raw = [fmtOpt(correctVal), ...distractors.map(fmtOpt)];
  const unique: string[] = [];
  for (const item of raw) {
    if (!unique.includes(item)) unique.push(item);
  }
  let bump = 1;
  while (unique.length < 4) {
    const alt = fmtOpt(Number((correctVal + bump).toFixed(2)));
    if (!unique.includes(alt)) unique.push(alt);
    bump += 1;
  }
  const shuffled = shuffleOptionsDeterministic<string>(unique, 0, promptAr);
  return {
    promptAr,
    options: shuffled.options,
    correctIndex: shuffled.correctIndex,
    feedbackAr,
  };
}

const RAW_TAHSILI_CHEMISTRY_LABS: readonly LabSkillDefinition[] = [
  {
    id: 'chem_ph_scale',
    track: 'tahsili',
    subject: 'chemistry',
    titleAr: 'مقياس pH والأحماض والقواعد',
    summaryAr: 'غيّر قيمة pH لمشاهدة تحوّل الوسط بين حمضي ومتعادل وقاعدي.',
    trapNoteAr: 'انخفاض pH بمقدار 1 يعني زيادة تركيز أيون الهيدروجين 10 أضعاف.',
    prediction: {
      promptAr: 'إذا انخفضت قيمة pH لمحلول من 5 إلى 3، فماذا يحدث لتركيز أيون الهيدروجين؟',
      choices: ['يزداد 100 ضعف', 'يزداد مرتين فقط', 'ينخفض إلى النصف'],
      correctIndex: 0,
      revealAr: 'مقياس pH لوغاريتمي عشري، لذا فرق وحدتين يعني 10² = 100 ضعف.',
      actionLabelAr: 'اختبر pH',
    },
    aliases: ['chem_ph_scale', 'tahsili-chemistry_ph', 'مقياس pH', 'الأحماض والقواعد'],
    controls: [
      { kind: 'slider', id: 'ph', labelAr: 'قيمة pH', min: 1, max: 13, step: 1, defaultValue: 7 },
    ],
    compute(values) {
      const ph = num(values, 'ph', 7);
      const poh = 14 - ph;
      const stateAr = ph < 7 ? 'حمضي' : ph === 7 ? 'متعادل' : 'قاعدي';
      return {
        formulaLtr: `pOH = 14 - pH = ${poh}`,
        resultLabelAr: `الوسط: ${stateAr}`,
        resultValueLtr: `pH = ${ph}, pOH = ${poh}`,
        insightAr: 'عند درجة حرارة 25°C يكون مجموع pH + pOH = 14 دائماً.',
        visual: { kind: 'physics-bar-meter', labelLtr: 'pH Level', value: ph, max: 14, unit: '' },
        checkQuestion: makeChemCheck(`محلول قيمة pH له تساوي ${ph}، ما قيمة pOH عند 25°C؟`, poh, '', [ph, 14 + ph, Math.abs(7 - ph)], `pOH = 14 - ${ph} = ${poh}.`),
      };
    },
  },
  {
    id: 'chem_balanced_reactions',
    track: 'tahsili',
    subject: 'chemistry',
    titleAr: 'وزن المعادلات وحفظ الكتلة',
    summaryAr: 'اضبط معاملات التفاعل لموازنة ذرات المتفاعلات والنواتج.',
    trapNoteAr: 'تُوزن المعادلة بتغيير المعاملات أمام الصيغ فقط دون تغيير الأرقام السفلية.',
    prediction: {
      promptAr: 'في تفاعل تكوين الماء (2H₂ + O₂ → 2H₂O)، كم مولاً من الماء ينتج عن 4 مولات H₂؟',
      choices: ['2 مول', '4 مولات', '6 مولات'],
      correctIndex: 1,
      revealAr: 'نسبة H₂ إلى H₂O هي 2:2 أي 1:1، لذا 4 مولات هيدروجين تنتج 4 مولات ماء.',
      actionLabelAr: 'وازن التفاعل',
    },
    aliases: ['chem_balanced_reactions', 'وزن المعادلات', 'حفظ الكتلة'],
    controls: [
      { kind: 'slider', id: 'molesH2', labelAr: 'مولات H₂', min: 2, max: 12, step: 2, defaultValue: 4, unit: ' mol' },
    ],
    compute(values) {
      const h2 = num(values, 'molesH2', 4);
      const o2 = h2 / 2;
      return {
        formulaLtr: `2H₂ + O₂ → 2H₂O`,
        resultLabelAr: 'مولات O₂ اللازمة',
        resultValueLtr: `${o2} mol`,
        insightAr: 'قانون حفظ الكتلة يضمن بقاء عدد ذرات كل عنصر متساوياً في الطرفين.',
        visual: { kind: 'physics-bar-meter', labelLtr: 'H₂O Moles', value: h2, max: 14, unit: 'mol' },
        checkQuestion: makeChemCheck(`كم مولاً من الأكسجين O₂ يلزم للتفاعل مع ${h2} mol من H₂؟`, o2, 'mol', [h2, h2 * 2, o2 + 1], `نسبة H₂:O₂ هي 2:1، لذا يلزم ${o2} mol.`),
      };
    },
  },
  {
    id: 'chem_gas_laws',
    track: 'tahsili',
    subject: 'chemistry',
    titleAr: 'قوانين الغازات (بويل وشارل)',
    summaryAr: 'اضغط الغاز وشاهد العلاقة العكسية بين الضغط والحجم عند ثبوت الحرارة.',
    trapNoteAr: 'في قوانين الغازات يجب استخدام درجة الحرارة المطلقة بالكلفن (K) دائماً.',
    prediction: {
      promptAr: 'عند ثبوت درجة الحرارة، إذا انخفض حجم غاز إلى النصف فإن ضغطه:',
      choices: ['ينخفض إلى النصف', 'يبقى ثابتاً', 'يتضاعف مرتين'],
      correctIndex: 2,
      revealAr: 'وفق قانون بويل (P₁V₁ = P₂V₂)، الضغط يتناسب عكسياً مع الحجم.',
      actionLabelAr: 'اضغط الغاز',
    },
    aliases: ['chem_gas_laws', 'قوانين الغازات', 'قانون بويل', 'قانون شارل'],
    controls: [
      { kind: 'slider', id: 'v1', labelAr: 'الحجم الابتدائي V₁', min: 2, max: 10, step: 2, defaultValue: 6, unit: ' L' },
      { kind: 'slider', id: 'p1', labelAr: 'الضغط الابتدائي P₁', min: 1, max: 5, step: 1, defaultValue: 2, unit: ' atm' },
    ],
    compute(values) {
      const v1 = num(values, 'v1', 6);
      const p1 = num(values, 'p1', 2);
      const p2 = (p1 * v1) / 2;
      return {
        formulaLtr: `P₂ = (P₁ · V₁) / 2`,
        resultLabelAr: 'الضغط عند حجم 2 L',
        resultValueLtr: `${fmt(p2)} atm`,
        insightAr: 'ضغط الغاز يزداد كلما قلّ الحجم بسبب زيادة تصادمات الجسيمات بالجدران.',
        visual: { kind: 'physics-bar-meter', labelLtr: 'Gas P₂', value: p2, max: 30, unit: 'atm' },
        checkQuestion: makeChemCheck(`غاز ضغطه ${p1} atm وحجمه ${v1} L ضُغط إلى 2 L، ما الضغط الجديد؟`, p2, 'atm', [p1, p1 + v1, p2 * 2], `P₂ = (${p1} × ${v1}) ÷ 2 = ${fmt(p2)} atm.`),
      };
    },
  },
  {
    id: 'chem_moles_concentration',
    track: 'tahsili',
    subject: 'chemistry',
    titleAr: 'المولات والمولارية والتركيز',
    summaryAr: 'غيّر عدد المولات وحجم المحلول لحساب المولارية (M) مباشرة.',
    trapNoteAr: 'حجم المحلول في قانون المولارية يجب أن يكون باللتر (L) وليس بالملليلتر.',
    prediction: {
      promptAr: 'إذا أضفنا ماءً مقطراً لمضاعفة حجم محلول مع ثبوت عدد المولات، فإن المولارية:',
      choices: ['تنخفض إلى النصف', 'تتضاعف مرتين', 'تبقى ثابتة'],
      correctIndex: 0,
      revealAr: 'المولارية M = n / V تتناسب عكسياً مع حجم المحلول باللتر.',
      actionLabelAr: 'خفّف المحلول',
    },
    aliases: ['chem_moles_concentration', 'المولات والمولارية', 'المولارية'],
    controls: [
      { kind: 'slider', id: 'n', labelAr: 'عدد المولات n', min: 1, max: 10, step: 1, defaultValue: 4, unit: ' mol' },
      { kind: 'slider', id: 'v', labelAr: 'الحجم V', min: 1, max: 5, step: 1, defaultValue: 2, unit: ' L' },
    ],
    compute(values) {
      const n = num(values, 'n', 4);
      const v = num(values, 'v', 2);
      const m = n / v;
      return {
        formulaLtr: `M = n / V = ${n} / ${v}`,
        resultLabelAr: 'المولارية',
        resultValueLtr: `${fmt(m)} M`,
        insightAr: 'تركيز المحلول يعتمد على نسبة المولات إلى حجم المحلول الكلي باللتر.',
        visual: { kind: 'physics-bar-meter', labelLtr: 'Molarity M', value: m, max: 10, unit: 'M' },
        checkQuestion: makeChemCheck(`محلول يحتوي ${n} mol في حجم ${v} L، ما مولاريته؟`, m, 'M', [n * v, n + v, m * 2], `M = ${n} ÷ ${v} = ${fmt(m)} M.`),
      };
    },
  },
  {
    id: 'chem_electrochem_cells',
    track: 'tahsili',
    subject: 'chemistry',
    titleAr: 'الخلايا الكهروكيميائية وجهد الخلية',
    summaryAr: 'احسب جهد الخلية الجلفانية من جهدَي الاختزال للكاثود والأنود.',
    trapNoteAr: 'الأكسدة تحدث عند الأنود والاختزال عند الكاثود في جميع الخلايا.',
    prediction: {
      promptAr: 'في الخلية الجلفانية، عند أي قطب تحدث عملية الأكسدة؟',
      choices: ['الكاثود الموجب', 'الأنود السالب', 'القنطرة الملحية'],
      correctIndex: 1,
      revealAr: 'الأكسدة (فقد الإلكترونات) تحدث دائماً عند الأنود وتنتقل الإلكترونات نحو الكاثود.',
      actionLabelAr: 'قس الجهد',
    },
    aliases: ['chem_electrochem_cells', 'الخلايا الكهروكيميائية', 'جهد الخلية'],
    controls: [
      { kind: 'slider', id: 'cathode', labelAr: 'جهد الكاثود (V)', min: 0, max: 2, step: 0.2, defaultValue: 0.8, unit: ' V' },
      { kind: 'slider', id: 'anode', labelAr: 'جهد الأنود (V)', min: -2, max: 0, step: 0.2, defaultValue: -0.4, unit: ' V' },
    ],
    compute(values) {
      const c = num(values, 'cathode', 0.8);
      const a = num(values, 'anode', -0.4);
      const eCell = Number((c - a).toFixed(2));
      return {
        formulaLtr: `E°cell = E°cathode - E°anode`,
        resultLabelAr: 'جهد الخلية القياسي',
        resultValueLtr: `${fmt(eCell)} V`,
        insightAr: 'التفاعل التلقائي في الخلية الجلفانية يكون له جهد خلية موجب.',
        visual: { kind: 'physics-bar-meter', labelLtr: 'E°cell', value: Math.max(0, eCell), max: 4, unit: 'V' },
        checkQuestion: makeChemCheck(`إذا كان E°cathode = ${c} V وE°anode = ${a} V، ما E°cell؟`, eCell, 'V', [Number((c + a).toFixed(2)), Number((a - c).toFixed(2)), Number((eCell + 0.5).toFixed(2))], `E°cell = ${c} - (${a}) = ${fmt(eCell)} V.`),
      };
    },
  },
  {
    id: 'chem_periodic_trends',
    track: 'tahsili',
    subject: 'chemistry',
    titleAr: 'التدرج في خواص الجدول الدوري',
    summaryAr: 'حرّك العدد الذري ضمن الدورة لمشاهدة تغيّر نصف القطر والكهروسالبية.',
    trapNoteAr: 'نصف القطر الذري يقل بالانتقال من اليسار لليمين في الدورة الواحدة.',
    prediction: {
      promptAr: 'بالانتقال من اليسار إلى اليمين في الدورة الواحدة، كيف يتغيّر نصف القطر الذري؟',
      choices: ['يزداد تدريجياً', 'يبقى ثابتاً', 'يقل بسبب زيادة الشحنة الفعّالة'],
      correctIndex: 2,
      revealAr: 'زيادة البروتونات في نفس مستوى الطاقة تجذب الإلكترونات بقوة أكبر فيصغر نصف القطر.',
      actionLabelAr: 'تحرك في الدورة',
    },
    aliases: ['chem_periodic_trends', 'الجدول الدوري', 'خواص العناصر'],
    controls: [
      { kind: 'slider', id: 'group', labelAr: 'موقع العنصر في الدورة', min: 1, max: 7, step: 1, defaultValue: 3 },
    ],
    compute(values) {
      const g = num(values, 'group', 3);
      const radiusPm = 180 - g * 15;
      return {
        formulaLtr: `Z_eff increases across period`,
        resultLabelAr: 'نصف القطر التقريبي',
        resultValueLtr: `${radiusPm} pm`,
        insightAr: 'عناصر الهالوجينات (المجموعة 17) ذات كهروسالبية عالية ونصف قطر صغير.',
        visual: { kind: 'physics-bar-meter', labelLtr: 'Atomic Radius', value: radiusPm, max: 200, unit: 'pm' },
        checkQuestion: makeChemCheck(`عند الموقع ${g} وفق النموذج الخطي (180 - 15g)، ما نصف القطر؟`, radiusPm, 'pm', [180 + g * 15, radiusPm + 30, 150], `r = 180 - 15×${g} = ${radiusPm} pm.`),
      };
    },
  },
  {
    id: 'chem_organic_basics',
    track: 'tahsili',
    subject: 'chemistry',
    titleAr: 'أساسيات الكيمياء العضوية والهيدروكربونات',
    summaryAr: 'غيّر عدد ذرات الكربون لحساب عدد ذرات الهيدروجين في الألكانات.',
    trapNoteAr: 'الألكانات مشبعة (روابط أحادية) وصيغتها العامة CₙH₂ₙ₊₂.',
    prediction: {
      promptAr: 'ما عدد ذرات الهيدروجين في جزيء الألكان الذي يحتوي على 4 ذرات كربون (البيوتان)؟',
      choices: ['10 ذرات', '8 ذرات', '6 ذرات'],
      correctIndex: 0,
      revealAr: 'وفق الصيغة العامة للألكانات CₙH₂ₙ₊₂، عند n = 4 يكون H = 2(4) + 2 = 10.',
      actionLabelAr: 'كوّن الجزيء',
    },
    aliases: ['chem_organic_basics', 'الكيمياء العضوية', 'الهيدروكربونات', 'الألكانات'],
    controls: [
      { kind: 'slider', id: 'n', labelAr: 'عدد ذرات الكربون n', min: 1, max: 8, step: 1, defaultValue: 4 },
    ],
    compute(values) {
      const n = num(values, 'n', 4);
      const h = 2 * n + 2;
      return {
        formulaLtr: `C${n}H${h} (CnH2n+2)`,
        resultLabelAr: 'عدد ذرات الهيدروجين',
        resultValueLtr: `${h} H`,
        insightAr: 'الألكينات صيغتها CₙH₂ₙ والألكاينات CₙH₂ₙ₋₂.',
        visual: { kind: 'physics-bar-meter', labelLtr: 'H Atoms', value: h, max: 20, unit: 'H' },
        checkQuestion: makeChemCheck(`كم ذرة هيدروجين في ألكان يحتوي على ${n} ذرات كربون؟`, h, 'H', [2 * n, 2 * n - 2, h + 2], `H = 2(${n}) + 2 = ${h}.`),
      };
    },
  },
];

export const TAHSILI_CHEMISTRY_LABS: readonly LabSkillDefinition[] = RAW_TAHSILI_CHEMISTRY_LABS.map((lab) => {
  const specPred: LabPredictionPrompt | undefined = lab.prediction;
  if (!specPred) {
    throw new Error(`Missing prediction for chemistry lab '${lab.id}'`);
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
