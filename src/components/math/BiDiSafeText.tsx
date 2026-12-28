import { Fragment } from 'react';
import { MathText, type MathTextProps } from './MathText';
import { stripBidiControlChars } from '../../lib/bidiSanitizer';

/**
 * Matches standalone percentages (45%, 100%), numeric values with SI/math units
 * (cm³, m/s, 12 V, 45°), and inline arithmetic/equation chunks so they stay
 * isolated in `<bdi dir="ltr">` inside RTL Arabic prose.
 */
const BIDI_TOKEN_RE =
  /((?:[-−–+]?\d+(?:[.,]\d+)?\s*(?:%|٪|°|cm³|cm²|m\/s²?|km\/h|kg|mol|atm|ohm|Ω|Pa|Hz|kJ|kW|mA|mL|μC|nC|J|V|A|C|N|W|M|K|L)(?![A-Za-z]))|(?:\d+(?:[.,]\d+)?\s*[+\-−–×÷=]\s*\d+(?:[.,]\d+)?(?:\s*[+\-−–×÷=]\s*\d+(?:[.,]\d+)?)*)|(?:<=>|->|=>|<-|⇌|→|←|⇒|⇔))/g;

export interface BiDiSafeTextProps extends MathTextProps {
  /** Force explicit LTR isolation on the outer wrapper when displaying pure formulas or English text. */
  forceLtr?: boolean;
}

/**
 * Unified BiDi/LTR isolation layer for questions, options (`option_a..d`), and explanations.
 * Guarantees percentages, equations, units, English digits, and math symbols render in
 * `<bdi dir="ltr" style={{ unicodeBidi: 'isolate' }}>` regardless of which question batch is loaded.
 */
export function BiDiSafeText({
  text,
  forceLtr = false,
  arabicNotation,
  className = '',
  as: Component = 'span',
}: BiDiSafeTextProps) {
  if (!text) return null;
  const cleanedText = stripBidiControlChars(text);
  if (!cleanedText) return null;

  // Delegate formulas/KaTeX directly to MathText when LaTeX or GAT notation is active
  const hasLatexOrComplexMath = /[$\\∫√⇌^_{}]|\blim\b/.test(cleanedText);
  if (hasLatexOrComplexMath || arabicNotation) {
    return (
      <Component
        dir={forceLtr ? 'ltr' : undefined}
        data-math-ltr={forceLtr ? 'true' : undefined}
        style={{ unicodeBidi: 'isolate' }}
        className={`${forceLtr ? 'math-isolate ' : ''}${className}`.trim()}
      >
        <MathText text={cleanedText} arabicNotation={arabicNotation} />
      </Component>
    );
  }

  const parts = cleanedText.split(BIDI_TOKEN_RE);
  if (parts.length === 1) {
    return (
      <Component
        dir={forceLtr ? 'ltr' : undefined}
        data-math-ltr={forceLtr ? 'true' : undefined}
        style={{ unicodeBidi: 'isolate' }}
        className={`${forceLtr ? 'math-isolate ' : ''}${className}`.trim()}
      >
        <MathText text={cleanedText} arabicNotation={false} />
      </Component>
    );
  }

  return (
    <Component
      dir={forceLtr ? 'ltr' : undefined}
      data-math-ltr={forceLtr ? 'true' : undefined}
      style={{ unicodeBidi: 'isolate' }}
      className={`${forceLtr ? 'math-isolate ' : ''}${className}`.trim()}
    >
      {parts.map((part, idx) => {
        if (!part) return null;
        if (idx % 2 === 1) {
          return (
            <bdi
              key={`bidi-${idx}`}
              dir="ltr"
              data-math-ltr="true"
              style={{ unicodeBidi: 'isolate' }}
              className="math-isolate inline-block tabular-nums"
            >
              {part}
            </bdi>
          );
        }
        return (
          <Fragment key={`txt-${idx}`}>
            <MathText text={part} arabicNotation={false} />
          </Fragment>
        );
      })}
    </Component>
  );
}

export default BiDiSafeText;
