import type { LabCheckQuestion, LabControlValues, LabPredictionPrompt, LabSkillDefinition } from './types';
import { shuffleOptionsDeterministic } from './tahsiliPhysicsLabs';

function num(values: LabControlValues, key: string, fallback: number): number {
  const v = values[key];
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

function fmt(v: number): string {
  return Number.isInteger(v) ? String(v) : Number(v.toFixed(2)).toString();
}

function makeMathCheck(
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
  return { promptAr, options: shuffled.options, correctIndex: shuffled.correctIndex, feedbackAr };
}

function makeExtraMathLab(
  id: string,
  titleAr: string,
  summaryAr: string,
  trapNoteAr: string,
  promptAr: string,
  choices: readonly [string, string, string],
  correctIndex: 0 | 1 | 2,
  revealAr: string,
  actionLabelAr: string,
  labelAr: string,
  formulaLtr: string,
  unit: string,
  multiplier: number
): LabSkillDefinition {
  return {
    id,
    track: 'tahsili',
    subject: 'math',
    titleAr,
    summaryAr,
    trapNoteAr,
    prediction: { promptAr, choices, correctIndex, revealAr, actionLabelAr },
    aliases: [id, titleAr],
    controls: [{ kind: 'slider', id: 'x', labelAr, min: 1, max: 10, step: 1, defaultValue: 4 }],
    compute(values) {
      const x = num(values, 'x', 4);
      const out = x * multiplier;
      return {
        formulaLtr,
        resultLabelAr: 'الناتج المحسوب',
        resultValueLtr: `${fmt(out)}${unit ? ` ${unit}` : ''}`,
        insightAr: trapNoteAr,
        visual: { kind: 'physics-bar-meter', labelLtr: id, value: out, max: Math.max(10, 10 * multiplier), unit },
        checkQuestion: makeMathCheck(
          `عند x = ${x} في مختبر «${titleAr}» بمعامل ${multiplier}، ما الناتج؟`,
          out,
          unit,
          [x + multiplier, Math.max(1, out - multiplier), out + multiplier * 2],
          `${x} × ${multiplier} = ${fmt(out)}${unit ? ` ${unit}` : ''}.`
        ),
      };
    },
  };
}

const RAW_EXTRA_MATH_LABS: readonly LabSkillDefinition[] = [
  makeExtraMathLab('math_linear_programming', 'البرمجة الخطية ومنطقة الحل', 'أوجد القيمة العظمى لدالة الهدف عند رؤوس منطقة الحل.', 'تتحقق القيمة العظمى أو الصغرى دائماً عند أحد رؤوس منطقة الحل المحدودة.', 'أين تقع القيمة العظمى لدالة هدف خطية في منطقة حل محدودة؟', ['عند أحد الرؤوس', 'في وسط المنطقة', 'خارج منطقة الحل'], 0, 'النظرية الأساسية للبرمجة الخطية تؤكد أن القيم القصوى عند الرؤوس.', 'اختبر الرؤوس', 'قيمة المتغير x', 'f(x,y) = ax + by', '', 5),
  makeExtraMathLab('math_solids_volumes', 'المجسمات والحجوم والمساحات السطحية', 'احسب حجم الأسطوانة والمنشور والهرم.', 'حجم الهرم يساوي ثلث حجم المنشور المشترك معه في القاعدة والارتفاع.', 'ما نسبة حجم المخروط إلى الأسطوانة المشتركة معه في القاعدة والارتفاع؟', ['النصف', 'الثلث', 'الربع'], 1, 'V_cone = (1/3)πr²h بينما V_cylinder = πr²h.', 'احسب الحجم', 'الارتفاع h', 'V = (1/3)Bh', '', 3),
  makeExtraMathLab('math_polynomials', 'كثيرات الحدود ونظرية الباقي', 'طبّق نظرية الباقي لإيجاد باقي القسمة بالتعويض المباشر.', 'باقي قسمة f(x) على (x − a) هو f(a) وليس f(−a).', 'ما باقي قسمة f(x) على (x − 2)؟', ['f(-2)', 'f(0)', 'f(2)'], 2, 'نضع x − 2 = 0 فتكون x = 2، لذا الباقي f(2).', 'عوّض القيمة', 'المعامل a', 'R = f(a)', '', 4),
  makeExtraMathLab('math_trig_identities', 'المتطابقات المثلثية الأساسية', 'استكشف متطابقة فيثاغورس sin²θ + cos²θ = 1.', 'احذر من الخلط بين sin²θ + cos²θ = 1 و sin θ + cos θ.', 'ما قيمة sin²(35°) + cos²(35°)؟', ['1', '0', '2'], 0, 'المتطابقة الأساسية صحيحة لجميع الزوايا.', 'تحقق من المتطابقة', 'المعامل k', 'sin²θ + cos²θ = 1', '', 1),
  makeExtraMathLab('math_sine_cosine_laws', 'قانون الجيوب وقانون جيوب التمام', 'اختر القانون المناسب لحل المثلث غير القائم.', 'قانون جيوب التمام يُستخدم عند معرفة ضلعين والزاوية المحصورة أو ثلاثة أضلاع.', 'أي قانون يُستخدم لمعرفة الضلع الثالث عند علم ضلعين وزاوية محصورة؟', ['قانون الجيوب', 'قانون جيوب التمام', 'فيثاغورس فقط'], 1, 'c² = a² + b² − 2ab cos C.', 'حل المثلث', 'طول الضلع', 'c² = a²+b²−2ab cosC', '', 6),
  makeExtraMathLab('math_trig_equations', 'المعادلات المثلثية وحلولها', 'حدد جميع حلول المعادلة المثلثية ضمن الفترة [0, 360°].', 'انتبه لإشارة النسبة المثلثية لتحديد الأرباع الصحيحة للحل.', 'في أي أرباع يكون sin θ موجباً؟', ['الثاني والثالث', 'الثالث والرابع', 'الأول والثاني'], 2, 'الإحداثي y موجب في الربعين الأول والثاني.', 'حدّد الأرباع', 'عدد الدورات', 'sin θ > 0 → Q1, Q2', '', 2),
  makeExtraMathLab('math_polar_coordinates', 'الإحداثيات القطبية والتحويل للديكارتي', 'حوّل بين (r, θ) و (x, y) باستخدام cos و sin.', 'x = r cos θ و y = r sin θ دائماً.', 'إذا كانت r = 4 و θ = 0°، فما الإحداثي (x, y)؟', ['(4, 0)', '(0, 4)', '(4, 4)'], 0, 'cos 0° = 1 و sin 0° = 0 فتكون النقطة (4, 0).', 'حوّل النقطة', 'نصف القطر r', 'x=r cosθ, y=r sinθ', '', 4),
  makeExtraMathLab('math_induction_binomial', 'الاستقراء الرياضي ونظرية ذات الحدين', 'احسب عدد حدود مفكوك (a + b)ⁿ.', 'عدد حدود مفكوك ذات الحدين يساوي n + 1 دائماً.', 'كم عدد حدود مفكوك (x + y)⁵؟', ['5 حدود', '6 حدود', '10 حدود'], 1, 'عدد الحدود = الأس + 1 = 5 + 1 = 6.', 'فكّ المقدار', 'قيمة الأس n', 'Terms = n + 1', '', 1),
  makeExtraMathLab('math_derivative_extrema', 'تطبيقات المشتقة والقيم القصوى', 'اربط أصفار المشتقة الأولى بالنقاط الحرجة.', 'تتحقق القيم القصوى المحلية عند النقاط الحرجة (f′(x) = 0).', 'ماذا يعني أن المشتقة الأولى موجبة على فترة ما؟', ['الدالة متناقصة', 'الدالة ثابتة', 'الدالة متزايدة'], 2, 'f′(x) > 0 تعني تزايد الدالة على الفترة.', 'راقب الإشارة', 'ميل المماس', 'f′(x) = 0 → Critical', '', 3),
  makeExtraMathLab('math_related_rates', 'المعدلات المرتبطة بالزمن', 'اربط معدل تغيّر نصف القطر بمعدل تغيّر المساحة.', 'اشتق العلاقة بالنسبة للزمن t باستخدام قاعدة السلسلة.', 'عند تغيّر نصف قطر دائرة بالنسبة للزمن، فإن dA/dt يعتمد على:', ['r و dr/dt معاً', 'ثابت π فقط', 'لا يعتمد على الزمن'], 0, 'dA/dt = 2πr · (dr/dt).', 'احسب المعدل', 'معدل التغير', 'dA/dt = 2πr dr/dt', '', 6),
  makeExtraMathLab('math_indefinite_integral', 'التكامل غير المحدود وثابت التكامل', 'طبّق قاعدة القوة العكسية مع إضافة ثابت التكامل +C.', 'لا تنسَ ثابت التكامل (+C) في جميع التكاملات غير المحدودة.', 'ما التكامل غير المحدود لـ ∫ 3x² dx؟', ['6x + C', 'x³ + C', 'x² + C'], 1, 'مشتقة x³ + C تساوي 3x².', 'أوجد التكامل', 'معامل الحد', '∫ xⁿ dx = xⁿ⁺¹/(n+1) + C', '', 3),
  makeExtraMathLab('math_riemann_sums', 'مجموع ريمان وتقريب المساحة', 'قارن دقة تقريب المساحة مع زيادة عدد المستطيلات n.', 'كلما زاد عدد المستطيلات n اقترب مجموع ريمان من التكامل المحدد.', 'كيف تتأثر دقة مجموع ريمان عند زيادة عدد المستطيلات؟', ['تقل الدقة', 'تبقى ثابتة', 'تزداد وتقترب من المساحة الفعلية'], 2, 'الحد عندما n → ∞ يعطي المساحة الدقيقة تحت المنحنى.', 'زد المستطيلات', 'عدد المستطيلات n', 'lim Σ f(x_i)Δx', '', 2),
  makeExtraMathLab('math_differential_eqs', 'المعادلات التفاضلية الأولية', 'تعرّف على الحل العام للمعادلة y′ = k.', 'حل المعادلة التفاضلية y′ = k هو دالة خطية y = kx + C.', 'ما الحل العام للمعادلة التفاضلية dy/dx = 5؟', ['y = 5x + C', 'y = 5 + C', 'y = x⁵ + C'], 0, 'بتكامل الثابت 5 بالنسبة لـ x نحصل على 5x + C.', 'حل المعادلة', 'قيمة الثابت k', 'y′ = k → y = kx + C', '', 5),
  makeExtraMathLab('math_parametric_modeling', 'المنحنيات البارامترية والنمذجة الرياضية', 'اربط المعادلات البارامترية x(t), y(t) بمسار النقطة.', 'يمكن حذف الوسيط t لتحويل المعادلات البارامترية إلى ديكارتية.', 'في النموذج الخطي y = mx + b، ماذا يمثل الثابت b؟', ['الميل', 'المقطع الصادي (y-intercept)', 'المقطع السيني'], 1, 'عند x = 0 تكون y = b وهي نقطة التقاطع مع محور y.', 'ارسم النموذج', 'الوسيط t', 'x(t), y(t) → y(x)', '', 4),
];

export const TAHSILI_MATH_EXTRA_LABS: readonly LabSkillDefinition[] = RAW_EXTRA_MATH_LABS.map((lab) => {
  const specPred: LabPredictionPrompt | undefined = lab.prediction;
  if (!specPred) {
    throw new Error(`Missing prediction for extra math lab '${lab.id}'`);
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
