import {
  normalizePercentTokens,
  toWesternDigits,
  type BidiExamContext,
} from '../../src/lib/bidiTokenizer';
import { normalizeBareEquationsToLatex } from './auditAndFixTahsiliBidi';

export type BidiDefectType =
  | 'REVERSED_PERCENT'
  | 'ARABIC_INDIC_DIGIT'
  | 'MIXED_NUMERALS'
  | 'BARE_EQUATION';

export interface BidiValidationResult {
  context: BidiExamContext;
  defects: BidiDefectType[];
  normalizedText: string;
  valid: boolean;
}

const REVERSED_PERCENT_RE = /[%٪]\s*[0-9٠-٩]/;
const ARABIC_INDIC_RE = /[٠-٩]/;
const WESTERN_DIGIT_RE = /[0-9]/;

/**
 * Validates and normalizes any question/explanation/trap string according to
 * its exam context (`gat`, `tahsili`, or `step`).
 */
export function validateAndNormalizeBidiText(
  raw: string,
  context: BidiExamContext
): BidiValidationResult {
  const defects: BidiDefectType[] = [];
  if (!raw) {
    return { context, defects, normalizedText: raw, valid: true };
  }

  if (context === 'step') {
    if (ARABIC_INDIC_RE.test(raw)) {
      defects.push('ARABIC_INDIC_DIGIT');
    }
    const normalized = toWesternDigits(raw);
    return { context, defects, normalizedText: normalized, valid: defects.length === 0 };
  }

  // GAT & Tahsili rules
  if (REVERSED_PERCENT_RE.test(raw)) {
    defects.push('REVERSED_PERCENT');
  }

  const hasArDigits = ARABIC_INDIC_RE.test(raw);
  const hasWestDigits = WESTERN_DIGIT_RE.test(raw);
  if (hasArDigits && hasWestDigits) {
    defects.push('MIXED_NUMERALS');
  } else if (hasArDigits) {
    defects.push('ARABIC_INDIC_DIGIT');
  }

  let next = normalizePercentTokens(raw);
  next = toWesternDigits(next);

  const eqRes = normalizeBareEquationsToLatex(next);
  if (eqRes.replacements > 0) {
    defects.push('BARE_EQUATION');
    next = eqRes.text;
  }

  return {
    context,
    defects,
    normalizedText: next,
    valid: defects.length === 0,
  };
}

export interface BidiGoldenFixture {
  id: string;
  context: BidiExamContext;
  input: string;
  expectedCanonical: string;
  expectedDefects: BidiDefectType[];
}

export const BIDI_GOLDEN_FIXTURES: readonly BidiGoldenFixture[] = [
  {
    id: 'gat-percent-reversed',
    context: 'gat',
    input: 'ارتفعت المبيعات بنسبة %15 ثم انخفضت ٪5.',
    expectedCanonical: 'ارتفعت المبيعات بنسبة 15% ثم انخفضت 5%.',
    expectedDefects: ['REVERSED_PERCENT'],
  },
  {
    id: 'gat-mixed-numerals',
    context: 'gat',
    input: 'اشترى طالب ٣ كتب بسعر 25 ريالاً بنسبة خصم 15%.',
    expectedCanonical: 'اشترى طالب 3 كتب بسعر 25 ريالاً بنسبة خصم 15%.',
    expectedDefects: ['MIXED_NUMERALS'],
  },
  {
    id: 'tahsili-bare-equation',
    context: 'tahsili',
    input: 'تذكّر أن البعد البؤري للمرآة f = R/2 وسرعة الموجة v = f lambda.',
    expectedCanonical: 'تذكّر أن البعد البؤري للمرآة $f = R/2$ وسرعة الموجة $v = f lambda$.',
    expectedDefects: ['BARE_EQUATION'],
  },
  {
    id: 'tahsili-lens-equation',
    context: 'tahsili',
    input: 'نطبق معادلة العدسة الرقيقة 1/f = 1/do + 1/di لحساب بعد الصورة.',
    expectedCanonical: 'نطبق معادلة العدسة الرقيقة $1/f = 1/do + 1/di$ لحساب بعد الصورة.',
    expectedDefects: ['BARE_EQUATION'],
  },
  {
    id: 'step-full-english-clean',
    context: 'step',
    input: 'The train departed at 10:30 AM and arrived 2 hours later (15% delay).',
    expectedCanonical: 'The train departed at 10:30 AM and arrived 2 hours later (15% delay).',
    expectedDefects: [],
  },
];
