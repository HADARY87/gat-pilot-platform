import { useState } from 'react';

export interface MawhibaLabMeta {
  slug:
    | 'gears_and_belts'
    | 'levers_and_equilibrium'
    | 'pulleys_forces_motion'
    | 'spatial_2d_3d'
    | 'sequences_and_patterns'
    | 'math_logic_venn'
    | 'visual_geometry'
    | 'data_graph_interpretation';
  title: string;
  description: string;
}

export const MAWHIBA_LAB_CATALOG: readonly MawhibaLabMeta[] = [
  {
    slug: 'gears_and_belts',
    title: 'التروس والأحزمة',
    description: 'استكشف اتجاه الدوران ونسبة السرعة عند تغيير عدد أسنان التروس.',
  },
  {
    slug: 'levers_and_equilibrium',
    title: 'الرافعة والاتزان',
    description: 'وازن الكتل والأذرع حول نقطة الارتكاز وشاهد تغيّر العزم فوراً.',
  },
  {
    slug: 'pulleys_forces_motion',
    title: 'البكرات والقوى',
    description: 'قارن بين البكرة الثابتة والمتحركة وأنظمة البكرات لحساب القوة اللازمة.',
  },
  {
    slug: 'spatial_2d_3d',
    title: 'التصوّر المكاني والطيّ',
    description: 'تعرّف على الأوجه المتقابلة للمكعب وجرّب التدوير والانعكاس المرآتي.',
  },
  {
    slug: 'sequences_and_patterns',
    title: 'المتتاليات والأنماط',
    description: 'اكتشف قاعدة النمط الحسابي والهندسي والفروق المتزايدة والمتناوبة.',
  },
  {
    slug: 'math_logic_venn',
    title: 'أشكال فن والمنطق',
    description: 'اضبط مناطق التقاطع والاتحاد لفهم قاعدة عدم عدّ المشترك مرتين.',
  },
  {
    slug: 'visual_geometry',
    title: 'الهندسة البصرية',
    description: 'احسب المساحات المظلّلة واستعرض محاور التماثل وتقسيم الأشكال المركّبة.',
  },
  {
    slug: 'data_graph_interpretation',
    title: 'قراءة الرسوم البيانية',
    description: 'بدّل بين الأعمدة والمنحنى الخطي واحسب المدى والمتوسط واتجاه التغير.',
  },
];

const SUPPORTED_LAB_SLUGS = new Set<string>(MAWHIBA_LAB_CATALOG.map((l) => l.slug));

export function normalizeMawhibaLabSlug(subSkill: string | null | undefined): string {
  return (subSkill ?? '').trim().toLowerCase();
}

export function isMawhibaLabSkill(subSkill: string | null | undefined): boolean {
  return SUPPORTED_LAB_SLUGS.has(normalizeMawhibaLabSlug(subSkill));
}

interface MawhibaMiniLabProps {
  subSkill: string | null | undefined;
}

const toAr = (n: number | string) => String(n).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);

type PulleyMode = { id: string; label: string; ropes: number; wheels: number };
const PULLEY_MODES: readonly PulleyMode[] = [
  { id: 'fixed', label: 'بكرة ثابتة', ropes: 1, wheels: 1 },
  { id: 'movable', label: 'بكرة متحركة', ropes: 2, wheels: 1 },
  { id: 'double', label: 'نظام بكرتين', ropes: 2, wheels: 2 },
  { id: 'quad', label: 'نظام ٤ بكرات', ropes: 4, wheels: 4 },
];

type SequenceKind = 'arithmetic' | 'geometric' | 'growing_diff' | 'alternating';
const SEQUENCE_KINDS: readonly { id: SequenceKind; label: string }[] = [
  { id: 'arithmetic', label: 'متتالية حسابية' },
  { id: 'geometric', label: 'متتالية هندسية' },
  { id: 'growing_diff', label: 'متتالية فروق متزايدة' },
  { id: 'alternating', label: 'نمط متناوب' },
];

type VennRegion = 'onlyA' | 'both' | 'onlyB' | 'outside';
const VENN_REGIONS: readonly { id: VennRegion; label: string }[] = [
  { id: 'onlyA', label: 'أ فقط' },
  { id: 'both', label: 'التقاطع أ ∩ ب' },
  { id: 'onlyB', label: 'ب فقط' },
  { id: 'outside', label: 'خارج المجموعتين' },
];

type GeoMode = 'shaded_square' | 'triangle_rect' | 'symmetry' | 'composite';
const GEO_MODES: readonly { id: GeoMode; label: string }[] = [
  { id: 'shaded_square', label: 'مساحة مظلّلة داخل مربع' },
  { id: 'triangle_rect', label: 'مثلث داخل مستطيل' },
  { id: 'symmetry', label: 'محاور التماثل' },
  { id: 'composite', label: 'تقسيم شكل مركّب' },
];

const GRAPH_LABELS = ['الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس'] as const;

export function MawhibaMiniLab({ subSkill: rawSubSkill }: MawhibaMiniLabProps) {
  const subSkill = normalizeMawhibaLabSlug(rawSubSkill);
  const [driveDir, setDriveDir] = useState<'cw' | 'ccw'>('cw');
  const [teethA, setTeethA] = useState(12);
  const [teethB, setTeethB] = useState(24);
  const [massLeft, setMassLeft] = useState(4);
  const [armLeft, setArmLeft] = useState(2);
  const [massRight, setMassRight] = useState(4);
  const [armRight, setArmRight] = useState(2);

  // Pulleys state
  const [pulleyId, setPulleyId] = useState<string>('fixed');
  const [loadN, setLoadN] = useState<number>(60);

  // Spatial 2D/3D state
  const [showOpposites, setShowOpposites] = useState<boolean>(true);
  const [rotationDeg, setRotationDeg] = useState<number>(0);
  const [mirrored, setMirrored] = useState<boolean>(false);

  // Sequences & Patterns state
  const [seqKind, setSeqKind] = useState<SequenceKind>('arithmetic');
  const [seqStart, setSeqStart] = useState<number>(2);
  const [seqStep, setSeqStep] = useState<number>(3);
  const [showDiffs, setShowDiffs] = useState<boolean>(true);

  // Venn Diagrams & Logic state
  const [onlyA, setOnlyA] = useState<number>(6);
  const [bothAB, setBothAB] = useState<number>(4);
  const [onlyB, setOnlyB] = useState<number>(5);
  const [outsideAB, setOutsideAB] = useState<number>(3);
  const [activeVenn, setActiveVenn] = useState<VennRegion>('both');

  // Visual Geometry state
  const [geoMode, setGeoMode] = useState<GeoMode>('shaded_square');
  const [geoBase, setGeoBase] = useState<number>(8);
  const [geoHeight, setGeoHeight] = useState<number>(6);
  const [showGeoHelpers, setShowGeoHelpers] = useState<boolean>(true);

  // Data & Graph Interpretation state
  const [graphType, setGraphType] = useState<'bar' | 'line'>('bar');
  const [graphValues, setGraphValues] = useState<number[]>([25, 45, 35, 70, 55]);
  const [showMeanLine, setShowMeanLine] = useState<boolean>(true);
  const [highlightExtremes, setHighlightExtremes] = useState<boolean>(true);

  if (subSkill === 'gears_and_belts') {
    const ratio = Number((teethB / Math.max(1, teethA)).toFixed(2));
    const outDir = driveDir === 'cw' ? 'عكس عقارب الساعة' : 'مع عقارب الساعة';
    const rA = 20 + ((teethA - 8) / 16) * 18;
    const rB = 20 + ((teethB - 8) / 24) * 22;
    const cxA = 112;
    const cxB = cxA + rA + rB + 2;
    return (
      <div
        data-testid="mawhiba-mini-lab"
        className="min-w-0 max-w-full overflow-x-hidden"
      >
      <div
        data-testid="mawhiba-lab-gears"
        className="mt-3 space-y-2 rounded-2xl border border-indigo-200 bg-white p-3.5 text-xs"
      >
        <div className="font-extrabold text-[#4F46E5]">مختبر التروس التفاعلي</div>
        <svg viewBox="0 0 320 120" className="w-full rounded-xl border border-slate-200 bg-indigo-50/30">
          <g>
            <circle cx={cxA} cy="60" r={rA} fill="#e0e7ff" stroke="#4f46e5" strokeWidth="3.5" strokeDasharray="6 4" />
            <circle cx={cxA} cy="60" r="6" fill="#4f46e5" />
            <text x={cxA} y="108" textAnchor="middle" fontSize="10" fontWeight="800" fill="#312e81">
              الأول ({toAr(teethA)}) {driveDir === 'cw' ? '↻' : '↺'}
            </text>
          </g>
          <g>
            <circle cx={cxB} cy="60" r={rB} fill="#dcfce7" stroke="#059669" strokeWidth="3.5" strokeDasharray="6 4" />
            <circle cx={cxB} cy="60" r="6" fill="#059669" />
            <text x={cxB} y="108" textAnchor="middle" fontSize="10" fontWeight="800" fill="#065f46">
              الثاني ({toAr(teethB)}) {driveDir === 'cw' ? '↺' : '↻'}
            </text>
          </g>
        </svg>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setDriveDir((d) => (d === 'cw' ? 'ccw' : 'cw'))}
            className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1 font-bold text-[#4F46E5]"
          >
            اتجاه الترس الأول: {driveDir === 'cw' ? 'مع العقارب' : 'عكس العقارب'}
          </button>
          <span className="font-bold text-slate-700">الترس الثاني: {outDir}</span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <label className="space-y-1 font-bold text-slate-700">
            <span>أسنان الأول ({toAr(teethA)})</span>
            <input type="range" min={8} max={24} step={4} value={teethA} onChange={(e) => setTeethA(Number(e.target.value))} className="w-full accent-[#4F46E5]" />
          </label>
          <label className="space-y-1 font-bold text-slate-700">
            <span>أسنان الثاني ({toAr(teethB)})</span>
            <input type="range" min={8} max={32} step={4} value={teethB} onChange={(e) => setTeethB(Number(e.target.value))} className="w-full accent-[#4F46E5]" />
          </label>
        </div>
        <div className="rounded-lg bg-slate-50 px-2.5 py-1.5 font-bold text-slate-800">
          نسبة السرعة (الأول : الثاني) = {toAr(ratio)} : ١
        </div>
      </div>
      </div>
    );
  }

  if (subSkill === 'levers_and_equilibrium') {
    const torqueL = massLeft * armLeft;
    const torqueR = massRight * armRight;
    const status = torqueL === torqueR ? 'متزن' : torqueL > torqueR ? 'يميل لليسار' : 'يميل لليمين';
    const tiltDeg = Math.max(-14, Math.min(14, (torqueR - torqueL) * 0.7));
    const leftX = 160 - armLeft * 24;
    const rightX = 160 + armRight * 24;
    const leftSize = 16 + massLeft * 1.8;
    const rightSize = 16 + massRight * 1.8;
    return (
      <div
        data-testid="mawhiba-mini-lab"
        className="min-w-0 max-w-full overflow-x-hidden"
      >
      <div
        data-testid="mawhiba-lab-levers"
        className="mt-3 space-y-2 rounded-2xl border border-teal-200 bg-white p-3.5 text-xs"
      >
        <div className="font-extrabold text-teal-800">مختبر الرافعة والاتزان</div>
        <svg viewBox="0 0 320 120" className="w-full rounded-xl border border-slate-200 bg-teal-50/30">
          <line x1="20" y1="106" x2="300" y2="106" stroke="#94a3b8" strokeWidth="2" />
          <polygon points="160,72 142,106 178,106" fill="#0d9488" />
          <g transform={`rotate(${tiltDeg} 160 72)`}>
            <line x1="36" y1="72" x2="284" y2="72" stroke="#0f172a" strokeWidth="5" strokeLinecap="round" />
            <rect x={leftX - leftSize / 2} y={70 - leftSize} width={leftSize} height={leftSize} rx="4" fill="#2563eb" />
            <text x={leftX} y={70 - leftSize / 2 + 4} textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#ffffff">
              {toAr(massLeft)}
            </text>
            <rect x={rightX - rightSize / 2} y={70 - rightSize} width={rightSize} height={rightSize} rx="4" fill="#d97706" />
            <text x={rightX} y={70 - rightSize / 2 + 4} textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#ffffff">
              {toAr(massRight)}
            </text>
          </g>
        </svg>
        <div className="grid grid-cols-2 gap-2">
          <label className="space-y-1 font-bold text-slate-700">
            <span>كتلة اليسار ({toAr(massLeft)} كجم)</span>
            <input type="range" min={1} max={10} value={massLeft} onChange={(e) => setMassLeft(Number(e.target.value))} className="w-full accent-teal-600" />
          </label>
          <label className="space-y-1 font-bold text-slate-700">
            <span>ذراع اليسار ({toAr(armLeft)})</span>
            <input type="range" min={1} max={5} value={armLeft} onChange={(e) => setArmLeft(Number(e.target.value))} className="w-full accent-teal-600" />
          </label>
          <label className="space-y-1 font-bold text-slate-700">
            <span>كتلة اليمين ({toAr(massRight)} كجم)</span>
            <input type="range" min={1} max={10} value={massRight} onChange={(e) => setMassRight(Number(e.target.value))} className="w-full accent-teal-600" />
          </label>
          <label className="space-y-1 font-bold text-slate-700">
            <span>ذراع اليمين ({toAr(armRight)})</span>
            <input type="range" min={1} max={5} value={armRight} onChange={(e) => setArmRight(Number(e.target.value))} className="w-full accent-teal-600" />
          </label>
        </div>
        <div className={`rounded-lg px-2.5 py-1.5 font-extrabold ${torqueL === torqueR ? 'bg-emerald-50 text-emerald-900' : 'bg-amber-50 text-amber-900'}`}>
          العزم: يسار {toAr(torqueL)} | يمين {toAr(torqueR)} — الحالة: {status}
        </div>
      </div>
      </div>
    );
  }

  if (subSkill === 'pulleys_forces_motion') {
    const mode = PULLEY_MODES.find((m) => m.id === pulleyId) ?? PULLEY_MODES[0];
    const effort = Math.round((loadN / mode.ropes) * 10) / 10;
    const ropeLength = mode.ropes;
    return (
      <div
        data-testid="mawhiba-mini-lab"
        className="min-w-0 max-w-full overflow-x-hidden"
      >
      <div
        data-testid="mawhiba-lab-pulleys"
        className="mt-3 space-y-2.5 rounded-2xl border border-sky-200 bg-white p-3.5 text-xs"
      >
        <div className="font-extrabold text-sky-900">مختبر البكرات والقوى</div>
        <div className="flex flex-wrap gap-1.5">
          {PULLEY_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setPulleyId(m.id)}
              className={`rounded-lg border px-2.5 py-1 font-bold transition ${
                m.id === pulleyId
                  ? 'border-sky-600 bg-sky-600 text-white'
                  : 'border-sky-200 bg-sky-50 text-sky-900 hover:bg-sky-100'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
        <label className="block space-y-1 font-bold text-slate-700">
          <span>وزن الحمل ({toAr(loadN)} نيوتن)</span>
          <input
            type="range"
            min={20}
            max={120}
            step={10}
            value={loadN}
            onChange={(e) => setLoadN(Number(e.target.value))}
            className="w-full accent-sky-600"
          />
        </label>
        <svg viewBox="0 0 320 130" className="w-full rounded-xl border border-slate-200 bg-sky-50/40">
          <line x1="60" y1="14" x2="260" y2="14" stroke="#334155" strokeWidth="4" />
          {Array.from({ length: mode.wheels }).map((_, i) => (
            <circle key={i} cx={120 + i * (mode.wheels > 1 ? 80 / (mode.wheels - 1) : 0)} cy="38" r="14" fill="#e0f2fe" stroke="#0284c7" strokeWidth="3" />
          ))}
          {Array.from({ length: mode.ropes }).map((_, i) => {
            const x = 115 + i * (mode.ropes > 1 ? 70 / (mode.ropes - 1) : 0);
            return <line key={i} x1={x} y1="14" x2={x} y2="86" stroke="#0f172a" strokeWidth="2.5" />;
          })}
          <rect x="115" y="86" width="70" height="28" rx="6" fill="#0284c7" />
          <text x="150" y="104" textAnchor="middle" fontSize="11" fontWeight="800" fill="#ffffff">
            {toAr(loadN)} نيوتن
          </text>
          <line x1="245" y1="32" x2="245" y2="96" stroke="#059669" strokeWidth="3" strokeDasharray="4 3" />
          <polygon points="245,104 239,92 251,92" fill="#059669" />
          <text x="275" y="68" textAnchor="middle" fontSize="10" fontWeight="800" fill="#065f46">
            {toAr(effort)} نيوتن
          </text>
        </svg>
        <div className="space-y-1 rounded-lg bg-slate-50 px-2.5 py-2 font-bold text-slate-800">
          <div>القوة اللازمة للرفع: {toAr(effort)} نيوتن (الوزن ÷ {toAr(mode.ropes)} حبال)</div>
          <div>طول الحبل المسحوب لرفع الحمل متراً واحداً: {toAr(ropeLength)} متر</div>
          <div className="text-sky-800">القاعدة: كلما زادت حبال الحمل قلّت القوة اللازمة وزادت مسافة السحب.</div>
        </div>
      </div>
      </div>
    );
  }

  if (subSkill === 'spatial_2d_3d') {
    const netFaces = [
      { id: 1, col: 1, row: 0, label: '١', color: '#ede9fe', stroke: '#7c3aed', pair: 'أ' },
      { id: 2, col: 0, row: 1, label: '٢', color: '#dbeafe', stroke: '#2563eb', pair: 'ب' },
      { id: 3, col: 1, row: 1, label: '٣', color: '#dcfce7', stroke: '#059669', pair: 'ج' },
      { id: 4, col: 2, row: 1, label: '٤', color: '#dbeafe', stroke: '#2563eb', pair: 'ب' },
      { id: 5, col: 3, row: 1, label: '٥', color: '#dcfce7', stroke: '#059669', pair: 'ج' },
      { id: 6, col: 1, row: 2, label: '٦', color: '#ede9fe', stroke: '#7c3aed', pair: 'أ' },
    ];
    const transform = `translate(160 72) rotate(${rotationDeg}) scale(${mirrored ? -1 : 1} 1) translate(-80 -54)`;
    return (
      <div
        data-testid="mawhiba-mini-lab"
        className="min-w-0 max-w-full overflow-x-hidden"
      >
      <div
        data-testid="mawhiba-lab-spatial"
        className="mt-3 space-y-2.5 rounded-2xl border border-violet-200 bg-white p-3.5 text-xs"
      >
        <div className="font-extrabold text-violet-900">مختبر التصوّر المكاني والطيّ</div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setShowOpposites((v) => !v)}
            className={`rounded-lg border px-2.5 py-1 font-bold ${
              showOpposites ? 'border-violet-600 bg-violet-600 text-white' : 'border-violet-200 bg-violet-50 text-violet-900'
            }`}
          >
            {showOpposites ? 'إخفاء الأوجه المتقابلة' : 'إظهار الأوجه المتقابلة'}
          </button>
          {[0, 90, 180, 270].map((deg) => (
            <button
              key={deg}
              type="button"
              onClick={() => setRotationDeg(deg)}
              className={`rounded-lg border px-2 py-1 font-bold ${
                rotationDeg === deg ? 'border-[#4F46E5] bg-[#4F46E5] text-white' : 'border-slate-200 bg-slate-50 text-slate-800'
              }`}
            >
              {toAr(deg)}°
            </button>
          ))}
          <button
            type="button"
            onClick={() => setMirrored((m) => !m)}
            className={`rounded-lg border px-2.5 py-1 font-bold ${
              mirrored ? 'border-amber-500 bg-amber-100 text-amber-950' : 'border-slate-200 bg-slate-50 text-slate-800'
            }`}
          >
            انعكاس مرآتي
          </button>
        </div>
        <svg viewBox="0 0 320 144" className="w-full rounded-xl border border-slate-200 bg-violet-50/30">
          <g transform={transform}>
            {netFaces.map((f) => (
              <g key={f.id} transform={`translate(${f.col * 40}, ${f.row * 36})`}>
                <rect
                  width="36"
                  height="32"
                  rx="5"
                  fill={showOpposites ? f.color : '#ffffff'}
                  stroke={showOpposites ? f.stroke : '#64748b'}
                  strokeWidth="2"
                />
                <text
                  transform={`translate(18 16) scale(${mirrored ? -1 : 1} 1) rotate(${-rotationDeg})`}
                  y="4"
                  textAnchor="middle"
                  fontSize="13"
                  fontWeight="900"
                  fill="#0f172a"
                >
                  {f.label}
                </text>
              </g>
            ))}
          </g>
        </svg>
        <div className="space-y-1 rounded-lg bg-slate-50 px-2.5 py-2 font-bold text-slate-800">
          <div>الأزواج المتقابلة: (١ مع ٦) • (٢ مع ٤) • (٣ مع ٥)</div>
          <div className="text-violet-800">
            الأوجه المتقابلة لا تلتقي أبداً عند الطيّ. التدوير يحافظ على ترتيب الشكل، أما الانعكاس المرآتي فيعكس اتجاهه.
          </div>
        </div>
      </div>
      </div>
    );
  }

  if (subSkill === 'sequences_and_patterns') {
    const terms: number[] = [seqStart];
    const jumps: string[] = [];
    const ratio = Math.min(4, Math.max(2, seqStep));
    for (let i = 1; i < 6; i++) {
      const prev = terms[i - 1];
      if (seqKind === 'arithmetic') {
        terms.push(prev + seqStep);
        jumps.push(`+${toAr(seqStep)}`);
      } else if (seqKind === 'geometric') {
        terms.push(prev * ratio);
        jumps.push(`×${toAr(ratio)}`);
      } else if (seqKind === 'growing_diff') {
        const diff = seqStep + (i - 1);
        terms.push(prev + diff);
        jumps.push(`+${toAr(diff)}`);
      } else {
        const delta = i % 2 === 1 ? seqStep + 2 : -Math.max(1, seqStep - 1);
        terms.push(prev + delta);
        jumps.push(delta >= 0 ? `+${toAr(delta)}` : `−${toAr(Math.abs(delta))}`);
      }
    }
    const visibleTerms = terms.slice(0, 5);
    const nextTerm = terms[5];
    const ruleText =
      seqKind === 'arithmetic'
        ? `نضيف مقداراً ثابتاً (${toAr(seqStep)}) في كل خطوة.`
        : seqKind === 'geometric'
          ? `نضرب في نسبة ثابتة (${toAr(ratio)}) في كل خطوة.`
          : seqKind === 'growing_diff'
            ? `الفروق بين الحدود تزيد بمقدار ١ في كل خطوة بدءاً من (${toAr(seqStep)}).`
            : `النمط يتناوب بين الزيادة (+${toAr(seqStep + 2)}) والنقصان (−${toAr(Math.max(1, seqStep - 1))}).`;

    return (
      <div
        data-testid="mawhiba-mini-lab"
        className="min-w-0 max-w-full overflow-x-hidden"
      >
      <div
        data-testid="mawhiba-lab-sequences"
        className="mt-3 space-y-2.5 rounded-2xl border border-amber-200 bg-white p-3.5 text-xs"
      >
        <div className="font-extrabold text-amber-900">مختبر المتتاليات والأنماط</div>
        <div className="flex flex-wrap gap-1.5">
          {SEQUENCE_KINDS.map((k) => (
            <button
              key={k.id}
              type="button"
              onClick={() => setSeqKind(k.id)}
              className={`rounded-lg border px-2.5 py-1 font-bold transition ${
                seqKind === k.id
                  ? 'border-amber-600 bg-amber-600 text-white'
                  : 'border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100'
              }`}
            >
              {k.label}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <label className="space-y-1 font-bold text-slate-700">
            <span>الحد الأول ({toAr(seqStart)})</span>
            <input
              type="range"
              min={1}
              max={10}
              value={seqStart}
              onChange={(e) => setSeqStart(Number(e.target.value))}
              className="w-full accent-amber-600"
            />
          </label>
          <label className="space-y-1 font-bold text-slate-700">
            <span>
              {seqKind === 'geometric' ? `النسبة (${toAr(ratio)})` : `الخطوة (${toAr(seqStep)})`}
            </span>
            <input
              type="range"
              min={seqKind === 'geometric' ? 2 : 1}
              max={seqKind === 'geometric' ? 4 : 7}
              value={seqKind === 'geometric' ? ratio : seqStep}
              onChange={(e) => setSeqStep(Number(e.target.value))}
              className="w-full accent-amber-600"
            />
          </label>
        </div>
        <button
          type="button"
          onClick={() => setShowDiffs((v) => !v)}
          className={`rounded-lg border px-3 py-1 font-bold ${
            showDiffs
              ? 'border-amber-600 bg-amber-100 text-amber-950'
              : 'border-slate-200 bg-slate-50 text-slate-700'
          }`}
        >
          {showDiffs ? 'إخفاء الفروق بين الحدود' : 'كشف الفروق بين الحدود'}
        </button>
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-amber-50/40 px-2 py-3">
          <div className="flex items-center justify-center gap-1" dir="rtl">
            {visibleTerms.map((val, idx) => (
              <div key={idx} className="flex items-center gap-1">
                <div className="flex min-w-[38px] flex-col items-center">
                  <span className="text-[10px] font-bold text-slate-500">ح{toAr(idx + 1)}</span>
                  <div className="flex h-9 min-w-[36px] items-center justify-center rounded-lg border border-amber-300 bg-white px-1.5 text-sm font-black text-slate-900">
                    {toAr(val)}
                  </div>
                </div>
                {idx < visibleTerms.length - 1 ? (
                  <div className="flex flex-col items-center">
                    {showDiffs ? (
                      <span className="rounded bg-amber-200/80 px-1 text-[10px] font-extrabold text-amber-950">
                        {jumps[idx]}
                      </span>
                    ) : null}
                    <span className="text-sm font-black text-amber-600">←</span>
                  </div>
                ) : null}
              </div>
            ))}
            <div className="flex items-center gap-1">
              <div className="flex flex-col items-center">
                {showDiffs ? (
                  <span className="rounded bg-emerald-200/90 px-1 text-[10px] font-extrabold text-emerald-950">
                    {jumps[4]}
                  </span>
                ) : null}
                <span className="text-sm font-black text-emerald-600">←</span>
              </div>
              <div className="flex min-w-[42px] flex-col items-center">
                <span className="text-[10px] font-bold text-emerald-700">التالي</span>
                <div className="flex h-9 min-w-[40px] items-center justify-center rounded-lg border-2 border-emerald-500 bg-emerald-50 px-1.5 text-sm font-black text-emerald-900">
                  {toAr(nextTerm)}
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className="space-y-1 rounded-lg bg-slate-50 px-2.5 py-2 font-bold text-slate-800">
          <div>الحد التالي المتوقع: {toAr(nextTerm)}</div>
          <div className="text-amber-900">قاعدة الاكتشاف: {ruleText}</div>
        </div>
      </div>
      </div>
    );
  }

  if (subSkill === 'math_logic_venn') {
    const totalA = onlyA + bothAB;
    const totalB = onlyB + bothAB;
    const unionCount = onlyA + bothAB + onlyB;
    const grandTotal = unionCount + outsideAB;
    const activeLabel = VENN_REGIONS.find((r) => r.id === activeVenn)?.label ?? 'التقاطع أ ∩ ب';
    const activeCount =
      activeVenn === 'onlyA'
        ? onlyA
        : activeVenn === 'both'
          ? bothAB
          : activeVenn === 'onlyB'
            ? onlyB
            : outsideAB;

    return (
      <div
        data-testid="mawhiba-mini-lab"
        className="min-w-0 max-w-full overflow-x-hidden"
      >
      <div
        data-testid="mawhiba-lab-venn"
        className="mt-3 space-y-2.5 rounded-2xl border border-emerald-200 bg-white p-3.5 text-xs"
      >
        <div className="font-extrabold text-emerald-900">مختبر أشكال فن والمنطق</div>
        <div className="flex flex-wrap gap-1.5">
          {VENN_REGIONS.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setActiveVenn(r.id)}
              className={`rounded-lg border px-2.5 py-1 font-bold transition ${
                activeVenn === r.id
                  ? 'border-emerald-600 bg-emerald-600 text-white'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
        <svg viewBox="0 0 320 156" className="w-full rounded-xl border border-slate-200 bg-slate-50/70">
          <rect
            x="10"
            y="8"
            width="300"
            height="140"
            rx="12"
            fill={activeVenn === 'outside' ? '#fef3c7' : '#f8fafc'}
            stroke={activeVenn === 'outside' ? '#d97706' : '#94a3b8'}
            strokeWidth={activeVenn === 'outside' ? 2.5 : 1.5}
            className="cursor-pointer"
            onClick={() => setActiveVenn('outside')}
          />
          <circle
            cx="125"
            cy="78"
            r="52"
            fill={activeVenn === 'onlyA' ? '#bfdbfe' : '#dbeafe'}
            fillOpacity={activeVenn === 'onlyA' ? 0.9 : 0.65}
            stroke="#2563eb"
            strokeWidth={activeVenn === 'onlyA' ? 3 : 2}
            className="cursor-pointer"
            onClick={() => setActiveVenn('onlyA')}
          />
          <circle
            cx="195"
            cy="78"
            r="52"
            fill={activeVenn === 'onlyB' ? '#bbf7d0' : '#dcfce7'}
            fillOpacity={activeVenn === 'onlyB' ? 0.9 : 0.65}
            stroke="#059669"
            strokeWidth={activeVenn === 'onlyB' ? 3 : 2}
            className="cursor-pointer"
            onClick={() => setActiveVenn('onlyB')}
          />
          <ellipse
            cx="160"
            cy="78"
            rx="17"
            ry="38"
            fill={activeVenn === 'both' ? '#4f46e5' : '#818cf8'}
            fillOpacity={activeVenn === 'both' ? 0.48 : 0.25}
            className="cursor-pointer"
            onClick={() => setActiveVenn('both')}
          />
          <text x="108" y="22" textAnchor="middle" fontSize="11" fontWeight="800" fill="#1d4ed8">
            المجموعة أ
          </text>
          <text x="212" y="22" textAnchor="middle" fontSize="11" fontWeight="800" fill="#047857">
            المجموعة ب
          </text>
          <text x="104" y="83" textAnchor="middle" fontSize="16" fontWeight="900" fill="#1e3a8a">
            {toAr(onlyA)}
          </text>
          <text x="160" y="83" textAnchor="middle" fontSize="16" fontWeight="900" fill="#312e81">
            {toAr(bothAB)}
          </text>
          <text x="216" y="83" textAnchor="middle" fontSize="16" fontWeight="900" fill="#064e3b">
            {toAr(onlyB)}
          </text>
          <text x="278" y="136" textAnchor="middle" fontSize="11" fontWeight="800" fill="#92400e">
            خارج: {toAr(outsideAB)}
          </text>
        </svg>
        <div className="grid grid-cols-2 gap-2">
          <label className="space-y-1 font-bold text-slate-700">
            <span>أ فقط ({toAr(onlyA)})</span>
            <input type="range" min={0} max={15} value={onlyA} onChange={(e) => setOnlyA(Number(e.target.value))} className="w-full accent-blue-600" />
          </label>
          <label className="space-y-1 font-bold text-slate-700">
            <span>التقاطع أ ∩ ب ({toAr(bothAB)})</span>
            <input type="range" min={0} max={15} value={bothAB} onChange={(e) => setBothAB(Number(e.target.value))} className="w-full accent-[#4F46E5]" />
          </label>
          <label className="space-y-1 font-bold text-slate-700">
            <span>ب فقط ({toAr(onlyB)})</span>
            <input type="range" min={0} max={15} value={onlyB} onChange={(e) => setOnlyB(Number(e.target.value))} className="w-full accent-emerald-600" />
          </label>
          <label className="space-y-1 font-bold text-slate-700">
            <span>خارج المجموعتين ({toAr(outsideAB)})</span>
            <input type="range" min={0} max={15} value={outsideAB} onChange={(e) => setOutsideAB(Number(e.target.value))} className="w-full accent-amber-600" />
          </label>
        </div>
        <div className="space-y-1 rounded-lg bg-slate-50 px-2.5 py-2 font-bold text-slate-800">
          <div>
            المنطقة المحددة: <span className="text-emerald-800">{activeLabel}</span> ({toAr(activeCount)})
          </div>
          <div>
            إجمالي أ: {toAr(totalA)} | إجمالي ب: {toAr(totalB)} | العدد الكلي: {toAr(grandTotal)}
          </div>
          <div>
            الاتحاد (أ أو ب) = {toAr(totalA)} + {toAr(totalB)} − {toAr(bothAB)} = {toAr(unionCount)}
          </div>
          <div className="rounded bg-amber-100 px-2 py-1 text-amber-950">
            تنبيه: نطرح التقاطع ({toAr(bothAB)}) مرة واحدة حتى لا نعدّ العناصر المشتركة مرتين.
          </div>
        </div>
      </div>
      </div>
    );
  }

  if (subSkill === 'visual_geometry') {
    let totalArea = geoBase * geoBase;
    let shadedArea = totalArea / 2;
    let axesCount = 4;
    let ruleNote = 'تشكّل المساحة المظلّلة جزءاً واضحاً من الكل؛ قسّم الشكل إلى وحدات متساوية لحساب النسبة بسهولة.';

    if (geoMode === 'shaded_square') {
      totalArea = geoBase * geoBase;
      const innerSide = Math.min(geoBase - 1, Math.max(2, geoHeight));
      shadedArea = totalArea - innerSide * innerSide;
      axesCount = 4;
      ruleNote = 'المساحة المظلّلة = مساحة المربع الكلي − مساحة المربع الداخلي، وللمربع ٤ محاور تماثل.';
    } else if (geoMode === 'triangle_rect') {
      totalArea = geoBase * geoHeight;
      shadedArea = totalArea / 2;
      axesCount = geoBase === geoHeight ? 4 : 2;
      ruleNote = 'المثلث المشترك مع المستطيل في القاعدة والارتفاع تساوي مساحته نصف مساحة المستطيل دائماً (٥٠٪).';
    } else if (geoMode === 'symmetry') {
      totalArea = geoBase * geoBase;
      shadedArea = totalArea / 2;
      axesCount = 4;
      ruleNote = 'كل محور تماثل يقسم الشكل إلى نصفين متطابقين تماماً عند الطيّ.';
    } else {
      const partA = geoBase * geoHeight;
      const partB = Math.max(2, Math.floor(geoBase / 2)) * Math.max(2, Math.floor(geoHeight / 2));
      totalArea = partA + partB;
      shadedArea = partA;
      axesCount = 0;
      ruleNote = 'قسّم الشكل المركّب إلى مستطيلات بسيطة ثم اجمع مساحاتها.';
    }

    const shadedPct = totalArea > 0 ? Math.round((shadedArea / totalArea) * 100) : 0;
    const innerSide = Math.min(geoBase - 1, Math.max(2, geoHeight));
    const innerRatio = innerSide / geoBase;
    const innerSizePx = Math.round(92 * innerRatio);
    const innerOffset = Math.round((92 - innerSizePx) / 2);

    return (
      <div
        data-testid="mawhiba-mini-lab"
        className="min-w-0 max-w-full overflow-x-hidden"
      >
      <div
        data-testid="mawhiba-lab-geometry"
        className="mt-3 space-y-2.5 rounded-2xl border border-fuchsia-200 bg-white p-3.5 text-xs"
      >
        <div className="font-extrabold text-fuchsia-900">مختبر الهندسة البصرية</div>
        <div className="flex flex-wrap gap-1.5">
          {GEO_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setGeoMode(m.id)}
              className={`rounded-lg border px-2.5 py-1 font-bold transition ${
                geoMode === m.id
                  ? 'border-fuchsia-600 bg-fuchsia-600 text-white'
                  : 'border-fuchsia-200 bg-fuchsia-50 text-fuchsia-900 hover:bg-fuchsia-100'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <label className="space-y-1 font-bold text-slate-700">
            <span>{geoMode === 'shaded_square' || geoMode === 'symmetry' ? `طول الضلع (${toAr(geoBase)})` : `القاعدة (${toAr(geoBase)})`}</span>
            <input type="range" min={4} max={12} value={geoBase} onChange={(e) => setGeoBase(Number(e.target.value))} className="w-full accent-fuchsia-600" />
          </label>
          <label className="space-y-1 font-bold text-slate-700">
            <span>{geoMode === 'shaded_square' ? `الضلع الداخلي (${toAr(innerSide)})` : `الارتفاع (${toAr(geoHeight)})`}</span>
            <input
              type="range"
              min={geoMode === 'shaded_square' ? 2 : 3}
              max={geoMode === 'shaded_square' ? Math.max(2, geoBase - 1) : 10}
              value={geoMode === 'shaded_square' ? innerSide : geoHeight}
              onChange={(e) => setGeoHeight(Number(e.target.value))}
              className="w-full accent-fuchsia-600"
            />
          </label>
        </div>
        <button
          type="button"
          onClick={() => setShowGeoHelpers((v) => !v)}
          className={`rounded-lg border px-3 py-1 font-bold ${
            showGeoHelpers
              ? 'border-fuchsia-600 bg-fuchsia-100 text-fuchsia-950'
              : 'border-slate-200 bg-slate-50 text-slate-700'
          }`}
        >
          {showGeoHelpers ? 'إخفاء محاور التماثل والخطوط المساعدة' : 'إظهار محاور التماثل والخطوط المساعدة'}
        </button>
        <svg viewBox="0 0 320 140" className="w-full rounded-xl border border-slate-200 bg-fuchsia-50/30">
          {showGeoHelpers ? (
            <g stroke="#e2e8f0" strokeWidth="1">
              {[40, 80, 120, 160, 200, 240, 280].map((x) => (
                <line key={`vx-${x}`} x1={x} y1="0" x2={x} y2="140" />
              ))}
              {[28, 56, 84, 112].map((y) => (
                <line key={`hy-${y}`} x1="0" y1={y} x2="320" y2={y} />
              ))}
            </g>
          ) : null}
          {geoMode === 'shaded_square' ? (
            <g>
              <rect x="114" y="24" width="92" height="92" fill="#c026d3" fillOpacity="0.32" stroke="#a21caf" strokeWidth="2.5" />
              <rect
                x={114 + innerOffset}
                y={24 + innerOffset}
                width={innerSizePx}
                height={innerSizePx}
                fill="#ffffff"
                stroke="#475569"
                strokeWidth="2"
              />
            </g>
          ) : null}
          {geoMode === 'triangle_rect' ? (
            <g>
              <rect x="85" y="26" width="150" height="88" fill="#ffffff" stroke="#334155" strokeWidth="2.5" />
              <polygon points="85,114 235,114 160,26" fill="#c026d3" fillOpacity="0.35" stroke="#a21caf" strokeWidth="2.5" />
            </g>
          ) : null}
          {geoMode === 'symmetry' ? (
            <g>
              <rect x="114" y="24" width="92" height="92" fill="#fae8ff" stroke="#a21caf" strokeWidth="2.5" />
              <rect x="114" y="24" width="46" height="92" fill="#c026d3" fillOpacity="0.28" />
            </g>
          ) : null}
          {geoMode === 'composite' ? (
            <g>
              <rect x="88" y="34" width="98" height="76" fill="#c026d3" fillOpacity="0.32" stroke="#a21caf" strokeWidth="2.5" />
              <rect x="186" y="70" width="48" height="40" fill="#38bdf8" fillOpacity="0.35" stroke="#0284c7" strokeWidth="2.5" />
              {showGeoHelpers ? <line x1="186" y1="34" x2="186" y2="110" stroke="#0f172a" strokeWidth="1.5" strokeDasharray="4 3" /> : null}
            </g>
          ) : null}
          {showGeoHelpers && (geoMode === 'shaded_square' || geoMode === 'symmetry') ? (
            <g stroke="#0f766e" strokeWidth="1.8" strokeDasharray="5 3">
              <line x1="160" y1="14" x2="160" y2="126" />
              <line x1="104" y1="70" x2="216" y2="70" />
              <line x1="108" y1="18" x2="212" y2="122" />
              <line x1="212" y1="18" x2="108" y2="122" />
            </g>
          ) : null}
          {showGeoHelpers && geoMode === 'triangle_rect' ? (
            <g stroke="#0f766e" strokeWidth="1.8" strokeDasharray="5 3">
              <line x1="160" y1="18" x2="160" y2="122" />
            </g>
          ) : null}
        </svg>
        <div className="space-y-1 rounded-lg bg-slate-50 px-2.5 py-2 font-bold text-slate-800">
          <div>
            المساحة الكلية: {toAr(totalArea)} | المساحة المظلّلة: {toAr(shadedArea)} | نسبة الجزء المظلّل: {toAr(shadedPct)}٪
          </div>
          <div>عدد محاور التماثل: {toAr(axesCount)}</div>
          <div className="text-fuchsia-900">قاعدة الاكتشاف: {ruleNote}</div>
        </div>
      </div>
      </div>
    );
  }

  if (subSkill === 'data_graph_interpretation') {
    const maxVal = Math.max(...graphValues);
    const minVal = Math.min(...graphValues);
    const rangeVal = maxVal - minVal;
    const meanVal = Math.round((graphValues.reduce((a, b) => a + b, 0) / graphValues.length) * 10) / 10;

    let upSteps = 0;
    let downSteps = 0;
    for (let i = 1; i < graphValues.length; i++) {
      if (graphValues[i] > graphValues[i - 1]) upSteps++;
      else if (graphValues[i] < graphValues[i - 1]) downSteps++;
    }
    const trend =
      upSteps > 0 && downSteps === 0
        ? 'تزايدي'
        : downSteps > 0 && upSteps === 0
          ? 'تناقصي'
          : upSteps === 0 && downSteps === 0
            ? 'ثابت'
            : 'متذبذب';

    const chartTop = 26;
    const chartBottom = 128;
    const chartHeight = chartBottom - chartTop;
    const toY = (v: number) => chartBottom - (Math.max(0, Math.min(100, v)) / 100) * chartHeight;
    const meanY = toY(meanVal);
    const points = graphValues.map((v, i) => ({ x: 68 + i * 54, y: toY(v), v, label: GRAPH_LABELS[i] }));
    const polyline = points.map((p) => `${p.x},${p.y}`).join(' ');

    return (
      <div
        data-testid="mawhiba-mini-lab"
        className="min-w-0 max-w-full overflow-x-hidden"
      >
      <div
        data-testid="mawhiba-lab-graph"
        className="mt-3 space-y-2.5 rounded-2xl border border-cyan-200 bg-white p-3.5 text-xs"
      >
        <div className="font-extrabold text-cyan-900">مختبر قراءة الرسوم البيانية</div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setGraphType('bar')}
            className={`rounded-lg border px-2.5 py-1 font-bold ${
              graphType === 'bar' ? 'border-cyan-600 bg-cyan-600 text-white' : 'border-cyan-200 bg-cyan-50 text-cyan-900'
            }`}
          >
            أعمدة بيانية
          </button>
          <button
            type="button"
            onClick={() => setGraphType('line')}
            className={`rounded-lg border px-2.5 py-1 font-bold ${
              graphType === 'line' ? 'border-cyan-600 bg-cyan-600 text-white' : 'border-cyan-200 bg-cyan-50 text-cyan-900'
            }`}
          >
            منحنى خطي
          </button>
          <button
            type="button"
            onClick={() => setShowMeanLine((v) => !v)}
            className={`rounded-lg border px-2.5 py-1 font-bold ${
              showMeanLine ? 'border-indigo-500 bg-indigo-100 text-indigo-950' : 'border-slate-200 bg-slate-50 text-slate-700'
            }`}
          >
            {showMeanLine ? 'إخفاء خط المتوسط الحسابي' : 'إظهار خط المتوسط الحسابي'}
          </button>
          <button
            type="button"
            onClick={() => setHighlightExtremes((v) => !v)}
            className={`rounded-lg border px-2.5 py-1 font-bold ${
              highlightExtremes ? 'border-amber-500 bg-amber-100 text-amber-950' : 'border-slate-200 bg-slate-50 text-slate-700'
            }`}
          >
            تمييز أعلى وأدنى قيمة
          </button>
        </div>
        <svg viewBox="0 0 340 160" className="w-full rounded-xl border border-slate-200 bg-cyan-50/30">
          <line x1="42" y1={chartBottom} x2="318" y2={chartBottom} stroke="#475569" strokeWidth="2" />
          <line x1="42" y1={chartTop} x2="42" y2={chartBottom} stroke="#475569" strokeWidth="2" />
          {[0, 50, 100].map((tick) => (
            <g key={tick}>
              <line x1="42" y1={toY(tick)} x2="318" y2={toY(tick)} stroke="#e2e8f0" strokeWidth="1" />
              <text x="34" y={toY(tick) + 3} textAnchor="end" fontSize="9.5" fontWeight="700" fill="#64748b">
                {toAr(tick)}
              </text>
            </g>
          ))}
          {graphType === 'bar'
            ? points.map((p, i) => {
                const isMax = highlightExtremes && p.v === maxVal;
                const isMin = highlightExtremes && p.v === minVal && minVal !== maxVal;
                const fill = isMax ? '#059669' : isMin ? '#e11d48' : '#0284c7';
                return (
                  <g key={i}>
                    <rect x={p.x - 16} y={p.y} width="32" height={chartBottom - p.y} rx="4" fill={fill} fillOpacity="0.85" />
                    <text x={p.x} y={p.y - 5} textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#0f172a">
                      {toAr(p.v)}
                    </text>
                    <text x={p.x} y="146" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#334155">
                      {p.label}
                    </text>
                  </g>
                );
              })
            : (
              <g>
                <polyline points={polyline} fill="none" stroke="#0284c7" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                {points.map((p, i) => {
                  const isMax = highlightExtremes && p.v === maxVal;
                  const isMin = highlightExtremes && p.v === minVal && minVal !== maxVal;
                  const fill = isMax ? '#059669' : isMin ? '#e11d48' : '#0284c7';
                  return (
                    <g key={i}>
                      <circle cx={p.x} cy={p.y} r="5.5" fill={fill} stroke="#ffffff" strokeWidth="1.5" />
                      <text x={p.x} y={p.y - 9} textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#0f172a">
                        {toAr(p.v)}
                      </text>
                      <text x={p.x} y="146" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#334155">
                        {p.label}
                      </text>
                    </g>
                  );
                })}
              </g>
            )}
          {showMeanLine ? (
            <g>
              <line x1="42" y1={meanY} x2="318" y2={meanY} stroke="#4f46e5" strokeWidth="2" strokeDasharray="5 3" />
              <text x="316" y={meanY - 5} textAnchor="end" fontSize="9" fontWeight="800" fill="#4338ca">
                المتوسط: {toAr(meanVal)}
              </text>
            </g>
          ) : null}
        </svg>
        <div className="grid grid-cols-5 gap-1.5">
          {graphValues.map((val, idx) => (
            <label key={idx} className="flex flex-col items-center gap-0.5 text-[10px] font-bold text-slate-700">
              <span>{GRAPH_LABELS[idx]} ({toAr(val)})</span>
              <input
                type="range"
                min={10}
                max={100}
                step={5}
                value={val}
                onChange={(e) => {
                  const next = Number(e.target.value);
                  setGraphValues((prev) => prev.map((v, i) => (i === idx ? next : v)));
                }}
                className="w-full accent-cyan-600"
              />
            </label>
          ))}
        </div>
        <div className="space-y-1 rounded-lg bg-slate-50 px-2.5 py-2 font-bold text-slate-800">
          <div>
            أعلى قيمة: {toAr(maxVal)} | أدنى قيمة: {toAr(minVal)} | المدى (الفرق): {toAr(rangeVal)}
          </div>
          <div>
            المتوسط الحسابي: {toAr(meanVal)} | اتجاه التغير: <span className="text-cyan-900">{trend}</span>
          </div>
          <div className="text-cyan-900">
            قاعدة القراءة: المدى = أعلى قيمة − أدنى قيمة، والمتوسط = مجموع القيم ÷ عددها.
          </div>
        </div>
      </div>
      </div>
    );
  }

  return null;
}
