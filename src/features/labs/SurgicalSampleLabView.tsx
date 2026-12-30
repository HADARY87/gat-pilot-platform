import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, RotateCcw } from 'lucide-react';
import type { SurgicalSampleLab } from './surgicalSamples.data';
import { classifyPh, neutralPhAt, phRuleAr } from './labIdentity';
import { shuffleOptionsDeterministic } from '../quiz-engine/labs/tahsiliPhysicsLabs';

interface SurgicalSampleLabViewProps {
  lab: SurgicalSampleLab;
  onComplete?: (labId: string) => void;
  completed?: boolean;
  onBack: () => void;
}

type Stage = 'predict' | 'scene' | 'check' | 'rule' | 'summary' | 'transfer' | 'complete';

export function SurgicalSampleLabView({ lab, onComplete, onBack, completed = false }: SurgicalSampleLabViewProps) {
  const [attemptSeed, setAttemptSeed] = useState(1);
  const [stage, setStage] = useState<Stage>('predict');
  const [predPick, setPredPick] = useState<string | null>(null);
  const [sliderVal, setSliderVal] = useState<number>(lab.start);
  const [tempC, setTempC] = useState<number>(25);
  const [explored, setExplored] = useState(false);
  const [checkPick, setCheckPick] = useState<string | null>(null);
  const [checkCorrect, setCheckCorrect] = useState(false);
  const [transferPick, setTransferPick] = useState<string | null>(null);

  const predShuffled = useMemo(
    () =>
      shuffleOptionsDeterministic<string>(
        lab.predictionOptions,
        Math.max(0, lab.predictionOptions.indexOf(lab.predictionCorrect)),
        `${lab.id}:pred:${attemptSeed}`
      ),
    [lab, attemptSeed]
  );

  const isPh = lab.id === 'chem_ph';
  const phClass = isPh ? classifyPh(sliderVal, tempC) : null;
  const checkOptionsDyn = isPh ? ['حمضي','متعادل','قاعدي'] : lab.checkOptions;
  const checkCorrectDyn = isPh ? (phClass as string) : lab.checkCorrect;
  const checkPromptDyn = isPh ? `عند pH = ${sliderVal} وحرارة ${tempC}°C ونقطة التعادل ${neutralPhAt(tempC)}، ما تصنيف المحلول؟` : lab.checkPrompt;
  const checkShuffled = useMemo(
    () =>
      shuffleOptionsDeterministic<string>(
        checkOptionsDyn,
        Math.max(0, checkOptionsDyn.indexOf(checkCorrectDyn)),
        `${lab.id}:check:${attemptSeed}:${checkCorrectDyn}`
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lab, attemptSeed, checkCorrectDyn]
  );

  const transferShuffled = useMemo(
    () =>
      shuffleOptionsDeterministic<string>(
        lab.transferOptions,
        Math.max(0, lab.transferOptions.indexOf(lab.transferCorrect)),
        `${lab.id}:transfer:${attemptSeed}`
      ),
    [lab, attemptSeed]
  );

  const ratio = Math.max(0, Math.min(1, (sliderVal - lab.min) / Math.max(0.001, lab.max - lab.min)));

  function resetAll() {
    setAttemptSeed((s) => s + 1);
    setStage('predict');
    setPredPick(null);
    setSliderVal(lab.start);
    setExplored(false);
    setCheckPick(null);
    setCheckCorrect(false);
    setTransferPick(null);
  }

  function renderSceneSvg() {
    const label = `${lab.sliderLabel} = ${sliderVal}`;
    switch (lab.id) {
      case 'phys_projectile': {
        const rangeX = 40 + Math.round(240 * Math.sin(((sliderVal * Math.PI) / 180) * 2));
        const peakY = 120 - Math.round(90 * Math.pow(Math.sin((sliderVal * Math.PI) / 180), 2));
        return (
          <svg viewBox="0 0 320 150" className="w-full rounded-xl border border-slate-200 bg-sky-50">
            <line x1="20" y1="130" x2="300" y2="130" stroke="#334155" strokeWidth="2" />
            <path d={`M 30 130 Q ${Math.round((30 + rangeX) / 2)} ${peakY} ${rangeX} 130`} fill="none" stroke="#059669" strokeWidth="3" strokeDasharray="6 4" />
            <circle cx={rangeX} cy="130" r="6" fill="#d97706" />
            <text x="160" y="22" textAnchor="middle" fontSize="12" fontWeight="700" fill="#0f172a">{label}°</text>
          </svg>
        );
      }
      case 'phys_circuits': {
        const current = Number((12 / Math.max(1, sliderVal)).toFixed(2));
        const glow = Math.min(1, 0.2 + current * 0.14);
        return (
          <svg viewBox="0 0 320 150" className="w-full rounded-xl border border-slate-200 bg-amber-50/40">
            <rect x="40" y="35" width="240" height="80" rx="10" fill="none" stroke="#334155" strokeWidth="3" />
            <circle cx="160" cy="35" r={10 + glow * 14} fill={`rgba(250,204,21,${glow})`} stroke="#b45309" strokeWidth="2" />
            <rect x="125" y="103" width="70" height="24" rx="4" fill="#cbd5e1" stroke="#334155" />
            <text x="160" y="119" textAnchor="middle" fontSize="11" fontWeight="700" fill="#0f172a">R={sliderVal}Ω</text>
            <text x="160" y="80" textAnchor="middle" fontSize="12" fontWeight="800" fill="#065f46">I = 12/{sliderVal} = {current} A</text>
          </svg>
        );
      }
      case 'chem_ph': {
        const neutralPh = neutralPhAt(tempC);
        const cls = classifyPh(sliderVal, tempC);
        const fill = cls === 'حمضي' ? '#f59e0b' : cls === 'قاعدي' ? '#2563eb' : '#10b981';
        return (
          <div className="space-y-2">
            <svg viewBox="0 0 320 140" className="w-full rounded-xl border border-slate-200 bg-white">
              <rect x="110" y="25" width="100" height="85" rx="8" fill={fill} fillOpacity="0.85" stroke="#334155" strokeWidth="2" />
              <rect x="20" y="118" width="280" height="10" rx="5" fill="#e2e8f0" />
              <line x1={20 + (neutralPh / 14) * 280} y1="112" x2={20 + (neutralPh / 14) * 280} y2="134" stroke="#059669" strokeWidth="2" />
              <circle cx={20 + (sliderVal / 14) * 280} cy="123" r="7" fill="#0f172a" />
              <text x="160" y="66" textAnchor="middle" fontSize="16" fontWeight="900" fill="#ffffff">pH = {sliderVal}</text>
              <text x="160" y="88" textAnchor="middle" fontSize="13" fontWeight="900" fill="#ffffff" data-testid="ph-classification">{cls}</text>
            </svg>
            <label className="block space-y-1 text-xs font-bold text-slate-800">
              <span className="flex items-center justify-between">
                <span>درجة الحرارة</span>
                <bdi dir="ltr" className="font-mono text-emerald-800">{tempC}°C — التعادل {neutralPh}</bdi>
              </span>
              <input
                type="range"
                data-testid="ph-temp-slider" dir="ltr"
                min={0}
                max={100}
                step={5}
                value={tempC}
                onChange={(e) => {
                  setTempC(Number(e.target.value));
                  setExplored(true);
                }}
                className="h-6 w-full cursor-pointer accent-emerald-600"
              />
            </label>
          </div>
        );
      }
      case 'bio_punnett': {
        const aaCount = Math.floor(sliderVal / 4);
        const aaDomCount = Math.floor(sliderVal / 4);
        const hetTotal = sliderVal - aaCount - aaDomCount;
        const het1 = Math.ceil(hetTotal / 2);
        const het2 = hetTotal - het1;
        const cells = [
          { g: 'AA', c: aaDomCount },
          { g: 'Aa', c: het1 },
          { g: 'Aa', c: het2 },
          { g: 'aa', c: aaCount },
        ];
        const aaPct = Math.round((aaCount / Math.max(1, sliderVal)) * 100);
        return (
          <svg viewBox="0 0 320 150" className="w-full rounded-xl border border-slate-200 bg-emerald-50/40">
            {cells.map((cell, i) => {
              const col = i % 2;
              const row = Math.floor(i / 2);
              return (
                <g key={i}>
                  <rect x={95 + col * 65} y={20 + row * 52} width="60" height="48" rx="6" fill={cell.g === 'aa' ? '#fde68a' : '#ffffff'} stroke="#059669" strokeWidth="2" />
                  <text x={125 + col * 65} y={44 + row * 52} textAnchor="middle" fontSize="14" fontWeight="800" fill="#0f172a">{cell.g}</text>
                  <text x={125 + col * 65} y={60 + row * 52} textAnchor="middle" fontSize="10" fontWeight="700" fill="#065f46">{cell.c}</text>
                </g>
              );
            })}
            <text x="160" y="138" textAnchor="middle" fontSize="11" fontWeight="700" fill="#065f46">العدد الكلي: {sliderVal} — المتنحي aa = {aaCount} ({aaPct}%)</text>
          </svg>
        );
      }
      default:
        return (
          <svg viewBox="0 0 320 130" className="w-full rounded-xl border border-slate-200 bg-slate-50">
            <rect x="24" y="54" width="272" height="22" rx="11" fill="#e2e8f0" />
            <rect x="24" y="54" width={Math.max(24, Math.round(272 * ratio))} height="22" rx="11" fill="#059669" />
            <text x="160" y="34" textAnchor="middle" fontSize="12" fontWeight="800" fill="#0f172a">{lab.scene}</text>
            <text x="160" y="102" textAnchor="middle" fontSize="12" fontWeight="700" fill="#065f46">{label} — {lab.sliderEffect}</text>
          </svg>
        );
    }
  }

  const showScene = stage !== 'predict';
  const showCheck = stage === 'check' || stage === 'rule' || stage === 'summary' || stage === 'transfer' || stage === 'complete';
  const showRuleTrap = stage === 'rule' || stage === 'summary' || stage === 'transfer' || stage === 'complete';
  const showSummary = stage === 'summary' || stage === 'transfer' || stage === 'complete';
  const showTransfer = checkCorrect && (stage === 'transfer' || stage === 'complete');

  return (
    <section dir="rtl" className="mx-auto max-w-2xl space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-700 hover:bg-slate-100"
        >
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
          <span>رجوع</span>
        </button>
        <span className="flex items-center gap-1.5"><span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-extrabold text-emerald-800">{lab.section}</span>{completed || stage === 'complete' ? <span data-testid="surgical-detail-badge-done" className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-extrabold text-emerald-900"><CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />مكتمل</span> : null}</span>
        <button
          type="button"
          onClick={resetAll}
          className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>إعادة</span>
        </button>
      </div>

      <h1 data-testid="surgical-lab-title" className="text-base font-black text-slate-900 sm:text-lg">
        {lab.scene}
      </h1>
      <Link
        to={`/dashboard?lab=${encodeURIComponent(lab.id)}&stage=foundation`}
        state={{ fromInApp: true, returnTo: `/labs/${encodeURIComponent(lab.id)}`, returnLabel: 'العودة إلى المختبر' }}
        data-testid="surgical-capsule-link"
        className="inline-flex items-center gap-1 text-xs font-bold text-emerald-800 underline hover:text-emerald-950"
      >
        الانتقال إلى كبسولة المهارة
      </Link>

      {/* Stage 1: Prediction ONLY visible initially */}
      <div data-testid="surgical-stage-prediction" className="space-y-2 rounded-2xl border border-amber-200 bg-amber-50/70 p-3.5">
        <div className="text-xs font-extrabold text-amber-900">1. التوقع</div>
        <p className="text-sm font-black text-slate-900">{lab.predictionPrompt}</p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {predShuffled.options.map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => {
                setPredPick(opt);
                setStage('scene');
              }}
              className={`min-h-[42px] rounded-xl border px-3 text-xs font-bold transition ${
                predPick === opt
                  ? 'border-emerald-600 bg-emerald-100 text-emerald-950'
                  : 'border-amber-300 bg-white text-slate-900 hover:border-amber-500'
              }`}
            >
              {opt}
            </button>
          ))}
        </div>
      </div>

      {/* Stage 2: Scene + Slider (hidden until prediction answered) */}
      {showScene ? (
        <div data-testid="surgical-stage-scene" className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/50 p-3.5">
          <div className="text-xs font-extrabold text-slate-800">2. المشهد التفاعلي</div>
          {renderSceneSvg()}
          <label className="block space-y-1.5">
            <span className="flex items-center justify-between text-xs font-bold text-slate-800">
              <span>{lab.sliderLabel}</span>
              <bdi dir="ltr" className="rounded bg-white px-2 py-0.5 font-mono text-emerald-800">{sliderVal}</bdi>
            </span>
            <input
              type="range"
              min={lab.min}
              max={lab.max}
              step={lab.step}
              value={sliderVal}
              onChange={(e) => {
                setSliderVal(Number(e.target.value));
                setExplored(true);
              }}
              dir="ltr" className="h-7 w-full cursor-pointer accent-emerald-600"
            />
          </label>
          <p className="text-xs font-semibold text-slate-600">{lab.sliderEffect}</p>
          {explored && stage === 'scene' ? (
            <button
              type="button"
              onClick={() => setStage('check')}
              className="min-h-[42px] w-full rounded-xl bg-emerald-600 text-xs font-extrabold text-white hover:bg-emerald-700"
            >
              انتقل للتحقق
            </button>
          ) : null}
        </div>
      ) : null}

      {/* Stage 3: Check (hidden until scene explored, zero spoiled answer) */}
      {showCheck ? (
        <div data-testid="surgical-stage-check" className="space-y-2 rounded-2xl border border-sky-200 bg-sky-50/60 p-3.5">
          <div className="text-xs font-extrabold text-sky-900">3. التحقق</div>
          <p className="text-sm font-black text-slate-900">{checkPromptDyn}</p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {checkShuffled.options.map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => {
                  setCheckPick(opt);
                  const ok = opt === checkCorrectDyn;
                  setCheckCorrect(ok);
                  if (ok) setStage('rule');
                }}
                className={`min-h-[42px] rounded-xl border px-3 text-xs font-bold ${
                  checkPick === opt
                    ? opt === checkCorrectDyn
                      ? 'border-emerald-600 bg-emerald-100 text-emerald-950'
                      : 'border-rose-400 bg-rose-50 text-rose-900'
                    : 'border-sky-200 bg-white text-slate-800 hover:border-sky-400'
                }`}
              >
                {opt}
              </button>
            ))}
          </div>
          {checkPick !== null && !checkCorrect ? (
            <p className="text-xs font-bold text-rose-800">جرّب مرة أخرى بعد مراجعة المشهد.</p>
          ) : null}
        </div>
      ) : null}

      {/* Stage 4: Rule + Distinct Trap */}
      {showRuleTrap ? (
        <div data-testid="surgical-stage-rule" className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3 text-xs">
            <div className="font-extrabold text-emerald-900">4. القاعدة</div>
            <p className="mt-1 font-bold text-slate-800">{lab.id === 'chem_ph' ? phRuleAr(tempC) : lab.rule}</p>
          </div>
          <div className="rounded-xl border border-rose-200 bg-rose-50/60 p-3 text-xs">
            <div className="font-extrabold text-rose-900">الفخ الشائع</div>
            <p className="mt-1 font-bold text-slate-800">{lab.trap}</p>
          </div>
          {stage === 'rule' ? (
            <button
              type="button"
              onClick={() => setStage('summary')}
              className="min-h-[40px] rounded-xl bg-slate-900 text-xs font-extrabold text-white sm:col-span-2"
            >
              عرض الملخص
            </button>
          ) : null}
        </div>
      ) : null}

      {/* Stage 5: Summary */}
      {showSummary ? (
        <div data-testid="surgical-stage-summary" className="space-y-2 rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
          <div className="font-extrabold text-slate-900">5. الملخص</div>
          <p className="font-bold text-slate-800">{lab.id === 'chem_ph' ? `${phRuleAr(tempC)} الماء المتعادل الساخن ليس حمضياً. ${lab.summary}` : lab.summary}</p>
          {stage === 'summary' ? (
            <button
              type="button"
              onClick={() => setStage('transfer')}
              className="min-h-[40px] w-full rounded-xl bg-emerald-600 text-xs font-extrabold text-white"
            >
              انتقل لسؤال الانتقال
            </button>
          ) : null}
        </div>
      ) : null}

      {/* Stage 6: Transfer (hidden until check correct) */}
      {showTransfer ? (
        <div data-testid="surgical-stage-transfer" className="space-y-2 rounded-2xl border border-violet-200 bg-violet-50/60 p-3.5">
          <div className="text-xs font-extrabold text-violet-900">6. سؤال الانتقال</div>
          <p className="text-sm font-black text-slate-900">{lab.transferPrompt}</p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {transferShuffled.options.map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => {
                  setTransferPick(opt);
                  if (opt === lab.transferCorrect) {
                    setStage('complete');
                    onComplete?.(lab.id);
                  }
                }}
                className={`min-h-[42px] rounded-xl border px-3 text-xs font-bold ${
                  transferPick === opt
                    ? opt === lab.transferCorrect
                      ? 'border-emerald-600 bg-emerald-100 text-emerald-950'
                      : 'border-rose-400 bg-rose-50 text-rose-900'
                    : 'border-violet-200 bg-white text-slate-800'
                }`}
              >
                {opt}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {/* Stage 7: Complete */}
      {stage === 'complete' ? (
        <div data-testid="surgical-stage-complete" className="flex items-center justify-center gap-2 rounded-xl border border-emerald-300 bg-emerald-100 p-3 text-sm font-black text-emerald-950">
          <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
          <span>أحسنت! اكتمل المختبر بنجاح.</span>
        </div>
      ) : null}
    </section>
  );
}
