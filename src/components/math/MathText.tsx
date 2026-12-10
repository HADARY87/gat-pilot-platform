import { Fragment, useMemo } from 'react';
import katex from 'katex';
import { sanitizeKatexHtml } from '../../lib/htmlSanitizer';
import { sanitizeQuestionText } from '../../lib/questionTextSanitizer';

export interface MathTextProps {
  text: string;
  className?: string;
  as?: 'span' | 'div' | 'p';
}

type MathSegment =
  | { type: 'text'; value: string }
  | { type: 'inline-math'; latex: string }
  | { type: 'block-math'; latex: string };

// Matches plain-text math inequalities, linear equations, division/arithmetic chains,
// absolute-value expressions, algebraic sums, and standalone coefficient-variable terms
// (e.g. -1 <= س <= 5, |2س - 4| <= 6, |2س - 4|, 2س - 4, 2س, -2/2 <= س <= 10/2, 12 ÷ 2 = 6)
const NUM_SRC = '[-−–+]?\\s*\\d+(?:\\.\\d+)?';
const VAR_CHAR_SRC = '[سصعأبجدهـكنمxyz](?![\\u0621-\\u064A\\u064B-\\u065FA-Za-z])';
const COEFF_VAR_SRC = `${NUM_SRC}\\s*${VAR_CHAR_SRC}(?:\\^\\d+)?`;
const SIMPLE_ATOM_SRC = `(?:${COEFF_VAR_SRC}|${VAR_CHAR_SRC}(?:\\^\\d+)?|${NUM_SRC}(?:\\^\\d+)?)`;
const MATH_TERM_SRC = `(?:\\|[^|\\n]{1,40}\\||\\(${SIMPLE_ATOM_SRC}(?:\\s*[+\\-−–×÷*/]\\s*${SIMPLE_ATOM_SRC})*\\)|${SIMPLE_ATOM_SRC})`;
const MATH_OPERAND_SRC = `(?:${MATH_TERM_SRC}(?:\\s*[+\\-−–×÷*/]\\s*${MATH_TERM_SRC})*)`;
const MATH_OP_SRC = '(?:<=|>=|[≤≥<>]=?|=|÷|\\s+/\\s+)';
const STANDALONE_ABS_SRC = '\\|[^|\\n]{1,40}\\|';
const STANDALONE_ALGEBRA_SRC = `(?:${COEFF_VAR_SRC}(?:\\s*[+\\-−–×÷*/]\\s*${SIMPLE_ATOM_SRC})*)`;
const PLAIN_MATH_EXPR_RE = new RegExp(
  `(${MATH_OPERAND_SRC}\\s*${MATH_OP_SRC}\\s*${MATH_OPERAND_SRC}(?:\\s*${MATH_OP_SRC}\\s*${MATH_OPERAND_SRC})*|${STANDALONE_ABS_SRC}|${STANDALONE_ALGEBRA_SRC})`,
  'g'
);
const ARABIC_VAR_TOKEN_RE = /([\u0600-\u06FF]+)/g;
const HAS_PLAIN_MATH_HINT_RE =
  /[≤≥<>=÷]|(?:\s\/\s)|(?:\|[^|\n]+\|)|(?:\d\s*[سصعأبجدهـكنم](?![\u0621-\u064A\u064B-\u065F]))/;

function renderIsolatedLtrMathToken(expr: string, key: string) {
  const subParts = expr.split(ARABIC_VAR_TOKEN_RE);
  return (
    <span
      key={key}
      dir="ltr"
      style={{ unicodeBidi: 'isolate' }}
      className="mx-0.5 inline-block font-semibold tabular-nums"
    >
      {subParts.map((chunk, i) => {
        if (!chunk) return null;
        if (i % 2 === 1) {
          // Isolate strong-RTL Arabic variable letters inside the LTR span so UBA never
          // reverses operands, division quotients, 2س terms, or mirrors comparison operators.
          return (
            <bdi key={`${key}-ar-${i}`} dir="rtl" style={{ unicodeBidi: 'isolate' }}>
              {chunk}
            </bdi>
          );
        }
        return <Fragment key={`${key}-op-${i}`}>{chunk}</Fragment>;
      })}
    </span>
  );
}

function renderPlainTextWithIsolatedMath(value: string, keyPrefix: number) {
  if (!HAS_PLAIN_MATH_HINT_RE.test(value)) {
    return <Fragment key={keyPrefix}>{value}</Fragment>;
  }

  const parts = value.split(PLAIN_MATH_EXPR_RE);
  if (parts.length === 1) {
    return <Fragment key={keyPrefix}>{value}</Fragment>;
  }

  return (
    <Fragment key={keyPrefix}>
      {parts.map((part, idx) => {
        if (!part) return null;
        if (idx % 2 === 1) {
          return renderIsolatedLtrMathToken(part, `${keyPrefix}-${idx}`);
        }
        return <Fragment key={`${keyPrefix}-${idx}`}>{part}</Fragment>;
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

function normalizeRawLatexInText(input: string): string {
  if (!input) return '';

  let cleaned = input;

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
      // Wrap unwrapped \frac{a}{b} or frac{a}{b}
      seg = seg.replace(
        /\\?frac\{([^{}]+(?:\{[^{}]*\}[^{}]*)*)\}\{([^{}]+(?:\{[^{}]*\}[^{}]*)*)\}/g,
        (_m, num: string, den: string) => `$\\frac{${num}}{${den}}$`
      );
      // Wrap unwrapped \sqrt{x} or sqrt{x}
      seg = seg.replace(/\\?sqrt\{([^{}]+)\}/g, (_m, inner: string) => `$\\sqrt{${inner}}$`);
      // Strip stray backslash before plain digits/spaces outside math (e.g. "\10" -> "/ 10")
      seg = seg.replace(/(?<!\\)\\(\d+(?:\.\d+)?)/g, '/$1');
      // Clean stray unclosed '$' before a LaTeX command (e.g. "$3^2 + 3^3 = 36")
      const unescapedDollars = seg.match(/(?<!\\)\$/g);
      if (unescapedDollars && unescapedDollars.length % 2 === 1) {
        seg = seg.replace(
          /(?<!\\)\$([^\n$]*?(?:\\(?:sqrt|frac|times|div|le|ge)|[\^_])[^\n$]*)$/,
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

function normalizeLatexEscapes(latex: string): string {
  // Collapse double-escaped LaTeX commands coming from JSON/DB strings (e.g. \\frac -> \frac, \\pi -> \pi)
  return latex.replace(/\\\\([A-Za-z]+)/g, '\\$1');
}

function isolateArabicInKatexHtml(sanitizedHtml: string): string {
  if (!/[\u0600-\u06FF]/.test(sanitizedHtml)) {
    return sanitizedHtml;
  }
  // Isolate strong-RTL Arabic variable letters inside KaTeX visual HTML (excluding raw TeX
  // <annotation> blocks) so UBA never mirrors <= / >= or flips bounds around س in LTR math.
  return sanitizedHtml
    .split(/(<annotation\b[^>]*>[\s\S]*?<\/annotation>)/gi)
    .map((part, idx) => {
      if (idx % 2 === 1) return part;
      return part.replace(
        /(>)([^<]*[\u0600-\u06FF][^<]*)(<)/g,
        (_m, open: string, text: string, close: string) => {
          const isolated = text.replace(
            /([\u0600-\u06FF]+)/g,
            '<span dir="rtl" style="unicode-bidi:isolate">$1</span>'
          );
          return `${open}${isolated}${close}`;
        }
      );
    })
    .join('');
}

function renderLatexSafely(latex: string, displayMode: boolean): string {
  const rendered = katex.renderToString(normalizeLatexEscapes(latex), {
    displayMode,
    throwOnError: false,
    strict: false,
    trust: false,
    output: 'htmlAndMathml',
  });
  return isolateArabicInKatexHtml(sanitizeKatexHtml(rendered));
}

/**
 * Renders mixed Arabic RTL text and KaTeX expressions (`$...$` and `$$...$$`).
 * Every math expression (both LaTeX and plain-text inequalities) is isolated in
 * `dir="ltr"` + `unicode-bidi: isolate` to prevent RTL sign or inequality inversion.
 */
export function MathText({ text, className = '', as: Component = 'span' }: MathTextProps) {
  const renderedSegments = useMemo(() => {
    const tokens = tokenizeMathText(sanitizeQuestionText(text));
    return tokens.map((segment) => {
      if (segment.type === 'text') {
        return segment;
      }
      return {
        ...segment,
        html: renderLatexSafely(segment.latex, segment.type === 'block-math'),
      };
    });
  }, [text]);

  return (
    <Component className={`whitespace-pre-line leading-relaxed ${className}`.trim()}>
      {renderedSegments.map((segment, index) => {
        if (segment.type === 'text') {
          return renderPlainTextWithIsolatedMath(segment.value, index);
        }

        if (segment.type === 'block-math') {
          return (
            <span
              key={index}
              dir="ltr"
              style={{ unicodeBidi: 'isolate' }}
              className="my-2.5 block max-w-full overflow-x-auto py-1 text-center"
              dangerouslySetInnerHTML={{ __html: segment.html }}
            />
          );
        }

        return (
          <span
            key={index}
            dir="ltr"
            style={{ unicodeBidi: 'isolate' }}
            className="mx-1 inline-block max-w-full overflow-x-auto align-middle"
            dangerouslySetInnerHTML={{ __html: segment.html }}
          />
        );
      })}
    </Component>
  );
}

export default MathText;