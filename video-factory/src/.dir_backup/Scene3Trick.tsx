import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { MarkerHighlight } from '../components/HandDrawnMarks';
import { MathExpr } from '../components/MathExpr';
import { formatArabicNotation } from '../lib/arabicNotation';
import { SEMANTIC_COLORS } from '../theme';
import type { SkillLessonData } from '../types';

export interface Scene3TrickProps {
  data: SkillLessonData['scene3Trick'];
  arabicNotation?: boolean;
}

export const Scene3Trick: React.FC<Scene3TrickProps> = ({ data, arabicNotation = false }) => {
  const fmt = (text: string) =>
    arabicNotation ? formatArabicNotation(text, { enabled: true }) : text;
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const p = frame / Math.max(1, durationInFrames);

  const badgeSpring = spring({
    frame,
    fps,
    config: { damping: 15, stiffness: 110 },
  });

  const condStart = Math.round(0.25 * durationInFrames);
  const showCondition = p >= 0.25;
  const condSpring = spring({
    frame: Math.max(0, frame - condStart),
    fps,
    config: { damping: 15, stiffness: 112 },
  });

  // Yellow highlighter sweep behind the golden rule at p = 0.25..0.52
  const highlightProgress = interpolate(p, [0.25, 0.52], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const payoffStart = Math.round(0.65 * durationInFrames);
  const showPayoff = p >= 0.65;
  const payoffSpring = spring({
    frame: Math.max(0, frame - payoffStart),
    fps,
    config: { damping: 14, stiffness: 118 },
  });

  // Smooth stopwatch hand rotation
  const handAngle = (frame * 3.5) % 360;

  return (
    <div
      style={{
        width: '100%',
        maxWidth: 616,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 14,
      }}
    >
      {/* Cue 1 (p >= 0.00): Stopwatch + "حيلة الـ 3 ثوانٍ" Badge */}
      <div
        style={{
          width: '100%',
          borderRadius: 20,
          backgroundColor: SEMANTIC_COLORS.surface,
          border: `1.5px solid ${SEMANTIC_COLORS.orangeBorder}`,
          boxShadow: SEMANTIC_COLORS.surfaceShadow,
          padding: '14px 22px',
          boxSizing: 'border-box',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 14,
          opacity: badgeSpring,
          transform: `translateY(${(1 - badgeSpring) * 14}px)`,
        }}
      >
        <div
          style={{
            width: 52,
            height: 52,
            borderRadius: 16,
            backgroundColor: SEMANTIC_COLORS.orangeSoft,
            border: `1.5px solid ${SEMANTIC_COLORS.orangeBorder}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <svg width="30" height="30" viewBox="0 0 24 24" fill="none">
            <path d="M9 2H15" stroke={SEMANTIC_COLORS.orange} strokeWidth="2.2" strokeLinecap="round" />
            <path d="M12 2V5" stroke={SEMANTIC_COLORS.orange} strokeWidth="2.2" strokeLinecap="round" />
            <circle cx="12" cy="13" r="8" stroke={SEMANTIC_COLORS.orange} strokeWidth="2.2" />
            <g transform={`rotate(${handAngle} 12 13)`}>
              <line
                x1="12"
                y1="13"
                x2="12"
                y2="8"
                stroke={SEMANTIC_COLORS.textPrimary}
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            </g>
            <circle cx="12" cy="13" r="1.5" fill={SEMANTIC_COLORS.textPrimary} />
          </svg>
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-start',
            gap: 5,
          }}
        >
          <span
            style={{
              padding: '4px 14px',
              borderRadius: 999,
              backgroundColor: SEMANTIC_COLORS.orange,
              color: '#FFFFFF',
              fontSize: 15.5,
              fontWeight: 700,
            }}
          >
            {fmt(data.badgeAr)}
          </span>
          <span
            style={{
              fontSize: 15.5,
              fontWeight: 600,
              color: SEMANTIC_COLORS.textSecondary,
            }}
          >
            {fmt(data.headlineAr)}
          </span>
        </div>
      </div>

      {/* Cue 2 (p >= 0.25): Rule Condition with Bright Yellow Marker Highlight */}
      <div
        style={{
          width: '100%',
          borderRadius: 20,
          backgroundColor: SEMANTIC_COLORS.surface,
          border: `1.5px solid ${SEMANTIC_COLORS.orangeBorder}`,
          padding: '18px 22px',
          boxSizing: 'border-box',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 10,
          textAlign: 'center',
          visibility: showCondition ? 'visible' : 'hidden',
          opacity: showCondition ? condSpring : 0,
          transform: `translateY(${(1 - condSpring) * 16}px) scale(${0.97 + condSpring * 0.03})`,
          boxShadow: SEMANTIC_COLORS.surfaceShadow,
        }}
      >
        <span
          style={{
            fontSize: 13,
            fontWeight: 700,
            color: '#9A3412',
            padding: '3px 12px',
            borderRadius: 999,
            backgroundColor: SEMANTIC_COLORS.orangeSoft,
            border: `1px solid ${SEMANTIC_COLORS.orangeBorder}`,
          }}
        >
          شرط القاعدة
        </span>

        <MarkerHighlight progress={highlightProgress} color={SEMANTIC_COLORS.highlighter}>
          <span
            style={{
              fontSize: arabicNotation ? 20.5 : 22,
              fontWeight: 700,
              lineHeight: 1.45,
              color: SEMANTIC_COLORS.textPrimary,
              overflowWrap: 'break-word',
            }}
          >
            {fmt(data.conditionAr ?? 'إذا كان عدد الحدود المجموعة = الأساس نفسه')}
          </span>
        </MarkerHighlight>
      </div>

      {/* Cue 3 (p >= 0.65): Payoff & Formula Card */}
      <div
        style={{
          width: '100%',
          borderRadius: 22,
          backgroundColor: SEMANTIC_COLORS.surface,
          border: `2px solid ${SEMANTIC_COLORS.orange}`,
          padding: '18px 22px',
          boxSizing: 'border-box',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 12,
          textAlign: 'center',
          visibility: showPayoff ? 'visible' : 'hidden',
          opacity: showPayoff ? payoffSpring : 0,
          transform: `translateY(${(1 - payoffSpring) * 18}px) scale(${0.95 + payoffSpring * 0.05})`,
          boxShadow: '0 14px 34px rgba(234, 88, 12, 0.14)',
        }}
      >
        <div
          style={{
            fontSize: arabicNotation ? 24 : 26,
            fontWeight: 700,
            color: SEMANTIC_COLORS.emerald,
            lineHeight: 1.35,
          }}
        >
          {fmt(data.payoffAr ?? 'زوّد الأس 1 فقط!')}
        </div>

        <div
          style={{
            padding: '8px 20px',
            borderRadius: 14,
            backgroundColor: SEMANTIC_COLORS.orangeSoft,
            border: `1.5px solid ${SEMANTIC_COLORS.orangeBorder}`,
            maxWidth: '100%',
            boxSizing: 'border-box',
          }}
        >
          <MathExpr
            expr={data.formulaHintExpr}
            fontSize={arabicNotation ? 25 : 27}
            color={SEMANTIC_COLORS.textPrimary}
            highlightExponents
            exponentColor={SEMANTIC_COLORS.emerald}
            arabicNotation={arabicNotation}
          />
        </div>
      </div>
    </div>
  );
};
