import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { HandStrike } from '../components/HandDrawnMarks';
import { MathExpr } from '../components/MathExpr';
import { SEMANTIC_COLORS } from '../theme';
import type { SkillLessonData } from '../types';

export interface Scene1TrapProps {
  data: SkillLessonData['scene1Trap'];
}

export const Scene1Trap: React.FC<Scene1TrapProps> = ({ data }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const p = frame / Math.max(1, durationInFrames);

  const cardSpring = spring({
    frame,
    fps,
    config: { damping: 16, stiffness: 115, mass: 0.9 },
  });

  const trapStart = Math.round(0.45 * durationInFrames);
  const showTrap = p >= 0.45;
  const trapSpring = spring({
    frame: Math.max(0, frame - trapStart),
    fps,
    config: { damping: 14, stiffness: 120 },
  });

  // Hand-drawn crimson strike across the trap answer at p = 0.45..0.62
  const strikeProgress = interpolate(p, [0.45, 0.62], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // Gentle damped horizontal shake right as the strike hits
  const shakeStart = trapStart + 6;
  const shakeEnd = trapStart + 30;
  const shakeDecay = interpolate(frame, [shakeStart, shakeEnd], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const shakeX =
    frame >= shakeStart && frame <= shakeEnd
      ? Math.sin((frame - shakeStart) * 1.45) * 6 * shakeDecay
      : 0;

  return (
    <div
      style={{
        width: '100%',
        maxWidth: 616,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 16,
      }}
    >
      {/* Scene Title Pill */}
      <div
        style={{
          padding: '5px 16px',
          borderRadius: 999,
          backgroundColor: SEMANTIC_COLORS.surface,
          border: `1px solid ${SEMANTIC_COLORS.borderSubtle}`,
          boxShadow: '0 4px 12px rgba(15, 23, 42, 0.05)',
          fontSize: 14.5,
          fontWeight: 700,
          color: SEMANTIC_COLORS.textSecondary,
          opacity: cardSpring,
          transform: `translateY(${(1 - cardSpring) * 10}px)`,
        }}
      >
        سؤال يتكرر في القدرات
      </div>

      {/* Pure White Question Card */}
      <div
        style={{
          width: '100%',
          borderRadius: 22,
          backgroundColor: SEMANTIC_COLORS.surface,
          border: `1.5px solid ${SEMANTIC_COLORS.borderSubtle}`,
          padding: '22px 24px',
          boxSizing: 'border-box',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 10,
          textAlign: 'center',
          transform: `translateY(${(1 - cardSpring) * 18}px) scale(${0.96 + cardSpring * 0.04})`,
          opacity: cardSpring,
          boxShadow: SEMANTIC_COLORS.surfaceShadow,
        }}
      >
        <p
          style={{
            margin: 0,
            fontSize: 16,
            fontWeight: 600,
            color: SEMANTIC_COLORS.textSecondary,
          }}
        >
          ما ناتج المقدار التالي؟
        </p>
        <MathExpr expr={data.questionExpr} fontSize={42} color={SEMANTIC_COLORS.textPrimary} />
      </div>

      {/* Crimson Trap Warning Card (p >= 0.45) */}
      <div
        style={{
          width: '100%',
          maxWidth: 590,
          borderRadius: 20,
          backgroundColor: SEMANTIC_COLORS.coralSoft,
          border: `1.5px solid ${SEMANTIC_COLORS.coralBorder}`,
          padding: '16px 20px',
          boxSizing: 'border-box',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 14,
          visibility: showTrap ? 'visible' : 'hidden',
          opacity: showTrap ? trapSpring : 0,
          transform: `translateX(${shakeX}px) translateY(${(1 - trapSpring) * 18}px) scale(${0.96 + trapSpring * 0.04})`,
          boxShadow: '0 10px 26px rgba(225, 29, 72, 0.1)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
          <div
            style={{
              width: 40,
              height: 40,
              borderRadius: 12,
              backgroundColor: SEMANTIC_COLORS.coral,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              boxShadow: '0 4px 12px rgba(225, 29, 72, 0.25)',
            }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <path
                d="M18 6L6 18M6 6L18 18"
                stroke="#FFFFFF"
                strokeWidth="3"
                strokeLinecap="round"
              />
            </svg>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span
                style={{
                  fontSize: 16.5,
                  fontWeight: 700,
                  color: '#991B1B',
                  lineHeight: 1.35,
                }}
              >
                خطأ 85% من الطلاب!
              </span>
              <span
                style={{
                  fontSize: 12,
                  fontWeight: 700,
                  color: '#FFFFFF',
                  backgroundColor: SEMANTIC_COLORS.coral,
                  padding: '2px 9px',
                  borderRadius: 999,
                }}
              >
                تنبيه فخ
              </span>
            </div>
            <div style={{ fontSize: 13.5, fontWeight: 500, color: '#B91C1C', marginTop: 2 }}>
              {data.wrongLabelAr}
            </div>
          </div>
        </div>

        <div
          style={{
            padding: '8px 16px',
            borderRadius: 14,
            backgroundColor: '#FFFFFF',
            border: `1.5px solid ${SEMANTIC_COLORS.coralBorder}`,
            flexShrink: 0,
          }}
        >
          <HandStrike progress={strikeProgress} color={SEMANTIC_COLORS.coral}>
            <MathExpr
              expr={data.wrongAnswerExpr}
              fontSize={30}
              color={SEMANTIC_COLORS.textPrimary}
            />
          </HandStrike>
        </div>
      </div>
    </div>
  );
};
