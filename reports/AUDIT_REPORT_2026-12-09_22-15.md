# تقرير فحص جودة بنك الأسئلة — منصة الصفوة التعليمية

- **تاريخ الفحص:** 2026-12-09T19:12:48.803Z
- **مصدر البيانات:** Live Supabase (`public.questions` via service_role)
- **إجمالي الاختبارات النشطة:** 2
- **إجمالي المهارات:** 65
- **إجمالي الأسئلة المفحوصة:** 1825


## 1. ملخص المؤشرات (Executive Metrics)

| المؤشر | النتيجة | الحالة |
| :--- | :--- | :---: |
| إجمالي الأسئلة المفحوصة | 1825 | ✅ |
| الأسئلة المكررة (Normalized Hash) | 52 (ضمن 45 مجموعات) | ⚠️ |
| منشور بدون شرح (`explanation_ar`) | 0 | ✅ |
| منشور بدون تريكّة (`quick_trick`) | 0 | ✅ |
| أسئلة يتيمة (بدون `skill_id` صالح) | 0 | ✅ |
| خيارات فارغة | 0 | ✅ |
| خيارات مكررة داخل نفس السؤال | 44 | 🔴 |
| إجابة صحيحة خارج (A, B, C, D) | 0 | ✅ |
| تداخل لغوي بين GAT و STEP | 54 | ⚠️ |
| معادلات رياضية غير معزولة بـ `$` | 0 | ✅ |
| مهارات تفتقر إلى `skills.video_url` | 64 من 65 | ⚠️ |

## 2. توازن الصعوبة (معيار قياس: 25% سهل / 50% متوسط / 25% صعب)

- **سهل (1):** 445 (24.4%)
- **متوسط (2):** 871 (47.7%)
- **صعب (3):** 509 (27.9%)
- **غير مصنّف:** 0 (0.0%)

## 3. قائمة المعرّفات المصابة حسب الخطورة (Read-Only)

### خطورة حرجة (Critical)
- **خيارات فارغة (0):** لا يوجد
- **خيارات مكررة داخل السؤال (44):** 74e0ef1c-e372-48e1-bba7-2bbac04b36ba, 053bb423-5c47-461c-ba61-839ec51ab23d, b48619cd-3749-4404-bbe4-2ce1daf8c469, c1f4feea-2401-438c-84bc-21a9594a50a5, d52300b4-b7f0-49d9-b483-82a87c9e3e42, fe1c55a2-a6fe-4428-8da4-e032d55d0bc3, 21acb657-ab0b-4f23-81a8-107c22a7f6ca, 700440e5-8518-4fbe-b1dc-5b84aeed91fa, 8619bb70-6272-454e-9a56-44721cb264cc, 906c3529-6de9-4ec8-9f4f-fa436f7726f4, 21d99e91-df0f-4e38-989d-6f5fa3ff5be6, 7199628a-3900-470f-a4af-638f64b1b72f, ac8b9af0-701f-48ba-ba94-51b54df0e67a, 90bd592b-a31a-44e4-9185-58bd333252ab, f667be45-1c60-4201-bce5-0fbc078cfe73, e6e52a7b-10b0-4968-827c-b37753216875, 8bac5fc9-6a1c-4506-8904-862270c5c58e, b96dc0f8-80e2-4c20-bf54-4897ee5c6966, 82a46e2c-97b2-4cfe-9eff-e2bf63878a5b, 618486ae-581b-46c4-9ad8-eab68c331277, 0744023e-cac2-4bab-bbce-7bfb5bd0d082, c217358c-0a69-4929-b389-592c44e1e3e8, 2c6428fb-7354-4b09-9ae7-9e8a93eff3a7, 6004da30-1902-422d-bd5e-7fa4ac5c9a08, e6f31511-753b-4a82-9298-50bc97c5ffe5, 338142e4-576b-4de7-ad27-9d085121cb6d, d561a81d-863c-4705-a9c7-14e065f7cdb8, b91c9bef-19cc-42f8-a3a0-0cbe173ae4be, 8e9f0226-bb64-487d-9072-c1affa14e357, ea698b79-746f-4801-9d7b-e109b431cbe9
- **أسئلة يتيمة بدون مهارة صالحة (0):** لا يوجد
- **إجابة خارج A-D (0):** لا يوجد

### خطورة متوسطة (Medium)
- **مكررات نصية (52):** 72902437-6388-4f45-ac66-58c8eee9db3f, f62f059d-817b-4848-acb9-be75754919e8, 477778bf-c21d-499f-bbae-84c3fb8daf7e, 3ad85e8d-1e0f-42a0-8d2d-47fcf6434839, dd09e7c1-5380-4199-ac49-151ee7bf14ad, 0b5a747b-b109-4b92-b3ef-1a1a2c9ae5b1, f19522ea-5dd0-4873-85ea-9cd1cd5aeddd, da60ba9a-23eb-4454-aaee-ee522a37fbda, b21380a5-fac1-487f-a683-98d986f55cd9, b53bcaf4-081b-4da5-bdce-8a68500783e2, 90ae295d-9af1-4520-b418-cdf3fc13ebd3, b6cb5681-b218-401e-8398-66d86e46f72e, 5fa7f699-e951-4956-9b18-8d9e9010192c, a7a070b3-2ea9-4627-9963-17b293d98eb8, 52ff21d3-5037-482d-aefd-173dfd69fa8c, cf9aa310-1fcd-4143-a805-01b71f0c74e3, 8eb64c1c-cb37-4c32-9669-2f7a7e056547, 7fa8a33f-5c5f-47c4-82ca-c6a837032388, ec79a921-ea49-4f72-b8cc-74945b3a957d, c74f49c0-a685-4dd1-a8a7-958a8ec7bff8, 1462c5c5-0204-4d7a-96c4-d4b68cd94da9, 239bb36f-d828-4f82-ab2d-912ddf6aed77, 7199628a-3900-470f-a4af-638f64b1b72f, 8715af9d-37e6-4186-bbf2-707149074be5, 5532e3bd-47a3-4445-8aa8-d815f4d6bb01, 14e05f50-c47e-4884-bb66-742d64132dcc, bafdd146-672b-41f6-a2f0-b152b0010e2b, 618486ae-581b-46c4-9ad8-eab68c331277, dc8c5208-7341-47ac-b17b-364adf7865fe, cae1d3e2-d87e-4c64-99ef-2f791040cbb7
- **تداخل أقسام/اختبارات (54):** a00a72c5-20df-4cae-bad9-bf3bdf8e8a6d (AR in STEP), 8e8419d5-e5da-4559-a380-f37078a0d674 (AR in STEP), fa434baf-4616-4dec-89a6-1eb0700d4310 (AR in STEP), 06e84a9f-9487-46a0-9724-9225a5d366a0 (AR in STEP), 9dcbe21d-036f-4ecf-ab33-6f85a730d309 (AR in STEP), eca9b668-74a2-47e9-a71c-4cb09085b5bb (AR in STEP), 5327d849-ee29-4006-b958-5933f2a864cb (AR in STEP), 088cb702-f108-447a-8165-6f1bed98a1c5 (AR in STEP), b71f9268-d456-4537-bdad-cae2e1490b56 (AR in STEP), 1229f59d-7fbb-4c6f-8306-644f5ffdbf13 (AR in STEP), 17609720-ab0f-4652-a35a-ea8505b89386 (AR in STEP), 35935040-7eae-46c5-94fd-306a53632908 (AR in STEP), 624c7514-4c9e-4977-8e57-a59ac97107cf (AR in STEP), 6ad5eebe-b9ae-4843-b70d-2fa19e87aaf0 (AR in STEP), 701c82df-3b07-4136-af72-d373fe7a1e3b (AR in STEP), 8ae756fb-9a2d-494e-8b2f-af1367e5d1ee (AR in STEP), e694a9f6-484e-408a-a679-98b4e96eb368 (AR in STEP), d4fad0cd-c12d-45a4-af1a-9a3e84bcce64 (AR in STEP), 692222c6-8f2d-4e7f-9209-15e15debc696 (AR in STEP), 51f1644a-6345-4be9-8ec7-7be4cc3562e5 (AR in STEP), bbb1d57f-a39f-4f87-9e30-134ceee06335 (AR in STEP), da3b6697-936d-4ca7-8a8f-0e72a070eca4 (AR in STEP), 3fddfd14-ba8b-4ff3-a386-dd31c6dc89f4 (AR in STEP), 13c94496-23d4-4f2b-8f31-0c13b928ed74 (AR in STEP), 2dcb8661-d1a5-4fa7-8870-62e05af6a714 (AR in STEP), 5db631fc-9ce9-4966-9e96-2a23f7397869 (AR in STEP), d96556a3-06b8-42f8-b2c0-ffd72f3ac3c3 (AR in STEP), 4f188203-8278-4ea3-9305-9217e078750a (AR in STEP), c5308acd-ea0c-41e6-98ab-f605b3b221c1 (AR in STEP), cdbaaef8-d839-4789-a586-623c32447dea (AR in STEP)
- **معادلات بدون عزل `$` (0):** لا يوجد

### المهارات التي تفتقر إلى فيديو شرح (`skills.video_url`)
- `geometry` — الهندسة والقياس (`729eb8b1-dccb-4e2a-8c9c-0fbf4902bbe9`)
- `algebra-arithmetic` — الجبر والحساب (`eacb2bad-20f5-4c18-815e-a4310336194c`)
- `analogy` — التناظر اللفظي (`a2a8fc67-988b-4d72-9683-816deb158faf`)
- `sentence-completion` — إكمال الجمل (`f5e9132c-7469-4db7-a186-9b68e4edac20`)
- `contextual-error` — الخطأ السياقي (`2f20cbe1-7af5-4028-acb2-b46633401f7a`)
- `reading-comprehension` — استيعاب المقروء (`98b3368d-4931-46b4-8e2d-0bc85ad8a3a1`)
- `step-grammar-skill` — تراكيب وقواعد اللغة الإنجليزية (`48209ea8-de7c-4334-b366-85199cdd8e6b`)
- `step-reading-skill` — تحليل النصوص وفهم المقروء (`789587c4-e521-453d-9669-61c0079968a5`)
- `step-listening-skill` — فهم المسموع (Listening Comprehension) (`46a5d7f9-b6b1-4864-b61c-f41ef73904c6`)
- `step-composition-skill` — بناء الفقرات والتحليل الكتابي (`d9c13741-018f-48c9-9350-02d3a1fa58f5`)
- `quant-ratios` — النسبة والتناسب الطردي والعكسي (`98c403c3-87a0-4827-abe2-ff107f9cfd5d`)
- `quant-triangles-pythagoras` — المثلثات المشهورة وفيثاغورس (`cb90d516-24db-4636-8f2f-6968301806ff`)
- `verbal-error-splitting` — تقسيم الجملة وتحديد الكلمة المفتاحية (`bae96c68-917e-44f9-a87e-ce029f5603fa`)
- `step-gram-modals-gerunds` — الأفعال الناقصة والمصادر والكلام المنقول (Modals, Gerunds & Reported) (`2be0b3cb-43bf-435a-8647-47c4ddac121a`)
- `quant-inequalities` — المتباينات والقيمة المطلقة (`3f89fc3c-916a-44f4-8e14-3f808b5e91db`)
- `quant-insufficient-data` — كشف المعطيات غير الكافية (د) (`6bb6e4c8-e95f-42ec-bfce-dc1ff637676d`)
- `verbal-reading-main-idea` — استخراج الفكرة الرئيسية والعنوان الأنسب (`da3ad5c1-1374-4239-8cf7-3db9d4518c29`)
- `step-gram-agreement-articles` — توافق الفاعل والفعل وأدوات التعريف والمحددات (`e74b9d5c-ce0e-41ca-baee-be28a24ad4c3`)
- `step-list-purpose-attitude` — فهم نبرة المتحدث والهدف من الحوار (`7f1c82bd-7165-428f-aa47-f1cd1e8cf97a`)
- `quant-divisibility` — قابلية القسمة والأعداد الأولية (`783e9a66-83ed-437a-bdcd-2003517428df`)
- `quant-fractions` — الكسور الاعتيادية والعشرية (`9c94073a-deca-4055-81b0-38115e2e4449`)
- `quant-roots` — العمليات على الجذور (`77735028-ebb5-4862-a37d-551fe9f8e781`)
- `quant-patterns` — الأنماط والمتتابعات (`925b4d3d-a04e-480a-99e9-f18ba3e24170`)
- `quant-percentages` — النسبة المئوية والربح والخسارة والزكاة (`3195aace-83a6-45cf-990a-2243d5521977`)
- `quant-speed-distance` — مسائل السرعة والمسافة والزمن (`8f40f05d-20fb-4b13-bb3e-5996418d02d3`)
- `quant-work-ages` — مسائل العمل المشترك والأعمار (`6f26fe7c-f146-43f5-b963-c77d1bcb0b0c`)
- `quant-life-cycles` — المسائل المهارية والدوريات (الساعة والأيام والطوابير والمصافحات) (`18e7e103-5840-427b-903c-71d3cfbe073b`)
- `quant-linear-equations` — المعادلات الخطية والتعويض (`905a4c42-3ae7-42aa-a2ce-8939ecc9aa19`)
- `quant-identities` — المتطابقات التربيعية والفرق بين مربعين (`2641102f-34a1-4436-acb8-292896b4b126`)
- `quant-option-testing` — التجريب بالخيارات والتعويض بأرقام صغيرة (`7205a21a-045d-464d-bce0-1fb9f9a3babf`)
- `quant-angles-polygons` — الزوايا والتوازي والمضلعات (`ee0c6254-7d89-4f37-b6d1-d2137a444f7c`)
- `quant-circles` — الدائرة والأوتار والزوايا المحيطية والمركزية (`7d6b4372-c95c-447d-a766-8fc72e2dc888`)
- `quant-shaded-areas` — مساحات ومحيطات الأشكال المركبة والمظللة (`26d45244-54e2-447a-874e-78b9c44d322a`)
- `quant-3d-solids` — المجسمات (المكعب والأسطوانة والمنشور) (`7f0694dd-0404-4fd5-b1cf-9e5a8aa9b2da`)
- `quant-coordinate-geometry` — الهندسة الإحداثية والميل (`6da29282-da05-4f5b-9994-8cae5de048bb`)
- `quant-averages-stats` — المتوسط والوسيط والمنوال والمدى (`73639820-9155-4d65-bb61-935658332ae9`)
- `quant-charts-graphs` — قراءة الرسوم البيانية (الأعمدة والقطاعات) (`a0f283af-8b21-41c9-a775-c3646dbe1869`)
- `quant-counting-probability` — مبدأ العد والاحتمالات (`7c1bf8f9-36f7-4785-b73c-14c30548a1b5`)
- `quant-comparisons-core` — استراتيجية أسئلة المقارنة الكمية (`aa2e3c66-2033-41b7-9a0b-f751769974de`)
- `verbal-analogy-basic` — العلاقات الأساسية (الترادف والتضاد والجزء والكل) (`eea06bc1-7807-4d5c-a47c-5b4191ffc86f`)
- `verbal-analogy-function` — علاقات الوظيفة والمكان والزمان (`b42a810e-5f67-4d77-ab24-5f0c266e53e2`)
- `verbal-analogy-cause` — علاقات السبب والنتيجة والتدرّج والاحتواء (`e5791cd4-006f-4ab4-8515-1320b02718ee`)
- `verbal-analogy-direction` — ضبط الاتجاه واستبعاد الخيارات المضللة (`cbc4dee4-6cbc-4f8f-8606-fbba435cd72c`)
- `verbal-completion-connectors` — مفاتيح الربط الدلالي (الاستدراك والتعليل والمقابلة) (`ea208f0d-3e2c-4a17-aa1c-68585d5fb60c`)
- `verbal-completion-harmony` — التوافق النحوي والمعنوي للجمل ذات الفراغين (`2ac95fc3-b9c7-47d7-9a20-3b1556be8896`)
- `verbal-error-traps` — اصطياد الأضداد الخفية وتغيير اتجاه المعنى (`a941ffca-6bf4-4524-ac29-03972a096edc`)
- `verbal-odd-one-out` — استخراج المفردة الشاذة وضبط الرابط المشترك (`de44283c-ce1d-4827-919e-368a33640e3c`)
- `verbal-reading-scanning` — القراءة الماسحة والبحث بالكلمات المفتاحية (`046b2b02-a6e2-454e-adf1-275da45cb382`)
- `verbal-reading-centuries` — حساب العقود والقرون والألفيات بدقة (`74ef1aa4-afab-4406-a941-cbf791088488`)
- `verbal-reading-relations` — استنتاج العلاقات بين الجمل (تعليل ونتيجة وتفصيل) (`878919e4-f4a9-4d02-9f22-2a955ae0db65`)
- `step-gram-basic-tenses` — الأزمنة الأساسية (Present / Past / Future) (`338e0b21-1929-4cc7-918b-8548140542a7`)
- `step-gram-perfect-cont` — الأزمنة التامة والمستمرة (Perfect & Continuous) (`cde11bd2-37aa-4815-af18-86010fc60ccf`)
- `step-gram-conditionals` — الجمل الشرطية (Conditionals 0, 1, 2, 3) (`0404f95f-d540-4e23-9a1b-f4ff46cc3ab7`)
- `step-gram-passive` — المبني للمجهول (Passive Voice) (`03742fc5-6a40-4bea-ad2e-c136d7537aa1`)
- `step-gram-prep-conj` — أدوات الربط وحروف الجر (Prepositions & Conjunctions) (`0f8646c7-a3d8-44e9-b96c-606dd1031203`)
- `step-gram-relatives-comp` — ضمائر الوصل والمقارنات (Relatives & Comparatives) (`f281842d-87e3-4545-8788-496888ee0b2c`)
- `step-read-skimming` — تقنية القراءة السريعة (Skimming & Scanning) (`ddb18985-ed8d-4dc1-b23c-60d0d6e5b214`)
- `step-read-main-inference` — الفكرة العامة والاستنتاج (Main Idea & Inference) (`f326c1ce-88d8-407d-815a-4e6eae7c01f1`)
- `step-read-vocab-context` — تخمين المفردات من السياق (Vocabulary in Context) (`b34631c9-fa16-43f9-8f89-257573f3ed37`)
- `step-read-pronouns` — إرجاع الضمائر (Pronoun Reference) (`845a63c7-b220-403c-aa11-8f67b038f01b`)
- `step-comp-punctuation` — علامات الترقيم والحروف الكبيرة (Punctuation) (`9c1eb5f9-bd02-47b0-8dbb-70c1b3da62f4`)
- `step-comp-coherence` — ترتيب الجمل وبناء الفقرة (Sentence Order) (`f2b42f3e-b7ca-40d0-a9af-afae98504ebf`)
- `step-comp-error-id` — اكتشاف الأخطاء التركيبية والإملائية (Error ID) (`3c829ab2-49b6-442d-baa1-8435863428f1`)
- `step-list-preview-details` — قراءة الأسئلة والتقاط التفاصيل والأرقام (`cfb5a249-a102-4434-8833-bbabd1f24466`)
