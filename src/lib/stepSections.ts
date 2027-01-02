import type { Section, Skill, SkillPerformanceMetric, UUID } from '../types/domain';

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
  realBankCount: number;
  subtitleAr: string;
}> = [
  {
    key: 'reading',
    slug: 'step-reading',
    titleEn: 'Reading Comprehension',
    titleAr: 'فهم المقروء',
    fullTitleAr: 'Reading Comprehension (فهم المقروء)',
    weightPct: 40,
    realBankCount: 324,
    subtitleAr: 'فهم القطع، استنتاج الفكرة الرئيسة، والمفردات في السياق',
  },
  {
    key: 'grammar',
    slug: 'step-grammar',
    titleEn: 'Grammar & Structure',
    titleAr: 'القواعد والتراكيب',
    fullTitleAr: 'Grammar & Structure (القواعد والتراكيب)',
    weightPct: 30,
    realBankCount: 231,
    subtitleAr: 'الأزمنة، التراكيب النحوية، والروابط والجمل الشرطية',
  },
  {
    key: 'listening',
    slug: 'step-listening',
    titleEn: 'Listening Comprehension',
    titleAr: 'فهم المسموع',
    fullTitleAr: 'Listening Comprehension (فهم المسموع)',
    weightPct: 20,
    realBankCount: 154,
    subtitleAr: 'المحادثات والمقاطع الصوتية وفهم التفاصيل المنطوقة',
  },
  {
    key: 'compositional',
    slug: 'step-compositional',
    titleEn: 'Compositional Analysis',
    titleAr: 'التحليل الكتابي',
    fullTitleAr: 'Compositional Analysis (التحليل الكتابي)',
    weightPct: 10,
    realBankCount: 86,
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

export const STEP_LIVE_BANK_TOTAL = STEP_BUCKET_DEFS.reduce(
  (sum, d) => sum + d.realBankCount,
  0
);

export function classifyStepBucket(slug: string, titleAr: string): StepBucketKey {
  const hay = `${slug} ${titleAr}`.toLowerCase();
  if (
    hay.includes('read') ||
    hay.includes('main-idea') ||
    hay.includes('main_idea') ||
    hay.includes('inference') ||
    hay.includes('skimming') ||
    hay.includes('scanning') ||
    hay.includes('vocab') ||
    hay.includes('مقروء') ||
    hay.includes('قراءة') ||
    hay.includes('فكرة رئيسة') ||
    hay.includes('استنتاج')
  ) {
    return 'reading';
  }
  if (
    hay.includes('gram') ||
    hay.includes('struct') ||
    hay.includes('tense') ||
    hay.includes('conditional') ||
    hay.includes('passive') ||
    hay.includes('modal') ||
    hay.includes('clause') ||
    hay.includes('pronoun') ||
    hay.includes('preposition') ||
    hay.includes('agreement') ||
    hay.includes('comparative') ||
    hay.includes('gerund') ||
    hay.includes('infinitive') ||
    hay.includes('قواعد') ||
    hay.includes('تراكيب') ||
    hay.includes('زمن') ||
    hay.includes('شرط') ||
    hay.includes('مبني للمجهول')
  ) {
    return 'grammar';
  }
  if (
    hay.includes('listen') ||
    hay.includes('dialogue') ||
    hay.includes('conversation') ||
    hay.includes('speaker') ||
    hay.includes('lecture') ||
    hay.includes('audio') ||
    hay.includes('مسموع') ||
    hay.includes('استماع') ||
    hay.includes('محادثة') ||
    hay.includes('حوار')
  ) {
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
      targetBankCount: def.realBankCount,
      sectionIds: bucket.sectionIds,
      skills: bucket.skills,
      skillIds: bucket.skills.map((s) => s.id),
      subSkills: def.key === 'compositional' ? buildCompositionalSubSkills(bucket.skills) : [],
    };
  });
}

/**
 * Aggregates raw STEP `skill_metrics` strictly into the 4 official weighted STEP sections
 * (eliminating any duplicate Arabic + English skill rows and blocking any non-STEP skills).
 */
export function aggregateStepSkillMetrics(
  sections: Section[],
  skills: Skill[],
  rawMetrics: SkillPerformanceMetric[]
): SkillPerformanceMetric[] {
  const unified = buildUnifiedStepSections(sections, skills);
  const metricBySkillId = new Map<UUID, SkillPerformanceMetric>();
  for (const m of rawMetrics) {
    metricBySkillId.set(m.skill_id, m);
  }

  return unified
    .map((bucket) => {
      const matched = bucket.skillIds
        .map((id) => metricBySkillId.get(id))
        .filter((m): m is SkillPerformanceMetric => Boolean(m));

      const attemptsCount = matched.reduce((sum, m) => sum + m.attempts_count, 0);
      const correctCount = matched.reduce((sum, m) => sum + m.correct_count, 0);
      const wrongCount = Math.max(0, attemptsCount - correctCount);
      const slowCount = matched.reduce(
        (sum, m) => sum + Math.round(m.slow_correct_rate * m.attempts_count),
        0
      );
      const weightedTimeSum = matched.reduce(
        (sum, m) => sum + m.avg_time_sec * m.attempts_count,
        0
      );

      const wrongRate = attemptsCount > 0 ? wrongCount / attemptsCount : 0;
      const slowRate = attemptsCount > 0 ? slowCount / attemptsCount : 0;
      const weaknessWeight = wrongRate * 0.7 + slowRate * 0.3;
      const avgTimeSec = attemptsCount > 0 ? Number((weightedTimeSum / attemptsCount).toFixed(1)) : 0;
      const targetTimeSec =
        matched[0]?.target_time_sec ??
        (bucket.key === 'reading' ? 75 : bucket.key === 'listening' ? 55 : 45);

      return {
        skill_id: bucket.skillIds[0] ?? bucket.slug,
        section_id: bucket.sectionIds[0] ?? bucket.slug,
        skill_slug: bucket.slug,
        skill_title_ar: `${bucket.titleAr} (${bucket.titleEn} - ${bucket.weightPct}%)`,
        target_time_sec: targetTimeSec,
        attempts_count: attemptsCount,
        correct_count: correctCount,
        wrong_rate: Number(wrongRate.toFixed(4)),
        slow_correct_rate: Number(slowRate.toFixed(4)),
        weakness_weight: Number(weaknessWeight.toFixed(4)),
        avg_time_sec: avgTimeSec,
      };
    })
    .sort((a, b) => {
      if (b.weakness_weight !== a.weakness_weight) return b.weakness_weight - a.weakness_weight;
      return b.attempts_count - a.attempts_count;
    });
}
