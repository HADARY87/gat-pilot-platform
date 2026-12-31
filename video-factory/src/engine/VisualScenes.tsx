import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";

export type VisualId =
  | "riemann"
  | "unit-circle"
  | "newton-cart"
  | "circuit"
  | "photoelectric";

interface VisualProps {
  visualId: VisualId;
  stationStart: number;
  accent: string;
  dark: string;
}

export const VisualSceneRenderer: React.FC<VisualProps> = ({
  visualId,
  stationStart,
  accent,
  dark,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const dt = Math.max(0, frame / fps - stationStart);

  // 1. التكامل: سيارة تتحرك وتجمع المسافة المقطوعة كمساحة تحت المنحنى
  if (visualId === "riemann") {
    const rectsCount = dt < 10 ? 5 : 12;
    const progress = interpolate(dt, [0.5, 9], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
    const refineP = interpolate(dt, [10, 15], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
    const carP = interpolate(dt, [0.5, 16], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

    const x0 = 110;
    const x1 = 770;
    const baseY = 355;
    const w = (x1 - x0) / rectsCount;
    const curveY = (x: number) => baseY - (55 + 210 * Math.pow((x - x0) / (x1 - x0), 1.45));

    const rects = Array.from({ length: rectsCount }).map((_, i) => {
      const rx = x0 + i * w;
      const ry = curveY(rx + w / 2);
      const h = baseY - ry;
      const localP = dt < 10
        ? interpolate(progress, [(i / rectsCount) * 0.85, (i / rectsCount) * 0.85 + 0.15], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })
        : interpolate(refineP, [0, 1], [0.45, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
      return { rx, ry: baseY - h * localP, h: h * localP, w: w - 4 };
    });

    const pts = Array.from({ length: 41 }).map((_, i) => {
      const px = x0 + ((x1 - x0) * i) / 40;
      return `${i === 0 ? "M" : "L"} ${px.toFixed(1)} ${curveY(px).toFixed(1)}`;
    });

    const carX = x0 + (x1 - x0 - 90) * carP;

    return (
      <svg viewBox="0 0 880 460" style={{ width: "100%", height: "100%" }}>
        {/* سماء وطريق واقعي في الأسفل */}
        <rect x="60" y="355" width="760" height="58" rx="12" fill="#334155" />
        <line x1="90" y1="384" x2="790" y2="384" stroke="#F8FAFC" strokeWidth="5" strokeDasharray="24 18" />

        {/* المحاور */}
        <line x1="100" y1="40" x2="100" y2="360" stroke="#0F172A" strokeWidth="5" />
        <polygon points="100,26 90,46 110,46" fill="#0F172A" />

        {/* شرائط المساحة */}
        {rects.map((r, idx) => (
          <rect key={idx} x={r.rx} y={r.ry} width={r.w} height={r.h} rx={5} fill={accent} fillOpacity={dt < 10 ? 0.3 : 0.45} stroke={dark} strokeWidth="2.5" />
        ))}
        <path d={pts.join(" ")} fill="none" stroke={dark} strokeWidth="7" strokeLinecap="round" />

        {/* سيارة متحركة على الطريق */}
        <g transform={`translate(${carX}, 318)`}>
          <rect x="0" y="16" width="88" height="28" rx="10" fill="#16A34A" stroke="#14532D" strokeWidth="3" />
          <path d="M 16 16 L 28 2 L 62 2 L 74 16 Z" fill="#BBF7D0" stroke="#14532D" strokeWidth="3" />
          <circle cx="20" cy="46" r="10" fill="#0F172A" />
          <circle cx="68" cy="46" r="10" fill="#0F172A" />
        </g>

        <rect x="135" y="42" width="350" height="56" rx="14" fill="#F0FDF4" stroke={accent} strokeWidth="3" />
        <text x="310" y="80" textAnchor="middle" fontSize="27" fontWeight="900" fill={dark}>
          {dt < 10 ? "تجميع المسافة قطعة قطعة" : "شرائط أدق = مساحة أضبط"}
        </text>
      </svg>
    );
  }

  // 2. الدوال المثلثية: عجلة دوارة حقيقية متحركة بعربات وإسقاط sin و cos
  if (visualId === "unit-circle") {
    const angleDeg = (dt * 32) % 360;
    const rad = (angleDeg * Math.PI) / 180;
    const cx = 440;
    const cy = 220;
    const r = 152;
    const px = cx + r * Math.cos(rad);
    const py = cy - r * Math.sin(rad);
    const cabins = [0, 60, 120, 180, 240, 300];

    return (
      <svg viewBox="0 0 880 460" style={{ width: "100%", height: "100%" }}>
        {/* أرضية وقاعدة العجلة الدوارة */}
        <line x1="110" y1="415" x2="770" y2="415" stroke="#475569" strokeWidth="6" strokeLinecap="round" />
        <line x1={cx} y1={cy} x2={cx - 115} y2="415" stroke="#64748B" strokeWidth="10" strokeLinecap="round" />
        <line x1={cx} y1={cy} x2={cx + 115} y2="415" stroke="#64748B" strokeWidth="10" strokeLinecap="round" />

        {/* إطار العجلة الدوارة وأشعتها */}
        <circle cx={cx} cy={cy} r={r} fill="#F0FDF4" fillOpacity="0.45" stroke={dark} strokeWidth="7" />
        <circle cx={cx} cy={cy} r={r - 22} fill="none" stroke="#94A3B8" strokeWidth="2.5" strokeDasharray="8 6" />
        {cabins.map((deg) => {
          const a = ((angleDeg + deg) * Math.PI) / 180;
          const x2 = cx + r * Math.cos(a);
          const y2 = cy - r * Math.sin(a);
          const isMain = deg === 0;
          return (
            <g key={deg}>
              <line x1={cx} y1={cy} x2={x2} y2={y2} stroke={isMain ? dark : "#CBD5E1"} strokeWidth={isMain ? 5 : 2.5} />
              <rect x={x2 - 16} y={y2 - 12} width="32" height="24" rx="7" fill={isMain ? accent : "#E2E8F0"} stroke={isMain ? dark : "#64748B"} strokeWidth="3" />
            </g>
          );
        })}

        {/* محاور وإسقاط cos و sin للعربة الرئيسية */}
        <line x1={cx} y1={cy} x2={px} y2={cy} stroke="#1D4ED8" strokeWidth="7" />
        <line x1={px} y1={cy} x2={px} y2={py} stroke="#DC2626" strokeWidth="7" />
        <circle cx={cx} cy={cy} r="12" fill={dark} />

        {/* تسميات الأرباع */}
        <text x="645" y="115" fontSize="27" fontWeight="900" fill={dark}>الكل (+)</text>
        <text x="150" y="115" fontSize="27" fontWeight="900" fill="#1D4ED8">جيب (+)</text>
        <text x="150" y="345" fontSize="27" fontWeight="900" fill="#B45309">ظل (+)</text>
        <text x="645" y="345" fontSize="27" fontWeight="900" fill="#6D28D9">تمام (+)</text>
      </svg>
    );
  }

  // 3. نيوتن: عربة تتحرك بتأثير المحصّلة
  if (visualId === "newton-cart") {
    const moveX = interpolate(dt, [0, 12], [0, 260], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
    const cartX = 200 + moveX;
    return (
      <svg viewBox="0 0 880 460" style={{ width: "100%", height: "100%" }}>
        <line x1="60" y1="355" x2="820" y2="355" stroke="#334155" strokeWidth="6" />
        <rect x={cartX} y="220" width="210" height="105" rx="18" fill="#EFF6FF" stroke={dark} strokeWidth="5" />
        <text x={cartX + 105} y="285" textAnchor="middle" fontSize="34" fontWeight="900" fill={dark}>m</text>
        <circle cx={cartX + 45} cy="338" r="22" fill="#1E293B" />
        <circle cx={cartX + 165} cy="338" r="22" fill="#1E293B" />
        <line x1={cartX + 215} y1="272" x2={cartX + 345} y2="272" stroke="#16A34A" strokeWidth="10" />
        <polygon points={`${cartX + 365},272 ${cartX + 335},254 ${cartX + 335},290`} fill="#16A34A" />
        <text x={cartX + 285} y="248" textAnchor="middle" fontSize="28" fontWeight="900" fill="#15803D">F₁</text>
        <line x1={cartX - 5} y1="272" x2={cartX - 85} y2="272" stroke="#DC2626" strokeWidth="8" />
        <polygon points={`${cartX - 105},272 ${cartX - 75},256 ${cartX - 75},288`} fill="#DC2626" />
        <text x={cartX - 55} y="248" textAnchor="middle" fontSize="28" fontWeight="900" fill="#DC2626">F₂</text>
      </svg>
    );
  }

  // 4. الدوائر الكهربائية
  if (visualId === "circuit") {
    const flow = (dt * 120) % 520;
    return (
      <svg viewBox="0 0 880 460" style={{ width: "100%", height: "100%" }}>
        <rect x="140" y="90" width="600" height="280" rx="28" fill="none" stroke={dark} strokeWidth="7" />
        <rect x="115" y="185" width="50" height="90" rx="10" fill="#DBEAFE" stroke={accent} strokeWidth="4" />
        <text x="140" y="240" textAnchor="middle" fontSize="28" fontWeight="900" fill={dark}>V</text>
        <rect x="330" y="62" width="110" height="56" rx="12" fill="#FEF3C7" stroke="#D97706" strokeWidth="4" />
        <text x="385" y="100" textAnchor="middle" fontSize="28" fontWeight="900" fill="#92400E">R₁</text>
        <rect x="520" y="62" width="110" height="56" rx="12" fill="#FEF3C7" stroke="#D97706" strokeWidth="4" />
        <text x="575" y="100" textAnchor="middle" fontSize="28" fontWeight="900" fill="#92400E">R₂</text>
        <circle cx={180 + flow} cy="90" r="14" fill="#2563EB" stroke="#FFFFFF" strokeWidth="3" />
      </svg>
    );
  }

  // 5. التأثير الكهروضوئي
  const hit = spring({ frame: Math.round(dt * fps), fps, config: { damping: 14 } });
  const eMove = interpolate(dt, [3, 9], [0, 260], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <svg viewBox="0 0 880 460" style={{ width: "100%", height: "100%" }}>
      <rect x="120" y="320" width="640" height="75" rx="14" fill="#CBD5E1" stroke="#334155" strokeWidth="5" />
      <text x="440" y="368" textAnchor="middle" fontSize="32" fontWeight="900" fill="#0F172A">سطح المعدن (Φ)</text>
      <line x1="200" y1="70" x2={200 + 210 * Math.min(1, hit)} y2={70 + 245 * Math.min(1, hit)} stroke="#7C3AED" strokeWidth="9" strokeDasharray="16 10" />
      <text x="235" y="140" fontSize="28" fontWeight="900" fill="#6D28D9">فوتون (hf)</text>
      <circle cx={430 + eMove} cy={315 - eMove * 0.85} r="22" fill="#2563EB" stroke="#FFFFFF" strokeWidth="4" />
      <text x={430 + eMove} y={324 - eMove * 0.85} textAnchor="middle" fontSize="26" fontWeight="900" fill="#FFFFFF">e⁻</text>
    </svg>
  );
};