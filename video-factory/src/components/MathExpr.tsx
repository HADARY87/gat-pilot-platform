import React from 'react';
import { FONT_ARABIC, FONT_LATIN } from '../theme';

export interface MathExprProps {
  expr: string;
  fontSize?: number;
  color?: string;
  highlightExponents?: boolean;
  exponentColor?: string;
  fontWeight?: number;
}

/**
 * Renders mathematical expressions with clean `<sup>` exponents in `dir="ltr"`
 * using Inter font so bases, operators, and powers never flip inside RTL Arabic scenes.
 * Supports patterns like `2^10`, `2^(1+10)`, `a^(n+1)`.
 */
export const MathExpr: React.FC<MathExprProps> = ({
  expr,
  fontSize = 44,
  color = '#F8FAFC',
  highlightExponents = false,
  exponentColor = '#34D399',
  fontWeight = 700,
}) => {
  // Split into tokens: base^exponent (either ^(group) or ^alphanumeric) vs plain text
  const tokenRegex = /([A-Za-z0-9]+)\^(?:\(([^)]+)\)|([A-Za-z0-9+]+))/g;
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = tokenRegex.exec(expr)) !== null) {
    if (match.index > lastIndex) {
      const plain = expr.slice(lastIndex, match.index);
      const hasArabic = /[\u0600-\u06FF]/.test(plain);
      parts.push(
        <span
          key={`t-${keyIdx++}`}
          style={{
            fontFamily: hasArabic ? FONT_ARABIC : FONT_LATIN,
          }}
        >
          {plain}
        </span>
      );
    }

    const base = match[1];
    const exponent = match[2] ?? match[3] ?? '';

    parts.push(
      <span
        key={`p-${keyIdx++}`}
        style={{
          display: 'inline-flex',
          alignItems: 'baseline',
          fontFamily: FONT_LATIN,
          lineHeight: 1.4,
        }}
      >
        <span>{base}</span>
        <sup
          style={{
            fontSize: Math.round(fontSize * 0.54),
            fontWeight: 800,
            lineHeight: 1,
            marginLeft: 2,
            transform: 'translateY(-0.38em)',
            color: highlightExponents ? exponentColor : color,
            textShadow: highlightExponents ? `0 0 18px ${exponentColor}AA` : 'none',
            padding: highlightExponents ? '1px 5px' : 0,
            borderRadius: highlightExponents ? 6 : 0,
            backgroundColor: highlightExponents ? 'rgba(52, 211, 153, 0.16)' : 'transparent',
          }}
        >
          {exponent}
        </sup>
      </span>
    );

    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < expr.length) {
    const tail = expr.slice(lastIndex);
    const hasArabic = /[\u0600-\u06FF]/.test(tail);
    parts.push(
      <span
        key={`t-${keyIdx++}`}
        style={{
          fontFamily: hasArabic ? FONT_ARABIC : FONT_LATIN,
        }}
      >
        {tail}
      </span>
    );
  }

  return (
    <span
      dir="ltr"
      style={{
        display: 'inline-flex',
        flexWrap: 'wrap',
        alignItems: 'baseline',
        justifyContent: 'center',
        gap: '0.16em',
        lineHeight: 1.4,
        marginInline: 6,
        fontFamily: FONT_LATIN,
        fontSize,
        fontWeight,
        color,
        unicodeBidi: 'isolate',
        letterSpacing: '-0.01em',
      }}
    >
      {parts}
    </span>
  );
};
