import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, RotateCcw } from 'lucide-react';
import type { SurgicalSampleLab } from './surgicalSamples.data';
import { classifyPh, neutralPhAt, phRuleAr } from './labIdentity';
import { markLabCompleted, readCompletedLabs, shuffleOptionsDeterministic } from './cleanLabs';

interface SurgicalSampleLabViewProps {
  lab: SurgicalSampleLab;
  onComplete?: (labId: string) => void;
  completed?: boolean;
  onBack: () => void;
}

type Stage = 'predict' | 'scene' | 'check' | 'rule' | 'summary' | 'transfer' | 'complete';

// Inline math inside Arabic text must be LTR-isolated, otherwise the bidi
// algorithm reorders coordinates "(3, -4)", fractions "3/5" and formulas
// "f(x) = 2x + 1" when they sit inside an RTL sentence. MixedText splits the
// string and wraps every math run (coordinate, fraction/equation, Latin
// formula, signed/decimal number, isotope superscript) in <bdi dir="ltr">,
// leaving the Arabic around it in normal RTL flow.
const MATH_RUN = /(\(\s*-?[\d٠-٩]+(?:\.\d+)?\s*,\s*-?[\d٠-٩]+(?:\.\d+)?\s*\)|\([^()\u0600-\u065F\u066A-\u06FF]*[A-Za-z0-9٠-٩][^()\u0600-\u065F\u066A-\u06FF]*\)(?:\s*(?:\/|÷|=|\+|−|-)\s*(?:\([^()\u0600-\u065F\u066A-\u06FF]*\)|-?[A-Za-z0-9٠-٩]+(?:\.\d+)?[²³₂]*))*|-?[\d٠-٩]+[A-Za-z][²³]?(?:\s*(?:=|\+|−|-|×|÷|\/)\s*-?[A-Za-z0-9]+[²³]*)*|[A-Za-z]+(?:\([^()\u0600-\u065F\u066A-\u06FF]*\))?[²³₂]*(?:\s*(?:=|\+|−|-|×|÷|\/)\s*-?[A-Za-z0-9]+(?:\([^()\u0600-\u065F\u066A-\u06FF]*\))?[²³₂]*)*|-?[\d٠-٩]+(?:\.\d+)?(?:\s*(?:\/|÷|×|=|\+|−|-)\s*-?[\d٠-٩]+(?:\.\d+)?[A-Za-z²³٪%]?)+(?:\s[A-Za-z]+)?|[⁰¹²³⁴⁵⁶⁷⁸⁹⁻]+[A-Za-z]?|-?[\d٠-٩]+(?:\.\d+)?(?:°C|\s?Ω|[٪%])?(?:\s[A-Za-z]+)?)/g;

export function MixedText({ text }: { text: string }) {
  const parts = text.split(MATH_RUN);
  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <bdi key={i} dir="ltr">{part}</bdi>
        ) : (
          part
        )
      )}
    </>
  );
}

export function SurgicalSampleLabView({ lab, onComplete, onBack, completed = false }: SurgicalSampleLabViewProps) {
  const [attemptSeed, setAttemptSeed] = useState(1);
  const [stage, setStage] = useState<Stage>('predict');
  const [predPick, setPredPick] = useState<string | null>(null);
  const [sliderVal, setSliderVal] = useState<number>(lab.start);
  const [tempC, setTempC] = useState<number>(25);
  const [visited, setVisited] = useState<string[]>([`m:${lab.start}`]);
  const [extraVal, setExtraVal] = useState<number>(4);
  const explored = visited.length >= 3;
  const [checkPick, setCheckPick] = useState<string | null>(null);
  const [checkCorrect, setCheckCorrect] = useState(false);
  const [transferPick, setTransferPick] = useState<string | null>(null);
  const [checkSnapshot, setCheckSnapshot] = useState<{prompt:string;options:string[];correct:string}|null>(null);
  const [persistedCompleted, setPersistedCompleted] = useState<boolean>(()=>completed || readCompletedLabs().includes(lab.id));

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
  const sup = (n: number) => fmt(n).replace(/[0-9.-]/g, (c) => ({'.':'˙','-':'⁻'} as Record<string,string>)[c] ?? '⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(c)]);
  const coord = (x: number, y: number) => `(${fmt(x)}, ${fmt(y)})`;
  // Verification uses a NEW value not printed in the scene, so it cannot be copied.
  const dyn = ((): { prompt: string; options: string[]; correct: string } => {
    const s = sliderVal; const u=(n:number,unit:string)=>`${fmt(n)} ${unit}`;
    switch (lab.id) {
      case 'phys_projectile': { const a=s===45?30:90-s; const r=Math.round(40.8*Math.sin(2*a*Math.PI/180)); return {prompt:`سؤال جديد: بسرعة الإطلاق نفسها 20 م/ث وزاوية ${a} درجة، فما المدى التقريبي؟`,options:[u(r,'م'),u(r+15,'م'),u(Math.max(5,r-15),'م')],correct:u(r,'م')}; }
      case 'phys_circuits': { const r=s+2; const i=12/r; return {prompt:`سؤال جديد: بطارية 12 فولت ومقاومة كلية ${r} Ω، فما التيار؟`,options:[u(i,'أمبير'),u(i*2,'أمبير'),u(i/2,'أمبير')],correct:u(i,'أمبير')}; }
      case 'phys_measurement': { const d=s+2; return {prompt:`سؤال جديد: حوّل ${d} كيلومترات إلى متر`,options:[u(d*1000,'متر'),u(d*100,'متر'),u(d*10,'متر')],correct:u(d*1000,'متر')}; }
      case 'math_derivative': { const x=s===1?2:s===2?4:1; return {prompt:`سؤال جديد: ما ميل مماس y = x² عند x = ${x}؟`,options:[fmt(2*x),fmt(x*x===2*x?2*x+2:x*x),fmt(x===1?3:x)],correct:fmt(2*x)}; }
      case 'math_reflection': { const y=5; return {prompt:`سؤال جديد: ما صورة النقطة (${s}, ${y}) بالانعكاس حول محور x؟`,options:[coord(s,-y),coord(-s,y),coord(y,s)],correct:coord(s,-y)}; }
      case 'math_limits': { const x=s<1?1.5:0.5; return {prompt:`سؤال جديد: بعد التحليل تصبح الدالة x + 1 عدا عند الفجوة، فما قيمتها عند x = ${x}؟`,options:[fmt(x+1),fmt(x),fmt(x+2)],correct:fmt(x+1)}; }
      case 'chem_isotopes': { const n=s===8?6:s+1; return {prompt:`سؤال جديد: نواة كربون فيها 6 بروتونات و${n} نيوترونات، فما عددها الكتلي A؟`,options:[fmt(6+n),fmt(12+n),fmt(n)],correct:fmt(6+n)}; }
      case 'chem_ph': { const v=s<=7?s+7:s-7; return {prompt:`سؤال جديد: عند pH = ${fmt(v)} وحرارة ${tempC}°C ونقطة التعادل ${neutralPhAt(tempC)}، ما تصنيف المحلول؟`,options:['حمضي','متعادل','قاعدي'],correct:classifyPh(v,tempC)}; }
      case 'chem_bonds': { const d=s>=1.7?1.0:2.5; return {prompt:`سؤال جديد: فرق السالبية الكهربية ${fmt(d)}، فما نوع الرابطة المتوقعة غالبًا؟`,options:['أيونية','تساهمية قطبية','تساهمية غير قطبية'],correct:d>=1.7?'أيونية':d>=0.4?'تساهمية قطبية':'تساهمية غير قطبية'}; }
      case 'bio_punnett': { const n=s+4; return {prompt:`سؤال جديد: من ${n} ابنًا لأبوين هجينين، كم ابنًا متنحيًا نتوقع حسابيًا؟`,options:[fmt(n/4),fmt(n/2),fmt(3*n/4)],correct:fmt(n/4)}; }
      case 'bio_photosynthesis': { const l=s>=5?2:s+2; const rate=Math.min(2*l,8); return {prompt:`سؤال جديد: المعدل يزيد فقاعتين لكل وحدة ضوء ثم يثبت عند 8 فقاعات/دقيقة من شدة 4 فأعلى، فكم المعدل عند شدة ضوء ${l}؟`,options:[u(rate,'فقاعة/دقيقة'),u(rate+4,'فقاعة/دقيقة'),u(Math.max(1,rate-2),'فقاعة/دقيقة')],correct:u(rate,'فقاعة/دقيقة')}; }
      case 'bio_scientific': { const l=s>=5?2:s+1; const g=1.5*l; return {prompt:`سؤال جديد: عند شدة ضوء ${l} للمجموعة التجريبية، كم سنتيمترًا يكون النمو المتوقع؟`,options:[u(g,'سم'),u(g+1.5,'سم'),u(Math.max(0.5,g-1.5),'سم')],correct:u(g,'سم')}; }
      case 'quant_percent': { const pct=s>=45?15:s+10; const price=200+2*pct; return {prompt:`سؤال جديد: سعر أصلي ٢٠٠ ريال زاد بنسبة ${ar(pct)}٪، فما السعر الجديد؟`,options:[`${ar(price)} ريال`,`${ar(200+pct)} ريال`,'٢٠٠ ريال'],correct:`${ar(price)} ريال`}; }
      case 'quant_ratio': { const total=s+5; return {prompt:`سؤال جديد: قسّم ${ar(total)} بنسبة ٢ إلى ٣، فما قيمة الجزء الثاني؟`,options:[ar(3*total/5),ar(2*total/5),ar(total/2)],correct:ar(3*total/5)}; }
      case 'quant_speed': { const h=s===4?1:s+2; const v=120/h; return {prompt:`سؤال جديد: مسافة ١٢٠ كيلومترًا قُطعت في ${ar(h)} ساعة، فما السرعة المتوسطة؟`,options:[`${ar(v)} كم/ساعة`,`${ar(v*2)} كم/ساعة`,`${ar(v/2)} كم/ساعة`],correct:`${ar(v)} كم/ساعة`}; }

      case 'phys_motion_graph': { const tt=s===5?2:s+2; return {prompt:`سؤال جديد: عربة سرعتها 4 م/ث، فما موضعها بعد ${tt} ثوانٍ من الانطلاق من الصفر؟`,options:[u(4*tt,'متر'),u(4+tt,'متر'),u(tt,'متر')],correct:u(4*tt,'متر')}; }
      case 'phys_acceleration': { const a=s===5?2:s+2; return {prompt:`سؤال جديد: سرعة ابتدائية 2 م/ث وتسارع ${a} م/ث² لمدة 4 ثوانٍ، فما السرعة النهائية؟`,options:[u(2+4*a,'م/ث'),u(4*a,'م/ث'),u(2+a,'م/ث')],correct:u(2+4*a,'م/ث')}; }
      case 'phys_newton': { const f=s>=10?4:s+4; return {prompt:`سؤال جديد: قوة محصلة ${f} نيوتن على كتلة 2 كجم، فما التسارع؟`,options:[u(f/2,'م/ث²'),u(f*2,'م/ث²'),u(f,'م/ث²')],correct:u(f/2,'م/ث²')}; }
      case 'math_functions': { const x=s===5?2:s===2?5:s+2; return {prompt:`سؤال جديد: إذا كانت f(x) = 2x + 1، فما قيمة f(${x})؟`,options:[fmt(2*x+1),fmt(2*x),fmt(x+1)],correct:fmt(2*x+1)}; }
      case 'math_trig': { const o=s>=8?4:s===4?8:s+2; return {prompt:`سؤال جديد: مثلث قائم وتره 10 والمقابل ${o}، فما جيب الزاوية؟`,options:[fmt(o/10),fmt(10/o),fmt(o/5)],correct:fmt(o/10)}; }
      case 'math_sequences': { const d=s===5?2:s===2?5:s+2; return {prompt:`سؤال جديد: متتابعة حسابية حدها الأول 3 وأساسها ${d}، فما حدها الخامس؟`,options:[fmt(3+4*d),fmt(3+5*d),fmt(3+d)],correct:fmt(3+4*d)}; }
      case 'chem_mole': { const n=s===5?4:s+2; return {prompt:`سؤال جديد: كم غرامًا في ${n} مول من CO₂ وكتلته المولية 44 غ/مول؟`,options:[u(44*n,'غرام'),u(44,'غرام'),u(44+n,'غرام')],correct:u(44*n,'غرام')}; }
      case 'chem_gas': { const v=s>=12?4:s+4; return {prompt:`سؤال جديد: غاز عند حرارة ثابتة حاصل ضرب ضغطه في حجمه 24، فما ضغطه إذا صار حجمه ${v} لترات؟`,options:[fmt(24/v),fmt(v/4),fmt(24-v)],correct:fmt(24/v)}; }
      case 'chem_concentration': { const n=s===5?4:s+2; return {prompt:`سؤال جديد: أذيب ${n} مول في لترين، فما التركيز المولاري؟`,options:[u(n/2,'مول/لتر'),u(n*2,'مول/لتر'),u(n,'مول/لتر')],correct:u(n/2,'مول/لتر')}; }
      case 'bio_osmosis': { const c=s===1?4:s===3?2:4; return {prompt:`سؤال جديد: خلية تركيزها 3 في محلول تركيزه ${c}، فما حالتها؟`,options:['تنتفخ','تنكمش','لا تغير صافٍ'],correct:c<3?'تنتفخ':c>3?'تنكمش':'لا تغير صافٍ'}; }
      case 'bio_respiration': { const n=s===5?2:s+2; return {prompt:`سؤال جديد: كم ATP ينتج تقريبًا من ${n} جزيء جلوكوز بنحو 30 لكل جزيء؟`,options:[fmt(30*n),fmt(30+n),fmt(30)],correct:fmt(30*n)}; }
      case 'bio_population': { const b=s===10?40:s>=50?20:s+20; return {prompt:`سؤال جديد: ولادات ${b} ووفيات 20 لكل مئة فرد، فما صافي النمو؟`,options:[fmt(b-20),fmt(b+20),fmt(b)],correct:fmt(b-20)}; }
      case 'quant_fractions': { const n=s===1?5:s>=7?2:s+2; return {prompt:`سؤال جديد: ما قيمة ${ar(n)} أثمان العدد ٢٤؟`,options:[ar(3*n),ar(n),ar(24)],correct:ar(3*n)}; }
      case 'quant_divisibility': { const n=s>=30?15:s+6; const sum=String(n).split('').reduce((a,c)=>a+Number(c),0); return {prompt:`سؤال جديد: ما مجموع خانات العدد ${ar(n)}؟`,options:[ar(sum),ar(sum+3),ar(n)],correct:ar(sum)}; }
      case 'quant_mean': { const v=s>=18?6:s===6?18:s+6; const m=(28+v)/5; return {prompt:`سؤال جديد: ما متوسط القيم ٤ و٦ و٨ و١٠ و${ar(v)}؟`,options:[ar(m),ar(28+v),ar(v)],correct:ar(m)}; }
      default: return {prompt:lab.checkPrompt,options:[...lab.checkOptions],correct:lab.checkCorrect};
    }
  })();
  const activeCheck = checkSnapshot ?? dyn;
  const checkOptionsDyn = [...new Set(activeCheck.options)];
  const checkCorrectDyn = activeCheck.correct;
  const checkPromptDyn = activeCheck.prompt;
  const captionDyn = ((): string => {
    switch(lab.id){
      case 'phys_projectile': return 'لاحظ شكل المسار بمقياس موحد، وقارن موضع الهبوط بالهدف، ولاحظ كيف يتغير المدى كلما تغيرت الزاوية.';
      case 'phys_circuits': return 'المقاومة المعروضة كلية وتشمل المصباح، وكلما زادت خفت السطوع عند ثبات الجهد.';
      case 'phys_measurement': return 'طول الشريط يطابق تدريج المسطرة، وكل كيلومتر يقابل ألف متر.';
      case 'math_derivative': return 'المثلث الصغير بجانب المماس يبين الارتفاع مقابل التقدم الأفقي، ونسبة الارتفاع إلى التقدم هي ميل المماس.';
      case 'math_reflection': return 'النقطة وصورتها على البعد نفسه من محور x، وإشارة الإحداثي الصادي تنعكس.';
      case 'math_limits': return 'اقترب من الفجوة من اليسار واليمين؛ الاقتراب شيء والقيمة عند الفجوة شيء آخر.';
      case 'chem_isotopes': return 'البروتونات والنيوترونات مختلطة في النواة، وعدد البروتونات وحده يحدد العنصر.';
      case 'chem_ph': return `نقطة التعادل عند حرارة ${tempC}°C هي ${neutralPhAt(tempC)}، والعلامة الخضراء على المقياس تبينها.`;
      case 'chem_bonds': return 'الذرتان عامتان لا تتبدلان؛ الذي يتغير هو سلوك الإلكترونات مع فرق السالبية.';
      case 'bio_punnett': return 'كل خانة ربع، وخانتا Aa تجمعان إلى النصف، ونسبة الظاهر إلى المتنحي 3 إلى 1. التوقع نسبة احتمالية، فقد لا يطابق عدد أسرة صغيرة فعليًا.';
      case 'bio_photosynthesis': return 'النبات مائي داخل حوض، وعدد الفقاعات المرسومة يطابق المعدل. جرّب الشدات كلها ولاحظ متى يتغير المعدل ومتى لا يتغير.';
      case 'bio_scientific': return 'ثلاثة نباتات في كل مجموعة للتكرار مع تفاوت طبيعي بينها، والقيمة المعروضة هي المتوسط. التربة والماء ثابتان والضوء وحده يتغير.';
      case 'quant_percent': return 'قارن طول الشريط الجديد بالأصلي، واحسب الزيادة من الأصل.';
      case 'quant_ratio': return 'الأجزاء الخمسة متساوية، والجزء الأول يمينًا وفق ترتيب القراءة العربية.';
      case 'quant_speed': return 'موضع السيارة بعد ساعة واحدة يبين سرعتها، وعداد المسافة يبين المسافة الكلية.';

      case 'phys_motion_graph': return 'كل ثانية تتقدم العربة أربعة أمتار، فالنقاط على خط مستقيم ميله هو السرعة.';
      case 'phys_acceleration': return 'المواضع في كل ثانية تتباعد أكثر، لأن السرعة نفسها تزيد بمقدار ثابت.';
      case 'phys_newton': return 'السطح أملس فالقوة المعروضة هي المحصلة، وسهمها يطول بتناسب مع قيمتها.';
      case 'math_functions': return 'كل مدخل يعطي مخرجًا واحدًا، والنقاط تقع على خط مستقيم.';
      case 'math_trig': return 'الوتر ثابت، وكلما طال المقابل كبرت الزاوية واقترب جيبها من واحد.';
      case 'math_sequences': return 'كل درجة أعلى من سابقتها بمقدار الأساس نفسه.';
      case 'chem_mole': return 'كل عبوة مول واحد كتلتها 44 غرامًا، فالكتلة الكلية بعدد العبوات.';
      case 'chem_gas': return 'جسيمات الغاز نفسها في حيز أضيق تصطدم أكثر، فيرتفع الضغط عند حرارة ثابتة.';
      case 'chem_concentration': return 'حجم المحلول ثابت، وازدحام الجسيمات يبين التركيز.';
      case 'bio_osmosis': return 'أسهم الماء تبين اتجاه حركته الصافية عبر الغشاء.';
      case 'bio_respiration': return 'كل جزيء جلوكوز يعطي نحو ثلاثين جزيء طاقة تقريبًا.';
      case 'bio_population': return 'قارن شريط الولادات بشريط الوفيات، والفرق هو صافي النمو.';
      case 'quant_fractions': return 'الأجزاء الثمانية متساوية، وقيمة كل جزء ثلاثة.';
      case 'quant_divisibility': return 'اجمع الخانات وانظر: هل المجموع من مضاعفات الثلاثة؟';
      case 'quant_mean': return 'خط المتوسط يوازن الأعمدة: ما فوقه يقابل ما تحته.';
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
    setVisited([`m:${lab.start}`]); setExtraVal(4); setTempC(25);
    setCheckPick(null);
    setCheckCorrect(false);
    setTransferPick(null); setCheckSnapshot(null);
  }


  const readout = ((): string => {
    const s = sliderVal;
    switch (lab.id) {
      case 'phys_projectile': return `المدى الحالي ${fmt(40.8*Math.sin(2*s*Math.PI/180))} م — الهدف على بعد 35 م`;
      case 'phys_circuits': return `التيار الحالي I = 12 ÷ ${s} = ${fmt(12/s)} أمبير`;
      case 'phys_measurement': return `${s} كيلومتر = ${s*1000} متر`;
      case 'math_derivative': return `عند x = ${s}: قيمة الدالة ${fmt(s*s)}، وميل المماس ${fmt(2*s)}`;
      case 'math_reflection': return `النقطة ${coord(s,extraVal)} وصورتها ${coord(s,-extraVal)}`;
      case 'math_limits': return s===1 ? 'عند x = 1 الدالة غير معرّفة (فجوة)، لكن النهاية عند الاقتراب تساوي 2' : `عند x = ${s}: قيمة الدالة f(x) = ${fmt(s+1)}، وتقترب من 2 كلما اقتربت x من 1`;
      case 'chem_isotopes': return `العدد الكتلي A = 6 + ${s} = ${6+s}، أي النظير ${sup(6+s)}C (الأساس ${sup(12)}C عند 6 نيوترونات)`;
      case 'chem_ph': return `الرقم الهيدروجيني ${s}، وتركيز أيونات الهيدروجين يساوي عشرة مرفوعة إلى ${sup(-s)} مول/لتر، ونقطة التعادل عند ${tempC}°C هي ${neutralPhAt(tempC)}`;
      case 'chem_bonds': return `فرق السالبية ${fmt(s)}: ${s>=1.7?'رابطة أيونية غالبًا':s>=0.4?'تساهمية قطبية':'تساهمية غير قطبية تقريبًا'} (حد 1.7 تقريبي لا قاطع؛ NaCl فرقه نحو 2.2)`;
      case 'bio_punnett': return `من ${s} ابنًا نتوقع حسابيًا: AA عدد ${fmt(s/4)}، وAa عدد ${fmt(s/2)}، وaa عدد ${fmt(s/4)} (توقع احتمالي لا وعد)`;
      case 'bio_photosynthesis': return `معدل الأكسجين ${Math.min(2*s,8)} فقاعة/دقيقة عند شدة ضوء ${s} وحدة نسبية${s>=4?' — ثبت المعدل رغم زيادة الضوء، فعامل آخر صار هو المحدد':''}`;
      case 'bio_scientific': return `متوسط نمو التجريبية ${fmt(1.5*s)} سم عند ضوء ${s}، مقابل متوسط الضابطة 1.5 سم عند ضوء 1`;
      case 'quant_percent': return `السعر الأصلي ٢٠٠ ريال، الزيادة ${ar(2*s)} ريال، والسعر الجديد ${ar(200+2*s)} ريال`;
      case 'quant_ratio': return `قيمة الجزء الواحد ${ar(s/5)}، نصيب الأول ${ar(2*s/5)} ونصيب الثاني ${ar(3*s/5)} من مجموع ${ar(s)}`;
      case 'quant_speed': return `السرعة المتوسطة ١٢٠ ÷ ${ar(s)} = ${ar(120/s)} كم/ساعة، وموضع السيارة بعد ساعة عند ${ar(120/s)} كم`;

      case 'phys_motion_graph': return `بعد ${s} ثوانٍ الموضع ${4*s} متر، وميل الخط 4 م/ث`;
      case 'phys_acceleration': return `بعد 4 ثوانٍ السرعة 2 + ${s} × 4 = ${2+4*s} م/ث`;
      case 'phys_newton': return `التسارع ${s} ÷ 2 = ${fmt(s/2)} م/ث²`;
      case 'math_functions': return `عند x = ${s}: المخرج f(x) = ${2*s+1}`;
      case 'math_trig': return `جيب الزاوية = ${s} ÷ 10 = ${fmt(s/10)}`;
      case 'math_sequences': return `الحد الخامس = 3 + 4 × ${s} = ${3+4*s}`;
      case 'chem_mole': return `الكتلة = ${s} × 44 = ${44*s} غرام`;
      case 'chem_gas': return `الضغط = 24 ÷ ${s} = ${fmt(24/s)} عند حجم ${s} لترات`;
      case 'chem_concentration': return `التركيز = ${s} ÷ 2 = ${fmt(s/2)} مول/لتر`;
      case 'bio_osmosis': return `تركيز خارجي ${s} مقابل خلية 3: ${s<3?'الماء يدخل فتنتفخ الخلية':s>3?'الماء يخرج فتنكمش الخلية':'لا حركة صافية للماء'}`;
      case 'bio_respiration': return `الطاقة التقريبية = ${s} × 30 = ${30*s} ATP`;
      case 'bio_population': return `صافي النمو = ${s} − 20 = ${s-20} لكل مئة فرد`;
      case 'quant_fractions': return `قيمة الأجزاء المظللة = ${ar(s)} × ٣ = ${ar(3*s)} من ٢٤`;
      case 'quant_divisibility': return `مجموع خانات ${ar(s)} يساوي ${ar(String(s).split('').reduce((a,c)=>a+Number(c),0))}، وهو من مضاعفات ٣`;
      case 'quant_mean': return `المتوسط = (٤ + ٦ + ٨ + ١٠ + ${ar(s)}) ÷ ٥ = ${ar((28+s)/5)}`;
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
        return (<svg viewBox="0 0 320 175" className={`${box} bg-amber-50/40`}>
          <rect x="80" y="38" width="190" height="88" rx="10" fill="none" stroke="#334155" strokeWidth="3" />
          <line x1="80" y1="62" x2="80" y2="102" stroke="#0f172a" strokeWidth="6" /><line x1="90" y1="72" x2="90" y2="92" stroke="#0f172a" strokeWidth="2.5" />
          <text x="66" y="66" textAnchor="middle" fontSize="13" fontWeight="900" fill="#dc2626" style={L}>+</text>
          <text x="66" y="106" textAnchor="middle" fontSize="13" fontWeight="900" fill="#2563eb" style={L}>−</text>
          <text x="40" y="87" textAnchor="middle" fontSize="11" fontWeight="800" fill="#0f172a" style={L}>12 V</text>
          <circle cx="175" cy="38" r={10 + glow * 13} fill={`rgba(250,204,21,${glow})`} stroke="#b45309" strokeWidth="2" />
          <text x="175" y="10" textAnchor="middle" fontSize="10" fontWeight="800" fill="#78350f">مصباح</text>
          <text x="185" y="88" textAnchor="middle" fontSize="11" fontWeight="700" fill="#334155">المقاومة الكلية تشمل المصباح</text>
          <text x="160" y="152" textAnchor="middle" fontSize="12" fontWeight="800" fill="#0f172a">{`المقاومة الكلية ${s} Ω — التيار ${fmt(cur)} أمبير`}</text>
          <text x="160" y="169" textAnchor="middle" fontSize="10" fontWeight="700" fill="#475569">لا مقاومة منفصلة في الدائرة</text>
        </svg>);
      }
      case 'phys_measurement': {
        return (<svg viewBox="0 0 320 145" className={`${box} bg-white`}>
          <text x="160" y="22" textAnchor="middle" fontSize="11" fontWeight="700" fill="#334155">مسطرة كيلومترات والشريط يبدأ من الصفر ويطابق التدريج</text>
          <line x1="30" y1="68" x2="290" y2="68" stroke="#334155" strokeWidth="2" />
          {[0,1,2,3,4,5].map((k) => (<g key={k}><line x1={30 + k * 52} y1="58" x2={30 + k * 52} y2="78" stroke="#334155" strokeWidth="2" /><text x={30 + k * 52} y="50" textAnchor="middle" fontSize="11" fontWeight="700" fill="#0f172a" style={L}>{k} km</text></g>))}
          <rect x="30" y="84" width={s * 52} height="18" fill="#059669" />
          <line x1={30 + s * 52} y1="80" x2={30 + s * 52} y2="106" stroke="#065f46" strokeWidth="3" />
          <text x="160" y="128" textAnchor="middle" fontSize="13" fontWeight="800" fill="#065f46" style={L}>{`${s} km × 1000 = ${s*1000} m`}</text>
        </svg>);
      }
      case 'math_derivative': {
        const xs = 62; const ys = 19.5; const ox = 55; const oy = 228;
        const px = ox + s * xs; const py = oy - s * s * ys;
        const dx = 0.55; const x1 = Math.max(s / 2, s - dx); const x2 = Math.min(s + dx, s + (10 - s * s) / (2 * s));
        const pts = Array.from({length: 22}, (_, i) => { const x = i * 0.15; return `${ox + x * xs},${oy - x * x * ys}`; }).join(' ');
        const runPx = 0.25 * xs; const risePx = (s / 2) * ys;
        return (<svg viewBox="0 0 320 262" className={`${box} bg-white`}>
          {[0,1,2,3].map((k)=>(<g key={k}><line x1={ox+k*xs} y1={oy} x2={ox+k*xs} y2={oy+6} stroke="#64748b" /><text x={ox+k*xs} y={oy+20} textAnchor="middle" fontSize="10" fill="#334155" style={L}>{k}</text></g>))}
          {[0,2,4,6,8,10].map((k)=>(<g key={k}><line x1={ox-6} y1={oy-k*ys} x2={ox} y2={oy-k*ys} stroke="#64748b" /><text x={ox-11} y={oy-k*ys+4} textAnchor="end" fontSize="10" fill="#334155" style={L}>{k}</text>
          <line x1={ox} y1={oy-k*ys} x2="285" y2={oy-k*ys} stroke="#eef2f7" /></g>))}
          <line x1={ox} y1={oy} x2="292" y2={oy} stroke="#94a3b8" strokeWidth="2" /><line x1={ox} y1="28" x2={ox} y2={oy} stroke="#94a3b8" strokeWidth="2" />
          <text x="290" y={oy-8} fontSize="11" fontWeight="800" fill="#334155" style={L}>x</text><text x={ox+8} y="24" fontSize="11" fontWeight="800" fill="#334155" style={L}>y</text>
          <polyline points={pts} fill="none" stroke="#2563eb" strokeWidth="3" />
          <line x1={ox+x1*xs} y1={oy-(s*s+2*s*(x1-s))*ys} x2={ox+x2*xs} y2={oy-(s*s+2*s*(x2-s))*ys} stroke="#dc2626" strokeWidth="3" />
          <path d={`M ${px} ${py} L ${px+runPx} ${py} L ${px+runPx} ${py-risePx} Z`} fill="rgba(220,38,38,0.10)" stroke="#dc2626" strokeWidth="1.5" strokeDasharray="4 3" />
          <text x={px+runPx/2} y={py+15} textAnchor="middle" fontSize="10" fontWeight="800" fill="#991b1b" style={L}>0.25</text>
          <text x={px+runPx+6} y={py-risePx/2+4} fontSize="10" fontWeight="800" fill="#991b1b" style={L}>{fmt(s/2)}</text>
          <circle cx={px} cy={py} r="6" fill="#dc2626" />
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
          <text x={px+11} y={pyTop<34?pyTop+20:pyTop-9} fontSize="11" fontWeight="800" fill="#1d4ed8" stroke="#ffffff" strokeWidth="3.5" paintOrder="stroke" style={L}>{coord(s,extraVal)}</text>
          <text x={px+11} y={pyBot+16} fontSize="11" fontWeight="800" fill="#92400e" stroke="#ffffff" strokeWidth="3.5" paintOrder="stroke" style={L}>{coord(s,-extraVal)}</text>
          <text x="296" y="72" fontSize="11" fontWeight="800" fill="#0f172a" style={L}>x</text>
          <text x="168" y="20" fontSize="11" fontWeight="800" fill="#0f172a" style={L}>y</text>
        </svg>);
      }
      case 'math_limits': {
        const sc=42; const ox=95; const oy=132; const px=ox+s*sc; const py=oy-(s+1)*sc;
        return (<svg viewBox="0 0 320 178" className={`${box} bg-white`}>
          {[0,1,2].map((k)=>(<g key={k}><line x1={ox+k*sc} y1={oy} x2={ox+k*sc} y2={oy+6} stroke="#64748b" /><text x={ox+k*sc} y={oy+20} textAnchor="middle" fontSize="10" fill="#334155" style={L}>{k}</text></g>))}
          {[0,1,2,3].map((k)=>(<g key={k}><line x1={ox-6} y1={oy-k*sc} x2={ox} y2={oy-k*sc} stroke="#64748b" /><text x={ox-11} y={oy-k*sc+4} textAnchor="end" fontSize="10" fill="#334155" style={L}>{k}</text></g>))}
          <line x1={ox} y1={oy} x2="300" y2={oy} stroke="#94a3b8" strokeWidth="2" /><line x1={ox} y1="10" x2={ox} y2={oy} stroke="#94a3b8" strokeWidth="2" />
          <text x="292" y={oy-8} fontSize="11" fontWeight="800" fill="#334155" style={L}>x</text><text x={ox+8} y="20" fontSize="11" fontWeight="800" fill="#334155" style={L}>y</text>
          <line x1={ox} y1={oy-sc} x2={ox+sc-9} y2={oy-2*sc+9} stroke="#2563eb" strokeWidth="3" /><line x1={ox+sc+9} y1={oy-2*sc-9} x2={ox+2*sc} y2={oy-3*sc} stroke="#2563eb" strokeWidth="3" />
          <circle cx={ox+sc} cy={oy-2*sc} r="7" fill="#ffffff" stroke="#dc2626" strokeWidth="3" />
          <circle cx={px} cy={py} r="6" fill="#059669" />
          <rect x="196" y="10" width="116" height="24" rx="6" fill="#ffffff" fillOpacity="0.94" />
          <text x="254" y="26" textAnchor="middle" fontSize="11" fontWeight="800" fill="#0f172a" style={L}>{`f(x) = x + 1 , x ≠ 1`}</text>
          <text x="160" y="170" textAnchor="middle" fontSize="10" fontWeight="700" fill="#991b1b">الفجوة عند (1, 2): الخط منقطع عندها، والاقتراب من الجهتين نحو 2</text>
        </svg>);
      }
      case 'chem_isotopes': {
        const pos=[[0,0],[20,0],[10,17],[-10,17],[-20,0],[-10,-17],[10,-17],[38,0],[24,30],[-8,37],[-35,15],[-35,-15],[-8,-37],[24,-30]];
        const parts=pos.slice(0,6+s).map((pt,i)=>({t:i<12&&i%2===0?'p':'n',x:pt[0],y:pt[1]}));
        return (<svg viewBox="0 0 320 150" className={`${box} bg-violet-50/50`}>
          <circle cx="105" cy="72" r="54" fill="none" stroke="#7c3aed" strokeWidth="2" strokeDasharray="5 4" />
          {parts.map((pt,i)=>(<g key={i}><circle cx={105+pt.x} cy={72+pt.y} r="8.5" fill={pt.t==='p'?'#dc2626':'#64748b'} stroke="#ffffff" strokeWidth="1" /><text x={105+pt.x} y={76+pt.y} textAnchor="middle" fontSize="9" fontWeight="800" fill="#fff" style={L}>{pt.t}</text></g>))}
          <text x="242" y="48" textAnchor="middle" fontSize="13" fontWeight="800" fill="#0f172a" style={L}>{`Z = 6 , N = ${s} , A = ${6+s}`}</text>
          <text x="242" y="76" textAnchor="middle" fontSize="15" fontWeight="900" fill="#065f46" style={L}>{`${sup(6+s)}C`}</text>
          <text x="242" y="98" textAnchor="middle" fontSize="11" fontWeight="700" fill="#334155">{`الأساس ${sup(12)}C عند ستة نيوترونات`}</text>
          <text x="242" y="120" textAnchor="middle" fontSize="11" fontWeight="700" fill="#334155">أحمر بروتون، رمادي نيوترون</text>
        </svg>);
      }
      case 'chem_ph': {
        const neutralPh = neutralPhAt(tempC); const hue = Math.round((s / 14) * 240);
        return (<div className="space-y-2">
          <svg viewBox="0 0 320 168" className={`${box} bg-white`}>
            <path d="M128 18 L136 92 Q160 104 184 92 L192 18" fill="none" stroke="#64748b" strokeWidth="3" />
            <path d="M133 45 L138 90 Q160 100 182 90 L187 45 Z" fill={`hsl(${hue} 85% 45%)`} />
            <text x="160" y="74" textAnchor="middle" fontSize="14" fontWeight="900" fill="#ffffff" style={L}>{`pH = ${s}`}</text>
            {[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14].map((v)=>(<g key={v}><rect x={18+v*20} y="116" width="19" height="10" fill={`hsl(${Math.round((v/14)*240)} 85% 45%)`} />{v%2===0?<text x={27.5+v*20} y="140" textAnchor="middle" fontSize="10" fontWeight="700" fill="#0f172a" style={L}>{v}</text>:null}</g>))}
            <text x="35" y="108" fontSize="10" fontWeight="800" fill="#b91c1c">حمضي</text>
            <text x="262" y="108" fontSize="10" fontWeight="800" fill="#1d4ed8">قاعدي</text>
            <line x1={27.5+neutralPh*20} y1="110" x2={27.5+neutralPh*20} y2="132" stroke="#059669" strokeWidth="3" />
            <text x={27.5+neutralPh*20} y="160" textAnchor="middle" fontSize="10" fontWeight="800" fill="#047857">{`علامة التعادل ${neutralPh}`}</text>
            <circle cx={27.5+s*20} cy="121" r="7" fill="#0f172a" stroke="#fff" strokeWidth="2" />
          </svg>
          <label className="block space-y-1 text-xs font-bold text-slate-800">
            <span className="flex items-center justify-between"><span>درجة الحرارة، وتغيّر نقطة التعادل</span><span className="font-mono text-emerald-800"><MixedText text={`${tempC}°C — التعادل ${neutralPh}`} /></span></span>
            <input type="range" data-testid="ph-temp-slider" dir="ltr" min={0} max={100} step={5} value={tempC} onChange={(e)=>{const val=Number(e.target.value);setTempC(val);setVisited((prev)=>(prev.includes(`t:${val}`)?prev:[...prev,`t:${val}`]));}} className="h-6 w-full cursor-pointer accent-emerald-600" />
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
          :(<g><ellipse cx="160" cy="70" rx="32" ry="20" fill="none" stroke="#2563eb" strokeWidth="2" strokeDasharray="4 3" /><circle cx={polar?170:160} cy="60" r="8" fill="#2563eb" /><circle cx={polar?170:160} cy="80" r="8" fill="#2563eb" /></g>)}
          <text x="160" y="132" textAnchor="middle" fontSize="12" fontWeight="800" fill="#0f172a">{ionic?'انتقال إلكترون كامل: رابطة أيونية':polar?'مشاركة غير متساوية: تساهمية قطبية':'مشاركة متساوية تمامًا: تساهمية غير قطبية'}</text>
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
        const bubblePos=[[228,124],[248,112],[230,100],[250,88],[232,76],[252,64],[236,52],[254,42]];
        return (<svg viewBox="0 0 320 160" className={`${box} bg-sky-50`}>
          <circle cx="42" cy="30" r={10+s*2} fill="#facc15" stroke="#d97706" strokeWidth="2" />
          <rect x="95" y="35" width="175" height="105" rx="8" fill="#bae6fd" fillOpacity="0.65" stroke="#0284c7" strokeWidth="3" />
          <path d="M155 138 C155 105 150 85 155 62" stroke="#166534" strokeWidth="5" fill="none" />
          <ellipse cx="130" cy="82" rx="26" ry="11" fill="#22c55e" transform="rotate(-25 130 82)" />
          <ellipse cx="182" cy="68" rx="26" ry="11" fill="#16a34a" transform="rotate(25 182 68)" />
          {bubblePos.slice(0,rate).map((pt,i)=>(<circle key={i} cx={pt[0]} cy={pt[1]} r="6" fill="#ffffff" stroke="#0369a1" strokeWidth="2" />))}
          <text x="182" y="154" textAnchor="middle" fontSize="11" fontWeight="800" fill="#065f46">{`نبات مائي — المعدل ${rate} فقاعة/دقيقة`}</text>
        </svg>);
      }
      case 'bio_scientific': {
        const gC=1.5; const gE=1.5*s; const pxCm=9;
        const group=(cx:number,g:number,title:string,mean:string)=>(<g>
          <circle cx={cx} cy="18" r={title.startsWith('ضابطة')?8:6+s*2} fill="#facc15" stroke="#d97706" strokeWidth="2" />
          {[-34,0,34].map((off,i)=>{const gv=Math.max(0.4,g+[-0.6,0,0.7][i]);return(<g key={i}>
            <path d={`M${cx+off} 124 L${cx+off} ${124-gv*pxCm}`} stroke="#166534" strokeWidth="4" />
            <ellipse cx={cx+off-12} cy={118-gv*pxCm} rx="14" ry="7" fill="#22c55e" transform={`rotate(-25 ${cx+off-12} ${118-gv*pxCm})`} />
            <ellipse cx={cx+off+12} cy={112-gv*pxCm} rx="14" ry="7" fill="#16a34a" transform={`rotate(25 ${cx+off+12} ${112-gv*pxCm})`} />
            <rect x={cx+off-16} y="124" width="32" height="12" rx="3" fill="#92400e" /></g>);})}
          <text x={cx} y="152" textAnchor="middle" fontSize="11" fontWeight="800" fill="#0f172a">{title}</text>
          <text x={cx} y="168" textAnchor="middle" fontSize="10" fontWeight="700" fill="#475569">{mean}</text></g>);
        return (<svg viewBox="0 0 320 178" className={`${box} bg-green-50/50`}>
          {group(80,gC,'ضابطة: ضوء 1',`متوسط النمو ${gC} سم`)}
          {group(240,gE,`تجريبية: ضوء ${s}`,`متوسط النمو ${fmt(gE)} سم`)}
        </svg>);
      }
      case 'quant_percent': {
        const price=200+2*s; const pxPerRiyal=0.75; const right=288;
        return (<svg viewBox="0 0 320 152" className={`${box} bg-white`}>
          <rect x={right-200*pxPerRiyal} y="30" width={200*pxPerRiyal} height="24" rx="8" fill="#cbd5e1" />
          <text x={right-100*pxPerRiyal} y="46" textAnchor="middle" fontSize="12" fontWeight="900" fill="#0f172a">الأصلي ٢٠٠ ريال</text>
          <rect x={right-price*pxPerRiyal} y="66" width={price*pxPerRiyal} height="24" rx="8" fill="#059669" />
          <text x={right-(price/2)*pxPerRiyal} y="82" textAnchor="middle" fontSize="12" fontWeight="900" fill="#ffffff">{`الجديد ${ar(price)} ريال (+${ar(2*s)})`}</text>
          {[0,100,200,300].map((val)=>(<g key={val}><line x1={right-val*pxPerRiyal} y1="98" x2={right-val*pxPerRiyal} y2="106" stroke="#64748b" strokeWidth="2" />
          <text x={right-val*pxPerRiyal} y="120" textAnchor="middle" fontSize="10" fontWeight="700" fill="#334155">{ar(val)}</text></g>))}
          <text x="160" y="140" textAnchor="middle" fontSize="11" fontWeight="700" fill="#334155">الشريطان ينتهيان عند الصفر يمينًا وطولهما متناسب مع السعر بالريال</text>
        </svg>);
      }
      case 'quant_ratio': {
        const partW=52;
        return (<svg viewBox="0 0 320 145" className={`${box} bg-white`}>
          <text x={290-partW} y="26" textAnchor="middle" fontSize="12" fontWeight="900" fill="#1d4ed8">الأول: جزآن</text>
          <path d={`M ${290-2*partW+3} 44 L ${290-2*partW+3} 36 L 287 36 L 287 44`} fill="none" stroke="#1d4ed8" strokeWidth="2" />
          <text x={290-3.5*partW} y="26" textAnchor="middle" fontSize="12" fontWeight="900" fill="#92400e">الثاني: ثلاثة أجزاء</text>
          <path d={`M 33 44 L 33 36 L ${290-2*partW-3} 36 L ${290-2*partW-3} 44`} fill="none" stroke="#92400e" strokeWidth="2" />
          {[0,1,2,3,4].map((i)=>(<rect key={i} x={290-(i+1)*partW} y="50" width={partW-3} height="34" rx="6" fill={i<2?'#2563eb':'#f59e0b'} />))}
          <text x="160" y="114" textAnchor="middle" fontSize="12" fontWeight="800" fill="#0f172a">{`المجموع ${ar(s)}: قيمة الجزء ${ar(s/5)}، الأول ${ar(2*s/5)} والثاني ${ar(3*s/5)}`}</text>
          <text x="160" y="133" textAnchor="middle" fontSize="10" fontWeight="700" fill="#475569">خمسة أجزاء متساوية تمامًا، والأول يمينًا</text>
        </svg>);
      }
      case 'quant_speed': {
        const v=120/s; const x0=40; const pxPerKm=220/120; const carCx=x0+v*pxPerKm;
        return (<svg viewBox="0 0 320 194" className={`${box} bg-sky-50`}>
          <rect x="20" y="102" width="280" height="26" rx="6" fill="#334155" />
          {[0,1,2,3,4,5].map((i)=>(<rect key={i} x={34+i*46} y="113" width="24" height="4" fill="#facc15" />))}
          {[0,60,120].map((km)=>(<g key={km}><line x1={x0+km*pxPerKm} y1="94" x2={x0+km*pxPerKm} y2="136" stroke="#059669" strokeWidth="2" strokeDasharray="4 3" />
          <text x={x0+km*pxPerKm} y="150" textAnchor="middle" fontSize="10" fontWeight="800" fill="#047857">{`${ar(km)} كم`}</text></g>))}
          <g transform={`translate(${carCx-26} 66)`}><rect x="0" y="14" width="52" height="18" rx="7" fill="#dc2626" /><rect x="10" y="2" width="30" height="16" rx="6" fill="#f87171" /><circle cx="13" cy="34" r="7" fill="#0f172a" /><circle cx="40" cy="34" r="7" fill="#0f172a" /></g>
          <rect x="105" y="12" width="110" height="30" rx="8" fill="#0f172a" />
          <text x="160" y="32" textAnchor="middle" fontSize="12" fontWeight="900" fill="#ffffff">عداد المسافة: ١٢٠ كم</text>
          <text x="160" y="168" textAnchor="middle" fontSize="11" fontWeight="700" fill="#334155">{`مركز السيارة بعد ساعة عند ${ar(v)} كم`}</text>
          <text x="160" y="186" textAnchor="middle" fontSize="11" fontWeight="700" fill="#334155">{`السرعة ${ar(v)} كم/ساعة، والزمن الكلي ${ar(s)} ساعة`}</text>
        </svg>);
      }

      case 'phys_motion_graph': { const x=50+s*44; const y=140-16*s; return (<svg viewBox="0 0 320 175" className={`${box} bg-sky-50`}><line x1="50" y1="140" x2="290" y2="140" stroke="#334155" strokeWidth="2"/><line x1="50" y1="140" x2="50" y2="25" stroke="#334155" strokeWidth="2"/>{[0,1,2,3,4,5].map((k)=>(<g key={k}><line x1={50+k*44} y1="140" x2={50+k*44} y2="146" stroke="#64748b"/><text x={50+k*44} y="160" textAnchor="middle" fontSize="9" style={L}>{k}</text><text x="42" y={144-k*16} textAnchor="end" fontSize="9" style={L}>{k*4}</text></g>))}<line x1="50" y1="140" x2="270" y2="60" stroke="#2563eb" strokeWidth="3"/><circle cx={x} cy={y} r="7" fill="#dc2626"/><text x="285" y="158" textAnchor="middle" fontSize="11" fontWeight="800">الزمن (ث)</text><text x="28" y="30" fontSize="11" fontWeight="800">الموضع (م)</text><text x="170" y="45" textAnchor="middle" fontSize="12" fontWeight="900" fill="#1d4ed8">الميل = السرعة 4 م/ث</text><text x="160" y="168" textAnchor="middle" fontSize="11" fontWeight="700">{`عند ${s} ثوانٍ: الموضع ${4*s} متر`}</text></svg>); }
      case 'phys_acceleration': { const pos=[0,1,2,3,4].map((tt)=>25+(2*tt+0.5*s*tt*tt)*5); return (<svg viewBox="0 0 320 160" className={`${box} bg-sky-50`}><rect x="15" y="105" width="290" height="14" fill="#cbd5e1"/>{pos.map((x,i)=>(<g key={i}><rect x={x} y="78" width="34" height="20" rx="6" fill="#2563eb"/><circle cx={x+9} cy="102" r="6" fill="#0f172a"/><circle cx={x+26} cy="102" r="6" fill="#0f172a"/><text x={x+17} y="68" textAnchor="middle" fontSize="10" fontWeight="800">{i} ث</text></g>))}<text x="160" y="140" textAnchor="middle" fontSize="11" fontWeight="800">{`مواضع العربة كل ثانية — السرعة النهائية ${2+4*s} م/ث`}</text></svg>); }
      case 'phys_newton': { const len=s*8; return (<svg viewBox="0 0 320 160" className={`${box} bg-amber-50`}><line x1="20" y1="120" x2="300" y2="120" stroke="#334155" strokeWidth="3"/><rect x="130" y="70" width="60" height="50" rx="6" fill="#d97706"/><text x="160" y="100" textAnchor="middle" fontSize="12" fontWeight="900" fill="#fff">2 كجم</text><line x1="190" y1="95" x2={190+len} y2="95" stroke="#dc2626" strokeWidth="5"/><path d={`M ${190+len} 95 l -12 -7 v 14 z`} fill="#dc2626"/><text x="160" y="45" textAnchor="middle" fontSize="12" fontWeight="900" fill="#b91c1c">{`القوة ${s} نيوتن`}</text><text x="160" y="145" textAnchor="middle" fontSize="11" fontWeight="800">{`التسارع ${fmt(s/2)} م/ث² على سطح أملس`}</text></svg>); }
      case 'math_functions': { const x=70+s*36; const y=145-(2*s+1)*10; return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`}><line x1="60" y1="145" x2="290" y2="145" stroke="#334155" strokeWidth="2"/><line x1="60" y1="145" x2="60" y2="20" stroke="#334155" strokeWidth="2"/><line x1="70" y1="135" x2="250" y2="35" stroke="#7c3aed" strokeWidth="3"/><circle cx={x} cy={y} r="7" fill="#dc2626"/><text x="175" y="28" textAnchor="middle" fontSize="12" fontWeight="900" fill="#6d28d9" style={L}>f(x) = 2x + 1</text><text x="285" y="162" fontSize="11" fontWeight="800">x</text><text x="160" y="168" textAnchor="middle" fontSize="11" fontWeight="800">{`مدخل ${s} يعطي مخرجًا ${2*s+1}`}</text></svg>); }
      case 'math_trig': { const h=s*14; const adj=Math.sqrt(100-s*s)*14; const bx=250-adj; return (<svg viewBox="0 0 320 175" className={`${box} bg-teal-50`}><path d={`M ${bx} 140 L 250 140 L 250 ${140-h} Z`} fill="#99f6e4" stroke="#0f766e" strokeWidth="3"/><rect x="232" y="122" width="18" height="18" fill="none" stroke="#0f766e" strokeWidth="2"/><text x="160" y="122" textAnchor="middle" fontSize="11" fontWeight="900" fill="#115e59">الوتر 10</text><text x="272" y={140-h/2} fontSize="11" fontWeight="900" fill="#115e59">{`المقابل ${s}`}</text><text x="160" y="165" textAnchor="middle" fontSize="11" fontWeight="800">{`جيب الزاوية = ${s} ÷ 10 = ${fmt(s/10)}`}</text></svg>); }
      case 'math_sequences': { const terms=[0,1,2,3,4].map((i)=>3+i*s); return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`}>{terms.map((v,i)=>(<g key={i}><rect x={35+i*56} y={145-v*5} width="42" height={v*5} rx="5" fill={i===4?'#7c3aed':'#c4b5fd'}/><text x={56+i*56} y={138-v*5} textAnchor="middle" fontSize="11" fontWeight="900">{v}</text><text x={56+i*56} y="162" textAnchor="middle" fontSize="10" fontWeight="700">{`الحد ${i+1}`}</text></g>))}<text x="160" y="20" textAnchor="middle" fontSize="11" fontWeight="800">{`كل درجة تزيد ${s}`}</text></svg>); }
      case 'chem_mole': { return (<svg viewBox="0 0 320 165" className={`${box} bg-emerald-50`}>{[0,1,2,3,4].slice(0,s).map((i)=>(<g key={i}><rect x={35+i*56} y="55" width="46" height="55" rx="8" fill="#059669"/><text x={58+i*56} y="88" textAnchor="middle" fontSize="11" fontWeight="900" fill="#fff">CO₂</text><text x={58+i*56} y="128" textAnchor="middle" fontSize="10" fontWeight="800">44 غ</text></g>))}<line x1="30" y1="140" x2="290" y2="140" stroke="#334155" strokeWidth="3"/><text x="160" y="35" textAnchor="middle" fontSize="12" fontWeight="900">{`${s} مول — الكتلة الكلية ${44*s} غرام`}</text></svg>); }
      case 'chem_gas': { const w=s*16; const dots=Array.from({length:18},(_,i)=>({x:75+(i%6)*(w/6),y:55+Math.floor(i/6)*28})); return (<svg viewBox="0 0 320 170" className={`${box} bg-cyan-50`}><rect x="65" y="40" width={w} height="95" fill="#cffafe" stroke="#0891b2" strokeWidth="3"/><rect x={65+w} y="32" width="16" height="111" fill="#475569"/>{dots.map((d,i)=>(<circle key={i} cx={d.x} cy={d.y} r="5" fill="#0284c7"/>))}<text x="160" y="25" textAnchor="middle" fontSize="12" fontWeight="900">{`الحجم ${s} لترات — الضغط ${fmt(24/s)}`}</text><text x="160" y="158" textAnchor="middle" fontSize="11" fontWeight="800">حرارة ثابتة: الضغط في الحجم يساوي 24 دائمًا</text></svg>); }
      case 'chem_concentration': { const dots=Array.from({length:s*5},(_,i)=>({x:85+(i%5)*36,y:55+Math.floor(i/5)*24})); return (<svg viewBox="0 0 320 170" className={`${box} bg-emerald-50`}><path d="M70 35 L85 140 L235 140 L250 35" fill="#d1fae5" stroke="#059669" strokeWidth="3"/>{dots.map((d,i)=>(<circle key={i} cx={d.x} cy={d.y} r="6" fill="#047857"/>))}<text x="160" y="25" textAnchor="middle" fontSize="12" fontWeight="900">{`${s} مول في لترين`}</text><text x="160" y="162" textAnchor="middle" fontSize="11" fontWeight="800">{`التركيز ${fmt(s/2)} مول/لتر`}</text></svg>); }
      case 'bio_osmosis': { const r=s<3?52:s>3?34:43; return (<svg viewBox="0 0 320 175" className={`${box} bg-lime-50`}><rect x="45" y="30" width="230" height="115" rx="14" fill="#dbeafe" stroke="#2563eb" strokeWidth="2"/><circle cx="160" cy="88" r={r} fill="#bbf7d0" stroke="#16a34a" strokeWidth="3"/><circle cx="160" cy="88" r="12" fill="#16a34a"/><text x="160" y="22" textAnchor="middle" fontSize="12" fontWeight="900">{`تركيز خارجي ${s} — تركيز الخلية 3`}</text><text x="160" y="165" textAnchor="middle" fontSize="11" fontWeight="800">{s<3?'الماء يدخل: تنتفخ الخلية':s>3?'الماء يخرج: تنكمش الخلية':'لا حركة صافية للماء'}</text></svg>); }
      case 'bio_respiration': { return (<svg viewBox="0 0 320 170" className={`${box} bg-orange-50`}><ellipse cx="105" cy="85" rx="72" ry="45" fill="#fed7aa" stroke="#ea580c" strokeWidth="3"/><path d="M45 85 q20 -28 40 0 q20 28 40 0 q20 -28 40 0" fill="none" stroke="#ea580c" strokeWidth="3"/><text x="105" y="150" textAnchor="middle" fontSize="11" fontWeight="900">الميتوكوندريا</text>{Array.from({length:s},(_,i)=>(<g key={i}><circle cx={215+(i%3)*34} cy={55+Math.floor(i/3)*42} r="14" fill="#f59e0b"/><text x={215+(i%3)*34} y={59+Math.floor(i/3)*42} textAnchor="middle" fontSize="9" fontWeight="900" fill="#fff">30</text></g>))}<text x="245" y="25" textAnchor="middle" fontSize="11" fontWeight="900">ATP تقريبًا</text><text x="245" y="150" textAnchor="middle" fontSize="11" fontWeight="800">{`المجموع ${30*s}`}</text></svg>); }
      case 'bio_population': { return (<svg viewBox="0 0 320 170" className={`${box} bg-green-50`}><rect x={290-s*4} y="40" width={s*4} height="28" rx="7" fill="#16a34a"/><rect x="210" y="85" width="80" height="28" rx="7" fill="#dc2626"/><text x="285" y="32" textAnchor="end" fontSize="11" fontWeight="900" fill="#166534">{`الولادات ${s}`}</text><text x="285" y="80" textAnchor="end" fontSize="11" fontWeight="900" fill="#991b1b">الوفيات 20</text><text x="160" y="145" textAnchor="middle" fontSize="12" fontWeight="900">{`صافي النمو ${s-20} لكل مئة فرد`}</text></svg>); }
      case 'quant_fractions': { return (<svg viewBox="0 0 320 155" className={`${box} bg-white`}>{[0,1,2,3,4,5,6,7].map((i)=>(<g key={i}><rect x={290-(i+1)*33} y="45" width="30" height="42" rx="5" fill={i<s?'#2563eb':'#e2e8f0'}/><text x={305-(i+1)*33} y="71" textAnchor="middle" fontSize="11" fontWeight="900" fill={i<s?'#fff':'#334155'}>٣</text></g>))}<text x="160" y="30" textAnchor="middle" fontSize="12" fontWeight="900">الكل ٢٤ مقسم ثمانية أجزاء قيمة كل جزء ٣</text><text x="160" y="122" textAnchor="middle" fontSize="12" fontWeight="900">{`المظلل ${ar(s)} أجزاء قيمتها ${ar(3*s)}`}</text></svg>); }
      case 'quant_divisibility': { const digs=String(s).split(''); const sum=digs.reduce((a,c)=>a+Number(c),0); return (<svg viewBox="0 0 320 160" className={`${box} bg-white`}>{digs.map((d,i)=>(<g key={i}><rect x={105+i*62} y="35" width="52" height="62" rx="10" fill="#fef3c7" stroke="#d97706" strokeWidth="2"/><text x={131+i*62} y="76" textAnchor="middle" fontSize="26" fontWeight="900">{ar(Number(d))}</text></g>))}<text x="160" y="128" textAnchor="middle" fontSize="12" fontWeight="900">{`مجموع الخانات ${ar(sum)} — من مضاعفات ٣ فيقبل العدد القسمة على ٣`}</text></svg>); }
      case 'quant_mean': { const vals=[4,6,8,10,s]; const mean=(28+s)/5; return (<svg viewBox="0 0 320 175" className={`${box} bg-white`}>{vals.map((v,i)=>(<g key={i}><rect x={35+i*56} y={145-v*6} width="42" height={v*6} rx="5" fill={i===4?'#dc2626':'#93c5fd'}/><text x={56+i*56} y={138-v*6} textAnchor="middle" fontSize="11" fontWeight="900">{ar(v)}</text></g>))}<line x1="25" y1={145-mean*6} x2="300" y2={145-mean*6} stroke="#059669" strokeWidth="3" strokeDasharray="7 4"/><text x="160" y="22" textAnchor="middle" fontSize="12" fontWeight="900" fill="#047857">{`خط المتوسط ${ar(mean)}`}</text><text x="160" y="168" textAnchor="middle" fontSize="11" fontWeight="800">الأعمدة متناسبة مع قيمها</text></svg>); }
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
        <span className="flex items-center gap-1.5"><span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-extrabold text-emerald-800">{lab.section}</span>{stage === 'complete' ? <span data-testid="surgical-detail-badge-done" className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-extrabold text-emerald-900"><CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />مكتمل الآن</span> : persistedCompleted ? <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-extrabold text-slate-700">أكملته سابقًا — هذه محاولة جديدة</span> : null}</span>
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
        <MixedText text={lab.scene} />
      </h1>
      <Link
        to={`/dashboard?lab=${encodeURIComponent(lab.id)}&track=${lab.section === 'QUANT' ? 'gat' : 'tahsili'}&stage=foundation`}
        state={{ fromInApp: true, returnTo: `/labs/${encodeURIComponent(lab.id)}`, returnLabel: 'العودة إلى المختبر' }}
        data-testid="surgical-capsule-link"
        className="inline-flex items-center gap-1 text-xs font-bold text-emerald-800 underline hover:text-emerald-950"
      >
        الانتقال إلى كبسولة المهارة
      </Link>

      {/* Stage 1: Prediction ONLY visible initially */}
      <div data-testid="surgical-stage-prediction" className="space-y-2 rounded-2xl border border-amber-200 bg-amber-50/70 p-3.5">
        <div className="text-xs font-extrabold text-amber-900">1. التوقع</div>
        <p className="text-sm font-black text-slate-900"><MixedText text={lab.predictionPrompt} /></p>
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
              <MixedText text={opt} />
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
          {lab.id === 'math_derivative' ? (
            <p className="text-center text-xs font-extrabold text-slate-800"><bdi dir="ltr">y = x² , x = {sliderVal}</bdi>{' — الميل = الارتفاع ÷ التقدم'}</p>
          ) : null}
          <label className="block space-y-1.5">
            <span className="flex items-center justify-between text-xs font-bold text-slate-800">
              <span><MixedText text={lab.sliderLabel} /></span>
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
                setVisited((prev) => (prev.includes(`m:${v}`) ? prev : [...prev, `m:${v}`]));
              }}
              dir="ltr" className="h-7 w-full cursor-pointer accent-emerald-600"
            />
          </label>
          {lab.id === 'math_reflection' ? (
            <label className="block space-y-1.5">
              <span className="flex items-center justify-between text-xs font-bold text-slate-800"><span>إحداثي y للنقطة</span><bdi dir="ltr" className="rounded bg-white px-2 py-0.5 font-mono text-emerald-800">{extraVal}</bdi></span>
              <input type="range" min={-4} max={4} step={1} value={extraVal} dir="ltr" onChange={(e)=>{const val=Number(e.target.value);setExtraVal(val);setVisited((prev)=>(prev.includes(`y:${val}`)?prev:[...prev,`y:${val}`]));}} className="h-7 w-full cursor-pointer accent-emerald-600" />
            </label>
          ) : null}
          <p role="status" className="rounded-lg border border-emerald-200 bg-white px-3 py-2 text-xs font-extrabold text-emerald-950"><MixedText text={readout} /></p>
          <p className="text-xs font-semibold text-slate-600"><MixedText text={captionDyn} /></p>
          {stage === 'scene' && !explored ? (
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900">استكشف أولًا: حرّك المنزلق إلى ٣ قيم مختلفة على الأقل قبل التحقق (جرّبت {visited.length} من ٣).</p>
          ) : null}
          {explored && stage === 'scene' ? (
            <button
              type="button"
              onClick={() => { setCheckSnapshot(dyn); setCheckPick(null); setCheckCorrect(false); setStage('check'); }}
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
          <p className="text-sm font-black text-slate-900"><MixedText text={checkPromptDyn} /></p>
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
                <MixedText text={opt} />
              </button>
            ))}
          </div>
          {checkPick !== null ? (
            <p role="status" className={`rounded-lg px-3 py-2 text-xs font-bold ${checkCorrect ? 'bg-emerald-100 text-emerald-950' : 'bg-rose-50 text-rose-900'}`}>
              <MixedText text={checkCorrect ? `إجابة صحيحة. ${lab.rule}` : 'إجابة غير صحيحة. راجع قراءة المشهد والقيم المعروضة، ثم جرّب مرة أخرى — الخيارات ما زالت مفتوحة.'} />
            </p>
          ) : null}
        </div>
      ) : null}

      {/* Stage 4: Rule + Distinct Trap */}
      {showRuleTrap ? (
        <div data-testid="surgical-stage-rule" className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3 text-xs">
            <div className="font-extrabold text-emerald-900">4. القاعدة</div>
            <p className="mt-1 font-bold text-slate-800"><MixedText text={lab.id === 'chem_ph' ? phRuleAr(tempC) : lab.rule} /></p>
          </div>
          <div className="rounded-xl border border-rose-200 bg-rose-50/60 p-3 text-xs">
            <div className="font-extrabold text-rose-900">الفخ الشائع</div>
            <p className="mt-1 font-bold text-slate-800"><MixedText text={lab.trap} /></p>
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
          <p className="font-bold text-slate-800"><MixedText text={lab.id === 'chem_ph' ? `${phRuleAr(tempC)} الماء المتعادل الساخن ليس حمضياً. ${lab.summary}` : lab.summary} /></p>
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
          <p className="text-sm font-black text-slate-900"><MixedText text={lab.transferPrompt} /></p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {transferShuffled.options.map((opt) => (
              <button
                key={opt}
                type="button"
                disabled={stage === 'complete'}
                onClick={() => {
                  setTransferPick(opt);
                  if (opt === lab.transferCorrect) {
                    markLabCompleted(lab.id); setPersistedCompleted(true); setStage('complete'); onComplete?.(lab.id);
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
                <MixedText text={opt} />
              </button>
            ))}
          </div>
          {transferPick !== null ? (
            <p role="status" className={`rounded-lg px-3 py-2 text-xs font-bold ${transferPick === lab.transferCorrect ? 'bg-emerald-100 text-emerald-950' : 'bg-rose-50 text-rose-900'}`}>
              <MixedText text={transferPick === lab.transferCorrect ? `إجابة صحيحة. ${lab.id === 'math_limits' ? 'حلّل البسط: (x² − 9) / (x − 3) تساوي x + 3 عدا عند x = 3، وعند الاقتراب من 3 تقترب القيمة من 6، فالنهاية 6.' : lab.id === 'chem_ph' ? 'الفرق بين درجتي الليمون 2 والخل 3 درجة واحدة، وكل درجة عشرة أضعاف، فتركيز أيونات الهيدروجين في الليمون أكبر عشر مرات.' : lab.summary}` : 'إجابة غير صحيحة. طبّق القاعدة نفسها على الموقف الجديد وجرّب مرة أخرى.'} />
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
