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
      <svg direction="ltr" viewBox="0 0 880 460" style={{ width: "100%", height: "100%", direction: "ltr", display: "block" }}>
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
      <svg direction="ltr" viewBox="0 0 880 460" style={{ width: "100%", height: "100%", direction: "ltr", display: "block" }}>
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
        <rect x={0} y={0} width={1008} height={620} fill="url(#skyG)" />
        <circle cx={900} cy={86} r={58} fill="#FDE68A" opacity={0.35} />
        <circle cx={900} cy={86} r={46} fill="url(#sunG)" stroke="#F59E0B" strokeWidth={5} />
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
        <svg direction="ltr" viewBox="0 0 1008 620" preserveAspectRatio="xMidYMid meet" style={{ width: "100%", height: "100%", direction: "ltr", display: "block" }}>
          {sky}
          <g transform={`translate(${504 + panX} ${310 + panY}) scale(${zoom}) translate(-504 -310)`}>{children}</g>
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
          {chip(788, 120, "T = 118 N", "#F0FDF4", "#15803D", 94.37, 270)}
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
          {chip(206, 150, "الكتلة kg", "#FFFFFF", "#0369A1", 138.69, 240)}
          {chip(802, 150, "الوزن N", "#FFFBEB", "#B45309", 141.8, 220)}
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

  // 4. الدوائر الكهربائية
  if (visualId === "circuit") {
    const flow = (dt * 120) % 520;
    return (
      <svg direction="ltr" viewBox="0 0 880 460" style={{ width: "100%", height: "100%", direction: "ltr", display: "block" }}>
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
    <svg direction="ltr" viewBox="0 0 880 460" style={{ width: "100%", height: "100%", direction: "ltr", display: "block" }}>
      <rect x="120" y="320" width="640" height="75" rx="14" fill="#CBD5E1" stroke="#334155" strokeWidth="5" />
      <text x="440" y="368" textAnchor="middle" fontSize="32" fontWeight="900" fill="#0F172A">سطح المعدن (Φ)</text>
      <line x1="200" y1="70" x2={200 + 210 * Math.min(1, hit)} y2={70 + 245 * Math.min(1, hit)} stroke="#7C3AED" strokeWidth="9" strokeDasharray="16 10" />
      <text x="235" y="140" fontSize="28" fontWeight="900" fill="#6D28D9">فوتون (hf)</text>
      <circle cx={430 + eMove} cy={315 - eMove * 0.85} r="22" fill="#2563EB" stroke="#FFFFFF" strokeWidth="4" />
      <text x={430 + eMove} y={324 - eMove * 0.85} textAnchor="middle" fontSize="26" fontWeight="900" fill="#FFFFFF">e⁻</text>
    </svg>
  );
};