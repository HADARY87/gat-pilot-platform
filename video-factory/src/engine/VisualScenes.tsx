import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";

export type VisualId =
  | "riemann"
  | "unit-circle"
  | "newton-cart"
  | "circuit"
  | "photoelectric"
  | "quant-gat-percent"
  | "quant-gat-ratio"
  | "quant-gat-angles"
  | "quant-gat-sequences"
  | "quant-gat-speed"
  | "quant-gat-average"
  | "quant-gat-triangles"
  | "quant-gat-fractions"
  | "quant-gat-algebra"
  | "quant-gat-circles"
  | "quant-gat-exponents"
  | "quant-gat-geometry-areas"
  | "quant-gat-counting"
  | "quant-gat-inequalities"
  | "quant-gat-data-charts"
  | "quant-gat-work-rates"
  | "quant-gat-profit-loss"
  | "quant-gat-polygons"
  | "quant-gat-proportion"
  | "quant-gat-mixtures";

interface VisualProps {
  visualId: VisualId;
  stationStart: number;
  accent: string;
  dark: string;
  t?: number;
  stationIndex?: number;
}

export const VisualSceneRenderer: React.FC<VisualProps> = ({
  visualId,
  stationStart,
  accent,
  dark,
  t,
  stationIndex,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const dt = Math.max(0, frame / fps - stationStart);
  const T = t ?? stationStart + dt;
  const idx = stationIndex ?? 0;
  const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
  const grow = (from: number, dur = 1.2) => clamp01((T - from) / dur);
  // بوابة التسميات: كل تسمية محصورة داخل حدود المشهد بهامش أمان 36
  const chip = (rawX: number, rawY: number, label: string, fill: string, stroke: string, from: number, w = 220) => {
    const SAFE = 36;
    const x = Math.max(SAFE + w / 2, Math.min(1008 - SAFE - w / 2, rawX));
    const y = Math.max(SAFE + 34, Math.min(620 - SAFE - 34, rawY));
    const p = grow(from, 0.5);
    if (p <= 0) return null;
    return (
      <g opacity={p} transform={`translate(0 ${(1 - p) * 12})`}>
        <rect x={x - w / 2} y={y - 34} width={w} height={62} rx={16} fill={fill} stroke={stroke} strokeWidth={4} />
        <text x={x} y={y + 10} textAnchor="middle" fontSize={label.length > 14 ? 28 : 34} fontWeight={900} fill={stroke} direction="ltr" unicodeBidi="isolate">{label}</text>
      </g>
    );
  };
  const arrow = (x1: number, y1: number, x2: number, y2: number, color: string, from: number, width = 13) => {
    const p = grow(from, 1.2);
    if (p <= 0) return null;
    const ex = x1 + (x2 - x1) * p;
    const ey = y1 + (y2 - y1) * p;
    const ang = Math.atan2(y2 - y1, x2 - x1);
    const hs = 30;
    return (
      <g>
        <line x1={x1} y1={y1} x2={ex} y2={ey} stroke={color} strokeWidth={width} strokeLinecap="round" />
        {p > 0.85 && <polygon points={`${ex},${ey} ${ex - hs * Math.cos(ang - 0.42)},${ey - hs * Math.sin(ang - 0.42)} ${ex - hs * Math.cos(ang + 0.42)},${ey - hs * Math.sin(ang + 0.42)}`} fill={color} />}
      </g>
    );
  };
  const defs = (
    <defs>
      <linearGradient id="sceneBg" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#F8FAFC" />
        <stop offset="100%" stopColor="#EFF6FF" />
      </linearGradient>
      <linearGradient id="metalG" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#E2E8F0" />
        <stop offset="55%" stopColor="#94A3B8" />
        <stop offset="100%" stopColor="#64748B" />
      </linearGradient>
      <linearGradient id="pipeG" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#7DD3FC" />
        <stop offset="45%" stopColor="#0284C7" />
        <stop offset="100%" stopColor="#075985" />
      </linearGradient>
      <linearGradient id="resistorG" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#FFF7ED" />
        <stop offset="55%" stopColor="#FDE68A" />
        <stop offset="100%" stopColor="#F59E0B" />
      </linearGradient>
      <linearGradient id="batteryG" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor="#EFF6FF" />
        <stop offset="50%" stopColor="#93C5FD" />
        <stop offset="100%" stopColor="#2563EB" />
      </linearGradient>
      <radialGradient id="dotG" cx="0.35" cy="0.3" r="0.8">
        <stop offset="0%" stopColor="#E0F2FE" />
        <stop offset="55%" stopColor="#38BDF8" />
        <stop offset="100%" stopColor="#0369A1" />
      </radialGradient>
      <filter id="softShadow" x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="0" dy="7" stdDeviation="7" floodColor="#0C4A6E" floodOpacity="0.28" />
      </filter>
      <pattern id="benchGrid" width="56" height="56" patternUnits="userSpaceOnUse">
        <path d="M56 0 H0 V56" fill="none" stroke="#BAE6FD" strokeWidth="2" opacity="0.55" />
      </pattern>
      <linearGradient id="copperG" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#FDBA74"/><stop offset="45%" stopColor="#EA580C"/><stop offset="100%" stopColor="#7C2D12"/></linearGradient>
      <linearGradient id="benchG" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#E0F2FE"/><stop offset="55%" stopColor="#BAE6FD"/><stop offset="100%" stopColor="#7DD3FC"/></linearGradient>
      <linearGradient id="glassG" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95"/><stop offset="45%" stopColor="#E0F2FE" stopOpacity="0.35"/><stop offset="100%" stopColor="#38BDF8" stopOpacity="0.55"/></linearGradient>
      <radialGradient id="lampG" cx="0.5" cy="0.5" r="0.5">
        <stop offset="0%" stopColor="#FEF9C3" />
        <stop offset="70%" stopColor="#FDE68A" />
        <stop offset="100%" stopColor="#F59E0B" />
      </radialGradient>
    </defs>
  );
  // مشهد ثابت الحجم والموضع: لا تكبير ولا تصغير ولا حركة كاميرا
  const wrap = (children: React.ReactNode) => (
    <svg direction="ltr" viewBox="0 0 1008 728" preserveAspectRatio="xMidYMid meet" style={{ width: "100%", height: "100%", direction: "ltr", display: "block" }}>
      {defs}
      <rect x={0} y={0} width={1008} height={728} fill="url(#sceneBg)" />
      <g transform="scale(1 1.1742)">{children}</g>
    </svg>
  );
  const axes = (x0 = 130, y0 = 520, x1 = 920, y1 = 90) => (
    <g>
      <line x1={x0} y1={y0} x2={x1} y2={y0} stroke="#334155" strokeWidth={6} strokeLinecap="round" />
      <line x1={x0} y1={y0} x2={x0} y2={y1} stroke="#334155" strokeWidth={6} strokeLinecap="round" />
      <polygon points={`${x1 + 18},${y0} ${x1 - 8},${y0 - 13} ${x1 - 8},${y0 + 13}`} fill="#334155" />
      <polygon points={`${x0},${y1 - 18} ${x0 - 13},${y1 + 8} ${x0 + 13},${y1 + 8}`} fill="#334155" />
      <text x={x1 - 6} y={y0 + 44} fontSize={34} fontWeight={900} fill="#334155">x</text>
      <text x={x0 - 46} y={y1 + 6} fontSize={34} fontWeight={900} fill="#334155">y</text>
    </g>
  );

  // ===== التكامل: شرائح رقيقة تتراكم تحت المنحنى، من طبيعة الدرس =====
  if (visualId === "riemann") {
    const x0 = 150, x1 = 880, baseY = 520;
    const curveY = (x: number) => baseY - (40 + 330 * Math.pow((x - x0) / (x1 - x0), 1.7));
    const curvePath = Array.from({ length: 49 }).map((_, i) => {
      const px = x0 + ((x1 - x0) * i) / 48;
      return `${i === 0 ? "M" : "L"} ${px.toFixed(1)} ${curveY(px).toFixed(1)}`;
    }).join(" ");
    const strips = (count: number, from: number, to: number, color: string, opacity = 0.5) => {
      const w = (to - from) / count;
      return Array.from({ length: count }).map((_, i) => {
        const rx = from + i * w;
        const top = curveY(rx + w / 2);
        const p = clamp01(grow(stationStart + 0.3 + i * (3.2 / count), 0.8));
        const h = (baseY - top) * p;
        return <rect key={i} x={rx + 2} y={baseY - h} width={w - 4} height={h} rx={5} fill={color} fillOpacity={opacity} stroke={dark} strokeWidth={2.5} />;
      });
    };
    const bound = (x: number, label: string, from: number) => (
      <g opacity={grow(from, 0.5)}>
        <line x1={x} y1={baseY} x2={x} y2={curveY(x)} stroke="#B45309" strokeWidth={6} strokeDasharray="12 9" />
        <circle cx={x} cy={baseY} r={13} fill="#B45309" stroke="#FFFFFF" strokeWidth={4} />
        <text x={x} y={baseY + 52} textAnchor="middle" fontSize={38} fontWeight={900} fill="#92400E">{label}</text>
      </g>
    );
    const check = (from: number) => grow(from, 0.6) > 0 ? (
      <g opacity={grow(from, 0.6)}>
        <circle cx={504} cy={210} r={62} fill="#16A34A" stroke="#FFFFFF" strokeWidth={8} />
        <path d="M 470 212 L 496 240 L 544 180" fill="none" stroke="#FFFFFF" strokeWidth={16} strokeLinecap="round" strokeLinejoin="round" />
      </g>
    ) : null;

    if (idx === 0) {
      const count = T < 9 ? 5 : T < 14 ? 10 : 20;
      return wrap(<g>{axes()}{strips(count, x0 + 30, x1 - 40, accent)}<path d={curvePath} fill="none" stroke={dark} strokeWidth={8} strokeLinecap="round" />
        {chip(360, 130, "المساحة تحت المنحنى", "#F0FDF4", dark, 0.6, 380)}
        {chip(760, 130, "شرائط أرفع = أضبط", "#FFFBEB", "#B45309", 14, 340)}</g>);
    }
    if (idx === 1) return wrap(<g>{axes()}{strips(14, x0 + 30, x1 - 40, accent, 0.4)}<path d={curvePath} fill="none" stroke={dark} strokeWidth={8} strokeLinecap="round" />
      {chip(330, 140, "x²  ←  x³ / 3", "#F0FDF4", dark, 29.9, 340)}
      {chip(740, 140, "+ C", "#FEF2F2", "#B91C1C", 35.3, 200)}</g>);
    if (idx === 2) return wrap(<g>{axes()}{strips(16, 220, 800, accent)}<path d={curvePath} fill="none" stroke={dark} strokeWidth={8} strokeLinecap="round" />
      {bound(220, "0", 50)}{bound(800, "3", 53)}
      {chip(510, 130, "9 − 0 = 9", "#F0FDF4", dark, 63, 300)}</g>);
    if (idx === 3) return wrap(<g>{axes()}{strips(14, 220, 660, accent)}<path d={curvePath} fill="none" stroke={dark} strokeWidth={8} strokeLinecap="round" />
      {bound(220, "0", 70)}{bound(660, "2", 72)}
      {chip(560, 130, "8 / 3", "#FFFBEB", "#B45309", 79, 220)}</g>);
    if (idx === 4) {
      const px = 230 + ((T - stationStart) * 42) % 600;
      return wrap(<g>{axes()}{strips(18, x0 + 30, x1 - 40, accent, 0.35)}<path d={curvePath} fill="none" stroke={dark} strokeWidth={8} strokeLinecap="round" />
        <circle cx={px} cy={curveY(px)} r={22} fill="#F59E0B" stroke="#FFFFFF" strokeWidth={6} />
        <line x1={px} y1={curveY(px)} x2={px} y2={baseY} stroke="#B45309" strokeWidth={5} strokeDasharray="10 8" />
        {chip(504, 120, "خطوة خطوة بلا قفز", "#F0FDF4", dark, stationStart + 0.5, 380)}</g>);
    }
    if (idx === 5) {
      const below = T < 126;
      const flipY = (x: number) => below ? 330 + 170 * Math.pow((x - x0) / (x1 - x0), 1.5) : curveY(x);
      const p = Array.from({ length: 49 }).map((_, i) => { const px = x0 + ((x1 - x0) * i) / 48; return `${i === 0 ? "M" : "L"} ${px} ${flipY(px)}`; }).join(" ");
      return wrap(<g>{axes(130, below ? 300 : 520)}<path d={p} fill="none" stroke={below ? "#DC2626" : dark} strokeWidth={8} strokeLinecap="round" />
        {below ? chip(504, 140, "تحت المحور: التكامل سالب", "#FEF2F2", "#B91C1C", 116, 460)
               : chip(504, 140, "عكس الحدود يعكس الإشارة", "#FFF7ED", "#C2410C", 126.5, 480)}
        {!below && arrow(800, 470, 250, 470, "#EA580C", 130, 14)}</g>);
    }
    if (idx === 6) return wrap(<g>{axes()}{strips(16, 330, 800, accent)}<path d={curvePath} fill="none" stroke={dark} strokeWidth={8} strokeLinecap="round" />
      {bound(330, "1", 140)}{bound(800, "3", 142)}
      {T < 148 ? chip(565, 140, "؟", "#FFFBEB", "#B45309", 140, 160) : chip(565, 140, "16", "#F0FDF4", dark, 148.5, 200)}</g>);
    return wrap(<g>{axes()}{strips(22, x0 + 30, x1 - 40, accent)}<path d={curvePath} fill="none" stroke={dark} strokeWidth={8} strokeLinecap="round" />{check(stationStart + 1)}
      {chip(504, 110, "زوّد ← اقسم ← الثابت", "#F0FDF4", dark, stationStart + 0.5, 440)}</g>);
  }

  // ===== المثلثات: دائرة وحدة ومثلث قائم بزاوية حية =====
  if (visualId === "unit-circle") {
    const cx = 504, cy = 315, r = 225;
    const point = (deg: number) => { const a = (deg * Math.PI) / 180; return { x: cx + r * Math.cos(a), y: cy - r * Math.sin(a) }; };
    const triangle = (deg: number, from: number) => {
      const p = point(deg);
      const op = grow(from, 0.7);
      if (op <= 0) return null;
      return (
        <g opacity={op}>
          <line x1={cx} y1={cy} x2={p.x} y2={cy} stroke="#1D4ED8" strokeWidth={10} strokeLinecap="round" />
          <line x1={p.x} y1={cy} x2={p.x} y2={p.y} stroke="#DC2626" strokeWidth={10} strokeLinecap="round" />
          <line x1={cx} y1={cy} x2={p.x} y2={p.y} stroke={dark} strokeWidth={8} strokeLinecap="round" />
          <circle cx={p.x} cy={p.y} r={20} fill="#F59E0B" stroke="#FFFFFF" strokeWidth={6} />
          <path d={`M ${cx + 78} ${cy} A 78 78 0 ${deg > 180 ? 1 : 0} 0 ${cx + 78 * Math.cos((deg * Math.PI) / 180)} ${cy - 78 * Math.sin((deg * Math.PI) / 180)}`} fill="none" stroke="#B45309" strokeWidth={6} />
          <text x={cx + 105} y={cy - 18} fontSize={36} fontWeight={900} fill="#92400E">θ</text>
        </g>
      );
    };
    const circleBase = (quadrants = false) => (
      <g>
        {quadrants && <g opacity={0.5}>
          <path d={`M ${cx} ${cy} L ${cx + r} ${cy} A ${r} ${r} 0 0 0 ${cx} ${cy - r} Z`} fill="#BBF7D0" />
          <path d={`M ${cx} ${cy} L ${cx} ${cy - r} A ${r} ${r} 0 0 0 ${cx - r} ${cy} Z`} fill="#BFDBFE" />
          <path d={`M ${cx} ${cy} L ${cx - r} ${cy} A ${r} ${r} 0 0 0 ${cx} ${cy + r} Z`} fill="#FDE68A" />
          <path d={`M ${cx} ${cy} L ${cx} ${cy + r} A ${r} ${r} 0 0 0 ${cx + r} ${cy} Z`} fill="#DDD6FE" />
        </g>}
        <circle cx={cx} cy={cy} r={r} fill="#FFFFFF" fillOpacity={quadrants ? 0.25 : 0.65} stroke={dark} strokeWidth={8} />
        <line x1={cx - r - 55} y1={cy} x2={cx + r + 55} y2={cy} stroke="#64748B" strokeWidth={5} />
        <line x1={cx} y1={cy - r - 45} x2={cx} y2={cy + r + 45} stroke="#64748B" strokeWidth={5} />
        <circle cx={cx} cy={cy} r={12} fill={dark} />
      </g>
    );
    if (idx === 0) {
      const deg = (dt * 26) % 360;
      return wrap(<g>{circleBase()}{triangle(deg, 0)}
        {chip(250, 110, "جيب التمام أفقي", "#EFF6FF", "#1D4ED8", 6, 300)}
        {chip(760, 110, "الجيب رأسي", "#FEF2F2", "#B91C1C", 10, 300)}</g>);
    }
    if (idx === 1) return wrap(<g>{circleBase(true)}
      {chip(700, 150, "الكل (+)", "#F0FDF4", dark, 16.5, 240)}
      {chip(310, 150, "جيب (+)", "#EFF6FF", "#1D4ED8", 19.2, 240)}
      {chip(310, 490, "ظل (+)", "#FFFBEB", "#B45309", 22, 240)}
      {chip(700, 490, "تمام (+)", "#F5F3FF", "#6D28D9", 30.6, 240)}</g>);
    if (idx === 2) return wrap(<g>{circleBase()}{triangle(150, 37.5)}
      {chip(300, 110, "150° ← 30°", "#FFFBEB", "#B45309", 40, 320)}
      {chip(730, 110, "sin = +1/2", "#F0FDF4", dark, 47, 300)}</g>);
    if (idx === 3) return wrap(<g>{circleBase()}{T < 75 ? triangle(240, 60) : triangle(300, 75.5)}
      {T < 75 ? chip(320, 110, "240° ← 60°", "#FFFBEB", "#B45309", 64, 320) : chip(320, 110, "300° ← 60°", "#FFFBEB", "#B45309", 76, 320)}
      {T < 75 ? chip(730, 110, "cos = −1/2", "#FEF2F2", "#B91C1C", 71, 300) : chip(730, 110, "sin = −√3/2", "#FEF2F2", "#B91C1C", 82, 320)}</g>);
    if (idx === 4) {
      const deg = 30 + 90 * Math.floor(((T - stationStart) / 5) % 4);
      return wrap(<g>{circleBase(true)}{triangle(deg, stationStart)}
        {chip(504, 100, "الربع ← المرجعية ← القيمة ← الإشارة", "#F0FDF4", dark, stationStart + 0.5, 620)}</g>);
    }
    if (idx === 5) return wrap(<g>{circleBase()}{triangle(90, 114.8)}
      <line x1={cx + r} y1={cy - r - 30} x2={cx + r} y2={cy + r + 30} stroke="#DC2626" strokeWidth={7} strokeDasharray="16 12" />
      {chip(504, 100, "غير معرّف عند تسعين", "#FEF2F2", "#B91C1C", 120, 420)}</g>);
    if (idx === 6) return wrap(<g>{circleBase()}{triangle(40, 128.2)}
      {chip(504, 100, "sin²θ + cos²θ = 1", "#F0FDF4", dark, 129, 480)}</g>);
    if (idx === 7) return wrap(<g>{circleBase(true)}{triangle(210, 138.8)}
      {chip(320, 110, "210° ← 30°", "#FFFBEB", "#B45309", 142.5, 320)}
      {T < 147 ? chip(730, 110, "؟", "#FFFBEB", "#B45309", 140, 160) : chip(730, 110, "tan = +1/√3", "#F0FDF4", dark, 147.5, 340)}</g>);
    return wrap(<g>{circleBase(true)}{triangle((dt * 30) % 360, 0)}
      {chip(504, 100, "الكل ← جيب ← ظل ← تمام", "#F0FDF4", dark, stationStart + 0.5, 520)}</g>);
  }

  // 3. نيوتن: مشهد حي ممتلئ لكل محطة، مربوط بثواني النطق المقاسة
  if (visualId === "newton-cart") {
    const T = t ?? stationStart + dt;
    const idx = stationIndex ?? 0;
    const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
    const grow = (from: number, dur = 1.2) => clamp01((T - from) / dur);
    const chip = (rawX: number, rawY: number, label: string, fill: string, stroke: string, from: number, w = 190) => {
      // قاعدة عامة: لا تسمية تخرج عن حدود المشهد، بهامش أمان 36 من كل حافة
      const SAFE = 36;
      const x = Math.max(SAFE + w / 2, Math.min(1008 - SAFE - w / 2, rawX));
      const y = Math.max(SAFE + 34, Math.min(620 - SAFE - 34, rawY));
      const p = grow(from, 0.5);
      if (p <= 0) return null;
      return (
        <g opacity={p} transform={`translate(0 ${(1 - p) * 14})`} filter="url(#softShadow)">
          <rect x={x - w / 2} y={y - 34} width={w} height={62} rx={16} fill={fill} stroke={stroke} strokeWidth={4} />
          <text x={x} y={y + 9} textAnchor="middle" fontSize={34} fontWeight={900} fill={stroke} direction="ltr" unicodeBidi="isolate">{label}</text>
        </g>
      );
    };
    const arrow = (x1: number, y1: number, x2: number, y2: number, color: string, from: number, width = 14) => {
      const p = grow(from, 1.4);
      if (p <= 0) return null;
      const ex = x1 + (x2 - x1) * p;
      const ey = y1 + (y2 - y1) * p;
      const ang = Math.atan2(y2 - y1, x2 - x1);
      const hs = 34;
      const p1 = `${ex},${ey}`;
      const p2 = `${ex - hs * Math.cos(ang - 0.42)},${ey - hs * Math.sin(ang - 0.42)}`;
      const p3 = `${ex - hs * Math.cos(ang + 0.42)},${ey - hs * Math.sin(ang + 0.42)}`;
      return (
        <g filter="url(#arrowGlow)">
          <line x1={x1} y1={y1} x2={ex} y2={ey} stroke={color} strokeWidth={width} strokeLinecap="round" />
          {p > 0.85 && <polygon points={`${p1} ${p2} ${p3}`} fill={color} />}
        </g>
      );
    };
    const cart = (cx: number, cy: number, body = "#E0F2FE", label = "") => {
      const rot = (T * 90) % 360;
      const wheel = (wx: number) => (
        <g>
          <circle cx={wx} cy={cy + 78} r={36} fill="#0F172A" />
          <circle cx={wx} cy={cy + 78} r={27} fill="none" stroke="#475569" strokeWidth={5} />
          <circle cx={wx} cy={cy + 78} r={13} fill="#E2E8F0" stroke="#64748B" strokeWidth={3} />
          <line x1={wx - 26} y1={cy + 78} x2={wx + 26} y2={cy + 78} stroke="#94A3B8" strokeWidth={6} transform={`rotate(${rot} ${wx} ${cy + 78})`} />
          <line x1={wx} y1={cy + 52} x2={wx} y2={cy + 104} stroke="#94A3B8" strokeWidth={6} transform={`rotate(${rot} ${wx} ${cy + 78})`} />
        </g>
      );
      const dust = Array.from({ length: 6 }).map((_, i) => {
        const ph = (T * 0.9 + i / 6) % 1;
        return (
          <circle key={i} cx={cx - 165 - ph * 95} cy={cy + 96 - ph * 34} r={7 + ph * 15} fill="#CBD5E1" opacity={0.5 * (1 - ph)} />
        );
      });
      return (
        <g>
          <ellipse cx={cx} cy={cy + 116} rx={185} ry={20} fill="#0F172A" opacity={0.22} />
          {dust}
          <g filter="url(#softShadow)">
            <rect x={cx - 150} y={cy - 70} width={300} height={140} rx={24} fill={body === "#E0F2FE" ? "url(#cartG)" : body} stroke={dark} strokeWidth={7} />
            <rect x={cx - 150} y={cy - 70} width={300} height={40} rx={18} fill={accent} opacity={0.4} />
            <line x1={cx - 150} y1={cy - 6} x2={cx + 150} y2={cy - 6} stroke={dark} strokeWidth={3} opacity={0.35} />
            <line x1={cx - 50} y1={cy - 30} x2={cx - 50} y2={cy + 70} stroke={dark} strokeWidth={3} opacity={0.25} />
            <line x1={cx + 50} y1={cy - 30} x2={cx + 50} y2={cy + 70} stroke={dark} strokeWidth={3} opacity={0.25} />
            {[-128, 128].map((dx) =>
              [-48, 48].map((dy) => <circle key={`${dx}-${dy}`} cx={cx + dx} cy={cy + dy} r={7} fill="#F8FAFC" stroke={dark} strokeWidth={3} />)
            )}
            <path d={`M ${cx - 150} ${cy - 34} L ${cx - 196} ${cy - 62}`} stroke={dark} strokeWidth={10} strokeLinecap="round" />
            <circle cx={cx - 202} cy={cy - 66} r={13} fill={accent} stroke={dark} strokeWidth={4} />
          </g>
          {label ? <text x={cx} y={cy + 34} textAnchor="middle" fontSize={46} fontWeight={900} fill={dark} direction="ltr" unicodeBidi="isolate">{label}</text> : null}
          {wheel(cx - 92)}
          {wheel(cx + 92)}
        </g>
      );
    };
    const ground = (y = 520) => (
      <g>
        <rect x={24} y={y} width={960} height={64} rx={14} fill="url(#groundG)" />
        <rect x={24} y={y} width={960} height={7} rx={3} fill="#94A3B8" opacity={0.8} />
        {Array.from({ length: 9 }).map((_, i) => (
          <rect key={i} x={70 + i * 104 - ((T * 60) % 104)} y={y + 26} width={56} height={10} rx={5} fill="#F8FAFC" opacity={0.85} />
        ))}
      </g>
    );
    const defs = (
      <defs>
        <linearGradient id="skyG" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#BAE6FD" />
          <stop offset="55%" stopColor="#E0F2FE" />
          <stop offset="100%" stopColor="#F0F9FF" />
        </linearGradient>
        <linearGradient id="groundG" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#475569" />
          <stop offset="100%" stopColor="#1E293B" />
        </linearGradient>
        <linearGradient id="cartG" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="45%" stopColor="#E0F2FE" />
          <stop offset="100%" stopColor="#7DD3FC" />
        </linearGradient>
        <radialGradient id="sunG" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0%" stopColor="#FEF9C3" />
          <stop offset="70%" stopColor="#FDE68A" />
          <stop offset="100%" stopColor="#F59E0B" />
        </radialGradient>
        <filter id="softShadow" x="-30%" y="-30%" width="160%" height="160%">
          <feDropShadow dx="0" dy="10" stdDeviation="9" floodColor="#0C4A6E" floodOpacity="0.28" />
        </filter>
        <filter id="arrowGlow" x="-40%" y="-40%" width="180%" height="180%">
          <feDropShadow dx="0" dy="0" stdDeviation="6" floodColor="#0284C7" floodOpacity="0.45" />
        </filter>
      </defs>
    );
    const sky = (
      <g>
        {defs}
        <rect x={0} y={0} width={1008} height={728} fill="url(#skyG)" />
        <circle cx={962} cy={46} r={38} fill="#FDE68A" opacity={0.35} />
        <circle cx={962} cy={46} r={29} fill="url(#sunG)" stroke="#F59E0B" strokeWidth={5} />
        <path d="M0 470 Q 220 380 460 450 T 1008 430 L1008 620 L0 620 Z" fill="#A7F3D0" opacity={0.55} />
        <path d="M0 515 Q 300 445 560 500 T 1008 490 L1008 620 L0 620 Z" fill="#6EE7B7" opacity={0.45} />
        <g opacity={0.95}>
          <ellipse cx={170 + Math.sin(T * 0.4) * 18} cy={92} rx={92} ry={34} fill="#FFFFFF" />
          <ellipse cx={215 + Math.sin(T * 0.4) * 18} cy={74} rx={58} ry={30} fill="#FFFFFF" />
          <ellipse cx={700 + Math.cos(T * 0.33) * 22} cy={70} rx={76} ry={28} fill="#FFFFFF" opacity={0.9} />
          <ellipse cx={738 + Math.cos(T * 0.33) * 22} cy={54} rx={46} ry={24} fill="#FFFFFF" opacity={0.9} />
        </g>
      </g>
    );
    const wrap = (children: React.ReactNode) => {
      const camT = Math.max(0, T - stationStart);
      const zoom = 1;
      const panX = 0;
      const panY = 0;
      return (
        <svg direction="ltr" viewBox="0 0 1008 728" preserveAspectRatio="xMidYMid meet" style={{ width: "100%", height: "100%", direction: "ltr", display: "block" }}>
          <g transform="scale(1 1.1742)">{sky}</g>
          <g transform="scale(1 1.1742)"><g transform={`translate(${504 + panX} ${310 + panY}) scale(${zoom}) translate(-504 -310)`}>{children}</g></g>
        </svg>
      );
    };

    if (idx === 0) {
      const cx = 504 + Math.sin(T * 1.1) * 22;
      return wrap(
        <g>
          {ground()}
          {cart(cx, 392)}
          {arrow(cx - 330, 372, cx - 168, 372, "#16A34A", 0)}
          {arrow(cx + 330, 372, cx + 168, 372, "#DC2626", 0.68)}
          {chip(cx - 238, 300, "دفع", "#F0FDF4", "#15803D", 0.45, 150)}
          {chip(cx + 238, 300, "دفع عكسي", "#FEF2F2", "#B91C1C", 1.34, 210)}
          {arrow(cx - 120, 196, cx + 150, 196, "#0284C7", 7.19, 18)}
          {chip(cx + 8, 128, "المحصّلة", "#E0F2FE", "#0369A1", 7.73, 220)}
        </g>
      );
    }
    if (idx === 1) {
      const travel = ((T - 24.84) * 46) % 420;
      const cx = 300 + travel;
      return wrap(
        <g>
          {ground()}
          {cart(cx, 392)}
          {arrow(cx - 300, 372, cx - 168, 372, "#16A34A", 24.84)}
          {arrow(cx + 300, 372, cx + 168, 372, "#DC2626", 25.26)}
          {chip(504, 150, "ΣF = 0", "#E0F2FE", "#0369A1", 26.25, 240)}
          {chip(504, 244, "سرعة ثابتة", "#F0FDF4", "#15803D", 36.06, 260)}
          {Array.from({ length: 4 }).map((_, i) => (
            <line key={i} x1={cx - 210 - i * 8} y1={300 + i * 34} x2={cx - 300 - i * 8} y2={300 + i * 34} stroke="#7DD3FC" strokeWidth={8} strokeLinecap="round" opacity={0.8} />
          ))}
        </g>
      );
    }
    if (idx === 2) {
      const accel = grow(61.04, 6);
      const cx = 430 + accel * accel * 210;
      return wrap(
        <g>
          {ground()}
          {cart(cx, 392, "#E0F2FE", "m")}
          {chip(cx, 268, "m = 4 kg", "#FFFFFF", "#0369A1", 50.16, 230)}
          {arrow(cx + 168, 372, cx + 392, 372, "#16A34A", 53.68, 18)}
          {chip(cx + 300, 300, "20 N", "#F0FDF4", "#15803D", 53.68, 170)}
          {arrow(cx - 168, 430, cx - 292, 430, "#DC2626", 56.97, 12)}
          {chip(cx - 238, 486, "4 N", "#FEF2F2", "#B91C1C", 56.97, 150)}
          {arrow(cx - 90, 176, cx + 210, 176, "#0284C7", 61.04, 20)}
          {chip(cx + 60, 112, "F_net = 16 N", "#E0F2FE", "#0369A1", 61.04, 300)}
          {chip(800, 486, "a = 4 m/s²", "#FFFBEB", "#B45309", 65.13, 270)}
        </g>
      );
    }
    if (idx === 3) {
      const lift = 0.5 + 0.5 * Math.sin(T * 0.9);
      const by = 400 - lift * 90;
      return wrap(
        <g>
          <rect x={24} y={540} width={960} height={56} rx={14} fill="#334155" />
          <line x1={504} y1={70} x2={504} y2={by - 86} stroke="#475569" strokeWidth={9} strokeDasharray="18 10" />
          <circle cx={504} cy={70} r={42} fill="#E2E8F0" stroke={dark} strokeWidth={7} />
          <circle cx={504} cy={70} r={13} fill={dark} />
          <rect x={354} y={by - 86} width={300} height={172} rx={22} fill="#FEF3C7" stroke="#B45309" strokeWidth={7} />
          <text x={504} y={by + 16} textAnchor="middle" fontSize={46} fontWeight={900} fill="#92400E" direction="ltr" unicodeBidi="isolate">m</text>
          {chip(196, 320, "m = 10 kg", "#FFFFFF", "#0369A1", 69.88, 230)}
          {chip(800, 320, "a = 2 m/s²", "#FFFBEB", "#B45309", 72.3, 250)}
          {arrow(668, by - 40, 668, 448, "#DC2626", 78.52, 16)}
          {chip(668, 492, "W = 98 N", "#FEF2F2", "#B91C1C", 78.52, 240)}
          {arrow(330, by + 60, 330, by - 130, "#0284C7", 87.09, 16)}
          {chip(230, 120, "F_net = 20 N", "#E0F2FE", "#0369A1", 87.09, 300)}
          {chip(700, 152, "T = 118 N", "#F0FDF4", "#15803D", 94.37, 270)}
        </g>
      );
    }
    if (idx === 4) {
      return wrap(
        <g>
          {ground(540)}
          <rect x={354} y={250} width={300} height={190} rx={24} fill="#E0F2FE" stroke={dark} strokeWidth={7} />
          <circle cx={504} cy={345} r={20} fill={dark} />
          {arrow(504, 345, 830, 345, "#16A34A", 103.22)}
          {arrow(504, 345, 178, 345, "#DC2626", 104.89)}
          {arrow(504, 345, 504, 107.1, "#0284C7", 105.71)}
          {arrow(504, 345, 504, 520, "#B45309", 107.1)}
          {chip(504, 150, "مخطط الجسم الحر", "#FFFFFF", "#0369A1", 103.22, 340)}
          {chip(790, 470, "الاتجاه الموجب ←", "#F0FDF4", "#15803D", 109.21, 330)}
          {chip(230, 470, "اجمع بالإشارات", "#FFFBEB", "#B45309", 113.79, 300)}
          {grow(118.2, 0.68) > 0 && (
            <g opacity={grow(118.2, 0.68)}>
              <circle cx={504} cy={345} r={58} fill="#16A34A" stroke="#FFFFFF" strokeWidth={7} />
              <path d="M 472 346 L 496 372 L 542 318" fill="none" stroke="#FFFFFF" strokeWidth={15} strokeLinecap="round" strokeLinejoin="round" />
            </g>
          )}
        </g>
      );
    }
    if (idx === 5) {
      const push = Math.sin(T * 1.6) * 12;
      return wrap(
        <g>
          {ground()}
          {cart(300 + push, 392, "#E0F2FE")}
          {cart(708 - push, 392, "#FEF3C7")}
          {arrow(462, 330, 548, 330, "#16A34A", 126.32, 16)}
          {arrow(548, 420, 462, 420, "#DC2626", 128.11, 16)}
          {chip(300, 250, "الفعل", "#F0FDF4", "#15803D", 126.32, 180)}
          {chip(708, 250, "رد الفعل", "#FEF2F2", "#B91C1C", 128.11, 220)}
          {chip(504, 140, "جسمان مختلفان", "#E0F2FE", "#0369A1", 129.47, 330)}
          {chip(214, 176, "الكتلة kg", "#FFFFFF", "#0369A1", 138.69, 240)}
          {chip(786, 176, "الوزن N", "#FFFBEB", "#B45309", 141.8, 220)}
        </g>
      );
    }
    if (idx === 6) {
      const pulse = 1 + Math.sin(T * 3) * 0.06;
      return wrap(
        <g>
          {ground()}
          {cart(430, 392, "#E0F2FE", "m")}
          {chip(430, 262, "m = 6 kg", "#FFFFFF", "#0369A1", 148.72, 240)}
          {arrow(598, 372, 842, 372, "#16A34A", 151.26, 18)}
          {chip(730, 300, "30 N", "#F0FDF4", "#15803D", 151.26, 170)}
          {T < 156.8 ? (
            <g transform={`translate(504 150) scale(${pulse})`}>
              <circle cx={0} cy={0} r={62} fill="#FFFBEB" stroke="#D97706" strokeWidth={7} />
              <text x={0} y={30} textAnchor="middle" fontSize={84} fontWeight={900} fill="#B45309">؟</text>
            </g>
          ) : (
            chip(504, 150, "a = 5 m/s²", "#F0FDF4", "#15803D", 156.54, 300)
          )}
        </g>
      );
    }
    return wrap(
      <g>
        {ground()}
        {cart(504, 400)}
        {arrow(220, 330, 400, 330, "#16A34A", 160.59, 16)}
        {arrow(788, 330, 608, 330, "#DC2626", 162.14, 16)}
        {arrow(384, 196, 640, 196, "#0284C7", 163.42, 20)}
        {chip(504, 120, "ارسم ← اجمع ← احسب", "#E0F2FE", "#0369A1", 160.59, 430)}
        {grow(163.42, 0.68) > 0 && (
          <g opacity={grow(163.42, 0.68)}>
            <circle cx={504} cy={392} r={54} fill="#16A34A" stroke="#FFFFFF" strokeWidth={7} />
            <path d="M 474 394 L 496 418 L 540 366" fill="none" stroke="#FFFFFF" strokeWidth={14} strokeLinecap="round" strokeLinejoin="round" />
          </g>
        )}
      </g>
    );
  }

  // ===== الدوائر: ماء في أنابيب ومصباح يضيء، من طبيعة الدرس =====
  if (visualId === "circuit") {
    const backdrop = <g><rect x={0} y={0} width={1008} height={620} fill="url(#benchG)" /><rect x={0} y={0} width={1008} height={620} fill="url(#benchGrid)" />{Array.from({length:12}).map((_,i)=><circle key={i} cx={70+i*80} cy={52} r={7} fill="#0284C7" opacity={0.28} />)}<rect x={0} y={552} width={1008} height={68} fill="#0369A1" opacity={0.18} /><rect x={0} y={552} width={1008} height={8} fill="#0284C7" opacity={0.45} /><ellipse cx={504} cy={596} rx={430} ry={20} fill="#075985" opacity={0.16} /></g>;
    const pipe = (d: string) => <g><path d={d} fill="none" stroke="#075985" strokeWidth={46} strokeLinecap="round" strokeLinejoin="round" opacity={0.32} filter="url(#softShadow)" /><path d={d} fill="none" stroke="url(#pipeG)" strokeWidth={38} strokeLinecap="round" strokeLinejoin="round" opacity={0.5} /><path d={d} fill="none" stroke="url(#glassG)" strokeWidth={16} strokeLinecap="round" strokeLinejoin="round" opacity={0.75} /><path d={d} fill="none" stroke="#FFFFFF" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" opacity={0.85} strokeDasharray="3 26" strokeDashoffset={-T*46} /></g>;
    const wire = (d: string) => <g><path d={d} fill="none" stroke="#431407" strokeWidth={11} strokeLinecap="round" strokeLinejoin="round" opacity={0.55} /><path d={d} fill="none" stroke="url(#copperG)" strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" /></g>;
    const dots = (pts: [number, number][], speed = 0.14, count = 7, color = "#0284C7") => {
      // نقاط ماء تجري على مسار مغلق بسرعة ثابتة
      const segs: { a: [number, number]; b: [number, number]; len: number }[] = [];
      let total = 0;
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length];
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        segs.push({ a, b, len }); total += len;
      }
      return Array.from({ length: count }).map((_, i) => {
        let d = (((T * speed + i / count) % 1) + 1) % 1 * total;
        let x = pts[0][0], y = pts[0][1];
        for (const s of segs) {
          if (d <= s.len) { const f = s.len ? d / s.len : 0; x = s.a[0] + (s.b[0] - s.a[0]) * f; y = s.a[1] + (s.b[1] - s.a[1]) * f; break; }
          d -= s.len;
        }
        return <g key={i}><circle cx={x} cy={y} r={17} fill={color === "#0284C7" ? "url(#dotG)" : color} stroke="#FFFFFF" strokeWidth={4} filter="url(#softShadow)" /><circle cx={x - 5} cy={y - 6} r={5} fill="#FFFFFF" opacity={0.85} /></g>;
      });
    };
    const resistor = (x: number, y: number, label: string, from: number) => (
      <g opacity={grow(from, 0.5)} filter="url(#softShadow)">
        <line x1={x-118} y1={y} x2={x-82} y2={y} stroke="url(#copperG)" strokeWidth={9} strokeLinecap="round" />
        <line x1={x+82} y1={y} x2={x+118} y2={y} stroke="url(#copperG)" strokeWidth={9} strokeLinecap="round" />
        <rect x={x - 88} y={y - 46} width={176} height={92} rx={24} fill="url(#resistorG)" stroke="#92400E" strokeWidth={6} />
        <rect x={x - 88} y={y - 46} width={176} height={30} rx={15} fill="#FFFFFF" opacity={0.5} />
        {[-52,-18,18,52].map((dx,i)=><rect key={i} x={x+dx-9} y={y-46} width={18} height={92} fill={["#DC2626","#7C3AED","#0369A1","#B45309"][i]} opacity={0.82} />)}
        <path d={`M ${x - 62} ${y} l 20 -26 l 26 52 l 26 -52 l 26 52 l 20 -26`} fill="none" stroke="#451A03" strokeWidth={7} strokeLinejoin="round" />
        <circle cx={x-72} cy={y-30} r={7} fill="#FFFFFF" opacity={0.9} /><circle cx={x+72} cy={y+30} r={7} fill="#92400E" opacity={0.65} />
        <g><rect x={x - 64} y={y - 108} width={128} height={50} rx={15} fill="#FFFBEB" stroke="#D97706" strokeWidth={4} filter="url(#softShadow)" /><text x={x} y={y - 73} textAnchor="middle" fontSize={34} fontWeight={900} fill="#92400E" direction="ltr" unicodeBidi="isolate">{label}</text></g>
      </g>
    );
    const battery = (x: number, y: number, label: string, from: number) => (
      <g opacity={grow(from, 0.5)} filter="url(#softShadow)">
        <rect x={x - 62} y={y - 84} width={124} height={168} rx={20} fill="url(#batteryG)" stroke="#1E3A8A" strokeWidth={6} />
        <rect x={x - 62} y={y - 84} width={38} height={168} rx={18} fill="#FFFFFF" opacity={0.42} />
        <rect x={x - 26} y={y - 108} width={52} height={26} rx={8} fill="url(#metalG)" stroke="#334155" strokeWidth={4} />
        <rect x={x - 44} y={y - 58} width={88} height={54} rx={12} fill="#EFF6FF" opacity={0.9} />
        <text x={x} y={y - 16} textAnchor="middle" fontSize={46} fontWeight={900} fill="#1E3A8A">+</text>
        <text x={x} y={y + 34} textAnchor="middle" fontSize={30} fontWeight={900} fill="#FFFFFF">−</text>
        <rect x={x - 46} y={y + 44} width={92} height={30} rx={10} fill="#1E3A8A" opacity={0.88} />
        <text x={x} y={y + 67} textAnchor="middle" fontSize={25} fontWeight={900} fill="#FFFFFF" direction="ltr" unicodeBidi="isolate">{label}</text>
      </g>
    );
    const lamp = (x: number, y: number, glow: number, from: number) => (
      <g opacity={grow(from, 0.5)}>
        <circle cx={x} cy={y} r={96 + glow * 30} fill="#FDE68A" opacity={0.32 * glow} />
        <circle cx={x} cy={y} r={76 + glow * 14} fill="#FEF3C7" opacity={0.4 * glow} />
        {Array.from({ length: 12 }).map((_, i) => { const a = (i * Math.PI) / 6 + T * 0.45; return <line key={i} x1={x + Math.cos(a) * 72} y1={y + Math.sin(a) * 72} x2={x + Math.cos(a) * (94 + glow * 18)} y2={y + Math.sin(a) * (94 + glow * 18)} stroke="#F59E0B" strokeWidth={7} strokeLinecap="round" opacity={0.72 * glow} />; })}
        <circle cx={x} cy={y} r={60} fill="url(#lampG)" stroke="#92400E" strokeWidth={7} filter="url(#softShadow)" />
        <circle cx={x} cy={y} r={60} fill="url(#glassG)" opacity={0.55} />
        <ellipse cx={x-22} cy={y-26} rx={20} ry={12} fill="#FFFFFF" opacity={0.85} transform={`rotate(-28 ${x-22} ${y-26})`} />
        <path d={`M ${x - 28} ${y + 30} L ${x - 12} ${y - 8} L ${x} ${y + 18} L ${x + 12} ${y - 8} L ${x + 28} ${y + 30}`} fill="none" stroke="#92400E" strokeWidth={7} strokeLinejoin="round" strokeLinecap="round" />
        <rect x={x - 32} y={y + 54} width={64} height={36} rx={9} fill="url(#metalG)" stroke="#334155" strokeWidth={4} />
        {[0,1,2].map(i=><line key={i} x1={x-32} y1={y+64+i*9} x2={x+32} y2={y+64+i*9} stroke="#334155" strokeWidth={3} opacity={0.65} />)}
      </g>
    );
    const seriesLoop: [number, number][] = [[190, 150], [820, 150], [820, 470], [190, 470]];
    const pulse = 0.75 + 0.25 * Math.sin(T * 4);

    if (idx === 0) {
      // مشهد التوازي يظهر مع جملته عند 9.09 لا متأخرا عنها
      if (T >= 9.09) {
        const top0: [number, number][] = [[190, 310], [330, 310], [330, 160], [760, 160], [760, 310], [880, 310], [880, 500], [190, 500]];
        const bot0: [number, number][] = [[190, 310], [330, 310], [330, 420], [760, 420], [760, 310], [880, 310], [880, 500], [190, 500]];
        return wrap(<g>{backdrop}
          {pipe("M190 500 V310 H330 M330 160 H760 M330 420 H760 M760 310 H880 V500 H190")}
          {pipe("M330 160 V420 M760 160 V420")}
          {battery(190, 405, "V", 9.09)}{resistor(545, 160, "R₁", 9.4)}{resistor(545, 420, "R₂", 9.7)}
          {lamp(880, 405, pulse, 10.2)}{dots(top0, 0.09, 5)}{dots(bot0, 0.13, 8, "#16A34A")}
          <circle cx={330} cy={310} r={17} fill="#B45309" stroke="#FFFFFF" strokeWidth={5} />
          {chip(504, 80, "طرق تتفرع: الجهد نفسه", "#F0FDF4", "#15803D", 9.6, 500)}</g>);
      }
      return wrap(<g>{backdrop}
      {pipe("M190 150 H820 V470 H190 Z")}{wire("M190 150 H820 V470 H190 Z")}
      {battery(190, 310, "V", 0.4)}{resistor(470, 150, "R₁", 2.8)}{resistor(710, 150, "R₂", 4.5)}
      {lamp(820, 310, pulse, 6)}{dots(seriesLoop, 0.11, 8)}
      {chip(504, 540, "طريق واحد: التيار نفسه", "#E0F2FE", dark, 3, 440)}</g>);
    }
    if (idx === 1) return wrap(<g>{backdrop}
      {pipe("M190 150 H820 V470 H190 Z")}{wire("M190 150 H820 V470 H190 Z")}
      {battery(190, 310, "12 V", 31)}{resistor(450, 150, "4 Ω", 29)}{resistor(700, 150, "2 Ω", 30)}
      {lamp(820, 310, pulse, 33)}{dots(seriesLoop, 0.1, 8)}
      {chip(420, 300, "8 V", "#FFFBEB", "#B45309", 53, 170)}
      {chip(640, 300, "4 V", "#FFFBEB", "#B45309", 57, 170)}
      {chip(504, 545, "التيار نفسه في كل مكان", "#E0F2FE", dark, 45, 420)}</g>);
    if (idx === 2) {
      const top: [number, number][] = [[190, 310], [330, 310], [330, 160], [760, 160], [760, 310], [880, 310], [880, 500], [190, 500]];
      const bot: [number, number][] = [[190, 310], [330, 310], [330, 420], [760, 420], [760, 310], [880, 310], [880, 500], [190, 500]];
      return wrap(<g>{backdrop}
        {pipe("M190 500 V310 H330 M330 160 H760 M330 420 H760 M760 310 H880 V500 H190")}
        {pipe("M330 160 V420 M760 160 V420")}
        {wire("M190 500 V310 H330 M330 160 H760 M330 420 H760 M760 310 H880 V500 H190")}
        {battery(190, 405, "6 V", 80)}{resistor(545, 160, "6 Ω", 70)}{resistor(545, 420, "3 Ω", 71)}
        {lamp(880, 405, pulse, 74)}{dots(top, 0.09, 5)}{dots(bot, 0.13, 8, "#16A34A")}
        <circle cx={330} cy={310} r={17} fill="#B45309" stroke="#FFFFFF" strokeWidth={5} />
        {chip(504, 80, "3 A = 1 A + 2 A", "#E0F2FE", dark, 94, 420)}</g>);
    }
    if (idx === 3) return wrap(<g>{backdrop}
      {pipe("M190 150 H820 V470 H190 Z")}{wire("M190 150 H820 V470 H190 Z")}
      {battery(190, 310, "V", stationStart)}{resistor(545, 150, "R_eq", stationStart + 6)}
      {lamp(820, 310, pulse, stationStart + 10)}{dots(seriesLoop, 0.12, 8)}
      {chip(504, 545, "طريق أم طرق؟ ثم المكافئة", "#E0F2FE", dark, stationStart + 0.5, 500)}</g>);
    if (idx === 4) return wrap(<g>{backdrop}
      {pipe("M190 150 H820 V470 H190 Z")}{wire("M190 150 H820 V470 H190 Z")}
      {battery(190, 310, "V", stationStart)}{resistor(545, 150, "R", stationStart + 1)}
      {lamp(820, 310, pulse, stationStart + 2)}{dots(seriesLoop, 0.11, 9)}
      {chip(504, 300, "التيار لا يضيع", "#FEF2F2", "#B91C1C", 133, 380)}
      {chip(504, 545, "تقل الطاقة والجهد فقط", "#E0F2FE", dark, 138, 460)}</g>);
    if (idx === 5) {
      const top: [number, number][] = [[190, 310], [330, 310], [330, 170], [760, 170], [760, 310], [880, 310], [880, 500], [190, 500]];
      const bot: [number, number][] = [[190, 310], [330, 310], [330, 420], [760, 420], [760, 310], [880, 310], [880, 500], [190, 500]];
      return wrap(<g>{backdrop}
        {pipe("M190 500 V310 H330 M330 170 H760 M330 420 H760 M760 310 H880 V500 H190")}
        {pipe("M330 170 V420 M760 170 V420")}
        {battery(190, 405, "V", stationStart)}{resistor(545, 170, "10 Ω", 146)}{resistor(545, 420, "10 Ω", 147)}
        {lamp(880, 405, pulse, 148)}{dots(top, 0.11, 6)}{dots(bot, 0.11, 6, "#16A34A")}
        {T < 152.2 ? chip(504, 295, "؟", "#FFFBEB", "#B45309", 149, 160) : chip(504, 295, "R_eq = 5 Ω", "#F0FDF4", "#15803D", 152.3, 340)}</g>);
    }
    return wrap(<g>{backdrop}
      {pipe("M170 180 H470 V440 H170 Z")}{wire("M170 180 H470 V440 H170 Z")}
      {battery(170, 310, "V", stationStart)}{resistor(340, 180, "R", stationStart + 1)}{lamp(470, 310, pulse, stationStart + 2)}
      {dots([[170, 180], [470, 180], [470, 440], [170, 440]], 0.13, 6)}
      {pipe("M600 180 H900 M600 440 H900 M600 180 V440 M900 180 V440")}
      {resistor(750, 180, "R", stationStart + 3)}{resistor(750, 440, "R", stationStart + 4)}
      {dots([[600, 310], [750, 180], [900, 310], [750, 440]], 0.13, 6, "#16A34A")}
      {chip(320, 540, "التوالي: التيار ثابت", "#E0F2FE", dark, stationStart + 0.5, 360)}
      {chip(750, 540, "التوازي: الجهد ثابت", "#F0FDF4", "#15803D", stationStart + 3.5, 360)}</g>);
  }

  // ===== قدرات كمي: مشهد من طبيعة كل درس، أزرق القسم، حركة مستمرة =====
  if (visualId.startsWith("quant-")) {
    const v = visualId.slice(6);
    const ph = Math.min(1, dt / 6); // تقدم داخل المحطة
    const bob = Math.sin(T * 2.2) * 6;
    const flow = Array.from({ length: 7 }).map((_, i) => {
      const p = ((T * 0.14 + i / 7) % 1);
      return <circle key={i} cx={120 + p * 768} cy={548 + Math.sin(p * 12 + T * 3) * 10} r={11} fill="url(#dotG)" stroke="#FFFFFF" strokeWidth={3} opacity={0.9} />;
    });
    const backdrop = (<g>
      <rect x={0} y={0} width={1008} height={620} fill="url(#benchG)" />
      <rect x={0} y={0} width={1008} height={620} fill="url(#benchGrid)" />
      <circle cx={902} cy={92} r={46} fill="url(#lampG)" opacity={0.95} />
      <ellipse cx={220} cy={110} rx={120} ry={34} fill="#FFFFFF" opacity={0.85} />
      <ellipse cx={640} cy={84} rx={95} ry={27} fill="#FFFFFF" opacity={0.7} />
      <rect x={0} y={520} width={1008} height={100} fill="#1D4ED8" opacity={0.16} />
      <line x1={40} y1={520} x2={968} y2={520} stroke="#1D4ED8" strokeWidth={6} strokeLinecap="round" />
      {flow}
    </g>);
    const bar = (x: number, h: number, color: string, label: string) => (
      <g filter="url(#softShadow)">
        <rect x={x} y={520 - h * ph} width={110} height={h * ph} rx={16} fill={color} stroke="#FFFFFF" strokeWidth={4} />
        <rect x={x + 14} y={520 - h * ph + 12} width={26} height={Math.max(0, h * ph - 24)} rx={12} fill="#FFFFFF" opacity={0.35} />
        <text x={x + 55} y={496 - h * ph} textAnchor="middle" fontSize={36} fontWeight={900} fill="#1E3A8A">{label}</text>
      </g>);
    const balance = (tilt: number, left: string, right: string) => (
      <g filter="url(#softShadow)">
        <polygon points="504,500 448,560 560,560" fill="url(#metalG)" stroke="#475569" strokeWidth={4} />
        <rect x={492} y={300} width={24} height={210} rx={10} fill="url(#metalG)" stroke="#475569" strokeWidth={3} />
        <g transform={`rotate(${tilt * Math.sin(T * 1.6)} 504 300)`}>
          <line x1={210} y1={300} x2={798} y2={300} stroke="#334155" strokeWidth={14} strokeLinecap="round" />
          <line x1={230} y1={300} x2={180} y2={400} stroke="#64748B" strokeWidth={5} /><line x1={230} y1={300} x2={280} y2={400} stroke="#64748B" strokeWidth={5} />
          <line x1={778} y1={300} x2={728} y2={400} stroke="#64748B" strokeWidth={5} /><line x1={778} y1={300} x2={828} y2={400} stroke="#64748B" strokeWidth={5} />
          <path d="M140 400 A95 60 0 0 0 320 400 Z" fill="url(#copperG)" stroke="#7C2D12" strokeWidth={4} />
          <path d="M688 400 A95 60 0 0 0 868 400 Z" fill="url(#copperG)" stroke="#7C2D12" strokeWidth={4} />
          <text x={230} y={392} textAnchor="middle" fontSize={44} fontWeight={900} fill="#1E3A8A">{left}</text>
          <text x={778} y={392} textAnchor="middle" fontSize={44} fontWeight={900} fill="#1E3A8A">{right}</text>
        </g>
        <circle cx={504} cy={300} r={24} fill="url(#lampG)" stroke="#B45309" strokeWidth={5} />
      </g>);
    let main: React.ReactNode = null;
    if (v === "gat-percent") {
      // عينة معاد بناؤها بمعيار نيوتن والدوائر: مشهد حي يشرح بنفسه ويتطور كل محطة
      const shrink = 1 - 0.28 * Math.min(1, dt / 8);
      const phone = (x: number, y: number, s: number, price: string, color: string) => (
        <g transform={`translate(${x} ${y}) scale(${s})`} filter="url(#softShadow)">
          <rect x={-95} y={-190} width={190} height={380} rx={34} fill="#0F172A" stroke="#334155" strokeWidth={6} />
          <rect x={-78} y={-168} width={156} height={330} rx={22} fill="url(#glassG)" />
          <rect x={-78} y={-168} width={156} height={120} rx={22} fill={color} opacity={0.85} />
          <circle cx={0} cy={-108} r={34} fill="#FFFFFF" opacity={0.9} />
          <text x={0} y={30} textAnchor="middle" fontSize={44} fontWeight={900} fill="#1E3A8A">{price}</text>
          <text x={0} y={82} textAnchor="middle" fontSize={26} fontWeight={800} fill="#475569">من العملة</text>
          <circle cx={0} cy={132} r={17} fill="#E2E8F0" stroke="#94A3B8" strokeWidth={4} />
        </g>);
      const tag = (x: number, y: number, label: string, color: string, rot: number) => (
        <g transform={`translate(${x} ${y + bob}) rotate(${rot})`} filter="url(#softShadow)">
          <path d="M-120 -52 L70 -52 L130 0 L70 52 L-120 52 Z" fill={color} stroke="#FFFFFF" strokeWidth={5} />
          <circle cx={-88} cy={0} r={15} fill="#FFFFFF" stroke="#94A3B8" strokeWidth={4} />
          <text x={8} y={14} textAnchor="middle" fontSize={38} fontWeight={900} fill="#FFFFFF">{label}</text>
        </g>);
      const scenes = [
        <g>{phone(360, 320, 1, "١٠٠٠", "#2563EB")}{tag(720, 200, "−٢٠٪", "#DC2626", -8)}{tag(730, 360, "−١٠٪", "#F59E0B", 6)}
          <g transform={`translate(720 500) scale(${shrink})`}>{phone(0, 0, 0.42, "٧٢٠", "#059669")}</g></g>,
        <g>{phone(300, 320, 0.92, "٥٠٠", "#7C3AED")}{arrow(450, 300, 610, 300, "#DC2626", stationStart + 0.6)}
          {phone(760, 320, 0.72, "٢٧٠", "#059669")}{tag(560, 150, "−٤٠٪ ثم −١٠٪", "#DC2626", -5)}</g>,
        <g>{phone(320, 330, 0.85, "٨٠", "#38BDF8")}{arrow(480, 260, 640, 190, "#059669", stationStart + 0.6)}
          {phone(780, 260, 1, "١٠٠", "#2563EB")}{arrow(640, 380, 480, 440, "#DC2626", stationStart + 2)}
          {chip(504, 545, "الأساس مختلف فالنسبة مختلفة", "#FEF2F2", "#B91C1C", stationStart + 1, 620)}</g>,
        <g>{[0,1,2,3].map(i => <g key={i} transform={`translate(${220 + i * 190} ${470 - i * 85})`} filter="url(#softShadow)">
            <rect x={-82} y={-42} width={164} height={84} rx={20} fill={["#2563EB","#38BDF8","#7C3AED","#059669"][i]} stroke="#FFFFFF" strokeWidth={5} />
            <text x={0} y={14} textAnchor="middle" fontSize={36} fontWeight={900} fill="#FFFFFF">{["الأساس","النسبة","اضرب","تحقق"][i]}</text></g>)}
          <circle cx={180 + Math.min(1, dt / 10) * 620} cy={400 - Math.min(1, dt / 10) * 255} r={26} fill="url(#lampG)" stroke="#B45309" strokeWidth={5} /></g>,
        <g>{phone(360, 320, 0.95, "٢٠٠", "#2563EB")}{tag(720, 210, "+٥٠٪", "#059669", -8)}{tag(730, 380, "−٥٠٪", "#DC2626", 6)}
          {chip(720, 520, "كم تصبح؟", "#FFFBEB", "#B45309", stationStart + 0.5, 340)}</g>,
        <g>{phone(504, 320, 1.05, "٧٢٠", "#059669")}{tag(230, 170, "لا تجمع", "#DC2626", -10)}{tag(790, 170, "تتبع الأساس", "#2563EB", 8)}</g>,
      ];
      main = scenes[Math.min(idx, scenes.length - 1)];
    }
    else if (v === "gat-profit-loss") main = (<g>{bar(190, 300, "#2563EB", "١٠٠٪")}{bar(450, 240, "#38BDF8", "٨٠٪")}{bar(710, 180, "#F59E0B", "٦٠٪")}</g>);
    else if (v === "gat-ratio") {
      // الميزان يتطور: كفتان تتغير قيمهما وميلهما مع كل محطة
      const stages: [string, string, number, string][] = [
        ["٣", "٥", 3, "نسبة مقارنة بين كميتين"], ["٦", "١٠", 1, "بسط بالعامل نفسه"],
        ["٤", "٧", 5, "احذر جمع الطرفين"], ["٢", "٩", 2, "طردي أم عكسي؟"],
        ["٦×١٠", "٥×؟", 6, "حاصل الضرب ثابت"], ["٦٠", "١٢", 0, "النسبة ثابتة أو الضرب ثابت"],
      ];
      const s = stages[Math.min(idx, stages.length - 1)];
      main = (<g>{balance(s[2], s[0], s[1])}{chip(504, 140, s[3], "#EFF6FF", "#1D4ED8", stationStart + 0.4, 540)}</g>);
    }
    else if (v === "gat-algebra" || v === "gat-proportion") main = balance(v === "gat-proportion" ? 7 : 3, "س", "ص");
    else if (v === "gat-angles") main = (<g filter="url(#softShadow)"><line x1={120} y1={250} x2={900} y2={250} stroke="#2563EB" strokeWidth={16} strokeLinecap="round" /><line x1={120} y1={440} x2={900} y2={440} stroke="#2563EB" strokeWidth={16} strokeLinecap="round" /><line x1={330} y1={560} x2={700} y2={130} stroke="#F59E0B" strokeWidth={14} strokeLinecap="round" /><path d="M 520 250 A 90 90 0 0 0 470 185" fill="none" stroke="#DC2626" strokeWidth={9} /><path d="M 690 440 A 90 90 0 0 0 640 375" fill="none" stroke="#DC2626" strokeWidth={9} />{chip(610, 190, "زاويتان متساويتان", "#EFF6FF", "#1D4ED8", stationStart + 1, 420)}</g>);
    else if (v === "gat-sequences" || v === "gat-exponents") main = (<g>{[0,1,2,3,4].map(i => bar(130 + i * 165, v === "gat-exponents" ? 55 * Math.pow(1.75, i) : 90 + i * 72, ["#38BDF8","#2563EB","#1D4ED8","#7C3AED","#F59E0B"][i], ["١","٢","٣","٤","٥"][i]))}</g>);
    else if (v === "gat-speed") main = (<g filter="url(#softShadow)"><rect x={90} y={440} width={828} height={80} rx={18} fill="#334155" />{[0,1,2,3,4,5].map(i => <rect key={i} x={130 + i * 145 - ((T * 90) % 145)} y={474} width={82} height={12} rx={6} fill="#FDE68A" />)}<g transform={`translate(${120 + ph * 430} ${330 + bob * 0.4})`}><path d="M0 90 L40 30 L190 12 L300 34 L360 90 Z" fill="url(#batteryG)" stroke="#1E3A8A" strokeWidth={5} /><rect x={70} y={28} width={90} height={48} rx={12} fill="#E0F2FE" /><rect x={178} y={28} width={90} height={48} rx={12} fill="#E0F2FE" /><circle cx={82} cy={98} r={34} fill="#0F172A" stroke="#E2E8F0" strokeWidth={8} /><circle cx={292} cy={98} r={34} fill="#0F172A" stroke="#E2E8F0" strokeWidth={8} /></g>{chip(504, 150, "المسافة = السرعة × الزمن", "#EFF6FF", "#1D4ED8", stationStart + 1, 560)}</g>);
    else if (v === "gat-average" || v === "gat-data-charts") main = (<g>{bar(170, 300, "#38BDF8", "أ")}{bar(360, 170, "#2563EB", "ب")}{bar(550, 390, "#7C3AED", "ج")}{bar(740, 240, "#F59E0B", "د")}<line x1={110} y1={520 - 275 * ph} x2={910} y2={520 - 275 * ph} stroke="#DC2626" strokeWidth={8} strokeDasharray="22 14" /></g>);
    else if (v === "gat-triangles") main = (<g filter="url(#softShadow)"><rect x={760} y={130} width={90} height={390} fill="url(#resistorG)" stroke="#B45309" strokeWidth={5} /><polygon points="240,520 760,520 760,190" fill="#DBEAFE" stroke="#1D4ED8" strokeWidth={10} strokeLinejoin="round" /><rect x={700} y={460} width={60} height={60} fill="none" stroke="#DC2626" strokeWidth={7} />{chip(470, 430, "الوتر", "#EFF6FF", "#1D4ED8", stationStart + 1, 240)}</g>);
    else if (v === "gat-fractions") main = (<g filter="url(#softShadow)"><circle cx={504} cy={320} r={205} fill="url(#resistorG)" stroke="#B45309" strokeWidth={10} />{[0,60,120,180,240,300].map(a => <line key={a} x1={504} y1={320} x2={504 + 205 * Math.cos(a * Math.PI / 180)} y2={320 + 205 * Math.sin(a * Math.PI / 180)} stroke="#B45309" strokeWidth={7} />)}<path d={`M504 320 L709 320 A205 205 0 0 1 ${504 + 205 * Math.cos((60 + ph * 60) * Math.PI / 180)} ${320 + 205 * Math.sin((60 + ph * 60) * Math.PI / 180)} Z`} fill="#2563EB" opacity={0.75} /></g>);
    else if (v === "gat-circles") main = (<g filter="url(#softShadow)"><g transform={`rotate(${T * 55} 504 320)`}><circle cx={504} cy={320} r={195} fill="url(#glassG)" stroke="#1D4ED8" strokeWidth={16} />{[0,45,90,135].map(a => <line key={a} x1={504 - 185 * Math.cos(a * Math.PI / 180)} y1={320 - 185 * Math.sin(a * Math.PI / 180)} x2={504 + 185 * Math.cos(a * Math.PI / 180)} y2={320 + 185 * Math.sin(a * Math.PI / 180)} stroke="#38BDF8" strokeWidth={9} />)}</g><circle cx={504} cy={320} r={30} fill="url(#lampG)" stroke="#B45309" strokeWidth={5} /><line x1={504} y1={320} x2={690} y2={320} stroke="#DC2626" strokeWidth={9} /></g>);
    else if (v === "gat-geometry-areas" || v === "gat-polygons") main = (<g filter="url(#softShadow)">{Array.from({length:24}).map((_,i)=><rect key={i} x={250+(i%6)*88} y={180+Math.floor(i/6)*88} width={80} height={80} rx={10} fill={i%3?"#BFDBFE":"#93C5FD"} stroke="#1D4ED8" strokeWidth={4} opacity={0.35+0.65*Math.min(1,ph*2-i*0.03)} />)}{chip(504, 110, v === "gat-polygons" ? "قسمه إلى مثلثات" : "وحدات مربعة تملأ السطح", "#EFF6FF", "#1D4ED8", stationStart + 1, 520)}</g>);
    else if (v === "gat-counting") main = (<g filter="url(#softShadow)">{[0,1,2].map(i=><g key={i}><line x1={504} y1={150} x2={250+i*254} y2={330} stroke="#2563EB" strokeWidth={10} strokeLinecap="round" /><circle cx={250+i*254} cy={345} r={42} fill="url(#dotG)" stroke="#FFFFFF" strokeWidth={5} />{[0,1].map(j=><g key={j}><line x1={250+i*254} y1={387} x2={190+i*254+j*120} y2={480} stroke="#38BDF8" strokeWidth={8} /><circle cx={190+i*254+j*120} cy={495} r={28} fill="#F59E0B" stroke="#FFFFFF" strokeWidth={4} /></g>)}</g>)}<circle cx={504} cy={135} r={48} fill="url(#lampG)" stroke="#B45309" strokeWidth={5} /></g>);
    else if (v === "gat-inequalities") main = (<g filter="url(#softShadow)"><line x1={110} y1={350} x2={910} y2={350} stroke="#334155" strokeWidth={10} strokeLinecap="round" /><rect x={504} y={322} width={406 * ph} height={56} rx={28} fill="#2563EB" opacity={0.55} /><circle cx={504} cy={350} r={34} fill="#FFFFFF" stroke="#DC2626" strokeWidth={9} />{[0,1,2,3,4,5,6].map(i=><g key={i}><line x1={160+i*115} y1={325} x2={160+i*115} y2={375} stroke="#334155" strokeWidth={6} /><text x={160+i*115} y={440} textAnchor="middle" fontSize={36} fontWeight={900} fill="#1E3A8A">{["-٣","-٢","-١","٠","١","٢","٣"][i]}</text></g>)}{chip(700, 210, "س أكبر من صفر", "#EFF6FF", "#1D4ED8", stationStart + 1, 420)}</g>);
    else if (v === "gat-work-rates") main = (<g filter="url(#softShadow)">{Array.from({length:18}).map((_,i)=><rect key={i} x={300+(i%6)*72+(Math.floor(i/6)%2)*36} y={470-Math.floor(i/6)*62} width={68} height={56} rx={8} fill="#F59E0B" stroke="#92400E" strokeWidth={4} opacity={Math.min(1,ph*2.2-i*0.07)} />)}<circle cx={215} cy={330+bob} r={42} fill="#FDE68A" stroke="#B45309" strokeWidth={5} /><rect x={178} y={372+bob} width={74} height={130} rx={26} fill="#2563EB" /><circle cx={810} cy={330-bob} r={42} fill="#FDE68A" stroke="#B45309" strokeWidth={5} /><rect x={773} y={372-bob} width={74} height={130} rx={26} fill="#059669" /></g>);
    else if (v === "gat-mixtures") main = (<g filter="url(#softShadow)"><path d="M250 150 L330 150 L355 470 Q504 530 653 470 L678 150 L758 150 L790 500 Q504 590 218 500 Z" fill="url(#glassG)" stroke="#0284C7" strokeWidth={7} /><path d={`M245 ${470-ph*170} Q504 ${530-ph*170} 763 ${470-ph*170} L775 500 Q504 580 233 500 Z`} fill="#38BDF8" opacity={0.75} /><circle cx={400} cy={430-ph*90} r={20} fill="#FFFFFF" opacity={0.8} /><circle cx={590} cy={460-ph*120} r={15} fill="#FFFFFF" opacity={0.8} />{chip(504, 105, "المادة محفوظة عند الخلط", "#EFF6FF", "#1D4ED8", stationStart + 1, 540)}</g>);
    else main = balance(3, "س", "ص");
    return wrap(<g>{backdrop}{main}</g>);
  }
  // ===== الكهروضوئي: أحمر قوي لا يحرّر وبنفسجي ضعيف يحرّر =====
  const plate = (y = 470) => (
    <g>
      <rect x={110} y={y} width={788} height={92} rx={18} fill="url(#metalG)" stroke="#334155" strokeWidth={6} />
      {Array.from({ length: 9 }).map((_, i) => (
        <g key={i}>
          <circle cx={175 + i * 82} cy={y + 46} r={17} fill="#2563EB" stroke="#FFFFFF" strokeWidth={4} />
          <text x={175 + i * 82} y={y + 54} textAnchor="middle" fontSize={22} fontWeight={900} fill="#FFFFFF">−</text>
        </g>
      ))}
      <text x={504} y={y + 132} textAnchor="middle" fontSize={34} fontWeight={900} fill="#334155">سطح المعدن</text>
    </g>
  );
  const rays = (color: string, count: number, from: number, xStart = 190, weak = false) => {
    const p = grow(from, 1.4);
    if (p <= 0) return null;
    return Array.from({ length: count }).map((_, i) => {
      const spacing = Math.min(weak ? 130 : 78, (900 - xStart) / Math.max(1, count - 1));
      const x = xStart + i * spacing;
      const wob = Math.sin(T * 7 + i * 1.7) * (weak ? 7 : 13);
      const y2 = 120 + (455 - 120) * p;
      return (
        <g key={i} opacity={weak ? 0.75 : 1}>
          <path d={`M ${x} 110 q ${wob} 85 0 170 q ${-wob} 85 0 ${Math.max(0, y2 - 280)}`} fill="none" stroke={color} strokeWidth={weak ? 8 : 13} strokeLinecap="round" />
          <circle cx={x} cy={y2} r={weak ? 13 : 19} fill={color} stroke="#FFFFFF" strokeWidth={4} />
        </g>
      );
    });
  };
  const electrons = (from: number, count = 5, speed = 1, xStart = 240) => {
    if (T < from) return null;
    return Array.from({ length: count }).map((_, i) => {
      const ph = ((T - from) * 0.32 * speed + i / count) % 1;
      const espacing = Math.min(120, (820 - xStart) / Math.max(1, count - 1));
      const x = xStart + i * espacing + ph * 60;
      const y = 455 - ph * 300;
      return (
        <g key={i} opacity={1 - ph * 0.55}>
          <circle cx={x} cy={y} r={24} fill="#2563EB" stroke="#FFFFFF" strokeWidth={5} />
          <text x={x} y={y + 9} textAnchor="middle" fontSize={26} fontWeight={900} fill="#FFFFFF">e⁻</text>
        </g>
      );
    });
  };
  if (idx === 0) return wrap(<g>{plate()}
    {T < 6.6 ? <g>{rays("#DC2626", 9, 1.2)}{chip(504, 70, "أحمر قوي: لا إلكترونات", "#FEF2F2", "#B91C1C", 3.5, 500)}</g>
             : <g>{rays("#7C3AED", 4, 6.8, 300, true)}{electrons(8.4, 4, 1, 330)}{chip(504, 70, "بنفسجي ضعيف: تنطلق فوراً", "#F5F3FF", "#6D28D9", 8.2, 540)}</g>}</g>);
  if (idx === 1) return wrap(<g>{plate()}
    {T < 58.6 ? <g>{rays("#DC2626", 6, 51, 300)}{chip(504, 80, "1.5 eV < Φ = 2 eV", "#FEF2F2", "#B91C1C", 52, 460)}</g>
              : <g>{rays("#7C3AED", 4, 59, 320, true)}{electrons(61.5, 4, 0.8, 350)}{chip(504, 80, "KE_max = 3 − 2 = 1 eV", "#F5F3FF", "#6D28D9", 62, 520)}</g>}</g>);
  if (idx === 2) return wrap(<g>{plate()}
    {T < 80 ? <g>{rays("#7C3AED", 3, 68.5, 360, true)}{electrons(70.5, 3, 1.7, 380)}{chip(504, 80, "تردد أعلى: إلكترون أسرع", "#F5F3FF", "#6D28D9", 70, 520)}</g>
            : <g>{rays("#7C3AED", 8, 80.5, 210, true)}{electrons(82.5, 8, 1, 210)}{chip(504, 80, "شدة مضاعفة: عدد مضاعف", "#E0F2FE", dark, 84, 540)}</g>}</g>);
  if (idx === 3) return wrap(<g>{plate()}
    {rays("#7C3AED", 4, stationStart + 1, 320, true)}{electrons(stationStart + 3, 4, 1, 350)}
    {chip(504, 80, "قارن بالعتبة أولاً", "#E0F2FE", dark, stationStart + 0.5, 440)}</g>);
  if (idx === 4) return wrap(<g>{plate()}
    {T < 123 ? <g>{rays("#DC2626", 10, stationStart + 0.4, 170)}{chip(504, 80, "الشدة لا تعوّض التردد", "#FEF2F2", "#B91C1C", stationStart + 1, 500)}</g>
             : <g>{rays("#7C3AED", 4, 124, 320, true)}{electrons(128, 5, 1.4, 330)}{chip(504, 80, "الانبعاث فوري بلا انتظار", "#F5F3FF", "#6D28D9", 130, 520)}</g>}</g>);
  if (idx === 5) return wrap(<g>{plate()}
    {rays("#F59E0B", 5, 141, 300, true)}
    {T < 151.5 ? chip(504, 80, "Φ = 2.5 eV  ,  E = 2 eV  ؟", "#FFFBEB", "#B45309", 143, 560)
               : chip(504, 80, "لا انبعاث: دون العتبة", "#FEF2F2", "#B91C1C", 151.6, 500)}</g>);
  return wrap(<g>{plate()}
    {rays("#7C3AED", 5, stationStart + 0.4, 280, true)}{electrons(stationStart + 2, 5, 1.1, 300)}
    {chip(320, 80, "التردد: هل وكم", "#F5F3FF", "#6D28D9", stationStart + 0.5, 380)}
    {chip(710, 80, "الشدة: كم عدداً", "#E0F2FE", dark, stationStart + 3.5, 380)}</g>);
};
