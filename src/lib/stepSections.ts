import type { Section, Skill, UUID } from '../types/domain';

export type StepBucketKey = 'reading' | 'grammar' | 'listening' | 'compositional';

export interface UnifiedStepSection {
  key: StepBucketKey;
  slug: string;
  titleAr: string;
  weightPct: number;
  subtitleAr: string;
  sectionIds: UUID[];
  skills: Skill[];
  skillIds: UUID[];
}

const STEP_BUCKET_DEFS: Array<{
  key: StepBucketKey;
  slug: string;
  titleAr: string;
  weightPct: number;
  subtitleAr: string;
}> = [
  {
    key: 'reading',
    slug: 'step-reading',
    titleAr: 'Reading Comprehension (فهم المقروء)',
    weightPct: 40,
    subtitleAr: 'فهم القطع، استنتاج الفكرة الرئيسة، والمفردات في السياق',
  },
  {
    key: 'grammar',
    slug: 'step-grammar',
    titleAr: 'Grammar & Structure (القواعد والتراكيب)',
    weightPct: 30,
    subtitleAr: 'الأزمنة، التراكيب النحوية، والروابط والجمل الشرطية',
  },
  {
    key: 'listening',
    slug: 'step-listening',
    titleAr: 'Listening Comprehension (فهم المسموع)',
    weightPct: 20,
    subtitleAr: 'المحادثات والمقاطع الصوتية وفهم التفاصيل المنطوقة',
  },
  {
    key: 'compositional',
    slug: 'step-compositional',
    titleAr: 'Compositional Analysis (التحليل الكتابي)',
    weightPct: 10,
    subtitleAr: 'علامات الترقيم، الحروف الكبيرة، الإملاء، وترابط الجمل',
  },
];

function classifyStepBucket(slug: string, titleAr: string): StepBucketKey {
  const hay = `${slug} ${titleAr}`.toLowerCase();
  if (hay.includes('read') || hay.includes('مقروء') || hay.includes('قراءة')) {
    return 'reading';
  }
  if (hay.includes('gram') || hay.includes('struct') || hay.includes('قواعد') || hay.includes('تراكيب')) {
    return 'grammar';
  }
  if (hay.includes('listen') || hay.includes('مسموع') || hay.includes('استماع')) {
    return 'listening';
  }
  // Compositional Analysis & all its sub-skills (Punctuation, Capitalization, Spelling, Cohesion, Writing)
  return 'compositional';
}

/**
 * Unifies all STEP sections & skills into the exact 4 official weighted STEP buckets
 * ordered strictly by official weight: 40% Reading -> 30% Grammar -> 20% Listening -> 10% Compositional Analysis.
 * Ensures Compositional Analysis sub-skills (Punctuation, Capitalization, Spelling, Cohesion)
 * are always grouped under one unified 10% section card.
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
      sectionIds: bucket.sectionIds,
      skills: bucket.skills,
      skillIds: bucket.skills.map((s) => s.id),
    };
  });
}
