import type { FoundationLesson } from '../features/dashboard/SkillCapsuleJourney';
import { classifyStepBucket, type StepBucketKey } from './stepSections';

/**
 * Sample-first skill-specific STEP foundation lessons (1 per official section).
 * Zero math-template wording: tailored strictly to English STEP skills.
 */
export const STEP_FOUNDATION_SAMPLES: Record<StepBucketKey, FoundationLesson> = {
  reading: {
    core_rule_ar:
      'لإيجاد الفكرة الرئيسة (Main Idea) في قطع STEP، اقرأ الجملة الأولى والأخيرة من كل فقرة واستخلص الفكرة التي تشمل معظم الجمل الداعمة — لا تفاصيل جانبية وردت مرة واحدة.',
    worked_example_ar:
      'If a passage discusses how solar panels reduce electricity bills, cut carbon emissions, and last 25 years, the main idea is: "Solar energy offers long-term economic and environmental benefits" — not merely "Panels last 25 years."',
    common_trap_ar:
      'تجنّب الخيار الضيّق جداً (تفصيلة واحدة من منتصف القطعة) أو الخيار الواسع جداً (معلومة عامة لم تركز عليها القطعة).',
    shortcut_ar:
      'اسأل نفسك: ما الجملة الواحدة التي لو حذفتَها لانهارت الفقرة كلها؟ هذه هي الفكرة الرئيسة.',
  },
  grammar: {
    core_rule_ar:
      'في الجمل الشرطية (Conditionals) وأزمنة الفعل في STEP، طابق زمن فعل الشرط (if-clause) مع زمن جواب الشرط (main clause) بدقة:\n• النوع الأول (واقعي مستقبلي): If + Present Simple → will + base verb.\n• النوع الثاني (افتراضي حالي): If + Past Simple → would + base verb.\n• النوع الثالث (ندم في الماضي): If + Past Perfect (had + V3) → would have + V3.',
    worked_example_ar:
      '"If she had reviewed her notes earlier, she would have passed easily." (ماضٍ تام had reviewed يقابله would have passed).',
    common_trap_ar:
      'لا تضع will أو would داخل جملة الشرط (بعد if مباشرة) في الجمل القياسية.',
    shortcut_ar:
      'ابحث عن نصف الجملة المكتمل أولاً لتحديد النوع (١ أو ٢ أو ٣)، ثم اختر الشكل المطابق فوراً.',
  },
  listening: {
    core_rule_ar:
      'في فهم المسموع (Listening Comprehension) ركّز على ثلاثة مفاتيح: (١) العلاقة بين المتحدثين، (٢) الهدف من الحديث أو القرار النهائي، (٣) الكلمات الانتقالية مثل but وhowever وactually التي تعكس المعنى قبل الإجابة.',
    worked_example_ar:
      'Speaker A: "Are we meeting at 3 PM?" — Speaker B: "I thought so too, but the manager moved it to 4:30." الإجابة الصحيحة هي 4:30 وليس 3:00.',
    common_trap_ar:
      'الوقوع في فخ الرقم أو الموعد الأول المذكور في المحادثة قبل أن يُصحَّح أو يُلغى في نهاية الحوار.',
    shortcut_ar:
      'دوّن ذهنياً الكلمة التي تأتي بعد (but / instead / actually)؛ فهي غالباً موضع السؤال.',
  },
  compositional: {
    core_rule_ar:
      'في التحليل الكتابي (Compositional Analysis) اختر أداة الربط (Transition) التي تعكس العلاقة المنطقية بين الجملتين: إضافة (Furthermore / Moreover)، تناقض (However / Nevertheless)، سبب ونتيجة (Therefore / Consequently)، مثال (For instance).',
    worked_example_ar:
      '"The experiment was expensive; however, it produced breakthrough results." استعملنا however لأن الجملة الثانية تعاكس توقع الأولى.',
    common_trap_ar:
      'استعمال الفاصلة وحدها بين جملتين مستقلتين (Comma Splice) أو اختيار رابط إضافة عند وجود تضاد.',
    shortcut_ar:
      'حدّد أولاً: هل الجملة الثانية «تؤيد» أم «تعارض» أم «تنتج عن» الأولى؟ ثم استبعد ٣ خيارات خلال ثانيتين.',
  },
};

export function resolveStepFoundationSample(
  slug: string | null | undefined,
  titleAr: string | null | undefined
): FoundationLesson {
  const bucket = classifyStepBucket(slug ?? '', titleAr ?? '');
  return STEP_FOUNDATION_SAMPLES[bucket];
}
