import crypto from 'node:crypto';
import { classifySkillWithEvidence } from './skillClassifier';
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

export function classifySkill(item: RawIntakeItem): {
  skillSlug: string;
  subject: SubjectKey;
  confidence: number;
  evidenceWords: string[];
  ambiguous: boolean;
  candidateSkills: Array<{ skillSlug: string; score: number; evidence: string[] }>;
  isWitnessQuestion: boolean;
} {
  const res = classifySkillWithEvidence(item);
  return {
    skillSlug: res.skillSlug,
    subject: res.subject,
    confidence: res.confidence,
    evidenceWords: res.evidenceWords,
    ambiguous: res.ambiguous,
    candidateSkills: res.candidateSkills.map((c) => ({
      skillSlug: c.skillSlug,
      score: c.score,
      evidence: c.evidence,
    })),
    isWitnessQuestion: res.isWitnessQuestion,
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
    skillEvidenceWords: classification.evidenceWords,
    skillAmbiguous: classification.ambiguous,
    candidateSkills: classification.candidateSkills,
    isWitnessQuestion: classification.isWitnessQuestion,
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
    calcSpec: item.calcSpec,
  };
}
