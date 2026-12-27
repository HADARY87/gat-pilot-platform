import type { CoverageTarget, OptionKey, RawIntakeItem, SubjectKey } from '../types';

function makeProv(id: string) {
  return {
    sourceId: 'src-file-teacher-01',
    sourceType: 'teacher_file' as const,
    sourceName: 'Golden Set Fixture',
    sourceRef: `fixture:golden-set#${id}`,
    retrievedAt: '2026-12-27T00:00:00.000Z',
  };
}

function makeDistractors(answer: OptionKey): Partial<Record<OptionKey, string>> {
  const map: Partial<Record<OptionKey, string>> = {};
  const keys: OptionKey[] = ['A', 'B', 'C', 'D'];
  for (const k of keys) {
    if (k !== answer) {
      map[k] = `خطأ شائع ناتج عن خلط المعطيات في الخيار ${k}.`;
    }
  }
  return map;
}

function makeTextItem(
  rawId: string,
  subject: SubjectKey,
  skillSlug: string,
  grade: 10 | 11 | 12,
  stem: string,
  answer: OptionKey,
  options: Record<OptionKey, string>,
  extra?: Partial<RawIntakeItem>
): RawIntakeItem {
  return {
    rawId,
    provenance: makeProv(rawId),
    stem,
    options,
    answer,
    explanation: `تطبيق مباشر لمفهوم ${skillSlug} يعطي الخيار ${answer}.`,
    triggerHint: `انتبه لوحدات القياس والإشارات في ${skillSlug}.`,
    distractorMap: makeDistractors(answer),
    subjectHint: subject,
    skillSlugHint: skillSlug,
    gradeHint: grade,
    cognitiveModeHint: 'apply',
    difficultyHint: 2,
    ...extra,
  };
}

export const GOLDEN_SET_COVERAGE_TARGETS: ReadonlyArray<CoverageTarget> = [
  { skillSlug: 'phys_11_09', targetWeight: 0.15, targetCount: 4 },
  { skillSlug: 'phys_11_10', targetWeight: 0.1, targetCount: 4 },
  { skillSlug: 'phys_12_01', targetWeight: 0.1, targetCount: 3 },
  { skillSlug: 'phys_12_02', targetWeight: 0.12, targetCount: 4 },
  { skillSlug: 'phys_12_03', targetWeight: 0.08, targetCount: 3 },
  { skillSlug: 'phys_12_04', targetWeight: 0.12, targetCount: 4 },
  { skillSlug: 'phys_12_05', targetWeight: 0.1, targetCount: 3 },
  { skillSlug: 'phys_12_08', targetWeight: 0.1, targetCount: 3 },
  { skillSlug: 'phys_10_02', targetWeight: 0.05, targetCount: 2 },
  { skillSlug: 'math_12_01', targetWeight: 0.04, targetCount: 2 },
  { skillSlug: 'math_11_01', targetWeight: 0.04, targetCount: 3 },
];

export const GOLDEN_SET_30: ReadonlyArray<RawIntakeItem> = [
  // 10 Graphical items covering ALL 10 deterministic SVG templates
  makeTextItem('g-01-sine', 'physics', 'phys_11_09', 11, 'في الشكل المجاور، ما سعة الموجة وطولها الموجي؟', 'A',
    { A: '$4$ سم و$2$ م', B: '$2$ سم و$4$ م', C: '$8$ سم و$2$ م', D: '$4$ سم و$1$ م' },
    { figureSpec: { kind: 'sine_wave', title: 'Sine Wave Fixture', amplitude: 4, wavelength: 2, cycles: 2, unitX: 'm', unitY: 'cm' } }),

  makeTextItem('g-02-standing', 'physics', 'phys_11_09', 11, 'في الشكل المجاور لموجة موقوفة، ما طول الوتر وعدد البطون؟', 'B',
    { A: '$1.5$ م و$2$', B: '$1.5$ م و$3$', C: '$3$ م و$3$', D: '$1.5$ م و$4$' },
    { figureSpec: { kind: 'standing_wave', title: 'Standing Wave Fixture', harmonics: 3, length: 1.5, unit: 'm' } }),

  makeTextItem('g-03-xt', 'physics', 'phys_10_02', 10, 'من الرسم البياني للإزاحة والزمن، ما السرعة المتوسطة خلال أول $4$ ثوانٍ؟', 'C',
    { A: '$1$ م/ث', B: '$2$ م/ث', C: '$3$ م/ث', D: '$12$ م/ث' },
    { figureSpec: { kind: 'displacement_time', title: 'x-t Graph', points: [{ t: 0, x: 0 }, { t: 2, x: 6 }, { t: 4, x: 12 }], xLabel: 't (s)', yLabel: 'x (m)' } }),

  makeTextItem('g-04-mirror', 'physics', 'phys_12_02', 12, 'في الشكل المجاور، إذا كانت زاوية السقوط على المرآة $35^\\circ$ فما زاوية الانعكاس؟', 'A',
    { A: '$35^\\circ$', B: '$55^\\circ$', C: '$70^\\circ$', D: '$17.5^\\circ$' },
    { figureSpec: { kind: 'mirror_reflection', title: 'Mirror Reflection', mirrorType: 'plane', incidenceAngleDeg: 35 } }),

  makeTextItem('g-05-lens', 'physics', 'phys_12_04', 12, 'في الشكل المجاور لعدسة محدبة بعدها البؤري $10$ سم وجسم على بعد $20$ سم، أين تتكون الصورة؟', 'D',
    { A: '$10$ سم', B: '$5$ سم', C: '$30$ سم', D: '$20$ سم' },
    { figureSpec: { kind: 'lens_ray', title: 'Convex Lens Ray', lensType: 'convex', focalLength: 10, objectDistance: 20, unit: 'cm' } }),

  makeTextItem('g-06-bar', 'math', 'math_11_01', 11, 'من الرسم البياني بالأعمدة، ما الفرق بين أعلى وأقل قيمة؟', 'B',
    { A: '$20$', B: '$35$', C: '$45$', D: '$50$' },
    { figureSpec: { kind: 'bar_chart', title: 'Scores Bar Chart', bars: [{ label: 'Q1', value: 25 }, { label: 'Q2', value: 40 }, { label: 'Q3', value: 60 }], unit: 'pts' } }),

  makeTextItem('g-07-pie', 'math', 'math_11_01', 11, 'في الشكل المجاور للقطاعات الدائرية، أي الفئات هي الأكبر؟', 'A',
    { A: 'Math', B: 'Physics', C: 'Chem', D: 'Bio' },
    { figureSpec: { kind: 'pie_chart', title: 'Exam Weights', slices: [{ label: 'Math', value: 40 }, { label: 'Physics', value: 30 }, { label: 'Chem', value: 20 }, { label: 'Bio', value: 10 }] } }),

  makeTextItem('g-08-line', 'math', 'math_11_01', 11, 'في التمثيل البياني الخطي، ما ميل الخط بين $(0,0)$ و$(4,8)$؟', 'C',
    { A: '$0.5$', B: '$1$', C: '$2$', D: '$4$' },
    { figureSpec: { kind: 'line_graph', title: 'Linear Trend', points: [{ x: 0, y: 0 }, { x: 2, y: 4 }, { x: 4, y: 8 }], xLabel: 'Time', yLabel: 'Dist' } }),

  makeTextItem('g-09-circuit', 'physics', 'phys_12_08', 12, 'في الدائرة الكهربائية المجاورة، إذا كان الجهد $12$ فولت والمقاومة $4$ أوم فما شدة التيار؟', 'B',
    { A: '$2$ A', B: '$3$ A', C: '$8$ A', D: '$48$ A' },
    { figureSpec: { kind: 'circuit', title: 'Simple Circuit', voltageV: 12, resistorOhm: 4, bulbPowerW: 36, layout: 'series' } }),

  makeTextItem('g-10-shaded', 'math', 'math_12_01', 12, 'في الشكل المجاور، احسب المساحة المظللة بين مربع ضلعه $10$ سم ودائرة نصف قطرها $5$ سم.', 'D',
    { A: '$100$', B: '$25\\pi$', C: '$100 + 25\\pi$', D: '$100 - 25\\pi$' },
    { figureSpec: { kind: 'geometry_shaded_area', title: 'Shaded Area', shape: 'square_minus_circle', outerWidth: 10, innerRadius: 5, unit: 'cm' } }),

  // 19 valid non-graphical items across waves, sound, light, mirrors, refraction, lenses, interference, circuits
  makeTextItem('t-11', 'physics', 'phys_11_09', 11, 'موجة ترددها $5\\text{ Hz}$ وطولها الموجي $3\\text{ m}$، ما سرعتها؟', 'A',
    { A: '$15\\text{ m/s}$', B: '$8\\text{ m/s}$', C: '$1.67\\text{ m/s}$', D: '$0.6\\text{ m/s}$' }),
  makeTextItem('t-12', 'physics', 'phys_11_09', 11, 'إذا تضاعف تردد موجة في الوسط نفسه، ماذا يحدث لطولها الموجي؟', 'B',
    { A: 'يتضاعف', B: 'ينقص للنصف', C: 'يبقى ثابتاً', D: 'يزداد أربع مرات' }),
  makeTextItem('t-13', 'physics', 'phys_11_10', 11, 'عند اقتراب مصدر صوتي من مراقب ساكن فإن التردد المسموع:', 'A',
    { A: 'يزداد', B: 'ينقص', C: 'يبقى ثابتاً', D: 'ينعدم' }),
  makeTextItem('t-14', 'physics', 'phys_11_10', 11, 'ما طول أقصر عمود هوائي مغلق يحدث رنيناً مع موجة طولها $\\lambda = 0.8\\text{ m}$؟', 'C',
    { A: '$0.8\\text{ m}$', B: '$0.4\\text{ m}$', C: '$0.2\\text{ m}$', D: '$1.6\\text{ m}$' }),
  makeTextItem('t-15', 'physics', 'phys_11_10', 11, 'تزداد سرعة الصوت في الهواء عند:', 'D',
    { A: 'انخفاض الضغط', B: 'زيادة الرطوبة فقط', C: 'انخفاض درجة الحرارة', D: 'ارتفاع درجة الحرارة' }),
  makeTextItem('t-16', 'physics', 'phys_12_01', 12, 'إذا زادت المسافة بين مصدر ضوئي وسطح إلى الضعف، فإن شدة الاستضاءة:', 'B',
    { A: 'تقل للنصف', B: 'تقل للربع', C: 'تتضاعف', D: 'تبقى ثابتة' }),
  makeTextItem('t-17', 'physics', 'phys_12_01', 12, 'الظاهرة التي تثبت أن الضوء موجة مستعرضة هي:', 'C',
    { A: 'الانعكاس', B: 'الانكسار', C: 'الاستقطاب', D: 'الحيود' }),
  makeTextItem('t-18', 'physics', 'phys_12_02', 12, 'الصورة المتكونة في المرآة المحدبة دائماً:', 'A',
    { A: 'خيالية معتدلة مصغرة', B: 'حقيقية مقلوبة', C: 'خيالية مكبرة', D: 'حقيقية مصغرة' }),
  makeTextItem('t-19', 'physics', 'phys_12_02', 12, 'البعد البؤري لمرآة كروية نصف قطر تكورها $24\\text{ cm}$ يساوي:', 'B',
    { A: '$48\\text{ cm}$', B: '$12\\text{ cm}$', C: '$6\\text{ cm}$', D: '$24\\text{ cm}$' }),
  makeTextItem('t-20', 'physics', 'phys_12_03', 12, 'عند انتقال الضوء من الهواء إلى الزجاج فإن سرعته:', 'C',
    { A: 'تزداد', B: 'تبقى ثابتة', C: 'تقل', D: 'تصبح صفراً' }),
  makeTextItem('t-21', 'physics', 'phys_12_03', 12, 'يحدث الانعكاس الكلي الداخلي عندما ينتقل الضوء من:', 'A',
    { A: 'وسط أكبر معامل انكسار إلى أصغر', B: 'وسط أصغر إلى أكبر', C: 'الهواء إلى الماء', D: 'الزجاج عمودياً' }),
  makeTextItem('t-22', 'physics', 'phys_12_04', 12, 'أي عدسة تُستخدم لتصحيح قصر النظر؟', 'D',
    { A: 'محدبة', B: 'مستوية', C: 'أسطوانية', D: 'مقعرة' }),
  makeTextItem('t-23', 'physics', 'phys_12_04', 12, 'إذا كان التكبير $M = -2$ فالصورة:', 'B',
    { A: 'معتدلة مكبرة', B: 'مقلوبة مكبرة', C: 'مقلوبة مصغرة', D: 'معتدلة مصغرة' }),
  makeTextItem('t-24', 'physics', 'phys_12_05', 12, 'في تجربة شقي يونج يزداد البعد بين الأهداب عند زيادة:', 'A',
    { A: 'الطول الموجي', B: 'المسافة بين الشقين', C: 'تردد الضوء', D: 'معامل الانكسار' }),
  makeTextItem('t-25', 'physics', 'phys_12_05', 12, 'يتكون الهدب المضيء المركزي نتيجة:', 'C',
    { A: 'تداخل هدام', B: 'استقطاب', C: 'تداخل بناء', D: 'انعكاس كلي' }),
  makeTextItem('t-26', 'physics', 'phys_12_08', 12, 'القدرة الكهربائية المستهلكة في مقاومة $5\\,\\Omega$ يمر بها تيار $2\\text{ A}$ هي:', 'D',
    { A: '$10\\text{ W}$', B: '$7\\text{ W}$', C: '$2.5\\text{ W}$', D: '$20\\text{ W}$' }),
  makeTextItem('t-27', 'physics', 'phys_12_08', 12, 'في التوصيل على التوازي يكون الثابت بين المقاومات هو:', 'B',
    { A: 'شدة التيار', B: 'فرق الجهد', C: 'المقاومة المكافئة', D: 'القدرة' }),
  makeTextItem('t-28', 'physics', 'phys_10_02', 10, 'وحدة قياس التسارع في النظام الدولي هي:', 'A',
    { A: '$\\text{m/s}^2$', B: '$\\text{m/s}$', C: '$\\text{N/s}$', D: '$\\text{m}\\cdot\\text{s}$' }),
  makeTextItem('t-29', 'math', 'math_12_01', 12, 'محيط دائرة نصف قطرها $7\\text{ cm}$ (باعتبار $\\pi = \\frac{22}{7}$) هو:', 'C',
    { A: '$22\\text{ cm}$', B: '$154\\text{ cm}$', C: '$44\\text{ cm}$', D: '$14\\text{ cm}$' }),

  // 1 deliberately wrong-key item -> MUST be quarantined by independent solve gate!
  makeTextItem(
    'phys-wrong-key-001',
    'physics',
    'phys_11_09',
    11,
    'موجة ترددها $10\\text{ Hz}$ وطولها الموجي $4\\text{ m}$، ما سرعتها الصحيحة؟',
    'B', // Deliberately WRONG key (B = 14 m/s instead of A = 40 m/s)
    { A: '$40\\text{ m/s}$', B: '$14\\text{ m/s}$', C: '$2.5\\text{ m/s}$', D: '$0.4\\text{ m/s}$' },
    { solverClaim: 'A' }
  ),
];
