import React from "react";
import { QCtx, C, PALETTE, Chip, Arrow, StationMark, Bar3D, Balance, Person } from "./QuantKit";

// مشاهد كمية مخصصة: خمسة دروس، ست محطات لكل درس، كل محطة تكوين مستقل
// المحاور: ٠ استعارة حية، ١ مثال بأجسام، ٢ فخ، ٣ خطوات تصعد، ٤ اختبار، ٥ خلاصة مجمعة
const cl = (v: number) => Math.max(0, Math.min(1, v));
const ap = (ctx: QCtx, d: number) => cl((ctx.dt - d) / 0.7);
const ez = (p: number) => 1 - Math.pow(1 - p, 3);
const pol = (cx: number, cy: number, r: number, deg: number) => {
  const a = (deg * Math.PI) / 180;
  return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
};

const Txt: React.FC<{ x: number; y: number; s: string; size?: number; color?: string }> = ({ x, y, s, size = 34, color = C.deep }) => (
  <text x={x} y={y} textAnchor="middle" fontSize={size} fontWeight={900} fill={color}>{s}</text>
);

// ظهور صاعد نابض حول نقطة ارتكاز
const Rise: React.FC<{ ctx: QCtx; delay: number; x: number; y: number; children: React.ReactNode }> = ({ ctx, delay, x, y, children }) => {
  const e = ez(ap(ctx, delay));
  return <g opacity={e} transform={`translate(${x} ${y + (1 - e) * 52}) scale(${0.72 + 0.28 * e})`}>{children}</g>;
};

const Coin: React.FC<{ x: number; y: number; r: number; label: string; ctx: QCtx; sub?: string }> = ({ x, y, r, label, ctx, sub }) => (
  <g filter="url(#qShadow)" transform={`translate(${x} ${y + Math.sin(ctx.T * 2.2 + x * 0.02) * 5})`}>
    <circle r={r} fill="url(#qSun)" stroke="#B45309" strokeWidth={5} />
    <circle r={r * 0.76} fill="none" stroke="#B45309" strokeWidth={3} strokeDasharray="7 6" opacity={0.75} />
    <Txt x={0} y={sub ? -2 : r * 0.34} s={label} size={r * 0.72} color="#92400E" />
    {sub && <Txt x={0} y={r * 0.52} s={sub} size={r * 0.34} color="#92400E" />}
  </g>
);

const Orb: React.FC<{ x: number; y: number; r: number; label: string; color: string; ctx: QCtx; bounce?: number }> = ({ x, y, r, label, color, ctx, bounce = 6 }) => (
  <g filter="url(#qShadow)" transform={`translate(${x} ${y + Math.sin(ctx.T * 2.6 + x * 0.03) * bounce})`}>
    <circle r={r} fill={color} stroke="#FFFFFF" strokeWidth={5} />
    <ellipse cx={-r * 0.34} cy={-r * 0.4} rx={r * 0.34} ry={r * 0.2} fill="#FFFFFF" opacity={0.65} transform="rotate(-24)" />
    <Txt x={0} y={r * 0.36} s={label} size={r * 0.78} color="#FFFFFF" />
  </g>
);

const Panel: React.FC<{ x: number; y: number; w: number; h: number; color: string }> = ({ x, y, w, h, color }) => (
  <g filter="url(#qShadow)">
    <rect x={x} y={y} width={w} height={h} rx={30} fill="url(#qGlass)" stroke={color} strokeWidth={6} />
    <rect x={x + 14} y={y + 12} width={w - 28} height={44} rx={20} fill="#FFFFFF" opacity={0.45} />
  </g>
);

// باب خيار في محطات الاختبار
const Door: React.FC<{ x: number; y: number; label: string; color: string; ctx: QCtx; delay: number }> = ({ x, y, label, color, ctx, delay }) => (
  <Rise ctx={ctx} delay={delay} x={x} y={y}>
    <g filter="url(#qShadow)" transform="scale(0.82)">
      <path d="M-72 78 L-72 -28 A72 62 0 0 1 72 -28 L72 78 Z" fill="url(#qWood)" stroke="#92400E" strokeWidth={5} />
      <path d="M-54 66 L-54 -24 A54 48 0 0 1 54 -24 L54 66 Z" fill={color} stroke="#FFFFFF" strokeWidth={4} />
      <circle cx={40} cy={18} r={9} fill="url(#qSun)" stroke="#B45309" strokeWidth={3} />
      <Txt x={0} y={30} s={label} size={44} color="#FFFFFF" />
    </g>
  </Rise>
);

// قاعدة صاعدة تحمل جسما
const Podium: React.FC<{ x: number; top: number; w: number; color: string; label: string; ctx: QCtx; delay: number }> = ({ x, top, w, color, label, ctx, delay }) => {
  const e = ez(ap(ctx, delay));
  const y = 520 - (520 - top) * e;
  return (
    <g filter="url(#qShadow)" opacity={0.25 + 0.75 * e}>
      <polygon points={`${x - w / 2},${y} ${x - w / 2 + 24},${y - 22} ${x + w / 2 + 24},${y - 22} ${x + w / 2},${y}`} fill="#FFFFFF" opacity={0.6} />
      <rect x={x - w / 2} y={y} width={w} height={520 - y} rx={16} fill={color} stroke="#FFFFFF" strokeWidth={4} />
      <rect x={x - w / 2 + 14} y={y + 14} width={26} height={Math.max(0, 520 - y - 28)} rx={12} fill="#FFFFFF" opacity={0.32} />
      <Txt x={x} y={Math.min(508, y + 58)} s={label} size={33} color="#FFFFFF" />
    </g>
  );
};

const Wedge: React.FC<{ cx: number; cy: number; r: number; a1: number; a2: number; fill: string; opacity?: number }> = ({ cx, cy, r, a1, a2, fill, opacity = 0.85 }) => {
  const p1 = pol(cx, cy, r, a1), p2 = pol(cx, cy, r, a2);
  const large = Math.abs(a2 - a1) > 180 ? 1 : 0;
  const sweep = a2 > a1 ? 1 : 0;
  return <path d={`M${cx} ${cy} L${p1.x} ${p1.y} A${r} ${r} 0 ${large} ${sweep} ${p2.x} ${p2.y} Z`} fill={fill} opacity={opacity} stroke="#FFFFFF" strokeWidth={3} />;
};

const Tag: React.FC<{ x: number; y: number; s: number; label: string; sub: string; color: string; ctx: QCtx; rot?: number }> = ({ x, y, s, label, sub, color, ctx, rot = -8 }) => (
  <g filter="url(#qShadow)" transform={`translate(${x} ${y + Math.sin(ctx.T * 2 + x * 0.02) * 6}) rotate(${rot + Math.sin(ctx.T * 1.6 + x) * 3}) scale(${s})`}>
    <path d="M-92 -58 L38 -58 L96 0 L38 58 L-92 58 Z" fill={color} stroke="#FFFFFF" strokeWidth={6} strokeLinejoin="round" />
    <path d="M-92 -58 L38 -58 L96 0 L-92 0 Z" fill="#FFFFFF" opacity={0.28} />
    <circle cx={62} cy={0} r={13} fill="#EFF6FF" stroke="#FFFFFF" strokeWidth={4} />
    <Txt x={-16} y={8} s={label} size={52} color="#FFFFFF" />
    <Txt x={-16} y={44} s={sub} size={25} color="#FFFFFF" />
  </g>
);

const Scissors: React.FC<{ x: number; y: number; ctx: QCtx }> = ({ x, y, ctx }) => {
  const o = 16 + Math.sin(ctx.T * 5) * 13;
  return (
    <g filter="url(#qShadow)" transform={`translate(${x} ${y})`}>
      {[o, -o].map((a, i) => (
        <g key={i} transform={`rotate(${a})`}>
          <polygon points="0,0 86,-9 96,0 86,9" fill="url(#qMetal)" stroke="#475569" strokeWidth={3} />
          <circle cx={-42} cy={i ? 20 : -20} r={19} fill="none" stroke={C.red} strokeWidth={9} />
          <line x1={0} y1={0} x2={-30} y2={i ? 14 : -14} stroke="#475569" strokeWidth={8} strokeLinecap="round" />
        </g>
      ))}
      <circle r={9} fill="url(#qCopper)" stroke="#7C2D12" strokeWidth={3} />
    </g>
  );
};

const Bag: React.FC<{ x: number; y: number; s: number; color: string; label: string; ctx: QCtx }> = ({ x, y, s, color, label, ctx }) => (
  <g filter="url(#qShadow)" transform={`translate(${x} ${y + ctx.bob}) scale(${s})`}>
    <path d="M-34 -62 A34 34 0 0 1 34 -62" fill="none" stroke="#92400E" strokeWidth={10} />
    <path d="M-78 -58 L78 -58 L64 82 L-64 82 Z" fill={color} stroke="#FFFFFF" strokeWidth={5} strokeLinejoin="round" />
    <path d="M-78 -58 L78 -58 L72 6 L-72 6 Z" fill="#FFFFFF" opacity={0.3} />
    <circle cx={-34} cy={-44} r={8} fill="url(#qSun)" /><circle cx={34} cy={-44} r={8} fill="url(#qSun)" />
    <Txt x={0} y={52} s={label} size={40} color="#FFFFFF" />
  </g>
);

const Magnifier: React.FC<{ x: number; y: number; r: number; label: string; ctx: QCtx }> = ({ x, y, r, label, ctx }) => (
  <g filter="url(#qShadow)" transform={`translate(${x + Math.sin(ctx.T * 1.8) * 8} ${y + Math.cos(ctx.T * 2.2) * 6})`}>
    <line x1={r * 0.66} y1={r * 0.66} x2={r * 1.42} y2={r * 1.42} stroke="url(#qWood)" strokeWidth={24} strokeLinecap="round" />
    <circle r={r} fill="url(#qGlass)" stroke="url(#qMetal)" strokeWidth={13} />
    <ellipse cx={-r * 0.36} cy={-r * 0.44} rx={r * 0.34} ry={r * 0.16} fill="#FFFFFF" opacity={0.8} transform="rotate(-28)" />
    <Txt x={0} y={r * 0.34} s={label} size={r * 0.72} color={C.blue} />
  </g>
);

const Gear: React.FC<{ x: number; y: number; r: number; color: string; label: string; ctx: QCtx; dir?: number }> = ({ x, y, r, color, label, ctx, dir = 1 }) => (
  <g filter="url(#qShadow)" transform={`translate(${x} ${y})`}>
    <g transform={`rotate(${dir * ctx.T * 42})`}>
      {Array.from({ length: 9 }).map((_, i) => (
        <rect key={i} x={-r * 0.16} y={-r * 1.14} width={r * 0.32} height={r * 0.42} rx={r * 0.1} fill={color} stroke="#FFFFFF" strokeWidth={3} transform={`rotate(${i * 40})`} />
      ))}
      <circle r={r * 0.88} fill={color} stroke="#FFFFFF" strokeWidth={5} />
      <circle r={r * 0.6} fill="#FFFFFF" opacity={0.28} />
    </g>
    <circle r={r * 0.44} fill="#EFF6FF" stroke="#FFFFFF" strokeWidth={4} />
    <Txt x={0} y={r * 0.2} s={label} size={r * 0.52} color={C.deep} />
  </g>
);

const Clock: React.FC<{ x: number; y: number; r: number; ctx: QCtx; label?: string }> = ({ x, y, r, ctx, label }) => (
  <g filter="url(#qShadow)" transform={`translate(${x} ${y})`}>
    <circle r={r} fill="#FFFFFF" stroke="url(#qWood)" strokeWidth={11} />
    {Array.from({ length: 12 }).map((_, i) => {
      const p1 = pol(0, 0, r * 0.78, i * 30), p2 = pol(0, 0, r * 0.9, i * 30);
      return <line key={i} x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke={C.blue} strokeWidth={4} strokeLinecap="round" />;
    })}
    <line x1={0} y1={0} x2={pol(0, 0, r * 0.52, -90 + ctx.T * 22).x} y2={pol(0, 0, r * 0.52, -90 + ctx.T * 22).y} stroke={C.deep} strokeWidth={9} strokeLinecap="round" />
    <line x1={0} y1={0} x2={pol(0, 0, r * 0.74, -90 + ctx.T * 120).x} y2={pol(0, 0, r * 0.74, -90 + ctx.T * 120).y} stroke={C.red} strokeWidth={6} strokeLinecap="round" />
    <circle r={8} fill="url(#qCopper)" />
    {label && <Txt x={0} y={r + 42} s={label} size={32} />}
  </g>
);

const Gauge: React.FC<{ x: number; y: number; r: number; frac: number; label: string; ctx: QCtx }> = ({ x, y, r, frac, label, ctx }) => {
  const ang = 180 + 180 * cl(frac) + Math.sin(ctx.T * 3.2) * 4;
  const tip = pol(x, y, r * 0.72, ang);
  return (
    <g filter="url(#qShadow)">
      <path d={`M${x - r} ${y} A${r} ${r} 0 0 1 ${x + r} ${y} Z`} fill="#FFFFFF" stroke="url(#qMetal)" strokeWidth={11} />
      <Wedge cx={x} cy={y} r={r * 0.86} a1={180} a2={180 + 180 * cl(frac)} fill={C.sky} opacity={0.55} />
      {Array.from({ length: 7 }).map((_, i) => {
        const p1 = pol(x, y, r * 0.72, 180 + i * 30), p2 = pol(x, y, r * 0.88, 180 + i * 30);
        return <line key={i} x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke={C.deep} strokeWidth={5} strokeLinecap="round" />;
      })}
      <line x1={x} y1={y} x2={tip.x} y2={tip.y} stroke={C.red} strokeWidth={9} strokeLinecap="round" />
      <circle cx={x} cy={y} r={13} fill="url(#qCopper)" stroke="#7C2D12" strokeWidth={3} />
      <Txt x={x} y={y + 46} s={label} size={36} />
    </g>
  );
};

const Car: React.FC<{ x: number; y: number; s: number; color: string; ctx: QCtx; label?: string }> = ({ x, y, s, color, ctx, label }) => (
  <g filter="url(#qShadow)" transform={`translate(${x} ${y + Math.sin(ctx.T * 9) * 2.4}) scale(${s})`}>
    <path d="M-168 34 L-150 -18 L-78 -30 L-38 -78 L72 -78 L122 -30 L168 -14 L176 34 Z" fill={color} stroke="#FFFFFF" strokeWidth={5} strokeLinejoin="round" />
    <path d="M-28 -68 L58 -68 L98 -32 L-58 -32 Z" fill="url(#qGlass)" stroke="#FFFFFF" strokeWidth={4} />
    <line x1={16} y1={-68} x2={16} y2={-32} stroke="#FFFFFF" strokeWidth={6} />
    <rect x={-168} y={16} width={344} height={20} rx={10} fill="#FFFFFF" opacity={0.35} />
    <circle cx={158} cy={4} r={13} fill="url(#qSun)" stroke="#B45309" strokeWidth={3} />
    <circle cx={-158} cy={4} r={10} fill={C.red} />
    {[-104, 104].map((wx) => (
      <g key={wx} transform={`translate(${wx} 42)`}>
        <circle r={36} fill="#0F172A" stroke="#E2E8F0" strokeWidth={7} />
        <g transform={`rotate(${ctx.T * 260})`}>
          {[0, 60, 120].map((a) => <line key={a} x1={-24} y1={0} x2={24} y2={0} stroke="#CBD5E1" strokeWidth={7} strokeLinecap="round" transform={`rotate(${a})`} />)}
        </g>
        <circle r={9} fill="url(#qMetal)" />
      </g>
    ))}
    {label && <Txt x={0} y={14} s={label} size={34} color="#FFFFFF" />}
  </g>
);

const MiniPerson: React.FC<{ x: number; y: number; s: number; color: string; ctx: QCtx }> = ({ x, y, s, color, ctx }) => (
  <g filter="url(#qShadow)" transform={`translate(${x} ${y + Math.abs(Math.sin(ctx.T * 4 + x * 0.05)) * -5}) scale(${s})`}>
    <circle cx={0} cy={-52} r={21} fill="#FDE68A" stroke="#B45309" strokeWidth={4} />
    <path d="M-21 -56 A21 21 0 0 1 21 -56 L21 -64 A21 14 0 0 0 -21 -64 Z" fill="#FFFFFF" />
    <rect x={-20} y={-32} width={40} height={62} rx={16} fill={color} stroke="#FFFFFF" strokeWidth={3} />
    <line x1={16} y1={-18} x2={42} y2={-38 + Math.sin(ctx.T * 5 + x) * 7} stroke={color} strokeWidth={12} strokeLinecap="round" />
    <line x1={-16} y1={-18} x2={-38} y2={8} stroke={color} strokeWidth={12} strokeLinecap="round" />
  </g>
);

const Tree: React.FC<{ x: number; y: number; s: number; label: string; ctx: QCtx; color: string }> = ({ x, y, s, label, ctx, color }) => (
  <g filter="url(#qShadow)" transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M-13 0 L-7 -96 L7 -96 L13 0 Z" fill="url(#qWood)" stroke="#92400E" strokeWidth={3} />
    <g transform={`rotate(${Math.sin(ctx.T * 1.7 + x * 0.02) * 2.4} 0 -96)`}>
      <circle cx={0} cy={-142} r={62} fill={color} stroke="#FFFFFF" strokeWidth={5} />
      <circle cx={-46} cy={-104} r={40} fill={color} stroke="#FFFFFF" strokeWidth={4} opacity={0.92} />
      <circle cx={46} cy={-104} r={40} fill={color} stroke="#FFFFFF" strokeWidth={4} opacity={0.92} />
      {[-34, 0, 34].map((fx, i) => <circle key={i} cx={fx} cy={-128 + (i % 2) * 30} r={11} fill="url(#qSun)" stroke="#B45309" strokeWidth={2} />)}
      <Txt x={0} y={-128} s={label} size={46} color="#FFFFFF" />
    </g>
  </g>
);

const Footprint: React.FC<{ x: number; y: number; rot: number; color: string; opacity?: number }> = ({ x, y, rot, color, opacity = 0.9 }) => (
  <g transform={`translate(${x} ${y}) rotate(${rot})`} opacity={opacity}>
    <ellipse cx={0} cy={8} rx={15} ry={24} fill={color} />
    {[-14, -5, 5, 14].map((tx, i) => <circle key={i} cx={tx} cy={-22 - (i === 1 || i === 2 ? 5 : 0)} r={6} fill={color} />)}
  </g>
);

const Signpost: React.FC<{ x: number; y: number; label: string; color: string; ctx: QCtx; flip?: boolean; s?: number }> = ({ x, y, label, color, ctx, flip, s = 1 }) => (
  <g filter="url(#qShadow)" transform={`translate(${x} ${y}) scale(${s})`}>
    <rect x={-9} y={-96} width={18} height={176} rx={8} fill="url(#qWood)" stroke="#92400E" strokeWidth={3} />
    <g transform={`rotate(${Math.sin(ctx.T * 2 + x) * 2} 0 -78)`}>
      <polygon points={flip ? "104,-104 -104,-104 -104,-52 104,-52 136,-78" : "-104,-104 104,-104 104,-52 -104,-52 -136,-78"} fill={color} stroke="#FFFFFF" strokeWidth={5} strokeLinejoin="round" />
      <Txt x={0} y={-66} s={label} size={33} color="#FFFFFF" />
    </g>
    <circle cx={0} cy={-78} r={8} fill="url(#qMetal)" />
  </g>
);

const Slash: React.FC<{ x: number; y: number; w: number; h: number }> = ({ x, y, w, h }) => (
  <g stroke={C.red} strokeWidth={15} strokeLinecap="round" opacity={0.92}>
    <line x1={x - w / 2} y1={y - h / 2} x2={x + w / 2} y2={y + h / 2} />
    <line x1={x + w / 2} y1={y - h / 2} x2={x - w / 2} y2={y + h / 2} />
  </g>
);

/* ================= النسبة المئوية ================= */
const percent = (ctx: QCtx): React.ReactNode => {
  const { idx, T, ph, bob } = ctx;
  if (idx === 0) return (<g><StationMark ctx={ctx} />
    <Chip ctx={ctx} x={504} y={104} w={540} label="كل خصم من أساس جديد" />
    <path d="M120 196 Q 504 140 888 196" fill="none" stroke="url(#qCopper)" strokeWidth={6} strokeDasharray="12 10" />
    <Person x={138} color={C.blue} ctx={ctx} />
    <Tag ctx={ctx} x={392} y={322} s={1.28} label="٥٠٠" sub="السعر" color={C.blue} rot={-7} />
    <Scissors ctx={ctx} x={548} y={252} />
    <Tag ctx={ctx} x={664} y={338} s={0.98} label="٣٠٠" sub="بعد ٤٠٪" color={C.violet} rot={6} />
    <Scissors ctx={ctx} x={788} y={282} />
    <Tag ctx={ctx} x={880} y={366} s={0.72} label="٢٧٠" sub="بعد ١٠٪" color={C.green} rot={-5} />
    {[0, 1, 2, 3].map((i) => <Coin key={i} ctx={ctx} x={500 + i * 96} y={196 + ((T * 64 + i * 83) % 190)} r={21} label="٪" />)}
    <Txt x={548} y={196} s="−٤٠٪" size={36} color={C.red} />
    <Txt x={792} y={224} s="−١٠٪" size={36} color={C.red} />
  </g>);
  if (idx === 1) return (<g><StationMark ctx={ctx} />
    <Chip ctx={ctx} x={504} y={102} w={580} label="خصمان متتاليان لا يجمعان" color={C.violet} />
    <Bag ctx={ctx} x={504} y={196} s={0.72} color="#EC4899" label="حقيبة" />
    <Bar3D ctx={ctx} x={726} h={262} color={C.sky} label="٥٠٠" />
    <Bar3D ctx={ctx} x={448} h={168} color={C.blue} label="٣٠٠" />
    <Bar3D ctx={ctx} x={170} h={146} color={C.violet} label="٢٧٠" />
    <Arrow ctx={ctx} x1={712} y1={286} x2={596} y2={352} color={C.red} delay={0.8} />
    <Arrow ctx={ctx} x1={434} y1={368} x2={318} y2={392} color={C.red} delay={1.7} />
    <Coin ctx={ctx} x={656} y={292} r={44} label="٤٠٪" />
    <Coin ctx={ctx} x={378} y={330} r={44} label="١٠٪" />
    <Txt x={782} y={548} s="الأصل" size={30} /><Txt x={504} y={548} s="الأول" size={30} /><Txt x={226} y={548} s="الأخير" size={30} />
  </g>);
  if (idx === 2) return (<g><StationMark ctx={ctx} />
    <Chip ctx={ctx} x={504} y={104} w={540} label="الرقم واحد والأساس مختلف" color={C.red} />
    <Panel x={56} y={206} w={408} h={300} color={C.red} />
    <Panel x={544} y={206} w={408} h={300} color={C.green} />
    <Orb ctx={ctx} x={170} y={310} r={52} label="٢٠٪" color={C.red} />
    <Txt x={260} y={326} s="=" size={52} color={C.red} />
    <Orb ctx={ctx} x={352} y={310} r={52} label="٢٠٪" color={C.red} />
    <Txt x={260} y={438} s="نفس النسبة؟" size={40} color={C.red} />
    <Slash x={260} y={356} w={330} h={230} />
    <path d="M596 452 L748 452 L748 330" fill="none" stroke={C.green} strokeWidth={13} strokeLinecap="round" strokeLinejoin="round" />
    <Orb ctx={ctx} x={618} y={452} r={38} label="٨٠" color={C.sky} />
    <Orb ctx={ctx} x={748} y={318} r={42} label="١٠٠" color={C.green} />
    <Coin ctx={ctx} x={700} y={392} r={42} label="٢٥٪" />
    <path d="M900 330 L900 452 L806 452" fill="none" stroke={C.blue} strokeWidth={13} strokeLinecap="round" strokeLinejoin="round" />
    <Orb ctx={ctx} x={900} y={318} r={42} label="١٠٠" color={C.blue} />
    <Orb ctx={ctx} x={806} y={452} r={38} label="٨٠" color={C.sky} />
    <Coin ctx={ctx} x={858} y={392} r={42} label="٢٠٪" />
  </g>);
  if (idx === 3) return (<g><StationMark ctx={ctx} />
    <Podium ctx={ctx} x={196} top={404} w={252} color={C.sky} label="حدد الأساس" delay={0.2} />
    <Podium ctx={ctx} x={504} top={330} w={252} color={C.blue} label="النسبة الباقية" delay={0.9} />
    <Podium ctx={ctx} x={812} top={256} w={252} color={C.violet} label="تحقق بالعكس" delay={1.6} />
    <Rise ctx={ctx} delay={0.35} x={196} y={318}><Magnifier ctx={ctx} x={0} y={0} r={66} label="٤٠٠" /></Rise>
    <Rise ctx={ctx} delay={1.05} x={504} y={238}><Gear ctx={ctx} x={0} y={0} r={72} color={C.amber} label="٧٥٪" /></Rise>
    <Rise ctx={ctx} delay={1.75} x={812} y={166}>
      <Coin ctx={ctx} x={-52} y={22} r={44} label="٣٠٠" />
      <Coin ctx={ctx} x={58} y={-26} r={48} label="٤٠٠" />
      <path d="M-64 -34 A74 74 0 0 1 44 -62" fill="none" stroke={C.green} strokeWidth={11} strokeLinecap="round" />
      <polygon points="58,-66 22,-72 40,-38" fill={C.green} />
    </Rise>
  </g>);
  if (idx === 4) return (<g><StationMark ctx={ctx} />
    <Chip ctx={ctx} x={504} y={196} w={470} label="بعد خصم ٢٥٪ صار ٣٠٠" color={C.amber} />
    <g filter="url(#qShadow)" transform="translate(0 -58)">
      <path d="M356 424 A148 148 0 0 1 652 424 Z" fill="url(#qGlass)" stroke={C.sky} strokeWidth={7} />
      <ellipse cx={452} cy={322} rx={54} ry={22} fill="#FFFFFF" opacity={0.75} transform="rotate(-26 452 322)" />
      <rect x={338} y={420} width={332} height={26} rx={13} fill="url(#qMetal)" stroke="#475569" strokeWidth={3} />
    </g>
    <Tag ctx={ctx} x={504} y={304} s={0.95} label="؟" sub="قبل الخصم" color={C.violet} rot={-4} />
    <Door ctx={ctx} x={196} y={484} label="٣٥٠" color={C.sky} delay={0.5} />
    <Door ctx={ctx} x={504} y={484} label="٤٠٠" color={C.blue} delay={0.9} />
    <Door ctx={ctx} x={812} y={484} label="٤٥٠" color={C.violet} delay={1.3} />
  </g>);
  return (<g><StationMark ctx={ctx} />
    <Person x={132} color={C.blue} ctx={ctx} />
    <Person x={876} color="#EC4899" ctx={ctx} flip />
    <Coin ctx={ctx} x={504} y={248 + bob} r={74} label="٪" />
    <Tag ctx={ctx} x={318} y={356} s={0.92} label="٥٠٠" sub="أساس" color={C.blue} rot={-9} />
    <Tag ctx={ctx} x={504} y={398} s={1.02} label="٣٠٠" sub="باقٍ" color={C.violet} rot={0} />
    <Tag ctx={ctx} x={690} y={356} s={0.92} label="٢٧٠" sub="جديد" color={C.green} rot={9} />
    {PALETTE.map((c, i) => <Orb key={i} ctx={ctx} x={252 + i * 100} y={478} r={24} label="" color={c} bounce={9} />)}
    <Chip ctx={ctx} x={504} y={110} w={560} label="اسأل: النسبة من أي قيمة؟" color={C.green} />
  </g>);
};

/* ================= النسبة والتناسب ================= */
const ratio = (ctx: QCtx): React.ReactNode => {
  const { idx, T, ph, bob } = ctx;
  if (idx === 0) return (<g><StationMark ctx={ctx} />
    <Chip ctx={ctx} x={504} y={102} w={560} label="النسبة مقارنة لا قيمة مطلقة" />
    <Balance ctx={ctx} tilt={7} left="٢" right="٣" />
    <Orb ctx={ctx} x={196} y={338} r={30} label="" color={C.blue} />
    <Orb ctx={ctx} x={262} y={338} r={30} label="" color={C.blue} />
    <Orb ctx={ctx} x={716} y={338} r={30} label="" color="#EC4899" />
    <Orb ctx={ctx} x={782} y={330} r={30} label="" color="#EC4899" />
    <Orb ctx={ctx} x={848} y={338} r={30} label="" color="#EC4899" />
    <Coin ctx={ctx} x={504} y={196} r={52} label="٢:٣" />
    <Txt x={228} y={548} s="أزرق" size={32} color={C.blue} />
    <Txt x={780} y={548} s="وردي" size={32} color="#DB2777" />
  </g>);
  if (idx === 1) return (<g><StationMark ctx={ctx} />
    <Chip ctx={ctx} x={504} y={102} w={500} label="عمال أكثر، وقت أقل" color={C.violet} />
    <g filter="url(#qShadow)">
      {Array.from({ length: 5 }).map((_, r) => Array.from({ length: 4 }).map((_, c) => (
        <rect key={`${r}-${c}`} x={372 + c * 68 + (r % 2) * 30} y={318 + r * 38} width={62} height={32} rx={7} fill={r === 4 && c === 3 ? "url(#qGlass)" : "url(#qCopper)"} stroke="#7C2D12" strokeWidth={3} />
      )))}
      <rect x={356} y={300} width={296} height={212} rx={18} fill="none" stroke="#FFFFFF" strokeWidth={5} />
    </g>
    <Txt x={504} y={282} s="العمل ٦٠ وحدة" size={38} />
    {[0, 1, 2, 3, 4].map((i) => <MiniPerson key={i} ctx={ctx} x={96 + (i % 3) * 86} y={392 + Math.floor(i / 3) * 104} s={0.92} color={PALETTE[i % 6]} />)}
    {Array.from({ length: 10 }).map((_, i) => <MiniPerson key={i} ctx={ctx} x={716 + (i % 5) * 54} y={380 + Math.floor(i / 5) * 104} s={0.78} color={PALETTE[(i + 2) % 6]} />)}
    <Coin ctx={ctx} x={182} y={226} r={58} label="٥" sub="عمال" />
    <Coin ctx={ctx} x={826} y={226} r={58} label="١٠" sub="عمال" />
    <Arrow ctx={ctx} x1={262} y1={300} x2={356} y2={356} color={C.green} delay={0.7} />
    <Arrow ctx={ctx} x1={746} y1={300} x2={656} y2={356} color={C.green} delay={1.2} />
    <Txt x={182} y={548} s="١٢ يومًا" size={36} color={C.red} />
    <Txt x={826} y={548} s="٦ أيام" size={36} color={C.green} />
  </g>);
  if (idx === 2) return (<g><StationMark ctx={ctx} />
    <Chip ctx={ctx} x={504} y={104} w={580} label="جزء إلى جزء أم جزء إلى كل؟" color={C.red} />
    <Panel x={56} y={206} w={408} h={300} color={C.red} />
    <Panel x={544} y={206} w={408} h={300} color={C.green} />
    <g filter="url(#qShadow)">
      <circle cx={260} cy={330} r={92} fill="#EC4899" stroke="#FFFFFF" strokeWidth={6} />
      <Wedge cx={260} cy={330} r={92} a1={-90} a2={150} fill={C.blue} />
      <Txt x={226} y={306} s="٢/٣" size={52} color="#FFFFFF" />
    </g>
    <Txt x={260} y={472} s="الأولاد من الفصل؟" size={36} color={C.red} />
    <Slash x={260} y={356} w={330} h={230} />
    {[0, 1, 2, 3, 4].map((i) => {
      const x = 612 + i * 72, boy = i < 2;
      return (<g key={i} filter="url(#qShadow)" transform={`translate(${x} ${330 + Math.sin(T * 2.6 + i) * 5})`}>
        <circle cx={0} cy={-38} r={24} fill="#FDE68A" stroke="#B45309" strokeWidth={4} />
        <rect x={-26} y={-14} width={52} height={66} rx={18} fill={boy ? C.blue : "#EC4899"} stroke="#FFFFFF" strokeWidth={4} />
        <rect x={-34} y={52} width={68} height={16} rx={8} fill="url(#qWood)" />
      </g>);
    })}
    <Txt x={748} y={452} s="الأولاد ٢ من ٥" size={44} color={C.green} />
    <Txt x={748} y={256} s="٢ : ٣" size={46} color={C.deep} />
  </g>);
  if (idx === 3) return (<g><StationMark ctx={ctx} />
    <path d="M120 520 Q 360 430 504 356 T 888 196" fill="none" stroke="#FFFFFF" strokeWidth={34} strokeLinecap="round" opacity={0.75} />
    <path d="M120 520 Q 360 430 504 356 T 888 196" fill="none" stroke={C.sky} strokeWidth={8} strokeDasharray="20 16" strokeLinecap="round" />
    <Rise ctx={ctx} delay={0.2} x={196} y={452}>
      <ellipse cx={0} cy={52} rx={104} ry={30} fill="url(#qMetal)" stroke="#FFFFFF" strokeWidth={4} />
      <Arrow ctx={ctx} x1={-44} y1={34} x2={-44} y2={-58} color={C.green} delay={0.5} w={15} />
      <Arrow ctx={ctx} x1={44} y1={34} x2={44} y2={-58} color={C.blue} delay={0.7} w={15} />
      <Txt x={0} y={104} s="الاتجاه" size={36} />
    </Rise>
    <Rise ctx={ctx} delay={0.95} x={504} y={368}>
      <ellipse cx={0} cy={66} rx={112} ry={30} fill="url(#qMetal)" stroke="#FFFFFF" strokeWidth={4} />
      <g transform="scale(0.62) translate(-504 -430)"><Balance ctx={ctx} tilt={5} left="طردي" right="عكسي" /></g>
      <Txt x={0} y={122} s="نوع التناسب" size={36} />
    </Rise>
    <Rise ctx={ctx} delay={1.7} x={812} y={278}>
      <ellipse cx={0} cy={66} rx={104} ry={30} fill="url(#qMetal)" stroke="#FFFFFF" strokeWidth={4} />
      <Gear ctx={ctx} x={-38} y={-6} r={52} color={C.amber} label="×" />
      <Gear ctx={ctx} x={52} y={-34} r={40} color={C.violet} label="÷" dir={-1} />
      <Txt x={0} y={122} s="العامل" size={36} />
    </Rise>
  </g>);
  if (idx === 4) return (<g><StationMark ctx={ctx} />
    <Chip ctx={ctx} x={504} y={192} w={640} label="الكل ٤٠ والنسبة ٣ : ٥، كم الزرقاء؟" color={C.amber} />
    <g filter="url(#qShadow)" transform={`translate(504 ${316 + bob})`}>
      <path d="M-104 62 L-88 -84 L88 -84 L104 62 Z" fill="url(#qGlass)" stroke={C.sky} strokeWidth={7} strokeLinejoin="round" />
      <rect x={-96} y={-116} width={192} height={38} rx={16} fill="url(#qWood)" stroke="#92400E" strokeWidth={4} />
      {[-58, -18, 24, 62].map((x, i) => <circle key={i} cx={x} cy={22 - (i % 2) * 34} r={24} fill={i < 2 ? C.blue : "#EC4899"} stroke="#FFFFFF" strokeWidth={4} />)}
      <path d="M-104 -30 Q 0 -96 104 -30 L104 62 L-104 62 Z" fill={C.violet} opacity={0.88} />
      <Txt x={0} y={26} s="؟" size={76} color="#FFFFFF" />
    </g>
    <Door ctx={ctx} x={196} y={484} label="١٥" color={C.sky} delay={0.5} />
    <Door ctx={ctx} x={504} y={484} label="٢٤" color={C.blue} delay={0.9} />
    <Door ctx={ctx} x={812} y={484} label="٤٠" color={C.violet} delay={1.3} />
  </g>);
  return (<g><StationMark ctx={ctx} />
    <Gear ctx={ctx} x={268} y={330} r={118} color={C.sky} label="٢:٣" />
    <Gear ctx={ctx} x={504} y={278} r={96} color={C.blue} label="٤:٦" dir={-1} />
    <Gear ctx={ctx} x={724} y={344} r={128} color={C.violet} label="٦:٩" />
    <Coin ctx={ctx} x={386} y={452} r={42} label="×٢" />
    <Coin ctx={ctx} x={622} y={452} r={42} label="×٣" />
    <Chip ctx={ctx} x={504} y={122} w={580} label="اضرب الطرفين تبقى النسبة" color={C.green} />
    <Txt x={504} y={548} s="المقارنة ثابتة" size={36} color={C.green} />
  </g>);
};

/* ================= الزوايا ================= */
const angles = (ctx: QCtx): React.ReactNode => {
  const { idx, T, ph, bob } = ctx;
  if (idx === 0) return (<g><StationMark ctx={ctx} />
    <Chip ctx={ctx} x={504} y={102} w={540} label="المتناظرة متساوية مع التوازي" />
    {[300, 428].map((y) => (<g key={y}>
      {Array.from({ length: 11 }).map((_, i) => <rect key={i} x={92 + i * 82} y={y - 17} width={34} height={34} rx={7} fill="url(#qWood)" stroke="#92400E" strokeWidth={2} />)}
      <line x1={64} y1={y} x2={944} y2={y} stroke="url(#qMetal)" strokeWidth={15} strokeLinecap="round" />
      <line x1={64} y1={y - 4} x2={944} y2={y - 4} stroke="#FFFFFF" strokeWidth={4} strokeLinecap="round" opacity={0.8} />
    </g>))}
    <line x1={252} y1={520} x2={762} y2={142} stroke="url(#qCopper)" strokeWidth={24} strokeLinecap="round" />
    <Wedge cx={545} cy={300} r={88} a1={-37} a2={0} fill={C.amber} />
    <Wedge cx={384} cy={428} r={88} a1={-37} a2={0} fill={C.amber} />
    <Txt x={640} y={282} s="=" size={54} color={C.red} />
    <Txt x={478} y={410} s="=" size={54} color={C.red} />
    <g filter="url(#qShadow)" transform={`translate(${150 + ph * 620} ${238 + bob * 0.4})`}>
      <rect x={-86} y={-52} width={172} height={76} rx={20} fill={C.blue} stroke="#FFFFFF" strokeWidth={5} />
      <rect x={-64} y={-40} width={42} height={34} rx={9} fill="url(#qGlass)" /><rect x={-8} y={-40} width={42} height={34} rx={9} fill="url(#qGlass)" /><rect x={46} y={-40} width={30} height={34} rx={9} fill="url(#qGlass)" />
      <circle cx={-52} cy={34} r={21} fill="#0F172A" stroke="#E2E8F0" strokeWidth={6} />
      <circle cx={56} cy={34} r={21} fill="#0F172A" stroke="#E2E8F0" strokeWidth={6} />
    </g>
    <Txt x={150} y={548} s="متوازيان" size={34} color={C.blue} />
    <Txt x={828} y={548} s="قاطع" size={34} color="#C2410C" />
  </g>);
  if (idx === 1) return (<g><StationMark ctx={ctx} />
    <Chip ctx={ctx} x={504} y={102} w={520} label="امش من زاوية لزاوية" color={C.violet} />
    {[248, 436].map((y) => (<g key={y}>
      <line x1={84} y1={y} x2={924} y2={y} stroke={C.blue} strokeWidth={16} strokeLinecap="round" />
      <polygon points={`924,${y} 884,${y - 18} 884,${y + 18}`} fill={C.blue} />
      <polygon points={`84,${y} 124,${y - 18} 124,${y + 18}`} fill={C.blue} />
    </g>))}
    <line x1={388} y1={512} x2={622} y2={178} stroke="url(#qCopper)" strokeWidth={20} strokeLinecap="round" />
    <Wedge cx={574} cy={248} r={104} a1={125} a2={180} fill={C.sky} />
    <Wedge cx={442} cy={436} r={104} a1={-55} a2={0} fill={C.green} />
    <Wedge cx={442} cy={436} r={128} a1={-180} a2={-55} fill={C.amber} opacity={0.72} />
    <Txt x={452} y={302} s="٥٥°" size={46} color={C.deep} />
    <Txt x={542} y={408} s="٥٥°" size={46} color="#065F46" />
    <Txt x={330} y={386} s="١٢٥°" size={50} color="#92400E" />
    <Footprint x={520} y={330} rot={38} color={C.violet} opacity={0.55 + 0.4 * Math.sin(T * 4)} />
    <Footprint x={478} y={386} rot={38} color={C.violet} opacity={0.55 + 0.4 * Math.cos(T * 4)} />
    <Txt x={812} y={330} s="متبادلة" size={36} color={C.green} />
    <Txt x={196} y={548} s="مجاورة تكمل ١٨٠°" size={36} color="#92400E" />
  </g>);
  if (idx === 2) return (<g><StationMark ctx={ctx} />
    <Chip ctx={ctx} x={504} y={104} w={500} label="تساوٍ أم تكامل؟" color={C.red} />
    <Panel x={56} y={206} w={408} h={300} color={C.red} />
    <Panel x={544} y={206} w={408} h={300} color={C.green} />
    <line x1={96} y1={392} x2={424} y2={392} stroke={C.blue} strokeWidth={14} strokeLinecap="round" />
    <line x1={260} y1={392} x2={356} y2={252} stroke="url(#qCopper)" strokeWidth={14} strokeLinecap="round" />
    <Wedge cx={260} cy={392} r={86} a1={-56} a2={0} fill={C.sky} />
    <Wedge cx={260} cy={392} r={86} a1={-180} a2={-56} fill={C.violet} opacity={0.7} />
    <Txt x={336} y={372} s="٧٠°" size={40} />
    <Txt x={178} y={330} s="٧٠°؟" size={40} color={C.red} />
    <Txt x={260} y={472} s="متجاورتان متساويتان؟" size={35} color={C.red} />
    <Slash x={260} y={356} w={330} h={230} />
    <line x1={624} y1={452} x2={872} y2={252} stroke={C.blue} strokeWidth={14} strokeLinecap="round" />
    <line x1={624} y1={252} x2={872} y2={452} stroke="url(#qCopper)" strokeWidth={14} strokeLinecap="round" />
    <Wedge cx={748} cy={352} r={82} a1={-141} a2={-39} fill={C.green} opacity={0.8} />
    <Wedge cx={748} cy={352} r={82} a1={39} a2={141} fill={C.green} opacity={0.8} />
    <Wedge cx={748} cy={352} r={66} a1={-39} a2={39} fill={C.amber} opacity={0.75} />
    <Wedge cx={748} cy={352} r={66} a1={141} a2={219} fill={C.amber} opacity={0.75} />
    <Txt x={748} y={300} s="٧٠°" size={38} color="#065F46" />
    <Txt x={748} y={438} s="٧٠°" size={38} color="#065F46" />
    <Txt x={748} y={486} s="متقابلتان بالرأس" size={36} color={C.green} />
  </g>);
  if (idx === 3) return (<g><StationMark ctx={ctx} />
    <Podium ctx={ctx} x={196} top={404} w={252} color={C.sky} label="حدد القاطع" delay={0.2} />
    <Podium ctx={ctx} x={504} top={330} w={252} color={C.blue} label="سم العلاقة" delay={0.9} />
    <Podium ctx={ctx} x={812} top={256} w={252} color={C.violet} label="مساواة أو تكملة" delay={1.6} />
    <Rise ctx={ctx} delay={0.35} x={196} y={322}>
      <line x1={-92} y1={-34} x2={92} y2={-34} stroke={C.blue} strokeWidth={13} strokeLinecap="round" />
      <line x1={-92} y1={44} x2={92} y2={44} stroke={C.blue} strokeWidth={13} strokeLinecap="round" />
      <line x1={-52} y1={72} x2={58} y2={-72} stroke="url(#qCopper)" strokeWidth={15} strokeLinecap="round" />
      <Wedge cx={31} cy={-34} r={46} a1={-53} a2={0} fill={C.amber} />
    </Rise>
    <Rise ctx={ctx} delay={1.05} x={504} y={244}>
      <Wedge cx={-56} cy={30} r={82} a1={-55} a2={0} fill={C.sky} />
      <Wedge cx={66} cy={30} r={82} a1={180} a2={235} fill={C.green} />
      <Txt x={4} y={-52} s="؟" size={58} color={C.violet} />
      <line x1={-120} y1={30} x2={140} y2={30} stroke={C.deep} strokeWidth={9} strokeLinecap="round" opacity={0.55} />
    </Rise>
    <Rise ctx={ctx} delay={1.75} x={812} y={204}>
      <Coin ctx={ctx} x={-58} y={0} r={48} label="=" />
      <Coin ctx={ctx} x={58} y={0} r={50} label="١٨٠" />
      <Txt x={0} y={-64} s="أو" size={40} color={C.violet} />
    </Rise>
  </g>);
  if (idx === 4) return (<g><StationMark ctx={ctx} />
    <Chip ctx={ctx} x={504} y={196} w={520} label="معطاة ٦٥°، فكم المجاورة؟" color={C.amber} />
    <g filter="url(#qShadow)" transform="translate(0 -52)">
      <rect x={368} y={238} width={272} height={212} rx={18} fill="url(#qWood)" stroke="#92400E" strokeWidth={6} />
      <Wedge cx={504} cy={450} r={196} a1={-180} a2={-65} fill="url(#qSun)" opacity={0.85} />
      <g transform={`rotate(${-14 - Math.sin(T * 1.8) * 5} 504 450)`}>
        <rect x={490} y={252} width={150} height={198} rx={14} fill={C.blue} stroke="#FFFFFF" strokeWidth={5} />
        <rect x={512} y={276} width={104} height={70} rx={12} fill="url(#qGlass)" />
        <circle cx={614} cy={372} r={11} fill="url(#qSun)" stroke="#B45309" strokeWidth={3} />
      </g>
      <line x1={308} y1={450} x2={700} y2={450} stroke={C.deep} strokeWidth={11} strokeLinecap="round" />
      <Txt x={410} y={392} s="؟" size={72} color="#92400E" />
      <Txt x={628} y={300} s="٦٥°" size={42} color="#FFFFFF" />
    </g>
    <Door ctx={ctx} x={196} y={484} label="٦٥°" color={C.sky} delay={0.5} />
    <Door ctx={ctx} x={504} y={484} label="١١٥°" color={C.blue} delay={0.9} />
    <Door ctx={ctx} x={812} y={484} label="٩٠°" color={C.violet} delay={1.3} />
  </g>);
  return (<g><StationMark ctx={ctx} />
    <g filter="url(#qShadow)">
      <Wedge cx={504} cy={452} r={252} a1={180} a2={235} fill={C.sky} />
      <Wedge cx={504} cy={452} r={252} a1={235} a2={360} fill={C.amber} opacity={0.82} />
      <path d="M252 452 A252 252 0 0 1 756 452" fill="none" stroke="url(#qMetal)" strokeWidth={16} />
      {Array.from({ length: 13 }).map((_, i) => {
        const p1 = pol(504, 452, 224, 180 + i * 15), p2 = pol(504, 452, 252, 180 + i * 15);
        return <line key={i} x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke={C.deep} strokeWidth={5} strokeLinecap="round" />;
      })}
      <line x1={504} y1={452} x2={pol(504, 452, 252, 235).x} y2={pol(504, 452, 252, 235).y} stroke="#FFFFFF" strokeWidth={9} />
      <line x1={216} y1={452} x2={792} y2={452} stroke={C.deep} strokeWidth={12} strokeLinecap="round" />
    </g>
    <Txt x={372} y={368} s="٥٥°" size={56} color={C.deep} />
    <Txt x={624} y={330} s="١٢٥°" size={60} color="#92400E" />
    <Coin ctx={ctx} x={504} y={452} r={46} label="١٨٠" />
    <Chip ctx={ctx} x={504} y={122} w={560} label="قيمة ومكملتها إلى ١٨٠°" color={C.green} />
  </g>);
};

/* ================= المتتابعات ================= */
const sequences = (ctx: QCtx): React.ReactNode => {
  const { idx, T, ph, bob } = ctx;
  if (idx === 0) return (<g><StationMark ctx={ctx} />
    <Chip ctx={ctx} x={504} y={102} w={520} label="فرق ثابت كل مرة" />
    <Person x={104} color={C.blue} ctx={ctx} />
    {[0, 1, 2, 3, 4].map((i) => {
      const x = 268 + i * 146, top = 452 - i * 62;
      return (<g key={i}>
        <g filter="url(#qShadow)">
          <polygon points={`${x - 72},${top} ${x - 48},${top - 20} ${x + 96},${top - 20} ${x + 72},${top}`} fill="#FFFFFF" opacity={0.55} />
          <rect x={x - 72} y={top} width={144} height={520 - top} rx={14} fill={PALETTE[i]} stroke="#FFFFFF" strokeWidth={4} />
        </g>
        <Footprint x={x - 18} y={top - 42} rot={24} color="#FFFFFF" opacity={0.85} />
        <Orb ctx={ctx} x={x + 30} y={top - 78} r={40} label={["٣", "٨", "١٣", "١٨", "٢٣"][i]} color={PALETTE[i]} bounce={10} />
        {i < 4 && <Coin ctx={ctx} x={x + 104} y={top - 116} r={30} label="+٥" />}
      </g>);
    })}
  </g>);
  if (idx === 1) return (<g><StationMark ctx={ctx} />
    <Chip ctx={ctx} x={504} y={102} w={520} label="هنا الضرب لا الجمع" color={C.green} />
    <line x1={56} y1={520} x2={952} y2={520} stroke="url(#qWood)" strokeWidth={14} strokeLinecap="round" />
    <Tree ctx={ctx} x={150} y={520} s={0.62} label="٢" color="#34D399" />
    <Tree ctx={ctx} x={348} y={520} s={0.88} label="٦" color="#10B981" />
    <Tree ctx={ctx} x={566} y={520} s={1.18} label="١٨" color="#059669" />
    <Tree ctx={ctx} x={800} y={520} s={1.5} label="٥٤" color="#047857" />
    {[248, 456, 684].map((x, i) => <Coin key={i} ctx={ctx} x={x} y={330 - i * 44} r={42} label="×٣" />)}
    <Arrow ctx={ctx} x1={196} y1={392} x2={292} y2={368} color={C.green} delay={0.6} />
    <Arrow ctx={ctx} x1={404} y1={348} x2={500} y2={316} color={C.green} delay={1.2} />
    <Arrow ctx={ctx} x1={632} y1={300} x2={724} y2={262} color={C.green} delay={1.8} />
    <Txt x={882} y={190} s="التالي ١٦٢" size={42} color="#065F46" />
  </g>);
  if (idx === 2) return (<g><StationMark ctx={ctx} />
    <Chip ctx={ctx} x={504} y={104} w={560} label="لا يخدعك أول تغير" color={C.red} />
    <path d="M110 452 L262 300 L414 452 L566 300 L718 452" fill="none" stroke={C.red} strokeWidth={9} strokeDasharray="18 16" strokeLinecap="round" opacity={0.65} />
    {[110, 262, 414, 566, 718].map((x, i) => <Orb key={i} ctx={ctx} x={x} y={i % 2 ? 300 : 452} r={34} label={["٥", "٩", "١٣", "١٧", "٢١"][i]} color={C.red} bounce={0} />)}
    <Slash x={718} y={452} w={120} h={120} />
    <path d="M150 512 L310 356 L470 412 L630 256 L790 312 L902 196" fill="none" stroke={C.blue} strokeWidth={15} strokeLinecap="round" strokeLinejoin="round" />
    {[[150, 512, "٥"], [310, 356, "٩"], [470, 412, "٨"], [630, 256, "١٢"], [790, 312, "١١"], [902, 196, "١٥"]].map(([x, y, s], i) => (
      <Orb key={i} ctx={ctx} x={x as number} y={y as number} r={i === 5 ? 50 : 42} label={s as string} color={i === 5 ? C.amber : PALETTE[i % 6]} />
    ))}
    <Txt x={230} y={404} s="+٤" size={40} color={C.green} />
    <Txt x={390} y={344} s="−١" size={40} color={C.red} />
    <Txt x={550} y={300} s="+٤" size={40} color={C.green} />
    <Txt x={710} y={244} s="−١" size={40} color={C.red} />
    <Txt x={846} y={286} s="+٤" size={40} color={C.green} />
  </g>);
  if (idx === 3) return (<g><StationMark ctx={ctx} />
    {[0, 1, 2].map((i) => {
      const x = 216 + i * 288, y = 430 - i * 66, tilt = Math.sin(cl((ctx.dt - 0.4 - i * 0.8) / 0.9) * Math.PI * 0.5) * 13;
      return (<g key={i}>
        <rect x={x - 118} y={y + 62} width={236} height={520 - y - 62} rx={16} fill={PALETTE[i + 1]} stroke="#FFFFFF" strokeWidth={4} filter="url(#qShadow)" />
        <Rise ctx={ctx} delay={0.25 + i * 0.75} x={x} y={y}>
          <g filter="url(#qShadow)" transform={`rotate(${tilt} 0 62)`}>
            <rect x={-58} y={-128} width={116} height={190} rx={20} fill="#FFFFFF" stroke={PALETTE[i + 1]} strokeWidth={7} />
            <line x1={-58} y1={-33} x2={58} y2={-33} stroke={PALETTE[i + 1]} strokeWidth={6} />
            <Txt x={0} y={-62} s={["٩", "١٤", "١٩"][i]} size={52} color={PALETTE[i + 1]} />
            <Txt x={0} y={34} s={["الفروق", "النمط", "+٥"][i]} size={i === 2 ? 48 : 34} color={C.deep} />
          </g>
        </Rise>
        <Txt x={x} y={Math.min(508, y + 116)} s={["احسبها", "سمه", "طبقه"][i]} size={34} color="#FFFFFF" />
      </g>);
    })}
    <Coin ctx={ctx} x={902} y={218 + bob} r={50} label="٢٤" sub="التالي" />
    <Arrow ctx={ctx} x1={812} y1={262} x2={866} y2={232} color={C.green} delay={2.2} />
  </g>);
  if (idx === 4) return (<g><StationMark ctx={ctx} />
    <Chip ctx={ctx} x={470} y={192} w={440} label="ما العدد التالي؟" color={C.amber} />
    <path d="M96 404 Q 504 330 912 404" fill="none" stroke="url(#qWood)" strokeWidth={16} strokeLinecap="round" />
    {[170, 368, 566].map((x, i) => (
      <g key={i} filter="url(#qShadow)" transform={`translate(${x} ${332 - i * 12 + Math.sin(T * 2.4 + i) * 5})`}>
        <path d="M0 -86 C44 -86 66 -30 66 16 C66 62 38 88 0 88 C-38 88 -66 62 -66 16 C-66 -30 -44 -86 0 -86 Z" fill={PALETTE[i]} stroke="#FFFFFF" strokeWidth={6} />
        <ellipse cx={-22} cy={-34} rx={17} ry={30} fill="#FFFFFF" opacity={0.55} transform="rotate(-18)" />
        <Txt x={0} y={34} s={["٤", "٧", "١٠"][i]} size={58} color="#FFFFFF" />
      </g>
    ))}
    <g filter="url(#qShadow)" transform={`translate(812 ${296 + bob}) rotate(${Math.sin(T * 3.4) * 4})`}>
      <path d="M0 -112 C58 -112 86 -40 86 20 C86 80 50 114 0 114 C-50 114 -86 80 -86 20 C-86 -40 -58 -112 0 -112 Z" fill="url(#qSun)" stroke="#B45309" strokeWidth={7} />
      <path d="M-84 -6 L-44 14 L-12 -12 L22 16 L52 -10 L84 8" fill="none" stroke="#92400E" strokeWidth={8} strokeLinejoin="round" />
      <Txt x={0} y={76} s="؟" size={76} color="#92400E" />
    </g>
    <Txt x={270} y={248} s="+٣" size={42} color={C.green} />
    <Txt x={468} y={232} s="+٣" size={42} color={C.green} />
    <Door ctx={ctx} x={196} y={484} label="١٢" color={C.sky} delay={0.5} />
    <Door ctx={ctx} x={504} y={484} label="١٣" color={C.blue} delay={0.9} />
    <Door ctx={ctx} x={812} y={484} label="١٤" color={C.violet} delay={1.3} />
  </g>);
  return (<g><StationMark ctx={ctx} />
    {[[504, 462, "٢", 54], [392, 386, "٦", 58], [616, 386, "١٨", 58], [448, 306, "٥٤", 62], [566, 224, "١٦٢", 66]].map(([x, y, s, r], i) => (
      <Rise key={i} ctx={ctx} delay={0.2 + i * 0.45} x={x as number} y={y as number}>
        <Orb ctx={ctx} x={0} y={0} r={r as number} label={s as string} color={PALETTE[i]} bounce={7} />
      </Rise>
    ))}
    <Coin ctx={ctx} x={268} y={300} r={48} label="×٣" />
    <Coin ctx={ctx} x={748} y={300} r={48} label="+؟" />
    <Person x={138} color={C.blue} ctx={ctx} />
    <Person x={870} color="#EC4899" ctx={ctx} flip />
    <Chip ctx={ctx} x={504} y={122} w={580} label="افحص الفرق ثم النسبة" color={C.green} />
  </g>);
};

/* ================= السرعة ================= */
const speed = (ctx: QCtx): React.ReactNode => {
  const { idx, T, ph, bob } = ctx;
  if (idx === 0) return (<g><StationMark ctx={ctx} />
    <Chip ctx={ctx} x={348} y={102} w={560} label="المسافة = السرعة × الزمن" />
    <Gauge ctx={ctx} x={826} y={238} r={104} frac={0.25 + ph * 0.62} label="٦٠ كم/ساعة" />
    <Signpost ctx={ctx} x={176} y={430} label="٣٠٠ كم" color={C.green} />
    {[0, 1, 2].map((i) => <path key={i} d={`M${150 + i * 26} ${238 + i * 36} h${140 - i * 24}`} stroke={C.sky} strokeWidth={10} strokeLinecap="round" opacity={0.55 + 0.3 * Math.sin(T * 6 + i)} />)}
    <g filter="url(#qShadow)">
      <rect x={56} y={440} width={896} height={86} rx={20} fill="#334155" stroke="#FFFFFF" strokeWidth={4} />
      {Array.from({ length: 7 }).map((_, i) => <rect key={i} x={96 + i * 138 - ((T * 190) % 138)} y={476} width={84} height={13} rx={7} fill="#FDE68A" />)}
    </g>
    <Car ctx={ctx} x={330 + ph * 330} y={384} s={1.06} color={C.blue} />
    <Coin ctx={ctx} x={504} y={212} r={50} label="×" />
    <Clock ctx={ctx} x={650} y={196} r={56} />
  </g>);
  if (idx === 1) return (<g><StationMark ctx={ctx} />
    <Coin ctx={ctx} x={252} y={150} r={66} label="٣٠٠" sub="كم" />
    <Txt x={372} y={172} s="÷" size={76} color={C.violet} />
    <Coin ctx={ctx} x={492} y={150} r={66} label="٥" sub="ساعات" />
    <Txt x={612} y={172} s="=" size={76} color={C.violet} />
    <Coin ctx={ctx} x={744} y={150} r={74} label="٦٠" sub="كم/ساعة" />
    <Clock ctx={ctx} x={896} y={150} r={58} />
    <path d="M110 478 C 300 356, 430 500, 590 404 S 820 330, 902 404" fill="none" stroke="#FFFFFF" strokeWidth={42} strokeLinecap="round" opacity={0.8} />
    <path d="M110 478 C 300 356, 430 500, 590 404 S 820 330, 902 404" fill="none" stroke={C.blue} strokeWidth={9} strokeDasharray="24 18" strokeLinecap="round" />
    {[[110, 478, "٠"], [372, 448, "١٠٠"], [620, 404, "٢٠٠"], [902, 404, "٣٠٠"]].map(([x, y, s], i) => (
      <g key={i}><line x1={x as number} y1={y as number} x2={x as number} y2={(y as number) - 74} stroke="url(#qWood)" strokeWidth={10} strokeLinecap="round" />
      <Orb ctx={ctx} x={x as number} y={(y as number) - 96} r={36} label={s as string} color={PALETTE[i]} bounce={4} /></g>
    ))}
    <Car ctx={ctx} x={150 + ph * 700} y={420 - Math.sin(ph * Math.PI) * 66} s={0.62} color="#EC4899" />
    <g transform="translate(892 300)"><line x1={0} y1={0} x2={0} y2={104} stroke="#475569" strokeWidth={8} /><polygon points="0,0 74,20 0,44" fill={C.green} stroke="#FFFFFF" strokeWidth={3} /></g>
  </g>);
  if (idx === 2) return (<g><StationMark ctx={ctx} />
    <Chip ctx={ctx} x={504} y={104} w={520} label="وحّد الوحدات أولًا" color={C.red} />
    <Panel x={56} y={206} w={408} h={300} color={C.red} />
    <Panel x={544} y={206} w={408} h={300} color={C.green} />
    <Gear ctx={ctx} x={176} y={330} r={76} color={C.red} label="كم" />
    <Gear ctx={ctx} x={344} y={330} r={76} color={C.amber} label="دقيقة" dir={-1} />
    <Txt x={260} y={472} s="خلط الوحدات" size={40} color={C.red} />
    <Slash x={260} y={356} w={330} h={230} />
    <path d="M584 452 Q 748 356 912 452" fill="none" stroke="url(#qWood)" strokeWidth={26} strokeLinecap="round" />
    {[612, 688, 764, 840].map((x, i) => <line key={i} x1={x} y1={452 - Math.sin((i + 0.5) / 4 * Math.PI) * 62} x2={x} y2={492} stroke="#92400E" strokeWidth={9} strokeLinecap="round" />)}
    <Coin ctx={ctx} x={650} y={306} r={62} label="٦٠" sub="كم/ساعة" />
    <Arrow ctx={ctx} x1={724} y1={306} x2={788} y2={306} color={C.green} delay={0.8} />
    <Coin ctx={ctx} x={862} y={306} r={62} label="١" sub="كم/دقيقة" />
    <Car ctx={ctx} x={748} y={404} s={0.52} color={C.green} />
    <Txt x={748} y={486} s="نفس السرعة" size={38} color={C.green} />
  </g>);
  if (idx === 3) return (<g><StationMark ctx={ctx} />
    <Podium ctx={ctx} x={196} top={404} w={252} color={C.sky} label="حدد المطلوب" delay={0.2} />
    <Podium ctx={ctx} x={504} top={330} w={252} color={C.blue} label="اكتب الوحدات" delay={0.9} />
    <Podium ctx={ctx} x={812} top={256} w={252} color={C.violet} label="اختر العملية" delay={1.6} />
    <Rise ctx={ctx} delay={0.35} x={196} y={326}>
      <circle r={70} fill="#FFFFFF" stroke={C.red} strokeWidth={8} filter="url(#qShadow)" />
      <circle r={46} fill="none" stroke={C.red} strokeWidth={8} />
      <circle r={22} fill={C.red} />
      <Arrow ctx={ctx} x1={84} y1={-84} x2={14} y2={-14} color={C.amber} delay={0.8} w={11} />
    </Rise>
    <Rise ctx={ctx} delay={1.05} x={504} y={252}>
      <g filter="url(#qShadow)" transform="rotate(-12)">
        <rect x={-118} y={-38} width={236} height={76} rx={14} fill="url(#qWood)" stroke="#92400E" strokeWidth={5} />
        {Array.from({ length: 9 }).map((_, i) => <line key={i} x1={-96 + i * 24} y1={-38} x2={-96 + i * 24} y2={i % 2 ? -12 : 2} stroke="#92400E" strokeWidth={5} />)}
        <Txt x={0} y={30} s="كم • ساعة" size={34} color="#78350F" />
      </g>
    </Rise>
    <Rise ctx={ctx} delay={1.75} x={812} y={206}>
      <Gear ctx={ctx} x={-46} y={10} r={50} color={C.amber} label="×" />
      <Gear ctx={ctx} x={50} y={-24} r={42} color={C.green} label="÷" dir={-1} />
    </Rise>
  </g>);
  if (idx === 4) return (<g><StationMark ctx={ctx} />
    <Chip ctx={ctx} x={504} y={196} w={560} label="١٨٠ كم في ساعتين، فما السرعة؟" color={C.amber} />
    <Coin ctx={ctx} x={150} y={306} r={62} label="١٨٠" sub="كم" />
    <Clock ctx={ctx} x={862} y={300} r={62} label="ساعتان" />
    <Car ctx={ctx} x={492} y={330} s={1.05} color={C.violet} label="حافلة" />
    <g filter="url(#qShadow)" transform={`translate(492 ${252 + bob})`}>
      <path d="M-92 34 A92 92 0 0 1 92 34 Z" fill="#FFFFFF" stroke="url(#qMetal)" strokeWidth={10} />
      <path d="M-96 30 Q 0 -34 96 30 L84 58 Q 0 22 -84 58 Z" fill={C.amber} stroke="#B45309" strokeWidth={4} />
      <Txt x={0} y={8} s="؟" size={64} color="#92400E" />
    </g>
    <Door ctx={ctx} x={196} y={484} label="٦٠" color={C.sky} delay={0.5} />
    <Door ctx={ctx} x={504} y={484} label="٩٠" color={C.blue} delay={0.9} />
    <Door ctx={ctx} x={812} y={484} label="١٢٠" color={C.violet} delay={1.3} />
  </g>);
  return (<g><StationMark ctx={ctx} />
    <ellipse cx={504} cy={366} rx={340} ry={142} fill="none" stroke="#334155" strokeWidth={52} filter="url(#qShadow)" />
    <ellipse cx={504} cy={366} rx={340} ry={142} fill="none" stroke="#FDE68A" strokeWidth={8} strokeDasharray="34 28" />
    <Signpost ctx={ctx} x={372} y={430} label="مسافة" color={C.green} s={0.9} />
    <Gauge ctx={ctx} x={604} y={366} r={76} frac={0.66} label="سرعة" />
    <Clock ctx={ctx} x={504} y={252} r={58} />
    <Txt x={466} y={340} s="زمن" size={34} />
    <Car ctx={ctx} x={504 + Math.cos(T * 0.85) * 340} y={330 + Math.sin(T * 0.85) * 142} s={0.66} color={C.blue} />
    <Chip ctx={ctx} x={504} y={122} w={580} label="المسافة = السرعة × الزمن" color={C.green} />
  </g>);
};

export const QUANT_A: Record<string, (ctx: QCtx) => React.ReactNode> = {
  "gat-percent": percent,
  "gat-ratio": ratio,
  "gat-angles": angles,
  "gat-sequences": sequences,
  "gat-speed": speed,
};
