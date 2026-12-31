export const LAB_SKILL_KEYWORDS: Record<string, readonly string[]> = {
  phys_projectile:['مقذوف','قذيفة','حركة في بعدين'], phys_circuits:['دوائر','تيار','مقاومة'], phys_measurement:['قياس','وحدات'],
  math_derivative:['مشتقة','مشتقات','تفاضل'], math_reflection:['انعكاس','تحويلات هندسية'], math_limits:['نهايات','نهاية'],
  chem_isotopes:['نظائر','ذرة','عدد كتلي'], chem_ph:['أحماض','قواعد','حموضة','قلوية','رقم هيدروجيني','هيدروجيني'], chem_bonds:['روابط','رابطة'],
  bio_punnett:['وراثة','مندل','بانيت'], bio_photosynthesis:['بناء ضوئي','تمثيل ضوئي'], bio_scientific:['منهج علمي','تجربة','متغيرات'],
  // Real GAT skill titles carry the definite article (النسبة المئوية…), so
  // keywords must match inside it; generic 'نسب' is excluded because it
  // made the percent skill resolve to the ratio lab.
  quant_percent:['مئوية','مئوي','ربح','خسارة','زكاة','percent','percentages'],
  quant_ratio:['تناسب','طردي','عكسي','ratio'],
  quant_speed:['سرعة','مسافة','زمن','speed'],
  phys_motion_graph:['التمثيل البياني للحركة','منحنى الموضع','motion'], phys_acceleration:['تسارع','بعد واحد','acceleration'], phys_newton:['نيوتن','newton'],
  math_functions:['الدوال والعلاقات','functions'], math_trig:['النسب المثلثية','مثلث قائم','trig'], math_sequences:['متتابعات','متسلسلات','sequences'],
  chem_mole:['مول','mole'], chem_gas:['قوانين الغازات','غاز مثالي','بويل','gas'], chem_concentration:['المحاليل والذائبية','تركيز','concentration'],
  bio_osmosis:['النقل الخلوي','أسموزية','osmosis'], bio_respiration:['التنفس الخلوي','respiration'], bio_population:['جماعات حيوية','ديناميكية الجماعات','population'],
  quant_fractions:['كسور','fractions'], quant_divisibility:['قابلية القسمة','أعداد أولية','divisibility'], quant_mean:['متوسط','وسيط','منوال','mean'],
  phys_friction:['احتكاك','قوى في بعدين','friction'], phys_work:['شغل','آلات بسيطة','work'], phys_energy:['طاقة ميكانيكية','حفظ الطاقة','طاقة وضع','energy'],
  math_logic:['منطق رياضي','برهان','logic'], math_exponents:['عبارات جبرية','أسس','exponents'], math_equations:['معادلات ومتباينات','equations'],
  chem_periodic:['جدول دوري','تركيب الذرة','periodic'], chem_trends:['اتجاهات دورية','كهروسالبية','trends'], chem_yield:['مردود','yield'],
  bio_cell:['تركيب الخلية','عضيات','cell'], bio_ecology:['علم البيئة','مستويات غذائية','ecology'], bio_biomes:['مناطق حيوية','مجتمعات حيوية','biomes'],
  quant_rounding:['تقدير','تقريب','قيمة منزلية','rounding'], quant_currency:['عملات','تحويل وحدات','currency'], quant_work_age:['عمل مشترك','أعمار','work'],
  phys_momentum:['زخم','momentum'], phys_impulse:['دفع وتصادم','تصادمات','impulse'], phys_circular:['حركة دائرية','جاذبية','circular'],
  math_linear_programming:['برمجة خطية','linear'], math_polygons:['هندسة مستوية','مضلعات','polygons'], math_circle:['دائرة ومماسات','مماسات','circle'],
  chem_states:['حالات المادة','states'], chem_colligative:['خواص جامعة','colligative'], chem_rate:['سرعة التفاعلات','rate'],
  bio_cycles:['دورات المواد','اتزان بيئي','cycles'], bio_biodiversity:['تنوع حيوي','biodiversity'], bio_behavior:['سلوك حيواني','behavior'],
  quant_cycles:['دوريات','مسائل مهارية','cycles'], quant_trial:['تجريب بالخيارات','تعويض بأرقام','trial'], quant_pythagoras:['فيثاغورس','مثلثات مشهورة','pythagoras'],
  phys_fluids:['الموائع الساكنة والضغط','الموائع الساكنة','ضغط السائل','fluids'], phys_bernoulli:['الموائع المتحركة ومبدأ برنولي','برنولي','الموائع المتحركة','bernoulli'], phys_thermo:['الديناميكا الحرارية وانتقال الحرارة','الديناميكا الحرارية','انتقال الحرارة','thermodynamics'], phys_gas_expansion:['تمدد الغازات','تمدد الغاز','expansion'], phys_waves:['الموجات والخصائص الموجية','الخصائص الموجية','طول موجي','waves'], phys_sound:['الصوت وتأثير دوبلر','تأثير دوبلر','دوبلر','sound'], phys_mirrors:['الضوء والانعكاس والمرايا','المرايا','انعكاس الضوء','mirrors'], phys_lenses:['الانكسار والعدسات','العدسات','انكسار الضوء','lenses'], phys_optics:['البصريات الهندسية وحسابات التكبير','البصريات الهندسية','حسابات التكبير','optics'], phys_interference:['التداخل والحيود والاستقطاب','التداخل','الحيود','الاستقطاب','interference'], phys_coulomb:['الكهرباء الساكنة وقانون كولوم','قانون كولوم','كولوم','coulomb'],
  math_solids:['مجسمات','حجوم','مساحة سطحية','solids'], math_transformations:['تماثل','إزاحة','دوران','تكبير','transformations'], math_probability:['احتمالات','توافيق','تباديل','probability'], math_polynomials:['كثيرات الحدود','polynomials'], math_exp_log:['دوال أسية','لوغاريتمية','logarithm'], math_matrices:['مصفوفات','محددات','matrices'], math_trig_identities:['متطابقات','identities'], math_sine_law:['قانون الجيب','قانون جيب التمام'], math_circular_functions:['دوال دائرية','circular'], math_trig_equations:['معادلات مثلثية'], math_conics:['قطوع مخروطية','قطع مكافئ','قطع ناقص','قطع زائد','conics'],
  chem_vsepr:['نظرية VSEPR','VSEPR','أشكال الجزيئات','زوايا الروابط','vsepr'], chem_equilibrium:['الاتزان الكيميائي','لوشاتلييه','ثابت الاتزان','equilibrium'], chem_titration:['الأملاح المنظمة','محلول منظم','نقطة التكافؤ','titration'], chem_analysis:['التحليل الكيميائي','تحليل كمي','مادة قياسية','analysis'], chem_thermochem:['إنتروبي','طاقة حرة','الكيمياء الحرارية','thermochemistry'], chem_heat_reactions:['الحرارة والطاقة في التفاعلات','إنثالبي','طارد للحرارة','ماص للحرارة','enthalpy'], chem_redox:['الأكسدة والاختزال','عدد الأكسدة','عامل مؤكسد','redox'], chem_galvanic:['الخلايا الجلفانية','التحليل الكهربائي','خلية دانيال','galvanic'], chem_electrochem:['الكيمياء الكهربائية','جهد الخلية','جهد الاختزال','electrochemistry'], chem_organic_intro:['الكيمياء العضوية','ألكانات','هيدروكربونات','organic'], chem_functional_groups:['المجموعات الوظيفية','كحولات','أحماض كربوكسيلية','ألدهيدات','functional'],
  bio_mendel:['الارتباط','الجينات المرتبطة','العبور الوراثي','مندلية'], bio_dna:['الحمض النووي','الهندسة الوراثية','dna'], bio_mutations:['الطفرات','الوراثة الجزيئية','طفرة'], bio_evolution:['التطور','الانتخاب الطبيعي'], bio_classification:['تصنيف الكائنات','الفيروسات','تصنيف'], bio_bacteria:['البكتيريا','البدائيات','بدائيات النوى'], bio_protists:['الطلائعيات','طلائعيات'], bio_fungi:['الفطريات','فطريات'], bio_plants:['النباتات اللاوعائية','النباتات الوعائية','لاوعائية'], bio_plant_hormones:['هرمونات النبات','تركيب النبات','هرموناته'], bio_invertebrates:['اللافقاريات','الإسفنجيات','اللاسعات'],
  quant_angles:['زوايا','توازي','متوازيين','قاطع','angles','parallel'],
  quant_areas:['مساحات','محيطات','مظللة','مركبة','areas','perimeters'],
  quant_circle_angles:['أوتار','محيطية','مركزية','قوس','circleangles'],
  quant_solids:['مجسمات','مكعب','أسطوانة','منشور','solids','cylinder'],
  quant_similarity:['تشابه','رباعية','متوازي الأضلاع','معين','similarity'],
  quant_coordinate:['إحداثية','الميل','إحداثيات','coordinate','slope'],
  quant_scale:['مقياس الرسم','خريطة','scale'],
  quant_graphs:['رسوم بيانية','جداول','منحنيات','أعمدة','graphs','charts'],
  quant_comparison:['مقارنة كمية','القيمة الأولى','القيمة الثانية','comparison'],
  quant_insufficient:['غير كافية','معطيات','insufficient'],
  quant_counting:['مبدأ العد','احتمالات','احتمال','counting','probability'],
};

export const LAB_EXACT_SKILL_TITLES: Record<string, readonly string[]> = {
  phys_motion_graph:['التمثيل البياني للحركة'], phys_acceleration:['الحركة في بعد واحد والتسارع'], phys_newton:['قوانين نيوتن للحركة'],
  math_functions:['الدوال والعلاقات'], math_trig:['النسب المثلثية في المثلث القائم'], math_sequences:['المتتابعات والمتسلسلات'],
  chem_mole:['المول والحسابات الكيميائية'], chem_gas:['قوانين الغازات والغاز المثالي'], chem_concentration:['المحاليل والذائبية والتركيز'],
  bio_osmosis:['النقل الخلوي والتمثيل الضوئي','النقل الخلوي والأسموزية'], bio_respiration:['التنفس الخلوي والانقسام الخلوي','التنفس الخلوي'], bio_population:['ديناميكية الجماعات الحيوية'],
  quant_fractions:['الكسور الاعتيادية والعشرية'], quant_divisibility:['قابلية القسمة والأعداد الأولية'], quant_mean:['المتوسط والوسيط والمنوال والمدى'],
  phys_friction:['القوى في بعدين والاحتكاك'], phys_work:['الشغل والطاقة والآلات'], phys_energy:['الطاقة الميكانيكية وحفظها'],
  math_logic:['المنطق الرياضي والبرهان'], math_exponents:['العبارات الجبرية والأسس'], math_equations:['المعادلات والمتباينات'],
  chem_periodic:['تركيب الذرة والجدول الدوري'], chem_trends:['الاتجاهات الدورية والكهروسالبية'], chem_yield:['الحسابات الكيميائية والمردود'],
  bio_cell:['تركيب الخلية وعضياتها'], bio_ecology:['المبادئ الأساسية لعلم البيئة'], bio_biomes:['المجتمعات والمناطق الحيوية'],
  quant_rounding:['التقدير والتقريب والقيمة المنزلية'], quant_currency:['التحويل بين العملات ووحدات القياس'], quant_work_age:['مسائل العمل المشترك والأعمار'],
  phys_momentum:['الزخم وحفظ الزخم'], phys_impulse:['الدفع والتصادمات'], phys_circular:['الحركة الدائرية والجاذبية'],
  math_linear_programming:['البرمجة الخطية والمتباينات'], math_polygons:['الهندسة المستوية والمضلعات'], math_circle:['الدائرة ومماساتها'],
  chem_states:['حالات المادة والغازات'], chem_colligative:['الخواص الجامعة للمحاليل'], chem_rate:['سرعة التفاعلات الكيميائية'],
  bio_cycles:['دورات المواد والاتزان البيئي'], bio_biodiversity:['التنوع الحيوي وحماية البيئة'], bio_behavior:['السلوك الحيواني والتواصل'],
  quant_cycles:['المسائل المهارية والدوريات (الساعة والأيام والطوابير والمصافحات)','المسائل المهارية والدوريات'], quant_trial:['التجريب بالخيارات والتعويض بأرقام صغيرة'], quant_pythagoras:['المثلثات المشهورة وفيثاغورس'],
  phys_fluids:['الموائع الساكنة والضغط'], phys_bernoulli:['الموائع المتحركة ومبدأ برنولي'], phys_thermo:['الديناميكا الحرارية وانتقال الحرارة'], phys_gas_expansion:['تمدد الغازات'], phys_waves:['الموجات والخصائص الموجية'], phys_sound:['الصوت وتأثير دوبلر'], phys_mirrors:['الضوء والانعكاس والمرايا'], phys_lenses:['الانكسار والعدسات'], phys_optics:['البصريات الهندسية وحسابات التكبير'], phys_interference:['التداخل والحيود والاستقطاب'], phys_coulomb:['الكهرباء الساكنة وقانون كولوم'],
  math_solids:['المجسمات والحجوم والمساحات'], math_transformations:['التحويلات الهندسية والتماثل'], math_probability:['الاحتمالات والتوافيق'], math_polynomials:['كثيرات الحدود ودوالها'], math_exp_log:['الدوال الأسية واللوغاريتمية'], math_matrices:['المصفوفات والمحددات'], math_trig_identities:['حساب المثلثات والمتطابقات'], math_sine_law:['قانون الجيب وجيب التمام'], math_circular_functions:['الدوال الدائرية والتمثيل البياني'], math_trig_equations:['المعادلات المثلثية'], math_conics:['القطوع المخروطية'],
  chem_vsepr:['الروابط الكيميائية ونظرية VSEPR'], chem_equilibrium:['الاتزان الكيميائي ومبدأ لوشاتلييه'], chem_titration:['المعايرة والأملاح المنظمة'], chem_analysis:['التحليل الكيميائي والمعايرة'], chem_thermochem:['الكيمياء الحرارية والإنتروبي'], chem_heat_reactions:['الحرارة والطاقة في التفاعلات'], chem_redox:['الأكسدة والاختزال والخلايا الكهروكيميائية'], chem_galvanic:['الخلايا الجلفانية والتحليل الكهربائي'], chem_electrochem:['الكيمياء الكهربائية وتطبيقاتها'], chem_organic_intro:['مقدمة في الكيمياء العضوية'], chem_functional_groups:['المجموعات الوظيفية والعضوية'],
  bio_mendel:['الوراثة المندلية والارتباط'], bio_dna:['الحمض النووي والهندسة الوراثية'], bio_mutations:['علم الوراثة الجزيئية والطفرات'], bio_evolution:['التطور والانتخاب الطبيعي'], bio_classification:['تصنيف الكائنات الحية والفيروسات'], bio_bacteria:['البكتيريا والبدائيات'], bio_protists:['الطلائعيات'], bio_fungi:['الفطريات'], bio_plants:['النباتات اللاوعائية والوعائية'], bio_plant_hormones:['تركيب النبات وهرموناته'], bio_invertebrates:['اللافقاريات والإسفنجيات واللاسعات'],
  quant_angles:['الزوايا والتوازي والمضلعات'],
  quant_areas:['مساحات ومحيطات الأشكال المركبة والمظللة'],
  quant_circle_angles:['الدائرة والأوتار والزوايا المحيطية والمركزية'],
  quant_solids:['المجسمات (المكعب والأسطوانة والمنشور)'],
  quant_similarity:['تشابه المثلثات وخصائص الأشكال الرباعية'],
  quant_coordinate:['الهندسة الإحداثية والميل'],
  quant_scale:['مقياس الرسم'],
  quant_graphs:['قراءة الرسوم البيانية والجداول والمنحنيات'],
  quant_comparison:['استراتيجية أسئلة المقارنة الكمية'],
  quant_insufficient:['كشف المعطيات غير الكافية'],
  quant_counting:['مبدأ العد والاحتمالات'],
};
const normTitle=(v:string)=>v.trim().replace(/\s+/g,' ').toLowerCase();
export function exactTitleLabId(title:string|null|undefined): string|null {
  const n=normTitle(title??''); if(!n) return null;
  for(const [id,titles] of Object.entries(LAB_EXACT_SKILL_TITLES)) if(titles.some((x)=>normTitle(x)===n)) return id;
  return null;
}
export const LAB_SKILL_SLUG_ALIASES: Record<string, readonly string[]> = {
  quant_percent:['gat_quant_percentages','gat_quant_percent','quant_percent'],
  quant_ratio:['gat_quant_ratio','gat_quant_ratios','quant_ratio'],
  quant_speed:['gat_quant_speed_time','gat_quant_speed','quant_speed'],
  quant_fractions:['gat_quant_fractions','quant_fractions'], quant_divisibility:['gat_quant_divisibility','quant_divisibility'], quant_mean:['gat_quant_mean','gat_quant_statistics','quant_mean'],
  quant_rounding:['gat_quant_rounding','quant_rounding'], quant_currency:['gat_quant_currency','quant_currency'], quant_work_age:['gat_quant_work_age','quant_work_age'],
  quant_cycles:['gat_quant_cycles','quant_cycles'], quant_trial:['gat_quant_trial','quant_trial'], quant_pythagoras:['gat_quant_pythagoras','quant_pythagoras'],
};
export function matchSkillForLab<T extends {title_ar?:string|null;slug?:string|null;axis_ar?:string|null}>(labId:string, skills:readonly T[]): T|null {
  const exactIdFor=(title:string|null|undefined)=>exactTitleLabId(title);
  const exactSkill=skills.find((s)=>exactIdFor(s.title_ar)===labId); if(exactSkill) return exactSkill;
  const aliases=LAB_SKILL_SLUG_ALIASES[labId]??[];
  const bySlug=skills.find((s)=>aliases.includes((s.slug??'').toLowerCase()));
  if(bySlug) return bySlug;
  const keys=LAB_SKILL_KEYWORDS[labId]??[]; if(!keys.length) return null;
  let best:T|null=null; let bestScore=0;
  for(const s of skills){
    const title=(s.title_ar??'').toLowerCase(); if(exactIdFor(s.title_ar) && exactIdFor(s.title_ar)!==labId) continue; const axis=(s.axis_ar??'').toLowerCase();
    const slugTokens=(s.slug??'').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
    let score=0;
    for(const k0 of keys){ const k=k0.toLowerCase();
      if(/^[a-z]+$/.test(k)){ if(slugTokens.includes(k)) score+=2; }
      else { if(title.includes(k)) score+=3; else if(axis.includes(k)) score+=1; }
    }
    // Never let a generic measurement skill win a chemistry lab via axis text.
    if(labId.startsWith('chem_') && /قياس|وحدات|أبعاد/.test(title)) score=0;
    if(score>bestScore){bestScore=score;best=s;}
  }
  return bestScore>=3?best:null;
}
export type PhClass='حمضي'|'متعادل'|'قاعدي';
export function classifyPh(ph:number,tempC:number):PhClass{
  const n=neutralPhAt(tempC); if(Math.abs(ph-n)<0.05) return 'متعادل'; return ph<n?'حمضي':'قاعدي';
}
export function neutralPhAt(tempC:number):number{return Number((7-(tempC-25)*0.0115).toFixed(2));}
export function phRuleAr(tempC:number):string{const n=neutralPhAt(tempC);return `عند ${tempC}°C التعادل ${n}: أقل منه حمضي، وأكبر منه قاعدي. سبعة للتعادل عند 25°C فقط.`;}
