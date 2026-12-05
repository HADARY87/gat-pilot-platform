import type { Section, Skill, UUID } from '../types/domain';

export type StepBucketKey = 'reading' | 'grammar' | 'listening' | 'compositional';

export interface CompositionalSubSkillItem {
  key: 'cohesion' | 'punctuation' | 'spelling' | 'capitalization';
  titleAr: string;
  titleEn: string;
  skillIds: UUID[];
}

export interface UnifiedStepSection {
  key: StepBucketKey;
  slug: string;
  titleEn: string;
  titleAr: string;
  fullTitleAr: string;
  weightPct: number;
  targetBankCount: number;
  subtitleAr: string;
  sectionIds: UUID[];
  skills: Skill[];
  skillIds: UUID[];
  subSkills: CompositionalSubSkillItem[];
}

const STEP_BUCKET_DEFS: Array<{
  key: StepBucketKey;
  slug: string;
  titleEn: string;
  titleAr: string;
  fullTitleAr: string;
  weightPct: number;
  subtitleAr: string;
}> = [
  {
    key: 'reading',
    slug: 'step-reading',
    titleEn: 'Reading Comprehension',
    titleAr: 'فهم المقروء',
    fullTitleAr: 'Reading Comprehension (فهم المقروء)',
    weightPct: 40,
    subtitleAr: 'فهم القطع، استنتاج الفكرة الرئيسة، والمفردات في السياق',
  },
  {
    key: 'grammar',
    slug: 'step-grammar',
    titleEn: 'Grammar & Structure',
    titleAr: 'القواعد والتراكيب',
    fullTitleAr: 'Grammar & Structure (القواعد والتراكيب)',
    weightPct: 30,
    subtitleAr: 'الأزمنة، التراكيب النحوية، والروابط والجمل الشرطية',
  },
  {
    key: 'listening',
    slug: 'step-listening',
    titleEn: 'Listening Comprehension',
    titleAr: 'فهم المسموع',
    fullTitleAr: 'Listening Comprehension (فهم المسموع)',
    weightPct: 20,
    subtitleAr: 'المحادثات والمقاطع الصوتية وفهم التفاصيل المنطوقة',
  },
  {
    key: 'compositional',
    slug: 'step-compositional',
    titleEn: 'Compositional Analysis',
    titleAr: 'التحليل الكتابي',
    fullTitleAr: 'Compositional Analysis (التحليل الكتابي)',
    weightPct: 10,
    subtitleAr: 'علامات الترقيم، الحروف الكبيرة، الإملاء، وترابط الجمل',
  },
];

const COMPOSITIONAL_SUB_SKILL_DEFS: Array<{
  key: CompositionalSubSkillItem['key'];
  titleAr: string;
  titleEn: string;
  keywords: string[];
}> = [
  {
    key: 'cohesion',
    titleAr: 'ترابط الجمل',
    titleEn: 'Cohesion',
    keywords: ['cohesion', 'coherence', 'transition', 'ترابط', 'الروابط', 'تسلسل'],
  },
  {
    key: 'punctuation',
    titleAr: 'علامات الترقيم',
    titleEn: 'Punctuation',
    keywords: ['punctuation', 'comma', 'period', 'ترقيم'],
  },
  {
    key: 'spelling',
    titleAr: 'الإملاء',
    titleEn: 'Spelling',
    keywords: ['spelling', 'orthography', 'إملاء', 'املاء'],
  },
  {
    key: 'capitalization',
    titleAr: 'الحروف الكبيرة',
    titleEn: 'Capitalization',
    keywords: ['capital', 'capitalization', 'الحروف الكبيرة', 'كبيرة'],
  },
];

function classifyStepBucket(slug: string, titleAr: string): StepBucketKey {
  const hay = `${slug} ${titleAr}`.toLowerCase();
  if (hay.includes('read') || hay.includes('مقروء') || hay.includes('قراءة')) {
    return 'reading';
  }
  if (
    hay.includes('gram') ||
    hay.includes('struct') ||
    hay.includes('قواعد') ||
    hay.includes('تراكيب')
  ) {
    return 'grammar';
  }
  if (hay.includes('listen') || hay.includes('مسموع') || hay.includes('استماع')) {
    return 'listening';
  }
  return 'compositional';
}

function buildCompositionalSubSkills(compSkills: Skill[]): CompositionalSubSkillItem[] {
  const allCompIds = compSkills.map((s) => s.id);
  return COMPOSITIONAL_SUB_SKILL_DEFS.map((def) => {
    const matchedIds = compSkills
      .filter((s) => {
        const hay = `${s.slug} ${s.title_ar}`.toLowerCase();
        return def.keywords.some((kw) => hay.includes(kw));
      })
      .map((s) => s.id);

    return {
      key: def.key,
      titleAr: def.titleAr,
      titleEn: def.titleEn,
      skillIds: matchedIds.length > 0 ? matchedIds : allCompIds,
    };
  });
}

/**
 * Unifies all STEP sections & skills into the exact 4 official weighted STEP buckets
 * ordered strictly by official weight: 40% Reading -> 30% Grammar -> 20% Listening -> 10% Compositional Analysis.
 */
export function buildUnifiedStepSections(
  sections: Section[],
  skills: Skill[]
): UnifiedStepSection[] {
  const bucketMap = new Map<StepBucketKey, { sectionIds: UUID[]; skills: Skill[] }>([
    ['reading', { sectionIds: [], skills: [] }],
    ['grammar', { sectionIds: [], skills: [] }],
    ['listening', { sectionIds: [], skills: [] }],
    ['compositional', { sectionIds: [], skills: [] }],
  ]);

  const sectionBucketById = new Map<UUID, StepBucketKey>();

  for (const sec of sections) {
    const key = classifyStepBucket(sec.slug, sec.title_ar);
    sectionBucketById.set(sec.id, key);
    bucketMap.get(key)!.sectionIds.push(sec.id);
  }

  for (const skill of skills) {
    const key =
      sectionBucketById.get(skill.section_id) ??
      classifyStepBucket(skill.slug, skill.title_ar);
    bucketMap.get(key)!.skills.push(skill);
  }

  return STEP_BUCKET_DEFS.map((def) => {
    const bucket = bucketMap.get(def.key)!;
    return {
      ...def,
      targetBankCount: def.weightPct * 20,
      sectionIds: bucket.sectionIds,
      skills: bucket.skills,
      skillIds: bucket.skills.map((s) => s.id),
      subSkills: def.key === 'compositional' ? buildCompositionalSubSkills(bucket.skills) : [],
    };
  });
}
