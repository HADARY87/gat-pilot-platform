import { useState } from 'react';

interface MawhibaMiniLabProps {
  subSkill: string;
}

const toAr = (n: number | string) => String(n).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);

type PulleyMode = { id: string; label: string; ropes: number; wheels: number };
const PULLEY_MODES: readonly PulleyMode[] = [
  { id: 'fixed', label: 'بكرة ثابتة', ropes: 1, wheels: 1 },
  { id: 'movable', label: 'بكرة متحركة', ropes: 2, wheels: 1 },
  { id: 'double', label: 'نظام بكرتين', ropes: 2, wheels: 2 },
  { id: 'quad', label: 'نظام ٤ بكرات', ropes: 4, wheels: 4 },
];

export function MawhibaMiniLab({ subSkill }: MawhibaMiniLabProps) {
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

  if (subSkill === 'gears_and_belts') {
    const ratio = Number((teethB / Math.max(1, teethA)).toFixed(2));
    const outDir = driveDir === 'cw' ? 'عكس عقارب الساعة' : 'مع عقارب الساعة';
    return (
      <div
        data-testid="mawhiba-lab-gears"
        className="mt-3 space-y-2 rounded-2xl border border-indigo-200 bg-white p-3.5 text-xs"
      >
        <div className="font-extrabold text-[#4F46E5]">مختبر التروس التفاعلي</div>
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
    );
  }

  if (subSkill === 'levers_and_equilibrium') {
    const torqueL = massLeft * armLeft;
    const torqueR = massRight * armRight;
    const status = torqueL === torqueR ? 'متزن' : torqueL > torqueR ? 'يميل لليسار' : 'يميل لليمين';
    return (
      <div
        data-testid="mawhiba-lab-levers"
        className="mt-3 space-y-2 rounded-2xl border border-teal-200 bg-white p-3.5 text-xs"
      >
        <div className="font-extrabold text-teal-800">مختبر الرافعة والاتزان</div>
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
    );
  }

  if (subSkill === 'pulleys_forces_motion') {
    const mode = PULLEY_MODES.find((m) => m.id === pulleyId) ?? PULLEY_MODES[0];
    const effort = Math.round((loadN / mode.ropes) * 10) / 10;
    const ropeLength = mode.ropes;
    return (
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
                <text x="18" y="21" textAnchor="middle" fontSize="13" fontWeight="900" fill="#0f172a">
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
    );
  }

  return null;
}
