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

const STATION_STARTS = [0, 19.6, 45.48, 62.4, 87.78, 113.12, 136.36, 149.0];

// ملخص الطالب الذهني: ملاحظات مفاهيمية بحتة ومكثفة لتتسع داخل السقف الثابت بدون ازدحام
const CONCEPTUAL_SUMMARY = [
  { t: 0.5, text: "المشتقة تقيس سرعة التغير اللحظي وميل المسار عند كل نقطة." },
  { t: 19.8, text: "في قاعدة القوة يُنزل الأس ويُضرب في المعامل ثم يقل الأس بدرجة." },
  { t: 29.3, text: "القيمة الثابتة لا تتغير أبداً، لذلك معدل تغيرها معدوم." },
  { t: 45.5, text: "إشارة المشتقة تكشف اتجاه الحركة: صعود أو هبوط أو ثبات لحظي." },
  { t: 64.2, text: "فحص تغير الإشارة حول النقطة الحرجة يحدد القمة أو القاع." },
  { t: 89.4, text: "الحل المنظم: حدّد النوع ← اشتق ← بسّط ← افحص الإشارة." },
  { t: 113.1, text: "انتبه لقاعدة الضرب، ولا تنسَ اشتقاق ما بداخل القوس المركب." },
  { t: 137.4, text: "عند الاشتقاق ركّز على الحدود المتغيرة وتجاهل الثابت المنفرد." },
  { t: 150.2, text: "المشتقة تعبّر عن اتجاه التغير وليست قيمة الدالة نفسها." },
];

// عزل صارم لاتجاه المعادلات والإحداثيات لمنع الانعكاس داخل النص العربي (RTL)
const MathLTR: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({
  children,
  style,
}) => (
  <span
    style={{
      direction: "ltr",
      unicodeBidi: "isolate",
      display: "inline-block",
      ...style,
    }}
  >
    {children}
  </span>
);

// سيارة واقعية متجهية تميل تلقائياً مع زاوية الطريق الجبلي
const RealisticCar: React.FC<{
  x: number;
  y: number;
  angleDeg: number;
  color?: string;
}> = ({ x, y, angleDeg, color = "#15803D" }) => (
  <g transform={`translate(${x}, ${y}) rotate(${angleDeg}) translate(0, -24)`}>
    <ellipse cx="0" cy="22" rx="44" ry="6" fill="rgba(15,23,42,0.22)" />
    <path
      d="M -46 14 L -46 2 C -46 -4 -40 -8 -32 -9 L -18 -24 C -12 -29 10 -29 18 -23 L 34 -9 C 43 -8 48 -3 48 4 L 48 14 Z"
      fill={color}
      stroke="#111827"
      strokeWidth="3.5"
      strokeLinejoin="round"
    />
    <path
      d="M -14 -21 L -26 -8 L -2 -8 L -2 -21 Z"
      fill="#DCFCE7"
      stroke="#111827"
      strokeWidth="2.5"
      strokeLinejoin="round"
    />
    <path
      d="M 4 -21 L 4 -8 L 28 -8 L 14 -21 Z"
      fill="#F0FDF4"
      stroke="#111827"
      strokeWidth="2.5"
      strokeLinejoin="round"
    />
    <rect x="41" y="-2" width="7" height="8" rx="2" fill="#FDE047" stroke="#111827" strokeWidth="2" />
    <rect x="-46" y="-2" width="6" height="8" rx="2" fill="#EF4444" stroke="#111827" strokeWidth="2" />
    <circle cx="-25" cy="14" r="11" fill="#1F2937" stroke="#111827" strokeWidth="3" />
    <circle cx="-25" cy="14" r="4.5" fill="#CBD5E1" />
    <circle cx="26" cy="14" r="11" fill="#1F2937" stroke="#111827" strokeWidth="3" />
    <circle cx="26" cy="14" r="4.5" fill="#CBD5E1" />
  </g>
);

// بطاقة سبورة نظيفة
const CleanCard: React.FC<{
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
    ? spring({
        frame: Math.round((t - start) * fps),
        fps,
        config: { damping: 16, stiffness: 150 },
      })
    : 0.92;
  const opacity = isVisible
    ? interpolate(t, [start, start + 0.25], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      })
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

// صف خطوة مرتبة يملأ المساحة بوضوح (بدون يد)
const StepRow: React.FC<{
  t: number;
  start: number;
  badge: string;
  accent: string;
  title: string;
  desc: string;
}> = ({ t, start, badge, accent, title, desc }) => {
  const isVisible = t >= start;
  const opacity = isVisible
    ? interpolate(t, [start, start + 0.3], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      })
    : 0;
  const slideX = isVisible
    ? interpolate(t, [start, start + 0.35], [24, 0], {
        easing: Easing.out(Easing.cubic),
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      })
    : 24;

  return (
    <div
      style={{
        flex: 1,
        display: "flex",
        alignItems: "center",
        gap: 22,
        backgroundColor: "#F8FAFC",
        border: `3.5px solid ${accent}`,
        borderRadius: 22,
        padding: "22px 28px",
        opacity,
        visibility: isVisible ? "visible" : "hidden",
        transform: `translateX(${slideX}px)`,
        boxShadow: "0 6px 16px rgba(15,23,42,0.06)",
      }}
    >
      <div
        style={{
          minWidth: 74,
          height: 74,
          borderRadius: 18,
          backgroundColor: accent,
          color: "#FFFFFF",
          fontSize: 38,
          fontWeight: 900,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {badge}
      </div>
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 38, fontWeight: 900, color: "#0F172A" }}>{title}</div>
        <div style={{ fontSize: 28, fontWeight: 700, color: "#475569", marginTop: 6 }}>{desc}</div>
      </div>
    </div>
  );
};

export const DerivativeWhiteboardStudio: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const t = frame / fps;

  let station = 0;
  for (let i = 0; i < STATION_STARTS.length; i++) {
    if (t >= STATION_STARTS[i]) station = i;
  }
  const dt = t - STATION_STARTS[station];

  const sceneOpacity = interpolate(dt, [0, 0.35], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const sceneSlideY = interpolate(dt, [0, 0.35], [14, 0], {
    easing: Easing.out(Easing.cubic),
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const progress = interpolate(frame, [0, durationInFrames], [0, 100], {
    extrapolateRight: "clamp",
  });

  // ===== المحطة 1: سيارة تصعد جبلاً =====
  const s1Draw = interpolate(t, [0.3, 2.4], [1200, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const s1u = interpolate(t, [2.6, 18.4], [0.08, 0.88], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const s1x = 70 + 720 * s1u;
  const s1y = 395 - 275 * Math.pow(s1u, 1.55);
  const s1dy = -275 * 1.55 * Math.pow(s1u, 0.55);
  const s1Ang = (Math.atan2(s1dy, 720) * 180) / Math.PI;
  const s1Spd = Math.min(Math.max(Math.abs(s1dy) / 410, 0.12), 1);
  const s1Needle = interpolate(s1Spd, [0, 1], [-85, 85]);

  const s1RoadPts: string[] = [];
  for (let i = 0; i <= 50; i++) {
    const s = i / 50;
    s1RoadPts.push(
      `${i === 0 ? "M" : "L"} ${(70 + 720 * s).toFixed(1)} ${(395 - 275 * Math.pow(s, 1.55)).toFixed(1)}`
    );
  }
  const s1FillPath = `${s1RoadPts.join(" ")} L 790 430 L 70 430 Z`;

  // ===== المحطة 3: جبل كامل (صعود -> قمة -> هبوط) =====
  const s3Draw = interpolate(t, [45.8, 48.2], [1200, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const s3u = interpolate(t, [48.3, 61.0], [0.08, 0.92], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const s3x = 70 + 720 * s3u;
  const s3y = 375 - 255 * Math.sin(s3u * Math.PI);
  const s3dy = -255 * Math.PI * Math.cos(s3u * Math.PI);
  const s3Ang = (Math.atan2(s3dy, 720) * 180) / Math.PI;
  const s3CarColor = s3dy < -120 ? "#16A34A" : s3dy > 120 ? "#DC2626" : "#D97706";

  const s3RoadPts: string[] = [];
  for (let i = 0; i <= 50; i++) {
    const s = i / 50;
    s3RoadPts.push(
      `${i === 0 ? "M" : "L"} ${(70 + 720 * s).toFixed(1)} ${(375 - 255 * Math.sin(s * Math.PI)).toFixed(1)}`
    );
  }
  const s3FillPath = `${s3RoadPts.join(" ")} L 790 415 L 70 415 Z`;

  // ===== المحطة 4: وادي (نزول إلى القاع ثم صعود) =====
  const s4Draw = interpolate(t, [74.5, 77.8], [1100, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const s4u = interpolate(t, [77.8, 84.5], [0.12, 0.5], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const s4x = 110 + 640 * s4u;
  const s4y = 110 + 220 * (1 - Math.pow(2 * s4u - 1, 2));
  const s4dy = 220 * (-4 * (2 * s4u - 1));
  const s4Ang = (Math.atan2(s4dy, 640) * 180) / Math.PI;

  const s4RoadPts: string[] = [];
  for (let i = 0; i <= 50; i++) {
    const s = i / 50;
    s4RoadPts.push(
      `${i === 0 ? "M" : "L"} ${(110 + 640 * s).toFixed(1)} ${(110 + 220 * (1 - Math.pow(2 * s - 1, 2))).toFixed(1)}`
    );
  }
  const s4FillPath = `${s4RoadPts.join(" ")} L 750 385 L 110 385 Z`;

  const stationTitles = [
    "المشتقة = سرعة السيارة وميل الجبل",
    "قاعدة القوة والثابت والمعامل",
    "إشارة المشتقة: صعود وقمة وهبوط",
    "تطبيق عملي: الوصول إلى قاع الوادي",
    "خطوات الحل المرتبة",
    "احذر من الفخين الشائعين!",
    "اختبر نفسك الآن",
    "الخلاصة الذهبية",
  ];

  const activeSummary = CONCEPTUAL_SUMMARY.filter((p) => t >= p.t);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#FFFFFF",
        fontFamily: "'Segoe UI', 'Tahoma', 'Arial', sans-serif",
        direction: "rtl",
        color: "#111827",
      }}
    >
      <Audio src={staticFile("derivative-pro.mp3")} endAt={durationInFrames} />

      {/* الشريط العلوي بهوية رياضيات التحصيلي الخضراء */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: 132,
          backgroundColor: "#FFFFFF",
          borderBottom: "4px solid #BBF7D0",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "16px 38px 0 38px",
          zIndex: 20,
        }}
      >
        <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 16, backgroundColor: "#DCFCE7" }}>
          <div
            style={{
              position: "absolute",
              top: 0,
              right: 0,
              height: "100%",
              width: `${progress}%`,
              background: "linear-gradient(270deg, #15803D 0%, #22C55E 100%)",
            }}
          />
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <span
            style={{
              background: "linear-gradient(135deg, #14532D 0%, #16A34A 100%)",
              color: "#FFFFFF",
              padding: "8px 24px",
              borderRadius: 16,
              fontSize: 44,
              fontWeight: 900,
              boxShadow: "0 4px 12px rgba(22,163,74,0.28)",
            }}
          >
            منصة الصفوة
          </span>
          <span style={{ fontSize: 32, fontWeight: 800, color: "#14532D" }}>
            التحصيلي • الرياضيات
          </span>
        </div>
        <div
          style={{
            backgroundColor: "#ECFDF5",
            border: "3.5px solid #16A34A",
            color: "#15803D",
            borderRadius: 999,
            padding: "8px 28px",
            fontSize: 36,
            fontWeight: 900,
          }}
        >
          المحطة {station + 1} / 8
        </div>
      </div>

      {/* بورد المعلم الرئيسي (مضبوط بدقة فوق سقف الملخص السفلي) */}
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
        {/* عنوان المحطة */}
        <div style={{ textAlign: "center" }}>
          <div
            style={{
              display: "inline-block",
              backgroundColor: "#F0FDF4",
              border: "3.5px solid #15803D",
              borderRadius: 18,
              padding: "14px 36px",
              fontSize: 42,
              fontWeight: 900,
              color: "#14532D",
              boxShadow: "0 6px 0 #15803D",
            }}
          >
            {stationTitles[station]}
          </div>
        </div>

        {/* ==================== المحطة 1: سيارة تصعد الجبل + عداد السرعة (بدون المشتقة الثانية) ==================== */}
        {station === 0 && (
          <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 18 }}>
            <div style={{ display: "flex", justifyContent: "center" }}>
              <CleanCard t={t} start={0.2} border="#15803D" style={{ padding: "12px 42px", textAlign: "center" }}>
                <svg width="260" height="135" viewBox="0 0 260 140">
                  <path d="M 25 122 A 105 105 0 0 1 235 122" fill="none" stroke="#DCFCE7" strokeWidth="18" strokeLinecap="round" />
                  <path
                    d="M 25 122 A 105 105 0 0 1 235 122"
                    fill="none"
                    stroke="#16A34A"
                    strokeWidth="18"
                    strokeLinecap="round"
                    strokeDasharray="330"
                    strokeDashoffset={330 * (1 - s1Spd)}
                  />
                  <g transform={`translate(130, 122) rotate(${s1Needle})`}>
                    <line x1="0" y1="0" x2="0" y2="-82" stroke="#DC2626" strokeWidth="7" strokeLinecap="round" />
                    <circle cx="0" cy="0" r="10" fill="#111827" />
                  </g>
                </svg>
                <div style={{ fontSize: 28, fontWeight: 900, marginTop: -4 }}>
                  عداد السرعة اللحظية <MathLTR style={{ color: "#15803D" }}>f'(x)</MathLTR>
                </div>
              </CleanCard>
            </div>

            <div style={{ border: "3.5px solid #14532D", borderRadius: 22, overflow: "hidden", backgroundColor: "#F0FDF4" }}>
              <svg width="1008" height="445" viewBox="0 0 860 430">
                <path d="M 0 360 L 180 210 L 340 330 L 540 165 L 740 290 L 860 220 L 860 430 L 0 430 Z" fill="#DCFCE7" opacity={0.85} />
                <g fill="#FFFFFF" opacity={0.95}>
                  <ellipse cx="160" cy="75" rx="44" ry="18" />
                  <ellipse cx="195" cy="70" rx="32" ry="16" />
                  <ellipse cx="640" cy="65" rx="50" ry="20" />
                  <ellipse cx="680" cy="60" rx="34" ry="16" />
                </g>
                {t >= 2.2 && <path d={s1FillPath} fill="#86EFAC" opacity={0.85} />}
                <path
                  d={s1RoadPts.join(" ")}
                  fill="none"
                  stroke="#334155"
                  strokeWidth="16"
                  strokeLinecap="round"
                  strokeDasharray="1200"
                  strokeDashoffset={s1Draw}
                />
                <path
                  d={s1RoadPts.join(" ")}
                  fill="none"
                  stroke="#FACC15"
                  strokeWidth="3.5"
                  strokeDasharray="16 14"
                  opacity={t >= 2.4 ? 1 : 0}
                />
                {t >= 2.6 && <RealisticCar x={s1x} y={s1y} angleDeg={s1Ang} color="#15803D" />}
              </svg>
            </div>

            {/* بطاقتان فقط ضمن مهارة المشتقة الأولى: الموقع والسرعة */}
            <div style={{ display: "flex", gap: 20 }}>
              {[
                { label: "الموقع على المسار", math: "f(x)", st: 3.2, active: t >= 3.2 && t < 6.1, fill: "#F0FDF4" },
                { label: "السرعة والميل اللحظي", math: "f'(x)", st: 6.1, active: t >= 6.1 && t < 10.3, fill: "#FEF9C3" },
              ].map((c, i) => (
                <CleanCard
                  key={i}
                  t={t}
                  start={c.st}
                  fill={c.active ? "#15803D" : c.fill}
                  border={c.active ? "#14532D" : "#86EFAC"}
                  style={{ flex: 1, padding: "22px 16px", textAlign: "center", color: c.active ? "#FFFFFF" : "#0F172A" }}
                >
                  <div style={{ fontSize: 44, fontWeight: 900 }}>
                    <MathLTR>{c.math}</MathLTR>
                  </div>
                  <div style={{ fontSize: 30, fontWeight: 800, marginTop: 4 }}>{c.label}</div>
                </CleanCard>
              ))}
            </div>

            <CleanCard t={t} start={10.3} fill="#FEF3C7" border="#D97706" style={{ padding: "20px 24px", textAlign: "center", fontSize: 31, fontWeight: 900, color: "#92400E" }}>
              انتبه: الدالة = موقع السيارة الآن &nbsp;|&nbsp; المشتقة = سرعة وميل صعودها
            </CleanCard>
          </div>
        )}

        {/* ==================== المحطة 2: قاعدة القوة والثابت (توزيع ممتلئ ومتوازن) ==================== */}
        {station === 1 && (
          <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 24 }}>
            <CleanCard t={t} start={19.9} fill="#F0FDF4" border="#15803D" style={{ flex: 1.2, display: "flex", flexDirection: "column", justifyContent: "center", padding: "28px 32px", textAlign: "center" }}>
              <div style={{ fontSize: 34, fontWeight: 900, color: "#15803D", marginBottom: 16 }}>
                نزّل الأس ← اضربه في المعامل ← نقّص من الأس 1
              </div>
              <div style={{ fontSize: 74, fontWeight: 900 }}>
                <MathLTR>
                  (a·x<span style={{ color: "#DC2626" }}>ⁿ</span>)' = (a·<span style={{ color: "#DC2626" }}>n</span>)·x<span style={{ color: "#16A34A" }}>ⁿ⁻¹</span>
                </MathLTR>
              </div>
            </CleanCard>

            <CleanCard t={t} start={25.4} fill="#FFFFFF" border="#16A34A" style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "24px 36px" }}>
              <div style={{ fontSize: 34, fontWeight: 900, color: "#14532D" }}>تطبيق مباشر:</div>
              <div style={{ fontSize: 68, fontWeight: 900 }}>
                <MathLTR>
                  x³ &nbsp;→&nbsp; <span style={{ color: "#15803D" }}>3x²</span>
                </MathLTR>
              </div>
            </CleanCard>

            <CleanCard t={t} start={29.3} fill="#FEF2F2" border="#DC2626" style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "22px 32px", gap: 20 }}>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 38, fontWeight: 900, color: "#B91C1C" }}>مشتقة أي ثابت = <MathLTR>0</MathLTR></div>
                <div style={{ fontSize: 28, fontWeight: 700, color: "#7F1D1D", marginTop: 6 }}>
                  طريق مستوٍ تماماً بلا صعود أو نزول (الميل = صفر)
                </div>
              </div>
              <svg width="260" height="100" viewBox="0 0 240 90">
                <line x1="15" y1="68" x2="225" y2="68" stroke="#334155" strokeWidth="10" strokeLinecap="round" />
                <RealisticCar x={120} y={64} angleDeg={0} color="#DC2626" />
              </svg>
            </CleanCard>

            <CleanCard t={t} start={34.8} fill="#DCFCE7" border="#15803D" style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", padding: "24px 32px", textAlign: "center" }}>
              <div style={{ fontSize: 30, fontWeight: 800, color: "#166534", marginBottom: 8 }}>تطبيق مع معامل:</div>
              <div style={{ fontSize: 66, fontWeight: 900 }}>
                <MathLTR>
                  5x² → (5×2)x¹ = <span style={{ color: "#15803D" }}>10x</span>
                </MathLTR>
              </div>
            </CleanCard>
          </div>
        )}

        {/* ==================== المحطة 3: سيارة تصعد الجبل وتصل للقمة وتنزل ==================== */}
        {station === 2 && (
          <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 20 }}>
            <div style={{ border: "3.5px solid #14532D", borderRadius: 22, overflow: "hidden", backgroundColor: "#F0FDF4" }}>
              <svg width="1008" height="445" viewBox="0 0 860 415">
                <g fill="#FFFFFF" opacity={0.95}>
                  <ellipse cx="150" cy="60" rx="46" ry="18" />
                  <ellipse cx="700" cy="58" rx="48" ry="18" />
                </g>
                {t >= 48.0 && <path d={s3FillPath} fill="#BBF7D0" />}
                <path
                  d={s3RoadPts.join(" ")}
                  fill="none"
                  stroke="#334155"
                  strokeWidth="16"
                  strokeLinecap="round"
                  strokeDasharray="1200"
                  strokeDashoffset={s3Draw}
                />
                <path
                  d={s3RoadPts.join(" ")}
                  fill="none"
                  stroke="#FACC15"
                  strokeWidth="3.5"
                  strokeDasharray="16 14"
                  opacity={t >= 48.2 ? 1 : 0}
                />
                {t >= 51.2 && (
                  <g transform="translate(430, 118)">
                    <line x1="0" y1="0" x2="0" y2="-56" stroke="#111827" strokeWidth="4" />
                    <polygon points="0,-56 46,-42 0,-28" fill="#D97706" stroke="#111827" strokeWidth="2.5" />
                    <text x="0" y="-68" textAnchor="middle" fill="#B45309" fontSize="28" fontWeight="900">القمة (صفر)</text>
                  </g>
                )}
                {t >= 48.3 && <text x="115" y="210" fill="#15803D" fontSize="34" fontWeight="900">صعود (+)</text>}
                {t >= 54.0 && <text x="680" y="210" fill="#B91C1C" fontSize="34" fontWeight="900">هبوط (-)</text>}
                {t >= 48.3 && <RealisticCar x={s3x} y={s3y} angleDeg={s3Ang} color={s3CarColor} />}
              </svg>
            </div>

            <div style={{ display: "flex", gap: 16 }}>
              <CleanCard t={t} start={45.8} fill="#DCFCE7" border="#16A34A" style={{ flex: 1, padding: "22px 12px", textAlign: "center" }}>
                <div style={{ fontSize: 36, fontWeight: 900, color: "#15803D" }}>موجبة (+)</div>
                <div style={{ fontSize: 28, fontWeight: 800, marginTop: 6 }}>السيارة تصعد ↗</div>
              </CleanCard>
              <CleanCard t={t} start={48.6} fill="#FEE2E2" border="#DC2626" style={{ flex: 1, padding: "22px 12px", textAlign: "center" }}>
                <div style={{ fontSize: 36, fontWeight: 900, color: "#B91C1C" }}>سالبة (-)</div>
                <div style={{ fontSize: 28, fontWeight: 800, marginTop: 6 }}>السيارة تهبط ↘</div>
              </CleanCard>
              <CleanCard t={t} start={51.2} fill="#FEF3C7" border="#D97706" style={{ flex: 1, padding: "22px 12px", textAlign: "center" }}>
                <div style={{ fontSize: 36, fontWeight: 900, color: "#B45309" }}>صفر (0)</div>
                <div style={{ fontSize: 26, fontWeight: 800, marginTop: 6 }}>قمة أو قاع</div>
              </CleanCard>
            </div>

            <CleanCard t={t} start={56.9} fill="#FEF3C7" border="#D97706" style={{ padding: "20px 24px", textAlign: "center", fontSize: 30, fontWeight: 900, color: "#92400E" }}>
              تنبيه: الصفر وحده لا يكفي — افحص تغيّر الإشارة قبل النقطة وبعدها!
            </CleanCard>
          </div>
        )}

        {/* ==================== المحطة 4: الوادي وإيجاد القاع (عزل اتجاه الإحداثي بالكامل) ==================== */}
        {station === 3 && (
          <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 18 }}>
            <CleanCard t={t} start={63.5} border="#15803D" style={{ padding: "20px 28px", textAlign: "center", fontSize: 54, fontWeight: 900 }}>
              <MathLTR>f(x) = x² - 4x + 3</MathLTR>
            </CleanCard>

            <CleanCard t={t} start={68.5} fill="#F0FDF4" border="#16A34A" style={{ padding: "18px 28px", textAlign: "center", fontSize: 48, fontWeight: 900, color: "#15803D" }}>
              <MathLTR>f'(x) = 2x - 4 = 0 &nbsp;⇒&nbsp; x = 2</MathLTR>
            </CleanCard>

            {t >= 74.5 && (
              <div style={{ border: "3.5px solid #14532D", borderRadius: 22, overflow: "hidden", backgroundColor: "#F0FDF4" }}>
                <svg width="1008" height="400" viewBox="0 0 860 385">
                  {t >= 77.4 && <path d={s4FillPath} fill="#DCFCE7" />}
                  <path
                    d={s4RoadPts.join(" ")}
                    fill="none"
                    stroke="#334155"
                    strokeWidth="16"
                    strokeLinecap="round"
                    strokeDasharray="1100"
                    strokeDashoffset={s4Draw}
                  />
                  <path
                    d={s4RoadPts.join(" ")}
                    fill="none"
                    stroke="#FACC15"
                    strokeWidth="3.5"
                    strokeDasharray="16 14"
                    opacity={t >= 77.8 ? 1 : 0}
                  />
                  <text x="150" y="90" fill="#DC2626" fontSize="32" fontWeight="900">(-) نزول</text>
                  {t >= 77.8 && <text x="585" y="90" fill="#15803D" fontSize="32" fontWeight="900">(+) صعود</text>}
                  {t >= 77.8 && <RealisticCar x={s4x} y={s4y} angleDeg={s4Ang} color="#15803D" />}
                  {t >= 82.0 && (
                    <g transform="translate(430, 330)">
                      <circle cx="0" cy="0" r="11" fill="#16A34A" stroke="#111827" strokeWidth="3.5" />
                      {/* فصل التسمية العربية عن الإحداثي اللاتيني بعنصرين مستقلين مع LTR لمنع أي انعكاس */}
                      <text x="78" y="38" textAnchor="middle" fill="#14532D" fontSize="29" fontWeight="900">
                        قاع الوادي
                      </text>
                      <text
                        x="-58"
                        y="38"
                        textAnchor="middle"
                        fill="#15803D"
                        fontSize="32"
                        fontWeight="900"
                        direction="ltr"
                        unicodeBidi="bidi-override"
                      >
                        (2, -1)
                      </text>
                    </g>
                  )}
                </svg>
              </div>
            )}

            <CleanCard t={t} start={82.2} fill="#DCFCE7" border="#15803D" style={{ padding: "18px 24px", textAlign: "center", fontSize: 32, fontWeight: 900, color: "#14532D" }}>
              النتيجة: قاع عند <MathLTR>x = 2</MathLTR> ونقطة القاع هي <MathLTR style={{ color: "#15803D" }}>(2, -1)</MathLTR>
            </CleanCard>
          </div>
        )}

        {/* ==================== المحطة 5: خطوات الحل المرتبة (ملء كامل ومريح للبورد) ==================== */}
        {station === 4 && (
          <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 22 }}>
            <StepRow
              t={t}
              start={89.4}
              badge="1"
              accent="#15803D"
              title="حدّد نوع الدالة بدقة"
              desc="هل هي قوة بسيطة، أم حاصل ضرب، أم قوس مركّب؟"
            />
            <StepRow
              t={t}
              start={95.6}
              badge="2"
              accent="#16A34A"
              title="طبّق قاعدة كل حد على حدة"
              desc="اشتق كل حد بتركيز دون خلط بين القواعد المختلفة."
            />
            <StepRow
              t={t}
              start={98.9}
              badge="3"
              accent="#0D9488"
              title="بسّط الناتج واجمع الحدود المتشابهة"
              desc="رتّب المعادلة لتسهيل التعويض أو إيجاد النقاط الحرجة."
            />
            <StepRow
              t={t}
              start={102.8}
              badge="4"
              accent="#D97706"
              title="افحص إشارة المشتقة حول النقطة"
              desc="لا تكتفِ بمساواتها بالصفر عند البحث عن قمة أو قاع."
            />
          </div>
        )}

        {/* ==================== المحطة 6: الفخين الشائعين (بطاقتان كبيرتان تملآن البورد) ==================== */}
        {station === 5 && (
          <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 26 }}>
            <CleanCard t={t} start={113.2} fill="#FEF2F2" border="#DC2626" style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "30px 34px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                <svg width="64" height="58" viewBox="0 0 60 54">
                  <polygon points="30,4 56,50 4,50" fill="#FACC15" stroke="#DC2626" strokeWidth="5" strokeLinejoin="round" />
                  <text x="24" y="42" fill="#111827" fontSize="28" fontWeight="900">!</text>
                </svg>
                <div style={{ fontSize: 36, fontWeight: 900, color: "#B91C1C" }}>
                  الفخ الأول: مشتقة الضرب ليست ضرب المشتقتين!
                </div>
              </div>
              <div style={{ fontSize: 64, fontWeight: 900, color: "#DC2626", textAlign: "center" }}>
                <MathLTR>(f · g)' ≠ f' · g'</MathLTR>
              </div>
              {t >= 117.9 && (
                <div style={{ backgroundColor: "#DCFCE7", border: "3.5px solid #15803D", borderRadius: 16, padding: "18px 22px", textAlign: "center", fontSize: 32, fontWeight: 900, color: "#14532D" }}>
                  ✓ الصحيح: الأولى × مشتقة الثانية + الثانية × مشتقة الأولى
                </div>
              )}
            </CleanCard>

            <CleanCard t={t} start={123.4} fill="#FFF7ED" border="#EA580C" style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "30px 34px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                <svg width="64" height="58" viewBox="0 0 60 54">
                  <polygon points="30,4 56,50 4,50" fill="#FACC15" stroke="#EA580C" strokeWidth="5" strokeLinejoin="round" />
                  <text x="24" y="42" fill="#111827" fontSize="28" fontWeight="900">!</text>
                </svg>
                <div style={{ fontSize: 36, fontWeight: 900, color: "#C2410C" }}>
                  الفخ الثاني: لا تنسَ مشتقة ما داخل القوس!
                </div>
              </div>
              <div style={{ fontSize: 60, fontWeight: 900, textAlign: "center" }}>
                <MathLTR>[(x² + 1)³]'</MathLTR>
              </div>
              {t >= 130.0 && (
                <div style={{ fontSize: 58, fontWeight: 900, textAlign: "center" }}>
                  <MathLTR>
                    = 3(x² + 1)² ·{" "}
                    <span style={{ backgroundColor: "#FACC15", border: "3px solid #111827", padding: "4px 16px", borderRadius: 14 }}>
                      2x
                    </span>
                  </MathLTR>
                </div>
              )}
            </CleanCard>
          </div>
        )}

        {/* ==================== المحطة 7: اختبر نفسك (ملء كامل ومريح للعين) ==================== */}
        {station === 6 && (
          <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 28 }}>
            <CleanCard t={t} start={136.8} fill="#FFFBEB" border="#D97706" style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", padding: "36px 34px", textAlign: "center" }}>
              <div style={{ fontSize: 40, fontWeight: 900, color: "#92400E", marginBottom: 24 }}>
                ما هي مشتقة الدالة التالية؟
              </div>
              <div style={{ fontSize: 92, fontWeight: 900 }}>
                <MathLTR>
                  4x³ - 2x +{" "}
                  <span style={{ textDecoration: t >= 145.9 ? "line-through" : "none", color: t >= 145.9 ? "#DC2626" : "#111827" }}>
                    9
                  </span>
                </MathLTR>
              </div>
            </CleanCard>

            <CleanCard t={t} start={142.8} fill="#DCFCE7" border="#15803D" style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", padding: "36px 34px", textAlign: "center" }}>
              <div style={{ fontSize: 40, fontWeight: 900, color: "#15803D", marginBottom: 14 }}>✓ الإجابة الصحيحة:</div>
              <div style={{ fontSize: 96, fontWeight: 900, color: "#14532D" }}>
                <MathLTR>12x² - 2</MathLTR>
              </div>
              {t >= 145.9 && (
                <div style={{ fontSize: 34, fontWeight: 800, color: "#166534", marginTop: 18 }}>
                  الرقم (<MathLTR>9</MathLTR>) يختفي تماماً لأن مشتقة الثابت = صفر
                </div>
              )}
            </CleanCard>
          </div>
        )}

        {/* ==================== المحطة 8: الخلاصة الذهبية (تغطية متوازنة للبورد) ==================== */}
        {station === 7 && (
          <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 26 }}>
            <CleanCard t={t} start={149.8} fill="#F0FDF4" border="#15803D" style={{ flex: 1.2, display: "flex", flexDirection: "column", justifyContent: "center", padding: "42px 36px", textAlign: "center" }}>
              <div style={{ fontSize: 50, fontWeight: 900, lineHeight: 1.55 }}>
                المشتقة تقيس <span style={{ color: "#15803D" }}>التغيّر اللحظي</span> و<span style={{ color: "#0D9488" }}>ميل المسار</span>
              </div>
              <div style={{ fontSize: 38, fontWeight: 800, color: "#475569", marginTop: 18 }}>
                وليست قيمة الدالة نفسها!
              </div>
            </CleanCard>

            <div style={{ flex: 1, display: "flex", gap: 18 }}>
              <CleanCard t={t} start={157.8} fill="#DCFCE7" border="#15803D" style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center", fontSize: 40, fontWeight: 900, color: "#14532D" }}>
                1. نزّل الأس
              </CleanCard>
              <CleanCard t={t} start={159.1} fill="#ECFDF5" border="#16A34A" style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center", fontSize: 40, fontWeight: 900, color: "#14532D" }}>
                2. اضرب
              </CleanCard>
              <CleanCard t={t} start={160.1} fill="#FEF9C3" border="#D97706" style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center", fontSize: 40, fontWeight: 900, color: "#92400E" }}>
                3. نقّص 1
              </CleanCard>
            </div>
          </div>
        )}
      </div>

      {/* شريط ملخص الطالب السفلي: سقف ارتفاع صارم (415px) + هوية خضراء هادئة + بدون ازدحام */}
      <div
        style={{
          position: "absolute",
          bottom: 0,
          left: 0,
          right: 0,
          height: 415,
          overflow: "hidden",
          backgroundColor: "#EDF7F1",
          borderTop: "5px solid #15803D",
          boxShadow: "inset 0 8px 18px rgba(20, 83, 45, 0.06)",
          padding: "14px 38px",
          zIndex: 20,
          display: "flex",
          flexDirection: "column",
        }}
      >
        <div style={{ fontSize: 30, fontWeight: 900, color: "#14532D", marginBottom: 8 }}>
          ملخص الطالب الذهني
        </div>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: activeSummary.length <= 3 ? 10 : activeSummary.length <= 6 ? 7 : 4,
          }}
        >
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
                <span style={{ color: isLatest ? "#15803D" : "#64748B", flexShrink: 0 }}>●</span>
                <span>{pt.text}</span>
              </div>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};

