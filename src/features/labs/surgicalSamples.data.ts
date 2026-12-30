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
    predictionPrompt: 'بسرعة إطلاق ثابتة على أرض مستوية، أي زاوية تعطي أكبر مدى أفقي؟', predictionOptions: ['30', '45', '60'], predictionCorrect: '45',
    scene: 'قذيفة ومسار منحنى وهدف',
    sliderLabel: 'زاوية الإطلاق بالدرجات (سرعة الإطلاق ثابتة 20 م/ث)', min: 15, max: 75, step: 5, start: 30, sliderEffect: 'المسار والمدى يتغيران',
    checkPrompt: 'احسب المدى عند الزاوية المختارة', checkOptions: ['41', '20', '0'], checkCorrect: '41',
    rule: 'عند ثبات سرعة الإطلاق وعلى أرض مستوية يكون المدى أكبر ما يمكن عند 45 درجة', trap: 'زاوية 90 تعطي أعلى ارتفاع لا أبعد مدى، وزاويتان متكاملتان مثل 30 و60 تعطيان المدى نفسه', summary: 'بسرعة إطلاق ثابتة وعلى أرض مستوية: 45 أبعد مدى، و30 و60 مداهما متساوٍ، و90 أعلى بلا مدى أفقي',
    transferPrompt: 'أطلق لاعب كرة بسرعة ثابتة بزاوية 30 فهبطت عند 35 مترًا، فبأي زاوية أخرى تهبط عند المسافة نفسها؟', transferOptions: ['60', '45', '75'], transferCorrect: '60',
  },
  {
    id: 'phys_circuits', section: 'PHYS',
    predictionPrompt: 'إذا زادت المقاومة الكلية في دائرة جهدها ثابت، فماذا يحدث للتيار؟', predictionOptions: ['يقل', 'يزيد', 'يثبت'], predictionCorrect: 'يقل',
    scene: 'دائرة توالٍ: بطارية 12 فولت ومصباح ومقاومة كلية',
    sliderLabel: 'المقاومة الكلية R بالأوم Ω، شاملة المصباح (جهد البطارية ثابت 12 فولت)', min: 2, max: 10, step: 2, start: 4, sliderEffect: 'سطوع المصباح يقل',
    checkPrompt: 'احسب التيار عند المقاومة المختارة', checkOptions: ['3', '48', '0.33'], checkCorrect: '3',
    rule: 'التيار يساوي الجهد مقسومًا على المقاومة، فإذا ثبت الجهد قل التيار كلما زادت المقاومة', trap: 'زيادة المقاومة لا تزيد التيار، ولا يتغير التيار إلا إذا تغير الجهد أو المقاومة فعلًا', summary: 'عند جهد ثابت العلاقة بين التيار والمقاومة عكسية، ووحدة المقاومة الأوم والتيار الأمبير',
    transferPrompt: 'مصباحان متماثلان على التوالي مقاومة كل منهما 6 أوم وبطارية 12 فولت، فما التيار؟', transferOptions: ['1', '2', '4'], transferCorrect: '1',
  },
  {
    id: 'phys_measurement', section: 'PHYS',
    predictionPrompt: 'كم مترًا تساوي مسافة قدرها 5 كيلومترات؟', predictionOptions: ['5000', '500', '50'], predictionCorrect: '5000',
    scene: 'مسطرة تحويل وحدات',
    sliderLabel: 'المسافة بالكيلومتر', min: 1, max: 5, step: 1, start: 3, sliderEffect: 'القيمة بالمتر تتغير',
    checkPrompt: 'حوّل المسافة المختارة إلى متر', checkOptions: ['5000', '500', '50'], checkCorrect: '5000',
    rule: 'الكيلومتر الواحد يساوي 1000 متر، فنضرب في 1000 عند التحويل من كيلومتر إلى متر', trap: 'الضرب في 100 خطأ شائع لأن السنتيمتر جزء من مئة من المتر، أما الكيلومتر فألف متر كاملة', summary: 'كيلو تعني ألفًا فالكيلومتر 1000 متر، وسنتي تعني جزءًا من مئة فالمتر 100 سنتيمتر',
    transferPrompt: 'طول ملعب 3500 متر، فكم يساوي بالكيلومتر؟', transferOptions: ['3.5', '35', '0.35'], transferCorrect: '3.5',
  },
  {
    id: 'math_derivative', section: 'MATH',
    predictionPrompt: 'ما ميل مماس المنحنى y = x² عند x = 3؟', predictionOptions: ['6', '9', '3'], predictionCorrect: '6',
    scene: 'منحنى ومماس متحرك',
    sliderLabel: 'موضع النقطة x على المنحنى', min: 1, max: 3, step: 1, start: 2, sliderEffect: 'المماس يميل أكثر',
    checkPrompt: 'احسب ميل المماس عند النقطة المختارة', checkOptions: ['4', '4.5', '2'], checkCorrect: '4',
    rule: 'مشتقة x تربيع هي 2x، وهي ميل المماس عند النقطة، فيكبر الميل كلما ابتعدت النقطة عن الصفر يمينًا', trap: 'قيمة الدالة عند النقطة ليست ميلها؛ عند x = 3 قيمة الدالة 9 أما الميل فهو 6', summary: 'اشتق أولًا ثم عوّض بقيمة x، والمشتقة تقيس ميل المماس لا ارتفاع المنحنى',
    transferPrompt: 'منحنى آخر معادلته y = x^3، فما ميل مماسه عند x = 2؟', transferOptions: ['12', '8', '6'], transferCorrect: '12',
  },
  {
    id: 'math_reflection', section: 'MATH',
    predictionPrompt: 'ما صورة النقطة (3, 4) بالانعكاس حول محور x؟', predictionOptions: ['(3, -4)', '(-3, 4)', '(4, 3)'], predictionCorrect: '(3, -4)',
    scene: 'مستوى إحداثي ونقطة وصورتها',
    sliderLabel: 'إحداثي x للنقطة (و y ثابتة 4)', min: 1, max: 4, step: 1, start: 3, sliderEffect: 'النقطة تتحرك وصورتها',
    checkPrompt: 'ما صورة النقطة المختارة بالانعكاس حول محور x؟', checkOptions: ['(3, -4)', '(-3, 4)', '(4, 3)'], checkCorrect: '(3, -4)',
    rule: 'الانعكاس حول محور x يبقي x كما هي ويعكس إشارة y فقط', trap: 'تبديل موضعي الإحداثيين خطأ، وعكس إشارة x هو الانعكاس حول محور y لا حول محور x', summary: 'حول محور x تنعكس إشارة y، وحول محور y تنعكس إشارة x، والمسافة عن المحور تبقى كما هي',
    transferPrompt: 'نقطة صورتها بالانعكاس حول محور y هي (-5, 2)، فما النقطة الأصلية؟', transferOptions: ['(5, 2)', '(-5, -2)', '(2, -5)'], transferCorrect: '(5, 2)',
  },
  {
    id: 'math_limits', section: 'MATH',
    predictionPrompt: 'ما نهاية (x² − 1) / (x − 1) عندما تقترب x من 1؟', predictionOptions: ['2', '1', '0'], predictionCorrect: '2',
    scene: 'منحنى يقترب من نقطة مفرغة',
    sliderLabel: 'قيمة x المقتربة من 1 (لا تساويها)', min: 0, max: 2, step: 0.25, start: 0.5, sliderEffect: 'كلما اقتربت x من 1 اقتربت قيمة الدالة من 2',
    checkPrompt: 'ما قيمة x + 1 عند قيمة x المختارة؟', checkOptions: ['1.5', '0.5', '2.5'], checkCorrect: '1.5',
    rule: 'حلّل البسط واختصر العامل المشترك ثم عوّض، فالدالة تساوي x + 1 في كل نقطة عدا x = 1 حيث توجد فجوة', trap: 'التعويض المباشر يعطي صفرًا على صفر وهو غير معرّف، لكن النهاية موجودة لأننا نقترب ولا نصل', summary: 'النهاية تصف الاقتراب لا القيمة عند النقطة نفسها، وقيمة النهاية هنا 2 رغم أن الدالة غير معرّفة عند 1',
    transferPrompt: 'ما نهاية (x² − 9) / (x − 3) عندما تقترب x من 3؟', transferOptions: ['6', '3', '0'], transferCorrect: '6',
  },
  {
    id: 'chem_isotopes', section: 'CHEM',
    predictionPrompt: 'إذا زاد نيوترون واحد في نواة الكربون فماذا يحدث للعدد الكتلي؟', predictionOptions: ['يزيد', 'يقل', 'يثبت'], predictionCorrect: 'يزيد',
    scene: 'نواة بروتونات ونيوترونات',
    sliderLabel: 'عدد النيوترونات N (البروتونات ثابتة 6)', min: 6, max: 8, step: 1, start: 7, sliderEffect: 'كل نيوترون يزيد العدد الكتلي واحدًا ويبقى العنصر كربونًا',
    checkPrompt: 'احسب العدد الكتلي A عند عدد النيوترونات المختار', checkOptions: ['12', '6', '18'], checkCorrect: '12',
    rule: 'العدد الكتلي A يساوي عدد البروتونات Z زائد عدد النيوترونات N', trap: 'تغيّر النيوترونات يصنع نظيرًا للعنصر نفسه، أما تغيّر البروتونات فيغيّر العنصر ذاته', summary: 'هوية العنصر بعدد بروتوناته، والنظائر تختلف في النيوترونات والعدد الكتلي فقط',
    transferPrompt: 'ذرة عددها الكتلي 23 وبروتوناتها 11، فكم نيوترونًا فيها؟', transferOptions: ['12', '11', '34'], transferCorrect: '12',
  },
  {
    id: 'chem_ph', section: 'CHEM',
    predictionPrompt: 'كلما كان المحلول أقوى حموضة، فكيف تكون قيمة الرقم الهيدروجيني؟', predictionOptions: ['أقل', 'أكبر', 'ثابتة'], predictionCorrect: 'أقل',
    scene: 'كأس محلول ومقياس ملون من صفر إلى أربعة عشر',
    sliderLabel: 'الرقم الهيدروجيني', min: 1, max: 14, step: 0.5, start: 7, sliderEffect: 'اللون يتغير',
    checkPrompt: 'ما تصنيف المحلول عند القيمة والحرارة المختارتين؟', checkOptions: ['حمضي', 'قاعدي', 'متعادل'], checkCorrect: 'حمضي',
    rule: 'أقل من نقطة التعادل حمضي وأكبر منها قاعدي، ونقطة التعادل 7 عند حرارة الغرفة فقط', trap: 'المقياس لوغاريتمي: الفرق درجة واحدة يعني عشرة أضعاف تركيز أيونات الهيدروجين لا فرقًا بسيطًا، وسبعة ليست تعادلًا في كل حرارة', summary: 'كل درجة على المقياس عشرة أضعاف، فمحلول درجته 3 أقوى حموضة مئة مرة من محلول درجته 5',
    transferPrompt: 'عصير ليمون درجته 2 وخل درجته 3، فكم مرة تركيز أيونات الهيدروجين في الليمون أكبر؟', transferOptions: ['عشر مرات', 'مرة ونصف', 'مئة مرة'], transferCorrect: 'عشر مرات',
  },
  {
    id: 'chem_bonds', section: 'CHEM',
    predictionPrompt: 'ما نوع الرابطة في ملح الطعام NaCl؟', predictionOptions: ['أيونية', 'تساهمية', 'فلزية'], predictionCorrect: 'أيونية',
    scene: 'ذرتان عامتان: انتقال إلكترون أو مشاركة بحسب فرق السالبية',
    sliderLabel: 'فرق السالبية الكهربية بين الذرتين', min: 0, max: 3, step: 0.5, start: 2.5, sliderEffect: 'فرق كبير انتقال أيوني، ومتوسط مشاركة قطبية، وصغير جدًا مشاركة غير قطبية',
    checkPrompt: 'عند فرق السالبية المختار، ما نوع الرابطة المتوقعة؟', checkOptions: ['أيونية', 'تساهمية', 'فلزية'], checkCorrect: 'أيونية',
    rule: 'فرق سالبية نحو 1.7 فأكثر غالبًا أيوني كملح الطعام Na⁺Cl⁻، وبين 0.4 و1.7 تساهمي قطبي كروابط الماء، وأقل من 0.4 تساهمي غير قطبي تقريبًا؛ والحدود تقريبية لا قاطعة', trap: 'وجود فلز وحده لا يحسم دائمًا، فبعض مركبات الفلزات تساهمية، والحكم لفرق السالبية وسلوك الإلكترونات', summary: 'انظر: هل انتقل الإلكترون أم تشاركته الذرتان؟ ملح الطعام Na⁺Cl⁻ انتقال إلكترون واحد، والماء H₂O مشاركة قطبية',
    transferPrompt: 'غاز الميثان CH₄ فرق السالبية بين الكربون والهيدروجين صغير، فما رابطته؟', transferOptions: ['تساهمية', 'أيونية', 'فلزية'], transferCorrect: 'تساهمية',
  },
  {
    id: 'bio_punnett', section: 'BIO',
    predictionPrompt: 'عند تزاوج أبوين هجينين Aa × Aa، ما احتمال أن يكون الابن متنحي الطراز الجيني aa؟', predictionOptions: ['الربع', 'النصف', 'الكل'], predictionCorrect: 'الربع',
    scene: 'مربع بانيت 4 خانات',
    sliderLabel: 'عدد الأبناء المتوقع حسابه', min: 4, max: 12, step: 4, start: 8, sliderEffect: 'النسبة المتوقعة ثابتة، والعدد المتوقع يتغير مع العدد الكلي',
    checkPrompt: 'كم ابنًا متنحيًا نتوقع من العدد المختار؟', checkOptions: ['1', '2', '3'], checkCorrect: '1',
    rule: 'كل خانة في المربع احتمالها الربع، فاحتمال المتنحي aa ربع في كل ولادة', trap: 'الاحتمال توقع لا وعد: قد يأتي أربعة أبناء بلا متنحٍ واحد، والظاهر بصفة سائدة قد يكون هجينًا حاملًا للمتنحية', summary: 'ارسم المربع وعدّ الخانات، وتذكّر أن النسبة احتمال لكل ابن لا عددًا مضمونًا في الأسرة الواحدة',
    transferPrompt: 'أب هجين Aa وأم نقية متنحية aa، فما احتمال ابن متنحٍ؟', transferOptions: ['النصف', 'الربع', 'صفر'], transferCorrect: 'النصف',
  },
  {
    id: 'bio_photosynthesis', section: 'BIO',
    predictionPrompt: 'إذا زادت شدة الضوء على نبات مائي، فماذا يحدث لمعدل فقاعات الأكسجين قبل حد الثبات؟', predictionOptions: ['يزيد', 'يقل', 'يثبت'], predictionCorrect: 'يزيد',
    scene: 'نبات مائي في حوض ماء وفقاعات أكسجين',
    sliderLabel: 'شدة الضوء بوحدات نسبية', min: 1, max: 6, step: 1, start: 2, sliderEffect: 'فقاعات الأكسجين تزيد مع الضوء حتى تثبت عند حد أعلى',
    checkPrompt: 'كم فقاعة أكسجين في الدقيقة عند شدة الضوء المختارة؟', checkOptions: ['6', '3', '12'], checkCorrect: '6',
    rule: 'الضوء والماء وثاني أكسيد الكربون تنتج الجلوكوز والأكسجين، ويزيد المعدل مع الضوء حتى يثبت عند حد أعلى', trap: 'النبات يتنفس ليلًا ونهارًا أيضًا، ففقاعات الأكسجين صافي ما يخرج لا كل ما ينتج', summary: 'الضوء عامل محدد حتى حد الثبات، والأكسجين ناتج يقاس بالفقاعات في الدقيقة',
    transferPrompt: 'ورقة بيضاء بلا كلوروفيل في ضوء قوي وماء وثاني أكسيد كربون، فهل يحدث بناء ضوئي؟', transferOptions: ['لا، لغياب الكلوروفيل', 'نعم بالمعدل نفسه', 'نعم أسرع'], transferCorrect: 'لا، لغياب الكلوروفيل',
  },
  {
    id: 'bio_scientific', section: 'BIO',
    predictionPrompt: 'في تجربة أثر الضوء في نمو النبات، ما المتغير المستقل؟', predictionOptions: ['الضوء', 'النمو', 'الماء الثابت'], predictionCorrect: 'الضوء',
    scene: 'مجموعتا نباتات: ضابطة وتجريبية تحت ضوء مختلف',
    sliderLabel: 'شدة ضوء النبات التجريبي بوحدات نسبية', min: 1, max: 5, step: 1, start: 3, sliderEffect: 'نمو النبات التجريبي يتغير وبقي الضابط عند شدة واحدة',
    checkPrompt: 'كم سنتيمترًا نما النبات التجريبي عند الشدة المختارة؟', checkOptions: ['6.5', '3', '2'], checkCorrect: '6.5',
    rule: 'المتغير المستقل هو الضوء الذي نغيّره، والتابع هو النمو بالسنتيمتر الذي نقيسه، والتربة والماء ثابتان', trap: 'الثوابت ليست متغيرات مستقلة، وبلا نبات ضابط لا نعرف هل النمو من الضوء أم من غيره', summary: 'غيّر عاملًا واحدًا، وثبّت الباقي، وقارن بنبات ضابط، ثم قس النمو بوحدة واضحة',
    transferPrompt: 'في تجربة أثر كمية الماء في النمو، ما المتغير المستقل؟', transferOptions: ['كمية الماء', 'طول النبات', 'نوع التربة الثابت'], transferCorrect: 'كمية الماء',
  },
  {
    id: 'quant_percent', section: 'QUANT',
    predictionPrompt: '٢٠٠ زادت ١٠٪ تصبح؟', predictionOptions: ['٢٢٠', '٢١٠', '٢٠٠'], predictionCorrect: '٢٢٠',
    scene: 'شريط سعر وزيادة',
    sliderLabel: 'نسبة الزيادة بالمئة (السعر الأصلي ٢٠٠ ريال)', min: 5, max: 50, step: 5, start: 20, sliderEffect: 'السعر يتغير',
    checkPrompt: 'ما السعر الجديد عند نسبة الزيادة المختارة؟', checkOptions: ['٢٢٠', '٢١٠', '٢٠٠'], checkCorrect: '٢٢٠',
    rule: 'الزيادة تحسب من السعر الأصلي: اضرب الأصل في النسبة ثم أضف الناتج إلى الأصل', trap: 'زيادتان متتاليتان لا تجمعان جمعًا بسيطًا: سعر ١٠٠ زاد ١٠٪ صار ١١٠ ثم زاد ١٠٪ من ١١٠ صار ١٢١ لا ١٢٠', summary: 'حدّد الأصل أولًا، وكل نسبة جديدة تحسب من القيمة الحالية لا من الأصل الأول',
    transferPrompt: 'سلعة بمئة ريال خُصم منها ٢٠٪ ثم أضيفت ضريبة ١٥٪ على السعر بعد الخصم، فكم تدفع؟', transferOptions: ['٩٢', '٩٥', '٨٥'], transferCorrect: '٩٢',
  },
  {
    id: 'quant_ratio', section: 'QUANT',
    predictionPrompt: 'إذا قُسّم مجموع قدره ١٠ بنسبة ٢ إلى ٣، فما قيمة الجزء الأول؟', predictionOptions: ['٤', '٦', '٥'], predictionCorrect: '٤',
    scene: 'أجزاء ملونة متناسبة',
    sliderLabel: 'المجموع الكلي (النسبة ٢ إلى ٣)', min: 10, max: 25, step: 5, start: 15, sliderEffect: 'الأجزاء تكبر',
    checkPrompt: 'ما قيمة الجزء الأول عند المجموع المختار؟', checkOptions: ['٤', '٦', '٥'], checkCorrect: '٤',
    rule: 'اجمع أجزاء النسبة واقسم المجموع عليها لتعرف قيمة الجزء الواحد ثم اضرب', trap: 'ترتيب النسبة مهم: الأول صاحب الجزأين لا الثلاثة، وقلب الترتيب يقلب الإجابة', summary: 'قيمة الجزء الواحد أولًا، ثم نصيب كل طرف بعدد أجزائه',
    transferPrompt: 'قسّم ٢٤٠ ريالًا بين شخصين بنسبة ٣ إلى ٥، فكم نصيب الثاني؟', transferOptions: ['١٥٠', '٩٠', '١٢٠'], transferCorrect: '١٥٠',
  },
  {
    id: 'quant_speed', section: 'QUANT',
    predictionPrompt: 'سيارة قطعت ١٢٠ كيلومترًا في ساعتين، فما سرعتها المتوسطة؟', predictionOptions: ['٦٠', '٢٤٠', '٣٠'], predictionCorrect: '٦٠',
    scene: 'سيارة وطريق وعداد مسافة',
    sliderLabel: 'الزمن بالساعات (المسافة ثابتة ١٢٠ كيلومترًا)', min: 1, max: 4, step: 1, start: 2, sliderEffect: 'الوصول يتغير',
    checkPrompt: 'ما السرعة عند الزمن المختار؟', checkOptions: ['٦٠', '٢٤٠', '٣٠'], checkCorrect: '٦٠',
    rule: 'السرعة تساوي المسافة مقسومة على الزمن، فإذا ثبتت المسافة قلّت السرعة كلما زاد الزمن', trap: 'متوسط السرعة ليس متوسط السرعتين حسابيًا: ذهاب بسرعة ٦٠ وعودة بسرعة ٤٠ على المسافة نفسها متوسطه ٤٨ لا ٥٠', summary: 'وحّد الوحدات أولًا كيلومترًا وساعة، واحسب المتوسط من المسافة الكلية على الزمن الكلي',
    transferPrompt: 'سيارة قطعت ٩٠ كيلومترًا في ساعة ونصف، فما سرعتها المتوسطة؟', transferOptions: ['٦٠', '٤٥', '١٣٥'], transferCorrect: '٦٠',
  },
];
