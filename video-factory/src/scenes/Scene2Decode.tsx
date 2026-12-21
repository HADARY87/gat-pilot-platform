import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { HandCircle } from '../components/HandDrawnMarks';
import { MathExpr } from '../components/MathExpr';
import { formatArabicNotation } from '../lib/arabicNotation';
import { FONT_ARABIC, FONT_LATIN, SEMANTIC_COLORS, type ExamPalette } from '../theme';
import type { SkillLessonData } from '../types';

export interface Scene2DecodeProps {
  data: SkillLessonData['scene2Decode'];
  palette: ExamPalette;
  arabicNotation?: boolean;
}

const STEP_DECODE_TOKEN_RE = /('[^']+'|\b(?:would\s+[a-zA-Z]+|had|Past Simple)\b)/g;

function renderStepDecodeExpr(
  expr: string,
  fontSize: number,
  highlight: boolean
): React.ReactNode {
  const parts = expr.split(STEP_DECODE_TOKEN_RE);
  return (
    <span
      dir="ltr"
      style={{
        display: 'block',
        width: '100%',
        textAlign: 'left',
        fontFamily: FONT_LATIN,
        fontSize,
        fontWeight: 700,
        lineHeight: 1.38,
        color: SEMANTIC_COLORS.textPrimary,
        overflowWrap: 'break-word',
      }}
    >
      {parts.map((part, idx) => {
        if (!part) return null;
        if (highlight && STEP_DECODE_TOKEN_RE.test(part)) {
          STEP_DECODE_TOKEN_RE.lastIndex = 0;
          return (
            <span
              key={`hl-${idx}`}
              style={{
                padding: '1px 7px',
                borderRadius: 7,
                backgroundColor: 'rgba(124, 58, 237, 0.11)',
                color: SEMANTIC_COLORS.violet,
              }}
            >
              {part}
            </span>
          );
        }
        STEP_DECODE_TOKEN_RE.lastIndex = 0;
        return <React.Fragment key={`tx-${idx}`}>{part}</React.Fragment>;
      })}
    </span>
  );
}

export const Scene2Decode: React.FC<Scene2DecodeProps> = ({
  data,
  palette,
  arabicNotation = true,
}) => {
  const fmt = (text: string) =>
    arabicNotation ? formatArabicNotation(text, { enabled: true }) : text;
  const activeFont = arabicNotation ? FONT_ARABIC : FONT_LATIN;
  const textAlign: 'right' | 'left' = arabicNotation ? 'right' : 'left';
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const p = frame / Math.max(1, durationInFrames);

  const headerSpring = spring({
    frame,
    fps,
    config: { damping: 16, stiffness: 115 },
  });

  // Proportional audio-synced cues for the 3 steps
  const cueThresholds = [0.0, 0.36, 0.65];

  // Determine the currently active step for Spotlight Focus
  let activeIdx = 0;
  for (let i = 0; i < cueThresholds.length; i++) {
    if (p >= cueThresholds[i]) activeIdx = i;
  }

  // Hand-drawn royal-blue circle around the final result at p = 0.65..0.82
  const circleProgress = interpolate(p, [0.65, 0.82], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <div dir={arabicNotation ? 'rtl' : 'ltr'}
      style={{
        width: '100%',
        maxWidth: 624,
        minWidth: 0,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 12,
        fontFamily: activeFont,
        textAlign,
      }}
    >
      {/* Compact Header */}
      <div dir={arabicNotation ? 'rtl' : 'ltr'}
        style={{
          width: '100%',
          minWidth: 0,
          textAlign,
          opacity: headerSpring,
          transform: `translateY(${(1 - headerSpring) * 12}px)`,
        }}
      >
        <h2
          style={{
            margin: 0,
            fontSize: 23,
            fontWeight: 700,
            color: SEMANTIC_COLORS.textPrimary,
            lineHeight: 1.3,
          }}
        >
          {fmt(data.headingAr)}
        </h2>
        <p
          style={{
            margin: '4px 0 0 0',
            fontSize: 14,
            fontWeight: 500,
            color: SEMANTIC_COLORS.textSecondary,
            lineHeight: 1.35,
          }}
        >
          {fmt(data.subheadingAr)}
        </p>
      </div>

      {/* Step-by-Step Transformation Cards with Spotlight Focus */}
      <div dir={arabicNotation ? 'rtl' : 'ltr'}
        style={{
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
        }}
      >
        {data.steps.map((step, idx) => {
          const threshold = cueThresholds[idx] ?? idx * 0.33;
          const startFrame = Math.round(threshold * durationInFrames);
          const isVisible = p >= threshold;
          const isActive = idx === activeIdx;
          const isFinal = Boolean(step.isFinal);

          const s = spring({
            frame: Math.max(0, frame - startFrame),
            fps,
            config: { damping: 15, stiffness: 110 },
          });

          // Spotlight Focus: completed earlier steps softly dim to 0.48 while active step shines
          const spotlightOpacity = isVisible ? (isActive ? s : Math.min(s, 0.48)) : 0;

          const exprNode =
            arabicNotation || step.expression.includes('^') ? (
              <span
                dir="ltr"
                style={{ unicodeBidi: 'isolate', display: 'inline-block', maxWidth: '100%' }}
              >
                <MathExpr
                  expr={step.expression}
                  fontSize={isFinal ? 27 : 23}
                  color={SEMANTIC_COLORS.textPrimary}
                  highlightExponents={Boolean(step.highlightExponents)}
                  exponentColor={SEMANTIC_COLORS.violet}
                  arabicNotation={arabicNotation}
                />
              </span>
            ) : (
              renderStepDecodeExpr(
                step.expression,
                isFinal ? 22 : 20,
                Boolean(step.highlightExponents)
              )
            );

          return (
            <div dir={arabicNotation ? 'rtl' : 'ltr'}
              key={step.expression}
              style={{
                width: '100%',
                minWidth: 0,
                borderRadius: 18,
                padding: '12px 18px',
                boxSizing: 'border-box',
                backgroundColor:
                  isFinal && isActive
                    ? SEMANTIC_COLORS.emeraldSoft
                    : SEMANTIC_COLORS.surface,
                border: isActive
                  ? `2px solid ${isFinal ? SEMANTIC_COLORS.emerald : SEMANTIC_COLORS.royalBlue}`
                  : `1.5px solid ${SEMANTIC_COLORS.borderSubtle}`,
                display: 'flex',
                flexDirection: 'column',
                alignItems: arabicNotation ? 'center' : 'stretch',
                gap: 6,
                textAlign,
                visibility: isVisible ? 'visible' : 'hidden',
                opacity: spotlightOpacity,
                transform: `translateY(${(1 - s) * 18}px) scale(${
                  isActive ? 0.97 + s * 0.03 : 0.98
                })`,
                boxShadow: isActive
                  ? '0 14px 32px rgba(15, 23, 42, 0.09)'
                  : '0 4px 12px rgba(15, 23, 42, 0.04)',
              }}
            >
              <div dir={arabicNotation ? 'rtl' : 'ltr'}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                }}
              >
                <span
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: 9,
                    backgroundColor: isFinal
                      ? SEMANTIC_COLORS.emerald
                      : isActive
                        ? SEMANTIC_COLORS.violet
                        : '#94A3B8',
                    color: '#FFFFFF',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 14,
                    fontWeight: 700,
                    flexShrink: 0,
                  }}
                >
                  <span dir="ltr" style={{ unicodeBidi: 'isolate' }}>
                    {arabicNotation ? fmt(String(idx + 1)) : String(idx + 1)}
                  </span>
                </span>

                <div
                  dir={arabicNotation ? 'rtl' : 'ltr'}
                  style={{
                    flex: 1,
                    minWidth: 0,
                    display: 'flex',
                    justifyContent: arabicNotation ? 'center' : 'flex-start',
                  }}
                >
                  {isFinal ? (
                    <HandCircle progress={circleProgress} color={SEMANTIC_COLORS.royalBlue}>
                      {exprNode}
                    </HandCircle>
                  ) : (
                    exprNode
                  )}
                </div>
              </div>

              <div dir={arabicNotation ? 'rtl' : 'ltr'}
                style={{
                  width: '100%',
                  minWidth: 0,
                  fontSize: 13.5,
                  fontWeight: isActive ? 700 : 500,
                  color:
                    isFinal && isActive
                      ? palette.accentText
                      : SEMANTIC_COLORS.textSecondary,
                  textAlign,
                  lineHeight: 1.35,
                  overflowWrap: 'break-word',
                }}
              >
                {fmt(step.captionAr)}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};




