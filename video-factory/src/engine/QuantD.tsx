import React from "react";
import { QCtx, C, PALETTE, Chip, Arrow, StationMark, Bar3D, Balance, Person } from "./QuantKit";

// مشاهد كمي مخصصة: معدلات العمل، الربح والخسارة، المضلعات، التناسب، الخلط
// كل درس ست محطات مختلفة التكوين جذريا: استعارة، مثال، فخ، خطوات، اختبار، خلاصة

const cl = (v: number) => Math.max(0, Math.min(1, v));
const ap = (ctx: QCtx, delay: number, dur = 0.6) => cl((ctx.dt - delay) / dur);
const pts = (cx: number, cy: number, r: number, n: number, rot = -Math.PI / 2) =>
  Array.from({ length: n }, (_, i) => {
    const a = rot + (i / n) * Math.PI * 2;
    return `${cx + Math.cos(a) * r},${cy + Math.sin(a) * r}`;
  }).join(" ");
const vtx = (cx: number, cy: number, r: number, n: number, rot = -Math.PI / 2) =>
  Array.from({ length: n }, (_, i) => {
    const a = rot + (i / n) * Math.PI * 2;
    return { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r };
  });

const Txt: React.FC<{ x: number; y: number; s: string; size?: number; color?: string; anchor?: string }> =
  ({ x, y, s, size = 36, color = C.deep, anchor = "middle" }) => (
    <text x={x} y={y} textAnchor={anchor as "middle"} fontSize={size} fontWeight={900} fill={color}
      stroke="#FFFFFF" strokeWidth={size / 7} paintOrder="stroke" strokeLinejoin="round">{s}</text>
  );

const Coin: React.FC<{ x: number; y: number; r?: number; label?: string; ctx: QCtx; delay?: number }> =
  ({ x, y, r = 34, label, ctx, delay = 0 }) => {
    const p = ap(ctx, delay, 0.45); if (p <= 0) return null;
    const yy = y + Math.sin(ctx.T * 2.6 + x * 0.05) * 6 - (1 - p) * 46;
    return (<g opacity={p} filter="url(#qShadow)">
      <circle cx={x} cy={yy} r={r * (0.5 + p * 0.5)} fill="url(#qSun)" stroke="#B45309" strokeWidth={5} />
      <circle cx={x} cy={yy} r={r * 0.68 * (0.5 + p * 0.5)} fill="none" stroke="#D97706" strokeWidth={3} strokeDasharray="5 6" />
      {label && <text x={x} y={yy + r * 0.34} textAnchor="middle" fontSize={r * 0.95} fontWeight={900} fill="#92400E">{label}</text>}
    </g>);
  };

const Panel: React.FC<{ x: number; y: number; w: number; h: number; color: string; tilt?: number; ctx: QCtx; delay?: number }> =
  ({ x, y, w, h, color, tilt = 0, ctx, delay = 0.2 }) => {
    const p = ap(ctx, delay); if (p <= 0) return null;
    return (<g opacity={p * 0.96} transform={`rotate(${tilt} ${x + w / 2} ${y + h / 2}) translate(0 ${(1 - p) * 26})`} filter="url(#qShadow)">
      <rect x={x} y={y} width={w} height={h} rx={30} fill="url(#qGlass)" stroke={color} strokeWidth={7} />
      <rect x={x + 14} y={y + 12} width={w - 28} height={44} rx={20} fill="#FFFFFF" opacity={0.5} />
    </g>);
  };

const Tag: React.FC<{ x: number; y: number; label: string; color?: string; rot?: number; ctx: QCtx; delay?: number; w?: number }> =
  ({ x, y, label, color = C.blue, rot = -6, ctx, delay = 0.5, w = 210 }) => {
    const p = ap(ctx, delay, 0.5); if (p <= 0) return null;
    const sway = Math.sin(ctx.T * 2.2 + x) * 3;
    return (<g opacity={p} transform={`rotate(${rot + sway} ${x} ${y - 52})`} filter="url(#qShadow)">
      <line x1={x} y1={y - 86} x2={x} y2={y - 34} stroke="#92400E" strokeWidth={5} strokeDasharray="7 6" />
      <rect x={x - w / 2} y={y - 38} width={w} height={76} rx={18} fill="url(#qWood)" stroke="#92400E" strokeWidth={5} />
      <circle cx={x} cy={y - 22} r={9} fill="#FFFBEB" stroke="#92400E" strokeWidth={4} />
      <text x={x} y={y + 24} textAnchor="middle" fontSize={label.length > 9 ? 30 : 38} fontWeight={900} fill="#FFFFFF"
        stroke={color} strokeWidth={5} paintOrder="stroke">{label}</text>
    </g>);
  };

const Clock: React.FC<{ x: number; y: number; r: number; ctx: QCtx; label?: string; color?: string; broken?: boolean }> =
  ({ x, y, r, ctx, label, color = C.blue, broken }) => (
    <g transform={`rotate(${broken ? -9 + Math.sin(ctx.T * 7) * 2 : Math.sin(ctx.T * 1.8 + x) * 2} ${x} ${y})`} filter="url(#qShadow)">
      <circle cx={x} cy={y} r={r} fill="url(#qMetal)" stroke="#475569" strokeWidth={5} />
      <circle cx={x} cy={y} r={r * 0.82} fill="#FFFFFF" stroke={color} strokeWidth={5} />
      {Array.from({ length: 12 }).map((_, i) => {
        const a = (i / 12) * Math.PI * 2;
        return <circle key={i} cx={x + Math.cos(a) * r * 0.66} cy={y + Math.sin(a) * r * 0.66} r={r * 0.055} fill={color} />;
      })}
      <line x1={x} y1={y} x2={x + Math.cos(ctx.T * 1.4 - 1.57) * r * 0.5} y2={y + Math.sin(ctx.T * 1.4 - 1.57) * r * 0.5}
        stroke={C.ink} strokeWidth={r * 0.11} strokeLinecap="round" />
      <line x1={x} y1={y} x2={x + Math.cos(ctx.T * 4.2 - 1.57) * r * 0.68} y2={y + Math.sin(ctx.T * 4.2 - 1.57) * r * 0.68}
        stroke={C.red} strokeWidth={r * 0.07} strokeLinecap="round" />
      {broken && <path d={`M${x - r * 0.5} ${y - r * 0.7} L${x - r * 0.1} ${y - r * 0.15} L${x - r * 0.42} ${y + r * 0.3} L${x + r * 0.05} ${y + r * 0.75}`}
        fill="none" stroke={C.red} strokeWidth={6} strokeLinejoin="round" />}
      <circle cx={x} cy={y} r={r * 0.13} fill="url(#qSun)" stroke="#B45309" strokeWidth={3} />
      {label && <Txt x={x} y={y + r + 44} s={label} size={34} color={color} />}
    </g>
  );

const Gear: React.FC<{ x: number; y: number; r: number; color: string; ctx: QCtx; dir?: number; speed?: number }> =
  ({ x, y, r, color, ctx, dir = 1, speed = 1 }) => (
    <g filter="url(#qShadow)">
      <g transform={`rotate(${dir * ctx.T * 42 * speed} ${x} ${y})`}>
        {Array.from({ length: 9 }).map((_, i) => (
          <rect key={i} x={x - r * 0.16} y={y - r * 1.22} width={r * 0.32} height={r * 0.42} rx={r * 0.1}
            fill={color} stroke="#FFFFFF" strokeWidth={3} transform={`rotate(${i * 40} ${x} ${y})`} />
        ))}
        <circle cx={x} cy={y} r={r} fill="url(#qMetal)" stroke={color} strokeWidth={8} />
        <circle cx={x} cy={y} r={r * 0.62} fill="url(#qGlass)" stroke={color} strokeWidth={4} />
        {[0, 1, 2].map(i => {
          const a = (i / 3) * Math.PI * 2;
          return <circle key={i} cx={x + Math.cos(a) * r * 0.4} cy={y + Math.sin(a) * r * 0.4} r={r * 0.15} fill={color} />;
        })}
      </g>
      <circle cx={x} cy={y} r={r * 0.24} fill="url(#qSun)" stroke="#B45309" strokeWidth={4} />
    </g>
  );

const Flask: React.FC<{ x: number; y: number; s?: number; level: number; color: string; ctx: QCtx; label?: string; tilt?: number }> =
  ({ x, y, s = 1, level, color, ctx, label, tilt = 0 }) => {
    const lv = cl(level) * ap(ctx, 0.4, 2.4);
    const topY = 96 - lv * 128;
    return (<g transform={`translate(${x} ${y}) scale(${s}) rotate(${tilt})`} filter="url(#qShadow)">
      <path d="M-34 -150 L34 -150 L34 -78 L112 78 Q120 104 92 104 L-92 104 Q-120 104 -112 78 L-34 -78 Z"
        fill="url(#qGlass)" stroke={C.deep} strokeWidth={7} strokeLinejoin="round" />
      <clipPath id={`fl-${x}-${y}`}><path d="M-30 -74 L30 -74 L106 76 Q112 98 90 98 L-90 98 Q-112 98 -106 76 Z" /></clipPath>
      <g clipPath={`url(#fl-${x}-${y})`}>
        <path d={`M-120 ${topY} Q -60 ${topY - 14 + Math.sin(ctx.T * 3.4 + x) * 7} 0 ${topY} T 120 ${topY} L120 110 L-120 110 Z`}
          fill={color} opacity={0.82} />
        {Array.from({ length: 7 }).map((_, i) => {
          const p = (ctx.T * (0.16 + i * 0.03) + i / 7) % 1;
          return <circle key={i} cx={-70 + i * 23 + Math.sin(ctx.T * 3 + i * 2) * 8} cy={92 - p * (96 - topY)}
            r={6 + (i % 3) * 3} fill="#FFFFFF" opacity={0.75} />;
        })}
      </g>
      <rect x={-44} y={-168} width={88} height={26} rx={11} fill="url(#qCopper)" stroke="#7C2D12" strokeWidth={4} />
      <path d="M-78 -30 L-52 66" stroke="#FFFFFF" strokeWidth={13} strokeLinecap="round" opacity={0.55} />
      {label && <text x={0} y={52} textAnchor="middle" fontSize={44} fontWeight={900} fill="#FFFFFF"
        stroke={C.deep} strokeWidth={6} paintOrder="stroke">{label}</text>}
    </g>);
  };

const Crate: React.FC<{ x: number; y: number; s?: number; color?: string; ctx: QCtx; delay?: number }> =
  ({ x, y, s = 1, color = C.amber, ctx, delay = 0.3 }) => {
    const p = ap(ctx, delay); if (p <= 0) return null;
    return (<g opacity={p} transform={`translate(${x} ${y + (1 - p) * -60 + Math.sin(ctx.T * 2 + x) * 3}) scale(${s})`} filter="url(#qShadow)">
      <rect x={-86} y={-70} width={172} height={140} rx={16} fill="url(#qWood)" stroke="#92400E" strokeWidth={6} />
      <path d="M-86 -70 L86 70 M86 -70 L-86 70" stroke="#92400E" strokeWidth={9} opacity={0.55} />
      <rect x={-86} y={-70} width={172} height={34} rx={14} fill={color} stroke="#FFFFFF" strokeWidth={4} />
      <circle cx={0} cy={18} r={26} fill="url(#qSun)" stroke="#B45309" strokeWidth={5} />
    </g>);
  };

const PolyShape: React.FC<{ x: number; y: number; r: number; n: number; color: string; ctx: QCtx; rot?: number; label?: string; dashed?: boolean }> =
  ({ x, y, r, n, color, ctx, rot = 0, label, dashed }) => (
    <g filter="url(#qShadow)">
      <polygon points={pts(x, y, r, n, -Math.PI / 2 + rot)} fill={color} fillOpacity={0.78}
        stroke={dashed ? C.amber : "#FFFFFF"} strokeWidth={8} strokeLinejoin="round" strokeDasharray={dashed ? "16 12" : undefined} />
      <polygon points={pts(x - r * 0.14, y - r * 0.16, r * 0.72, n, -Math.PI / 2 + rot)} fill="url(#qGlass)" opacity={0.75} />
      {vtx(x, y, r, n, -Math.PI / 2 + rot).map((v, i) => (
        <circle key={i} cx={v.x} cy={v.y} r={15 + Math.sin(ctx.T * 3.4 + i * 1.4) * 3.5}
          fill="url(#qBall)" stroke="#FFFFFF" strokeWidth={4} />
      ))}
      {label && <Txt x={x} y={y + 16} s={label} size={46} color="#FFFFFF" />}
    </g>
  );

const Drop: React.FC<{ x: number; y: number; r?: number; color: string; ctx: QCtx; delay?: number }> =
  ({ x, y, r = 30, color, ctx, delay = 0 }) => {
    const p = ap(ctx, delay, 0.5); if (p <= 0) return null;
    const yy = y + Math.sin(ctx.T * 2.8 + x * 0.07) * 8;
    return (<g opacity={p} filter="url(#qShadow)">
      <path d={`M${x} ${yy - r * 1.5} Q ${x + r} ${yy - r * 0.1} ${x + r * 0.82} ${yy + r * 0.55}
        A ${r * 0.85} ${r * 0.85} 0 1 1 ${x - r * 0.82} ${yy + r * 0.55} Q ${x - r} ${yy - r * 0.1} ${x} ${yy - r * 1.5} Z`}
        fill={color} stroke="#FFFFFF" strokeWidth={5} strokeLinejoin="round" />
      <ellipse cx={x - r * 0.34} cy={yy + r * 0.18} rx={r * 0.2} ry={r * 0.34} fill="#FFFFFF" opacity={0.75}
        transform={`rotate(-18 ${x - r * 0.34} ${yy + r * 0.18})`} />
    </g>);
  };

const Stairs: React.FC<{ ctx: QCtx }> = ({ ctx }) => (
  <g filter="url(#qShadow)">
    {[0, 1, 2].map(i => {
      const p = ap(ctx, 0.25 + i * 0.45, 0.7);
      const x = 84 + i * 308, top = 452 - i * 92;
      return (<g key={i} opacity={p} transform={`translate(0 ${(1 - p) * 70})`}>
        <polygon points={`${x},${top} ${x + 26},${top - 22} ${x + 252},${top - 22} ${x + 226},${top}`} fill="#FFFFFF" opacity={0.6} />
        <rect x={x} y={top} width={226} height={520 - top} rx={16} fill={PALETTE[i + 1]} stroke="#FFFFFF" strokeWidth={5} />
        <rect x={x + 16} y={top + 16} width={30} height={Math.max(0, 520 - top - 32)} rx={13} fill="#FFFFFF" opacity={0.32} />
      </g>);
    })}
  </g>
);

/* ================= معدلات العمل ================= */
const workRates = (ctx: QCtx): React.ReactNode => {
  const { T, dt, bob } = ctx;
  switch (ctx.idx) {
    case 0: return (<g><StationMark ctx={ctx} />
      {/* جدار يبنى طوبة طوبة بين عاملين */}
      {Array.from({ length: 5 }).map((_, row) => Array.from({ length: 4 }).map((_, col) => {
        const i = row * 4 + col, p = ap(ctx, 0.3 + i * 0.16, 0.4);
        if (p <= 0) return null;
        const x = 338 + col * 86 + (row % 2) * 40, y = 468 - row * 52;
        return (<g key={i} opacity={p} transform={`translate(0 ${(1 - p) * -90})`} filter="url(#qShadow)">
          <rect x={x} y={y} width={80} height={46} rx={9} fill={i % 3 === 0 ? "url(#qCopper)" : PALETTE[i % 6]}
            stroke="#FFFFFF" strokeWidth={4} />
          <rect x={x + 9} y={y + 7} width={62} height={13} rx={6} fill="#FFFFFF" opacity={0.4} />
        </g>);
      }))}
      <Person x={196} color={C.blue} ctx={ctx} />
      <Person x={820} color={C.violet} ctx={ctx} flip />
      <Coin x={504} y={168 + bob} r={46} label="١" ctx={ctx} delay={1.4} />
      <Txt x={196} y={262} s="عامل" size={36} color={C.blue} />
      <Txt x={820} y={262} s="عامل" size={36} color={C.violet} />
      <Chip x={504} y={524} label="معا ينجزان أسرع" color={C.blue} w={470} ctx={ctx} delay={1.8} />
    </g>);
    case 1: return (<g><StationMark ctx={ctx} />
      {/* خزان زجاجي يمتلئ من أنبوبين */}
      <path d="M120 210 Q 300 190 392 268" fill="none" stroke="url(#qCopper)" strokeWidth={30} strokeLinecap="round" filter="url(#qShadow)" />
      <path d="M888 210 Q 708 190 616 268" fill="none" stroke="url(#qMetal)" strokeWidth={30} strokeLinecap="round" filter="url(#qShadow)" />
      <path d="M392 268 Q 420 340 412 420" fill="none" stroke={C.sky} strokeWidth={17} strokeLinecap="round"
        strokeDasharray="26 20" strokeDashoffset={-T * 190} opacity={0.9} />
      <path d="M616 268 Q 588 340 596 420" fill="none" stroke={C.blue} strokeWidth={23} strokeLinecap="round"
        strokeDasharray="30 18" strokeDashoffset={-T * 260} opacity={0.9} />
      <g filter="url(#qShadow)">
        <rect x={372} y={252} width={264} height={268} rx={34} fill="url(#qGlass)" stroke={C.deep} strokeWidth={8} />
        <clipPath id="tank-w"><rect x={382} y={262} width={244} height={248} rx={26} /></clipPath>
        <g clipPath="url(#tank-w)">
          <rect x={382} y={510 - 248 * ap(ctx, 0.5, 3.4)} width={244} height={248 * ap(ctx, 0.5, 3.4)} fill={C.sky} opacity={0.8} />
          <path d={`M382 ${512 - 248 * ap(ctx, 0.5, 3.4)} Q 444 ${496 - 248 * ap(ctx, 0.5, 3.4) + Math.sin(T * 4) * 7} 504 ${512 - 248 * ap(ctx, 0.5, 3.4)} T 626 ${512 - 248 * ap(ctx, 0.5, 3.4)} L626 520 L382 520 Z`} fill={C.blue} opacity={0.55} />
          {Array.from({ length: 9 }).map((_, i) => {
            const p = (T * (0.2 + i * 0.025) + i / 9) % 1;
            return <circle key={i} cx={412 + i * 24 + Math.sin(T * 3 + i) * 7} cy={500 - p * 215} r={7 + (i % 3) * 3} fill="#FFFFFF" opacity={0.8} />;
          })}
        </g>
        {[0, 1, 2, 3].map(i => <line key={i} x1={600} y1={300 + i * 56} x2={626} y2={300 + i * 56} stroke={C.deep} strokeWidth={6} strokeLinecap="round" />)}
      </g>
      <Tag x={196} y={168} label="٦ ساعات" color={C.violet} ctx={ctx} delay={0.7} />
      <Tag x={812} y={168} label="٣ ساعات" color={C.blue} rot={6} ctx={ctx} delay={1.0} />
      <Coin x={504} y={150 + bob} r={52} label="٢" ctx={ctx} delay={2.6} />
      <Chip x={504} y={524} label="معا: ساعتان" color={C.green} w={400} ctx={ctx} delay={3.0} />
    </g>);
    case 2: return (<g><StationMark ctx={ctx} />
      <Panel x={64} y={196} w={392} h={272} color={C.red} tilt={-3} ctx={ctx} delay={0.3} />
      <Panel x={552} y={196} w={392} h={272} color={C.green} tilt={1.5} ctx={ctx} delay={0.7} />
      <Clock x={180} y={322} r={66} ctx={ctx} color={C.red} broken />
      <Txt x={348} y={306} s="٦ + ٣" size={58} color={C.red} />
      <Txt x={348} y={382} s="= ٩" size={58} color={C.red} />
      <path d="M252 262 L448 420" stroke={C.red} strokeWidth={13} strokeLinecap="round" opacity={ap(ctx, 1.5)} />
      <Txt x={260} y={446} s="جمع الأزمنة" size={34} color={C.red} />
      {[0, 1].map(i => {
        const p = ap(ctx, 1.1 + i * 0.5, 0.6);
        return (<g key={i} opacity={p} transform={`translate(${648 + i * 196} ${322 + Math.sin(T * 2.6 + i * 2) * 8})`} filter="url(#qShadow)">
          <circle r={74} fill={i === 0 ? "url(#qBall)" : "url(#qSun)"} stroke="#FFFFFF" strokeWidth={6} />
          <Txt x={0} y={-8} s="١" size={50} color="#FFFFFF" />
          <line x1={-42} y1={12} x2={42} y2={12} stroke="#FFFFFF" strokeWidth={8} strokeLinecap="round" />
          <Txt x={0} y={58} s={i === 0 ? "٦" : "٣"} size={50} color="#FFFFFF" />
        </g>);
      })}
      <Txt x={746} y={330} s="+" size={64} color={C.green} />
      <Txt x={748} y={446} s="جمع المعدلات" size={34} color={C.green} />
      <Chip x={504} y={524} label="اقلب الزمن أولا" color={C.blue} w={470} ctx={ctx} delay={2.2} />
    </g>);
    case 3: return (<g><StationMark ctx={ctx} />
      <Stairs ctx={ctx} />
      <g transform={`rotate(${Math.sin(T * 2) * 8} 197 330)`}><Clock x={197} y={330} r={78} ctx={ctx} color={C.blue} /></g>
      <Txt x={197} y={202} s="اقلب الزمن" size={34} color={C.blue} />
      {[0, 1].map(i => {
        const p = ap(ctx, 1.2 + i * 0.4, 0.7);
        const x = 504 + (i === 0 ? -86 + p * 40 : 86 - p * 40);
        return (<g key={i} opacity={p} filter="url(#qShadow)">
          <circle cx={x} cy={262 + Math.sin(T * 3 + i * 3) * 8} r={62} fill={PALETTE[i + 2]} stroke="#FFFFFF" strokeWidth={6} />
          <Txt x={x} y={252} s="١" size={42} color="#FFFFFF" />
          <line x1={x - 34} y1={268} x2={x + 34} y2={268} stroke="#FFFFFF" strokeWidth={7} strokeLinecap="round" />
          <Txt x={x} y={308} s={i === 0 ? "٦" : "٣"} size={42} color="#FFFFFF" />
        </g>);
      })}
      <Txt x={504} y={190} s="اجمع المعدل" size={34} color={C.violet} />
      <g transform={`rotate(${180 * ap(ctx, 2.2, 1.1)} 811 196)`} filter="url(#qShadow)">
        <path d="M751 118 L871 118 L828 196 L871 274 L751 274 L794 196 Z" fill="url(#qGlass)" stroke={C.deep} strokeWidth={7} strokeLinejoin="round" />
        <path d="M772 140 L850 140 L818 190 L804 190 Z" fill={C.amber} opacity={0.9} />
        <path d="M786 252 L836 252 L811 214 Z" fill={C.amber} opacity={0.9} />
        <rect x={738} y={102} width={146} height={22} rx={10} fill="url(#qWood)" stroke="#92400E" strokeWidth={4} />
        <rect x={738} y={268} width={146} height={22} rx={10} fill="url(#qWood)" stroke="#92400E" strokeWidth={4} />
      </g>
      <Txt x={811} y={100} s="اقلب الناتج" size={34} color={C.green} />
      <Arrow x1={316} y1={392} x2={404} y2={322} color={C.amber} ctx={ctx} delay={1.4} />
      <Arrow x1={624} y1={300} x2={712} y2={232} color={C.amber} ctx={ctx} delay={2.0} />
      <Chip x={504} y={524} label="ثلاث خطوات فقط" color={C.blue} w={470} ctx={ctx} delay={2.8} />
    </g>);
    case 4: return (<g><StationMark ctx={ctx} />
      {/* ستارة تخفي العمل، وعاملان متساويان */}
      <Person x={188} color={C.blue} ctx={ctx} />
      <Person x={828} color={C.green} ctx={ctx} flip />
      <Tag x={188} y={252} label="٤ ساعات" color={C.blue} ctx={ctx} delay={0.8} />
      <Tag x={828} y={252} label="٤ ساعات" color={C.green} rot={6} ctx={ctx} delay={1.1} />
      <g filter="url(#qShadow)">
        <rect x={356} y={196} width={296} height={324} rx={24} fill="url(#qWood)" stroke="#92400E" strokeWidth={7} />
        {Array.from({ length: 6 }).map((_, i) => (
          <path key={i} d={`M${386 + i * 48} 200 Q ${398 + i * 48 + Math.sin(T * 3 + i) * 9} 358 ${386 + i * 48} 516`}
            fill="none" stroke={i % 2 ? "#B45309" : "#FDE68A"} strokeWidth={17} opacity={0.65} />
        ))}
        <rect x={340} y={178} width={328} height={34} rx={16} fill="url(#qCopper)" stroke="#7C2D12" strokeWidth={5} />
        <circle cx={504} cy={352 + bob} r={64} fill="url(#qSun)" stroke="#B45309" strokeWidth={7} />
        <Txt x={504} y={378 + bob} s="؟" size={76} color="#92400E" />
      </g>
      <Arrow x1={292} y1={392} x2={348} y2={392} color={C.blue} ctx={ctx} delay={1.5} />
      <Arrow x1={716} y1={392} x2={660} y2={392} color={C.green} ctx={ctx} delay={1.8} />
      <Chip x={504} y={524} label="كم يحتاجان معا؟" color={C.amber} w={470} ctx={ctx} delay={2.2} />
    </g>);
    default: return (<g><StationMark ctx={ctx} />
      {/* جدار مكتمل وخزان وساعة وأقراص معدلات حول شارة */}
      {Array.from({ length: 4 }).map((_, row) => Array.from({ length: 5 }).map((_, col) => {
        const i = row * 5 + col, p = ap(ctx, 0.2 + i * 0.07, 0.4);
        return <rect key={i} x={292 + col * 86 + (row % 2) * 40} y={428 - row * 50} width={80} height={44} rx={9}
          opacity={p} fill={PALETTE[i % 6]} stroke="#FFFFFF" strokeWidth={4} filter="url(#qShadow)" />;
      }))}
      <Clock x={168} y={330} r={72} ctx={ctx} color={C.blue} />
      <Flask x={848} y={392} s={0.78} level={1} color={C.sky} ctx={ctx} />
      {[0, 1, 2].map(i => {
        const a = T * 0.55 + (i / 3) * Math.PI * 2;
        return <Coin key={i} x={504 + Math.cos(a) * 238} y={238 + Math.sin(a) * 74} r={40}
          label={["١", "١", "١"][i]} ctx={ctx} delay={0.8 + i * 0.3} />;
      })}
      <circle cx={504} cy={238 + bob} r={88} fill="url(#qBall)" stroke="#FFFFFF" strokeWidth={8} filter="url(#qShadow)" />
      <Txt x={504} y={228 + bob} s="اجمع" size={44} color="#FFFFFF" />
      <Txt x={504} y={282 + bob} s="المعدلات" size={44} color="#FFFFFF" />
      <Chip x={504} y={524} label="لا تجمع الأزمنة" color={C.green} w={470} ctx={ctx} delay={2.0} />
    </g>);
  }
};

/* ================= الربح والخسارة ================= */
const profitLoss = (ctx: QCtx): React.ReactNode => {
  const { T, bob } = ctx;
  switch (ctx.idx) {
    case 0: return (<g><StationMark ctx={ctx} />
      {/* كشك سوق ومظلة وعملات تصعد كبالونات */}
      <g filter="url(#qShadow)">
        <rect x={300} y={392} width={408} height={128} rx={18} fill="url(#qWood)" stroke="#92400E" strokeWidth={6} />
        {[0, 1, 2, 3].map(i => <line key={i} x1={368 + i * 92} y1={398} x2={368 + i * 92} y2={514} stroke="#92400E" strokeWidth={7} opacity={0.5} />)}
        <rect x={322} y={252} width={26} height={150} rx={11} fill="url(#qMetal)" stroke="#475569" strokeWidth={4} />
        <rect x={660} y={252} width={26} height={150} rx={11} fill="url(#qMetal)" stroke="#475569" strokeWidth={4} />
        {Array.from({ length: 7 }).map((_, i) => (
          <path key={i} d={`M${288 + i * 62} 262 L${319 + i * 62} ${196 + Math.sin(T * 2.6 + i) * 5} L${350 + i * 62} 262 Q ${319 + i * 62} 288 ${288 + i * 62} 262 Z`}
            fill={i % 2 ? "#FFFFFF" : C.blue} stroke={C.deep} strokeWidth={4} strokeLinejoin="round" />
        ))}
      </g>
      <Crate x={420} y={348} s={0.72} color={C.green} ctx={ctx} delay={0.5} />
      <Crate x={592} y={348} s={0.72} color="#EC4899" ctx={ctx} delay={0.8} />
      <Person x={172} color={C.green} ctx={ctx} />
      {[0, 1, 2, 3].map(i => (
        <g key={i}>
          <path d={`M${760 + i * 52} ${430 - i * 30} Q ${744 + i * 52} ${368 - i * 34} ${764 + i * 52} ${312 - i * 36}`}
            fill="none" stroke="#92400E" strokeWidth={4} strokeDasharray="6 7" opacity={ap(ctx, 0.8 + i * 0.35)} />
          <Coin x={764 + i * 52} y={282 - i * 38} r={36} label="ر" ctx={ctx} delay={0.8 + i * 0.35} />
        </g>
      ))}
      <Tag x={504} y={140} label="ربح" color={C.green} ctx={ctx} delay={1.6} w={220} />
      <Chip x={504} y={524} label="البيع فوق الشراء" color={C.green} w={500} ctx={ctx} delay={2.0} />
    </g>);
    case 1: return (<g><StationMark ctx={ctx} />
      <Bar3D x={168} h={252} color={C.blue} label="٨٠" ctx={ctx} w={150} />
      <Bar3D x={628} h={315} color={C.green} label="١٠٠" ctx={ctx} w={150} />
      <Crate x={243} y={196} s={0.62} color={C.blue} ctx={ctx} delay={0.9} />
      <Crate x={703} y={142} s={0.62} color={C.green} ctx={ctx} delay={1.2} />
      <Txt x={243} y={486} s="شراء" size={38} color="#FFFFFF" />
      <Txt x={703} y={486} s="بيع" size={38} color="#FFFFFF" />
      <Arrow x1={356} y1={300} x2={596} y2={238} color={C.amber} ctx={ctx} delay={1.5} w={16} />
      {[0, 1, 2].map(i => <Coin key={i} x={432 + i * 66} y={352 - i * 8} r={38} label="٢٠" ctx={ctx} delay={1.9 + i * 0.3} />)}
      <g opacity={ap(ctx, 2.7)} filter="url(#qShadow)">
        <circle cx={504} cy={150 + bob} r={72} fill="url(#qSun)" stroke="#B45309" strokeWidth={7} />
        <Txt x={504} y={170 + bob} s="٢٥٪" size={58} color="#92400E" />
      </g>
      <Chip x={504} y={524} label="ربح ٢٠ ريال" color={C.green} w={430} ctx={ctx} delay={3.0} />
    </g>);
    case 2: return (<g><StationMark ctx={ctx} />
      <Panel x={64} y={200} w={392} h={268} color={C.red} tilt={-3} ctx={ctx} delay={0.3} />
      <Panel x={552} y={200} w={392} h={268} color={C.green} tilt={1.5} ctx={ctx} delay={0.7} />
      <Tag x={260} y={292} label="٢٠ ÷ ١٠٠" color={C.red} ctx={ctx} delay={0.9} w={280} />
      <Txt x={260} y={408} s="على البيع" size={38} color={C.red} />
      <path d="M128 248 L392 428" stroke={C.red} strokeWidth={13} strokeLinecap="round" opacity={ap(ctx, 1.6)} />
      <g filter="url(#qShadow)">
        <polygon points="640,428 856,428 812,352 684,352" fill="url(#qMetal)" stroke="#475569" strokeWidth={5} strokeLinejoin="round" />
        <rect x={664} y={428} width={168} height={26} rx={10} fill="url(#qCopper)" stroke="#7C2D12" strokeWidth={4} />
      </g>
      <Tag x={748} y={292} label="٢٠ ÷ ٨٠" color={C.green} rot={5} ctx={ctx} delay={1.2} w={280} />
      <Txt x={748} y={404} s="على الشراء" size={38} color="#FFFFFF" />
      <Coin x={748} y={238} r={34} label="٪" ctx={ctx} delay={1.9} />
      <Chip x={504} y={524} label="الأساس هو الشراء" color={C.blue} w={500} ctx={ctx} delay={2.3} />
    </g>);
    case 3: return (<g><StationMark ctx={ctx} />
      <Stairs ctx={ctx} />
      <Tag x={197} y={330} label="١٠٠ - ٨٠" color={C.blue} ctx={ctx} delay={0.8} w={250} />
      <Txt x={197} y={196} s="الفرق" size={38} color={C.blue} />
      <Coin x={197} y={404} r={40} label="٢٠" ctx={ctx} delay={1.3} />
      <g opacity={ap(ctx, 1.5)} filter="url(#qShadow)">
        <rect x={386} y={196} width={236} height={118} rx={24} fill="url(#qGlass)" stroke={C.violet} strokeWidth={7} />
        <Txt x={504} y={246} s="٢٠" size={52} color={C.violet} />
        <line x1={428} y1={262} x2={580} y2={262} stroke={C.violet} strokeWidth={8} strokeLinecap="round" />
        <Txt x={504} y={306} s="٨٠" size={52} color={C.blue} />
      </g>
      <Txt x={504} y={168} s="اقسم على الشراء" size={34} color={C.violet} />
      <g opacity={ap(ctx, 2.2)} filter="url(#qShadow)">
        <circle cx={811} cy={196 + bob} r={80} fill="url(#qSun)" stroke="#B45309" strokeWidth={7} />
        <Txt x={811} y={216 + bob} s="٢٥٪" size={62} color="#92400E" />
      </g>
      <Txt x={811} y={92} s="اضرب ١٠٠" size={34} color={C.green} />
      <Arrow x1={316} y1={392} x2={404} y2={322} color={C.amber} ctx={ctx} delay={1.5} />
      <Arrow x1={624} y1={300} x2={712} y2={232} color={C.amber} ctx={ctx} delay={2.1} />
      <Chip x={504} y={524} label="فرق ثم نسبة" color={C.blue} w={440} ctx={ctx} delay={2.8} />
    </g>);
    case 4: return (<g><StationMark ctx={ctx} />
      {/* صندوق هدية غامض يهتز وبطاقتا سعر */}
      <g transform={`rotate(${Math.sin(T * 6) * 2.2} 504 380)`} filter="url(#qShadow)">
        <rect x={364} y={300} width={280} height={212} rx={22} fill="url(#qBall)" stroke={C.deep} strokeWidth={7} />
        <rect x={486} y={300} width={36} height={212} fill="#EC4899" stroke="#FFFFFF" strokeWidth={4} />
        <rect x={338} y={252} width={332} height={62} rx={20} fill="url(#qCopper)" stroke="#7C2D12" strokeWidth={6} />
        <path d="M504 252 Q 420 168 372 214 Q 344 252 432 254 M504 252 Q 588 168 636 214 Q 664 252 576 254"
          fill="none" stroke="#EC4899" strokeWidth={24} strokeLinecap="round" />
        <circle cx={504} cy={416 + bob} r={52} fill="url(#qSun)" stroke="#B45309" strokeWidth={6} />
        <Txt x={504} y={438 + bob} s="٪؟" size={50} color="#92400E" />
      </g>
      <Tag x={200} y={330} label="شراء ٥٠" color={C.blue} ctx={ctx} delay={0.8} w={250} />
      <Tag x={812} y={330} label="بيع ٤٠" color={C.red} rot={7} ctx={ctx} delay={1.1} w={250} />
      <Arrow x1={300} y1={430} x2={700} y2={430} color={C.red} ctx={ctx} delay={1.6} />
      <Txt x={504} y={476} s="خسارة" size={38} color={C.red} />
      <Chip x={504} y={524} label="كم نسبة الخسارة؟" color={C.amber} w={500} ctx={ctx} delay={2.1} />
    </g>);
    default: return (<g><StationMark ctx={ctx} />
      <Balance tilt={7} left="شراء" right="بيع" ctx={ctx} scale={0.92} />
      {[0, 1, 2, 3, 4].map(i => {
        const a = T * 0.5 + (i / 5) * Math.PI * 2;
        return <Coin key={i} x={504 + Math.cos(a) * 330} y={252 + Math.sin(a) * 118} r={38}
          label={i % 2 ? "٪" : "ر"} ctx={ctx} delay={0.6 + i * 0.25} />;
      })}
      <Tag x={504} y={128} label="النسبة من الشراء" color={C.green} ctx={ctx} delay={1.6} w={420} />
      <Chip x={504} y={524} label="ربح فوق، خسارة تحت" color={C.blue} w={540} ctx={ctx} delay={2.1} />
    </g>);
  }
};

/* ================= المضلعات ================= */
const polygons = (ctx: QCtx): React.ReactNode => {
  const { T, bob } = ctx;
  switch (ctx.idx) {
    case 0: return (<g><StationMark ctx={ctx} />
      {/* مضلع حي يدور وحوله أشكال صغيرة في مدار */}
      <PolyShape x={504} y={306} r={168} n={5} color={C.blue} ctx={ctx} rot={Math.sin(T * 0.7) * 0.14} label="٥" />
      {[3, 4, 6, 8].map((n, i) => {
        const a = T * 0.45 + (i / 4) * Math.PI * 2;
        return <PolyShape key={n} x={504 + Math.cos(a) * 342} y={306 + Math.sin(a) * 168}
          r={62} n={n} color={PALETTE[i + 1]} ctx={ctx} rot={T * (i % 2 ? -0.5 : 0.5)} />;
      })}
      {[0, 1, 2, 3, 4].map(i => {
        const v = vtx(504, 306, 168, 5)[i];
        return <path key={i} d={`M${v.x - 34} ${v.y + 26} A 44 44 0 0 1 ${v.x + 34} ${v.y + 26}`}
          fill="none" stroke={C.amber} strokeWidth={7} strokeLinecap="round" opacity={ap(ctx, 1 + i * 0.3)} />;
      })}
      <Chip x={504} y={524} label="أضلاع وزوايا" color={C.blue} w={430} ctx={ctx} delay={1.9} />
    </g>);
    case 1: return (<g><StationMark ctx={ctx} />
      {/* سداسي عسل مقسم من رأس واحد إلى أربعة مثلثات */}
      {(() => {
        const v = vtx(504, 300, 196, 6);
        return (<g filter="url(#qShadow)">
          {[1, 2, 3, 4].map(i => {
            const p = ap(ctx, 0.4 + i * 0.55, 0.6);
            return <polygon key={i} opacity={p}
              points={`${v[0].x},${v[0].y} ${v[i].x},${v[i].y} ${v[i + 1].x},${v[i + 1].y}`}
              fill={PALETTE[i]} fillOpacity={0.82} stroke="#FFFFFF" strokeWidth={6} strokeLinejoin="round" />;
          })}
          <polygon points={pts(504, 300, 196, 6)} fill="url(#qGlass)" opacity={0.35}
            stroke={C.deep} strokeWidth={8} strokeLinejoin="round" />
          {v.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r={i === 0 ? 24 : 16}
            fill={i === 0 ? "url(#qSun)" : "url(#qBall)"} stroke="#FFFFFF" strokeWidth={5} />)}
          <Txt x={504} y={316} s="٤ مثلثات" size={44} color="#FFFFFF" />
        </g>);
      })()}
      <Tag x={196} y={168} label="سداسي" color={C.violet} ctx={ctx} delay={0.8} w={220} />
      <Tag x={812} y={168} label="٤ × ١٨٠" color={C.green} rot={6} ctx={ctx} delay={2.2} w={250} />
      <Coin x={812} y={330} r={58} label="٧٢٠" ctx={ctx} delay={2.8} />
      <Chip x={504} y={524} label="المجموع ٧٢٠ درجة" color={C.blue} w={520} ctx={ctx} delay={3.1} />
    </g>);
    case 2: return (<g><StationMark ctx={ctx} />
      <Panel x={64} y={200} w={392} h={268} color={C.red} tilt={-3} ctx={ctx} delay={0.3} />
      <Panel x={552} y={200} w={392} h={268} color={C.green} tilt={1.5} ctx={ctx} delay={0.7} />
      <PolyShape x={260} y={318} r={96} n={5} color={C.red} ctx={ctx} rot={Math.sin(T * 5) * 0.03} />
      <polygon points="356,238 438,318 356,398" fill={C.red} fillOpacity={0.45} stroke={C.red}
        strokeWidth={6} strokeDasharray="12 10" strokeLinejoin="round" opacity={ap(ctx, 1.2)} />
      <Txt x={260} y={452} s="٥ × ١٨٠" size={44} color={C.red} />
      {(() => {
        const v = vtx(748, 318, 104, 5);
        return (<g filter="url(#qShadow)">
          {[1, 2, 3].map(i => <polygon key={i} opacity={ap(ctx, 1 + i * 0.4, 0.5)}
            points={`${v[0].x},${v[0].y} ${v[i].x},${v[i].y} ${v[i + 1].x},${v[i + 1].y}`}
            fill={PALETTE[i + 2]} fillOpacity={0.85} stroke="#FFFFFF" strokeWidth={5} strokeLinejoin="round" />)}
          <polygon points={pts(748, 318, 104, 5)} fill="none" stroke={C.deep} strokeWidth={7} strokeLinejoin="round" />
        </g>);
      })()}
      <Txt x={748} y={452} s="(٥ - ٢) × ١٨٠" size={40} color={C.green} />
      <Chip x={504} y={524} label="اطرح اثنين أولا" color={C.blue} w={470} ctx={ctx} delay={2.2} />
    </g>);
    case 3: return (<g><StationMark ctx={ctx} />
      <Stairs ctx={ctx} />
      <PolyShape x={197} y={330} r={86} n={3} color={C.blue} ctx={ctx} rot={Math.sin(T * 2) * 0.06} />
      <PolyShape x={504} y={238} r={86} n={4} color={C.violet} ctx={ctx} rot={Math.PI / 4 + Math.sin(T * 2 + 2) * 0.06} />
      <PolyShape x={811} y={146} r={80} n={5} color={C.green} ctx={ctx} rot={Math.sin(T * 2 + 4) * 0.06} />
      <Txt x={197} y={486} s="١٨٠" size={46} color="#FFFFFF" />
      <Txt x={504} y={394} s="٣٦٠" size={46} color="#FFFFFF" />
      <Txt x={811} y={302} s="٥٤٠" size={46} color="#FFFFFF" />
      <Arrow x1={316} y1={392} x2={404} y2={322} color={C.amber} ctx={ctx} delay={1.2} />
      <Arrow x1={624} y1={300} x2={712} y2={232} color={C.amber} ctx={ctx} delay={1.8} />
      <Coin x={350} y={300} r={42} label="+١٨٠" ctx={ctx} delay={1.6} />
      <Coin x={658} y={208} r={42} label="+١٨٠" ctx={ctx} delay={2.2} />
      <Chip x={504} y={524} label="كل ضلع يضيف ١٨٠" color={C.blue} w={520} ctx={ctx} delay={2.6} />
    </g>);
    case 4: return (<g><StationMark ctx={ctx} />
      {/* سباعي متقطع غامض يدور ببطء */}
      <g transform={`rotate(${T * 9} 504 330)`}>
        <PolyShape x={504} y={330} r={158} n={7} color={C.violet} ctx={ctx} dashed />
      </g>
      <circle cx={504} cy={330 + bob} r={66} fill="url(#qSun)" stroke="#B45309" strokeWidth={7} filter="url(#qShadow)" />
      <Txt x={504} y={356 + bob} s="؟" size={80} color="#92400E" />
      {[0, 1, 2].map(i => <Coin key={i} x={176 + i * 328} y={486} r={40} label={["٧", "-", "٢"][i]} ctx={ctx} delay={1 + i * 0.4} />)}
      <Tag x={504} y={196} label="سباعي" color={C.violet} ctx={ctx} delay={0.7} w={220} />
      <Chip x={504} y={524} label="كم مجموع زواياه؟" color={C.amber} w={500} ctx={ctx} delay={2.0} />
    </g>);
    default: return (<g><StationMark ctx={ctx} />
      {/* أشكال مجمعة حول سداسي وأسهم الزوايا الخارجية */}
      <PolyShape x={504} y={300} r={132} n={6} color={C.blue} ctx={ctx} rot={Math.sin(T * 0.8) * 0.08} label="٣٦٠" />
      {[3, 4, 5, 7, 8, 9].map((n, i) => {
        const a = (i / 6) * Math.PI * 2 + Math.sin(T * 0.6) * 0.05;
        return <PolyShape key={n} x={504 + Math.cos(a) * 348} y={300 + Math.sin(a) * 172}
          r={58} n={n} color={PALETTE[i]} ctx={ctx} rot={T * (i % 2 ? -0.4 : 0.4)} />;
      })}
      {vtx(504, 300, 132, 6).map((v, i) => {
        const a = Math.atan2(v.y - 300, v.x - 504);
        return <Arrow key={i} x1={v.x + Math.cos(a) * 22} y1={v.y + Math.sin(a) * 22}
          x2={v.x + Math.cos(a + 0.9) * 66} y2={v.y + Math.sin(a + 0.9) * 66}
          color={C.amber} ctx={ctx} delay={0.7 + i * 0.25} w={9} />;
      })}
      <Chip x={504} y={524} label="الخارجية دائما ٣٦٠" color={C.green} w={560} ctx={ctx} delay={2.0} />
    </g>);
  }
};

/* ================= التناسب ================= */
const proportion = (ctx: QCtx): React.ReactNode => {
  const { T, bob } = ctx;
  switch (ctx.idx) {
    case 0: return (<g><StationMark ctx={ctx} />
      {/* ترسان متعشقان: الكبير بطيء والصغير سريع */}
      <Gear x={356} y={316} r={138} color={C.blue} ctx={ctx} dir={1} speed={0.55} />
      <Gear x={676} y={238} r={86} color="#EC4899" ctx={ctx} dir={-1} speed={1.35} />
      <Gear x={812} y={420} r={62} color={C.green} ctx={ctx} dir={1} speed={1.9} />
      <path d="M236 150 A 150 150 0 0 1 452 150" fill="none" stroke={C.blue} strokeWidth={13}
        strokeLinecap="round" strokeDasharray="30 18" strokeDashoffset={-T * 90} />
      <path d="M612 128 A 92 92 0 0 0 742 128" fill="none" stroke="#EC4899" strokeWidth={13}
        strokeLinecap="round" strokeDasharray="26 16" strokeDashoffset={T * 170} />
      <Tag x={356} y={500} label="كبير بطيء" color={C.blue} ctx={ctx} delay={1.0} w={280} />
      <Tag x={740} y={500} label="صغير سريع" color="#EC4899" rot={5} ctx={ctx} delay={1.4} w={280} />
      <Chip x={504} y={104} label="حين يكبر أحدهما" color={C.blue} w={500} ctx={ctx} delay={1.8} />
    </g>);
    case 1: return (<g><StationMark ctx={ctx} />
      {/* أقلام وريالات في صفين متناسبين */}
      {[0, 1].map(row => {
        const count = row === 0 ? 3 : 5, y = row === 0 ? 218 : 392;
        return (<g key={row}>
          {Array.from({ length: count }).map((_, i) => {
            const p = ap(ctx, 0.4 + row * 0.9 + i * 0.28, 0.5);
            const x = 190 + i * 104;
            return (<g key={i} opacity={p} transform={`translate(${x} ${y + (1 - p) * -70}) rotate(-24)`} filter="url(#qShadow)">
              <rect x={-20} y={-78} width={40} height={118} rx={9} fill={PALETTE[(i + row * 2) % 6]} stroke="#FFFFFF" strokeWidth={4} />
              <polygon points="-20,40 20,40 0,86" fill="url(#qWood)" stroke="#92400E" strokeWidth={4} strokeLinejoin="round" />
              <polygon points="-8,68 8,68 0,86" fill={C.ink} />
              <rect x={-20} y={-96} width={40} height={22} rx={8} fill="#EC4899" stroke="#FFFFFF" strokeWidth={3} />
            </g>);
          })}
          <Txt x={812} y={y + 14} s={row === 0 ? "٣ أقلام" : "٥ أقلام"} size={40} color={row === 0 ? C.blue : C.violet} />
        </g>);
      })}
      {[0, 1, 2].map(i => <Coin key={i} x={700 + i * 62} y={300} r={34} label="ر" ctx={ctx} delay={1.2 + i * 0.3} />)}
      <Tag x={196} y={116} label="١٢ ريال" color={C.green} ctx={ctx} delay={1.5} w={250} />
      <Tag x={812} y={116} label="٢٠ ريال" color={C.green} rot={6} ctx={ctx} delay={2.4} w={250} />
      <Arrow x1={300} y1={300} x2={300} y2={352} color={C.amber} ctx={ctx} delay={2.0} />
      <Chip x={504} y={524} label="القلم ٤ ريال" color={C.blue} w={430} ctx={ctx} delay={2.9} />
    </g>);
    case 2: return (<g><StationMark ctx={ctx} />
      <Panel x={64} y={200} w={392} h={268} color={C.red} tilt={-3} ctx={ctx} delay={0.3} />
      <Panel x={552} y={200} w={392} h={268} color={C.green} tilt={1.5} ctx={ctx} delay={0.7} />
      {[0, 1, 2].map(i => (
        <g key={i} opacity={ap(ctx, 0.8 + i * 0.35)}>
          <circle cx={152 + i * 92} cy={292} r={34} fill="#FDE68A" stroke="#B45309" strokeWidth={5} />
          <rect x={122 + i * 92} y={326} width={60} height={72} rx={22} fill={C.red} stroke="#FFFFFF" strokeWidth={4} />
        </g>
      ))}
      <Clock x={388} y={352} r={58} ctx={ctx} color={C.red} broken />
      <Txt x={260} y={452} s="عمال أكثر، وقت أكثر" size={32} color={C.red} />
      {[0, 1, 2].map(i => (
        <g key={i} opacity={ap(ctx, 1.1 + i * 0.35)}>
          <circle cx={640 + i * 92} cy={292} r={34} fill="#FDE68A" stroke="#B45309" strokeWidth={5} />
          <rect x={610 + i * 92} y={326} width={60} height={72} rx={22} fill={C.green} stroke="#FFFFFF" strokeWidth={4} />
        </g>
      ))}
      <Clock x={876} y={352} r={38} ctx={ctx} color={C.green} />
      <Txt x={748} y={452} s="عمال أكثر، وقت أقل" size={32} color={C.green} />
      <Arrow x1={640} y1={238} x2={856} y2={238} color={C.green} ctx={ctx} delay={2.0} w={11} />
      <Chip x={504} y={524} label="حدد النوع أولا" color={C.blue} w={470} ctx={ctx} delay={2.4} />
    </g>);
    case 3: return (<g><StationMark ctx={ctx} />
      <Stairs ctx={ctx} />
      <g opacity={ap(ctx, 0.7)} filter="url(#qShadow)">
        <circle cx={182} cy={316} r={66} fill="url(#qGlass)" stroke={C.blue} strokeWidth={10} />
        <line x1={230} y1={364} x2={292} y2={426} stroke="url(#qWood)" strokeWidth={26} strokeLinecap="round" />
        <Arrow x1={140} y1={348} x2={140} y2={284} color={C.green} ctx={ctx} delay={1.1} w={11} />
        <Arrow x1={222} y1={284} x2={222} y2={348} color={C.red} ctx={ctx} delay={1.3} w={11} />
      </g>
      <Txt x={197} y={196} s="طردي أم عكسي؟" size={34} color={C.blue} />
      <Coin x={504} y={252} r={80} label="ث" ctx={ctx} delay={1.6} />
      <Txt x={504} y={140} s="جد الثابت" size={38} color={C.violet} />
      <g opacity={ap(ctx, 2.2)} filter="url(#qShadow)">
        <rect x={704} y={96} width={214} height={150} rx={24} fill="url(#qMetal)" stroke="#475569" strokeWidth={6} />
        <rect x={730} y={122} width={162} height={62} rx={14} fill="#0F172A" />
        <Txt x={811} y={168} s="؟" size={52} color="#7DD3FC" />
        {[0, 1, 2].map(i => <circle key={i} cx={756 + i * 56} cy={216} r={17} fill={PALETTE[i + 1]} stroke="#FFFFFF" strokeWidth={4} />)}
      </g>
      <Txt x={811} y={72} s="طبق" size={38} color={C.green} />
      <Arrow x1={316} y1={392} x2={404} y2={322} color={C.amber} ctx={ctx} delay={1.5} />
      <Arrow x1={624} y1={300} x2={712} y2={232} color={C.amber} ctx={ctx} delay={2.1} />
      <Chip x={504} y={524} label="النوع، الثابت، التطبيق" color={C.blue} w={560} ctx={ctx} delay={2.7} />
    </g>);
    case 4: return (<g><StationMark ctx={ctx} />
      {/* آلة غامضة: مدخل معروف ومخرج مغطى */}
      <g filter="url(#qShadow)">
        <rect x={352} y={208} width={304} height={286} rx={36} fill="url(#qMetal)" stroke="#475569" strokeWidth={8} />
        <rect x={384} y={240} width={240} height={112} rx={22} fill="#0F172A" stroke={C.sky} strokeWidth={5} />
        <Txt x={504} y={318} s="٤ ← ٢٨" size={58} color="#7DD3FC" />
        <Gear x={440} y={424} r={44} color={C.blue} ctx={ctx} dir={1} speed={1.2} />
        <Gear x={566} y={424} r={44} color="#EC4899" ctx={ctx} dir={-1} speed={1.2} />
        <circle cx={504} cy={208} r={34} fill="url(#qSun)" stroke="#B45309" strokeWidth={6} />
      </g>
      <Coin x={196} y={300} r={62} label="٦" ctx={ctx} delay={0.9} />
      <Arrow x1={272} y1={330} x2={340} y2={330} color={C.blue} ctx={ctx} delay={1.3} />
      <Arrow x1={668} y1={330} x2={736} y2={330} color={C.amber} ctx={ctx} delay={1.7} />
      <g opacity={ap(ctx, 2.0)} transform={`rotate(${Math.sin(T * 5) * 3} 828 330)`} filter="url(#qShadow)">
        <rect x={756} y={258} width={144} height={144} rx={24} fill="url(#qWood)" stroke="#92400E" strokeWidth={7} />
        <path d="M756 330 L900 330 M828 258 L828 402" stroke="#92400E" strokeWidth={10} opacity={0.55} />
        <Txt x={828} y={356} s="؟" size={76} color="#FFFFFF" />
      </g>
      <Chip x={504} y={524} label="ما المخرج؟" color={C.amber} w={400} ctx={ctx} delay={2.4} />
    </g>);
    default: return (<g><StationMark ctx={ctx} />
      {/* منحنى طردي صاعد ومنحنى عكسي هابط يجمعان حول الثابت */}
      <Panel x={64} y={168} w={392} h={300} color={C.green} ctx={ctx} delay={0.3} />
      <Panel x={552} y={168} w={392} h={300} color="#EC4899" ctx={ctx} delay={0.6} />
      <line x1={116} y1={420} x2={404} y2={420} stroke={C.deep} strokeWidth={7} strokeLinecap="round" />
      <line x1={116} y1={420} x2={116} y2={212} stroke={C.deep} strokeWidth={7} strokeLinecap="round" />
      <path d={`M116 420 L${116 + 288 * ap(ctx, 0.9, 1.8)} ${420 - 196 * ap(ctx, 0.9, 1.8)}`}
        stroke={C.green} strokeWidth={14} strokeLinecap="round" />
      {[0, 1, 2, 3].map(i => <circle key={i} cx={150 + i * 76} cy={396 - i * 52 + Math.sin(T * 3 + i) * 5}
        r={17} fill="url(#qBall)" stroke="#FFFFFF" strokeWidth={4} opacity={ap(ctx, 1.1 + i * 0.35)} />)}
      <Txt x={260} y={452} s="طردي: معا" size={36} color={C.green} />
      <line x1={604} y1={420} x2={892} y2={420} stroke={C.deep} strokeWidth={7} strokeLinecap="round" />
      <line x1={604} y1={420} x2={604} y2={212} stroke={C.deep} strokeWidth={7} strokeLinecap="round" />
      <path d="M624 224 Q 660 392 884 404" fill="none" stroke="#EC4899" strokeWidth={14}
        strokeLinecap="round" strokeDasharray="620" strokeDashoffset={620 * (1 - ap(ctx, 1.2, 1.8))} />
      {[0, 1, 2, 3].map(i => <circle key={i} cx={648 + i * 72} cy={[268, 352, 386, 400][i] + Math.sin(T * 3 + i) * 5}
        r={17} fill="url(#qSun)" stroke="#FFFFFF" strokeWidth={4} opacity={ap(ctx, 1.4 + i * 0.35)} />)}
      <Txt x={748} y={452} s="عكسي: عكسا" size={36} color="#EC4899" />
      <Coin x={504} y={140 + bob} r={56} label="ث" ctx={ctx} delay={2.0} />
      <Chip x={504} y={524} label="الثابت يحكم العلاقة" color={C.blue} w={560} ctx={ctx} delay={2.4} />
    </g>);
  }
};

/* ================= الخلط والمزج ================= */
const mixtures = (ctx: QCtx): React.ReactNode => {
  const { T, bob } = ctx;
  switch (ctx.idx) {
    case 0: return (<g><StationMark ctx={ctx} />
      {/* قارورتان تصبان لونين في دورق كبير دوار */}
      <Flask x={210} y={252} s={0.82} level={0.75} color={C.sky} ctx={ctx} tilt={38 + Math.sin(T * 2) * 5} />
      <Flask x={798} y={252} s={0.82} level={0.75} color="#EC4899" ctx={ctx} tilt={-38 - Math.sin(T * 2 + 2) * 5} />
      <path d="M318 300 Q 400 340 448 392" fill="none" stroke={C.sky} strokeWidth={20} strokeLinecap="round"
        strokeDasharray="30 20" strokeDashoffset={-T * 220} opacity={0.9} />
      <path d="M690 300 Q 608 340 560 392" fill="none" stroke="#EC4899" strokeWidth={20} strokeLinecap="round"
        strokeDasharray="30 20" strokeDashoffset={-T * 220} opacity={0.9} />
      <Flask x={504} y={398} s={1.06} level={0.82} color={C.violet} ctx={ctx} />
      {[0, 1, 2, 3, 4].map(i => {
        const a = T * 1.5 + (i / 5) * Math.PI * 2;
        return <Drop key={i} x={504 + Math.cos(a) * 118} y={432 + Math.sin(a) * 42} r={24}
          color={PALETTE[i]} ctx={ctx} delay={1 + i * 0.3} />;
      })}
      <Chip x={504} y={104} label="لونان يمتزجان" color={C.violet} w={470} ctx={ctx} delay={1.6} />
    </g>);
    case 1: return (<g><StationMark ctx={ctx} />
      <Flask x={212} y={330} s={0.9} level={0.42} color={C.sky} ctx={ctx} label="١٠٪" />
      <Flask x={796} y={330} s={0.9} level={0.66} color="#EC4899" ctx={ctx} label="٢٠٪" />
      <Tag x={212} y={140} label="٢ لتر" color={C.blue} ctx={ctx} delay={0.7} w={220} />
      <Tag x={796} y={140} label="٣ لتر" color="#EC4899" rot={6} ctx={ctx} delay={1.0} w={220} />
      <Arrow x1={322} y1={330} x2={398} y2={356} color={C.sky} ctx={ctx} delay={1.4} />
      <Arrow x1={686} y1={330} x2={610} y2={356} color="#EC4899" ctx={ctx} delay={1.7} />
      <Flask x={504} y={392} s={1.0} level={0.92} color={C.violet} ctx={ctx} label="١٦٪" />
      <Coin x={504} y={168 + bob} r={54} label="٥" ctx={ctx} delay={2.5} />
      <Txt x={504} y={248} s="لتر" size={34} color={C.violet} />
      <Chip x={504} y={524} label="الناتج ١٦٪" color={C.violet} w={430} ctx={ctx} delay={2.9} />
    </g>);
    case 2: return (<g><StationMark ctx={ctx} />
      <Panel x={64} y={200} w={392} h={268} color={C.red} tilt={-3} ctx={ctx} delay={0.3} />
      <Panel x={552} y={200} w={392} h={268} color={C.green} tilt={1.5} ctx={ctx} delay={0.7} />
      <Flask x={176} y={348} s={0.58} level={0.3} color={C.sky} ctx={ctx} label="١٠٪" />
      <Flask x={344} y={348} s={0.58} level={0.92} color="#EC4899" ctx={ctx} label="٢٠٪" />
      <Txt x={260} y={452} s="(١٠ + ٢٠) ÷ ٢" size={38} color={C.red} />
      <path d="M104 240 L416 428" stroke={C.red} strokeWidth={12} strokeLinecap="round" opacity={ap(ctx, 1.7)} />
      <Flask x={664} y={348} s={0.5} level={0.42} color={C.sky} ctx={ctx} label="٢" />
      <Flask x={836} y={340} s={0.72} level={0.66} color="#EC4899" ctx={ctx} label="٣" />
      <Txt x={748} y={452} s="رجح بالكمية" size={38} color={C.green} />
      <Drop x={748} y={238} r={30} color={C.violet} ctx={ctx} delay={1.9} />
      <Chip x={504} y={524} label="ليس متوسطا بسيطا" color={C.blue} w={520} ctx={ctx} delay={2.3} />
    </g>);
    case 3: return (<g><StationMark ctx={ctx} />
      <Stairs ctx={ctx} />
      <Flask x={150} y={348} s={0.62} level={0.5} color={C.sky} ctx={ctx} label="٢" />
      <Txt x={268} y={348} s="×" size={64} color={C.blue} />
      <Coin x={268} y={262} r={46} label="٪" ctx={ctx} delay={1.0} />
      <Txt x={197} y={176} s="كمية × تركيز" size={34} color={C.blue} />
      <Drop x={438} y={262} r={42} color={C.sky} ctx={ctx} delay={1.5} />
      <Txt x={504} y={286} s="+" size={70} color={C.violet} />
      <Drop x={570} y={262} r={42} color="#EC4899" ctx={ctx} delay={1.8} />
      <Txt x={504} y={168} s="اجمع الناتجين" size={34} color={C.violet} />
      <g opacity={ap(ctx, 2.2)} filter="url(#qShadow)">
        <polygon points="716,120 906,120 842,216 780,216" fill="url(#qCopper)" stroke="#7C2D12" strokeWidth={6} strokeLinejoin="round" />
        <rect x={794} y={216} width={34} height={64} rx={12} fill="url(#qMetal)" stroke="#475569" strokeWidth={4} />
        <path d="M716 140 Q 811 176 906 140" fill="none" stroke="#FFFFFF" strokeWidth={10} opacity={0.55} />
      </g>
      <Drop x={811} y={330} r={34} color={C.violet} ctx={ctx} delay={2.6} />
      <Txt x={811} y={88} s="اقسم على الكل" size={34} color={C.green} />
      <Arrow x1={316} y1={392} x2={404} y2={322} color={C.amber} ctx={ctx} delay={1.5} />
      <Arrow x1={624} y1={300} x2={712} y2={232} color={C.amber} ctx={ctx} delay={2.1} />
      <Chip x={504} y={524} label="رجح، اجمع، اقسم" color={C.blue} w={520} ctx={ctx} delay={2.9} />
    </g>);
    case 4: return (<g><StationMark ctx={ctx} />
      {/* دورق مغطى بفقاعات غامضة وبطاقتا خلط */}
      <Flask x={212} y={348} s={0.78} level={0.8} color={C.amber} ctx={ctx} label="٣٠٪" />
      <Flask x={796} y={348} s={0.78} level={0.8} color={C.sky} ctx={ctx} label="١٠٪" />
      <Tag x={212} y={168} label="١ لتر" color={C.amber} ctx={ctx} delay={0.8} w={220} />
      <Tag x={796} y={168} label="١ لتر" color={C.blue} rot={6} ctx={ctx} delay={1.1} w={220} />
      <Arrow x1={312} y1={360} x2={392} y2={380} color={C.amber} ctx={ctx} delay={1.5} />
      <Arrow x1={696} y1={360} x2={616} y2={380} color={C.sky} ctx={ctx} delay={1.8} />
      <g transform={`rotate(${Math.sin(T * 4.5) * 2.4} 504 400)`}>
        <Flask x={504} y={400} s={1.02} level={0.88} color={C.violet} ctx={ctx} />
        <circle cx={504} cy={430 + bob} r={56} fill="url(#qSun)" stroke="#B45309" strokeWidth={7} filter="url(#qShadow)" />
        <Txt x={504} y={454 + bob} s="٪؟" size={52} color="#92400E" />
      </g>
      <Chip x={504} y={524} label="كم تركيز الخليط؟" color={C.amber} w={520} ctx={ctx} delay={2.3} />
    </g>);
    default: return (<g><StationMark ctx={ctx} />
      {/* دورق كبير وقطرات مجمعة في مدار حوله */}
      <Flask x={504} y={386} s={1.12} level={0.9} color={C.violet} ctx={ctx} label="٪" />
      {[0, 1, 2, 3, 4, 5].map(i => {
        const a = T * 0.55 + (i / 6) * Math.PI * 2;
        return <Drop key={i} x={504 + Math.cos(a) * 340} y={316 + Math.sin(a) * 158} r={36}
          color={PALETTE[i]} ctx={ctx} delay={0.5 + i * 0.25} />;
      })}
      <Coin x={188} y={452} r={44} label="٢" ctx={ctx} delay={1.6} />
      <Coin x={820} y={452} r={44} label="٣" ctx={ctx} delay={1.9} />
      <Tag x={504} y={128} label="متوسط مرجح" color={C.violet} ctx={ctx} delay={2.1} w={380} />
      <Chip x={504} y={524} label="الكمية ترجح التركيز" color={C.blue} w={560} ctx={ctx} delay={2.4} />
    </g>);
  }
};

export const QUANT_D: Record<string, (ctx: QCtx) => React.ReactNode> = {
  "gat-work-rates": workRates,
  "gat-profit-loss": profitLoss,
  "gat-polygons": polygons,
  "gat-proportion": proportion,
  "gat-mixtures": mixtures,
};
