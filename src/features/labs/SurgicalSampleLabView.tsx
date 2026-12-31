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
      case 'phys_fluids': { const h=[4,5,1,6,3][s-1]; return {prompt:`سؤال جديد: نقطة في ماء كثافته 1000 كجم/م³ على عمق ${h} متر والجاذبية 10 م/ث²، فما ضغط الماء وحده عندها؟`,options:[u(10*h,'كيلوباسكال'),u(10*h+15,'كيلوباسكال'),u(10*h-5,'كيلوباسكال')],correct:u(10*h,'كيلوباسكال')}; }
      case 'phys_bernoulli': { const v=[8,10,4,12,6][s/2-1]; const dp=0.5*(v*v-4); return {prompt:`سؤال جديد: ماء كثافته 1000 كجم/م³ سرعته في الجزء الواسع 2 م/ث وفي الضيق ${v} م/ث على الارتفاع نفسه، فما فرق الضغط بين الواسع والضيق؟`,options:[u(dp,'كيلوباسكال'),u(0.5*v*v,'كيلوباسكال'),u(v*v-4,'كيلوباسكال')],correct:u(dp,'كيلوباسكال')}; }
      case 'phys_thermo': { const q=[450,650,850,550][s/100-1]; const d=q-200; return {prompt:`سؤال جديد: غاز امتص حرارة ${q} جول وبذل شغلًا مقداره 200 جول على محيطه، فما التغير في طاقته الداخلية؟`,options:[u(d,'جول'),u(q+200,'جول'),u(q,'جول')],correct:u(d,'جول')}; }
      case 'phys_gas_expansion': { const t=[750,450,900,375,525][(s-300)/100]; const v=2*t/300; return {prompt:`سؤال جديد: غاز حجمه 2 لتر عند 300 كلفن سخن عند ضغط ثابت حتى ${t} كلفن، فما حجمه الجديد؟`,options:[u(v,'لتر'),u(v+2,'لتر'),u(v/2,'لتر')],correct:u(v,'لتر')}; }
      case 'phys_waves': { const f=[10,6,15,5,12][s-2]; return {prompt:`سؤال جديد: موجة سرعتها 30 م/ث وترددها ${f} هرتز، فما طولها الموجي؟`,options:[u(30/f,'متر'),u(f/30,'متر'),u(30*f,'متر')],correct:u(30/f,'متر')}; }
      case 'phys_sound': { const vs=[60,100,50,75,30][s/20]; const fp=600*300/(300-vs); return {prompt:`سؤال جديد: مصدر تردده 600 هرتز يقترب من مستمع ساكن بسرعة ${vs} م/ث وسرعة الصوت تقريبًا 300 م/ث، فما التردد المسموع؟`,options:[u(fp,'هرتز'),u(600*300/(300+vs),'هرتز'),u(600,'هرتز')],correct:u(fp,'هرتز')}; }
      case 'phys_mirrors': { const a=[50,20,65,35,10][s/15-1]; return {prompt:`سؤال جديد: شعاع يصنع زاوية ${a} درجة مع سطح مرآة مستوية، فما زاوية انعكاسه مقاسة من العمود المقام؟`,options:[`${90-a} درجة`,`${a} درجة`,'45 درجة'],correct:`${90-a} درجة`}; }
      case 'phys_lenses': { const f=[25,50,40,20,10][s/5-2]; return {prompt:`سؤال جديد: عدسة بعدها البؤري ${f} سنتيمترًا، فما قدرتها بالديوبتر؟`,options:[u(100/f,'ديوبتر'),u(1/f,'ديوبتر'),u(f/10,'ديوبتر')],correct:u(100/f,'ديوبتر')}; }
      case 'phys_optics': { const pair=[[4,6],[5,15],[8,6],[2,5],[10,4]][s/5-3]; const m=pair[1]/pair[0]; return {prompt:`سؤال جديد: جسم طوله ${pair[0]} سنتيمترات وصورته بطول ${pair[1]} سنتيمترًا، فما مقدار التكبير؟`,options:[fmt(m),fmt(m+1),fmt(pair[0]/pair[1])],correct:fmt(m)}; }
      case 'phys_interference': { const d=[6,8,2,12,10][s*2]; const building=(d/4)%1===0; return {prompt:`سؤال جديد: موجتان طولهما الموجي 4 سنتيمترات وفرق المسار بينهما ${d} سنتيمترات، فما نوع تداخلهما عند نقطة اللقاء؟`,options:['هدام','بناء','لا تداخل'],correct:building?'بناء':'هدام'}; }
      case 'phys_coulomb': { const r=[0.3,0.1,0.6,0.2,0.15][s-1]; const f=0.054/(r*r); return {prompt:`سؤال جديد: شحنتان 2 و3 ميكروكولوم المسافة بينهما ${fmt(r)} متر وثابت كولوم 9×10⁹، فما مقدار قوة كولوم بينهما؟`,options:[u(f,'نيوتن'),u(0.054/r,'نيوتن'),u(4*f,'نيوتن')],correct:u(f,'نيوتن')}; }
      case 'math_solids': { const n=s===5?2:s+1; return {prompt:`سؤال جديد: مكعب طول حرفه ${n} سم، فما حجمه؟`,options:[u(n**3,'سم³'),u(6*n*n,'سم³'),u(3*n,'سم³')],correct:u(n**3,'سم³')}; }
      case 'math_transformations': { return {prompt:`سؤال جديد: ما صورة النقطة (${s}, 5) بالإزاحة بمقدار وحدتين يمينًا و3 وحدات أسفل؟`,options:[coord(s+2,2),coord(s-2,8),coord(2,s+2)],correct:coord(s+2,2)}; }
      case 'math_probability': { const m=s===7?4:s+1; return {prompt:`سؤال جديد: بكم طريقة نختار شخصين من بين ${m} أشخاص دون ترتيب؟`,options:[fmt(m*(m-1)/2),fmt(m*(m-1)),fmt(m*m)],correct:fmt(m*(m-1)/2)}; }
      case 'math_polynomials': { const m=s+2; return {prompt:`سؤال جديد: جذرا كثيرة حدود هما ${m} و3، فما مجموع الجذرين؟`,options:[fmt(m+3),fmt(-3*m),fmt(m-3)],correct:fmt(m+3)}; }
      case 'math_exp_log': { const m=s===5?2:s+1; return {prompt:`سؤال جديد: ما قيمة 3 مرفوعة إلى الأس ${m}؟`,options:[fmt(3**m),fmt(2**m),fmt(3*m)],correct:fmt(3**m)}; }
      case 'math_matrices': { const m=s===5?2:s+1; return {prompt:`سؤال جديد: ما محدد المصفوفة [[${m}, 2], [1, 4]]؟`,options:[fmt(4*m-2),fmt(4*m+2),fmt(2*m)],correct:fmt(4*m-2)}; }
      case 'math_trig_identities': { const tr=[[3,4,5],[5,12,13],[8,15,17],[7,24,25],[20,21,29]]; const [a,b,c]=tr[(s/15)%5]; return {prompt:`سؤال جديد: زاوية حادة جيبها ${a}/${c}، فما جيب تمامها؟`,options:[fmt(b/c),fmt(a/b),fmt(c/a)],correct:fmt(b/c)}; }
      case 'math_sine_law': { const m=s>=10?4:s+2; return {prompt:`سؤال جديد: ضلع طوله ${m} يقابل زاوية 30° في مثلث، فما قطر دائرته المحيطة؟`,options:[fmt(2*m),fmt(m),fmt(m/2)],correct:fmt(2*m)}; }
      case 'math_circular_functions': { const m=(s+90)%360; return {prompt:`سؤال جديد: ما قيمة cos ${m}°؟`,options:['1','0','-1'],correct:fmt(Math.cos(m*Math.PI/180))}; }
      case 'math_trig_equations': { const m=s===30||s===90||s===150?60:30; return {prompt:`سؤال جديد: في الفترة [0°, 180°] حل المعادلة sin x = sin ${m}° غير المساوي ${m}° هو؟`,options:[`${180-m}°`,`${m}°`,`${180+m}°`],correct:`${180-m}°`}; }
      case 'math_conics': { const m=s===5?2:s+1; return {prompt:`سؤال جديد: أين تقع بؤرة القطع المكافئ x² = ${4*m}y؟`,options:[coord(0,m),coord(m,0),coord(0,4*m)],correct:coord(0,m)}; }
      case 'chem_vsepr': { const n=s>=4?2:s+1; const ans=n===2?'خطي 180°':n===3?'مثلث مستوٍ 120°':'رباعي الأوجه 109.5°'; return {prompt:`سؤال جديد: ذرة مركزية حولها ${n} مناطق كثافة إلكترونية كلها روابط وبلا أزواج وحيدة، فما الشكل والزاوية؟`,options:['خطي 180°','مثلث مستوٍ 120°','رباعي الأوجه 109.5°'],correct:ans}; }
      case 'chem_equilibrium': { const q=[['رفع حرارة تفاعل طارد للحرارة في اتزان','ينزاح نحو المتفاعلات'],['إضافة مزيد من الهيدروجين إلى اتزان الأمونيا','ينزاح نحو النواتج'],['سحب الأمونيا باستمرار من وعاء الاتزان','ينزاح نحو النواتج'],['خفض الضغط على اتزان N₂ + 3H₂ ⇌ 2NH₃','ينزاح نحو المتفاعلات'],['إضافة عامل حفاز إلى خليط في اتزان','لا ينزاح']][s-1]; return {prompt:`سؤال جديد: ${q[0]}، فماذا يحدث لموضع الاتزان؟`,options:['ينزاح نحو المتفاعلات','ينزاح نحو النواتج','لا ينزاح'],correct:q[1]}; }
      case 'chem_titration': { const v=s>=35?10:s+10; const d=Math.abs(2.5-0.1*v); return {prompt:`سؤال جديد: أضيف ${v} مل من NaOH بتركيز 0.1 مول/لتر إلى 25 مل HCl بتركيز 0.1 مول/لتر، فكم مليمول يفيض من أحدهما أو ينقص عن التكافؤ؟`,options:[u(d,'مليمول'),u(d+0.5,'مليمول'),u(d+2,'مليمول')],correct:u(d,'مليمول')}; }
      case 'chem_analysis': { const v=s>=30?10:s+5; const c=0.5*v/25; return {prompt:`سؤال جديد: عينة HCl حجمها 25 مل عادلها ${v} مل من NaOH بتركيز 0.5 مول/لتر، فما تركيز العينة؟`,options:[u(c,'مول/لتر'),u(c+0.2,'مول/لتر'),u(c/2,'مول/لتر')],correct:u(c,'مول/لتر')}; }
      case 'chem_thermochem': { const t=s>=500?200:s+100; const g=-100-0.2*t; return {prompt:`سؤال جديد: تغير الإنثالبي ‎-100 كيلوجول وتغير الإنتروبي ‎+0.2 كيلوجول/كلفن عند حرارة ${t} كلفن، فما تغير الطاقة الحرة؟`,options:[u(g,'كيلوجول'),u(-100+0.2*t,'كيلوجول'),u(-0.2*t,'كيلوجول')],correct:u(g,'كيلوجول')}; }
      case 'chem_heat_reactions': { const n=s>=5?2:s+1; return {prompt:`سؤال جديد: احترق ${n} مول من الميثان وكل مول يطلق 890 كيلوجول، فكم الحرارة المنطلقة؟`,options:[u(890*n,'كيلوجول'),u(890+n,'كيلوجول'),u(890/n,'كيلوجول')],correct:u(890*n,'كيلوجول')}; }
      case 'chem_redox': { const n=s>=5?2:s+1; return {prompt:`سؤال جديد: تفاعل ${n} مول من الزنك مع أيونات النحاس وكل ذرة زنك تفقد إلكترونين، فكم مول إلكترون انتقل؟`,options:[u(2*n,'مول إلكترون'),u(n,'مول إلكترون'),u(4*n,'مول إلكترون')],correct:u(2*n,'مول إلكترون')}; }
      case 'chem_galvanic': { const i=s>=5?2:s+1; return {prompt:`سؤال جديد: مر تيار تحليل كهربائي قدره ${i} أمبير لمدة 100 ثانية، فكم الشحنة المارة؟`,options:[u(100*i,'كولوم'),u(100+i,'كولوم'),u(100/i,'كولوم')],correct:u(100*i,'كولوم')}; }
      case 'chem_electrochem': { const n=s>=5?2:s+1; return {prompt:`سؤال جديد: وصلت ${n} خلايا دانيال على التوالي وجهد كل خلية 1.10 فولت، فما جهد المجموعة؟`,options:[u(1.1*n,'فولت'),u(1.1+0.16*n,'فولت'),u(1.1/n,'فولت')],correct:u(1.1*n,'فولت')}; }
      case 'chem_organic_intro': { const n=s>=6?2:s+1; return {prompt:`سؤال جديد: ألكان مفتوح السلسلة فيه ${n} ذرات كربون، فكم ذرة هيدروجين فيه؟`,options:[fmt(2*n+2),fmt(2*n),fmt(2*n-2)],correct:fmt(2*n+2)}; }
      case 'chem_functional_groups': { const f=['الكحولات','الأحماض الكربوكسيلية','الأمينات','الألدهيدات']; const idx=s>=4?0:s; const g=[['‎-OH مرتبطة بكربون مشبع',f[0]],['‎-COOH في طرف السلسلة',f[1]],['‎-NH₂ مرتبطة بسلسلة كربونية',f[2]],['‎-CHO في طرف السلسلة',f[3]]][idx]; return {prompt:`سؤال جديد: مركب عضوي مجموعته الوظيفية ${g[0]}، فما عائلته؟`,options:[f[idx],f[(idx+1)%4],f[(idx+2)%4]],correct:g[1]}; }
      case 'bio_mendel': { const d=s>=40?10:s+10; return {prompt:`سؤال جديد: جينان المسافة بينهما ${d} وحدات خريطة، فكم جاميتًا مؤتلفًا نتوقع من 200 جاميت؟`,options:[u(2*d,'جاميت'),u(200-2*d,'جاميت'),u(100,'جاميت')],correct:u(2*d,'جاميت')}; }
      case 'bio_dna': { const n=s>=500?200:s+100; return {prompt:`سؤال جديد: قطعة حمض نووي طولها ${n} زوج قواعد، فكم نيوكليوتيدًا في شريطيها معًا؟`,options:[fmt(2*n),fmt(n),fmt(3*n)],correct:fmt(2*n)}; }
      case 'bio_mutations': { const n=s>=6?1:s+1; return {prompt:`سؤال جديد: حُذفت ${n} قواعد من منطقة مشفرة، فما الأثر في إطار القراءة؟`,options:['إزاحة إطار القراءة','حذف دون إزاحة إطار','طفرة صامتة حتمًا'],correct:n%3===0?'حذف دون إزاحة إطار':'إزاحة إطار القراءة'}; }
      case 'bio_evolution': { const g=s>=40?10:s+10; const pct=20+1.5*g; return {prompt:`سؤال جديد: نسبة الداكنة تبدأ 20٪ وتزيد 1.5٪ كل جيل، فكم تصبح بعد ${g} أجيال؟`,options:[u(pct,'٪'),u(pct+15,'٪'),u(pct-15,'٪')],correct:u(pct,'٪')}; }
      case 'bio_classification': { const ranks=['مملكة الحيوان','شعبة الحبليات','طائفة الثدييات','رتبة الرئيسيات','فصيلة الإنسانية','جنس الإنسان','نوع الإنسان العاقل']; const q=s%6; return {prompt:`سؤال جديد: في تصنيف الإنسان، ما المستوى الأضيق الذي يلي ${ranks[q]} مباشرة؟`,options:[ranks[q+1],ranks[q],ranks[q+2]??ranks[q-1]],correct:ranks[q+1]}; }
      case 'bio_bacteria': { const n=s>=5?2:s+1; return {prompt:`سؤال جديد: خلية بكتيرية واحدة انشطرت ${n} مرات وبقيت كل الخلايا حية، فكم خلية تنتج؟`,options:[fmt(2**n),fmt(2**(n+1)),fmt(10*n)],correct:fmt(2**n)}; }
      case 'bio_protists': { const names=['الأميبا','البراميسيوم','اليوجلينا','الدياتوم']; const moves=['أقدام كاذبة','أهداب','سوط','انزلاق محدود بلا أهداب أو أسواط']; const i=s%4; return {prompt:`سؤال جديد: ما وسيلة الحركة المميزة عند ${names[i]}؟`,options:[moves[i],moves[(i+1)%4],moves[(i+2)%4]],correct:moves[i]}; }
      case 'bio_fungi': { const h=s>=80?20:s+20; const g=h/10; return {prompt:`سؤال جديد: في نموذج النمو، كل 10٪ رطوبة تعطي وحدة نمو، فكم وحدة عند رطوبة ${h}٪؟`,options:[u(g,'وحدات'),u(g+2,'وحدات'),u(Math.max(1,g-2),'وحدات')],correct:u(g,'وحدات')}; }
      case 'bio_plants': { const names=['الحزاز','السرخس','الصنوبر','النبات المزهر']; const feats=['لا أوعية ولا بذور','أوعية بلا بذور','أوعية وبذور عارية في مخروط','أوعية وبذور داخل ثمرة']; const i=s%4; return {prompt:`سؤال جديد: ما الصفة الصحيحة عند ${names[i]}؟`,options:[feats[i],feats[(i+1)%4],feats[(i+2)%4]],correct:feats[i]}; }
      case 'bio_plant_hormones': { const r=s>=90?60:s+10; const a=r-50; return {prompt:`سؤال جديد: نسبة أوكسين الجانب المظلل ${r}٪ والانحناء يساوي النسبة ناقص 50، فكم درجة الانحناء؟`,options:[u(a,'درجة'),u(a+10,'درجة'),u(Math.max(0,a-10),'درجة')],correct:u(a,'درجة')}; }
      case 'bio_invertebrates': { const names=['الإسفنج','اللاسع','دودة الأرض','الحلزون','العنكبوت']; const feats=['مسام بلا أنسجة حقيقية','تماثل شعاعي وخلايا لاسعة','جسم مقسم إلى حلقات','قدم عضلية وعباءة','هيكل خارجي وأرجل مفصلية']; const i=s%5; return {prompt:`سؤال جديد: ما الصفة المميزة عند ${names[i]}؟`,options:[feats[i],feats[(i+1)%5],feats[(i+2)%5]],correct:feats[i]}; }
      case 'quant_angles': { const a=s===30?50:s===40?60:s===50?80:s===60?85:s===70?100:110; return {prompt:`سؤال جديد: زاوية على قاطع قياسها ${ar(a)}°، فما قياس متكاملتها المجاورة على الخط المستقيم؟`,options:[`${ar(180-a)}°`,`${ar(a)}°`,'١٨٠°'],correct:`${ar(180-a)}°`}; }
      case 'quant_areas': { const L=s===6?10:s+4; return {prompt:`سؤال جديد: مستطيل طوله ${ar(L)} سم وعرضه ٥ سم حُذف منه مربع ضلعه ٢ سم، فما المساحة الباقية؟`,options:[`${ar(5*L-4)} سم²`,`${ar(5*L)} سم²`,`${ar(5*L-8)} سم²`],correct:`${ar(5*L-4)} سم²`}; }
      case 'quant_circle_angles': { const c=s===60?80:s===80?100:s===100?140:s===120?160:s===140?60:110; return {prompt:`سؤال جديد: زاوية مركزية قياسها ${ar(c)}°، فما قياس المحيطية على قوسها؟`,options:[`${ar(c/2)}°`,`${ar(c)}°`,`${ar(180-c)}°`],correct:`${ar(c/2)}°`}; }
      case 'quant_solids': { const h=s===6?3:s+2; return {prompt:`سؤال جديد: أسطوانة نصف قطرها ٣ سم وارتفاعها ${ar(h)} سم، فما حجمها بدلالة ط؟`,options:[`${ar(9*h)}ط سم³`,`${ar(6*h)}ط سم³`,`${ar(9*h)} سم³`],correct:`${ar(9*h)}ط سم³`}; }
      case 'quant_similarity': { const k=s===5?3:s+2; return {prompt:`سؤال جديد: مثلثان متشابهان معامل التكبير بينهما ${ar(k)}، وضلع في الصغير ٥ سم، فما مناظره في الكبير؟`,options:[`${ar(5*k)} سم`,`${ar(5+k)} سم`,`${ar(k)} سم`],correct:`${ar(5*k)} سم`}; }
      case 'quant_coordinate': { const m=s+2; return {prompt:`سؤال جديد: خط ميله ${ar(m)} ويمر بنقطة الأصل، فما قيمة ص عندما س تساوي ٢؟`,options:[ar(2*m),ar(m+2),ar(m)],correct:ar(2*m)}; }
      case 'quant_scale': { const d=s===6?3:s+3; return {prompt:`سؤال جديد: رسم كل ١ سم فيه يمثل ٤٠ سم حقيقيًا، وقطعة على الرسم طولها ${ar(d)} سم، فما طولها الحقيقي؟`,options:[`${ar(40*d)} سم`,`${ar(40+d)} سم`,`${ar(4*d)} سم`],correct:`${ar(40*d)} سم`}; }
      case 'quant_graphs': { const vals=[10,20,15,25,30]; const n=s===5?1:s+1; const sum=vals[s-1]+vals[n-1]; return {prompt:`سؤال جديد: من رسم الأعمدة، ما مجموع قيمتي الشهرين ${ar(s)} و${ar(n)}؟`,options:[ar(sum),ar(Math.abs(vals[s-1]-vals[n-1])),ar(Math.max(vals[s-1],vals[n-1]))],correct:ar(sum)}; }
      case 'quant_comparison': { const n=s===2?3:s===3?4:s===4?6:s===5?7:8; return {prompt:`سؤال جديد: عند س تساوي ${ar(n)}، قارن: الأولى س تربيع، والثانية ٥س`,options:['القيمة الأولى أكبر','القيمة الثانية أكبر','القيمتان متساويتان'],correct:n>5?'القيمة الأولى أكبر':'القيمة الثانية أكبر'}; }
      case 'quant_insufficient': { const b=s+2; return {prompt:`سؤال جديد: مثلث قاعدته ${ar(b)} سم وارتفاعه ٥ سم، فما مساحته؟`,options:[`${ar(b*5/2)} سم²`,`${ar(b*5)} سم²`,`${ar(b+5)} سم²`],correct:`${ar(b*5/2)} سم²`}; }
      case 'quant_counting': { const n=s===6?3:s+2; return {prompt:`سؤال جديد: لدى طالب ${ar(n)} قمصان و٤ بناطيل، فكم طقمًا مختلفًا؟`,options:[ar(4*n),ar(n+4),ar(n)],correct:ar(4*n)}; }
      case "phys_electric_field": { const n=s+1<=5?s+1:1; const y=(3*n+0); return {prompt:`سؤال جديد: شحنة مقدارها ${fmt(n)} ميكروكولوم في مجال ثابت 3000 نيوتن/كولوم، فما مقدار القوة عليها؟`,options:[u(y,"مللي نيوتن"),u(y+5,"مللي نيوتن"),u(y+(-5)>0?y+(-5):y+10,"مللي نيوتن")],correct:u(y,"مللي نيوتن")}; }
      case "phys_capacitors": { const n=s+1<=5?s+1:1; const y=(6*n+0); return {prompt:`سؤال جديد: مكثف سعته ${fmt(n)} ميكروفاراد على جهد ثابت 6 فولت، فما الشحنة المخزنة؟`,options:[u(y,"ميكروكولوم"),u(y+5,"ميكروكولوم"),u(y+(-5)>0?y+(-5):y+10,"ميكروكولوم")],correct:u(y,"ميكروكولوم")}; }
      case "phys_current_resistance": { const n=s+1<=6?s+1:2; const y=(12/n+0); return {prompt:`سؤال جديد: جهد ثابت 12 فولت على مقاومة ${fmt(n)} أوم، فما التيار؟`,options:[u(y,"أمبير"),u(y+5.0,"أمبير"),u(y+(10.0)>0?y+(10.0):y+10,"أمبير")],correct:u(y,"أمبير")}; }
      case "phys_kirchhoff": { const n=s+1<=5?s+1:1; const y=(1*n+2); return {prompt:`سؤال جديد: تيار أول ${fmt(n)} أمبير وتيار ثانٍ ثابت 2 أمبير يدخلان عقدة، فما التيار الخارج؟`,options:[u(y,"أمبير"),u(y+5,"أمبير"),u(y+(10)>0?y+(10):y+10,"أمبير")],correct:u(y,"أمبير")}; }
      case "phys_magnetism": { const n=s+1<=4?s+1:1; const y=(2*n+0); return {prompt:`سؤال جديد: سلك عمودي على مجال شدته ${fmt(n)} تسلا وتيارُه وطولُه ثابتان بحيث القوة ضعف المجال عدديًا، فما القوة؟`,options:[u(y,"نيوتن"),u(y+5,"نيوتن"),u(y+(10)>0?y+(10):y+10,"نيوتن")],correct:u(y,"نيوتن")}; }
      case "phys_induction": { const n=s+1<=4?s+1:1; const y=(5*n+0); return {prompt:`سؤال جديد: ملف لفاته 5 يتغير تدفقه بمعدل ${fmt(n)} وبر/ثانية، فما القوة الدافعة الحثية؟`,options:[u(y,"فولت"),u(y+5,"فولت"),u(y+(-5)>0?y+(-5):y+10,"فولت")],correct:u(y,"فولت")}; }
      case "phys_transformer": { const n=s+1<=5?s+1:1; const y=(10*n+0); return {prompt:`سؤال جديد: محول أوليه 100 لفة وجهده 10 فولت وثانويه ${fmt(n)} مئات اللفات، فما جهد الثانوي؟`,options:[u(y,"فولت"),u(y+5,"فولت"),u(y+(-5)>0?y+(-5):y+10,"فولت")],correct:u(y,"فولت")}; }
      case "phys_quantum": { const n=s+1<=5?s+1:1; const y=(4*n+0); return {prompt:`سؤال جديد: فوتون تردده ${fmt(n)} بوحدة مبسطة وطاقته أربعة أمثال تردده، فما طاقته؟`,options:[u(y,"وحدة طاقة"),u(y+5,"وحدة طاقة"),u(y+(-5)>0?y+(-5):y+10,"وحدة طاقة")],correct:u(y,"وحدة طاقة")}; }
      case "phys_photoelectric": { const n=s+1<=8?s+1:4; const y=(2*n+-6); return {prompt:`سؤال جديد: تردد ضوء ${fmt(n)} بوحدة مبسطة والعتبة 3 وطاقة الحركة القصوى ضعف ما فوق العتبة، فما طاقتها؟`,options:[u(y,"وحدة طاقة"),u(y+5,"وحدة طاقة"),u(y+(10)>0?y+(10):y+10,"وحدة طاقة")],correct:u(y,"وحدة طاقة")}; }
      case "phys_spectra": { const n=s+1<=6?s+1:2; const y=(12/n+0); return {prompt:`سؤال جديد: فوتون طوله الموجي ${fmt(n)} مئات النانومتر وطاقته تساوي 12 مقسومة على هذا العدد، فما طاقته؟`,options:[u(y,"إلكترون فولت"),u(y+5.0,"إلكترون فولت"),u(y+(10.0)>0?y+(10.0):y+10,"إلكترون فولت")],correct:u(y,"إلكترون فولت")}; }
      case "phys_semiconductors": { const n=s+1<=6?s+1:2; const y=(2*n+-2); return {prompt:`سؤال جديد: حرارة شبه موصل ${fmt(n)} عشرات الدرجات وتوصيليته النسبية في النموذج ضعف العدد ناقص 2، فما توصيليته؟`,options:[u(y,"وحدة"),u(y+5,"وحدة"),u(y+(10)>0?y+(10):y+10,"وحدة")],correct:u(y,"وحدة")}; }
      case "math_polar": { const n=s+1<=6?s+1:2; const y=(0.5*n+0); return {prompt:`سؤال جديد: نقطة قطبية نصف قطرها ${fmt(n)} وزاويتها 60 درجة، فما إحداثيها السيني؟`,options:[u(y,"وحدة"),u(y+5.0,"وحدة"),u(y+(10.0)>0?y+(10.0):y+10,"وحدة")],correct:u(y,"وحدة")}; }
      case "math_statistics": { const n=s+1<=5?s+1:1; const y=(1*n+10); return {prompt:`سؤال جديد: بيانات متوسطها 10 أُضيف ${fmt(n)} إلى كل قيمة فيها، فما المتوسط الجديد؟`,options:[u(y,"وحدة"),u(y+5,"وحدة"),u(y+(-5)>0?y+(-5):y+10,"وحدة")],correct:u(y,"وحدة")}; }
      case "math_conditional_normal": { const n=s+1<=2?s+1:1; const y=(27*n+41); return {prompt:`سؤال جديد: في توزيع طبيعي، ما النسبة التقريبية داخل ${fmt(n)} انحرافات معيارية حول المتوسط بنموذج 41 زائد 27 في العدد؟`,options:[u(y,"٪"),u(y+5,"٪"),u(y+(-5)>0?y+(-5):y+10,"٪")],correct:u(y,"٪")}; }
      case "math_induction_binomial": { const n=s+1<=6?s+1:2; const y=(0.5*n*n+0.5*n); return {prompt:`سؤال جديد: ما مجموع الأعداد الصحيحة من 1 إلى ${fmt(n)}؟`,options:[u(y,"وحدة"),u(y+5.0,"وحدة"),u(y+(-5.0)>0?y+(-5.0):y+10,"وحدة")],correct:u(y,"وحدة")}; }
      case "math_extrema": { const n=s+1<=5?s+1:1; const y=(-1*n*n+6*n); return {prompt:`سؤال جديد: دالة قيمتها سالب مربع x زائد 6x، فما قيمتها عند x يساوي ${fmt(n)}؟`,options:[u(y,"وحدة"),u(y+5,"وحدة"),u(y+(-5)>0?y+(-5):y+10,"وحدة")],correct:u(y,"وحدة")}; }
      case "math_related_rates": { const n=s+1<=5?s+1:1; const y=(6*n+0); return {prompt:`سؤال جديد: دائرة نصف قطرها ${fmt(n)} يزيد بمعدل واحد وباي تقرب 3، فما معدل زيادة مساحتها؟`,options:[u(y,"وحدة²/زمن"),u(y+5,"وحدة²/زمن"),u(y+(-5)>0?y+(-5):y+10,"وحدة²/زمن")],correct:u(y,"وحدة²/زمن")}; }
      case "math_indefinite_integral": { const n=s+1<=4?s+1:0; const y=(1*n+4); return {prompt:`سؤال جديد: دالة أصلية قيمتها مربع x زائد ثابت التكامل، فما قيمتها عند x يساوي 2 إذا كان الثابت ${fmt(n)}؟`,options:[u(y,"وحدة"),u(y+5,"وحدة"),u(y+(-5)>0?y+(-5):y+10,"وحدة")],correct:u(y,"وحدة")}; }
      case "math_definite_integral": { const n=s+1<=4?s+1:1; const y=(1*n*n+0*n); return {prompt:`سؤال جديد: ما تكامل الدالة 2x من صفر إلى ${fmt(n)}؟`,options:[u(y,"وحدة²"),u(y+5,"وحدة²"),u(y+(10)>0?y+(10):y+10,"وحدة²")],correct:u(y,"وحدة²")}; }
      case "math_riemann": { const n=s+2<=8?s+2:2; const y=(8/n+8); return {prompt:`سؤال جديد: مجموع ريمان أيمن للدالة x على الفترة من صفر إلى 4 بعدد ${fmt(n)} مستطيلات، فما قيمته؟`,options:[u(y,"وحدة²"),u(y+5.0,"وحدة²"),u(y+(-5.0)>0?y+(-5.0):y+10,"وحدة²")],correct:u(y,"وحدة²")}; }
      case "math_differential_equations": { const n=s+1<=4?s+1:1; const y=(3*n+0); return {prompt:`سؤال جديد: كمية حالية 3 ومعدلها يساوي ثابتًا ${fmt(n)} مضروبًا فيها، فما معدلها الحالي؟`,options:[u(y,"وحدة/زمن"),u(y+5,"وحدة/زمن"),u(y+(-5)>0?y+(-5):y+10,"وحدة/زمن")],correct:u(y,"وحدة/زمن")}; }
      case "math_vectors": { const n=s+1<=4?s+1:0; const y=(1*n*n+0*n); return {prompt:`سؤال جديد: متجه مركبتاه ${fmt(n)} و4، فما مربع طوله ناقص 16؟`,options:[u(y,"وحدة²"),u(y+5,"وحدة²"),u(y+(10)>0?y+(10):y+10,"وحدة²")],correct:u(y,"وحدة²")}; }
      case "chem_hydrocarbons": { const n=s+1<=5?s+1:1; const y=(2*n+2); return {prompt:`سؤال جديد: ألكان فيه ${fmt(n)} ذرات كربون، فكم ذرة هيدروجين فيه؟`,options:[u(y,"ذرة"),u(y+5,"ذرة"),u(y+(-5)>0?y+(-5):y+10,"ذرة")],correct:u(y,"ذرة")}; }
      case "chem_organic_derivatives": { const n=s+1<=4?s+1:1; const y=(14*n+18); return {prompt:`سؤال جديد: كحول أحادي فيه ${fmt(n)} ذرات كربون وكتلته المولية 14 في العدد زائد 18، فما كتلته؟`,options:[u(y,"غ/مول"),u(y+5,"غ/مول"),u(y+(-5)>0?y+(-5):y+10,"غ/مول")],correct:u(y,"غ/مول")}; }
      case "chem_polymers": { const n=s+1<=6?s+1:2; const y=(28*n+0); return {prompt:`سؤال جديد: سلسلة من ${fmt(n)} وحدات إيثيلين كتلة كل منها 28، فما كتلتها؟`,options:[u(y,"غ/مول"),u(y+5,"غ/مول"),u(y+(-5)>0?y+(-5):y+10,"غ/مول")],correct:u(y,"غ/مول")}; }
      case "chem_biochem": { const n=s+1<=6?s+1:2; const y=(1*n+-1); return {prompt:`سؤال جديد: ببتيد فيه ${fmt(n)} أحماض أمينية، فكم رابطة ببتيدية بينها؟`,options:[u(y,"رابطة"),u(y+5,"رابطة"),u(y+(10)>0?y+(10):y+10,"رابطة")],correct:u(y,"رابطة")}; }
      case "chem_nuclear": { const n=s+1<=4?s+1:0; const y=(80/(2**n)); return {prompt:`سؤال جديد: عينة مشعة بدأت 80 غرامًا ومر عليها ${fmt(n)} أعمار نصف، فكم يتبقى؟`,options:[u(y,"غرام"),u(y+5.0,"غرام"),u(y+(-5.0)>0?y+(-5.0):y+10,"غرام")],correct:u(y,"غرام")}; }
      case "chem_industrial_env": { const n=s+1<=5?s+1:1; const y=(-10*n+100); return {prompt:`سؤال جديد: ملوث داخل 100 وحدة ومرشح كفاءته ${fmt(n)} عشرات بالمئة، فكم وحدة تخرج؟`,options:[u(y,"وحدة"),u(y+5,"وحدة"),u(y+(-5)>0?y+(-5):y+10,"وحدة")],correct:u(y,"وحدة")}; }
      case "chem_naming": { const n=s+1<=4?s+1:1; const y=(1*n+0); return {prompt:`سؤال جديد: كاتيون شحنته موجبة ${fmt(n)} مع أنيونات أحادية الشحنة، فكم أنيونًا يوازنه؟`,options:[u(y,"أنيون"),u(y+5,"أنيون"),u(y+(10)>0?y+(10):y+10,"أنيون")],correct:u(y,"أنيون")}; }
      case "chem_alkenes_alkynes": { const n=s+1<=5?s+1:2; const y=(2*n+-2); return {prompt:`سؤال جديد: ألكاين فيه ${fmt(n)} ذرات كربون، فكم ذرة هيدروجين فيه؟`,options:[u(y,"ذرة"),u(y+5,"ذرة"),u(y+(10)>0?y+(10):y+10,"ذرة")],correct:u(y,"ذرة")}; }
      case "chem_esters_amides": { const n=s+1<=6?s+1:2; const y=(14*n+32); return {prompt:`سؤال جديد: إستر بسيط كتلته المولية 14 في عدد كربوناته زائد 32 وعددها ${fmt(n)}، فما كتلته؟`,options:[u(y,"غ/مول"),u(y+5,"غ/مول"),u(y+(-5)>0?y+(-5):y+10,"غ/مول")],correct:u(y,"غ/مول")}; }
      case "chem_amino_acids": { const n=s+1<=6?s+1:2; const y=(100*n+-18); return {prompt:`سؤال جديد: ببتيد كتلته التقريبية 100 في عدد أحماضه ناقص 18 وعددها ${fmt(n)}، فما كتلته؟`,options:[u(y,"غ/مول"),u(y+5,"غ/مول"),u(y+(-5)>0?y+(-5):y+10,"غ/مول")],correct:u(y,"غ/مول")}; }
      case "chem_green": { const n=s+1<=9?s+1:2; const y=(10*n+0); return {prompt:`سؤال جديد: ناتج مرغوب كتلته ${fmt(n)} عشرات الغرامات من متفاعلات 100 غرام، فما اقتصاد الذرة؟`,options:[u(y,"٪"),u(y+5,"٪"),u(y+(-5)>0?y+(-5):y+10,"٪")],correct:u(y,"٪")}; }
      case "bio_worms_mollusks": { const names=["الدودة المفلطحة", "الدودة الأسطوانية", "دودة الأرض", "الحلزون", "الأخطبوط"]; const feats=["جسم مفلطح بلا تجويف", "جسم أسطواني مدبب الطرفين", "جسم مقسم إلى حلقات", "قدم عضلية وصدفة", "أذرع وقدم عضلية معدلة"]; const i=s%5; return {prompt:`سؤال جديد: ما الصفة المميزة عند ${names[i]}؟`,options:[feats[i],feats[(i+1)%5],feats[(i+2)%5]],correct:feats[i]}; }
      case "bio_arthropods": { const names=["النحلة", "العنكبوت", "الجمبري", "أم أربع وأربعين", "نجم البحر"]; const feats=["ست أرجل وثلاثة أجزاء", "ثماني أرجل وجزآن", "عشر أرجل وقشرة", "أرجل كثيرة وجسم مقسم", "تماثل شعاعي وأقدام أنبوبية"]; const i=s%5; return {prompt:`سؤال جديد: ما الصفة المميزة عند ${names[i]}؟`,options:[feats[i],feats[(i+1)%5],feats[(i+2)%5]],correct:feats[i]}; }
      case "bio_vertebrates": { const names=["السمكة", "الضفدع", "السحلية", "العصفور", "الأرنب"]; const feats=["خياشيم وزعانف", "جلد رطب وتحول", "حراشف جافة", "ريش وأجنحة", "شعر وغدد لبنية"]; const i=s%5; return {prompt:`سؤال جديد: ما الصفة المميزة عند ${names[i]}؟`,options:[feats[i],feats[(i+1)%5],feats[(i+2)%5]],correct:feats[i]}; }
      case "bio_fish_amphibians": { const names=["السمكة", "الشرغوف", "الضفدع البالغ", "السلمندر", "سمكة الرئة"]; const feats=["خياشيم وزعانف", "خياشيم وذيل سباحة", "رئتان وجلد رطب", "جلد رطب وذيل", "خياشيم ورئة بدائية"]; const i=s%5; return {prompt:`سؤال جديد: ما الصفة المميزة عند ${names[i]}؟`,options:[feats[i],feats[(i+1)%5],feats[(i+2)%5]],correct:feats[i]}; }
      case "bio_reptiles_birds": { const names=["السحلية", "الثعبان", "السلحفاة", "العصفور", "البطريق"]; const feats=["حراشف وأربع أرجل", "حراشف بلا أرجل", "درع عظمي", "ريش وطيران", "ريش وسباحة"]; const i=s%5; return {prompt:`سؤال جديد: ما الصفة المميزة عند ${names[i]}؟`,options:[feats[i],feats[(i+1)%5],feats[(i+2)%5]],correct:feats[i]}; }
      case "bio_mammals": { const names=["الأرنب", "الخفاش", "الحوت", "خلد الماء", "الكنغر"]; const feats=["شعر ورضاعة", "أجنحة جلدية ورضاعة", "زعانف ورضاعة", "يضع البيض ويرضع", "جراب لحمل الصغير"]; const i=s%5; return {prompt:`سؤال جديد: ما الصفة المميزة عند ${names[i]}؟`,options:[feats[i],feats[(i+1)%5],feats[(i+2)%5]],correct:feats[i]}; }
      case "bio_skeletal_muscular": { const names=["العظم", "العضلة", "المفصل", "الوتر", "الرباط"]; const feats=["دعم وحماية", "انقباض وحركة", "محور دوران", "يصل عضلة بعظم", "يصل عظمًا بعظم"]; const i=s%5; return {prompt:`سؤال جديد: ما الصفة المميزة عند ${names[i]}؟`,options:[feats[i],feats[(i+1)%5],feats[(i+2)%5]],correct:feats[i]}; }
      case "bio_nervous_hormonal": { const names=["الخلية العصبية", "الدماغ", "الغدة النخامية", "البنكرياس", "الغدة الدرقية"]; const feats=["تنقل إشارة كهربائية", "يعالج ويصدر الأوامر", "تنظم غددًا أخرى", "يفرز الإنسولين", "تنظم الأيض"]; const i=s%5; return {prompt:`سؤال جديد: ما الصفة المميزة عند ${names[i]}؟`,options:[feats[i],feats[(i+1)%5],feats[(i+2)%5]],correct:feats[i]}; }
      case "bio_circulatory_respiratory": { const names=["القلب", "الشريان", "الوريد", "الشعيرة", "الحويصلة"]; const feats=["يضخ الدم", "يحمل الدم بعيدًا عن القلب", "يعيد الدم إلى القلب", "مكان التبادل مع الخلايا", "تبادل الغازات"]; const i=s%5; return {prompt:`سؤال جديد: ما الصفة المميزة عند ${names[i]}؟`,options:[feats[i],feats[(i+1)%5],feats[(i+2)%5]],correct:feats[i]}; }
      case "bio_excretory_digestive": { const names=["المعدة", "الأمعاء الدقيقة", "الكبد", "الكلية", "المثانة"]; const feats=["هضم ميكانيكي وكيميائي", "امتصاص الغذاء", "إنتاج العصارة الصفراوية", "ترشيح الدم", "تخزين البول"]; const i=s%5; return {prompt:`سؤال جديد: ما الصفة المميزة عند ${names[i]}؟`,options:[feats[i],feats[(i+1)%5],feats[(i+2)%5]],correct:feats[i]}; }
      case "bio_immune": { const names=["الخلية البائية", "الخلية التائية", "الجسم المضاد", "خلية الذاكرة", "الخلية البلعمية"]; const feats=["تنتج الأجسام المضادة", "تنسق وتقتل المصابة", "يرتبط بالمستضد", "استجابة سريعة لاحقة", "تبتلع الممرضات"]; const i=s%5; return {prompt:`سؤال جديد: ما الصفة المميزة عند ${names[i]}؟`,options:[feats[i],feats[(i+1)%5],feats[(i+2)%5]],correct:feats[i]}; }
      case "quant_linear_equations": { const n=s+1<=6?s+1:1; const y=(2*n+4); return {prompt:`سؤال جديد: إذا كانت س تساوي ${ar(n)} فما قيمة ٢س زائد ٤؟`,options:[`${ar(y)} وحدة`,`${ar(y+5)} وحدة`,`${ar(y+(-5)>0?y+(-5):y+10)} وحدة`],correct:`${ar(y)} وحدة`}; }
      case "quant_exponents_powers": { const n=s+1<=5?s+1:1; const y=(2**n); return {prompt:`سؤال جديد: ما قيمة ٢ أس ${ar(n)}؟`,options:[`${ar(y)} وحدة`,`${ar(y+5)} وحدة`,`${ar(y+(-5)>0?y+(-5):y+10)} وحدة`],correct:`${ar(y)} وحدة`}; }
      case "quant_roots": { const n=s+1<=6?s+1:2; const y=(1*n*n+0*n); return {prompt:`سؤال جديد: مربع ضلعه ${ar(n)} فما مساحته؟`,options:[`${ar(y)} وحدة²`,`${ar(y+5)} وحدة²`,`${ar(y+(-5)>0?y+(-5):y+10)} وحدة²`],correct:`${ar(y)} وحدة²`}; }
      case "quant_quadratic_identities": { const n=s+1<=4?s+1:1; const y=(1*n*n+6*n); return {prompt:`سؤال جديد: إذا كانت س تساوي ${ar(n)} فما قيمة مربع س زائد ٣ ناقص ٩؟`,options:[`${ar(y)} وحدة²`,`${ar(y+5)} وحدة²`,`${ar(y+(-5)>0?y+(-5):y+10)} وحدة²`],correct:`${ar(y)} وحدة²`}; }
      case "quant_inequalities_abs": { const n=s+1<=5?s+1:1; const y=(1*n+0); return {prompt:`سؤال جديد: ما القيمة المطلقة للعدد سالب ${ar(n)}؟`,options:[`${ar(y)} وحدة`,`${ar(y+5)} وحدة`,`${ar(y+(10)>0?y+(10):y+10)} وحدة`],correct:`${ar(y)} وحدة`}; }
      case "quant_patterns_sequences": { const n=s+1<=6?s+1:1; const y=(4*n+-1); return {prompt:`سؤال جديد: متتابعة حدها الأول ٣ وفرقها ٤، فما حدها رقم ${ar(n)}؟`,options:[`${ar(y)} وحدة`,`${ar(y+5)} وحدة`,`${ar(y+(-5)>0?y+(-5):y+10)} وحدة`],correct:`${ar(y)} وحدة`}; }
      case "quant_system_equations": { const n=s+1<=8?s+1:2; const y=(-1*n+10); return {prompt:`سؤال جديد: إذا كانت س تساوي ${ar(n)} وس زائد ص يساوي ١٠ فما ص؟`,options:[`${ar(y)} وحدة`,`${ar(y+5)} وحدة`,`${ar(y+(10)>0?y+(10):y+10)} وحدة`],correct:`${ar(y)} وحدة`}; }
      case "quant_compound_percent": { const n=s+1<=10?s+1:5; const y=(9*n+0); return {prompt:`سؤال جديد: سعر ${ar(n)} عشرات الريالات خصم منه ١٠٪ فما سعره؟`,options:[`${ar(y)} ريال`,`${ar(y+5)} ريال`,`${ar(y+(-5)>0?y+(-5):y+10)} ريال`],correct:`${ar(y)} ريال`}; }
      case "quant_relative_speed": { const n=s+1<=6?s+1:2; const y=(10*n+40); return {prompt:`سؤال جديد: سيارتان تتقابلان بسرعتين ٤٠ و${ar(n)} عشرات كم/ساعة فما سرعة اقترابهما؟`,options:[`${ar(y)} كم/ساعة`,`${ar(y+5)} كم/ساعة`,`${ar(y+(-5)>0?y+(-5):y+10)} كم/ساعة`],correct:`${ar(y)} كم/ساعة`}; }
      case "quant_weighted_mean": { const n=s+10<=30?s+10:10; const y=((10*n+40)/(n+10)); return {prompt:`سؤال جديد: مجموعة متوسطها ١٠ وعددها ${ar(n)} وأخرى ١٠ طلاب متوسطهم ٤، فما المتوسط المرجح؟`,options:[`${ar(y)} درجة`,`${ar(y+5.0)} درجة`,`${ar(y+(-5.0)>0?y+(-5.0):y+10)} درجة`],correct:`${ar(y)} درجة`}; }
      case "quant_order_operations": { const n=s+1<=6?s+1:1; const y=(3*n+2); return {prompt:`سؤال جديد: ما قيمة ٢ زائد ٣ في ${ar(n)}؟`,options:[`${ar(y)} وحدة`,`${ar(y+5)} وحدة`,`${ar(y+(-5)>0?y+(-5):y+10)} وحدة`],correct:`${ar(y)} وحدة`}; }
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

      case 'phys_fluids': return 'أسهم الضغط حول النقطة تطول بتناسب مع العمق، وشكل الخزان لا يغير الضغط عند العمق نفسه.';
      case 'phys_bernoulli': return 'عمود مقياس الضغط في الجزء الضيق أخفض، لأن سرعة الماء هناك أكبر وضغطه أقل على الارتفاع نفسه.';
      case 'phys_thermo': return 'الحرارة الداخلة ثابتة، وكلما بذل الغاز شغلًا أكبر ارتفع المكبس أكثر وبقيت طاقة داخلية أقل.';
      case 'phys_gas_expansion': return 'المكبس حر فالضغط ثابت، وارتفاعه يتناسب مع الحرارة المطلقة بالكلفن لا بالمئوية.';
      case 'phys_waves': return 'النافذة ثابتة العرض وسرعة الموجة ثابتة، فتردد أعلى يعني قممًا أكثر وطولًا موجيًا أقصر والسعة ثابتة.';
      case 'phys_sound': return 'مراكز الجبهات تنزاح خلف المصدر المتحرك، فتتقارب الجبهات أمامه وتتباعد خلفه.';
      case 'phys_mirrors': return 'الزاويتان مرسومتان من العمود المقام المتقطع، ويبقيان متساويتين مهما مالت الأشعة.';
      case 'phys_lenses': return 'الأشعة المتوازية مع المحور تتجمع في البؤرة، وبعدها عن العدسة هو البعد البؤري المرسوم بمقياس متناسب.';
      case 'phys_optics': return 'شعاع مركز العدسة وشعاع مواز للمحور يلتقيان عند رأس الصورة المقلوبة، وأبعاد الرسم بمقياس واحد.';
      case 'phys_interference': return 'عند فرق مسار صحيح تتطابق القمم فتكبر المحصلة، وعند نصف صحيح تلتقي قمة بقاع فتلغى.';
      case 'phys_coulomb': return 'أسهم التنافر تقصر بسرعة مع المسافة لأن القوة تتناسب عكسيًا مع مربعها لا معها مباشرة.';
      case 'math_solids': return 'الحجم يمتلئ بمكعبات وحدة، والمساحة السطحية تغطي الأوجه الستة فقط.';
      case 'math_transformations': return 'الصورة نسخة مطابقة للأصل منقولة فقط، فالأطوال والزوايا محفوظة.';
      case 'math_probability': return 'كل خط مصافحة واحدة، وعدد الخطوط أقل من ضعف عدد الأشخاص لأن كل مصافحة تعد مرة واحدة.';
      case 'math_polynomials': return 'نقطتا التقاطع مع محور x هما الجذران، وبينهما يقع رأس القطع المكافئ.';
      case 'math_exp_log': return 'كل أس جديد يضاعف العمود، وهذا هو النمو الأسي بعينه.';
      case 'math_matrices': return 'ظلّل القطرين: اضرب الرئيس واطرح منه حاصل ضرب الثانوي.';
      case 'math_trig_identities': return 'الإسقاطان هما ضلعا مثلث قائم وتره نصف قطر دائرة الوحدة.';
      case 'math_sine_law': return 'الضلع المقابل لزاوية 30° يساوي نصف قطر الدائرة المحيطة، لأن قطرها ضعف طوله.';
      case 'math_circular_functions': return 'قارن ارتفاع النقطة على المنحنى بقيمتها: قمة عند 90° وقاع عند 270°.';
      case 'math_trig_equations': return 'الخط الأفقي الواحد يقطع الدائرة في نقطتين لهما الجيب نفسه.';
      case 'math_conics': return 'كل نقطة على القطع المكافئ بعدها عن البؤرة يساوي بعدها عن الدليل.';
      case 'chem_vsepr': return 'المناطق تتنافر فتتباعد إلى أبعد مواضع، وكلها روابط هنا بلا أزواج وحيدة.';
      case 'chem_equilibrium': return 'رسم تقريبي: ضغط أعلى يدفع الاتزان نحو جانب مولات الغاز الأقل، أي الأمونيا.';
      case 'chem_titration': return 'القفزة الحادة في المنحنى قرب 25 مل هي منطقة التكافؤ، لا صعود تدريجي منتظم.';
      case 'chem_analysis': return 'حجم السحاحة المستهلك هو مفتاح الحساب، وحجم العينة ثابت في القارورة.';
      case 'chem_thermochem': return 'كلما ارتفعت الحرارة كبر أثر الإنتروبي الموجبة وازدادت سالبية الطاقة الحرة.';
      case 'chem_heat_reactions': return 'حرارة الاحتراق تتناسب مع عدد المولات، والمسعر يستقبل الحرارة المنطلقة.';
      case 'chem_redox': return 'الزنك يفقد إلكترونات فيتأكسد، وأيونات النحاس تكسبها فتختزل وتترسب نحاسًا.';
      case 'chem_galvanic': return 'في التحليل الكهربائي مصدر خارجي يجبر التفاعل، والمصعد موجب لكنه موضع الأكسدة.';
      case 'chem_electrochem': return 'خلايا على التوالي تجمع جهودها، فيزداد سطوع المصباح.';
      case 'chem_organic_intro': return 'كل كربون إضافي في الألكان يضيف ذرتي هيدروجين إلى الصيغة.';
      case 'chem_functional_groups': return 'المجموعة المظللة وحدها تتغير، وهي التي تسمي عائلة المركب.';
      case 'bio_mendel': return 'المسافة بين موقعي الجينين تتناسب مع احتمال العبور بينهما، والنسبة توقع احتمالي لا عدد مضمون.';
      case 'bio_dna': return 'كل درجة زوج قواعد متكامل، وعلامة القطع عند تسلسل محدد يعرفه إنزيم القطع.';
      case 'bio_mutations': return 'قارن حدود الكودونات قبل الحذف وبعده: مضاعفات الثلاثة وحدها تحفظ الإطار.';
      case 'bio_evolution': return 'كل فراشة تمثل نحو عشر الجماعة، والداكنة تنجو أكثر على الجذع الداكن فتزيد نسبتها.';
      case 'bio_classification': return 'المستوى المظلل أضيق مما فوقه وأعم مما تحته، والفيروس لا يدخل هذا الهرم لأنه لا خلوي.';
      case 'bio_bacteria': return 'الخلايا المرسومة بعددها الحقيقي في النموذج: كل انشطار يضاعف العدد.';
      case 'bio_protists': return 'الكائن المظلل وحده يتغير، ولاحظ وسيلة حركته وشكل خليته حقيقية النواة.';
      case 'bio_fungi': return 'الجسم الثمري فوق الجذع، ومعظم الفطر خيوط منتشرة داخله تمتص الغذاء بعد هضمه خارجيًا.';
      case 'bio_plants': return 'قارن الارتفاع والتراكيب: أوعية وبذور وأزهار تظهر تدريجيًا في المجموعات الأرقى.';
      case 'bio_plant_hormones': return 'نقاط الأوكسين في الجانب المظلل، واستطالته الزائدة تدفع قمة الساق نحو الضوء.';
      case 'bio_invertebrates': return 'الحيوان المظلل وحده يتغير، وقارن صفته المميزة ببقية اللافقاريات.';
      case 'quant_angles': return 'الزوايا المتناظرة في الموضع نفسه عند كل خط، والمتجاورة على الخط المستقيم تكمل بعضها إلى ١٨٠°.';
      case 'quant_areas': return 'المربع الأبيض محذوف من المساحة، وطول المستطيل وعرضه مرسومان بمقياس واحد.';
      case 'quant_circle_angles': return 'الزاويتان على القوس العلوي نفسه: المركزية من المركز والمحيطية من نقطة على الدائرة.';
      case 'quant_solids': return 'نصف القطر ثابت والارتفاع وحده يتغير، فالحجم يتغير بالنسبة نفسها.';
      case 'quant_similarity': return 'المثلثان مرسومان بمقياس واحد: الزوايا ثابتة والأضلاع تكبر بمعامل التكبير.';
      case 'quant_coordinate': return 'المثلث المتقطع يبين الارتفاع مقابل امتداد واحد، ونسبتهما هي الميل.';
      case 'quant_scale': return 'كل سنتيمتر على المسطرة يقابل ٥٠ سنتيمترًا حقيقيًا، والقطعة مرسومة بطولها على الرسم.';
      case 'quant_graphs': return 'ارتفاع كل عمود متناسب مع قيمته، والعمود المظلل هو الشهر المختار.';
      case 'quant_comparison': return 'طولا الشريطين متناسبان مع القيمتين، فالأطول هو الأكبر.';
      case 'quant_insufficient': return 'الارتفاع متقطع ومجهول، فتتغير المساحة بتغيره رغم ثبات القاعدة.';
      case 'quant_counting': return 'كل نقطة في الشبكة طقم واحد: عمود للقميص وصف للبنطال.';
      case "phys_electric_field": return "المجال ثابت، فكلما زادت الشحنة زادت القوة بالنسبة نفسها.";
      case "phys_capacitors": return "الجهد ثابت، وعدد الشحنات المرسومة يزيد مع السعة.";
      case "phys_current_resistance": return "الجهد ثابت، فكلما زادت المقاومة قل التيار.";
      case "phys_kirchhoff": return "التياران الداخلان يجمعان في السلك الخارج.";
      case "phys_magnetism": return "السلك عمودي على المجال، فالقوة عند أقصاها وتزيد مع المجال.";
      case "phys_induction": return "عدد اللفات ثابت، فكلما أسرع تغير التدفق زادت القوة الدافعة.";
      case "phys_transformer": return "جهد الثانوي يتناسب مع عدد لفاته مقارنة بالأولي.";
      case "phys_quantum": return "كل فوتون يحمل طاقة أكبر كلما زاد التردد.";
      case "phys_photoelectric": return "ما فوق العتبة وحده يتحول إلى طاقة حركة للإلكترون.";
      case "phys_spectra": return "الطول الموجي الأطول يعني فوتونًا أقل طاقة.";
      case "phys_semiconductors": return "الحرارة تحرر حاملات شحنة أكثر في شبه الموصل.";
      case "math_polar": return "عند زاوية 60 يكون الإحداثي السيني نصف نصف القطر.";
      case "math_statistics": return "إضافة الثابت نفسه لكل قيمة ترفع المتوسط بالمقدار نفسه.";
      case "math_conditional_normal": return "كلما اتسع النطاق حول المتوسط ضم نسبة أكبر من القيم.";
      case "math_induction_binomial": return "المجموع يساوي نصف حاصل ضرب العدد في الذي يليه.";
      case "math_extrema": return "القمة عند منتصف الجذرين، وقبلها صعود وبعدها هبوط.";
      case "math_related_rates": return "معدل المساحة يتناسب مع نصف القطر عند ثبات معدل نموه.";
      case "math_indefinite_integral": return "تغير الثابت يزيح المنحنى عموديًا دون تغيير ميله.";
      case "math_definite_integral": return "المساحة تحت الخط مثلث قاعدته الحد الأعلى وارتفاعه ضعفها.";
      case "math_riemann": return "بزيادة المستطيلات يقترب المجموع من المساحة الحقيقية 8.";
      case "math_differential_equations": return "المعدل يكبر لأن الكمية نفسها تكبر.";
      case "math_vectors": return "مربع الطول مجموع مربعي المركبتين.";
      case "chem_hydrocarbons": return "كل كربون إضافي في الألكان يضيف هيدروجينين.";
      case "chem_organic_derivatives": return "كل مجموعة كربون وهيدروجين إضافية تزيد الكتلة 14.";
      case "chem_polymers": return "كتلة السلسلة مجموع كتل وحداتها المتكررة.";
      case "chem_biochem": return "عدد الروابط بين الوحدات أقل من عدد الوحدات بواحد.";
      case "chem_nuclear": return "كل عمر نصف يبقي نصف ما كان موجودًا.";
      case "chem_industrial_env": return "كلما زادت كفاءة المرشح قل الملوث الخارج.";
      case "chem_naming": return "مجموع الشحنات الموجبة يساوي مجموع السالبة.";
      case "chem_alkenes_alkynes": return "الرابطة الثلاثية تنقص الهيدروجين أربعة عن الألكان.";
      case "chem_esters_amides": return "إطالة السلسلة الكربونية تزيد الكتلة بانتظام.";
      case "chem_amino_acids": return "كل حمض أميني يضيف كتلة ويفقد ماء عند الارتباط.";
      case "chem_green": return "كلما دخلت كتلة أكبر في الناتج المرغوب قلت النفايات.";
      case "bio_worms_mollusks": return "حرّك المنزلق وقارن صفة كل كائن مظلل بغيره.";
      case "bio_arthropods": return "حرّك المنزلق ولاحظ الأرجل والهيكل في كل كائن.";
      case "bio_vertebrates": return "حرّك المنزلق وقارن صفة كل طائفة مظللة.";
      case "bio_fish_amphibians": return "حرّك المنزلق وقارن التنفس وبيئة كل كائن.";
      case "bio_reptiles_birds": return "حرّك المنزلق وقارن الغطاء وطريقة الحركة.";
      case "bio_mammals": return "حرّك المنزلق وقارن صفة كل ثديي مظلل.";
      case "bio_skeletal_muscular": return "حرّك المنزلق وقارن وظيفة كل جزء مظلل.";
      case "bio_nervous_hormonal": return "حرّك المنزلق وقارن سرعة الإشارة ومداها.";
      case "bio_circulatory_respiratory": return "حرّك المنزلق وتتبع مسار الدم والهواء.";
      case "bio_excretory_digestive": return "حرّك المنزلق وقارن وظيفة كل عضو مظلل.";
      case "bio_immune": return "حرّك المنزلق وقارن دور كل عنصر مناعي.";
      case "quant_linear_equations": return "كل زيادة في س بواحد تزيد الناتج باثنين.";
      case "quant_exponents_powers": return "كل زيادة في الأس تضاعف القيمة.";
      case "quant_roots": return "ضلع المربع هو جذر مساحته.";
      case "quant_quadratic_identities": return "المساحة الكلية مجموع أجزاء المربع الأربعة.";
      case "quant_inequalities_abs": return "المسافة عن الصفر موجبة دائمًا.";
      case "quant_patterns_sequences": return "كل حد يزيد عن سابقه بالمقدار الثابت نفسه.";
      case "quant_system_equations": return "مجموع القيمتين ثابت، فزيادة إحداهما تنقص الأخرى.";
      case "quant_compound_percent": return "الخصم الثاني يحسب من السعر بعد الأول.";
      case "quant_relative_speed": return "عند التقابل تعمل السرعتان معًا على تقصير المسافة.";
      case "quant_weighted_mean": return "المجموعة الأكبر تسحب المتوسط العام نحوها.";
      case "quant_order_operations": return "الضرب ينفذ قبل الجمع مهما كان موضعه.";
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
      case 'phys_fluids': return `ضغط الماء وحده = 1000 × 10 × ${s} = ${10*s} كيلوباسكال على عمق ${s} متر`;
      case 'phys_bernoulli': return `فرق الضغط بين الواسع والضيق = 0.5 × (${s}² − 2²) = ${fmt(0.5*(s*s-4))} كيلوباسكال، وضغط الضيق أقل`;
      case 'phys_thermo': return `التغير في الطاقة الداخلية = 500 − ${s} = ${500-s} جول`;
      case 'phys_gas_expansion': return `الحجم = 3 × ${s} ÷ 300 = ${fmt(s/100)} لتر عند ضغط ثابت`;
      case 'phys_waves': return `الطول الموجي = 12 ÷ ${s} = ${fmt(12/s)} متر عند تردد ${s} هرتز`;
      case 'phys_sound': return `التردد المسموع = 640 × 320 ÷ (320 − ${s}) = ${fmt(640*320/(320-s))} هرتز تقريبًا`;
      case 'phys_mirrors': return `زاوية السقوط ${s} درجة من العمود المقام، وزاوية الانعكاس ${s} درجة أيضًا`;
      case 'phys_lenses': return `عدسة محدبة بعدها البؤري ${s} سنتيمترًا، وقدرتها ${fmt(100/s)} ديوبتر`;
      case 'phys_optics': return `بعد الصورة = ${fmt(10*s/(s-10))} سنتيمترًا، ومقدار التكبير ${fmt(10/(s-10))} والصورة مقلوبة`;
      case 'phys_interference': return `فرق المسار ${fmt(s)} طول موجي: تداخل ${Number.isInteger(s)?'بناء وسعة محصلة مضاعفة':'هدام وسعة محصلة صفر'}`;
      case 'phys_coulomb': return `قوة التنافر = 9 ÷ ${s}² = ${fmt(9/(s*s))} مللي نيوتن على مسافة ${s} متر`;
      case 'math_solids': return `حرف المكعب ${s} سم: الحجم ${s**3} سم³، والمساحة السطحية ${6*s*s} سم²`;
      case 'math_transformations': return `إزاحة ${s} وحدات يمينًا: الرأس (1, 2) ينتقل إلى (${1+s}, 2) دون تغير في الشكل`;
      case 'math_probability': return `${s} أشخاص: عدد المصافحات = ${s} × ${s-1} ÷ 2 = ${s*(s-1)/2}`;
      case 'math_polynomials': return `الجذران −2 و${s}: الدالة (x + 2)(x − ${s}) ومجموع الجذرين ${s-2}`;
      case 'math_exp_log': return `القوة 2 مرفوعة إلى ${s} تساوي ${2**s}، أي log₂ ${2**s} = ${s}`;
      case 'math_matrices': return `المحدد = ${s} × 3 − 1 × 2 = ${3*s-2}`;
      case 'math_trig_identities': return `عند ${s}°: الجيب ${fmt(Math.sin(s*Math.PI/180))} وجيب التمام ${fmt(Math.cos(s*Math.PI/180))} ومجموع مربعيهما 1`;
      case 'math_sine_law': return `الضلع ${s} مقابل 30°: قطر الدائرة المحيطة ${2*s} ونصف قطرها ${s}`;
      case 'math_circular_functions': return `عند ${s}°: sin تساوي ${fmt(Math.sin(s*Math.PI/180))} وcos تساوي ${fmt(Math.cos(s*Math.PI/180))}`;
      case 'math_trig_equations': return `حلا sin x = sin ${s}° في [0°, 180°] هما ${s}° و${180-s}°`;
      case 'math_conics': return `القطع y² = ${4*s}x: البؤرة (${s}, 0) والدليل x = ${-s}`;
      case 'chem_vsepr': return `${s} مناطق كثافة كلها روابط: الشكل ${s===2?'خطي والزاوية 180°':s===3?'مثلث مستوٍ والزاوية 120°':'رباعي الأوجه والزاوية 109.5°'}`;
      case 'chem_equilibrium': return `الضغط ${s} ضغط جوي: الاتزان ينزاح نحو الأمونيا لأن مولات الغاز تنقص من 4 إلى 2`;
      case 'chem_titration': return `أضيف ${s} مل NaOH أي ${fmt(0.1*s)} مليمول مقابل 2.5 مليمول HCl: المحلول ${s<25?'حمضي قبل التكافؤ':s===25?'عند نقطة التكافؤ':'قاعدي بعد التكافؤ بفائض قاعدة'}`;
      case 'chem_analysis': return `استهلك ${s} مل NaOH بتركيز 0.5 مول/لتر لمعادلة 25 مل عينة، فتركيز العينة ${fmt(0.5*s/25)} مول/لتر`;
      case 'chem_thermochem': return `عند ${s} كلفن: تغير الطاقة الحرة = ‎-100 - ${s} × 0.2 = ${fmt(-100-0.2*s)} كيلوجول، فالتفاعل تلقائي`;
      case 'chem_heat_reactions': return `احتراق ${s} مول ميثان يطلق ${890*s} كيلوجول وتغير إنثالبيه الكلي ‎-${890*s} كيلوجول`;
      case 'chem_redox': return `${s} مول زنك فقد ${2*s} مول إلكترون وتأكسد، وكسبتها أيونات النحاس فاختزلت إلى ${s} مول نحاس`;
      case 'chem_galvanic': return `تيار ${s} أمبير لمدة 100 ثانية يعني شحنة ${100*s} كولوم، والمصعد أكسدة والمهبط اختزال`;
      case 'chem_electrochem': return `${s} خلايا دانيال على التوالي تعطي جهدًا قدره ${fmt(1.1*s)} فولت`;
      case 'chem_organic_intro': return `ألكان فيه ${s} كربون صيغته C${s}H${2*s+2}`;
      case 'chem_functional_groups': return ['المجموعة ‎-OH: عائلة الكحولات ومثالها الإيثانول','المجموعة ‎-COOH: عائلة الأحماض الكربوكسيلية ومثالها حمض الأسيتيك','المجموعة ‎-NH₂: عائلة الأمينات ومثالها الميثيل أمين','المجموعة ‎-CHO: عائلة الألدهيدات ومثالها الأسيتالدهيد'][s-1];
      case 'bio_mendel': return `المسافة ${s} وحدة خريطة، فالمؤتلفات المتوقعة ${s} من كل 100 جاميت والأبوية ${100-s}`;
      case 'bio_dna': return `القطعة ${s} زوج قواعد، أي ${2*s} نيوكليوتيدًا في الشريطين المتكاملين`;
      case 'bio_mutations': return s%3===0?`حذف ${s} قواعد يحذف ${s/3} حمض أميني دون إزاحة إطار القراءة`:`حذف ${s} قواعد يزيح إطار القراءة فيتغير ما بعده`;
      case 'bio_evolution': return `بعد ${s} أجيال نسبة الداكنة ${fmt(20+1.5*s)}٪ في النموذج التعليمي`;
      case 'bio_classification': return (()=>{const r=['مملكة الحيوان','شعبة الحبليات','طائفة الثدييات','رتبة الرئيسيات','فصيلة الإنسانية','جنس الإنسان'][s-1];return `المستوى المظلل: ${r}، وهو المستوى رقم ${s} من الأعم إلى الأخص`;})();
      case 'bio_bacteria': return `بعد ${s} انشطارات: ${2**s} خلية بدءًا من خلية واحدة إذا بقيت كلها حية`;
      case 'bio_protists': return (()=>{const n=['الأميبا','البراميسيوم','اليوجلينا','الدياتوم'][s-1];const f=['تتحرك وتتغذى بالأقدام الكاذبة','تتحرك بالأهداب ولها فجوة منقبضة','تتحرك بسوط وتصنع غذاءها في الضوء','جدارها سيليكي وتصنع غذاءها بالبناء الضوئي'][s-1];return `المظلل: ${n}، و${f}`;})();
      case 'bio_fungi': return `رطوبة ${s}٪ تعطي ${fmt(s/10)} وحدات نمو نسبية في النموذج التعليمي`;
      case 'bio_plants': return (()=>{const n=['الحزاز','السرخس','الصنوبر','النبات المزهر'][s-1];const f=['لا أوعية ولا بذور ويعيش قرب الرطوبة','له أوعية ويتكاثر بالأبواغ لا البذور','له أوعية وبذور عارية في مخروط','له أوعية وأزهار وبذور داخل ثمرة'][s-1];return `المظلل: ${n}، و${f}`;})();
      case 'bio_plant_hormones': return `أوكسين الجانب المظلل ${s}٪، فانحناء الساق نحو الضوء ${s-50} درجة في النموذج`;
      case 'bio_invertebrates': return (()=>{const n=['الإسفنج','اللاسع','دودة الأرض','الحلزون','العنكبوت'][s-1];const f=['يرشح الماء بمسامه وبلا أنسجة حقيقية','شعاعي التماثل ويلسع بخلايا لاسعة','جسمه مقسم إلى حلقات','له قدم عضلية وعباءة وصدفة','له هيكل خارجي وثماني أرجل مفصلية'][s-1];return `المظلل: ${n}، و${f}`;})();
      case 'quant_angles': return `الزاوية الحادة ${ar(s)}°، والمتناظرة معها ${ar(s)}°، والمتكاملة المجاورة ${ar(180-s)}°`;
      case 'quant_areas': return `المساحة الباقية ${ar(s)} × ٥ − ٢ × ٢ = ${ar(5*s-4)} سم²، والمحيط الخارجي ${ar(2*(s+5))} سم`;
      case 'quant_circle_angles': return `المركزية ${ar(s)}° تساوي قوسها، والمحيطية على القوس نفسه ${ar(s/2)}°`;
      case 'quant_solids': return `حجم الأسطوانة ط × ٣² × ${ar(s)} = ${ar(9*s)}ط سم³`;
      case 'quant_similarity': return `معامل التكبير ${ar(s)}: ضلع ٤ سم في الصغير يناظره ${ar(4*s)} سم في الكبير، ونسبة المساحتين ${ar(s*s)} إلى ١`;
      case 'quant_coordinate': return `الميل ${ar(s)} يعني أن ص تزيد ${ar(s)} كلما زادت س واحدًا، وعند س تساوي ٢ تكون ص ${ar(2*s)}`;
      case 'quant_scale': return `${ar(s)} سم على الرسم تمثل ${ar(50*s)} سم حقيقيًا`;
      case 'quant_graphs': return `قيمة الشهر ${ar(s)} في الرسم ${ar([10,20,15,25,30][s-1])}`;
      case 'quant_comparison': return `الأولى س تربيع تساوي ${ar(s*s)}، والثانية ٣س تساوي ${ar(3*s)}، ف${s*s>3*s?'الأولى أكبر':s*s<3*s?'الثانية أكبر':'القيمتان متساويتان'}`;
      case 'quant_insufficient': return `القاعدة ${ar(s)} سم والارتفاع مجهول، فالمساحة نصف ${ar(s)} في الارتفاع ولا تتعين برقم واحد`;
      case 'quant_counting': return `${ar(s)} قمصان في ٣ بناطيل تعطي ${ar(3*s)} طقمًا مختلفًا`;
      case "phys_electric_field": return `القوة = ${fmt((3*s+0))} مللي نيوتن`;
      case "phys_capacitors": return `الشحنة = ${fmt((6*s+0))} ميكروكولوم`;
      case "phys_current_resistance": return `التيار = ${fmt((12/s+0))} أمبير`;
      case "phys_kirchhoff": return `التيار الخارج = ${fmt((1*s+2))} أمبير`;
      case "phys_magnetism": return `القوة = ${fmt((2*s+0))} نيوتن`;
      case "phys_induction": return `القوة الدافعة = ${fmt((5*s+0))} فولت`;
      case "phys_transformer": return `جهد الثانوي = ${fmt((10*s+0))} فولت`;
      case "phys_quantum": return `طاقة الفوتون = ${fmt((4*s+0))} وحدة طاقة`;
      case "phys_photoelectric": return `طاقة الحركة القصوى = ${fmt((2*s+-6))} وحدة طاقة`;
      case "phys_spectra": return `طاقة الفوتون = ${fmt((12/s+0))} إلكترون فولت`;
      case "phys_semiconductors": return `التوصيلية النسبية = ${fmt((2*s+-2))} وحدة`;
      case "math_polar": return `الإحداثي السيني = ${fmt((0.5*s+0))} وحدة`;
      case "math_statistics": return `المتوسط = ${fmt((1*s+10))} وحدة`;
      case "math_conditional_normal": return `النسبة داخل النطاق = ${fmt((27*s+41))} ٪`;
      case "math_induction_binomial": return `المجموع = ${fmt((0.5*s*s+0.5*s))} وحدة`;
      case "math_extrema": return `قيمة الدالة = ${fmt((-1*s*s+6*s))} وحدة`;
      case "math_related_rates": return `معدل المساحة = ${fmt((6*s+0))} وحدة²/زمن`;
      case "math_indefinite_integral": return `قيمة الدالة الأصلية عند 2 = ${fmt((1*s+4))} وحدة`;
      case "math_definite_integral": return `قيمة التكامل = ${fmt((1*s*s+0*s))} وحدة²`;
      case "math_riemann": return `مجموع ريمان الأيمن = ${fmt((8/s+8))} وحدة²`;
      case "math_differential_equations": return `المعدل الحالي = ${fmt((3*s+0))} وحدة/زمن`;
      case "math_vectors": return `مربع الطول ناقص 16 = ${fmt((1*s*s+0*s))} وحدة²`;
      case "chem_hydrocarbons": return `عدد الهيدروجين = ${fmt((2*s+2))} ذرة`;
      case "chem_organic_derivatives": return `الكتلة المولية = ${fmt((14*s+18))} غ/مول`;
      case "chem_polymers": return `كتلة السلسلة = ${fmt((28*s+0))} غ/مول`;
      case "chem_biochem": return `عدد الروابط الببتيدية = ${fmt((1*s+-1))} رابطة`;
      case "chem_nuclear": return `الكتلة المتبقية = ${fmt((80/(2**s)))} غرام`;
      case "chem_industrial_env": return `الملوث الخارج = ${fmt((-10*s+100))} وحدة`;
      case "chem_naming": return `عدد الأنيونات = ${fmt((1*s+0))} أنيون`;
      case "chem_alkenes_alkynes": return `عدد الهيدروجين = ${fmt((2*s+-2))} ذرة`;
      case "chem_esters_amides": return `الكتلة المولية التقريبية = ${fmt((14*s+32))} غ/مول`;
      case "chem_amino_acids": return `الكتلة التقريبية = ${fmt((100*s+-18))} غ/مول`;
      case "chem_green": return `اقتصاد الذرة = ${fmt((10*s+0))} ٪`;
      case "bio_worms_mollusks": return `المظلل: ${["الدودة المفلطحة", "الدودة الأسطوانية", "دودة الأرض", "الحلزون", "الأخطبوط"][s-1]} — ${["جسم مفلطح بلا تجويف", "جسم أسطواني مدبب الطرفين", "جسم مقسم إلى حلقات", "قدم عضلية وصدفة", "أذرع وقدم عضلية معدلة"][s-1]}`;
      case "bio_arthropods": return `المظلل: ${["النحلة", "العنكبوت", "الجمبري", "أم أربع وأربعين", "نجم البحر"][s-1]} — ${["ست أرجل وثلاثة أجزاء", "ثماني أرجل وجزآن", "عشر أرجل وقشرة", "أرجل كثيرة وجسم مقسم", "تماثل شعاعي وأقدام أنبوبية"][s-1]}`;
      case "bio_vertebrates": return `المظلل: ${["السمكة", "الضفدع", "السحلية", "العصفور", "الأرنب"][s-1]} — ${["خياشيم وزعانف", "جلد رطب وتحول", "حراشف جافة", "ريش وأجنحة", "شعر وغدد لبنية"][s-1]}`;
      case "bio_fish_amphibians": return `المظلل: ${["السمكة", "الشرغوف", "الضفدع البالغ", "السلمندر", "سمكة الرئة"][s-1]} — ${["خياشيم وزعانف", "خياشيم وذيل سباحة", "رئتان وجلد رطب", "جلد رطب وذيل", "خياشيم ورئة بدائية"][s-1]}`;
      case "bio_reptiles_birds": return `المظلل: ${["السحلية", "الثعبان", "السلحفاة", "العصفور", "البطريق"][s-1]} — ${["حراشف وأربع أرجل", "حراشف بلا أرجل", "درع عظمي", "ريش وطيران", "ريش وسباحة"][s-1]}`;
      case "bio_mammals": return `المظلل: ${["الأرنب", "الخفاش", "الحوت", "خلد الماء", "الكنغر"][s-1]} — ${["شعر ورضاعة", "أجنحة جلدية ورضاعة", "زعانف ورضاعة", "يضع البيض ويرضع", "جراب لحمل الصغير"][s-1]}`;
      case "bio_skeletal_muscular": return `المظلل: ${["العظم", "العضلة", "المفصل", "الوتر", "الرباط"][s-1]} — ${["دعم وحماية", "انقباض وحركة", "محور دوران", "يصل عضلة بعظم", "يصل عظمًا بعظم"][s-1]}`;
      case "bio_nervous_hormonal": return `المظلل: ${["الخلية العصبية", "الدماغ", "الغدة النخامية", "البنكرياس", "الغدة الدرقية"][s-1]} — ${["تنقل إشارة كهربائية", "يعالج ويصدر الأوامر", "تنظم غددًا أخرى", "يفرز الإنسولين", "تنظم الأيض"][s-1]}`;
      case "bio_circulatory_respiratory": return `المظلل: ${["القلب", "الشريان", "الوريد", "الشعيرة", "الحويصلة"][s-1]} — ${["يضخ الدم", "يحمل الدم بعيدًا عن القلب", "يعيد الدم إلى القلب", "مكان التبادل مع الخلايا", "تبادل الغازات"][s-1]}`;
      case "bio_excretory_digestive": return `المظلل: ${["المعدة", "الأمعاء الدقيقة", "الكبد", "الكلية", "المثانة"][s-1]} — ${["هضم ميكانيكي وكيميائي", "امتصاص الغذاء", "إنتاج العصارة الصفراوية", "ترشيح الدم", "تخزين البول"][s-1]}`;
      case "bio_immune": return `المظلل: ${["الخلية البائية", "الخلية التائية", "الجسم المضاد", "خلية الذاكرة", "الخلية البلعمية"][s-1]} — ${["تنتج الأجسام المضادة", "تنسق وتقتل المصابة", "يرتبط بالمستضد", "استجابة سريعة لاحقة", "تبتلع الممرضات"][s-1]}`;
      case "quant_linear_equations": return `قيمة الطرف يساوي ${ar((2*s+4))} وحدة`;
      case "quant_exponents_powers": return `القيمة يساوي ${ar((2**s))} وحدة`;
      case "quant_roots": return `المساحة يساوي ${ar((1*s*s+0*s))} وحدة²`;
      case "quant_quadratic_identities": return `قيمة المتطابقة ناقص ٩ يساوي ${ar((1*s*s+6*s))} وحدة²`;
      case "quant_inequalities_abs": return `القيمة المطلقة يساوي ${ar((1*s+0))} وحدة`;
      case "quant_patterns_sequences": return `قيمة الحد يساوي ${ar((4*s+-1))} وحدة`;
      case "quant_system_equations": return `قيمة ص يساوي ${ar((-1*s+10))} وحدة`;
      case "quant_compound_percent": return `السعر بعد الخصم يساوي ${ar((9*s+0))} ريال`;
      case "quant_relative_speed": return `سرعة الاقتراب يساوي ${ar((10*s+40))} كم/ساعة`;
      case "quant_weighted_mean": return `المتوسط المرجح تقريبًا يساوي ${ar(((10*s+40)/(s+10)))} درجة`;
      case "quant_order_operations": return `قيمة التعبير يساوي ${ar((3*s+2))} وحدة`;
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
      case 'phys_fluids': { const y=50+18*s; const len=10+6*s; return (<svg viewBox="0 0 320 175" className={`${box} bg-sky-50`}><rect x="90" y="35" width="140" height="115" fill="#e0f2fe" stroke="#0369a1" strokeWidth="3"/><rect x="90" y="50" width="140" height="100" fill="#38bdf8" opacity="0.55"/><line x1="90" y1={y} x2="230" y2={y} stroke="#075985" strokeWidth="2" strokeDasharray="6 4"/><line x1="90" y1={y} x2={90+len} y2={y} stroke="#dc2626" strokeWidth="5"/><path d={`M ${90+len} ${y} l -11 -6 v 12 z`} fill="#dc2626"/><line x1="230" y1={y} x2={230-len} y2={y} stroke="#dc2626" strokeWidth="5"/><path d={`M ${230-len} ${y} l 11 -6 v 12 z`} fill="#dc2626"/><circle cx="160" cy={y} r="7" fill="#0f172a"/><text x="160" y="22" textAnchor="middle" fontSize="12" fontWeight="900">{`ضغط الماء ${10*s} كيلوباسكال`}</text><text x="308" y={y+4} textAnchor="start" fontSize="11" fontWeight="900">{`العمق ${s} م`}</text><text x="12" y="80" textAnchor="end" fontSize="11" fontWeight="900">ماء</text><text x="160" y="167" textAnchor="middle" fontSize="11" fontWeight="800">الضغط يزيد مع العمق</text></svg>); }
      case 'phys_bernoulli': { const dp=0.5*(s*s-4); const hn=38-dp*0.6; const ax=205+30+s*6; return (<svg viewBox="0 0 320 175" className={`${box} bg-sky-50`}><path d="M20 55 L130 55 L190 75 L300 75 L300 105 L190 105 L130 125 L20 125 Z" fill="#bae6fd" stroke="#0369a1" strokeWidth="3"/><rect x="74" y="17" width="12" height="38" fill="#0284c7"/><rect x="234" y={75-hn} width="12" height={hn} fill="#0284c7"/><line x1="35" y1="90" x2="75" y2="90" stroke="#dc2626" strokeWidth="5"/><path d="M75 90 l -12 -7 v 14 z" fill="#dc2626"/><line x1="205" y1="90" x2={ax} y2="90" stroke="#dc2626" strokeWidth="5"/><path d={`M ${ax} 90 l -12 -7 v 14 z`} fill="#dc2626"/><text x="160" y="22" textAnchor="middle" fontSize="12" fontWeight="900">{`فرق الضغط ${fmt(dp)} كيلوباسكال`}</text><text x="75" y="148" textAnchor="middle" fontSize="11" fontWeight="900">واسع: 2 م/ث</text><text x="245" y="148" textAnchor="middle" fontSize="11" fontWeight="900">{`ضيق: ${s} م/ث`}</text><text x="308" y="167" textAnchor="start" fontSize="11" fontWeight="900">ضغط أقل</text><text x="12" y="167" textAnchor="end" fontSize="11" fontWeight="900">ضغط أكبر</text></svg>); }
      case 'phys_thermo': { const py=110-s*0.12; return (<svg viewBox="0 0 320 175" className={`${box} bg-orange-50`}><rect x="95" y="35" width="130" height="95" fill="#fff7ed" stroke="#9a3412" strokeWidth="3"/><rect x="95" y={py+12} width="130" height={130-py-12} fill="#fdba74"/><rect x="95" y={py} width="130" height="12" fill="#334155"/><line x1="160" y1={py} x2="160" y2="42" stroke="#334155" strokeWidth="5"/><path d="M160 42 l -8 13 h 16 z" fill="#334155"/><path d="M125 158 q 10 -22 20 0 q -10 8 -20 0 M155 160 q 10 -26 20 0 q -10 8 -20 0 M185 158 q 10 -22 20 0 q -10 8 -20 0" fill="#f97316"/><text x="160" y="22" textAnchor="middle" fontSize="12" fontWeight="900">{`الطاقة الداخلية تزيد ${500-s} جول`}</text><text x="308" y="60" textAnchor="start" fontSize="11" fontWeight="900">{`شغل ${s} جول`}</text><text x="308" y="150" textAnchor="start" fontSize="11" fontWeight="900">حرارة 500 جول</text><text x="12" y="90" textAnchor="end" fontSize="11" fontWeight="900">غاز</text></svg>); }
      case 'phys_gas_expansion': { const v=s/100; const py=125-v*9; const fh=25+(s-300)*0.15; return (<svg viewBox="0 0 320 175" className={`${box} bg-rose-50`}><rect x="110" y="30" width="100" height="120" fill="#fff1f2" stroke="#9f1239" strokeWidth="3"/><rect x="110" y={py+10} width="100" height={150-py-10} fill="#fda4af"/><rect x="110" y={py} width="100" height="10" fill="#334155"/><line x1="160" y1={py} x2="160" y2="38" stroke="#334155" strokeWidth="5"/><rect x="48" y="35" width="12" height="105" rx="6" fill="#fff" stroke="#334155" strokeWidth="2"/><rect x="51" y={140-fh} width="6" height={fh} fill="#dc2626"/><circle cx="54" cy="148" r="11" fill="#dc2626"/><path d="M135 166 q 12 -18 25 0 q -12 7 -25 0 M165 166 q 12 -18 25 0 q -12 7 -25 0" fill="#f97316"/><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">الضغط ثابت والمكبس حر</text><text x="308" y="70" textAnchor="start" fontSize="11" fontWeight="900">{`الحجم ${fmt(v)} لتر`}</text><text x="308" y="120" textAnchor="start" fontSize="11" fontWeight="900">{`الحرارة ${s} كلفن`}</text></svg>); }
      case 'phys_waves': { const pts=Array.from({length:81},(_,i)=>`${20+i*3.5},${90-32*Math.sin(2*Math.PI*s*i/80)}`).join(' '); const wl=280/s; return (<svg viewBox="0 0 320 175" className={`${box} bg-indigo-50`}><line x1="15" y1="90" x2="305" y2="90" stroke="#94a3b8" strokeWidth="2" strokeDasharray="6 4"/><polyline points={pts} fill="none" stroke="#4f46e5" strokeWidth="4"/><line x1="20" y1="140" x2={20+wl} y2="140" stroke="#dc2626" strokeWidth="3"/><line x1="20" y1="132" x2="20" y2="148" stroke="#dc2626" strokeWidth="3"/><line x1={20+wl} y1="132" x2={20+wl} y2="148" stroke="#dc2626" strokeWidth="3"/><text x="160" y="24" textAnchor="middle" fontSize="12" fontWeight="900">{`التردد ${s} هرتز — السرعة 12 م/ث`}</text><text x="308" y="45" textAnchor="start" fontSize="11" fontWeight="900">السعة ثابتة</text><text x="160" y="166" textAnchor="middle" fontSize="11" fontWeight="900" fill="#b91c1c">{`الطول الموجي ${fmt(12/s)} متر`}</text></svg>); }
      case 'phys_sound': { const fp=640*320/(320-s); return (<svg viewBox="0 0 320 175" className={`${box} bg-cyan-50`}>{[1,2,3,4].map((i)=>(<circle key={i} cx={185-i*s*0.12} cy="88" r={i*22} fill="none" stroke="#0891b2" strokeWidth="3"/>))}<circle cx="185" cy="88" r="18" fill="#dc2626"/><text x="185" y="92" textAnchor="middle" fontSize="9" fontWeight="900" fill="#fff">مصدر</text><line x1="212" y1="55" x2="248" y2="55" stroke="#dc2626" strokeWidth="4"/><path d="M248 55 l -12 -6 v 12 z" fill="#dc2626"/><circle cx="290" cy="78" r="12" fill="#f59e0b"/><line x1="290" y1="90" x2="290" y2="128" stroke="#92400e" strokeWidth="5"/><text x="160" y="22" textAnchor="middle" fontSize="12" fontWeight="900">{`المسموع ${fmt(fp)} هرتز تقريبًا`}</text><text x="308" y="162" textAnchor="start" fontSize="11" fontWeight="900">أمام: متقاربة</text><text x="12" y="162" textAnchor="end" fontSize="11" fontWeight="900">خلف: متباعدة</text></svg>); }
      case 'phys_mirrors': { const rad=s*Math.PI/180; const dx=90*Math.sin(rad); const y=140-90*Math.cos(rad); const ax=38*Math.sin(rad); const ay=140-38*Math.cos(rad); return (<svg viewBox="0 0 320 175" className={`${box} bg-slate-50`}><rect x="55" y="140" width="210" height="8" fill="#475569"/><line x1="160" y1="35" x2="160" y2="140" stroke="#64748b" strokeWidth="2" strokeDasharray="6 4"/><line x1={160+dx} y1={y} x2="160" y2="140" stroke="#f59e0b" strokeWidth="4"/><line x1="160" y1="140" x2={160-dx} y2={y} stroke="#2563eb" strokeWidth="4"/><circle cx={160+dx} cy={y} r="6" fill="#f59e0b"/><circle cx={160-dx} cy={y} r="6" fill="#2563eb"/><path d={`M160 102 A38 38 0 0 1 ${160+ax} ${ay}`} fill="none" stroke="#b45309" strokeWidth="3"/><path d={`M160 102 A38 38 0 0 0 ${160-ax} ${ay}`} fill="none" stroke="#1d4ed8" strokeWidth="3"/><text x="160" y="22" textAnchor="middle" fontSize="12" fontWeight="900">الزاويتان من العمود المقام</text><text x="308" y="62" textAnchor="start" fontSize="11" fontWeight="900" fill="#b45309">{`سقوط ${s}°`}</text><text x="12" y="62" textAnchor="end" fontSize="11" fontWeight="900" fill="#1d4ed8">{`انعكاس ${s}°`}</text><text x="160" y="167" textAnchor="middle" fontSize="11" fontWeight="900">مرآة مستوية</text></svg>); }
      case 'phys_lenses': { const fx=140+s*4; const ey=90+1225/(s*4); return (<svg viewBox="0 0 320 175" className={`${box} bg-teal-50`}><line x1="15" y1="90" x2="308" y2="90" stroke="#94a3b8" strokeWidth="2" strokeDasharray="6 4"/><ellipse cx="140" cy="90" rx="18" ry="62" fill="#99f6e4" stroke="#0f766e" strokeWidth="3"/><line x1="25" y1="55" x2="140" y2="55" stroke="#f59e0b" strokeWidth="4"/><line x1="140" y1="55" x2={fx} y2="90" stroke="#f59e0b" strokeWidth="4"/><line x1={fx} y1="90" x2={fx+35} y2={ey} stroke="#f59e0b" strokeWidth="3"/><line x1="25" y1="125" x2="140" y2="125" stroke="#f59e0b" strokeWidth="4"/><line x1="140" y1="125" x2={fx} y2="90" stroke="#f59e0b" strokeWidth="4"/><line x1={fx} y1="90" x2={fx+35} y2={180-ey} stroke="#f59e0b" strokeWidth="3"/><circle cx={fx} cy="90" r="6" fill="#dc2626"/><line x1="140" y1="150" x2={fx} y2="150" stroke="#dc2626" strokeWidth="3"/><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">{`البعد البؤري ${s} سنتيمترًا`}</text><text x="308" y="42" textAnchor="start" fontSize="11" fontWeight="900">عدسة محدبة</text><text x="12" y="42" textAnchor="end" fontSize="11" fontWeight="900">أشعة متوازية</text><text x={fx} y="168" textAnchor="middle" fontSize="11" fontWeight="900" fill="#b91c1c">البؤرة</text></svg>); }
      case 'phys_optics': { const di=10*s/(s-10); const m=di/s; const ox=170-s*3; const ix=170+di*3; const iy=95+32*m; return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`}><line x1="15" y1="95" x2="308" y2="95" stroke="#94a3b8" strokeWidth="2" strokeDasharray="6 4"/><ellipse cx="170" cy="95" rx="14" ry="58" fill="#ddd6fe" stroke="#7c3aed" strokeWidth="3"/><line x1={ox} y1="63" x2="170" y2="63" stroke="#f59e0b" strokeWidth="3"/><line x1="170" y1="63" x2={ix} y2={iy} stroke="#f59e0b" strokeWidth="3"/><line x1={ox} y1="63" x2={ix} y2={iy} stroke="#0891b2" strokeWidth="3"/><line x1={ox} y1="95" x2={ox} y2="63" stroke="#16a34a" strokeWidth="5"/><path d={`M${ox} 56 l -7 12 h 14 z`} fill="#16a34a"/><line x1={ix} y1="95" x2={ix} y2={iy} stroke="#dc2626" strokeWidth="5"/><path d={`M${ix} ${iy+7} l -7 -12 h 14 z`} fill="#dc2626"/><circle cx="140" cy="95" r="4" fill="#7c3aed"/><circle cx="200" cy="95" r="4" fill="#7c3aed"/><text x="160" y="20" textAnchor="middle" fontSize="11" fontWeight="900">{`الجسم ${s} سم — الصورة ${fmt(di)} سم — التكبير ${fmt(m)}`}</text><text x="308" y="42" textAnchor="start" fontSize="11" fontWeight="900" fill="#b91c1c">صورة مقلوبة</text><text x="12" y="42" textAnchor="end" fontSize="11" fontWeight="900" fill="#15803d">جسم</text></svg>); }
      case 'phys_interference': { const wave=(cy:number,amp:number,phase:number)=>Array.from({length:61},(_,i)=>`${15+i*3.83},${cy-amp*Math.sin(2*Math.PI*(3*i/60+phase))}`).join(' '); const amp=26*Math.abs(Math.cos(Math.PI*s)); return (<svg viewBox="0 0 320 175" className={`${box} bg-fuchsia-50`}><line x1="15" y1="52" x2="245" y2="52" stroke="#cbd5e1" strokeWidth="2"/><line x1="15" y1="128" x2="245" y2="128" stroke="#cbd5e1" strokeWidth="2"/><polyline points={wave(52,15,0)} fill="none" stroke="#2563eb" strokeWidth="3"/><polyline points={wave(52,15,s)} fill="none" stroke="#dc2626" strokeWidth="3" opacity="0.75"/><polyline points={wave(128,amp,0)} fill="none" stroke="#7c3aed" strokeWidth="4"/><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">{`فرق المسار ${fmt(s)} طول موجي`}</text><text x="308" y="56" textAnchor="start" fontSize="11" fontWeight="900">موجتان</text><text x="308" y="132" textAnchor="start" fontSize="11" fontWeight="900">المحصلة</text><text x="160" y="167" textAnchor="middle" fontSize="11" fontWeight="900">{Number.isInteger(s)?'تداخل بناء: سعة مضاعفة':'تداخل هدام: سعة صفر'}</text></svg>); }
      case 'phys_coulomb': { const f=9/(s*s); const len=6+3*f; const x1=160-(25+s*15); const x2=160+(25+s*15); return (<svg viewBox="0 0 320 175" className={`${box} bg-amber-50`}><line x1={x1-19} y1="85" x2={x1-19-len} y2="85" stroke="#dc2626" strokeWidth="5"/><path d={`M ${x1-19-len} 85 l 12 -7 v 14 z`} fill="#dc2626"/><line x1={x2+19} y1="85" x2={x2+19+len} y2="85" stroke="#dc2626" strokeWidth="5"/><path d={`M ${x2+19+len} 85 l -12 -7 v 14 z`} fill="#dc2626"/><circle cx={x1} cy="85" r="19" fill="#dc2626"/><circle cx={x2} cy="85" r="19" fill="#dc2626"/><text x={x1} y="93" textAnchor="middle" fontSize="18" fontWeight="900" fill="#fff">+</text><text x={x2} y="93" textAnchor="middle" fontSize="18" fontWeight="900" fill="#fff">+</text><line x1={x1} y1="132" x2={x2} y2="132" stroke="#334155" strokeWidth="3"/><text x="160" y="24" textAnchor="middle" fontSize="12" fontWeight="900">{`قوة التنافر ${fmt(f)} مللي نيوتن`}</text><text x="308" y="45" textAnchor="start" fontSize="11" fontWeight="900">شحنتان موجبتان</text><text x="160" y="155" textAnchor="middle" fontSize="11" fontWeight="900">{`المسافة ${s} متر — كل شحنة 1 ميكروكولوم`}</text></svg>); }
      case 'math_solids': { const p=16*s; return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`}><polygon points={`${120+p},${150-p} ${148+p},${128-p} ${148+p},${128} ${120+p},150`} fill="#c4b5fd" stroke="#7c3aed" strokeWidth="3"/><polygon points={`120,${150-p} 148,${128-p} ${148+p},${128-p} ${120+p},${150-p}`} fill="#ddd6fe" stroke="#7c3aed" strokeWidth="3"/><rect x="120" y={150-p} width={p} height={p} fill="#ede9fe" stroke="#7c3aed" strokeWidth="3"/><text x="160" y="22" textAnchor="middle" fontSize="12" fontWeight="900">{`الحرف ${s} سم — الحجم ${s**3} سم³`}</text><text x="160" y="168" textAnchor="middle" fontSize="11" fontWeight="800">{`المساحة السطحية ${6*s*s} سم²`}</text></svg>); }
      case 'math_transformations': { const ox=70,oy=140,u2=22; const tri=(dx:number)=>`${ox+(1+dx)*u2},${oy-u2} ${ox+(3+dx)*u2},${oy-u2} ${ox+(1+dx)*u2},${oy-3*u2}`; return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`}><line x1="45" y1={oy} x2="300" y2={oy} stroke="#334155" strokeWidth="2"/><line x1={ox} y1="20" x2={ox} y2="155" stroke="#334155" strokeWidth="2"/><polygon points={tri(0)} fill="#ddd6fe" stroke="#7c3aed" strokeWidth="3"/><polygon points={tri(s)} fill="#a7f3d0" stroke="#059669" strokeWidth="3"/><line x1={ox+u2} y1={oy-2*u2} x2={ox+(1+s)*u2} y2={oy-2*u2} stroke="#dc2626" strokeWidth="3" strokeDasharray="5 4"/><text x="185" y="22" textAnchor="middle" fontSize="12" fontWeight="900">{`إزاحة ${s} وحدات يمينًا`}</text><text x="185" y="168" textAnchor="middle" fontSize="11" fontWeight="800" style={L}>{`(1, 2) → (${1+s}, 2)`}</text></svg>); }
      case 'math_probability': { const pts=Array.from({length:s},(_,i)=>{const a=-Math.PI/2+i*2*Math.PI/s;return[160+52*Math.cos(a),88+52*Math.sin(a)];}); return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`}>{pts.map((p,i)=>pts.slice(i+1).map((q,j)=>(<line key={`${i}-${j}`} x1={p[0]} y1={p[1]} x2={q[0]} y2={q[1]} stroke="#a78bfa" strokeWidth="2"/>)))}{pts.map((p,i)=>(<circle key={i} cx={p[0]} cy={p[1]} r="9" fill="#7c3aed"/>))}<text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">{`${s} أشخاص`}</text><text x="160" y="168" textAnchor="middle" fontSize="11" fontWeight="800">{`المصافحات ${s*(s-1)/2}`}</text></svg>); }
      case 'math_polynomials': { const ox=115,oy=55; const pts=Array.from({length:2*s+5},(_,i)=>{const x=-2+i*0.5;return `${ox+22*x},${oy-6*(x+2)*(x-s)}`;}).join(' '); return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`}><line x1="35" y1={oy} x2="295" y2={oy} stroke="#334155" strokeWidth="2"/><line x1={ox} y1="18" x2={ox} y2="155" stroke="#334155" strokeWidth="2"/><polyline points={pts} fill="none" stroke="#7c3aed" strokeWidth="3"/><circle cx={ox-44} cy={oy} r="6" fill="#dc2626"/><circle cx={ox+22*s} cy={oy} r="6" fill="#dc2626"/><text x={ox-44} y={oy-12} textAnchor="middle" fontSize="11" fontWeight="900" style={L}>-2</text><text x={ox+22*s} y={oy-12} textAnchor="middle" fontSize="11" fontWeight="900">{s}</text><text x="180" y="168" textAnchor="middle" fontSize="11" fontWeight="800" style={L}>{`f(x) = (x + 2)(x - ${s})`}</text></svg>); }
      case 'math_exp_log': { return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`}><line x1="35" y1="150" x2="300" y2="150" stroke="#334155" strokeWidth="2"/>{[1,2,3,4,5].map((e)=>(<g key={e}><rect x={45+(e-1)*52} y={150-4*2**e} width="34" height={4*2**e} fill={e===s?'#7c3aed':'#c4b5fd'} stroke="#7c3aed" strokeWidth="2"/><text x={62+(e-1)*52} y={142-4*2**e} textAnchor="middle" fontSize="11" fontWeight="900">{2**e}</text><text x={62+(e-1)*52} y="166" textAnchor="middle" fontSize="10" fontWeight="800" style={L}>{`2^${e}`}</text></g>))}</svg>); }
      case 'math_matrices': { const cell=(x:number,y:number,v:string,hot:boolean)=>(<g><rect x={x} y={y} width="58" height="44" rx="8" fill={hot?'#ddd6fe':'#fff'} stroke="#7c3aed" strokeWidth="2"/><text x={x+29} y={y+29} textAnchor="middle" fontSize="16" fontWeight="900">{v}</text></g>); return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`}>{cell(95,38,String(s),true)}{cell(165,38,'1',false)}{cell(95,92,'2',false)}{cell(165,92,'3',true)}<path d="M82 32 L72 32 L72 142 L82 142 M238 32 L248 32 L248 142 L238 142" fill="none" stroke="#334155" strokeWidth="4"/><text x="160" y="22" textAnchor="middle" fontSize="12" fontWeight="900">القطر الرئيس مظلل</text><text x="160" y="166" textAnchor="middle" fontSize="11" fontWeight="800" style={L}>{`det = ${s}×3 - 1×2 = ${3*s-2}`}</text></svg>); }
      case 'math_trig_identities': { const a=s*Math.PI/180,px=160+58*Math.cos(a),py=92-58*Math.sin(a); return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`}><circle cx="160" cy="92" r="58" fill="#ede9fe" stroke="#7c3aed" strokeWidth="3"/><line x1="90" y1="92" x2="230" y2="92" stroke="#334155" strokeWidth="2"/><line x1="160" y1="25" x2="160" y2="158" stroke="#334155" strokeWidth="2"/><line x1="160" y1="92" x2={px} y2={py} stroke="#dc2626" strokeWidth="3"/><line x1={px} y1={py} x2={px} y2="92" stroke="#059669" strokeWidth="3" strokeDasharray="5 4"/><line x1="160" y1="92" x2={px} y2="92" stroke="#2563eb" strokeWidth="4"/><circle cx={px} cy={py} r="6" fill="#dc2626"/><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900" style={L}>{`θ = ${s}°`}</text><text x="160" y="170" textAnchor="middle" fontSize="11" fontWeight="800" style={L}>sin²θ + cos²θ = 1</text></svg>); }
      case 'math_sine_law': { const r=7*s,ax=160-r,bx=160+r/2,by=92-0.866*r,cx=160+r; return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`}><circle cx="160" cy="92" r={r} fill="#ede9fe" stroke="#7c3aed" strokeWidth="3"/><polygon points={`${ax},92 ${bx},${by} ${cx},92`} fill="rgba(167,139,250,0.35)" stroke="#7c3aed" strokeWidth="3"/><line x1="160" y1="92" x2={cx} y2="92" stroke="#dc2626" strokeWidth="3"/><circle cx="160" cy="92" r="4" fill="#dc2626"/><text x={ax-6} y="88" textAnchor="end" fontSize="11" fontWeight="900" style={L}>A=30°</text><text x={(bx+cx)/2+16} y={(by+92)/2} textAnchor="middle" fontSize="11" fontWeight="900" style={L}>{`a=${s}`}</text><text x={160+r/2} y="108" textAnchor="middle" fontSize="11" fontWeight="900" fill="#991b1b" style={L}>{`R=${s}`}</text><text x="160" y="170" textAnchor="middle" fontSize="11" fontWeight="800">قطر الدائرة المحيطة ضعف الضلع a</text></svg>); }
      case 'math_circular_functions': { const pts=Array.from({length:37},(_,i)=>{const d=i*10;return `${40+d*250/360},${92-42*Math.sin(d*Math.PI/180)}`;}).join(' '); const px=40+s*250/360,py=92-42*Math.sin(s*Math.PI/180); return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`}><line x1="35" y1="92" x2="300" y2="92" stroke="#334155" strokeWidth="2"/><line x1="40" y1="30" x2="40" y2="150" stroke="#334155" strokeWidth="2"/><polyline points={pts} fill="none" stroke="#7c3aed" strokeWidth="3"/><circle cx={px} cy={py} r="7" fill="#dc2626"/><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900" style={L}>{`y = sin x , x = ${s}°`}</text>{[0,90,180,270,360].map((d)=>(<text key={d} x={40+d*250/360} y="166" textAnchor="middle" fontSize="10" fontWeight="800">{d}°</text>))}</svg>); }
      case 'math_trig_equations': { const a=s*Math.PI/180,y=92-58*Math.sin(a),x1=160+58*Math.cos(a),x2=160-58*Math.cos(a); return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`}><circle cx="160" cy="92" r="58" fill="#ede9fe" stroke="#7c3aed" strokeWidth="3"/><line x1="90" y1="92" x2="230" y2="92" stroke="#334155" strokeWidth="2"/><line x1="160" y1="25" x2="160" y2="158" stroke="#334155" strokeWidth="2"/><line x1={Math.min(x1,x2)} y1={y} x2={Math.max(x1,x2)} y2={y} stroke="#059669" strokeWidth="3" strokeDasharray="6 4"/><circle cx={x1} cy={y} r="7" fill="#dc2626"/><circle cx={x2} cy={y} r="7" fill="#2563eb"/><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">{`الحلان ${s}° و${180-s}°`}</text><text x="160" y="170" textAnchor="middle" fontSize="11" fontWeight="800">الجيب نفسه عند النقطتين</text></svg>); }
      case 'math_conics': { const pts=Array.from({length:17},(_,i)=>{const t=-4+i*0.5;return `${95+14*t*t/(4*s)},${92+14*t}`;}).join(' '); return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`}><line x1="30" y1="92" x2="300" y2="92" stroke="#334155" strokeWidth="2"/><line x1="95" y1="25" x2="95" y2="158" stroke="#94a3b8" strokeWidth="2"/><polyline points={pts} fill="none" stroke="#7c3aed" strokeWidth="3"/><line x1={95-14*s} y1="30" x2={95-14*s} y2="155" stroke="#059669" strokeWidth="3" strokeDasharray="6 4"/><circle cx={95+14*s} cy="92" r="6" fill="#dc2626"/><text x={95+14*s} y="78" textAnchor="middle" fontSize="11" fontWeight="900" fill="#991b1b">{`البؤرة (${s}, 0)`}</text><text x={99-14*s} y="24" textAnchor="start" fontSize="11" fontWeight="900" fill="#047857">الدليل</text><text x="205" y="168" textAnchor="middle" fontSize="11" fontWeight="800" style={L}>{`y² = ${4*s}x`}</text></svg>); }
      case 'chem_vsepr': { const pts=s===2?[[65,92],[255,92]]:s===3?[[160,50],[72,128],[248,128]]:[[82,52],[238,52],[82,132],[238,132]]; return (<svg viewBox="0 0 320 175" className={`${box} bg-pink-50`}>{pts.map((p,i)=>(<line key={i} x1="160" y1="92" x2={p[0]} y2={p[1]} stroke="#9d174d" strokeWidth="4"/>))}{pts.map((p,i)=>(<circle key={i} cx={p[0]} cy={p[1]} r="19" fill="#f9a8d4" stroke="#9d174d" strokeWidth="2"/>))}<circle cx="160" cy="92" r="24" fill="#be185d"/><text x="160" y="97" textAnchor="middle" fontSize="11" fontWeight="900" fill="#fff">مركزية</text><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">{s===2?'خطي — 180°':s===3?'مثلث مستوٍ — 120°':'رباعي الأوجه — 109.5°'}</text></svg>); }
      case 'chem_equilibrium': { const left=[[70,70],[105,60],[70,105],[105,112],[88,86],[125,82],[58,128],[128,128]].slice(0,9-s); const right=[[205,62],[240,58],[272,70],[205,100],[240,96],[272,108],[222,128],[258,130]].slice(0,s+2); return (<svg viewBox="0 0 320 175" className={`${box} bg-pink-50`}><rect x="35" y="38" width="250" height="108" rx="14" fill="#fff" stroke="#9d174d" strokeWidth="2"/><line x1="160" y1="42" x2="160" y2="142" stroke="#f9a8d4" strokeWidth="2" strokeDasharray="5 4"/>{left.map((p,i)=>(<circle key={i} cx={p[0]} cy={p[1]} r="11" fill="#38bdf8"/>))}{right.map((p,i)=>(<circle key={i} cx={p[0]} cy={p[1]} r="12" fill="#22c55e"/>))}<text x="160" y="24" textAnchor="middle" fontSize="12" fontWeight="900">{`الضغط ${s} — نحو الأمونيا`}</text><text x="97" y="164" textAnchor="middle" fontSize="11" fontWeight="900">متفاعلات غازية</text><text x="238" y="164" textAnchor="middle" fontSize="11" fontWeight="900">أمونيا</text><text x="160" y="92" textAnchor="middle" fontSize="18" fontWeight="900" fill="#9d174d">⇌</text></svg>); }
      case 'chem_titration': { const cx=55+s*4.6; const cy=125-83/(1+Math.exp(-(s-25)/3)); return (<svg viewBox="0 0 320 175" className={`${box} bg-pink-50`}><line x1="55" y1="140" x2="292" y2="140" stroke="#334155" strokeWidth="2"/><line x1="55" y1="140" x2="55" y2="30" stroke="#334155" strokeWidth="2"/><path d="M55 125 C145 125 162 122 170 84 C178 47 205 43 288 41" fill="none" stroke="#be185d" strokeWidth="4"/><line x1="170" y1="35" x2="170" y2="140" stroke="#16a34a" strokeWidth="2" strokeDasharray="6 4"/><circle cx={cx} cy={cy} r="8" fill="#f59e0b" stroke="#92400e" strokeWidth="2"/><text x="170" y="24" textAnchor="middle" fontSize="12" fontWeight="900" fill="#15803d">التكافؤ 25 مل</text><text x="42" y="36" textAnchor="middle" fontSize="11" fontWeight="900">pH</text><text x="215" y="164" textAnchor="middle" fontSize="11" fontWeight="900">حجم القاعدة المضافة</text><text x="92" y="164" textAnchor="middle" fontSize="11" fontWeight="900">{`${s} مل`}</text></svg>); }
      case 'chem_analysis': { const h=72-(s-10)*2.4; return (<svg viewBox="0 0 320 175" className={`${box} bg-pink-50`}><rect x="146" y="18" width="28" height="92" rx="6" fill="#fff" stroke="#334155" strokeWidth="3"/><rect x="150" y={106-h} width="20" height={h} fill="#38bdf8"/><path d="M160 110 L160 124 M138 124 L182 124 L198 158 L122 158 Z" fill="#fdf2f8" stroke="#9d174d" strokeWidth="3"/><path d="M132 146 L188 146 L198 158 L122 158 Z" fill="#f9a8d4"/><text x="160" y="14" textAnchor="middle" fontSize="11" fontWeight="900">سحاحة</text><text x="82" y="82" textAnchor="middle" fontSize="12" fontWeight="900">{`استهلك ${s} مل`}</text><text x="242" y="82" textAnchor="middle" fontSize="12" fontWeight="900">{`التركيز ${fmt(0.5*s/25)}`}</text><text x="160" y="171" textAnchor="middle" fontSize="11" fontWeight="900">عينة حمض 25 مل</text></svg>); }
      case 'chem_thermochem': { const w=24+s*0.11; return (<svg viewBox="0 0 320 175" className={`${box} bg-pink-50`}><line x1="205" y1="35" x2="205" y2="140" stroke="#334155" strokeWidth="3"/><rect x="125" y="48" width="80" height="24" rx="6" fill="#38bdf8"/><rect x={205-w} y="88" width={w} height="24" rx="6" fill="#22c55e"/><text x="160" y="24" textAnchor="middle" fontSize="12" fontWeight="900">{`الطاقة الحرة ${fmt(-100-0.2*s)} كيلوجول`}</text><text x="82" y="64" textAnchor="middle" fontSize="11" fontWeight="900">الإنثالبي سالب</text><text x="82" y="104" textAnchor="middle" fontSize="11" fontWeight="900">أثر الإنتروبي</text><text x="238" y="82" textAnchor="middle" fontSize="11" fontWeight="900">الصفر</text><text x="160" y="162" textAnchor="middle" fontSize="12" fontWeight="900" fill="#15803d">تلقائي — أكثر سالبية مع الحرارة</text></svg>); }
      case 'chem_heat_reactions': { const rx=14+5*s; const ry=20+5*s; return (<svg viewBox="0 0 320 175" className={`${box} bg-orange-50`}><rect x="102" y="28" width="116" height="72" rx="8" fill="#fff" stroke="#334155" strokeWidth="3"/><rect x="106" y="62" width="108" height="34" fill="#7dd3fc"/><ellipse cx="160" cy={138-ry/2} rx={rx} ry={ry} fill="#f97316"/><ellipse cx="160" cy={142-ry/3} rx={rx/2} ry={ry/2} fill="#facc15"/><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">{`${s} مول — يطلق ${890*s} كيلوجول`}</text><text x="160" y="52" textAnchor="middle" fontSize="11" fontWeight="900">ماء المسعر يسخن</text><text x="160" y="169" textAnchor="middle" fontSize="11" fontWeight="900">احتراق الميثان طارد للحرارة</text></svg>); }
      case 'chem_redox': { const dots=[[205,70],[235,92],[205,116],[238,128],[178,88]].slice(0,6-s); return (<svg viewBox="0 0 320 175" className={`${box} bg-sky-50`}><rect x="62" y="42" width="196" height="108" rx="10" fill="#dbeafe" stroke="#0369a1" strokeWidth="3"/><rect x="102" y="30" width="26" height="112" fill="#94a3b8" stroke="#475569" strokeWidth="2"/><rect x={128} y="52" width={4+3*s} height="90" fill="#f97316"/>{dots.map((p,i)=>(<circle key={i} cx={p[0]} cy={p[1]} r="10" fill="#2563eb"/>))}<text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">{`إلكترونات منقولة ${2*s} مول`}</text><text x="115" y="164" textAnchor="middle" fontSize="11" fontWeight="900">زنك يتأكسد</text><text x="222" y="164" textAnchor="middle" fontSize="11" fontWeight="900">أيونات نحاس تختزل</text></svg>); }
      case 'chem_galvanic': { const bubbles=Array.from({length:2*s},(_,i)=>({x:i%2?196+(i%3)*8:104+(i%3)*8,y:128-Math.floor(i/2)*13})); return (<svg viewBox="0 0 320 175" className={`${box} bg-pink-50`}><rect x="132" y="14" width="56" height="24" rx="6" fill="#334155"/><text x="160" y="30" textAnchor="middle" fontSize="11" fontWeight="900" fill="#fff">مصدر تيار</text><path d="M140 38 L112 62 M180 38 L208 62" stroke="#334155" strokeWidth="3"/><rect x="58" y="62" width="204" height="88" rx="10" fill="#fdf2f8" stroke="#9d174d" strokeWidth="3"/><rect x="104" y="56" width="16" height="86" fill="#be185d"/><rect x="200" y="56" width="16" height="86" fill="#2563eb"/>{bubbles.map((b,i)=>(<circle key={i} cx={b.x} cy={b.y} r="5" fill="#fff" stroke="#38bdf8" strokeWidth="2"/>))}<text x="112" y="166" textAnchor="middle" fontSize="11" fontWeight="900">مصعد موجب: أكسدة</text><text x="222" y="166" textAnchor="middle" fontSize="11" fontWeight="900">مهبط سالب: اختزال</text><text x="160" y="54" textAnchor="middle" fontSize="11" fontWeight="900">{`${s} أمبير`}</text></svg>); }
      case 'chem_electrochem': { const cells=Array.from({length:s},(_,i)=>160-(s-1)*23+i*46); return (<svg viewBox="0 0 320 175" className={`${box} bg-yellow-50`}><circle cx="160" cy="52" r={18+3*s} fill="#fde047" opacity={0.35+0.11*s}/><circle cx="160" cy="52" r="17" fill="#fef9c3" stroke="#ca8a04" strokeWidth="3"/><path d="M148 84 L148 104 L58 104 M172 84 L172 104 L262 104" fill="none" stroke="#334155" strokeWidth="3"/>{cells.map((x,i)=>(<g key={i}><rect x={x-19} y="104" width="38" height="42" rx="6" fill="#f9a8d4" stroke="#9d174d" strokeWidth="2"/><text x={x} y="130" textAnchor="middle" fontSize="10" fontWeight="900">1.10</text></g>))}<text x="160" y="22" textAnchor="middle" fontSize="12" fontWeight="900">{`${s} خلايا على التوالي — ${fmt(1.1*s)} فولت`}</text><text x="160" y="166" textAnchor="middle" fontSize="11" fontWeight="900">جهود الخلايا تجمع على التوالي</text></svg>); }
      case 'chem_organic_intro': { const pts=Array.from({length:s},(_,i)=>({x:160-(s-1)*22+i*44,y:i%2?108:78})); return (<svg viewBox="0 0 320 175" className={`${box} bg-pink-50`}>{pts.slice(1).map((p,i)=>(<line key={i} x1={pts[i].x} y1={pts[i].y} x2={p.x} y2={p.y} stroke="#9d174d" strokeWidth="5"/>))}{pts.map((p,i)=>(<g key={i}><circle cx={p.x} cy={p.y} r="19" fill="#be185d"/><text x={p.x} y={p.y+5} textAnchor="middle" fontSize="13" fontWeight="900" fill="#fff">C</text></g>))}<text x="160" y="28" textAnchor="middle" fontSize="14" fontWeight="900" style={L}>{`C${s}H${2*s+2}`}</text><text x="160" y="158" textAnchor="middle" fontSize="12" fontWeight="900">ألكان مشبع بروابط أحادية</text></svg>); }
      case 'chem_functional_groups': { const g=['-OH','-COOH','-NH₂','-CHO'][s-1]; const fam=['الكحولات','الأحماض الكربوكسيلية','الأمينات','الألدهيدات'][s-1]; return (<svg viewBox="0 0 320 175" className={`${box} bg-pink-50`}><line x1="62" y1="92" x2="112" y2="72" stroke="#9d174d" strokeWidth="5"/><line x1="112" y1="72" x2="158" y2="92" stroke="#9d174d" strokeWidth="5"/><line x1="158" y1="92" x2="196" y2="92" stroke="#9d174d" strokeWidth="5"/>{[[62,92],[112,72],[158,92]].map((p,i)=>(<g key={i}><circle cx={p[0]} cy={p[1]} r="19" fill="#be185d"/><text x={p[0]} y={p[1]+5} textAnchor="middle" fontSize="13" fontWeight="900" fill="#fff">C</text></g>))}<rect x="196" y="62" width="92" height="60" rx="12" fill="#fde047" stroke="#ca8a04" strokeWidth="3"/><text x="242" y="99" textAnchor="middle" fontSize="17" fontWeight="900" style={L}>{g}</text><text x="160" y="28" textAnchor="middle" fontSize="13" fontWeight="900">{fam}</text><text x="160" y="158" textAnchor="middle" fontSize="11" fontWeight="900">المجموعة المظللة تحدد العائلة</text></svg>); }
      case 'bio_mendel': { const bx=70+s*3.6; return (<svg viewBox="0 0 320 175" className={`${box} bg-lime-50`}><text x="160" y="22" textAnchor="middle" fontSize="12" fontWeight="900">جينان مرتبطان على كروموسوم واحد</text><rect x="35" y="58" width="250" height="20" rx="10" fill="#bbf7d0" stroke="#16a34a" strokeWidth="2"/><rect x="35" y="105" width="250" height="20" rx="10" fill="#dbeafe" stroke="#2563eb" strokeWidth="2"/><line x1={(70+bx)/2-14} y1="78" x2={(70+bx)/2+14} y2="105" stroke="#dc2626" strokeWidth="3"/><line x1={(70+bx)/2+14} y1="78" x2={(70+bx)/2-14} y2="105" stroke="#dc2626" strokeWidth="3"/><circle cx="70" cy="68" r="10" fill="#16a34a"/><circle cx={bx} cy="68" r="10" fill="#f59e0b"/><circle cx="70" cy="115" r="10" fill="#2563eb"/><circle cx={bx} cy="115" r="10" fill="#7c3aed"/><text x="70" y="48" textAnchor="middle" fontSize="11" fontWeight="900" style={L}>A</text><text x={bx} y="48" textAnchor="middle" fontSize="11" fontWeight="900" style={L}>B</text><text x="160" y="152" textAnchor="middle" fontSize="11" fontWeight="900">{`المسافة ${s} — مؤتلفات متوقعة ${s} من 100`}</text><text x="160" y="168" textAnchor="middle" fontSize="10" fontWeight="700">العلامة الحمراء موضع عبور محتمل</text></svg>); }
      case 'bio_dna': { const pairs=[['A','T'],['T','A'],['G','C'],['C','G'],['A','T']]; const n=s/100; return (<svg viewBox="0 0 320 175" className={`${box} bg-lime-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">قواعد متكاملة ومتعاكسة الاتجاه</text><polygon points="160,28 148,44 172,44" fill="#dc2626"/><path d="M35 62 Q85 42 135 62 T235 62 T300 58" fill="none" stroke="#16a34a" strokeWidth="4"/><path d="M35 118 Q85 138 135 118 T235 118 T300 122" fill="none" stroke="#2563eb" strokeWidth="4"/>{pairs.slice(0,n).map((p,i)=>(<g key={i}><line x1={160+(i-(n-1)/2)*48} y1="62" x2={160+(i-(n-1)/2)*48} y2="118" stroke="#94a3b8" strokeWidth="3"/><circle cx={160+(i-(n-1)/2)*48} cy="62" r="13" fill="#16a34a"/><circle cx={160+(i-(n-1)/2)*48} cy="118" r="13" fill="#2563eb"/><text x={160+(i-(n-1)/2)*48} y="67" textAnchor="middle" fontSize="11" fontWeight="900" fill="#fff" style={L}>{p[0]}</text><text x={160+(i-(n-1)/2)*48} y="123" textAnchor="middle" fontSize="11" fontWeight="900" fill="#fff" style={L}>{p[1]}</text></g>))}<text x="160" y="152" textAnchor="middle" fontSize="11" fontWeight="900">{`الطول ${s} زوج قواعد — النيوكليوتيدات ${2*s}`}</text><text x="160" y="168" textAnchor="middle" fontSize="10" fontWeight="700">المثلث الأحمر إنزيم قطع عند موقع محدد</text></svg>); }
      case 'bio_mutations': { const shift=s%3!==0; const after=shift?['AUU','UGG','CAA','A..']:['AUG','GGC','AAA','---']; return (<svg viewBox="0 0 320 175" className={`${box} bg-lime-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">حذف قواعد وإطار قراءة الكودونات</text>{Array.from({length:s},(_,i)=>(<g key={i}><rect x={118+i*16} y="28" width="12" height="12" fill="#dc2626"/><line x1={118+i*16} y1="28" x2={130+i*16} y2="40" stroke="#fff" strokeWidth="2"/></g>))}{['AUG','UUU','GGC','AAA'].map((c,i)=>(<g key={c}><rect x={28+i*68} y="50" width="60" height="30" rx="7" fill="#dbeafe" stroke="#2563eb" strokeWidth="2"/><text x={58+i*68} y="70" textAnchor="middle" fontSize="12" fontWeight="900" style={L}>{c}</text></g>))}{after.map((c,i)=>(<g key={i}><rect x={28+i*68+(shift?14:0)} y="98" width="60" height="30" rx="7" fill={shift?'#fee2e2':'#dcfce7'} stroke={shift?'#dc2626':'#16a34a'} strokeWidth="2"/><text x={58+i*68+(shift?14:0)} y="118" textAnchor="middle" fontSize="12" fontWeight="900" style={L}>{c}</text></g>))}<text x="160" y="150" textAnchor="middle" fontSize="11" fontWeight="900">{`حذف ${s} قواعد — ${shift?'إزاحة إطار القراءة':'لا إزاحة للإطار'}`}</text><text x="160" y="167" textAnchor="middle" fontSize="10" fontWeight="700">الصف العلوي قبل الحذف والسفلي بعده</text></svg>); }
      case 'bio_evolution': { const pts=[[112,52],[208,52],[108,86],[212,86],[118,120],[202,120],[138,38],[182,38],[132,142],[188,142]]; const dark=Math.round((20+1.5*s)/10); return (<svg viewBox="0 0 320 175" className={`${box} bg-lime-50`}><rect x="145" y="28" width="30" height="122" rx="10" fill="#92400e"/><path d="M160 28 L118 8 M160 28 L205 8" stroke="#92400e" strokeWidth="7" strokeLinecap="round"/>{pts.map((p,i)=>(<g key={i}><ellipse cx={p[0]-11} cy={p[1]} rx="14" ry="8" fill={i<dark?'#334155':'#e2e8f0'} stroke="#64748b" transform={`rotate(-25 ${p[0]-11} ${p[1]})`}/><ellipse cx={p[0]+11} cy={p[1]} rx="14" ry="8" fill={i<dark?'#334155':'#e2e8f0'} stroke="#64748b" transform={`rotate(25 ${p[0]+11} ${p[1]})`}/><ellipse cx={p[0]} cy={p[1]} rx="4" ry="10" fill="#78350f"/></g>))}<text x="160" y="167" textAnchor="middle" fontSize="11" fontWeight="900">{`بعد ${s} أجيال: الداكنة ${fmt(20+1.5*s)}٪ تقريبًا`}</text></svg>); }
      case 'bio_classification': { const ranks=['مملكة الحيوان','شعبة الحبليات','طائفة الثدييات','رتبة الرئيسيات','فصيلة الإنسانية','جنس الإنسان']; return (<svg viewBox="0 0 320 175" className={`${box} bg-lime-50`}><text x="160" y="18" textAnchor="middle" fontSize="11" fontWeight="900">من الأعم إلى الأخص — تصنيف الإنسان</text>{ranks.map((r,i)=>(<g key={r}><rect x={22+i*17} y={28+i*20} width={276-i*34} height="18" rx="8" fill={s===i+1?'#16a34a':'#dcfce7'} stroke="#65a30d" strokeWidth="1.5"/>{s===i+1?<text x="160" y={42+i*20} textAnchor="middle" fontSize="11" fontWeight="900" fill="#fff">{r}</text>:null}</g>))}<text x="160" y="166" textAnchor="middle" fontSize="10" fontWeight="800">الفيروس خارج الهرم: لا خلية ولا أيض مستقل</text></svg>); }
      case 'bio_bacteria': { const n=2**s; return (<svg viewBox="0 0 320 175" className={`${box} bg-lime-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">انشطار ثنائي بدءًا من خلية واحدة</text><circle cx="160" cy="90" r="62" fill="#fef9c3" stroke="#ca8a04" strokeWidth="3"/>{Array.from({length:n},(_,i)=>(<ellipse key={i} cx={112+(i%8)*15} cy={58+Math.floor(i/8)*22} rx="7" ry="3.5" fill="#65a30d" transform={`rotate(${i%2?35:-35} ${112+(i%8)*15} ${58+Math.floor(i/8)*22})`}/>))}<text x="160" y="166" textAnchor="middle" fontSize="11" fontWeight="900">{`${s} انشطارات — ${n} خلية بكتيرية`}</text></svg>); }
      case 'bio_protists': { const names=['الأميبا','البراميسيوم','اليوجلينا','الدياتوم']; return (<svg viewBox="0 0 320 175" className={`${box} bg-lime-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">طلائعيات حقيقية النواة متنوعة</text>{s===1?<g><path d="M92 92 Q78 58 118 52 Q132 30 164 48 Q205 34 218 70 Q248 84 228 112 Q240 140 198 138 Q176 156 142 140 Q102 150 96 118 Q70 108 92 92Z" fill="#bbf7d0" stroke="#16a34a" strokeWidth="3"/><circle cx="160" cy="95" r="20" fill="#7c3aed"/></g>:s===2?<g>{Array.from({length:14},(_,i)=>(<line key={i} x1={78+i*13} y1={i%2?58:128} x2={74+i*13} y2={i%2?44:142} stroke="#0891b2" strokeWidth="3"/>))}<ellipse cx="160" cy="93" rx="88" ry="34" fill="#cffafe" stroke="#0891b2" strokeWidth="3"/><ellipse cx="160" cy="93" rx="24" ry="14" fill="#7c3aed"/></g>:s===3?<g><path d="M78 108 Q150 52 238 72 Q252 76 238 88 Q150 132 82 120Z" fill="#bbf7d0" stroke="#16a34a" strokeWidth="3"/><path d="M238 80 Q272 62 286 38" fill="none" stroke="#16a34a" strokeWidth="4"/><circle cx="218" cy="80" r="8" fill="#dc2626"/><ellipse cx="140" cy="92" rx="24" ry="10" fill="#22c55e"/><ellipse cx="180" cy="84" rx="20" ry="8" fill="#22c55e"/><circle cx="112" cy="100" r="11" fill="#7c3aed"/></g>:<g><ellipse cx="160" cy="93" rx="92" ry="42" fill="#fef3c7" stroke="#d97706" strokeWidth="4"/>{[-60,-36,-12,12,36,60].map((d)=>(<line key={d} x1={160+d} y1="58" x2={160+d} y2="128" stroke="#d97706" strokeWidth="2"/>))}<ellipse cx="160" cy="93" rx="34" ry="16" fill="#fde68a" stroke="#d97706" strokeWidth="2"/></g>}<text x="160" y="163" textAnchor="middle" fontSize="12" fontWeight="900">{names[s-1]}</text></svg>); }
      case 'bio_fungi': { const h=s/20; return (<svg viewBox="0 0 320 175" className={`${box} bg-lime-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">خيوط فطرية وجسم ثمري وأبواغ</text><rect x="35" y="126" width="250" height="30" rx="13" fill="#92400e"/>{Array.from({length:h},(_,i)=>(<path key={i} d={`M160 128 Q${95+i*42} 112 ${62+i*62} 140`} fill="none" stroke="#fef3c7" strokeWidth="3"/>))}<rect x="150" y={104-6*h} width="20" height={28+6*h} rx="8" fill="#fef3c7" stroke="#d97706" strokeWidth="2"/><ellipse cx="160" cy={100-6*h} rx={34+9*h} ry={17+3*h} fill="#dc2626" stroke="#991b1b" strokeWidth="2"/>{Array.from({length:2*h},(_,i)=>(<circle key={i} cx={92+i*24} cy={58+(i%2)*14} r="4" fill="#f59e0b"/>))}<text x="160" y="168" textAnchor="middle" fontSize="11" fontWeight="900">{`رطوبة ${s}٪ — نمو نسبي ${fmt(s/10)} وحدات`}</text></svg>); }
      case 'bio_plants': { const names=['حزاز','سرخس','صنوبر','مزهر']; return (<svg viewBox="0 0 320 175" className={`${box} bg-lime-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">من اللاوعائية إلى مغطاة البذور</text><rect x={8+(s-1)*78} y="30" width="72" height="112" rx="12" fill="#dcfce7" stroke="#16a34a" strokeWidth="3"/><path d="M24 132 Q34 104 44 132 Q54 100 64 132" fill="none" stroke="#65a30d" strokeWidth="6" strokeLinecap="round"/><path d="M122 134 Q112 82 92 58 M122 134 Q124 76 122 48 M122 134 Q138 82 154 58" fill="none" stroke="#16a34a" strokeWidth="5" strokeLinecap="round"/><rect x="196" y="112" width="10" height="24" fill="#92400e"/><polygon points="201,34 176,82 226,82" fill="#15803d"/><polygon points="201,58 170,112 232,112" fill="#16a34a"/><ellipse cx="216" cy="104" rx="8" ry="13" fill="#b45309"/><line x1="280" y1="136" x2="280" y2="78" stroke="#16a34a" strokeWidth="5"/><ellipse cx="264" cy="108" rx="14" ry="7" fill="#22c55e" transform="rotate(-25 264 108)"/>{[0,72,144,216,288].map((a)=>(<circle key={a} cx={280+16*Math.cos(a*Math.PI/180)} cy={62+16*Math.sin(a*Math.PI/180)} r="11" fill="#ec4899"/>))}<circle cx="280" cy="62" r="9" fill="#facc15"/>{names.map((n,i)=>(<text key={n} x={44+i*78} y="160" textAnchor="middle" fontSize="11" fontWeight="900">{n}</text>))}</svg>); }
      case 'bio_plant_hormones': { const b=s-50; return (<svg viewBox="0 0 320 175" className={`${box} bg-lime-50`}><circle cx="46" cy="36" r="20" fill="#facc15" stroke="#ca8a04" strokeWidth="2"/><path d="M74 44 L118 66 M68 62 L104 92" stroke="#f59e0b" strokeWidth="4" strokeLinecap="round"/><polygon points="126,142 194,142 184,168 136,168" fill="#b45309"/><path d={`M160 142 Q162 98 ${160-b} 58`} fill="none" stroke="#16a34a" strokeWidth="7" strokeLinecap="round"/><ellipse cx={138-b} cy="66" rx="22" ry="10" fill="#22c55e" transform={`rotate(-28 ${138-b} 66)`}/><ellipse cx={182-b} cy="52" rx="22" ry="10" fill="#16a34a" transform={`rotate(24 ${182-b} 52)`}/>{Array.from({length:(s-40)/10},(_,i)=>(<circle key={i} cx={170-i*3} cy={128-i*16} r="5" fill="#7c3aed"/>))}<text x="238" y="48" textAnchor="middle" fontSize="11" fontWeight="900">أوكسين في المظلل</text><text x="185" y="20" textAnchor="middle" fontSize="11" fontWeight="900">{`الانحناء نحو الضوء ${b} درجة`}</text></svg>); }
      case 'bio_invertebrates': { const names=['إسفنج','لاسع','دودة','رخوي','مفصلي']; return (<svg viewBox="0 0 320 175" className={`${box} bg-lime-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">لافقاريات بلا عمود فقري</text><rect x={5+(s-1)*63} y="30" width="58" height="112" rx="12" fill="#dcfce7" stroke="#16a34a" strokeWidth="3"/><path d="M16 128 Q10 82 34 62 Q58 82 52 128Z" fill="#f59e0b" stroke="#b45309" strokeWidth="2"/>{[[26,88],[40,78],[34,108],[46,116]].map((p,i)=>(<circle key={i} cx={p[0]} cy={p[1]} r="5" fill="#fff7ed"/>))}<path d="M72 82 Q97 42 122 82Z" fill="#f9a8d4" stroke="#db2777" strokeWidth="2"/><path d="M80 82 Q74 108 82 130 M97 82 Q97 110 90 132 M114 82 Q120 108 112 130" fill="none" stroke="#db2777" strokeWidth="4" strokeLinecap="round"/>{[0,1,2,3].map((i)=>(<ellipse key={i} cx={142+i*15} cy={104-(i%2)*12} rx="13" ry="10" fill="#fca5a5" stroke="#dc2626" strokeWidth="2"/>))}<ellipse cx="226" cy="122" rx="28" ry="10" fill="#a7f3d0" stroke="#059669" strokeWidth="2"/><circle cx="218" cy="92" r="27" fill="#fbbf24" stroke="#b45309" strokeWidth="3"/><circle cx="218" cy="92" r="15" fill="none" stroke="#b45309" strokeWidth="3"/><circle cx="218" cy="92" r="6" fill="#b45309"/><ellipse cx="290" cy="94" rx="13" ry="18" fill="#334155"/><path d="M280 82 L258 62 M280 94 L254 92 M280 106 L258 126 M300 82 L314 64 M300 94 L316 94 M300 106 L314 124" stroke="#334155" strokeWidth="4" strokeLinecap="round"/>{names.map((n,i)=>(<text key={n} x={34+i*63} y="160" textAnchor="middle" fontSize="10" fontWeight="900">{n}</text>))}</svg>); }
      case 'quant_angles': { const dx=55/Math.tan(s*Math.PI/180); return (<svg viewBox="0 0 320 175" className={`${box} bg-blue-50`}><line x1="30" y1="55" x2="290" y2="55" stroke="#1d4ed8" strokeWidth="3"/><line x1="30" y1="120" x2="290" y2="120" stroke="#1d4ed8" strokeWidth="3"/><line x1={160-dx} y1="25" x2={160+dx} y2="150" stroke="#dc2626" strokeWidth="3"/><circle cx={160-dx*0.48} cy="55" r="5" fill="#dc2626"/><circle cx={160+dx*0.56} cy="120" r="5" fill="#dc2626"/><text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">{`زاوية ${ar(s)}° ومتناظرتها ${ar(s)}°`}</text><text x="160" y="168" textAnchor="middle" fontSize="11" fontWeight="700">{`المتكاملة المجاورة ${ar(180-s)}°`}</text></svg>); }
      case 'quant_areas': { const w=s*18; const x=(320-w)/2; return (<svg viewBox="0 0 320 175" className={`${box} bg-emerald-50`}><rect x={x} y="35" width={w} height="90" fill="#6ee7b7" stroke="#047857" strokeWidth="3"/><rect x={x+w-36} y="35" width="36" height="36" fill="#ffffff" stroke="#dc2626" strokeWidth="2" strokeDasharray="5 4"/><text x={x+w-18} y="57" textAnchor="middle" fontSize="10" fontWeight="800" fill="#b91c1c">٢×٢</text><text x="160" y="22" textAnchor="middle" fontSize="12" fontWeight="900">{`طول ${ar(s)} سم × عرض ٥ سم`}</text><text x="160" y="148" textAnchor="middle" fontSize="12" fontWeight="900">{`المساحة الباقية ${ar(5*s-4)} سم²`}</text><text x="160" y="167" textAnchor="middle" fontSize="10" fontWeight="700">المربع الأبيض محذوف</text></svg>); }
      case 'quant_circle_angles': { const a1=(-90-s/2)*Math.PI/180; const a2=(-90+s/2)*Math.PI/180; const ax=160+58*Math.cos(a1); const ay=88+58*Math.sin(a1); const bx=160+58*Math.cos(a2); const by=88+58*Math.sin(a2); return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`}><circle cx="160" cy="88" r="58" fill="#ede9fe" stroke="#6d28d9" strokeWidth="3"/><path d={`M ${ax} ${ay} A 58 58 0 0 1 ${bx} ${by}`} fill="none" stroke="#dc2626" strokeWidth="5"/><line x1="160" y1="88" x2={ax} y2={ay} stroke="#334155" strokeWidth="2"/><line x1="160" y1="88" x2={bx} y2={by} stroke="#334155" strokeWidth="2"/><line x1="160" y1="146" x2={ax} y2={ay} stroke="#059669" strokeWidth="2"/><line x1="160" y1="146" x2={bx} y2={by} stroke="#059669" strokeWidth="2"/><circle cx="160" cy="88" r="4" fill="#0f172a"/><circle cx="160" cy="146" r="4" fill="#059669"/><text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">{`مركزية ${ar(s)}° — محيطية ${ar(s/2)}°`}</text><text x="160" y="168" textAnchor="middle" fontSize="11" fontWeight="700">القوس الأحمر مشترك بينهما</text></svg>); }
      case 'quant_solids': { const h=s*16; return (<svg viewBox="0 0 320 175" className={`${box} bg-amber-50`}><path d={`M 90 45 L 90 ${45+h} A 70 16 0 0 0 230 ${45+h} L 230 45`} fill="#fde68a" stroke="#b45309" strokeWidth="3"/><ellipse cx="160" cy="45" rx="70" ry="16" fill="#fef3c7" stroke="#b45309" strokeWidth="3"/><line x1="160" y1="45" x2="230" y2="45" stroke="#dc2626" strokeWidth="3"/><text x="195" y="38" textAnchor="middle" fontSize="11" fontWeight="900" fill="#b91c1c">نق ٣</text><line x1="252" y1="45" x2="252" y2={45+h} stroke="#334155" strokeWidth="2"/><text x="272" y={50+h/2} textAnchor="middle" fontSize="11" fontWeight="900">{`ع ${ar(s)}`}</text><text x="160" y="168" textAnchor="middle" fontSize="12" fontWeight="900">{`الحجم ${ar(9*s)}ط سم³`}</text></svg>); }
      case 'quant_similarity': { const bw=15*s; const bh=20*s; return (<svg viewBox="0 0 320 175" className={`${box} bg-teal-50`}><path d="M 35 140 L 65 140 L 65 100 Z" fill="#99f6e4" stroke="#0f766e" strokeWidth="3"/><path d={`M 130 140 L ${130+bw} 140 L ${130+bw} ${140-bh} Z`} fill="#5eead4" stroke="#0f766e" strokeWidth="3"/><text x="50" y="160" textAnchor="middle" fontSize="11" fontWeight="800">الصغير ٤</text><text x={130+bw/2} y="160" textAnchor="middle" fontSize="11" fontWeight="800">{`الكبير ${ar(4*s)}`}</text><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">{`معامل التكبير ${ar(s)} والزوايا ثابتة`}</text></svg>); }
      case 'quant_coordinate': { const dx=Math.min(200,115/s); return (<svg viewBox="0 0 320 175" className={`${box} bg-sky-50`}><line x1="60" y1="145" x2="295" y2="145" stroke="#334155" strokeWidth="2"/><line x1="60" y1="145" x2="60" y2="22" stroke="#334155" strokeWidth="2"/><line x1="60" y1="145" x2={60+dx} y2={145-s*dx} stroke="#2563eb" strokeWidth="3"/><path d={`M 84 145 L 84 ${145-24*s} L 60 145`} fill="none" stroke="#dc2626" strokeWidth="2" strokeDasharray="5 4"/><circle cx="84" cy={145-24*s} r="5" fill="#dc2626"/><text x="288" y="163" textAnchor="middle" fontSize="11" fontWeight="900">س</text><text x="45" y="30" textAnchor="middle" fontSize="11" fontWeight="900">ص</text><text x="185" y="24" textAnchor="middle" fontSize="12" fontWeight="900">{`الميل ${ar(s)} = ارتفاع ${ar(s)} على امتداد ١`}</text><text x="185" y="168" textAnchor="middle" fontSize="11" fontWeight="700">{`عند س ٢ تكون ص ${ar(2*s)}`}</text></svg>); }
      case 'quant_scale': { const w=s*35; const x=(320-w)/2; return (<svg viewBox="0 0 320 175" className={`${box} bg-lime-50`}><rect x={x} y="42" width={w} height="62" fill="#d9f99d" stroke="#4d7c0f" strokeWidth="3"/><line x1={x} y1="122" x2={x+w} y2="122" stroke="#334155" strokeWidth="3"/>{Array.from({length:s+1},(_,k)=>(<g key={k}><line x1={x+k*35} y1="114" x2={x+k*35} y2="130" stroke="#334155" strokeWidth="2"/><text x={x+k*35} y="146" textAnchor="middle" fontSize="10" fontWeight="800">{ar(k)}</text></g>))}<text x="160" y="24" textAnchor="middle" fontSize="12" fontWeight="900">{`على الرسم ${ar(s)} سم`}</text><text x="160" y="167" textAnchor="middle" fontSize="12" fontWeight="900">{`في الحقيقة ${ar(50*s)} سم`}</text></svg>); }
      case 'quant_graphs': { const vals=[10,20,15,25,30]; return (<svg viewBox="0 0 320 175" className={`${box} bg-indigo-50`}><line x1="42" y1="140" x2="298" y2="140" stroke="#334155" strokeWidth="2"/>{vals.map((v,k)=>(<g key={k}><rect x={58+k*48} y={140-v*3.4} width="34" height={v*3.4} fill={k===s-1?'#dc2626':'#818cf8'} stroke="#3730a3" strokeWidth="2"/><text x={75+k*48} y={132-v*3.4} textAnchor="middle" fontSize="11" fontWeight="900">{ar(v)}</text><text x={75+k*48} y="158" textAnchor="middle" fontSize="10" fontWeight="800">{`شهر ${ar(k+1)}`}</text></g>))}<text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">{`قيمة الشهر ${ar(s)} هي ${ar(vals[s-1])}`}</text></svg>); }
      case 'quant_comparison': { const a=s*s; const b=3*s; return (<svg viewBox="0 0 320 175" className={`${box} bg-rose-50`}><rect x="70" y={140-a*2.4} width="62" height={a*2.4} fill="#f43f5e" stroke="#881337" strokeWidth="2"/><rect x="188" y={140-b*2.4} width="62" height={b*2.4} fill="#38bdf8" stroke="#075985" strokeWidth="2"/><text x="101" y={132-a*2.4} textAnchor="middle" fontSize="12" fontWeight="900">{ar(a)}</text><text x="219" y={132-b*2.4} textAnchor="middle" fontSize="12" fontWeight="900">{ar(b)}</text><text x="101" y="160" textAnchor="middle" fontSize="11" fontWeight="800">الأولى س²</text><text x="219" y="160" textAnchor="middle" fontSize="11" fontWeight="800">الثانية ٣س</text><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">{`عند س ${ar(s)}`}</text></svg>); }
      case 'quant_insufficient': { const w=s*20; const x=(320-w)/2; return (<svg viewBox="0 0 320 175" className={`${box} bg-orange-50`}><path d={`M ${x} 132 L ${x+w} 132 L 160 48 Z`} fill="#fed7aa" stroke="#c2410c" strokeWidth="3"/><line x1="160" y1="48" x2="160" y2="132" stroke="#dc2626" strokeWidth="2" strokeDasharray="6 4"/><text x="182" y="94" textAnchor="middle" fontSize="12" fontWeight="900" fill="#b91c1c">الارتفاع ؟</text><text x="160" y="24" textAnchor="middle" fontSize="12" fontWeight="900">القاعدة معلومة والارتفاع مجهول</text><text x="160" y="154" textAnchor="middle" fontSize="12" fontWeight="900">{`القاعدة ${ar(s)} سم`}</text><text x="160" y="170" textAnchor="middle" fontSize="11" fontWeight="700">المساحة لا تتعين برقم واحد</text></svg>); }
      case 'quant_counting': { return (<svg viewBox="0 0 320 175" className={`${box} bg-cyan-50`}>{Array.from({length:s},(_,c)=>Array.from({length:3},(_,r)=>(<circle key={`${c}-${r}`} cx={160-(s-1)*24+c*48} cy={58+r*36} r="13" fill="#22d3ee" stroke="#155e75" strokeWidth="2"/>)))}<text x="160" y="24" textAnchor="middle" fontSize="12" fontWeight="900">{`${ar(s)} قمصان × ٣ بناطيل`}</text><text x="160" y="164" textAnchor="middle" fontSize="12" fontWeight="900">{`النواتج ${ar(3*s)} طقمًا`}</text></svg>); }
      case "phys_electric_field": { const y=(3*s+0); const h=Math.max(8,Math.min(102,102*y/15)); return (<svg viewBox="0 0 320 175" className={`${box} bg-sky-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">المجال الكهربائي والجهد</text><line x1="45" y1="140" x2="275" y2="140" stroke="#334155" strokeWidth="3"/><rect x="128" y={140-h} width="64" height={h} rx="8" fill="#0284c7"/><text x="160" y={128-h} textAnchor="middle" fontSize="12" fontWeight="900">{`القوة ${fmt((3*s+0))} مللي نيوتن`}</text><text x="160" y="162" textAnchor="middle" fontSize="11" fontWeight="800">{`القيمة المختارة ${fmt(s)}`}</text></svg>); }
      case "phys_capacitors": { const y=(6*s+0); const h=Math.max(8,Math.min(102,102*y/30)); return (<svg viewBox="0 0 320 175" className={`${box} bg-sky-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">المكثفات والسعة الكهربائية</text><line x1="45" y1="140" x2="275" y2="140" stroke="#334155" strokeWidth="3"/><rect x="128" y={140-h} width="64" height={h} rx="8" fill="#0284c7"/><text x="160" y={128-h} textAnchor="middle" fontSize="12" fontWeight="900">{`الشحنة ${fmt((6*s+0))} ميكروكولوم`}</text><text x="160" y="162" textAnchor="middle" fontSize="11" fontWeight="800">{`القيمة المختارة ${fmt(s)}`}</text></svg>); }
      case "phys_current_resistance": { const y=(12/s+0); const h=Math.max(8,Math.min(102,102*y/6.0)); return (<svg viewBox="0 0 320 175" className={`${box} bg-sky-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">التيار الكهربائي والمقاومة</text><line x1="45" y1="140" x2="275" y2="140" stroke="#334155" strokeWidth="3"/><rect x="128" y={140-h} width="64" height={h} rx="8" fill="#0284c7"/><text x="160" y={128-h} textAnchor="middle" fontSize="12" fontWeight="900">{`التيار ${fmt((12/s+0))} أمبير`}</text><text x="160" y="162" textAnchor="middle" fontSize="11" fontWeight="800">{`القيمة المختارة ${fmt(s)}`}</text></svg>); }
      case "phys_kirchhoff": { const y=(1*s+2); const h=Math.max(8,Math.min(102,102*y/7)); return (<svg viewBox="0 0 320 175" className={`${box} bg-sky-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">الدوائر الكهربائية وقانون كيرشوف</text><line x1="45" y1="140" x2="275" y2="140" stroke="#334155" strokeWidth="3"/><rect x="128" y={140-h} width="64" height={h} rx="8" fill="#0284c7"/><text x="160" y={128-h} textAnchor="middle" fontSize="12" fontWeight="900">{`التيار الخارج ${fmt((1*s+2))} أمبير`}</text><text x="160" y="162" textAnchor="middle" fontSize="11" fontWeight="800">{`القيمة المختارة ${fmt(s)}`}</text></svg>); }
      case "phys_magnetism": { const y=(2*s+0); const h=Math.max(8,Math.min(102,102*y/8)); return (<svg viewBox="0 0 320 175" className={`${box} bg-sky-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">المغناطيسية والقوة المغناطيسية</text><line x1="45" y1="140" x2="275" y2="140" stroke="#334155" strokeWidth="3"/><rect x="128" y={140-h} width="64" height={h} rx="8" fill="#0284c7"/><text x="160" y={128-h} textAnchor="middle" fontSize="12" fontWeight="900">{`القوة ${fmt((2*s+0))} نيوتن`}</text><text x="160" y="162" textAnchor="middle" fontSize="11" fontWeight="800">{`القيمة المختارة ${fmt(s)}`}</text></svg>); }
      case "phys_induction": { const y=(5*s+0); const h=Math.max(8,Math.min(102,102*y/20)); return (<svg viewBox="0 0 320 175" className={`${box} bg-sky-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">الحث الكهرومغناطيسي</text><line x1="45" y1="140" x2="275" y2="140" stroke="#334155" strokeWidth="3"/><rect x="128" y={140-h} width="64" height={h} rx="8" fill="#0284c7"/><text x="160" y={128-h} textAnchor="middle" fontSize="12" fontWeight="900">{`القوة الدافعة ${fmt((5*s+0))} فولت`}</text><text x="160" y="162" textAnchor="middle" fontSize="11" fontWeight="800">{`القيمة المختارة ${fmt(s)}`}</text></svg>); }
      case "phys_transformer": { const y=(10*s+0); const h=Math.max(8,Math.min(102,102*y/50)); return (<svg viewBox="0 0 320 175" className={`${box} bg-sky-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">المحولات والتيار المتردد</text><line x1="45" y1="140" x2="275" y2="140" stroke="#334155" strokeWidth="3"/><rect x="128" y={140-h} width="64" height={h} rx="8" fill="#0284c7"/><text x="160" y={128-h} textAnchor="middle" fontSize="12" fontWeight="900">{`جهد الثانوي ${fmt((10*s+0))} فولت`}</text><text x="160" y="162" textAnchor="middle" fontSize="11" fontWeight="800">{`القيمة المختارة ${fmt(s)}`}</text></svg>); }
      case "phys_quantum": { const y=(4*s+0); const h=Math.max(8,Math.min(102,102*y/20)); return (<svg viewBox="0 0 320 175" className={`${box} bg-sky-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">فيزياء الكم والذرة</text><line x1="45" y1="140" x2="275" y2="140" stroke="#334155" strokeWidth="3"/><rect x="128" y={140-h} width="64" height={h} rx="8" fill="#0284c7"/><text x="160" y={128-h} textAnchor="middle" fontSize="12" fontWeight="900">{`طاقة الفوتون ${fmt((4*s+0))} وحدة طاقة`}</text><text x="160" y="162" textAnchor="middle" fontSize="11" fontWeight="800">{`القيمة المختارة ${fmt(s)}`}</text></svg>); }
      case "phys_photoelectric": { const y=(2*s+-6); const h=Math.max(8,Math.min(102,102*y/10)); return (<svg viewBox="0 0 320 175" className={`${box} bg-sky-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">الظاهرة الكهروضوئية وتأثير كومبتون</text><line x1="45" y1="140" x2="275" y2="140" stroke="#334155" strokeWidth="3"/><rect x="128" y={140-h} width="64" height={h} rx="8" fill="#0284c7"/><text x="160" y={128-h} textAnchor="middle" fontSize="12" fontWeight="900">{`طاقة الحركة القصوى ${fmt((2*s+-6))} وحدة طاقة`}</text><text x="160" y="162" textAnchor="middle" fontSize="11" fontWeight="800">{`القيمة المختارة ${fmt(s)}`}</text></svg>); }
      case "phys_spectra": { const y=(12/s+0); const h=Math.max(8,Math.min(102,102*y/6.0)); return (<svg viewBox="0 0 320 175" className={`${box} bg-sky-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">التركيب الذري والأطياف</text><line x1="45" y1="140" x2="275" y2="140" stroke="#334155" strokeWidth="3"/><rect x="128" y={140-h} width="64" height={h} rx="8" fill="#0284c7"/><text x="160" y={128-h} textAnchor="middle" fontSize="12" fontWeight="900">{`طاقة الفوتون ${fmt((12/s+0))} إلكترون فولت`}</text><text x="160" y="162" textAnchor="middle" fontSize="11" fontWeight="800">{`القيمة المختارة ${fmt(s)}`}</text></svg>); }
      case "phys_semiconductors": { const y=(2*s+-2); const h=Math.max(8,Math.min(102,102*y/10)); return (<svg viewBox="0 0 320 175" className={`${box} bg-sky-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">الإلكترونيات وأشباه الموصلات</text><line x1="45" y1="140" x2="275" y2="140" stroke="#334155" strokeWidth="3"/><rect x="128" y={140-h} width="64" height={h} rx="8" fill="#0284c7"/><text x="160" y={128-h} textAnchor="middle" fontSize="12" fontWeight="900">{`التوصيلية النسبية ${fmt((2*s+-2))} وحدة`}</text><text x="160" y="162" textAnchor="middle" fontSize="11" fontWeight="800">{`القيمة المختارة ${fmt(s)}`}</text></svg>); }
      case "math_polar": { const y=(0.5*s+0); const h=Math.max(8,Math.min(102,102*y/3.0)); return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">الإحداثيات القطبية</text><line x1="45" y1="140" x2="275" y2="140" stroke="#334155" strokeWidth="3"/><rect x="128" y={140-h} width="64" height={h} rx="8" fill="#7c3aed"/><text x="160" y={128-h} textAnchor="middle" fontSize="12" fontWeight="900">{`الإحداثي السيني ${fmt((0.5*s+0))} وحدة`}</text><text x="160" y="162" textAnchor="middle" fontSize="11" fontWeight="800">{`القيمة المختارة ${fmt(s)}`}</text></svg>); }
      case "math_statistics": { const y=(1*s+10); const h=Math.max(8,Math.min(102,102*y/15)); return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">الإحصاء والتوزيعات</text><line x1="45" y1="140" x2="275" y2="140" stroke="#334155" strokeWidth="3"/><rect x="128" y={140-h} width="64" height={h} rx="8" fill="#7c3aed"/><text x="160" y={128-h} textAnchor="middle" fontSize="12" fontWeight="900">{`المتوسط ${fmt((1*s+10))} وحدة`}</text><text x="160" y="162" textAnchor="middle" fontSize="11" fontWeight="800">{`القيمة المختارة ${fmt(s)}`}</text></svg>); }
      case "math_conditional_normal": { const y=(27*s+41); const h=Math.max(8,Math.min(102,102*y/95)); return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">الاحتمال الشرطي والتوزيع الطبيعي</text><line x1="45" y1="140" x2="275" y2="140" stroke="#334155" strokeWidth="3"/><rect x="128" y={140-h} width="64" height={h} rx="8" fill="#7c3aed"/><text x="160" y={128-h} textAnchor="middle" fontSize="12" fontWeight="900">{`النسبة داخل النطاق ${fmt((27*s+41))} ٪`}</text><text x="160" y="162" textAnchor="middle" fontSize="11" fontWeight="800">{`القيمة المختارة ${fmt(s)}`}</text></svg>); }
      case "math_induction_binomial": { const y=(0.5*s*s+0.5*s); const h=Math.max(8,Math.min(102,102*y/21.0)); return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">الاستقراء الرياضي ونظرية ذات الحدين</text><line x1="45" y1="140" x2="275" y2="140" stroke="#334155" strokeWidth="3"/><rect x="128" y={140-h} width="64" height={h} rx="8" fill="#7c3aed"/><text x="160" y={128-h} textAnchor="middle" fontSize="12" fontWeight="900">{`المجموع ${fmt((0.5*s*s+0.5*s))} وحدة`}</text><text x="160" y="162" textAnchor="middle" fontSize="11" fontWeight="800">{`القيمة المختارة ${fmt(s)}`}</text></svg>); }
      case "math_extrema": { const y=(-1*s*s+6*s); const h=Math.max(8,Math.min(102,102*y/5)); return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">تطبيقات التفاضل والقيم القصوى</text><line x1="45" y1="140" x2="275" y2="140" stroke="#334155" strokeWidth="3"/><rect x="128" y={140-h} width="64" height={h} rx="8" fill="#7c3aed"/><text x="160" y={128-h} textAnchor="middle" fontSize="12" fontWeight="900">{`قيمة الدالة ${fmt((-1*s*s+6*s))} وحدة`}</text><text x="160" y="162" textAnchor="middle" fontSize="11" fontWeight="800">{`القيمة المختارة ${fmt(s)}`}</text></svg>); }
      case "math_related_rates": { const y=(6*s+0); const h=Math.max(8,Math.min(102,102*y/30)); return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">معدلات التغير المرتبطة</text><line x1="45" y1="140" x2="275" y2="140" stroke="#334155" strokeWidth="3"/><rect x="128" y={140-h} width="64" height={h} rx="8" fill="#7c3aed"/><text x="160" y={128-h} textAnchor="middle" fontSize="12" fontWeight="900">{`معدل المساحة ${fmt((6*s+0))} وحدة²/زمن`}</text><text x="160" y="162" textAnchor="middle" fontSize="11" fontWeight="800">{`القيمة المختارة ${fmt(s)}`}</text></svg>); }
      case "math_indefinite_integral": { const y=(1*s+4); const h=Math.max(8,Math.min(102,102*y/8)); return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">التكامل غير المحدود</text><line x1="45" y1="140" x2="275" y2="140" stroke="#334155" strokeWidth="3"/><rect x="128" y={140-h} width="64" height={h} rx="8" fill="#7c3aed"/><text x="160" y={128-h} textAnchor="middle" fontSize="12" fontWeight="900">{`قيمة الدالة الأصلية عند 2 ${fmt((1*s+4))} وحدة`}</text><text x="160" y="162" textAnchor="middle" fontSize="11" fontWeight="800">{`القيمة المختارة ${fmt(s)}`}</text></svg>); }
      case "math_definite_integral": { const y=(1*s*s+0*s); const h=Math.max(8,Math.min(102,102*y/16)); return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">التكامل المحدود وتطبيقاته</text><line x1="45" y1="140" x2="275" y2="140" stroke="#334155" strokeWidth="3"/><rect x="128" y={140-h} width="64" height={h} rx="8" fill="#7c3aed"/><text x="160" y={128-h} textAnchor="middle" fontSize="12" fontWeight="900">{`قيمة التكامل ${fmt((1*s*s+0*s))} وحدة²`}</text><text x="160" y="162" textAnchor="middle" fontSize="11" fontWeight="800">{`القيمة المختارة ${fmt(s)}`}</text></svg>); }
      case "math_riemann": { const y=(8/s+8); const h=Math.max(8,Math.min(102,102*y/12.0)); return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">تقريب المساحات ومجاميع ريمان</text><line x1="45" y1="140" x2="275" y2="140" stroke="#334155" strokeWidth="3"/><rect x="128" y={140-h} width="64" height={h} rx="8" fill="#7c3aed"/><text x="160" y={128-h} textAnchor="middle" fontSize="12" fontWeight="900">{`مجموع ريمان الأيمن ${fmt((8/s+8))} وحدة²`}</text><text x="160" y="162" textAnchor="middle" fontSize="11" fontWeight="800">{`القيمة المختارة ${fmt(s)}`}</text></svg>); }
      case "math_differential_equations": { const y=(3*s+0); const h=Math.max(8,Math.min(102,102*y/12)); return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">المعادلات التفاضلية البسيطة</text><line x1="45" y1="140" x2="275" y2="140" stroke="#334155" strokeWidth="3"/><rect x="128" y={140-h} width="64" height={h} rx="8" fill="#7c3aed"/><text x="160" y={128-h} textAnchor="middle" fontSize="12" fontWeight="900">{`المعدل الحالي ${fmt((3*s+0))} وحدة/زمن`}</text><text x="160" y="162" textAnchor="middle" fontSize="11" fontWeight="800">{`القيمة المختارة ${fmt(s)}`}</text></svg>); }
      case "math_vectors": { const y=(1*s*s+0*s); const h=Math.max(8,Math.min(102,102*y/16)); return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">المتجهات في المستوى والضرب القياسي</text><line x1="45" y1="140" x2="275" y2="140" stroke="#334155" strokeWidth="3"/><rect x="128" y={140-h} width="64" height={h} rx="8" fill="#7c3aed"/><text x="160" y={128-h} textAnchor="middle" fontSize="12" fontWeight="900">{`مربع الطول ناقص 16 ${fmt((1*s*s+0*s))} وحدة²`}</text><text x="160" y="162" textAnchor="middle" fontSize="11" fontWeight="800">{`القيمة المختارة ${fmt(s)}`}</text></svg>); }
      case "chem_hydrocarbons": { const y=(2*s+2); const h=Math.max(8,Math.min(102,102*y/12)); return (<svg viewBox="0 0 320 175" className={`${box} bg-pink-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">المركبات الهيدروكربونية</text><line x1="45" y1="140" x2="275" y2="140" stroke="#334155" strokeWidth="3"/><rect x="128" y={140-h} width="64" height={h} rx="8" fill="#db2777"/><text x="160" y={128-h} textAnchor="middle" fontSize="12" fontWeight="900">{`عدد الهيدروجين ${fmt((2*s+2))} ذرة`}</text><text x="160" y="162" textAnchor="middle" fontSize="11" fontWeight="800">{`القيمة المختارة ${fmt(s)}`}</text></svg>); }
      case "chem_organic_derivatives": { const y=(14*s+18); const h=Math.max(8,Math.min(102,102*y/74)); return (<svg viewBox="0 0 320 175" className={`${box} bg-pink-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">الهيدروكربونات والمشتقات العضوية</text><line x1="45" y1="140" x2="275" y2="140" stroke="#334155" strokeWidth="3"/><rect x="128" y={140-h} width="64" height={h} rx="8" fill="#db2777"/><text x="160" y={128-h} textAnchor="middle" fontSize="12" fontWeight="900">{`الكتلة المولية ${fmt((14*s+18))} غ/مول`}</text><text x="160" y="162" textAnchor="middle" fontSize="11" fontWeight="800">{`القيمة المختارة ${fmt(s)}`}</text></svg>); }
      case "chem_polymers": { const y=(28*s+0); const h=Math.max(8,Math.min(102,102*y/168)); return (<svg viewBox="0 0 320 175" className={`${box} bg-pink-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">المشتقات العضوية والبوليمرات</text><line x1="45" y1="140" x2="275" y2="140" stroke="#334155" strokeWidth="3"/><rect x="128" y={140-h} width="64" height={h} rx="8" fill="#db2777"/><text x="160" y={128-h} textAnchor="middle" fontSize="12" fontWeight="900">{`كتلة السلسلة ${fmt((28*s+0))} غ/مول`}</text><text x="160" y="162" textAnchor="middle" fontSize="11" fontWeight="800">{`القيمة المختارة ${fmt(s)}`}</text></svg>); }
      case "chem_biochem": { const y=(1*s+-1); const h=Math.max(8,Math.min(102,102*y/5)); return (<svg viewBox="0 0 320 175" className={`${box} bg-pink-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">الكيمياء الحيوية والجزيئات الكبرى</text><line x1="45" y1="140" x2="275" y2="140" stroke="#334155" strokeWidth="3"/><rect x="128" y={140-h} width="64" height={h} rx="8" fill="#db2777"/><text x="160" y={128-h} textAnchor="middle" fontSize="12" fontWeight="900">{`عدد الروابط الببتيدية ${fmt((1*s+-1))} رابطة`}</text><text x="160" y="162" textAnchor="middle" fontSize="11" fontWeight="800">{`القيمة المختارة ${fmt(s)}`}</text></svg>); }
      case "chem_nuclear": { const y=(80/(2**s)); const h=Math.max(8,Math.min(102,102*y/80.0)); return (<svg viewBox="0 0 320 175" className={`${box} bg-pink-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">الكيمياء النووية والنشاط الإشعاعي</text><line x1="45" y1="140" x2="275" y2="140" stroke="#334155" strokeWidth="3"/><rect x="128" y={140-h} width="64" height={h} rx="8" fill="#db2777"/><text x="160" y={128-h} textAnchor="middle" fontSize="12" fontWeight="900">{`الكتلة المتبقية ${fmt((80/(2**s)))} غرام`}</text><text x="160" y="162" textAnchor="middle" fontSize="11" fontWeight="800">{`القيمة المختارة ${fmt(s)}`}</text></svg>); }
      case "chem_industrial_env": { const y=(-10*s+100); const h=Math.max(8,Math.min(102,102*y/90)); return (<svg viewBox="0 0 320 175" className={`${box} bg-pink-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">تطبيقات الكيمياء الصناعية والبيئية</text><line x1="45" y1="140" x2="275" y2="140" stroke="#334155" strokeWidth="3"/><rect x="128" y={140-h} width="64" height={h} rx="8" fill="#db2777"/><text x="160" y={128-h} textAnchor="middle" fontSize="12" fontWeight="900">{`الملوث الخارج ${fmt((-10*s+100))} وحدة`}</text><text x="160" y="162" textAnchor="middle" fontSize="11" fontWeight="800">{`القيمة المختارة ${fmt(s)}`}</text></svg>); }
      case "chem_naming": { const y=(1*s+0); const h=Math.max(8,Math.min(102,102*y/4)); return (<svg viewBox="0 0 320 175" className={`${box} bg-pink-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">تسمية المركبات الأيونية والتساهمية</text><line x1="45" y1="140" x2="275" y2="140" stroke="#334155" strokeWidth="3"/><rect x="128" y={140-h} width="64" height={h} rx="8" fill="#db2777"/><text x="160" y={128-h} textAnchor="middle" fontSize="12" fontWeight="900">{`عدد الأنيونات ${fmt((1*s+0))} أنيون`}</text><text x="160" y="162" textAnchor="middle" fontSize="11" fontWeight="800">{`القيمة المختارة ${fmt(s)}`}</text></svg>); }
      case "chem_alkenes_alkynes": { const y=(2*s+-2); const h=Math.max(8,Math.min(102,102*y/8)); return (<svg viewBox="0 0 320 175" className={`${box} bg-pink-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">الألكينات والألكاينات والتشبع</text><line x1="45" y1="140" x2="275" y2="140" stroke="#334155" strokeWidth="3"/><rect x="128" y={140-h} width="64" height={h} rx="8" fill="#db2777"/><text x="160" y={128-h} textAnchor="middle" fontSize="12" fontWeight="900">{`عدد الهيدروجين ${fmt((2*s+-2))} ذرة`}</text><text x="160" y="162" textAnchor="middle" fontSize="11" fontWeight="800">{`القيمة المختارة ${fmt(s)}`}</text></svg>); }
      case "chem_esters_amides": { const y=(14*s+32); const h=Math.max(8,Math.min(102,102*y/116)); return (<svg viewBox="0 0 320 175" className={`${box} bg-pink-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">الإسترات والأميدات</text><line x1="45" y1="140" x2="275" y2="140" stroke="#334155" strokeWidth="3"/><rect x="128" y={140-h} width="64" height={h} rx="8" fill="#db2777"/><text x="160" y={128-h} textAnchor="middle" fontSize="12" fontWeight="900">{`الكتلة المولية التقريبية ${fmt((14*s+32))} غ/مول`}</text><text x="160" y="162" textAnchor="middle" fontSize="11" fontWeight="800">{`القيمة المختارة ${fmt(s)}`}</text></svg>); }
      case "chem_amino_acids": { const y=(100*s+-18); const h=Math.max(8,Math.min(102,102*y/582)); return (<svg viewBox="0 0 320 175" className={`${box} bg-pink-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">الأحماض الأمينية وبنية البروتين</text><line x1="45" y1="140" x2="275" y2="140" stroke="#334155" strokeWidth="3"/><rect x="128" y={140-h} width="64" height={h} rx="8" fill="#db2777"/><text x="160" y={128-h} textAnchor="middle" fontSize="12" fontWeight="900">{`الكتلة التقريبية ${fmt((100*s+-18))} غ/مول`}</text><text x="160" y="162" textAnchor="middle" fontSize="11" fontWeight="800">{`القيمة المختارة ${fmt(s)}`}</text></svg>); }
      case "chem_green": { const y=(10*s+0); const h=Math.max(8,Math.min(102,102*y/90)); return (<svg viewBox="0 0 320 175" className={`${box} bg-pink-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">الكيمياء الخضراء واقتصاد الذرة</text><line x1="45" y1="140" x2="275" y2="140" stroke="#334155" strokeWidth="3"/><rect x="128" y={140-h} width="64" height={h} rx="8" fill="#db2777"/><text x="160" y={128-h} textAnchor="middle" fontSize="12" fontWeight="900">{`اقتصاد الذرة ${fmt((10*s+0))} ٪`}</text><text x="160" y="162" textAnchor="middle" fontSize="11" fontWeight="800">{`القيمة المختارة ${fmt(s)}`}</text></svg>); }
      case "bio_worms_mollusks": { const names=["الدودة المفلطحة", "الدودة الأسطوانية", "دودة الأرض", "الحلزون", "الأخطبوط"]; return (<svg viewBox="0 0 320 175" className={`${box} bg-lime-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">الديدان والرخويات</text><rect x={5+(s-1)*63} y="32" width="58" height="104" rx="12" fill="#dcfce7" stroke="#16a34a" strokeWidth="3"/>{names.map((n,i)=>(<g key={n}><circle cx={34+i*63} cy="78" r="17" fill={i===s-1?'#16a34a':'#a3b18a'}/><text x={34+i*63} y="83" textAnchor="middle" fontSize="12" fontWeight="900" fill="#fff">{i+1}</text><text x={34+i*63} y="118" textAnchor="middle" fontSize="9" fontWeight="900">{n}</text></g>))}<text x="160" y="160" textAnchor="middle" fontSize="11" fontWeight="800">قارن صفة المظلل ببقية العناصر</text></svg>); }
      case "bio_arthropods": { const names=["النحلة", "العنكبوت", "الجمبري", "أم أربع وأربعين", "نجم البحر"]; return (<svg viewBox="0 0 320 175" className={`${box} bg-lime-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">المفصليات وشوكيات الجلد</text><rect x={5+(s-1)*63} y="32" width="58" height="104" rx="12" fill="#dcfce7" stroke="#16a34a" strokeWidth="3"/>{names.map((n,i)=>(<g key={n}><circle cx={34+i*63} cy="78" r="17" fill={i===s-1?'#16a34a':'#a3b18a'}/><text x={34+i*63} y="83" textAnchor="middle" fontSize="12" fontWeight="900" fill="#fff">{i+1}</text><text x={34+i*63} y="118" textAnchor="middle" fontSize="9" fontWeight="900">{n}</text></g>))}<text x="160" y="160" textAnchor="middle" fontSize="11" fontWeight="800">قارن صفة المظلل ببقية العناصر</text></svg>); }
      case "bio_vertebrates": { const names=["السمكة", "الضفدع", "السحلية", "العصفور", "الأرنب"]; return (<svg viewBox="0 0 320 175" className={`${box} bg-lime-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">الفقاريات وتنوعها</text><rect x={5+(s-1)*63} y="32" width="58" height="104" rx="12" fill="#dcfce7" stroke="#16a34a" strokeWidth="3"/>{names.map((n,i)=>(<g key={n}><circle cx={34+i*63} cy="78" r="17" fill={i===s-1?'#16a34a':'#a3b18a'}/><text x={34+i*63} y="83" textAnchor="middle" fontSize="12" fontWeight="900" fill="#fff">{i+1}</text><text x={34+i*63} y="118" textAnchor="middle" fontSize="9" fontWeight="900">{n}</text></g>))}<text x="160" y="160" textAnchor="middle" fontSize="11" fontWeight="800">قارن صفة المظلل ببقية العناصر</text></svg>); }
      case "bio_fish_amphibians": { const names=["السمكة", "الشرغوف", "الضفدع البالغ", "السلمندر", "سمكة الرئة"]; return (<svg viewBox="0 0 320 175" className={`${box} bg-lime-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">الأسماك والبرمائيات</text><rect x={5+(s-1)*63} y="32" width="58" height="104" rx="12" fill="#dcfce7" stroke="#16a34a" strokeWidth="3"/>{names.map((n,i)=>(<g key={n}><circle cx={34+i*63} cy="78" r="17" fill={i===s-1?'#16a34a':'#a3b18a'}/><text x={34+i*63} y="83" textAnchor="middle" fontSize="12" fontWeight="900" fill="#fff">{i+1}</text><text x={34+i*63} y="118" textAnchor="middle" fontSize="9" fontWeight="900">{n}</text></g>))}<text x="160" y="160" textAnchor="middle" fontSize="11" fontWeight="800">قارن صفة المظلل ببقية العناصر</text></svg>); }
      case "bio_reptiles_birds": { const names=["السحلية", "الثعبان", "السلحفاة", "العصفور", "البطريق"]; return (<svg viewBox="0 0 320 175" className={`${box} bg-lime-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">الزواحف والطيور</text><rect x={5+(s-1)*63} y="32" width="58" height="104" rx="12" fill="#dcfce7" stroke="#16a34a" strokeWidth="3"/>{names.map((n,i)=>(<g key={n}><circle cx={34+i*63} cy="78" r="17" fill={i===s-1?'#16a34a':'#a3b18a'}/><text x={34+i*63} y="83" textAnchor="middle" fontSize="12" fontWeight="900" fill="#fff">{i+1}</text><text x={34+i*63} y="118" textAnchor="middle" fontSize="9" fontWeight="900">{n}</text></g>))}<text x="160" y="160" textAnchor="middle" fontSize="11" fontWeight="800">قارن صفة المظلل ببقية العناصر</text></svg>); }
      case "bio_mammals": { const names=["الأرنب", "الخفاش", "الحوت", "خلد الماء", "الكنغر"]; return (<svg viewBox="0 0 320 175" className={`${box} bg-lime-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">الثدييات</text><rect x={5+(s-1)*63} y="32" width="58" height="104" rx="12" fill="#dcfce7" stroke="#16a34a" strokeWidth="3"/>{names.map((n,i)=>(<g key={n}><circle cx={34+i*63} cy="78" r="17" fill={i===s-1?'#16a34a':'#a3b18a'}/><text x={34+i*63} y="83" textAnchor="middle" fontSize="12" fontWeight="900" fill="#fff">{i+1}</text><text x={34+i*63} y="118" textAnchor="middle" fontSize="9" fontWeight="900">{n}</text></g>))}<text x="160" y="160" textAnchor="middle" fontSize="11" fontWeight="800">قارن صفة المظلل ببقية العناصر</text></svg>); }
      case "bio_skeletal_muscular": { const names=["العظم", "العضلة", "المفصل", "الوتر", "الرباط"]; return (<svg viewBox="0 0 320 175" className={`${box} bg-lime-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">الجهاز الهيكلي والعضلي</text><rect x={5+(s-1)*63} y="32" width="58" height="104" rx="12" fill="#dcfce7" stroke="#16a34a" strokeWidth="3"/>{names.map((n,i)=>(<g key={n}><circle cx={34+i*63} cy="78" r="17" fill={i===s-1?'#16a34a':'#a3b18a'}/><text x={34+i*63} y="83" textAnchor="middle" fontSize="12" fontWeight="900" fill="#fff">{i+1}</text><text x={34+i*63} y="118" textAnchor="middle" fontSize="9" fontWeight="900">{n}</text></g>))}<text x="160" y="160" textAnchor="middle" fontSize="11" fontWeight="800">قارن صفة المظلل ببقية العناصر</text></svg>); }
      case "bio_nervous_hormonal": { const names=["الخلية العصبية", "الدماغ", "الغدة النخامية", "البنكرياس", "الغدة الدرقية"]; return (<svg viewBox="0 0 320 175" className={`${box} bg-lime-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">الجهاز العصبي والتنسيق الهرموني</text><rect x={5+(s-1)*63} y="32" width="58" height="104" rx="12" fill="#dcfce7" stroke="#16a34a" strokeWidth="3"/>{names.map((n,i)=>(<g key={n}><circle cx={34+i*63} cy="78" r="17" fill={i===s-1?'#16a34a':'#a3b18a'}/><text x={34+i*63} y="83" textAnchor="middle" fontSize="12" fontWeight="900" fill="#fff">{i+1}</text><text x={34+i*63} y="118" textAnchor="middle" fontSize="9" fontWeight="900">{n}</text></g>))}<text x="160" y="160" textAnchor="middle" fontSize="11" fontWeight="800">قارن صفة المظلل ببقية العناصر</text></svg>); }
      case "bio_circulatory_respiratory": { const names=["القلب", "الشريان", "الوريد", "الشعيرة", "الحويصلة"]; return (<svg viewBox="0 0 320 175" className={`${box} bg-lime-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">الجهاز الدوري والتنفسي</text><rect x={5+(s-1)*63} y="32" width="58" height="104" rx="12" fill="#dcfce7" stroke="#16a34a" strokeWidth="3"/>{names.map((n,i)=>(<g key={n}><circle cx={34+i*63} cy="78" r="17" fill={i===s-1?'#16a34a':'#a3b18a'}/><text x={34+i*63} y="83" textAnchor="middle" fontSize="12" fontWeight="900" fill="#fff">{i+1}</text><text x={34+i*63} y="118" textAnchor="middle" fontSize="9" fontWeight="900">{n}</text></g>))}<text x="160" y="160" textAnchor="middle" fontSize="11" fontWeight="800">قارن صفة المظلل ببقية العناصر</text></svg>); }
      case "bio_excretory_digestive": { const names=["المعدة", "الأمعاء الدقيقة", "الكبد", "الكلية", "المثانة"]; return (<svg viewBox="0 0 320 175" className={`${box} bg-lime-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">الجهاز الإخراجي والهضمي</text><rect x={5+(s-1)*63} y="32" width="58" height="104" rx="12" fill="#dcfce7" stroke="#16a34a" strokeWidth="3"/>{names.map((n,i)=>(<g key={n}><circle cx={34+i*63} cy="78" r="17" fill={i===s-1?'#16a34a':'#a3b18a'}/><text x={34+i*63} y="83" textAnchor="middle" fontSize="12" fontWeight="900" fill="#fff">{i+1}</text><text x={34+i*63} y="118" textAnchor="middle" fontSize="9" fontWeight="900">{n}</text></g>))}<text x="160" y="160" textAnchor="middle" fontSize="11" fontWeight="800">قارن صفة المظلل ببقية العناصر</text></svg>); }
      case "bio_immune": { const names=["الخلية البائية", "الخلية التائية", "الجسم المضاد", "خلية الذاكرة", "الخلية البلعمية"]; return (<svg viewBox="0 0 320 175" className={`${box} bg-lime-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">الجهاز المناعي واللقاحات</text><rect x={5+(s-1)*63} y="32" width="58" height="104" rx="12" fill="#dcfce7" stroke="#16a34a" strokeWidth="3"/>{names.map((n,i)=>(<g key={n}><circle cx={34+i*63} cy="78" r="17" fill={i===s-1?'#16a34a':'#a3b18a'}/><text x={34+i*63} y="83" textAnchor="middle" fontSize="12" fontWeight="900" fill="#fff">{i+1}</text><text x={34+i*63} y="118" textAnchor="middle" fontSize="9" fontWeight="900">{n}</text></g>))}<text x="160" y="160" textAnchor="middle" fontSize="11" fontWeight="800">قارن صفة المظلل ببقية العناصر</text></svg>); }
      case "quant_linear_equations": { const y=(2*s+4); const h=Math.max(8,Math.min(102,102*y/16)); return (<svg viewBox="0 0 320 175" className={`${box} bg-blue-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">المعادلات الخطية والتعويض</text><line x1="45" y1="140" x2="275" y2="140" stroke="#334155" strokeWidth="3"/><rect x="128" y={140-h} width="64" height={h} rx="8" fill="#2563eb"/><text x="160" y={128-h} textAnchor="middle" fontSize="12" fontWeight="900">{`قيمة الطرف ${ar((2*s+4))} وحدة`}</text><text x="160" y="162" textAnchor="middle" fontSize="11" fontWeight="800">{`القيمة المختارة ${ar(s)}`}</text></svg>); }
      case "quant_exponents_powers": { const y=(2**s); const h=Math.max(8,Math.min(102,102*y/32)); return (<svg viewBox="0 0 320 175" className={`${box} bg-blue-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">الأسس والقوى</text><line x1="45" y1="140" x2="275" y2="140" stroke="#334155" strokeWidth="3"/><rect x="128" y={140-h} width="64" height={h} rx="8" fill="#2563eb"/><text x="160" y={128-h} textAnchor="middle" fontSize="12" fontWeight="900">{`القيمة ${ar((2**s))} وحدة`}</text><text x="160" y="162" textAnchor="middle" fontSize="11" fontWeight="800">{`القيمة المختارة ${ar(s)}`}</text></svg>); }
      case "quant_roots": { const y=(1*s*s+0*s); const h=Math.max(8,Math.min(102,102*y/36)); return (<svg viewBox="0 0 320 175" className={`${box} bg-blue-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">العمليات على الجذور</text><line x1="45" y1="140" x2="275" y2="140" stroke="#334155" strokeWidth="3"/><rect x="128" y={140-h} width="64" height={h} rx="8" fill="#2563eb"/><text x="160" y={128-h} textAnchor="middle" fontSize="12" fontWeight="900">{`المساحة ${ar((1*s*s+0*s))} وحدة²`}</text><text x="160" y="162" textAnchor="middle" fontSize="11" fontWeight="800">{`القيمة المختارة ${ar(s)}`}</text></svg>); }
      case "quant_quadratic_identities": { const y=(1*s*s+6*s); const h=Math.max(8,Math.min(102,102*y/40)); return (<svg viewBox="0 0 320 175" className={`${box} bg-blue-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">المتطابقات التربيعية والفرق بين مربعين</text><line x1="45" y1="140" x2="275" y2="140" stroke="#334155" strokeWidth="3"/><rect x="128" y={140-h} width="64" height={h} rx="8" fill="#2563eb"/><text x="160" y={128-h} textAnchor="middle" fontSize="12" fontWeight="900">{`قيمة المتطابقة ناقص ٩ ${ar((1*s*s+6*s))} وحدة²`}</text><text x="160" y="162" textAnchor="middle" fontSize="11" fontWeight="800">{`القيمة المختارة ${ar(s)}`}</text></svg>); }
      case "quant_inequalities_abs": { const y=(1*s+0); const h=Math.max(8,Math.min(102,102*y/5)); return (<svg viewBox="0 0 320 175" className={`${box} bg-blue-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">المتباينات والقيمة المطلقة</text><line x1="45" y1="140" x2="275" y2="140" stroke="#334155" strokeWidth="3"/><rect x="128" y={140-h} width="64" height={h} rx="8" fill="#2563eb"/><text x="160" y={128-h} textAnchor="middle" fontSize="12" fontWeight="900">{`القيمة المطلقة ${ar((1*s+0))} وحدة`}</text><text x="160" y="162" textAnchor="middle" fontSize="11" fontWeight="800">{`القيمة المختارة ${ar(s)}`}</text></svg>); }
      case "quant_patterns_sequences": { const y=(4*s+-1); const h=Math.max(8,Math.min(102,102*y/23)); return (<svg viewBox="0 0 320 175" className={`${box} bg-blue-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">الأنماط والمتتابعات</text><line x1="45" y1="140" x2="275" y2="140" stroke="#334155" strokeWidth="3"/><rect x="128" y={140-h} width="64" height={h} rx="8" fill="#2563eb"/><text x="160" y={128-h} textAnchor="middle" fontSize="12" fontWeight="900">{`قيمة الحد ${ar((4*s+-1))} وحدة`}</text><text x="160" y="162" textAnchor="middle" fontSize="11" fontWeight="800">{`القيمة المختارة ${ar(s)}`}</text></svg>); }
      case "quant_system_equations": { const y=(-1*s+10); const h=Math.max(8,Math.min(102,102*y/8)); return (<svg viewBox="0 0 320 175" className={`${box} bg-blue-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">حل نظام معادلتين خطيتين</text><line x1="45" y1="140" x2="275" y2="140" stroke="#334155" strokeWidth="3"/><rect x="128" y={140-h} width="64" height={h} rx="8" fill="#2563eb"/><text x="160" y={128-h} textAnchor="middle" fontSize="12" fontWeight="900">{`قيمة ص ${ar((-1*s+10))} وحدة`}</text><text x="160" y="162" textAnchor="middle" fontSize="11" fontWeight="800">{`القيمة المختارة ${ar(s)}`}</text></svg>); }
      case "quant_compound_percent": { const y=(9*s+0); const h=Math.max(8,Math.min(102,102*y/90)); return (<svg viewBox="0 0 320 175" className={`${box} bg-blue-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">النسبة المئوية المركبة والخصومات المتتابعة</text><line x1="45" y1="140" x2="275" y2="140" stroke="#334155" strokeWidth="3"/><rect x="128" y={140-h} width="64" height={h} rx="8" fill="#2563eb"/><text x="160" y={128-h} textAnchor="middle" fontSize="12" fontWeight="900">{`السعر بعد الخصم ${ar((9*s+0))} ريال`}</text><text x="160" y="162" textAnchor="middle" fontSize="11" fontWeight="800">{`القيمة المختارة ${ar(s)}`}</text></svg>); }
      case "quant_relative_speed": { const y=(10*s+40); const h=Math.max(8,Math.min(102,102*y/100)); return (<svg viewBox="0 0 320 175" className={`${box} bg-blue-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">السرعة النسبية والتقابل</text><line x1="45" y1="140" x2="275" y2="140" stroke="#334155" strokeWidth="3"/><rect x="128" y={140-h} width="64" height={h} rx="8" fill="#2563eb"/><text x="160" y={128-h} textAnchor="middle" fontSize="12" fontWeight="900">{`سرعة الاقتراب ${ar((10*s+40))} كم/ساعة`}</text><text x="160" y="162" textAnchor="middle" fontSize="11" fontWeight="800">{`القيمة المختارة ${ar(s)}`}</text></svg>); }
      case "quant_weighted_mean": { const y=((10*s+40)/(s+10)); const h=Math.max(8,Math.min(102,102*y/8.5)); return (<svg viewBox="0 0 320 175" className={`${box} bg-blue-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">المتوسط المرجح والمجموعات</text><line x1="45" y1="140" x2="275" y2="140" stroke="#334155" strokeWidth="3"/><rect x="128" y={140-h} width="64" height={h} rx="8" fill="#2563eb"/><text x="160" y={128-h} textAnchor="middle" fontSize="12" fontWeight="900">{`المتوسط المرجح تقريبًا ${ar(((10*s+40)/(s+10)))} درجة`}</text><text x="160" y="162" textAnchor="middle" fontSize="11" fontWeight="800">{`القيمة المختارة ${ar(s)}`}</text></svg>); }
      case "quant_order_operations": { const y=(3*s+2); const h=Math.max(8,Math.min(102,102*y/20)); return (<svg viewBox="0 0 320 175" className={`${box} bg-blue-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">ترتيب العمليات الحسابية</text><line x1="45" y1="140" x2="275" y2="140" stroke="#334155" strokeWidth="3"/><rect x="128" y={140-h} width="64" height={h} rx="8" fill="#2563eb"/><text x="160" y={128-h} textAnchor="middle" fontSize="12" fontWeight="900">{`قيمة التعبير ${ar((3*s+2))} وحدة`}</text><text x="160" y="162" textAnchor="middle" fontSize="11" fontWeight="800">{`القيمة المختارة ${ar(s)}`}</text></svg>); }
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
