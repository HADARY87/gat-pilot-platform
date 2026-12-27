import crypto from 'node:crypto';
import type {
  CognitiveMode,
  OptionKey,
  QuestionCard,
  RawIntakeItem,
  SubjectKey,
} from './types';

const OPTION_KEYS: ReadonlyArray<OptionKey> = ['A', 'B', 'C', 'D'];

export function normalizeTextForHash(text: string): string {
  return text.trim().toLowerCase().replace(/\s+/g, ' ');
}

/**
 * Matches the deterministic SHA-256 contract used in `scripts/seed-tahsili-v2.mjs`.
 */
export function computeContentHash(
  stem: string,
  options: Record<OptionKey, string>
): string {
  const payload = [
    normalizeTextForHash(stem),
    normalizeTextForHash(options.A),
    normalizeTextForHash(options.B),
    normalizeTextForHash(options.C),
    normalizeTextForHash(options.D),
  ].join('|');
  return crypto.createHash('sha256').update(payload).digest('hex');
}

interface SkillRule {
  slug: string;
  subject: SubjectKey;
  keywords: ReadonlyArray<string>;
}

const SKILL_RULES: ReadonlyArray<SkillRule> = [
  { slug: 'phys_11_09', subject: 'physics', keywords: ['موجة', 'الموجة', 'طول موجي', 'تردد', 'موجة موقوفة'] },
  { slug: 'phys_11_10', subject: 'physics', keywords: ['صوت', 'دوبلر', 'رنين', 'أنبوب', 'ديسيبل'] },
  { slug: 'phys_12_01', subject: 'physics', keywords: ['الضوء', 'استقطاب', 'إضاءة', 'شدة الإضاءة'] },
  { slug: 'phys_12_02', subject: 'physics', keywords: ['مرآة', 'المرايا', 'انعكاس', 'زاوية السقوط'] },
  { slug: 'phys_12_03', subject: 'physics', keywords: ['انكسار', 'سنل', 'معامل الانكسار', 'زاوية حرجة'] },
  { slug: 'phys_12_04', subject: 'physics', keywords: ['عدسة', 'العدسات', 'محدبة', 'مقعرة', 'بعد بؤري'] },
  { slug: 'phys_12_05', subject: 'physics', keywords: ['تداخل', 'حيود', 'يونج', 'هدب'] },
  { slug: 'phys_12_08', subject: 'physics', keywords: ['تيار', 'أوم', 'مقاومة', 'دائرة', 'بطارية', 'مصباح'] },
  { slug: 'phys_10_02', subject: 'physics', keywords: ['إزاحة', 'سرعة متوسطة', 'منحنى الموقع', 'الزمن'] },
  { slug: 'math_12_01', subject: 'math', keywords: ['مساحة مظللة', 'مربع', 'دائرة', 'محيط', 'نصف قطر'] },
  { slug: 'math_11_01', subject: 'math', keywords: ['رسم بياني', 'أعمدة', 'نسبة مئوية', 'قطاعات دائرية', 'متوسط'] },
];

export function classifySkill(item: RawIntakeItem): {
  skillSlug: string;
  subject: SubjectKey;
  confidence: number;
} {
  if (item.skillSlugHint && item.skillSlugHint.trim()) {
    return {
      skillSlug: item.skillSlugHint.trim(),
      subject: item.subjectHint ?? 'physics',
      confidence: 0.95,
    };
  }

  const hay = `${item.stem} ${item.explanation ?? ''}`;
  let best: SkillRule | null = null;
  let bestHits = 0;

  for (const rule of SKILL_RULES) {
    let hits = 0;
    for (const kw of rule.keywords) {
      if (hay.includes(kw)) hits += 1;
    }
    if (hits > bestHits) {
      bestHits = hits;
      best = rule;
    }
  }

  if (best && bestHits > 0) {
    const confidence = Math.min(0.92, 0.55 + bestHits * 0.15);
    return {
      skillSlug: best.slug,
      subject: item.subjectHint ?? best.subject,
      confidence,
    };
  }

  return {
    skillSlug: 'unclassified',
    subject: item.subjectHint ?? 'physics',
    confidence: 0.2,
  };
}

function inferCognitiveMode(item: RawIntakeItem): CognitiveMode {
  if (item.cognitiveModeHint) return item.cognitiveModeHint;
  if (item.stem.includes('قارن')) return 'compare';
  if (item.stem.includes('ما الخطأ') || item.stem.includes('أي العبارات غير صحيحة')) return 'trap';
  if (item.stem.includes('$') || item.stem.includes('احسب') || item.stem.includes('أوجد')) return 'apply';
  return 'recall';
}

export function normalizeRawItem(item: RawIntakeItem): QuestionCard {
  const options: Record<OptionKey, string> = {
    A: (item.options.A ?? '').trim(),
    B: (item.options.B ?? '').trim(),
    C: (item.options.C ?? '').trim(),
    D: (item.options.D ?? '').trim(),
  };
  const stem = item.stem.trim();
  const classification = classifySkill(item);
  const answer = item.answer && OPTION_KEYS.includes(item.answer) ? item.answer : null;
  const contentHash = computeContentHash(stem, options);

  return {
    rawId: item.rawId,
    stem,
    options,
    answer,
    subject: classification.subject,
    skillSlug: classification.skillSlug,
    conceptId: item.conceptIdHint ?? null,
    skillConfidence: classification.confidence,
    grade: item.gradeHint ?? null,
    cognitiveMode: inferCognitiveMode(item),
    difficultyLevel: item.difficultyHint ?? 2,
    figureSpec: item.figureSpec ?? null,
    diagramSvg: null,
    audioTranscript: item.audioTranscript ?? null,
    sourceRef: item.provenance.sourceRef,
    provenance: item.provenance,
    triggerHint: (item.triggerHint ?? '').trim(),
    coreSolution: (item.explanation ?? '').trim(),
    distractorMap: { ...(item.distractorMap ?? {}) },
    contentHash,
    solverClaim: item.solverClaim,
  };
}
