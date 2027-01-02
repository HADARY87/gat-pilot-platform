import type { FoundationLesson } from '../features/dashboard/SkillCapsuleJourney';
import { classifyStepBucket, type StepBucketKey } from './stepSections';

/**
 * Per-skill STEP capsule content: 36 skills
 * (Reading 19, Grammar 9, Listening 3, Compositional Analysis 5).
 *
 * Skills live in the database (slug + title_ar), so each capsule carries
 * English/Arabic match keywords; the resolver scores them against the
 * skill slug/title and returns null when nothing matches, letting the
 * caller fall back to the 4 bundle templates in stepFoundationSamples.ts.
 * Language convention matches the existing capsules: Arabic explanation,
 * English examples/questions.
 */
export interface StepCapsule {
  key: string;
  bucket: StepBucketKey;
  titleEn: string;
  keywords: string[];
  lesson: FoundationLesson;
}

type CapsuleRow = [
  key: string,
  bucket: StepBucketKey,
  titleEn: string,
  titleAr: string,
  keywords: string[],
  coreRule: string,
  pattern: string,
  problem: string,
  steps: string[],
  workedExample: string,
  finalAnswer: string,
  commonTrap: string,
  shortcut: string,
];

const ROWS: CapsuleRow[] = [
  // ───────────────────────── Reading (19) ─────────────────────────
  [
    'reading-main-idea', 'reading', 'Main Idea', 'الفكرة الرئيسة (Main Idea)',
    ['main idea', 'main-idea', 'الفكرة الرئيسة', 'الفكرة الرئيسية', 'فكرة رئيسة', 'central idea'],
    'الفكرة الرئيسة هي الجملة التي تشمل معظم جمل الفقرة، لا تفصيلة وردت مرة واحدة. اقرأ أول جملة وآخر جملة، ثم اسأل: عن ماذا تتحدث الفقرة كلها؟',
    'Main Idea = topic + what the author says about it',
    'Passage: "Solar panels cut electricity bills, reduce carbon emissions, and can last 25 years." What is the main idea? (A) Panels last 25 years (B) Solar energy has long-term economic and environmental benefits (C) Electricity is expensive (D) Carbon emissions are rising',
    ['الموضوع: الطاقة الشمسية، وكل الجمل تعدّد فوائدها.', 'الخيار (A) تفصيلة واحدة فقط، و(C) و(D) لم يركّز عليهما النص.', 'الخيار (B) يشمل الفوائد كلها: مالية وبيئية وطويلة الأمد.'],
    'الإجابة (B) لأنها الوحيدة التي تغطي الجمل الثلاث معاً، بينما (A) جزء صغير من النص.',
    '(B) Solar energy has long-term economic and environmental benefits',
    'اختيار خيار ضيّق جداً (تفصيلة واحدة) أو واسع جداً (معلومة عامة خارج تركيز القطعة).',
    'اسأل: ما الجملة التي لو حذفتَها لانهارت الفقرة؟ هذه هي الفكرة الرئيسة.',
  ],
  [
    'reading-supporting-details', 'reading', 'Supporting Details', 'التفاصيل الداعمة (Supporting Details)',
    ['supporting detail', 'detail question', 'details', 'التفاصيل', 'تفاصيل داعمة', 'according to the passage'],
    'أسئلة التفاصيل (According to the passage...) إجابتها موجودة حرفياً أو بصياغة قريبة في سطر محدد. حدّد الكلمة المفتاحية في السؤال ثم امسح النص بحثاً عنها أو عن مرادفها.',
    'Keyword in question → find the same idea in the text → match, do not guess',
    'Passage: "The library opens at 8 a.m. on weekdays but at 10 a.m. on Fridays." According to the passage, when does the library open on Fridays? (A) 8 a.m. (B) 9 a.m. (C) 10 a.m. (D) It is closed',
    ['الكلمة المفتاحية: Fridays.', 'في النص: on Fridays يقابلها 10 a.m. بعد كلمة but.', 'إذن الإجابة (C)، و8 a.m. خاصة بأيام الأسبوع.'],
    'الإجابة (C) لأن النص يذكرها صراحة؛ لا تحتاج أي استنتاج خارجي.',
    '(C) 10 a.m.',
    'اختيار أول رقم أو وقت يظهر في النص دون قراءة بقية الجملة بعد but.',
    'ضع إصبعك على السطر الذي فيه الكلمة المفتاحية واقرأ الجملة كاملة قبل الاختيار.',
  ],
  [
    'reading-inference', 'reading', 'Inference', 'الاستنتاج (Inference)',
    ['inference', 'infer', 'implied', 'implies', 'الاستنتاج', 'استنتاج', 'يُستنتج', 'ضمني'],
    'الاستنتاج (Inference) معلومة غير مكتوبة حرفياً لكن النص يدلّ عليها بدليل. اجمع دليلين من النص واسأل: ما الذي يجب أن يكون صحيحاً بناءً عليهما؟',
    'Text evidence + logic = inference (must be supported, never invented)',
    'Passage: "Sara checked her watch three times and kept looking at the door." What can be inferred about Sara? (A) She was waiting for someone (B) Her watch was broken (C) She wanted to leave the city (D) She had lost her keys',
    ['الدليل: تنظر إلى ساعتها وإلى الباب مراراً.', 'هذا سلوك من ينتظر شخصاً أو موعداً.', 'بقية الخيارات لا دليل عليها في النص.'],
    'الإجابة (A) لأنها الاستنتاج الوحيد المدعوم بالدليلين المذكورين.',
    '(A) She was waiting for someone',
    'اختيار استنتاج ممكن في الحياة لكن لا دليل عليه في القطعة.',
    'إذا لم تستطع الإشارة إلى كلمات في النص تدعم خيارك، فهو ليس استنتاجاً صحيحاً.',
  ],
  [
    'reading-vocabulary-context', 'reading', 'Vocabulary in Context', 'المفردات في السياق (Vocabulary in Context)',
    ['vocabulary in context', 'vocab', 'word meaning', 'meaning of the word', 'المفردات في السياق', 'معنى الكلمة', 'مفردات'],
    'معنى الكلمة في السياق يُستخرج من الجملة حولها لا من حفظك السابق: ابحث عن مرادف أو ضد أو مثال يشرحها، ثم عوّض كل خيار مكانها واختر الأنسب.',
    'Replace the word with each option → the sentence must keep the same meaning',
    '"The instructions were so ambiguous that nobody knew what to do." The word "ambiguous" is closest in meaning to: (A) clear (B) unclear (C) long (D) difficult',
    ['النتيجة: nobody knew what to do تدل على الغموض.', 'عوّض: instructions were so unclear — المعنى يستقيم.', 'clear ضد المعنى، وlong/difficult لا يفسّران النتيجة.'],
    'الإجابة (B) unclear لأن سياق النتيجة يفرض معنى الغموض.',
    '(B) unclear',
    'اختيار المعنى المشهور للكلمة رغم أن السياق يستعملها بمعنى آخر.',
    'غطِّ الكلمة بإصبعك وتوقّع معناها من الجملة قبل النظر إلى الخيارات.',
  ],
  [
    'reading-pronoun-reference', 'reading', 'Pronoun Reference', 'مرجع الضمير (Pronoun Reference)',
    ['pronoun reference', 'reference', 'pronoun', 'مرجع الضمير', 'الضمير يعود', 'يعود على'],
    'الضمير (it / they / this / which) يعود عادة على أقرب اسم مناسب قبله يوافقه في العدد. ارجع للجملة السابقة وجرّب وضع كل خيار مكان الضمير.',
    'Pronoun → nearest matching noun before it (same number: it=singular, they=plural)',
    '"The museum bought new paintings. They will be shown next month." The word "They" refers to: (A) the museum (B) new paintings (C) next month (D) visitors',
    ['They ضمير جمع، فيحتاج اسماً جمعاً قبله.', 'الاسم الجمع الوحيد: new paintings.', 'museum مفرد فلا يصلح مرجعاً لـ They.'],
    'الإجابة (B) لأن التوافق في العدد والسياق (تُعرض اللوحات) يؤكدانها.',
    '(B) new paintings',
    'اختيار فاعل الجملة السابقة رغم اختلاف العدد (مفرد مقابل جمع).',
    'افحص العدد أولاً: it للمفرد وthey للجمع، فيسقط خياران فوراً غالباً.',
  ],
  [
    'reading-author-purpose-tone', 'reading', 'Author Purpose & Tone', 'هدف الكاتب ونبرته (Purpose & Tone)',
    ['author purpose', 'purpose', 'tone', 'attitude', 'هدف الكاتب', 'نبرة الكاتب', 'غرض الكاتب', 'موقف الكاتب'],
    'هدف الكاتب (Purpose) واحد من ثلاثة غالباً: إخبار (inform)، إقناع (persuade)، ترفيه (entertain). النبرة (Tone) تُعرف من كلماته المشحونة: مدح، نقد، سخرية، حياد.',
    'Inform = facts | Persuade = opinion + should/must | Entertain = story/humor',
    '"You should recycle every bottle. It is easy, and it saves our planet." The author purpose is mainly to: (A) inform (B) persuade (C) entertain (D) describe a place',
    ['وجود should وأمر مباشر للقارئ علامة إقناع.', 'لا توجد حقائق محايدة كثيرة ولا قصة.', 'إذن الهدف persuade.'],
    'الإجابة (B) لأن الكاتب يطلب من القارئ فعلاً محدداً ويبرّره.',
    '(B) persuade',
    'الخلط بين inform وpersuade: وجود رأي أو طلب فعل يعني إقناعاً لا إخباراً.',
    'ابحث عن should / must / we need to؛ وجودها يعني persuade غالباً.',
  ],
  [
    'reading-skimming', 'reading', 'Skimming for Gist', 'القراءة السريعة للفكرة العامة (Skimming)',
    ['skimming', 'skim', 'gist', 'القراءة السريعة', 'الفكرة العامة', 'تصفح'],
    'التصفح السريع (Skimming) قراءة العنوان وأول جملة من كل فقرة فقط لأخذ الفكرة العامة في ثوانٍ، دون التوقف عند التفاصيل والأرقام.',
    'Skimming = title + first sentence of each paragraph (30 seconds)',
    'A passage begins: "Online courses have changed how students learn. They save time, cost less, and can be taken anywhere." The passage is mainly about: (A) the history of schools (B) benefits of online courses (C) how to buy a computer (D) famous universities',
    ['أول جملة تحدد الموضوع: Online courses.', 'بقية الجمل تعدّد مزايا: وقت وتكلفة ومكان.', 'إذن الفكرة العامة هي مزايا الدورات عبر الإنترنت.'],
    'الإجابة (B) وصلنا إليها من أول جملتين دون قراءة التفاصيل.',
    '(B) benefits of online courses',
    'إضاعة الوقت في قراءة كل كلمة قبل معرفة نوع السؤال.',
    'في أول ٣٠ ثانية: العنوان + أول جملة من كل فقرة، ثم انتقل للأسئلة.',
  ],
  [
    'reading-scanning', 'reading', 'Scanning for Specific Information', 'المسح بحثاً عن معلومة (Scanning)',
    ['scanning', 'scan', 'specific information', 'المسح', 'بحث عن معلومة', 'معلومة محددة'],
    'المسح (Scanning) بحث بصري سريع عن معلومة واحدة محددة: رقم، اسم، تاريخ، مكان. لا تقرأ الجمل، بل دع عينك تقفز حتى تجد شكل المعلومة المطلوبة.',
    'Scanning = eyes jump to numbers / names / dates only',
    'Passage mentions: "The course starts on March 3, costs 500 riyals, and ends on April 10." How much does the course cost? (A) 300 riyals (B) 500 riyals (C) 10 riyals (D) 3 riyals',
    ['المطلوب سعر، فابحث عن رقم بجانبه riyals.', 'النص: costs 500 riyals.', 'الأرقام الأخرى تواريخ لا أسعار.'],
    'الإجابة (B) لأنها الرقم الوحيد المرتبط بكلمة costs.',
    '(B) 500 riyals',
    'اختيار أي رقم يظهر في النص دون ربطه بما يسأل عنه السؤال.',
    'حدّد شكل الإجابة قبل البحث: رقم؟ اسم؟ تاريخ؟ ثم امسح بحثاً عن هذا الشكل فقط.',
  ],
  [
    'reading-paragraph-function', 'reading', 'Paragraph Function & Organization', 'وظيفة الفقرة وتنظيم النص (Organization)',
    ['paragraph function', 'organization', 'organisation', 'text structure', 'وظيفة الفقرة', 'تنظيم النص', 'بنية النص'],
    'لكل فقرة وظيفة: تقديم، شرح، مثال، مقارنة، حل، خاتمة. كلمات الربط في أول الفقرة تكشف وظيفتها: For example = مثال، However = تعارض، In conclusion = خاتمة.',
    'For example → example | However → contrast | Therefore → result | Finally → conclusion',
    'Paragraph 2 begins: "For instance, one school saved 30% of its water bill." The function of this paragraph is to: (A) give an example (B) state the conclusion (C) introduce a problem (D) compare two schools',
    ['بداية الفقرة For instance تعني: على سبيل المثال.', 'المحتوى حالة واحدة محددة تدعم فكرة سابقة.', 'إذن الوظيفة إعطاء مثال.'],
    'الإجابة (A) لأن أداة الربط والمحتوى معاً يدلان على المثال.',
    '(A) give an example',
    'الحكم من موضوع الفقرة وحده دون الانتباه لأداة الربط في أولها.',
    'اقرأ أول ثلاث كلمات من الفقرة؛ غالباً تحسم وظيفتها.',
  ],
  [
    'reading-sequence', 'reading', 'Sequence of Events', 'تسلسل الأحداث (Sequence)',
    ['sequence', 'order of events', 'chronolog', 'تسلسل', 'ترتيب الأحداث', 'الترتيب الزمني'],
    'أسئلة التسلسل تتبع كلمات الزمن: first, then, after that, finally، وأيضاً التواريخ. رتّب الأحداث كما وردت في النص لا كما تتوقعها منطقياً.',
    'first → then / next → after that → finally',
    '"First, mix the flour and water. Then add the eggs. Finally, bake for 20 minutes." What should you do after adding the eggs? (A) Mix the flour (B) Bake the mixture (C) Add water (D) Buy eggs',
    ['كلمة Then تسبق add the eggs.', 'الخطوة التالية تبدأ بـ Finally: bake.', 'إذن بعد البيض يأتي الخَبز.'],
    'الإجابة (B) لأن Finally تشير إلى الخطوة الأخيرة بعد البيض.',
    '(B) Bake the mixture',
    'ترتيب الخطوات بمنطقك الخاص بدل ترتيب النص وكلمات الزمن فيه.',
    'ضع خطاً تحت كلمات الزمن أولاً، فهي خريطة الترتيب كاملة.',
  ],
  [
    'reading-cause-effect', 'reading', 'Cause & Effect', 'السبب والنتيجة في القراءة (Cause & Effect)',
    ['cause and effect', 'cause-effect', 'سبب ونتيجة', 'السبب والنتيجة', 'علاقة سببية'],
    'السبب يجيب عن Why؟ والنتيجة تجيب عن What happened؟ كلمات السبب: because, due to, since. كلمات النتيجة: so, therefore, as a result.',
    'because / due to = cause | so / therefore / as a result = effect',
    '"Because the road was flooded, the school closed for two days." Why did the school close? (A) It was a holiday (B) The road was flooded (C) Teachers were absent (D) It was Friday',
    ['السؤال Why يطلب السبب.', 'بعد Because يأتي السبب: the road was flooded.', 'إغلاق المدرسة هو النتيجة لا السبب.'],
    'الإجابة (B) لأن Because تقدّم السبب مباشرة.',
    '(B) The road was flooded',
    'الخلط بين السبب والنتيجة واختيار النتيجة عند سؤال Why.',
    'ضع علامة (C) فوق السبب و(E) فوق النتيجة قبل قراءة الخيارات.',
  ],
  [
    'reading-compare-contrast', 'reading', 'Compare & Contrast', 'المقارنة والتقابل (Compare & Contrast)',
    ['compare', 'contrast', 'comparison', 'المقارنة', 'مقارنة وتقابل', 'أوجه الشبه والاختلاف'],
    'المقارنة تبحث عن الشبه (similarly, both, like) والتقابل عن الاختلاف (however, unlike, while, but). حدّد أولاً: هل يسأل السؤال عن شبه أم اختلاف؟',
    'both / similarly / like = similarity | however / unlike / while = difference',
    '"Unlike buses, trains are rarely delayed by traffic." How are trains different from buses? (A) They are slower (B) Traffic rarely delays them (C) They carry fewer people (D) They are cheaper',
    ['Unlike تعلن اختلافاً بين القطارات والحافلات.', 'الاختلاف المذكور: القطارات نادراً ما تتأخر بسبب المرور.', 'بقية الخيارات غير مذكورة.'],
    'الإجابة (B) لأنها الاختلاف الوحيد المصرح به بعد Unlike.',
    '(B) Traffic rarely delays them',
    'اختيار صفة مذكورة في النص لكنها ليست وجه المقارنة المطلوب.',
    'ابحث عن unlike / however / while؛ ما بعدها هو وجه الاختلاف غالباً.',
  ],
  [
    'reading-fact-opinion', 'reading', 'Fact vs Opinion', 'الحقيقة والرأي (Fact vs Opinion)',
    ['fact and opinion', 'fact vs opinion', 'opinion', 'الحقيقة والرأي', 'حقيقة ورأي', 'رأي الكاتب'],
    'الحقيقة (Fact) يمكن التحقق منها برقم أو تاريخ أو قياس. الرأي (Opinion) فيه حكم شخصي: best, beautiful, should, I think، ولا يمكن إثباته.',
    'Fact = can be proven (numbers/dates) | Opinion = judgment words (best/should/think)',
    'Which sentence is an opinion? (A) Riyadh is the capital of Saudi Arabia. (B) The museum opens at 9 a.m. (C) This is the most beautiful museum in the city. (D) The museum has three floors.',
    ['(A) و(B) و(D) معلومات قابلة للتحقق.', '(C) فيها most beautiful وهو حكم ذوقي.', 'إذن (C) رأي.'],
    'الإجابة (C) لأن الجمال حكم شخصي لا يُقاس ولا يُثبت.',
    '(C) This is the most beautiful museum in the city.',
    'اعتبار الجملة الطويلة أو الرسمية حقيقة رغم احتوائها حكماً شخصياً.',
    'ابحث عن best / most / should / I believe؛ وجودها يعني رأياً غالباً.',
  ],
  [
    'reading-best-title', 'reading', 'Best Title / Heading', 'العنوان الأنسب (Best Title)',
    ['best title', 'title', 'heading', 'العنوان الأنسب', 'عنوان مناسب', 'أفضل عنوان'],
    'العنوان الأنسب يلخّص الفكرة الرئيسة في كلمات قليلة: لا يذكر تفصيلة واحدة، ولا يكون أعمّ من النص. عاملْه كسؤال فكرة رئيسة بصيغة قصيرة.',
    'Best title = main idea in a few words (not one detail, not too general)',
    'Passage about how walking 30 minutes daily improves heart health, mood, and sleep. Best title? (A) The History of Walking (B) Health Benefits of Daily Walking (C) How to Sleep Well (D) Sports Around the World',
    ['النص يعدّد فوائد صحية للمشي اليومي.', '(C) تفصيلة واحدة، و(A) و(D) أوسع أو خارج النص.', '(B) يغطي الموضوع والفوائد معاً.'],
    'الإجابة (B) لأنها العنوان الوحيد الشامل لموضوع القطعة كله.',
    '(B) Health Benefits of Daily Walking',
    'اختيار عنوان جذاب يذكر تفصيلة لافتة واحدة فقط.',
    'حوّل كل عنوان إلى جملة واسأل: هل تصلح فكرة رئيسة للقطعة كلها؟',
  ],
  [
    'reading-summary-paraphrase', 'reading', 'Summary & Paraphrase', 'التلخيص وإعادة الصياغة (Summary)',
    ['summary', 'summar', 'paraphrase', 'restate', 'التلخيص', 'إعادة الصياغة', 'ملخص'],
    'التلخيص الصحيح يعيد الأفكار الرئيسة بكلمات مختلفة دون إضافة معلومة جديدة ودون حذف فكرة أساسية. قارن كل خيار: هل غيّر معنى أو أضاف شيئاً؟',
    'Good summary = same main ideas, different words, nothing added',
    '"The city planted 1,000 trees to clean the air and provide shade." Best summary? (A) The city cut down many trees. (B) Trees were planted to improve air and give shade. (C) Shade is important in summer. (D) The city will plant trees next year.',
    ['الفكرتان: زراعة أشجار، لغرضين: هواء نظيف وظل.', '(B) تعيد الفكرتين بكلمات مختلفة دون إضافة.', '(A) عكس المعنى، و(C) ناقصة، و(D) غيّرت الزمن.'],
    'الإجابة (B) لأنها الوحيدة المطابقة للمعنى كاملاً بصياغة جديدة.',
    '(B) Trees were planted to improve air and give shade.',
    'اختيار خيار يكرر كلمات النص حرفياً لكنه يغيّر المعنى أو الزمن.',
    'استبعد أي خيار فيه معلومة أو زمن لم يرد في النص.',
  ],
  [
    'reading-negation-except', 'reading', 'Negation: EXCEPT / NOT', 'النفي والاستثناء (EXCEPT / NOT)',
    ['except', 'not true', 'negation', 'negative question', 'الاستثناء', 'ما عدا', 'غير صحيح'],
    'في أسئلة EXCEPT / NOT / Which is NOT true ثلاثة خيارات صحيحة مذكورة في النص، وواحد فقط غير مذكور أو مخالف. علّم على كل خيار تجده في النص، والباقي هو الإجابة.',
    'EXCEPT / NOT → cross out the 3 options found in the text; the leftover is the answer',
    'Passage: "The course is free, online, and lasts four weeks." All are true EXCEPT: (A) It is free (B) It is online (C) It lasts four weeks (D) It is held in a classroom',
    ['(A) و(B) و(C) مذكورة حرفياً في النص.', '(D) تناقض online ولم تُذكر.', 'إذن (D) هي المستثناة.'],
    'الإجابة (D) لأنها الوحيدة غير الموجودة في النص.',
    '(D) It is held in a classroom',
    'اختيار أول خيار صحيح تنسى أن السؤال يطلب غير الصحيح.',
    'ضع دائرة حول NOT / EXCEPT في السؤال قبل قراءة الخيارات.',
  ],
  [
    'reading-synonym-antonym', 'reading', 'Synonyms & Antonyms', 'المرادفات والأضداد (Synonyms & Antonyms)',
    ['synonym', 'antonym', 'closest in meaning', 'opposite', 'المرادفات', 'الأضداد', 'مرادف', 'ضد'],
    'انتبه لاتجاه السؤال: closest in meaning يطلب مرادفاً، وopposite يطلب ضداً. جرّب الكلمة في جملة من عندك، واستبعد الخيارات من مجال مختلف تماماً.',
    'closest in meaning = synonym | opposite = antonym (check the direction first)',
    'The word "rapid" is opposite in meaning to: (A) fast (B) quick (C) slow (D) speedy',
    ['rapid تعني سريعاً.', 'fast وquick وspeedy مرادفات لها.', 'الضد الوحيد: slow.'],
    'الإجابة (C) لأن السؤال يطلب الضد لا المرادف.',
    '(C) slow',
    'اختيار مرادف صحيح المعنى رغم أن السؤال طلب الضد.',
    'ضع خطاً تحت opposite أو closest قبل النظر إلى أي خيار.',
  ],
  [
    'reading-prediction-conclusion', 'reading', 'Prediction & Conclusion', 'التنبؤ والخاتمة (Prediction)',
    ['prediction', 'predict', 'conclusion', 'what will happen', 'التنبؤ', 'توقع', 'الخاتمة', 'ماذا سيحدث'],
    'التنبؤ الصحيح امتداد منطقي لأدلة النص واتجاهه، لا حدث مفاجئ. اسأل: إذا استمرت الأمور كما في النص، فما النتيجة الأقرب؟',
    'Prediction = text trend + logical next step (no surprises)',
    '"Dark clouds gathered and the wind grew stronger. People hurried indoors." What will probably happen next? (A) It will rain (B) The sun will shine brightly (C) People will go swimming (D) Snow will cover the city',
    ['الأدلة: غيوم داكنة ورياح تشتد وناس يسرعون للداخل.', 'الاتجاه يشير إلى مطر قريب.', 'بقية الخيارات تناقض الأدلة.'],
    'الإجابة (A) لأنها النتيجة المنطقية الوحيدة للأدلة المتراكمة.',
    '(A) It will rain',
    'اختيار حدث مثير أو مفاجئ لا تمهّد له أدلة النص.',
    'اجمع آخر دليلين في النص؛ التنبؤ الصحيح يكملهما ولا يناقضهما.',
  ],
  [
    'reading-functional-texts', 'reading', 'Functional Texts: Notices & Schedules', 'النصوص الوظيفية: الإعلانات والجداول (Notices)',
    ['notice', 'sign', 'schedule', 'advertisement', 'functional', 'إعلان', 'لافتة', 'جدول مواعيد', 'نصوص وظيفية'],
    'النصوص الوظيفية (لافتة، إعلان، جدول) قصيرة ومباشرة: ابحث عن الفعل المطلوب أو الممنوع، والوقت، والمكان. كلمات مثل must وonly وno تعني قاعدة ملزمة.',
    'Notice = who + must / must not + when / where',
    'Sign: "No parking between 7 a.m. and 9 a.m. except on Fridays." When can you park here at 8 a.m.? (A) Every day (B) Only on Fridays (C) Never (D) Only on Mondays',
    ['المنع من 7 إلى 9 صباحاً، و8 داخل المنع.', 'الاستثناء الوحيد: except on Fridays.', 'إذن الوقوف مسموح الجمعة فقط في هذا الوقت.'],
    'الإجابة (B) لأن except تستثني الجمعة من المنع.',
    '(B) Only on Fridays',
    'تجاهل كلمة except أو only فتنقلب الإجابة تماماً.',
    'ضع خطاً تحت must / no / only / except؛ فهي قلب اللافتة.',
  ],
  // ───────────────────────── Grammar (9) ─────────────────────────
  [
    'grammar-tenses', 'grammar', 'Verb Tenses', 'الأزمنة (Verb Tenses)',
    ['tense', 'tenses', 'الأزمنة', 'زمن الفعل', 'present perfect', 'past simple', 'reported speech'],
    'الكلمة الدالة على الزمن تحسم الاختيار: yesterday/ago مع الماضي البسيط، since/for مع المضارع التام (has/have + V3)، now/at the moment مع المضارع المستمر، tomorrow مع will.',
    'yesterday → Past Simple | since/for → has/have + V3 | now → is/are + V-ing | tomorrow → will + V1',
    'Choose the correct verb: "She ____ in Riyadh since 2021." (A) lives (B) has lived (C) lived (D) live',
    ['وجود since 2021 يعني حدثاً بدأ في الماضي ومستمراً.', 'الزمن المناسب: المضارع التام has/have + V3.', 'الفاعل She مفرد فيأخذ has lived.'],
    'الإجابة (B) has lived لأن since تفرض المضارع التام.',
    '(B) has lived',
    'استعمال الماضي البسيط (lived) مع since أو for رغم استمرار الحدث.',
    'ابحث عن كلمة الزمن أولاً قبل قراءة الخيارات كلها.',
  ],
  [
    'grammar-subject-verb-agreement', 'grammar', 'Subject-Verb Agreement', 'توافق الفاعل والفعل (Agreement)',
    ['agreement', 'subject-verb', 'subject verb', 'توافق الفاعل', 'مطابقة الفاعل', 'articles', 'pronouns'],
    'الفعل يوافق الفاعل الحقيقي لا أقرب اسم إليه: المفرد يأخذ فعلاً مفرداً (is/has) والجمع فعلاً جمعاً (are/have). تجاهل ما بين الفاعل والفعل من عبارات وصفية.',
    'The list of items IS ready. | Each student HAS a book. (ignore words between subject and verb)',
    'Choose: "The list of names ____ on the desk." (A) are (B) is (C) were (D) have been',
    ['الفاعل الحقيقي list وهو مفرد.', 'عبارة of names وصفية لا تغيّر العدد.', 'إذن الفعل المفرد is.'],
    'الإجابة (B) is لأن الفاعل list مفرد رغم قرب names الجمع.',
    '(B) is',
    'مطابقة الفعل مع أقرب اسم (names) بدل الفاعل الحقيقي (list).',
    'احذف ذهنياً كل ما بين الفاعل والفعل ثم طابق العدد.',
  ],
  [
    'grammar-conditionals', 'grammar', 'Conditionals', 'الجمل الشرطية (Conditionals)',
    ['conditional', 'conditionals', 'الجمل الشرطية', 'شرطية', 'if clause'],
    'طابق نصفي الجملة الشرطية: النوع الأول If + مضارع بسيط ثم will، الثاني If + ماضٍ بسيط ثم would، الثالث If + ماضٍ تام (had + V3) ثم would have + V3.',
    'If + Present → will | If + Past → would | If + had + V3 → would have + V3',
    'Choose: "If she had reviewed her notes, she ____ easily." (A) will pass (B) would pass (C) would have passed (D) passes',
    ['بعد If جاء had reviewed وهو ماضٍ تام: النوع الثالث.', 'جواب النوع الثالث: would have + V3.', 'إذن would have passed.'],
    'الإجابة (C) لأن النوع الثالث يتطلب would have + التصريف الثالث.',
    '(C) would have passed',
    'وضع will أو would مباشرة بعد if في الجمل الشرطية القياسية.',
    'حدّد نوع الشرط من النصف المكتمل أولاً، ثم اختر الشكل المطابق.',
  ],
  [
    'grammar-passive-voice', 'grammar', 'Passive Voice', 'المبني للمجهول (Passive Voice)',
    ['passive', 'المبني للمجهول', 'مبني للمجهول'],
    'المبني للمجهول = be بحسب الزمن + التصريف الثالث V3، والفاعل الأصلي يأتي بعد by أو يُحذف. الزمن يظهر في فعل be وحده: is made / was made / will be made.',
    'Passive = be (in the right tense) + V3',
    'Choose: "The bridge ____ in 2010." (A) built (B) was built (C) builds (D) is build',
    ['الجسر لا يبني نفسه؛ الفعل مبني للمجهول.', 'الزمن ماضٍ (2010) فيكون be على صورة was.', 'الصيغة الكاملة: was built.'],
    'الإجابة (B) was built لأنها be في الماضي + V3.',
    '(B) was built',
    'نسيان فعل be واختيار التصريف الثالث وحده، أو إبقاء الزمن في الفعل الرئيس.',
    'اسأل: هل الفاعل يقوم بالفعل أم يتلقاه؟ إن كان يتلقاه فابحث عن be + V3.',
  ],
  [
    'grammar-modals', 'grammar', 'Modal Verbs', 'الأفعال المساعدة الناقصة (Modals)',
    ['modal', 'modals', 'الأفعال الناقصة', 'أفعال مساعدة', 'must', 'should'],
    'بعد أفعال مثل must, should, can, may, might يأتي الفعل في صورته الأساسية دون to ودون s. المعنى يفرّق بينها: must = إلزام، should = نصيحة، may/might = احتمال أو إذن.',
    'must / should / can / may + base verb (no to, no -s)',
    'Choose: "You ____ wear a seat belt; it is the law." (A) must (B) should to (C) cans (D) may to',
    ['السياق قانون ملزم: it is the law.', 'الإلزام يعبَّر عنه بـ must.', 'بعد must يأتي الفعل الأساسي wear مباشرة.'],
    'الإجابة (A) must لأنها الوحيدة بصيغة صحيحة ومعنى إلزامي.',
    '(A) must',
    'إضافة to بعد must/should، أو استعمال should لمعنى الإلزام القانوني.',
    'افحص الشكل أولاً (فعل أساسي بعدها) ثم المعنى (إلزام أم نصيحة أم احتمال).',
  ],
  [
    'grammar-clauses-conjunctions', 'grammar', 'Clauses & Conjunctions', 'الجمل الفرعية والروابط (Clauses)',
    ['clause', 'clauses', 'relative', 'conjunction', 'الجمل الفرعية', 'ضمائر الوصل', 'روابط الجمل'],
    'ضمير الوصل يعود على ما قبله: who للعاقل، which لغير العاقل، where للمكان، when للزمان، whose للملكية. أدوات الربط: although للتناقض، because للسبب، so that للغرض.',
    'who = person | which = thing | where = place | whose = possession',
    'Choose: "The engineer ____ designed the bridge won an award." (A) which (B) who (C) where (D) whose',
    ['الموصوف engineer وهو عاقل.', 'ضمير وصل العاقل الفاعل: who.', 'which لغير العاقل وwhere للمكان.'],
    'الإجابة (B) who لأن الموصوف شخص يقوم بفعل designed.',
    '(B) who',
    'استعمال which للأشخاص أو who للأشياء.',
    'انظر إلى الاسم قبل الفراغ: شخص؟ شيء؟ مكان؟ ثم اختر ضميره.',
  ],
  [
    'grammar-prepositions', 'grammar', 'Prepositions', 'حروف الجر (Prepositions)',
    ['preposition', 'prepositions', 'حروف الجر', 'حرف جر'],
    'حروف الجر تأتي في تراكيب ثابتة تُحفظ كما هي: interested in, good at, depend on, arrive at/in, responsible for. للزمن: at للساعة، on لليوم، in للشهر والسنة.',
    'at 7:00 | on Monday | in June / in 2025 | interested in, good at, depend on',
    'Choose: "She is very good ____ mathematics." (A) in (B) at (C) on (D) for',
    ['التركيب الثابت: good at بمعنى بارع في.', 'good in غير مستعملة بهذا المعنى في STEP.', 'إذن at.'],
    'الإجابة (B) at لأن good at تركيب ثابت لا يُترجم حرفياً.',
    '(B) at',
    'ترجمة حرف الجر من العربية حرفياً بدل حفظ التركيب الإنجليزي الثابت.',
    'احفظ الصفة مع حرفها كوحدة واحدة: good at, afraid of, proud of.',
  ],
  [
    'grammar-comparatives', 'grammar', 'Comparatives & Superlatives', 'المقارنة والتفضيل (Comparatives)',
    ['comparative', 'superlative', 'comparison forms', 'المقارنة والتفضيل', 'صيغ المقارنة', 'أفعل التفضيل'],
    'المقارنة بين اثنين: صفة قصيرة + er + than، أو more + صفة طويلة + than. التفضيل بين مجموعة: the + صفة + est أو the most. انتبه للشواذ: good/better/best وbad/worse/worst.',
    'taller than | more useful than | the tallest | the most useful',
    'Choose: "This road is ____ than the old one." (A) more wide (B) wider (C) widest (D) most wide',
    ['وجود than يعني مقارنة بين اثنين.', 'wide صفة قصيرة فتأخذ er: wider.', 'widest للتفضيل وتحتاج the.'],
    'الإجابة (B) wider لأن than تفرض صيغة المقارنة للصفة القصيرة.',
    '(B) wider',
    'الجمع بين more وer معاً مثل more wider، أو استعمال التفضيل مع than.',
    'وجود than = مقارنة، ووجود the = تفضيل؛ احسم من العلامة.',
  ],
  [
    'grammar-gerund-infinitive', 'grammar', 'Gerund & Infinitive', 'المصدر وصيغة ing (Gerund / Infinitive)',
    ['gerund', 'infinitive', 'verb patterns', 'المصدر', 'صيغة ing', 'أفعال يتبعها'],
    'أفعال يتبعها V-ing: enjoy, finish, avoid, mind. وأفعال يتبعها to + فعل: want, decide, hope, plan. بعد حروف الجر يأتي V-ing دائماً: interested in learning.',
    'enjoy / finish / avoid + V-ing | want / decide / hope + to + V1 | preposition + V-ing',
    'Choose: "He decided ____ a new course." (A) taking (B) to take (C) take (D) took',
    ['decide من أفعال to + فعل أساسي.', 'الصيغة: decided to take.', 'taking تأتي بعد enjoy/finish لا بعد decide.'],
    'الإجابة (B) to take لأن decide يتبعها المصدر بـ to.',
    '(B) to take',
    'استعمال V-ing بعد want/decide، أو المصدر بعد enjoy/finish.',
    'احفظ قائمتين قصيرتين: enjoy-finish-avoid مع ing، وwant-decide-hope مع to.',
  ],
  // ───────────────────────── Listening (3) ─────────────────────────
  [
    'listening-main-idea', 'listening', 'Listening: Main Idea & Purpose', 'الفكرة الرئيسة في المسموع (Listening Main Idea)',
    ['listening main', 'main idea listening', 'purpose listening', 'الفكرة الرئيسة في المسموع', 'هدف المحادثة', 'موضوع المحادثة'],
    'في فهم المسموع حدّد أولاً: من المتحدثان؟ وما علاقتهما؟ ولماذا يتحدثان؟ أول جملتين وآخر جملة تحملان عادة موضوع المحادثة وهدفها.',
    'Who is speaking + where + why = main idea of the conversation',
    'You hear: "Excuse me, does this bus go to the airport?" — "Yes, but you need the number 12 from the next stop." What is the man asking about? (A) Bus times (B) How to get to the airport (C) Ticket prices (D) The next stop name',
    ['السؤال الأول يحدد الهدف: الوصول إلى المطار.', 'الإجابة توجّهه إلى حافلة أخرى.', 'لم تُذكر أسعار أو مواعيد.'],
    'الإجابة (B) لأن المحادثة كلها حول طريق الوصول إلى المطار.',
    '(B) How to get to the airport',
    'اختيار تفصيلة سمعتها (next stop) بدل هدف المحادثة كله.',
    'اسأل نفسك بعد أول جملتين: من؟ أين؟ لماذا؟ قبل سماع الخيارات.',
  ],
  [
    'listening-details', 'listening', 'Listening: Specific Details', 'التفاصيل في المسموع (Listening Details)',
    ['listening detail', 'details listening', 'numbers listening', 'التفاصيل في المسموع', 'أرقام ومواعيد', 'تفاصيل مسموعة'],
    'أسئلة التفاصيل في المسموع تدور حول رقم أو وقت أو مكان يُصحَّح غالباً أثناء الحوار. انتبه لكلمات التصحيح: but, actually, instead, sorry — ما بعدها هو المعلومة النهائية.',
    'First number = trap | number after but / actually / instead = final answer',
    'You hear: "Are we meeting at 3?" — "I thought so, but the manager moved it to 4:30." When is the meeting? (A) 3:00 (B) 3:30 (C) 4:00 (D) 4:30',
    ['الوقت الأول 3 كان اقتراحاً قديماً.', 'بعد but جاء التصحيح: moved it to 4:30.', 'إذن الموعد النهائي 4:30.'],
    'الإجابة (D) لأن ما بعد but يلغي ما قبله.',
    '(D) 4:30',
    'الوقوع في فخ الرقم الأول المذكور قبل تصحيحه في نهاية الحوار.',
    'دوّن ذهنياً ما يأتي بعد but / actually / instead؛ فهو موضع السؤال غالباً.',
  ],
  [
    'listening-inference-attitude', 'listening', 'Listening: Inference & Attitude', 'الاستنتاج ونبرة المتحدث (Listening Inference)',
    ['listening inference', 'speaker attitude', 'attitude listening', 'inference listening', 'الاستنتاج ونبرة', 'attitude', 'استنتاج مسموع', 'الاستنتاج في المسموع', 'نبرة المتحدث', 'موقف المتحدث'],
    'استنتاج المسموع يعتمد على النبرة والكلمات المشحونة وما سيفعله المتحدث بعد ذلك. عبارات مثل I would love to تعني قبولاً، وI am afraid تعني اعتذاراً أو رفضاً مهذباً غالباً.',
    'I would love to = accept | I am afraid = polite refusal | Why not? = agreement',
    'You hear: "Would you like to join us for dinner?" — "I would love to, but I have an exam tomorrow." What will the woman probably do? (A) Join them (B) Study for her exam (C) Cook dinner (D) Cancel the exam',
    ['I would love to رغبة، لكن but تعكس الاتجاه.', 'السبب: امتحان غداً.', 'إذن ستذاكر ولن تنضم إليهم.'],
    'الإجابة (B) لأن ما بعد but هو القرار الفعلي.',
    '(B) Study for her exam',
    'أخذ العبارة المهذبة الأولى (I would love to) على أنها قبول نهائي.',
    'في المسموع، القرار الحقيقي يأتي بعد but دائماً تقريباً.',
  ],
  // ─────────────────── Compositional Analysis (5) ───────────────────
  [
    'compositional-cohesion', 'compositional', 'Cohesion & Transitions', 'ترابط الجمل وأدوات الربط (Cohesion)',
    ['cohesion', 'coherence', 'transition', 'transitions', 'ترابط الجمل', 'أدوات الربط', 'روابط انتقالية'],
    'اختر أداة الربط بحسب العلاقة المنطقية: إضافة Furthermore/Moreover، تناقض However/Nevertheless، نتيجة Therefore/Consequently، مثال For instance، ترتيب First/Finally.',
    'add = Furthermore | contrast = However | result = Therefore | example = For instance',
    'Choose: "The experiment was expensive; ____, it produced excellent results." (A) therefore (B) however (C) for instance (D) moreover',
    ['الجملة الأولى سلبية (مكلفة) والثانية إيجابية (نتائج ممتازة).', 'العلاقة تناقض، وأداته however.', 'therefore للنتيجة وmoreover للإضافة.'],
    'الإجابة (B) however لأن الجملة الثانية تعاكس توقع الأولى.',
    '(B) however',
    'اختيار رابط إضافة عند وجود تضاد، أو وضع فاصلة وحدها بين جملتين مستقلتين.',
    'حدّد العلاقة أولاً: تأييد أم معارضة أم نتيجة؟ ثم استبعد ثلاثة خيارات.',
  ],
  [
    'compositional-punctuation', 'compositional', 'Punctuation', 'علامات الترقيم (Punctuation)',
    ['punctuation', 'comma', 'علامات الترقيم', 'ترقيم', 'الفاصلة'],
    'الفاصلة تفصل عناصر قائمة أو تأتي بعد عبارة افتتاحية، ولا تصل جملتين مستقلتين وحدها. الفاصلة المنقوطة (;) تصل جملتين مستقلتين مرتبطتين، والنقطتان (:) تقدّمان قائمة أو شرحاً.',
    'list: apples, oranges, and bananas | independent; independent | introduction: list',
    'Which sentence is correctly punctuated? (A) I bought pens, notebooks and, bags. (B) I bought pens, notebooks, and bags. (C) I bought, pens notebooks and bags. (D) I bought pens notebooks, and bags.',
    ['القائمة ثلاثة عناصر تفصلها فواصل.', 'قبل and الأخيرة فاصلة في الأسلوب الشائع باختبارات STEP.', '(B) وحدها توزع الفواصل على العناصر الثلاثة.'],
    'الإجابة (B) لأن فواصلها تفصل عناصر القائمة الثلاثة بانتظام.',
    '(B) I bought pens, notebooks, and bags.',
    'وضع فاصلة بين الفاعل والفعل، أو فاصلة وحدها بين جملتين مستقلتين (Comma Splice).',
    'عدّ عناصر القائمة أولاً، ثم ضع فاصلة بين كل عنصرين متتاليين.',
  ],
  [
    'compositional-spelling', 'compositional', 'Spelling', 'الإملاء (Spelling)',
    ['spelling', 'orthography', 'الإملاء', 'املاء', 'تهجئة'],
    'أخطاء الإملاء في STEP تدور حول الحروف المزدوجة والحروف الصامتة ونهايات مثل -tion و-able/-ible. الكلمات الشائعة الخطأ: necessary, occasion, environment, government, separate.',
    'necessary (1 c, 2 s) | occasion (2 c, 1 s) | environment | separate (a in the middle)',
    'Which word is spelled correctly? (A) enviroment (B) environment (C) envierment (D) enviroument',
    ['الكلمة من environ + ment.', 'فيها حرف n قبل ment: environment.', 'بقية الخيارات تحذف حرفاً أو تبدّله.'],
    'الإجابة (B) environment بصيغتها الكاملة الصحيحة.',
    '(B) environment',
    'حذف الحرف الصامت أو تقليل الحرف المزدوج في كلمات مثل necessary وoccasion.',
    'قسّم الكلمة إلى مقاطع وانطقها ببطء؛ الحرف المحذوف يظهر غالباً.',
  ],
  [
    'compositional-capitalization', 'compositional', 'Capitalization', 'الحروف الكبيرة (Capitalization)',
    ['capitalization', 'capitalisation', 'capital letter', 'الحروف الكبيرة', 'حروف كبيرة'],
    'الحرف الكبير لأول الجملة، وأسماء الأشخاص والأماكن، وأيام الأسبوع والشهور، واللغات والجنسيات، والضمير I دائماً. لا يُكبَّر اسم الموسم ولا المادة الدراسية العامة مثل mathematics.',
    'Monday, June, Arabic, Saudi, I → capital | summer, mathematics → small',
    'Which sentence uses capital letters correctly? (A) We study english on monday. (B) We study English on Monday. (C) We study English on monday. (D) we study English on Monday.',
    ['English لغة فتُكبَّر، وMonday يوم فيُكبَّر.', 'أول الجملة We بحرف كبير.', '(B) وحدها تحقق القواعد الثلاث.'],
    'الإجابة (B) لأنها تكبّر اللغة واليوم وأول الجملة.',
    '(B) We study English on Monday.',
    'تكبير أسماء الفصول والمواد العامة، أو نسيان تكبير اللغات والأيام.',
    'افحص أربعة مواضع: أول الجملة، الأسماء، الأيام والشهور، اللغات.',
  ],
  [
    'compositional-sentence-structure', 'compositional', 'Sentence Structure & Error Identification', 'بنية الجملة واكتشاف الخطأ (Sentence Structure)',
    ['sentence structure', 'error identification', 'word order', 'fragment', 'بنية الجملة', 'اكتشاف الخطأ', 'ترتيب الكلمات', 'جملة ناقصة'],
    'الجملة السليمة تحتاج فاعلاً وفعلاً تاماً ومعنى مكتملاً. احذر الجملة الناقصة (Fragment) بلا فعل رئيس، والجملة المزدحمة (Run-on) بجملتين مستقلتين بلا رابط، وكسر التوازي في القوائم.',
    'Complete sentence = subject + verb + complete meaning | fragment = missing one of them',
    'Which is a complete sentence? (A) Because he was late. (B) Running to the station quickly. (C) He ran to the station. (D) The train at the station.',
    ['(A) تبدأ بـ Because بلا جملة رئيسة: ناقصة.', '(B) و(D) بلا فعل تام.', '(C) فيها فاعل He وفعل ran ومعنى مكتمل.'],
    'الإجابة (C) لأنها الوحيدة ذات فاعل وفعل تام ومعنى مكتمل.',
    '(C) He ran to the station.',
    'اعتبار العبارة الطويلة جملة كاملة رغم غياب الفعل التام عنها.',
    'ابحث عن الفعل التام أولاً؛ غيابه يعني جملة ناقصة مهما طالت.',
  ],
];

export const STEP_CAPSULES: StepCapsule[] = ROWS.map(
  ([key, bucket, titleEn, titleAr, keywords, coreRule, pattern, problem, steps, workedExample, finalAnswer, commonTrap, shortcut]) => ({
    key,
    bucket,
    titleEn,
    keywords,
    lesson: {
      title_ar: titleAr,
      core_rule_ar: coreRule,
      equation_ar: pattern,
      problem_ar: problem,
      steps,
      worked_example_ar: workedExample,
      final_answer_ar: finalAnswer,
      common_trap_ar: commonTrap,
      shortcut_ar: shortcut,
    },
  })
);

export const STEP_CAPSULE_COUNT_BY_BUCKET: Record<StepBucketKey, number> = {
  reading: STEP_CAPSULES.filter((c) => c.bucket === 'reading').length,
  grammar: STEP_CAPSULES.filter((c) => c.bucket === 'grammar').length,
  listening: STEP_CAPSULES.filter((c) => c.bucket === 'listening').length,
  compositional: STEP_CAPSULES.filter((c) => c.bucket === 'compositional').length,
};

/**
 * Resolves the per-skill capsule for a STEP skill by scoring keyword
 * matches against its slug + Arabic title. Returns null when no capsule
 * matches confidently, so callers fall back to the bundle template.
 */
export function resolveStepCapsule(
  slug: string | null | undefined,
  titleAr: string | null | undefined
): FoundationLesson | null {
  const hay = `${slug ?? ''} ${titleAr ?? ''}`.toLowerCase().replace(/[_-]+/g, ' ');
  if (!hay.trim()) return null;
  // Prefer an explicit bucket token in the slug: classifyStepBucket checks
  // reading keywords (e.g. "inference") before listening, which would
  // mis-bucket listening-inference skills.
  const slugTokens = (slug ?? '').toLowerCase().split(/[^a-z]+/);
  const bucket: StepBucketKey =
    (['reading', 'grammar', 'listening', 'compositional'] as StepBucketKey[]).find((b) =>
      slugTokens.includes(b)
    ) ?? classifyStepBucket(slug ?? '', titleAr ?? '');

  let best: StepCapsule | null = null;
  let bestScore = 0;
  for (const capsule of STEP_CAPSULES) {
    let score = 0;
    for (const kw of capsule.keywords) {
      if (hay.includes(kw.toLowerCase())) score += kw.length;
    }
    if (score > 0 && capsule.bucket === bucket) score += 10;
    if (score > bestScore) {
      bestScore = score;
      best = capsule;
    }
  }
  return bestScore > 0 && best ? best.lesson : null;
}
