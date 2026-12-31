import { resolveThemePalette } from "./themePalette";
import React from "react";
import {
  AbsoluteFill,
  Audio,
  OffthreadVideo,
  Sequence,
  Easing,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { VisualId, VisualSceneRenderer } from "./VisualScenes";

export type StationType = "visual" | "cards" | "steps" | "traps" | "quiz" | "takeaway" | "worked_example";

export interface StationData {
  start: number;
  title: string;
  type: StationType;
  visualId?: VisualId;
  introVideo?: string;
  visualCaption?: string;
  visualMath?: string;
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
  workedVideo?: string;
  workedSteps?: { start: number; label: string; math?: string; highlight?: boolean }[];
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
  themeKey?: string;
  durationInSeconds: number;
  audioFile: string;
  stations: StationData[];
  summary: { t: number; text: string }[];
}

const THEMES = {
  green: {
    primary: "#0284C7",
    secondary: "#0284C7",
    dark: "#0C4A6E",
    lightBg: "#F0F9FF",
    summaryBg: "#EDF7F1",
    borderSoft: "#BBF7D0",
    progressBg: "#E0F2FE",
    gradient: "linear-gradient(135deg, #0C4A6E 0%, #0284C7 100%)",
    barGradient: "linear-gradient(270deg, #0284C7 0%, #38BDF8 100%)",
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

const fitFont = (text: string | undefined, base: number, min: number, threshold = 22) => {
  const len = (text || "").length;
  if (len <= threshold) return base;
  const ratio = threshold / len;
  return Math.max(min, Math.round(base * Math.pow(ratio, 0.65)));
};

export const MathLTR: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({
  children,
  style,
}) => (
  <span dir="ltr" style={{ direction: "ltr", unicodeBidi: "isolate", display: "inline-block", maxWidth: "100%", overflowWrap: "anywhere", whiteSpace: "nowrap", ...style }}>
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
}> = ({ children, t, start, fill = "#FFFFFF", border = "#0C4A6E", style }) => {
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
        borderRadius: 22, boxSizing: "border-box", overflow: "hidden", maxWidth: "100%", minHeight: 0, wordBreak: "break-word",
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
  if (!props.stations?.length || props.stations[0].type !== "visual" || (!props.stations[0].introVideo && !props.stations[0].visualId)) {
    throw new Error("FACTORY_GATE_ERROR: Station 1 MUST be type 'visual' with a valid visualId.");
  }
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const t = frame / fps;
  const baseTheme = THEMES[props.theme] ?? THEMES.blue;
  const resolvedPalette = resolveThemePalette(props.themeKey, props.id, props.track);
  const theme = resolvedPalette ? { ...baseTheme, ...resolvedPalette } : baseTheme;

  let stationIdx = 0;
  for (let i = 0; i < props.stations.length; i++) {
    if (t >= props.stations[i].start) stationIdx = i;
  }
  const current = props.stations[stationIdx];
  const stationEnd = props.stations[stationIdx + 1]?.start ?? props.durationInSeconds;
  const stationDur = Math.max(0.1, stationEnd - current.start);
  const dt = t - current.start;

  const sceneOpacity = interpolate(dt, [0, 0.35], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const sceneSlideY = interpolate(dt, [0, 0.35], [14, 0], {
    easing: Easing.out(Easing.cubic),
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const progress = interpolate(frame, [0, durationInFrames], [0, 100], { extrapolateRight: "clamp" });
  const activeSummary = Array.isArray(props.summary) ? props.summary.filter((p) => t >= p.t) : [];
  /* STATION_POINTS_FALLBACK */
  const activeStation = Array.isArray(props.stations) ? (props.stations.find((s, idx) => t >= (s?.start ?? 0) && (idx === props.stations.length - 1 || t < (props.stations[idx + 1]?.start ?? Infinity))) || props.stations[0]) : null;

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
              fontSize: fitFont(current.title, 40, 28, 28), fontWeight: 900, color: theme.dark, maxWidth: "100%", boxSizing: "border-box",
              boxShadow: `0 6px 0 ${theme.primary}`,
            }}
          >
            {current.title}
          </div>
        </div>

        {/* قالب المثال المحلول الهجين (فيديو Manim + خطوات اشتقاق لحظية) */}
        {current.type === "worked_example" && (
          <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 16 }}>
            <CleanCard
              t={t}
              start={current.start}
              fill="#FFFFFF"
              border={theme.primary}
              style={{ flex: 1.15, padding: 12, display: "flex", alignItems: "center", justifyContent: "center" }}
            >
              {current.workedVideo && (
                <Sequence
                  layout="none"
                  from={Math.round(current.start * fps)}
                  durationInFrames={Math.round(stationDur * fps)}
                >
                  <div style={{ width: "100%", height: "100%", direction: "ltr", display: "flex", alignItems: "center", justifyContent: "center", backgroundColor: "#F8FAFC", borderRadius: 14, overflow: "hidden" }}>
                    <OffthreadVideo
                      src={staticFile(current.workedVideo)}
                      muted
                      style={{ width: "100%", height: "100%", objectFit: "contain" }}
                    />
                  </div>
                </Sequence>
              )}
            </CleanCard>

            <div style={{ flex: 1.15, display: "flex", flexDirection: "column", justifyContent: "flex-start", gap: 12 }}>
              {(current.workedSteps || []).filter((st) => t >= st.start).map((st, idx, arr) => {
                const isLatest = idx === arr.length - 1;
                const isHl = st.highlight || isLatest;
                return (
                  <CleanCard
                    key={idx}
                    t={t}
                    start={st.start}
                    fill={isHl ? "#E0F2FE" : "#FFFFFF"}
                    border={isHl ? theme.primary : "#7DD3FC"}
                    style={{
                      padding: "14px 22px",
                      borderRight: `10px solid ${isHl ? theme.dark : theme.primary}`,
                      display: "flex",
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 16,
                    }}
                  >
                    <div style={{ fontSize: 26, fontWeight: 900, color: theme.dark, lineHeight: 1.3 }}>
                      {st.label}
                    </div>
                    {st.math && (
                      <div style={{ fontSize: 30, fontWeight: 900, color: "#0F172A", backgroundColor: "#FFFFFF", border: `2px solid ${theme.primary}`, borderRadius: 12, padding: "6px 14px" }}>
                        <MathLTR>{st.math}</MathLTR>
                      </div>
                    )}
                  </CleanCard>
                );
              })}
            </div>
          </div>
        )}
        {/* 0. قالب المشهد التفاعلي المتحرك */}
        {current.type === "visual" && (current.introVideo || current.visualId) && (
          <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 20 }}>
            <CleanCard
              t={t}
              start={current.start}
              fill="#FFFFFF"
              border={theme.primary}
              style={{ flex: 1.5, padding: 16, display: "flex", alignItems: "center", justifyContent: "center" }}
            >
              {current.introVideo ? (
                <Sequence
                  layout="none"
                  from={Math.round(current.start * fps)}
                  durationInFrames={Math.round(stationDur * fps)}
                >
                  <div style={{ width: "100%", height: "100%", direction: "ltr", display: "flex", alignItems: "center", justifyContent: "center", backgroundColor: "#F8FAFC", borderRadius: 16, overflow: "hidden" }}>
                    <OffthreadVideo
                      src={staticFile(current.introVideo)}
                      muted
                      style={{ width: "100%", height: "100%", objectFit: "contain" }}
                    />
                  </div>
                </Sequence>
              ) : (
                <VisualSceneRenderer
                  visualId={current.visualId!}
                  stationStart={current.start}
                  accent={theme.secondary}
                  dark={theme.dark}
                />
              )}
            </CleanCard>
            {(current.visualMath || current.visualCaption) && (
              <CleanCard
                t={t}
                start={current.start + 1.2}
                fill={theme.lightBg}
                border={theme.primary}
                style={{ flex: 0.75, display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", padding: "18px 28px", textAlign: "center" }}
              >
                {current.visualMath && (
                  <div style={{ fontSize: fitFont(current.visualMath, 52, 30, 18), fontWeight: 900, color: "#0F172A", lineHeight: 1.25 }}>
                    <MathLTR>{current.visualMath}</MathLTR>
                  </div>
                )}
                {current.visualCaption && (
                  <div style={{ fontSize: fitFont(current.visualCaption, 28, 21, 45), fontWeight: 800, color: theme.dark, marginTop: 8, lineHeight: 1.3 }}>
                    {current.visualCaption}
                  </div>
                )}
              </CleanCard>
            )}
          </div>
        )}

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
                {item.label && <div style={{ fontSize: fitFont(item.label, 32, 24, 30), fontWeight: 900, color: theme.dark, marginBottom: 8 }}>{item.label}</div>}
                {item.math && (
                  <div style={{ fontSize: fitFont(item.math, 56, 30, 16), fontWeight: 900, color: "#0F172A", lineHeight: 1.25 }}>
                    <MathLTR>{item.math}</MathLTR>
                  </div>
                )}
                {item.desc && <div style={{ fontSize: fitFont(item.desc, 28, 21, 45), fontWeight: 700, color: "#334155", marginTop: 8, lineHeight: 1.3 }}>{item.desc}</div>}
              </CleanCard>
            ))}
          </div>
        )}

        {/* 2. قالب الخطوات المرتبة */}
        {current.type === "steps" && (
          <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 20 }}>
            {(current.items || []).map((item, idx) =>
              t < item.start ? (
                <div
                  key={idx}
                  style={{
                    flex: 1,
                    display: "flex",
                    alignItems: "center",
                    gap: 22,
                    padding: "20px 28px",
                    borderRadius: 24,
                    backgroundColor: "#F8FAFC",
                    border: "3px dashed #CBD5E1",
                    opacity: 0.72,
                  }}
                >
                  <div
                    style={{
                      minWidth: 74,
                      height: 74,
                      borderRadius: 18,
                      backgroundColor: "#E2E8F0",
                      color: "#64748B",
                      fontSize: 38,
                      fontWeight: 900,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {item.badge || idx + 1}
                  </div>
                  <div style={{ fontSize: 28, fontWeight: 800, color: "#94A3B8" }}>الخطوة التالية...</div>
                </div>
              ) : (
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
                    <div style={{ fontSize: fitFont(item.label, 36, 25, 28), fontWeight: 900, color: "#0F172A" }}>{item.label}</div>
                    {item.desc && <div style={{ fontSize: fitFont(item.desc, 26, 20, 42), fontWeight: 700, color: "#475569", marginTop: 6, lineHeight: 1.28 }}>{item.desc}</div>}
                  </div>
                </CleanCard>
              )
            )}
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
                  <div style={{ fontSize: fitFont(item.wrongMath, 48, 28, 16), fontWeight: 900, color: "#DC2626", lineHeight: 1.25, textAlign: "center" }}>
                    <MathLTR>{item.wrongMath}</MathLTR>
                  </div>
                )}
                {item.correctText && (
                  <div style={{ backgroundColor: "#E0F2FE", border: "3px solid #0284C7", borderRadius: 14, padding: "14px 20px", textAlign: "center", fontSize: fitFont(item.correctText, 29, 21, 42), fontWeight: 900, color: "#0C4A6E", lineHeight: 1.3 }}>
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
              <div style={{ fontSize: fitFont(current.quiz.questionMath, 72, 36, 14), fontWeight: 900, lineHeight: 1.25 }}>
                <MathLTR>{current.quiz.questionMath}</MathLTR>
              </div>
            </CleanCard>
            {t < current.quiz.answerStart ? (
              <div
                style={{
                  flex: 1,
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "center",
                  alignItems: "center",
                  padding: "32px",
                  textAlign: "center",
                  borderRadius: 24,
                  backgroundColor: "#F8FAFC",
                  border: `3px dashed ${theme.border || theme.primary}`,
                }}
              >
                <div style={{ fontSize: 40, fontWeight: 900, color: theme.primary, marginBottom: 12 }}>فكّر في الإجابة...</div>
                <div style={{ fontSize: 28, fontWeight: 800, color: "#64748B" }}>جرّب الحل سريعاً قبل كشف النتيجة</div>
              </div>
            ) : (
              <CleanCard
                t={t}
                start={current.quiz.answerStart}
                fill="#E0F2FE"
                border="#0284C7"
                style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", padding: "32px", textAlign: "center" }}
              >
                <div style={{ fontSize: 40, fontWeight: 900, color: "#0284C7", marginBottom: 12 }}>✓ الإجابة الصحيحة:</div>
                <div style={{ fontSize: fitFont(current.quiz.answerMath, 76, 36, 14), fontWeight: 900, color: "#0C4A6E", lineHeight: 1.25 }}>
                  <MathLTR>{current.quiz.answerMath}</MathLTR>
                </div>
                {current.quiz.noteText && t >= (current.quiz.noteStart || current.quiz.answerStart) && (
                  <div style={{ fontSize: 32, fontWeight: 800, color: "#0369A1", marginTop: 14 }}>{current.quiz.noteText}</div>
                )}
              </CleanCard>
            )}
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
              style={{ flex: 1.55, display: "flex", flexDirection: "column", justifyContent: "center", padding: "38px 34px", textAlign: "center" }}
            >
              <div style={{ fontSize: fitFont(current.takeaway.heroTitle, 44, 30, 32), fontWeight: 900, color: theme.dark, lineHeight: 1.4 }}>{current.takeaway.heroTitle}</div>
              {current.takeaway.heroSub && (
                <div style={{ fontSize: 34, fontWeight: 800, color: "#475569", marginTop: 16 }}>{current.takeaway.heroSub}</div>
              )}
            </CleanCard>
            <div style={{ flex: 0.52, display: "flex", gap: 16 }}>
              {current.takeaway.pillars.map((p, idx) => (
                <CleanCard
                  key={idx}
                  t={t}
                  start={p.start}
                  fill={theme.lightBg}
                  border={theme.primary}
                  style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center", fontSize: 30, fontWeight: 900, color: theme.dark, padding: "14px 12px", whiteSpace: "nowrap" }}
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
          boxShadow: "inset 0 8px 18px rgba(2, 132, 199, 0.06)",
          padding: "16px 36px 20px",
          zIndex: 20,
          display: "flex",
          flexDirection: "column",
        }}
      >
        <div style={{ fontSize: 34, fontWeight: 900, color: theme.dark, marginBottom: 12 }}>
          ملخص الطالب الذهني
        </div>
        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            justifyContent: activeSummary.length <= 4 ? "space-evenly" : "space-between",
            gap: activeSummary.length <= 3 ? 12 : activeSummary.length <= 6 ? 8 : 4,
          }}
        >
          {activeSummary.length === 0 ? (
            <div style={{ fontSize: 30, fontWeight: 700, color: "#64748B", opacity: 0.85 }}>
              ستتجمع هنا أهم نقاط الدرس تلقائياً أثناء الشرح...
            </div>
          ) : (
            activeSummary.map((pt, idx) => {
              const count = activeSummary.length;
              const fontSizes = [44, 40, 36, 33, 31, 29, 26, 24, 22];
              const dynamicFont = fontSizes[Math.min(count - 1, fontSizes.length - 1)] || 22;
              const isLatest = idx === count - 1;
              return (
                <div
                  key={pt.t}
                  style={{
                    fontSize: dynamicFont,
                    lineHeight: 1.22,
                    fontWeight: isLatest ? 900 : 700,
                    color: isLatest ? "#0F172A" : "#334155",
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    backgroundColor: isLatest ? theme.lightBg : "transparent",
                    borderRight: isLatest ? `6px solid ${theme.primary}` : "6px solid transparent",
                    borderRadius: 12,
                    padding: isLatest ? "6px 14px" : "2px 14px",
                  }}
                >
                  <span style={{ color: isLatest ? theme.primary : "#64748B", flexShrink: 0 }}>●</span>
                  <span>{pt.text}</span>
                </div>
              );
            })
          )}
        </div>
      </div>
    </AbsoluteFill>
  );
};