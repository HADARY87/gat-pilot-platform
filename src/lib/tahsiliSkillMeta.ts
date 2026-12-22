import { stripAnswerHintSuffix } from './answerHint';

export interface TahsiliSkillMeta {
  topicTitleAr: string;
  summaryAr: string;
  subjectAr: string;
  gradeLabelAr: string | null;
}

const SUBJECT_BY_PREFIX: Record<string, string> = {
  math: 'الرياضيات',
  phys: 'الفيزياء',
  chem: 'الكيمياء',
  bio: 'الأحياء وعلوم البيئة',
};

const GRADE_LABEL_BY_CODE: Record<string, string> = {
  '10': 'أول ثانوي',
  '11': 'ثاني ثانوي',
  '12': 'ثالث ثانوي',
};

/**
 * Cleans raw Tahsili group/axis headers such as "رياضيات - الصف 10",
 * "الصف 11 - محور 02", or legacy "الأحياء" into a clean curriculum header.
 */
export function normalizeTahsiliHeader(raw: string | null | undefined): string {
  const cleaned = stripAnswerHintSuffix(raw);
  if (!cleaned) return 'مهارات التحصيلي';
  if (cleaned === 'الأحياء' || cleaned === 'أحياء') return 'الأحياء وعلوم البيئة';

  const strippedGrade = cleaned
    .replace(/\s*[-–—:•|]\s*الصف\s*[0-9\u0660-\u0669]{1,2}\s*$/g, '')
    .replace(/^\s*(?:رياضيات|الرياضيات)\s*$/g, 'الرياضيات')
    .replace(/^\s*(?:فيزياء|الفيزياء)\s*$/g, 'الفيزياء')
    .replace(/^\s*(?:كيمياء|الكيمياء)\s*$/g, 'الكيمياء')
    .replace(/^\s*(?:أحياء|الأحياء)\s*$/g, 'الأحياء وعلوم البيئة')
    .trim();

  return strippedGrade || cleaned;
}

/**
 * Deterministic topic title + concise 1-line student scope summary for all 130 Tahsili skills.
 * Keeps skill `id` and `slug` strictly immutable.
 */
export function getTahsiliSkillMeta(params: {
  slug?: string | null;
  titleAr?: string | null;
  axisAr?: string | null;
}): TahsiliSkillMeta {
  const topicTitleAr = (stripAnswerHintSuffix(params.titleAr) || 'مهارة تحصيلي')
  .replace(/[\(\[]?\s*(?:الصف\s*)?(?:أول|ثاني|ثالث)\s+ثانوي\s*[\)\]]?/gi, '')
  .replace(/\s*[—–-]\s*بند\s*[0-9\u0660-\u0669]+.*$/g, '')
  .trim() || 'مهارة تحصيلي';
  const slug = (params.slug ?? '').trim().toLowerCase();
  const match = /^(math|phys|chem|bio)_(10|11|12)_\d{2}$/.exec(slug);

  const prefix = match?.[1] ?? '';
  const gradeCode = match?.[2] ?? '';
  const subjectAr =
    SUBJECT_BY_PREFIX[prefix] || normalizeTahsiliHeader(params.axisAr);
  const gradeLabelAr = gradeCode ? (GRADE_LABEL_BY_CODE[gradeCode] ?? null) : null;

  let summaryAr: string;
  switch (prefix) {
    case 'math':
      summaryAr = `إتقان قوانين «${topicTitleAr}» وتطبيقاتها السريعة في الرياضيات.`;
      break;
    case 'phys':
      summaryAr = `فهم العلاقات الفيزيائية وحل مسائل «${topicTitleAr}» في الفيزياء.`;
      break;
    case 'chem':
      summaryAr = `تمييز المفاهيم والمعادلات الأساسية في «${topicTitleAr}» في الكيمياء.`;
      break;
    case 'bio':
      summaryAr = `استيعاب المفاهيم الحيوية والبيئية الأساسية في «${topicTitleAr}».`;
      break;
    default:
      summaryAr = `ملخص وتطبيقات «${topicTitleAr}» ضمن منهج ${subjectAr}.`;
      break;
  }

  return {
    topicTitleAr,
    summaryAr,
    subjectAr,
    gradeLabelAr,
  };
}
