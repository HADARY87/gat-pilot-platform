import { Fragment } from 'react';
import { MathText, type MathTextProps } from './MathText';
import { stripBidiControlChars } from '../../lib/bidiSanitizer';
import { tokenizeBidiText, type BidiExamContext } from '../../lib/bidiTokenizer';

export interface BiDiSafeTextProps extends MathTextProps {
  /** Force explicit LTR isolation on the outer wrapper when displaying pure formulas or English text. */
  forceLtr?: boolean;
  /** Optional exam context controlling BiDi isolation (`gat`, `tahsili`, or `step`). Defaults to `tahsili`. */
  context?: BidiExamContext;
}

/**
 * Unified central BiDi/LTR isolation layer for questions, options (`option_a..d`),
 * explanations, traps, foundation cards, labs, diagnostics, and mistake notebook.
 * Automatically isolates percents (`15%`), numbers, units, equations (`f = R/2`),
 * roots, exponents, subscripts, comparisons, and arrows inside `<bdi dir="ltr">`
 * without relying on question-author markup.
 */
export function BiDiSafeText({
  text,
  forceLtr = false,
  context = 'tahsili',
  arabicNotation,
  className = '',
  as: Component = 'span',
}: BiDiSafeTextProps) {
  if (!text) return null;
  const cleanedText = stripBidiControlChars(text);
  if (!cleanedText) return null;

  // STEP context renders full English LTR
  if (context === 'step') {
    return (
      <Component
        dir="ltr"
        data-math-ltr="true"
        data-bidi-context="step"
        style={{ unicodeBidi: 'isolate' }}
        className={`math-isolate text-left ${className}`.trim()}
      >
        <MathText text={cleanedText} arabicNotation={false} />
      </Component>
    );
  }

  // Delegate formulas/KaTeX directly to MathText when LaTeX or GAT notation is active
  const hasLatexOrComplexMath = /[$\\∫√⇌{}]|(?:\blim\b)/.test(cleanedText);
  if (hasLatexOrComplexMath || arabicNotation) {
    return (
      <Component
        dir={forceLtr ? 'ltr' : undefined}
        data-math-ltr={forceLtr ? 'true' : undefined}
        data-bidi-context={context}
        style={{ unicodeBidi: 'isolate' }}
        className={`${forceLtr ? 'math-isolate ' : ''}${className}`.trim()}
      >
        <MathText text={cleanedText} arabicNotation={arabicNotation} />
      </Component>
    );
  }

  const tokens = tokenizeBidiText(cleanedText, context);
  if (tokens.length === 1 && tokens[0].type === 'text') {
    return (
      <Component
        dir={forceLtr ? 'ltr' : undefined}
        data-math-ltr={forceLtr ? 'true' : undefined}
        data-bidi-context={context}
        style={{ unicodeBidi: 'isolate' }}
        className={`${forceLtr ? 'math-isolate ' : ''}${className}`.trim()}
      >
        <MathText text={tokens[0].value} arabicNotation={false} />
      </Component>
    );
  }

  return (
    <Component
      dir={forceLtr ? 'ltr' : undefined}
      data-math-ltr={forceLtr ? 'true' : undefined}
      data-bidi-context={context}
      style={{ unicodeBidi: 'isolate' }}
      className={`${forceLtr ? 'math-isolate ' : ''}${className}`.trim()}
    >
      {tokens.map((tok, idx) => {
        if (!tok.value) return null;
        if (tok.type === 'ltr-island') {
          return (
            <bdi
              key={`bidi-${idx}`}
              dir="ltr"
              data-math-ltr="true"
              style={{ unicodeBidi: 'isolate' }}
              className="math-isolate inline-block tabular-nums"
            >
              {tok.value}
            </bdi>
          );
        }
        return (
          <Fragment key={`txt-${idx}`}>
            <MathText text={tok.value} arabicNotation={false} />
          </Fragment>
        );
      })}
    </Component>
  );
}

export default BiDiSafeText;
