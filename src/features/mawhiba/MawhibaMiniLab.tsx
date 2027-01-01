import { useState } from 'react';

interface MawhibaMiniLabProps {
  subSkill: string;
}

export function MawhibaMiniLab({ subSkill }: MawhibaMiniLabProps) {
  const [driveDir, setDriveDir] = useState<'cw' | 'ccw'>('cw');
  const [teethA, setTeethA] = useState(12);
  const [teethB, setTeethB] = useState(24);
  const [massLeft, setMassLeft] = useState(4);
  const [armLeft, setArmLeft] = useState(2);
  const [massRight, setMassRight] = useState(4);
  const [armRight, setArmRight] = useState(2);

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
            <span>أسنان الأول ({teethA})</span>
            <input type="range" min={8} max={24} step={4} value={teethA} onChange={(e) => setTeethA(Number(e.target.value))} className="w-full accent-[#4F46E5]" />
          </label>
          <label className="space-y-1 font-bold text-slate-700">
            <span>أسنان الثاني ({teethB})</span>
            <input type="range" min={8} max={32} step={4} value={teethB} onChange={(e) => setTeethB(Number(e.target.value))} className="w-full accent-[#4F46E5]" />
          </label>
        </div>
        <div className="rounded-lg bg-slate-50 px-2.5 py-1.5 font-bold text-slate-800">
          نسبة السرعة (الأول : الثاني) = <bdi dir="ltr">{ratio} : 1</bdi>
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
            <span>كتلة اليسار ({massLeft} كجم)</span>
            <input type="range" min={1} max={10} value={massLeft} onChange={(e) => setMassLeft(Number(e.target.value))} className="w-full accent-teal-600" />
          </label>
          <label className="space-y-1 font-bold text-slate-700">
            <span>ذراع اليسار ({armLeft})</span>
            <input type="range" min={1} max={5} value={armLeft} onChange={(e) => setArmLeft(Number(e.target.value))} className="w-full accent-teal-600" />
          </label>
          <label className="space-y-1 font-bold text-slate-700">
            <span>كتلة اليمين ({massRight} كجم)</span>
            <input type="range" min={1} max={10} value={massRight} onChange={(e) => setMassRight(Number(e.target.value))} className="w-full accent-teal-600" />
          </label>
          <label className="space-y-1 font-bold text-slate-700">
            <span>ذراع اليمين ({armRight})</span>
            <input type="range" min={1} max={5} value={armRight} onChange={(e) => setArmRight(Number(e.target.value))} className="w-full accent-teal-600" />
          </label>
        </div>
        <div className={`rounded-lg px-2.5 py-1.5 font-extrabold ${torqueL === torqueR ? 'bg-emerald-50 text-emerald-900' : 'bg-amber-50 text-amber-900'}`}>
          العزم: يسار {torqueL} | يمين {torqueR} — الحالة: {status}
        </div>
      </div>
    );
  }

  return null;
}
