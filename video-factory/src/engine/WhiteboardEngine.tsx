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


// شرح المدرس: شريط كتابي متحرك بسطر واحد في حدود نطاق ما يقوله، يتحرك مع كلامه داخل جملته
export const LiveNarration: React.FC<{
  narration?: LessonProps["narration"];
  t: number;
  primary: string;
  dark: string;
  lightBg: string;
  borderSoft: string;
}> = ({ narration, t, primary, dark, lightBg, borderSoft }) => {
  const tt = t;
  // الحاوية ظاهرة دائما بارتفاع ثابت حتى في الصمت والفواصل، فلا يتحرك المشهد إطلاقا
  const seg = narration?.length
    ? narration.find((n) => tt >= n.start && tt < n.end) ||
      [...narration].reverse().find((n) => tt >= n.end) ||
      narration[0]
    : undefined;
  const fontSize = 34; // خط ثابت الحجم، سطر واحد فقط
  const words = seg?.words || [];
  const estWidth = (w: string, key?: boolean) =>
    [...w].reduce((acc, ch) => acc + (/[\u064B-\u0652]/.test(ch) ? 0 : ch === " " ? 9 : /[0-9A-Za-z]/.test(ch) ? 20 : 17.5), 0) + (key ? 26 : 8);
  const widths = words.map((wd) => estWidth(wd.w, wd.key) + 10);
  const totalW = widths.reduce((a, b) => a + b, 0);
  // موضع مركز كل كلمة مقاسا من الحافة اليمنى (اتجاه عربي)
  const centers: number[] = [];
  let acc = 0;
  widths.forEach((w) => { centers.push(acc + w / 2); acc += w; });
  // الكلمة الجارية وموضع الشريط متحركا بسلاسة بين مراكز الكلمات مع النطق
  let activeIdx = 0;
  words.forEach((wd, i) => { if (tt >= wd.start) activeIdx = i; });
  let focus = centers[activeIdx] ?? 0;
  const cur = words[activeIdx], nxt = words[activeIdx + 1];
  if (cur && nxt && tt > cur.start) {
    const f = Math.max(0, Math.min(1, (tt - cur.start) / Math.max(0.05, nxt.start - cur.start)));
    focus = centers[activeIdx] + (centers[activeIdx + 1] - centers[activeIdx]) * f;
  }
  const VIEW_W = 948;
  // الجملة القصيرة تتوسط ثابتة، والطويلة ينزلق شريطها بحيث تبقى الكلمة الجارية في المنتصف
  // الشريط مثبت من اليمين: إزاحة موجبة يمينا تكشف كلمات لاحقة، بمقدار تجاوز الكلمة الجارية للمنتصف
  const stripX = totalW <= VIEW_W ? (totalW - VIEW_W) / 2 : Math.min(Math.max(focus - VIEW_W / 2, 0), totalW - VIEW_W);
  return (
    <div
      style={{
        background: `linear-gradient(180deg, #FFFFFF 0%, ${lightBg} 100%)`,
        border: `3px solid ${borderSoft}`,
        borderRadius: 20,
        boxShadow: "0 10px 24px rgba(15,23,42,0.08)",
        padding: "10px 30px",
        height: 96,
        flexShrink: 0,
        overflow: "hidden",
        boxSizing: "border-box",
        position: "relative",
      }}
    >
      <div dir="rtl" style={{ direction: "rtl", unicodeBidi: "isolate", fontSize, fontWeight: 800, lineHeight: 1.5, color: "#1E293B", height: 70, overflow: "hidden", position: "relative" }}>
        <div style={{ position: "absolute", top: 8, right: 0, width: "max-content", display: "flex", flexDirection: "row", flexWrap: "nowrap", alignItems: "center", columnGap: 10, transform: `translateX(${stripX}px)` }}>
          {words.map((wd, i) => (
            <span
              key={i}
              style={{
                display: "inline-block",
                unicodeBidi: "isolate",
                whiteSpace: "nowrap",
                opacity: i === activeIdx ? 1 : 0.72,
                color: i === activeIdx ? "#FFFFFF" : wd.key ? primary : "#1E293B",
                backgroundColor: i === activeIdx ? primary : wd.key ? lightBg : "transparent",
                borderRadius: 10,
                padding: wd.key || i === activeIdx ? "0 10px" : "0 2px",
                fontWeight: wd.key || i === activeIdx ? 900 : 800,
              }}
            >
              {wd.w}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
};

// المعادلة تظهر كاملة دفعة واحدة عند ثانية نطقها، لا جزئية أبدا
export const MathBuild: React.FC<{ math: string; t: number; start: number; step?: number }> = ({ math, t, start }) => {
  if (t < start) return null;
  return <MathLTR>{math}</MathLTR>;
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

  // تخطيط ثابت بمواضع مطلقة: المشهد محجوز الحجم والموضع، والبطاقات في منطقة محجوزة أسفله لا تضغطه أبدا
  const SCENE_H = 620;
  const CARDS_TOP = 636;
  const CARDS_H = 520;
  const scenePanelFor = (st: StationData, idx: number) => (
    <div style={{ position: "absolute", top: 0, left: 0, width: 1008, height: SCENE_H, borderRadius: 22, overflow: "hidden", border: `3.5px solid ${theme.primary}`, boxSizing: "border-box", background: "linear-gradient(180deg, #F8FAFC 0%, #EFF6FF 100%)", boxShadow: "0 10px 26px rgba(2,132,199,0.14)" }}>
      {st.visualId && <VisualSceneRenderer visualId={st.visualId} stationStart={st.start} accent={theme.secondary} dark={theme.dark} t={t} stationIndex={idx} />}
    </div>
  );
  const cardsArea = (children: React.ReactNode) => (
    <div style={{ position: "absolute", top: CARDS_TOP, left: 0, width: 1008, height: CARDS_H, borderRadius: 22, overflow: "hidden", background: "linear-gradient(180deg, #FFFFFF 0%, #F0F9FF 100%)", border: `3px solid ${theme.borderSoft}`, boxSizing: "border-box" }}>
      {/* زخرفة خلفية دائمة فلا فراغ أبيض في المحطات الأولى قبل ظهور البطاقات */}
      <div style={{ position: "absolute", inset: 0, backgroundImage: `radial-gradient(${theme.borderSoft} 3px, transparent 3.5px)`, backgroundSize: "44px 44px", opacity: 0.5 }} />
      <div style={{ position: "absolute", top: "50%", left: "50%", width: 340, height: 340, marginTop: -170, marginLeft: -170, borderRadius: "50%", border: `10px solid ${theme.lightBg}`, opacity: 0.9 }} />
      <div style={{ position: "absolute", top: "50%", left: "50%", width: 210, height: 210, marginTop: -105, marginLeft: -105, borderRadius: "50%", border: `6px dashed ${theme.borderSoft}`, opacity: 0.8 }} />
      {children}
    </div>
  );
  const slot = (i: number, n: number): React.CSSProperties => ({ position: "absolute", left: 18, right: 18, top: 14 + i * ((CARDS_H - 28) / Math.max(1, n)), height: (CARDS_H - 28) / Math.max(1, n) - 12, boxSizing: "border-box" });

  const renderStationContent = (st: StationData, idx: number) => {
    const visibleItems = (st.items || []).filter((item) => t >= item.start);
    return (
      <>
{/* مثال محلول: مشهد حي ممتلئ + خطوات تظهر مع نطقها فقط */}
{st.type === "worked_example" && (
  <div style={{ position: "relative", width: 1008, height: 1156 }}>
    {scenePanelFor(st, idx)}
    {cardsArea((st.workedSteps || []).map((st, idx, arr) => {
      const isHl = st.highlight || idx === arr.length - 1;
      return (
        <CleanCard key={idx} t={t} start={st.start} fill={isHl ? theme.lightBg : "#FFFFFF"} border={isHl ? theme.primary : theme.borderSoft}
          style={{ ...slot(idx, arr.length), padding: "16px 24px", display: "flex", flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 16 }}>
          <div style={{ fontSize: 30, fontWeight: 900, color: theme.dark, lineHeight: 1.3 }}>{st.label}</div>
          {st.math && t >= (st.mathStart ?? st.start) && (
            <div style={{ fontSize: 34, fontWeight: 900, color: "#0F172A", backgroundColor: "#FFFFFF", border: `2px solid ${theme.primary}`, borderRadius: 12, padding: "6px 16px" }}>
              <MathBuild math={st.math} t={t} start={st.mathStart ?? st.start} />
            </div>
          )}
        </CleanCard>
      );
    }))}
  </div>
)}
{/* مشهد حي: المشهد البرمجي أولا، والمعادلة والتعليق بثانية نطقهما */}
{st.type === "visual" && (
  <div style={{ position: "relative", width: 1008, height: 1156 }}>
    {scenePanelFor(st, idx)}
    {cardsArea(st.visualMath ? (
      <CleanCard t={t} start={st.visualMathStart ?? st.start} fill={theme.lightBg} border={theme.primary}
        style={{ ...slot(0, 1), padding: "20px 28px", textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
        <div style={{ fontSize: fitFont(st.visualMath, 56, 32, 18), fontWeight: 900, color: "#0F172A", lineHeight: 1.25 }}>
          <MathBuild math={st.visualMath} t={t} start={st.visualMathStart ?? st.start} step={0.4} />
        </div>
        {st.visualCaption && t >= (st.visualCaptionStart ?? st.start) && (
          <div style={{ fontSize: fitFont(st.visualCaption, 30, 22, 45), fontWeight: 800, color: theme.dark, marginTop: 8, lineHeight: 1.3 }}>
            {st.visualCaption}
          </div>
        )}
      </CleanCard>
    ) : null)}
  </div>
)}

{/* 1. قالب البطاقات */}
{st.type === "cards" && (
  <div style={{ position: "relative", width: 1008, height: 1156 }}>
    {scenePanelFor(st, idx)}
    {cardsArea((st.items || []).map((item, idx) => (
      <CleanCard
        key={idx}
        t={t}
        start={item.start}
        fill={item.fill || (idx === 0 ? theme.lightBg : "#FFFFFF")}
        border={item.border || theme.primary}
        style={{
          ...slot(idx, (st.items || []).length),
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
    )))}
  </div>
)}

{/* خطوات: مشهد حي + خطوة تظهر عند نطقها، بلا عناصر نائبة */}
{st.type === "steps" && (
  <div style={{ position: "relative", width: 1008, height: 1156 }}>
    {scenePanelFor(st, idx)}
    {cardsArea((st.items || []).map((item, idx) => (
      <CleanCard key={idx} t={t} start={item.start} fill="#F8FAFC" border={item.accent || theme.primary}
        style={{ ...slot(idx, (st.items || []).length), display: "flex", alignItems: "center", gap: 22, padding: "18px 26px" }}>
        <div style={{ minWidth: 72, height: 72, borderRadius: 18, backgroundColor: item.accent || theme.primary, color: "#FFFFFF", fontSize: 38, fontWeight: 900, display: "flex", alignItems: "center", justifyContent: "center" }}>
          {item.badge || idx + 1}
        </div>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: fitFont(item.label, 36, 25, 28), fontWeight: 900, color: "#0F172A" }}>{item.label}</div>
          {item.desc && <div style={{ fontSize: fitFont(item.desc, 27, 20, 42), fontWeight: 700, color: "#475569", marginTop: 6, lineHeight: 1.28 }}>{item.desc}</div>}
        </div>
      </CleanCard>
    )))}
  </div>
)}

{/* 3. قالب الفخاخ والتنبيهات */}
{st.type === "traps" && (
  <div style={{ position: "relative", width: 1008, height: 1156 }}>
    {scenePanelFor(st, idx)}
    {cardsArea((st.items || []).map((item, idx) => (
      <CleanCard
        key={idx}
        t={t}
        start={item.start}
        fill={idx === 0 ? "#FEF2F2" : "#FFF7ED"}
        border={idx === 0 ? "#DC2626" : "#EA580C"}
        style={{ ...slot(idx, (st.items || []).length), display: "flex", flexDirection: "column", justifyContent: "center", gap: 12, padding: "22px 30px" }}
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
    )))}
  </div>
)}

{/* اختبر نفسك: مشهد حي، والسؤال ثم الإجابة بثانية نطقهما */}
{st.type === "quiz" && st.quiz && (
  <div style={{ position: "relative", width: 1008, height: 1156 }}>
    {scenePanelFor(st, idx)}
    {cardsArea(<>
    <CleanCard t={t} start={st.quiz.questionStart} fill="#FFFBEB" border="#D97706"
      style={{ ...slot(0, 2), padding: "24px 30px", textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
      <div style={{ fontSize: 36, fontWeight: 900, color: "#92400E", marginBottom: 12 }}>{st.quiz.questionTitleFull && t >= (st.quiz.questionTitleFullStart ?? Infinity) ? st.quiz.questionTitleFull : st.quiz.questionTitle}</div>
      {t >= (st.quiz.questionMathStart ?? st.quiz.questionStart) && (
        <div style={{ fontSize: fitFont(st.quiz.questionMath, 60, 34, 14), fontWeight: 900, lineHeight: 1.25 }}>
          <MathBuild math={st.quiz.questionMath} t={t} start={st.quiz.questionMathStart ?? st.quiz.questionStart} />
        </div>
      )}
    </CleanCard>
    {(
      <CleanCard t={t} start={st.quiz.answerStart} fill={theme.lightBg} border={theme.primary}
        style={{ ...slot(1, 2), padding: "22px 30px", textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
        <div style={{ fontSize: fitFont(st.quiz.answerMath, 62, 34, 14), fontWeight: 900, color: theme.dark, lineHeight: 1.25 }}>
          <MathLTR>{st.quiz.answerMath}</MathLTR>
        </div>
        {st.quiz.noteText && t >= (st.quiz.noteStart || st.quiz.answerStart) && (
          <div style={{ fontSize: 30, fontWeight: 800, color: theme.dark, marginTop: 10 }}>{st.quiz.noteText}</div>
        )}
      </CleanCard>
    )}
    </>)}
  </div>
)}

{/* 5. قالب الخلاصة الذهبية */}
{st.type === "takeaway" && st.takeaway && (
  <div style={{ position: "relative", width: 1008, height: 1156 }}>
    {scenePanelFor(st, idx)}
    {cardsArea(<>
    <CleanCard
      t={t}
      start={st.takeaway.heroStart}
      fill={theme.lightBg}
      border={theme.primary}
      style={{ ...slot(0, 2), display: "flex", flexDirection: "column", justifyContent: "center", padding: "26px 32px", textAlign: "center" }}
    >
      <div style={{ fontSize: fitFont(st.takeaway.heroTitle, 44, 30, 32), fontWeight: 900, color: theme.dark, lineHeight: 1.4 }}>{st.takeaway.heroTitle}</div>
      {st.takeaway.heroSub && (
        <div style={{ fontSize: 34, fontWeight: 800, color: "#475569", marginTop: 16 }}>{st.takeaway.heroSub}</div>
      )}
    </CleanCard>
    <div style={{ ...slot(1, 2), display: "flex", gap: 16 }}>
      {st.takeaway.pillars.map((p, idx) => (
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
    </>)}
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
          top: 140,
          height: 1395,
          left: 36,
          width: 1008,
        }}
      >
        <div style={{ position: "absolute", top: 0, left: 0, width: 1008, height: 84, opacity: titleOpacity, textAlign: "center", display: "flex", alignItems: "center", justifyContent: "center" }}>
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

        <div style={{ position: "absolute", top: 92, left: 0, width: 1008, height: 96 }}><LiveNarration narration={props.narration} t={t} primary={theme.primary} dark={theme.dark} lightBg={theme.lightBg} borderSoft={theme.borderSoft} /></div>

        {/* محتوى المحطة بتداخل تلاش هادئ مع السابق، والحاوية ثابتة فلا قفز في الواجهة */}
        <div style={{ position: "absolute", top: 200, left: 0, width: 1008, height: 1156 }}>
          {prevStation && (
            <div style={{ position: "absolute", inset: 0, opacity: 1 - transitionP }}>{renderStationContent(prevStation, stationIdx - 1)}</div>
          )}
          <div style={{ position: "absolute", inset: 0, opacity: prevStation ? transitionP : 1 }}>{renderStationContent(current, stationIdx)}</div>
        </div>
      </div>

      {/* ملخص الطالب الذهني مكبرا بالمساحة المحررة من حاوية الشرح ذات السطر الواحد */}
      <div
        style={{
          position: "absolute",
          bottom: 0,
          left: 0,
          right: 0,
          height: 385,
          overflow: "hidden",
          backgroundColor: theme.summaryBg,
          borderTop: `5px solid ${theme.primary}`,
          boxShadow: "inset 0 8px 18px rgba(2, 132, 199, 0.06)",
          padding: "16px 64px 18px", boxSizing: "border-box",
          zIndex: 20,
          display: "flex",
          flexDirection: "column",
        }}
      >
        <div style={{ fontSize: 31, fontWeight: 900, color: theme.dark, marginBottom: 12 }}>
          ملخص الطالب الذهني
        </div>
        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            justifyContent: "flex-start",
            gap: 8,
          }}
        >
          {activeSummary.length === 0 ? null : (
            activeSummary.map((pt, idx) => {
              const count = activeSummary.length;
              const fontSizes = [32, 32, 31, 30, 29, 28];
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
                    padding: "4px 24px", marginInline: 28, height: 46, flexShrink: 0, boxSizing: "border-box", maxWidth: "100%", overflow: "hidden",
                  }}
                >
                  <span style={{ color: isLatest ? theme.primary : "#64748B", flexShrink: 0, fontSize: "0.55em", lineHeight: 1, minWidth: 24, textAlign: "center" }}>●</span>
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