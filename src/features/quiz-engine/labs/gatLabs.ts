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

export interface ExactVerbalLabSpec {
  id: string;
  titleAr: string;
  aliases: readonly string[];
  predictionPromptAr: string;
  predictionOptions: readonly [string, string, string];
  predictionCorrect: 0 | 1 | 2;
  sceneAr: string;
  sliderLabelAr: string;
  min: number;
  max: number;
  step: number;
  start: number;
  checkPromptAr: string;
  checkOptions: readonly [string, string, string];
  checkCorrect: 0 | 1 | 2;
  ruleAr: string;
  trapAr: string;
  summaryPointsAr: string;
  transferPromptAr: string;
  transferOptions: readonly [string, string, string];
  transferCorrect: 0 | 1 | 2;
}

export const GAT_EXACT_VERBAL_SPECS: readonly ExactVerbalLabSpec[] = [
  {
    id: 'gat_verbal_analogy',
    titleAr: 'التناظر اللفظي',
    aliases: ['gat_verbal_analogy', 'التناظر اللفظي'],
    predictionPromptAr: 'ما نوع العلاقة في (ورقة : كتاب)؟',
    predictionOptions: ['جزء إلى كل', 'ترادف', 'تضاد'],
    predictionCorrect: 0,
    sceneAr: 'جسر: ورقة ← كتاب، وبدائل تتبدل',
    sliderLabelAr: 'نوع العلاقة',
    min: 1, max: 3, step: 1, start: 1,
    checkPromptAr: 'العلاقة في (عجلة : سيارة)؟',
    checkOptions: ['جزء إلى كل', 'سبب ونتيجة', 'مكان'],
    checkCorrect: 0,
    ruleAr: 'حدد العلاقة في الزوج الأول ثم طبقها بنفس الترتيب',
    trapAr: 'عكس الترتيب يغير العلاقة',
    summaryPointsAr: 'العلاقة أولا؛ الترتيب مهم؛ اختبر البدائل',
    transferPromptAr: '(قلم : كتابة) علاقته؟',
    transferOptions: ['أداة ووظيفة', 'جزء وكل', 'تضاد'],
    transferCorrect: 0,
  },
  {
    id: 'gat_verbal_synonym',
    titleAr: 'الترادف',
    aliases: ['gat_verbal_synonym', 'الترادف'],
    predictionPromptAr: 'معنى (شحيح)؟',
    predictionOptions: ['بخيل', 'كريم', 'سريع'],
    predictionCorrect: 0,
    sceneAr: 'كلمة في جملة وبدائل',
    sliderLabelAr: 'درجة المعنى',
    min: 1, max: 3, step: 1, start: 1,
    checkPromptAr: 'معنى (واسع)؟',
    checkOptions: ['فسيح', 'ضيق', 'عال'],
    checkCorrect: 0,
    ruleAr: 'المعنى يحدد من السياق لا من الشكل',
    trapAr: 'كلمة قريبة شكلا بعيدة معنى',
    summaryPointsAr: 'اقرأ الجملة؛ استبدل؛ تحقق',
    transferPromptAr: 'معنى (حاذق)؟',
    transferOptions: ['ماهر', 'بطيء', 'ضعيف'],
    transferCorrect: 0,
  },
  {
    id: 'gat_verbal_antonym',
    titleAr: 'التضاد',
    aliases: ['gat_verbal_antonym', 'التضاد'],
    predictionPromptAr: 'ضد (سخي)؟',
    predictionOptions: ['بخيل', 'كريم', 'غني'],
    predictionCorrect: 0,
    sceneAr: 'ميزان كلمتين متقابلتين',
    sliderLabelAr: 'درجة التضاد',
    min: 1, max: 3, step: 1, start: 1,
    checkPromptAr: 'ضد (شجاع)؟',
    checkOptions: ['جبان', 'قوي', 'سريع'],
    checkCorrect: 0,
    ruleAr: 'الضد عكس المعنى تماما',
    trapAr: 'نفي الكلمة ليس ضدها دائما',
    summaryPointsAr: 'حدد المعنى؛ اعكسه؛ تحقق بالسياق',
    transferPromptAr: 'ضد (واسع)؟',
    transferOptions: ['ضيق', 'كبير', 'عميق'],
    transferCorrect: 0,
  },
  {
    id: 'gat_verbal_completion',
    titleAr: 'إكمال الجمل',
    aliases: ['gat_verbal_completion', 'إكمال الجمل'],
    predictionPromptAr: 'العلم ___ الجهل',
    predictionOptions: ['يبدد', 'يزيد', 'يخفي'],
    predictionCorrect: 0,
    sceneAr: 'جملة بفراغ وبدائل تملؤه',
    sliderLabelAr: 'قوة الربط',
    min: 1, max: 3, step: 1, start: 1,
    checkPromptAr: 'الصدق ___ صاحبه',
    checkOptions: ['ينجي', 'يهلك', 'يضعف'],
    checkCorrect: 0,
    ruleAr: 'الفراغ يملأ بما يكمل المعنى العام',
    trapAr: 'كلمة صحيحة لغويا خاطئة معنى',
    summaryPointsAr: 'اقرأ الكل؛ توقع المعنى؛ اختبر',
    transferPromptAr: 'الرياضة ___ الجسم',
    transferOptions: ['تقوي', 'تضعف', 'تنسي'],
    transferCorrect: 0,
  },
  {
    id: 'gat_verbal_contextual_error',
    titleAr: 'الخطأ السياقي',
    aliases: ['gat_verbal_contextual_error', 'الخطأ السياقي'],
    predictionPromptAr: 'الكلمة الشاذة: قرأ الطالب الدرس وشرب الكتاب',
    predictionOptions: ['شرب', 'قرأ', 'الدرس'],
    predictionCorrect: 0,
    sceneAr: 'جملة وكلمات قابلة للنقر',
    sliderLabelAr: 'عدد الكلمات',
    min: 3, max: 5, step: 1, start: 3,
    checkPromptAr: 'الشاذة: سافرنا بالسيارة إلى البحر وسبحنا في الرمل',
    checkOptions: ['الرمل', 'البحر', 'السيارة'],
    checkCorrect: 0,
    ruleAr: 'الشاذة تكسر معنى الجملة',
    trapAr: 'كلمة غريبة الشكل قد تكون صحيحة معنى',
    summaryPointsAr: 'اقرأ المعنى كاملا؛ حدد الكاسرة',
    transferPromptAr: 'الشاذة: أكلت التفاحة وشربت الخبز',
    transferOptions: ['شربت', 'أكلت', 'التفاحة'],
    transferCorrect: 0,
  },
  {
    id: 'gat_verbal_main_idea',
    titleAr: 'الفكرة الرئيسة',
    aliases: ['gat_verbal_main_idea', 'الفكرة الرئيسة'],
    predictionPromptAr: 'نص عن فوائد القراءة، فكرته؟',
    predictionOptions: ['فوائد القراءة', 'أنواع الكتب', 'تاريخ الطباعة'],
    predictionCorrect: 0,
    sceneAr: 'فقرة قصيرة وعناوين بديلة',
    sliderLabelAr: 'طول الفقرة',
    min: 1, max: 3, step: 1, start: 1,
    checkPromptAr: 'نص عن ترشيد الماء، فكرته؟',
    checkOptions: ['ترشيد الماء', 'أنواع الأنهار', 'المطر'],
    checkCorrect: 0,
    ruleAr: 'الفكرة تجمع الفقرة كلها',
    trapAr: 'مثال جزئي ليس فكرة رئيسة',
    summaryPointsAr: 'اسأل عمن يتحدث النص؛ ماذا يقول عنه',
    transferPromptAr: 'نص عن النوم الصحي فكرته؟',
    transferOptions: ['أهمية النوم', 'الأحلام', 'الليل'],
    transferCorrect: 0,
  },
  {
    id: 'gat_verbal_inference',
    titleAr: 'الاستنتاج',
    aliases: ['gat_verbal_inference', 'الاستنتاج'],
    predictionPromptAr: 'قال: حملت مظلتي، نستنتج؟',
    predictionOptions: ['الجو ممطر', 'الجو حار', 'سافرت'],
    predictionCorrect: 0,
    sceneAr: 'جملة ودليل مظلل',
    sliderLabelAr: 'قوة الدليل',
    min: 1, max: 3, step: 1, start: 1,
    checkPromptAr: 'قال: لبست معطفا ثقيلا، نستنتج؟',
    checkOptions: ['الجو بارد', 'الجو ممطر', 'تعبت'],
    checkCorrect: 0,
    ruleAr: 'الاستنتاج له دليل في النص',
    trapAr: 'معلومة من خارج النص ليست استنتاجا',
    summaryPointsAr: 'ابحث عن الدليل؛ اربطه بالنتيجة',
    transferPromptAr: 'قال: أطفأت المنبه ونمت، نستنتج؟',
    transferOptions: ['يوم إجازة', 'تأخرت', 'سافرت'],
    transferCorrect: 0,
  },
  {
    id: 'gat_verbal_detail',
    titleAr: 'التفاصيل',
    aliases: ['gat_verbal_detail', 'التفاصيل'],
    predictionPromptAr: 'نص: زار خالد الرياض يوم الاثنين، متى زار؟',
    predictionOptions: ['الاثنين', 'الأحد', 'الثلاثاء'],
    predictionCorrect: 0,
    sceneAr: 'نص وكلمة مفتاحية مظللة',
    sliderLabelAr: 'موضع التفصيل',
    min: 1, max: 3, step: 1, start: 1,
    checkPromptAr: 'نص: اشترت سارة ثلاثة كتب، كم كتابا؟',
    checkOptions: ['ثلاثة', 'اثنان', 'أربعة'],
    checkCorrect: 0,
    ruleAr: 'التفصيل يلتقط من النص حرفيا',
    trapAr: 'الذاكرة تخدع، النص يحسم',
    summaryPointsAr: 'حدد كلمة السؤال؛ ابحث عنها في النص',
    transferPromptAr: 'نص: سافر علي بالقطار، بم سافر؟',
    transferOptions: ['القطار', 'السيارة', 'الطائرة'],
    transferCorrect: 0,
  },
  {
    id: 'gat_verbal_word_meaning',
    titleAr: 'معنى الكلمة من السياق',
    aliases: ['gat_verbal_word_meaning', 'معنى الكلمة من السياق'],
    predictionPromptAr: '(أثنى المعلم على الطالب) معنى أثنى؟',
    predictionOptions: ['مدح', 'عاقب', 'نادى'],
    predictionCorrect: 0,
    sceneAr: 'جملة وكلمة مظللة',
    sliderLabelAr: 'وضوح السياق',
    min: 1, max: 3, step: 1, start: 1,
    checkPromptAr: '(انهمر المطر) معنى انهمر؟',
    checkOptions: ['نزل بغزارة', 'توقف', 'تجمد'],
    checkCorrect: 0,
    ruleAr: 'السياق حول الكلمة يفسرها',
    trapAr: 'المعنى الأول في ذهنك قد يخدع',
    summaryPointsAr: 'استبدل البديل في الجملة وتحقق',
    transferPromptAr: '(توارى القمر) معنى توارى؟',
    transferOptions: ['اختفى', 'ظهر', 'كبر'],
    transferCorrect: 0,
  },
  {
    id: 'gat_verbal_part_whole',
    titleAr: 'علاقة الجزء بالكل',
    aliases: ['gat_verbal_part_whole', 'علاقة الجزء بالكل'],
    predictionPromptAr: '(غصن : شجرة)؟',
    predictionOptions: ['جزء وكل', 'سبب ونتيجة', 'تضاد'],
    predictionCorrect: 0,
    sceneAr: 'رسم شجرة وغصن مظلل',
    sliderLabelAr: 'حجم الجزء',
    min: 1, max: 3, step: 1, start: 1,
    checkPromptAr: '(باب : بيت)؟',
    checkOptions: ['جزء وكل', 'أداة ووظيفة', 'مكان'],
    checkCorrect: 0,
    ruleAr: 'الجزء مكون من الكل',
    trapAr: 'ما يجاور الشيء ليس جزءا منه',
    summaryPointsAr: 'اسأل هل هو مكون منه',
    transferPromptAr: '(صفحة : مجلة)؟',
    transferOptions: ['جزء وكل', 'ترادف', 'سبب'],
    transferCorrect: 0,
  },
  {
    id: 'gat_verbal_cause_effect',
    titleAr: 'السبب والنتيجة',
    aliases: ['gat_verbal_cause_effect', 'السبب والنتيجة'],
    predictionPromptAr: '(مطر : فيضان)؟',
    predictionOptions: ['سبب ونتيجة', 'جزء وكل', 'تضاد'],
    predictionCorrect: 0,
    sceneAr: 'سلسلة سببية بسهم',
    sliderLabelAr: 'قوة السبب',
    min: 1, max: 3, step: 1, start: 1,
    checkPromptAr: '(دراسة : نجاح)؟',
    checkOptions: ['سبب ونتيجة', 'مكان', 'ترادف'],
    checkCorrect: 0,
    ruleAr: 'الأول يحدث الثاني',
    trapAr: 'التتابع وحده لا يعني سببية',
    summaryPointsAr: 'اسأل هل الأول أحدث الثاني',
    transferPromptAr: '(نار : دخان)؟',
    transferOptions: ['سبب ونتيجة', 'جزء وكل', 'أداة'],
    transferCorrect: 0,
  },
  {
    id: 'gat_verbal_function',
    titleAr: 'علاقة الوظيفة',
    aliases: ['gat_verbal_function', 'علاقة الوظيفة'],
    predictionPromptAr: '(سكين : قطع)؟',
    predictionOptions: ['أداة ووظيفة', 'جزء وكل', 'سبب'],
    predictionCorrect: 0,
    sceneAr: 'أداة وفعلها',
    sliderLabelAr: 'نوع الأداة',
    min: 1, max: 3, step: 1, start: 1,
    checkPromptAr: '(مفتاح : فتح)؟',
    checkOptions: ['أداة ووظيفة', 'مكان', 'تضاد'],
    checkCorrect: 0,
    ruleAr: 'الثاني عمل الأول',
    trapAr: 'مكان الأداة ليس وظيفتها',
    summaryPointsAr: 'اسأل ماذا تفعل الأداة',
    transferPromptAr: '(قلم : كتابة)؟',
    transferOptions: ['أداة ووظيفة', 'جزء وكل', 'ترادف'],
    transferCorrect: 0,
  },
  {
    id: 'gat_verbal_odd_word',
    titleAr: 'الكلمة الشاذة',
    aliases: ['gat_verbal_odd_word', 'الكلمة الشاذة'],
    predictionPromptAr: 'الشاذة: تفاح، موز، برتقال، خيار',
    predictionOptions: ['خيار', 'تفاح', 'موز'],
    predictionCorrect: 0,
    sceneAr: 'بطاقات كلمات ومجموعة',
    sliderLabelAr: 'عدد البطاقات',
    min: 4, max: 6, step: 1, start: 4,
    checkPromptAr: 'الشاذة: أسد، نمر، فهد، حصان',
    checkOptions: ['حصان', 'أسد', 'نمر'],
    checkCorrect: 0,
    ruleAr: 'الشاذة خارج فئة الباقي',
    trapAr: 'كلمة تعجبك ليست الشاذة بالضرورة',
    summaryPointsAr: 'حدد الفئة أولا ثم الشاذة',
    transferPromptAr: 'الشاذة: كرسي، طاولة، سرير، باب',
    transferOptions: ['باب', 'كرسي', 'طاولة'],
    transferCorrect: 0,
  },
  {
    id: 'gat_verbal_sentence_order',
    titleAr: 'ترتيب الجمل',
    aliases: ['gat_verbal_sentence_order', 'ترتيب الجمل'],
    predictionPromptAr: 'رتب: استيقظت، صليت، ذهبت للمدرسة',
    predictionOptions: ['استيقظت ثم صليت ثم ذهبت', 'ذهبت ثم استيقظت ثم صليت', 'صليت ثم ذهبت ثم استيقظت'],
    predictionCorrect: 0,
    sceneAr: 'بطاقات جمل قابلة للترتيب',
    sliderLabelAr: 'عدد الجمل',
    min: 3, max: 4, step: 1, start: 3,
    checkPromptAr: 'رتب: زرعنا، سقينا، حصدنا',
    checkOptions: ['زرعنا ثم سقينا ثم حصدنا', 'حصدنا ثم زرعنا ثم سقينا', 'سقينا ثم حصدنا ثم زرعنا'],
    checkCorrect: 0,
    ruleAr: 'الترتيب بمنطق الحدث والزمن',
    trapAr: 'جملة مهمة ليست أولى بالضرورة',
    summaryPointsAr: 'ابحث عن البداية؛ تتبع الزمن',
    transferPromptAr: 'رتب: قرأت، فهمت، أجبت',
    transferOptions: ['قرأت ثم فهمت ثم أجبت', 'أجبت ثم قرأت ثم فهمت', 'فهمت ثم أجبت ثم قرأت'],
    transferCorrect: 0,
  },
  {
    id: 'gat_verbal_title',
    titleAr: 'عنوان الفقرة',
    aliases: ['gat_verbal_title', 'عنوان الفقرة'],
    predictionPromptAr: 'فقرة عن حماية البيئة عنوانها؟',
    predictionOptions: ['حماية البيئة', 'أنواع الأشجار', 'الطقس'],
    predictionCorrect: 0,
    sceneAr: 'فقرة وعناوين بديلة',
    sliderLabelAr: 'طول العنوان',
    min: 1, max: 3, step: 1, start: 1,
    checkPromptAr: 'فقرة عن الصداقة عنوانها؟',
    checkOptions: ['قيمة الصداقة', 'المدرسة', 'السفر'],
    checkCorrect: 0,
    ruleAr: 'العنوان يلخص الفكرة كلها',
    trapAr: 'عنوان جزئي يضيق عن الفقرة',
    summaryPointsAr: 'الفكرة أولا ثم العنوان',
    transferPromptAr: 'فقرة عن الرياضة عنوانها؟',
    transferOptions: ['فوائد الرياضة', 'الملعب', 'الكرة'],
    transferCorrect: 0,
  },
];

function buildVerbalGatLabs(specs: readonly ExactVerbalLabSpec[]): readonly LabSkillDefinition[] {
  return specs.map((spec) => ({
    id: spec.id,
    track: 'gat',
    subject: 'gat-verbal',
    titleAr: spec.titleAr,
    summaryAr: spec.sceneAr,
    trapNoteAr: spec.trapAr,
    prediction: {
      promptAr: spec.predictionPromptAr,
      choices: spec.predictionOptions,
      correctIndex: spec.predictionCorrect,
      revealAr: spec.ruleAr,
      actionLabelAr: 'ابدأ',
    },
    aliases: spec.aliases,
    controls: [
      {
        kind: 'slider',
        id: 'v',
        labelAr: spec.sliderLabelAr,
        min: spec.min,
        max: spec.max,
        step: spec.step,
        defaultValue: spec.start,
      },
    ],
    compute(values) {
      const v = num(values, 'v', spec.start);
      const shuffledCheck = shuffleOptionsDeterministic<string>(
        spec.checkOptions,
        spec.checkCorrect,
        `${spec.id}:check:${v}`
      );
      return {
        formulaLtr: spec.ruleAr,
        resultLabelAr: 'المشهد',
        resultValueLtr: spec.sceneAr,
        insightAr: `${spec.summaryPointsAr} — ${spec.transferPromptAr} (${spec.transferOptions[spec.transferCorrect]})`,
        visual: { kind: 'physics-bar-meter', labelLtr: spec.titleAr, value: v, max: spec.max, unit: '' },
        checkQuestion: {
          promptAr: spec.checkPromptAr,
          options: shuffledCheck.options,
          correctIndex: shuffledCheck.correctIndex,
          feedbackAr: spec.ruleAr,
        },
      };
    },
  }));
}

function buildExtraGatLabs(
  specs: readonly (readonly [string, string, readonly string[], string, readonly [string, string, string], 0 | 1 | 2, string, string, string, number, number, number, number])[],
  subject: 'gat-quant'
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
  ...buildVerbalGatLabs(GAT_EXACT_VERBAL_SPECS),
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
