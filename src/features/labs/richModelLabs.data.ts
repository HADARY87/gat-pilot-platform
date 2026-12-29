export interface RichModelLabSpec {
  id: string;
  order: number;
  titleAr: string;
  hookAr: string;
  predictionOptions: readonly [string, string, string];
  correctIndex: 0 | 1 | 2;
  trapAr: string;
  summaryPoints: readonly string[];
  transferPromptAr: string;
  transferAnswerAr: string;
  sceneKind:
    | 'projectile'
    | 'circuits'
    | 'ph'
    | 'isotopes'
    | 'punnett'
    | 'photosynthesis'
    | 'derivative'
    | 'circle-tangents'
    | 'percentages'
    | 'speed-time'
    | 'analogy'
    | 'sentence-completion'
    | 'step-reading'
    | 'step-conditionals';
  usesSlider: boolean;
}

export const RICH_MODEL_LABS: readonly RichModelLabSpec[] = [
  {
    id: 'model_01_projectile', order: 1, titleAr: 'المقذوفات والمدى الأفقي',
    hookAr: 'أي زاوية إطلاق تعطي أقصى مدى أفقي عند إهمال مقاومة الهواء؟',
    predictionOptions: ['45°', '60°', '90°'], correctIndex: 0,
    trapAr: 'المدى الأفقي يبلغ ذروته عند 45°، وتكون الزاويتان المتتامتان متساويتين في المدى.',
    summaryPoints: ['السرعة الأفقية ثابتة vx = v₀ cos θ', 'أقصى مدى أفقي يتحقق عند 45°', 'عند أقصى ارتفاع تصبح vy = 0 فقط'],
    transferPromptAr: 'إذا أُطلق مقذوف بزاوية 30° فما الزاوية الأخرى التي تعطيه نفس المدى؟', transferAnswerAr: '60°',
    sceneKind: 'projectile', usesSlider: true,
  },
  {
    id: 'model_02_circuits', order: 2, titleAr: 'الدوائر الكهربائية وقانون أوم',
    hookAr: 'عند مضاعفة المقاومة مع ثبوت الجهد، كيف يتغيّر توهج المصباح؟',
    predictionOptions: ['يضاعف توهجه', 'يقل إلى النصف', 'يبقى ثابتاً'], correctIndex: 1,
    trapAr: 'وفق قانون أوم I = V/R، التيار يتناسب عكسياً مع المقاومة.',
    summaryPoints: ['التيار I = V / R', 'توهج المصباح يعتمد على القدرة P = I²R', 'مضاعفة المقاومة تنصّف التيار'],
    transferPromptAr: 'عند جهد 12 V ومقاومة 6 Ω، ما شدة التيار؟', transferAnswerAr: '2 A',
    sceneKind: 'circuits', usesSlider: true,
  },
  {
    id: 'model_03_ph', order: 3, titleAr: 'مقياس pH وتركيز الهيدروجين',
    hookAr: 'انخفاض pH بوحدة واحدة يزيد تركيز H⁺ بمقدار:',
    predictionOptions: ['ضعف واحد', 'عشرة أضعاف', 'مئة ضعف'], correctIndex: 1,
    trapAr: 'مقياس pH لوغاريتمي عشري، لذا كل وحدة تساوي 10 أضعاف.',
    summaryPoints: ['pH < 7 حمضي (أحمر/برتقالي)', 'pH = 7 متعادل (أخضر)', 'pH > 7 قاعدي (أزرق/بنفسجي)'],
    transferPromptAr: 'الفرق بين pH = 4 و pH = 2 يساوي كم ضعفاً في [H⁺]؟', transferAnswerAr: '100 ضعف',
    sceneKind: 'ph', usesSlider: true,
  },
  {
    id: 'model_04_isotopes', order: 4, titleAr: 'النظائر وهوية العنصر',
    hookAr: 'هل يتغير اسم العنصر عند إضافة نيوترونات إلى نواته؟',
    predictionOptions: ['نعم يتحول لعنصر آخر', 'لا، يتغير العدد الكتلي فقط', 'ينعدم العدد الذري'], correctIndex: 1,
    trapAr: 'عدد البروتونات (Z) يحدد هوية العنصر وليس عدد النيوترونات.',
    summaryPoints: ['البروتونات ثابتة باللون الأحمر', 'النيوترونات الرمادية تغيّر الكتلة فقط', 'A = Z + N'],
    transferPromptAr: 'كربون-14 يحتوي على 6 بروتونات، كم عدد نيوتروناته؟', transferAnswerAr: '8 نيوترونات',
    sceneKind: 'isotopes', usesSlider: true,
  },
  {
    id: 'model_05_punnett', order: 5, titleAr: 'مربع بانيت والاحتمال الوراثي',
    hookAr: 'في تزاوج Aa × Aa، ما احتمال ظهور الصفة المتنحية aa؟',
    predictionOptions: ['25%', '50%', '75%'], correctIndex: 0,
    trapAr: 'النسبة الشكلية 3:1 بينما الجينية 1:2:1.',
    summaryPoints: ['أربع خانات متساوية الاحتمال (25% لكل خانة)', 'AA وAa تعبران عن الصفة السائدة', 'aa فقط تعبر عن المتنحية'],
    transferPromptAr: 'من 200 فرد ناتج عن Aa × Aa، كم فرداً يحمل aa؟', transferAnswerAr: '50 فرداً',
    sceneKind: 'punnett', usesSlider: true,
  },
  {
    id: 'model_06_photosynthesis', order: 6, titleAr: 'البناء الضوئي والعامل المحدد',
    hookAr: 'عند رفع شدة الضوء إلى الحد الأقصى مع نقص CO₂، يستمر المعدل في الارتفاع أم يثبت؟',
    predictionOptions: ['يستمر بلا حدود', 'يثبت عند حد العامل المحدد', 'يهبط للصفر'], correctIndex: 1,
    trapAr: 'يثبت معدل البناء الضوئي عندما يصبح عامل آخر (مثل CO₂) محدداً.',
    summaryPoints: ['أشعة الشمس + الماء + CO₂ تنتج O₂ والجلوكوز', 'تزايد فقاعات الأكسجين يدل على سرعة التفاعل', 'العامل المحدد يوقف الارتفاع'],
    transferPromptAr: 'ما الغاز الذي تصعد فقاعاته من الورقة أثناء البناء الضوئي؟', transferAnswerAr: 'O₂ (الأكسجين)',
    sceneKind: 'photosynthesis', usesSlider: true,
  },
  {
    id: 'model_07_derivative', order: 7, titleAr: 'المشتقة وميل المماس',
    hookAr: 'عند قمة المنحنى تماماً، ما إشارة ميل المماس؟',
    predictionOptions: ['موجب', 'صفر', 'سالب'], correctIndex: 1,
    trapAr: 'عند القمم والقيعان المحلية يكون المماس أفقياً وميله صفراً.',
    summaryPoints: ['صعود الطريق → f′(x) > 0', 'القمة → f′(x) = 0', 'هبوط الطريق → f′(x) < 0'],
    transferPromptAr: 'إذا كان f′(x) < 0 على فترة، فهل الدالة متزايدة أم متناقصة؟', transferAnswerAr: 'متناقصة',
    sceneKind: 'derivative', usesSlider: true,
  },
  {
    id: 'model_08_circle_tangents', order: 8, titleAr: 'المماسات للدائرة والزاوية القائمة',
    hookAr: 'ما قياس الزاوية بين نصف القطر والمماس عند نقطة التماس؟',
    predictionOptions: ['45°', '90°', '180°'], correctIndex: 1,
    trapAr: 'نصف القطر عمودي دائماً على المماس عند نقطة التماس.',
    summaryPoints: ['المماسان من نقطة خارجية متساويان في الطول', 'الزاوية عند نقطة التماس 90° دائماً', 'تُحل الأطوال بنظرية فيثاغورس'],
    transferPromptAr: 'إذا كان نصف القطر 6 cm والمسافة للمركز 10 cm، ما طول المماس؟', transferAnswerAr: '8 cm',
    sceneKind: 'circle-tangents', usesSlider: true,
  },
  {
    id: 'model_09_percentages', order: 9, titleAr: 'النسب المئوية المتتالية',
    hookAr: 'سعره 200، زاد 20% ثم انخفض 20%، هل يعود إلى 200؟',
    predictionOptions: ['نعم يعود 200', 'لا، يصبح أقل (192)', 'يصعد إلى 208'], correctIndex: 1,
    trapAr: 'النسبتان المتساويتان صعوداً وهبوطاً لا تلغيان بعضهما.',
    summaryPoints: ['200 × 1.2 = 240', '240 × 0.8 = 192', 'الخسارة الصافية = 4% دائماً'],
    transferPromptAr: 'سلعة بـ 100 زادت 10% ثم انخفضت 10%، كم سعرها؟', transferAnswerAr: '99',
    sceneKind: 'percentages', usesSlider: true,
  },
  {
    id: 'model_10_speed_time', order: 10, titleAr: 'السرعة والمسافة والزمن (سيارتان)',
    hookAr: 'إذا تضاعفت سرعة سيارة لنفس المسافة، فماذا يحدث للزمن؟',
    predictionOptions: ['يتضاعف', 'ينخفض إلى النصف', 'يبقى ثابتاً'], correctIndex: 1,
    trapAr: 'السرعة المتوسطة للذهاب والإياب ليست المتوسط الحسابي البسيط.',
    summaryPoints: ['المسافة d = v × t', 'نقطة الالتقاء تتقدم نحو السيارة الأبطأ', 'التناسب عكسي بين v و t'],
    transferPromptAr: 'سيارتان تبعدان 180 km وتسيران نحو بعضهما بـ 50 و 40 km/h، متى تلتقيان؟', transferAnswerAr: 'بعد ساعتين (2 h)',
    sceneKind: 'speed-time', usesSlider: true,
  },
  {
    id: 'model_11_analogy', order: 11, titleAr: 'جسر العلاقات (التناظر اللفظي)',
    hookAr: 'اختر العلاقة الصحيحة للزوج (قلم : كتابة).',
    predictionOptions: ['أداة : وظيفتها', 'وظيفة : أداتها', 'جزء : كل'], correctIndex: 0,
    trapAr: 'احذر من عكس ترتيب العلاقة بين الزوج الأصلي والخيار.',
    summaryPoints: ['ابنِ جسر العلاقة بجملة واحدة', 'ثبّت اتجاه العلاقة من اليمين لليسار', 'استبعد المشتت المعكوس فوراً'],
    transferPromptAr: 'أي زوج يماثل (منشار : قطع)؟', transferAnswerAr: 'مقص : قص',
    sceneKind: 'analogy', usesSlider: false,
  },
  {
    id: 'model_12_sentence_completion', order: 12, titleAr: 'قطار الجملة (إكمال الجمل)',
    hookAr: 'ما وظيفة أداة الاستدراك «لكن» بين شطري الجملة؟',
    predictionOptions: ['التأكيد فقط', 'قلب اتجاه المعنى', 'تكرار نفس الفكرة'], correctIndex: 1,
    trapAr: 'لا تعتمد على سلامة القواعد وحدها دون اتساق المعنى الكلي.',
    summaryPoints: ['راقب إشارة الشطر الأول (+ أو −)', 'أداة الربط تحدد إشارة الفراغ', 'اختر الكلمة المتسقة دلالياً'],
    transferPromptAr: '«الجو حار جداً لكنه ___ داخل القاعة» — إشارة الفراغ:', transferAnswerAr: 'لطيف / بارد (مضاد للحار)',
    sceneKind: 'sentence-completion', usesSlider: false,
  },
  {
    id: 'model_13_step_reading', order: 13, titleAr: 'STEP — Reading Evidence Highlight',
    hookAr: 'Tap the sentence that directly supports the inference without extreme claims.',
    predictionOptions: [
      'A moderate claim grounded in highlighted text',
      'An extreme option with "always / never"',
      'An outside opinion not in the passage',
    ], correctIndex: 0,
    trapAr: 'Flag extreme words ("always", "never", "only") before selecting an inference.',
    summaryPoints: ['Tap the evidence sentence in the passage', 'Reject extreme wording automatically', 'Match tone and scope to the text'],
    transferPromptAr: 'Why is "Customers always reject price rises" usually wrong?', transferAnswerAr: 'Extreme word "always"',
    sceneKind: 'step-reading', usesSlider: false,
  },
  {
    id: 'model_14_step_conditionals', order: 14, titleAr: 'STEP — Conditionals Timeline',
    hookAr: 'Pick the verb pair that completes: "If she studies, she ___."',
    predictionOptions: ['will pass', 'passed', 'would have passed'], correctIndex: 0,
    trapAr: 'Never put "will" inside the if-clause in standard first conditionals.',
    summaryPoints: ['Type 1: If + V1 → will + V1', 'Type 2: If + V2 → would + V1', 'Type 3: If + had V3 → would have V3'],
    transferPromptAr: 'Complete: "If I had left earlier, I ___ on time."', transferAnswerAr: 'would have arrived',
    sceneKind: 'step-conditionals', usesSlider: false,
  },
];
