import type { OptionKey, QuestionCard, ValidationIssue, ValidationResult } from './types';

const OPTION_KEYS: ReadonlyArray<OptionKey> = ['A', 'B', 'C', 'D'];

const DIAGRAM_CUE_PATTERN =
  /(في الشكل|الرسم البياني|الشكل المجاور|في الدائرة الكهربائية|التمثيل البياني|من الرسم|من الشكل|in the figure|shown in the graph|diagram below)/i;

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
