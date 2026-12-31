import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, RotateCcw } from 'lucide-react';
import type { SurgicalSampleLab } from './surgicalSamples.data';
import { classifyPh, neutralPhAt, phRuleAr } from './labIdentity';
import { markLabCompleted, readCompletedLabs, shuffleOptionsDeterministic } from './cleanLabs';

interface SurgicalSampleLabViewProps {
  lab: SurgicalSampleLab & { titleAr?: string };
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
  useEffect(()=>{ if(completed || readCompletedLabs().includes(lab.id)) setPersistedCompleted(true); },[completed,lab.id,stage]);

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

      case 'phys_friction': { const f=s>=50?20:s+10; const fr=Math.min(f,40); return {prompt:`سؤال جديد: وزن 100 نيوتن وأقصى احتكاك ساكن 40 نيوتن وقوة دفع ${f} نيوتن، فما قوة الاحتكاك؟`,options:[u(fr,'نيوتن'),u(100,'نيوتن'),u(fr===40?10:40,'نيوتن')],correct:u(fr,'نيوتن')}; }
      case 'phys_work': { const f=s>=50?30:s+20; return {prompt:`سؤال جديد: قوة ${f} نيوتن أزاحت جسمًا 5 أمتار باتجاهها، فما الشغل؟`,options:[u(5*f,'جول'),u(f+5,'جول'),u(f/5,'جول')],correct:u(5*f,'جول')}; }
      case 'phys_energy': { const h=s===5?2:s+2; return {prompt:`سؤال جديد: كتلة 2 كجم على ارتفاع ${h} متر والجاذبية 10 م/ث²، فما طاقة وضعها؟`,options:[u(20*h,'جول'),u(2*h,'جول'),u(10*h,'جول')],correct:u(20*h,'جول')}; }
      case 'math_logic': { const row=s===4?1:s+1; const vals=[['صادق','صادق','صادقة'],['صادق','كاذب','كاذبة'],['كاذب','صادق','صادقة'],['كاذب','كاذب','صادقة']][row-1]; return {prompt:`سؤال جديد: مقدم ${vals[0]} وتالٍ ${vals[1]}، فما قيمة صدق العبارة الشرطية؟`,options:['صادقة','كاذبة','لا تحدد'],correct:vals[2]}; }
      case 'math_exponents': { const n=s===5?2:s+2; return {prompt:`سؤال جديد: ما قيمة 2 مرفوعة إلى الأس ${n}؟`,options:[fmt(2**n),fmt(2*n===2**n?2**n+2:2*n),fmt(n*n===2**n?2**n+6:n*n)],correct:fmt(2**n)}; }
      case 'math_equations': { const a=s===5?2:s+2; const k=s===5?4:s+1; return {prompt:`سؤال جديد: إذا كان ${a}x + 4 = ${k*a+4}، فما قيمة x؟`,options:[fmt(k),fmt(k+2),fmt(a*k)],correct:fmt(k)}; }
      case 'chem_periodic': { const z=s>=18?11:s+5; const per=z<=2?'الدورة الأولى':z<=10?'الدورة الثانية':'الدورة الثالثة'; return {prompt:`سؤال جديد: عنصر عدده الذري ${z}، ففي أي دورة يقع؟`,options:['الدورة الأولى','الدورة الثانية','الدورة الثالثة'],correct:per}; }
      case 'chem_trends': { const z=s>=8?s-4:s+3; const radii:Record<number,number>={3:152,4:112,5:88,6:77,7:75,8:73,9:72,10:69}; return {prompt:`سؤال جديد: ما نصف قطر ذرة العدد الذري ${z} في الدورة الثانية تقريبًا بوحدة بيكومتر؟`,options:[fmt(radii[z]),fmt(radii[z]+40),fmt(Math.max(50,radii[z]-20))],correct:fmt(radii[z])}; }
      case 'chem_yield': { const a=s>=50?20:s===30?10:s+20; return {prompt:`سؤال جديد: مردود فعلي ${a} غرامًا ونظري 50 غرامًا، فما نسبة المردود؟`,options:[`${2*a}٪`,`${100-2*a}٪`,'50٪'],correct:`${2*a}٪`}; }
      case 'bio_cell': { const names=['النواة','الميتوكوندريا','الريبوسوم','جهاز جولجي','الفجوة']; const funcs=['التحكم والوراثة','إنتاج الطاقة','صنع البروتين','تغليف البروتينات وشحنها','تخزين الماء والمواد']; const i=(s%5); return {prompt:`سؤال جديد: ما وظيفة ${names[i]}؟`,options:[funcs[i],funcs[(i+1)%5],funcs[(i+2)%5]],correct:funcs[i]}; }
      case 'bio_ecology': { const e=s>=5000?2000:s+2000; return {prompt:`سؤال جديد: طاقة المنتجات ${e} وحدة، فكم يصل تقريبًا إلى آكلات اللحوم بعد مستويين؟`,options:[u(e/100,'وحدة'),u(e/10,'وحدة'),u(e,'وحدة')],correct:u(e/100,'وحدة')}; }
      case 'bio_biomes': { const r=s>=300?10:s+100; const b=r<25?'صحراء':r<200?'مراعٍ عشبية':'غابة'; return {prompt:`سؤال جديد: أمطار سنوية ${r} سنتيمترًا وحرارة معتدلة، فما المنطقة الحيوية المرجحة؟`,options:['صحراء','مراعٍ عشبية','غابة'],correct:b}; }
      case 'quant_rounding': { const n=s>=1290?1220:s+30; const r=n>=1250?1300:1200; return {prompt:`سؤال جديد: ما تقريب العدد ${ar(n)} إلى أقرب مئة؟`,options:[ar(r),ar(r===1300?1200:1300),ar(n)],correct:ar(r)}; }
      case 'quant_currency': { const d=s>=50?20:s+20; return {prompt:`سؤال جديد: كم ريالًا تساوي ${ar(d)} دولارًا إذا كان الدولار ٣٫٧٥ ريال؟`,options:[`${ar(3.75*d)} ريال`,`${ar(d+3.75)} ريال`,`${ar(d/3.75)} ريال`],correct:`${ar(3.75*d)} ريال`}; }
      case 'quant_work_age': { const w=s>=6?3:s+2; return {prompt:`سؤال جديد: عمل يحتاج ١٢ يوم عمل، فكم يومًا يحتاج مع ${ar(w)} عمال بالمعدل نفسه؟`,options:[`${ar(12/w)} أيام`,`${ar(12*w)} يوم`,`${ar(12-w)} أيام`],correct:`${ar(12/w)} أيام`}; }

      case 'phys_momentum': { const m=s===5?4:s+2; return {prompt:`سؤال جديد: عربة كتلتها ${m} كجم وسرعتها 4 م/ث، فما زخمها؟`,options:[u(4*m,'كجم·م/ث'),u(m+4,'كجم·م/ث'),u(m,'كجم·م/ث')],correct:u(4*m,'كجم·م/ث')}; }
      case 'phys_impulse': { const tt=s===5?4:s+2; return {prompt:`سؤال جديد: قوة 10 نيوتن أثرت ${tt} ثوانٍ، فما الدفع؟`,options:[u(10*tt,'نيوتن·ث'),u(10+tt,'نيوتن·ث'),u(tt,'نيوتن·ث')],correct:u(10*tt,'نيوتن·ث')}; }
      case 'phys_circular': { const v=s===5?15:s>=15?5:s+5; return {prompt:`سؤال جديد: جسم سرعته ${v} م/ث في مسار نصف قطره 5 أمتار، فما تسارعه المركزي؟`,options:[u(v*v/5,'م/ث²'),u(v/5,'م/ث²'),u(v*v,'م/ث²')],correct:u(v*v/5,'م/ث²')}; }
      case 'math_linear_programming': { const x=s>=10?2:s+4; const y=10-x; return {prompt:`سؤال جديد: على الحد x + y = 10 عند x = ${x}، فما قيمة الدالة 3x + 2y؟`,options:[fmt(3*x+2*y),fmt(x+y),fmt(2*x+3*y===3*x+2*y?3*x+2*y+4:2*x+3*y)],correct:fmt(3*x+2*y)}; }
      case 'math_polygons': { const n=s>=8?6:s+2; return {prompt:`سؤال جديد: ما مجموع الزوايا الداخلية لمضلع عدد أضلاعه ${n}؟`,options:[`${(n-2)*180}°`,`${n*180}°`,'360°'],correct:`${(n-2)*180}°`}; }
      case 'math_circle': { const r=s===5?4:s+2; return {prompt:`سؤال جديد: دائرة نصف قطرها ${r} سم، فما محيطها تقريبًا؟`,options:[u(2*3.14*r,'سم'),u(3.14*r,'سم'),u(3.14*r*r,'سم')],correct:u(2*3.14*r,'سم')}; }
      case 'chem_states': { const tt=s>=110?50:s+60; const st=tt<0?'صلب':tt<100?'سائل':'غاز'; return {prompt:`سؤال جديد: ماء عند حرارة ${tt}°C وضغط جوي عادي، فما حالته؟`,options:['صلب','سائل','غاز'],correct:st}; }
      case 'chem_colligative': { const m=s>=3?2:s+2; return {prompt:`سؤال جديد: محلول ملح NaCl مولاليته ${m} مول/كجم، ومعامل فانت هوف i = 2، وثابت الانخفاض 1.86، فما درجة تجمد المحلول؟`,options:[`${fmt(-2*1.86*m)}°`,`${fmt(-1.86*m)}°`,`${fmt(2*1.86*m)}°`],correct:`${fmt(-2*1.86*m)}°`}; }
      case 'chem_rate': { const tt=s>=60?40:s+20; const r=2**((tt-20)/10); return {prompt:`سؤال جديد: سرعة تفاعل عند 20° تساوي 1 وتتضاعف كل 10 درجات، فكم عند ${tt}°؟`,options:[fmt(r),fmt(r/2),fmt(r*2)],correct:fmt(r)}; }
      case 'bio_cycles': { const n=s===5?4:s+2; return {prompt:`سؤال جديد: كم كيلوجرامًا من ثاني أكسيد الكربون تمتص ${n} أشجار سنويًا إذا امتصت الواحدة 10 كجم؟`,options:[u(10*n,'كجم'),u(10+n,'كجم'),u(n,'كجم')],correct:u(10*n,'كجم')}; }
      case 'bio_biodiversity': { const n=s>=6?5:s+2; return {prompt:`سؤال جديد: ${n} أنواع تتقاسم موطنًا بالتساوي، فما نصيب كل نوع؟`,options:[`${fmt(100/n)}٪`,`${fmt(100/(n+1))}٪`,'50٪'],correct:`${fmt(100/n)}٪`}; }
      case 'bio_behavior': { const a=s>=90?60:s+30; return {prompt:`سؤال جديد: غذاء باتجاه ${a}° بالنسبة إلى الشمس، فبأي زاوية ترقص النحلة تقريبًا؟`,options:[`${a}°`,`${a===60?30:60}°`,'0°'],correct:`${a}°`}; }
      case 'quant_cycles': { const d=s>=21?12:s+5; const days=['الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت','الأحد']; return {prompt:`سؤال جديد: اليوم الاثنين، فما اليوم بعد ${ar(d)} يومًا؟`,options:[days[d%7],days[(d+1)%7],days[(d+3)%7]],correct:days[d%7]}; }
      case 'quant_trial': { const x=s>=10?6:s+2; return {prompt:`سؤال جديد: عند تجريب س = ${ar(x)} في العبارة ٣س + ٥، فما قيمتها؟`,options:[ar(3*x+5),ar(3*x),ar(x+5)],correct:ar(3*x+5)}; }
      case 'quant_pythagoras': { const k=s>=4?3:s+2; return {prompt:`سؤال جديد: مثلث قائم ضلعاه ${ar(3*k)} و${ar(4*k)}، فما وتره؟`,options:[ar(5*k),ar(7*k),ar(12*k)],correct:ar(5*k)}; }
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

      case 'phys_friction': return 'سهم الاحتكاك يقابل الدفع ويطول معه حتى حده الأقصى، وبعده يبدأ الانزلاق.';
      case 'phys_work': return 'الإزاحة باتجاه القوة، وكلما طال سهم القوة زاد الشغل بالنسبة نفسها.';
      case 'phys_energy': return 'كلما بدأت الكرة أعلى كانت طاقة وضعها أكبر وسرعتها عند الأسفل أكبر.';
      case 'math_logic': return 'حالة واحدة فقط كاذبة في الجدول كله: مقدم صادق وتالٍ كاذب.';
      case 'math_exponents': return 'كل أس جديد يضاعف العمود، لا يضيف مقدارًا ثابتًا.';
      case 'math_equations': return 'الميزان متوازن: قيمة الأكياس زائد الأثقال تساوي الطرف الأيمن.';
      case 'chem_periodic': return 'العناصر مرتبة بعددها الذري، وكل صف جديد دورة جديدة.';
      case 'chem_trends': return 'الأحجام مرسومة بمقياس واحد تقريبي، وتصغر كلما تقدمنا يمينًا في الدورة.';
      case 'chem_yield': return 'خط المردود النظري هو الحد الأعلى، وامتلاء الكأس يبين نسبة ما تحقق منه.';
      case 'bio_cell': return 'العضية المظللة وحدها تتغير، وبقية الخلية ثابتة للمقارنة.';
      case 'bio_ecology': return 'الأشرطة بمقياس واحد: كل مستوى عشر سابقه تقريبًا.';
      case 'bio_biomes': return 'الحرارة ثابتة معتدلة، والمطر وحده يغير الغطاء النباتي.';
      case 'quant_rounding': return 'نقطة المنتصف ١٢٥٠ هي الحكم: قبلها للمئة الأدنى وبعدها للأعلى.';
      case 'quant_currency': return 'شريط الريالات أطول عددًا لأن الريال أصغر قيمة من الدولار.';
      case 'quant_work_age': return 'كمية العمل ثابتة، فكلما زاد العمال قلت الأيام بالنسبة العكسية.';
      case 'phys_momentum': return 'السرعة ثابتة، وسهم الزخم يطول بتناسب مع الكتلة.';
      case 'phys_impulse': return 'القوة ثابتة، وكل ثانية إضافية تضيف دفعًا وسرعة.';
      case 'phys_circular': return 'سهم التسارع نحو المركز دائمًا، ويطول مع مربع السرعة.';
      case 'math_linear_programming': return 'النقطة على حد منطقة الحل، والقيمة القصوى عند رأس.';
      case 'math_polygons': return 'كل ضلع إضافي يزيد مجموع الزوايا الداخلية 180 درجة.';
      case 'math_circle': return 'المماس عمودي على نصف القطر عند نقطة التماس.';
      case 'chem_states': return 'الجسيمات تتباعد وتتحرك أسرع كلما ارتفعت الحرارة.';
      case 'chem_colligative': return 'مذاب أكثر يعني درجة تجمد أخفض.';
      case 'chem_rate': return 'حرارة أعلى تعني تصادمات فعالة أكثر وسرعة أكبر.';
      case 'bio_cycles': return 'الكربون يدور: تمتصه الأشجار ويعيده التنفس والتحلل.';
      case 'bio_biodiversity': return 'أنواع أكثر ومتوازنة تعني نظامًا أصمد.';
      case 'bio_behavior': return 'زاوية الرقصة بالنسبة إلى الشمس تدل على اتجاه الغذاء.';
      case 'quant_cycles': return 'كل سبعة أيام تعود الدورة إلى اليوم نفسه.';
      case 'quant_trial': return 'قارن ناتج التجريب بالهدف ٢٦ وعدّل الاتجاه.';
      case 'quant_pythagoras': return 'الأضلاع مضاعفات ٣ و٤ و٥ بالنسبة نفسها.';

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

      case 'phys_friction': return `قوة الدفع ${s} نيوتن، والاحتكاك ${Math.min(s,40)} نيوتن، والصندوق ${s>40?'ينزلق':'ساكن'}`;
      case 'phys_work': return `الشغل = ${s} × 5 = ${5*s} جول`;
      case 'phys_energy': return `طاقة الوضع = 2 × 10 × ${s} = ${20*s} جول، والسرعة عند الأرض ${fmt(Math.sqrt(20*s))} م/ث بلا احتكاك`;
      case 'math_logic': return (()=>{const v=[['صادق','صادق','صادقة'],['صادق','كاذب','كاذبة'],['كاذب','صادق','صادقة'],['كاذب','كاذب','صادقة']][s-1];return `المقدم ${v[0]} والتالي ${v[1]}، فالعبارة الشرطية ${v[2]}`;})();
      case 'math_exponents': return `القوة 2 مرفوعة إلى ${s} تساوي ${2**s}`;
      case 'math_equations': return `المعادلة ${s}x + 4 = ${3*s+4}، وقيمة x تساوي 3`;
      case 'chem_periodic': return `العدد الذري ${s}، والعنصر في ${s<=2?'الدورة الأولى':s<=10?'الدورة الثانية':'الدورة الثالثة'}`;
      case 'chem_trends': return (()=>{const radii:Record<number,number>={3:152,4:112,5:88,6:77,7:75,8:73,9:72,10:69};return `العدد الذري ${s}، ونصف قطر الذرة نحو ${radii[s]} بيكومتر`;})();
      case 'chem_yield': return `نسبة المردود = ${s} ÷ 50 × 100 = ${2*s}٪`;
      case 'bio_cell': return (()=>{const n=['النواة','الميتوكوندريا','الريبوسوم','جهاز جولجي','الفجوة'][s-1];const f=['التحكم والوراثة','إنتاج الطاقة','صنع البروتين','تغليف البروتينات وشحنها','تخزين الماء والمواد'][s-1];return `العضية المظللة: ${n}، ووظيفتها ${f}`;})();
      case 'bio_ecology': return `المنتجات ${s} وحدة، وآكلات العشب ${s/10}، وآكلات اللحوم ${s/100} وحدة تقريبًا`;
      case 'bio_biomes': return `الأمطار ${s} سنتيمترًا سنويًا، والمنطقة المرجحة ${s<25?'صحراء':s<75?'مراعٍ جافة':s<200?'مراعٍ عشبية':'غابة'}`;
      case 'quant_rounding': return `العدد ${ar(s)} يقرب إلى ${ar(s>=1250?1300:1200)} لأقرب مئة`;
      case 'quant_currency': return `${ar(s)} دولارًا تساوي ${ar(3.75*s)} ريال`;
      case 'quant_work_age': return `${ar(s)} عمال ينجزون العمل في ${ar(12/s)} أيام`;

      case 'phys_momentum': return `الزخم = ${s} × 4 = ${4*s} كجم·م/ث`;
      case 'phys_impulse': return `الدفع = 10 × ${s} = ${10*s} نيوتن·ث، وتغير السرعة ${2*s} م/ث لكتلة 5 كجم`;
      case 'phys_circular': return `التسارع المركزي = ${s}² ÷ 5 = ${fmt(s*s/5)} م/ث² نحو المركز`;
      case 'math_linear_programming': return `عند x = ${s} يكون y = ${10-s} على الحد، وقيمة الدالة 3x + 2y تساوي ${20+s}`;
      case 'math_polygons': return `مجموع الزوايا الداخلية = (${s} − 2) × 180 = ${(s-2)*180}°، وكل زاوية في المنتظم ${fmt((s-2)*180/s)}°`;
      case 'math_circle': return `المحيط = 2 × 3.14 × ${s} = ${fmt(2*3.14*s)} سم، والمساحة ${fmt(3.14*s*s)} سم²`;
      case 'chem_states': return `عند ${s}°C الماء ${s<0?'صلب (ثلج)':s<100?'سائل':'غاز (بخار)'} عند ضغط جوي عادي`;
      case 'chem_colligative': return `انخفاض درجة التجمد = i × Kf × m = 2 × 1.86 × ${s} = ${fmt(2*1.86*s)} درجة، فالتجمد عند ${fmt(-2*1.86*s)}°C`;
      case 'chem_rate': return `السرعة النسبية عند ${s}°C تساوي ${2**((s-20)/10)} مقارنة بسرعتها عند 20°C`;
      case 'bio_cycles': return `${s} أشجار تمتص نحو ${10*s} كجم من ثاني أكسيد الكربون سنويًا`;
      case 'bio_biodiversity': return `${s} أنواع متساوية، نصيب كل نوع ${fmt(100/s)}٪ من الموطن`;
      case 'bio_behavior': return `الغذاء باتجاه ${s}° بالنسبة إلى الشمس، فزاوية الرقصة ${s}° تقريبًا`;
      case 'quant_cycles': return (()=>{const days=['الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت','الأحد'];return `بعد ${ar(s)} يومًا يكون اليوم ${days[s%7]}، لأن باقي القسمة على ٧ هو ${ar(s%7)}`;})();
      case 'quant_trial': return `عند س = ${ar(s)} قيمة ٣س + ٥ تساوي ${ar(3*s+5)}، والهدف ٢٦`;
      case 'quant_pythagoras': return `الأضلاع ${ar(3*s)} و${ar(4*s)} والوتر ${ar(5*s)}`;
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
      case 'bio_population': { return (<svg viewBox="0 0 320 170" className={`${box} bg-green-50`}><rect x={290-s*4} y="40" width={s*4} height="28" rx="7" fill="#16a34a"/><rect x="210" y="85" width="80" height="28" rx="7" fill="#dc2626"/><text x="305" y="32" textAnchor="start" fontSize="11" fontWeight="900" fill="#166534">{`الولادات ${s}`}</text><text x="305" y="80" textAnchor="start" fontSize="11" fontWeight="900" fill="#991b1b">الوفيات 20</text><text x="160" y="145" textAnchor="middle" fontSize="12" fontWeight="900">{`صافي النمو ${s-20} لكل مئة فرد`}</text></svg>); }
      case 'quant_fractions': { return (<svg viewBox="0 0 320 155" className={`${box} bg-white`}>{[0,1,2,3,4,5,6,7].map((i)=>(<g key={i}><rect x={290-(i+1)*33} y="45" width="30" height="42" rx="5" fill={i<s?'#2563eb':'#e2e8f0'}/><text x={305-(i+1)*33} y="71" textAnchor="middle" fontSize="11" fontWeight="900" fill={i<s?'#fff':'#334155'}>٣</text></g>))}<text x="160" y="30" textAnchor="middle" fontSize="12" fontWeight="900">الكل ٢٤ مقسم ثمانية أجزاء قيمة كل جزء ٣</text><text x="160" y="122" textAnchor="middle" fontSize="12" fontWeight="900">{`المظلل ${ar(s)} أجزاء قيمتها ${ar(3*s)}`}</text></svg>); }
      case 'quant_divisibility': { const digs=String(s).split(''); const sum=digs.reduce((a,c)=>a+Number(c),0); return (<svg viewBox="0 0 320 160" className={`${box} bg-white`}>{digs.map((d,i)=>(<g key={i}><rect x={105+i*62} y="35" width="52" height="62" rx="10" fill="#fef3c7" stroke="#d97706" strokeWidth="2"/><text x={131+i*62} y="76" textAnchor="middle" fontSize="26" fontWeight="900">{ar(Number(d))}</text></g>))}<text x="160" y="128" textAnchor="middle" fontSize="12" fontWeight="900">{`مجموع الخانات ${ar(sum)} — من مضاعفات ٣ فيقبل العدد القسمة على ٣`}</text></svg>); }
      case 'quant_mean': { const vals=[4,6,8,10,s]; const mean=(28+s)/5; return (<svg viewBox="0 0 320 175" className={`${box} bg-white`}>{vals.map((v,i)=>(<g key={i}><rect x={35+i*56} y={145-v*6} width="42" height={v*6} rx="5" fill={i===4?'#dc2626':'#93c5fd'}/><text x={56+i*56} y={138-v*6} textAnchor="middle" fontSize="11" fontWeight="900">{ar(v)}</text></g>))}<line x1="25" y1={145-mean*6} x2="300" y2={145-mean*6} stroke="#059669" strokeWidth="3" strokeDasharray="7 4"/><text x="160" y="22" textAnchor="middle" fontSize="12" fontWeight="900" fill="#047857">{`خط المتوسط ${ar(mean)}`}</text><text x="160" y="168" textAnchor="middle" fontSize="11" fontWeight="800">الأعمدة متناسبة مع قيمها</text></svg>); }

      case 'phys_friction': { const push=s*2; const fr=Math.min(s,40)*2; return (<svg viewBox="0 0 320 165" className={`${box} bg-amber-50`}><line x1="20" y1="125" x2="300" y2="125" stroke="#334155" strokeWidth="3"/><rect x="125" y="75" width="70" height="50" rx="6" fill="#d97706"/><text x="160" y="105" textAnchor="middle" fontSize="11" fontWeight="900" fill="#fff">100 نيوتن</text><line x1="195" y1="88" x2={195+push} y2="88" stroke="#dc2626" strokeWidth="5"/><path d={`M ${195+push} 88 l -12 -7 v 14 z`} fill="#dc2626"/><line x1="125" y1="112" x2={125-fr} y2="112" stroke="#2563eb" strokeWidth="5"/><path d={`M ${125-fr} 112 l 12 -7 v 14 z`} fill="#2563eb"/><text x="235" y="72" textAnchor="middle" fontSize="11" fontWeight="900" fill="#b91c1c">{`الدفع ${s}`}</text><text x="80" y="140" textAnchor="middle" fontSize="11" fontWeight="900" fill="#1d4ed8">{`الاحتكاك ${Math.min(s,40)}`}</text><text x="160" y="28" textAnchor="middle" fontSize="12" fontWeight="900">{s>40?'تجاوز الدفع الحد الأقصى: ينزلق الصندوق':'الصندوق ساكن'}</text></svg>); }
      case 'phys_work': { return (<svg viewBox="0 0 320 165" className={`${box} bg-amber-50`}><line x1="35" y1="120" x2="285" y2="120" stroke="#334155" strokeWidth="3"/>{[0,1,2,3,4,5].map((k)=>(<g key={k}><line x1={55+k*42} y1="120" x2={55+k*42} y2="130" stroke="#64748b"/><text x={55+k*42} y="146" textAnchor="middle" fontSize="10" fontWeight="800">{k} م</text></g>))}<rect x="55" y="72" width="58" height="48" rx="6" fill="#d97706"/><line x1="113" y1="96" x2={113+s*2.4} y2="96" stroke="#dc2626" strokeWidth="5"/><path d={`M ${113+s*2.4} 96 l -12 -7 v 14 z`} fill="#dc2626"/><text x="160" y="38" textAnchor="middle" fontSize="12" fontWeight="900">{`قوة ${s} نيوتن × إزاحة 5 أمتار = شغل ${5*s} جول`}</text></svg>); }
      case 'phys_energy': { const y=125-s*20; return (<svg viewBox="0 0 320 170" className={`${box} bg-sky-50`}><path d="M45 140 L245 140 L245 30" fill="none" stroke="#334155" strokeWidth="3"/><path d={`M70 ${140-s*20} L245 140`} stroke="#94a3b8" strokeWidth="3" strokeDasharray="6 4"/><circle cx="70" cy={y} r="14" fill="#dc2626"/><line x1="35" y1={y} x2="35" y2="140" stroke="#2563eb" strokeWidth="3"/><text x="30" y={(y+140)/2} textAnchor="middle" fontSize="11" fontWeight="900" fill="#1d4ed8">{`${s} م`}</text><text x="180" y="32" textAnchor="middle" fontSize="12" fontWeight="900">{`طاقة الوضع ${20*s} جول`}</text><text x="180" y="162" textAnchor="middle" fontSize="11" fontWeight="800">{`السرعة عند الأرض ${fmt(Math.sqrt(20*s))} م/ث بلا احتكاك`}</text></svg>); }
      case 'math_logic': { const rows=[['صادق','صادق','صادقة'],['صادق','كاذب','كاذبة'],['كاذب','صادق','صادقة'],['كاذب','كاذب','صادقة']]; return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`}><text x="255" y="28" textAnchor="middle" fontSize="11" fontWeight="900">المقدم</text><text x="165" y="28" textAnchor="middle" fontSize="11" fontWeight="900">التالي</text><text x="70" y="28" textAnchor="middle" fontSize="11" fontWeight="900">الشرطية</text>{rows.map((r,i)=>(<g key={i}><rect x="25" y={38+i*32} width="270" height="27" rx="7" fill={s===i+1?'#ddd6fe':'#fff'} stroke={s===i+1?'#7c3aed':'#cbd5e1'} strokeWidth="2"/><text x="255" y={56+i*32} textAnchor="middle" fontSize="11" fontWeight="800">{r[0]}</text><text x="165" y={56+i*32} textAnchor="middle" fontSize="11" fontWeight="800">{r[1]}</text><text x="70" y={56+i*32} textAnchor="middle" fontSize="11" fontWeight="900" fill={r[2]==='كاذبة'?'#dc2626':'#047857'}>{r[2]}</text></g>))}</svg>); }
      case 'math_exponents': { const vals=[1,2,3,4,5].map((n)=>2**n); return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`}>{vals.map((v,i)=>(<g key={i}><rect x={30+i*57} y={145-v*3.4} width="42" height={v*3.4} rx="5" fill={s===i+1?'#7c3aed':'#c4b5fd'}/><text x={51+i*57} y={138-v*3.4} textAnchor="middle" fontSize="11" fontWeight="900">{v}</text><text x={51+i*57} y="163" textAnchor="middle" fontSize="10" fontWeight="800">{`الأس ${i+1}`}</text></g>))}<text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">{`كل أس جديد يضاعف الناتج: الحالي ${2**s}`}</text></svg>); }
      case 'math_equations': { return (<svg viewBox="0 0 320 170" className={`${box} bg-violet-50`}><line x1="160" y1="35" x2="160" y2="105" stroke="#334155" strokeWidth="4"/><line x1="45" y1="55" x2="275" y2="55" stroke="#334155" strokeWidth="4"/><path d="M45 55 L25 95 L65 95 Z" fill="#ddd6fe" stroke="#7c3aed" strokeWidth="2"/><path d="M275 55 L255 95 L295 95 Z" fill="#ddd6fe" stroke="#7c3aed" strokeWidth="2"/>{Array.from({length:s},(_,i)=>(<g key={i}><rect x={27+i*13} y="68" width="11" height="16" rx="3" fill="#7c3aed"/><text x={32.5+i*13} y="80" textAnchor="middle" fontSize="8" fontWeight="900" fill="#fff">x</text></g>))}<text x="45" y="92" textAnchor="middle" fontSize="10" fontWeight="900">+ 4 أثقال</text><text x="275" y="86" textAnchor="middle" fontSize="12" fontWeight="900">{3*s+4}</text><text x="160" y="135" textAnchor="middle" fontSize="12" fontWeight="900">{`${s}x + 4 = ${3*s+4} — الميزان متوازن`}</text><text x="160" y="157" textAnchor="middle" fontSize="11" fontWeight="800">قيمة الكيس الواحد 3</text></svg>); }
      case 'chem_periodic': { const sym=['H','He','Li','Be','B','C','N','O','F','Ne','Na','Mg','Al','Si','P','S','Cl','Ar']; const pos=(z:number)=>{ if(z===1)return[0,0]; if(z===2)return[17,0]; if(z<=10)return[z<=4?z-3:z+7,1]; return[z<=12?z-11:z+1,2]; }; return (<svg viewBox="0 0 320 165" className={`${box} bg-emerald-50`}>{sym.map((el,i)=>{const [c,r]=pos(i+1);const x=18+c*16;const y=35+r*38;return (<g key={el}><rect x={x} y={y} width="15" height="30" rx="3" fill={s===i+1?'#059669':'#fff'} stroke="#059669"/><text x={x+7.5} y={y+19} textAnchor="middle" fontSize="7" fontWeight="900" fill={s===i+1?'#fff':'#065f46'}>{el}</text></g>);})}<text x="160" y="24" textAnchor="middle" fontSize="12" fontWeight="900">{`العنصر ${sym[s-1]} — العدد الذري ${s}`}</text><text x="160" y="152" textAnchor="middle" fontSize="11" fontWeight="800">{s<=2?'الدورة الأولى':s<=10?'الدورة الثانية':'الدورة الثالثة'}</text></svg>); }
      case 'chem_trends': { const radii=[152,112,88,77,75,73,72,69]; const sym=['Li','Be','B','C','N','O','F','Ne']; return (<svg viewBox="0 0 320 170" className={`${box} bg-emerald-50`}>{radii.map((r,i)=>(<g key={i}><circle cx={35+i*37} cy="82" r={r/8} fill={s===i+3?'#059669':'#a7f3d0'} stroke="#047857" strokeWidth="2"/><text x={35+i*37} y="86" textAnchor="middle" fontSize="9" fontWeight="900" fill={s===i+3?'#fff':'#065f46'}>{sym[i]}</text><text x={35+i*37} y="140" textAnchor="middle" fontSize="9" fontWeight="800">{r}</text></g>))}<text x="160" y="26" textAnchor="middle" fontSize="12" fontWeight="900">نصف القطر بالبيكومتر يقل يمينًا عبر الدورة</text><text x="160" y="162" textAnchor="middle" fontSize="11" fontWeight="800">{`المظلل: ${sym[s-3]} — ${radii[s-3]} بيكومتر تقريبًا`}</text></svg>); }
      case 'chem_yield': { const h=s*2; return (<svg viewBox="0 0 320 170" className={`${box} bg-emerald-50`}><path d="M105 30 L120 145 L200 145 L215 30" fill="#ecfdf5" stroke="#059669" strokeWidth="3"/><path d={`M${120-(145-(145-h))*0.13} ${145-h} L${200+(145-(145-h))*0.13} ${145-h} L200 145 L120 145 Z`} fill="#34d399"/><line x1="95" y1="45" x2="225" y2="45" stroke="#dc2626" strokeWidth="3" strokeDasharray="7 4"/><text x="312" y="49" textAnchor="start" fontSize="11" fontWeight="900" fill="#b91c1c">النظري 50 غ</text><text x="160" y="24" textAnchor="middle" fontSize="12" fontWeight="900">{`الفعلي ${s} غرامًا — النسبة ${2*s}٪`}</text></svg>); }
      case 'bio_cell': { const names=['النواة','الميتوكوندريا','الريبوسوم','جهاز جولجي','الفجوة']; const pts=[[160,85],[105,60],[215,60],[105,115],[215,115]]; return (<svg viewBox="0 0 320 170" className={`${box} bg-lime-50`}><ellipse cx="160" cy="88" rx="125" ry="62" fill="#ecfccb" stroke="#65a30d" strokeWidth="3"/>{pts.map((p,i)=>(<g key={i}><circle cx={p[0]} cy={p[1]} r={i===0?24:17} fill={s===i+1?'#65a30d':'#d9f99d'} stroke="#3f6212" strokeWidth="2"/><text x={p[0]} y={p[1]+4} textAnchor="middle" fontSize="8" fontWeight="900" fill={s===i+1?'#fff':'#365314'}>{names[i].replace('الميتوكوندريا','طاقة').replace('جهاز جولجي','جولجي')}</text></g>))}<text x="160" y="164" textAnchor="middle" fontSize="11" fontWeight="900">{`المظللة: ${names[s-1]}`}</text></svg>); }
      case 'bio_ecology': { const w=s*0.04; return (<svg viewBox="0 0 320 170" className={`${box} bg-green-50`}><rect x="25" y="35" width={w} height="26" rx="6" fill="#16a34a"/><rect x="25" y="75" width={w/10} height="26" rx="6" fill="#f59e0b"/><rect x="25" y="115" width={w/100} height="26" rx="6" fill="#dc2626"/><text x="308" y="53" textAnchor="start" fontSize="11" fontWeight="900">{`منتجات ${s}`}</text><text x="308" y="93" textAnchor="start" fontSize="11" fontWeight="900">{`آكلات عشب ${s/10}`}</text><text x="308" y="133" textAnchor="start" fontSize="11" fontWeight="900">{`آكلات لحوم ${s/100}`}</text><text x="160" y="22" textAnchor="middle" fontSize="11" fontWeight="800">الأشرطة بمقياس واحد — كل مستوى عشر سابقه</text></svg>); }
      case 'bio_biomes': { const trees=Math.round(s/50); return (<svg viewBox="0 0 320 170" className={`${box} bg-sky-50`}><circle cx="275" cy="35" r="20" fill="#facc15"/><rect x="15" y="125" width="290" height="25" fill={s<25?'#fde68a':s<200?'#bbf7d0':'#86efac'}/>{Array.from({length:trees},(_,i)=>(<g key={i}><rect x={35+i*42} y="92" width="8" height="35" fill="#92400e"/><circle cx={39+i*42} cy="78" r="22" fill="#16a34a"/></g>))}{s===0?<text x="160" y="95" textAnchor="middle" fontSize="13" fontWeight="900" fill="#92400e">رمال بلا أشجار</text>:null}<text x="160" y="164" textAnchor="middle" fontSize="11" fontWeight="900">{`مطر ${s} سم سنويًا — ${s<25?'صحراء':s<75?'مراعٍ جافة':s<200?'مراعٍ عشبية':'غابة'}`}</text></svg>); }
      case 'quant_rounding': { const x=45+(s-1200)*2.3; return (<svg viewBox="0 0 320 160" className={`${box} bg-white`}><line x1="45" y1="85" x2="275" y2="85" stroke="#334155" strokeWidth="3"/><line x1="160" y1="65" x2="160" y2="105" stroke="#dc2626" strokeWidth="3" strokeDasharray="6 4"/><text x="45" y="120" textAnchor="middle" fontSize="12" fontWeight="900">١٢٠٠</text><text x="160" y="50" textAnchor="middle" fontSize="11" fontWeight="900" fill="#b91c1c">المنتصف ١٢٥٠</text><text x="275" y="120" textAnchor="middle" fontSize="12" fontWeight="900">١٣٠٠</text><circle cx={x} cy="85" r="10" fill="#2563eb"/><text x={x} y="62" textAnchor="middle" fontSize="12" fontWeight="900" fill="#1d4ed8">{ar(s)}</text><text x="160" y="148" textAnchor="middle" fontSize="11" fontWeight="800">{`يقرب إلى ${ar(s>=1250?1300:1200)}`}</text></svg>); }
      case 'quant_currency': { return (<svg viewBox="0 0 320 165" className={`${box} bg-white`}><rect x="25" y="40" width={s*1.2} height="28" rx="7" fill="#16a34a"/><rect x="25" y="90" width={s*4.5} height="28" rx="7" fill="#2563eb"/><text x="308" y="59" textAnchor="start" fontSize="12" fontWeight="900">{`${ar(s)} دولارًا`}</text><text x="308" y="109" textAnchor="start" fontSize="12" fontWeight="900">{`${ar(3.75*s)} ريال`}</text><text x="160" y="150" textAnchor="middle" fontSize="11" fontWeight="800">الدولار يساوي ٣٫٧٥ ريال — الشريطان بمقياس عدد الوحدات</text></svg>); }
      case 'quant_work_age': { return (<svg viewBox="0 0 320 170" className={`${box} bg-white`}>{Array.from({length:s},(_,i)=>(<g key={i}><circle cx={45+i*45} cy="55" r="15" fill="#2563eb"/><text x={45+i*45} y="60" textAnchor="middle" fontSize="11" fontWeight="900" fill="#fff">عامل</text></g>))}<rect x="25" y="95" width={(12/s)*38} height="26" rx="7" fill="#f59e0b"/><text x="308" y="113" textAnchor="start" fontSize="12" fontWeight="900">{`${ar(12/s)} أيام`}</text><text x="160" y="150" textAnchor="middle" fontSize="11" fontWeight="800">{`${ar(s)} عمال × ${ar(12/s)} أيام = ١٢ يوم عمل ثابتة`}</text></svg>); }

      case 'phys_momentum': { const len=s*22; return (<svg viewBox="0 0 320 165" className={`${box} bg-sky-50`}><line x1="20" y1="125" x2="300" y2="125" stroke="#334155" strokeWidth="3"/><rect x="55" y="75" width="70" height="50" rx="6" fill="#2563eb"/><circle cx="75" cy="130" r="9" fill="#0f172a"/><circle cx="105" cy="130" r="9" fill="#0f172a"/><text x="90" y="105" textAnchor="middle" fontSize="12" fontWeight="900" fill="#fff">{`${s} كجم`}</text><line x1="125" y1="95" x2={125+len} y2="95" stroke="#dc2626" strokeWidth="5"/><path d={`M ${125+len} 95 l -12 -7 v 14 z`} fill="#dc2626"/><text x="160" y="38" textAnchor="middle" fontSize="12" fontWeight="900">{`السرعة 4 م/ث — الزخم ${4*s} كجم·م/ث`}</text></svg>); }
      case 'phys_impulse': { return (<svg viewBox="0 0 320 165" className={`${box} bg-sky-50`}><line x1="20" y1="125" x2="300" y2="125" stroke="#334155" strokeWidth="3"/><rect x={40+s*18} y="75" width="64" height="50" rx="6" fill="#2563eb"/><text x={72+s*18} y="105" textAnchor="middle" fontSize="11" fontWeight="900" fill="#fff">5 كجم</text><line x1="25" y1="95" x2={40+s*18} y2="95" stroke="#dc2626" strokeWidth="5"/><path d={`M ${40+s*18} 95 l -12 -7 v 14 z`} fill="#dc2626"/><text x="160" y="38" textAnchor="middle" fontSize="12" fontWeight="900">{`قوة 10 نيوتن لمدة ${s} ثوانٍ — الدفع ${10*s} نيوتن·ث`}</text><text x="160" y="152" textAnchor="middle" fontSize="11" fontWeight="800">{`تغير السرعة ${2*s} م/ث`}</text></svg>); }
      case 'phys_circular': { const a=s*s/5; const len=Math.min(70,10+a*1.4); return (<svg viewBox="0 0 320 175" className={`${box} bg-sky-50`}><circle cx="160" cy="88" r="58" fill="none" stroke="#64748b" strokeWidth="3" strokeDasharray="6 4"/><circle cx="218" cy="88" r="12" fill="#dc2626"/><circle cx="160" cy="88" r="6" fill="#0f172a"/><line x1="218" y1="88" x2={218-len} y2="88" stroke="#2563eb" strokeWidth="5"/><path d={`M ${218-len} 88 l 12 -7 v 14 z`} fill="#2563eb"/><text x="160" y="22" textAnchor="middle" fontSize="12" fontWeight="900">{`السرعة ${s} م/ث — نصف القطر 5 م`}</text><text x="160" y="166" textAnchor="middle" fontSize="11" fontWeight="800">{`التسارع المركزي ${fmt(a)} م/ث² نحو المركز`}</text></svg>); }
      case 'math_linear_programming': { const px=70+s*20; const py=35+s*10; return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`}><line x1="70" y1="135" x2="285" y2="135" stroke="#334155" strokeWidth="2"/><line x1="70" y1="135" x2="70" y2="25" stroke="#334155" strokeWidth="2"/><path d="M70 135 L270 135 L70 35 Z" fill="#ddd6fe" stroke="#7c3aed" strokeWidth="3"/><circle cx={px} cy={py} r="8" fill="#dc2626"/><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900" direction="ltr" unicodeBidi="isolate">منطقة الحل: x + y ≤ 10</text><text x="160" y="163" textAnchor="middle" fontSize="11" fontWeight="800" direction="ltr" unicodeBidi="isolate">{`النقطة (${s}, ${10-s}) — قيمة الدالة ${20+s}`}</text></svg>); }
      case 'math_polygons': { const pts=Array.from({length:s},(_,i)=>{const ang=-Math.PI/2+i*2*Math.PI/s;return `${160+58*Math.cos(ang)},${88+58*Math.sin(ang)}`;}).join(' '); return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`}><polygon points={pts} fill="#ddd6fe" stroke="#7c3aed" strokeWidth="3"/><text x="160" y="92" textAnchor="middle" fontSize="13" fontWeight="900">{`${s} أضلاع`}</text><text x="160" y="166" textAnchor="middle" fontSize="11" fontWeight="800">{`مجموع الزوايا الداخلية ${(s-2)*180}°`}</text></svg>); }
      case 'math_circle': { const r=18+s*11; return (<svg viewBox="0 0 320 175" className={`${box} bg-teal-50`}><circle cx="150" cy="88" r={r} fill="#ccfbf1" stroke="#0f766e" strokeWidth="3"/><line x1="150" y1="88" x2={150+r} y2="88" stroke="#dc2626" strokeWidth="3"/><line x1={150+r} y1="25" x2={150+r} y2="150" stroke="#2563eb" strokeWidth="3"/><text x="255" y="40" textAnchor="middle" fontSize="11" fontWeight="900" fill="#1d4ed8">المماس</text><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">{`نصف القطر ${s} سم — المحيط ${fmt(2*3.14*s)} سم`}</text></svg>); }
      case 'chem_states': { const gap=s<0?22:s<100?34:52; const dots=Array.from({length:12},(_,i)=>({x:70+(i%4)*gap,y:55+Math.floor(i/4)*gap*0.8})); return (<svg viewBox="0 0 320 175" className={`${box} bg-cyan-50`}><rect x="45" y="35" width="230" height="110" rx="14" fill="#ecfeff" stroke="#0891b2" strokeWidth="2"/>{dots.map((d,i)=>(<circle key={i} cx={d.x} cy={d.y} r="9" fill="#0284c7"/>))}<text x="160" y="22" textAnchor="middle" fontSize="12" fontWeight="900">{`${s}°C — ${s<0?'صلب':s<100?'سائل':'غاز'}`}</text><text x="160" y="166" textAnchor="middle" fontSize="11" fontWeight="800">تباعد الجسيمات يزيد مع الحرارة</text></svg>); }
      case 'chem_colligative': { const h=35+s*25; return (<svg viewBox="0 0 320 175" className={`${box} bg-cyan-50`}><rect x="135" y="25" width="26" height="120" rx="13" fill="#fff" stroke="#334155" strokeWidth="3"/><rect x="140" y={145-h} width="16" height={h} rx="8" fill="#0284c7"/><circle cx="148" cy="152" r="15" fill="#0284c7"/><text x="215" y="60" textAnchor="middle" fontSize="12" fontWeight="900">{`المولالية ${s}`}</text><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">{`درجة التجمد ${fmt(-2*1.86*s)}°C (i = 2)`}</text></svg>); }
      case 'chem_rate': { const r=2**((s-20)/10); const n=Math.min(16,4+r); const dots=Array.from({length:n},(_,i)=>({x:65+(i%6)*38,y:55+Math.floor(i/6)*36})); return (<svg viewBox="0 0 320 175" className={`${box} bg-orange-50`}>{dots.map((d,i)=>(<circle key={i} cx={d.x} cy={d.y} r="10" fill={i%2?'#dc2626':'#f59e0b'}/>))}<text x="160" y="24" textAnchor="middle" fontSize="12" fontWeight="900">{`الحرارة ${s}°C — السرعة النسبية ${r}`}</text><text x="160" y="166" textAnchor="middle" fontSize="11" fontWeight="800">تصادمات فعالة أكثر عند حرارة أعلى</text></svg>); }
      case 'bio_cycles': { return (<svg viewBox="0 0 320 175" className={`${box} bg-green-50`}>{Array.from({length:s},(_,i)=>(<g key={i}><rect x={48+i*52} y="105" width="10" height="35" fill="#92400e"/><circle cx={53+i*52} cy="82" r="27" fill="#16a34a"/></g>))}<text x="160" y="24" textAnchor="middle" fontSize="12" fontWeight="900">{`${s} أشجار تمتص ${10*s} كجم سنويًا`}</text><text x="160" y="163" textAnchor="middle" fontSize="11" fontWeight="800">ثاني أكسيد الكربون من الهواء إلى النبات</text></svg>); }
      case 'bio_biodiversity': { const colors=['#16a34a','#2563eb','#dc2626','#f59e0b','#7c3aed','#0891b2']; return (<svg viewBox="0 0 320 175" className={`${box} bg-green-50`}>{Array.from({length:s},(_,i)=>(<rect key={i} x={30+i*(260/s)} y="55" width={260/s-4} height="62" rx="8" fill={colors[i]}/>))}<text x="160" y="30" textAnchor="middle" fontSize="12" fontWeight="900">{`${s} أنواع متساوية — كل نوع ${fmt(100/s)}٪`}</text><text x="160" y="150" textAnchor="middle" fontSize="11" fontWeight="800">تنوع أكثر يعني صمودًا أكبر</text></svg>); }
      case 'bio_behavior': { const rad=s*Math.PI/180; const ex=160+75*Math.sin(rad); const ey=135-75*Math.cos(rad); return (<svg viewBox="0 0 320 175" className={`${box} bg-amber-50`}><circle cx="160" cy="28" r="17" fill="#facc15"/><line x1="160" y1="135" x2="160" y2="48" stroke="#94a3b8" strokeWidth="3" strokeDasharray="6 4"/><line x1="160" y1="135" x2={ex} y2={ey} stroke="#d97706" strokeWidth="5"/><path d={`M ${ex} ${ey} l -12 2 l 6 11 z`} fill="#d97706"/><circle cx="160" cy="135" r="10" fill="#92400e"/><text x="160" y="166" textAnchor="middle" fontSize="11" fontWeight="800">{`زاوية الغذاء والرقصة ${s}° بالنسبة إلى الشمس`}</text></svg>); }
      case 'quant_cycles': { const days=['الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت','الأحد']; return (<svg viewBox="0 0 320 175" className={`${box} bg-white`}>{days.map((d,i)=>(<g key={d}><rect x={18+i*42} y="58" width="38" height="48" rx="8" fill={s%7===i?'#2563eb':'#e2e8f0'}/><text x={37+i*42} y="87" textAnchor="middle" fontSize="9" fontWeight="900" fill={s%7===i?'#fff':'#334155'}>{d}</text></g>))}<text x="160" y="32" textAnchor="middle" fontSize="12" fontWeight="900">{`بعد ${ar(s)} يومًا: ${days[s%7]}`}</text><text x="160" y="145" textAnchor="middle" fontSize="11" fontWeight="800">الدورة سبعة أيام</text></svg>); }
      case 'quant_trial': { const v=3*s+5; const w=Math.min(250,v*7); return (<svg viewBox="0 0 320 175" className={`${box} bg-white`}><rect x="35" y="58" width={w} height="34" rx="8" fill={v===26?'#16a34a':'#2563eb'}/><line x1="217" y1="42" x2="217" y2="112" stroke="#dc2626" strokeWidth="3" strokeDasharray="6 4"/><text x="217" y="34" textAnchor="middle" fontSize="11" fontWeight="900" fill="#b91c1c">الهدف ٢٦</text><text x="160" y="140" textAnchor="middle" fontSize="12" fontWeight="900">{`س = ${ar(s)} يعطي ${ar(v)}`}</text></svg>); }
      case 'quant_pythagoras': { const a=3*s*8.5; const b=4*s*8.5; const x0=150-b/2; const y0=140; return (<svg viewBox="0 0 320 175" className={`${box} bg-teal-50`}><path d={`M ${x0} ${y0} L ${x0+b} ${y0} L ${x0+b} ${y0-a} Z`} fill="#99f6e4" stroke="#0f766e" strokeWidth="3"/><rect x={x0+b-16} y={y0-16} width="16" height="16" fill="none" stroke="#0f766e" strokeWidth="2"/><text x="160" y="24" textAnchor="middle" fontSize="12" fontWeight="900">{`الضلعان ${ar(3*s)} و${ar(4*s)} — الوتر ${ar(5*s)}`}</text></svg>); }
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
        <MixedText text={lab.titleAr ?? lab.scene} />
      </h1>
      <p className="text-xs font-semibold text-slate-600"><MixedText text={lab.scene} /></p>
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
                  if (ok) { markLabCompleted(lab.id); setPersistedCompleted(true); onComplete?.(lab.id); setStage('rule'); }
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
