import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { formatArabicNotation } from '../lib/arabicNotation';
import { FONT_ARABIC, FONT_LATIN, SEMANTIC_COLORS, type ExamPalette } from '../theme';

export interface CockpitChromeProps {
  palette: ExamPalette;
  brandNameAr: string;
  skillBadgeAr: string;
  chapters: [string, string, string, string, string];
  sceneRanges: readonly [number, number][];
  arabicNotation?: boolean;
  children: React.ReactNode;
}

export const CockpitChrome: React.FC<CockpitChromeProps> = ({
  palette,
  brandNameAr,
  skillBadgeAr,
  chapters,
  sceneRanges,
  arabicNotation = true,
  children,
}) => {
  const fmt = (text: string) =>
    arabicNotation ? formatArabicNotation(text, { enabled: true }) : text;
  const activeFont = arabicNotation ? FONT_ARABIC : FONT_LATIN;
  const activeDir: 'rtl' | 'ltr' = arabicNotation ? 'rtl' : 'ltr';
  const frame = useCurrentFrame();

  const glowX = 50 + Math.sin(frame / 95) * 14;
  const glowY = 44 + Math.cos(frame / 115) * 10;

  const activeChapterIndex = sceneRanges.findIndex(
    ([start, end]) => frame >= start && frame < end
  );
  const safeActiveIdx = activeChapterIndex === -1 ? 4 : activeChapterIndex;

  return (
    <AbsoluteFill
      dir={activeDir}
      style={{
        backgroundColor: SEMANTIC_COLORS.bg,
        fontFamily: activeFont,
        color: SEMANTIC_COLORS.textPrimary,
        overflow: 'hidden',
      }}
    >
      <AbsoluteFill
        style={{
          backgroundImage: `radial-gradient(${SEMANTIC_COLORS.dotGrid} 1.35px, transparent 1.35px)`,
          backgroundSize: '24px 24px',
        }}
      />

      <AbsoluteFill
        style={{
          background: `radial-gradient(circle at ${glowX}% ${glowY}%, ${palette.primaryGlow} 0%, rgba(248, 250, 252, 0) 64%)`,
        }}
      />

      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: 96,
          padding: '12px 28px 8px',
          boxSizing: 'border-box',
          zIndex: 30,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          backgroundColor: 'rgba(255, 255, 255, 0.88)',
          backdropFilter: 'blur(12px)',
          borderBottom: `1px solid ${SEMANTIC_COLORS.borderSubtle}`,
          boxShadow: '0 4px 16px rgba(15, 23, 42, 0.04)',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(5, 1fr)',
            gap: 8,
          }}
        >
          {chapters.map((label, idx) => {
            const [segStart, segEnd] = sceneRanges[idx];
            const isPast = frame >= segEnd;
            const isActive = idx === safeActiveIdx;
            const fillPct = isPast
              ? 100
              : isActive
                ? Math.min(100, Math.max(0, ((frame - segStart) / (segEnd - segStart)) * 100))
                : 0;

            const activeBarColor =
              idx === 0
                ? SEMANTIC_COLORS.coral
                : idx === 1
                  ? SEMANTIC_COLORS.royalBlue
                  : idx === 2
                    ? SEMANTIC_COLORS.orange
                    : palette.primary;

            return (
              <div key={label} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <div
                  style={{
                    height: 5,
                    borderRadius: 999,
                    backgroundColor: '#E2E8F0',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      width: `${fillPct}%`,
                      height: '100%',
                      borderRadius: 999,
                      backgroundColor: isPast ? palette.primary : activeBarColor,
                    }}
                  />
                </div>
                <span
                  style={{
                    fontFamily: activeFont,
                    fontSize: 12.5,
                    fontWeight: isActive ? 700 : 500,
                    textAlign: 'center',
                    lineHeight: 1.3,
                    color: isActive
                      ? SEMANTIC_COLORS.textPrimary
                      : isPast
                        ? palette.accentText
                        : SEMANTIC_COLORS.textMuted,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {fmt(label)}
                </span>
              </div>
            );
          })}
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 7,
              padding: '4px 12px',
              borderRadius: 999,
              backgroundColor: palette.primarySoft,
              border: `1px solid ${palette.primaryBorder}`,
              fontSize: 12.5,
              fontWeight: 700,
              color: palette.accentText,
            }}
          >
            <span
              style={{
                width: 7,
                height: 7,
                borderRadius: 999,
                backgroundColor: palette.primary,
                flexShrink: 0,
              }}
            />
            <span style={{ fontFamily: activeFont, lineHeight: 1.35, whiteSpace: 'nowrap' }}>
              {fmt(skillBadgeAr)}
            </span>
          </div>

          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '4px 11px',
              borderRadius: 999,
              backgroundColor: '#FFFFFF',
              border: `1px solid ${SEMANTIC_COLORS.borderSubtle}`,
              boxShadow: '0 2px 6px rgba(15, 23, 42, 0.04)',
            }}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="12" r="9" stroke={palette.primary} strokeWidth="2.2" />
              <path
                d="M12 12L16.5 8.5"
                stroke={palette.primary}
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <circle cx="12" cy="12" r="2" fill={palette.primary} />
            </svg>
            <span
              style={{
                fontFamily: activeFont,
                fontSize: 12.5,
                fontWeight: 700,
                color: SEMANTIC_COLORS.textPrimary,
                letterSpacing: '0.01em',
                lineHeight: 1.35,
                whiteSpace: 'nowrap',
              }}
            >
              {fmt(brandNameAr)}
            </span>
          </div>
        </div>
      </div>

      <div
        style={{
          position: 'absolute',
          top: 104,
          bottom: 28,
          left: 32,
          right: 32,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          gap: 16,
          overflow: 'hidden',
        }}
      >
        {children}
      </div>
    </AbsoluteFill>
  );
};
