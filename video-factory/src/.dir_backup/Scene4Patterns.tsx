import React from 'react';
import { spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { MathExpr } from '../components/MathExpr';
import { formatArabicNotation } from '../lib/arabicNotation';
import { SEMANTIC_COLORS, type ExamPalette } from '../theme';
import type { SkillLessonData } from '../types';

export interface Scene4PatternsProps {
  data: SkillLessonData['scene4Patterns'];
  palette: ExamPalette;
  arabicNotation?: boolean;
}

export const Scene4Patterns: React.FC<Scene4PatternsProps> = ({
  data,
  palette,
  arabicNotation = false,
}) => {
  const fmt = (text: string) =>
    arabicNotation ? formatArabicNotation(text, { enabled: true }) : text;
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
    <div
      style={{
        width: '100%',
        maxWidth: 628,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 14,
      }}
    >
      {/* Scene Title */}
      <div
        style={{
          textAlign: 'center',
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
      <div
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
            <div
              key={ex.labelAr}
              style={{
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
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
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
                  }}
                >
                  {fmt(`مثال ${idx + 1} • ${ex.labelAr}`)}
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
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                }}
              >
                <div style={{ flex: 1, minWidth: 0, display: 'flex', justifyContent: 'flex-start' }}>
                  <MathExpr
                    expr={ex.expandedExpr}
                    fontSize={arabicNotation ? 20 : 21}
                    color={SEMANTIC_COLORS.textPrimary}
                    arabicNotation={arabicNotation}
                  />
                </div>

                <span
                  style={{
                    fontSize: 20,
                    fontWeight: 800,
                    color: palette.accentText,
                    flexShrink: 0,
                  }}
                >
                  =
                </span>

                <div
                  style={{
                    padding: '5px 14px',
                    borderRadius: 12,
                    backgroundColor: palette.primarySoft,
                    border: `1.5px solid ${palette.primaryBorder}`,
                    flexShrink: 0,
                    maxWidth: '45%',
                    boxSizing: 'border-box',
                  }}
                >
                  <MathExpr
                    expr={ex.resultExpr}
                    fontSize={arabicNotation ? 24 : 27}
                    color={SEMANTIC_COLORS.textPrimary}
                    highlightExponents
                    exponentColor={SEMANTIC_COLORS.emerald}
                    arabicNotation={arabicNotation}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
