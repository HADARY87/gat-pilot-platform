export interface SurgicalSampleLab {
  id: string;
  section: 'PHYS' | 'MATH' | 'CHEM' | 'BIO' | 'QUANT';
  predictionPrompt: string;
  predictionOptions: readonly [string, string, string];
  predictionCorrect: string;
  scene: string;
  sliderLabel: string;
  min: number;
  max: number;
  step: number;
  start: number;
  sliderEffect: string;
  checkPrompt: string;
  checkOptions: readonly [string, string, string];
  checkCorrect: string;
  rule: string;
  trap: string;
  summary: string;
  transferPrompt: string;
  transferOptions: readonly [string, string, string];
  transferCorrect: string;
}

export const SURGICAL_SAMPLE_LABS: readonly SurgicalSampleLab[] = [
  {
    id: 'phys_projectile', section: 'PHYS',
    predictionPrompt: 'زاوية أكبر مدى؟', predictionOptions: ['30', '45', '60'], predictionCorrect: '45',
    scene: 'قذيفة ومسار منحنى وهدف',
    sliderLabel: 'زاوية الإطلاق', min: 15, max: 75, step: 5, start: 30, sliderEffect: 'المسار والمدى يتغيران',
    checkPrompt: 'عند 45 المدى؟', checkOptions: ['أكبر', 'أصغر', 'صفر'], checkCorrect: 'أكبر',
    rule: 'Range max at 45', trap: '90 يعطي أعلى لا أبعد', summary: '45 أبعد؛90 أعلى؛0 لا مدى',
    transferPrompt: 'زاوية أبعد مدى بلا هواء؟', transferOptions: ['45', '90', '0'], transferCorrect: '45',
  },
  {
    id: 'phys_circuits', section: 'PHYS',
    predictionPrompt: 'مقاومة أكبر التيار؟', predictionOptions: ['يقل', 'يزيد', 'يثبت'], predictionCorrect: 'يقل',
    scene: 'بطارية ومصباح ومقاومة',
    sliderLabel: 'R', min: 2, max: 10, step: 2, start: 4, sliderEffect: 'سطوع المصباح يقل',
    checkPrompt: 'R تضاعفت I؟', checkOptions: ['نصف', 'ضعف', 'ثابت'], checkCorrect: 'نصف',
    rule: 'I=V/R', trap: 'جهد أكبر لا يعني تيار أكبر دائما', summary: 'علاقة عكسية؛وحدة أوم',
    transferPrompt: 'V=12 R=3 I؟', transferOptions: ['4', '36', '9'], transferCorrect: '4',
  },
  {
    id: 'phys_measurement', section: 'PHYS',
    predictionPrompt: '5 km بالمتر؟', predictionOptions: ['5000', '500', '50'], predictionCorrect: '5000',
    scene: 'مسطرة تحويل وحدات',
    sliderLabel: 'km', min: 1, max: 5, step: 1, start: 5, sliderEffect: 'القيمة بالمتر تتغير',
    checkPrompt: '4 km؟', checkOptions: ['4000', '400', '40'], checkCorrect: '4000',
    rule: '1 km=1000 m', trap: 'عدد الأصفار فخ التحويل', summary: 'كيلو ألف؛سنتي جزء مئة',
    transferPrompt: '2 km؟', transferOptions: ['2000', '200', '20'], transferCorrect: '2000',
  },
  {
    id: 'math_derivative', section: 'MATH',
    predictionPrompt: 'ميل y=x^2 عند x=2؟', predictionOptions: ['4', '2', '1'], predictionCorrect: '4',
    scene: 'منحنى ومماس متحرك',
    sliderLabel: 'x', min: 0, max: 3, step: 1, start: 2, sliderEffect: 'المماس يميل أكثر',
    checkPrompt: 'ميل عند x=3؟', checkOptions: ['6', '3', '9'], checkCorrect: '6',
    rule: 'dy/dx=2x', trap: 'قيمة الدالة ليست ميلها', summary: 'المشتقة ميل؛عوض بعد الاشتقاق',
    transferPrompt: 'ميل عند x=1؟', transferOptions: ['2', '1', '4'], transferCorrect: '2',
  },
  {
    id: 'math_reflection', section: 'MATH',
    predictionPrompt: 'انعكاس (3,4) حول x؟', predictionOptions: ['(3,-4)', '(-3,4)', '(4,3)'], predictionCorrect: '(3,-4)',
    scene: 'مستوى إحداثي ونقطة وصورتها',
    sliderLabel: 'x', min: 1, max: 4, step: 1, start: 3, sliderEffect: 'النقطة تتحرك وصورتها',
    checkPrompt: 'انعكاس (2,5) حول x؟', checkOptions: ['(2,-5)', '(-2,5)', '(5,2)'], checkCorrect: '(2,-5)',
    rule: 'x-axis flips y sign', trap: 'تبديل الإحداثيين فخ', summary: 'حول x تنعكس y؛حول y تنعكس x',
    transferPrompt: 'انعكاس (1,2) حول y؟', transferOptions: ['(-1,2)', '(1,-2)', '(2,1)'], transferCorrect: '(-1,2)',
  },
  {
    id: 'math_limits', section: 'MATH',
    predictionPrompt: 'نهاية (x^2-1)/(x-1) عند1؟', predictionOptions: ['2', '1', '0'], predictionCorrect: '2',
    scene: 'منحنى يقترب من نقطة مفرغة',
    sliderLabel: 'x', min: 0, max: 2, step: 0.5, start: 0.5, sliderEffect: 'الاقتراب يظهر',
    checkPrompt: 'بعد التحليل النهاية؟', checkOptions: ['x+1 عند1=2', '0', '1'], checkCorrect: '2',
    rule: 'حلل واختصر ثم عوض', trap: 'التعويض المباشر صفر على صفر', summary: 'النهاية اقتراب لا قيمة عند النقطة',
    transferPrompt: 'نهاية (x^2-4)/(x-2) عند2؟', transferOptions: ['4', '2', '0'], transferCorrect: '4',
  },
  {
    id: 'chem_isotopes', section: 'CHEM',
    predictionPrompt: 'نيوترون زاد العدد الكتلي؟', predictionOptions: ['يزيد', 'يقل', 'يثبت'], predictionCorrect: 'يزيد',
    scene: 'نواة بروتونات ونيوترونات',
    sliderLabel: 'neutrons', min: 6, max: 8, step: 1, start: 6, sliderEffect: 'C-12 تصبح C-13',
    checkPrompt: '6 بروتون 7 نيوترون A؟', checkOptions: ['13', '6', '7'], checkCorrect: '13',
    rule: 'A=Z+N', trap: 'العنصر يتغير بالبروتون لا النيوترون', summary: 'العدد الكتلي مجموع؛الهوية بالبروتون',
    transferPrompt: '8 بروتون 8 نيوترون A؟', transferOptions: ['16', '8', '64'], transferCorrect: '16',
  },
  {
    id: 'chem_ph', section: 'CHEM',
    predictionPrompt: 'حمض أقوى pH؟', predictionOptions: ['أقل', 'أكبر', 'ثابت'], predictionCorrect: 'أقل',
    scene: 'كأس ومقياس 0-14 ملون',
    sliderLabel: 'الرقم الهيدروجيني', min: 1, max: 14, step: 0.5, start: 7, sliderEffect: 'اللون يتغير',
    checkPrompt: 'pH=2؟', checkOptions: ['حمضي', 'قاعدي', 'متعادل'], checkCorrect: 'حمضي',
    rule: 'أقل7 حمضي أكبر7 قاعدي', trap: '7 ليست حمضية', summary: 'المقياس لوغاريتمي؛كل درجة عشرة أضعاف',
    transferPrompt: 'pH=10؟', transferOptions: ['قاعدي', 'حمضي', 'متعادل'], transferCorrect: 'قاعدي',
  },
  {
    id: 'chem_bonds', section: 'CHEM',
    predictionPrompt: 'رابطة NaCl؟', predictionOptions: ['أيونية', 'تساهمية', 'فلزية'], predictionCorrect: 'أيونية',
    scene: 'ذرتان وانتقال إلكترون',
    sliderLabel: 'electrons', min: 1, max: 2, step: 1, start: 1, sliderEffect: 'الانتقال يظهر',
    checkPrompt: 'H2O رابطتها؟', checkOptions: ['تساهمية', 'أيونية', 'فلزية'], checkCorrect: 'تساهمية',
    rule: 'انتقال أيونية مشاركة تساهمية', trap: 'وجود فلز وحده لا يحسم دائما', summary: 'انظر انتقال أم مشاركة',
    transferPrompt: 'CO2؟', transferOptions: ['تساهمية', 'أيونية', 'فلزية'], transferCorrect: 'تساهمية',
  },
  {
    id: 'bio_punnett', section: 'BIO',
    predictionPrompt: 'Aa x Aa متنحي؟', predictionOptions: ['ربع', 'نصف', 'كل'], predictionCorrect: 'ربع',
    scene: 'مربع بانيت 4 خانات',
    sliderLabel: 'عدد الأبناء', min: 4, max: 8, step: 1, start: 4, sliderEffect: 'العدد يتغير',
    checkPrompt: 'نسبة aa؟', checkOptions: ['25%', '50%', '75%'], checkCorrect: '25%',
    rule: 'المتنحي يحتاج نسختين', trap: 'الظاهر لا يعني نقي', summary: 'ارسم المربع؛عد الخانات',
    transferPrompt: 'AA x aa متنحي؟', transferOptions: ['صفر', 'ربع', 'نصف'], transferCorrect: 'صفر',
  },
  {
    id: 'bio_photosynthesis', section: 'BIO',
    predictionPrompt: 'ضوء أكثر أكسجين؟', predictionOptions: ['يزيد', 'يقل', 'يثبت'], predictionCorrect: 'يزيد',
    scene: 'نبات وشمس وفقاعات',
    sliderLabel: 'light', min: 1, max: 5, step: 1, start: 3, sliderEffect: 'الفقاعات تزيد',
    checkPrompt: 'ناتج البناء الضوئي؟', checkOptions: ['أكسجين وجلوكوز', 'ثاني أكسيد فقط', 'ماء فقط'], checkCorrect: 'أكسجين وجلوكوز',
    rule: 'ضوء+ماء+CO2 يعطي جلوكوز وأكسجين', trap: 'النبات يتنفس أيضا ليلا ونهارا', summary: 'الضوء عامل؛الأكسجين ناتج',
    transferPrompt: 'عامل يوقف العملية؟', transferOptions: ['ظلام', 'ماء', 'CO2'], transferCorrect: 'ظلام',
  },
  {
    id: 'bio_scientific', section: 'BIO',
    predictionPrompt: 'متغير مستقل تجربة ضوء ونمو؟', predictionOptions: ['الضوء', 'النمو', 'الماء الثابت'], predictionCorrect: 'الضوء',
    scene: 'نباتان ضوء مختلف ونمو',
    sliderLabel: 'light', min: 1, max: 5, step: 1, start: 3, sliderEffect: 'النمو يتغير',
    checkPrompt: 'المتغير التابع؟', checkOptions: ['النمو', 'الضوء', 'التربة'], checkCorrect: 'النمو',
    rule: 'المستقل نغيره التابع نقيسه', trap: 'الثوابت ليست مستقلة', summary: 'غير واحدا؛ثبت الباقي؛قارن',
    transferPrompt: 'ثابت التجربة؟', transferOptions: ['التربة', 'الضوء', 'النمو'], transferCorrect: 'التربة',
  },
  {
    id: 'quant_percent', section: 'QUANT',
    predictionPrompt: '٢٠٠ زادت ١٠٪ تصبح؟', predictionOptions: ['٢٢٠', '٢١٠', '٢٠٠'], predictionCorrect: '٢٢٠',
    scene: 'شريط سعر وزيادة',
    sliderLabel: 'النسبة', min: 10, max: 50, step: 10, start: 10, sliderEffect: 'السعر يتغير',
    checkPrompt: '١٠٠ نقصت ٢٠٪؟', checkOptions: ['٨٠', '٩٠', '١٢٠'], checkCorrect: '٨٠',
    rule: 'الزيادة تحسب من الأصل', trap: 'النقصان ثم الزيادة لا يعودان للأصل', summary: 'حدد الأصل أولا',
    transferPrompt: '٥٠ زادت ١٠٠٪؟', transferOptions: ['١٠٠', '٧٥', '٦٠'], transferCorrect: '١٠٠',
  },
  {
    id: 'quant_ratio', section: 'QUANT',
    predictionPrompt: 'نسبة ٢ إلى ٣ مجموع ١٠ الأول؟', predictionOptions: ['٤', '٦', '٥'], predictionCorrect: '٤',
    scene: 'أجزاء ملونة متناسبة',
    sliderLabel: 'المجموع', min: 10, max: 20, step: 5, start: 10, sliderEffect: 'الأجزاء تكبر',
    checkPrompt: 'مجموع ٢٠ الأول؟', checkOptions: ['٨', '١٢', '١٠'], checkCorrect: '٨',
    rule: 'اجمع الأجزاء واقسم المجموع', trap: 'ترتيب النسبة مهم', summary: 'قيمة الجزء أولا',
    transferPrompt: 'مجموع ١٥ الثاني؟', transferOptions: ['٩', '٦', '٥'], transferCorrect: '٩',
  },
  {
    id: 'quant_speed', section: 'QUANT',
    predictionPrompt: 'مسافة ١٢٠ زمن ساعتين سرعة؟', predictionOptions: ['٦٠', '٢٤٠', '٣٠'], predictionCorrect: '٦٠',
    scene: 'سيارة وطريق وعداد',
    sliderLabel: 'الزمن', min: 1, max: 4, step: 1, start: 2, sliderEffect: 'الوصول يتغير',
    checkPrompt: 'مسافة ١٨٠ زمن ٣ سرعة؟', checkOptions: ['٦٠', '٥٤٠', '٩٠'], checkCorrect: '٦٠',
    rule: 'السرعة مسافة على زمن', trap: 'المتوسط ليس جمع السرعتين', summary: 'وحد الوحدات أولا',
    transferPrompt: 'سرعة ٤٠ زمن ٣ مسافة؟', transferOptions: ['١٢٠', '٤٣', '١٣'], transferCorrect: '١٢٠',
  },
];
