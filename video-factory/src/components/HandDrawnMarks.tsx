import React from 'react';

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

export interface HandMarkProps {
  progress: number;
  color?: string;
  children: React.ReactNode;
}

/**
 * Apple Pencil-style organic double crimson strike (#DC2626, 5.5px) with subtle white halo.
 */
export const HandStrike: React.FC<HandMarkProps> = ({
  progress,
  color = '#DC2626',
  children,
}) => {
  const p = clamp01(progress);
  const s1 = clamp01(p / 0.5);
  const s2 = clamp01((p - 0.5) / 0.5);

  return (
    <span
      style={{
        display: 'inline-flex',
        position: 'relative',
        alignItems: 'center',
        justifyContent: 'center',
        maxWidth: '100%',
        boxSizing: 'border-box',
        lineHeight: 1.35,
      }}
    >
      <span style={{ position: 'relative', zIndex: 1, maxWidth: '100%' }}>{children}</span>
      {p > 0 ? (
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          style={{
            position: 'absolute',
            inset: '-4px -8px',
            width: 'calc(100% + 16px)',
            height: 'calc(100% + 8px)',
            pointerEvents: 'none',
            zIndex: 2,
            overflow: 'visible',
            opacity: 0.85,
            filter: 'drop-shadow(0 0 1.5px rgba(255, 255, 255, 0.85))',
          }}
        >
          <path
            d="M 6 14 C 34 38, 66 64, 94 86"
            fill="none"
            stroke={color}
            strokeWidth="2.8"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            pathLength={1}
            strokeDasharray="1"
            strokeDashoffset={1 - s1}
          />
          {s2 > 0 ? (
            <path
              d="M 94 14 C 66 40, 36 62, 6 86"
              fill="none"
              stroke={color}
              strokeWidth="2.8"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
              pathLength={1}
              strokeDasharray="1"
              strokeDashoffset={1 - s2}
            />
          ) : null}
        </svg>
      ) : null}
    </span>
  );
};

/**
 * Open-loop hand-sketched cobalt oval (#1D4ED8, 4.5px) with generous outer safety margins
 * so the loop surrounds expressions cleanly without touching or clipping characters.
 */
export const HandCircle: React.FC<HandMarkProps> = ({
  progress,
  color = '#1D4ED8',
  children,
}) => {
  const p = clamp01(progress);

  return (
    <span
      style={{
        display: 'inline-flex',
        position: 'relative',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '6px 14px',
        maxWidth: '100%',
        boxSizing: 'border-box',
        lineHeight: 1.35,
      }}
    >
      <span style={{ position: 'relative', zIndex: 1, maxWidth: '100%' }}>{children}</span>
      {p > 0 ? (
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          style={{
            position: 'absolute',
            inset: '-8px -14px',
            width: 'calc(100% + 28px)',
            height: 'calc(100% + 16px)',
            pointerEvents: 'none',
            zIndex: 2,
            overflow: 'visible',
            filter: 'drop-shadow(0 2px 5px rgba(29, 78, 216, 0.22))',
          }}
        >
          <path
            d="M 54 6 C 84 4, 97 23, 96 50 C 95 79, 75 95, 48 95 C 19 95, 4 77, 4 49 C 4 21, 26 7, 62 9"
            fill="none"
            stroke={color}
            strokeWidth="4.5"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            pathLength={1}
            strokeDasharray="1"
            strokeDashoffset={1 - p}
          />
        </svg>
      ) : null}
    </span>
  );
};

/**
 * Fluorescent yellow highlighter strip (#FDE047, -1.2deg, rounded ends) drawn strictly behind text.
 */
export const MarkerHighlight: React.FC<HandMarkProps> = ({
  progress,
  color = '#FDE047',
  children,
}) => {
  const p = clamp01(progress);

  return (
    <span
      style={{
        display: 'inline-flex',
        position: 'relative',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '5px 14px',
        maxWidth: '100%',
        boxSizing: 'border-box',
      }}
    >
      {p > 0 ? (
        <span
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: '2px -2px',
            borderRadius: 10,
            backgroundColor: color,
            transform: `rotate(-1.2deg) scaleX(${p})`,
            transformOrigin: 'right center',
            zIndex: 0,
            pointerEvents: 'none',
            boxShadow: '0 2px 8px rgba(253, 224, 71, 0.45)',
          }}
        />
      ) : null}
      <span style={{ position: 'relative', zIndex: 1 }}>{children}</span>
    </span>
  );
};

/**
 * Neat double hand-drawn emerald underline (#059669) beneath the final answer.
 */
export const HandUnderline: React.FC<HandMarkProps> = ({
  progress,
  color = '#059669',
  children,
}) => {
  const p = clamp01(progress);
  const s1 = clamp01(p / 0.58);
  const s2 = clamp01((p - 0.42) / 0.58);

  return (
    <span
      style={{
        display: 'inline-flex',
        position: 'relative',
        alignItems: 'center',
        justifyContent: 'center',
        paddingBottom: 10,
        maxWidth: '100%',
        boxSizing: 'border-box',
        lineHeight: 1.35,
      }}
    >
      <span style={{ position: 'relative', zIndex: 1, maxWidth: '100%' }}>{children}</span>
      {p > 0 ? (
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          style={{
            position: 'absolute',
            left: -4,
            right: -4,
            bottom: 0,
            width: 'calc(100% + 8px)',
            height: 14,
            pointerEvents: 'none',
            zIndex: 2,
            overflow: 'visible',
          }}
        >
          <path
            d="M 4 38 Q 50 56 96 32"
            fill="none"
            stroke={color}
            strokeWidth="4"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            pathLength={1}
            strokeDasharray="1"
            strokeDashoffset={1 - s1}
          />
          {s2 > 0 ? (
            <path
              d="M 10 74 Q 52 88 92 68"
              fill="none"
              stroke={color}
              strokeWidth="3.2"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
              pathLength={1}
              strokeDasharray="1"
              strokeDashoffset={1 - s2}
            />
          ) : null}
        </svg>
      ) : null}
    </span>
  );
};
