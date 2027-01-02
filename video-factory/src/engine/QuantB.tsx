import React from "react";
import { QCtx, C, PALETTE, Chip, Arrow, StationMark, Bar3D, Balance, Person } from "./QuantKit";

// مشاهد كمية مخصصة: خمسة دروس × ست محطات مختلفة التكوين
// ٠ استعارة حية | ١ مثال بأجسام | ٢ فخ | ٣ خطوات صاعدة | ٤ اختبار غامض | ٥ خلاصة مجمعة
const cl = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const pop = (ctx: QCtx, d: number) => { const p = cl((ctx.dt - d) / 0.55); return 0.3 + 0.7 * (1 - Math.pow(1 - p, 3)); };
const fade = (ctx: QCtx, d: number) => cl((ctx.dt - d) / 0.5);
const ar = (n: number | string) => String(n).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[+d]);
const pol = (cx: number, cy: number, r: number, deg: number): [number, number] => {
  const a = (deg * Math.PI) / 180; return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
};

const Txt: React.FC<{ x: number; y: number; s: string; size?: number; color?: string; anchor?: string }> =
  ({ x, y, s, size = 34, color = C.deep, anchor = "middle" }) => (
    <text x={x} y={y} textAnchor={anchor as any} fontSize={size} fontWeight={900} fill={color}
      style={{ unicodeBidi: "plaintext" }}>{s}</text>);

const Pill: React.FC<{ x: number; y: number; s: string; color?: string; w?: number }> =
  ({ x, y, s, color = C.blue, w = 250 }) => (
    <g filter="url(#qShadow)">
      <rect x={x - w / 2} y={y - 30} width={w} height={58} rx={29} fill="#FFFFFF" stroke={color} strokeWidth={5} />
      <Txt x={x} y={y + 12} s={s} size={s.length > 14 ? 26 : 32} color={color} />
    </g>);

// كرة زجاجية مرقمة ترتد
const Ball: React.FC<{ x: number; y: number; r?: number; c: string; s?: string; ctx: QCtx; d?: number }> =
  ({ x, y, r = 46, c, s, ctx, d = 0 }) => {
    const b = Math.abs(Math.sin(ctx.T * 2.6 + x * 0.05)) * 16;
    return (
      <g opacity={fade(ctx, d)} transform={`translate(${x} ${y - b}) scale(${pop(ctx, d)})`} filter="url(#qShadow)">
        <circle r={r} fill={c} stroke="#FFFFFF" strokeWidth={5} />
        <ellipse cx={-r * 0.35} cy={-r * 0.4} rx={r * 0.34} ry={r * 0.2} fill="#FFFFFF" opacity={0.65} transform="rotate(-25)" />
        {s && <Txt x={0} y={r * 0.36} s={s} size={r * 0.85} color="#FFFFFF" />}
      </g>);
  };

// صندوق خشبي ثلاثي الأبعاد مع محتوى
const Crate: React.FC<{ x: number; y: number; w?: number; h?: number; s?: string; c?: string; ctx: QCtx; d?: number; mystery?: boolean }> =
  ({ x, y, w = 190, h = 150, s, c = C.blue, ctx, d = 0, mystery }) => (
    <g opacity={fade(ctx, d)} transform={`translate(${x} ${y + ctx.bob * 0.4}) scale(${pop(ctx, d)})`} filter="url(#qShadow)">
      <polygon points={`${-w / 2},${-h / 2} ${-w / 2 + 34},${-h / 2 - 34} ${w / 2 + 34},${-h / 2 - 34} ${w / 2},${-h / 2}`} fill="url(#qWood)" stroke="#92400E" strokeWidth={4} />
      <polygon points={`${w / 2},${-h / 2} ${w / 2 + 34},${-h / 2 - 34} ${w / 2 + 34},${h / 2 - 34} ${w / 2},${h / 2}`} fill="#B45309" stroke="#92400E" strokeWidth={4} />
      <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={14} fill="url(#qWood)" stroke="#92400E" strokeWidth={5} />
      <line x1={-w / 2} y1={-h / 6} x2={w / 2} y2={-h / 6} stroke="#92400E" strokeWidth={4} opacity={0.55} />
      <line x1={-w / 2} y1={h / 6} x2={w / 2} y2={h / 6} stroke="#92400E" strokeWidth={4} opacity={0.55} />
      <rect x={-w / 2 + 14} y={-h / 2 + 14} width={26} height={h - 28} rx={12} fill="#FFFFFF" opacity={0.28} />
      {mystery
        ? <Txt x={0} y={34} s="؟" size={96} color="#FFFFFF" />
        : s && <Txt x={0} y={26} s={s} size={64} color="#FFFFFF" />}
      <circle cx={w / 2 - 8} cy={-h / 2 - 8} r={17} fill={c} stroke="#FFFFFF" strokeWidth={4} />
    </g>);

// خزان ماء زجاجي بمستوى متحرك
const Tank: React.FC<{ x: number; level: number; c: string; s: string; ctx: QCtx; d?: number }> =
  ({ x, level, c, s, ctx, d = 0 }) => {
    const top = 500 - 270 * level, wave = Math.sin(ctx.T * 4 + x) * 5;
    return (
      <g opacity={fade(ctx, d)} filter="url(#qShadow)">
        <rect x={x - 82} y={196} width={164} height={308} rx={26} fill="url(#qGlass)" stroke="#0369A1" strokeWidth={6} />
        <path d={`M${x - 72} ${top + wave} Q ${x - 36} ${top - 12 - wave} ${x} ${top + wave} T ${x + 72} ${top + wave} V494 H${x - 72} Z`} fill={c} opacity={0.85} />
        {[0, 1, 2].map((i) => <circle key={i} cx={x - 38 + i * 38} cy={492 - ((ctx.T * 42 + i * 83) % Math.max(30, 494 - top))} r={8} fill="#FFFFFF" opacity={0.75} />)}
        <rect x={x - 62} y={214} width={26} height={262} rx={13} fill="#FFFFFF" opacity={0.45} />
        <Txt x={x} y={158} s={s} size={44} />
      </g>);
  };

// مثلث غني بزوايا موسومة
const Tri: React.FC<{ cx: number; cy: number; w: number; h: number; c: string; labels?: [string, string, string]; ctx: QCtx; d?: number; flip?: boolean }> =
  ({ cx, cy, w, h, c, labels, ctx, d = 0, flip }) => {
    const bobY = Math.sin(ctx.T * 2 + cx * 0.04) * 6;
    const pts = flip
      ? `${cx - w / 2},${cy - h / 2} ${cx + w / 2},${cy - h / 2} ${cx},${cy + h / 2}`
      : `${cx},${cy - h / 2} ${cx - w / 2},${cy + h / 2} ${cx + w / 2},${cy + h / 2}`;
    return (
      <g opacity={fade(ctx, d)} transform={`translate(0 ${bobY})`} filter="url(#qShadow)">
        <polygon points={pts} fill={c} stroke="#FFFFFF" strokeWidth={7} strokeLinejoin="round" opacity={0.92} />
        <polygon points={pts} fill="url(#qGlass)" opacity={0.35} />
        {labels && <>
          <Txt x={cx} y={flip ? cy + h / 2 - 22 : cy - h / 2 + 58} s={labels[0]} size={38} color="#FFFFFF" />
          <Txt x={cx - w / 2 + 62} y={flip ? cy - h / 2 + 52 : cy + h / 2 - 24} s={labels[1]} size={38} color="#FFFFFF" />
          <Txt x={cx + w / 2 - 62} y={flip ? cy - h / 2 + 52 : cy + h / 2 - 24} s={labels[2]} size={38} color="#FFFFFF" />
        </>}
      </g>);
  };

// فطيرة مقسمة أجزاء مظللة
const Pie: React.FC<{ cx: number; cy: number; r: number; parts: number; shaded: number; c?: string; ctx: QCtx; d?: number; mystery?: boolean }> =
  ({ cx, cy, r, parts, shaded, c = C.amber, ctx, d = 0, mystery }) => (
    <g opacity={fade(ctx, d)} transform={`rotate(${Math.sin(ctx.T * 1.4 + cx) * 4} ${cx} ${cy})`} filter="url(#qShadow)">
      <circle cx={cx} cy={cy + 12} r={r} fill="#92400E" opacity={0.35} />
      {Array.from({ length: parts }).map((_, i) => {
        const a0 = -90 + (i * 360) / parts, a1 = -90 + ((i + 1) * 360) / parts;
        const [x0, y0] = pol(cx, cy, r, a0), [x1, y1] = pol(cx, cy, r, a1);
        const lift = i < shaded ? 10 + Math.sin(ctx.T * 3 + i) * 4 : 0;
        const [lx, ly] = pol(0, 0, lift, (a0 + a1) / 2);
        return <path key={i} transform={`translate(${lx} ${ly})`}
          d={`M${cx} ${cy} L${x0} ${y0} A${r} ${r} 0 0 1 ${x1} ${y1} Z`}
          fill={mystery ? "url(#qMetal)" : i < shaded ? c : "#FEF3C7"}
          stroke="#92400E" strokeWidth={5} strokeLinejoin="round" />;
      })}
      <circle cx={cx} cy={cy} r={16} fill="url(#qCopper)" stroke="#7C2D12" strokeWidth={4} />
      {mystery && <Txt x={cx} y={cy - r - 18} s="؟" size={58} color="#B45309" />}
    </g>);

// عجلة دوارة بأسلاك
const Wheel: React.FC<{ cx: number; cy: number; r: number; ctx: QCtx; spin?: boolean; radiusLabel?: string; diaLabel?: string }> =
  ({ cx, cy, r, ctx, spin, radiusLabel, diaLabel }) => (
    <g filter="url(#qShadow)">
      <circle cx={cx} cy={cy} r={r} fill="url(#qGlass)" stroke={C.blue} strokeWidth={16} />
      <g transform={`rotate(${spin ? ctx.T * 55 : Math.sin(ctx.T * 1.6) * 9} ${cx} ${cy})`}>
        {Array.from({ length: 8 }).map((_, i) => {
          const [x, y] = pol(cx, cy, r - 8, i * 45);
          return <g key={i}><line x1={cx} y1={cy} x2={x} y2={y} stroke={PALETTE[i % 6]} strokeWidth={11} strokeLinecap="round" />
            <circle cx={x} cy={y} r={17} fill={PALETTE[i % 6]} stroke="#FFFFFF" strokeWidth={4} /></g>;
        })}
      </g>
      {diaLabel && <line x1={cx - r} y1={cy} x2={cx + r} y2={cy} stroke={C.red} strokeWidth={10} strokeLinecap="round" strokeDasharray="18 12" />}
      {radiusLabel && <line x1={cx} y1={cy} x2={cx + r * 0.72} y2={cy - r * 0.72} stroke={C.green} strokeWidth={11} strokeLinecap="round" />}
      <circle cx={cx} cy={cy} r={27} fill="url(#qSun)" stroke="#B45309" strokeWidth={6} />
      {radiusLabel && <Pill x={cx + r * 0.62} y={cy - r * 0.86} s={radiusLabel} color={C.green} w={210} />}
      {diaLabel && <Pill x={cx} y={cy + r + 34} s={diaLabel} color={C.red} w={250} />}
    </g>);

// لوحا فخ: خطأ يسارًا وصواب يمينًا (العلامتان من StationMark)
const TrapPanels: React.FC<{ ctx: QCtx; wrong: React.ReactNode; right: React.ReactNode; wrongS: string; rightS: string }> =
  ({ ctx, wrong, right, wrongS, rightS }) => (
    <g>
      <rect x={52} y={196} width={412} height={322} rx={30} fill="#FEF2F2" stroke={C.red} strokeWidth={6} opacity={fade(ctx, 0.1)} />
      <rect x={544} y={196} width={412} height={322} rx={30} fill="#ECFDF5" stroke={C.green} strokeWidth={6} opacity={fade(ctx, 0.5)} />
      {wrong}{right}
      <Pill x={258} y={484} s={wrongS} color={C.red} w={340} />
      <Pill x={750} y={484} s={rightS} color={C.green} w={340} />
    </g>);

// سلّم خطوات صاعد بأجسام فوق كل درجة
const Stairs: React.FC<{ ctx: QCtx; items: { node: React.ReactNode; s: string }[] }> = ({ ctx, items }) => (
  <g>
    {items.map((it, i) => {
      const x = 180 + i * 324, topY = 448 - i * 92, grow = cl((ctx.dt - i * 0.55) / 0.8);
      return (
        <g key={i}>
          <rect x={x - 138} y={520 - (520 - topY) * grow} width={276} height={(520 - topY) * grow} rx={18}
            fill={PALETTE[i + 1]} stroke="#FFFFFF" strokeWidth={5} filter="url(#qShadow)" opacity={0.94} />
          <rect x={x - 138} y={520 - (520 - topY) * grow} width={276} height={24} rx={12} fill="#FFFFFF" opacity={0.4} />
          <g opacity={fade(ctx, 0.35 + i * 0.55)} transform={`translate(0 ${Math.sin(ctx.T * 2.4 + i * 1.4) * 6})`}>{it.node}</g>
          <Pill x={x} y={topY + 52} s={it.s} color={PALETTE[i + 1]} w={262} />
          {i < 2 && <Arrow ctx={ctx} delay={0.9 + i * 0.55} x1={x + 120} y1={topY - 66} x2={x + 212} y2={topY - 138} color={C.amber} w={12} />}
        </g>);
    })}
  </g>);

// صندوق غامض مركزي للاختبار مع كرات جانبية
const MysteryStage: React.FC<{ ctx: QCtx; left: React.ReactNode; right: React.ReactNode; s: string }> =
  ({ ctx, left, right, s }) => (
    <g>
      <ellipse cx={504} cy={512} rx={330} ry={34} fill={C.deep} opacity={0.18} />
      {left}{right}
      <Crate x={504} y={368} w={250} h={205} ctx={ctx} d={0.25} mystery c={C.amber} />
      {[0, 1, 2, 3].map((i) => {
        const a = ctx.T * 1.8 + (i * Math.PI) / 2;
        return <circle key={i} cx={504 + Math.cos(a) * 215} cy={368 + Math.sin(a) * 128} r={15}
          fill={PALETTE[i + 1]} stroke="#FFFFFF" strokeWidth={4} filter="url(#qShadow)" />;
      })}
      <Chip ctx={ctx} delay={0.9} x={504} y={516} w={640} color="#B45309" label={s} />
    </g>);

// خلاصة: أجسام مجمعة حول مركز مضيء
const SummaryStage: React.FC<{ ctx: QCtx; center: React.ReactNode; orbit: React.ReactNode; s: string }> =
  ({ ctx, center, orbit, s }) => (
    <g>
      <circle cx={504} cy={300} r={196 + Math.sin(ctx.T * 2.5) * 8} fill="url(#qGlass)" stroke={C.sky} strokeWidth={6} opacity={0.8} />
      {orbit}{center}
      <Chip ctx={ctx} delay={0.7} x={504} y={516} w={640} color={C.blue} label={s} />
    </g>);

const orbitBalls = (ctx: QCtx, labels: string[], r = 190) => labels.map((s, i) => {
  const a = (i / labels.length) * Math.PI * 2 + ctx.T * 0.45;
  return <Ball key={i} ctx={ctx} d={0.15 + i * 0.12} x={504 + Math.cos(a) * r} y={300 + Math.sin(a) * r * 0.72}
    r={42} c={PALETTE[i % 6]} s={s} />;
});

/* ---------------- المتوسط الحسابي ---------------- */
const average = (ctx: QCtx): React.ReactNode => {
  const eq = 0.55 + Math.sin(ctx.T * 1.2) * 0.02; // مستوى التوازن
  const scenes: React.ReactNode[] = [
    // ٠ خزانات تتساوى
    <g>
      <Person x={118} color={C.blue} ctx={ctx} />
      {[0.92, 0.28, 0.55].map((lv, i) => (
        <Tank key={i} ctx={ctx} d={i * 0.25} x={330 + i * 235}
          level={lv + (eq - lv) * cl(ctx.ph * 1.15)} c={PALETTE[i + 1]} s={ar([12, 4, 8][i])} />))}
      <line x1={262} y1={500 - 270 * eq} x2={872} y2={500 - 270 * eq} stroke={C.red} strokeWidth={7} strokeDasharray="20 14" strokeLinecap="round" />
      <Pill x={565} y={104} s="نساوي المستويات" color={C.blue} w={330} />
    </g>,
    // ١ أعمدة قيم ومجموعها
    <g>
      {[6, 10, 8, 12].map((v, i) => (
        <Bar3D key={i} ctx={ctx} x={118 + i * 218} h={v * 24} color={PALETTE[i + 1]} label={ar(v)} />))}
      <Arrow ctx={ctx} delay={1.4} x1={180} y1={150} x2={830} y2={150} color={C.amber} />
      <Chip ctx={ctx} delay={1.7} x={504} y={102} w={620} label="المجموع ٣٦ ÷ ٤ = ٩" />
    </g>,
    // ٢ فخ: القيمة الوسطى مقابل الجمع والقسمة
    <TrapPanels ctx={ctx} wrongS="أختار الوسطى فقط" rightS="أجمع ثم أقسم"
      wrong={<g><Ball ctx={ctx} x={158} y={330} r={44} c={C.sky} s="٤" /><Ball ctx={ctx} x={258} y={300} r={58} c={C.red} s="٨" /><Ball ctx={ctx} x={358} y={330} r={44} c={C.sky} s="١٢" />
        <line x1={150} y1={248} x2={366} y2={392} stroke={C.red} strokeWidth={13} strokeLinecap="round" /></g>}
      right={<g>{[4, 8, 12].map((v, i) => <Ball key={i} ctx={ctx} d={0.5 + i * 0.2} x={648 + i * 104} y={292} r={46} c={PALETTE[i + 2]} s={ar(v)} />)}
        <Arrow ctx={ctx} delay={1.3} x1={750} y1={352} x2={750} y2={412} color={C.green} />
        <Ball ctx={ctx} d={1.6} x={750} y={428} r={34} c={C.green} s="٨" /></g>} />,
    // ٣ سلّم: اجمع، عُدّ، اقسم
    <Stairs ctx={ctx} items={[
      { s: "اجمع القيم", node: <g>{[0, 1, 2].map((i) => <Ball key={i} ctx={ctx} x={118 + i * 64} y={356 - (i === 1 ? 34 : 0)} r={34} c={PALETTE[i + 1]} s={ar([4, 8, 6][i])} />)}</g> },
      { s: "عُدّ القيم", node: <g>{[0, 1, 2].map((i) => <Ball key={i} ctx={ctx} x={440 + i * 64} y={264} r={34} c={PALETTE[i + 2]} s={ar(i + 1)} />)}</g> },
      { s: "اقسم عليها", node: <Ball ctx={ctx} x={828} y={202} r={46} c="url(#qBall)" s="٦" /> },
    ]} />,
    // ٤ قيمة مفقودة
    <MysteryStage ctx={ctx} s="المتوسط ٨… ما المفقود؟"
      left={<g><Ball ctx={ctx} x={178} y={318} r={54} c={C.sky} s="٥" /><Ball ctx={ctx} x={268} y={420} r={54} c={C.violet} s="٩" /></g>}
      right={<g><Ball ctx={ctx} x={830} y={318} r={54} c={C.green} s="٨" /><Pill x={830} y={430} s="المتوسط" color={C.green} w={190} /></g>} />,
    // ٥ كرات متساوية حول المتوسط
    <SummaryStage ctx={ctx} s="المتوسط = المجموع ÷ العدد"
      orbit={orbitBalls(ctx, ["٦", "٦", "٦", "٦", "٦", "٦"])}
      center={<Ball ctx={ctx} x={504} y={300} r={76} c="url(#qBall)" s="٩" />} />,
  ];
  return <><StationMark ctx={ctx} />{scenes[ctx.idx % 6]}</>;
};

/* ---------------- المثلثات ---------------- */
const triangles = (ctx: QCtx): React.ReactNode => {
  const scenes: React.ReactNode[] = [
    // ٠ خيمة وجسر مثلثي
    <g>
      <Person x={128} color={C.violet} ctx={ctx} />
      <g filter="url(#qShadow)">
        <polygon points="504,150 268,500 740,500" fill="url(#qCopper)" stroke="#7C2D12" strokeWidth={7} strokeLinejoin="round" />
        <polygon points="504,150 504,500 740,500" fill="#9A3412" opacity={0.55} />
        <polygon points="504,330 420,500 588,500" fill={C.deep} />
        <polygon points="504,330 504,500 588,500" fill="#1E40AF" />
        <line x1={504} y1={150} x2={504} y2={104} stroke="#475569" strokeWidth={8} strokeLinecap="round" />
        <polygon points={`504,104 ${566 + Math.sin(ctx.T * 5) * 8},122 504,142`} fill={C.red} />
      </g>
      <Tri ctx={ctx} cx={862} cy={412} w={196} h={170} c={C.sky} />
      <Pill x={504} y={96} s="ثلاثة أضلاع تصنع بيتًا" color={C.violet} w={430} />
    </g>,
    // ١ زوايا داخل مثلث كبير
    <g>
      <Tri ctx={ctx} cx={504} cy={330} w={720} h={380} c={C.blue} labels={["٥٠°", "٦٠°", "٧٠°"]} />
      <circle cx={504} cy={368} r={62 + Math.sin(ctx.T * 3) * 5} fill="url(#qSun)" stroke="#B45309" strokeWidth={6} filter="url(#qShadow)" />
      <Txt x={504} y={384} s="١٨٠°" size={42} color="#92400E" />
      <Chip ctx={ctx} delay={1.2} x={504} y={96} w={600} label="٥٠ + ٦٠ + ٧٠ = ١٨٠" />
    </g>,
    // ٢ فخ: زاويتان قائمتان مستحيلتان
    <TrapPanels ctx={ctx} wrongS="٩٠ + ٩٠ + ٩٠ مستحيل" rightS="المجموع ١٨٠° دائمًا"
      wrong={<Tri ctx={ctx} cx={258} cy={330} w={330} h={210} c={C.red} labels={["٩٠°", "٩٠°", "٩٠°"]} />}
      right={<Tri ctx={ctx} d={0.5} cx={750} cy={330} w={330} h={210} c={C.green} labels={["٤٠°", "٦٠°", "٨٠°"]} />} />,
    // ٣ سلّم: قِس، اجمع، اطرح
    <Stairs ctx={ctx} items={[
      { s: "قِس الزاويتين", node: <Tri ctx={ctx} cx={180} cy={340} w={210} h={150} c={C.sky} labels={["؟", "٤٠°", "٦٠°"]} /> },
      { s: "اجمعهما", node: <g><Ball ctx={ctx} x={452} y={248} r={44} c={C.violet} s="٤٠" /><Txt x={504} y={264} s="+" size={52} color={C.violet} /><Ball ctx={ctx} x={556} y={248} r={44} c={C.green} s="٦٠" /></g> },
      { s: "اطرح من ١٨٠", node: <Ball ctx={ctx} x={828} y={200} r={48} c="url(#qBall)" s="٨٠°" /> },
    ]} />,
    // ٤ زاوية مفقودة
    <MysteryStage ctx={ctx} s="ما الزاوية المفقودة؟"
      left={<Tri ctx={ctx} cx={196} cy={368} w={250} h={230} c={C.violet} labels={["؟", "٤٥°", "٦٥°"]} />}
      right={<g><Ball ctx={ctx} x={830} y={330} r={58} c={C.amber} s="١٨٠°" /><Pill x={830} y={436} s="المجموع" color="#B45309" w={190} /></g>} />,
    // ٥ مثلثات مجمعة حول ١٨٠
    <SummaryStage ctx={ctx} s="مجموع زوايا المثلث ١٨٠°"
      orbit={<>{[0, 1, 2, 3, 4, 5].map((i) => {
        const a = (i / 6) * Math.PI * 2 + ctx.T * 0.4;
        return <Tri key={i} ctx={ctx} d={i * 0.12} cx={504 + Math.cos(a) * 198} cy={300 + Math.sin(a) * 142}
          w={104} h={92} c={PALETTE[i]} flip={i % 2 === 1} />;
      })}</>}
      center={<g><circle cx={504} cy={300} r={78} fill="url(#qSun)" stroke="#B45309" strokeWidth={7} filter="url(#qShadow)" />
        <Txt x={504} y={320} s="١٨٠°" size={50} color="#92400E" /></g>} />,
  ];
  return <><StationMark ctx={ctx} />{scenes[ctx.idx % 6]}</>;
};

/* ---------------- الكسور ---------------- */
const fractions = (ctx: QCtx): React.ReactNode => {
  const scenes: React.ReactNode[] = [
    // ٠ فطيرة تُقسم بين الأصدقاء
    <g>
      <Person x={128} color={C.amber} ctx={ctx} />
      <Pie ctx={ctx} cx={520} cy={322} r={178} parts={4} shaded={3} c={C.amber} />
      <Ball ctx={ctx} d={0.6} x={842} y={218} r={50} c="#EC4899" s="٣" />
      <line x1={800} y1={282} x2={884} y2={282} stroke={C.deep} strokeWidth={9} strokeLinecap="round" />
      <Ball ctx={ctx} d={0.9} x={842} y={348} r={50} c={C.blue} s="٤" />
      <Pill x={520} y={96} s="أجزاء متساوية من كلٍّ واحد" color="#B45309" w={480} />
    </g>,
    // ١ شريط مقسم ثمانية
    <g>
      <g filter="url(#qShadow)">
        {Array.from({ length: 8 }).map((_, i) => (
          <rect key={i} x={104 + i * 102} y={252 - (i < 5 ? Math.sin(ctx.T * 3 + i) * 7 : 0)} width={92} height={150} rx={18}
            fill={i < 5 ? PALETTE[i + 1] : "#E2E8F0"} stroke="#FFFFFF" strokeWidth={5} opacity={fade(ctx, i * 0.14)} />
        ))}
        {[0, 1, 2, 3, 4].map((i) => <Txt key={i} x={150 + i * 102} y={342} s={ar(i + 1)} size={46} color="#FFFFFF" />)}
      </g>
      <Arrow ctx={ctx} delay={1.3} x1={150} y1={448} x2={560} y2={448} color={C.green} />
      <Chip ctx={ctx} delay={1.5} x={504} y={140} w={560} label="المظلَّل ٥ من ٨ = ٥⁄٨" />
      <Pill x={760} y={448} s="الباقي ٣⁄٨" color={C.violet} w={250} />
    </g>,
    // ٢ فخ: جمع المقامات
    <TrapPanels ctx={ctx} wrongS="١⁄٢ + ١⁄٣ ≠ ٢⁄٥" rightS="وحّد المقام: ٥⁄٦"
      wrong={<g><Pie ctx={ctx} cx={188} cy={330} r={78} parts={2} shaded={1} c={C.red} />
        <Txt x={282} y={348} s="+" size={52} color={C.red} />
        <Pie ctx={ctx} cx={376} cy={330} r={78} parts={3} shaded={1} c={C.red} /></g>}
      right={<Pie ctx={ctx} d={0.5} cx={750} cy={330} r={104} parts={6} shaded={5} c={C.green} />} />,
    // ٣ سلّم: وحّد، اجمع البسط، بسّط
    <Stairs ctx={ctx} items={[
      { s: "وحّد المقام", node: <Pie ctx={ctx} cx={180} cy={330} r={74} parts={6} shaded={3} c={C.sky} /> },
      { s: "اجمع البسط", node: <Pie ctx={ctx} cx={504} cy={238} r={74} parts={6} shaded={5} c={C.violet} /> },
      { s: "بسّط إن أمكن", node: <g><Ball ctx={ctx} x={828} y={184} r={31} c={C.green} s="٥" />
        <line x1={790} y1={222} x2={866} y2={222} stroke={C.deep} strokeWidth={8} strokeLinecap="round" />
        <Ball ctx={ctx} x={828} y={252} r={31} c={C.blue} s="٦" /></g> },
    ]} />,
    // ٤ كسر غامض
    <MysteryStage ctx={ctx} s="كم جزءًا مظلَّلًا؟"
      left={<Pie ctx={ctx} cx={196} cy={368} r={112} parts={8} shaded={0} mystery />}
      right={<g><Ball ctx={ctx} x={830} y={318} r={56} c={C.amber} s="٨" /><Pill x={830} y={428} s="كل الأجزاء" color="#B45309" w={230} /></g>} />,
    // ٥ أجزاء تجتمع في كلٍّ واحد
    <SummaryStage ctx={ctx} s="وحّد المقام ثم اجمع البسط"
      orbit={orbitBalls(ctx, ["١⁄٦", "٢⁄٦", "٣⁄٦", "٤⁄٦", "٥⁄٦", "٦⁄٦"])}
      center={<Pie ctx={ctx} cx={504} cy={300} r={104} parts={6} shaded={6} c={C.green} />} />,
  ];
  return <><StationMark ctx={ctx} />{scenes[ctx.idx % 6]}</>;
};

/* ---------------- الجبر ---------------- */
const algebra = (ctx: QCtx): React.ReactNode => {
  const scenes: React.ReactNode[] = [
    // ٠ ميزان: صندوق مجهول يوازن أثقالًا
    <g>
      <Balance ctx={ctx} tilt={7} left="" right="١٢" scale={0.92} />
      <Crate ctx={ctx} x={228} y={300} w={130} h={104} s="س" c={C.violet} />
      <Pill x={504} y={104} s="المجهول في صندوق مغلق" color={C.violet} w={460} />
    </g>,
    // ١ صندوق وخمس عملات تساوي اثنتي عشرة
    <g>
      <Crate ctx={ctx} x={196} y={330} w={210} h={180} s="س" c={C.violet} />
      <Txt x={348} y={352} s="+" size={64} color={C.blue} />
      <g filter="url(#qShadow)">{[0, 1, 2, 3, 4].map((i) => (
        <g key={i} opacity={fade(ctx, 0.3 + i * 0.16)}>
          <circle cx={448 + (i % 3) * 86} cy={292 + Math.floor(i / 3) * 92 + Math.sin(ctx.T * 3 + i) * 5} r={40}
            fill="url(#qSun)" stroke="#B45309" strokeWidth={6} />
          <Txt x={448 + (i % 3) * 86} y={306 + Math.floor(i / 3) * 92} s="١" size={38} color="#92400E" />
        </g>))}</g>
      <Txt x={716} y={352} s="=" size={64} color={C.blue} />
      <Ball ctx={ctx} d={1.1} x={842} y={330} r={72} c="url(#qBall)" s="١٢" />
      <Chip ctx={ctx} delay={0.5} x={504} y={118} w={540} label="س + ٥ = ١٢" color={C.violet} />
    </g>,
    // ٢ فخ: نقل الحد دون عكس الإشارة
    <TrapPanels ctx={ctx} wrongS="س = ١٢ + ٥ ✗" rightS="س = ١٢ − ٥ = ٧"
      wrong={<g><Crate ctx={ctx} x={180} y={330} w={140} h={118} s="س" c={C.red} />
        <Arrow ctx={ctx} delay={0.7} x1={272} y1={300} x2={372} y2={300} color={C.red} />
        <Ball ctx={ctx} d={1.1} x={392} y={372} r={46} c={C.red} s="+٥" /></g>}
      right={<g><Crate ctx={ctx} d={0.5} x={660} y={330} w={140} h={118} s="س" c={C.green} />
        <Arrow ctx={ctx} delay={1.1} x1={752} y1={300} x2={848} y2={300} color={C.green} />
        <Ball ctx={ctx} d={1.5} x={868} y={372} r={46} c={C.green} s="−٥" /></g>} />,
    // ٣ سلّم: انقل، اعكس، احسب
    <Stairs ctx={ctx} items={[
      { s: "انقل العدد", node: <Crate ctx={ctx} x={180} y={330} w={150} h={124} s="س" c={C.violet} /> },
      { s: "اعكس إشارته", node: <g><Ball ctx={ctx} x={504} y={238} r={58} c={C.amber} s="+٥" />
        <path d={`M448 238 A56 56 0 0 1 560 238`} fill="none" stroke={C.red} strokeWidth={9} strokeLinecap="round"
          transform={`rotate(${Math.sin(ctx.T * 2.5) * 14} 504 238)`} /></g> },
      { s: "احسب قيمة س", node: <Ball ctx={ctx} x={828} y={200} r={48} c="url(#qBall)" s="٧" /> },
    ]} />,
    // ٤ صندوق غامض مع سبعة
    <MysteryStage ctx={ctx} s="س + ٧ = ١٥ … ما س؟"
      left={<g><Ball ctx={ctx} x={196} y={330} r={58} c={C.amber} s="+٧" /><Txt x={196} y={452} s="مع الصندوق" size={30} color="#B45309" /></g>}
      right={<g><Ball ctx={ctx} x={812} y={330} r={62} c="url(#qBall)" s="١٥" /><Pill x={812} y={446} s="المجموع" color={C.blue} w={200} /></g>} />,
    // ٥ مفاتيح وصناديق مجمعة
    <SummaryStage ctx={ctx} s="اعزل س بعكس العملية"
      orbit={orbitBalls(ctx, ["+٥", "−٥", "×٢", "÷٢", "=", "س"])}
      center={<Crate ctx={ctx} x={504} y={306} w={196} h={164} s="س=٧" c={C.violet} />} />,
  ];
  return <><StationMark ctx={ctx} />{scenes[ctx.idx % 6]}</>;
};

/* ---------------- الدوائر ---------------- */
const circles = (ctx: QCtx): React.ReactNode => {
  const scenes: React.ReactNode[] = [
    // ٠ عجلة ملاهٍ دوارة وشخص
    <g>
      <Person x={128} color={C.blue} ctx={ctx} />
      <polygon points="560,520 470,330 650,330" fill="url(#qMetal)" stroke="#475569" strokeWidth={5} filter="url(#qShadow)" />
      <Wheel ctx={ctx} cx={560} cy={306} r={182} spin />
      <Pill x={560} y={92} s="كل نقطة على بُعد واحد" color={C.blue} w={450} />
    </g>,
    // ١ نصف قطر سبعة وقطر أربعة عشر
    <g>
      <Wheel ctx={ctx} cx={420} cy={322} r={176} radiusLabel="نق = ٧" diaLabel="القطر = ١٤" />
      <Arrow ctx={ctx} delay={1.0} x1={640} y1={250} x2={760} y2={250} color={C.amber} />
      <Ball ctx={ctx} d={1.3} x={850} y={250} r={62} c={C.green} s="×٢" />
      <Chip ctx={ctx} delay={0.4} x={700} y={96} w={470} label="القطر ضعف نصف القطر" />
      <Pill x={850} y={420} s="٧ × ٢ = ١٤" color={C.green} w={240} />
    </g>,
    // ٢ فخ: الخلط بين نصف القطر والقطر
    <TrapPanels ctx={ctx} wrongS="هذا قطر لا نصف قطر" rightS="من المركز للحافة"
      wrong={<g><circle cx={258} cy={330} r={104} fill="url(#qGlass)" stroke={C.red} strokeWidth={12} filter="url(#qShadow)" />
        <line x1={154} y1={330} x2={362} y2={330} stroke={C.red} strokeWidth={11} strokeLinecap="round" />
        <circle cx={258} cy={330} r={16} fill="url(#qSun)" stroke="#B45309" strokeWidth={5} />
        <Txt x={258} y={302} s="نق؟" size={40} color={C.red} /></g>}
      right={<g><circle cx={750} cy={330} r={104} fill="url(#qGlass)" stroke={C.green} strokeWidth={12} filter="url(#qShadow)" />
        <line x1={750} y1={330} x2={824} y2={256} stroke={C.green} strokeWidth={11} strokeLinecap="round" />
        <circle cx={750} cy={330} r={16} fill="url(#qSun)" stroke="#B45309" strokeWidth={5} />
        <Txt x={806} y={330} s="نق" size={40} color={C.green} /></g>} />,
    // ٣ سلّم: حدد نق، ضاعف، احسب المحيط
    <Stairs ctx={ctx} items={[
      { s: "حدّد نصف القطر", node: <Wheel ctx={ctx} cx={180} cy={316} r={82} radiusLabel="نق" /> },
      { s: "ضاعفه للقطر", node: <Wheel ctx={ctx} cx={504} cy={224} r={82} diaLabel="٢ نق" /> },
      { s: "المحيط = ٢ ط نق", node: <g><circle cx={828} cy={202} r={56} fill="none" stroke={C.amber} strokeWidth={13}
        strokeDasharray="34 16" strokeDashoffset={-ctx.T * 60} filter="url(#qShadow)" />
        <Txt x={828} y={220} s="ط" size={50} color="#B45309" /></g> },
    ]} />,
    // ٤ قطر معلوم ونصف قطر غامض
    <MysteryStage ctx={ctx} s="القطر ٢٠ … ما نصف القطر؟"
      left={<Wheel ctx={ctx} cx={196} cy={368} r={104} diaLabel="٢٠" />}
      right={<g><Ball ctx={ctx} x={812} y={330} r={58} c={C.green} s="÷٢" /><Pill x={812} y={446} s="نقسم على ٢" color={C.green} w={240} /></g>} />,
    // ٥ حلقات مجمعة حول المركز
    <SummaryStage ctx={ctx} s="القطر = ٢ × نصف القطر"
      orbit={<>{[0, 1, 2, 3, 4, 5].map((i) => {
        const a = (i / 6) * Math.PI * 2 + ctx.T * 0.4;
        return <circle key={i} cx={504 + Math.cos(a) * 198} cy={300 + Math.sin(a) * 142} r={44}
          fill="url(#qGlass)" stroke={PALETTE[i]} strokeWidth={11} filter="url(#qShadow)" />;
      })}</>}
      center={<Wheel ctx={ctx} cx={504} cy={300} r={104} radiusLabel="نق" />} />,
  ];
  return <><StationMark ctx={ctx} />{scenes[ctx.idx % 6]}</>;
};

export const QUANT_B: Record<string, (ctx: QCtx) => React.ReactNode> = {
  "gat-average": average,
  "gat-triangles": triangles,
  "gat-fractions": fractions,
  "gat-algebra": algebra,
  "gat-circles": circles,
};
