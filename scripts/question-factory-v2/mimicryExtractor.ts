import { guessFigureSpecFromStem } from './extraction';
import { normalizeRawItem } from './normalizer';
import { classifySkillWithEvidence } from './skillClassifier';
import type { CognitiveMode, FigureSpec, QuestionCard, RawIntakeItem } from './types';

export interface PatternCard {
  sourceRef: string;
  skillSlug: string;
  cognitiveMode: CognitiveMode;
  trap: string;
  difficulty: 1 | 2 | 3 | 4 | 5;
  figureNeed: {
    required: boolean;
    suggestedKind: FigureSpec['kind'] | null;
  };
  evidenceWords: string[];
}

export interface MimicryDraftResult {
  pattern: PatternCard;
  siblingDraft: QuestionCard;
  similarityToSource: number;
  status: 'draft_ready' | 'quarantined';
  quarantineReasons: string[];
}

function tokenizeNormalized(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 1);
}

/**
 * Deterministic token Jaccard + overlap similarity against commercial source stem.
 */
export function computeStemSimilarity(sourceStem: string, draftStem: string): number {
  const aNorm = sourceStem.trim().toLowerCase().replace(/\s+/g, ' ');
  const bNorm = draftStem.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!aNorm || !bNorm) return 0;
  if (aNorm === bNorm) return 1;

  const setA = new Set(tokenizeNormalized(aNorm));
  const setB = new Set(tokenizeNormalized(bNorm));
  if (setA.size === 0 || setB.size === 0) return 0;

  let intersection = 0;
  for (const token of setA) {
    if (setB.has(token)) intersection += 1;
  }
  const union = new Set([...setA, ...setB]).size;
  return Number((intersection / union).toFixed(3));
}

function mutateNumbersInText(text: string, factor = 2): string {
  return text.replace(/\b(\d+(?:\.\d+)?)\b/g, (match) => {
    const num = Number.parseFloat(match);
    if (Number.isNaN(num) || num === 0) return match;
    const mutated = Number.isInteger(num * factor) ? String(num * factor) : (num * factor).toFixed(1);
    return mutated;
  });
}

export interface MimicryOptions {
  similarityThreshold?: number;
  customSiblingStem?: string;
  customSiblingOptions?: RawIntakeItem['options'];
  numberScaleFactor?: number;
}

export function extractMimicryDraft(
  sourceItem: RawIntakeItem,
  options: MimicryOptions = {}
): MimicryDraftResult {
  const similarityThreshold = options.similarityThreshold ?? 0.72;
  const classification = classifySkillWithEvidence(sourceItem);
  const guessedFigure = sourceItem.figureSpec ?? guessFigureSpecFromStem(sourceItem.stem);

  const pattern: PatternCard = {
    sourceRef: sourceItem.provenance.sourceRef,
    skillSlug: classification.skillSlug,
    cognitiveMode: sourceItem.cognitiveModeHint ?? (sourceItem.stem.includes('قارن') ? 'compare' : 'apply'),
    trap: sourceItem.triggerHint?.trim() || 'الخلط بين المتغيرات أو الوحدات أو عكس القانون',
    difficulty: sourceItem.difficultyHint ?? 2,
    figureNeed: {
      required: Boolean(guessedFigure),
      suggestedKind: guessedFigure?.kind ?? null,
    },
    evidenceWords: classification.evidenceWords,
  };

  const scale = options.numberScaleFactor ?? 2;
  const siblingStem =
    options.customSiblingStem ??
    `مسألة تطبيقية جديدة (${classification.skillSlug}): ${mutateNumbersInText(sourceItem.stem, scale)}`;

  const siblingOptions = options.customSiblingOptions ?? {
    A: sourceItem.options.A ? mutateNumbersInText(sourceItem.options.A, scale) : '',
    B: sourceItem.options.B ? mutateNumbersInText(sourceItem.options.B, scale) : '',
    C: sourceItem.options.C ? mutateNumbersInText(sourceItem.options.C, scale) : '',
    D: sourceItem.options.D ? mutateNumbersInText(sourceItem.options.D, scale) : '',
  };

  const similarityToSource = computeStemSimilarity(sourceItem.stem, siblingStem);
  const siblingRaw: RawIntakeItem = {
    ...sourceItem,
    rawId: `${sourceItem.rawId}-sibling`,
    stem: siblingStem,
    options: siblingOptions,
    figureSpec: guessedFigure,
  };

  const siblingDraft = normalizeRawItem(siblingRaw);
  siblingDraft.sourceStemSimilarity = similarityToSource;

  const quarantineReasons: string[] = [];
  if (similarityToSource >= similarityThreshold) {
    quarantineReasons.push(
      `TOO_SIMILAR_TO_SOURCE: similarity ${similarityToSource.toFixed(2)} >= ${similarityThreshold.toFixed(2)}. Verbatim/near-verbatim copy blocked.`
    );
  }
  if (classification.ambiguous) {
    quarantineReasons.push(
      `AMBIGUOUS_SKILL_LINK: candidates=${classification.candidateSkills.map((c) => c.skillSlug).join(', ')}`
    );
  }
  if (!siblingDraft.answer) {
    quarantineReasons.push('MISSING_ANSWER: sibling draft has no verified answer key.');
  }

  return {
    pattern,
    siblingDraft,
    similarityToSource,
    status: quarantineReasons.length > 0 ? 'quarantined' : 'draft_ready',
    quarantineReasons,
  };
}
