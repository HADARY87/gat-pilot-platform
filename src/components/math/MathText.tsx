import { sanitizeRichHtml } from '../../utils/sanitizeSvg';
import { Fragment, useMemo } from 'react';
import katex from 'katex';
import { useActiveExam } from '../../context/ActiveExamContext';
import { formatArabicNotation, normalizeGatGeometrySegments } from '../../lib/arabicNotation';
import { sanitizeKatexHtml } from '../../lib/htmlSanitizer';
import { sanitizeQuestionText } from '../../lib/questionTextSanitizer';
import { stripBidiControlChars } from '../../lib/bidiSanitizer';

export interface MathTextProps {
  text: string;
  className?: string;
  as?: 'span' | 'div' | 'p';
  /** Optional GAT mode: formats digits (`0-9` -> `٠-٩`) and variables (`x, y, z` -> `س, ص, ع`). Auto-enabled for GAT when omitted; never affects STEP. */
  arabicNotation?: boolean;
}

function isLikelyEnglishProse(input: string): boolean {
  if (!input) return false;
  const withoutLatexCmds = input.replace(/\\[A-Za-z]+/g, ' ');
  return /[A-Za-z]{3,}\s+[A-Za-z]{3,}/.test(withoutLatexCmds);
}

type MathSegment =
  | { type: 'text'; value: string }
  | { type: 'inline-math'; latex: string }
  | { type: 'block-math'; latex: string };

// Matches plain-text math inequalities, linear equations, division/arithmetic chains,
// absolute-value expressions, algebraic sums, and standalone coefficient-variable terms
// (e.g. -1 <= س <= 5, |2س - 4| <= 6, |2س - 4|, 2س - 4, 2س, -2/2 <= س <= 10/2, 12 ÷ 2 = 6)
const DIGIT_SRC = '[0-9\\u0660-\\u0669]';
const EXP_SRC = `(?:\\^(?:\\{${DIGIT_SRC}+\\}|${DIGIT_SRC}+)|[²³¹⁰⁴⁵⁶⁷⁸⁹]+)`;
const NUM_SRC = `(?:[-−–+]\\s*)?${DIGIT_SRC}+(?:[.,٫]${DIGIT_SRC}+)?`;
const FRAC_OR_NUM_SRC = `${NUM_SRC}(?:\\s*/\\s*${DIGIT_SRC}+)?`;
const VAR_CHAR_SRC = `(?<![\\u0621-\\u064AA-Za-z])(?:نق|[سصعأبجدهـكنمرطلxyz])(?:${DIGIT_SRC})?(?![\\u0621-\\u064A\\u064B-\\u065FA-Za-z])`;
const COEFF_VAR_SRC = `${NUM_SRC}\\s*${VAR_CHAR_SRC}${EXP_SRC}?`;
const SIMPLE_ATOM_SRC = `(?:${COEFF_VAR_SRC}|${VAR_CHAR_SRC}${EXP_SRC}?|${FRAC_OR_NUM_SRC}${EXP_SRC}?)`;
const PAREN_GROUP_SRC = `(?:(?:${COEFF_VAR_SRC}|${NUM_SRC}|${VAR_CHAR_SRC})\\s*)?\\(${SIMPLE_ATOM_SRC}(?:\\s*[+\\-−–×÷*/]\\s*${SIMPLE_ATOM_SRC})*\\)`;
const MATH_TERM_SRC = `(?:\\|[^|\\n]{1,40}\\||${PAREN_GROUP_SRC}|${SIMPLE_ATOM_SRC})`;
const MATH_OPERAND_SRC = `(?:${MATH_TERM_SRC}(?:\\s*[+\\-−–×÷*/]\\s*${MATH_TERM_SRC})*)`;
const MATH_OP_SRC = '(?:<=|>=|[≤≥≠<>]=?|=|÷|\\s+/\\s+)';
const STANDALONE_ABS_SRC = '\\|[^|\\n]{1,40}\\|';
const STANDALONE_ALGEBRA_SRC = `(?:${COEFF_VAR_SRC}(?:\\s*[+\\-−–×÷*/^]\\s*${SIMPLE_ATOM_SRC})*)`;
const STANDALONE_VAR_OP_SRC = `(?:(?:[-−–+]\\s*)?${VAR_CHAR_SRC}${EXP_SRC}?(?:\\s*[+\\-−–×÷*/^≤≥≠<>=]\\s*${SIMPLE_ATOM_SRC})+)`;
const STANDALONE_ARITH_SRC = `(?:${SIMPLE_ATOM_SRC}(?:\\s*[+\\-−–×÷*/^]\\s*${SIMPLE_ATOM_SRC})+)`;
const STANDALONE_POWER_OR_ROOT_SRC = `(?:√\\s*(?:\\([^()\\n]{1,40}\\)|${SIMPLE_ATOM_SRC})|(?:${FRAC_OR_NUM_SRC}|${VAR_CHAR_SRC})(?:\\s*√\\s*${SIMPLE_ATOM_SRC}|${EXP_SRC}))`;
const STANDALONE_RATIO_SRC = `(?:${NUM_SRC}(?:(?:\\s+:\\s+|:)${NUM_SRC})+(?![\\s0-9\\u0660-\\u0669.,٫]*[/=+\\-−–×÷*]))`;
const STANDALONE_LIMIT_OR_INT_SRC = `(?:lim\\s*(?:_\\{[^}]+\\}|\\([^()\\n]{1,40}\\))|∫(?:_\\{[^}]+\\}(?:\\^\\{[^}]+\\})?)?(?:\\s*[^\\n،؛؟]{1,40}\\s*d[xyz])?)`;
const STANDALONE_FRAC_OR_SIGN_SRC = `(?:(?:[-−–+]\\s*)?${DIGIT_SRC}+(?:[.,٫]${DIGIT_SRC}+)?(?:\\s*/\\s*${DIGIT_SRC}+(?:[.,٫]${DIGIT_SRC}+)?)+)`;
const PLAIN_MATH_EXPR_RE = new RegExp(
  `(${STANDALONE_LIMIT_OR_INT_SRC}|${MATH_OPERAND_SRC}\\s*${MATH_OP_SRC}\\s*${MATH_OPERAND_SRC}(?:\\s*${MATH_OP_SRC}\\s*${MATH_OPERAND_SRC})*|${STANDALONE_ABS_SRC}|${STANDALONE_POWER_OR_ROOT_SRC}|${STANDALONE_RATIO_SRC}|${STANDALONE_ALGEBRA_SRC}|${STANDALONE_VAR_OP_SRC}|${STANDALONE_ARITH_SRC}|${STANDALONE_FRAC_OR_SIGN_SRC})`,
  'g'
);
// Matches plain-text Latin physics/math equations embedded inside Arabic prose
// (e.g. `f = R/2`, `v = f λ`, `v = f lambda`, `1/f = 1/do + 1/di`, `I = V/R`, `F = ma`, `E = mc²`, `pH = 7`, `m = 4 kg`)
const LATIN_EQ_SYM_SRC = '[A-Za-z][A-Za-z0-9_⁰¹²³⁴⁵⁶⁷⁸⁹]*(?:\\([^()\\n]{1,20}\\))?';
const LATIN_EQ_UNIT_OR_NUM_SRC = '[0-9]+(?:[.,][0-9]+)?(?:[⁰¹²³⁴⁵⁶⁷⁸⁹]+)?';
const LATIN_EQ_ATOM_SRC = `(?:[λμΩΔθαβγπρτφ]|${LATIN_EQ_SYM_SRC}|${LATIN_EQ_UNIT_OR_NUM_SRC})`;
const LATIN_EQ_SIDE_SRC = `(?:[-−–+]?\\s*${LATIN_EQ_ATOM_SRC}(?:\\s*(?:[+\\-−–×÷*/^]|\\s)\\s*${LATIN_EQ_ATOM_SRC}){0,6})`;
const PLAIN_LATIN_PHYSICS_EQ_RE = new RegExp(
  `((?:${LATIN_EQ_SIDE_SRC})\\s*(?:=|<=|>=|≤|≥|≠|∝|<|>)\\s*(?:${LATIN_EQ_SIDE_SRC}))`,
  'g'
);

const SI_UNIT_SRC =
  '(?:cm³|cm²|m\\/s²|m\\/s|km\\/h|kg|mol|atm|ohm|Ω|Pa|Hz|kJ|kW|mA|mL|μC|nC|J|V|A|C|N|W|M|K|L|%|٪|°)';
const RTL_EQUATION_ATOMIC_LTR_RE = new RegExp(
  `((?:[0-9\\u0660-\\u0669]+(?:[.,٫][0-9\\u0660-\\u0669]+)?\\s*ط(?:\\s*[²³¹⁰⁴⁵⁶⁷⁸⁹]+)?)|(?:(?<![0-9\\u0660-\\u0669])[-−–][0-9\\u0660-\\u0669]+(?:[.,٫][0-9\\u0660-\\u0669]+)?(?:\\s*\\/\\s*[0-9\\u0660-\\u0669]+(?:[.,٫][0-9\\u0660-\\u0669]+)?)?(?:\\s*${SI_UNIT_SRC}(?![A-Za-z]))?|[0-9\\u0660-\\u0669]+(?:[.,٫][0-9\\u0660-\\u0669]+)?(?:\\s*\\/\\s*[0-9\\u0660-\\u0669]+(?:[.,٫][0-9\\u0660-\\u0669]+)?)?(?:\\s*${SI_UNIT_SRC}(?![A-Za-z]))?))`,
  'g'
);
const HAS_PLAIN_MATH_HINT_RE =
  /[≤≥≠<>=÷×^√²³¹⁰⁴⁵⁶⁷⁸⁹→∫]|(?:\blim\b)|(?:\s\/\s)|(?:[0-9\u0660-\u0669](?:\s+:\s+|:)[0-9\u0660-\u0669])|(?:[0-9\u0660-\u0669]\s*[+\-−–×÷*/^]\s*[0-9\u0660-\u0669])|(?:[-−–][0-9\u0660-\u0669])|(?:\|[^|\n]+\|)|(?:[0-9\u0660-\u0669]\s*(?:نق|[سصعأبجدهـكنمرطل])(?![\u0621-\u064A\u064B-\u065F]))/;
const HAS_GAT_VAR_OP_HINT_RE =
  /(?:^|[\s(])(?<![\u0621-\u064AA-Za-z])(?:نق|[سصعأبجدهـكنمرطلxyz])(?:[0-9\u0660-\u0669])?(?![\u0621-\u064A\u064B-\u065FA-Za-z])\s*[+\-−–×÷*/^≤≥≠<>=]\s*[-−–+]?\s*(?:[0-9\u0660-\u0669]|نق|[سصعأبجدهـكنمرطلxyz]|\()/;

function wrapBidiSafeNumericToken(token: string): string {
  if (!/[\u0660-\u0669]/.test(token)) {
    return token;
  }
  return `\u200E${token.replace(/([\u0660-\u0669]+(?:[.,٫][\u0660-\u0669]+)?)/g, '\u200E$1\u200E')}\u200E`;
}

function renderArabicRtlEquation(displayExpr: string, key: string) {
  const parts = displayExpr.split(RTL_EQUATION_ATOMIC_LTR_RE);
  return (
    <bdi
      key={key}
      dir="rtl"
      style={{ unicodeBidi: 'isolate' }}
      className="mx-0.5 inline-block font-semibold tabular-nums"
    >
      {parts.map((chunk, i) => {
        if (!chunk) return null;
        if (i % 2 === 1) {
          return (
            <bdi
              key={`${key}-num-${i}`}
              dir="ltr"
              style={{ unicodeBidi: 'isolate' }}
              className="inline-block tabular-nums"
            >
              {wrapBidiSafeNumericToken(chunk)}
            </bdi>
          );
        }
        return <Fragment key={`${key}-eq-${i}`}>{chunk}</Fragment>;
      })}
    </bdi>
  );
}

function renderIsolatedLtrMathToken(expr: string, key: string, arabicNotation = false) {
  const displayExpr = arabicNotation ? formatArabicNotation(expr, { enabled: true }) : expr;

  // In GAT Arabic mode, keep algebraic/arithmetic equations dir="rtl" so expressions like
  // `ص = -٢س + ٧`, `١٠٠ + ٣٢ = ١٣٢`, and `١٣٢/٦ = ٢٢` read naturally right-to-left while
  // isolating only atomic numeric tokens, slash fractions, percentages, and negative numbers.
  const hasArabicLetters = /[\u0621-\u064A]/.test(displayExpr);
  const hasEquationOrBinaryOp =
    /[=≤≥≠<>+×÷]/.test(displayExpr) ||
    /[0-9\u0660-\u0669]\s*[-−–]\s*[0-9\u0660-\u0669]/.test(displayExpr);

  if (arabicNotation && (hasArabicLetters || hasEquationOrBinaryOp)) {
    return renderArabicRtlEquation(displayExpr, key);
  }

  return (
    <bdi
      key={key}
      dir="ltr"
      data-math-ltr="true"
      style={{ unicodeBidi: 'isolate' }}
      className="math-isolate mx-0.5 inline-block font-semibold tabular-nums"
    >
      {arabicNotation ? wrapBidiSafeNumericToken(displayExpr) : displayExpr}
    </bdi>
  );
}

const STANDALONE_NUMERIC_TOKEN_RE = new RegExp(
  `((?:<=>|->|=>|<-|⇌|→|←|⇒|⇔)|(?:[0-9\\u0660-\\u0669]+(?:[.,٫][0-9\\u0660-\\u0669]+)?\\s*ط(?:\\s*[²³¹⁰⁴⁵⁶⁷⁸⁹]+)?)|(?:[-−–+]?[0-9\\u0660-\\u0669]+(?:[.,٫][0-9\\u0660-\\u0669]+)?(?:\\s*\\/\\s*[0-9\\u0660-\\u0669]+(?:[.,٫][0-9\\u0660-\\u0669]+)?)?(?:\\s*${SI_UNIT_SRC}(?![A-Za-z]))?))`,
  'g'
);

function renderProseWithIsolatedNumbers(
  text: string,
  keyPrefix: string,
  arabicNotation: boolean
) {
  const formatted = arabicNotation ? formatArabicNotation(text, { enabled: true }) : text;
  // Only isolate standalone numeric/fraction/unit tokens inside Arabic prose (never alter pure English/STEP prose)
  if (!/[\u0600-\u06FF]/.test(formatted) || !/[0-9\u0660-\u0669]/.test(formatted)) {
    return <Fragment key={keyPrefix}>{formatted}</Fragment>;
  }

  const chunks = formatted.split(STANDALONE_NUMERIC_TOKEN_RE);
  if (chunks.length === 1) {
    return <Fragment key={keyPrefix}>{formatted}</Fragment>;
  }

  return (
    <Fragment key={keyPrefix}>
      {chunks.map((chunk, idx) => {
        if (!chunk) return null;
        if (idx % 2 === 1) {
          return (
            <bdi
              key={`${keyPrefix}-num-${idx}`}
              dir="ltr"
              style={{ unicodeBidi: 'isolate' }}
              className="inline-block tabular-nums"
            >
              {wrapBidiSafeNumericToken(chunk)}
            </bdi>
          );
        }
        return <Fragment key={`${keyPrefix}-txt-${idx}`}>{chunk}</Fragment>;
      })}
    </Fragment>
  );
}

function renderPlainTextWithIsolatedMath(
  value: string,
  keyPrefix: number,
  arabicNotation = false
) {
  // Fast path: isolate plain-text Latin physics/chemistry/math equations (e.g., `f = R/2`, `v = f lambda`, `1/f = 1/do + 1/di`)
  // inside Arabic prose so RTL BiDi never reverses operands around `=` or `/`.
  if (!arabicNotation && /[\u0600-\u06FF]/.test(value) && /[=≤≥≠<>∝]/.test(value) && /[A-Za-zλμΩΔ]/.test(value)) {
    const eqParts = value.split(PLAIN_LATIN_PHYSICS_EQ_RE);
    if (eqParts.length > 1) {
      return (
        <Fragment key={keyPrefix}>
          {eqParts.map((seg, i) => {
            if (!seg) return null;
            if (i % 2 === 1) {
              return (
                <bdi
                  key={`${keyPrefix}-phys-${i}`}
                  dir="ltr"
                  data-math-ltr="true"
                  style={{ unicodeBidi: 'isolate' }}
                  className="math-isolate mx-0.5 inline-block font-semibold tabular-nums"
                >
                  {seg.trim()}
                </bdi>
              );
            }
            return renderProseWithIsolatedNumbers(seg, `${keyPrefix}-pt-${i}`, false);
          })}
        </Fragment>
      );
    }
  }

  const hasMathHint =
    HAS_PLAIN_MATH_HINT_RE.test(value) ||
    (arabicNotation && HAS_GAT_VAR_OP_HINT_RE.test(value));
  if (!hasMathHint) {
    return renderProseWithIsolatedNumbers(value, String(keyPrefix), arabicNotation);
  }

  const parts = value.split(PLAIN_MATH_EXPR_RE);
  if (parts.length === 1) {
    return renderProseWithIsolatedNumbers(value, String(keyPrefix), arabicNotation);
  }

  return (
    <Fragment key={keyPrefix}>
      {parts.map((part, idx) => {
        if (!part) return null;
        if (idx % 2 === 1) {
          return renderIsolatedLtrMathToken(part, `${keyPrefix}-${idx}`, arabicNotation);
        }
        return renderProseWithIsolatedNumbers(part, `${keyPrefix}-${idx}`, arabicNotation);
      })}
    </Fragment>
  );
}

function findClosingInlineDollar(input: string, startIndex: number): number {
  for (let i = startIndex; i < input.length; i += 1) {
    const ch = input[i];
    if (ch === '\\' && i + 1 < input.length) {
      i += 1; // Skip escaped character (e.g. \$)
      continue;
    }
    if (ch === '$') {
      // Do not treat $$ as a single inline closing delimiter
      if (input[i + 1] === '$') {
        return -1;
      }
      return i;
    }
  }
  return -1;
}

// These patterns intentionally detect literal control characters in damaged input.
/* eslint-disable no-control-regex */
function repairControlCharCorruptedLatex(input: string): string {
  return input
    .replace(/\x09(ext\s*\{|imes\b|heta\b|riangle\b)/g, '\\t$1')
    .replace(/\x0c(rac\s*\{)/g, '\\f$1')
    .replace(/\x08(egin\s*\{|eta\b)/g, '\\b$1');
}
/* eslint-enable no-control-regex */

/**
 * Detects purely numeric, symbolic, power, limit, integral, or formula option text
 * (no multi-letter Arabic prose words) so it can be wrapped in an isolated LTR container
 * with `tabular-nums` without affecting Arabic labels or prose options.
 */
export function isNumericOrMathOption(raw: string): boolean {
  const cleaned = raw.replace(/[\u2066\u2069\u200E\u200F]/g, '').trim();
  if (!cleaned) return false;
  if (/[\u0621-\u064A]{2,}/.test(cleaned)) return false;
  if (/^[ط]$/.test(cleaned)) return false;
  return /^[0-9\u0660-\u0669A-Za-z\s+\-−–×÷*/^_.,٫()%٪°=≤≥≠<>√πθΔαβγλμΩ∫⇌→←'²³¹⁰⁴⁵⁶⁷⁸⁹⁺⁻{}\$]+$/.test(
    cleaned
  );
}

function normalizeRawLatexInText(input: string): string {
  if (!input) return '';

  let cleaned = repairControlCharCorruptedLatex(input);

  // Fix malformed backslash-as-division after sqrt (e.g. sqrt{3}\10 or \sqrt{3}\10 -> \frac{\sqrt{3}}{10})
  cleaned = cleaned.replace(
    /\\?sqrt\{([^{}]+)\}\s*\\\s*(\d+(?:\.\d+)?)/g,
    '\\frac{\\sqrt{$1}}{$2}'
  );

  // Split around existing valid $...$ / $$...$$ blocks so we only wrap raw LaTeX outside math delimiters
  const parts = cleaned.split(/(\$\$[\s\S]*?\$\$|\$(?:\\.|[^$\\])+\$)/g);
  cleaned = parts
    .map((part, idx) => {
      if (idx % 2 === 1) return part; // Already inside valid LaTeX delimiters
      let seg = part;

      // Convert un-delimited Unicode integrals: ∫_{a}^{b} expr dx or ∫_a^b expr dx -> $\int_{a}^{b} expr\,dx$
      seg = seg.replace(
        /∫\s*(?:_\{([^}]+)\}|_([0-9A-Za-z+\-]+))?\s*(?:\^\{([^}]+)\}|\^([0-9A-Za-z+\-]+))?\s*([^\n،؛؟$]{1,60}?\s*d[xyz])/g,
        (_m, lBrace: string | undefined, lSimp: string | undefined, uBrace: string | undefined, uSimp: string | undefined, body: string) => {
          const lower = lBrace ?? lSimp;
          const upper = uBrace ?? uSimp;
          const bounds = `${lower ? `_{${lower}}` : ''}${upper ? `^{${upper}}` : ''}`;
          const texBody = body
            .replace(/²/g, '^2')
            .replace(/³/g, '^3')
            .replace(/\s+(d[xyz])$/, '\\,$1')
            .trim();
          return `$\\int${bounds} ${texBody}$`;
        }
      );

      // Convert un-delimited limits: lim_{x -> a} / lim_{x->a} / lim (x → a) -> $\lim_{x \to a}$
      seg = seg.replace(
        /\blim\s*(?:_\{([^}]+)\}|\(([^()]{1,30}[→\-]>?[^()]{1,20})\))/g,
        (_m, subBrace: string | undefined, parenSub: string | undefined) => {
          const sub = (subBrace ?? parenSub ?? '')
            .replace(/->|→/g, '\\to ')
            .replace(/\s+/g, ' ')
            .trim();
          return `$\\lim_{${sub}}$`;
        }
      );

      // Convert un-delimited equilibrium arrow ⇌ in chemical equations to KaTeX
      seg = seg.replace(/⇌/g, '$\\rightleftharpoons$');

      // Wrap unwrapped \frac{a}{b} or frac{a}{b}
      seg = seg.replace(
        /\\?frac\{([^{}]+(?:\{[^{}]*\}[^{}]*)*)\}\{([^{}]+(?:\{[^{}]*\}[^{}]*)*)\}/g,
        (_m, num: string, den: string) => `$\\frac{${num}}{${den}}$`
      );
      // Wrap unwrapped \sqrt{x} or sqrt{x}
      seg = seg.replace(/\\?sqrt\{([^{}]+)\}/g, (_m, inner: string) => `$\\sqrt{${inner}}$`);

      // Wrap un-delimited braced exponents/subscripts like x^{2} or x_{1} (outside Arabic words)
      seg = seg.replace(
        /(?<![\\$A-Za-z0-9\u0621-\u064A])([A-Za-z0-9]+(?:\s*(?:\^\{[^{}]+\}|_\{[^{}]+\}))+)(?![A-Za-z0-9{}$])/g,
        (_m, expr: string) => `$${expr}$`
      );

      // Strip stray backslash before plain digits/spaces outside math (e.g. "\10" -> "/ 10")
      seg = seg.replace(/(?<!\\)\\(\d+(?:\.\d+)?)/g, '/$1');
      // Clean stray unclosed '$' before a LaTeX command (e.g. "$3^2 + 3^3 = 36")
      const unescapedDollars = seg.match(/(?<!\\)\$/g);
      if (unescapedDollars && unescapedDollars.length % 2 === 1) {
        seg = seg.replace(
          /(?<!\\)\$([^\n$]*?(?:\\(?:sqrt|frac|times|div|le|ge|int|lim)|[\^_])[^\n$]*)$/,
          (_m, expr: string) => `$${expr.trim()}$`
        );
      }
      return seg;
    })
    .join('');

  return cleaned;
}

/**
 * Tokenizes mixed Arabic RTL prose and LaTeX math (`$...$` inline and `$$...$$` block)
 * while supporting escaped literal dollars (`\$`).
 */
export function tokenizeMathText(input: string): MathSegment[] {
  if (!input) {
    return [];
  }

  const normalizedInput = normalizeRawLatexInText(input);
  const segments: MathSegment[] = [];
  let textBuffer = '';
  let i = 0;

  const flushText = () => {
    if (textBuffer.length > 0) {
      segments.push({ type: 'text', value: textBuffer });
      textBuffer = '';
    }
  };

  while (i < normalizedInput.length) {
    // 1. Escaped literal dollar \$
    if (normalizedInput[i] === '\\' && normalizedInput[i + 1] === '$') {
      textBuffer += '$';
      i += 2;
      continue;
    }

    // 2. Block math $$...$$
    if (normalizedInput[i] === '$' && normalizedInput[i + 1] === '$') {
      const closeIndex = normalizedInput.indexOf('$$', i + 2);
      if (closeIndex !== -1) {
        const latex = normalizedInput.slice(i + 2, closeIndex).trim();
        if (latex.length > 0) {
          flushText();
          segments.push({ type: 'block-math', latex });
          i = closeIndex + 2;
          continue;
        }
      }
      textBuffer += '$$';
      i += 2;
      continue;
    }

    // 3. Inline math $...$
    if (normalizedInput[i] === '$') {
      const closeIndex = findClosingInlineDollar(normalizedInput, i + 1);
      if (closeIndex !== -1) {
        const latex = normalizedInput.slice(i + 1, closeIndex).trim();
        if (latex.length > 0) {
          flushText();
          segments.push({ type: 'inline-math', latex });
          i = closeIndex + 1;
          continue;
        }
      }
      textBuffer += '$';
      i += 1;
      continue;
    }

    textBuffer += normalizedInput[i];
    i += 1;
  }

  flushText();
  return segments;
}

function normalizeLatexEscapes(latex: string, arabicNotation = false): string {
  // Collapse double-escaped LaTeX commands coming from JSON/DB strings (e.g. \\frac -> \frac, \\pi -> \pi)
  const unescaped = repairControlCharCorruptedLatex(latex).replace(/\\\\([A-Za-z]+)/g, '\\$1');
  return arabicNotation ? unescaped.replace(/\\pi\b/g, 'ط') : unescaped;
}

function isolateArabicInKatexHtml(sanitizedHtml: string): string {
  if (!/[\u0600-\u06FF]/.test(sanitizedHtml)) {
    return sanitizedHtml;
  }
  // Isolate strong-RTL Arabic variable letters (never Arabic-Indic digits) inside KaTeX
  // visual HTML (excluding raw TeX <annotation> blocks) so UBA keeps digits, signs, and
  // coefficients like 2س or fractions in strict mathematical LTR order.
  return sanitizedHtml
    .split(/(<annotation\b[^>]*>[\s\S]*?<\/annotation>)/gi)
    .map((part, idx) => {
      if (idx % 2 === 1) return part;
      return part.replace(
        /(>)([^<]*[\u0600-\u06FF][^<]*)(<)/g,
        (_m, open: string, text: string, close: string) => {
          const isolated = text
            .replace(
              /([\u0621-\u064A\u064B-\u065F]+)/g,
              '<bdi dir="rtl" style="unicode-bidi:isolate">$1</bdi>'
            )
            .replace(
              /([\u0660-\u0669]+(?:[.,٫][\u0660-\u0669]+)*)/g,
              '\u200E$1\u200E'
            );
          return `${open}${isolated}${close}`;
        }
      );
    })
    .join('');
}

const HTML_ENTITY_SPLIT_RE = /(&(?:#[0-9]+|#x[0-9a-fA-F]+|[A-Za-z]+);)/g;

function applyArabicNotationToKatexHtml(sanitizedHtml: string, contextText?: string): string {
  return sanitizedHtml
    .split(/(<annotation\b[^>]*>[\s\S]*?<\/annotation>)/gi)
    .map((part, idx) => {
      if (idx % 2 === 1) return part;
      return part.replace(/(>)([^<]+)(<)/g, (_m, open: string, text: string, close: string) => {
        const formatted = text
          .split(HTML_ENTITY_SPLIT_RE)
          .map((chunk, chunkIdx) => {
            if (chunkIdx % 2 === 1) return chunk;
            const withSegments = normalizeGatGeometrySegments(chunk, contextText ?? chunk);
            return formatArabicNotation(withSegments, { enabled: true });
          })
          .join('');
        return `${open}${formatted}${close}`;
      });
    })
    .join('');
}

function renderLatexSafely(
  latex: string,
  displayMode: boolean,
  arabicNotation = false,
  contextText?: string
): string {
  const rendered = katex.renderToString(normalizeLatexEscapes(latex, arabicNotation), {
    displayMode,
    throwOnError: false,
    strict: false,
    trust: false,
    output: 'htmlAndMathml',
  });
  const sanitized = sanitizeKatexHtml(rendered);
  const formatted = arabicNotation
    ? applyArabicNotationToKatexHtml(sanitized, contextText)
    : sanitized;
  return isolateArabicInKatexHtml(formatted);
}

/**
 * Renders mixed Arabic RTL text and KaTeX expressions (`$...$` and `$$...$$`).
 * Every math expression (both LaTeX and plain-text inequalities) is isolated in
 * `dir="ltr"` + `unicode-bidi: isolate` to prevent RTL sign or inequality inversion.
 */
export function MathText({
  text,
  className = '',
  as: Component = 'span',
  arabicNotation,
}: MathTextProps) {
  const { activeExam } = useActiveExam();
  const effectiveArabicNotation =
    arabicNotation ??
    ((activeExam?.slug ?? '').toLowerCase() === 'gat' && !isLikelyEnglishProse(text));

  const renderedSegments = useMemo(() => {
    const cleanInput = stripBidiControlChars(text);
    const sanitized = stripBidiControlChars(sanitizeQuestionText(cleanInput));
    const tokens = tokenizeMathText(sanitized);
    return tokens.map((segment) => {
      if (segment.type === 'text') {
        return effectiveArabicNotation
          ? { ...segment, value: normalizeGatGeometrySegments(segment.value, sanitized) }
          : segment;
      }
      return {
        ...segment,
        html: renderLatexSafely(
          segment.latex,
          segment.type === 'block-math',
          effectiveArabicNotation,
          sanitized
        ),
      };
    });
  }, [text, effectiveArabicNotation]);

  return (
    <Component
      dir={effectiveArabicNotation ? 'rtl' : undefined}
      style={effectiveArabicNotation ? { unicodeBidi: 'isolate' } : undefined}
      className={`whitespace-pre-line leading-relaxed ${className}`.trim()}
    >
      {renderedSegments.map((segment, index) => {
        if (segment.type === 'text') {
          const prevIsMath = index > 0 && renderedSegments[index - 1]?.type !== 'text';
          let value = segment.value.replace(/[ \t]+([؟،؛!.])/g, '$1');
          if (prevIsMath && /^\s*؟/.test(value)) {
            value = value.replace(/^\s*(?!\u200F)؟/, '\u200F؟');
          }
          return renderPlainTextWithIsolatedMath(value, index, effectiveArabicNotation);
        }

        if (segment.type === 'block-math') {
          return (
            <span
              key={index}
              dir="ltr"
              data-math-ltr="true"
              style={{ unicodeBidi: 'isolate' }}
              className="math-isolate my-2.5 block max-w-full overflow-x-auto py-1 text-center"
              dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(segment.html) }}
            />
          );
        }

        return (
          <span
            key={index}
            dir="ltr"
            data-math-ltr="true"
            style={{ unicodeBidi: 'isolate' }}
            className="math-isolate mx-1 inline-block max-w-full overflow-x-auto align-middle"
            dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(segment.html) }}
          />
        );
      })}
    </Component>
  );
}

export { BiDiSafeText, type BiDiSafeTextProps } from './BiDiSafeText';
export default MathText;
