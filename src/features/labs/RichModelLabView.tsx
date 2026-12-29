import { useMemo, useState } from 'react';
import type { RichModelLabSpec } from './richModelLabs.data';
import { shuffleOptionsDeterministic } from '../quiz-engine/labs/tahsiliPhysicsLabs';

interface RichModelLabViewProps {
  lab: RichModelLabSpec;
  onBack: () => void;
}

export function RichModelLabView({ lab, onBack }: RichModelLabViewProps) {
  const [selectedPred, setSelectedPred] = useState<number | null>(null);
  const [predUnlocked, setPredUnlocked] = useState(false);
  const [paramA, setParamA] = useState(45);
  const [paramB, setParamB] = useState(50);
  const [tappedEvidence, setTappedEvidence] = useState<number | null>(null);
  const [revealedPoints, setRevealedPoints] = useState(1);
  const [showTransfer, setShowTransfer] = useState(false);

  const shuffledPred = useMemo(
    () => shuffleOptionsDeterministic<string>(lab.predictionOptions, lab.correctIndex, `${lab.id}:rich-pred`),
    [lab]
  );

  function handlePredict(idx: number) {
    setSelectedPred(idx);
    setPredUnlocked(true);
    setRevealedPoints(Math.min(lab.summaryPoints.length, 2));
  }

  function handleInteract() {
    setRevealedPoints(lab.summaryPoints.length);
  }

  const renderScene = () => {
    switch (lab.sceneKind) {
      case 'projectile': {
        const rad = (paramA * Math.PI) / 180;
        const range = Math.round(((paramB * paramB) * Math.sin(2 * rad)) / 25);
        const apexY = Math.max(18, 140 - Math.round((paramB * Math.sin(rad)) * 1.4));
        const endX = Math.min(340, 40 + range * 1.8);
        return (
          <svg viewBox="0 0 360 190" className="h-full w-full rounded-xl bg-gradient-to-b from-slate-900 via-indigo-950 to-amber-900/80">
            <rect x="0" y="150" width="360" height="40" fill="#1e293b" />
            <rect x="20" y="138" width="28" height="14" rx="4" fill="#94a3b8" />
            <circle cx="315" cy="146" r="10" fill="#ef4444" stroke="#fff" strokeWidth="2" />
            <path d={`M 42 138 Q ${(42 + endX) / 2} ${apexY} ${endX} 146`} fill="none" stroke="#fbbf24" strokeWidth="3" strokeDasharray="6 5" />
            <circle cx={endX} cy="146" r="5" fill="#fbbf24" />
            <text x="180" y="24" textAnchor="middle" fill="#fef08a" fontSize="12" fontWeight="700">
              θ={paramA}° · v={paramB} m/s · R={range} m
            </text>
          </svg>
        );
      }
      case 'circuits': {
        const r = Math.max(2, Math.round(paramB / 10));
        const current = Number((paramA / r).toFixed(2));
        const glow = Math.min(1, current / 10);
        return (
          <svg viewBox="0 0 360 190" className="h-full w-full rounded-xl bg-slate-950">
            <rect x="60" y="40" width="240" height="110" rx="16" fill="none" stroke="#38bdf8" strokeWidth="4" />
            <rect x="44" y="74" width="32" height="42" rx="4" fill="#0f172a" stroke="#facc15" strokeWidth="2" />
            <circle cx="180" cy="40" r={12 + glow * 16} fill="#fde047" opacity={0.2 + glow * 0.8} />
            <circle cx="180" cy="40" r="12" fill="#fef08a" stroke="#ca8a04" strokeWidth="2" />
            <rect x="145" y="138" width="70" height="24" rx="4" fill="#1e293b" stroke="#fb7185" strokeWidth="2" />
            <text x="180" y="154" textAnchor="middle" fill="#fecdd3" fontSize="11" fontWeight="700">R={r} Ω</text>
            <text x="180" y="100" textAnchor="middle" fill="#7dd3fc" fontSize="13" fontWeight="700">I = {current} A</text>
          </svg>
        );
      }
      case 'ph': {
        const ph = Math.min(14, Math.max(0, Math.round((paramA / 90) * 14)));
        const hue = Math.round((ph / 14) * 270);
        const hDots = Math.max(1, 15 - ph);
        return (
          <svg viewBox="0 0 360 190" className="h-full w-full rounded-xl bg-slate-50">
            <rect x="120" y="34" width="120" height="128" rx="14" fill="#e2e8f0" stroke="#475569" strokeWidth="3" />
            <rect x="126" y="76" width="108" height="80" rx="8" fill={`hsl(${hue} 80% 55%)`} />
            {Array.from({ length: hDots }).map((_, i) => (
              <circle key={i} cx={140 + (i % 5) * 20} cy={92 + Math.floor(i / 5) * 22} r="4" fill="#fff" opacity="0.85" />
            ))}
            <text x="180" y="24" textAnchor="middle" fill="#0f172a" fontSize="13" fontWeight="800">pH = {ph} · H⁺×{hDots}</text>
          </svg>
        );
      }
      case 'isotopes': {
        const neutrons = 6 + Math.round((paramA / 90) * 4);
        return (
          <svg viewBox="0 0 360 190" className="h-full w-full rounded-xl bg-slate-900">
            <circle cx="180" cy="95" r="56" fill="none" stroke="#38bdf8" strokeDasharray="4 4" strokeWidth="2" />
            {Array.from({ length: 6 }).map((_, i) => (
              <circle key={`p-${i}`} cx={162 + (i % 3) * 18} cy={80 + Math.floor(i / 3) * 20} r="7" fill="#ef4444" />
            ))}
            {Array.from({ length: neutrons }).map((_, i) => (
              <circle key={`n-${i}`} cx={150 + (i % 5) * 15} cy={112 + Math.floor(i / 5) * 14} r="6" fill="#94a3b8" />
            ))}
            <text x="180" y="24" textAnchor="middle" fill="#f8fafc" fontSize="13" fontWeight="800">Carbon-{6 + neutrons} (Z=6 ثابت)</text>
          </svg>
        );
      }
      case 'punnett':
        return (
          <div className="grid h-full w-full grid-cols-2 gap-2 rounded-xl bg-emerald-50 p-4 text-center font-mono text-sm font-extrabold">
            <div className="flex items-center justify-center rounded-lg bg-emerald-200 text-emerald-950">AA (25%)</div>
            <div className="flex items-center justify-center rounded-lg bg-emerald-200 text-emerald-950">Aa (25%)</div>
            <div className="flex items-center justify-center rounded-lg bg-emerald-200 text-emerald-950">Aa (25%)</div>
            <div className="flex items-center justify-center rounded-lg bg-amber-200 text-amber-950">aa (25%)</div>
          </div>
        );
      case 'photosynthesis': {
        const bubbles = Math.max(2, Math.round((paramA / 90) * 10));
        return (
          <svg viewBox="0 0 360 190" className="h-full w-full rounded-xl bg-sky-100">
            <circle cx="52" cy="40" r="22" fill="#facc15" />
            <ellipse cx="180" cy="120" rx="85" ry="38" fill="#16a34a" />
            {Array.from({ length: bubbles }).map((_, i) => (
              <circle key={i} cx={130 + i * 12} cy={78 - (i % 3) * 14} r="5" fill="#fff" stroke="#0284c7" strokeWidth="1.5" />
            ))}
            <text x="180" y="26" textAnchor="middle" fill="#0c4a6e" fontSize="12" fontWeight="800">O₂ bubbles: {bubbles}</text>
          </svg>
        );
      }
      case 'derivative': {
        const x = 60 + (paramA / 90) * 240;
        const slope = Number((((180 - x) / 60)).toFixed(2));
        return (
          <svg viewBox="0 0 360 190" className="h-full w-full rounded-xl bg-slate-900">
            <path d="M 30 155 Q 180 20 330 155" fill="none" stroke="#34d399" strokeWidth="4" />
            <line x1={x - 45} y1={95 + slope * 18} x2={x + 45} y2={95 - slope * 18} stroke="#fbbf24" strokeWidth="3" />
            <circle cx={x} cy="95" r="7" fill="#fbbf24" />
            <text x="180" y="26" textAnchor="middle" fill="#fef08a" fontSize="13" fontWeight="800">f′(x) = {slope}</text>
          </svg>
        );
      }
      case 'circle-tangents':
        return (
          <svg viewBox="0 0 360 190" className="h-full w-full rounded-xl bg-white">
            <circle cx="130" cy="95" r="52" fill="#e0f2fe" stroke="#0284c7" strokeWidth="3" />
            <circle cx="290" cy="95" r="5" fill="#e11d48" />
            <line x1="130" y1="43" x2="290" y2="95" stroke="#0f172a" strokeWidth="2.5" />
            <line x1="130" y1="147" x2="290" y2="95" stroke="#0f172a" strokeWidth="2.5" />
            <line x1="130" y1="95" x2="130" y2="43" stroke="#0284c7" strokeWidth="2" strokeDasharray="4 3" />
            <rect x="130" y="43" width="10" height="10" fill="none" stroke="#e11d48" strokeWidth="2" />
            <text x="180" y="24" textAnchor="middle" fill="#0f172a" fontSize="12" fontWeight="800">∠ = 90° دائماً عند التماس</text>
          </svg>
        );
      case 'percentages': {
        const pct = Math.max(5, Math.min(50, Math.round(paramA / 2)));
        const afterRise = Math.round(200 * (1 + pct / 100));
        const afterFall = Number((afterRise * (1 - pct / 100)).toFixed(1));
        return (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 rounded-xl bg-amber-50 p-4 font-bold text-slate-900">
            <div className="flex items-center gap-3 text-sm" dir="ltr">
              <span className="rounded-lg bg-white px-3 py-1.5 shadow-xs">200</span>
              <span>+{pct}% →</span>
              <span className="rounded-lg bg-emerald-100 px-3 py-1.5">{afterRise}</span>
              <span>−{pct}% →</span>
              <span className="rounded-lg bg-rose-100 px-3 py-1.5 text-rose-800">{afterFall}</span>
            </div>
          </div>
        );
      }
      case 'speed-time': {
        const meetX = 60 + (paramA / 90) * 240;
        return (
          <svg viewBox="0 0 360 190" className="h-full w-full rounded-xl bg-slate-800">
            <rect x="20" y="70" width="320" height="50" rx="8" fill="#334155" />
            <rect x="36" y="84" width="30" height="16" rx="4" fill="#38bdf8" />
            <rect x="294" y="84" width="30" height="16" rx="4" fill="#fb7185" />
            <line x1={meetX} y1="45" x2={meetX} y2="128" stroke="#facc15" strokeWidth="3" strokeDasharray="4 3" />
            <text x={meetX} y="38" textAnchor="middle" fill="#fde047" fontSize="11" fontWeight="800">نقطة الالتقاء</text>
          </svg>
        );
      }
      case 'analogy':
        return (
          <div className="flex h-full w-full items-center justify-center gap-3 rounded-xl bg-indigo-50 p-4 text-sm font-extrabold text-indigo-950">
            <span className="rounded-xl bg-white px-4 py-2 shadow-xs">قلم</span>
            <span className="rounded-full bg-indigo-200 px-3 py-1 text-xs">أداة → وظيفة</span>
            <span className="rounded-xl bg-white px-4 py-2 shadow-xs">كتابة</span>
          </div>
        );
      case 'sentence-completion':
        return (
          <div className="flex h-full w-full flex-wrap items-center justify-center gap-2 rounded-xl bg-emerald-50 p-4 text-xs font-extrabold">
            <span className="rounded-lg bg-white px-3 py-2 shadow-xs">بذل جهداً كبيراً</span>
            <span className="rounded-lg bg-amber-200 px-3 py-2">لكنه (عكس الإشارة)</span>
            <span className="rounded-lg border-2 border-dashed border-emerald-500 px-3 py-2 text-emerald-800">لم ينجح</span>
          </div>
        );
      case 'step-reading': {
        const sentences = [
          'The cafe raised coffee prices by 15% in May.',
          'Some regular customers visited less frequently during June.',
          'The owner kept the same opening hours every day.',
        ];
        return (
          <div dir="ltr" className="flex h-full w-full flex-col justify-center gap-2 rounded-xl bg-sky-50 p-4 text-left text-xs font-semibold">
            {sentences.map((s, i) => (
              <button
                key={i}
                type="button"
                onClick={() => {
                  setTappedEvidence(i);
                  handleInteract();
                }}
                className={`rounded-lg border px-3 py-2 text-left transition ${
                  tappedEvidence === i
                    ? 'border-emerald-600 bg-emerald-100 text-emerald-950'
                    : 'border-slate-200 bg-white text-slate-800'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        );
      }
      case 'step-conditionals':
        return (
          <div dir="ltr" className="flex h-full w-full items-center justify-around rounded-xl bg-violet-50 p-4 text-center text-xs font-extrabold text-violet-950">
            <div className="rounded-xl bg-white px-3 py-2 shadow-xs">Past<br />If + had V3</div>
            <span>→</span>
            <div className="rounded-xl bg-violet-200 px-3 py-2 shadow-xs">Present<br />If + V1</div>
            <span>→</span>
            <div className="rounded-xl bg-white px-3 py-2 shadow-xs">Future<br />will + V1</div>
          </div>
        );
    }
  };

  const getSliderLabels = (): [string, string, string, string] => {
    switch (lab.sceneKind) {
      case 'projectile':
        return [`زاوية الإطلاق (${paramA}°)`, '°', `سرعة الإطلاق (${paramB} m/s)`, 'm/s'];
      case 'circuits':
        return [`الجهد الكهربائي (${paramA} V)`, 'V', `المقاومة (${Math.max(2, Math.round(paramB / 10))} Ω)`, 'Ω'];
      case 'ph':
        return [`الرقم الهيدروجيني (${Math.min(14, Math.max(0, Math.round((paramA / 90) * 14)))} pH)`, 'pH', `درجة الحرارة (${Math.round(paramB / 2)} °C)`, '°C'];
      case 'isotopes':
        return [`عدد النيوترونات (${6 + Math.round((paramA / 90) * 4)} n)`, 'n', `رقم المدار (${Math.max(1, Math.round(paramB / 25))})`, ''];
      case 'punnett':
        return [`عدد الأبناء (${paramA * 4} فرد)`, 'فرد', `نسبة الهجين (${paramB}%)`, '%'];
      case 'photosynthesis':
        return [`شدة الضوء (${paramA}%)`, '%', `تركيز CO₂ (${paramB}%)`, '%'];
      case 'derivative':
        return [`موقع الدراج (${paramA} m)`, 'm', `دقة المماس (${paramB}%)`, '%'];
      case 'circle-tangents':
        return [`بعد النقطة (${paramA} cm)`, 'cm', `نصف القطر (${Math.round(paramB / 5)} cm)`, 'cm'];
      case 'percentages':
        return [`نسبة الزيادة/الخفض (${Math.max(5, Math.min(50, Math.round(paramA / 2)))}%)`, '%', `السعر الأساسي (${paramB * 4} ريال)`, 'ريال'];
      case 'speed-time':
        return [`سرعة السيارة الأولى (${paramA + 20} km/h)`, 'km/h', `سرعة السيارة الثانية (${paramB} km/h)`, 'km/h'];
      default:
        return [`قيمة التدرّج (${paramA})`, '', `عامل المقارنة (${paramB})`, ''];
    }
  };
  const [label1, , label2] = getSliderLabels();

  return (
    <section dir="rtl" className="mx-auto flex w-full max-w-[390px] flex-col gap-[8px] px-1">
      {/* Hook bar: exact 64px */}
      <header className="flex h-[64px] items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-3 shadow-xs">
        <div className="min-w-0">
          <h2 className="truncate text-sm font-extrabold text-slate-900">{lab.titleAr}</h2>
          <p className="truncate text-[11px] font-bold text-amber-800">{lab.hookAr}</p>
        </div>
        <button
          type="button"
          onClick={onBack}
          className="shrink-0 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-slate-700"
        >
          رجوع
        </button>
      </header>

      {/* Scene: exact 420px */}
      <div className="relative flex h-[420px] flex-col rounded-2xl border border-slate-200 bg-white p-2.5 shadow-xs">
        <div className={`relative flex-1 overflow-hidden rounded-xl ${!predUnlocked ? 'opacity-40 blur-[1px]' : ''}`}>
          {renderScene()}
          {!predUnlocked ? (
            <div className="absolute inset-0 flex items-center justify-center bg-slate-900/20 p-3">
              <span className="rounded-full bg-white px-3 py-1 text-xs font-extrabold text-slate-900 shadow-sm">
                اختر توقّعك أولاً لفتح المشهد
              </span>
            </div>
          ) : null}
        </div>

        {predUnlocked && lab.usesSlider ? (
          <div className="mt-2 grid grid-cols-2 gap-2 text-[11px] font-bold text-slate-700">
            <label className="flex flex-col gap-1">
              <span>{label1}</span>
              <input
                type="range"
                min={5}
                max={90}
                value={paramA}
                onChange={(e) => {
                  setParamA(Number(e.target.value));
                  handleInteract();
                }}
              />
            </label>
            <label className="flex flex-col gap-1">
              <span>{label2}</span>
              <input
                type="range"
                min={10}
                max={100}
                value={paramB}
                onChange={(e) => {
                  setParamB(Number(e.target.value));
                  handleInteract();
                }}
              />
            </label>
          </div>
        ) : null}
      </div>

      {/* Summary board: exact 220px, 17px font / 26px line-height */}
      <div className="h-[220px] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-3 shadow-xs">
        {!predUnlocked ? (
          <div className="space-y-2">
            <div className="flex flex-col gap-1.5">
              {shuffledPred.options.map((opt, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handlePredict(idx)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-right text-[14px] font-bold text-slate-900 hover:border-emerald-400 hover:bg-emerald-50"
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-1.5 text-[17px] leading-[26px]">
            <p className="text-[13px] font-extrabold text-emerald-800">
              {selectedPred === shuffledPred.correctIndex ? 'توقّع صحيح — ' : 'تنبيه الفخ — '}
              {lab.trapAr}
            </p>
            <ul className="space-y-1 font-medium text-slate-800">
              {lab.summaryPoints.slice(0, revealedPoints).map((pt, i) => (
                <li key={i} className="rounded-lg bg-slate-50 px-2.5 py-1">
                  • {pt}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Action bar: exact 72px */}
      <div className="flex h-[72px] items-center rounded-2xl border border-slate-200 bg-white px-3 shadow-xs">
        {!showTransfer ? (
          <button
            type="button"
            disabled={!predUnlocked}
            onClick={() => setShowTransfer(true)}
            className="w-full rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-extrabold text-white disabled:opacity-40"
          >
            سؤال التحقق السريع (Transfer)
          </button>
        ) : (
          <div className="text-xs leading-snug">
            <p className="font-bold text-slate-900">{lab.transferPromptAr}</p>
            <p className="font-extrabold text-emerald-700">الإجابة: {lab.transferAnswerAr}</p>
          </div>
        )}
      </div>
    </section>
  );
}
