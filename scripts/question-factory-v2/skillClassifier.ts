import type { RawIntakeItem, SubjectKey } from './types';

export interface SkillCandidate {
  skillSlug: string;
  subject: SubjectKey;
  score: number;
  evidence: string[];
}

export interface RealSkillClassification {
  skillSlug: string;
  subject: SubjectKey;
  confidence: number;
  evidenceWords: string[];
  ambiguous: boolean;
  candidateSkills: SkillCandidate[];
  isWitnessQuestion: boolean;
}

interface SkillDefinition {
  slug: string;
  subject: SubjectKey;
  keywords: ReadonlyArray<string>;
}

const SKILL_DEFINITIONS: ReadonlyArray<SkillDefinition> = [
  // Tahsili Physics (all 32 canonical skills)
  { slug: 'phys_10_01', subject: 'physics', keywords: ['القياس', 'الوحدات', 'تحليل الأبعاد', 'بادئة', 'النظام الدولي', 'كمية قياسية', 'كمية متجهة'] },
  { slug: 'phys_10_02', subject: 'physics', keywords: ['إزاحة', 'سرعة متوسطة', 'منحنى الموقع', 'الخط المستقيم', 'الحركة المنتظمة'] },
  { slug: 'phys_10_03', subject: 'physics', keywords: ['تسارع', 'السقوط الحر', 'معادلات الحركة', 'سرعة نهائية', 'سرعة ابتدائية'] },
  { slug: 'phys_10_04', subject: 'physics', keywords: ['قوانين نيوتن', 'قانون نيوتن', 'الوزن الظاهري', 'القوة المحصلة', 'القصور الذاتي'] },
  { slug: 'phys_10_05', subject: 'physics', keywords: ['الاحتكاك', 'معامل الاحتكاك', 'سطح مائل', 'القوة العمودية', 'الاحتكاك الحركي'] },
  { slug: 'phys_10_06', subject: 'physics', keywords: ['المقذوف', 'المقذوفات', 'أقصى ارتفاع', 'المدى الأفقي', 'الحركة في بعدين'] },
  { slug: 'phys_11_01', subject: 'physics', keywords: ['الجذب الكوني', 'ثابت الجذب', 'الجاذبية', 'كبلر', 'السرعة المدارية', 'تسارع مركزي'] },
  { slug: 'phys_11_02', subject: 'physics', keywords: ['العزم', 'ذراع القوة', 'الديناميكا الدورانية', 'السرعة الزاوية', 'الاتزان الدوراني'] },
  { slug: 'phys_11_03', subject: 'physics', keywords: ['الزخم', 'حفظ الزخم', 'الدفع', 'التصادم المرن', 'التصادم غير المرن'] },
  { slug: 'phys_11_04', subject: 'physics', keywords: ['الشغل', 'القدرة الميكانيكية', 'الآلات البسيطة', 'الفائدة الميكانيكية', 'الكفاءة الميكانيكية'] },
  { slug: 'phys_11_05', subject: 'physics', keywords: ['طاقة حركية', 'طاقة وضع', 'حفظ الطاقة', 'الطاقة الميكانيكية', 'جول'] },
  { slug: 'phys_11_06', subject: 'physics', keywords: ['الحرارة النوعية', 'الديناميكا الحرارية', 'السعة الحرارية', 'الإنتروبي', 'كلفن'] },
  { slug: 'phys_11_07', subject: 'physics', keywords: ['الموائع الساكنة', 'الضغط الهيدروستاتيكي', 'باسكال', 'أرخميدس', 'قوة الطفو'] },
  { slug: 'phys_11_08', subject: 'physics', keywords: ['قانون هوك', 'النابض', 'البندول البسيط', 'الحركة التوافقية', 'الزمن الدوري للبندول'] },
  { slug: 'phys_11_09', subject: 'physics', keywords: ['موجة', 'الموجة', 'الموجات', 'طول موجي', 'تردد', 'موجة موقوفة', 'بطون', 'سعة الموجة', 'هرتز'] },
  { slug: 'phys_11_10', subject: 'physics', keywords: ['صوت', 'الصوت', 'دوبلر', 'رنين', 'عمود هوائي', 'ديسيبل', 'أعمدة هوائية'] },
  { slug: 'phys_12_01', subject: 'physics', keywords: ['الضوء', 'ضوء', 'استقطاب', 'الاستضاءة', 'شدة الإضاءة', 'موجة مستعرضة', 'لوكس'] },
  { slug: 'phys_12_02', subject: 'physics', keywords: ['مرآة', 'المرايا', 'انعكاس', 'زاوية السقوط', 'نصف قطر تكور', 'بؤرة المرآة'] },
  { slug: 'phys_12_03', subject: 'physics', keywords: ['انكسار', 'سنل', 'معامل الانكسار', 'الانعكاس الكلي', 'زاوية حرجة'] },
  { slug: 'phys_12_04', subject: 'physics', keywords: ['عدسة', 'العدسات', 'محدبة', 'مقعرة', 'بعد بؤري', 'قصر النظر', 'التكبير'] },
  { slug: 'phys_12_05', subject: 'physics', keywords: ['تداخل', 'حيود', 'يونج', 'هدب', 'شقي يونج'] },
  { slug: 'phys_12_06', subject: 'physics', keywords: ['كولوم', 'الكهرباء الساكنة', 'شحنة كهربائية', 'الشحنة الأساسية', 'الكشاف الكهربائي'] },
  { slug: 'phys_12_07', subject: 'physics', keywords: ['المجال الكهربائي', 'فرق الجهد الكهربائي', 'المكثف', 'السعة الكهربائية', 'فارد'] },
  { slug: 'phys_12_08', subject: 'physics', keywords: ['تيار كهربائي', 'قانون أوم', 'مقاومة كهربائية', 'بطارية', 'أوم', 'أمبير', 'فولت'] },
  { slug: 'phys_12_09', subject: 'physics', keywords: ['توصيل التوالي', 'توصيل التوازي', 'المقاومة المكافئة', 'كيرشوف', 'دائرة توازي', 'دائرة توالي'] },
  { slug: 'phys_12_10', subject: 'physics', keywords: ['المجال المغناطيسي', 'القوة المغناطيسية', 'تسلا', 'سلك يمر به تيار', 'مغناطيس'] },
  { slug: 'phys_12_11', subject: 'physics', keywords: ['الحث الكهرومغناطيسي', 'قانون لنز', 'قوة دافعة حثية', 'فاراداي', 'التدفق المغناطيسي'] },
  { slug: 'phys_12_12', subject: 'physics', keywords: ['المحول الكهربائي', 'الملف الابتدائي', 'الملف الثانوي', 'التيار المتردد', 'محول رافع'] },
  { slug: 'phys_12_13', subject: 'physics', keywords: ['التأثير الكهروضوئي', 'طاقة الفوتون', 'ثابت بلانك', 'تردد العتبة', 'كومبتون'] },
  { slug: 'phys_12_14', subject: 'physics', keywords: ['نموذج بور', 'طيف الهيدروجين', 'الليزر', 'مستويات الطاقة', 'انتقال الإلكترون'] },
  { slug: 'phys_12_15', subject: 'physics', keywords: ['أشباه الموصلات', 'الدايود', 'الوصلة الثنائية', 'الترانزستور', 'انحياز أمامي'] },
  { slug: 'phys_12_16', subject: 'physics', keywords: ['عمر النصف', 'الاضمحلال الإشعاعي', 'أشعة ألفا', 'أشعة بيتا', 'الفيزياء النووية', 'نظير مشع'] },
  { slug: 'phys_impulse_collisions', subject: 'physics', keywords: ['الدفع والتصادمات', 'قوة الدفع', 'التصادمات', 'زمن التلامس', 'مقدار الدفع'] },
  { slug: 'phys_capacitors', subject: 'physics', keywords: ['المكثفات الكهربائية', 'سعة المكثف', 'لوحي المكثف', 'تخزين الشحنة', 'ميكروفاراد'] },
  { slug: 'phys_bernoulli', subject: 'physics', keywords: ['مبدأ برنولي', 'الموائع المتحركة', 'معادلة الاستمرارية', 'معدل التدفق', 'أنبوب تدفق'] },
  { slug: 'phys_relativity', subject: 'physics', keywords: ['النسبية الخاصة', 'أينشتاين', 'طاقة السكون', 'تمدد الزمن', 'انكماش الطول'] },
  { slug: 'phys_nuclear_reactions', subject: 'physics', keywords: ['التفاعلات النووية', 'الانشطار النووي', 'الاندماج النووي', 'العدد الكتلي', 'معادلة نووية'] },
  { slug: 'phys_particles', subject: 'physics', keywords: ['الجسيمات الأولية', 'الكواركات', 'الباريونات', 'الليبتونات', 'النموذج المعياري'] },
  { slug: 'phys_gas_expansion', subject: 'physics', keywords: ['قانون بويل', 'قانون شارل', 'التمدد الحراري', 'الغاز المثالي', 'ضغط الغاز وحجمه'] },
  { slug: 'phys_magnification', subject: 'physics', keywords: ['التكبير البصري', 'قوة التكبير', 'طول الصورة', 'طول الجسم', 'الآلات البصرية'] },
  { slug: 'phys_quantum_atom', subject: 'physics', keywords: ['فيزياء الكم والذرة', 'تكميم الطاقة', 'دي برولي', 'هايزنبرغ', 'الكمية الذرية'] },

  // Tahsili Chemistry & Biology
  { slug: 'chem_10_03', subject: 'chemistry', keywords: ['معادلة كيميائية', 'مول', 'أفوجادرو', 'تفاعل', 'تأكسد', 'حمض', 'قاعدة', 'pH'] },
  { slug: 'bio_10_01', subject: 'biology', keywords: ['خلية', 'ميتوكندريا', 'انقسام', 'وراثة', 'DNA', 'إنزيم', 'تمثيل ضوئي'] },

  // Tahsili Math
  { slug: 'math_12_01', subject: 'math', keywords: ['مساحة مظللة', 'مربع', 'دائرة', 'محيط', 'نصف قطر'] },
  { slug: 'math_11_01', subject: 'math', keywords: ['رسم بياني', 'أعمدة', 'قطاعات دائرية', 'ميل الخط', 'التمثيل البياني'] },

  // GAT Quantitative
  { slug: 'quant-powers', subject: 'gat', keywords: ['أسس', 'الأس', 'قوى', 'جذر', 'مربع كامل'] },
  { slug: 'quant-percentages', subject: 'gat', keywords: ['نسبة مئوية', 'خصم', 'ربح', 'خسارة', 'السعر الأصلي', 'سعر البيع'] },
  { slug: 'quant-shaded-areas', subject: 'gat', keywords: ['المساحة المظللة', 'مربع خارجي', 'دائرة تمس'] },
  { slug: 'quant-triangles-pythagoras', subject: 'gat', keywords: ['فيثاغورس', 'مثلث قائم', 'الوتر', 'زاوية داخلية'] },

  // GAT Verbal
  { slug: 'gat-analogy', subject: 'gat', keywords: ['التناظر اللفظي', 'العلاقة المشابهة', 'اختر الزوج', 'تناظر'] },
  { slug: 'gat-contextual-error', subject: 'gat', keywords: ['الخطأ السياقي', 'الكلمة التي لا تتفق', 'سياق الجملة'] },
  { slug: 'gat-sentence-completion', subject: 'gat', keywords: ['إكمال الجمل', 'املأ الفراغ', 'الفراغين'] },

  // STEP
  { slug: 'step-grammar-core', subject: 'step', keywords: ['grammar', 'choose the correct', 'verb', 'tense', 'conditional', 'if she', 'have been', 'clause'] },
  { slug: 'step-reading-core', subject: 'step', keywords: ['passage', 'according to the text', 'author implies', 'main idea', 'paragraph'] },
  { slug: 'step-compositional-core', subject: 'step', keywords: ['punctuation', 'capitalization', 'cohesion', 'comma', 'correctly punctuated'] },
];

export function classifySkillWithEvidence(
  item: RawIntakeItem,
  options: { ambiguityDelta?: number; witnessThreshold?: number } = {}
): RealSkillClassification {
  const ambiguityDelta = options.ambiguityDelta ?? 0.12;
  const witnessThreshold = options.witnessThreshold ?? 0.85;
  const hay = `${item.stem} ${item.explanation ?? ''}`.toLowerCase();

  const candidates: SkillCandidate[] = [];
  for (const def of SKILL_DEFINITIONS) {
    const matched = def.keywords.filter((kw) => hay.includes(kw.toLowerCase()));
    if (matched.length > 0) {
      const score = Math.min(0.95, 0.55 + matched.length * 0.15);
      candidates.push({
        skillSlug: def.slug,
        subject: def.subject,
        score,
        evidence: matched,
      });
    }
  }

  candidates.sort((a, b) => b.score - a.score || b.evidence.length - a.evidence.length);

  if (item.skillSlugHint && item.skillSlugHint.trim()) {
    const slug = item.skillSlugHint.trim();
    const matchedCand = candidates.find((c) => c.skillSlug === slug);
    const evidenceWords = matchedCand?.evidence ?? [`hint:${slug}`];
    const confidence = matchedCand ? Math.max(0.9, matchedCand.score) : 0.9;
    return {
      skillSlug: slug,
      subject: item.subjectHint ?? matchedCand?.subject ?? 'physics',
      confidence,
      evidenceWords,
      ambiguous: false,
      candidateSkills: candidates.slice(0, 3),
      isWitnessQuestion: Boolean(item.metadata?.isWitness) || confidence >= witnessThreshold,
    };
  }

  if (candidates.length === 0) {
    return {
      skillSlug: 'unclassified',
      subject: item.subjectHint ?? 'physics',
      confidence: 0.2,
      evidenceWords: [],
      ambiguous: false,
      candidateSkills: [],
      isWitnessQuestion: false,
    };
  }

  const top = candidates[0];
  const second = candidates[1];
  const ambiguous = Boolean(second && top.score - second.score < ambiguityDelta);

  return {
    skillSlug: top.skillSlug,
    subject: item.subjectHint ?? top.subject,
    confidence: ambiguous ? Math.min(top.score, 0.59) : top.score,
    evidenceWords: top.evidence,
    ambiguous,
    candidateSkills: candidates.slice(0, 3),
    isWitnessQuestion: !ambiguous && top.score >= witnessThreshold,
  };
}
