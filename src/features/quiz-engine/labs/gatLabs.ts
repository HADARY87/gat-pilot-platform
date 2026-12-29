import type { LabCheckQuestion, LabControlValues, LabPredictionPrompt, LabSkillDefinition } from './types';
import { shuffleOptionsDeterministic } from './tahsiliPhysicsLabs';

function num(values: LabControlValues, key: string, fallback: number): number {
  const v = values[key];
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

function fmt(v: number): string {
  return Number.isInteger(v) ? String(v) : Number(v.toFixed(2)).toString();
}

function makeGatCheck(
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

const RAW_GAT_LABS: readonly LabSkillDefinition[] = [
  {
    id: 'gat_quant_percentages',
    track: 'gat',
    subject: 'gat-quant',
    titleAr: 'النسب المئوية والتناسب',
    summaryAr: 'غيّر السعر ونسبة الخصم لمشاهدة القيمة النهائية بعد التخفيض.',
    trapNoteAr: 'زيادة 20% ثم خفض 20% لا تعيد السعر لأصله بل تُنقصه 4%.',
    prediction: {
      promptAr: 'إذا ارتفع سعر سلعة بنسبة 20% ثم انخفض بنسبة 20%، فالسعر النهائي يكون:',
      choices: ['أقل من السعر الأصلي بـ 4%', 'مساوياً للسعر الأصلي', 'أعلى من السعر الأصلي بـ 4%'],
      correctIndex: 0,
      revealAr: 'الخفض الثاني يُحسب على السعر المرتفع (1.2 × 0.8 = 0.96)، أي نقص 4%.',
      actionLabelAr: 'اختبر النسبة',
    },
    aliases: ['gat_quant_percentages', 'النسب المئوية', 'التناسب'],
    controls: [
      { kind: 'slider', id: 'price', labelAr: 'السعر الأصلي', min: 100, max: 1000, step: 50, defaultValue: 200 },
      { kind: 'slider', id: 'pct', labelAr: 'نسبة الخصم %', min: 5, max: 50, step: 5, defaultValue: 20, unit: '%' },
    ],
    compute(values) {
      const price = num(values, 'price', 200);
      const pct = num(values, 'pct', 20);
      const finalPrice = Number((price * (1 - pct / 100)).toFixed(2));
      return {
        formulaLtr: `Final = ${price} × (1 - ${pct}%)`,
        resultLabelAr: 'السعر بعد الخصم',
        resultValueLtr: `${fmt(finalPrice)}`,
        insightAr: 'التعامل مع المكمل (1 − النسبة) يوفر خطوة الطرح في الاختبار.',
        visual: { kind: 'physics-bar-meter', labelLtr: 'Final Price', value: finalPrice, max: 1000, unit: '' },
        checkQuestion: makeGatCheck(`سلعة سعرها ${price} عليها خصم ${pct}%، كم سعرها النهائي؟`, finalPrice, '', [price - pct, price * (pct / 100), finalPrice + pct], `${price} × ${(1 - pct / 100).toFixed(2)} = ${fmt(finalPrice)}.`),
      };
    },
  },
  {
    id: 'gat_quant_speed_time',
    track: 'gat',
    subject: 'gat-quant',
    titleAr: 'السرعة والمسافة والزمن',
    summaryAr: 'غيّر السرعة والزمن لحساب المسافة المقطوعة بمثلث الحركة.',
    trapNoteAr: 'تأكد من توحيد الوحدات (km/h مع ساعات، أو m/s مع ثوانٍ).',
    prediction: {
      promptAr: 'إذا قطعت سيارة نفس المسافة بسرعة مضاعفة، فإن الزمن اللازم:',
      choices: ['يتضاعف مرتين', 'يقل إلى النصف', 'يبقى ثابتاً'],
      correctIndex: 1,
      revealAr: 'عند ثبوت المسافة يتناسب الزمن عكسياً مع السرعة (t = d / v).',
      actionLabelAr: 'جرّب السرعة',
    },
    aliases: ['gat_quant_speed_time', 'السرعة والمسافة والزمن', 'مسائل الحركة'],
    controls: [
      { kind: 'slider', id: 'v', labelAr: 'السرعة (km/h)', min: 40, max: 140, step: 20, defaultValue: 80, unit: ' km/h' },
      { kind: 'slider', id: 't', labelAr: 'الزمن (h)', min: 1, max: 6, step: 1, defaultValue: 3, unit: ' h' },
    ],
    compute(values) {
      const v = num(values, 'v', 80);
      const t = num(values, 't', 3);
      const d = v * t;
      return {
        formulaLtr: `d = v × t = ${v} × ${t}`,
        resultLabelAr: 'المسافة المقطوعة',
        resultValueLtr: `${d} km`,
        insightAr: 'السرعة المتوسطة تساوي المسافة الكلية مقسومة على الزمن الكلي.',
        visual: { kind: 'physics-bar-meter', labelLtr: 'Distance d', value: d, max: 900, unit: 'km' },
        checkQuestion: makeGatCheck(`سيارة تسير بسرعة ${v} km/h مدة ${t} h، ما المسافة؟`, d, 'km', [v + t, v / t, d + v], `d = ${v} × ${t} = ${d} km.`),
      };
    },
  },
  {
    id: 'gat_quant_geometry_areas',
    track: 'gat',
    subject: 'gat-quant',
    titleAr: 'المساحات والمحيطات الهندسية',
    summaryAr: 'غيّر طول القاعدة والارتفاع لحساب مساحة المثلث مقارنة بالمستطيل.',
    trapNoteAr: 'مساحة المثلث تساوي نصف حاصل ضرب القاعدة في الارتفاع وليس كاملها.',
    prediction: {
      promptAr: 'مثلث ومستطيل لهما نفس القاعدة ونفس الارتفاع، فنسبة مساحة المثلث للمستطيل:',
      choices: ['الربع', 'الضعف', 'النصف'],
      correctIndex: 2,
      revealAr: 'مساحة المثلث = ½ × القاعدة × الارتفاع، أي نصف مساحة المستطيل المشارك له.',
      actionLabelAr: 'احسب المساحة',
    },
    aliases: ['gat_quant_geometry_areas', 'المساحات والمحيطات', 'مساحة المثلث'],
    controls: [
      { kind: 'slider', id: 'b', labelAr: 'القاعدة', min: 4, max: 20, step: 2, defaultValue: 10 },
      { kind: 'slider', id: 'h', labelAr: 'الارتفاع', min: 4, max: 16, step: 2, defaultValue: 8 },
    ],
    compute(values) {
      const b = num(values, 'b', 10);
      const h = num(values, 'h', 8);
      const area = (b * h) / 2;
      return {
        formulaLtr: `A = (1/2) × b × h`,
        resultLabelAr: 'مساحة المثلث',
        resultValueLtr: `${area}`,
        insightAr: 'قسمة أحد البعدين الزوجيين على 2 أولاً تسرّع الحساب الذهني.',
        visual: { kind: 'physics-bar-meter', labelLtr: 'Triangle Area', value: area, max: 180, unit: '' },
        checkQuestion: makeGatCheck(`مثلث قاعدته ${b} وارتفاعه ${h}، ما مساحته؟`, area, '', [b * h, b + h, area + b], `½ × ${b} × ${h} = ${area}.`),
      };
    },
  },
  {
    id: 'gat_quant_probability',
    track: 'gat',
    subject: 'gat-quant',
    titleAr: 'الاحتمالات ومبدأ العد',
    summaryAr: 'غيّر عدد الكرات المطلوبة من الإجمالي لحساب الاحتمال المئوي.',
    trapNoteAr: 'الاحتمال دائماً بين 0 و1 (أو 0% إلى 100%).',
    prediction: {
      promptAr: 'صندوق فيه 3 كرات حمراء و7 زرقاء، ما احتمال سحب كرة حمراء؟',
      choices: ['30%', '43%', '70%'],
      correctIndex: 0,
      revealAr: 'إجمالي الكرات = 10، لذا الاحتمال = 3 ÷ 10 = 30%.',
      actionLabelAr: 'اسحب كرة',
    },
    aliases: ['gat_quant_probability', 'الاحتمالات', 'مبدأ العد'],
    controls: [
      { kind: 'slider', id: 'fav', labelAr: 'عدد الحالات المطلوبة', min: 1, max: 8, step: 1, defaultValue: 3 },
      { kind: 'slider', id: 'tot', labelAr: 'الإجمالي الكلي', min: 10, max: 20, step: 2, defaultValue: 10 },
    ],
    compute(values) {
      const fav = num(values, 'fav', 3);
      const tot = num(values, 'tot', 10);
      const pct = Number(((fav / tot) * 100).toFixed(1));
      return {
        formulaLtr: `P = (${fav} / ${tot}) × 100%`,
        resultLabelAr: 'الاحتمال المئوي',
        resultValueLtr: `${fmt(pct)}%`,
        insightAr: 'احتمال عدم وقوع الحدث يساوي 100% ناقص احتمال وقوعه.',
        visual: { kind: 'physics-bar-meter', labelLtr: 'Probability %', value: pct, max: 100, unit: '%' },
        checkQuestion: makeGatCheck(`سحب عشوائي من ${tot} عناصر منها ${fav} مطلوبة، ما الاحتمال (%)؟`, pct, '%', [100 - pct, fav * 10, Number((pct / 2).toFixed(1))], `(${fav}/${tot}) × 100 = ${fmt(pct)}%.`),
      };
    },
  },
  {
    id: 'gat_quant_sequences',
    track: 'gat',
    subject: 'gat-quant',
    titleAr: 'المتتابعات والأنماط العددية',
    summaryAr: 'عدّل الحد الأول والأساس لحساب الحد النوني في المتتابعة الحسابية.',
    trapNoteAr: 'في الحد النوني نضرب الأساس في (n − 1) وليس في n.',
    prediction: {
      promptAr: 'في متتابعة حسابية حدها الأول 5 وأساسها 3، ما الحد الخامس؟',
      choices: ['20', '17', '15'],
      correctIndex: 1,
      revealAr: 'a₅ = 5 + (5 − 1) × 3 = 5 + 12 = 17.',
      actionLabelAr: 'أوجد الحد',
    },
    aliases: ['gat_quant_sequences', 'المتتابعات', 'الأنماط العددية'],
    controls: [
      { kind: 'slider', id: 'a1', labelAr: 'الحد الأول a₁', min: 1, max: 10, step: 1, defaultValue: 5 },
      { kind: 'slider', id: 'd', labelAr: 'الأساس d', min: 2, max: 6, step: 1, defaultValue: 3 },
      { kind: 'slider', id: 'n', labelAr: 'رتبة الحد n', min: 3, max: 10, step: 1, defaultValue: 5 },
    ],
    compute(values) {
      const a1 = num(values, 'a1', 5);
      const d = num(values, 'd', 3);
      const n = num(values, 'n', 5);
      const an = a1 + (n - 1) * d;
      return {
        formulaLtr: `a_n = a₁ + (n − 1)d`,
        resultLabelAr: `الحد رقم ${n}`,
        resultValueLtr: `${an}`,
        insightAr: 'اكتشف فرق الحدين المتتاليين أولاً لتحديد ما إذا كان النمط حسابياً أو هندسياً.',
        visual: { kind: 'physics-bar-meter', labelLtr: 'Term a_n', value: an, max: 70, unit: '' },
        checkQuestion: makeGatCheck(`متتابعة حسابية a₁ = ${a1} وd = ${d}، ما قيمة الحد ${n}؟`, an, '', [a1 + n * d, a1 + d, an - d], `${a1} + (${n}-1)×${d} = ${an}.`),
      };
    },
  },
  {
    id: 'gat_quant_averages',
    track: 'gat',
    subject: 'gat-quant',
    titleAr: 'المتوسط الحسابي والمجموع',
    summaryAr: 'غيّر المتوسط وعدد القيم لحساب المجموع الكلي فوراً.',
    trapNoteAr: 'في مسائل المتوسط، ابدأ دائماً بتحويل المتوسط إلى مجموع = المتوسط × العدد.',
    prediction: {
      promptAr: 'إذا كان متوسط 4 أعداد يساوي 15، فما مجموع هذه الأعداد؟',
      choices: ['19', '30', '60'],
      correctIndex: 2,
      revealAr: 'المجموع = المتوسط × العدد = 15 × 4 = 60.',
      actionLabelAr: 'احسب المجموع',
    },
    aliases: ['gat_quant_averages', 'المتوسط الحسابي', 'الوسط الحسابي'],
    controls: [
      { kind: 'slider', id: 'avg', labelAr: 'المتوسط الحسابي', min: 10, max: 50, step: 5, defaultValue: 20 },
      { kind: 'slider', id: 'cnt', labelAr: 'عدد القيم', min: 2, max: 8, step: 1, defaultValue: 4 },
    ],
    compute(values) {
      const avg = num(values, 'avg', 20);
      const cnt = num(values, 'cnt', 4);
      const sum = avg * cnt;
      return {
        formulaLtr: `Sum = Avg × Count`,
        resultLabelAr: 'المجموع الكلي',
        resultValueLtr: `${sum}`,
        insightAr: 'لإيجاد قيمة مفقودة: اطرح مجموع القيم المعروفة من المجموع الكلي.',
        visual: { kind: 'physics-bar-meter', labelLtr: 'Total Sum', value: sum, max: 400, unit: '' },
        checkQuestion: makeGatCheck(`متوسط ${cnt} أعداد يساوي ${avg}، ما مجموعها؟`, sum, '', [avg + cnt, sum - avg, sum + avg], `${avg} × ${cnt} = ${sum}.`),
      };
    },
  },
  {
    id: 'gat_verbal_analogy',
    track: 'gat',
    subject: 'gat-verbal',
    titleAr: 'التناظر اللفظي والعلاقات',
    summaryAr: 'حدّد اتجاه العلاقة (جزء إلى كل، مكان، أداة) قبل قراءة الخيارات.',
    trapNoteAr: 'احذر من فخ العلاقة المعكوسة (كل:جزء بدل جزء:كل).',
    prediction: {
      promptAr: 'ما نوع العلاقة في الزوج (ورقة : كتاب)؟',
      choices: ['جزء إلى كل', 'كل إلى جزء', 'تضاد'],
      correctIndex: 0,
      revealAr: 'الورقة جزء من الكتاب، لذا يجب اختيار خيار يبدأ بالجزء ثم الكل بنفس الترتيب.',
      actionLabelAr: 'حلّل العلاقة',
    },
    aliases: ['gat_verbal_analogy', 'التناظر اللفظي'],
    controls: [
      { kind: 'slider', id: 'step', labelAr: 'خطوة التحليل', min: 1, max: 3, step: 1, defaultValue: 2 },
    ],
    compute(values) {
      const step = num(values, 'step', 2);
      const labels: Record<number, string> = {
        1: '1. حدد نوع العلاقة',
        2: '2. تحقق من اتجاه العلاقة',
        3: '3. استبعد المشتت المعكوس',
      };
      return {
        formulaLtr: `Part → Whole`,
        resultLabelAr: 'الخطوة الحالية',
        resultValueLtr: labels[step] ?? labels[2],
        insightAr: 'نسبة 60% من أخطاء التناظر سببها عكس الاتجاه لا الجهل بالمعنى.',
        visual: { kind: 'physics-bar-meter', labelLtr: 'Strategy Step', value: step, max: 3, unit: '' },
        checkQuestion: makeGatCheck('إذا كان هناك 3 خطوات للتحليل وأتممت ' + step + ' خطوة، كم خطوة متبقية؟', 3 - step, '', [step, 3, 4], `3 − ${step} = ${3 - step}.`),
      };
    },
  },
  {
    id: 'gat_verbal_completion',
    track: 'gat',
    subject: 'gat-verbal',
    titleAr: 'إكمال الجمل والمنطق السياقي',
    summaryAr: 'استخدم الكلمات المفتاحية (لكن، رغم، لذلك) لتحديد إشارة الفراغ.',
    trapNoteAr: 'أدوات الاستدراك مثل (لكن) تقلب اتجاه المعنى من إيجابي إلى سلبي أو العكس.',
    prediction: {
      promptAr: 'في جملة: «بذل جهداً كبيراً لكنه ...»، إشارة الفراغ تكون:',
      choices: ['إيجابية دائماً', 'سلبية أو معاكسة لما قبلها', 'لا تتأثر بكلمة لكن'],
      correctIndex: 1,
      revealAr: 'أداة الاستدراك (لكن) تدل على التباين بين الشطرين.',
      actionLabelAr: 'اختبر السياق',
    },
    aliases: ['gat_verbal_completion', 'إكمال الجمل', 'المنطق السياقي'],
    controls: [
      { kind: 'slider', id: 'clues', labelAr: 'عدد الأدلة السياقية', min: 1, max: 4, step: 1, defaultValue: 2 },
    ],
    compute(values) {
      const clues = num(values, 'clues', 2);
      const confidence = Math.min(100, clues * 25);
      return {
        formulaLtr: `Clues → Polarity (+/-)`,
        resultLabelAr: 'دقة تحديد الإشارة',
        resultValueLtr: `${confidence}%`,
        insightAr: 'جرّب الكلمة الثانية في الجمل ذات الفراغين أولاً لتسريع الاستبعاد.',
        visual: { kind: 'physics-bar-meter', labelLtr: 'Context Match', value: confidence, max: 100, unit: '%' },
        checkQuestion: makeGatCheck(`مع ${clues} أدلة سياقية (25% لكل دليل)، ما دقة التوقع؟`, confidence, '%', [100 - confidence, clues * 10, 50], `${clues} × 25% = ${confidence}%.`),
      };
    },
  },
];

export const GAT_EXTRA_QUANT_SPECS = [
  ['gat_quant_ratios', 'النسبة والتناسب الطردي', ['النسبة', 'التناسب الطردي'], 'إذا زادت الكمية الأولى مع ثبوت النسبة، فإن الثانية:', ['تزيد بنفس النسبة', 'تقل بنفس النسبة', 'تبقى ثابتة'], 0, 'النسبة الثابتة تعني ضرب الطرفين والوسطين بنفس المعامل.', 'القيمة', 'وحدة', 2, 20, 2, 8],
  ['gat_quant_inverse_prop', 'التناسب العكسي والعمال', ['التناسب العكسي', 'العمال والزمن'], 'إذا تضاعف عدد العمال لإنجاز نفس العمل، فإن الزمن:', ['يقل إلى النصف', 'يتضاعف', 'يبقى ثابتاً'], 0, 'حاصل ضرب العمال × الزمن ثابت لنفس العمل.', 'عدد العمال', 'عامل', 2, 12, 2, 4],
  ['gat_quant_profit_loss', 'الربح والخسارة والتخفيض', ['الربح والخسارة', 'التخفيض'], 'إذا بيع منتج بسعر أعلى من تكلفته، فإن النسبة تُحسب على:', ['سعر التكلفة الأصلي', 'سعر البيع', 'الفرق فقط'], 0, 'نسبة الربح أو الخسارة تُنسب دائماً إلى رأس المال الأصلي.', 'رأس المال', 'ريال', 100, 1000, 100, 400],
  ['gat_quant_fractions', 'الكسور والعمليات عليها', ['الكسور', 'توحيد المقامات'], 'لجمع كسرين مختلفَي المقام، نبدأ بـ:', ['توحيد المقامات', 'جمع البسط والمقام مباشرة', 'ضرب الكسرين'], 0, 'المقام المشترك يضمن جمع أجزاء متساوية الحجم.', 'البسط', 'جزء', 1, 10, 1, 3],
  ['gat_quant_decimals', 'الأعداد العشرية والتقريب', ['الأعداد العشرية', 'التقريب'], 'عند ضرب عدد عشري في 10، تتحرك الفاصلة:', ['خانة واحدة لليمين', 'خانة واحدة لليسار', 'لا تتحرك'], 0, 'الضرب في قوى العشرة يكبر القيمة بتحريك الفاصلة يميناً.', 'العدد العشري', '', 1, 9, 1, 4],
  ['gat_quant_exponents', 'الأسس والجذور', ['الأسس', 'الجذور'], 'عند ضرب قوتين لهما نفس الأساس، فإننا:', ['نجمع الأسس', 'نضرب الأسس', 'نطرح الأسس'], 0, 'في الضرب نجمع الأسس، وفي القسمة نطرحها.', 'الأس', '', 1, 6, 1, 3],
  ['gat_quant_roots', 'تبسيط الجذور التربيعية', ['تبسيط الجذور', 'الجذر التربيعي'], 'الجذر التربيعي للمقدار (أ × أ) الموجب يساوي:', ['أ', '2أ', 'أ²'], 0, 'الجذر التربيعي عملية عكسية للتربيع للأعداد غير السالبة.', 'المربع', '', 1, 12, 1, 5],
  ['gat_quant_linear_eq', 'المعادلات الخطية', ['المعادلات الخطية', 'معادلة من الدرجة الأولى'], 'لحل س + 5 = 12، ننفذ العملية التالية على الطرفين:', ['طرح 5 من الطرفين', 'إضافة 5 للطرفين', 'القسمة على 5'], 0, 'عزل المتغير يكون بتطبيق العملية العكسية على الطرفين.', 'قيمة س', '', 1, 15, 1, 7],
  ['gat_quant_inequalities', 'المتباينات والمقارنة', ['المتباينات', 'المقارنة'], 'عند ضرب طرفي متباينة في عدد سالب، فإن الإشارة:', ['تنعكس', 'تبقى كما هي', 'تتحول لمساواة'], 0, 'الضرب أو القسمة على سالب يعكس ترتيب الأعداد على الخط.', 'قيمة الحد', '', 1, 12, 1, 6],
  ['gat_quant_age_problems', 'مسائل الأعمار', ['مسائل الأعمار', 'الأعمار'], 'الفرق بين عمري شخصين مع مرور السنوات:', ['يبقى ثابتاً', 'يزيد', 'يقل'], 0, 'الفرق بين عمرَي شخصين ثابت لا يتغير مهما مرت السنوات.', 'فرق العمر', 'سنة', 2, 20, 2, 6],
  ['gat_quant_work_rate', 'معدل الإنجاز والعمل المشترك', ['معدل الإنجاز', 'العمل المشترك'], 'إذا أنهى عامل عملاً في س ساعات، فإن ما ينجزه في ساعة هو:', ['1 ÷ س', 'س', 'س ÷ 2'], 0, 'معدل الإنجاز في الساعة مقلوب الزمن الكلي.', 'ساعات العمل', 'ساعة', 2, 10, 1, 4],
  ['gat_quant_meeting_motion', 'الالتقاء واللحاق', ['الالتقاء', 'اللحاق'], 'عند حركة سيارتين باتجاهين متعاكسين، فإن السرعة النسبية:', ['مجموع السرعتين', 'الفرق بين السرعتين', 'متوسطهما'], 0, 'التقابل يجمع السرعتين بينما اللحاق يطرحهما.', 'مجموع السرعة', 'كم/س', 60, 200, 20, 120],
  ['gat_quant_divisibility', 'قابلية القسمة والباقي', ['قابلية القسمة', 'باقي القسمة'], 'يكون العدد قابلاً للقسمة على 3 إذا كان:', ['مجموع أرقامه يقبل القسمة على 3', 'آحاده زوجي', 'آحاده 0 أو 5'], 0, 'اختبار قابلية القسمة يختصر وقت العمليات في الاختبار.', 'العدد', '', 3, 30, 3, 12],
  ['gat_quant_gcd_lcm', 'القاسم المشترك والمضاعف', ['القاسم المشترك', 'المضاعف المشترك'], 'أصغر عدد يقبل القسمة على عددين معاً هو:', ['المضاعف المشترك الأصغر', 'القاسم المشترك الأكبر', 'مجموعهما'], 0, 'تُستخدم مسائل المضاعف لتحديد موعد الالتقاء الدوري.', 'الفاصل الزمني', 'دقيقة', 2, 12, 2, 6],
  ['gat_quant_triangle_angles', 'زوايا المثلث', ['زوايا المثلث', 'المثلث'], 'مجموع الزوايا الداخلية لأي مثلث يساوي:', ['180°', '90°', '360°'], 0, 'الزاوية الخارجية للمثلث تساوي مجموع الداخليتين البعيدتين.', 'قياس الزاوية', '°', 20, 120, 10, 60],
  ['gat_quant_quadrilaterals', 'المربع والمستطيل والمحيط', ['المربع والمستطيل', 'المحيط'], 'محيط مستطيل طوله ط وعرضه ع يساوي:', ['2 × (ط + ع)', 'ط × ع', 'ط + ع'], 0, 'المحيط مجموع الأطوال الخارجية بينما المساحة حاصل الضرب.', 'الطول', 'سم', 4, 20, 2, 10],
  ['gat_quant_circle_area', 'الدائرة والمحيط والمساحة', ['الدائرة', 'محيط الدائرة'], 'إذا تضاعف نصف قطر الدائرة مرتين، فإن مساحتها:', ['تتضاعف 4 مرات', 'تتضاعف مرتين', 'تبقى ثابتة'], 0, 'المساحة تعتمد على مربع نصف القطر.', 'نصف القطر', 'سم', 2, 10, 1, 5],
  ['gat_quant_shaded_area', 'المساحات المظللة', ['المساحة المظللة', 'الأشكال المركبة'], 'لحساب مساحة جزء مظلل داخل شكل أكبر، غالباً:', ['نطرح الشكل الداخلي من الخارجي', 'نجمع الشكلين', 'نقسم المساحتين'], 0, 'تفكيك الشكل المركب يبسّط الحساب إلى خطوتين.', 'طول الضلع', 'سم', 4, 16, 2, 8],
  ['gat_quant_parallel_lines', 'المستقيمات المتوازية والقاطع', ['المستقيمات المتوازية', 'الزوايا المتبادلة'], 'الزاويتان المتناظرتان عند توازي مستقيمين تكونان:', ['متساويتين', 'متتامتين', 'متكاملتين دائماً'], 0, 'التوازي ينتج زوايا متساوية بالتناظر والتبادل.', 'قياس الزاوية', '°', 30, 150, 15, 75],
  ['gat_quant_solid_volume', 'الحجوم والأبعاد الثلاثية', ['الحجوم', 'المكعب'], 'حجم متوازي المستطيلات يساوي:', ['الطول × العرض × الارتفاع', 'مجموع الأبعاد', '2 × (الطول + العرض)'], 0, 'الحجم يقاس بوحدات مكعبة.', 'طول الحرف', 'سم', 2, 8, 1, 4],
  ['gat_quant_counting_perms', 'مبدأ العد والتباديل', ['مبدأ العد', 'التباديل'], 'إذا كان الترتيب مهماً عند اختيار عناصر، نستخدم:', ['التباديل', 'التوافيق', 'المتوسط'], 0, 'الترتيب المهم يعني تباديل، وعدم أهميته يعني توافيق.', 'عدد العناصر', 'عنصر', 2, 6, 1, 4],
  ['gat_quant_tables_charts', 'قراءة الجداول والرسوم البيانية', ['الجداول', 'الرسوم البيانية'], 'عند مقارنة نمو قيمتين من رسم بياني، ننظر أولاً إلى:', ['وحدة القياس والمحورين', 'الألوان فقط', 'عنوان الرسم فقط'], 0, 'قراءة تدريج المحاور تمنع أخطاء التقدير البصري.', 'قيمة العمود', '', 10, 100, 10, 50],
  ['gat_quant_data_sufficiency', 'مقارنة الكميات', ['مقارنة الكميات', 'كفاية المعطيات'], 'إذا تغيّرت نتيجة المقارنة باختلاف قيم مسموحة للمتغير، نختار:', ['المعطيات غير كافية', 'الكمية الأولى أكبر', 'الكميتان متساويتان'], 0, 'تجربة قيم مختلفة (موجبة، سالبة، صفر) تكشف كفاية المعطيات.', 'المعطى', '', 1, 10, 1, 5],
] as const;

export const GAT_EXTRA_VERBAL_SPECS = [
  ['gat_verbal_contextual_error', 'الخطأ السياقي', ['الخطأ السياقي'], 'لتحديد الكلمة الخاطئة سياقياً في جملة، نعتمد على:', ['معنى الجملة الكلي', 'أطول كلمة فقط', 'أول كلمة في الجملة'], 0, 'الكلمة الصحيحة لغوياً قد تفسد المعنى العام للجملة.', 'مؤشر السياق', '', 1, 4, 1, 2],
  ['gat_verbal_reading_main', 'استيعاب المقروء: الفكرة الرئيسة', ['استيعاب المقروء', 'الفكرة الرئيسة'], 'الفكرة الرئيسة للنص هي العبارة التي:', ['تشمل معظم فقرات النص', 'تركز على مثال واحد فقط', 'تذكر تاريخاً عابراً'], 0, 'تجنب الخيارات الضيقة جداً أو الواسعة خارج النص.', 'عدد الفقرات', 'فقرة', 1, 5, 1, 3],
  ['gat_verbal_reading_detail', 'استيعاب المقروء: التفاصيل', ['استخراج التفاصيل', 'تفاصيل النص'], 'للإجابة عن سؤال تفصيلي بدقة، يجب:', ['الرجوع لموضع العبارة في النص', 'الاعتماد على الذاكرة فقط', 'اختيار أطول خيار'], 0, 'الإجابة الصحيحة تستند مباشرة إلى دليل صريح في الفقرة.', 'الدليل النصي', '', 1, 4, 1, 2],
  ['gat_verbal_reading_inference', 'الاستنتاج في المقروء', ['الاستنتاج', 'الاستنباط'], 'الاستنتاج الصحيح يكون:', ['مدعوماً بقرائن النص دون مبالغة', 'متناقضاً مع النص', 'مبنياً على كلمات التعميم'], 0, 'احذر الكلمات المطلقة مثل دائماً وجميعاً وأبداً.', 'درجة التطابق', '%', 25, 100, 25, 75],
  ['gat_verbal_reading_pronoun', 'عودة الضمير', ['عودة الضمير', 'الضمائر'], 'لتحديد ما يعود عليه الضمير في النص، نختبر:', ['تطابق العدد والجنس والمعنى', 'أقرب اسم عشوائياً', 'عنوان النص فقط'], 0, 'استبدل الضمير بالاسم المرشح للتأكد من سلامة المعنى.', 'نقطة الفحص', '', 1, 3, 1, 2],
  ['gat_verbal_reading_title', 'العنوان الأنسب للنص', ['العنوان الأنسب', 'اختيار العنوان'], 'أفضل عنوان لنص علمي أو تاريخي هو:', ['الجامع الشامل والمختصر', 'اسم شخصية ذُكرت مرة', 'تفصيل في الهامش'], 0, 'العنوان الصحيح يعكس محور النص كله.', 'الشمولية', '%', 25, 100, 25, 75],
  ['gat_verbal_odd_word', 'المفردة الشاذة', ['المفردة الشاذة', 'الكلمة المخالفة'], 'لاستخراج المفردة الشاذة نبحث عن:', ['صفة جامعة بين ثلاث كلمات', 'أقصر كلمة في الخيارات', 'الكلمة الأندر'], 0, 'تحديد الرابط بين ثلاث كلمات يعزل الرابعة فوراً.', 'عدد الروابط', '', 1, 3, 1, 3],
  ['gat_verbal_relation_cause', 'علاقة السبب والنتيجة', ['السبب والنتيجة'], 'في التناظر (اجتهاد : نجاح)، ترتيب العلاقة هو:', ['سبب ثم نتيجة', 'نتيجة ثم سبب', 'تضاد'], 0, 'تأكد من عدم تبديل السبب والنتيجة بين الخيارات.', 'اتجاه العلاقة', '', 1, 3, 1, 2],
  ['gat_verbal_relation_place', 'علاقة المكانية والزمانية', ['العلاقة المكانية', 'العلاقة الزمانية'], 'في الزوج (طبيب : مستشفى)، نوع العلاقة:', ['مهنة ومكانها', 'جزء إلى كل', 'ترادف'], 0, 'ربط المهنة بمكان عملها يميزها عن أداة المهنة.', 'دقة الربط', '%', 25, 100, 25, 75],
  ['gat_verbal_relation_tool', 'علاقة الأداة والوظيفة', ['الأداة والوظيفة'], 'في الزوج (مقص : قماش)، العلاقة هي:', ['أداة ومستخدمها أو محل عملها', 'تضاد', 'فئة واحدة'], 0, 'صُغ جملة قصيرة تربط الكلمتين بنفس الترتيب.', 'مطابقة الجملة', '', 1, 4, 1, 3],
  ['gat_verbal_relation_syn_ant', 'الترادف والتضاد', ['الترادف', 'التضاد'], 'الزوج (شجاع : مقدام) يمثل علاقة:', ['ترادف', 'تضاد', 'سبب ونتيجة'], 0, 'انتبه لتدرج المعنى والفرق بين الترادف التام والتقارب.', 'درجة التقارب', '%', 25, 100, 25, 75],
  ['gat_verbal_relation_grad', 'علاقة التدرج والمرحلة', ['التدرج', 'المرحلة'], 'الزوج (رضيع : شاب) يعبر عن علاقة:', ['تدرج زمني', 'مكانية', 'تضاد'], 0, 'التدرج يسير من الأصغر أو الأضعف إلى الأكبر أو الأقوى.', 'ترتيب المرحلة', '', 1, 4, 1, 2],
  ['gat_verbal_vocab_context', 'معاني المفردات من السياق', ['معاني المفردات', 'المفردات'], 'عند غموض معنى كلمة داخل النص، نستدل بها من:', ['الجملة التي وردت فيها', 'حروفها الأولى فقط', 'تخمين عشوائي'], 0, 'استبدل الكلمة بالمعنى المقترح داخل الجملة للتأكد.', 'قرائن السياق', '', 1, 4, 1, 3],
] as const;

function buildExtraGatLabs(
  specs: readonly (readonly [string, string, readonly string[], string, readonly [string, string, string], 0 | 1 | 2, string, string, string, number, number, number, number])[],
  subject: 'gat-quant' | 'gat-verbal'
): readonly LabSkillDefinition[] {
  return specs.map(([id, titleAr, aliases, promptAr, choices, correctIndex, revealAr, labelAr, unit, min, max, step, def]) => ({
    id,
    track: 'gat',
    subject,
    titleAr,
    summaryAr: `استكشف ${titleAr} بمخطط تفاعلي متحرك مع توقع ونقاط ملخصة وسؤال انتقال.`,
    trapNoteAr: revealAr,
    prediction: { promptAr, choices, correctIndex, revealAr, actionLabelAr: 'ابدأ الاستكشاف' },
    aliases: [id, ...aliases],
    controls: [{ kind: 'slider', id: 'v', labelAr: unit ? `${labelAr} (${unit})` : labelAr, min, max, step, defaultValue: def, unit: unit ? ` ${unit}` : '' }],
    compute(values) {
      const v = num(values, 'v', def);
      return {
        formulaLtr: `${titleAr}: ${v}${unit ? ` ${unit}` : ''}`,
        resultLabelAr: 'القيمة الحالية',
        resultValueLtr: `${v}${unit ? ` ${unit}` : ''}`,
        insightAr: `${revealAr} — ملخص: اربط القيمة الحالية بقاعدة «${titleAr}».`,
        visual: { kind: 'physics-bar-meter', labelLtr: titleAr, value: v, max, unit: unit ? ` ${unit}` : '' },
        checkQuestion: makeGatCheck(`في مهارة «${titleAr}»، إذا كانت القيمة ${v} وزادت بمقدار ${step}، فما الناتج الجديد؟`, v + step, unit, [v - step, v * 2, v], `${v} + ${step} = ${v + step}.`),
      };
    },
  }));
}

const ALL_RAW_GAT_LABS: readonly LabSkillDefinition[] = [
  ...RAW_GAT_LABS,
  ...buildExtraGatLabs(GAT_EXTRA_QUANT_SPECS, 'gat-quant'),
  ...buildExtraGatLabs(GAT_EXTRA_VERBAL_SPECS, 'gat-verbal'),
];

export const GAT_SKILL_LABS: readonly LabSkillDefinition[] = ALL_RAW_GAT_LABS.map((lab) => {
  const specPred: LabPredictionPrompt | undefined = lab.prediction;
  if (!specPred) {
    throw new Error(`Missing prediction for GAT lab '${lab.id}'`);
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
