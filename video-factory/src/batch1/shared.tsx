import React from 'react';
import {
  AbsoluteFill,
  Audio,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';

export interface CaptionCue {
  text: string;
  start: number;
  end: number;
}

export interface ThemePalette {
  bgDark: string;
  bgMid: string;
  accent: string;
  accentSoft: string;
  accentGlow: string;
  text: string;
  muted: string;
  cardBg: string;
  cardBorder: string;
}

export const FPS = 30;

export const Ltr: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({
  children,
  style,
}) => (
  <span
    dir="ltr"
    style={{
      display: 'inline-block',
      unicodeBidi: 'isolate',
      fontVariantNumeric: 'tabular-nums',
      ...style,
    }}
  >
    {children}
  </span>
);

export const AnimatedBackdrop: React.FC<{
  theme: ThemePalette;
  isVertical: boolean;
}> = ({ theme, isVertical }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const progress = frame / Math.max(1, durationInFrames);

  const shiftX = Math.sin(frame * 0.015) * 40;
  const shiftY = Math.cos(frame * 0.012) * 35;
  const gridOffset = (frame * 0.6) % 64;
  const angle = 135 + Math.sin(frame * 0.008) * 18;

  return (
    <AbsoluteFill
      style={{
        background: `linear-gradient(${angle}deg, ${theme.bgDark} 0%, ${theme.bgMid} 55%, ${theme.bgDark} 100%)`,
        overflow: 'hidden',
      }}
    >
      {/* Moving scientific grid */}
      <div
        style={{
          position: 'absolute',
          inset: -80,
          backgroundImage: `linear-gradient(${theme.accent}18 1px, transparent 1px), linear-gradient(90deg, ${theme.accent}18 1px, transparent 1px)`,
          backgroundSize: '64px 64px',
          transform: `translate(${gridOffset}px, ${gridOffset * 0.5}px)`,
        }}
      />

      {/* Ambient drifting orbs */}
      <div
        style={{
          position: 'absolute',
          width: isVertical ? 680 : 760,
          height: isVertical ? 680 : 760,
          borderRadius: '50%',
          background: `radial-gradient(circle, ${theme.accent}30 0%, transparent 70%)`,
          top: -180 + shiftY,
          right: -160 + shiftX,
          filter: 'blur(30px)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          width: isVertical ? 560 : 620,
          height: isVertical ? 560 : 620,
          borderRadius: '50%',
          background: `radial-gradient(circle, ${theme.accentSoft}24 0%, transparent 70%)`,
          bottom: -140 - shiftY * 0.7,
          left: -140 - shiftX * 0.7,
          filter: 'blur(34px)',
        }}
      />

      {/* Floating scientific particles */}
      {Array.from({ length: 14 }).map((_, i) => {
        const px = ((i * 197 + frame * (0.4 + (i % 4) * 0.15)) % 110) - 5;
        const py = ((i * 131 + Math.sin(frame * 0.02 + i) * 18) % 100);
        const size = 4 + (i % 4) * 2.5;
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: `${px}%`,
              top: `${py}%`,
              width: size,
              height: size,
              borderRadius: '50%',
              backgroundColor: i % 2 === 0 ? theme.accent : theme.accentSoft,
              opacity: 0.25 + (i % 3) * 0.12,
              boxShadow: `0 0 12px ${theme.accent}`,
            }}
          />
        );
      })}

      {/* Top continuous progress bar */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: 8,
          backgroundColor: 'rgba(255,255,255,0.08)',
        }}
      >
        <div
          style={{
            height: '100%',
            width: `${Math.min(100, progress * 100)}%`,
            background: `linear-gradient(90deg, ${theme.accent}, ${theme.accentSoft})`,
            boxShadow: `0 0 16px ${theme.accentGlow}`,
          }}
        />
      </div>
    </AbsoluteFill>
  );
};

export const HeaderBar: React.FC<{
  subject: string;
  title: string;
  sceneLabel: string;
  theme: ThemePalette;
  isVertical: boolean;
}> = ({ subject, title, sceneLabel, theme, isVertical }) => {
  const frame = useCurrentFrame();
  const pulse = 0.85 + Math.sin(frame * 0.12) * 0.15;

  return (
    <div
      style={{
        position: 'absolute',
        top: isVertical ? 54 : 34,
        left: isVertical ? 48 : 64,
        right: isVertical ? 48 : 64,
        display: 'flex',
        flexDirection: isVertical ? 'column' : 'row',
        alignItems: isVertical ? 'stretch' : 'center',
        justifyContent: 'space-between',
        gap: 16,
        direction: 'rtl',
        zIndex: 20,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
        <div
          style={{
            padding: '10px 22px',
            borderRadius: 999,
            background: `${theme.accent}28`,
            border: `2px solid ${theme.accent}`,
            color: theme.accentSoft,
            fontSize: isVertical ? 26 : 22,
            fontWeight: 800,
            whiteSpace: 'nowrap',
            boxShadow: `0 0 18px ${theme.accent}44`,
          }}
        >
          الصفوة • {subject}
        </div>
        <div
          style={{
            fontSize: isVertical ? 40 : 34,
            fontWeight: 900,
            color: theme.text,
            textShadow: '0 4px 18px rgba(0,0,0,0.4)',
          }}
        >
          {title}
        </div>
      </div>

      <div
        style={{
          alignSelf: isVertical ? 'flex-start' : 'center',
          padding: '8px 20px',
          borderRadius: 14,
          backgroundColor: 'rgba(0,0,0,0.42)',
          border: `1px solid ${theme.accentSoft}88`,
          color: theme.accentSoft,
          fontSize: isVertical ? 26 : 22,
          fontWeight: 700,
          display: 'flex',
          alignItems: 'center',
          gap: 10,
        }}
      >
        <span
          style={{
            width: 10,
            height: 10,
            borderRadius: '50%',
            backgroundColor: theme.accent,
            opacity: pulse,
            boxShadow: `0 0 10px ${theme.accent}`,
          }}
        />
        {sceneLabel}
      </div>
    </div>
  );
};

export const CaptionBar: React.FC<{
  cues: CaptionCue[];
  theme: ThemePalette;
  isVertical: boolean;
}> = ({ cues, theme, isVertical }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  let active = cues[0];
  for (let i = 0; i < cues.length; i++) {
    if (t >= cues[i].start && t < cues[i].end) {
      active = cues[i];
      break;
    }
    if (i === cues.length - 1 && t >= cues[i].start) {
      active = cues[i];
    }
  }

  const localT = Math.max(0, t - (active?.start ?? 0));
  const fade = interpolate(localT, [0, 0.14], [0.65, 1], { extrapolateRight: 'clamp' });

  return (
    <div
      style={{
        position: 'absolute',
        bottom: isVertical ? 76 : 38,
        left: isVertical ? 48 : 88,
        right: isVertical ? 48 : 88,
        zIndex: 30,
        direction: 'rtl',
        display: 'flex',
        justifyContent: 'center',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: isVertical ? 984 : 1560,
          padding: isVertical ? '26px 32px' : '18px 36px',
          borderRadius: 24,
          backgroundColor: 'rgba(6, 10, 18, 0.84)',
          border: `2px solid ${theme.accent}99`,
          boxShadow: `0 12px 36px rgba(0,0,0,0.55), 0 0 24px ${theme.accent}33`,
          opacity: fade,
          textAlign: 'center',
        }}
      >
        <div
          style={{
            fontSize: isVertical ? 38 : 31,
            lineHeight: 1.55,
            fontWeight: 800,
            color: '#f8fafc',
          }}
        >
          {active?.text ?? ''}
        </div>
      </div>
    </div>
  );
};

export const VideoShell: React.FC<{
  audioFile: string;
  subject: string;
  title: string;
  sceneLabel: string;
  cues: CaptionCue[];
  theme: ThemePalette;
  children: React.ReactNode;
}> = ({ audioFile, subject, title, sceneLabel, cues, theme, children }) => {
  const { width, height } = useVideoConfig();
  const isVertical = height > width;

  return (
    <AbsoluteFill
      style={{
        fontFamily: "'Cairo', 'Tajawal', 'Segoe UI', Tahoma, sans-serif",
        color: theme.text,
        overflow: 'hidden',
      }}
    >
      <Audio src={staticFile(audioFile)} />
      <AnimatedBackdrop theme={theme} isVertical={isVertical} />
      <HeaderBar
        subject={subject}
        title={title}
        sceneLabel={sceneLabel}
        theme={theme}
        isVertical={isVertical}
      />
      <div
        style={{
          position: 'absolute',
          top: isVertical ? 225 : 112,
          bottom: isVertical ? 255 : 148,
          left: isVertical ? 48 : 64,
          right: isVertical ? 48 : 64,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          direction: 'rtl',
        }}
      >
        {children}
      </div>
      <CaptionBar cues={cues} theme={theme} isVertical={isVertical} />
    </AbsoluteFill>
  );
};
