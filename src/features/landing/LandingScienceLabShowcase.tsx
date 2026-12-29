import React, { useEffect, useRef, useState } from 'react';

type LabMode = 'optics' | 'circuit' | 'chemistry';

const SUPERSCRIPT_MAP: Record<string, string> = {
  '0': '⁰',
  '1': '¹',
  '2': '²',
  '3': '³',
  '4': '⁴',
  '5': '⁵',
  '6': '⁶',
  '7': '⁷',
  '8': '⁸',
  '9': '⁹',
  '-': '⁻',
};

function toSuperscript(value: number | string): string {
  return String(value)
    .split('')
    .map((ch) => SUPERSCRIPT_MAP[ch] ?? ch)
    .join('');
}

const PH_META: Record<number, { color: string; label: string; msg: string }> = {
  1: {
    color: '#DC2626',
    label: 'حمض قوي جداً (HCl)',
    msg: 'تركيز أيونات الهيدروجين مرتفع جداً — يحوّل ورقة تباع الشمس الزرقاء إلى الأحمر.',
  },
  2: {
    color: '#EF4444',
    label: 'حمض قوي (عصير الليمون)',
    msg: 'محلول حمضي قوي، تركيز أيونات الهيدروجين أعلى بكثير من الهيدروكسيد.',
  },
  3: {
    color: '#F97316',
    label: 'حمض متوسط (الخل)',
    msg: 'حمض ضعيف نسبياً يتأين جزئياً في الماء.',
  },
  4: {
    color: '#FB923C',
    label: 'حمضي (عصير الطماطم)',
    msg: 'كل درجة على مقياس الحموضة تغيّر التركيز بمقدار عشرة أضعاف.',
  },
  5: {
    color: '#F59E0B',
    label: 'حمض خفيف (القهوة)',
    msg: 'حموضة خفيفة قريبة من التعادل.',
  },
  6: {
    color: '#EAB308',
    label: 'حمضي طفيف (الحليب)',
    msg: 'قريب جداً من التعادل مع زيادة طفيفة في أيونات الهيدروجين.',
  },
  7: {
    color: '#10B981',
    label: 'محلول متعادل (الماء النقي)',
    msg: 'حالة التعادل: تركيز أيونات الهيدروجين يساوي تركيز الهيدروكسيد تماماً.',
  },
  8: {
    color: '#14B8A6',
    label: 'قاعدي خفيف (ماء البحر)',
    msg: 'يبدأ تركيز أيونات الهيدروكسيد بالتفوّق على أيونات الهيدروجين.',
  },
  9: {
    color: '#06B6D4',
    label: 'قاعدي (صودا الخبز)',
    msg: 'محلول قاعدي يحوّل ورقة تباع الشمس الحمراء إلى الأزرق.',
  },
  10: {
    color: '#0284C7',
    label: 'قاعدي متوسط (حليب المغنيسيا)',
    msg: 'يُستخدم لمعادلة حموضة المعدة لأن قيمته أعلى من 7.',
  },
  11: {
    color: '#2563EB',
    label: 'قاعدة قوية (الأمونيا)',
    msg: 'قيمة pOH منخفضة مما يدل على قاعدية مرتفعة.',
  },
  12: {
    color: '#4F46E5',
    label: 'قاعدة قوية جداً (الصابون)',
    msg: 'كلما اقتربنا من 14 زادت قوة القاعدة وضعف تركيز أيونات الهيدروجين.',
  },
  13: {
    color: '#7C3AED',
    label: 'قاعدة فائقة (NaOH)',
    msg: 'تذكّر دائماً قاعدة التحصيلي الذهبية: مجموع pH و pOH يساوي 14.',
  },
};

export const LandingScienceLabShowcase: React.FC = () => {
  const [mode, setMode] = useState<LabMode>('optics');

  // Lab 1: Optics (Convex Lens + Laser Rays)
  const [d0, setD0] = useState<number>(18);
  const [focal, setFocal] = useState<number>(7.5);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Lab 2: Electric Circuit (Ohm's Law)
  const [voltage, setVoltage] = useState<number>(12);
  const [resistance, setResistance] = useState<number>(6);

  // Lab 3: Chemistry pH Beaker
  const [ph, setPh] = useState<number>(7);

  // Derived Optics calculations
  const denom = d0 - focal;
  const isAtFocus = Math.abs(denom) < 0.25;
  const di = isAtFocus ? Infinity : (d0 * focal) / denom;
  const mag = isAtFocus ? Infinity : -di / d0;
  const isVirtual = !isAtFocus && di < 0;

  let opticsModeText = 'صورة حقيقية مقلوبة مصغّرة';
  let opticsInsight =
    'بما أن الجسم أبعد من 2F، تتجمع الأشعة بين F و2F لتكوّن صورة حقيقية مقلوبة مصغّرة (كما في عدسة الكاميرا وعين الإنسان).';

  if (isAtFocus) {
    opticsModeText = 'عند البؤرة F — أشعة متوازية بلا صورة';
    opticsInsight =
      'سؤال تحصيلي مشهور: عندما يوضع الجسم تماماً عند البؤرة F تخرج الأشعة متوازية إلى اللانهاية (مثل كشافات السيارة).';
  } else if (isVirtual) {
    opticsModeText = 'صورة خيالية معتدلة مكبّرة (عدسة مكبّرة!)';
    opticsInsight =
      'لاحظ التحوّل! عندما عبر الجسم البؤرة أصبحت المسافة سالبة وتكوّنت صورة خيالية معتدلة مكبّرة — هكذا تعمل العدسة المكبّرة.';
  } else if (Math.abs(d0 - 2 * focal) < 0.6) {
    opticsModeText = 'صورة حقيقية مقلوبة مساوية تماماً للجسم';
    opticsInsight =
      'قاعدة التحصيلي الذهبية: عند وضع الجسم عند ضعف البعد البؤري 2F تكون الصورة حقيقية، مقلوبة، وبنفس الحجم تماماً.';
  } else if (d0 < 2 * focal) {
    opticsModeText = 'صورة حقيقية مقلوبة مكبّرة';
    opticsInsight =
      'عندما يكون الجسم بين F و2F تتكون صورة حقيقية مقلوبة ومكبّرة (تُستخدم في أجهزة البروجكتر والعرض).';
  }

  useEffect(() => {
    if (mode !== 'optics') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = canvas.width;
    const H = canvas.height;
    const cx = W / 2;
    const cy = H / 2 + 6;
    const scale = 10.5;
    const objH = 54;

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#02070A';
    ctx.fillRect(0, 0, W, H);

    // Subtle optical bench grid
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.06)';
    ctx.lineWidth = 1;
    for (let x = 20; x < W; x += 24) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y = 20; y < H; y += 24) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    // Principal optical axis
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(16, cy);
    ctx.lineTo(W - 16, cy);
    ctx.stroke();

    // Focal marks F & 2F
    const fPx = focal * scale;
    const marks = [
      { x: cx - fPx, label: 'F' },
      { x: cx + fPx, label: 'F' },
      { x: cx - 2 * fPx, label: '2F' },
      { x: cx + 2 * fPx, label: '2F' },
    ];
    for (const m of marks) {
      if (m.x > 14 && m.x < W - 14) {
        ctx.fillStyle = '#38BDF8';
        ctx.beginPath();
        ctx.arc(m.x, cy, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#7DD3FC';
        ctx.font = 'bold 12px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(m.label, m.x, cy + 20);
      }
    }

    // Crystal glowing convex lens
    ctx.save();
    ctx.shadowColor = '#38BDF8';
    ctx.shadowBlur = 18;
    const lensGrad = ctx.createLinearGradient(cx - 16, cy - 110, cx + 16, cy + 110);
    lensGrad.addColorStop(0, 'rgba(56, 189, 248, 0.42)');
    lensGrad.addColorStop(0.5, 'rgba(186, 230, 253, 0.22)');
    lensGrad.addColorStop(1, 'rgba(16, 185, 129, 0.38)');
    ctx.fillStyle = lensGrad;
    ctx.strokeStyle = '#7DD3FC';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 108);
    ctx.quadraticCurveTo(cx + 26, cy, cx, cy + 108);
    ctx.quadraticCurveTo(cx - 26, cy, cx, cy - 108);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    const ox = cx - d0 * scale;
    const oy = cy - objH;

    const drawRay = (
      x1: number,
      y1: number,
      x2: number,
      y2: number,
      color: string,
      dashed = false
    ) => {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = dashed ? 1.8 : 2.5;
      ctx.shadowColor = color;
      ctx.shadowBlur = dashed ? 4 : 12;
      if (dashed) ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.restore();
    };

    if (isAtFocus) {
      drawRay(ox, oy, cx, oy, '#34D399');
      drawRay(cx, oy, W - 12, oy + ((W - 12 - cx) / fPx) * objH, '#34D399');
      drawRay(ox, oy, W - 12, oy + ((W - 12 - ox) / (cx - ox)) * objH, '#FBBF24');
    } else {
      const ix = cx + di * scale;
      const imgH = Math.max(-115, Math.min(115, objH * mag));
      const iy = cy - imgH;

      // Parallel ray -> bends through focal point F
      drawRay(ox, oy, cx, oy, '#34D399');
      const slope1 = objH / fPx;
      drawRay(cx, oy, W - 10, oy + (W - 10 - cx) * slope1, '#34D399');
      if (isVirtual) drawRay(cx, oy, ix, iy, '#34D399', true);

      // Central ray -> straight through center
      const slope2 = objH / (cx - ox);
      drawRay(ox, oy, W - 10, cy + (W - 10 - cx) * slope2, '#FBBF24');
      if (isVirtual) drawRay(ox, oy, ix, iy, '#FBBF24', true);

      // Image arrow
      if (ix > 14 && ix < W - 14) {
        ctx.save();
        const imgColor = isVirtual ? '#F472B6' : '#FBBF24';
        ctx.strokeStyle = imgColor;
        ctx.fillStyle = imgColor;
        ctx.lineWidth = 4;
        ctx.shadowColor = imgColor;
        ctx.shadowBlur = 14;
        if (isVirtual) ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(ix, cy);
        ctx.lineTo(ix, iy);
        ctx.stroke();
        ctx.setLineDash([]);
        const dir = iy < cy ? -1 : 1;
        ctx.beginPath();
        ctx.moveTo(ix, iy);
        ctx.lineTo(ix - 7, iy - dir * 11);
        ctx.lineTo(ix + 7, iy - dir * 11);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    // Object arrow
    ctx.save();
    ctx.strokeStyle = '#34D399';
    ctx.fillStyle = '#34D399';
    ctx.lineWidth = 4;
    ctx.shadowColor = '#10B981';
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.moveTo(ox, cy);
    ctx.lineTo(ox, oy);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(ox - 7, oy + 11);
    ctx.lineTo(ox + 7, oy + 11);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }, [mode, d0, focal, isAtFocus, di, mag, isVirtual]);

  // Derived Circuit calculations
  const currentA = voltage / resistance;
  const powerW = voltage * currentA;
  const glowNorm = Math.min(1, powerW / 65);
  const bulbHaloR = 26 + glowNorm * 34;
  const flowSpeedSec = Math.max(0.18, Math.min(2.6, 1.8 / Math.max(currentA, 0.35)));
  const circuitStatus =
    currentA >= 4 ? 'توهّج فائق' : currentA >= 1.5 ? 'متوهّج بوضوح' : 'إضاءة خافتة';
  const circuitInsight =
    currentA >= 4
      ? `علاقة طردية وعكسية: برفع الجهد إلى ${voltage}V وتقليل المقاومة إلى ${resistance}Ω تسارعت الإلكترونات وبلغت القدرة ${powerW.toFixed(1)}W.`
      : `شدة التيار الآن ${currentA.toFixed(2)}A — لاحظ كيف تبطئ المقاومة حركة الإلكترونات وتُضعف توهّج المصباح.`;

  // Derived Chemistry pH
  const phInfo = PH_META[ph] ?? PH_META[7];
  const liquidHeight = 76 + ph * 2.2;
  const liquidY = 168 - liquidHeight;

  return (
    <section
      id="try-lab"
      className="border-b border-emerald-900/60 bg-gradient-to-b from-[#071410] via-[#0B1E18] to-[#071410] px-4 py-12 text-white sm:px-8 sm:py-16"
    >
      <style>{`
        @keyframes safwaElectronFlow {
          from { stroke-dashoffset: 36; }
          to { stroke-dashoffset: 0; }
        }
        .safwa-electrons {
          stroke-dasharray: 5 13;
          animation: safwaElectronFlow var(--flow-speed, 1.2s) linear infinite;
        }
      `}</style>

      <div className="mx-auto max-w-5xl min-w-0 space-y-6">
        <div className="space-y-2 text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3.5 py-1 text-xs font-extrabold text-emerald-300">
            <span>جرّبها بيدك قبل أن تسجّل</span>
          </span>
          <h2 className="text-2xl font-black text-white sm:text-3xl">
            مختبر الصفوة العلمي التفاعلي
          </h2>
          <p className="mx-auto max-w-2xl text-xs leading-relaxed text-slate-300 sm:text-sm">
            بدل حفظ قوانين الفيزياء والكيمياء جافة، حرّك الجسم أمام{' '}
            <strong className="text-emerald-300">العدسة المحدّبة بالليزر الحيّ</strong> أو بدّل إلى
            الدائرة الكهربائية وكأس الحموضة وشاهد العلم يتحرك أمامك.
          </p>
        </div>

        {/* 3-Tab Switcher */}
        <div className="mx-auto grid max-w-lg grid-cols-3 gap-1.5 rounded-2xl border border-white/10 bg-white/10 p-1.5">
          {(
            [
              { id: 'optics', label: 'الليزر والعدسة' },
              { id: 'circuit', label: 'الدائرة المضيئة' },
              { id: 'chemistry', label: 'مقياس pH' },
            ] as const
          ).map((t) => {
            const active = mode === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setMode(t.id)}
                className={[
                  'min-h-[42px] rounded-xl px-2 py-2 text-[11px] font-extrabold transition sm:text-xs',
                  active
                    ? 'bg-emerald-500 text-[#04130D] shadow-sm'
                    : 'text-slate-200 hover:bg-white/10',
                ].join(' ')}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        {/* LAB 1: OPTICS LASER & CONVEX LENS */}
        {mode === 'optics' ? (
          <div className="grid grid-cols-1 items-center gap-5 rounded-3xl border border-emerald-500/25 bg-[#040B0E] p-4 shadow-2xl sm:p-6 md:grid-cols-12">
            <div className="min-w-0 space-y-3 md:col-span-7">
              <div className="relative overflow-hidden rounded-2xl border border-emerald-500/20 bg-[#02070A]">
                <canvas
                  ref={canvasRef}
                  width={560}
                  height={300}
                  className="block h-auto w-full"
                />
                <div className="absolute top-2.5 right-2.5 max-w-[90%] rounded-full border border-emerald-400/40 bg-emerald-950/80 px-3 py-1 text-[11px] font-extrabold text-emerald-200 backdrop-blur">
                  {opticsModeText}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="min-w-0 rounded-xl border border-white/10 bg-white/5 p-2.5">
                  <div className="text-[11px] font-bold text-slate-400">
                    بُعد الجسم (<bdi dir="ltr" style={{ unicodeBidi: 'isolate' }}>d₀</bdi>)
                  </div>
                  <bdi
                    dir="ltr"
                    style={{ unicodeBidi: 'isolate' }}
                    className="mt-0.5 inline-block font-en text-sm font-black tabular-nums text-emerald-300"
                  >
                    {d0.toFixed(1)} cm
                  </bdi>
                </div>
                <div className="min-w-0 rounded-xl border border-white/10 bg-white/5 p-2.5">
                  <div className="text-[11px] font-bold text-slate-400">
                    بُعد الصورة (<bdi dir="ltr" style={{ unicodeBidi: 'isolate' }}>dᵢ</bdi>)
                  </div>
                  <bdi
                    dir="ltr"
                    style={{ unicodeBidi: 'isolate' }}
                    className="mt-0.5 inline-block font-en text-sm font-black tabular-nums text-amber-300"
                  >
                    {isAtFocus ? '∞' : `${di.toFixed(1)} cm`}
                  </bdi>
                </div>
                <div className="min-w-0 rounded-xl border border-white/10 bg-white/5 p-2.5">
                  <div className="text-[11px] font-bold text-slate-400">
                    التكبير (<bdi dir="ltr" style={{ unicodeBidi: 'isolate' }}>M</bdi>)
                  </div>
                  <bdi
                    dir="ltr"
                    style={{ unicodeBidi: 'isolate' }}
                    className="mt-0.5 inline-block font-en text-sm font-black tabular-nums text-sky-300"
                  >
                    {isAtFocus ? '∞' : `${mag > 0 ? '+' : ''}${mag.toFixed(2)}×`}
                  </bdi>
                </div>
              </div>
            </div>

            <div className="min-w-0 space-y-4 md:col-span-5">
              <div className="space-y-1 rounded-2xl border border-emerald-500/20 bg-emerald-500/10 p-3 text-center">
                <div className="text-xs font-bold text-emerald-300">
                  معادلة العدسة الرقيقة (فيزياء التحصيلي)
                </div>
                <bdi
                  dir="ltr"
                  style={{ unicodeBidi: 'isolate' }}
                  className="inline-block font-mono text-sm font-black text-white"
                >
                  1/f = 1/d₀ + 1/dᵢ
                </bdi>
              </div>

              <div className="space-y-3.5 text-xs font-bold text-slate-200">
                <label className="block space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span>
                      حرّك الجسم نحو العدسة (
                      <bdi dir="ltr" style={{ unicodeBidi: 'isolate' }}>
                        d₀
                      </bdi>
                      )
                    </span>
                    <bdi
                      dir="ltr"
                      style={{ unicodeBidi: 'isolate' }}
                      className="font-en font-black tabular-nums text-emerald-300"
                    >
                      {d0.toFixed(1)} cm
                    </bdi>
                  </div>
                  <input
                    type="range"
                    min={4}
                    max={24}
                    step={0.5}
                    value={d0}
                    onChange={(e) => setD0(Number(e.target.value))}
                    className="h-2 w-full touch-pan-x cursor-pointer accent-emerald-400"
                  />
                </label>

                <label className="block space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span>
                      البُعد البؤري للعدسة (
                      <bdi dir="ltr" style={{ unicodeBidi: 'isolate' }}>
                        f
                      </bdi>
                      )
                    </span>
                    <bdi
                      dir="ltr"
                      style={{ unicodeBidi: 'isolate' }}
                      className="font-en font-black tabular-nums text-sky-300"
                    >
                      {focal.toFixed(1)} cm
                    </bdi>
                  </div>
                  <input
                    type="range"
                    min={5}
                    max={11}
                    step={0.5}
                    value={focal}
                    onChange={(e) => setFocal(Number(e.target.value))}
                    className="h-2 w-full touch-pan-x cursor-pointer accent-sky-400"
                  />
                </label>
              </div>

              <div className="grid grid-cols-3 gap-1.5 text-[11px] font-extrabold">
                <button
                  type="button"
                  onClick={() => {
                    setD0(19);
                    setFocal(7.5);
                  }}
                  className="min-h-[38px] rounded-xl border border-white/15 bg-white/5 text-slate-200 hover:bg-white/10"
                >
                  أبعد من{' '}
                  <bdi dir="ltr" style={{ unicodeBidi: 'isolate' }}>
                    2F
                  </bdi>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setD0(15);
                    setFocal(7.5);
                  }}
                  className="min-h-[38px] rounded-xl border border-white/15 bg-white/5 text-slate-200 hover:bg-white/10"
                >
                  عند{' '}
                  <bdi dir="ltr" style={{ unicodeBidi: 'isolate' }}>
                    2F
                  </bdi>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setD0(5);
                    setFocal(7.5);
                  }}
                  className="min-h-[38px] rounded-xl border border-amber-400/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25"
                >
                  عدسة مكبّرة!
                </button>
              </div>

              <div className="rounded-2xl border border-white/10 bg-white/5 p-3 text-xs font-bold leading-relaxed text-slate-200">
                {opticsInsight}
              </div>
            </div>
          </div>
        ) : null}

        {/* LAB 2: GLOWING ELECTRIC CIRCUIT */}
        {mode === 'circuit' ? (
          <div className="grid grid-cols-1 items-center gap-5 rounded-3xl border border-emerald-500/25 bg-[#040B0E] p-4 shadow-2xl sm:p-6 md:grid-cols-12">
            <div className="min-w-0 space-y-3 md:col-span-7">
              <div className="overflow-hidden rounded-2xl border border-emerald-500/20 bg-[#02070A] p-3">
                <svg viewBox="0 0 360 215" className="block h-auto w-full">
                  <defs>
                    <radialGradient id="safwaBulbHalo" cx="50%" cy="50%" r="50%">
                      <stop offset="0%" stopColor="#FDE047" stopOpacity="0.95" />
                      <stop offset="55%" stopColor="#F59E0B" stopOpacity="0.35" />
                      <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
                    </radialGradient>
                  </defs>
                  <rect
                    x="46"
                    y="44"
                    width="268"
                    height="126"
                    rx="22"
                    fill="none"
                    stroke="#1E293B"
                    strokeWidth="6"
                  />
                  <rect
                    className="safwa-electrons"
                    style={{ ['--flow-speed' as string]: `${flowSpeedSec.toFixed(2)}s` }}
                    x="46"
                    y="44"
                    width="268"
                    height="126"
                    rx="22"
                    fill="none"
                    stroke="#34D399"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />
                  <rect
                    x="294"
                    y="80"
                    width="40"
                    height="54"
                    rx="8"
                    fill="#0F172A"
                    stroke="#10B981"
                    strokeWidth="2"
                  />
                  <text
                    x="314"
                    y="104"
                    textAnchor="middle"
                    fill="#34D399"
                    fontSize="11"
                    fontWeight="800"
                  >
                    {voltage}V
                  </text>
                  <text
                    x="314"
                    y="121"
                    textAnchor="middle"
                    fill="#94A3B8"
                    fontSize="10"
                    fontWeight="700"
                  >
                    بطارية
                  </text>
                  <rect
                    x="135"
                    y="154"
                    width="90"
                    height="32"
                    rx="8"
                    fill="#0F172A"
                    stroke="#38BDF8"
                    strokeWidth="2"
                  />
                  <text
                    x="180"
                    y="174"
                    textAnchor="middle"
                    fill="#38BDF8"
                    fontSize="12"
                    fontWeight="800"
                  >
                    R = {resistance} Ω
                  </text>
                  <circle
                    cx="46"
                    cy="107"
                    r="24"
                    fill="#0F172A"
                    stroke="#FBBF24"
                    strokeWidth="2"
                  />
                  <text
                    x="46"
                    y="104"
                    textAnchor="middle"
                    fill="#FDE047"
                    fontSize="11"
                    fontWeight="800"
                  >
                    {currentA.toFixed(1)}A
                  </text>
                  <text
                    x="46"
                    y="118"
                    textAnchor="middle"
                    fill="#94A3B8"
                    fontSize="9"
                    fontWeight="700"
                  >
                    أميتر
                  </text>
                  <circle
                    cx="180"
                    cy="44"
                    r={bulbHaloR}
                    fill="url(#safwaBulbHalo)"
                    opacity={0.15 + glowNorm * 0.85}
                  />
                  <circle
                    cx="180"
                    cy="44"
                    r="21"
                    fill="#FDE047"
                    stroke="#FEF08A"
                    strokeWidth="2.5"
                    opacity={0.32 + glowNorm * 0.68}
                  />
                  <path
                    d="M173 48 Q180 34 187 48"
                    fill="none"
                    stroke="#FFFFFF"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                  <rect x="172" y="62" width="16" height="8" rx="3" fill="#64748B" />
                </svg>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="min-w-0 rounded-xl border border-white/10 bg-white/5 p-2.5">
                  <div className="text-[11px] font-bold text-slate-400">التيار (I)</div>
                  <bdi
                    dir="ltr"
                    style={{ unicodeBidi: 'isolate' }}
                    className="inline-block font-en text-sm font-black tabular-nums text-emerald-300"
                  >
                    {currentA.toFixed(2)} A
                  </bdi>
                </div>
                <div className="min-w-0 rounded-xl border border-white/10 bg-white/5 p-2.5">
                  <div className="text-[11px] font-bold text-slate-400">القدرة (P)</div>
                  <bdi
                    dir="ltr"
                    style={{ unicodeBidi: 'isolate' }}
                    className="inline-block font-en text-sm font-black tabular-nums text-amber-300"
                  >
                    {powerW.toFixed(1)} W
                  </bdi>
                </div>
                <div className="min-w-0 rounded-xl border border-white/10 bg-white/5 p-2.5">
                  <div className="text-[11px] font-bold text-slate-400">الإضاءة</div>
                  <div className="truncate text-xs font-black text-white">{circuitStatus}</div>
                </div>
              </div>
            </div>

            <div className="min-w-0 space-y-4 md:col-span-5">
              <div className="space-y-1 rounded-2xl border border-emerald-500/20 bg-emerald-500/10 p-3 text-center">
                <div className="text-xs font-bold text-emerald-300">
                  قانون أوم والقدرة الكهربائية (فيزياء التحصيلي)
                </div>
                <bdi
                  dir="ltr"
                  style={{ unicodeBidi: 'isolate' }}
                  className="inline-block font-mono text-sm font-black text-white"
                >
                  I = V / R • P = V · I
                </bdi>
              </div>

              <div className="space-y-3.5 text-xs font-bold text-slate-200">
                <label className="block space-y-1.5">
                  <div className="flex justify-between gap-2">
                    <span>فرق الجهد الكهربائي (V)</span>
                    <bdi
                      dir="ltr"
                      style={{ unicodeBidi: 'isolate' }}
                      className="font-en font-black tabular-nums text-emerald-300"
                    >
                      {voltage} V
                    </bdi>
                  </div>
                  <input
                    type="range"
                    min={2}
                    max={24}
                    step={2}
                    value={voltage}
                    onChange={(e) => setVoltage(Number(e.target.value))}
                    className="h-2 w-full touch-pan-x cursor-pointer accent-emerald-400"
                  />
                </label>

                <label className="block space-y-1.5">
                  <div className="flex justify-between gap-2">
                    <span>المقاومة الكهربائية (R)</span>
                    <bdi
                      dir="ltr"
                      style={{ unicodeBidi: 'isolate' }}
                      className="font-en font-black tabular-nums text-sky-300"
                    >
                      {resistance} Ω
                    </bdi>
                  </div>
                  <input
                    type="range"
                    min={2}
                    max={20}
                    step={2}
                    value={resistance}
                    onChange={(e) => setResistance(Number(e.target.value))}
                    className="h-2 w-full touch-pan-x cursor-pointer accent-sky-400"
                  />
                </label>
              </div>

              <div className="rounded-2xl border border-white/10 bg-white/5 p-3 text-xs font-bold leading-relaxed text-slate-200">
                {circuitInsight}
              </div>
            </div>
          </div>
        ) : null}

        {/* LAB 3: CHEMISTRY pH COLOR-SHIFTING BEAKER */}
        {mode === 'chemistry' ? (
          <div className="grid grid-cols-1 items-center gap-5 rounded-3xl border border-teal-500/25 bg-[#040B0E] p-4 shadow-2xl sm:p-6 md:grid-cols-12">
            <div className="flex min-w-0 flex-col items-center justify-center rounded-2xl border border-white/10 bg-[#02070A] p-5 md:col-span-6">
              <svg viewBox="0 0 220 190" className="block h-auto w-44">
                <rect
                  x="56"
                  y={liquidY}
                  width="108"
                  height={liquidHeight}
                  rx="10"
                  fill={phInfo.color}
                  opacity="0.9"
                  style={{ transition: 'fill 0.25s ease, y 0.25s ease, height 0.25s ease' }}
                />
                <circle cx="88" cy="138" r="4" fill="#FFFFFF" opacity="0.45" />
                <circle cx="122" cy="116" r="6" fill="#FFFFFF" opacity="0.35" />
                <circle cx="104" cy="96" r="3" fill="#FFFFFF" opacity="0.5" />
                <path
                  d="M46 28 L54 38 L54 162 Q54 172 66 172 L154 172 Q166 172 166 162 L166 38 L174 28"
                  fill="none"
                  stroke="#94A3B8"
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <div className="mt-2 rounded-full border border-emerald-400/30 bg-emerald-500/20 px-3.5 py-1 text-center text-xs font-extrabold text-emerald-200">
                {phInfo.label}
              </div>
            </div>

            <div className="min-w-0 space-y-4 md:col-span-6">
              <div className="space-y-1 rounded-2xl border border-teal-500/20 bg-teal-500/10 p-3 text-center">
                <div className="text-xs font-bold text-teal-300">
                  قانون الرقم الهيدروجيني (كيمياء التحصيلي)
                </div>
                <bdi
                  dir="ltr"
                  style={{ unicodeBidi: 'isolate' }}
                  className="inline-block font-mono text-sm font-black text-white"
                >
                  pH = -log [H⁺] • pH + pOH = 14
                </bdi>
              </div>

              <div className="space-y-2 text-xs font-bold text-slate-200">
                <div className="flex justify-between gap-2">
                  <span>
                    حرّك قيمة{' '}
                    <bdi dir="ltr" style={{ unicodeBidi: 'isolate' }}>
                      pH
                    </bdi>
                  </span>
                  <bdi
                    dir="ltr"
                    style={{ unicodeBidi: 'isolate' }}
                    className="font-en font-black tabular-nums text-emerald-300"
                  >
                    pH = {ph}
                  </bdi>
                </div>
                <input
                  type="range"
                  min={1}
                  max={13}
                  step={1}
                  value={ph}
                  onChange={(e) => setPh(Number(e.target.value))}
                  className="h-2 w-full touch-pan-x cursor-pointer accent-teal-400"
                />
                <div className="flex justify-between text-[11px] text-slate-400">
                  <span>حمض (1)</span>
                  <span>متعادل (7)</span>
                  <span>قاعدة (13)</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-center">
                <div className="rounded-xl border border-white/10 bg-white/5 p-2.5">
                  <div className="text-[11px] text-slate-400">
                    تركيز{' '}
                    <bdi dir="ltr" style={{ unicodeBidi: 'isolate' }}>
                      [H⁺]
                    </bdi>
                  </div>
                  <bdi
                    dir="ltr"
                    style={{ unicodeBidi: 'isolate' }}
                    className="inline-block font-en text-sm font-black tabular-nums text-white"
                  >
                    10{toSuperscript(-ph)} M
                  </bdi>
                </div>
                <div className="rounded-xl border border-white/10 bg-white/5 p-2.5">
                  <div className="text-[11px] text-slate-400">
                    قيمة{' '}
                    <bdi dir="ltr" style={{ unicodeBidi: 'isolate' }}>
                      pOH
                    </bdi>
                  </div>
                  <bdi
                    dir="ltr"
                    style={{ unicodeBidi: 'isolate' }}
                    className="inline-block font-en text-sm font-black tabular-nums text-teal-300"
                  >
                    {14 - ph}
                  </bdi>
                </div>
              </div>

              <div className="rounded-2xl border border-white/10 bg-white/5 p-3 text-xs font-bold leading-relaxed text-slate-200">
                {phInfo.msg}
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
};
