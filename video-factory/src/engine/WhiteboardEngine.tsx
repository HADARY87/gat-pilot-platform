import { resolveThemePalette } from "./themePalette";
import React from "react";
import {
  AbsoluteFill,
  Audio,
  OffthreadVideo,
  Sequence,
  interpolate,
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
  visualCaptionStart?: number;
  visualMath?: string;
  visualMathStart?: number;
  items?: {
    start: number;
    labelStart?: number;
    mathStart?: number;
    descStart?: number;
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
    questionTitleFull?: string;
    questionTitleFullStart?: number;
    questionMath: string;
    questionMathStart?: number;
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
  theme: "green" | "blue" | "purple" | "amber" | "sky";
  themeKey?: string;
  durationInSeconds: number;
  audioFile: string;
  stations: StationData[];
  summary: { t: number; text: string }[];
  narration?: {
    start: number;
    end: number;
    words: { w: string; start: number; end: number; key?: boolean }[];
  }[];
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
    gradient: "linear-gradient(135deg, #14532D 0%, #15803D 100%)",
    barGradient: "linear-gradient(270deg, #15803D 0%, #4ADE80 100%)",
  },
  sky: {
    primary: "#0284C7",
    secondary: "#0EA5E9",
    dark: "#0369A1",
    lightBg: "#F0F9FF",
    summaryBg: "#EAF6FD",
    borderSoft: "#BAE6FD",
    progressBg: "#E0F2FE",
    gradient: "linear-gradient(135deg, #0369A1 0%, #0284C7 100%)",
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
  <span dir="ltr" style={{ direction: "ltr", unicodeBidi: "isolate", display: "inline-block", maxWidth: "100%", overflowWrap: "anywhere", ...style }}>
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
  noScale?: boolean;
  instant?: boolean;
}> = ({ children, t, start, fill = "#FFFFFF", border = "#0C4A6E", style, noScale, instant }) => {
  const isVisible = t >= start; // قاعدة دائمة: لا بطاقة قبل ثانية نطقها
  if (!isVisible) return null;
  // ظهور هادئ ناعم بلا قفز ولا وميض: تلاش قصير وانزلاق خفيف فقط
  const fadeP = instant ? 1 : interpolate(t, [start, start + 0.4], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const opacity = fadeP;

  return (
    <div
      style={{
        backgroundColor: fill,
        border: `3.5px solid ${border}`,
        borderRadius: 22, boxSizing: "border-box", overflow: "hidden", maxWidth: "100%", minHeight: 0, wordBreak: "break-word",
        boxShadow: "0 8px 20px rgba(15,23,42,0.07)",
        transform: noScale || instant ? "none" : `translateY(${(1 - fadeP) * 8}px)`,
        opacity,
        ...style,
      }}
    >
      {children}
    </div>
  );
};


// الكتابة الحية: كلام المدرس يكتب كلمة كلمة مع صوته، والجوهرية تبرز بلون الهوية لحظة نطقها
export const LiveNarration: React.FC<{
  narration?: LessonProps["narration"];
  t: number;
  primary: string;
  dark: string;
  lightBg: string;
  borderSoft: string;
}> = ({ narration, t, primary, dark, lightBg, borderSoft }) => {
  const tt = t + 0.35;
  // الحاوية ظاهرة دائما بارتفاع ثابت حتى في الصمت والفواصل، فلا يتحرك المشهد إطلاقا
  const seg = narration?.length
    ? narration.find((n) => tt >= n.start && tt < n.end) ||
      [...narration].reverse().find((n) => tt >= n.end) ||
      narration[0]
    : undefined;
  const segActive = !!seg && tt >= seg.start && tt < seg.end;
  const fontSize = 32; // خط ثابت الحجم متناسب مع المشهد، لا يكبر ولا يصغر لضغط الأسطر
  // قاعدة دائمة: أقصى المعروض سطران فقط، أحدث سطرين من الجملة الجارية
  const MAX_NARRATION_LINES = 2;
  const words = seg?.words || [];
  const estWidth = (w: string, key?: boolean) =>
    [...w].reduce((acc, ch) => acc + (/[\u064B-\u0652]/.test(ch) ? 0 : ch === " " ? 9 : /[0-9A-Za-z]/.test(ch) ? 19 : 16.5), 0) + (key ? 24 : 8);
  const lines: number[][] = [];
  let lineW = 0;
  words.forEach((wd, i) => {
    const w = estWidth(wd.w, wd.key) + 10;
    if (lines.length === 0 || (lineW + w > 920 && lines[lines.length - 1].length > 0)) { lines.push([]); lineW = 0; }
    lines[lines.length - 1].push(i); lineW += w;
  });
  let currentLine = 0;
  lines.forEach((ln, li) => { if (ln.some((i) => tt >= words[i].start)) currentLine = li; });
  const visibleWordIdx = new Set(lines.slice(Math.max(0, currentLine - (MAX_NARRATION_LINES - 1)), currentLine + 1).flat());
  return (
    <div
      style={{
        background: `linear-gradient(180deg, #FFFFFF 0%, ${lightBg} 100%)`,
        border: `3px solid ${borderSoft}`,
        borderRadius: 20,
        boxShadow: "0 10px 24px rgba(15,23,42,0.08)",
        padding: "14px 30px 12px",
        height: 184,
        flexShrink: 0,
        overflow: "hidden",
        boxSizing: "border-box",
        display: "flex",
        flexDirection: "column",
        justifyContent: "flex-start",
        position: "relative",
      }}
    >
      <div dir="rtl" style={{ direction: "rtl", unicodeBidi: "isolate", fontSize, fontWeight: 800, lineHeight: 1.55, textAlign: "center", color: "#1E293B", height: 104, flexShrink: 0, overflow: "hidden", display: "flex", flexDirection: "row", flexWrap: "wrap", alignContent: "center", justifyContent: "center", columnGap: 10, rowGap: 4 }}>
        {words.map((wd, i) => {
          if (!visibleWordIdx.has(i)) return null;
          const spoken = tt >= wd.start;
          const current = tt >= wd.start && tt < wd.end;
          const pop = 1; // لا تكبير للكلمة حتى لا يتغير حجم الشرح
          return (
            <span
              key={i}
              style={{
                display: "inline-block",
                unicodeBidi: "isolate",
                opacity: spoken ? 1 : 0,
                transform: `translateY(${spoken ? 0 : 10}px) scale(${pop})`,
                color: current ? "#FFFFFF" : wd.key && spoken ? primary : "#1E293B",
                backgroundColor: current ? primary : wd.key && spoken ? lightBg : "transparent",
                borderRadius: 10,
                padding: current || (wd.key && spoken) ? "0 10px" : "0 2px",
                boxShadow: current ? `0 6px 16px ${primary}55` : "none",
                fontWeight: wd.key || current ? 900 : 800,
              }}
            >
              {wd.w}
            </span>
          );
        })}
      </div>
      <div style={{ position: "absolute", left: 30, right: 30, bottom: 12, height: 6, borderRadius: 999, backgroundColor: borderSoft, overflow: "hidden", direction: "rtl" }}>
        <div
          style={{
            height: "100%",
            width: `${segActive && seg ? Math.max(0, Math.min(100, ((tt - seg.start) / Math.max(0.1, seg.end - seg.start)) * 100)) : 0}%`,
            background: `linear-gradient(270deg, ${primary} 0%, ${dark} 100%)`,
            borderRadius: 999,
          }}
        />
      </div>
    </div>
  );
};

// المعادلة تبنى رمزا رمزا مع النطق، لا تظهر دفعة واحدة
export const MathBuild: React.FC<{ math: string; t: number; start: number; step?: number }> = ({ math, t, start, step = 0.18 }) => {
  const tokens = math.split(/(\s+)/).filter((x) => x.length > 0);
  let idx = -1;
  return (
    <MathLTR>
      {tokens.map((tok, i) => {
        if (/^\s+$/.test(tok)) return <span key={i}>{" "}</span>;
        idx += 1;
        const at = start + idx * step;
        const p = Math.max(0, Math.min(1, (t - at) / 0.12)); // لا رمز قبل نطقه
        return (
          <span
            key={i}
            style={{
              display: "inline-block",
              opacity: p,
              transform: `translateY(${(1 - p) * 16}px) scale(${0.8 + 0.2 * p})`,
            }}
          >
            {tok}
          </span>
        );
      })}
    </MathLTR>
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

  // انتقال هادئ ناعم بين المحطات: تداخل تلاش بين السابق والحالي، بلا وميض أبيض ولا قفز
  const TRANSITION_SECONDS = 0.7;
  const rawP = stationIdx === 0 ? 1 : Math.max(0, Math.min(1, dt / TRANSITION_SECONDS));
  const transitionP = rawP * rawP * (3 - 2 * rawP);
  const prevStation = stationIdx > 0 && dt < TRANSITION_SECONDS ? props.stations[stationIdx - 1] : null;
  const titleOpacity = stationIdx === 0 ? 1 : interpolate(dt, [0, 0.5], [0.35, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const progress = interpolate(frame, [0, durationInFrames], [0, 100], { extrapolateRight: "clamp" });
  const activeSummary = Array.isArray(props.summary) ? props.summary.filter((p) => t >= p.t).filter((p, i, arr) => arr.findIndex((q) => q.text === p.text) === i) : []; // لا نقطة مكررة أبدا

  const scenePanelFor = (st: StationData, idx: number) => st.visualId ? (
    <CleanCard t={t} start={st.start} fill="#F0F9FF" border={theme.primary} noScale instant
      style={{ height: 676, flexShrink: 0, width: "100%", padding: 10, display: "flex", alignItems: "stretch", justifyContent: "center", minHeight: 0 }}>
      <VisualSceneRenderer visualId={st.visualId} stationStart={st.start} accent={theme.secondary} dark={theme.dark} t={t} stationIndex={idx} />
    </CleanCard>
  ) : null;

  const renderStationContent = (st: StationData, idx: number) => {
    const visibleItems = (st.items || []).filter((item) => t >= item.start);
    return (
      <>
{/* مثال محلول: مشهد حي ممتلئ + خطوات تظهر مع نطقها فقط */}
{st.type === "worked_example" && (
  <div style={{ height: "100%", display: "flex", flexDirection: "column", gap: 16, minHeight: 0 }}>
    {scenePanelFor(st, idx)}
    {(st.workedSteps || []).filter((st) => t >= st.start).map((st, idx, arr) => {
      const isHl = st.highlight || idx === arr.length - 1;
      return (
        <CleanCard key={idx} t={t} start={st.start} fill={isHl ? theme.lightBg : "#FFFFFF"} border={isHl ? theme.primary : theme.borderSoft}
          style={{ padding: "16px 24px", display: "flex", flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 16 }}>
          <div style={{ fontSize: 30, fontWeight: 900, color: theme.dark, lineHeight: 1.3 }}>{st.label}</div>
          {st.math && (
            <div style={{ fontSize: 34, fontWeight: 900, color: "#0F172A", backgroundColor: "#FFFFFF", border: `2px solid ${theme.primary}`, borderRadius: 12, padding: "6px 16px" }}>
              <MathBuild math={st.math} t={t} start={st.start} />
            </div>
          )}
        </CleanCard>
      );
    })}
  </div>
)}
{/* مشهد حي: المشهد البرمجي أولا، والمعادلة والتعليق بثانية نطقهما */}
{st.type === "visual" && (
  <div style={{ height: "100%", display: "flex", flexDirection: "column", gap: 18, minHeight: 0 }}>
    {scenePanelFor(st, idx)}
    {st.visualMath && t >= (st.visualMathStart ?? st.start) && (
      <CleanCard t={t} start={st.visualMathStart ?? st.start} fill={theme.lightBg} border={theme.primary}
        style={{ padding: "20px 28px", textAlign: "center" }}>
        <div style={{ fontSize: fitFont(st.visualMath, 56, 32, 18), fontWeight: 900, color: "#0F172A", lineHeight: 1.25 }}>
          <MathBuild math={st.visualMath} t={t} start={st.visualMathStart ?? st.start} step={0.4} />
        </div>
        {st.visualCaption && t >= (st.visualCaptionStart ?? st.start) && (
          <div style={{ fontSize: fitFont(st.visualCaption, 30, 22, 45), fontWeight: 800, color: theme.dark, marginTop: 8, lineHeight: 1.3 }}>
            {st.visualCaption}
          </div>
        )}
      </CleanCard>
    )}
  </div>
)}

{/* 1. قالب البطاقات */}
{st.type === "cards" && (
  <div style={{ height: "100%", display: "flex", flexDirection: "column", gap: 18, minHeight: 0 }}>
    {scenePanelFor(st, idx)}
    {visibleItems.map((item, idx) => (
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
        {item.label && t >= (item.labelStart ?? item.start) && <div style={{ fontSize: fitFont(item.label, 32, 24, 30), fontWeight: 900, color: theme.dark, marginBottom: 8 }}>{item.label}</div>}
        {item.math && t >= (item.mathStart ?? item.start) && (
          <div style={{ fontSize: fitFont(item.math, 56, 30, 16), fontWeight: 900, color: "#0F172A", lineHeight: 1.25 }}>
            <MathBuild math={item.math} t={t} start={item.mathStart ?? item.start} />
          </div>
        )}
        {item.desc && t >= (item.descStart ?? item.start) && <div style={{ fontSize: fitFont(item.desc, 28, 21, 45), fontWeight: 700, color: "#334155", marginTop: 8, lineHeight: 1.3 }}>{item.desc}</div>}
      </CleanCard>
    ))}
  </div>
)}

{/* خطوات: مشهد حي + خطوة تظهر عند نطقها، بلا عناصر نائبة */}
{st.type === "steps" && (
  <div style={{ height: "100%", display: "flex", flexDirection: "column", gap: 16, minHeight: 0 }}>
    {scenePanelFor(st, idx)}
    {visibleItems.map((item, idx) => (
      <CleanCard key={idx} t={t} start={item.start} fill="#F8FAFC" border={item.accent || theme.primary}
        style={{ display: "flex", alignItems: "center", gap: 22, padding: "18px 26px" }}>
        <div style={{ minWidth: 72, height: 72, borderRadius: 18, backgroundColor: item.accent || theme.primary, color: "#FFFFFF", fontSize: 38, fontWeight: 900, display: "flex", alignItems: "center", justifyContent: "center" }}>
          {item.badge || idx + 1}
        </div>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: fitFont(item.label, 36, 25, 28), fontWeight: 900, color: "#0F172A" }}>{item.label}</div>
          {item.desc && <div style={{ fontSize: fitFont(item.desc, 27, 20, 42), fontWeight: 700, color: "#475569", marginTop: 6, lineHeight: 1.28 }}>{item.desc}</div>}
        </div>
      </CleanCard>
    ))}
  </div>
)}

{/* 3. قالب الفخاخ والتنبيهات */}
{st.type === "traps" && (
  <div style={{ height: "100%", display: "flex", flexDirection: "column", gap: 18, minHeight: 0 }}>
    {scenePanelFor(st, idx)}
    {visibleItems.map((item, idx) => (
      <CleanCard
        key={idx}
        t={t}
        start={item.start}
        fill={idx === 0 ? "#FEF2F2" : "#FFF7ED"}
        border={idx === 0 ? "#DC2626" : "#EA580C"}
        style={{ display: "flex", flexDirection: "column", gap: 12, padding: "22px 30px" }}
      >
                {t >= (item.labelStart ?? item.start) && (
        <div style={{ fontSize: 36, fontWeight: 900, color: idx === 0 ? "#B91C1C" : "#C2410C" }}>
          ⚠️ {item.label}
        </div>
        )}
        {item.wrongMath && t >= (item.mathStart ?? item.start + 1.2) && (
          <div style={{ fontSize: fitFont(item.wrongMath, 48, 28, 16), fontWeight: 900, color: "#DC2626", lineHeight: 1.25, textAlign: "center" }}>
            <MathBuild math={item.wrongMath} t={t} start={item.mathStart ?? item.start + 1.2} />
          </div>
        )}
        {item.correctText && t >= (item.descStart ?? item.start + 2.4) && (
          <div style={{ backgroundColor: "#E0F2FE", border: "3px solid #0284C7", borderRadius: 14, padding: "14px 20px", textAlign: "center", fontSize: fitFont(item.correctText, 29, 21, 42), fontWeight: 900, color: "#0C4A6E", lineHeight: 1.3 }}>
            ✓ {item.correctText}
          </div>
        )}
      </CleanCard>
    ))}
  </div>
)}

{/* اختبر نفسك: مشهد حي، والسؤال ثم الإجابة بثانية نطقهما */}
{st.type === "quiz" && st.quiz && (
  <div style={{ height: "100%", display: "flex", flexDirection: "column", gap: 18, minHeight: 0 }}>
    {scenePanelFor(st, idx)}
    <CleanCard t={t} start={st.quiz.questionStart} fill="#FFFBEB" border="#D97706"
      style={{ padding: "24px 30px", textAlign: "center" }}>
      <div style={{ fontSize: 36, fontWeight: 900, color: "#92400E", marginBottom: 12 }}>{st.quiz.questionTitleFull && t >= (st.quiz.questionTitleFullStart ?? Infinity) ? st.quiz.questionTitleFull : st.quiz.questionTitle}</div>
      {t >= (st.quiz.questionMathStart ?? st.quiz.questionStart) && (
        <div style={{ fontSize: fitFont(st.quiz.questionMath, 60, 34, 14), fontWeight: 900, lineHeight: 1.25 }}>
          <MathBuild math={st.quiz.questionMath} t={t} start={st.quiz.questionMathStart ?? st.quiz.questionStart} />
        </div>
      )}
    </CleanCard>
    {t >= st.quiz.answerStart && (
      <CleanCard t={t} start={st.quiz.answerStart} fill={theme.lightBg} border={theme.primary}
        style={{ padding: "22px 30px", textAlign: "center" }}>
        <div style={{ fontSize: fitFont(st.quiz.answerMath, 62, 34, 14), fontWeight: 900, color: theme.dark, lineHeight: 1.25 }}>
          <MathLTR>{st.quiz.answerMath}</MathLTR>
        </div>
        {st.quiz.noteText && t >= (st.quiz.noteStart || st.quiz.answerStart) && (
          <div style={{ fontSize: 30, fontWeight: 800, color: theme.dark, marginTop: 10 }}>{st.quiz.noteText}</div>
        )}
      </CleanCard>
    )}
  </div>
)}

{/* 5. قالب الخلاصة الذهبية */}
{st.type === "takeaway" && st.takeaway && (
  <div style={{ height: "100%", display: "flex", flexDirection: "column", gap: 18, minHeight: 0 }}>
    {scenePanelFor(st, idx)}
    <CleanCard
      t={t}
      start={st.takeaway.heroStart}
      fill={theme.lightBg}
      border={theme.primary}
      style={{ display: "flex", flexDirection: "column", justifyContent: "center", padding: "26px 32px", textAlign: "center" }}
    >
      <div style={{ fontSize: fitFont(st.takeaway.heroTitle, 44, 30, 32), fontWeight: 900, color: theme.dark, lineHeight: 1.4 }}>{st.takeaway.heroTitle}</div>
      {st.takeaway.heroSub && (
        <div style={{ fontSize: 34, fontWeight: 800, color: "#475569", marginTop: 16 }}>{st.takeaway.heroSub}</div>
      )}
    </CleanCard>
    <div style={{ display: "flex", gap: 16 }}>
      {st.takeaway.pillars.filter((p) => t >= p.start).map((p, idx) => (
        <CleanCard
          key={idx}
          t={t}
          start={p.start}
          fill={theme.lightBg}
          border={theme.primary}
          style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center", fontSize: 30, fontWeight: 900, color: theme.dark, padding: "14px 12px" }}
        >
          {p.text}
        </CleanCard>
      ))}
    </div>
  </div>
)}
      </>
    );
  };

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
          bottom: 326,
          left: 36,
          right: 36,
          display: "flex",
          flexDirection: "column",
          justifyContent: "flex-start",
          gap: 18,
        }}
      >
        <div style={{ opacity: titleOpacity, textAlign: "center", height: 92, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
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

        <LiveNarration narration={props.narration} t={t} primary={theme.primary} dark={theme.dark} lightBg={theme.lightBg} borderSoft={theme.borderSoft} />

        {/* محتوى المحطة بتداخل تلاش هادئ مع السابق، والحاوية ثابتة فلا قفز في الواجهة */}
        <div style={{ position: "relative", flex: 1, minHeight: 0 }}>
          {prevStation && (
            <div style={{ position: "absolute", inset: 0, opacity: 1 - transitionP }}>{renderStationContent(prevStation, stationIdx - 1)}</div>
          )}
          <div style={{ position: "absolute", inset: 0, opacity: prevStation ? transitionP : 1 }}>{renderStationContent(current, stationIdx)}</div>
        </div>
      </div>

      {/* ملخص الطالب الذهني بسقف ارتفاع ثابت 311px بعد تصغيره 25% لصالح المشهد */}
      <div
        style={{
          position: "absolute",
          bottom: 0,
          left: 0,
          right: 0,
          height: 311,
          overflow: "hidden",
          backgroundColor: theme.summaryBg,
          borderTop: `5px solid ${theme.primary}`,
          boxShadow: "inset 0 8px 18px rgba(2, 132, 199, 0.06)",
          padding: "12px 56px 14px", boxSizing: "border-box",
          zIndex: 20,
          display: "flex",
          flexDirection: "column",
        }}
      >
        <div style={{ fontSize: 26, fontWeight: 900, color: theme.dark, marginBottom: 8 }}>
          ملخص الطالب الذهني
        </div>
        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            justifyContent: activeSummary.length <= 4 ? "space-evenly" : "space-between",
            gap: activeSummary.length <= 3 ? 9 : activeSummary.length <= 6 ? 6 : 3,
          }}
        >
          {activeSummary.length === 0 ? null : (
            activeSummary.map((pt, idx) => {
              const count = activeSummary.length;
              const fontSizes = [32, 30, 29, 27, 26, 24];
              const dynamicFont = fontSizes[Math.min(count - 1, fontSizes.length - 1)] || 22;
              const isLatest = idx === count - 1;
              return (
                <div
                  key={pt.text}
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
                    padding: isLatest ? "4px 24px" : "1px 24px", marginInline: 10, boxSizing: "border-box", maxWidth: "100%", overflow: "hidden",
                  }}
                >
                  <span style={{ color: isLatest ? theme.primary : "#64748B", flexShrink: 0, fontSize: "0.55em", lineHeight: 1, minWidth: 18, textAlign: "center" }}>●</span>
                  <span style={{ unicodeBidi: "isolate", minWidth: 0 }}>{pt.text}</span>
                </div>
              );
            })
          )}
        </div>
      </div>
    </AbsoluteFill>
  );
};