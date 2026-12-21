import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { HandUnderline } from '../components/HandDrawnMarks';
import { MathExpr } from '../components/MathExpr';
import { formatArabicNotation } from '../lib/arabicNotation';
import { FONT_ARABIC, FONT_LATIN, SEMANTIC_COLORS, type ExamPalette } from '../theme';
import type { ChallengeOption, SkillLessonData } from '../types';

export interface Scene5ChallengeProps {
  data: SkillLessonData['scene5Challenge'];
  palette: ExamPalette;
  arabicNotation?: boolean;
}

const ARABIC_OPTION_LABELS: Record<ChallengeOption['key'], string> = {
  A: 'أ',
  B: 'ب',
  C: 'ج',
  D: 'د',
  أ: 'أ',
  ب: 'ب',
  ج: 'ج',
  د: 'د',
};

/**
 * Scene 5 — Bright iPad Studio Challenge & Clean Closing Card:
 * - p 0.00..0.76: Challenge card + 2x2 options grid (أ، ب، ج، د in GAT / A, B, C, D in STEP)
 * - p 0.30..0.52: Integrated amber circular countdown ring (3..2..1) inside card header
 * - p 0.52..0.76: Correct answer revealed in emerald + <HandUnderline>
 * - p >= 0.76   : Clean white closing CTA card
 */
const STEP_CHALLENGE_TOKEN_RE = /(___+|\bwould\s+[a-zA-Z]+\b)/g;

function renderStepChallengePrompt(expr: string): React.ReactNode {
  const parts = expr.split(STEP_CHALLENGE_TOKEN_RE);
  return (
    <span
      dir="ltr"
      style={{
        display: 'block',
        width: '100%',
        textAlign: 'left',
        fontFamily: FONT_LATIN,
        fontSize: 24,
        fontWeight: 700,
        lineHeight: 1.4,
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
                minWidth: 50,
                padding: '0 9px',
                margin: '0 3px',
                borderRadius: 8,
                backgroundColor: '#FEF3C7',
                border: '1.5px solid #F59E0B',
                color: '#B45309',
                textAlign: 'center',
              }}
            >
              ___
            </span>
          );
        }
        if (/^would\s+[a-zA-Z]+$/i.test(part)) {
          return (
            <span
              key={`cue-${idx}`}
              style={{
                padding: '1px 8px',
                borderRadius: 8,
                backgroundColor: 'rgba(37, 99, 235, 0.11)',
                border: '1px solid rgba(37, 99, 235, 0.28)',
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

export const Scene5Challenge: React.FC<Scene5ChallengeProps> = ({
  data,
  palette,
  arabicNotation = true,
}) => {
  const fmt = (text: string) =>
    arabicNotation ? formatArabicNotation(text, { enabled: true }) : text;
  const sanitizeLtrMath = (expr: string) => expr.replace(/؟/g, '?');
  const activeFont = arabicNotation ? FONT_ARABIC : FONT_LATIN;
  const textAlign: 'right' | 'left' = arabicNotation ? 'right' : 'left';
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const p = frame / Math.max(1, durationInFrames);

  const revealFrame = Math.round(0.5 * durationInFrames);
  const outroFrame = Math.round(0.8 * durationInFrames);

  const isCounting = p >= 0.3 && p < 0.5;
  const isRevealed = p >= 0.5;
  const isOutro = p >= 0.8;

  // Countdown progress across p = [0.30, 0.50]
  const countdownProgress = interpolate(p, [0.3, 0.5], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const secondsLeft = Math.max(
    1,
    Math.ceil(data.countdownSeconds * (1 - countdownProgress))
  );

  const ringRadius = 22;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * countdownProgress;

  const entrySpring = spring({
    frame,
    fps,
    config: { damping: 16, stiffness: 115 },
  });

  const revealSpring = spring({
    frame: Math.max(0, frame - revealFrame),
    fps,
    config: { damping: 14, stiffness: 115 },
  });

  // Hand-drawn emerald underline beneath the revealed answer
  const underlineProgress = interpolate(p, [0.5, 0.68], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const outroSpring = spring({
    frame: Math.max(0, frame - outroFrame),
    fps,
    config: { damping: 15, stiffness: 105 },
  });

  const challengeFadeOut = interpolate(p, [0.77, 0.8], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  if (isOutro) {
    return (
      <div dir={arabicNotation ? 'rtl' : 'ltr'}
        style={{
          width: '100%',
          maxWidth: 580,
          minWidth: 0,
          borderRadius: 24,
          backgroundColor: SEMANTIC_COLORS.surface,
          border: `2px solid ${palette.primaryBorder}`,
          padding: '32px 26px',
          boxSizing: 'border-box',
          textAlign,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-start',
          gap: 16,
          fontFamily: activeFont,
          opacity: outroSpring,
          transform: `scale(${0.94 + outroSpring * 0.06})`,
          boxShadow: SEMANTIC_COLORS.surfaceShadow,
        }}
      >
        <div dir={arabicNotation ? 'rtl' : 'ltr'}
          style={{
            width: 66,
            height: 66,
            borderRadius: 20,
            backgroundColor: palette.primary,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            alignSelf: 'center',
            boxShadow: `0 10px 24px ${palette.primaryGlow}`,
          }}
        >
          <svg width="34" height="34" viewBox="0 0 24 24" fill="none">
            <path
              d="M20 6L9 17L4 12"
              stroke="#FFFFFF"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>

        <h2
          style={{
            margin: 0,
            width: '100%',
            minWidth: 0,
            fontSize: 25,
            fontWeight: 700,
            color: SEMANTIC_COLORS.textPrimary,
            lineHeight: 1.4,
            textAlign,
          }}
        >
          {fmt(data.outroHeadlineAr)}
        </h2>

        <div dir={arabicNotation ? 'rtl' : 'ltr'}
          style={{
            width: '100%',
            minWidth: 0,
            boxSizing: 'border-box',
            padding: '12px 22px',
            borderRadius: 14,
            backgroundColor: palette.primarySoft,
            border: `1.5px solid ${palette.primaryBorder}`,
            fontSize: 18.5,
            fontWeight: 700,
            color: palette.accentText,
            lineHeight: 1.4,
            textAlign,
            overflowWrap: 'break-word',
          }}
        >
          {fmt(data.outroSubtextAr)}
        </div>
      </div>
    );
  }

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
        opacity: entrySpring * challengeFadeOut,
        transform: `translateY(${(1 - entrySpring) * 16}px)`,
      }}
    >
      {/* Challenge Question Card with Integrated Amber Circular Countdown Ring */}
      <div dir={arabicNotation ? 'rtl' : 'ltr'}
        style={{
          width: '100%',
          minWidth: 0,
          borderRadius: 20,
          backgroundColor: SEMANTIC_COLORS.surface,
          border: `1.5px solid ${SEMANTIC_COLORS.borderSubtle}`,
          boxShadow: SEMANTIC_COLORS.surfaceShadow,
          padding: '14px 20px',
          boxSizing: 'border-box',
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
        }}
      >
        <div dir={arabicNotation ? 'rtl' : 'ltr'}
          style={{
            width: '100%',
            minWidth: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          }}
        >
          <h2
            style={{
              margin: 0,
              flex: 1,
              minWidth: 0,
              fontSize: 20,
              fontWeight: 700,
              color: SEMANTIC_COLORS.textPrimary,
              lineHeight: 1.3,
              textAlign,
            }}
          >
            {fmt(data.headingAr)}
          </h2>

          {/* Integrated Vibrant Orange Circular Countdown (3..2..1) */}
          <div dir={arabicNotation ? 'rtl' : 'ltr'}
            style={{
              width: 54,
              height: 54,
              flexShrink: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              opacity: isCounting || isRevealed ? 1 : 0.72,
            }}
          >
            <svg width="54" height="54" viewBox="0 0 54 54">
              <g transform="rotate(-90 27 27)">
                <circle
                  cx="27"
                  cy="27"
                  r={ringRadius}
                  fill={isRevealed ? SEMANTIC_COLORS.emeraldSoft : SEMANTIC_COLORS.orangeSoft}
                  stroke="#E2E8F0"
                  strokeWidth="4.5"
                />
                <circle
                  cx="27"
                  cy="27"
                  r={ringRadius}
                  fill="none"
                  stroke={
                    isRevealed
                      ? SEMANTIC_COLORS.emerald
                      : isCounting
                        ? SEMANTIC_COLORS.orange
                        : SEMANTIC_COLORS.orangeBorder
                  }
                  strokeWidth="4.5"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={isRevealed ? 0 : isCounting ? ringOffset : 0}
                />
              </g>
              <text
                x="27"
                y="27"
                textAnchor="middle"
                dominantBaseline="central"
                fill={isRevealed ? SEMANTIC_COLORS.emerald : SEMANTIC_COLORS.orange}
                fontFamily={arabicNotation ? FONT_ARABIC : FONT_LATIN}
                fontSize={isRevealed ? 20 : arabicNotation ? 20 : 21}
                fontWeight="800"
              >
                {isRevealed
                  ? '✓'
                  : arabicNotation
                    ? fmt(String(secondsLeft))
                    : String(secondsLeft)}
              </text>
            </svg>
          </div>
        </div>

        <div dir={arabicNotation ? 'rtl' : 'ltr'}
          style={{
            minWidth: 0,
            borderRadius: 14,
            backgroundColor: SEMANTIC_COLORS.surfaceMuted,
            border: `1px solid ${SEMANTIC_COLORS.borderSubtle}`,
            padding: '10px 14px',
            textAlign: arabicNotation ? 'center' : 'left',
          }}
        >
          {arabicNotation || data.questionExpr.includes('^') ? (
            <span
              dir="ltr"
              style={{ unicodeBidi: 'isolate', display: 'inline-block', maxWidth: '100%' }}
            >
              <MathExpr
                expr={sanitizeLtrMath(data.questionExpr)}
                fontSize={29}
                color={SEMANTIC_COLORS.textPrimary}
                arabicNotation={arabicNotation}
              />
            </span>
          ) : (
            renderStepChallengePrompt(data.questionExpr)
          )}
        </div>
      </div>

      {/* 4 Options 2x2 CSS Grid (A, B, C, D) */}
      <div dir={arabicNotation ? 'rtl' : 'ltr'}
        style={{
          width: '100%',
          minWidth: 0,
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: 12,
        }}
      >
        {data.options.map((opt) => {
          const isCorrect = opt.key === data.correctKey;
          const highlighted = isRevealed && isCorrect;
          const dimmed = isRevealed && !isCorrect;

          const exprNode =
            arabicNotation || opt.expression.includes('^') ? (
              <span
                dir="ltr"
                style={{ unicodeBidi: 'isolate', display: 'inline-block', maxWidth: '100%' }}
              >
                <MathExpr
                  expr={sanitizeLtrMath(opt.expression)}
                  fontSize={24}
                  color={SEMANTIC_COLORS.textPrimary}
                  highlightExponents={highlighted}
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
                  fontSize: 23,
                  fontWeight: 800,
                  color: highlighted ? '#065F46' : SEMANTIC_COLORS.textPrimary,
                  textAlign: 'left',
                  lineHeight: 1.35,
                }}
              >
                {opt.expression}
              </span>
            );

          const optionLabel = arabicNotation
            ? (ARABIC_OPTION_LABELS[opt.key] ?? String(opt.key))
            : String(opt.key);

          return (
            <div dir={arabicNotation ? 'rtl' : 'ltr'}
              key={opt.key}
              style={{
                borderRadius: 16,
                padding: '12px 14px',
                boxSizing: 'border-box',
                backgroundColor: highlighted
                  ? SEMANTIC_COLORS.emeraldSoft
                  : SEMANTIC_COLORS.surface,
                border: highlighted
                  ? `2px solid ${SEMANTIC_COLORS.emerald}`
                  : `1.5px solid ${SEMANTIC_COLORS.borderSubtle}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                minWidth: 0,
                opacity: dimmed ? 0.42 : 1,
                transform: highlighted ? `scale(${1 + revealSpring * 0.03})` : 'scale(1)',
                boxShadow: highlighted
                  ? '0 12px 28px rgba(5, 150, 105, 0.16)'
                  : '0 4px 12px rgba(15, 23, 42, 0.04)',
              }}
            >
              <span
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 10,
                  fontFamily: arabicNotation ? FONT_ARABIC : FONT_LATIN,
                  fontSize: 17,
                  fontWeight: 800,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: highlighted ? SEMANTIC_COLORS.emerald : '#F1F5F9',
                  color: highlighted ? '#FFFFFF' : SEMANTIC_COLORS.textSecondary,
                  border: highlighted ? 'none' : `1px solid ${SEMANTIC_COLORS.borderSubtle}`,
                  flexShrink: 0,
                }}
              >
                {optionLabel}
              </span>

              <div
                dir={arabicNotation ? 'rtl' : 'ltr'}
                style={{
                  flex: 1,
                  minWidth: 0,
                  display: 'flex',
                  justifyContent: arabicNotation ? 'center' : 'flex-start',
                  textAlign: arabicNotation ? 'center' : 'left',
                  overflowWrap: 'break-word',
                }}
              >
                {highlighted ? (
                  <HandUnderline progress={underlineProgress} color={SEMANTIC_COLORS.emerald}>
                    {exprNode}
                  </HandUnderline>
                ) : (
                  exprNode
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Reveal Explanation Pill (p 0.52..0.76) */}
      <div dir={arabicNotation ? 'rtl' : 'ltr'}
        style={{
          width: '100%',
          minWidth: 0,
          borderRadius: 14,
          backgroundColor: SEMANTIC_COLORS.emeraldSoft,
          border: `1.5px solid ${SEMANTIC_COLORS.emeraldBorder}`,
          padding: '9px 16px',
          boxSizing: 'border-box',
          textAlign,
          overflowWrap: 'break-word',
          fontSize: 14.5,
          fontWeight: 700,
          color: '#065F46',
          visibility: isRevealed ? 'visible' : 'hidden',
          opacity: isRevealed ? revealSpring : 0,
          transform: `translateY(${(1 - revealSpring) * 10}px)`,
        }}
      >
        ✓ {fmt(data.revealNoteAr)}
      </div>
    </div>
  );
};




