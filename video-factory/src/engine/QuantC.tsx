import React from "react";
import { QCtx, C, PALETTE, Chip, Arrow, StationMark, Bar3D, Balance, Person } from "./QuantKit";

// مشاهد كمية مخصصة: الأسس، المساحات، العدّ، المتباينات، البيانات
// كل درس ست محطات مختلفة التكوين: استعارة، مثال، فخ، خطوات، اختبار، خلاصة

const cl = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const fade = (ctx: QCtx, d = 0) => cl((ctx.dt - d) / 0.5);
const grow = (ctx: QCtx, d = 0, dur = 1.4) => { const p = cl((ctx.dt - d) / dur); return 1 - (1 - p) * (1 - p); };
const pop = (ctx: QCtx, d = 0) => { const p = cl((ctx.dt - d) / 0.55); if (p <= 0) return 0; const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2); };
const pulse = (ctx: QCtx, amp = 0.045) => 1 + amp * Math.sin(ctx.ph * Math.PI * 2 + ctx.T * 2.2);

const Txt: React.FC<{ x: number; y: number; s: string; size?: number; color?: string; anchor?: "middle" | "start" | "end" }> =
  ({ x, y, s, size = 34, color = C.deep, anchor = "middle" }) => (
    <text x={x} y={y} textAnchor={anchor} fontSize={size} fontWeight={900} fill={color}
      stroke="#FFFFFF" strokeWidth={4} style={{ paintOrder: "stroke" }}>{s}</text>);

// معادلة برموز مرتبة من اليمين لليسار حتى لا تنقلب في العرض
const Eq: React.FC<{ x: number; y: number; tokens: string[]; size?: number; color?: string; gap?: number }> =
  ({ x, y, tokens, size = 42, color = C.deep, gap = 62 }) => (
    <g>{tokens.map((t, i) => (
      <Txt key={i} x={x + ((tokens.length - 1) / 2 - i) * gap} y={y} s={t} size={size} color={color} />
    ))}</g>);

const Pill: React.FC<{ x: number; y: number; s: string; color?: string; w?: number; ctx: QCtx; delay?: number }> =
  ({ x, y, s, color = C.blue, w = 250, ctx, delay = 0.5 }) => {
    const p = pop(ctx, delay); if (p <= 0) return null;
    return (<g transform={`translate(${x} ${y}) scale(${p})`} filter="url(#qShadow)">
      <rect x={-w / 2} y={-30} width={w} height={60} rx={30} fill="#FFFFFF" stroke={color} strokeWidth={5} />
      <Txt x={0} y={12} s={s} size={30} color={color} /></g>);
  };

const Orb: React.FC<{ x: number; y: number; r: number; s?: string; fill?: string; ctx: QCtx; delay?: number; tcol?: string }> =
  ({ x, y, r, s, fill = "url(#qBall)", ctx, delay = 0, tcol = "#FFFFFF" }) => {
    const p = pop(ctx, delay); if (p <= 0) return null;
    const yy = y + Math.sin(ctx.T * 2.6 + x * 0.02) * 5;
    return (<g transform={`translate(${x} ${yy}) scale(${p * pulse(ctx, 0.03)})`} filter="url(#qShadow)">
      <circle r={r} fill={fill} stroke="#FFFFFF" strokeWidth={5} />
      <ellipse cx={-r * 0.34} cy={-r * 0.42} rx={r * 0.34} ry={r * 0.18} fill="#FFFFFF" opacity={0.75} transform="rotate(-24)" />
      {s && <Txt x={0} y={r * 0.36} s={s} size={r * 0.95} color={tcol} />}</g>);
  };

const Cube: React.FC<{ x: number; y: number; s: number; fill?: string; label?: string; ctx: QCtx; delay?: number }> =
  ({ x, y, s, fill = "url(#qGlass)", label, ctx, delay = 0 }) => {
    const p = pop(ctx, delay); if (p <= 0) return null; const d = s * 0.34;
    return (<g transform={`translate(${x} ${y}) scale(${p})`} filter="url(#qShadow)">
      <polygon points={`${-s / 2},${-s / 2} ${-s / 2 + d},${-s / 2 - d} ${s / 2 + d},${-s / 2 - d} ${s / 2},${-s / 2}`} fill="#FFFFFF" opacity={0.65} stroke="#FFFFFF" strokeWidth={3} />
      <polygon points={`${s / 2},${-s / 2} ${s / 2 + d},${-s / 2 - d} ${s / 2 + d},${s / 2 - d} ${s / 2},${s / 2}`} fill={C.deep} opacity={0.45} stroke="#FFFFFF" strokeWidth={3} />
      <rect x={-s / 2} y={-s / 2} width={s} height={s} rx={12} fill={fill} stroke="#FFFFFF" strokeWidth={5} />
      <rect x={-s / 2 + 10} y={-s / 2 + 10} width={s * 0.24} height={s - 20} rx={9} fill="#FFFFFF" opacity={0.4} />
      {label && <Txt x={0} y={s * 0.22} s={label} size={s * 0.58} color={C.deep} />}</g>);
  };

const Panel: React.FC<{ x: number; y: number; w: number; h: number; stroke: string; fill?: string; ctx: QCtx; delay?: number }> =
  ({ x, y, w, h, stroke, fill = "#FFFFFF", ctx, delay = 0.15 }) => (
    <g opacity={fade(ctx, delay)} filter="url(#qShadow)">
      <rect x={x} y={y} width={w} height={h} rx={26} fill={fill} fillOpacity={0.88} stroke={stroke} strokeWidth={6} />
      <rect x={x + 12} y={y + 12} width={w - 24} height={44} rx={20} fill="url(#qGlass)" opacity={0.55} /></g>);

const Sign: React.FC<{ x: number; y: number; s: string; ctx: QCtx; delay?: number }> = ({ x, y, s, ctx, delay = 0.7 }) => {
  const p = pop(ctx, delay); if (p <= 0) return null;
  return (<g transform={`translate(${x} ${y}) rotate(${Math.sin(ctx.T * 1.8) * 2.5}) scale(${p})`} filter="url(#qShadow)">
    <rect x={-11} y={18} width={22} height={86} rx={8} fill="url(#qWood)" stroke="#92400E" strokeWidth={3} />
    <rect x={-118} y={-42} width={236} height={66} rx={16} fill="url(#qWood)" stroke="#92400E" strokeWidth={5} />
    <Txt x={0} y={3} s={s} size={31} color="#FFFBEB" /></g>);
};

const Gift: React.FC<{ x: number; y: number; s: number; label: string; ctx: QCtx }> = ({ x, y, s, label, ctx }) => {
  const shake = Math.sin(ctx.T * 7) * 2.2 * cl(ctx.dt / 1.5);
  return (<g transform={`translate(${x} ${y + ctx.bob * 0.6}) rotate(${shake}) scale(${pop(ctx, 0.2)})`} filter="url(#qShadow)">
    <ellipse cx={0} cy={s * 0.62} rx={s * 0.72} ry={16} fill={C.deep} opacity={0.25} />
    <rect x={-s / 2} y={-s * 0.32} width={s} height={s * 0.92} rx={16} fill="url(#qCopper)" stroke="#7C2D12" strokeWidth={5} />
    <rect x={-s / 2 - 14} y={-s * 0.58} width={s + 28} height={s * 0.34} rx={14} fill="url(#qSun)" stroke="#B45309" strokeWidth={5} />
    <rect x={-16} y={-s * 0.58} width={32} height={s * 1.18} fill={C.violet} opacity={0.92} />
    <path d={`M0 ${-s * 0.58} C ${-s * 0.55} ${-s * 1.05}, ${-s * 0.6} ${-s * 0.4}, 0 ${-s * 0.52} C ${s * 0.6} ${-s * 0.4}, ${s * 0.55} ${-s * 1.05}, 0 ${-s * 0.58}`} fill="none" stroke={C.violet} strokeWidth={15} strokeLinecap="round" />
    <rect x={-s * 0.36} y={-s * 0.05} width={s * 0.72} height={54} rx={14} fill="#FFFFFF" stroke={C.violet} strokeWidth={4} />
    <Txt x={0} y={s * 0.13} s={label} size={34} color={C.violet} /></g>);
};

const Balloon: React.FC<{ x: number; y: number; s: string; color: string; ctx: QCtx; delay?: number }> =
  ({ x, y, s, color, ctx, delay = 0.8 }) => {
    const p = pop(ctx, delay); if (p <= 0) return null;
    const yy = y + Math.sin(ctx.T * 2.2 + x) * 9;
    return (<g opacity={fade(ctx, delay)} filter="url(#qShadow)">
      <path d={`M${x} ${yy + 78} q ${Math.sin(ctx.T * 3 + x) * 22} 70 0 150`} fill="none" stroke="#64748B" strokeWidth={4} strokeDasharray="8 9" />
      <g transform={`translate(${x} ${yy}) scale(${p})`}>
        <ellipse rx={74} ry={86} fill={color} stroke="#FFFFFF" strokeWidth={6} />
        <ellipse cx={-26} cy={-36} rx={22} ry={34} fill="#FFFFFF" opacity={0.5} transform="rotate(-18)" />
        <polygon points="-13,84 13,84 0,106" fill={color} stroke="#FFFFFF" strokeWidth={3} />
        <Txt x={0} y={22} s={s} size={58} color="#FFFFFF" /></g></g>);
  };

const Sparkles: React.FC<{ ctx: QCtx; n?: number }> = ({ ctx, n = 9 }) => (
  <g>{Array.from({ length: n }).map((_, i) => {
    const x = 90 + ((i * 173) % 830), y = 105 + ((i * 97) % 360);
    const r = 7 + 6 * (0.5 + 0.5 * Math.sin(ctx.T * 3.4 + i * 1.7));
    return <path key={i} d={`M${x} ${y - r * 1.7} L${x + r * 0.45} ${y - r * 0.45} L${x + r * 1.7} ${y} L${x + r * 0.45} ${y + r * 0.45} L${x} ${y + r * 1.7} L${x - r * 0.45} ${y + r * 0.45} L${x - r * 1.7} ${y} L${x - r * 0.45} ${y - r * 0.45} Z`}
      fill={PALETTE[i % PALETTE.length]} opacity={0.8} />;
  })}</g>);

// درجات خشبية صاعدة من اليسار لليمين تحت أرقام المحطة الثالثة
const Steps: React.FC<{ ctx: QCtx; labels: string[] }> = ({ ctx, labels }) => (
  <g>{[0, 1, 2].map(i => {
    const x = 76 + i * 312, top = 428 - i * 92, g = grow(ctx, 0.15 + i * 0.35, 0.9);
    return (<g key={i} filter="url(#qShadow)">
      <rect x={x} y={520 - (520 - top) * g} width={252} height={(520 - top) * g} rx={16} fill="url(#qWood)" stroke="#92400E" strokeWidth={5} />
      <rect x={x} y={520 - (520 - top) * g} width={252} height={20} rx={10} fill="#FDE68A" opacity={0.85} />
      {g > 0.85 && <Txt x={x + 126} y={492} s={labels[i]} size={31} color="#FFFBEB" />}</g>);
  })}</g>);

const Shirt: React.FC<{ x: number; y: number; color: string; s?: number }> = ({ x, y, color, s = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} filter="url(#qShadow)">
    <path d="M-34 -44 L-72 -16 L-46 12 L-34 2 L-34 52 L34 52 L34 2 L46 12 L72 -16 L34 -44 Q0 -22 -34 -44 Z"
      fill={color} stroke="#FFFFFF" strokeWidth={5} strokeLinejoin="round" />
    <path d="M-34 -44 Q0 -22 34 -44 Q0 -34 -34 -44" fill="#FFFFFF" opacity={0.55} /></g>);

const Pants: React.FC<{ x: number; y: number; color: string; s?: number }> = ({ x, y, color, s = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} filter="url(#qShadow)">
    <path d="M-36 -52 L36 -52 L46 56 L14 56 L0 -8 L-14 56 L-46 56 Z" fill={color} stroke="#FFFFFF" strokeWidth={5} strokeLinejoin="round" />
    <rect x={-36} y={-52} width={72} height={16} fill="#FFFFFF" opacity={0.5} /></g>);

const Apple: React.FC<{ x: number; y: number; r: number; color: string; ctx: QCtx; delay?: number }> =
  ({ x, y, r, color, ctx, delay = 0 }) => {
    const p = pop(ctx, delay); if (p <= 0) return null;
    return (<g transform={`translate(${x} ${y + Math.sin(ctx.T * 2.8 + x) * 4}) scale(${p})`} filter="url(#qShadow)">
      <path d={`M0 ${-r * 0.75} q 4 ${-r * 0.4} ${r * 0.42} ${-r * 0.52}`} fill="none" stroke="#92400E" strokeWidth={7} strokeLinecap="round" />
      <ellipse cx={r * 0.42} cy={-r * 0.92} rx={r * 0.4} ry={r * 0.18} fill={C.green} transform="rotate(-24)" />
      <circle cy={r * 0.12} r={r} fill={color} stroke="#FFFFFF" strokeWidth={5} />
      <ellipse cx={-r * 0.36} cy={-r * 0.2} rx={r * 0.26} ry={r * 0.42} fill="#FFFFFF" opacity={0.55} transform="rotate(-18)" /></g>);
  };

/* ================= الأسس ================= */
const exponents = (ctx: QCtx): React.ReactNode => {
  const { idx, T, bob } = ctx;
  if (idx === 0) { // شجرة تتفرع وتتضاعف ثمارها
    const rows = [[504], [408, 600], [312, 456, 552, 696], [216, 312, 408, 480, 528, 600, 696, 792]];
    const ys = [452, 362, 272, 182];
    return (<g><StationMark ctx={ctx} />
      <ellipse cx={504} cy={262} rx={372} ry={196} fill={C.green} opacity={0.2 + 0.05 * Math.sin(T * 2)} />
      <ellipse cx={330} cy={300} rx={190} ry={140} fill="#34D399" opacity={0.28} />
      <ellipse cx={678} cy={300} rx={190} ry={140} fill="#34D399" opacity={0.28} />
      <path d="M486 520 C492 452 496 410 504 362 C512 410 516 452 522 520 Z" fill="url(#qWood)" stroke="#92400E" strokeWidth={5} />
      {rows.slice(0, 3).map((row, r) => row.map((x, i) => [rows[r + 1][i * 2], rows[r + 1][i * 2 + 1]].map((cx, k) => (
        <line key={`${r}-${i}-${k}`} x1={x} y1={ys[r]} x2={cx} y2={ys[r + 1]} stroke="#92400E" strokeWidth={11 - r * 2.5}
          strokeLinecap="round" opacity={fade(ctx, 0.2 + r * 0.4)} />))))}
      {rows.map((row, r) => row.map((x, i) => (
        <Orb key={`${r}-${i}`} x={x} y={ys[r]} r={r === 3 ? 27 : 34 - r * 2} ctx={ctx} delay={0.25 + r * 0.45 + i * 0.07}
          fill={r === 3 ? "url(#qSun)" : "url(#qBall)"} s={r === 0 ? "٢" : undefined} />)))}
      <Person x={128} color={C.blue} ctx={ctx} />
      <Sign x={848} y={430} s="كل مرة ×٢" ctx={ctx} delay={1.4} />
      <Chip x={504} y={88} label="الأسُّ: تكرارُ الضرب" ctx={ctx} delay={0.9} w={520} />
    </g>);
  }
  if (idx === 1) { // ثلاث علب زجاجية تنتج ثمانية مكعبات
    return (<g><StationMark ctx={ctx} />
      {[806, 622, 438].map((x, i) => (<g key={i}>
        <Cube x={x} y={292 + Math.sin(T * 2.4 + i * 1.4) * 7} s={128} ctx={ctx} delay={0.25 + i * 0.45} label="٢" />
        {i < 2 && <Txt x={x - 92} y={314} s="×" size={62} color={C.red} />}</g>))}
      <Arrow x1={348} y1={292} x2={252} y2={292} ctx={ctx} delay={1.7} color={C.green} />
      {Array.from({ length: 8 }).map((_, i) => (
        <Cube key={i} x={96 + (i % 4) * 62} y={238 + Math.floor(i / 4) * 104} s={54} ctx={ctx} delay={1.9 + i * 0.14}
          fill={i % 2 ? "url(#qCopper)" : "url(#qBall)"} />))}
      <Orb x={188} y={138} r={46} s="٨" fill="url(#qSun)" ctx={ctx} delay={2.6} tcol={C.deep} />
      <Chip x={504} y={500} label="٢ × ٢ × ٢ = ٨" ctx={ctx} delay={2.4} w={560} />
      <Chip x={700} y={96} label="٢ أُسّ ٣" ctx={ctx} delay={0.5} w={340} color={C.violet} />
    </g>);
  }
  if (idx === 2) { // فخ: ضرب الأساس في الأس بدل تكراره
    return (<g><StationMark ctx={ctx} />
      <Panel x={62} y={206} w={408} h={272} stroke={C.red} fill="#FEF2F2" ctx={ctx} />
      <Panel x={538} y={206} w={408} h={272} stroke={C.green} fill="#ECFDF5" ctx={ctx} delay={0.35} />
      <Txt x={128} y={218} s="خطأ" size={34} color={C.red} />
      <Txt x={884} y={218} s="صواب" size={34} color={C.green} />
      <Eq x={266} y={300} tokens={["٢", "×", "٣", "=", "٦"]} color={C.red} gap={66} />
      {Array.from({ length: 6 }).map((_, i) => (
        <Cube key={i} x={160 + (i % 3) * 106} y={364 + Math.floor(i / 3) * 76} s={56} ctx={ctx} delay={0.7 + i * 0.1} fill="url(#qMetal)" />))}
      <path d="M120 336 L412 462 M412 336 L120 462" stroke={C.red} strokeWidth={10} strokeLinecap="round" opacity={fade(ctx, 1.6) * 0.75} />
      <Eq x={742} y={300} tokens={["٢", "×", "٢", "×", "٢", "=", "٨"]} color={C.green} gap={52} size={38} />
      {Array.from({ length: 8 }).map((_, i) => (
        <Cube key={i} x={606 + (i % 4) * 92} y={392} s={62} ctx={ctx} delay={0.9 + i * 0.1}
          fill={i % 2 ? "url(#qSun)" : "url(#qBall)"} />))}
      <Chip x={266} y={522} label="لا تضرب في الأسّ" color={C.red} ctx={ctx} delay={1.8} w={400} />
      <Chip x={742} y={522} label="كرّر الأساس" color={C.green} ctx={ctx} delay={2.0} w={400} />
    </g>);
  }
  if (idx === 3) { // درجات: أساس، تكرار، قيمة
    return (<g><StationMark ctx={ctx} /><Steps ctx={ctx} labels={["حدّد الأساس", "كرّر الضرب", "احسب القيمة"]} />
      <Cube x={202} y={356} s={104} ctx={ctx} delay={0.5} label="٢" />
      {[0, 1, 2, 3].map(i => <Cube key={i} x={448 + (i % 2) * 96} y={300 - Math.floor(i / 2) * 0 + (i > 1 ? -86 : 0)} s={72}
        ctx={ctx} delay={0.9 + i * 0.18} fill="url(#qBall)" label="٢" />)}
      <Txt x={496} y={262} s="×" size={52} color={C.red} />
      <Orb x={826} y={222 + bob} r={72} s="٨" fill="url(#qSun)" ctx={ctx} delay={1.7} tcol={C.deep} />
      <Arrow x1={330} y1={330} x2={420} y2={268} ctx={ctx} delay={1.2} color={C.violet} />
      <Arrow x1={640} y1={240} x2={736} y2={222} ctx={ctx} delay={1.9} color={C.green} />
    </g>);
  }
  if (idx === 4) { // صندوق غامض وبالونان
    return (<g><StationMark ctx={ctx} /><Sparkles ctx={ctx} />
      <Gift x={504} y={368} s={186} label="٣ أُسّ ٢" ctx={ctx} />
      <Balloon x={196} y={300} s="٦" color={C.violet} ctx={ctx} delay={0.9} />
      <Balloon x={812} y={300} s="٩" color="#EC4899" ctx={ctx} delay={1.1} />
      <Chip x={504} y={522} label="ما قيمة الصندوق؟" ctx={ctx} delay={1.4} w={470} color={C.amber} />
    </g>);
  }
  return (<g><StationMark ctx={ctx} /><Sparkles ctx={ctx} />{/* خلاصة مجمعة حول مكعب مركزي */}
    {["٢", "×", "٢", "×", "٢", "="].map((s, i) => {
      const a = T * 0.55 + (i / 6) * Math.PI * 2;
      return <Orb key={i} x={504 + Math.cos(a) * 252} y={292 + Math.sin(a) * 132} r={42} s={s} ctx={ctx} delay={0.3 + i * 0.12}
        fill={i % 2 ? "url(#qCopper)" : "url(#qBall)"} />;
    })}
    <Cube x={504} y={292} s={158} fill="url(#qSun)" label="٨" ctx={ctx} delay={0.2} />
    <Pill x={214} y={502} s="الأساس ٢" ctx={ctx} delay={1.0} w={270} />
    <Pill x={504} y={502} s="الأسّ ٣" color={C.violet} ctx={ctx} delay={1.2} w={270} />
    <Pill x={794} y={502} s="القيمة ٨" color={C.green} ctx={ctx} delay={1.4} w={270} />
  </g>);
};

/* ================= المساحات ================= */
const areas = (ctx: QCtx): React.ReactNode => {
  const { idx, T, bob } = ctx;
  if (idx === 0) { // سجادة تُفرش فتغطي الأرضية مربعًا مربعًا
    const unroll = grow(ctx, 0.3, 2.6);
    return (<g><StationMark ctx={ctx} />
      <polygon points="210,470 820,470 920,330 310,330" fill="url(#qMetal)" opacity={0.5} stroke="#FFFFFF" strokeWidth={4} />
      {Array.from({ length: 5 }).map((_, i) => (
        <line key={i} x1={210 + i * 152} y1={470} x2={310 + i * 152} y2={330} stroke="#FFFFFF" strokeWidth={4} opacity={0.7} />))}
      <g clipPath="none">
        <polygon points={`210,470 ${210 + 610 * unroll},470 ${310 + 610 * unroll},330 310,330`} fill={C.violet} opacity={0.88} />
        {Array.from({ length: 12 }).map((_, i) => {
          const col = i % 4, row = Math.floor(i / 4);
          const x = 252 + col * 152 + row * 34, y = 446 - row * 42;
          return <rect key={i} x={x} y={y - 30} width={118} height={34} rx={8} fill={PALETTE[i % PALETTE.length]}
            opacity={fade(ctx, 0.6 + i * 0.18) * 0.95} stroke="#FFFFFF" strokeWidth={3} />;
        })}
      </g>
      <g transform={`translate(${252 + 610 * unroll} 400)`} filter="url(#qShadow)">
        <rect x={-34} y={-78} width={68} height={150} rx={30} fill="url(#qCopper)" stroke="#7C2D12" strokeWidth={5} />
        <ellipse cy={-78} rx={34} ry={15} fill="url(#qSun)" stroke="#B45309" strokeWidth={4} />
        <ellipse cy={-78} rx={16} ry={7} fill="#92400E" /></g>
      <Person x={128} color={C.violet} ctx={ctx} />
      <Chip x={504} y={92} label="المساحة: ما يُغطّى" ctx={ctx} delay={0.7} w={520} />
      <Sign x={856} y={196} s="مربعات التغطية" ctx={ctx} delay={1.6} />
    </g>);
  }
  if (idx === 1) { // مستطيل مبلّط ٦ في ٤
    return (<g><StationMark ctx={ctx} />
      <g filter="url(#qShadow)">
        {Array.from({ length: 24 }).map((_, i) => {
          const col = i % 6, row = Math.floor(i / 6), p = pop(ctx, 0.2 + i * 0.07);
          return <rect key={i} x={254 + col * 84 + (1 - p) * 20} y={176 + row * 62 + (1 - p) * 14}
            width={78 * p} height={56 * p} rx={10} fill={PALETTE[(col + row) % PALETTE.length]}
            stroke="#FFFFFF" strokeWidth={4} opacity={0.92} />;
        })}
        <rect x={248} y={170} width={512} height={256} rx={16} fill="none" stroke={C.deep} strokeWidth={7} />
      </g>
      <Arrow x1={262} y1={140} x2={746} y2={140} ctx={ctx} delay={1.2} color={C.blue} />
      <Orb x={504} y={104} r={34} s="٦" ctx={ctx} delay={1.5} />
      <Arrow x1={812} y1={182} x2={812} y2={414} ctx={ctx} delay={1.5} color={C.violet} />
      <Orb x={876} y={300} r={34} s="٤" fill="url(#qCopper)" ctx={ctx} delay={1.8} />
      <Chip x={504} y={502} label="٦ × ٤ = ٢٤ مربعًا" ctx={ctx} delay={2.1} w={560} color={C.green} />
    </g>);
  }
  if (idx === 2) { // فخ: سياج حول الحديقة مقابل بلاط داخلها
    return (<g><StationMark ctx={ctx} />
      <Panel x={62} y={206} w={408} h={272} stroke={C.red} fill="#FEF2F2" ctx={ctx} />
      <Panel x={538} y={206} w={408} h={272} stroke={C.green} fill="#ECFDF5" ctx={ctx} delay={0.35} />
      <Txt x={128} y={218} s="خطأ" size={34} color={C.red} />
      <Txt x={884} y={218} s="صواب" size={34} color={C.green} />
      <rect x={128} y={282} width={276} height={140} rx={12} fill="#BBF7D0" stroke="#FFFFFF" strokeWidth={4} />
      {Array.from({ length: 16 }).map((_, i) => {
        const per = i / 16, w = 276, h = 140;
        const d = per * 2 * (w + h);
        const x = d < w ? 128 + d : d < w + h ? 404 : d < 2 * w + h ? 404 - (d - w - h) : 128;
        const y = d < w ? 282 : d < w + h ? 282 + (d - w) : d < 2 * w + h ? 422 : 422 - (d - 2 * w - h);
        return <rect key={i} x={x - 9} y={y - 26} width={18} height={44} rx={6} fill="url(#qWood)" stroke="#92400E" strokeWidth={3}
          opacity={fade(ctx, 0.4 + i * 0.06)} />;
      })}
      <Txt x={266} y={362} s="فراغ" size={40} color={C.red} />
      {Array.from({ length: 12 }).map((_, i) => (
        <rect key={i} x={604 + (i % 4) * 74} y={282 + Math.floor(i / 4) * 50} width={66} height={42} rx={9}
          fill={PALETTE[i % PALETTE.length]} stroke="#FFFFFF" strokeWidth={4} opacity={fade(ctx, 0.6 + i * 0.09)} />))}
      <Chip x={266} y={522} label="المحيط: حول الشكل" color={C.red} ctx={ctx} delay={1.7} w={410} />
      <Chip x={742} y={522} label="المساحة: داخل الشكل" color={C.green} ctx={ctx} delay={1.9} w={410} />
    </g>);
  }
  if (idx === 3) { // تقسيم شكل L ثم الجمع
    return (<g><StationMark ctx={ctx} /><Steps ctx={ctx} labels={["قسّم الشكل", "احسب كل جزء", "اجمع الناتج"]} />
      <path d="M142 428 V300 H226 V356 H286 V428 Z" fill="url(#qGlass)" stroke={C.blue} strokeWidth={7} strokeDasharray="13 10"
        opacity={fade(ctx, 0.4)} filter="url(#qShadow)" />
      <g opacity={fade(ctx, 0.9)} filter="url(#qShadow)">
        <rect x={404} y={252} width={92} height={128} rx={12} fill={C.sky} stroke="#FFFFFF" strokeWidth={5} />
        <rect x={496} y={316} width={92} height={64} rx={12} fill="#EC4899" stroke="#FFFFFF" strokeWidth={5} />
        <line x1={496} y1={252} x2={496} y2={380} stroke={C.red} strokeWidth={6} strokeDasharray="10 8" />
      </g>
      <Pill x={450} y={216} s="١٢" ctx={ctx} delay={1.3} w={120} />
      <Pill x={542} y={282} s="٨" color="#EC4899" ctx={ctx} delay={1.5} w={120} />
      <Orb x={826} y={216 + bob} r={70} s="٢٠" fill="url(#qSun)" ctx={ctx} delay={1.8} tcol={C.deep} />
      <Eq x={826} y={322} tokens={["١٢", "+", "٨"]} size={38} gap={72} color={C.green} />
      <Arrow x1={316} y1={330} x2={392} y2={300} ctx={ctx} delay={1.1} color={C.violet} />
      <Arrow x1={618} y1={292} x2={724} y2={248} ctx={ctx} delay={1.7} color={C.green} />
    </g>);
  }
  if (idx === 4) { // حقل مغطى بأبعاد معلومة
    return (<g><StationMark ctx={ctx} /><Sparkles ctx={ctx} />
      <g transform={`translate(504 ${356 + bob * 0.5})`} filter="url(#qShadow)">
        <polygon points="-190,96 190,96 140,-96 -140,-96" fill={C.green} stroke="#FFFFFF" strokeWidth={6} strokeLinejoin="round" />
        {Array.from({ length: 4 }).map((_, i) => (
          <line key={i} x1={-150 + i * 100} y1={96} x2={-112 + i * 76} y2={-96} stroke="#FFFFFF" strokeWidth={5} opacity={0.55} />))}
        <path d="M-150 -30 Q0 -110 150 -30 L128 66 Q0 6 -128 66 Z" fill="url(#qGlass)" stroke="#FFFFFF" strokeWidth={5} opacity={0.92} />
        <Txt x={0} y={26} s="؟" size={72} color={C.amber} />
      </g>
      <Pill x={504} y={212} s="الطول ٥" ctx={ctx} delay={0.7} w={240} />
      <Pill x={800} y={356} s="العرض ٣" color={C.violet} ctx={ctx} delay={0.9} w={240} />
      <Balloon x={168} y={300} s="٨" color={C.violet} ctx={ctx} delay={1.1} />
      <Balloon x={852} y={168} s="١٥" color="#EC4899" ctx={ctx} delay={1.3} />
      <Chip x={504} y={522} label="ما مساحة الحقل؟" ctx={ctx} delay={1.5} w={470} color={C.amber} />
    </g>);
  }
  return (<g><StationMark ctx={ctx} /><Sparkles ctx={ctx} />{/* بطاقات أشكال مجمعة */}
    {[
      { x: 214, label: "مستطيل", f: "ل × ع", col: C.blue },
      { x: 504, label: "مثلث", f: "½ × ق × ع", col: C.violet },
      { x: 794, label: "دائرة", f: "ط × نق²", col: "#EC4899" },
    ].map((c, i) => (
      <g key={i} opacity={fade(ctx, 0.25 + i * 0.25)}>
        <Panel x={c.x - 138} y={168} w={276} h={252} stroke={c.col} ctx={ctx} delay={0.25 + i * 0.25} />
        {i === 0 && <rect x={c.x - 88} y={238} width={176} height={104} rx={14} fill="url(#qBall)" stroke="#FFFFFF" strokeWidth={6}
          transform={`rotate(${Math.sin(T * 1.6) * 2} ${c.x} 290)`} filter="url(#qShadow)" />}
        {i === 1 && <polygon points={`${c.x},214 ${c.x - 96},348 ${c.x + 96},348`} fill="url(#qCopper)" stroke="#FFFFFF" strokeWidth={6}
          strokeLinejoin="round" transform={`translate(0 ${bob * 0.5})`} filter="url(#qShadow)" />}
        {i === 2 && <g filter="url(#qShadow)"><circle cx={c.x} cy={290} r={74 + Math.sin(T * 2.4) * 4} fill="url(#qSun)" stroke="#FFFFFF" strokeWidth={6} />
          <line x1={c.x} y1={290} x2={c.x + 58} y2={248} stroke={C.deep} strokeWidth={7} strokeLinecap="round" />
          <Txt x={c.x + 34} y={300} s="نق" size={30} /></g>}
        <Txt x={c.x} y={206} s={c.label} size={36} color={c.col} />
        <Pill x={c.x} y={478} s={c.f} color={c.col} ctx={ctx} delay={0.9 + i * 0.2} w={262} />
      </g>))}
  </g>);
};

/* ================= العدّ ================= */
const counting = (ctx: QCtx): React.ReactNode => {
  const { idx, T, bob } = ctx;
  const shirtCols = [C.sky, "#EC4899", C.amber];
  const pantCols = [C.blue, C.green];
  if (idx === 0) { // خزانة ملابس وخطوط تصل كل قميص بكل بنطال
    return (<g><StationMark ctx={ctx} />
      <g filter="url(#qShadow)">
        <rect x={300} y={128} width={560} height={392} rx={24} fill="url(#qWood)" stroke="#92400E" strokeWidth={7} />
        <rect x={326} y={154} width={508} height={340} rx={16} fill="#FFFBEB" stroke="#FDE68A" strokeWidth={4} />
        <line x1={340} y1={196} x2={820} y2={196} stroke="url(#qMetal)" strokeWidth={10} strokeLinecap="round" />
        <line x1={326} y1={330} x2={834} y2={330} stroke="#D97706" strokeWidth={8} />
      </g>
      {shirtCols.map((c, i) => <Shirt key={i} x={420 + i * 160} y={256 + Math.sin(T * 2.2 + i * 1.3) * 5} color={c} s={1.05} />)}
      {pantCols.map((c, i) => <Pants key={i} x={500 + i * 170} y={418} color={c} s={0.95} />)}
      {shirtCols.map((_, i) => pantCols.map((_, j) => (
        <line key={`${i}-${j}`} x1={420 + i * 160} y1={316} x2={500 + j * 170} y2={362} stroke={PALETTE[(i * 2 + j) % PALETTE.length]}
          strokeWidth={5} strokeDasharray="9 9" strokeDashoffset={-T * 34} opacity={fade(ctx, 0.8 + (i * 2 + j) * 0.16) * 0.9} />)))}
      <Person x={150} color="#EC4899" ctx={ctx} />
      <Chip x={504} y={84} label="كل اختيار يفتح طرقًا" ctx={ctx} delay={0.6} w={540} />
    </g>);
  }
  if (idx === 1) { // شبكة ستة أطقم مرقمة
    const nums = ["١", "٢", "٣", "٤", "٥", "٦"];
    return (<g><StationMark ctx={ctx} />
      {Array.from({ length: 6 }).map((_, i) => {
        const col = i % 3, row = Math.floor(i / 3), x = 232 + col * 272, y = 224 + row * 196;
        const p = pop(ctx, 0.3 + i * 0.28);
        return (<g key={i} transform={`translate(${x} ${y}) scale(${p})`} opacity={fade(ctx, 0.3 + i * 0.28)}>
          <rect x={-118} y={-88} width={236} height={176} rx={22} fill="#FFFFFF" fillOpacity={0.9}
            stroke={PALETTE[i % PALETTE.length]} strokeWidth={6} filter="url(#qShadow)" />
          <Shirt x={-52} y={-8} color={shirtCols[col]} s={0.82} />
          <Txt x={6} y={16} s="+" size={40} color={C.red} />
          <Pants x={58} y={2} color={pantCols[row]} s={0.72} />
          <circle cx={92} cy={-62} r={27} fill={PALETTE[i % PALETTE.length]} stroke="#FFFFFF" strokeWidth={4} />
          <Txt x={92} y={-50} s={nums[i]} size={32} color="#FFFFFF" /></g>);
      })}
      <Chip x={504} y={522} label="٣ × ٢ = ٦ أطقم" ctx={ctx} delay={2.1} w={520} color={C.green} />
    </g>);
  }
  if (idx === 2) { // فخ: الجمع بدل ضرب الاختيارات
    return (<g><StationMark ctx={ctx} />
      <Panel x={62} y={206} w={408} h={272} stroke={C.red} fill="#FEF2F2" ctx={ctx} />
      <Panel x={538} y={206} w={408} h={272} stroke={C.green} fill="#ECFDF5" ctx={ctx} delay={0.35} />
      <Txt x={128} y={218} s="خطأ" size={34} color={C.red} />
      <Txt x={884} y={218} s="صواب" size={34} color={C.green} />
      <Eq x={266} y={292} tokens={["٣", "+", "٢", "=", "٥"]} color={C.red} gap={66} />
      <g opacity={0.75}>
        <Shirt x={172} y={392} color="#94A3B8" s={0.9} />
        <Pants x={300} y={392} color="#64748B" s={0.8} />
        <path d="M120 340 L412 452 M412 340 L120 452" stroke={C.red} strokeWidth={10} strokeLinecap="round" opacity={fade(ctx, 1.5) * 0.7} />
      </g>
      <Eq x={742} y={292} tokens={["٣", "×", "٢", "=", "٦"]} color={C.green} gap={66} />
      {Array.from({ length: 6 }).map((_, i) => (
        <g key={i} transform={`translate(${620 + (i % 3) * 122} ${368 + Math.floor(i / 3) * 82}) scale(${pop(ctx, 0.8 + i * 0.13)})`}>
          <rect x={-52} y={-36} width={104} height={72} rx={14} fill="#FFFFFF" stroke={PALETTE[i % PALETTE.length]} strokeWidth={5} filter="url(#qShadow)" />
          <Shirt x={-24} y={0} color={shirtCols[i % 3]} s={0.42} />
          <Pants x={26} y={2} color={pantCols[Math.floor(i / 3)]} s={0.38} /></g>))}
      <Chip x={266} y={522} label="الجمع يعدّ القطع" color={C.red} ctx={ctx} delay={1.7} w={410} />
      <Chip x={742} y={522} label="الضرب يعدّ الأطقم" color={C.green} ctx={ctx} delay={1.9} w={410} />
    </g>);
  }
  if (idx === 3) { // شجرة اختيارات تنمو فوق الدرجات
    return (<g><StationMark ctx={ctx} /><Steps ctx={ctx} labels={["اختيارات أولى", "اختيارات ثانية", "اضرب الكل"]} />
      {shirtCols.map((c, i) => <Shirt key={i} x={126 + i * 78} y={368 + Math.sin(T * 2.6 + i) * 5} color={c} s={0.72} />)}
      <Pill x={202} y={292} s="٣" ctx={ctx} delay={0.7} w={110} />
      {pantCols.map((c, i) => <Pants key={i} x={452 + i * 104} y={292} color={c} s={0.82} />)}
      <Pill x={504} y={206} s="٢" color={C.violet} ctx={ctx} delay={1.1} w={110} />
      <Orb x={826} y={216 + bob} r={72} s="٦" fill="url(#qSun)" ctx={ctx} delay={1.6} tcol={C.deep} />
      <Eq x={826} y={324} tokens={["٣", "×", "٢"]} size={40} gap={70} color={C.green} />
      <Arrow x1={330} y1={330} x2={420} y2={272} ctx={ctx} delay={1.0} color={C.violet} />
      <Arrow x1={640} y1={248} x2={734} y2={226} ctx={ctx} delay={1.5} color={C.green} />
    </g>);
  }
  if (idx === 4) { // صندوق كنز بثلاثة أقراص أرقام
    return (<g><StationMark ctx={ctx} /><Sparkles ctx={ctx} />
      <g transform={`translate(504 ${368 + bob * 0.5})`} filter="url(#qShadow)">
        <ellipse cy={132} rx={250} ry={22} fill={C.deep} opacity={0.25} />
        <path d="M-220 30 A220 150 0 0 1 220 30 Z" fill="url(#qWood)" stroke="#92400E" strokeWidth={7} />
        <rect x={-220} y={26} width={440} height={104} rx={18} fill="url(#qCopper)" stroke="#7C2D12" strokeWidth={6} />
        {[-150, 0, 150].map((x, i) => <rect key={i} x={x - 20} y={-118 + Math.abs(x) * 0.22} width={40} height={248 - Math.abs(x) * 0.22}
          fill="url(#qMetal)" stroke="#475569" strokeWidth={4} opacity={0.92} />)}
        <rect x={-56} y={2} width={112} height={92} rx={18} fill="url(#qSun)" stroke="#B45309" strokeWidth={6} />
        <circle cy={38} r={17} fill={C.deep} /><rect x={-8} y={44} width={16} height={30} rx={7} fill={C.deep} />
      </g>
      {["١", "٢", "٣"].map((s, i) => (
        <g key={i} transform={`translate(${354 + i * 150} ${226 + Math.sin(T * 2.4 + i * 1.5) * 6}) rotate(${Math.sin(T * 1.7 + i) * 14})`} filter="url(#qShadow)">
          <circle r={56} fill="url(#qMetal)" stroke="#475569" strokeWidth={6} />
          {Array.from({ length: 6 }).map((_, k) => {
            const a = (k / 6) * Math.PI * 2;
            return <circle key={k} cx={Math.cos(a) * 42} cy={Math.sin(a) * 42} r={6} fill="#334155" />;
          })}
          <Txt x={0} y={16} s={s} size={46} color={C.deep} /></g>))}
      <Balloon x={150} y={300} s="٩" color={C.violet} ctx={ctx} delay={1.0} />
      <Balloon x={858} y={300} s="٢٧" color="#EC4899" ctx={ctx} delay={1.2} />
      <Chip x={504} y={522} label="كم رمزًا ممكنًا؟" ctx={ctx} delay={1.5} w={470} color={C.amber} />
    </g>);
  }
  return (<g><StationMark ctx={ctx} /><Sparkles ctx={ctx} />{/* شجرة ومنصة وسلة مجمعة */}
    {[
      { x: 214, label: "اضرب الاختيارات", col: C.blue },
      { x: 504, label: "الترتيب يهم", col: C.violet },
      { x: 794, label: "الاختيار فقط", col: C.green },
    ].map((c, i) => (
      <g key={i} opacity={fade(ctx, 0.25 + i * 0.25)}>
        <Panel x={c.x - 138} y={168} w={276} h={252} stroke={c.col} ctx={ctx} delay={0.25 + i * 0.25} />
        {i === 0 && <g>
          <line x1={c.x} y1={352} x2={c.x} y2={282} stroke="#92400E" strokeWidth={12} strokeLinecap="round" />
          {[-76, 0, 76].map((dx, k) => <line key={k} x1={c.x} y1={292} x2={c.x + dx} y2={232} stroke="#92400E" strokeWidth={8} strokeLinecap="round" />)}
          {[-76, 0, 76].map((dx, k) => <Orb key={k} x={c.x + dx} y={222} r={30} ctx={ctx} delay={0.7 + k * 0.15} fill={k === 1 ? "url(#qSun)" : "url(#qBall)"} />)}
          <Orb x={c.x} y={366} r={28} s="×" fill="url(#qCopper)" ctx={ctx} delay={0.6} /></g>}
        {i === 1 && <g filter="url(#qShadow)">
          <rect x={c.x - 104} y={318} width={66} height={62} rx={10} fill="url(#qMetal)" stroke="#475569" strokeWidth={4} />
          <rect x={c.x - 36} y={272} width={72} height={108} rx={10} fill="url(#qSun)" stroke="#B45309" strokeWidth={4} />
          <rect x={c.x + 38} y={336} width={66} height={44} rx={10} fill="url(#qCopper)" stroke="#7C2D12" strokeWidth={4} />
          <Txt x={c.x - 71} y={362} s="٢" size={38} /><Txt x={c.x} y={332} s="١" size={44} /><Txt x={c.x + 71} y={370} s="٣" size={34} />
          <Orb x={c.x} y={222 + bob * 0.5} r={30} s="★" fill="url(#qSun)" ctx={ctx} delay={0.8} tcol={C.deep} /></g>}
        {i === 2 && <g>
          <Apple x={c.x - 58} y={282} r={40} color="#EF4444" ctx={ctx} delay={0.7} />
          <Apple x={c.x + 8} y={258} r={44} color="#F59E0B" ctx={ctx} delay={0.85} />
          <Apple x={c.x + 68} y={286} r={38} color="#84CC16" ctx={ctx} delay={1.0} />
          <path d={`M${c.x - 104} 306 L${c.x + 104} 306 L${c.x + 76} 386 L${c.x - 76} 386 Z`} fill="url(#qWood)" stroke="#92400E" strokeWidth={6} strokeLinejoin="round" filter="url(#qShadow)" />
          {[-56, -18, 18, 56].map((dx, k) => <line key={k} x1={c.x + dx} y1={312} x2={c.x + dx * 0.78} y2={380} stroke="#92400E" strokeWidth={5} opacity={0.6} />)}</g>}
        <Pill x={c.x} y={478} s={c.label} color={c.col} ctx={ctx} delay={0.9 + i * 0.2} w={266} />
      </g>))}
  </g>);
};

/* ================= المتباينات ================= */
const inequalities = (ctx: QCtx): React.ReactNode => {
  const { idx, T, bob } = ctx;
  if (idx === 0) { // ميزان يميل نحو الأثقل
    return (<g><StationMark ctx={ctx} />
      <Balance tilt={10} left="٣" right="٧" ctx={ctx} />
      <Orb x={228} y={252 + Math.sin(T * 1.5) * -14} r={34} fill="url(#qBall)" ctx={ctx} delay={0.4} />
      <Orb x={736} y={238 + Math.sin(T * 1.5) * 14} r={40} fill="url(#qCopper)" ctx={ctx} delay={0.55} />
      <Orb x={824} y={252 + Math.sin(T * 1.5) * 14} r={40} fill="url(#qCopper)" ctx={ctx} delay={0.7} />
      <Chip x={504} y={92} label="جهة أثقل… وجهة أخف" ctx={ctx} delay={0.6} w={560} />
      <g filter="url(#qShadow)"><rect x={392} y={492} width={224} height={58} rx={18} fill="#FFFFFF" stroke={C.blue} strokeWidth={5} /></g>
      <Eq x={504} y={532} tokens={["٣", "<", "٧"]} size={40} gap={64} />
    </g>);
  }
  if (idx === 1) { // طريق أعداد وسهم يمتد يمينًا
    const nums = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧"];
    return (<g><StationMark ctx={ctx} />
      <rect x={70} y={392} width={868} height={64} rx={30} fill="url(#qMetal)" stroke="#475569" strokeWidth={5} filter="url(#qShadow)" />
      {Array.from({ length: 11 }).map((_, i) => (
        <rect key={i} x={104 + i * 80} y={418} width={44} height={11} rx={5} fill="#FFFFFF" opacity={0.85} />))}
      <rect x={430} y={392} width={508} height={64} rx={30} fill={C.green} opacity={0.34 * grow(ctx, 1.0, 1.6)} />
      <Arrow x1={452} y1={340} x2={896} y2={340} ctx={ctx} delay={1.1} color={C.green} w={16} />
      {nums.map((n, i) => {
        const x = 116 + i * 112, active = i > 3;
        return (<g key={i}>
          <line x1={x} y1={392} x2={x} y2={456} stroke="#FFFFFF" strokeWidth={5} opacity={0.8} />
          {i === 3
            ? <g filter="url(#qShadow)"><circle cx={x} cy={306} r={40} fill="#FFFFFF" stroke={C.amber} strokeWidth={9} />
                <Txt x={x} y={322} s="٣" size={42} color="#B45309" /></g>
            : <Orb x={x} y={306 - (active ? Math.abs(Math.sin(T * 3.2 + i)) * 26 : 0)} r={38} s={n} ctx={ctx}
                delay={0.25 + i * 0.14} fill={active ? "url(#qBall)" : "url(#qMetal)"} />}
          {!active && i < 3 && <path d={`M${x - 30} 276 L${x + 30} 336 M${x + 30} 276 L${x - 30} 336`}
            stroke={C.red} strokeWidth={9} strokeLinecap="round" opacity={fade(ctx, 1.5 + i * 0.15)} />}
        </g>);
      })}
      <Chip x={504} y={116} label="الأكبر من ٣ فقط" ctx={ctx} delay={0.7} w={500} color={C.green} />
      <Pill x={504} y={512} s="س > ٣" ctx={ctx} delay={1.9} w={240} color={C.green} />
    </g>);
  }
  if (idx === 2) { // فخ: نسيان قلب العلامة عند القسمة على سالب
    return (<g><StationMark ctx={ctx} />
      <Panel x={62} y={206} w={408} h={272} stroke={C.red} fill="#FEF2F2" ctx={ctx} />
      <Panel x={538} y={206} w={408} h={272} stroke={C.green} fill="#ECFDF5" ctx={ctx} delay={0.35} />
      <Txt x={128} y={218} s="خطأ" size={34} color={C.red} />
      <Txt x={884} y={218} s="صواب" size={34} color={C.green} />
      <g filter="url(#qShadow)"><rect x={352} y={196} width={304} height={62} rx={18} fill="#FFFFFF" stroke={C.blue} strokeWidth={5} /></g>
      <Eq x={504} y={238} tokens={["−٢س", "<", "٦"]} size={40} gap={92} />
      <Eq x={266} y={330} tokens={["س", "<", "−٣"]} color={C.red} gap={78} size={46} />
      <Arrow x1={392} y1={404} x2={140} y2={404} ctx={ctx} delay={1.0} color={C.red} />
      <Orb x={266} y={404} r={30} s="−٣" fill="url(#qMetal)" ctx={ctx} delay={0.8} />
      <Eq x={742} y={330} tokens={["س", ">", "−٣"]} color={C.green} gap={78} size={46} />
      <Arrow x1={632} y1={404} x2={884} y2={404} ctx={ctx} delay={1.2} color={C.green} />
      <Orb x={742} y={404} r={30} s="−٣" fill="url(#qBall)" ctx={ctx} delay={0.95} />
      <g transform={`translate(504 356) rotate(${Math.sin(T * 2.6) * 26})`} filter="url(#qShadow)">
        <circle r={42} fill="url(#qSun)" stroke="#B45309" strokeWidth={6} />
        <Txt x={0} y={16} s="⇄" size={44} color={C.deep} /></g>
      <Chip x={266} y={522} label="نسيتَ قلب العلامة" color={C.red} ctx={ctx} delay={1.7} w={410} />
      <Chip x={742} y={522} label="اقسم… واقلب" color={C.green} ctx={ctx} delay={1.9} w={410} />
    </g>);
  }
  if (idx === 3) { // حل متباينة على درجات
    const cards: string[][] = [["٢س", "+", "٤", ">", "١٠"], ["٢س", ">", "٦"], ["س", ">", "٣"]];
    return (<g><StationMark ctx={ctx} /><Steps ctx={ctx} labels={["اطرح ٤", "اقسم على ٢", "الناتج"]} />
      {cards.map((tokens, i) => {
        const x = 202 + i * 312, y = 356 - i * 92;
        return (<g key={i} transform={`translate(${x} ${y + Math.sin(T * 2.2 + i * 1.4) * 5}) scale(${pop(ctx, 0.4 + i * 0.5)})`} filter="url(#qShadow)">
          <rect x={-132} y={-52} width={264} height={104} rx={20} fill="url(#qGlass)" stroke={PALETTE[i + 1]} strokeWidth={6} />
          <Eq x={0} y={16} tokens={tokens} size={i === 0 ? 34 : 44} gap={i === 0 ? 50 : 72} color={PALETTE[i + 1]} /></g>);
      })}
      <Orb x={202} y={258} r={34} s="−٤" fill="url(#qCopper)" ctx={ctx} delay={0.9} />
      <Orb x={514} y={166} r={34} s="÷٢" fill="url(#qBall)" ctx={ctx} delay={1.4} />
      <Orb x={826} y={92 + bob * 0.4} r={36} s="✓" fill="url(#qSun)" ctx={ctx} delay={1.9} tcol={C.deep} />
      <Arrow x1={344} y1={330} x2={404} y2={286} ctx={ctx} delay={1.1} color={C.violet} />
      <Arrow x1={656} y1={238} x2={716} y2={196} ctx={ctx} delay={1.6} color={C.green} />
    </g>);
  }
  if (idx === 4) { // وزن غامض على الميزان
    return (<g><StationMark ctx={ctx} /><Sparkles ctx={ctx} />
      <Balance tilt={7} left="؟" right="٥" ctx={ctx} scale={0.94} />
      <g transform={`translate(228 ${238 + Math.sin(T * 1.5) * -12}) rotate(${Math.sin(T * 5) * 4})`} filter="url(#qShadow)">
        <path d="M-34 -6 A38 38 0 0 1 34 -6" fill="none" stroke="#475569" strokeWidth={13} />
        <circle cy={34} r={48} fill="url(#qMetal)" stroke="#475569" strokeWidth={6} />
        <Txt x={0} y={52} s="؟" size={52} color={C.deep} /></g>
      <Pill x={228} y={522} s="أكبر من ٥" color={C.violet} ctx={ctx} delay={1.1} w={300} />
      <Pill x={780} y={522} s="أصغر من ٥" color="#EC4899" ctx={ctx} delay={1.3} w={300} />
    </g>);
  }
  return (<g><StationMark ctx={ctx} /><Sparkles ctx={ctx} />{/* علامات مجمعة حول ميزان */}
    <Balance tilt={6} left="<" right=">" ctx={ctx} scale={0.78} />
    {[["≥", 150, 196, C.violet], ["≤", 858, 196, "#EC4899"], ["<", 150, 428, C.sky], [">", 858, 428, C.green]].map(([s, x, y, col], i) => (
      <Orb key={i} x={x as number} y={(y as number) + Math.sin(T * 2.4 + i * 1.6) * 8} r={52} s={s as string} ctx={ctx}
        delay={0.4 + i * 0.18} fill={i % 2 ? "url(#qCopper)" : "url(#qBall)"} tcol="#FFFFFF" />
    ))}
    <Pill x={504} y={522} s="اقلب عند السالب" color={C.red} ctx={ctx} delay={1.3} w={380} />
  </g>);
};

/* ================= البيانات والرسوم ================= */
const polar = (cx: number, cy: number, r: number, deg: number) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as const;
};
const slice = (cx: number, cy: number, r: number, a0: number, a1: number) => {
  const [x0, y0] = polar(cx, cy, r, a0), [x1, y1] = polar(cx, cy, r, a1);
  return `M${cx} ${cy} L${x0} ${y0} A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1} ${y1} Z`;
};

const dataCharts = (ctx: QCtx): React.ReactNode => {
  const { idx, T, bob } = ctx;
  if (idx === 0) { // أعمدة كأبراج مدينة مضيئة النوافذ
    const bars = [
      { x: 286, h: 168, v: "٤", c: C.sky }, { x: 452, h: 292, v: "٧", c: C.blue },
      { x: 618, h: 208, v: "٥", c: C.violet }, { x: 784, h: 332, v: "٨", c: "#EC4899" },
    ];
    return (<g><StationMark ctx={ctx} />
      {bars.map((b, i) => {
        const hh = b.h * Math.min(1, ctx.dt / 2.2);
        return (<g key={i}>
          <Bar3D x={b.x} h={b.h} color={b.c} label={b.v} ctx={ctx} w={118} />
          {Array.from({ length: 12 }).map((_, k) => {
            const col = k % 3, row = Math.floor(k / 3);
            const wy = 520 - hh + 34 + row * 52;
            if (wy > 492) return null;
            return <rect key={k} x={b.x + 16 + col * 36} y={wy} width={22} height={28} rx={5}
              fill="#FEF9C3" opacity={0.45 + 0.5 * (0.5 + 0.5 * Math.sin(T * 2.6 + i * 2 + k * 1.3))} />;
          })}
        </g>);
      })}
      <Person x={142} color={C.blue} ctx={ctx} />
      <Chip x={560} y={88} label="الأعمدة تحكي القصة" ctx={ctx} delay={0.7} w={540} />
      <Sign x={150} y={196} s="الأطول: الأكثر" ctx={ctx} delay={1.5} />
    </g>);
  }
  if (idx === 1) { // أعمدة مبيعات فاكهة بأجسام فوقها
    const bars = [
      { x: 140, h: 168, v: "٤", c: "#EF4444", name: "تفاح" },
      { x: 372, h: 264, v: "٧", c: C.amber, name: "موز" },
      { x: 604, h: 210, v: "٥", c: C.violet, name: "عنب" },
      { x: 836, h: 252, v: "٦", c: "#F97316", name: "برتقال" },
    ];
    return (<g><StationMark ctx={ctx} />
      <line x1={70} y1={520} x2={962} y2={520} stroke={C.deep} strokeWidth={8} strokeLinecap="round" />
      {bars.map((b, i) => {
        const hh = b.h * Math.min(1, ctx.dt / 2.2);
        return (<g key={i}>
          <Bar3D x={b.x - 58} h={b.h} color={b.c} label={b.v} ctx={ctx} w={116} />
          <Apple x={b.x} y={520 - hh - 86} r={34} color={b.c} ctx={ctx} delay={0.9 + i * 0.25} />
          <Txt x={b.x} y={554} s={b.name} size={29} color={C.deep} />
        </g>);
      })}
      <Chip x={504} y={84} label="مبيعات الفاكهة" ctx={ctx} delay={0.5} w={470} />
    </g>);
  }
  if (idx === 2) { // فخ: محور مقصوص يضخّم الفرق
    const chart = (ox: number, h1: number, h2: number, base: string, col: string, broken: boolean) => (
      <g>
        <line x1={ox} y1={442} x2={ox + 330} y2={442} stroke={C.deep} strokeWidth={7} strokeLinecap="round" />
        <line x1={ox} y1={442} x2={ox} y2={262} stroke={C.deep} strokeWidth={7} strokeLinecap="round" />
        {broken && <path d={`M${ox - 16} 428 l32 -14 l-32 -14 l32 -14`} fill="none" stroke={C.red} strokeWidth={7} strokeLinejoin="round" />}
        {[{ dx: 58, h: h1, v: "٥" }, { dx: 196, h: h2, v: "٦" }].map((b, i) => {
          const hh = b.h * grow(ctx, 0.5 + i * 0.3, 1.2);
          return (<g key={i} filter="url(#qShadow)">
            <rect x={ox + b.dx} y={442 - hh} width={96} height={hh} rx={12} fill={i ? col : C.sky} stroke="#FFFFFF" strokeWidth={4} />
            <rect x={ox + b.dx + 12} y={442 - hh + 10} width={20} height={Math.max(0, hh - 20)} rx={9} fill="#FFFFFF" opacity={0.35} />
            <Txt x={ox + b.dx + 48} y={428 - hh} s={b.v} size={36} color={C.deep} /></g>);
        })}
        <Txt x={ox - 4} y={474} s={base} size={30} color={broken ? C.red : C.green} />
      </g>);
    return (<g><StationMark ctx={ctx} />
      <Panel x={62} y={206} w={408} h={272} stroke={C.red} fill="#FEF2F2" ctx={ctx} />
      <Panel x={538} y={206} w={408} h={272} stroke={C.green} fill="#ECFDF5" ctx={ctx} delay={0.35} />
      <Txt x={128} y={218} s="خطأ" size={34} color={C.red} />
      <Txt x={884} y={218} s="صواب" size={34} color={C.green} />
      {chart(118, 92, 176, "٤", C.red, true)}
      {chart(594, 128, 154, "٠", C.green, false)}
      <Chip x={266} y={522} label="محور مقصوص يخدع" color={C.red} ctx={ctx} delay={1.7} w={410} />
      <Chip x={742} y={522} label="ابدأ من الصفر" color={C.green} ctx={ctx} delay={1.9} w={410} />
    </g>);
  }
  if (idx === 3) { // من الجمع إلى العلامات إلى الأعمدة
    return (<g><StationMark ctx={ctx} /><Steps ctx={ctx} labels={["اجمع البيانات", "صنّف بعلامات", "ارسم الأعمدة"]} />
      <g opacity={fade(ctx, 0.4)}>
        <Apple x={142} y={352} r={38} color="#EF4444" ctx={ctx} delay={0.4} />
        <Apple x={214} y={330} r={42} color={C.amber} ctx={ctx} delay={0.55} />
        <Apple x={278} y={356} r={36} color={C.violet} ctx={ctx} delay={0.7} />
        <path d="M104 386 L316 386 L282 432 L138 432 Z" fill="url(#qWood)" stroke="#92400E" strokeWidth={6} strokeLinejoin="round" filter="url(#qShadow)" />
      </g>
      <g transform={`translate(504 282) rotate(${Math.sin(T * 1.8) * 2})`} opacity={fade(ctx, 0.9)} filter="url(#qShadow)">
        <rect x={-112} y={-78} width={224} height={142} rx={16} fill="#FFFFFF" stroke={C.violet} strokeWidth={6} />
        <circle cx={0} cy={-78} r={17} fill="url(#qMetal)" stroke="#475569" strokeWidth={4} />
        {[0, 1].map(row => (
          <g key={row}>{[0, 1, 2, 3].map(k => (
            <line key={k} x1={-76 + k * 30} y1={-38 + row * 58} x2={-76 + k * 30} y2={2 + row * 58}
              stroke={row ? C.violet : C.blue} strokeWidth={9} strokeLinecap="round" opacity={fade(ctx, 1.0 + row * 0.4 + k * 0.12)} />))}
            <line x1={-92} y1={-8 + row * 58} x2={34} y2={-24 + row * 58} stroke={C.red} strokeWidth={9} strokeLinecap="round"
              opacity={fade(ctx, 1.5 + row * 0.4)} /></g>))}
      </g>
      {[{ dx: -96, h: 96, v: "٥", c: C.sky }, { dx: -32, h: 148, v: "٨", c: C.blue }, { dx: 32, h: 70, v: "٤", c: "#EC4899" }, { dx: 96, h: 120, v: "٦", c: C.green }].map((b, i) => {
        const hh = b.h * grow(ctx, 1.3 + i * 0.22, 1.0);
        return (<g key={i} filter="url(#qShadow)">
          <rect x={826 + b.dx - 27} y={244 - hh} width={54} height={hh} rx={10} fill={b.c} stroke="#FFFFFF" strokeWidth={4} />
          <Txt x={826 + b.dx} y={228 - hh} s={b.v} size={32} color={C.deep} /></g>);
      })}
      <Arrow x1={330} y1={320} x2={392} y2={282} ctx={ctx} delay={1.0} color={C.violet} />
      <Arrow x1={642} y1={252} x2={700} y2={214} ctx={ctx} delay={1.6} color={C.green} />
    </g>);
  }
  if (idx === 4) { // فطيرة ناقصة الشريحة
    const cx = 504, cy = 356, r = 150;
    return (<g><StationMark ctx={ctx} /><Sparkles ctx={ctx} />
      <g transform={`rotate(${Math.sin(T * 1.4) * 3} ${cx} ${cy})`} filter="url(#qShadow)">
        <path d={slice(cx, cy, r, 0, 180)} fill={C.violet} stroke="#FFFFFF" strokeWidth={7} strokeLinejoin="round" opacity={fade(ctx, 0.3)} />
        <path d={slice(cx, cy, r, 180, 270)} fill={C.green} stroke="#FFFFFF" strokeWidth={7} strokeLinejoin="round" opacity={fade(ctx, 0.55)} />
        <path d={slice(cx, cy, r, 270, 360)} fill="url(#qMetal)" stroke="#FFFFFF" strokeWidth={7} strokeLinejoin="round"
          strokeDasharray="14 10" opacity={fade(ctx, 0.8)} />
        <Txt x={cx + 74} y={cy + 14} s="½" size={54} color="#FFFFFF" />
        <Txt x={cx - 66} y={cy + 76} s="¼" size={44} color="#FFFFFF" />
        <Txt x={cx - 66} y={cy - 52 + bob * 0.4} s="؟" size={62} color={C.amber} />
        <circle cx={cx} cy={cy} r={17} fill="#FFFFFF" stroke={C.deep} strokeWidth={5} />
      </g>
      <Balloon x={168} y={308} s="½" color={C.violet} ctx={ctx} delay={1.0} />
      <Balloon x={852} y={308} s="¼" color="#EC4899" ctx={ctx} delay={1.2} />
      <Chip x={504} y={522} label="ما نصيب الشريحة؟" ctx={ctx} delay={1.5} w={470} color={C.amber} />
    </g>);
  }
  return (<g><StationMark ctx={ctx} /><Sparkles ctx={ctx} />{/* أنواع الرسوم مجمعة */}
    {[
      { x: 214, label: "أعمدة", col: C.blue },
      { x: 504, label: "دائري", col: C.violet },
      { x: 794, label: "خطي", col: C.green },
    ].map((c, i) => (
      <g key={i} opacity={fade(ctx, 0.25 + i * 0.25)}>
        <Panel x={c.x - 138} y={168} w={276} h={252} stroke={c.col} ctx={ctx} delay={0.25 + i * 0.25} />
        {i === 0 && [{ dx: -78, h: 92 }, { dx: -26, h: 152 }, { dx: 26, h: 116 }, { dx: 78, h: 178 }].map((b, k) => {
          const hh = b.h * grow(ctx, 0.6 + k * 0.18, 1.0);
          return <rect key={k} x={c.x + b.dx - 21} y={386 - hh} width={42} height={hh} rx={9}
            fill={PALETTE[k % PALETTE.length]} stroke="#FFFFFF" strokeWidth={4} filter="url(#qShadow)" />;
        })}
        {i === 1 && <g transform={`rotate(${T * 14} ${c.x} 294)`} filter="url(#qShadow)">
          <path d={slice(c.x, 294, 88, 0, 150)} fill={C.violet} stroke="#FFFFFF" strokeWidth={6} strokeLinejoin="round" />
          <path d={slice(c.x, 294, 88, 150, 255)} fill="#EC4899" stroke="#FFFFFF" strokeWidth={6} strokeLinejoin="round" />
          <path d={slice(c.x, 294, 88, 255, 360)} fill="url(#qSun)" stroke="#FFFFFF" strokeWidth={6} strokeLinejoin="round" /></g>}
        {i === 2 && <g>
          <line x1={c.x - 102} y1={386} x2={c.x + 104} y2={386} stroke={C.deep} strokeWidth={6} strokeLinecap="round" />
          <line x1={c.x - 102} y1={386} x2={c.x - 102} y2={206} stroke={C.deep} strokeWidth={6} strokeLinecap="round" />
          <polyline points={`${c.x - 84},348 ${c.x - 34},282 ${c.x + 16},316 ${c.x + 84},222`} fill="none"
            stroke={C.green} strokeWidth={11} strokeLinecap="round" strokeLinejoin="round"
            strokeDasharray="420" strokeDashoffset={420 * (1 - grow(ctx, 0.7, 1.8))} />
          {[[-84, 348], [-34, 282], [16, 316], [84, 222]].map(([dx, y], k) => (
            <Orb key={k} x={c.x + dx} y={y} r={17} ctx={ctx} delay={0.9 + k * 0.3} fill="url(#qSun)" />))}
        </g>}
        <Pill x={c.x} y={478} s={c.label} color={c.col} ctx={ctx} delay={0.9 + i * 0.2} w={240} />
      </g>))}
  </g>);
};

export const QUANT_C: Record<string, (ctx: QCtx) => React.ReactNode> = {
  "gat-exponents": exponents,
  "gat-geometry-areas": areas,
  "gat-counting": counting,
  "gat-inequalities": inequalities,
  "gat-data-charts": dataCharts,
};
