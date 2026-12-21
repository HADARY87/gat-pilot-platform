import React from 'react';
import { formatArabicNotation } from '../lib/arabicNotation';
import { FONT_ARABIC, FONT_LATIN } from '../theme';

export interface MathExprProps {
  expr: string;
  fontSize?: number;
  color?: string;
  highlightExponents?: boolean;
  exponentColor?: string;
  fontWeight?: number;
  arabicNotation?: boolean;
}

const ARABIC_ALL_RE = /([\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF\u0660-\u0669]+)/g;
const HAS_ARABIC_CHAR_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF\u0660-\u0669]/;

export const MathExpr: React.FC<MathExprProps> = ({
  expr,
  fontSize = 44,
  color = '#F8FAFC',
  highlightExponents = false,
  exponentColor = '#34D399',
  fontWeight = 700,
  arabicNotation = true,
}) => {
  const tokenRegex =
    /([A-Za-z0-9\u0621-\u064A\u0660-\u0669]+)\^(?:\(([^)]+)\)|([A-Za-z0-9\u0621-\u064A\u0660-\u0669+]+))/g;
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  const formatChunk = (chunk: string) =>
    arabicNotation ? formatArabicNotation(chunk, { enabled: true }) : chunk;

  const renderIsolatedArabic = (
    text: string,
    prefix: string,
    weightOverride?: number
  ): React.ReactNode => {
    if (!HAS_ARABIC_CHAR_RE.test(text)) {
      return text;
    }
    const segs = text.split(ARABIC_ALL_RE);
    return segs.map((seg, idx) => {
      if (!seg) return null;
      if (idx % 2 === 1) {
        return (
          <bdi
            key={`${prefix}-ar-${idx}`}
            dir="rtl"
            style={{
              unicodeBidi: 'isolate',
              fontFamily: FONT_ARABIC,
              fontWeight: weightOverride ?? fontWeight,
            }}
          >
            {seg}
          </bdi>
        );
      }
      return (
        <span
          key={`${prefix}-tx-${idx}`}
          dir="ltr"
          style={{
            unicodeBidi: 'isolate',
            fontFamily: FONT_LATIN,
          }}
        >
          {seg}
        </span>
      );
    });
  };

  while ((match = tokenRegex.exec(expr)) !== null) {
    if (match.index > lastIndex) {
      const plain = formatChunk(expr.slice(lastIndex, match.index));
      const hasArabic = HAS_ARABIC_CHAR_RE.test(plain);
      const tokenKey = `t-${keyIdx++}`;
      parts.push(
        <span
          key={tokenKey}
          dir={hasArabic ? 'rtl' : 'ltr'}
          style={{
            unicodeBidi: 'isolate',
            fontFamily: hasArabic ? FONT_ARABIC : FONT_LATIN,
            paddingInline: 6,
          }}
        >
          {renderIsolatedArabic(plain, tokenKey)}
        </span>
      );
    }

    const base = formatChunk(match[1]);
    const exponent = formatChunk(match[2] ?? match[3] ?? '');
    const powerHasArabic = HAS_ARABIC_CHAR_RE.test(base) || HAS_ARABIC_CHAR_RE.test(exponent);
    const powerKey = `p-${keyIdx++}`;

    parts.push(
      <span
        key={powerKey}
        dir="ltr"
        style={{
          display: 'inline-flex',
          flexDirection: 'row-reverse',
          alignItems: 'flex-start',
          unicodeBidi: 'isolate',
          fontFamily: powerHasArabic ? FONT_ARABIC : FONT_LATIN,
          lineHeight: 1.15,
          marginInline: 6,
        }}
      >
        <span style={{ lineHeight: 1.15 }}>
          {renderIsolatedArabic(base, `${powerKey}-b`, Math.max(fontWeight, 800))}
        </span>
        <span
          dir="rtl"
          style={{
            position: 'relative',
            top: '-0.48em',
            marginRight: 3,
            fontSize: Math.round(fontSize * 0.58),
            fontWeight: 900,
            lineHeight: 1,
            unicodeBidi: 'isolate',
            fontFamily: FONT_ARABIC,
            color: highlightExponents ? exponentColor : color,
            textShadow: highlightExponents ? `0 0 18px ${exponentColor}AA` : 'none',
            padding: highlightExponents ? '1px 5px' : 0,
            borderRadius: highlightExponents ? 6 : 0,
            backgroundColor: highlightExponents ? 'rgba(52, 211, 153, 0.16)' : 'transparent',
          }}
        >
          {renderIsolatedArabic(exponent, `${powerKey}-e`, 900)}
        </span>
      </span>
    );

    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < expr.length) {
    const tail = formatChunk(expr.slice(lastIndex));
    const hasArabic = HAS_ARABIC_CHAR_RE.test(tail);
    const tailKey = `t-${keyIdx++}`;
    parts.push(
      <span
        key={tailKey}
        dir={hasArabic ? 'rtl' : 'ltr'}
        style={{
          unicodeBidi: 'isolate',
          fontFamily: hasArabic ? FONT_ARABIC : FONT_LATIN,
          paddingInline: 6,
        }}
      >
        {renderIsolatedArabic(tail, tailKey)}
      </span>
    );
  }

  return (
    <span
      dir="rtl"
      style={{
        display: 'inline-flex',
        flexDirection: 'row',
        flexWrap: 'nowrap',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '0.28em',
        lineHeight: 1.4,
        marginInline: 6,
        fontFamily: FONT_ARABIC,
        fontSize,
        fontWeight,
        color,
        unicodeBidi: 'isolate',
      }}
    >
      {parts}
    </span>
  );
};
