import type { OptionKey, QuestionCard, ValidationIssue, ValidationResult } from './types';

const OPTION_KEYS: ReadonlyArray<OptionKey> = ['A', 'B', 'C', 'D'];

const DIAGRAM_CUE_PATTERN =
  /(في الشكل|الرسم البياني|الشكل المجاور|في الدائرة الكهربائية|التمثيل البياني|من الرسم|من الشكل|في الجدول|الجدول المجاور|في المخطط|الخريطة|in the figure|shown in the graph|diagram below|in the table|in the chart)/i;

const ARABIC_INDIC_DIGITS = /[\u0660-\u0669]/;
const LATIN_DIGITS = /[0-9]/;
const BIDI_OVERRIDE_CONTROL = /[\u202A-\u202E]/;
const PHYSICAL_UNIT_PATTERN = /(?:m\/s\^?2?|cm|Hz|ohm|\\Omega|\b[VWAm]\b|م\/ث|سم|هيرتز|هرتز|فولت|أوم|وات|متر|(?:^|\s)م(?:\s|$))/;

function hasDirectionError(texts: ReadonlyArray<string>, isEnglishLtr = false): boolean {
  for (const text of texts) {
    // 1. Disallowed explicit BiDi override controls (RLO/LRO/etc.)
    if (BIDI_OVERRIDE_CONTROL.test(text)) return true;

    // 2. Unbalanced BiDi isolate pairs (\u2066-\u2068 vs \u2069)
    const isolateOpen = (text.match(/[\u2066-\u2068]/g) ?? []).length;
    const isolateClose = (text.match(/\u2069/g) ?? []).length;
    if (isolateOpen !== isolateClose) return true;

    // 3. Reversed arithmetic tokens (e.g. leading `= 5 + 3` or trailing `10 + =`)
    if (/(?:^|\s)=\s*\d+\s*[+\-*/×÷]|\d+\s*[+\-*/×÷]\s*=(?:\s|$)/.test(text)) {
      return true;
    }

    if (isEnglishLtr) continue;

    // 4. Raw LTR equation mixed into Arabic text without KaTeX `$...$` or `<bdi dir="ltr">`
    const hasArabic = /[\u0600-\u06FF]/.test(text);
    const strippedMathAndBdi = text
      .replace(/\$[^$]*\$/g, ' ')
      .replace(/<bdi[^>]*dir=["']ltr["'][^>]*>[\s\S]*?<\/bdi>/gi, ' ');
    if (hasArabic && /[A-Za-z]\s*=\s*[-+]?\d/.test(strippedMathAndBdi)) {
      return true;
    }
  }
  return false;
}

export interface ValidateOptions {
  minSkillConfidence?: number;
  seenHashes?: Set<string>;
}

function checkKatexBalance(text: string): { balanced: boolean; hasEmpty: boolean } {
  let count = 0;
  let inMath = false;
  let segmentStart = -1;
  let hasEmpty = false;

  for (let i = 0; i < text.length; i += 1) {
    if (text[i] === '$' && text[i - 1] !== '\\') {
      count += 1;
      if (!inMath) {
        inMath = true;
        segmentStart = i + 1;
      } else {
        const inner = text.slice(segmentStart, i).trim();
        if (!inner) hasEmpty = true;
        inMath = false;
      }
    }
  }

  return { balanced: count % 2 === 0, hasEmpty };
}

export function validateQuestionCard(
  card: QuestionCard,
  options: ValidateOptions = {}
): ValidationResult {
  const minConfidence = options.minSkillConfidence ?? 0.6;
  const issues: ValidationIssue[] = [];

  if (card.skillConfidence < minConfidence || card.skillSlug === 'unclassified') {
    issues.push({
      code: 'LOW_SKILL_CONFIDENCE',
      severity: 'error',
      message: `Skill confidence ${card.skillConfidence.toFixed(2)} below minimum ${minConfidence.toFixed(2)} for '${card.skillSlug}'`,
    });
  }

  const textFields = [card.stem, card.options.A, card.options.B, card.options.C, card.options.D, card.coreSolution];
  for (const field of textFields) {
    const katex = checkKatexBalance(field);
    if (!katex.balanced) {
      issues.push({
        code: 'KATEX_UNBALANCED',
        severity: 'error',
        message: 'Unbalanced KaTeX "$" delimiter detected.',
      });
      break;
    }
    if (katex.hasEmpty) {
      issues.push({
        code: 'KATEX_EMPTY',
        severity: 'error',
        message: 'Empty KaTeX math segment "$$" detected.',
      });
      break;
    }
  }

  if (options.seenHashes) {
    if (options.seenHashes.has(card.contentHash)) {
      issues.push({
        code: 'DUPLICATE_CONTENT_HASH',
        severity: 'error',
        message: `Duplicate content_hash detected: ${card.contentHash.slice(0, 12)}`,
      });
    } else {
      options.seenHashes.add(card.contentHash);
    }
  }

  for (const key of OPTION_KEYS) {
    if (!card.options[key].trim()) {
      issues.push({
        code: 'MISSING_OPTION',
        severity: 'error',
        message: `Option ${key} is empty.`,
      });
    }
  }

  if (!card.answer || !OPTION_KEYS.includes(card.answer)) {
    issues.push({
      code: 'MISSING_ANSWER',
      severity: 'error',
      message: 'Correct answer key (A-D) is missing or invalid.',
    });
  } else {
    const wrongKeys = OPTION_KEYS.filter((key) => key !== card.answer);
    const missingDistractors = wrongKeys.filter((key) => !(card.distractorMap[key] ?? '').trim());
    if (missingDistractors.length > 0) {
      issues.push({
        code: 'INCOMPLETE_DISTRACTOR_MAP',
        severity: 'error',
        message: `distractor_map missing explanations for: ${missingDistractors.join(', ')}`,
      });
    }
  }

  if (card.skillAmbiguous) {
    issues.push({
      code: 'AMBIGUOUS_SKILL_LINK',
      severity: 'error',
      message: `Ambiguous skill link for '${card.skillSlug}' with close candidates.`,
    });
  }

  if (card.sourceStemSimilarity !== undefined && card.sourceStemSimilarity >= 0.72) {
    issues.push({
      code: 'TOO_SIMILAR_TO_SOURCE',
      severity: 'error',
      message: `Draft stem similarity (${card.sourceStemSimilarity.toFixed(2)}) exceeds mimicry ceiling.`,
    });
  }

  if (
    hasDirectionError(
      [card.stem, card.options.A, card.options.B, card.options.C, card.options.D],
      card.subject === 'step'
    )
  ) {
    issues.push({
      code: 'DIRECTION_ERROR',
      severity: 'error',
      message: 'RTL/LTR direction hygiene error (unisolated LTR equation or broken BiDi control).',
    });
  }

  const combinedForNumerals = [card.stem, card.options.A, card.options.B, card.options.C, card.options.D].join(' ');
  if (ARABIC_INDIC_DIGITS.test(combinedForNumerals) && LATIN_DIGITS.test(combinedForNumerals)) {
    issues.push({
      code: 'NUMERAL_MIXED',
      severity: 'error',
      message: 'Mixed Arabic-Indic (٠-٩) and Latin (0-9) numerals in the same question.',
    });
  }

  const normalizedOpts = OPTION_KEYS.map((k) => card.options[k].trim().toLowerCase().replace(/\s+/g, ' '));
  const nonEmptyOpts = normalizedOpts.filter(Boolean);
  if (nonEmptyOpts.length === 4 && new Set(nonEmptyOpts).size < 4) {
    issues.push({
      code: 'DUPLICATE_OPTIONS',
      severity: 'error',
      message: 'Options A-D must all be unique.',
    });
  }

  // Unit consistency: if options are numeric and some carry physical units while others omit them
  const numericOpts = OPTION_KEYS.map((k) => card.options[k].trim()).filter((o) => /\d|[\u0660-\u0669]/.test(o));
  if (numericOpts.length === 4) {
    const withUnits = numericOpts.filter((o) => PHYSICAL_UNIT_PATTERN.test(o)).length;
    if (withUnits > 0 && withUnits < 4) {
      issues.push({
        code: 'UNIT_INCONSISTENCY',
        severity: 'error',
        message: `Inconsistent units across numeric options (${withUnits}/4 include units).`,
      });
    }
  }

  if (DIAGRAM_CUE_PATTERN.test(card.stem) && !card.figureSpec) {
    issues.push({
      code: 'MISSING_FIGURE_SPEC',
      severity: 'error',
      message: 'Stem references a diagram/figure, but figure_spec is missing.',
    });
  }

  const valid = !issues.some((issue) => issue.severity === 'error');
  return { valid, issues };
}
