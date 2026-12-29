import type { LabCheckQuestion, LabControlValues, LabPredictionPrompt, LabSkillDefinition } from './types';
import { shuffleOptionsDeterministic } from './tahsiliPhysicsLabs';

function num(values: LabControlValues, key: string, fallback: number): number {
  const v = values[key];
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

function fmt(v: number): string {
  return Number.isInteger(v) ? String(v) : Number(v.toFixed(2)).toString();
}

function makeBioCheck(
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

const RAW_TAHSILI_BIOLOGY_LABS: readonly LabSkillDefinition[] = [
  {
    id: 'bio_punnett_genetics',
    track: 'tahsili',
    subject: 'biology',
    titleAr: 'الوراثة ومربع بانيت',
    summaryAr: 'قارن نسب الطرز الجينية والشكلية في تزاوج الهجينين (Aa × Aa).',
    trapNoteAr: 'في تزاوج Aa × Aa، النسبة الجينية 1:2:1 بينما النسبة الشكلية 3:1.',
    prediction: {
      promptAr: 'في تزاوج فردين هجينين (Aa × Aa)، ما نسبة ظهور الصفة المتنحية (aa)؟',
      choices: ['25%', '50%', '75%'],
      correctIndex: 0,
      revealAr: 'مربع بانيت يعطي AA, Aa, Aa, aa، لذا تظهر الصفة المتنحية بنسبة 1/4 = 25%.',
      actionLabelAr: 'كوّن المربع',
    },
    aliases: ['bio_punnett_genetics', 'مربع بانيت', 'الوراثة'],
    controls: [
      { kind: 'slider', id: 'offspring', labelAr: 'عدد الأبناء الكلي', min: 40, max: 400, step: 40, defaultValue: 160 },
    ],
    compute(values) {
      const total = num(values, 'offspring', 160);
      const recessive = total * 0.25;
      return {
        formulaLtr: `aa = 25% of ${total}`,
        resultLabelAr: 'العدد المتوقع للصفة المتنحية',
        resultValueLtr: `${recessive}`,
        insightAr: 'الصفة السائدة تظهر بنسبة 75% (AA وAa) والمتنحية بنسبة 25% (aa).',
        visual: { kind: 'physics-bar-meter', labelLtr: 'Recessive (25%)', value: recessive, max: 120, unit: '' },
        checkQuestion: makeBioCheck(`من بين ${total} فرداً ناتجين عن Aa × Aa، كم فرداً يحمل الطراز aa؟`, recessive, '', [total * 0.5, total * 0.75, total * 0.1], `25% × ${total} = ${recessive}.`),
      };
    },
  },
  {
    id: 'bio_cell_cycle_division',
    track: 'tahsili',
    subject: 'biology',
    titleAr: 'دورة الخلية والانقسام المتساوي والمنصف',
    summaryAr: 'قارن عدد الكروموسومات والخلايا الناتجة بين الانقسام المتساوي والمنصف.',
    trapNoteAr: 'الانقسام المتساوي يحافظ على عدد الكروموسومات (2n)، والمنصف ينصّفه (n).',
    prediction: {
      promptAr: 'إذا دخلت خلية جسمية عدد كروموسوماتها 2n = 46 انقساماً منصفاً، فكم كروموسوماً في كل مشيج؟',
      choices: ['46 كروموسوماً', '23 كروموسوماً', '92 كروموسوماً'],
      correctIndex: 1,
      revealAr: 'الانقسام المنصف ينتج 4 خلايا جنسية أحادية المجموعة الكروموسومية (n = 23).',
      actionLabelAr: 'اقسم الخلية',
    },
    aliases: ['bio_cell_cycle_division', 'الانقسام المتساوي', 'الانقسام المنصف', 'دورة الخلية'],
    controls: [
      { kind: 'slider', id: 'diploid', labelAr: 'العدد الثنائي 2n', min: 4, max: 48, step: 2, defaultValue: 16 },
    ],
    compute(values) {
      const twoN = num(values, 'diploid', 16);
      const n = twoN / 2;
      return {
        formulaLtr: `n = 2n / 2 = ${n}`,
        resultLabelAr: 'كروموسومات المشيج (n)',
        resultValueLtr: `${n}`,
        insightAr: 'يتضاعف DNA في الطور البيني (S) مرة واحدة فقط قبل بدء الانقسام.',
        visual: { kind: 'physics-bar-meter', labelLtr: 'Haploid n', value: n, max: 30, unit: '' },
        checkQuestion: makeBioCheck(`خلية فيها 2n = ${twoN} كروموسوماً، كم كروموسوماً في كل مشيج بعد الانقسام المنصف؟`, n, '', [twoN, twoN * 2, n + 2], `n = ${twoN} ÷ 2 = ${n}.`),
      };
    },
  },
  {
    id: 'bio_photosynthesis_respiration',
    track: 'tahsili',
    subject: 'biology',
    titleAr: 'البناء الضوئي والتنفس الخلوي',
    summaryAr: 'راقب إنتاج جزيئات ATP الناتجة عن التنفس الخلوي الهوائي.',
    trapNoteAr: 'البناء الضوئي يخزن الطاقة في الجلوكوز، والتنفس الخلوي يحررها في ATP.',
    prediction: {
      promptAr: 'في أي عضية خلوية تحدث معظم خطوات التنفس الخلوي الهوائي لإنتاج ATP؟',
      choices: ['البلاستيدة الخضراء', 'جهاز جولجي', 'الميتوكندريا'],
      correctIndex: 2,
      revealAr: 'الميتوكندريا هي مركز إنتاج الطاقة حيث تحدث حلقة كربس وسلسلة نقل الإلكترون.',
      actionLabelAr: 'أنتج الطاقة',
    },
    aliases: ['bio_photosynthesis_respiration', 'البناء الضوئي', 'التنفس الخلوي'],
    controls: [
      { kind: 'slider', id: 'glucose', labelAr: 'جزيئات الجلوكوز', min: 1, max: 10, step: 1, defaultValue: 2 },
    ],
    compute(values) {
      const g = num(values, 'glucose', 2);
      const atp = g * 36;
      return {
        formulaLtr: `ATP ≈ 36 × glucose`,
        resultLabelAr: 'إنتاج ATP التقريبي',
        resultValueLtr: `${atp} ATP`,
        insightAr: 'نواتج البناء الضوئي (جلوكوز وأكسجين) هي نفسها متفاعلات التنفس الخلوي.',
        visual: { kind: 'physics-bar-meter', labelLtr: 'ATP Yield', value: atp, max: 400, unit: 'ATP' },
        checkQuestion: makeBioCheck(`إذا تأكسد ${g} جزيء جلوكوز هوائياً (36 ATP لكل جزيء)، ما مجموع ATP؟`, atp, 'ATP', [g * 2, g + 36, atp * 2], `${g} × 36 = ${atp} ATP.`),
      };
    },
  },
  {
    id: 'bio_dna_protein',
    track: 'tahsili',
    subject: 'biology',
    titleAr: 'تضاعف DNA وبناء البروتين',
    summaryAr: 'احسب عدد الأحماض الأمينية المشفّرة من طول شريط mRNA.',
    trapNoteAr: 'في mRNA تحل القاعدة يوراسيل (U) محل الثايمين (T)، وكل كودون يتكون من 3 قواعد.',
    prediction: {
      promptAr: 'كم قاعدة نيتروجينية في mRNA تلزم لتشفير حمض أميني واحد؟',
      choices: ['3 قواعد', 'قاعدتان فقط', '4 قواعد'],
      correctIndex: 0,
      revealAr: 'الشفرة الوراثية ثلاثية (كودون = 3 قواعد نيتروجينية) لكل حمض أميني.',
      actionLabelAr: 'ترجم الشريط',
    },
    aliases: ['bio_dna_protein', 'بناء البروتين', 'تضاعف DNA', 'الشفرة الوراثية'],
    controls: [
      { kind: 'slider', id: 'bases', labelAr: 'عدد قواعد mRNA', min: 9, max: 90, step: 3, defaultValue: 30 },
    ],
    compute(values) {
      const bases = num(values, 'bases', 30);
      const aminoAcids = bases / 3;
      return {
        formulaLtr: `Amino Acids = bases / 3`,
        resultLabelAr: 'عدد الكودونات / الأحماض',
        resultValueLtr: `${aminoAcids}`,
        insightAr: 'وفق قاعدة شارغاف في DNA: كمية A = T وكمية G = C دائماً.',
        visual: { kind: 'physics-bar-meter', labelLtr: 'Codons', value: aminoAcids, max: 35, unit: '' },
        checkQuestion: makeBioCheck(`شريط mRNA يحتوي ${bases} قاعدة نيتروجينية، كم كودوناً فيه؟`, aminoAcids, '', [bases, bases * 3, aminoAcids + 3], `${bases} ÷ 3 = ${aminoAcids} كودوناً.`),
      };
    },
  },
  {
    id: 'bio_ecology_food_webs',
    track: 'tahsili',
    subject: 'biology',
    titleAr: 'البيئة والسلاسل الغذائية وانتقال الطاقة',
    summaryAr: 'طبّق قاعدة 10% لمشاهدة تناقص الطاقة عبر المستويات الغذائية.',
    trapNoteAr: 'نحو 10% فقط من الطاقة تنتقل للمستوى الغذائي التالي و90% تُفقد كحرارة.',
    prediction: {
      promptAr: 'إذا احتوى مستوى المنتجات على 1000 J من الطاقة، فكم يصل للمستهلك الأول؟',
      choices: ['900 J', '100 J', '10 J'],
      correctIndex: 1,
      revealAr: 'وفق قاعدة 10%، ينتقل عشر الطاقة فقط من مستوى غذائي إلى الذي يليه.',
      actionLabelAr: 'تتبّع الطاقة',
    },
    aliases: ['bio_ecology_food_webs', 'السلاسل الغذائية', 'هرم الطاقة', 'البيئة'],
    controls: [
      { kind: 'slider', id: 'producer', labelAr: 'طاقة المنتجات (J)', min: 1000, max: 10000, step: 1000, defaultValue: 5000, unit: ' J' },
    ],
    compute(values) {
      const p = num(values, 'producer', 5000);
      const consumer1 = p * 0.1;
      const consumer2 = p * 0.01;
      return {
        formulaLtr: `E_next = 0.1 × E_prev`,
        resultLabelAr: 'طاقة المستهلك الأول',
        resultValueLtr: `${consumer1} J`,
        insightAr: `طاقة المستهلك الثاني تنخفض إلى 1% فقط من المنتجات (${consumer2} J).`,
        visual: { kind: 'physics-bar-meter', labelLtr: 'Level 2 Energy', value: consumer1, max: 1200, unit: 'J' },
        checkQuestion: makeBioCheck(`إذا كانت طاقة المنتجات ${p} J، فكم طاقة المستهلك الثاني؟`, consumer2, 'J', [consumer1, p * 0.9, consumer2 * 5], `1% × ${p} = ${consumer2} J.`),
      };
    },
  },
  {
    id: 'bio_human_body_systems',
    track: 'tahsili',
    subject: 'biology',
    titleAr: 'أجهزة جسم الإنسان والاتزان الداخلي',
    summaryAr: 'راقب النتاج القلبي من خلال معدل النبض وحجم الضربة القلبية.',
    trapNoteAr: 'الاتزان الداخلي يعتمد غالباً على التغذية الراجعة السلبية لإرجاع الجسم لوضعه الطبيعي.',
    prediction: {
      promptAr: 'أي آلية تنظيمية تُعد الأكثر شيوعاً للحفاظ على الاتزان الداخلي في جسم الإنسان؟',
      choices: ['التغذية الراجعة الإيجابية', 'التوقف التام للإفراز', 'التغذية الراجعة السلبية'],
      correctIndex: 2,
      revealAr: 'التغذية الراجعة السلبية تعكس التغيّر لإعادة درجة الحرارة وسكر الدم للمعدل الطبيعي.',
      actionLabelAr: 'قس النتاج',
    },
    aliases: ['bio_human_body_systems', 'أجهزة جسم الإنسان', 'الاتزان الداخلي'],
    controls: [
      { kind: 'slider', id: 'hr', labelAr: 'معدل النبض (نبضة/د)', min: 60, max: 120, step: 10, defaultValue: 70 },
      { kind: 'slider', id: 'sv', labelAr: 'حجم الضربة (mL)', min: 50, max: 100, step: 10, defaultValue: 70 },
    ],
    compute(values) {
      const hr = num(values, 'hr', 70);
      const sv = num(values, 'sv', 70);
      const coL = Number(((hr * sv) / 1000).toFixed(2));
      return {
        formulaLtr: `CO = HR × SV / 1000`,
        resultLabelAr: 'النتاج القلبي (L/min)',
        resultValueLtr: `${fmt(coL)} L/min`,
        insightAr: 'يزداد النتاج القلبي أثناء التمرين لزيادة إيصال الأكسجين إلى العضلات.',
        visual: { kind: 'physics-bar-meter', labelLtr: 'Cardiac Output', value: coL, max: 14, unit: 'L/min' },
        checkQuestion: makeBioCheck(`إذا كان HR = ${hr} وSV = ${sv} mL، ما النتاج القلبي بـ L/min؟`, coL, 'L/min', [Number((coL * 2).toFixed(2)), Number(((hr + sv) / 100).toFixed(2)), Number((coL + 1.5).toFixed(2))], `(${hr} × ${sv}) ÷ 1000 = ${fmt(coL)} L/min.`),
      };
    },
  },
  {
    id: 'bio_evolution_selection',
    track: 'tahsili',
    subject: 'biology',
    titleAr: 'التكيف والانتخاب الطبيعي',
    summaryAr: 'راقب تغيّر تكرار الأليل المتكيف عبر الأجيال في بيئة ثابتة.',
    trapNoteAr: 'الانتخاب الطبيعي يفرز التكيفات الموجودة أصلاً ولا يصنع طفرات حسب الحاجة.',
    prediction: {
      promptAr: 'ما شرط بقاء الأفراد وتكاثرها بنسبة أعلى في الانتخاب الطبيعي؟',
      choices: ['امتلاك تكيفات تلائم البيئة', 'القوة الجسدية المطلقة فقط', 'عدم حدوث أي تنوع وراثي'],
      correctIndex: 0,
      revealAr: 'التنوع الوراثي والتكيفات الملائمة تمنح الأفراد فرصة أكبر للبقاء ونقل صفاتهم.',
      actionLabelAr: 'تتبّع الأجيال',
    },
    aliases: ['bio_evolution_selection', 'الانتخاب الطبيعي', 'التكيف'],
    controls: [
      { kind: 'slider', id: 'gen', labelAr: 'عدد الأجيال', min: 1, max: 10, step: 1, defaultValue: 5 },
    ],
    compute(values) {
      const gen = num(values, 'gen', 5);
      const pct = Math.min(95, 20 + gen * 7);
      return {
        formulaLtr: `p_adapted ≈ 20% + 7% × gen`,
        resultLabelAr: 'نسبة الأفراد المتكيفة',
        resultValueLtr: `${pct}%`,
        insightAr: 'التنوع الوراثي داخل الجماعة هو المادة الخام للانتخاب الطبيعي.',
        visual: { kind: 'physics-bar-meter', labelLtr: 'Adapted Share', value: pct, max: 100, unit: '%' },
        checkQuestion: makeBioCheck(`بعد ${gen} أجيال وفق النموذج (20 + 7×gen)، ما نسبة المتكيفين؟`, pct, '%', [20 + gen, Math.max(5, pct - 14), 50], `20 + 7×${gen} = ${pct}%.`),
      };
    },
  },
];

export const TAHSILI_BIOLOGY_LABS: readonly LabSkillDefinition[] = RAW_TAHSILI_BIOLOGY_LABS.map((lab) => {
  const specPred: LabPredictionPrompt | undefined = lab.prediction;
  if (!specPred) {
    throw new Error(`Missing prediction for biology lab '${lab.id}'`);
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
