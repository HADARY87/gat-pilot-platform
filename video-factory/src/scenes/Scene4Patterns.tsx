import React from 'react';
import { spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { MathExpr } from '../components/MathExpr';
import { formatArabicNotation } from '../lib/arabicNotation';
import { FONT_ARABIC, FONT_LATIN, SEMANTIC_COLORS, type ExamPalette } from '../theme';
import type { SkillLessonData } from '../types';

export interface Scene4PatternsProps {
  data: SkillLessonData['scene4Patterns'];
  palette: ExamPalette;
  arabicNotation?: boolean;
}

const STEP_PATTERN_TOKEN_RE = /(___+|\bwould\s+[a-zA-Z]+\b|\btried(?:\s+harder)?\b)/g;

function renderStepPatternSentence(expr: string): React.ReactNode {
  const parts = expr.split(STEP_PATTERN_TOKEN_RE);
  return (
    <span
      dir="ltr"
      style={{
        display: 'block',
        width: '100%',
        textAlign: 'left',
        fontFamily: FONT_LATIN,
        fontSize: 19.5,
        fontWeight: 700,
        lineHeight: 1.38,
        color: SEMANTIC_COLORS.textPrimary,
        overflowWrap: 'break-word',
      }}
    >
      {parts.map((part, idx) => {
        if (!part) return null;
        if (/^___+$/.test(part)) {
          return (
            <span
              key={`bl-${idx}`}
              style={{
                display: 'inline-block',
                minWidth: 42,
                padding: '0 7px',
                margin: '0 2px',
                borderRadius: 6,
                backgroundColor: '#FEF3C7',
                border: '1px solid #F59E0B',
                color: '#B45309',
                textAlign: 'center',
              }}
            >
              ___
            </span>
          );
        }
        if (/^(?:would\s+[a-zA-Z]+|tried(?:\s+harder)?)$/i.test(part)) {
          return (
            <span
              key={`cue-${idx}`}
              style={{
                padding: '1px 6px',
                borderRadius: 6,
                backgroundColor: 'rgba(37, 99, 235, 0.10)',
                color: '#1D4ED8',
              }}
            >
              {part}
            </span>
          );
        }
        return <React.Fragment key={`tx-${idx}`}>{part}</React.Fragment>;
      })}
    </span>
  );
}

export const Scene4Patterns: React.FC<Scene4PatternsProps> = ({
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

  // Proportional audio-synced cues for the 3 pattern cards
  const cueThresholds = [0.14, 0.42, 0.7];

  let activeIdx = -1;
  for (let i = 0; i < cueThresholds.length; i++) {
    if (p >= cueThresholds[i]) activeIdx = i;
  }

  return (
    <div dir={arabicNotation ? 'rtl' : 'ltr'}
      style={{
        width: '100%',
        maxWidth: 628,
        minWidth: 0,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 14,
        fontFamily: activeFont,
        textAlign,
      }}
    >
      {/* Scene Title */}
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
            fontSize: 24,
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
          }}
        >
          {fmt(data.subheadingAr)}
        </p>
      </div>

      {/* 3 Pattern Cards stacked vertically with spotlight + completion checkmark */}
      <div dir={arabicNotation ? 'rtl' : 'ltr'}
        style={{
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
        }}
      >
        {data.examples.map((ex, idx) => {
          const threshold = cueThresholds[idx] ?? 0.14 + idx * 0.28;
          const rowStart = Math.round(threshold * durationInFrames);
          const isVisible = p >= threshold;
          const isActive = idx === activeIdx;
          const isCompleted = p >= threshold + 0.14;

          const cardSpring = spring({
            frame: Math.max(0, frame - rowStart),
            fps,
            config: { damping: 15, stiffness: 115 },
          });

          const checkSpring = spring({
            frame: Math.max(0, frame - Math.round((threshold + 0.14) * durationInFrames)),
            fps,
            config: { damping: 14, stiffness: 130 },
          });

          const cardOpacity = isVisible ? (isActive ? cardSpring : Math.min(cardSpring, 0.54)) : 0;

          return (
            <div dir={arabicNotation ? 'rtl' : 'ltr'}
              key={ex.labelAr}
              style={{
                width: '100%',
                minWidth: 0,
                borderRadius: 18,
                backgroundColor: SEMANTIC_COLORS.surface,
                border: isActive
                  ? `2px solid ${palette.primary}`
                  : `1.5px solid ${SEMANTIC_COLORS.borderSubtle}`,
                padding: '12px 18px',
                boxSizing: 'border-box',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
                textAlign,
                visibility: isVisible ? 'visible' : 'hidden',
                opacity: cardOpacity,
                transform: `translateY(${(1 - cardSpring) * 18}px) scale(${
                  isActive ? 0.98 + cardSpring * 0.02 : 0.985
                })`,
                boxShadow: isActive
                  ? '0 14px 32px rgba(15, 23, 42, 0.09)'
                  : '0 4px 14px rgba(15, 23, 42, 0.04)',
              }}
            >
              <div dir={arabicNotation ? 'rtl' : 'ltr'}
                style={{
                  width: '100%',
                  minWidth: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                }}
              >
                <span
                  style={{
                    fontSize: 13,
                    fontWeight: 700,
                    color: palette.accentText,
                    backgroundColor: palette.primarySoft,
                    border: `1px solid ${palette.primaryBorder}`,
                    padding: '2px 10px',
                    borderRadius: 999,
                    minWidth: 0,
                    overflowWrap: 'break-word',
                    textAlign,
                  }}
                >
                  {arabicNotation
                    ? fmt(`مثال ${idx + 1} • ${ex.labelAr}`)
                    : `Example ${idx + 1} • ${ex.labelAr}`}
                </span>

                {/* Crisp Emerald Checkmark once pattern completes */}
                <span
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: 999,
                    backgroundColor: SEMANTIC_COLORS.emeraldSoft,
                    border: `1.5px solid ${SEMANTIC_COLORS.emerald}`,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: isCompleted ? checkSpring : 0,
                    transform: `scale(${0.6 + checkSpring * 0.4})`,
                  }}
                >
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none">
                    <path
                      d="M20 6L9 17L4 12"
                      stroke={SEMANTIC_COLORS.emerald}
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </span>
              </div>

              <div
                dir="ltr"
                style={{
                  unicodeBidi: 'isolate',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                }}
              >
                <div
                  dir="ltr"
                  style={{
                    flex: 1,
                    minWidth: 0,
                    display: 'flex',
                    justifyContent: 'flex-start',
                    textAlign: 'left',
                  }}
                >
                  {arabicNotation || ex.expandedExpr.includes('^') ? (
                    <span
                      dir="ltr"
                      style={{ unicodeBidi: 'isolate', display: 'inline-block', maxWidth: '100%' }}
                    >
                      <MathExpr
                        expr={ex.expandedExpr}
                        fontSize={21}
                        color={SEMANTIC_COLORS.textPrimary}
                        arabicNotation={arabicNotation}
                      />
                    </span>
                  ) : (
                    renderStepPatternSentence(ex.expandedExpr)
                  )}
                </div>

                <span
                  dir="ltr"
                  style={{
                    unicodeBidi: 'isolate',
                    fontSize: 20,
                    fontWeight: 800,
                    color: palette.accentText,
                    flexShrink: 0,
                  }}
                >
                  {arabicNotation ? '=' : '→'}
                </span>

                <div
                  dir="ltr"
                  style={{
                    unicodeBidi: 'isolate',
                    padding: '5px 14px',
                    borderRadius: 12,
                    backgroundColor: palette.primarySoft,
                    border: `1.5px solid ${palette.primaryBorder}`,
                    flexShrink: 0,
                    maxWidth: '45%',
                    minWidth: 0,
                    boxSizing: 'border-box',
                  }}
                >
                  {arabicNotation || ex.resultExpr.includes('^') ? (
                    <span
                      dir="ltr"
                      style={{ unicodeBidi: 'isolate', display: 'inline-block', maxWidth: '100%' }}
                    >
                      <MathExpr
                        expr={ex.resultExpr}
                        fontSize={24}
                        color={SEMANTIC_COLORS.textPrimary}
                        highlightExponents
                        exponentColor={SEMANTIC_COLORS.emerald}
                        arabicNotation={arabicNotation}
                      />
                    </span>
                  ) : (
                    <span
                      dir="ltr"
                      style={{
                        display: 'inline-block',
                        fontFamily: FONT_LATIN,
                        fontSize: 21,
                        fontWeight: 800,
                        color: SEMANTIC_COLORS.emerald,
                        textAlign: 'left',
                        lineHeight: 1.35,
                      }}
                    >
                      {ex.resultExpr}
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};




