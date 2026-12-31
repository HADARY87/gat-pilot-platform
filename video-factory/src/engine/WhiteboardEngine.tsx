import React from "react";
import {
  AbsoluteFill,
  Audio,
  Easing,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

export type StationType = "cards" | "steps" | "traps" | "quiz" | "takeaway";

export interface StationData {
  start: number;
  title: string;
  type: StationType;
  items?: {
    start: number;
    badge?: string;
    label?: string;
    math?: string;
    desc?: string;
    accent?: string;
    fill?: string;
    border?: string;
    wrongMath?: string;
    correctText?: string;
  }[];
  quiz?: {
    questionStart: number;
    questionTitle: string;
    questionMath: string;
    answerStart: number;
    answerMath: string;
    noteStart?: number;
    noteText?: string;
  };
  takeaway?: {
    heroStart: number;
    heroTitle: string;
    heroSub?: string;
    pillars: { start: number; text: string }[];
  };
}

export interface LessonProps {
  id: string;
  track: string;
  theme: "green" | "blue" | "purple" | "amber";
  durationInSeconds: number;
  audioFile: string;
  stations: StationData[];
  summary: { t: number; text: string }[];
}

const THEMES = {
  green: {
    primary: "#15803D",
    secondary: "#16A34A",
    dark: "#14532D",
    lightBg: "#F0FDF4",
    summaryBg: "#EDF7F1",
    borderSoft: "#BBF7D0",
    progressBg: "#DCFCE7",
    gradient: "linear-gradient(135deg, #14532D 0%, #16A34A 100%)",
    barGradient: "linear-gradient(270deg, #15803D 0%, #22C55E 100%)",
  },
  blue: {
    primary: "#1D4ED8",
    secondary: "#2563EB",
    dark: "#1E3A8A",
    lightBg: "#EFF6FF",
    summaryBg: "#EEF2F9",
    borderSoft: "#BFDBFE",
    progressBg: "#DBEAFE",
    gradient: "linear-gradient(135deg, #1E3A8A 0%, #2563EB 100%)",
    barGradient: "linear-gradient(270deg, #1D4ED8 0%, #3B82F6 100%)",
  },
  purple: {
    primary: "#6D28D9",
    secondary: "#7C3AED",
    dark: "#4C1D95",
    lightBg: "#F5F3FF",
    summaryBg: "#F3F0FA",
    borderSoft: "#DDD6FE",
    progressBg: "#EDE9FE",
    gradient: "linear-gradient(135deg, #4C1D95 0%, #7C3AED 100%)",
    barGradient: "linear-gradient(270deg, #6D28D9 0%, #8B5CF6 100%)",
  },
  amber: {
    primary: "#B45309",
    secondary: "#D97706",
    dark: "#78350F",
    lightBg: "#FFFBEB",
    summaryBg: "#FEF3C7",
    borderSoft: "#FDE68A",
    progressBg: "#FEF3C7",
    gradient: "linear-gradient(135deg, #78350F 0%, #D97706 100%)",
    barGradient: "linear-gradient(270deg, #B45309 0%, #F59E0B 100%)",
  },
};

export const MathLTR: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({
  children,
  style,
}) => (
  <span style={{ direction: "ltr", unicodeBidi: "isolate", display: "inline-block", ...style }}>
    {children}
  </span>
);

export const CleanCard: React.FC<{
  children: React.ReactNode;
  t: number;
  start: number;
  fill?: string;
  border?: string;
  style?: React.CSSProperties;
}> = ({ children, t, start, fill = "#FFFFFF", border = "#14532D", style }) => {
  const { fps } = useVideoConfig();
  const isVisible = t >= start;
  const sc = isVisible
    ? spring({ frame: Math.round((t - start) * fps), fps, config: { damping: 16, stiffness: 150 } })
    : 0.92;
  const opacity = isVisible
    ? interpolate(t, [start, start + 0.25], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })
    : 0;

  return (
    <div
      style={{
        backgroundColor: fill,
        border: `3.5px solid ${border}`,
        borderRadius: 22,
        boxShadow: "0 8px 20px rgba(15,23,42,0.07)",
        transform: `scale(${Math.max(0.88, sc)})`,
        opacity,
        visibility: isVisible ? "visible" : "hidden",
        ...style,
      }}
    >
      {children}
    </div>
  );
};

export const WhiteboardEngine: React.FC<LessonProps> = (props) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const t = frame / fps;
  const theme = THEMES[props.theme] || THEMES.green;

  let stationIdx = 0;
  for (let i = 0; i < props.stations.length; i++) {
    if (t >= props.stations[i].start) stationIdx = i;
  }
  const current = props.stations[stationIdx];
  const dt = t - current.start;

  const sceneOpacity = interpolate(dt, [0, 0.35], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const sceneSlideY = interpolate(dt, [0, 0.35], [14, 0], {
    easing: Easing.out(Easing.cubic),
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const progress = interpolate(frame, [0, durationInFrames], [0, 100], { extrapolateRight: "clamp" });
  const activeSummary = props.summary.filter((p) => t >= p.t);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#FFFFFF",
        fontFamily: "'Segoe UI', 'Tahoma', 'Arial', sans-serif",
        direction: "rtl",
        color: "#111827",
      }}
    >
      <Audio src={staticFile(props.audioFile)} endAt={durationInFrames} />

      {/* الشريط العلوي المعياري */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: 132,
          backgroundColor: "#FFFFFF",
          borderBottom: `4px solid ${theme.borderSoft}`,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "16px 38px 0 38px",
          zIndex: 20,
        }}
      >
        <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 16, backgroundColor: theme.progressBg }}>
          <div style={{ position: "absolute", top: 0, right: 0, height: "100%", width: `${progress}%`, background: theme.barGradient }} />
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <span
            style={{
              background: theme.gradient,
              color: "#FFFFFF",
              padding: "8px 24px",
              borderRadius: 16,
              fontSize: 44,
              fontWeight: 900,
              boxShadow: "0 4px 12px rgba(15,23,42,0.18)",
            }}
          >
            منصة الصفوة
          </span>
          <span style={{ fontSize: 32, fontWeight: 800, color: theme.dark }}>{props.track}</span>
        </div>
        <div
          style={{
            backgroundColor: theme.lightBg,
            border: `3.5px solid ${theme.secondary}`,
            color: theme.primary,
            borderRadius: 999,
            padding: "8px 28px",
            fontSize: 36,
            fontWeight: 900,
          }}
        >
          المحطة {stationIdx + 1} / {props.stations.length}
        </div>
      </div>

      {/* بورد المعلم الرئيسي */}
      <div
        style={{
          position: "absolute",
          top: 148,
          bottom: 430,
          left: 36,
          right: 36,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          gap: 20,
          opacity: sceneOpacity,
          transform: `translateY(${sceneSlideY}px)`,
        }}
      >
        <div style={{ textAlign: "center" }}>
          <div
            style={{
              display: "inline-block",
              backgroundColor: theme.lightBg,
              border: `3.5px solid ${theme.primary}`,
              borderRadius: 18,
              padding: "14px 36px",
              fontSize: 42,
              fontWeight: 900,
              color: theme.dark,
              boxShadow: `0 6px 0 ${theme.primary}`,
            }}
          >
            {current.title}
          </div>
        </div>

        {/* 1. قالب البطاقات */}
        {current.type === "cards" && (
          <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 22 }}>
            {(current.items || []).map((item, idx) => (
              <CleanCard
                key={idx}
                t={t}
                start={item.start}
                fill={item.fill || (idx === 0 ? theme.lightBg : "#FFFFFF")}
                border={item.border || theme.primary}
                style={{
                  flex: 1,
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "center",
                  padding: "22px 32px",
                  textAlign: "center",
                }}
              >
                {item.label && <div style={{ fontSize: 34, fontWeight: 900, color: theme.dark, marginBottom: 8 }}>{item.label}</div>}
                {item.math && (
                  <div style={{ fontSize: 64, fontWeight: 900, color: "#0F172A" }}>
                    <MathLTR>{item.math}</MathLTR>
                  </div>
                )}
                {item.desc && <div style={{ fontSize: 30, fontWeight: 700, color: "#334155", marginTop: 8 }}>{item.desc}</div>}
              </CleanCard>
            ))}
          </div>
        )}

        {/* 2. قالب الخطوات المرتبة */}
        {current.type === "steps" && (
          <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 20 }}>
            {(current.items || []).map((item, idx) => (
              <CleanCard
                key={idx}
                t={t}
                start={item.start}
                fill="#F8FAFC"
                border={item.accent || theme.primary}
                style={{ flex: 1, display: "flex", alignItems: "center", gap: 22, padding: "20px 28px" }}
              >
                <div
                  style={{
                    minWidth: 74,
                    height: 74,
                    borderRadius: 18,
                    backgroundColor: item.accent || theme.primary,
                    color: "#FFFFFF",
                    fontSize: 38,
                    fontWeight: 900,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {item.badge || idx + 1}
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 38, fontWeight: 900, color: "#0F172A" }}>{item.label}</div>
                  {item.desc && <div style={{ fontSize: 28, fontWeight: 700, color: "#475569", marginTop: 6 }}>{item.desc}</div>}
                </div>
              </CleanCard>
            ))}
          </div>
        )}

        {/* 3. قالب الفخاخ والتنبيهات */}
        {current.type === "traps" && (
          <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 24 }}>
            {(current.items || []).map((item, idx) => (
              <CleanCard
                key={idx}
                t={t}
                start={item.start}
                fill={idx === 0 ? "#FEF2F2" : "#FFF7ED"}
                border={idx === 0 ? "#DC2626" : "#EA580C"}
                style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "26px 32px" }}
              >
                <div style={{ fontSize: 36, fontWeight: 900, color: idx === 0 ? "#B91C1C" : "#C2410C" }}>
                  ⚠️ {item.label}
                </div>
                {item.wrongMath && (
                  <div style={{ fontSize: 58, fontWeight: 900, color: "#DC2626", textAlign: "center" }}>
                    <MathLTR>{item.wrongMath}</MathLTR>
                  </div>
                )}
                {item.correctText && (
                  <div style={{ backgroundColor: "#DCFCE7", border: "3px solid #15803D", borderRadius: 14, padding: "14px 20px", textAlign: "center", fontSize: 32, fontWeight: 900, color: "#14532D" }}>
                    ✓ {item.correctText}
                  </div>
                )}
              </CleanCard>
            ))}
          </div>
        )}

        {/* 4. قالب اختبر نفسك */}
        {current.type === "quiz" && current.quiz && (
          <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 26 }}>
            <CleanCard
              t={t}
              start={current.quiz.questionStart}
              fill="#FFFBEB"
              border="#D97706"
              style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", padding: "32px", textAlign: "center" }}
            >
              <div style={{ fontSize: 40, fontWeight: 900, color: "#92400E", marginBottom: 20 }}>{current.quiz.questionTitle}</div>
              <div style={{ fontSize: 84, fontWeight: 900 }}>
                <MathLTR>{current.quiz.questionMath}</MathLTR>
              </div>
            </CleanCard>
            <CleanCard
              t={t}
              start={current.quiz.answerStart}
              fill="#DCFCE7"
              border="#15803D"
              style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", padding: "32px", textAlign: "center" }}
            >
              <div style={{ fontSize: 40, fontWeight: 900, color: "#15803D", marginBottom: 12 }}>✓ الإجابة الصحيحة:</div>
              <div style={{ fontSize: 88, fontWeight: 900, color: "#14532D" }}>
                <MathLTR>{current.quiz.answerMath}</MathLTR>
              </div>
              {current.quiz.noteText && t >= (current.quiz.noteStart || current.quiz.answerStart) && (
                <div style={{ fontSize: 32, fontWeight: 800, color: "#166534", marginTop: 14 }}>{current.quiz.noteText}</div>
              )}
            </CleanCard>
          </div>
        )}

        {/* 5. قالب الخلاصة الذهبية */}
        {current.type === "takeaway" && current.takeaway && (
          <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 26 }}>
            <CleanCard
              t={t}
              start={current.takeaway.heroStart}
              fill={theme.lightBg}
              border={theme.primary}
              style={{ flex: 1.2, display: "flex", flexDirection: "column", justifyContent: "center", padding: "38px 34px", textAlign: "center" }}
            >
              <div style={{ fontSize: 48, fontWeight: 900, color: theme.dark, lineHeight: 1.5 }}>{current.takeaway.heroTitle}</div>
              {current.takeaway.heroSub && (
                <div style={{ fontSize: 36, fontWeight: 800, color: "#475569", marginTop: 16 }}>{current.takeaway.heroSub}</div>
              )}
            </CleanCard>
            <div style={{ flex: 1, display: "flex", gap: 18 }}>
              {current.takeaway.pillars.map((p, idx) => (
                <CleanCard
                  key={idx}
                  t={t}
                  start={p.start}
                  fill={theme.lightBg}
                  border={theme.primary}
                  style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center", fontSize: 38, fontWeight: 900, color: theme.dark, padding: 16 }}
                >
                  {p.text}
                </CleanCard>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* ملخص الطالب الذهني بسقف ارتفاع ثابت 415px */}
      <div
        style={{
          position: "absolute",
          bottom: 0,
          left: 0,
          right: 0,
          height: 415,
          overflow: "hidden",
          backgroundColor: theme.summaryBg,
          borderTop: `5px solid ${theme.primary}`,
          boxShadow: "inset 0 8px 18px rgba(20, 83, 45, 0.06)",
          padding: "14px 38px",
          zIndex: 20,
          display: "flex",
          flexDirection: "column",
        }}
      >
        <div style={{ fontSize: 30, fontWeight: 900, color: theme.dark, marginBottom: 8 }}>
          ملخص الطالب الذهني
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: activeSummary.length <= 3 ? 10 : activeSummary.length <= 6 ? 7 : 4 }}>
          {activeSummary.map((pt, idx) => {
            const count = activeSummary.length;
            const fontSizes = [38, 34, 30, 27, 25, 23, 22, 21, 20];
            const dynamicFont = fontSizes[Math.min(count - 1, fontSizes.length - 1)] || 20;
            const isLatest = idx === count - 1;
            return (
              <div
                key={pt.t}
                style={{
                  fontSize: dynamicFont,
                  lineHeight: 1.24,
                  fontWeight: isLatest ? 900 : 700,
                  color: isLatest ? "#0F172A" : "#334155",
                  display: "flex",
                  alignItems: "flex-start",
                  gap: 10,
                }}
              >
                <span style={{ color: isLatest ? theme.primary : "#64748B", flexShrink: 0 }}>●</span>
                <span>{pt.text}</span>
              </div>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};