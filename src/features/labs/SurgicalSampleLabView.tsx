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

  const fmt = (n: number) => String(Number(n.toFixed(2)));
  const ar = (n: number) => fmt(n).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);
  // Dynamic check: prompt, options and correct answer all follow the slider the student chose.
  const dyn = ((): { prompt: string; options: string[]; correct: string } => {
    const s = sliderVal;
    switch (lab.id) {
      case 'phys_projectile': { const r = Math.round(40.8 * Math.sin((2 * s * Math.PI) / 180)); return { prompt: `سرعة الإطلاق ثابتة 20 م/ث والزاوية ${s} درجة، فما المدى التقريبي بالمتر؟`, options: [fmt(r), fmt(r + 15), fmt(Math.max(5, r - 15))], correct: fmt(r) }; }
      case 'phys_circuits': { const i = 12 / s; return { prompt: `بطارية 12 فولت ومقاومة ${s} أوم، فما التيار بالأمبير؟`, options: [fmt(i), fmt(i * 2), fmt(i / 2)], correct: fmt(i) }; }
      case 'phys_measurement': return { prompt: `حوّل ${s} كيلومتر إلى متر`, options: [fmt(s * 1000), fmt(s * 100), fmt(s * 10)], correct: fmt(s * 1000) };
      case 'math_derivative': return { prompt: `ما ميل مماس المنحنى y = x^2 عند x = ${s}؟`, options: [fmt(2 * s), fmt(s * s + 2), fmt(s)], correct: fmt(2 * s) };
      case 'math_reflection': return { prompt: `ما صورة النقطة (${s}, 4) بالانعكاس حول محور x؟`, options: [`(${s}, -4)`, `(-${s}, 4)`, `(4, ${s})`], correct: `(${s}, -4)` };
      case 'math_limits': { const cx = s === 1 ? 0.5 : s; return { prompt: s === 1 ? 'اخترت x = 1 وهي نقطة الفجوة، فاحسب قيمة x + 1 عند x = 0.5 القريبة منها' : `بعد التحليل والاختصار تصبح الدالة x + 1، فما قيمتها عند x = ${cx}؟`, options: [fmt(cx + 1), fmt(cx), fmt(cx + 2)], correct: fmt(cx + 1) }; }
      case 'chem_isotopes': return { prompt: `نواة كربون فيها 6 بروتونات و${s} نيوترونات، فما عددها الكتلي A؟`, options: [fmt(6 + s), fmt(12 + s), fmt(s)], correct: fmt(6 + s) };
      case 'chem_ph': return { prompt: `عند pH = ${s} وحرارة ${tempC}°C ونقطة التعادل ${neutralPhAt(tempC)}، ما تصنيف المحلول؟`, options: ['حمضي', 'متعادل', 'قاعدي'], correct: classifyPh(s, tempC) };
      case 'chem_bonds': return { prompt: `فرق السالبية الكهربية ${s}، فما نوع الرابطة المتوقعة؟`, options: ['أيونية', 'تساهمية', 'فلزية'], correct: s >= 1.7 ? 'أيونية' : 'تساهمية' };
      case 'bio_punnett': return { prompt: `من ${s} أبناء لأبوين هجينين، كم ابنًا متنحيًا نتوقع حسابيًا؟`, options: [fmt(s / 4), fmt(s / 2), fmt((3 * s) / 4)], correct: fmt(s / 4) };
      case 'bio_photosynthesis': { const rate = Math.min(2 * s, 8); return { prompt: `عند شدة ضوء ${s}، كم فقاعة أكسجين في الدقيقة؟`, options: [fmt(rate), fmt(rate + 4), fmt(Math.max(1, rate - 2))], correct: fmt(rate) }; }
      case 'bio_scientific': { const g = 2 + 1.5 * s; return { prompt: `عند شدة ضوء ${s} للنبات التجريبي، كم سنتيمترًا نما؟`, options: [fmt(g), '2', fmt(s)], correct: fmt(g) }; }
      case 'quant_percent': { const price = 200 + 2 * s; return { prompt: `سعر أصلي ٢٠٠ ريال زاد بنسبة ${ar(s)}٪، فما السعر الجديد بالريال؟`, options: [ar(price), ar(200 + s), '٢٠٠'], correct: ar(price) }; }
      case 'quant_ratio': return { prompt: `قسّم ${ar(s)} بنسبة ٢ إلى ٣، فما قيمة الجزء الأول؟`, options: [ar((2 * s) / 5), ar((3 * s) / 5), ar(s / 2)], correct: ar((2 * s) / 5) };
      case 'quant_speed': { const v = 120 / s; return { prompt: `مسافة ١٢٠ كيلومترًا قُطعت في ${ar(s)} ساعة، فما السرعة بالكيلومتر في الساعة؟`, options: [ar(v), ar(v * 2), ar(v / 2)], correct: ar(v) }; }
      default: return { prompt: lab.checkPrompt, options: [...lab.checkOptions], correct: lab.checkCorrect };
    }
  })();
  const checkOptionsDyn = dyn.options;
  const checkCorrectDyn = dyn.correct;
  const checkPromptDyn = dyn.prompt;
  const captionDyn = ((): string => {
    const s = sliderVal;
    switch (lab.id) {
      case 'phys_projectile': return `الزاوية ${s} درجة والمدى نحو ${Math.round(40.8 * Math.sin((2 * s * Math.PI) / 180))} مترًا والهدف عند 41 مترًا`;
      case 'phys_circuits': return `المقاومة ${s} أوم والتيار ${fmt(12 / s)} أمبير، وكلما زادت المقاومة قل التيار وخفت سطوع المصباح`;
      case 'phys_measurement': return `${s} كيلومتر تساوي ${s * 1000} متر لأن الكيلومتر الواحد 1000 متر`;
      case 'math_derivative': return `عند x = ${s} ميل المماس ${2 * s}، وكلما كبرت x ازداد الميل حدة`;
      case 'math_reflection': return `النقطة (${s}, 4) صورتها (${s}, -4) على البعد نفسه أسفل محور x`;
      case 'math_limits': return s === 1 ? 'عند x = 1 توجد فجوة والدالة غير معرّفة، لكن القيم حولها تقترب من 2' : `عند x = ${s} قيمة الدالة ${fmt(s + 1)}، وكلما اقتربت x من 1 اقتربت القيمة من 2`;
      case 'chem_isotopes': return `6 بروتونات و${s} نيوترونات: العدد الكتلي ${6 + s} والعنصر كربون دائمًا`;
      case 'chem_ph': return `الحرارة ${tempC} درجة ونقطة التعادل عندها ${neutralPhAt(tempC)}، فالتعادل يتغير مع الحرارة`;
      case 'chem_bonds': return s >= 1.7 ? 'فرق كبير: انتقل إلكترون واحد من الصوديوم إلى الكلور فتكونت أيونات' : 'فرق صغير: الذرتان تتشاركان زوج إلكترونات كما في الماء';
      case 'bio_punnett': return `احتمال المتنحي ربع في كل ولادة، فالمتوقع من ${s} أبناء هو ${fmt(s / 4)}، وهو توقع لا عدد مضمون`;
      case 'bio_photosynthesis': return `شدة الضوء ${s} والمعدل ${Math.min(2 * s, 8)} فقاعات في الدقيقة${s >= 4 ? '، وقد ثبت عند الحد الأعلى' : ''}`;
      case 'bio_scientific': return `النبات الضابط عند ضوء 1 نما 3.5 سم، والتجريبي عند ضوء ${s} نما ${fmt(2 + 1.5 * s)} سم، والتربة والماء ثابتان`;
      case 'quant_percent': return `زيادة ${ar(s)}٪ من ٢٠٠ ريال تساوي ${ar(2 * s)} ريالًا، فيصبح السعر ${ar(200 + 2 * s)} ريالًا`;
      case 'quant_ratio': return `المجموع ${ar(s)} وقيمة الجزء الواحد ${ar(s / 5)}، فالأول ${ar((2 * s) / 5)} والثاني ${ar((3 * s) / 5)}`;
      case 'quant_speed': return `مسافة ثابتة ١٢٠ كيلومترًا في ${ar(s)} ساعة تعني سرعة ${ar(120 / s)} كيلومترًا في الساعة`;
      default: return lab.sliderEffect;
    }
  })();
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
    const s = sliderVal;
    const box = 'w-full rounded-xl border border-slate-200';
    const L = { direction: 'ltr' as const, unicodeBidi: 'isolate' as const };
    switch (lab.id) {
      case 'phys_projectile': {
        const range = 40.8 * Math.sin((2 * s * Math.PI) / 180);
        const rx = 30 + range * 6;
        const peak = 125 - 95 * Math.pow(Math.sin((s * Math.PI) / 180), 2);
        return (<svg viewBox="0 0 320 150" className={`${box} bg-sky-50`}>
          <line x1="20" y1="130" x2="305" y2="130" stroke="#334155" strokeWidth="2" />
          <circle cx="276" cy="122" r="10" fill="none" stroke="#dc2626" strokeWidth="3" /><circle cx="276" cy="122" r="3" fill="#dc2626" />
          <text x="276" y="108" textAnchor="middle" fontSize="10" fontWeight="700" fill="#991b1b">هدف 41 م</text>
          <path d={`M 30 130 Q ${(30 + rx) / 2} ${peak} ${rx} 130`} fill="none" stroke="#059669" strokeWidth="3" strokeDasharray="6 4" />
          <circle cx="30" cy="130" r="6" fill="#334155" /><circle cx={rx} cy="130" r="6" fill="#d97706" />
          <text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="800" fill="#0f172a" style={L}>{`angle ${s} deg, v=20 m/s, range ${Math.round(range)} m`}</text>
        </svg>);
      }
      case 'phys_circuits': {
        const cur = 12 / s; const glow = Math.min(1, 0.15 + cur * 0.13);
        return (<svg viewBox="0 0 320 150" className={`${box} bg-amber-50/40`}>
          <rect x="45" y="35" width="230" height="80" rx="10" fill="none" stroke="#334155" strokeWidth="3" />
          <rect x="30" y="62" width="30" height="26" rx="4" fill="#0f172a" />
          <text x="45" y="105" textAnchor="middle" fontSize="10" fontWeight="800" fill="#0f172a" style={L}>12 V</text>
          <circle cx="160" cy="35" r={10 + glow * 15} fill={`rgba(250,204,21,${glow})`} stroke="#b45309" strokeWidth="2" />
          <text x="160" y="39" textAnchor="middle" fontSize="10" fontWeight="800" fill="#78350f">مصباح</text>
          <rect x="125" y="103" width="70" height="24" rx="4" fill="#cbd5e1" stroke="#334155" />
          <text x="160" y="119" textAnchor="middle" fontSize="11" fontWeight="700" fill="#0f172a" style={L}>{`R=${s} ohm`}</text>
          <text x="175" y="80" textAnchor="middle" fontSize="12" fontWeight="800" fill="#065f46" style={L}>{`I = 12/${s} = ${fmt(cur)} A`}</text>
        </svg>);
      }
      case 'phys_measurement': {
        const w = 40 + s * 48;
        return (<svg viewBox="0 0 320 140" className={`${box} bg-white`}>
          {[0,1,2,3,4,5].map((k) => (<g key={k}><line x1={30 + k * 52} y1="55" x2={30 + k * 52} y2="75" stroke="#334155" strokeWidth="2" /><text x={30 + k * 52} y="48" textAnchor="middle" fontSize="11" fontWeight="700" fill="#0f172a" style={L}>{k}</text></g>))}
          <rect x="30" y="82" width={w} height="18" rx="9" fill="#059669" />
          <text x="160" y="122" textAnchor="middle" fontSize="13" fontWeight="800" fill="#065f46" style={L}>{`${s} km = ${s} x 1000 = ${s * 1000} m`}</text>
          <text x="160" y="24" textAnchor="middle" fontSize="11" fontWeight="700" fill="#334155">مسطرة كيلومترات، وكل كيلومتر ألف متر</text>
        </svg>);
      }
      case 'math_derivative': {
        const px = 60 + s * 60; const py = 125 - s * s * 11;
        const slopePx = 22 * s;
        return (<svg viewBox="0 0 320 150" className={`${box} bg-white`}>
          <line x1="35" y1="130" x2="305" y2="130" stroke="#94a3b8" strokeWidth="2" /><line x1="60" y1="10" x2="60" y2="135" stroke="#94a3b8" strokeWidth="2" />
          <path d="M 60 125 Q 150 125 240 26" fill="none" stroke="#2563eb" strokeWidth="3" />
          <line x1={px - 55} y1={py + slopePx * 0.55} x2={px + 55} y2={py - slopePx * 0.55} stroke="#dc2626" strokeWidth="3" />
          <circle cx={px} cy={py} r="6" fill="#dc2626" />
          <text x="180" y="22" textAnchor="middle" fontSize="12" fontWeight="800" fill="#0f172a" style={L}>{`y=x^2, x=${s}, slope=2x=${2 * s}`}</text>
        </svg>);
      }
      case 'math_reflection': {
        const px = 160 + s * 28;
        return (<svg viewBox="0 0 320 160" className={`${box} bg-white`}>
          <line x1="20" y1="80" x2="305" y2="80" stroke="#0f172a" strokeWidth="2.5" /><line x1="160" y1="8" x2="160" y2="152" stroke="#94a3b8" strokeWidth="2" />
          <line x1={px} y1="36" x2={px} y2="124" stroke="#059669" strokeWidth="2" strokeDasharray="5 4" />
          <circle cx={px} cy="36" r="7" fill="#2563eb" /><circle cx={px} cy="124" r="7" fill="#d97706" />
          <text x={px} y="24" textAnchor="middle" fontSize="12" fontWeight="800" fill="#1d4ed8" style={L}>{`(${s}, 4)`}</text>
          <text x={px} y="146" textAnchor="middle" fontSize="12" fontWeight="800" fill="#92400e" style={L}>{`(${s}, -4)`}</text>
          <text x="290" y="72" fontSize="11" fontWeight="800" fill="#0f172a" style={L}>x</text>
        </svg>);
      }
      case 'math_limits': {
        const px = 60 + s * 100; const py = 125 - (s + 1) * 32;
        return (<svg viewBox="0 0 320 150" className={`${box} bg-white`}>
          <line x1="35" y1="130" x2="305" y2="130" stroke="#94a3b8" strokeWidth="2" /><line x1="60" y1="10" x2="60" y2="135" stroke="#94a3b8" strokeWidth="2" />
          <line x1="60" y1="93" x2="260" y2="29" stroke="#2563eb" strokeWidth="3" />
          <circle cx="160" cy="61" r="7" fill="#ffffff" stroke="#dc2626" strokeWidth="3" />
          <circle cx={px} cy={py} r="6" fill="#059669" />
          <text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="800" fill="#0f172a" style={L}>{`f(x)=x+1 (x!=1), x=${s}, f=${fmt(s + 1)}`}</text>
          <text x="160" y="146" textAnchor="middle" fontSize="11" fontWeight="700" fill="#991b1b">الدائرة المفرغة فجوة عند 1، والاقتراب نحو 2</text>
        </svg>);
      }
      case 'chem_isotopes': {
        const parts = [...Array(6)].map((_, i) => ({ t: 'p', a: (i / 6) * Math.PI * 2 })).concat([...Array(s)].map((_, i) => ({ t: 'n', a: ((i + 0.5) / Math.max(1, s)) * Math.PI * 2 })));
        return (<svg viewBox="0 0 320 150" className={`${box} bg-violet-50/50`}>
          <circle cx="110" cy="72" r="46" fill="none" stroke="#7c3aed" strokeWidth="2" strokeDasharray="5 4" />
          {parts.map((pt, i) => (<g key={i}><circle cx={110 + Math.cos(pt.a) * (pt.t === 'p' ? 20 : 36)} cy={72 + Math.sin(pt.a) * (pt.t === 'p' ? 20 : 36)} r="10" fill={pt.t === 'p' ? '#dc2626' : '#64748b'} /><text x={110 + Math.cos(pt.a) * (pt.t === 'p' ? 20 : 36)} y={76 + Math.sin(pt.a) * (pt.t === 'p' ? 20 : 36)} textAnchor="middle" fontSize="10" fontWeight="800" fill="#fff" style={L}>{pt.t}</text></g>))}
          <text x="235" y="55" textAnchor="middle" fontSize="13" fontWeight="800" fill="#0f172a" style={L}>{`C-${6 + s}`}</text>
          <text x="235" y="80" textAnchor="middle" fontSize="12" fontWeight="800" fill="#065f46" style={L}>{`A = Z + N = 6 + ${s} = ${6 + s}`}</text>
          <text x="235" y="105" textAnchor="middle" fontSize="11" fontWeight="700" fill="#334155">أحمر بروتون، رمادي نيوترون</text>
        </svg>);
      }
      case 'chem_ph': {
        const neutralPh = neutralPhAt(tempC);
        const hue = Math.round((s / 14) * 240);
        return (<div className="space-y-2">
          <svg viewBox="0 0 320 145" className={`${box} bg-white`}>
            <path d="M125 20 L135 95 Q160 108 185 95 L195 20" fill={`hsl(${hue} 80% 45%)`} fillOpacity="0.85" stroke="#334155" strokeWidth="2" />
            <text x="160" y="66" textAnchor="middle" fontSize="15" fontWeight="900" fill="#ffffff" style={L}>{`pH = ${s}`}</text>
            {[0,2,4,6,8,10,12,14].map((v) => (<g key={v}><rect x={20 + v * 20} y="116" width="40" height="10" fill={`hsl(${Math.round((v / 14) * 240)} 80% 45%)`} /><text x={20 + v * 20} y="140" textAnchor="middle" fontSize="10" fontWeight="700" fill="#0f172a" style={L}>{v}</text></g>))}
            <line x1={20 + (neutralPh / 14) * 280} y1="110" x2={20 + (neutralPh / 14) * 280} y2="130" stroke="#059669" strokeWidth="3" />
            <circle cx={20 + (s / 14) * 280} cy="121" r="7" fill="#0f172a" stroke="#fff" strokeWidth="2" />
          </svg>
          <label className="block space-y-1 text-xs font-bold text-slate-800">
            <span className="flex items-center justify-between"><span>درجة الحرارة، وتغيّر نقطة التعادل</span><bdi dir="ltr" className="font-mono text-emerald-800">{tempC}°C — التعادل {neutralPh}</bdi></span>
            <input type="range" data-testid="ph-temp-slider" dir="ltr" min={0} max={100} step={5} value={tempC} onChange={(e) => { setTempC(Number(e.target.value)); setExplored(true); }} className="h-6 w-full cursor-pointer accent-emerald-600" />
          </label>
        </div>);
      }
      case 'chem_bonds': {
        const ionic = s >= 1.7;
        return (<svg viewBox="0 0 320 150" className={`${box} bg-cyan-50/50`}>
          <circle cx="105" cy="72" r="34" fill="#f59e0b" stroke="#92400e" strokeWidth="2" />
          <circle cx="215" cy="72" r="34" fill="#22c55e" stroke="#166534" strokeWidth="2" />
          <text x="105" y="78" textAnchor="middle" fontSize="15" fontWeight="900" fill="#fff" style={L}>{ionic ? 'Na+' : 'H'}</text>
          <text x="215" y="78" textAnchor="middle" fontSize="15" fontWeight="900" fill="#fff" style={L}>{ionic ? 'Cl-' : 'O'}</text>
          {ionic ? (<g><line x1="142" y1="58" x2="178" y2="58" stroke="#dc2626" strokeWidth="3" /><path d="M178 58 l-10 -5 v10 z" fill="#dc2626" /><circle cx="160" cy="46" r="8" fill="#2563eb" /><text x="160" y="50" textAnchor="middle" fontSize="9" fontWeight="800" fill="#fff" style={L}>e-</text></g>)
                 : (<g><circle cx="152" cy="64" r="8" fill="#2563eb" /><circle cx="168" cy="80" r="8" fill="#2563eb" /><ellipse cx="160" cy="72" rx="30" ry="20" fill="none" stroke="#2563eb" strokeWidth="2" strokeDasharray="4 3" /></g>)}
          <text x="160" y="132" textAnchor="middle" fontSize="12" fontWeight="800" fill="#0f172a">{ionic ? 'انتقال إلكترون واحد: رابطة أيونية' : 'مشاركة زوج إلكترونات: رابطة تساهمية'}</text>
        </svg>);
      }
      case 'bio_punnett': {
        const cells = ['AA', 'Aa', 'Aa', 'aa'];
        return (<svg viewBox="0 0 320 155" className={`${box} bg-emerald-50/40`}>
          {cells.map((g, i) => { const col = i % 2; const row = Math.floor(i / 2); return (<g key={i}>
            <rect x={95 + col * 65} y={14 + row * 52} width="60" height="48" rx="6" fill={g === 'aa' ? '#fde68a' : '#ffffff'} stroke="#059669" strokeWidth="2" />
            <text x={125 + col * 65} y={38 + row * 52} textAnchor="middle" fontSize="15" fontWeight="800" fill="#0f172a" style={L}>{g}</text>
            <text x={125 + col * 65} y={55 + row * 52} textAnchor="middle" fontSize="11" fontWeight="700" fill="#065f46" style={L}>25%</text></g>); })}
          <text x="160" y="140" textAnchor="middle" fontSize="11" fontWeight="800" fill="#065f46">{`المتوقع متنحيًا من ${s} أبناء: ${fmt(s / 4)}، احتمال لا وعد`}</text>
        </svg>);
      }
      case 'bio_photosynthesis': {
        const rate = Math.min(2 * s, 8);
        return (<svg viewBox="0 0 320 150" className={`${box} bg-green-50/60`}>
          <circle cx="45" cy="32" r={12 + s * 3} fill="#facc15" stroke="#d97706" strokeWidth="2" />
          <path d="M160 132 C160 95 160 75 160 55" stroke="#166534" strokeWidth="5" fill="none" />
          <ellipse cx="132" cy="62" rx="30" ry="14" fill="#22c55e" transform="rotate(-25 132 62)" />
          <ellipse cx="190" cy="52" rx="30" ry="14" fill="#16a34a" transform="rotate(25 190 52)" />
          {[...Array(rate)].map((_, i) => (<circle key={i} cx={205 + (i % 4) * 18} cy={105 - Math.floor(i / 4) * 34 - (i % 2) * 8} r="7" fill="#bae6fd" stroke="#0284c7" strokeWidth="1.5" />))}
          <text x="160" y="146" textAnchor="middle" fontSize="12" fontWeight="800" fill="#065f46">{`فقاعات الأكسجين: ${rate} في الدقيقة${s >= 4 ? ' (ثبت المعدل)' : ''}`}</text>
        </svg>);
      }
      case 'bio_scientific': {
        const gC = 3.5; const gE = 2 + 1.5 * s;
        const plant = (x: number, g: number, label: string) => (<g>
          <path d={`M${x} 128 C${x} ${128 - g * 8} ${x} ${118 - g * 8} ${x} ${108 - g * 8}`} stroke="#166534" strokeWidth="5" fill="none" />
          <ellipse cx={x - 18} cy={112 - g * 8} rx="20" ry="10" fill="#22c55e" transform={`rotate(-25 ${x - 18} ${112 - g * 8})`} />
          <ellipse cx={x + 18} cy={104 - g * 8} rx="20" ry="10" fill="#16a34a" transform={`rotate(25 ${x + 18} ${104 - g * 8})`} />
          <rect x={x - 24} y="128" width="48" height="14" rx="3" fill="#92400e" />
          <text x={x} y="152" textAnchor="middle" fontSize="11" fontWeight="800" fill="#0f172a">{label}</text></g>);
        return (<svg viewBox="0 0 320 160" className={`${box} bg-green-50/50`}>
          {plant(85, gC, `ضابط: ضوء 1، نمو ${gC} سم`)}
          {plant(235, gE, `تجريبي: ضوء ${s}، نمو ${fmt(gE)} سم`)}
        </svg>);
      }
      case 'quant_percent': {
        const price = 200 + 2 * s; const w = (price / 320) * 260;
        return (<svg viewBox="0 0 320 140" className={`${box} bg-white`}>
          <rect x="30" y="38" width="163" height="24" rx="12" fill="#cbd5e1" />
          <rect x="30" y="78" width={w} height="24" rx="12" fill="#059669" />
          <text x="30" y="30" fontSize="12" fontWeight="800" fill="#334155">الأصلي ٢٠٠ ريال</text>
          <text x="30" y="122" fontSize="13" fontWeight="900" fill="#065f46">{`الجديد بعد زيادة ${ar(s)}٪: ${ar(price)} ريالًا`}</text>
        </svg>);
      }
      case 'quant_ratio': {
        const totalW = 260; const firstW = (totalW * 2) / 5;
        return (<svg viewBox="0 0 320 140" className={`${box} bg-white`}>
          <rect x="30" y="48" width={firstW} height="34" rx="8" fill="#2563eb" />
          <rect x={30 + firstW + 4} y="48" width={totalW - firstW - 4} height="34" rx="8" fill="#f59e0b" />
          <text x={30 + firstW / 2} y="70" textAnchor="middle" fontSize="13" fontWeight="900" fill="#fff">{`الأول ${ar((2 * s) / 5)}`}</text>
          <text x={30 + firstW + (totalW - firstW) / 2} y="70" textAnchor="middle" fontSize="13" fontWeight="900" fill="#fff">{`الثاني ${ar((3 * s) / 5)}`}</text>
          <text x="160" y="112" textAnchor="middle" fontSize="12" fontWeight="800" fill="#0f172a">{`المجموع ${ar(s)} وقيمة الجزء الواحد ${ar(s / 5)}`}</text>
        </svg>);
      }
      case 'quant_speed': {
        const v = 120 / s; const carX = 35 + Math.min(230, v * 1.7);
        return (<svg viewBox="0 0 320 150" className={`${box} bg-sky-50`}>
          <rect x="20" y="98" width="280" height="26" rx="6" fill="#334155" />
          {[0,1,2,3,4,5,6].map((i) => (<rect key={i} x={30 + i * 42} y="109" width="24" height="4" fill="#facc15" />))}
          <g transform={`translate(${carX} 68)`}><rect x="0" y="12" width="52" height="18" rx="7" fill="#dc2626" /><rect x="10" y="0" width="30" height="16" rx="6" fill="#f87171" /><circle cx="13" cy="32" r="7" fill="#0f172a" /><circle cx="40" cy="32" r="7" fill="#0f172a" /></g>
          <text x="160" y="30" textAnchor="middle" fontSize="13" fontWeight="900" fill="#0f172a">{`السرعة ${ar(v)} كيلومترًا في الساعة`}</text>
          <text x="160" y="50" textAnchor="middle" fontSize="11" fontWeight="700" fill="#334155">{`مسافة ثابتة ١٢٠ كيلومترًا في ${ar(s)} ساعة`}</text>
        </svg>);
      }
      default:
        return (<svg viewBox="0 0 320 130" className={`${box} bg-slate-50`}><text x="160" y="65" textAnchor="middle" fontSize="13" fontWeight="800" fill="#0f172a">{lab.scene}</text></svg>);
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
          <p className="text-xs font-semibold text-slate-600">{captionDyn}</p>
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
                <bdi dir={/[0-9(]/.test(opt) ? 'ltr' : 'rtl'}>{opt}</bdi>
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
                <bdi dir={/[0-9(]/.test(opt) ? 'ltr' : 'rtl'}>{opt}</bdi>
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
