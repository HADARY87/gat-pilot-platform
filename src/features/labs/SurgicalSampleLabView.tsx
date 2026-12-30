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
  const [visited, setVisited] = useState<number[]>([]);
  const [extraVal, setExtraVal] = useState<number>(4);
  const explored = visited.length >= 3;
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
  // Verification uses a NEW value not printed in the scene, so it cannot be copied.
  const dyn = ((): { prompt: string; options: string[]; correct: string } => {
    const s = sliderVal; const u=(n:number,unit:string)=>`${fmt(n)} ${unit}`;
    switch (lab.id) {
      case 'phys_projectile': { const a=s===45?30:90-s; const r=Math.round(40.8*Math.sin(2*a*Math.PI/180)); return {prompt:`سؤال جديد: بسرعة الإطلاق نفسها 20 م/ث وزاوية ${a} درجة، فما المدى التقريبي؟`,options:[u(r,'م'),u(r+15,'م'),u(Math.max(5,r-15),'م')],correct:u(r,'م')}; }
      case 'phys_circuits': { const r=s+2; const i=12/r; return {prompt:`سؤال جديد: بطارية 12 فولت ومقاومة كلية ${r} Ω، فما التيار؟`,options:[u(i,'أمبير'),u(i*2,'أمبير'),u(i/2,'أمبير')],correct:u(i,'أمبير')}; }
      case 'phys_measurement': { const d=s+2; return {prompt:`سؤال جديد: حوّل ${d} كيلومترات إلى متر`,options:[u(d*1000,'متر'),u(d*100,'متر'),u(d*10,'متر')],correct:u(d*1000,'متر')}; }
      case 'math_derivative': { const x=s+1; return {prompt:`سؤال جديد: ما ميل مماس y = x² عند x = ${x}؟`,options:[fmt(2*x),fmt(x*x),fmt(x)],correct:fmt(2*x)}; }
      case 'math_reflection': { const y=5; return {prompt:`سؤال جديد: ما صورة النقطة (${s}, ${y}) بالانعكاس حول محور x؟`,options:[`(${s}, -${y})`,`(-${s}, ${y})`,`(${y}, ${s})`],correct:`(${s}, -${y})`}; }
      case 'math_limits': { const x=s<1?1.5:0.5; return {prompt:`سؤال جديد: بعد التحليل تصبح الدالة x + 1 عدا عند الفجوة، فما قيمتها عند x = ${x}؟`,options:[fmt(x+1),fmt(x),fmt(x+2)],correct:fmt(x+1)}; }
      case 'chem_isotopes': { const n=s===8?6:s+1; return {prompt:`سؤال جديد: نواة كربون فيها 6 بروتونات و${n} نيوترونات، فما عددها الكتلي A؟`,options:[fmt(6+n),fmt(12+n),fmt(n)],correct:fmt(6+n)}; }
      case 'chem_ph': { const v=s<=7?s+7:s-7; return {prompt:`سؤال جديد: عند pH = ${fmt(v)} وحرارة ${tempC}°C ونقطة التعادل ${neutralPhAt(tempC)}، ما تصنيف المحلول؟`,options:['حمضي','متعادل','قاعدي'],correct:classifyPh(v,tempC)}; }
      case 'chem_bonds': { const d=s>=1.7?1.0:2.5; return {prompt:`سؤال جديد: فرق السالبية الكهربية ${fmt(d)}، فما نوع الرابطة المتوقعة غالبًا؟`,options:['أيونية','تساهمية قطبية','تساهمية غير قطبية'],correct:d>=1.7?'أيونية':d>=0.4?'تساهمية قطبية':'تساهمية غير قطبية'}; }
      case 'bio_punnett': { const n=s+4; return {prompt:`سؤال جديد: من ${n} ابنًا لأبوين هجينين، كم ابنًا متنحيًا نتوقع حسابيًا؟`,options:[fmt(n/4),fmt(n/2),fmt(3*n/4)],correct:fmt(n/4)}; }
      case 'bio_photosynthesis': { const l=s>=5?2:s+2; const rate=Math.min(2*l,8); return {prompt:`سؤال جديد: عند شدة ضوء ${l}، كم فقاعة أكسجين في الدقيقة؟`,options:[u(rate,'فقاعة/دقيقة'),u(rate+4,'فقاعة/دقيقة'),u(Math.max(1,rate-2),'فقاعة/دقيقة')],correct:u(rate,'فقاعة/دقيقة')}; }
      case 'bio_scientific': { const l=s>=5?2:s+1; const g=1.5*l; return {prompt:`سؤال جديد: عند شدة ضوء ${l} للمجموعة التجريبية، كم سنتيمترًا يكون النمو المتوقع؟`,options:[u(g,'سم'),u(g+1.5,'سم'),u(Math.max(0.5,g-1.5),'سم')],correct:u(g,'سم')}; }
      case 'quant_percent': { const pct=s>=45?15:s+10; const price=200+2*pct; return {prompt:`سؤال جديد: سعر أصلي ٢٠٠ ريال زاد بنسبة ${ar(pct)}٪، فما السعر الجديد؟`,options:[`${ar(price)} ريال`,`${ar(200+pct)} ريال`,'٢٠٠ ريال'],correct:`${ar(price)} ريال`}; }
      case 'quant_ratio': { const total=s+5; return {prompt:`سؤال جديد: قسّم ${ar(total)} بنسبة ٢ إلى ٣، فما قيمة الجزء الثاني؟`,options:[ar(3*total/5),ar(2*total/5),ar(total/2)],correct:ar(3*total/5)}; }
      case 'quant_speed': { const h=s===4?3:s+1; const v=120/h; return {prompt:`سؤال جديد: مسافة ١٢٠ كيلومترًا قُطعت في ${ar(h)} ساعة، فما السرعة المتوسطة؟`,options:[`${ar(v)} كم/ساعة`,`${ar(v*2)} كم/ساعة`,`${ar(v/2)} كم/ساعة`],correct:`${ar(v)} كم/ساعة`}; }
      default: return {prompt:lab.checkPrompt,options:[...lab.checkOptions],correct:lab.checkCorrect};
    }
  })();
  const checkOptionsDyn = dyn.options;
  const checkCorrectDyn = dyn.correct;
  const checkPromptDyn = dyn.prompt;
  const captionDyn = ((): string => {
    switch(lab.id){
      case 'phys_projectile': return 'لاحظ شكل المسار بمقياس موحد، وقارن موضع الهبوط بالهدف دون قراءة قيمة جاهزة.';
      case 'phys_circuits': return 'المقاومة المعروضة كلية وتشمل المصباح، وكلما زادت خفت السطوع عند ثبات الجهد.';
      case 'phys_measurement': return 'طول الشريط يطابق تدريج المسطرة، وكل كيلومتر يقابل ألف متر.';
      case 'math_derivative': return 'المحوران بمقياس واحد، والمماس الأحمر يزداد حدة كلما ابتعدت النقطة يمينًا.';
      case 'math_reflection': return 'النقطة وصورتها على البعد نفسه من محور x، وإشارة الإحداثي الصادي تنعكس.';
      case 'math_limits': return 'اقترب من الفجوة من اليسار واليمين؛ الاقتراب شيء والقيمة عند الفجوة شيء آخر.';
      case 'chem_isotopes': return 'البروتونات والنيوترونات مختلطة في النواة، وعدد البروتونات وحده يحدد العنصر.';
      case 'chem_ph': return `نقطة التعادل عند حرارة ${tempC}°C هي ${neutralPhAt(tempC)}، والعلامة الخضراء على المقياس تبينها.`;
      case 'chem_bonds': return 'الذرتان عامتان لا تتبدلان؛ الذي يتغير هو سلوك الإلكترونات مع فرق السالبية.';
      case 'bio_punnett': return 'كل خانة ربع، وخانتا Aa تجمعان إلى النصف، ونسبة الظاهر إلى المتنحي 3 إلى 1.';
      case 'bio_photosynthesis': return 'النبات مائي داخل حوض، وعدد الفقاعات المرسومة يطابق المعدل. جرّب الشدات كلها ولاحظ متى يتغير المعدل ومتى لا يتغير.';
      case 'bio_scientific': return 'ثلاثة نباتات في كل مجموعة للتكرار مع تفاوت طبيعي بينها، والقيمة المعروضة هي المتوسط. التربة والماء ثابتان والضوء وحده يتغير.';
      case 'quant_percent': return 'قارن طول الشريط الجديد بالأصلي، واحسب الزيادة من الأصل.';
      case 'quant_ratio': return 'الأجزاء الخمسة متساوية، والجزء الأول يمينًا وفق ترتيب القراءة العربية.';
      case 'quant_speed': return 'موضع السيارة بعد ساعة واحدة يبين سرعتها، وعداد المسافة يبين المسافة الكلية.';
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
    setVisited([]); setExtraVal(4); setTempC(25);
    setCheckPick(null);
    setCheckCorrect(false);
    setTransferPick(null);
  }


  const readout = ((): string => {
    const s = sliderVal;
    switch (lab.id) {
      case 'phys_projectile': return `المدى الحالي ${fmt(40.8*Math.sin(2*s*Math.PI/180))} م — الهدف 35 م (قابل للبلوغ عند 30° و60° تقريبًا، وأقصى مدى 40.8 م عند 45°)`;
      case 'phys_circuits': return `التيار الحالي I = 12 ÷ ${s} = ${fmt(12/s)} أمبير`;
      case 'phys_measurement': return `${s} كيلومتر = ${s*1000} متر`;
      case 'math_derivative': return `عند x = ${s}: قيمة الدالة ${fmt(s*s)}، وميل المماس ${fmt(2*s)}`;
      case 'math_reflection': return `النقطة (${s}, ${extraVal}) وصورتها (${s}, -${extraVal})`;
      case 'math_limits': return s===1 ? 'عند x = 1 الدالة غير معرّفة (فجوة)، لكن النهاية عند الاقتراب تساوي 2' : `عند x = ${s}: قيمة الدالة f(x) = ${fmt(s+1)}، وتقترب من 2 كلما اقتربت x من 1`;
      case 'chem_isotopes': return `العدد الكتلي A = 6 + ${s} = ${6+s}، أي النظير ${6+s}C (الأساس 12C عند 6 نيوترونات)`;
      case 'chem_ph': return `pH = ${s}، وتركيز أيونات الهيدروجين [H+] = 10^-${s} مول/لتر، ونقطة التعادل عند ${tempC}°C هي ${neutralPhAt(tempC)}`;
      case 'chem_bonds': return `فرق السالبية ${fmt(s)}: ${s>=1.7?'رابطة أيونية غالبًا':s>=0.4?'تساهمية قطبية':'تساهمية غير قطبية تقريبًا'} (حد 1.7 تقريبي لا قاطع؛ NaCl فرقه نحو 2.2)`;
      case 'bio_punnett': return `من ${s} ابنًا نتوقع حسابيًا: AA عدد ${fmt(s/4)}، وAa عدد ${fmt(s/2)}، وaa عدد ${fmt(s/4)} (توقع احتمالي لا وعد)`;
      case 'bio_photosynthesis': return `معدل الأكسجين ${Math.min(2*s,8)} فقاعة/دقيقة عند شدة ضوء ${s} وحدة نسبية`;
      case 'bio_scientific': return `متوسط نمو التجريبية ${fmt(1.5*s)} سم عند ضوء ${s}، مقابل متوسط الضابطة 1.5 سم عند ضوء 1`;
      case 'quant_percent': return `السعر الأصلي ٢٠٠ ريال، الزيادة ${ar(2*s)} ريال، والسعر الجديد ${ar(200+2*s)} ريال`;
      case 'quant_ratio': return `قيمة الجزء الواحد ${ar(s/5)}، نصيب الأول ${ar(2*s/5)} ونصيب الثاني ${ar(3*s/5)} من مجموع ${ar(s)}`;
      case 'quant_speed': return `السرعة المتوسطة ١٢٠ ÷ ${ar(s)} = ${ar(120/s)} كم/ساعة، وموضع السيارة بعد ساعة عند ${ar(120/s)} كم`;
      default: return '';
    }
  })();

  function renderSceneSvg() {
    const s = sliderVal;
    const box = 'w-full rounded-xl border border-slate-200';
    const L = { direction: 'ltr' as const, unicodeBidi: 'isolate' as const };
    switch (lab.id) {
      case 'phys_projectile': {
        const range = 40.8 * Math.sin((2 * s * Math.PI) / 180);
        const scale = 5.5; const rx = 30 + range * scale;
        const apexM = Math.pow(20 * Math.sin((s * Math.PI) / 180), 2) / (2 * 9.8);
        const apexPx = apexM * scale; const hit = Math.abs(range - 35) < 1.2;
        return (<svg viewBox="0 0 320 170" className={`${box} bg-sky-50`}>
          <line x1="20" y1="145" x2="305" y2="145" stroke="#334155" strokeWidth="2" />
          <circle cx={30 + 35 * scale} cy="137" r="10" fill="none" stroke="#dc2626" strokeWidth="3" /><circle cx={30 + 35 * scale} cy="137" r="3" fill="#dc2626" />
          <text x={30 + 35 * scale} y="120" textAnchor="middle" fontSize="10" fontWeight="700" fill="#991b1b">الهدف 35 م</text>
          <path d={`M 30 145 Q ${(30 + rx) / 2} ${145 - 2 * apexPx} ${rx} 145`} fill="none" stroke="#059669" strokeWidth="3" strokeDasharray="6 4" />
          <circle cx="30" cy="145" r="6" fill="#334155" /><circle cx={rx} cy="145" r="6" fill="#d97706" />
          <text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="800" fill="#0f172a">{`الزاوية ${s}°، السرعة 20 م/ث، المدى ${fmt(range)} م`}</text>
          {hit ? <text x="160" y="40" textAnchor="middle" fontSize="13" fontWeight="900" fill="#047857">إصابة الهدف!</text> : null}
        </svg>);
      }
      case 'phys_circuits': {
        const cur = 12 / s; const glow = Math.min(1, 0.15 + cur * 0.13);
        return (<svg viewBox="0 0 320 155" className={`${box} bg-amber-50/40`}>
          <rect x="55" y="35" width="220" height="85" rx="10" fill="none" stroke="#334155" strokeWidth="3" />
          <line x1="48" y1="62" x2="48" y2="94" stroke="#0f172a" strokeWidth="5" /><line x1="58" y1="70" x2="58" y2="86" stroke="#0f172a" strokeWidth="2" />
          <text x="40" y="58" fontSize="12" fontWeight="900" fill="#dc2626" style={L}>+</text><text x="60" y="100" fontSize="12" fontWeight="900" fill="#2563eb" style={L}>−</text>
          <text x="53" y="132" textAnchor="middle" fontSize="10" fontWeight="800" fill="#0f172a" style={L}>12 V</text>
          <circle cx="165" cy="35" r={10 + glow * 14} fill={`rgba(250,204,21,${glow})`} stroke="#b45309" strokeWidth="2" />
          <text x="165" y="16" textAnchor="middle" fontSize="10" fontWeight="800" fill="#78350f">مصباح</text>
          <text x="165" y="124" textAnchor="middle" fontSize="11" fontWeight="800" fill="#0f172a" style={L}>{`R total (incl. lamp) = ${s} Ω , I = ${fmt(cur)} A`}</text>
          <text x="165" y="82" textAnchor="middle" fontSize="11" fontWeight="700" fill="#334155">لا مقاومة منفصلة: المقاومة الكلية هي مقاومة المصباح ومساره</text>
        </svg>);
      }
      case 'phys_measurement': {
        return (<svg viewBox="0 0 320 140" className={`${box} bg-white`}>
          {[0,1,2,3,4,5].map((k) => (<g key={k}><line x1={30 + k * 52} y1="55" x2={30 + k * 52} y2="75" stroke="#334155" strokeWidth="2" /><text x={30 + k * 52} y="48" textAnchor="middle" fontSize="11" fontWeight="700" fill="#0f172a" style={L}>{k} km</text></g>))}
          <rect x="30" y="82" width={s * 52} height="18" rx="4" fill="#059669" />
          <text x="160" y="122" textAnchor="middle" fontSize="12" fontWeight="800" fill="#065f46">{`${s} km = ${s*1000} m  (×1000)`}</text>
          <text x="160" y="24" textAnchor="middle" fontSize="11" fontWeight="700" fill="#334155">مسطرة كيلومترات والشريط يطابق التدريج</text>
        </svg>);
      }
      case 'math_derivative': {
        const sc = 24; const ox = 70; const oy = 238;
        const px = ox + s * sc; const py = oy - s * s * sc;
        const dx = 1.1; const x1 = Math.max(0, s - dx); const x2 = Math.min(3.6, s + dx);
        const pts = Array.from({length: 25}, (_, i) => { const x = i * 0.15; return `${ox + x * sc},${oy - x * x * sc}`; }).join(' ');
        return (<svg viewBox="0 0 320 260" className={`${box} bg-white`}>
          {[0,1,2,3].map((k)=>(<g key={k}><line x1={ox+k*sc} y1={oy} x2={ox+k*sc} y2={oy+6} stroke="#64748b" /><text x={ox+k*sc} y={oy+20} textAnchor="middle" fontSize="10" fill="#334155" style={L}>{k}</text>
          <line x1={ox-6} y1={oy-k*3*sc} x2={ox} y2={oy-k*3*sc} stroke="#64748b" /><text x={ox-12} y={oy-k*3*sc+4} textAnchor="end" fontSize="10" fill="#334155" style={L}>{k*3}</text></g>))}
          <line x1={ox} y1={oy} x2="300" y2={oy} stroke="#94a3b8" strokeWidth="2" /><line x1={ox} y1="12" x2={ox} y2={oy} stroke="#94a3b8" strokeWidth="2" />
          <text x="298" y={oy-8} fontSize="11" fontWeight="800" fill="#334155" style={L}>x</text><text x={ox+8} y="20" fontSize="11" fontWeight="800" fill="#334155" style={L}>y</text>
          <polyline points={pts} fill="none" stroke="#2563eb" strokeWidth="3" />
          <line x1={ox+x1*sc} y1={oy-(s*s+2*s*(x1-s))*sc} x2={ox+x2*sc} y2={oy-(s*s+2*s*(x2-s))*sc} stroke="#dc2626" strokeWidth="3" />
          <circle cx={px} cy={py} r="6" fill="#dc2626" />
          <text x="205" y="28" textAnchor="middle" fontSize="12" fontWeight="800" fill="#0f172a" style={L}>{`y = x² , x = ${s}`}</text>
        </svg>);
      }
      case 'math_reflection': {
        const px = 160 + s * 16; const pyTop = 80 - extraVal * 16; const pyBot = 80 + extraVal * 16;
        return (<svg viewBox="0 0 320 170" className={`${box} bg-white`}>
          {[-4,-3,-2,-1,0,1,2,3,4].map((k)=>(<g key={k}><line x1={160+k*16} y1="12" x2={160+k*16} y2="148" stroke="#e2e8f0" /><line x1="88" y1={80-k*16} x2="232" y2={80-k*16} stroke="#e2e8f0" />
          <text x={160+k*16} y="162" textAnchor="middle" fontSize="9" fill="#64748b" style={L}>{k}</text><text x="82" y={84-k*16} textAnchor="end" fontSize="9" fill="#64748b" style={L}>{k}</text></g>))}
          <line x1="20" y1="80" x2="305" y2="80" stroke="#0f172a" strokeWidth="2.5" /><line x1="160" y1="8" x2="160" y2="152" stroke="#64748b" strokeWidth="2" />
          <line x1={px} y1={pyTop} x2={px} y2={pyBot} stroke="#059669" strokeWidth="2" strokeDasharray="5 4" />
          <circle cx={px} cy={pyTop} r="7" fill="#2563eb" /><circle cx={px} cy={pyBot} r="7" fill="#d97706" />
          <text x={px} y="16" textAnchor="middle" fontSize="11" fontWeight="800" fill="#1d4ed8" style={L}>{`(${s}, ${extraVal})`}</text>
          <text x={px+12} y={pyBot+4} fontSize="11" fontWeight="800" fill="#92400e" style={L}>{`(${s}, -${extraVal})`}</text>
          <text x="296" y="72" fontSize="11" fontWeight="800" fill="#0f172a" style={L}>x</text>
          <text x="168" y="20" fontSize="11" fontWeight="800" fill="#0f172a" style={L}>y</text>
        </svg>);
      }
      case 'math_limits': {
        const sc=42; const ox=95; const oy=132; const px=ox+s*sc; const py=oy-(s+1)*sc;
        return (<svg viewBox="0 0 320 155" className={`${box} bg-white`}>
          {[0,1,2].map((k)=>(<g key={k}><line x1={ox+k*sc} y1={oy} x2={ox+k*sc} y2={oy+6} stroke="#64748b" /><text x={ox+k*sc} y={oy+20} textAnchor="middle" fontSize="10" fill="#334155" style={L}>{k}</text></g>))}
          <line x1={ox} y1={oy} x2="300" y2={oy} stroke="#94a3b8" strokeWidth="2" /><line x1={ox} y1="10" x2={ox} y2={oy} stroke="#94a3b8" strokeWidth="2" />
          <text x="292" y={oy-8} fontSize="11" fontWeight="800" fill="#334155" style={L}>x</text><text x={ox+8} y="20" fontSize="11" fontWeight="800" fill="#334155" style={L}>y</text>
          <line x1={ox} y1={oy-sc} x2={ox+sc-8} y2={oy-2*sc+8} stroke="#2563eb" strokeWidth="3" /><line x1={ox+sc+8} y1={oy-2*sc-8} x2={ox+2*sc} y2={oy-3*sc} stroke="#2563eb" strokeWidth="3" />
          <circle cx={ox+sc} cy={oy-2*sc} r="7" fill="#ffffff" stroke="#dc2626" strokeWidth="3" />
          <circle cx={px} cy={py} r="6" fill="#059669" />
          <text x="185" y="22" textAnchor="middle" fontSize="12" fontWeight="800" fill="#0f172a" style={L}>{`f(x) = x + 1 , x ≠ 1 , f(${s}) = ${s===1?'غير معرّفة':fmt(s+1)}`}</text>
          <text x="160" y="150" textAnchor="middle" fontSize="10" fontWeight="700" fill="#991b1b">الفجوة عند (1, 2): الخط منقطع عندها، والاقتراب من الجهتين نحو 2</text>
        </svg>);
      }
      case 'chem_isotopes': {
        const pos=[[0,0],[22,-14],[-20,-16],[24,14],[-24,12],[4,-28],[-6,28],[30,-2],[-32,-4],[12,24],[-14,-26],[18,26],[-28,22],[34,20]];
        const parts=pos.slice(0,6+s).map((pt,i)=>({t:i%2===0&&i<12?'p':'n',x:pt[0],y:pt[1]}));
        return (<svg viewBox="0 0 320 150" className={`${box} bg-violet-50/50`}>
          <circle cx="110" cy="72" r="52" fill="none" stroke="#7c3aed" strokeWidth="2" strokeDasharray="5 4" />
          {parts.map((pt,i)=>(<g key={i}><circle cx={110+pt.x} cy={72+pt.y} r="10" fill={pt.t==='p'?'#dc2626':'#64748b'} /><text x={110+pt.x} y={76+pt.y} textAnchor="middle" fontSize="10" fontWeight="800" fill="#fff" style={L}>{pt.t}</text></g>))}
          <text x="240" y="55" textAnchor="middle" fontSize="13" fontWeight="800" fill="#0f172a" style={L}>{`Z = 6 , N = ${s} , A = ${6+s}`}</text>
          <text x="240" y="82" textAnchor="middle" fontSize="12" fontWeight="800" fill="#065f46" style={L}>{`النظير ${6+s}C — الأساس 12C`}</text>
          <text x="240" y="108" textAnchor="middle" fontSize="11" fontWeight="700" fill="#334155">أحمر بروتون، رمادي نيوترون</text>
        </svg>);
      }
      case 'chem_ph': {
        const neutralPh = neutralPhAt(tempC); const hue = Math.round((s / 14) * 240);
        return (<div className="space-y-2">
          <svg viewBox="0 0 320 155" className={`${box} bg-white`}>
            <path d="M128 18 L136 92 Q160 104 184 92 L192 18" fill="none" stroke="#64748b" strokeWidth="3" />
            <path d="M133 45 L138 90 Q160 100 182 90 L187 45 Z" fill={`hsl(${hue} 85% 45%)`} />
            <text x="160" y="74" textAnchor="middle" fontSize="14" fontWeight="900" fill="#ffffff" style={L}>{`pH = ${s}`}</text>
            {[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14].map((v)=>(<g key={v}><rect x={20+v*20} y="116" width="19" height="10" fill={`hsl(${Math.round((v/14)*240)} 85% 45%)`} />{v%2===0?<text x={29+v*20} y="140" textAnchor="middle" fontSize="10" fontWeight="700" fill="#0f172a" style={L}>{v}</text>:null}</g>))}
            <text x="35" y="108" fontSize="10" fontWeight="800" fill="#b91c1c">حمضي</text>
            <text x="262" y="108" fontSize="10" fontWeight="800" fill="#1d4ed8">قاعدي</text>
            <line x1={20+neutralPh*20} y1="106" x2={20+neutralPh*20} y2="130" stroke="#059669" strokeWidth="3" />
            <text x={20+neutralPh*20} y="112" textAnchor="middle" fontSize="9" fontWeight="800" fill="#047857">{`التعادل ${neutralPh}`}</text>
            <circle cx={20+s*20} cy="121" r="7" fill="#0f172a" stroke="#fff" strokeWidth="2" />
          </svg>
          <label className="block space-y-1 text-xs font-bold text-slate-800">
            <span className="flex items-center justify-between"><span>درجة الحرارة، وتغيّر نقطة التعادل</span><bdi dir="ltr" className="font-mono text-emerald-800">{tempC}°C — التعادل {neutralPh}</bdi></span>
            <input type="range" data-testid="ph-temp-slider" dir="ltr" min={0} max={100} step={5} value={tempC} onChange={(e)=>{setTempC(Number(e.target.value));}} className="h-6 w-full cursor-pointer accent-emerald-600" />
          </label>
        </div>);
      }
      case 'chem_bonds': {
        const ionic=s>=1.7; const polar=!ionic&&s>=0.4;
        return (<svg viewBox="0 0 320 150" className={`${box} bg-cyan-50/50`}>
          <circle cx="102" cy="70" r={ionic?24:30} fill="#f59e0b" stroke="#92400e" strokeWidth="2" />
          <circle cx="218" cy="70" r={ionic?42:34} fill="#22c55e" stroke="#166534" strokeWidth="2" />
          <text x="102" y="76" textAnchor="middle" fontSize="14" fontWeight="900" fill="#fff" style={L}>{ionic?'A⁺':'A'}</text>
          <text x="218" y="76" textAnchor="middle" fontSize="14" fontWeight="900" fill="#fff" style={L}>{ionic?'B⁻':'B'}</text>
          {ionic?(<g><line x1="130" y1="54" x2="172" y2="54" stroke="#dc2626" strokeWidth="3" /><path d="M172 54 l-10 -5 v10 z" fill="#dc2626" /><circle cx="151" cy="42" r="8" fill="#2563eb" /><text x="151" y="46" textAnchor="middle" fontSize="9" fontWeight="800" fill="#fff" style={L}>e⁻</text></g>)
          :(<g><circle cx={polar?158:152} cy="62" r="8" fill="#2563eb" /><circle cx={polar?168:168} cy="80" r="8" fill="#2563eb" /><ellipse cx="160" cy="70" rx="32" ry="20" fill="none" stroke="#2563eb" strokeWidth="2" strokeDasharray="4 3" /></g>)}
          <text x="160" y="132" textAnchor="middle" fontSize="12" fontWeight="800" fill="#0f172a">{ionic?'انتقال إلكترون: أيونية، مثال Na⁺Cl⁻':polar?'مشاركة غير متساوية: تساهمية قطبية، مثال H₂O':'مشاركة متساوية: تساهمية غير قطبية'}</text>
        </svg>);
      }
      case 'bio_punnett': {
        const cells=['AA','Aa','Aa','aa'];
        return (<svg viewBox="0 0 320 170" className={`${box} bg-emerald-50/40`}>
          <text x="127" y="16" textAnchor="middle" fontSize="13" fontWeight="900" fill="#065f46" style={L}>A</text>
          <text x="192" y="16" textAnchor="middle" fontSize="13" fontWeight="900" fill="#065f46" style={L}>a</text>
          <text x="82" y="52" textAnchor="middle" fontSize="13" fontWeight="900" fill="#065f46" style={L}>A</text>
          <text x="82" y="104" textAnchor="middle" fontSize="13" fontWeight="900" fill="#065f46" style={L}>a</text>
          {cells.map((g,i)=>{const col=i%2;const row=Math.floor(i/2);return(<g key={i}>
            <rect x={95+col*65} y={22+row*52} width="60" height="48" rx="6" fill={g==='aa'?'#fde68a':'#ffffff'} stroke="#059669" strokeWidth="2" />
            <text x={125+col*65} y={46+row*52} textAnchor="middle" fontSize="15" fontWeight="800" fill="#0f172a" style={L}>{g}</text>
            <text x={125+col*65} y={63+row*52} textAnchor="middle" fontSize="11" fontWeight="700" fill="#065f46" style={L}>25%</text></g>);})}
          <text x="160" y="148" textAnchor="middle" fontSize="11" fontWeight="800" fill="#065f46">Aa معًا 50%، والظاهر إلى المتنحي 3 إلى 1</text>
          <text x="160" y="164" textAnchor="middle" fontSize="10" fontWeight="700" fill="#334155">{`أمشاج الأب أعلى وأمشاج الأم جانبًا — المتوقع من ${s}: aa عدد ${fmt(s/4)}`}</text>
        </svg>);
      }
      case 'bio_photosynthesis': {
        const rate=Math.min(2*s,8);
        return (<svg viewBox="0 0 320 160" className={`${box} bg-sky-50`}>
          <circle cx="42" cy="30" r={10+s*2} fill="#facc15" stroke="#d97706" strokeWidth="2" />
          <rect x="95" y="35" width="170" height="105" rx="8" fill="#bae6fd" fillOpacity="0.65" stroke="#0284c7" strokeWidth="3" />
          <path d="M165 138 C165 105 160 85 165 62" stroke="#166534" strokeWidth="5" fill="none" />
          <ellipse cx="140" cy="78" rx="28" ry="12" fill="#22c55e" transform="rotate(-25 140 78)" />
          <ellipse cx="192" cy="66" rx="28" ry="12" fill="#16a34a" transform="rotate(25 192 66)" />
          {[...Array(rate)].map((_,i)=>(<circle key={i} cx={205+((i*37)%55)} cy={128-((i*29)%85)} r={4+(i%3)*2} fill="#ffffff" fillOpacity="0.85" stroke="#0284c7" strokeWidth="1.5" />))}
          <text x="180" y="154" textAnchor="middle" fontSize="11" fontWeight="800" fill="#065f46">{`نبات مائي — المعدل ${rate} فقاعة/دقيقة`}</text>
        </svg>);
      }
      case 'bio_scientific': {
        const gC=1.5; const gE=1.5*s; const pxCm=11;
        const group=(cx:number,g:number,label:string)=>(<g>
          <circle cx={cx} cy="24" r={label.startsWith('ضابطة')?9:8+s*2} fill="#facc15" stroke="#d97706" strokeWidth="2" />
          {[-34,0,34].map((off,i)=>{const gv=g+[-0.3,0,0.4][i];return(<g key={i}>
            <path d={`M${cx+off} 128 L${cx+off} ${128-gv*pxCm}`} stroke="#166534" strokeWidth="4" />
            <ellipse cx={cx+off-13} cy={122-gv*pxCm} rx="15" ry="8" fill="#22c55e" transform={`rotate(-25 ${cx+off-13} ${122-gv*pxCm})`} />
            <ellipse cx={cx+off+13} cy={116-gv*pxCm} rx="15" ry="8" fill="#16a34a" transform={`rotate(25 ${cx+off+13} ${116-gv*pxCm})`} />
            <rect x={cx+off-17} y="128" width="34" height="12" rx="3" fill="#92400e" /></g>);})}
          <text x={cx} y="156" textAnchor="middle" fontSize="11" fontWeight="800" fill="#0f172a">{label}</text></g>);
        return (<svg viewBox="0 0 320 165" className={`${box} bg-green-50/50`}>
          {group(82,gC,`ضابطة: ضوء 1، متوسط النمو ${gC} سم`)}
          {group(238,gE,`تجريبية: ضوء ${s}، متوسط النمو ${fmt(gE)} سم`)}
        </svg>);
      }
      case 'quant_percent': {
        const price=200+2*s; const w=(price/320)*260;
        return (<svg viewBox="0 0 320 140" className={`${box} bg-white`}>
          <rect x={290-163} y="38" width="163" height="24" rx="8" fill="#cbd5e1" />
          <text x={290-81} y="54" textAnchor="middle" fontSize="12" fontWeight="900" fill="#0f172a">الأصلي ٢٠٠ ريال</text>
          <rect x={290-w} y="78" width={w} height="24" rx="8" fill="#059669" />
          <text x={290-w/2} y="94" textAnchor="middle" fontSize="12" fontWeight="900" fill="#ffffff">{`الجديد ${ar(price)} ريال (+${ar(2*s)})`}</text>
          <text x="160" y="126" textAnchor="middle" fontSize="11" fontWeight="700" fill="#334155">الشريطان يبدآن من اليمين وطولهما متناسب مع السعر بالريال</text>
        </svg>);
      }
      case 'quant_ratio': {
        const partW=52;
        return (<svg viewBox="0 0 320 140" className={`${box} bg-white`}>
          {[0,1,2,3,4].map((i)=>(<rect key={i} x={290-(i+1)*partW} y="48" width={partW-3} height="34" rx="6" fill={i<2?'#2563eb':'#f59e0b'} />))}
          <text x={290-partW} y="70" textAnchor="middle" fontSize="12" fontWeight="900" fill="#fff">الأول</text>
          <text x={290-3.5*partW} y="70" textAnchor="middle" fontSize="12" fontWeight="900" fill="#fff">الثاني</text>
          <text x="160" y="112" textAnchor="middle" fontSize="12" fontWeight="800" fill="#0f172a">{`المجموع ${ar(s)}: قيمة الجزء ${ar(s/5)}، الأول ${ar(2*s/5)} والثاني ${ar(3*s/5)}`}</text>
        </svg>);
      }
      case 'quant_speed': {
        const v=120/s; const carX=28+Math.min(215,(v/120)*215);
        return (<svg viewBox="0 0 320 160" className={`${box} bg-sky-50`}>
          <rect x="20" y="102" width="280" height="26" rx="6" fill="#334155" />
          {[0,1,2,3,4,5].map((i)=>(<rect key={i} x={30+i*46} y="113" width="24" height="4" fill="#facc15" />))}
          <text x="24" y="96" fontSize="10" fontWeight="800" fill="#334155">٠ كم</text><line x1="168" y1="88" x2="168" y2="128" stroke="#059669" strokeWidth="2" strokeDasharray="4 3" /><text x="168" y="84" textAnchor="middle" fontSize="10" fontWeight="800" fill="#047857">٦٠ كم</text>
          <text x="296" y="96" textAnchor="end" fontSize="10" fontWeight="800" fill="#334155">١٢٠ كم</text>
          <g transform={`translate(${carX} 66)`}><rect x="0" y="14" width="52" height="18" rx="7" fill="#dc2626" /><rect x="10" y="2" width="30" height="16" rx="6" fill="#f87171" /><circle cx="13" cy="34" r="7" fill="#0f172a" /><circle cx="40" cy="34" r="7" fill="#0f172a" /></g>
          <rect x="105" y="12" width="110" height="30" rx="8" fill="#0f172a" />
          <text x="160" y="32" textAnchor="middle" fontSize="12" fontWeight="900" fill="#ffffff">عداد المسافة: ١٢٠ كم</text>
          <text x="160" y="152" textAnchor="middle" fontSize="11" fontWeight="700" fill="#334155">{`بعد ساعة عند ${ar(v)} كم — السرعة ${ar(v)} كم/ساعة، والزمن الكلي ${ar(s)} ساعة`}</text>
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
        <span className="flex items-center gap-1.5"><span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-extrabold text-emerald-800">{lab.section}</span>{stage === 'complete' ? <span data-testid="surgical-detail-badge-done" className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-extrabold text-emerald-900"><CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />مكتمل الآن</span> : completed ? <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-extrabold text-slate-700">أكملته سابقًا — هذه محاولة جديدة</span> : null}</span>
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
        <p className="text-sm font-black text-slate-900"><bdi>{lab.predictionPrompt}</bdi></p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {predShuffled.options.map((opt) => (
            <button
              key={opt}
              type="button"
              disabled={predPick !== null}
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
              <bdi dir={/[0-9(]/.test(opt) ? 'ltr' : 'rtl'}>{opt}</bdi>
            </button>
          ))}
        </div>
        {predPick !== null ? (
          <p role="status" className={`rounded-lg px-3 py-2 text-xs font-bold ${predPick === lab.predictionCorrect ? 'bg-emerald-100 text-emerald-950' : 'bg-rose-50 text-rose-900'}`}>
            {predPick === lab.predictionCorrect ? 'توقعك صحيح — الآن اختبره بنفسك في المشهد.' : 'توقعك غير صحيح — لا بأس، المشهد التالي سيبين السبب. قارن ما تراه بتوقعك.'}
          </p>
        ) : (
          <p className="text-xs font-semibold text-amber-900">المشهد مخفي حتى تسجل توقعك، فلا إجابة مكشوفة قبل التفكير.</p>
        )}
      </div>

      {/* Stage 2: Scene + Slider (hidden until prediction answered) */}
      {showScene ? (
        <div data-testid="surgical-stage-scene" className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/50 p-3.5">
          <div className="text-xs font-extrabold text-slate-800">2. المشهد التفاعلي</div>
          {renderSceneSvg()}
          <label className="block space-y-1.5">
            <span className="flex items-center justify-between text-xs font-bold text-slate-800">
              <span>{lab.sliderLabel}</span>
              <bdi dir="ltr" className="rounded bg-white px-2 py-0.5 font-mono text-emerald-800">{lab.section==='QUANT'?ar(sliderVal):sliderVal}</bdi>
            </span>
            <input
              type="range"
              min={lab.min}
              max={lab.max}
              step={lab.step}
              value={sliderVal}
              onChange={(e) => {
                const v = Number(e.target.value);
                setSliderVal(v);
                setVisited((prev) => (prev.includes(v) ? prev : [...prev, v]));
              }}
              dir="ltr" className="h-7 w-full cursor-pointer accent-emerald-600"
            />
          </label>
          {lab.id === 'math_reflection' ? (
            <label className="block space-y-1.5">
              <span className="flex items-center justify-between text-xs font-bold text-slate-800"><span>إحداثي y للنقطة</span><bdi dir="ltr" className="rounded bg-white px-2 py-0.5 font-mono text-emerald-800">{extraVal}</bdi></span>
              <input type="range" min={1} max={4} step={1} value={extraVal} dir="ltr" onChange={(e)=>setExtraVal(Number(e.target.value))} className="h-7 w-full cursor-pointer accent-emerald-600" />
            </label>
          ) : null}
          <p role="status" className="rounded-lg border border-emerald-200 bg-white px-3 py-2 text-xs font-extrabold text-emerald-950"><bdi>{readout}</bdi></p>
          <p className="text-xs font-semibold text-slate-600">{captionDyn}</p>
          {stage === 'scene' && !explored ? (
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900">استكشف أولًا: حرّك المنزلق إلى ٣ قيم مختلفة على الأقل قبل التحقق (جرّبت {visited.length} من ٣).</p>
          ) : null}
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
          <p className="text-sm font-black text-slate-900"><bdi>{checkPromptDyn}</bdi></p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {checkShuffled.options.map((opt) => (
              <button
                key={opt}
                type="button"
                disabled={checkCorrect}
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
          {checkPick !== null ? (
            <p role="status" className={`rounded-lg px-3 py-2 text-xs font-bold ${checkCorrect ? 'bg-emerald-100 text-emerald-950' : 'bg-rose-50 text-rose-900'}`}>
              {checkCorrect ? `إجابة صحيحة. ${lab.rule}` : 'إجابة غير صحيحة. راجع قراءة المشهد والقيم المعروضة، ثم جرّب مرة أخرى — الخيارات ما زالت مفتوحة.'}
            </p>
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
          <p className="text-sm font-black text-slate-900"><bdi>{lab.transferPrompt}</bdi></p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {transferShuffled.options.map((opt) => (
              <button
                key={opt}
                type="button"
                disabled={stage === 'complete'}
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
          {transferPick !== null ? (
            <p role="status" className={`rounded-lg px-3 py-2 text-xs font-bold ${transferPick === lab.transferCorrect ? 'bg-emerald-100 text-emerald-950' : 'bg-rose-50 text-rose-900'}`}>
              {transferPick === lab.transferCorrect ? `إجابة صحيحة. ${lab.summary}` : 'إجابة غير صحيحة. طبّق القاعدة نفسها على الموقف الجديد وجرّب مرة أخرى.'}
            </p>
          ) : null}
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
