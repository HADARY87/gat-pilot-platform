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
const MATH_RUN = /(\[\[[^\]]*\]\s*,\s*\[[^\]]*\]\]|\[[A-Za-z][a-z]?[⁺⁻+-]?\](?:\[[A-Za-z][a-z]?[⁺⁻+-]?\])?(?:\s*=\s*-?[\d.]+(?:\s*[×x]\s*10(?:\^?-?\d+|[⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+))?)?|[A-Za-z]+\s*=\s*-?[\d.]+(?:\s*[×x]\s*10(?:\^?-?\d+|[⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+))|-?(?:[A-Z][a-z]?(?:[₀-₉ₐₑₕₖₗₘₙₚₛₜₓ₊₋]+|\d+|[⁰¹²³⁴⁵⁶⁷⁸⁹]*[⁺⁻])(?:[A-Z][a-z]?(?:[₀-₉ₐₑₕₖₗₘₙₚₛₜₓ₊₋]+|\d+)?|\([A-Z][A-Za-z0-9₀-₉]*\)\d*)*|(?:[A-Z][a-z]?(?:[₀-₉ₐₑₕₖₗₘₙₚₛₜₓ₊₋]+|\d+)?|\([A-Z][A-Za-z0-9₀-₉]*\)\d*){2,})(?:[⁺⁻]|\d*[+-])?|-?\d+(?:[A-Z][a-z]?(?:\d+|[₀-₉]+)?)+|-?[\d.]+(?:\s*[×x]\s*10(?:\^?-?\d+|[⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+))|-?\d*(?:[A-Z][a-z]?(?:\d+|[₀-₉]+)?){2,}(?:[⁺⁻]|\d*[+-])?|-?[A-Z][a-z]?(?:\d+|[₀-₉]+)(?:[⁺⁻]|\d*[+-])?|[a-z]{1,3}\d+(?:[⁺⁻])?|Ksp|\(\s*-?[\d٠-٩]+(?:\.\d+)?\s*,\s*-?[\d٠-٩]+(?:\.\d+)?\s*\)|\([^()\u0600-\u065F\u066A-\u06FF]*[A-Za-z0-9٠-٩][^()\u0600-\u065F\u066A-\u06FF]*\)(?:\s*(?:\/|÷|=|\+|−|-)\s*(?:\([^()\u0600-\u065F\u066A-\u06FF]*\)|-?[A-Za-z0-9٠-٩]+(?:\.\d+)?[²³₂]*))*|-?[\d٠-٩]+[A-Za-z][²³]?(?:\s*(?:=|\+|−|-|×|÷|\/)\s*-?[A-Za-z0-9]+[²³]*)*|[A-Za-z]+(?:\([^()\u0600-\u065F\u066A-\u06FF]*\))?[²³₂]*(?:\s*(?:=|\+|−|-|×|÷|\/)\s*-?[A-Za-z0-9]+(?:\([^()\u0600-\u065F\u066A-\u06FF]*\))?[²³₂]*)*|-?[\d٠-٩]+(?:\.\d+)?(?:\s*(?:\/|÷|×|=|\+|−|-)\s*-?[\d٠-٩]+(?:\.\d+)?[A-Za-z²³٪%]?)+(?:\s[A-Za-z]+)?|[⁰¹²³⁴⁵⁶⁷⁸⁹⁻]+[A-Za-z]?|-?[\d٠-٩]+(?:\.\d+)?(?:°C|\s?Ω|[٪%])?(?:\s[A-Za-z]+)?)/g;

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
  const [visited, setVisited] = useState<string[]>([]);
  const [extraVal, setExtraVal] = useState<number>(4);
  const explored = visited.length >= Math.min(3, Math.floor((lab.max-lab.min)/lab.step)+1);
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
  const ar = (n: number) => fmt(n).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]).replace('.', '٫').replace('-', '−');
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
      case 'quant_fractions': { const n=s===1?5:s>=7?2:s+2; return {prompt:`سؤال جديد: ما قيمة ${ar(n)} أثمان العدد ٢٤؟`,options:[ar(3*n),ar(n),ar(n===8?12:24)],correct:ar(3*n)}; }
      case 'quant_divisibility': { const n=s>=30?15:s+6; const sum=String(n).split('').reduce((a,c)=>a+Number(c),0); return {prompt:`سؤال جديد: ما مجموع خانات العدد ${ar(n)}؟`,options:[ar(sum),ar(sum+3),ar(n)],correct:ar(sum)}; }
      case 'quant_mean': { const v=s>=18?6:s===6?18:s+6; const m=(28+v)/5; return {prompt:`سؤال جديد: ما متوسط القيم ٤ و٦ و٨ و١٠ و${ar(v)}؟`,options:[ar(m),ar(28+v),ar(v)],correct:ar(m)}; }

      case 'phys_friction': { const f=s>=50?20:s+10; const fr=f>40?30:f; return {prompt:`سؤال جديد: وزن 100 نيوتن وأقصى احتكاك ساكن 40 نيوتن وقوة دفع ${f} نيوتن، فما قوة الاحتكاك؟`,options:[u(fr,'نيوتن'),u(100,'نيوتن'),u(fr===40?10:40,'نيوتن')],correct:u(fr,'نيوتن')}; }
      case 'phys_work': { const f=s>=50?30:s+20; return {prompt:`سؤال جديد: قوة ${f} نيوتن أزاحت جسمًا 5 أمتار باتجاهها، فما الشغل؟`,options:[u(5*f,'جول'),u(f+5,'جول'),u(f/5,'جول')],correct:u(5*f,'جول')}; }
      case 'phys_energy': { const h=s===5?2:s+2; return {prompt:`سؤال جديد: كتلة 2 كجم على ارتفاع ${h} متر والجاذبية 10 م/ث²، فما طاقة وضعها؟`,options:[u(20*h,'جول'),u(2*h,'جول'),u(10*h,'جول')],correct:u(20*h,'جول')}; }
      case 'math_logic': { const row=s===4?1:s+1; const vals=[['صادق','صادق','صادقة'],['صادق','كاذب','كاذبة'],['كاذب','صادق','صادقة'],['كاذب','كاذب','صادقة']][row-1]; return {prompt:`سؤال جديد: مقدم ${vals[0]} وتالٍ ${vals[1]}، فما قيمة صدق العبارة الشرطية؟`,options:['صادقة','كاذبة','لا تحدد'],correct:vals[2]}; }
      case 'math_exponents': { const n=s===5?2:s+2; return {prompt:`سؤال جديد: ما قيمة 2 مرفوعة إلى الأس ${n}؟`,options:[fmt(2**n),fmt(2*n===2**n?2**n+2:2*n),fmt(n*n===2**n?2**n+6:n*n)],correct:fmt(2**n)}; }
      case 'math_equations': { const a=s===5?2:s+2; const k=s===5?4:s+1; return {prompt:`سؤال جديد: إذا كان ${a}x + 4 = ${k*a+4}، فما قيمة x؟`,options:[fmt(k),fmt(k+2),fmt(a*k)],correct:fmt(k)}; }
      case 'chem_periodic': { const z=s>=14?s-3:s+5; const per=z<=2?'الدورة الأولى':z<=10?'الدورة الثانية':'الدورة الثالثة'; return {prompt:`سؤال جديد: عنصر عدده الذري ${z}، ففي أي دورة يقع؟`,options:['الدورة الأولى','الدورة الثانية','الدورة الثالثة'],correct:per}; }
      case 'chem_trends': { const z=s>=8?s-4:s+3; const radii:Record<number,number>={3:152,4:112,5:88,6:77,7:75,8:73,9:72,10:69}; return {prompt:`سؤال جديد: ما نصف قطر ذرة العدد الذري ${z} في الدورة الثانية تقريبًا بوحدة بيكومتر؟`,options:[fmt(radii[z]),fmt(radii[z]+40),fmt(Math.max(50,radii[z]-20))],correct:fmt(radii[z])}; }
      case 'chem_yield': { const a=s>=40?20:s===30?10:s+20; return {prompt:`سؤال جديد: مردود فعلي ${a} غرامًا ونظري 50 غرامًا، فما نسبة المردود؟`,options:[`${2*a}٪`,`${100-2*a}٪`,'50٪'],correct:`${2*a}٪`}; }
      case 'bio_cell': { const names=['النواة','الميتوكوندريا','الريبوسوم','جهاز جولجي','الفجوة']; const funcs=['التحكم والوراثة','إنتاج الطاقة','صنع البروتين','تغليف البروتينات وشحنها','تخزين الماء والمواد']; const i=(s%5); return {prompt:`سؤال جديد: ما وظيفة ${names[i]}؟`,options:[funcs[i],funcs[(i+1)%5],funcs[(i+2)%5]],correct:funcs[i]}; }
      case 'bio_ecology': { const e=s>=5000?2000:s+2000; return {prompt:`سؤال جديد: طاقة المنتجات ${e} وحدة، فكم يصل تقريبًا إلى آكلات اللحوم بعد مستويين؟`,options:[u(e/100,'وحدة'),u(e/10,'وحدة'),u(e,'وحدة')],correct:u(e/100,'وحدة')}; }
      case 'bio_biomes': { const r=s>=300?10:s===0?50:s+50; const b=r<25?'صحراء':r<75?'مراعٍ عشبية':'غابة'; return {prompt:`سؤال جديد: أمطار سنوية ${r} سنتيمترًا وحرارة معتدلة، فما المنطقة الحيوية المرجحة؟`,options:['صحراء','مراعٍ عشبية','غابة'],correct:b}; }
      case 'quant_rounding': { const n=s>=1290?1220:s+30; const r=n>=1250?1300:1200; return {prompt:`سؤال جديد: ما تقريب العدد ${ar(n)} إلى أقرب مئة؟`,options:[ar(r),ar(r===1300?1200:1300),ar(n)],correct:ar(r)}; }
      case 'quant_currency': { const d=s>=50?20:s+20; return {prompt:`سؤال جديد: كم ريالًا تساوي ${ar(d)} دولارًا إذا كان الدولار ٣٫٧٥ ريال؟`,options:[`${ar(3.75*d)} ريال`,`${ar(d+3.75)} ريال`,`${ar(d/3.75)} ريال`],correct:`${ar(3.75*d)} ريال`}; }
      case 'quant_work_age': { const w=s>=6?3:s+2; return {prompt:`سؤال جديد: عمل يحتاج ١٢ يوم عمل، فكم يومًا يحتاج مع ${ar(w)} عمال بالمعدل نفسه؟`,options:[`${ar(12/w)} أيام`,`${ar(12*w)} يوم`,`${ar(12-w)} أيام`],correct:`${ar(12/w)} أيام`}; }

      case 'phys_momentum': { const m=s===5?4:s+2; return {prompt:`سؤال جديد: عربة كتلتها ${m} كجم وسرعتها 4 م/ث، فما زخمها؟`,options:[u(4*m,'كجم·م/ث'),u(m+4,'كجم·م/ث'),u(m,'كجم·م/ث')],correct:u(4*m,'كجم·م/ث')}; }
      case 'phys_impulse': { const tt=s===5?4:s+2; return {prompt:`سؤال جديد: قوة 10 نيوتن أثرت ${tt} ثوانٍ، فما الدفع؟`,options:[u(10*tt,'نيوتن·ث'),u(10+tt,'نيوتن·ث'),u(tt,'نيوتن·ث')],correct:u(10*tt,'نيوتن·ث')}; }
      case 'phys_circular': { const v=s===5?15:s>=15?5:s+5; return {prompt:`سؤال جديد: جسم سرعته ${v} م/ث في مسار نصف قطره 5 أمتار، فما تسارعه المركزي؟`,options:[u(v*v/5,'م/ث²'),u(v/5,'م/ث²'),u(v*v,'م/ث²')],correct:u(v*v/5,'م/ث²')}; }
      case 'math_linear_programming': { const x=s>=5?2:s+4; const y=10-x; return {prompt:`سؤال جديد: على الحد x + y = 10 عند x = ${x}، فما قيمة الدالة 3x + 2y؟`,options:[fmt(3*x+2*y),fmt(x+y),fmt(2*x+3*y===3*x+2*y?3*x+2*y+4:2*x+3*y)],correct:fmt(3*x+2*y)}; }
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
      case 'math_polynomials': { const c=s>0?-3:3; return {prompt:`سؤال جديد: إذا كانت g(x) = ${c}x³ − 5x + 7، فإلى أين تتجه قيمها عندما x تقترب من +∞؟`,options:['+∞','−∞','0'],correct:c>0?'+∞':'−∞'}; }
      case 'math_exp_log': { const m=s===5?2:s+1; return {prompt:`سؤال جديد: ما قيمة 3 مرفوعة إلى الأس ${m}؟`,options:[fmt(3**m),fmt(2**m),fmt(3*m)],correct:fmt(3**m)}; }
      case 'math_matrices': { const m=s===5?2:s+1; return {prompt:`سؤال جديد: ما محدد المصفوفة [[${m}, 2], [1, 4]]؟`,options:[fmt(4*m-2),fmt(4*m+2),fmt(2*m)],correct:fmt(4*m-2)}; }
      case 'math_trig_identities': { const tr=[[3,4,5],[5,12,13],[8,15,17],[7,24,25],[20,21,29]]; const [a,b,c]=tr[(s/15)%5]; return {prompt:`سؤال جديد: زاوية حادة جيبها ${a}/${c}، فما جيب تمامها؟`,options:[fmt(b/c),fmt(a/b),fmt(c/a)],correct:fmt(b/c)}; }
      case 'math_sine_law': { const m=s>=10?4:s+2; return {prompt:`سؤال جديد: ضلع طوله ${m} يقابل زاوية 30° في مثلث، فما قطر دائرته المحيطة؟`,options:[fmt(2*m),fmt(m),fmt(m/2)],correct:fmt(2*m)}; }
      case 'math_circular_functions': { const m=(s+90)%360; return {prompt:`سؤال جديد: ما قيمة cos ${m}°؟`,options:['1','0','-1'],correct:fmt(Math.cos(m*Math.PI/180))}; }
      case 'math_trig_equations': { const a=s<180?90:270; const o=a===90?270:90; return {prompt:`سؤال جديد: أحد حلي cos x = 0 في الفترة [0°, 360°) هو ${a}°، فما الحل الآخر؟`,options:[`${o}°`,'0°','180°'],correct:`${o}°`}; }
      case 'math_conics': { const m=s===5?2:s+1; return {prompt:`سؤال جديد: أين تقع بؤرة القطع المكافئ x² = ${4*m}y؟`,options:[coord(0,m),coord(m,0),coord(0,4*m)],correct:coord(0,m)}; }
      case 'chem_vsepr': { const n=s>=4?2:s+1; const ans=n===2?'خطي 180°':n===3?'مثلث مستوٍ 120°':'رباعي الأوجه 109.5°'; return {prompt:`سؤال جديد: ذرة مركزية حولها ${n} مناطق كثافة إلكترونية كلها روابط وبلا أزواج وحيدة، فما الشكل والزاوية؟`,options:['خطي 180°','مثلث مستوٍ 120°','رباعي الأوجه 109.5°'],correct:ans}; }
      case 'chem_equilibrium': { const q=[['رفع حرارة تفاعل طارد للحرارة في اتزان','ينزاح نحو المتفاعلات'],['إضافة مزيد من الهيدروجين إلى اتزان الأمونيا','ينزاح نحو النواتج'],['سحب الأمونيا باستمرار من وعاء الاتزان','ينزاح نحو النواتج'],['خفض الضغط على اتزان N₂ + 3H₂ ⇌ 2NH₃','ينزاح نحو المتفاعلات'],['إضافة عامل حفاز إلى خليط في اتزان','لا ينزاح']][s-1]; return {prompt:`سؤال جديد: ${q[0]}، فماذا يحدث لموضع الاتزان؟`,options:['ينزاح نحو المتفاعلات','ينزاح نحو النواتج','لا ينزاح'],correct:q[1]}; }
      case 'chem_titration': { const v=s>=35?10:s+10; const d=Math.abs(2.5-0.1*v); return {prompt:`سؤال جديد: أضيف ${v} مل من NaOH بتركيز 0.1 مول/لتر إلى 25 مل HCl بتركيز 0.1 مول/لتر، فكم مليمول يفيض من أحدهما أو ينقص عن التكافؤ؟`,options:[u(d,'مليمول'),u(d+0.5,'مليمول'),u(d+2,'مليمول')],correct:u(d,'مليمول')}; }
      case 'chem_analysis': { const v=s>=30?10:s+5; const c=0.5*v/25; return {prompt:`سؤال جديد: عينة HCl حجمها 25 مل عادلها ${v} مل من NaOH بتركيز 0.5 مول/لتر، فما تركيز العينة؟`,options:[u(c,'مول/لتر'),u(c+0.2,'مول/لتر'),u(c/2,'مول/لتر')],correct:u(c,'مول/لتر')}; }
      case 'chem_thermochem': { const t=s>=500?200:s+100; const g=-100-0.2*t; return {prompt:`سؤال جديد: تغير الإنثالبي ‎-100 كيلوجول وتغير الإنتروبي ‎+0.2 كيلوجول/كلفن عند حرارة ${t} كلفن، فما تغير الطاقة الحرة؟`,options:[u(g,'كيلوجول'),u(-100+0.2*t,'كيلوجول'),u(-0.2*t,'كيلوجول')],correct:u(g,'كيلوجول')}; }
      case 'chem_heat_reactions': { const n=s>=5?2:s+1; return {prompt:`سؤال جديد: احترق ${n} مول من الميثان وكل مول يطلق 890 كيلوجول، فكم الحرارة المنطلقة؟`,options:[u(890*n,'كيلوجول'),u(890+n,'كيلوجول'),u(890/n,'كيلوجول')],correct:u(890*n,'كيلوجول')}; }
      case 'chem_redox': { const n=s>=5?2:s+1; return {prompt:`سؤال جديد: تفاعل ${n} مول من الزنك مع أيونات النحاس وكل ذرة زنك تفقد إلكترونين، فكم مول إلكترون انتقل؟`,options:[u(2*n,'مول إلكترون'),u(n,'مول إلكترون'),u(4*n,'مول إلكترون')],correct:u(2*n,'مول إلكترون')}; }
      case 'chem_galvanic': { const i=s>=5?2:s+1; return {prompt:`سؤال جديد: مر تيار الخلية الجلفانية قدره ${i} أمبير لمدة 100 ثانية، فكم الشحنة المارة؟`,options:[u(100*i,'كولوم'),u(100+i,'كولوم'),u(100/i,'كولوم')],correct:u(100*i,'كولوم')}; }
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
      case 'quant_insufficient': { const b=s+2; return {prompt:`سؤال جديد: مثلث قاعدته ${ar(b)} سم، فما مساحته؟`,options:['المعطيات غير كافية',`${ar(b*5/2)} سم²`,`${ar(b*5)} سم²`],correct:'المعطيات غير كافية'}; }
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
      case 'math_statistics': { const k=s===0?1:0; const sd=Math.sqrt(34/5)*k; return {prompt:`سؤال جديد: بيانات متوسطها 10 وانحرافات قيمها عنه هي ${k} مضروبة في (−4، −1، 0، 1، 4)، فما انحرافها المعياري تقريبًا؟`,options:[fmt(sd),fmt(sd+2.61),fmt(Math.abs(sd-2.61)===sd?sd+5.22:Math.abs(sd-2.61))],correct:fmt(sd)}; }
      case 'math_conditional_normal': { const n=s===1?2:1; return {prompt:`سؤال جديد: في توزيع طبيعي، ما النسبة التقريبية للقيم داخل ${n} ${n===1?'انحراف معياري واحد':'انحرافين معياريين'} حول المتوسط؟`,options:[n===1?'68٪':'95٪',n===1?'95٪':'68٪','50٪'],correct:n===1?'68٪':'95٪'}; }
      case 'math_induction_binomial': { const n=s>=6?4:Math.round(s)+1; const mid=[0,0,2,3,6,10,20][n]; return {prompt:`سؤال جديد: ما معامل الحد الأوسط في مفكوك (a + b) مرفوعة إلى الأس ${n}؟`,options:[fmt(mid),fmt(mid+n),fmt(n)],correct:fmt(mid)}; }
      case "math_extrema": { const n=s+1<=5?s+1:1; const y=(-1*n*n+6*n); return {prompt:`سؤال جديد: دالة قيمتها سالب مربع x زائد 6x، فما قيمتها عند x يساوي ${fmt(n)}؟`,options:[u(y,"وحدة"),u(y+5,"وحدة"),u(y+(-5)>0?y+(-5):y+10,"وحدة")],correct:u(y,"وحدة")}; }
      case "math_related_rates": { const n=s+1<=5?s+1:1; const y=(6*n+0); return {prompt:`سؤال جديد: دائرة نصف قطرها ${fmt(n)} يزيد بمعدل واحد وباي تقرب 3، فما معدل زيادة مساحتها؟`,options:[u(y,"وحدة²/زمن"),u(y+5,"وحدة²/زمن"),u(y+(-5)>0?y+(-5):y+10,"وحدة²/زمن")],correct:u(y,"وحدة²/زمن")}; }
      case "math_indefinite_integral": { const n=s+1<=4?s+1:0; const y=(1*n+4); return {prompt:`سؤال جديد: دالة أصلية قيمتها مربع x زائد ثابت التكامل، فما قيمتها عند x يساوي 2 إذا كان الثابت ${fmt(n)}؟`,options:[u(y,"وحدة"),u(y+5,"وحدة"),u(y+(-5)>0?y+(-5):y+10,"وحدة")],correct:u(y,"وحدة")}; }
      case 'math_definite_integral': { const n=s>=4?2:s+1; return {prompt:`سؤال جديد: تكامل 2x من 0 إلى ${n} يساوي ${n*n}، فما تكاملها من ${n} إلى 0؟`,options:[fmt(-n*n),fmt(n*n),'0'],correct:fmt(-n*n)}; }
      case "math_riemann": { const n=s+2<=8?s+2:2; const y=(8/n+8); return {prompt:`سؤال جديد: مجموع ريمان أيمن للدالة x على الفترة من صفر إلى 4 بعدد ${fmt(n)} مستطيلات، فما قيمته؟`,options:[u(y,"وحدة²"),u(y+5.0,"وحدة²"),u(y+(-5.0)>0?y+(-5.0):y+10,"وحدة²")],correct:u(y,"وحدة²")}; }
      case "math_differential_equations": { const n=s+1<=4?s+1:1; const y=(3*n+0); return {prompt:`سؤال جديد: كمية حالية 3 ومعدلها يساوي ثابتًا ${fmt(n)} مضروبًا فيها، فما معدلها الحالي؟`,options:[u(y,"وحدة/زمن"),u(y+5,"وحدة/زمن"),u(y+(-5)>0?y+(-5):y+10,"وحدة/زمن")],correct:u(y,"وحدة/زمن")}; }
      case 'math_vectors': { const t=s===3?-2:s+1; return {prompt:`سؤال جديد: إذا كان u = (4, 0) وكان v = (${t}, 3)، فما الضرب القياسي u·v؟`,options:[fmt(4*t),fmt(t+3),'12'],correct:fmt(4*t)}; }
      case "chem_hydrocarbons": { const n=s+1<=5?s+1:1; const y=(2*n+2); return {prompt:`سؤال جديد: ألكان فيه ${fmt(n)} ذرات كربون، فكم ذرة هيدروجين فيه؟`,options:[u(y,"ذرة"),u(y+5,"ذرة"),u(y+(-5)>0?y+(-5):y+10,"ذرة")],correct:u(y,"ذرة")}; }
      case "chem_organic_derivatives": { const n=s+1<=4?s+1:1; const y=(14*n+18); return {prompt:`سؤال جديد: كحول أحادي فيه ${fmt(n)} ذرات كربون وكتلته المولية 14 في العدد زائد 18، فما كتلته؟`,options:[u(y,"غ/مول"),u(y+5,"غ/مول"),u(y+(-5)>0?y+(-5):y+10,"غ/مول")],correct:u(y,"غ/مول")}; }
      case "chem_polymers": { const n=s+1<=6?s+1:2; const y=(28*n+0); return {prompt:`سؤال جديد: سلسلة من ${fmt(n)} وحدات إيثيلين كتلة كل منها 28، فما كتلتها؟`,options:[u(y,"غ/مول"),u(y+5,"غ/مول"),u(y+(-5)>0?y+(-5):y+10,"غ/مول")],correct:u(y,"غ/مول")}; }
      case "chem_biochem": { const n=s+1<=6?s+1:2; const y=(1*n+-1); return {prompt:`سؤال جديد: ببتيد فيه ${fmt(n)} أحماض أمينية، فكم رابطة ببتيدية بينها؟`,options:[u(y,"رابطة"),u(y+5,"رابطة"),u(y+(10)>0?y+(10):y+10,"رابطة")],correct:u(y,"رابطة")}; }
      case "chem_nuclear": { const n=s+1<=4?s+1:0; const y=(80/(2**n)); return {prompt:`سؤال جديد: عينة مشعة بدأت 80 غرامًا ومر عليها ${fmt(n)} أعمار نصف، فكم يتبقى؟`,options:[u(y,"غرام"),u(y+5.0,"غرام"),u(y+(-5.0)>0?y+(-5.0):y+10,"غرام")],correct:u(y,"غرام")}; }
      case "chem_industrial_env": { const n=s+1<=5?s+1:1; const y=(-10*n+100); return {prompt:`سؤال جديد: ملوث داخل 100 وحدة ومرشح كفاءته ${fmt(n)} عشرات بالمئة، فكم وحدة تخرج؟`,options:[u(y,"وحدة"),u(y+5,"وحدة"),u(y+(-5)>0?y+(-5):y+10,"وحدة")],correct:u(y,"وحدة")}; }
      case "chem_naming": { const n=s+1<=4?s+1:1; const y=(1*n+0); return {prompt:`سؤال جديد: كاتيون شحنته موجبة ${fmt(n)} مع أنيونات أحادية الشحنة، فكم أنيونًا يوازنه؟`,options:[u(y,"أنيون"),u(y+5,"أنيون"),u(y+(10)>0?y+(10):y+10,"أنيون")],correct:u(y,"أنيون")}; }
      case "chem_alkenes_alkynes": { const n=s+1<=5?s+1:2; const y=(2*n+-2); return {prompt:`سؤال جديد: ألكاين فيه ${fmt(n)} ذرات كربون، فكم ذرة هيدروجين فيه؟`,options:[u(y,"ذرة"),u(y+5,"ذرة"),u(y+(10)>0?y+(10):y+10,"ذرة")],correct:u(y,"ذرة")}; }
      case "chem_esters_amides": { const n=s+1<=6?s+1:2; const y=(14*n+32); return {prompt:`سؤال جديد: إستر بسيط كتلته المولية 14 في عدد كربوناته زائد 32 وعددها ${fmt(n)}، فما كتلته؟`,options:[u(y,"غ/مول"),u(y+5,"غ/مول"),u(y+(-5)>0?y+(-5):y+10,"غ/مول")],correct:u(y,"غ/مول")}; }
      case "chem_amino_acids": { const n=s+1<=6?s+1:2; const y=(82*n+18); return {prompt:`سؤال جديد: ببتيد كتلة كل حمض فيه 100 ويفقد 18 عند كل رابطة وعددها ${fmt(n)}، فما كتلته؟`,options:[u(y,"غ/مول"),u(y+5,"غ/مول"),u(y+(-5)>0?y+(-5):y+10,"غ/مول")],correct:u(y,"غ/مول")}; }
      case "chem_green": { const n=s+1<=9?s+1:2; const y=(10*n+0); return {prompt:`سؤال جديد: ناتج مرغوب كتلته ${fmt(n)} عشرات الغرامات من متفاعلات 100 غرام، فما اقتصاد الذرة؟`,options:[u(y,"٪"),u(y+5,"٪"),u(y+(-5)>0?y+(-5):y+10,"٪")],correct:u(y,"٪")}; }
      case "bio_worms_mollusks": { const names=["الدودة المفلطحة", "الدودة الأسطوانية", "دودة الأرض", "الحلزون", "الأخطبوط"]; const feats=["جسم مفلطح بلا تجويف", "جسم أسطواني مدبب الطرفين", "جسم مقسم إلى حلقات", "قدم عضلية وصدفة", "أذرع وقدم عضلية معدلة"]; const i=s%5; return {prompt:`سؤال جديد: ما الصفة المميزة عند ${names[i]}؟`,options:[feats[i],feats[(i+1)%5],feats[(i+2)%5]],correct:feats[i]}; }
      case "bio_arthropods": { const names=["النحلة", "العنكبوت", "الجمبري", "أم أربع وأربعين", "نجم البحر"]; const feats=["ست أرجل وثلاثة أجزاء", "ثماني أرجل وجزآن", "خمسة أزواج أرجل وقشرة", "زوج أرجل لكل حلقة جسمية", "تماثل شعاعي وأقدام أنبوبية"]; const i=s%5; return {prompt:`سؤال جديد: ما الصفة المميزة عند ${names[i]}؟`,options:[feats[i],feats[(i+1)%5],feats[(i+2)%5]],correct:feats[i]}; }
      case "bio_vertebrates": { const names=["السمكة", "الضفدع", "السحلية", "العصفور", "الأرنب"]; const feats=["خياشيم وزعانف", "جلد رطب وتحول", "حراشف جافة", "ريش وأجنحة", "شعر وغدد لبنية"]; const i=s%5; return {prompt:`سؤال جديد: ما الصفة المميزة عند ${names[i]}؟`,options:[feats[i],feats[(i+1)%5],feats[(i+2)%5]],correct:feats[i]}; }
      case "bio_fish_amphibians": { const names=["السمكة", "الشرغوف", "الضفدع البالغ", "السلمندر", "سمكة الرئة"]; const feats=["خياشيم وقشور بلا رئة", "يرقة بخياشيم وذيل بلا أرجل", "بالغ بلا ذيل: رئتان وجلد رطب", "بالغ بذيل وأربع أرجل وجلد رطب", "سمكة برئة وخياشيم معًا"]; const i=s%5; return {prompt:`سؤال جديد: ما الصفة المميزة عند ${names[i]}؟`,options:[feats[i],feats[(i+1)%5],feats[(i+2)%5]],correct:feats[i]}; }
      case "bio_reptiles_birds": { const names=["السحلية", "الثعبان", "السلحفاة", "العصفور", "البطريق"]; const feats=["حراشف وأربع أرجل", "حراشف بلا أرجل", "درع عظمي", "ريش وطيران", "ريش وسباحة"]; const i=s%5; return {prompt:`سؤال جديد: ما الصفة المميزة عند ${names[i]}؟`,options:[feats[i],feats[(i+1)%5],feats[(i+2)%5]],correct:feats[i]}; }
      case "bio_mammals": { const names=["الأرنب", "الخفاش", "الحوت", "خلد الماء", "الكنغر"]; const feats=["أذنان طويلتان ورضاعة", "أجنحة جلدية ورضاعة", "زعانف ورضاعة", "يضع البيض ويرضع", "جراب لحمل الصغير"]; const i=s%5; return {prompt:`سؤال جديد: ما الصفة المميزة عند ${names[i]}؟`,options:[feats[i],feats[(i+1)%5],feats[(i+2)%5]],correct:feats[i]}; }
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
      case "phys_rotation_torque": { const n=s+0.5<=3?s+0.5:1; const y=(4*n); const d=2; return {prompt:`سؤال جديد: قوة ثابتة 4 نيوتن تؤثر عموديًا على ذراع طولها ${fmt(n)} متر، فما العزم؟`,options:[u(y,"نيوتن·متر"),u(y+d,"نيوتن·متر"),u(y-d>0?y-d:y+2*d,"نيوتن·متر")],correct:u(y,"نيوتن·متر")}; }
      case "phys_oscillations": { const n=s+1<=5?s+1:1; const y=(10*n); const d=y>=20?5:y>=5?2:1; return {prompt:`سؤال جديد: نابض ثابته 10 نيوتن لكل سنتيمتر استطال ${fmt(n)} سنتيمترات، فما قوة إرجاعه؟`,options:[u(y,"نيوتن"),u(y+d,"نيوتن"),u(y-d>0?y-d:y+2*d,"نيوتن")],correct:u(y,"نيوتن")}; }
      case "phys_archimedes": { const n=s+1<=5?s+1:1; const y=(10*n); const d=y>=20?5:y>=5?2:1; return {prompt:`سؤال جديد: جسم أزاح ${fmt(n)} لترات ماء عذب، فما قوة الطفو عليه تقريبًا؟`,options:[u(y,"نيوتن"),u(y+d,"نيوتن"),u(y-d>0?y-d:y+2*d,"نيوتن")],correct:u(y,"نيوتن")}; }
      case "phys_nuclear_energy": { const n=s+1<=5?s+1:1; const y=(9.31*n); const d=y>=20?5:y>=5?2:1; return {prompt:`سؤال جديد: نقص كتلة مقداره ${fmt(n)} من وحدات 0.01 وحدة كتل ذرية، وكل وحدة كاملة تعادل 931 ميغا إلكترون فولت، فما طاقة الربط؟`,options:[u(y,"ميغا إلكترون فولت"),u(y+d,"ميغا إلكترون فولت"),u(y-d>0?y-d:y+2*d,"ميغا إلكترون فولت")],correct:u(y,"ميغا إلكترون فولت")}; }
      case "phys_em_waves": { const n=s+1<=5?s+1:1; const y=(12/n); const d=y>=20?5:y>=5?2:1; return {prompt:`سؤال جديد: موجة حاصل ضرب ترددها في طولها الموجي 12 وترددها ${fmt(n)}، فما طولها الموجي؟`,options:[u(y,"وحدة طول"),u(y+d,"وحدة طول"),u(y-d>0?y-d:y+2*d,"وحدة طول")],correct:u(y,"وحدة طول")}; }
      case "phys_snell": { const n=s+1<=15?s+1:11; const y=(3000/n); const d=y>=20?5:y>=5?2:1; return {prompt:`سؤال جديد: وسط معامل انكساره مضروبًا في عشرة يساوي ${fmt(n)}، فما سرعة الضوء فيه بوحدة مليون متر/ثانية؟`,options:[u(y,"مليون متر/ثانية"),u(y+d,"مليون متر/ثانية"),u(y-d>0?y-d:y+2*d,"مليون متر/ثانية")],correct:u(y,"مليون متر/ثانية")}; }
      case "phys_parallel_circuits": { const n=s+1<=5?s+1:1; const y=(2*n); const d=y>=20?5:y>=5?2:1; return {prompt:`سؤال جديد: عدد المقاومات المتماثلة على التوازي ${fmt(n)} وكل منها 6 أوم والجهد 12 فولت، فما التيار الكلي؟`,options:[u(y,"أمبير"),u(y+d,"أمبير"),u(y-d>0?y-d:y+2*d,"أمبير")],correct:u(y,"أمبير")}; }
      case "phys_gravity_kepler": { const n=s+1<=5?s+1:1; const y=(36/(n*n)); const d=y>=20?5:y>=5?2:1; return {prompt:`سؤال جديد: مسافة بين كتلتين تساوي ${fmt(n)} وحدات والقوة 36 مقسومة على مربع المسافة، فما القوة؟`,options:[u(y,"وحدة قوة"),u(y+d,"وحدة قوة"),u(y-d>0?y-d:y+2*d,"وحدة قوة")],correct:u(y,"وحدة قوة")}; }
      case "math_complex": { const n=s+1<=5?s+1:1; const y=(Math.sqrt(9+n*n)); const d=y>=20?5:y>=5?2:1; return {prompt:`سؤال جديد: عدد مركب جزؤه الحقيقي 3 والتخيلي ${fmt(n)}، فما مقياسه؟`,options:[u(y,"وحدة"),u(y+d,"وحدة"),u(y-d>0?y-d:y+2*d,"وحدة")],correct:u(y,"وحدة")}; }
      case 'math_rational_functions': { const n=s>=5?2:s+1; return {prompt:`سؤال جديد: في الدالة y = 6/x، ما قيمة y عندما x تساوي ${fmt(n)}؟`,options:[fmt(6/n),fmt(6*n),fmt(n)],correct:fmt(6/n)}; }
      case 'math_inverse_composite': { const n=s>=4?2:s+1; return {prompt:`سؤال جديد: إذا كانت f(x) = 2x + 1، فما قيمة الدالة العكسية عند ${2*n+1}؟`,options:[fmt(n),fmt(2*n+1),fmt(n+2)],correct:fmt(n)}; }
      case "math_continuity": { const n=s+2<=5?s+2:1; const y=(n+2); const d=y>=20?5:y>=5?2:1; return {prompt:`سؤال جديد: دالة قيمتها x + 2 عدا عند فجوتها، فما قيمتها عندما x تساوي ${fmt(n)}؟`,options:[u(y,"وحدة"),u(y+d,"وحدة"),u(y-d>0?y-d:y+2*d,"وحدة")],correct:u(y,"وحدة")}; }
      case 'math_space_vectors': { const t=s>=2?1:s+0.5; return {prompt:`سؤال جديد: إذا كان u = (2, 0, 0) وكان v = (0, ${fmt(t)}, 0)، فما مقدار ضربهما الاتجاهي؟`,options:[fmt(2*t),fmt(t),'0'],correct:fmt(2*t)}; }
      case "math_triangle_congruence": { const n=s+1<=6?s+1:2; const y=(3*n); const d=y>=20?5:y>=5?2:1; return {prompt:`سؤال جديد: مثلث متساوي الأضلاع طول ضلعه ${fmt(n)} سنتيمترات، فما محيطه؟`,options:[u(y,"سنتيمتر"),u(y+d,"سنتيمتر"),u(y-d>0?y-d:y+2*d,"سنتيمتر")],correct:u(y,"سنتيمتر")}; }
      case "math_determinants_cramer": { const n=s+1<=6?s+1:2; const y=(2*n-1); const d=y>=20?5:y>=5?2:1; return {prompt:`سؤال جديد: مصفوفة صفاها (${fmt(n)}، 1) و(1، 2)، فما محددها؟`,options:[u(y,"وحدة"),u(y+d,"وحدة"),u(y-d>0?y-d:y+2*d,"وحدة")],correct:u(y,"وحدة")}; }
      case "math_double_half_angle": { const n=s+15<=75?s+15:15; const y=(2*n); const d=y>=20?5:y>=5?2:1; return {prompt:`سؤال جديد: زاوية مقدارها ${fmt(n)} درجة، فما ضعفها؟`,options:[u(y,"درجة"),u(y+d,"درجة"),u(y-d>0?y-d:y+2*d,"درجة")],correct:u(y,"درجة")}; }
      case "chem_reaction_types": { const n=s+1<=5?s+1:1; const y=(2*n); const d=y>=20?5:y>=5?2:1; return {prompt:`سؤال جديد: معامل الأكسجين في تفاعل تكوين الماء يساوي ${fmt(n)}، فكم جزيء ماء يتكون؟`,options:[u(y,"جزيء ماء"),u(y+d,"جزيء ماء"),u(y-d>0?y-d:y+2*d,"جزيء ماء")],correct:u(y,"جزيء ماء")}; }
      case "chem_empirical_formula": { const n=s+1<=5?s+1:1; const y=(30*n); const d=y>=20?5:y>=5?2:1; return {prompt:`سؤال جديد: صيغة أولية كتلتها 30 تكررت ${fmt(n)} مرات، فما الكتلة الجزيئية؟`,options:[u(y,"غرام/مول"),u(y+d,"غرام/مول"),u(y-d>0?y-d:y+2*d,"غرام/مول")],correct:u(y,"غرام/مول")}; }
      case "chem_electron_config": { const n=s+1<=4?s+1:1; const y=(2*n*n); const d=y>=20?5:y>=5?2:1; return {prompt:`سؤال جديد: ما السعة القصوى لمستوى الطاقة الرئيس رقم ${fmt(n)}؟`,options:[u(y,"إلكترون"),u(y+d,"إلكترون"),u(y-d>0?y-d:y+2*d,"إلكترون")],correct:u(y,"إلكترون")}; }
      case "chem_lewis_hybrid": { const n=s+1<=5?s+1:2; const y=(n); const d=y>=20?5:y>=5?2:1; return {prompt:`سؤال جديد: ذرة مركزية حولها ${fmt(n)} مجالات إلكترونية، فكم مجالًا يؤثر في شكل الجزيء؟`,options:[u(y,"مجال"),u(y+d,"مجال"),u(y-d>0?y-d:y+2*d,"مجال")],correct:u(y,"مجال")}; }
      case "chem_intermolecular": { const n=s+1<=5?s+1:1; const y=(10*n); const d=y>=20?5:y>=5?2:1; return {prompt:`سؤال جديد: سلسلة هيدروكربونية فيها ${fmt(n)} ذرات كربون وقوة تشتتها النسبية عشرة أمثال العدد، فما قوتها؟`,options:[u(y,"وحدة نسبية"),u(y+d,"وحدة نسبية"),u(y-d>0?y-d:y+2*d,"وحدة نسبية")],correct:u(y,"وحدة نسبية")}; }
      case "chem_ksp": { const n=s+1<=5?s+1:1; const y=(n*n); const d=y>=20?5:y>=5?2:1; return {prompt:`سؤال جديد: تركيز كل أيون يساوي ${fmt(n)} من وحدات 0.00001 مول/لتر، فما حاصل ضرب التركيزين بالمقياس النسبي؟`,options:[u(y,"وحدة نسبية"),u(y+d,"وحدة نسبية"),u(y-d>0?y-d:y+2*d,"وحدة نسبية")],correct:u(y,"وحدة نسبية")}; }
      case "chem_acid_base_theories": { const n=s+1<=6?s+1:2; const y=(14-n); const d=y>=20?5:y>=5?2:1; return {prompt:`سؤال جديد: محلول رقمه الهيدروكسيلي pOH يساوي ${fmt(n)}، فما رقمه الهيدروجيني pH؟`,options:[u(y,"درجة"),u(y+d,"درجة"),u(y-d>0?y-d:y+2*d,"درجة")],correct:u(y,"درجة")}; }
      case "chem_isomers_aromatics": { const n=s+1<=5?s+1:1; const y=(6-n); const d=y>=20?5:y>=5?2:1; return {prompt:`سؤال جديد: حلقة بنزين عليها ${fmt(n)} مستبدلات، فكم ذرة هيدروجين تبقى على الحلقة؟`,options:[u(y,"ذرة هيدروجين"),u(y+d,"ذرة هيدروجين"),u(y-d>0?y-d:y+2*d,"ذرة هيدروجين")],correct:u(y,"ذرة هيدروجين")}; }
      case "bio_mitosis": { const n=s+1<=5?s+1:1; const y=(2**n); const d=y>=20?5:y>=5?2:1; return {prompt:`سؤال جديد: خلية واحدة انقسمت متساويًا ${fmt(n)} مرات متتالية، فكم خلية تنتج؟`,options:[u(y,"خلية"),u(y+d,"خلية"),u(y-d>0?y-d:y+2*d,"خلية")],correct:u(y,"خلية")}; }
      case "bio_meiosis": { const n=s+1<=5?s+1:1; const y=(4*n); const d=y>=20?5:y>=5?2:1; return {prompt:`سؤال جديد: عدد الخلايا الأصلية الداخلة في الانقسام المنصف ${fmt(n)}، فكم جاميتًا ينتج؟`,options:[u(y,"جاميت"),u(y+d,"جاميت"),u(y-d>0?y-d:y+2*d,"جاميت")],correct:u(y,"جاميت")}; }
      case "bio_complex_inheritance": { const n=s+4<=16?s+4:4; const y=(n/4); const d=y>=20?5:y>=5?2:1; return {prompt:`سؤال جديد: أبوان هجينان فصيلتاهما A وB وعدد أبنائهما ${fmt(n)}، فكم ابنًا بفصيلة AB نتوقع حسابيًا؟`,options:[u(y,"ابن"),u(y+d,"ابن"),u(y-d>0?y-d:y+2*d,"ابن")],correct:u(y,"ابن")}; }
      case "bio_protein_synthesis": { const n=s+1<=6?s+1:2; const y=(n-1); const d=y>=20?5:y>=5?2:1; return {prompt:`سؤال جديد: رنا رسول فيه ${fmt(n)} كودونات آخرها كودون توقف، فكم حمضًا أمينيًا في سلسلته؟`,options:[u(y,"حمض أميني"),u(y+d,"حمض أميني"),u(y-d>0?y-d:y+2*d,"حمض أميني")],correct:u(y,"حمض أميني")}; }
      case "bio_human_reproduction": { const n=s+1<=14?s+1:7; const y=(14-n); const d=y>=20?5:y>=5?2:1; return {prompt:`سؤال جديد: اليوم الحالي من الدورة ${fmt(n)} والإباضة المتوقعة في اليوم الرابع عشر، فكم يومًا يبقى لها؟`,options:[u(y,"يوم"),u(y+d,"يوم"),u(y-d>0?y-d:y+2*d,"يوم")],correct:u(y,"يوم")}; }
      case "bio_flower_reproduction": { const n=s+1<=6?s+1:2; const y=(n); const d=y>=20?5:y>=5?2:1; return {prompt:`سؤال جديد: عدد البويضات المخصبة داخل المبيض ${fmt(n)}، فكم بذرة تتكون؟`,options:[u(y,"بذرة"),u(y+d,"بذرة"),u(y-d>0?y-d:y+2*d,"بذرة")],correct:u(y,"بذرة")}; }
      case "bio_senses": { const n=s+1<=5?s+1:1; const y=(100/(n*n)); const d=y>=20?5:y>=5?2:1; return {prompt:`سؤال جديد: المسافة عن مصدر صوت ${fmt(n)} أمتار وشدته النسبية 100 مقسومة على مربع المسافة، فما شدته؟`,options:[u(y,"وحدة نسبية"),u(y+d,"وحدة نسبية"),u(y-d>0?y-d:y+2*d,"وحدة نسبية")],correct:u(y,"وحدة نسبية")}; }
      case "quant_integers": { const n=s+1<=6?s+1:2; const y=(n*(n+1)/2); const d=y>=20?5:y>=5?2:1; return {prompt:`سؤال جديد: ما مجموع الأعداد الصحيحة من ١ إلى ${ar(n)}؟`,options:[`${ar(y)} وحدة`,`${ar(y+d)} وحدة`,`${ar(y-d>0?y-d:y+2*d)} وحدة`],correct:`${ar(y)} وحدة`}; }
      case "quant_quadratic_equations": { const n=s+1<=6?s+1:2; const y=(n+2); const d=y>=20?5:y>=5?2:1; return {prompt:`سؤال جديد: معادلة تربيعية جذرها الأول ${ar(n)} والثاني ٢، فما مجموع جذريها؟`,options:[`${ar(y)} وحدة`,`${ar(y+d)} وحدة`,`${ar(y-d>0?y-d:y+2*d)} وحدة`],correct:`${ar(y)} وحدة`}; }
      case "quant_mixtures": { const n=s+1<=6?s+1:2; const y=(100*n); const d=y>=20?5:y>=5?2:1; return {prompt:`سؤال جديد: محلول تركيزه ١٠٪ وكتلته ${ar(n)} كيلوغرامات، فكم غرامًا من المذاب فيه؟`,options:[`${ar(y)} غرام`,`${ar(y+d)} غرام`,`${ar(y-d>0?y-d:y+2*d)} غرام`],correct:`${ar(y)} غرام`}; }
      case "quant_interest": { const n=s+1<=5?s+1:1; const y=(100*n); const d=y>=20?5:y>=5?2:1; return {prompt:`سؤال جديد: مبلغ ١٠٠٠ ريال بفائدة بسيطة ١٠٪ سنويًا لمدة ${ar(n)} سنوات، فكم فائدته؟`,options:[`${ar(y)} ريال`,`${ar(y+d)} ريال`,`${ar(y-d>0?y-d:y+2*d)} ريال`],correct:`${ar(y)} ريال`}; }
      case "quant_venn": { const n=s+1<=6?s+1:2; const y=(35-n); const d=y>=20?5:y>=5?2:1; return {prompt:`سؤال جديد: مجموعتان فيهما ٢٠ و١٥ عنصرًا وتقاطعهما ${ar(n)} عناصر، فكم عنصرًا في اتحادهما؟`,options:[`${ar(y)} عنصر`,`${ar(y+d)} عنصر`,`${ar(y-d>0?y-d:y+2*d)} عنصر`],correct:`${ar(y)} عنصر`}; }
      case "quant_trains": { const n=s+1<=7?s+1:3; const y=(360/n); const d=y>=20?5:y>=5?2:1; return {prompt:`سؤال جديد: قطار سرعته ${ar(n)} عشرات الكيلومترات في الساعة ومسافة عبوره الكلية ١٠٠٠ متر، فكم ثانية يستغرق؟`,options:[`${ar(y)} ثانية`,`${ar(y+d)} ثانية`,`${ar(y-d>0?y-d:y+2*d)} ثانية`],correct:`${ar(y)} ثانية`}; }
      case "quant_algebraic_simplify": { const n=s+1<=6?s+1:2; const y=(2*n+6); const d=y>=20?5:y>=5?2:1; return {prompt:`سؤال جديد: إذا كانت س تساوي ${ar(n)} فما قيمة العبارة ٣ في (س زائد ٢) ناقص س؟`,options:[`${ar(y)} وحدة`,`${ar(y+d)} وحدة`,`${ar(y-d>0?y-d:y+2*d)} وحدة`],correct:`${ar(y)} وحدة`}; }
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
      case 'bio_osmosis': return sliderVal===3?'عند التساوي لا حركة صافية، فلا أسهم.':'أسهم الماء تبين اتجاه حركته الصافية عبر الغشاء.';
      case 'bio_respiration': return 'كل جزيء جلوكوز يعطي نحو ثلاثين جزيء طاقة تقريبًا.';
      case 'bio_population': return 'قارن شريط الولادات بشريط الوفيات، والفرق هو صافي النمو.';
      case 'quant_fractions': return 'الأجزاء الثمانية متساوية، وكل جزء ثمن الكل: ٠٫١٢٥ عشريًا، وقيمته من ٢٤ ثلاثة.';
      case 'quant_divisibility': return 'اجمع الخانات وانظر: هل المجموع من مضاعفات الثلاثة؟';
      case 'quant_mean': return 'خط المتوسط يوازن الأعمدة: ما فوقه يقابل ما تحته.';

      case 'phys_friction': return 'الوزن لأسفل والعمودية لأعلى متساويان، وسهم الاحتكاك يقابل الدفع ويطول معه حتى حده الأقصى، وبعده يبدأ الانزلاق.';
      case 'phys_work': return 'الإزاحة باتجاه القوة، وكلما طال سهم القوة زاد الشغل بالنسبة نفسها.';
      case 'phys_energy': return 'كلما بدأت الكرة أعلى كانت طاقة وضعها أكبر وسرعتها عند الأسفل أكبر.';
      case 'math_logic': return 'حالة واحدة فقط كاذبة في الجدول كله: مقدم صادق وتالٍ كاذب.';
      case 'math_exponents': return 'كل أس جديد يضاعف العمود، لا يضيف مقدارًا ثابتًا.';
      case 'math_equations': return 'جرّب قيم x على الميزان: لا يتوازن الطرفان إلا عند القيمة التي تحقق المعادلة.';
      case 'chem_periodic': return 'العناصر مرتبة بعددها الذري، وكل صف جديد دورة جديدة.';
      case 'chem_trends': return 'الأحجام مرسومة بمقياس واحد تقريبي، وتصغر كلما تقدمنا يمينًا في الدورة.';
      case 'chem_yield': return 'خط المردود النظري هو الحد الأعلى، وامتلاء الكأس يبين نسبة ما تحقق منه.';
      case 'bio_cell': return 'العضية المظللة وحدها تتغير، وبقية الخلية ثابتة للمقارنة.';
      case 'bio_ecology': return 'الأشرطة بمقياس واحد: كل مستوى عشر سابقه تقريبًا.';
      case 'bio_biomes': return 'الحرارة ثابتة معتدلة، والمطر وحده يغير الغطاء النباتي.';
      case 'quant_rounding': return 'نقطة المنتصف ١٢٥٠ هي الحكم: قبلها للمئة الأدنى وبعدها للأعلى.';
      case 'quant_currency': return 'شريط الريالات أطول عددًا لأن الريال أصغر قيمة من الدولار.';
      case 'quant_work_age': return 'كمية العمل ثابتة، فكلما زاد العمال قلت الأيام بالنسبة العكسية.';
      case 'phys_momentum': return 'قبل التصادم عربة متحركة وأخرى ساكنة، وبعد الالتصاق تتحركان معًا بسرعة أقل ومجموع الزخم نفسه.';
      case 'phys_impulse': return 'أثناء التصادم تؤثر قوة ثابتة، وكل ثانية إضافية من زمن التأثير تضيف دفعًا وتغيرًا في السرعة.';
      case 'phys_circular': return 'جاذبية الأرض تشد القمر نحو المركز فتوفر التسارع المركزي، بينما سرعته مماسية للمدار.';
      case 'math_linear_programming': return 'بمقياس متساوٍ للمحورين تتحرك النقطة على حد منطقة الحل، والقيمة القصوى عند رأس من رؤوسها.';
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

      case 'phys_fluids': return 'أسهم الضغط تصل النقطة من كل الاتجاهات وتطول بتناسب مع العمق، وشكل الخزان لا يغير الضغط عند العمق نفسه.';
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
      case 'math_probability': return 'كل خط مصافحة واحدة؛ كل شخص يصافح الباقين، والقسمة على اثنين تمنع عدّ المصافحة مرتين.';
      case 'math_polynomials': return 'درجة كثيرة الحدود أكبر أس فيها، وإشارة المعامل القائد للدرجة الفردية تحدد اتجاه الطرفين المتعاكسين.';
      case 'math_exp_log': return 'كل أس جديد يضاعف العمود، وهذا هو النمو الأسي بعينه.';
      case 'math_matrices': return 'ظلّل القطرين: اضرب الرئيس واطرح منه حاصل ضرب الثانوي.';
      case 'math_trig_identities': return 'الإسقاطان هما ضلعا مثلث قائم وتره نصف قطر دائرة الوحدة.';
      case 'math_sine_law': return 'زاوية A مرسومة 30°، والضلع المقابل لها يساوي نصف قطر الدائرة المحيطة، فيكون القطر b ضعف طوله.';
      case 'math_circular_functions': return 'قارن ارتفاع النقطة على المنحنى بقيمتها: قمة عند 90° وقاع عند 270°.';
      case 'math_trig_equations': return 'جيب التمام هو الإحداثي السيني للنقطة على دائرة الوحدة، ويصفر عند أعلى الدائرة وأسفلها فقط.';
      case 'math_conics': return 'كل نقطة على القطع المكافئ بعدها عن البؤرة يساوي بعدها عن الدليل.';
      case 'chem_vsepr': return 'المناطق تتنافر فتتباعد إلى أبعد مواضع، وكلها روابط هنا بلا أزواج وحيدة.';
      case 'chem_equilibrium': return 'رسم تقريبي: ضغط أعلى يدفع الاتزان نحو جانب مولات الغاز الأقل، أي الأمونيا.';
      case 'chem_titration': return 'القفزة الحادة في المنحنى قرب 25 مل هي منطقة التكافؤ، لا صعود تدريجي منتظم.';
      case 'chem_analysis': return 'حجم السحاحة المستهلك هو مفتاح الحساب، وحجم العينة ثابت في القارورة.';
      case 'chem_thermochem': return 'كلما ارتفعت الحرارة كبر أثر الإنتروبي الموجبة وازدادت سالبية الطاقة الحرة.';
      case 'chem_heat_reactions': return 'حرارة الاحتراق تتناسب مع عدد المولات، والمسعر يستقبل الحرارة المنطلقة.';
      case 'chem_redox': return 'الزنك يفقد إلكترونات فيتأكسد، وأيونات النحاس تكسبها فتختزل وتترسب نحاسًا.';
      case 'chem_galvanic': return 'في الخلية الجلفانية المصعد سالب وهو موضع الأكسدة، والمهبط موجب وهو موضع الاختزال.';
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
      case "phys_photoelectric": return "الشدة ثابتة فعدد الإلكترونات ثابت، وما فوق العتبة من طاقة الفوتون يتحول إلى طاقة حركة.";
      case "phys_spectra": return "الطول الموجي الأطول يعني فوتونًا أقل طاقة.";
      case "phys_semiconductors": return "الحرارة تحرر حاملات شحنة أكثر في شبه الموصل.";
      case "math_polar": return "عند زاوية 60 يكون الإحداثي السيني نصف نصف القطر.";
      case 'math_statistics': return 'المتوسط ثابت هنا، وكلما ابتعدت القيم عنه كبر الانحراف المعياري، فإذا تساوت كلها صار صفرًا.';
      case 'math_conditional_normal': return 'في الطبيعي نحو 68٪ داخل انحراف معياري ونحو 95٪ داخل انحرافين، والاحتمال الشرطي يقسم التقاطع على احتمال الشرط.';
      case 'math_induction_binomial': return 'كل صف في مثلث باسكال يعطي معاملات مفكوك ذات الحدين لذلك الأس، والمعامل الأوسط مظلل بالأحمر.';
      case "math_extrema": return "القمة عند منتصف الجذرين، وقبلها صعود وبعدها هبوط.";
      case "math_related_rates": return "معدل المساحة يتناسب مع نصف القطر عند ثبات معدل نموه.";
      case "math_indefinite_integral": return "تغير الثابت يزيح المنحنى عموديًا دون تغيير ميله.";
      case 'math_definite_integral': return 'المساحة المظللة واحدة، لكن عكس حدي التكامل يعكس إشارة القيمة.';
      case "math_riemann": return "بزيادة المستطيلات يقترب المجموع من المساحة الحقيقية 8.";
      case "math_differential_equations": return "المعدل يكبر لأن الكمية نفسها تكبر.";
      case 'math_vectors': return 'الضرب القياسي مجموع ضرب المركبات المتناظرة، ويصفر تمامًا عندما يتعامد المتجهان.';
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
      case "phys_rotation_torque": return "القوة ثابتة، وكلما طالت الذراع ازداد العزم حول المفصلة";
      case "phys_oscillations": return "النابض يتمدد أكثر فتزيد قوة إرجاعه، وخيط البندول يطول فيزيد زمنه الدوري";
      case "phys_archimedes": return "الجزء المغمور يكبر فتزيد قوة الطفو لأعلى، وعند إزاحة 3 لترات تساوي وزن الجسم 30 نيوتن";
      case "phys_nuclear_energy": return "نواتان خفيفتان تندمجان في نواة أثقل، ونقص الكتلة يظهر طاقة منطلقة وأشعة غاما";
      case "phys_em_waves": return "التردد يزيد فتقصر الموجة وتبقى السرعة ثابتة";
      case "phys_snell": return "معامل الانكسار يزيد فتقل سرعة الضوء في الوسط";
      case "phys_parallel_circuits": return "فروع أكثر فتيار كلي أكبر ومقاومة مكافئة أقل";
      case "phys_gravity_kepler": return "المسافة تزيد فتضعف قوة الجذب بسرعة";
      case "math_complex": return "النقطة ترتفع في المستوى المركب ويطول سهمها";
      case 'math_rational_functions': return 'للدالة فرعان على جانبي خط التقارب الرأسي x = 0، وتقترب من خط التقارب الأفقي y = 0 عند الطرفين.';
      case 'math_inverse_composite': return 'بمقياس متساوٍ للمحورين تكون الدالة العكسية انعكاس الدالة حول الخط y = x، فيتبادل المدخل والمخرج.';
      case "math_continuity": return "النقطة تتحرك على المنحنى نحو الفجوة";
      case 'math_space_vectors': return 'الضرب الاتجاهي متجه عمودي على المتجهين معًا، ومقداره هنا ضعف طول v لأن طول u يساوي 2 وهما متعامدان.';
      case 'math_triangle_congruence': return 'الأضلاع المتناظرة متساوية، وارتفاع المثلث متساوي الأضلاع يساوي (√3/2) في طول ضلعه.';
      case 'math_determinants_cramer': return 'صفا المصفوفة هما متجها متوازي الأضلاع نفسهما، والمحدد هو مساحته الموقعة.';
      case "math_double_half_angle": return "الزاوية تكبر وضعفها يزيد بمثليها";
      case "chem_reaction_types": return "جزيئات أكثر تتفاعل وماء أكثر يتكون بالنسبة نفسها";
      case "chem_empirical_formula": return "وحدات أكثر تتكرر فتكبر الكتلة الجزيئية";
      case "chem_electron_config": return "المستوى يكبر وسعته القصوى تزيد مع مربع رقمه";
      case "chem_lewis_hybrid": return "مجالات أكثر حول المركز فتتغير الهندسة";
      case "chem_intermolecular": return "السلسلة تطول فقوى التشتت بين جزيئاتها تقوى";
      case "chem_ksp": return "قارن Q بثابت Ksp: إن زاد عنه ترسب الفائض حتى يعود الاتزان";
      case "chem_acid_base_theories": return "pOH يكبر فيقل pH ويزداد المحلول حموضة";
      case "chem_isomers_aromatics": return "مستبدلات أكثر على الحلقة وهيدروجينات أقل تبقى";
      case "bio_mitosis": return "الخلايا تتضاعف مع كل انقسام جديد";
      case "bio_meiosis": return "خلايا أصلية أكثر فجاميتات أكثر بأربعة أمثالها";
      case "bio_complex_inheritance": return "أبناء أكثر فعدد متوقع أكبر لفصيلة AB بربع العدد";
      case "bio_protein_synthesis": return "كودونات أكثر فأحماض أمينية أكثر في السلسلة";
      case "bio_human_reproduction": return "اليوم يقترب من الإباضة فالأيام الباقية تقل";
      case "bio_flower_reproduction": return "بويضات مخصبة أكثر فبذور أكثر في الثمرة";
      case "bio_senses": return "المسافة تزيد فشدة الصوت تضعف مع مربعها";
      case "quant_integers": return "أعداد أكثر تُجمع فالمجموع يكبر بسرعة";
      case "quant_quadratic_equations": return "الجذر الأول يكبر فمجموع الجذرين يزيد";
      case "quant_mixtures": return "محلول أكثر بالتركيز نفسه فمذاب أكثر بالنسبة نفسها";
      case "quant_interest": return "سنوات أكثر ففائدة بسيطة أكثر بمقدار ثابت كل سنة";
      case "quant_venn": return "التقاطع يكبر فالاتحاد يقل لأن المشترك حُسب مرتين";
      case "quant_trains": return "السرعة تزيد فزمن عبور النفق يقل";
      case "quant_algebraic_simplify": return "س تكبر فقيمة العبارة تزيد بضعفها";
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
      case 'phys_projectile': return `المدى الحالي ${fmt(40.8*Math.sin(2*s*Math.PI/180))} م — الهدف على بعد 40 م`;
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
      case 'quant_fractions': return `الكسر ${ar(s)} من ٨ يساوي ${(s/8).toFixed(3).replace(/[0-9]/g,(d)=>'٠١٢٣٤٥٦٧٨٩'[Number(d)]).replace('.', '٫')} عشريًا، وقيمة الأجزاء المظللة = ${ar(s)} × ٣ = ${ar(3*s)} من ٢٤`;
      case 'quant_divisibility': return `مجموع خانات ${ar(s)} يساوي ${ar(String(s).split('').reduce((a,c)=>a+Number(c),0))}، وهو من مضاعفات ٣`;
      case 'quant_mean': return `المتوسط = (٤ + ٦ + ٨ + ١٠ + ${ar(s)}) ÷ ٥ = ${ar((28+s)/5)}`;

      case 'phys_friction': return `قوة الدفع ${s} نيوتن، والاحتكاك ${s>40?30:s} نيوتن، والصندوق ${s>40?'ينزلق باحتكاك حركي 30 نيوتن':'ساكن'}`;
      case 'phys_work': return `الشغل = ${s} × 5 = ${5*s} جول`;
      case 'phys_energy': return `طاقة الوضع = 2 × 10 × ${s} = ${20*s} جول، والسرعة عند الأرض ${fmt(Math.sqrt(20*s))} م/ث بلا احتكاك`;
      case 'math_logic': return (()=>{const v=[['صادق','صادق','صادقة'],['صادق','كاذب','كاذبة'],['كاذب','صادق','صادقة'],['كاذب','كاذب','صادقة']][s-1];return `المقدم ${v[0]} والتالي ${v[1]}، فالعبارة الشرطية ${v[2]}`;})();
      case 'math_exponents': return `القوة 2 مرفوعة إلى ${s} تساوي ${2**s}`;
      case 'math_equations': return `عند x = ${fmt(s)} يكون الطرف الأيسر 3x + 4 = ${fmt(3*s+4)} مقابل 19${s===5?' — توازن الميزان، فالحل x = 5':''}`;
      case 'chem_periodic': return `العدد الذري ${s}، والعنصر في ${s<=2?'الدورة الأولى':s<=10?'الدورة الثانية':'الدورة الثالثة'}`;
      case 'chem_trends': return (()=>{const radii:Record<number,number>={3:152,4:112,5:88,6:77,7:75,8:73,9:72,10:69};return `العدد الذري ${s}، ونصف قطر الذرة نحو ${radii[s]} بيكومتر`;})();
      case 'chem_yield': return `نسبة المردود = ${s} ÷ 50 × 100 = ${2*s}٪`;
      case 'bio_cell': return (()=>{const n=['النواة','الميتوكوندريا','الريبوسوم','جهاز جولجي','الفجوة'][s-1];const f=['التحكم والوراثة','إنتاج الطاقة','صنع البروتين','تغليف البروتينات وشحنها','تخزين الماء والمواد'][s-1];return `العضية المظللة: ${n}، ووظيفتها ${f}`;})();
      case 'bio_ecology': return `المنتجات ${s} وحدة، وآكلات العشب ${s/10}، وآكلات اللحوم ${s/100} وحدة تقريبًا`;
      case 'bio_biomes': return `الأمطار ${s} سنتيمترًا سنويًا، والمنطقة المرجحة ${s<25?'صحراء':s<75?'مراعٍ جافة':'غابة'}`;
      case 'quant_rounding': return `العدد ${ar(s)} يقرب إلى ${ar(s>=1250?1300:1200)} لأقرب مئة`;
      case 'quant_currency': return `${ar(s)} دولارًا تساوي ${ar(3.75*s)} ريال`;
      case 'quant_work_age': return `${ar(s)} عمال ينجزون العمل في ${ar(12/s)} أيام`;

      case 'phys_momentum': return `زخم الأولى = ${s} × 4 = ${4*s} كجم·م/ث، وبعد الالتصاق السرعة ${fmt(4*s/(s+2))} م/ث والمجموع ثابت`;
      case 'phys_impulse': return `الدفع = 10 × ${s} = ${10*s} نيوتن·ث، وتغير السرعة ${2*s} م/ث لكتلة 5 كجم`;
      case 'phys_circular': return `التسارع المركزي = ${s}² ÷ 5 = ${fmt(s*s/5)} م/ث² نحو المركز`;
      case 'math_linear_programming': return `عند x = ${fmt(s)} يكون y = ${fmt(10-s)} على الحد، وقيمة الدالة 3x + 2y تساوي ${fmt(20+s)}، وأكبر قيمة عند الرأس (10, 0) وتساوي 30`;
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
      case 'phys_bernoulli': return `فرق الضغط = ½ × الكثافة 1000 × (${s}² − 2²) ÷ 1000 = ${fmt(0.5*(s*s-4))} كيلوباسكال، وضغط الضيق أقل`;
      case 'phys_thermo': return `التغير في الطاقة الداخلية = 500 − ${s} = ${500-s} جول`;
      case 'phys_gas_expansion': return `الحجم = 3 × ${s} ÷ 300 = ${fmt(s/100)} لتر عند ضغط ثابت`;
      case 'phys_waves': return `الطول الموجي = 20 ÷ ${s} = ${fmt(20/s)} متر عند تردد ${s} هرتز وسرعة 20 م/ث`;
      case 'phys_sound': return `التردد المسموع = 640 × 320 ÷ (320 − ${s}) = ${fmt(640*320/(320-s))} هرتز تقريبًا`;
      case 'phys_mirrors': return `زاوية السقوط ${s} درجة من العمود المقام، وزاوية الانعكاس ${s} درجة أيضًا`;
      case 'phys_lenses': return `عدسة محدبة بعدها البؤري ${s} سنتيمترًا، وقدرتها ${fmt(100/s)} ديوبتر`;
      case 'phys_optics': return `بعد الصورة = ${fmt(10*s/(s-10))} سنتيمترًا، ومقدار التكبير ${fmt(10/(s-10))} والصورة مقلوبة`;
      case 'phys_interference': return `فرق المسار ${fmt(s)} طول موجي: تداخل ${Number.isInteger(s)?'بناء وسعة محصلة مضاعفة':'هدام وسعة محصلة صفر'}`;
      case 'phys_coulomb': return `قوة التنافر = 9 ÷ ${s}² = ${fmt(9/(s*s))} مللي نيوتن على مسافة ${s} متر`;
      case 'math_solids': return `حرف المكعب ${s} سم: الحجم ${s**3} سم³، والمساحة السطحية ${6*s*s} سم²`;
      case 'math_transformations': return `إزاحة ${s} وحدات يمينًا: الرأس (1, 2) ينتقل إلى (${1+s}, 2) دون تغير في الشكل`;
      case 'math_probability': return `${s} أشخاص: عدد المصافحات = ${s} × ${s-1} ÷ 2 = ${s*(s-1)/2}`;
      case 'math_polynomials': return s===0?'عند a = 0 تختفي x³ فلا تكون الدالة تكعيبية':`الدالة ${fmt(s)}x³ درجتها 3، وطرفاها متعاكسان: الأيمن نحو ${s>0?'+∞':'−∞'}`;
      case 'math_exp_log': return `القوة 2 مرفوعة إلى ${s} تساوي ${2**s}، أي log₂ ${2**s} = ${s}`;
      case 'math_matrices': return `المحدد = ${s} × 3 − 1 × 2 = ${3*s-2}`;
      case 'math_trig_identities': return `عند ${s}°: الجيب ${fmt(Math.sin(s*Math.PI/180))} وجيب التمام ${fmt(Math.cos(s*Math.PI/180))} ومجموع مربعيهما 1`;
      case 'math_sine_law': return `الضلع ${s} مقابل 30°: قطر الدائرة المحيطة ${2*s} ونصف قطرها ${s}`;
      case 'math_circular_functions': return `عند ${s}°: sin تساوي ${fmt(Math.sin(s*Math.PI/180))} وcos تساوي ${fmt(Math.cos(s*Math.PI/180))}`;
      case 'math_trig_equations': return `cos ${fmt(s)}° = ${fmt(Math.cos(s*Math.PI/180))}${Math.abs(Math.cos(s*Math.PI/180))<0.01?' — هذه زاوية حل للمعادلة cos x = 0':' — الحلان في [0°, 360°) هما 90° و270°'}`;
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
      case 'math_statistics': return `المتوسط 10، والانحراف المعياري ${fmt(Math.sqrt(34/5)*s)} وحدة${s===0?' لأن كل القيم متساوية':''}`;
      case 'math_conditional_normal': return `داخل ${fmt(s)} ${s===1?'انحراف معياري':'انحرافين معياريين'} نحو ${s===1?68:95}٪، والاحتمال الشرطي في المثال 0.2 ÷ 0.5 = 0.4`;
      case 'math_induction_binomial': { const rows=[[1],[1,1],[1,2,1],[1,3,3,1],[1,4,6,4,1],[1,5,10,10,5,1],[1,6,15,20,15,6,1]]; const n=Math.round(s); return `معاملات الأس ${n} هي ${rows[n].join('، ')}، ومعامل الحد الأوسط ${rows[n][Math.floor(n/2)]}`; }
      case "math_extrema": return `قيمة الدالة = ${fmt((-1*s*s+6*s))} وحدة`;
      case "math_related_rates": return `معدل المساحة = 2πr وباستعمال π ≈ 3 يساوي ${fmt((6*s+0))} وحدة²/زمن`;
      case "math_indefinite_integral": return `قيمة الدالة الأصلية عند 2 = ${fmt((1*s+4))} وحدة`;
      case 'math_definite_integral': return `من 0 إلى ${fmt(s)} القيمة +${fmt(s*s)} وحدة²، ومن ${fmt(s)} إلى 0 القيمة −${fmt(s*s)} وحدة²`;
      case "math_riemann": return `مجموع ريمان الأيمن = ${fmt((8/s+8))} وحدة²`;
      case "math_differential_equations": return `المعدل الحالي = ${fmt((3*s+0))} وحدة/زمن`;
      case 'math_vectors': return `u·v = 4 × ${fmt(s)} + 0 × 3 = ${fmt(4*s)}${s===0?' — صفر يعني التعامد':''}`;
      case "chem_hydrocarbons": return `عدد الهيدروجين = ${fmt((2*s+2))} ذرة`;
      case "chem_organic_derivatives": return `الكتلة المولية = ${fmt((14*s+18))} غ/مول`;
      case "chem_polymers": return `كتلة السلسلة = ${fmt((28*s+0))} غ/مول`;
      case "chem_biochem": return `عدد الروابط الببتيدية = ${fmt((1*s+-1))} رابطة`;
      case "chem_nuclear": return `الكتلة المتبقية = ${fmt((80/(2**s)))} غرام`;
      case "chem_industrial_env": return `الملوث الخارج = ${fmt((-10*s+100))} وحدة`;
      case "chem_naming": return `عدد الأنيونات = ${fmt((1*s+0))} أنيون`;
      case "chem_alkenes_alkynes": return `عدد الهيدروجين = ${fmt((2*s+-2))} ذرة`;
      case "chem_esters_amides": return `الكتلة المولية التقريبية = ${fmt((14*s+32))} غ/مول`;
      case "chem_amino_acids": return `الكتلة التقريبية = ${fmt((82*s+18))} غ/مول`;
      case "chem_green": return `اقتصاد الذرة = ${fmt((10*s+0))} ٪`;
      case "bio_worms_mollusks": return `المظلل: ${["الدودة المفلطحة", "الدودة الأسطوانية", "دودة الأرض", "الحلزون", "الأخطبوط"][s-1]} — ${["جسم مفلطح بلا تجويف", "جسم أسطواني مدبب الطرفين", "جسم مقسم إلى حلقات", "قدم عضلية وصدفة", "أذرع وقدم عضلية معدلة"][s-1]}`;
      case "bio_arthropods": return `المظلل: ${["النحلة", "العنكبوت", "الجمبري", "أم أربع وأربعين", "نجم البحر"][s-1]} — ${["ست أرجل وثلاثة أجزاء", "ثماني أرجل وجزآن", "خمسة أزواج أرجل وقشرة", "زوج أرجل لكل حلقة جسمية", "تماثل شعاعي وأقدام أنبوبية"][s-1]}`;
      case "bio_vertebrates": return `المظلل: ${["السمكة", "الضفدع", "السحلية", "العصفور", "الأرنب"][s-1]} — ${["خياشيم وزعانف", "جلد رطب وتحول", "حراشف جافة", "ريش وأجنحة", "شعر وغدد لبنية"][s-1]}`;
      case "bio_fish_amphibians": return `المظلل: ${["السمكة", "الشرغوف", "الضفدع البالغ", "السلمندر", "سمكة الرئة"][s-1]} — ${["خياشيم وقشور بلا رئة", "يرقة بخياشيم وذيل بلا أرجل", "بالغ بلا ذيل: رئتان وجلد رطب", "بالغ بذيل وأربع أرجل وجلد رطب", "سمكة برئة وخياشيم معًا"][s-1]}`;
      case "bio_reptiles_birds": return `المظلل: ${["السحلية", "الثعبان", "السلحفاة", "العصفور", "البطريق"][s-1]} — ${["حراشف وأربع أرجل", "حراشف بلا أرجل", "درع عظمي", "ريش وطيران", "ريش وسباحة"][s-1]}`;
      case "bio_mammals": return `المظلل: ${["الأرنب", "الخفاش", "الحوت", "خلد الماء", "الكنغر"][s-1]} — ${["أذنان طويلتان ورضاعة", "أجنحة جلدية ورضاعة", "زعانف ورضاعة", "يضع البيض ويرضع", "جراب لحمل الصغير"][s-1]}`;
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
      case "phys_rotation_torque": { const y=(4*s); return `العزم = 4 × ${fmt(s)} = ${fmt(y)} نيوتن·متر`; }
      case "phys_oscillations": { const y=(10*s); return `قوة النابض = ${fmt(y)} نيوتن، والزمن الدوري النسبي للبندول ${fmt(Math.sqrt(s))}`; }
      case "phys_archimedes": { const y=(10*s); return `قوة الطفو = ${fmt(y)} نيوتن`; }
      case "phys_nuclear_energy": { const y=(9.31*s); return `طاقة الربط = ${fmt(y)} ميغا إلكترون فولت`; }
      case "phys_em_waves": { const y=(12/s); return `الطول الموجي = ${fmt(y)} وحدة طول`; }
      case "phys_snell": { const y=(3000/s); return `سرعة الضوء في الوسط = ${fmt(y)} مليون متر/ثانية`; }
      case "phys_parallel_circuits": { const y=(2*s); return `التيار الكلي = ${fmt(y)} أمبير`; }
      case "phys_gravity_kepler": { const y=(36/(s*s)); return `قوة الجذب = ${fmt(y)} وحدة قوة`; }
      case "math_complex": { const y=(Math.sqrt(9+s*s)); return `مقياس العدد المركب = ${fmt(y)} وحدة`; }
      case 'math_rational_functions': return `عند x = ${fmt(s)} تكون y = 6 ÷ ${fmt(s)} = ${fmt(6/s)} وحدة، والدالة غير معرفة عند x = 0`;
      case 'math_inverse_composite': return `النقطة (${fmt(s)}, ${fmt(2*s+1)}) على f تقابلها (${fmt(2*s+1)}, ${fmt(s)}) على العكسية`;
      case "math_continuity": return s===2 ? 'عند x = 2 الدالة غير معرّفة (فجوة)، لكن النهاية تساوي 4' : `قيمة الدالة = ${fmt(s+2)} وحدة`;
      case 'math_space_vectors': return `u×v = (0, 0, ${fmt(2*s)})، ومقداره ${fmt(2*s)} وحدة، وهو عمودي على u وv`;
      case 'math_triangle_congruence': return `ضلع كل مثلث ${fmt(s)} سنتيمتر، وارتفاعه نحو ${fmt(0.866*s)} سنتيمتر، ومحيطه ${fmt(3*s)} سنتيمتر`;
      case 'math_determinants_cramer': return `الصفان (${fmt(s)}, 1) و(1, 2) هما المتجهان، والمحدد ${fmt(s)} × 2 − 1 × 1 = ${fmt(2*s-1)}`;
      case "math_double_half_angle": { const y=(2*s); return `ضعف الزاوية = ${fmt(y)} درجة`; }
      case "chem_reaction_types": { const y=(2*s); return `جزيئات الماء = ${fmt(y)} جزيء ماء`; }
      case "chem_empirical_formula": { const y=(30*s); return `الكتلة الجزيئية = ${fmt(y)} غرام/مول`; }
      case "chem_electron_config": { const y=(2*s*s); return `السعة القصوى للمستوى = ${fmt(y)} إلكترون`; }
      case "chem_lewis_hybrid": { const y=(s); return `عدد المجالات = ${fmt(y)} مجال`; }
      case "chem_intermolecular": { const y=(10*s); return `قوة التشتت النسبية = ${fmt(y)} وحدة نسبية`; }
      case "chem_ksp": { const y=(s*s); return `Q = ${fmt(y)}×10⁻¹⁰ و Ksp = 1×10⁻¹⁰`; }
      case "chem_acid_base_theories": { const y=(14-s); return `الرقم الهيدروجيني = ${fmt(y)} درجة`; }
      case "chem_isomers_aromatics": { const y=(6-s); return `هيدروجينات الحلقة الباقية = ${fmt(y)} ذرة هيدروجين`; }
      case "bio_mitosis": { const y=(2**s); return `عدد الخلايا = ${fmt(y)} خلية`; }
      case "bio_meiosis": { const y=(4*s); return `عدد الجاميتات = ${fmt(y)} جاميت`; }
      case "bio_complex_inheritance": { const y=(s/4); return `الأبناء المتوقعون بفصيلة AB = ${fmt(y)} ابن`; }
      case "bio_protein_synthesis": { const y=(s-1); return `الأحماض الأمينية في السلسلة = ${fmt(y)} حمض أميني`; }
      case "bio_human_reproduction": { const y=(14-s); return `الأيام الباقية للإباضة المتوقعة = ${fmt(y)} يوم`; }
      case "bio_flower_reproduction": { const y=(s); return `عدد البذور المتكونة = ${fmt(y)} بذرة`; }
      case "bio_senses": { const y=(100/(s*s)); return `شدة الصوت النسبية = ${fmt(y)} وحدة نسبية`; }
      case "quant_integers": { const y=(s*(s+1)/2); return `مجموع الأعداد = ${ar(y)} وحدة`; }
      case "quant_quadratic_equations": { const y=(s+2); return `مجموع الجذرين = ${ar(y)} وحدة`; }
      case "quant_mixtures": { const y=(100*s); return `كتلة المذاب = ${ar(y)} غرام`; }
      case "quant_interest": { const y=(100*s); return `الفائدة البسيطة = ${ar(y)} ريال`; }
      case "quant_venn": { const y=(35-s); return `عدد عناصر الاتحاد = ${ar(y)} عنصر`; }
      case "quant_trains": { const y=(360/s); return `زمن العبور = ${ar(y)} ثانية`; }
      case "quant_algebraic_simplify": { const y=(2*s+6); return `قيمة العبارة = ${ar(y)} وحدة`; }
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
        const apexPx = apexM * scale; const hit = Math.abs(range - 40) < 1.2;
        return (<svg viewBox="0 0 320 170" className={`${box} bg-sky-50`}>
          <line x1="20" y1="145" x2="305" y2="145" stroke="#334155" strokeWidth="2" />
          <circle cx={30 + 40 * scale} cy="137" r="10" fill="none" stroke="#dc2626" strokeWidth="3" /><circle cx={30 + 40 * scale} cy="137" r="3" fill="#dc2626" />
          <text x={30 + 40 * scale} y="120" textAnchor="middle" fontSize="10" fontWeight="700" fill="#991b1b">الهدف 40 م</text>
          <path d={`M 30 145 Q ${(30 + rx) / 2} ${145 - 2 * apexPx} ${rx} 145`} fill="none" stroke="#059669" strokeWidth="3" strokeDasharray="6 4" />
          <circle cx="30" cy="145" r="6" fill="#334155" /><circle cx={rx} cy="145" r="6" fill="#d97706" />
          <text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="800" fill="#0f172a">{`الزاوية ${s}°، السرعة 20 م/ث، المدى ${fmt(range)} م`}</text>
          {hit ? <text x="160" y="40" textAnchor="middle" fontSize="13" fontWeight="900" fill="#047857">إصابة الهدف!</text> : null}
        </svg>);
      }
      case 'phys_circuits': {
        const cur = 12 / s; const glow = Math.min(1, 0.15 + cur * 0.13);
        return (<svg viewBox="0 0 320 175" className={`${box} bg-amber-50/40`}>
          <path d="M80 72 L80 38 L161 38 M189 38 L270 38 L270 126 L80 126 L80 86" fill="none" stroke="#334155" strokeWidth="3" />
          <line x1="62" y1="72" x2="98" y2="72" stroke="#0f172a" strokeWidth="5" />
          <line x1="70" y1="86" x2="90" y2="86" stroke="#0f172a" strokeWidth="2.5" />
          <text x="108" y="76" textAnchor="middle" fontSize="13" fontWeight="900" fill="#dc2626" style={L}>+</text>
          <text x="108" y="92" textAnchor="middle" fontSize="13" fontWeight="900" fill="#2563eb" style={L}>−</text>
          <text x="40" y="66" textAnchor="middle" fontSize="11" fontWeight="800" fill="#0f172a" style={L}>12 V</text>
          <circle cx="175" cy="38" r={10 + glow * 13} fill={`rgba(250,204,21,${glow})`} />
          <circle cx="175" cy="38" r="14" fill="#fef9c3" stroke="#b45309" strokeWidth="2" />
          <path d="M167 30 L183 46 M183 30 L167 46" stroke="#92400e" strokeWidth="2" />
          <text x="175" y="72" textAnchor="middle" fontSize="11" fontWeight="900" fill="#78350f">مصباح</text>
          <text x="185" y="96" textAnchor="middle" fontSize="11" fontWeight="700" fill="#334155">المقاومة الكلية تشمل المصباح</text>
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
      case 'math_reflection': { const px=160+s*16; const pyTop=80-extraVal*16; const pyBot=80+extraVal*16; const anchor=px>196?'end':'start'; const lx=px>196?px-11:px+11; const topY=extraVal===0?pyTop-12:pyTop<44?pyTop+22:pyTop-10; const botY=extraVal===0?pyBot+22:pyBot>128?pyBot-12:pyBot+18; return (<svg viewBox="0 0 320 170" className={`${box} bg-white`} style={{direction:'ltr'}}>
        {[-4,-3,-2,-1,0,1,2,3,4].map((k)=>(<g key={k}><line x1={160+k*16} y1="12" x2={160+k*16} y2="148" stroke="#e2e8f0"/><line x1="88" y1={80-k*16} x2="232" y2={80-k*16} stroke="#e2e8f0"/><text x={160+k*16} y="163" textAnchor="middle" fontSize="9" fill="#64748b" style={L}>{k}</text><text x="82" y={84-k*16} textAnchor="end" fontSize="9" fill="#64748b" style={L}>{k}</text></g>))}
        <line x1="20" y1="80" x2="305" y2="80" stroke="#0f172a" strokeWidth="2.5"/><line x1="160" y1="8" x2="160" y2="152" stroke="#64748b" strokeWidth="2"/>
        <line x1={px} y1={pyTop} x2={px} y2={pyBot} stroke="#059669" strokeWidth="2" strokeDasharray="5 4"/>
        <circle cx={px} cy={pyTop} r="7" fill="#2563eb"/><circle cx={px} cy={pyBot} r="7" fill="#d97706"/>
        <text x={lx} y={topY} textAnchor={anchor} fontSize="11" fontWeight="800" fill="#1d4ed8" stroke="#ffffff" strokeWidth="3.5" paintOrder="stroke" style={L}>{coord(s,extraVal)}</text>
        <text x={lx} y={botY} textAnchor={anchor} fontSize="11" fontWeight="800" fill="#92400e" stroke="#ffffff" strokeWidth="3.5" paintOrder="stroke" style={L}>{coord(s,-extraVal)}</text>
        <text x="296" y="72" fontSize="11" fontWeight="800" fill="#0f172a" style={L}>x</text><text x="168" y="20" fontSize="11" fontWeight="800" fill="#0f172a" style={L}>y</text>
      </svg>); }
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
            <input type="range" data-testid="ph-temp-slider" disabled={stage !== 'scene'} dir="ltr" min={0} max={100} step={5} value={tempC} onChange={(e)=>{const val=Number(e.target.value);setTempC(val);setVisited((prev)=>(prev.includes(`t:${val}`)?prev:[...prev,`t:${val}`]));}} className="h-6 w-full cursor-pointer accent-emerald-600" />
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

      case 'phys_motion_graph': { const x=50+s*44; const y=140-16*s; return (<svg viewBox="0 0 320 175" className={`${box} bg-sky-50`}>
        {[0,1,2,3,4,5].map((k)=>(<g key={k}><line x1={50+k*44} y1="25" x2={50+k*44} y2="140" stroke="#e2e8f0" strokeWidth="1"/><line x1="50" y1={140-16*k} x2="290" y2={140-16*k} stroke="#e2e8f0" strokeWidth="1"/></g>))}
        <line x1="50" y1="140" x2="290" y2="140" stroke="#334155" strokeWidth="2"/><line x1="50" y1="140" x2="50" y2="25" stroke="#334155" strokeWidth="2"/>
        {[0,1,2,3,4,5].map((k)=>(<g key={k}><text x={50+k*44} y="160" textAnchor="middle" fontSize="9" style={L}>{k}</text><text x="42" y={144-k*16} textAnchor="end" fontSize="9" style={L}>{k*4}</text></g>))}
        <line x1="50" y1="140" x2="270" y2="60" stroke="#2563eb" strokeWidth="3"/>
        <line x1={x} y1={y} x2={x} y2="140" stroke="#dc2626" strokeWidth="2" strokeDasharray="4 3"/><line x1="50" y1={y} x2={x} y2={y} stroke="#dc2626" strokeWidth="2" strokeDasharray="4 3"/>
        <circle cx={x} cy={y} r="7" fill="#dc2626" stroke="#fff" strokeWidth="2"/>
        <text x="282" y="128" textAnchor="middle" fontSize="11" fontWeight="800">الزمن (ث)</text>
        <text x="92" y="30" textAnchor="middle" fontSize="11" fontWeight="800">الموضع (م)</text>
        <text x="185" y="42" textAnchor="middle" fontSize="12" fontWeight="900" fill="#1d4ed8">الميل = السرعة 4 م/ث</text>
      </svg>); }
      case 'phys_acceleration': { const pos=[0,1,2,3,4].map((tt)=>28+(2*tt+0.5*s*tt*tt)*5.4); return (<svg viewBox="0 0 320 160" className={`${box} bg-sky-50`}>
        <rect x="15" y="108" width="290" height="14" fill="#cbd5e1"/>
        {pos.map((x,i)=>(<g key={i}><line x1={x} y1="102" x2={x} y2={i%2?66:48} stroke="#94a3b8" strokeWidth="1.5" strokeDasharray="3 3"/><rect x={x-10} y="88" width="20" height="13" rx="4" fill="#2563eb"/><circle cx={x-5} cy="104" r="4" fill="#0f172a"/><circle cx={x+5} cy="104" r="4" fill="#0f172a"/><text x={x} y={i%2?60:42} textAnchor="middle" fontSize="10" fontWeight="800">{i} ث</text></g>))}
        <text x="160" y="22" textAnchor="middle" fontSize="12" fontWeight="900">مواضع العربة كل ثانية تتباعد أكثر</text>
        <text x="160" y="144" textAnchor="middle" fontSize="11" fontWeight="800">{`السرعة الابتدائية 2 م/ث — النهائية بعد 4 ثوانٍ ${2+4*s} م/ث`}</text>
      </svg>); }
      case 'phys_newton': { const len=s*8; return (<svg viewBox="0 0 320 160" className={`${box} bg-amber-50`}><line x1="20" y1="120" x2="300" y2="120" stroke="#334155" strokeWidth="3"/><rect x="130" y="70" width="60" height="50" rx="6" fill="#d97706"/><text x="160" y="100" textAnchor="middle" fontSize="12" fontWeight="900" fill="#fff">2 كجم</text><line x1="190" y1="95" x2={190+len} y2="95" stroke="#dc2626" strokeWidth="5"/><path d={`M ${190+len} 95 l -12 -7 v 14 z`} fill="#dc2626"/><text x="160" y="45" textAnchor="middle" fontSize="12" fontWeight="900" fill="#b91c1c">{`القوة ${s} نيوتن`}</text><text x="160" y="145" textAnchor="middle" fontSize="11" fontWeight="800">{`التسارع ${fmt(s/2)} م/ث² على سطح أملس`}</text></svg>); }
      case 'math_functions': { const x=70+s*36; const y=145-(2*s+1)*10; return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`} style={{direction:'ltr'}}><line x1="60" y1="145" x2="290" y2="145" stroke="#334155" strokeWidth="2"/><line x1="60" y1="145" x2="60" y2="20" stroke="#334155" strokeWidth="2"/>{[0,1,2,3,4,5].map((k)=>(<g key={`x${k}`}><line x1={70+k*36} y1="145" x2={70+k*36} y2="151" stroke="#64748b" strokeWidth="2"/><text x={70+k*36} y="164" textAnchor="middle" fontSize="10" fontWeight="700" fill="#334155" style={L}>{k}</text></g>))}{[0,2,4,6,8,10].map((v)=>(<g key={`y${v}`}><line x1="54" y1={145-v*10} x2="60" y2={145-v*10} stroke="#64748b" strokeWidth="2"/><text x="50" y={149-v*10} textAnchor="end" fontSize="10" fontWeight="700" fill="#334155" style={L}>{v}</text></g>))}<text x="46" y="24" fontSize="11" fontWeight="800" fill="#334155" style={L}>y</text><line x1="70" y1="135" x2="250" y2="35" stroke="#7c3aed" strokeWidth="3"/><circle cx={x} cy={y} r="7" fill="#dc2626"/><text x="190" y="24" textAnchor="middle" fontSize="12" fontWeight="900" fill="#6d28d9" style={L}>f(x) = 2x + 1</text><text x="285" y="140" fontSize="11" fontWeight="800" style={L}>x</text></svg>); }
      case 'math_trig': { const h=s*14; const adj=Math.sqrt(100-s*s)*14; const bx=250-adj; return (<svg viewBox="0 0 320 175" className={`${box} bg-teal-50`} style={{direction:'ltr'}}><path d={`M ${bx} 140 L 250 140 L 250 ${140-h} Z`} fill="#99f6e4" stroke="#0f766e" strokeWidth="3"/><rect x="232" y="122" width="18" height="18" fill="none" stroke="#0f766e" strokeWidth="2"/><text x={(bx+250)/2-14} y={140-h/2-14} textAnchor="middle" fontSize="11" fontWeight="900" fill="#115e59" stroke="#f0fdfa" strokeWidth="3.5" paintOrder="stroke">الوتر 10</text><text x="314" y={144-h/2} textAnchor="end" fontSize="11" fontWeight="900" fill="#115e59">{`المقابل ${fmt(s)}`}</text><text x={(bx+250)/2} y="156" textAnchor="middle" fontSize="10" fontWeight="800" fill="#115e59">{`المجاور ${fmt(Math.sqrt(100-s*s))}`}</text><text x="160" y="170" textAnchor="middle" fontSize="11" fontWeight="800">{`جيب الزاوية = ${fmt(s)} ÷ 10 = ${fmt(s/10)}`}</text></svg>); }
      case 'math_sequences': { const terms=[0,1,2,3,4].map((i)=>3+i*s); return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`} style={{direction:'ltr'}}><text x="160" y="20" textAnchor="middle" fontSize="11" fontWeight="800">{`كل درجة تزيد ${fmt(s)}`}</text>{terms.map((v,i)=>(<g key={i}><rect x={35+i*56} y={145-v*4.6} width="42" height={v*4.6} rx="5" fill={i===4?'#7c3aed':'#c4b5fd'}/><text x={56+i*56} y={138-v*4.6} textAnchor="middle" fontSize="11" fontWeight="900">{v}</text><text x={56+i*56} y="162" textAnchor="middle" fontSize="10" fontWeight="700">{`الحد ${i+1}`}</text></g>))}<line x1="24" y1="145" x2="300" y2="145" stroke="#334155" strokeWidth="3"/></svg>); }
      case 'chem_mole': { return (<svg viewBox="0 0 320 165" className={`${box} bg-emerald-50`}>{[0,1,2,3,4].slice(0,s).map((i)=>(<g key={i}><rect x={35+i*56} y="55" width="46" height="55" rx="8" fill="#059669"/><text x={58+i*56} y="88" textAnchor="middle" fontSize="11" fontWeight="900" fill="#fff" style={L}>CO₂</text><text x={58+i*56} y="128" textAnchor="middle" fontSize="10" fontWeight="800" style={L}>44 g</text></g>))}<line x1="30" y1="140" x2="290" y2="140" stroke="#334155" strokeWidth="3"/><text x="160" y="35" textAnchor="middle" fontSize="12" fontWeight="900">{`${s} مول — الكتلة الكلية ${44*s} غرام`}</text></svg>); }
      case 'chem_gas': { const w=s*16; const dots=Array.from({length:18},(_,i)=>({x:75+(i%6)*(w/6),y:55+Math.floor(i/6)*28})); return (<svg viewBox="0 0 320 170" className={`${box} bg-cyan-50`}><rect x="65" y="40" width={w} height="95" fill="#cffafe" stroke="#0891b2" strokeWidth="3"/><rect x={65+w} y="32" width="16" height="111" fill="#475569"/>{dots.map((d,i)=>(<circle key={i} cx={d.x} cy={d.y} r="5" fill="#0284c7"/>))}<text x="160" y="25" textAnchor="middle" fontSize="12" fontWeight="900">{`الحجم ${s} لترات — الضغط ${fmt(24/s)}`}</text><text x="160" y="158" textAnchor="middle" fontSize="11" fontWeight="800">حرارة ثابتة: الضغط في الحجم يساوي 24 دائمًا</text></svg>); }
      case 'chem_concentration': { const dots=Array.from({length:s*5},(_,i)=>({x:85+(i%5)*36,y:55+Math.floor(i/5)*24})); return (<svg viewBox="0 0 320 170" className={`${box} bg-emerald-50`}><path d="M70 35 L85 140 L235 140 L250 35" fill="#d1fae5" stroke="#059669" strokeWidth="3"/>{dots.map((d,i)=>(<circle key={i} cx={d.x} cy={d.y} r="6" fill="#047857"/>))}<text x="160" y="25" textAnchor="middle" fontSize="12" fontWeight="900">{`${s} مول في لترين`}</text><text x="160" y="162" textAnchor="middle" fontSize="11" fontWeight="800">{`التركيز ${fmt(s/2)} مول/لتر`}</text></svg>); }
      case 'bio_osmosis': { const r=s<3?52:s>3?34:43; const inward=s<3; const arrows=s===3?[]:[0,1,2,3].map((k)=>{const a=k*Math.PI/2+Math.PI/4;const ux=Math.cos(a);const uy=Math.sin(a);const r1=inward?r+26:r-6;const r2=inward?r+6:r+26;return {x1:160+ux*r1,y1:88+uy*r1,x2:160+ux*r2,y2:88+uy*r2,hx:160+ux*(r2+ (inward?-2:2)),hy:88+uy*(r2+(inward?-2:2)),a};}); return (<svg viewBox="0 0 320 175" className={`${box} bg-lime-50`}><rect x="45" y="30" width="230" height="115" rx="14" fill="#dbeafe" stroke="#2563eb" strokeWidth="2"/><circle cx="160" cy="88" r={r} fill="#bbf7d0" stroke="#16a34a" strokeWidth="3"/><circle cx="160" cy="88" r="12" fill="#16a34a"/>{arrows.map((w,k)=>(<g key={k}><line x1={w.x1} y1={w.y1} x2={w.x2} y2={w.y2} stroke="#0369a1" strokeWidth="3.5" strokeLinecap="round"/><polygon points={`${w.hx},${w.hy} ${w.hx-Math.cos(w.a-0.45)*11*(inward?-1:1)},${w.hy-Math.sin(w.a-0.45)*11*(inward?-1:1)} ${w.hx-Math.cos(w.a+0.45)*11*(inward?-1:1)},${w.hy-Math.sin(w.a+0.45)*11*(inward?-1:1)}`} fill="#0369a1"/></g>))}<text x="160" y="22" textAnchor="middle" fontSize="12" fontWeight="900">{`تركيز خارجي ${s} — تركيز الخلية 3`}</text><text x="160" y="165" textAnchor="middle" fontSize="11" fontWeight="800">{s<3?'الأسهم للداخل: الماء يدخل فتنتفخ الخلية':s>3?'الأسهم للخارج: الماء يخرج فتنكمش الخلية':'لا حركة صافية للماء، فلا أسهم'}</text></svg>); }
      case 'bio_respiration': { return (<svg viewBox="0 0 320 170" className={`${box} bg-orange-50`}><ellipse cx="105" cy="85" rx="72" ry="45" fill="#fed7aa" stroke="#ea580c" strokeWidth="3"/><path d="M45 85 q20 -28 40 0 q20 28 40 0 q20 -28 40 0" fill="none" stroke="#ea580c" strokeWidth="3"/><text x="105" y="150" textAnchor="middle" fontSize="11" fontWeight="900">الميتوكوندريا</text>{Array.from({length:s},(_,i)=>(<g key={i}><circle cx={215+(i%3)*34} cy={55+Math.floor(i/3)*42} r="14" fill="#f59e0b"/><text x={215+(i%3)*34} y={59+Math.floor(i/3)*42} textAnchor="middle" fontSize="9" fontWeight="900" fill="#fff">30</text></g>))}<text x="245" y="25" textAnchor="middle" fontSize="11" fontWeight="900">ATP تقريبًا</text><text x="245" y="150" textAnchor="middle" fontSize="11" fontWeight="800">{`المجموع ${30*s}`}</text></svg>); }
      case 'bio_population': { return (<svg viewBox="0 0 320 170" className={`${box} bg-green-50`}><rect x={290-s*4} y="40" width={s*4} height="28" rx="7" fill="#16a34a"/><rect x="210" y="85" width="80" height="28" rx="7" fill="#dc2626"/><text x="305" y="32" textAnchor="start" fontSize="11" fontWeight="900" fill="#166534">{`الولادات ${s}`}</text><text x="305" y="80" textAnchor="start" fontSize="11" fontWeight="900" fill="#991b1b">الوفيات 20</text><text x="160" y="145" textAnchor="middle" fontSize="12" fontWeight="900">{`صافي النمو ${s-20} لكل مئة فرد`}</text></svg>); }
      case 'quant_fractions': { const dec=(s/8).toFixed(3).replace(/[0-9]/g,(d)=>'٠١٢٣٤٥٦٧٨٩'[Number(d)]).replace('.', '٫'); return (<svg viewBox="0 0 320 175" className={`${box} bg-white`}>{[0,1,2,3,4,5,6,7].map((i)=>(<g key={i}><rect x={290-(i+1)*33} y="45" width="30" height="42" rx="5" fill={i<s?'#2563eb':'#e2e8f0'}/><text x={305-(i+1)*33} y="71" textAnchor="middle" fontSize="11" fontWeight="900" fill={i<s?'#fff':'#334155'}>٣</text></g>))}<text x="160" y="30" textAnchor="middle" fontSize="12" fontWeight="900">الكل ٢٤ مقسم ثمانية أجزاء قيمة كل جزء ٣</text><text x="160" y="122" textAnchor="middle" fontSize="12" fontWeight="900">{`المظلل ${ar(s)} أجزاء قيمتها ${ar(3*s)}`}</text><text x="160" y="146" textAnchor="middle" fontSize="12" fontWeight="900" fill="#1d4ed8">{`الكسر ${ar(s)} من ٨ = ${dec} بالصورة العشرية`}</text></svg>); }
      case 'quant_divisibility': { const digs=String(s).split(''); const sum=digs.reduce((a,c)=>a+Number(c),0); return (<svg viewBox="0 0 320 160" className={`${box} bg-white`}>{digs.map((d,i)=>(<g key={i}><rect x={105+i*62} y="35" width="52" height="62" rx="10" fill="#fef3c7" stroke="#d97706" strokeWidth="2"/><text x={131+i*62} y="76" textAnchor="middle" fontSize="26" fontWeight="900">{ar(Number(d))}</text></g>))}<text x="160" y="128" textAnchor="middle" fontSize="12" fontWeight="900">{`مجموع الخانات ${ar(sum)} — من مضاعفات ٣ فيقبل العدد القسمة على ٣`}</text></svg>); }
      case 'quant_mean': { const vals=[4,6,8,10,s]; const mean=(28+s)/5; return (<svg viewBox="0 0 320 175" className={`${box} bg-white`}>{vals.map((v,i)=>(<g key={i}><rect x={35+i*56} y={145-v*6} width="42" height={v*6} rx="5" fill={i===4?'#dc2626':'#93c5fd'}/><text x={56+i*56} y={138-v*6} textAnchor="middle" fontSize="11" fontWeight="900">{ar(v)}</text></g>))}<line x1="25" y1={145-mean*6} x2="300" y2={145-mean*6} stroke="#059669" strokeWidth="3" strokeDasharray="7 4"/><text x="160" y="22" textAnchor="middle" fontSize="12" fontWeight="900" fill="#047857">{`خط المتوسط ${ar(mean)}`}</text><text x="160" y="168" textAnchor="middle" fontSize="11" fontWeight="800">الأعمدة متناسبة مع قيمها</text></svg>); }

      case 'phys_friction': { const push=s*1.6; const fr=(s>40?30:s)*1.6; return (<svg viewBox="0 0 320 165" className={`${box} bg-amber-50`}>
        <line x1="20" y1="125" x2="300" y2="125" stroke="#334155" strokeWidth="3"/>
        <rect x="115" y="75" width="90" height="50" rx="6" fill="#d97706"/>
        <line x1="205" y1="88" x2={205+push} y2="88" stroke="#dc2626" strokeWidth="5"/><path d={`M ${205+push} 88 l -12 -7 v 14 z`} fill="#dc2626"/>
        <line x1="115" y1="112" x2={115-fr} y2="112" stroke="#2563eb" strokeWidth="5"/><path d={`M ${115-fr} 112 l 12 -7 v 14 z`} fill="#2563eb"/>
        <line x1="142" y1="92" x2="142" y2="120" stroke="#7c2d12" strokeWidth="5"/><path d="M142 126 l -7 -11 h 14 z" fill="#7c2d12"/>
        <line x1="180" y1="122" x2="180" y2="94" stroke="#065f46" strokeWidth="5"/><path d="M180 88 l -7 11 h 14 z" fill="#065f46"/>
        <text x="142" y="86" textAnchor="middle" fontSize="10" fontWeight="900" fill="#fff">الوزن</text>
        <text x="180" y="86" textAnchor="middle" fontSize="10" fontWeight="900" fill="#fff">العمودية</text>
        <text x="160" y="118" textAnchor="middle" fontSize="10" fontWeight="900" fill="#fff">100 نيوتن</text>
        <text x="252" y="70" textAnchor="middle" fontSize="11" fontWeight="900" fill="#b91c1c">{`الدفع ${s}`}</text>
        <text x="68" y="142" textAnchor="middle" fontSize="11" fontWeight="900" fill="#1d4ed8">{`الاحتكاك ${s>40?30:s}`}</text>
        <text x="160" y="28" textAnchor="middle" fontSize="12" fontWeight="900">{s>40?'تجاوز الدفع الحد الأقصى: ينزلق الصندوق':'الصندوق ساكن والوزن يساوي العمودية'}</text>
      </svg>); }
      case 'phys_work': { return (<svg viewBox="0 0 320 165" className={`${box} bg-amber-50`}><line x1="35" y1="120" x2="285" y2="120" stroke="#334155" strokeWidth="3"/>{[0,1,2,3,4,5].map((k)=>(<g key={k}><line x1={55+k*42} y1="120" x2={55+k*42} y2="130" stroke="#64748b"/><text x={55+k*42} y="146" textAnchor="middle" fontSize="10" fontWeight="800">{k} م</text></g>))}<rect x="55" y="72" width="58" height="48" rx="6" fill="#d97706"/><line x1="113" y1="96" x2={113+s*2.4} y2="96" stroke="#dc2626" strokeWidth="5"/><path d={`M ${113+s*2.4} 96 l -12 -7 v 14 z`} fill="#dc2626"/><text x="160" y="38" textAnchor="middle" fontSize="12" fontWeight="900">{`قوة ${s} نيوتن × إزاحة 5 أمتار = شغل ${5*s} جول`}</text></svg>); }
      case 'phys_energy': { const y=125-s*20; return (<svg viewBox="0 0 320 170" className={`${box} bg-sky-50`}><path d="M45 140 L245 140 L245 30" fill="none" stroke="#334155" strokeWidth="3"/><path d={`M70 ${140-s*20} L245 140`} stroke="#94a3b8" strokeWidth="3" strokeDasharray="6 4"/><circle cx="70" cy={y} r="14" fill="#dc2626"/><line x1="35" y1={y} x2="35" y2="140" stroke="#2563eb" strokeWidth="3"/><text x="30" y={(y+140)/2} textAnchor="middle" fontSize="11" fontWeight="900" fill="#1d4ed8">{`${s} م`}</text><text x="180" y="32" textAnchor="middle" fontSize="12" fontWeight="900">{`طاقة الوضع ${20*s} جول`}</text><text x="180" y="162" textAnchor="middle" fontSize="11" fontWeight="800">{`السرعة عند الأرض ${fmt(Math.sqrt(20*s))} م/ث بلا احتكاك`}</text></svg>); }
      case 'math_logic': { const rows=[['صادق','صادق','صادقة'],['صادق','كاذب','كاذبة'],['كاذب','صادق','صادقة'],['كاذب','كاذب','صادقة']]; return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`}><text x="255" y="28" textAnchor="middle" fontSize="11" fontWeight="900">المقدم</text><text x="165" y="28" textAnchor="middle" fontSize="11" fontWeight="900">التالي</text><text x="70" y="28" textAnchor="middle" fontSize="11" fontWeight="900">الشرطية</text>{rows.map((r,i)=>(<g key={i}><rect x="25" y={38+i*32} width="270" height="27" rx="7" fill={s===i+1?'#ddd6fe':'#fff'} stroke={s===i+1?'#7c3aed':'#cbd5e1'} strokeWidth="2"/><text x="255" y={56+i*32} textAnchor="middle" fontSize="11" fontWeight="800">{r[0]}</text><text x="165" y={56+i*32} textAnchor="middle" fontSize="11" fontWeight="800">{r[1]}</text><text x="70" y={56+i*32} textAnchor="middle" fontSize="11" fontWeight="900" fill={r[2]==='كاذبة'?'#dc2626':'#047857'}>{r[2]}</text></g>))}</svg>); }
      case 'math_exponents': { const vals=[1,2,3,4,5].map((n)=>2**n); return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`} style={{direction:'ltr'}}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">{`كل أس جديد يضاعف الناتج: الحالي ${2**s}`}</text>{vals.map((v,i)=>(<g key={i}><rect x={30+i*57} y={145-v*3.4} width="42" height={v*3.4} rx="5" fill={s===i+1?'#7c3aed':'#c4b5fd'}/><text x={51+i*57} y={138-v*3.4} textAnchor="middle" fontSize="11" fontWeight="900">{v}</text><text x={51+i*57} y="163" textAnchor="middle" fontSize="10" fontWeight="800">{`الأس ${i+1}`}</text></g>))}<line x1="20" y1="145" x2="304" y2="145" stroke="#334155" strokeWidth="3"/></svg>); }
      case 'math_equations': { const off=Math.max(-16,Math.min(10,(s-5)*4)); const ly=62+off, ry=62-off; return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`} style={{direction:'ltr'}}>
        <text x="160" y="20" textAnchor="middle" fontSize="13" fontWeight="900" style={L}>3x + 4 = 19</text>
        <polygon points="160,62 128,132 192,132" fill="#e2e8f0" stroke="#334155" strokeWidth="2.5"/>
        <line x1="92" y1="132" x2="228" y2="132" stroke="#334155" strokeWidth="5" strokeLinecap="round"/>
        <circle cx="160" cy="62" r="7" fill="#334155"/>
        <line x1="48" y1={ly} x2="272" y2={ry} stroke="#334155" strokeWidth="4" strokeLinecap="round"/>
        <path d={`M48 ${ly} L24 ${ly+36} L72 ${ly+36} Z`} fill="#ddd6fe" stroke="#7c3aed" strokeWidth="2"/>
        <path d={`M272 ${ry} L248 ${ry+36} L296 ${ry+36} Z`} fill="#ddd6fe" stroke="#7c3aed" strokeWidth="2"/>
        {[0,1,2].map((i)=>(<g key={i}><rect x={27+i*15} y={ly+8} width="13" height="17" rx="3" fill="#7c3aed"/><text x={33.5+i*15} y={ly+20} textAnchor="middle" fontSize="9" fontWeight="900" fill="#fff" style={L}>x</text></g>))}
        {[0,1,2,3].map((i)=>(<circle key={i} cx={32+i*11} cy={ly+31} r="4.5" fill="#d97706"/>))}
        <text x="48" y={ly+52} textAnchor="middle" fontSize="10" fontWeight="900" fill="#92400e">+ 4 أثقال</text>
        <text x="272" y={ry+28} textAnchor="middle" fontSize="13" fontWeight="900" style={L}>19</text>
        <text x="160" y="152" textAnchor="middle" fontSize="11" fontWeight="900" style={L}>{`x = ${fmt(s)} : 3x + 4 = ${fmt(3*s+4)} ${3*s+4===19?'= 19 ✓':3*s+4<19?'< 19':'> 19'}`}</text>
        <text x="160" y="169" textAnchor="middle" fontSize="11" fontWeight="800">{s===5?'الميزان متوازن عند x = 5':'حرّك x حتى يتوازن الميزان'}</text>
      </svg>); }
      case 'chem_periodic': { const sym=['H','He','Li','Be','B','C','N','O','F','Ne','Na','Mg','Al','Si','P','S','Cl','Ar']; const pos=(z:number)=>{ if(z===1)return[0,0]; if(z===2)return[17,0]; if(z<=10)return[z<=4?z-3:z+7,1]; return[z<=12?z-11:z-1,2]; }; return (<svg viewBox="0 0 320 165" style={{ direction: 'ltr' }} className={`${box} bg-emerald-50`}>{sym.map((el,i)=>{const [c,r]=pos(i+1);const x=18+c*16;const y=35+r*38;return (<g key={el}><rect x={x} y={y} width="15" height="30" rx="3" fill={s===i+1?'#059669':'#fff'} stroke="#059669"/><text x={x+7.5} y={y+19} textAnchor="middle" fontSize="7" fontWeight="900" fill={s===i+1?'#fff':'#065f46'} style={L}>{el}</text></g>);})}<text x="160" y="24" textAnchor="middle" fontSize="12" fontWeight="900">{`العنصر ${sym[s-1]} — العدد الذري ${s}`}</text><text x="160" y="152" textAnchor="middle" fontSize="11" fontWeight="800">{s<=2?'الدورة الأولى':s<=10?'الدورة الثانية':'الدورة الثالثة'}</text></svg>); }
      case 'chem_trends': { const radii=[152,112,88,77,75,73,72,69]; const sym=['Li','Be','B','C','N','O','F','Ne']; return (<svg viewBox="0 0 320 170" className={`${box} bg-emerald-50`}>{radii.map((r,i)=>(<g key={i}><circle cx={35+i*37} cy="82" r={r/8} fill={s===i+3?'#059669':'#a7f3d0'} stroke="#047857" strokeWidth="2"/><text x={35+i*37} y="86" textAnchor="middle" fontSize="9" fontWeight="900" fill={s===i+3?'#fff':'#065f46'}>{sym[i]}</text><text x={35+i*37} y="140" textAnchor="middle" fontSize="9" fontWeight="800">{r}</text></g>))}<text x="160" y="26" textAnchor="middle" fontSize="12" fontWeight="900">نصف القطر بالبيكومتر يقل يمينًا عبر الدورة</text><text x="160" y="162" textAnchor="middle" fontSize="11" fontWeight="800">{`المظلل: ${sym[s-3]} — ${radii[s-3]} بيكومتر تقريبًا`}</text></svg>); }
      case 'chem_yield': { const h=s*2; return (<svg viewBox="0 0 320 170" className={`${box} bg-emerald-50`}><path d="M105 30 L120 145 L200 145 L215 30" fill="#ecfdf5" stroke="#059669" strokeWidth="3"/><path d={`M${120-(145-(145-h))*0.13} ${145-h} L${200+(145-(145-h))*0.13} ${145-h} L200 145 L120 145 Z`} fill="#34d399"/><line x1="95" y1="45" x2="225" y2="45" stroke="#dc2626" strokeWidth="3" strokeDasharray="7 4"/><text x="268" y="49" textAnchor="middle" fontSize="10" fontWeight="900" fill="#b91c1c">النظري 50 غ</text><text x="160" y="24" textAnchor="middle" fontSize="12" fontWeight="900">{`الفعلي ${s} غرامًا — النسبة ${2*s}٪`}</text></svg>); }
      case 'bio_cell': { const names=['النواة','الميتوكوندريا','الريبوسوم','جهاز جولجي','الفجوة']; const pts=[[160,85],[105,60],[215,60],[105,115],[215,115]]; return (<svg viewBox="0 0 320 170" className={`${box} bg-lime-50`}><ellipse cx="160" cy="88" rx="125" ry="62" fill="#ecfccb" stroke="#65a30d" strokeWidth="3"/>{pts.map((p,i)=>(<g key={i}><circle cx={p[0]} cy={p[1]} r={i===0?24:17} fill={s===i+1?'#65a30d':'#d9f99d'} stroke="#3f6212" strokeWidth="2"/><text x={p[0]} y={p[1]+4} textAnchor="middle" fontSize="8" fontWeight="900" fill={s===i+1?'#fff':'#365314'}>{names[i].replace('الميتوكوندريا','طاقة').replace('جهاز جولجي','جولجي')}</text></g>))}<text x="160" y="164" textAnchor="middle" fontSize="11" fontWeight="900">{`المظللة: ${names[s-1]}`}</text></svg>); }
      case 'bio_ecology': { const w=s*0.04; return (<svg viewBox="0 0 320 170" className={`${box} bg-green-50`}><rect x="25" y="35" width={w} height="26" rx="6" fill="#16a34a"/><rect x="25" y="75" width={w/10} height="26" rx="6" fill="#f59e0b"/><rect x="25" y="115" width={w/100} height="26" rx="6" fill="#dc2626"/><text x="308" y="53" textAnchor="start" fontSize="11" fontWeight="900">{`منتجات ${s}`}</text><text x="308" y="93" textAnchor="start" fontSize="11" fontWeight="900">{`آكلات عشب ${s/10}`}</text><text x="308" y="133" textAnchor="start" fontSize="11" fontWeight="900">{`آكلات لحوم ${s/100}`}</text><text x="160" y="22" textAnchor="middle" fontSize="11" fontWeight="800">الأشرطة بمقياس واحد — كل مستوى عشر سابقه</text></svg>); }
      case 'bio_biomes': { const trees=s<75?0:Math.min(6,Math.round(s/50)); return (<svg viewBox="0 0 320 170" className={`${box} bg-sky-50`}><circle cx="275" cy="35" r="20" fill="#facc15"/><rect x="15" y="125" width="290" height="25" fill={s<25?'#fde68a':s<75?'#bbf7d0':'#86efac'}/>{Array.from({length:trees},(_,i)=>(<g key={i}><rect x={35+i*42} y="92" width="8" height="35" fill="#92400e"/><circle cx={39+i*42} cy="78" r="22" fill="#16a34a"/></g>))}{s===0?<text x="160" y="95" textAnchor="middle" fontSize="13" fontWeight="900" fill="#92400e">رمال بلا أشجار</text>:null}<text x="160" y="164" textAnchor="middle" fontSize="11" fontWeight="900">{`مطر ${s} سم سنويًا — ${s<25?'صحراء':s<75?'مراعٍ جافة':'غابة'}`}</text></svg>); }
      case 'quant_rounding': { const x=45+(s-1200)*2.3; return (<svg viewBox="0 0 320 160" className={`${box} bg-white`}><line x1="45" y1="85" x2="275" y2="85" stroke="#334155" strokeWidth="3"/><line x1="160" y1="65" x2="160" y2="105" stroke="#dc2626" strokeWidth="3" strokeDasharray="6 4"/><text x="45" y="120" textAnchor="middle" fontSize="12" fontWeight="900">١٢٠٠</text><text x="160" y="50" textAnchor="middle" fontSize="11" fontWeight="900" fill="#b91c1c">المنتصف ١٢٥٠</text><text x="275" y="120" textAnchor="middle" fontSize="12" fontWeight="900">١٣٠٠</text><circle cx={x} cy="85" r="10" fill="#2563eb"/><text x={x} y="62" textAnchor="middle" fontSize="12" fontWeight="900" fill="#1d4ed8">{ar(s)}</text><text x="160" y="148" textAnchor="middle" fontSize="11" fontWeight="800">{`يقرب إلى ${ar(s>=1250?1300:1200)}`}</text></svg>); }
      case 'quant_currency': { return (<svg viewBox="0 0 320 165" className={`${box} bg-white`}><rect x="25" y="40" width={s*1.2} height="28" rx="7" fill="#16a34a"/><rect x="25" y="90" width={s*4.5} height="28" rx="7" fill="#2563eb"/><text x="308" y="59" textAnchor="start" fontSize="12" fontWeight="900">{`${ar(s)} دولارًا`}</text><text x="308" y="109" textAnchor="start" fontSize="12" fontWeight="900">{`${ar(3.75*s)} ريال`}</text><text x="160" y="150" textAnchor="middle" fontSize="11" fontWeight="800">الدولار يساوي ٣٫٧٥ ريال — الشريطان بمقياس عدد الوحدات</text></svg>); }
      case 'quant_work_age': { return (<svg viewBox="0 0 320 170" className={`${box} bg-white`}>{Array.from({length:s},(_,i)=>(<g key={i}><circle cx={45+i*45} cy="55" r="15" fill="#2563eb"/><text x={45+i*45} y="60" textAnchor="middle" fontSize="11" fontWeight="900" fill="#fff">عامل</text></g>))}<rect x="25" y="95" width={(12/s)*38} height="26" rx="7" fill="#f59e0b"/><text x="308" y="113" textAnchor="start" fontSize="12" fontWeight="900">{`${ar(12/s)} أيام`}</text><text x="160" y="150" textAnchor="middle" fontSize="11" fontWeight="800">{`${ar(s)} عمال × ${ar(12/s)} أيام = ١٢ يوم عمل ثابتة`}</text></svg>); }

      case 'phys_momentum': { const v2=4*s/(s+2); return (<svg viewBox="0 0 320 175" className={`${box} bg-sky-50`}>
        <text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">{`مجموع الزخم قبل التصادم وبعده ${4*s} كجم·م/ث`}</text>
        <text x="292" y="58" textAnchor="middle" fontSize="11" fontWeight="900">قبل</text>
        <line x1="20" y1="80" x2="262" y2="80" stroke="#334155" strokeWidth="3"/>
        <rect x="35" y="46" width="56" height="30" rx="6" fill="#2563eb"/><circle cx="50" cy="80" r="6" fill="#0f172a"/><circle cx="76" cy="80" r="6" fill="#0f172a"/>
        <text x="63" y="66" textAnchor="middle" fontSize="11" fontWeight="900" fill="#fff">{`${s} كجم`}</text>
        <line x1="95" y1="61" x2="131" y2="61" stroke="#dc2626" strokeWidth="5"/><path d="M141 61 l -12 -7 v 14 z" fill="#dc2626"/>
        <text x="113" y="40" textAnchor="middle" fontSize="10" fontWeight="900" fill="#b91c1c">4 م/ث</text>
        <rect x="165" y="46" width="56" height="30" rx="6" fill="#64748b"/><circle cx="180" cy="80" r="6" fill="#0f172a"/><circle cx="206" cy="80" r="6" fill="#0f172a"/>
        <text x="193" y="66" textAnchor="middle" fontSize="11" fontWeight="900" fill="#fff">2 كجم</text>
        <text x="193" y="40" textAnchor="middle" fontSize="10" fontWeight="900">ساكنة</text>
        <text x="282" y="122" textAnchor="middle" fontSize="11" fontWeight="900">بعد الالتصاق</text>
        <line x1="20" y1="144" x2="262" y2="144" stroke="#334155" strokeWidth="3"/>
        <rect x="60" y="110" width="80" height="30" rx="6" fill="#7c3aed"/><circle cx="80" cy="144" r="6" fill="#0f172a"/><circle cx="120" cy="144" r="6" fill="#0f172a"/>
        <text x="100" y="130" textAnchor="middle" fontSize="11" fontWeight="900" fill="#fff">{`${s+2} كجم`}</text>
        <line x1="144" y1="125" x2={144+9*v2} y2="125" stroke="#dc2626" strokeWidth="5"/><path d={`M ${154+9*v2} 125 l -12 -7 v 14 z`} fill="#dc2626"/>
        <text x="228" y="129" textAnchor="middle" fontSize="11" fontWeight="900" fill="#b91c1c">{`السرعة ${fmt(v2)} م/ث`}</text>
        <text x="160" y="168" textAnchor="middle" fontSize="11" fontWeight="800">الزخم الكلي محفوظ في التصادم</text>
      </svg>); }
      case 'phys_impulse': { return (<svg viewBox="0 0 320 165" className={`${box} bg-sky-50`}>
        <text x="160" y="24" textAnchor="middle" fontSize="12" fontWeight="900">{`تصادم: قوة 10 نيوتن لمدة ${s} ثوانٍ — الدفع ${10*s} نيوتن·ث`}</text>
        <line x1="20" y1="128" x2="300" y2="128" stroke="#334155" strokeWidth="3"/>
        <rect x="80" y="88" width="78" height="36" rx="6" fill="#2563eb"/><circle cx="100" cy="128" r="7" fill="#0f172a"/><circle cx="138" cy="128" r="7" fill="#0f172a"/>
        <text x="119" y="111" textAnchor="middle" fontSize="11" fontWeight="900" fill="#fff">5 كجم</text>
        <line x1="88" y1="66" x2={112+10*s} y2="66" stroke="#059669" strokeWidth="5"/><path d={`M ${122+10*s} 66 l -12 -7 v 14 z`} fill="#059669"/>
        <text x="92" y="52" textAnchor="middle" fontSize="10" fontWeight="900" fill="#065f46">سرعة قبل التصادم</text>
        <path d="M166 82 l 8 10 l -10 4 l 12 8 l -12 6 l 8 10" fill="none" stroke="#d97706" strokeWidth="4"/>
        <text x="168" y="70" textAnchor="middle" fontSize="11" fontWeight="900" fill="#92400e">تصادم</text>
        <rect x="182" y="88" width="78" height="36" rx="6" fill="#64748b"/><circle cx="202" cy="128" r="7" fill="#0f172a"/><circle cx="240" cy="128" r="7" fill="#0f172a"/>
        <text x="221" y="111" textAnchor="middle" fontSize="11" fontWeight="900" fill="#fff">عربة ثانية</text>
        <line x1="196" y1="66" x2="240" y2="66" stroke="#dc2626" strokeWidth="5"/><path d="M250 66 l -12 -7 v 14 z" fill="#dc2626"/>
        <text x="238" y="52" textAnchor="middle" fontSize="10" fontWeight="900" fill="#b91c1c">قوة التصادم 10 نيوتن</text>
        <text x="160" y="154" textAnchor="middle" fontSize="11" fontWeight="800">{`تغير سرعة العربة الأولى ${2*s} م/ث`}</text>
      </svg>); }
      case 'phys_circular': { const a=s*s/5; const len=10+Math.min(20,a*0.45); const sx=201; const sy=59; const ux=(160-sx)/58; const uy=(92-sy)/58; return (<svg viewBox="0 0 320 175" className={`${box} bg-sky-50`}>
        <text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">{`قمر يدور: السرعة ${s} م/ث — نصف القطر 5 م`}</text>
        <circle cx="160" cy="92" r="58" fill="none" stroke="#64748b" strokeWidth="3" strokeDasharray="6 4"/>
        <circle cx="160" cy="92" r="22" fill="#38bdf8" stroke="#0369a1" strokeWidth="3"/>
        <text x="160" y="96" textAnchor="middle" fontSize="11" fontWeight="900">الأرض</text>
        <line x1="160" y1="92" x2={sx} y2={sy} stroke="#94a3b8" strokeWidth="2" strokeDasharray="4 3"/>
        <circle cx={sx} cy={sy} r="11" fill="#dc2626" stroke="#fff" strokeWidth="2"/>
        <text x="232" y="48" textAnchor="middle" fontSize="11" fontWeight="900" fill="#991b1b">قمر</text>
        <line x1={sx+ux*13} y1={sy+uy*13} x2={sx+ux*(13+len)} y2={sy+uy*(13+len)} stroke="#2563eb" strokeWidth="5"/>
        <path d={`M ${sx+ux*(23+len)} ${sy+uy*(23+len)} l ${-ux*12-uy*6} ${-uy*12+ux*6} l ${uy*12} ${-ux*12} z`} fill="#2563eb"/>
        <text x="128" y="52" textAnchor="middle" fontSize="11" fontWeight="900" fill="#1d4ed8">الجاذبية نحو المركز</text>
        <line x1={sx+8} y1={sy-8} x2={sx+34} y2={sy-26} stroke="#059669" strokeWidth="4"/>
        <path d={`M ${sx+42} ${sy-32} l -14 1 l 7 11 z`} fill="#059669"/>
        <text x="262" y="86" textAnchor="middle" fontSize="11" fontWeight="900" fill="#065f46">السرعة مماسية</text>
        <text x="160" y="168" textAnchor="middle" fontSize="11" fontWeight="800">{`التسارع المركزي ${fmt(a)} م/ث² وتوفره الجاذبية`}</text>
      </svg>); }
      case 'math_linear_programming': { const X=(x:number)=>65+11.5*x; const Y=(y:number)=>145-11.5*y; const px=X(s),py=Y(10-s); return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`} style={{direction:'ltr'}}>
        <text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">منطقة الحل بمقياس متساوٍ للمحورين</text>
        <line x1="55" y1="145" x2="205" y2="145" stroke="#334155" strokeWidth="2"/><line x1="65" y1="145" x2="65" y2="24" stroke="#334155" strokeWidth="2"/>
        <path d={`M${X(0)} ${Y(0)} L${X(10)} ${Y(0)} L${X(0)} ${Y(10)} Z`} fill="#ddd6fe" stroke="#7c3aed" strokeWidth="3"/>
        {[0,2,4,6,8,10].map((k)=>(<g key={k}><text x={X(k)} y="159" textAnchor="middle" fontSize="9" fontWeight="700" fill="#334155" style={L}>{k}</text><text x="58" y={Y(k)+3} textAnchor="end" fontSize="9" fontWeight="700" fill="#334155" style={L}>{k}</text></g>))}
        <line x1={X(s/3)} y1={Y(10)} x2={X((20+s)/3)} y2={Y(0)} stroke="#d97706" strokeWidth="2.5" strokeDasharray="5 4"/>
        <circle cx={px} cy={py} r="7" fill="#dc2626" stroke="#ffffff" strokeWidth="2"/>
        <circle cx={X(10)} cy={Y(0)} r="6" fill="#059669" stroke="#ffffff" strokeWidth="2"/>
        <text x="196" y="140" fontSize="10" fontWeight="900" fill="#047857" style={L}>(10, 0)</text>
        <text x="222" y="58" fontSize="11" fontWeight="900" fill="#5b21b6" style={L}>x + y ≤ 10</text>
        <text x="222" y="82" fontSize="11" fontWeight="900" fill="#92400e" style={L}>3x + 2y</text>
        <text x="222" y="106" fontSize="11" fontWeight="900" style={L}>{`(${fmt(s)}, ${fmt(10-s)})`}</text>
        <text x="248" y="164" textAnchor="middle" fontSize="11" fontWeight="900">{`القيمة ${fmt(20+s)}`}</text>
      </svg>); }
      case 'math_polygons': { const pts=Array.from({length:s},(_,i)=>{const ang=-Math.PI/2+i*2*Math.PI/s;return `${160+58*Math.cos(ang)},${88+58*Math.sin(ang)}`;}).join(' '); return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`}><polygon points={pts} fill="#ddd6fe" stroke="#7c3aed" strokeWidth="3"/><text x="160" y="92" textAnchor="middle" fontSize="13" fontWeight="900">{`${s} أضلاع`}</text><text x="160" y="166" textAnchor="middle" fontSize="11" fontWeight="800">{`مجموع الزوايا الداخلية ${(s-2)*180}°`}</text></svg>); }
      case 'math_circle': { const r=14+9*s,cx=140,cy=95,px=cx+r; return (<svg viewBox="0 0 320 175" className={`${box} bg-teal-50`} style={{direction:'ltr'}}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">{`نصف القطر ${fmt(s)} سم — المحيط ${fmt(2*3.14*s)} سم`}</text><circle cx={cx} cy={cy} r={r} fill="#ccfbf1" stroke="#0f766e" strokeWidth="3"/><line x1={cx} y1={cy} x2={px} y2={cy} stroke="#dc2626" strokeWidth="3"/><line x1={px} y1="42" x2={px} y2="150" stroke="#2563eb" strokeWidth="3"/><rect x={px-14} y={cy-14} width="14" height="14" fill="none" stroke="#334155" strokeWidth="2.5"/><circle cx={cx} cy={cy} r="4" fill="#334155"/><circle cx={px} cy={cy} r="5" fill="#2563eb"/><text x="262" y="58" textAnchor="middle" fontSize="11" fontWeight="900" fill="#1d4ed8">المماس</text><text x={(cx+px)/2} y={cy+18} textAnchor="middle" fontSize="10" fontWeight="900" fill="#991b1b">{`نصف القطر ${fmt(s)}`}</text><text x="160" y="168" textAnchor="middle" fontSize="11" fontWeight="800">نصف القطر عمودي على المماس عند نقطة التماس</text></svg>); }
      case 'chem_states': { const gap=s<0?22:s<100?34:52; const dots=Array.from({length:12},(_,i)=>({x:70+(i%4)*gap,y:55+Math.floor(i/4)*gap*0.8})); return (<svg viewBox="0 0 320 175" className={`${box} bg-cyan-50`}><rect x="45" y="35" width="230" height="110" rx="14" fill="#ecfeff" stroke="#0891b2" strokeWidth="2"/>{dots.map((d,i)=>(<circle key={i} cx={d.x} cy={d.y} r="9" fill="#0284c7"/>))}<text x="160" y="22" textAnchor="middle" fontSize="12" fontWeight="900">{`${s}°C — ${s<0?'صلب':s===0?'انصهار: ثلج+ماء':s<100?'سائل':s===100?'غليان: ماء+بخار':'غاز'}`}</text><text x="160" y="166" textAnchor="middle" fontSize="11" fontWeight="800">تباعد الجسيمات يزيد مع الحرارة</text></svg>); }
      case 'chem_colligative': { const h=110-s*25; return (<svg viewBox="0 0 320 175" className={`${box} bg-cyan-50`}><rect x="135" y="25" width="26" height="120" rx="13" fill="#fff" stroke="#334155" strokeWidth="3"/><rect x="140" y={145-h} width="16" height={h} rx="8" fill="#0284c7"/><circle cx="148" cy="152" r="15" fill="#0284c7"/><text x="215" y="60" textAnchor="middle" fontSize="12" fontWeight="900">{`المولالية ${s}`}</text><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">{`درجة التجمد ${fmt(-2*1.86*s)}°C (i = 2)`}</text></svg>); }
      case 'chem_rate': { const r=2**((s-20)/10); const n=Math.min(16,4+r); const dots=Array.from({length:n},(_,i)=>({x:65+(i%6)*38,y:55+Math.floor(i/6)*36})); return (<svg viewBox="0 0 320 175" className={`${box} bg-orange-50`}>{dots.map((d,i)=>(<circle key={i} cx={d.x} cy={d.y} r="10" fill={i%2?'#dc2626':'#f59e0b'}/>))}<text x="160" y="24" textAnchor="middle" fontSize="12" fontWeight="900">{`الحرارة ${s}°C — السرعة النسبية ${r}`}</text><text x="160" y="166" textAnchor="middle" fontSize="11" fontWeight="800">تصادمات فعالة أكثر عند حرارة أعلى</text></svg>); }
      case 'bio_cycles': { return (<svg viewBox="0 0 320 175" className={`${box} bg-green-50`}>{Array.from({length:s},(_,i)=>(<g key={i}><rect x={48+i*52} y="105" width="10" height="35" fill="#92400e"/><circle cx={53+i*52} cy="82" r="27" fill="#16a34a"/></g>))}<text x="160" y="24" textAnchor="middle" fontSize="12" fontWeight="900">{`${s} أشجار تمتص ${10*s} كجم سنويًا`}</text><text x="160" y="163" textAnchor="middle" fontSize="11" fontWeight="800">ثاني أكسيد الكربون من الهواء إلى النبات</text></svg>); }
      case 'bio_biodiversity': { const colors=['#16a34a','#2563eb','#dc2626','#f59e0b','#7c3aed','#0891b2']; return (<svg viewBox="0 0 320 175" className={`${box} bg-green-50`}>{Array.from({length:s},(_,i)=>(<rect key={i} x={30+i*(260/s)} y="55" width={260/s-4} height="62" rx="8" fill={colors[i]}/>))}<text x="160" y="30" textAnchor="middle" fontSize="12" fontWeight="900">{`${s} أنواع متساوية — كل نوع ${fmt(100/s)}٪`}</text><text x="160" y="150" textAnchor="middle" fontSize="11" fontWeight="800">تنوع أكثر يعني صمودًا أكبر</text></svg>); }
      case 'bio_behavior': { const rad=s*Math.PI/180; const ex=160+75*Math.sin(rad); const ey=135-75*Math.cos(rad); return (<svg viewBox="0 0 320 175" className={`${box} bg-amber-50`}><circle cx="160" cy="28" r="17" fill="#facc15"/><line x1="160" y1="135" x2="160" y2="48" stroke="#94a3b8" strokeWidth="3" strokeDasharray="6 4"/><line x1="160" y1="135" x2={ex} y2={ey} stroke="#d97706" strokeWidth="5"/><path d={`M ${ex} ${ey} l -12 2 l 6 11 z`} fill="#d97706"/><circle cx="160" cy="135" r="10" fill="#92400e"/><text x="160" y="166" textAnchor="middle" fontSize="11" fontWeight="800">{`زاوية الغذاء والرقصة ${s}° بالنسبة إلى الشمس`}</text></svg>); }
      case 'quant_cycles': { const days=['الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت','الأحد']; return (<svg viewBox="0 0 320 175" className={`${box} bg-white`}>{days.map((d,i)=>(<g key={d}><rect x={18+i*42} y="58" width="38" height="48" rx="8" fill={s%7===i?'#2563eb':'#e2e8f0'}/><text x={37+i*42} y="87" textAnchor="middle" fontSize="9" fontWeight="900" fill={s%7===i?'#fff':'#334155'}>{d}</text></g>))}<text x="160" y="32" textAnchor="middle" fontSize="12" fontWeight="900">{`بعد ${ar(s)} يومًا: ${days[s%7]}`}</text><text x="160" y="145" textAnchor="middle" fontSize="11" fontWeight="800">الدورة سبعة أيام</text></svg>); }
      case 'quant_trial': { const v=3*s+5; const w=Math.min(250,v*7); return (<svg viewBox="0 0 320 175" className={`${box} bg-white`}><rect x="35" y="58" width={w} height="34" rx="8" fill={v===26?'#16a34a':'#2563eb'}/><line x1="217" y1="42" x2="217" y2="112" stroke="#dc2626" strokeWidth="3" strokeDasharray="6 4"/><text x="217" y="34" textAnchor="middle" fontSize="11" fontWeight="900" fill="#b91c1c">الهدف ٢٦</text><text x="160" y="140" textAnchor="middle" fontSize="12" fontWeight="900">{`س = ${ar(s)} يعطي ${ar(v)}`}</text></svg>); }
      case 'quant_pythagoras': { const a=3*s*8.5; const b=4*s*8.5; const x0=150-b/2; const y0=140; return (<svg viewBox="0 0 320 175" className={`${box} bg-teal-50`}><path d={`M ${x0} ${y0} L ${x0+b} ${y0} L ${x0+b} ${y0-a} Z`} fill="#99f6e4" stroke="#0f766e" strokeWidth="3"/><rect x={x0+b-16} y={y0-16} width="16" height="16" fill="none" stroke="#0f766e" strokeWidth="2"/><text x="160" y="24" textAnchor="middle" fontSize="12" fontWeight="900">{`الضلعان ${ar(3*s)} و${ar(4*s)} — الوتر ${ar(5*s)}`}</text></svg>); }
      case 'phys_fluids': { const y=50+14*s; const len=6+4*s; return (<svg viewBox="0 0 320 175" className={`${box} bg-sky-50`}>
        <text x="160" y="22" textAnchor="middle" fontSize="12" fontWeight="900">{`ضغط الماء ${10*s} كيلوباسكال على عمق ${s} متر`}</text>
        <rect x="85" y="35" width="150" height="115" fill="#e0f2fe" stroke="#0369a1" strokeWidth="3"/>
        <rect x="85" y="50" width="150" height="100" fill="#38bdf8" opacity="0.55"/>
        <line x1="85" y1="50" x2="235" y2="50" stroke="#075985" strokeWidth="3"/>
        <line x1={160-len-14} y1={y} x2="148" y2={y} stroke="#dc2626" strokeWidth="5"/><path d={`M 160 ${y} l -12 -6 v 12 z`} fill="#dc2626"/>
        <line x1={160+len+14} y1={y} x2="172" y2={y} stroke="#dc2626" strokeWidth="5"/><path d={`M 160 ${y} l 12 -6 v 12 z`} fill="#dc2626"/>
        <line x1="160" y1={Math.max(54,y-len-14)} x2="160" y2={y-12} stroke="#dc2626" strokeWidth="5"/><path d={`M 160 ${y} l -6 -12 h 12 z`} fill="#dc2626"/>
        <line x1="160" y1={Math.min(146,y+len+14)} x2="160" y2={y+12} stroke="#dc2626" strokeWidth="5"/><path d={`M 160 ${y} l -6 12 h 12 z`} fill="#dc2626"/>
        <circle cx="160" cy={y} r="6" fill="#0f172a" stroke="#fff" strokeWidth="2"/>
        <line x1="255" y1="50" x2="255" y2={y} stroke="#334155" strokeWidth="2"/><line x1="248" y1="50" x2="262" y2="50" stroke="#334155" strokeWidth="2"/><line x1="248" y1={y} x2="262" y2={y} stroke="#334155" strokeWidth="2"/>
        <text x="282" y={(50+y)/2+4} textAnchor="middle" fontSize="11" fontWeight="900">{`العمق ${s} م`}</text>
        <text x="52" y="100" textAnchor="middle" fontSize="11" fontWeight="900">ماء</text>
        <text x="160" y="168" textAnchor="middle" fontSize="11" fontWeight="800">الضغط يؤثر في النقطة من كل الاتجاهات ويزيد مع العمق</text>
      </svg>); }
      case 'phys_bernoulli': { const dp=0.5*(s*s-4); const ax=205+30+s*6; return (<svg viewBox="0 0 320 175" className={`${box} bg-sky-50`}><path d="M20 55 L130 55 L190 75 L300 75 L300 105 L190 105 L130 125 L20 125 Z" fill="#bae6fd" stroke="#0369a1" strokeWidth="3"/><rect x="74" y="14" width="12" height="41" fill="none" stroke="#0369a1" strokeWidth="2"/><rect x="75" y="24" width="10" height="31" fill="#0284c7"/><rect x="234" y="14" width="12" height="61" fill="none" stroke="#0369a1" strokeWidth="2"/><rect x="235" y={24+dp*1.1} width="10" height={51-dp*1.1} fill="#0284c7"/><line x1="35" y1="90" x2="75" y2="90" stroke="#dc2626" strokeWidth="5"/><path d="M75 90 l -12 -7 v 14 z" fill="#dc2626"/><line x1="205" y1="90" x2={ax} y2="90" stroke="#dc2626" strokeWidth="5"/><path d={`M ${ax} 90 l -12 -7 v 14 z`} fill="#dc2626"/><text x="160" y="22" textAnchor="middle" fontSize="12" fontWeight="900">{`فرق الضغط ${fmt(dp)} كيلوباسكال`}</text><text x="75" y="148" textAnchor="middle" fontSize="11" fontWeight="900">واسع: 2 م/ث</text><text x="245" y="148" textAnchor="middle" fontSize="11" fontWeight="900">{`ضيق: ${s} م/ث`}</text><text x="308" y="167" textAnchor="start" fontSize="11" fontWeight="900">ضغط أقل</text><text x="12" y="167" textAnchor="end" fontSize="11" fontWeight="900">ضغط أكبر</text></svg>); }
      case 'phys_thermo': { const py=105-s*0.1; return (<svg viewBox="0 0 320 175" className={`${box} bg-orange-50`}>
        <text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">{`الطاقة الداخلية تزيد ${500-s} جول`}</text>
        <path d="M110 45 L110 135 L210 135 L210 45" fill="none" stroke="#9a3412" strokeWidth="3"/>
        <rect x="110" y={py+12} width="100" height={135-py-12} fill="#fdba74"/>
        <rect x="110" y={py} width="100" height="12" fill="#334155"/>
        <text x="160" y={py+10} textAnchor="middle" fontSize="9" fontWeight="900" fill="#fff">مكبس</text>
        <text x="160" y={(py+147)/2} textAnchor="middle" fontSize="12" fontWeight="900">غاز محصور</text>
        <line x1="160" y1={py} x2="160" y2="34" stroke="#334155" strokeWidth="5"/>
        <line x1="188" y1="58" x2="188" y2="36" stroke="#dc2626" strokeWidth="5"/><path d="M188 28 l -7 12 h 14 z" fill="#dc2626"/>
        <text x="252" y="48" textAnchor="middle" fontSize="11" fontWeight="900" fill="#b91c1c">{`شغل الغاز ${s} جول`}</text>
        <path d="M125 158 q 10 -20 20 0 q -10 8 -20 0 M155 160 q 10 -24 20 0 q -10 8 -20 0 M185 158 q 10 -20 20 0 q -10 8 -20 0" fill="#f97316"/>
        <text x="58" y="152" textAnchor="middle" fontSize="11" fontWeight="900">حرارة داخلة</text>
        <text x="262" y="152" textAnchor="middle" fontSize="11" fontWeight="900">500 جول</text>
      </svg>); }
      case 'phys_gas_expansion': { const v=s/100; const py=125-v*9; const fh=25+(s-300)*0.15; return (<svg viewBox="0 0 320 175" className={`${box} bg-rose-50`}><rect x="110" y="30" width="100" height="120" fill="#fff1f2" stroke="#9f1239" strokeWidth="3"/><rect x="110" y={py+10} width="100" height={150-py-10} fill="#fda4af"/><rect x="110" y={py} width="100" height="10" fill="#334155"/><line x1="160" y1={py} x2="160" y2="38" stroke="#334155" strokeWidth="5"/><rect x="48" y="35" width="12" height="105" rx="6" fill="#fff" stroke="#334155" strokeWidth="2"/><rect x="51" y={140-fh} width="6" height={fh} fill="#dc2626"/><circle cx="54" cy="148" r="11" fill="#dc2626"/><path d="M135 166 q 12 -18 25 0 q -12 7 -25 0 M165 166 q 12 -18 25 0 q -12 7 -25 0" fill="#f97316"/><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">الضغط ثابت والمكبس حر</text><text x="308" y="70" textAnchor="start" fontSize="11" fontWeight="900">{`الحجم ${fmt(v)} لتر`}</text><text x="308" y="120" textAnchor="start" fontSize="11" fontWeight="900">{`الحرارة ${s} كلفن`}</text></svg>); }
      case 'phys_waves': { const pts=Array.from({length:81},(_,i)=>`${20+i*3.5},${88-30*Math.sin(2*Math.PI*s*i/80)}`).join(' '); const wl=280/s; const cx1=20+wl/4; const cx2=cx1+wl; return (<svg viewBox="0 0 320 175" className={`${box} bg-indigo-50`}>
        <text x="160" y="24" textAnchor="middle" fontSize="12" fontWeight="900">{`التردد ${s} هرتز — السرعة 20 م/ث`}</text>
        <line x1="15" y1="88" x2="305" y2="88" stroke="#94a3b8" strokeWidth="2" strokeDasharray="6 4"/>
        <polyline points={pts} fill="none" stroke="#4f46e5" strokeWidth="4"/>
        <line x1={cx1} y1="58" x2={cx1} y2="142" stroke="#dc2626" strokeWidth="2" strokeDasharray="4 3"/>
        <line x1={cx2} y1="58" x2={cx2} y2="142" stroke="#dc2626" strokeWidth="2" strokeDasharray="4 3"/>
        <line x1={cx1} y1="140" x2={cx2} y2="140" stroke="#dc2626" strokeWidth="3"/>
        <line x1={cx1} y1="132" x2={cx1} y2="148" stroke="#dc2626" strokeWidth="3"/>
        <line x1={cx2} y1="132" x2={cx2} y2="148" stroke="#dc2626" strokeWidth="3"/>
        <text x={Math.max(112,(cx1+cx2)/2)} y="160" textAnchor="middle" fontSize="10" fontWeight="900" fill="#b91c1c">طول موجي واحد: قمة إلى القمة التالية</text>
        <text x="272" y="42" textAnchor="middle" fontSize="11" fontWeight="900">السعة ثابتة</text>
        <text x="160" y="172" textAnchor="middle" fontSize="11" fontWeight="900" fill="#3730a3">{`الطول الموجي ${fmt(20/s)} متر`}</text>
      </svg>); }
      case 'phys_sound': { const fp=640*320/(320-s); return (<svg viewBox="0 0 320 175" className={`${box} bg-cyan-50`}>{[1,2,3,4].map((i)=>(<circle key={i} cx={185-i*s*0.18} cy="88" r={i*22} fill="none" stroke="#0891b2" strokeWidth="3"/>))}<circle cx="185" cy="88" r="18" fill="#dc2626"/><text x="185" y="92" textAnchor="middle" fontSize="9" fontWeight="900" fill="#fff">مصدر</text><line x1="212" y1="55" x2="248" y2="55" stroke="#dc2626" strokeWidth="4"/><path d="M248 55 l -12 -6 v 12 z" fill="#dc2626"/><circle cx="290" cy="78" r="12" fill="#f59e0b"/><line x1="290" y1="90" x2="290" y2="128" stroke="#92400e" strokeWidth="5"/><text x="160" y="22" textAnchor="middle" fontSize="12" fontWeight="900">{`المسموع ${fmt(fp)} هرتز تقريبًا`}</text><text x="308" y="162" textAnchor="start" fontSize="11" fontWeight="900">أمام: متقاربة</text><text x="12" y="162" textAnchor="end" fontSize="11" fontWeight="900">خلف: متباعدة</text></svg>); }
      case 'phys_mirrors': { const rad=s*Math.PI/180; const dx=90*Math.sin(rad); const y=140-90*Math.cos(rad); const ax=38*Math.sin(rad); const ay=140-38*Math.cos(rad); const mx1=160+dx/2; const my=(140+y)/2; const mx2=160-dx/2; return (<svg viewBox="0 0 320 175" className={`${box} bg-slate-50`}>
        <rect x="55" y="140" width="210" height="8" fill="#475569"/>
        <line x1="160" y1="35" x2="160" y2="140" stroke="#64748b" strokeWidth="2" strokeDasharray="6 4"/>
        <line x1={160+dx} y1={y} x2="160" y2="140" stroke="#f59e0b" strokeWidth="4"/>
        <line x1="160" y1="140" x2={160-dx} y2={y} stroke="#2563eb" strokeWidth="4"/>
        <path d={`M ${mx1-Math.sin(rad)*10} ${my+Math.cos(rad)*10} l ${Math.sin(rad)*10-Math.cos(rad)*6} ${-Math.cos(rad)*10-Math.sin(rad)*6} l ${Math.cos(rad)*12} ${Math.sin(rad)*12} z`} fill="#b45309"/>
        <path d={`M ${mx2-Math.sin(rad)*10} ${my-Math.cos(rad)*10} l ${Math.sin(rad)*10+Math.cos(rad)*6} ${Math.cos(rad)*10-Math.sin(rad)*6} l ${-Math.cos(rad)*12} ${Math.sin(rad)*12} z`} fill="#1d4ed8"/>
        <circle cx={160+dx} cy={y} r="6" fill="#f59e0b"/><circle cx={160-dx} cy={y} r="6" fill="#2563eb"/>
        <path d={`M160 102 A38 38 0 0 1 ${160+ax} ${ay}`} fill="none" stroke="#b45309" strokeWidth="3"/>
        <path d={`M160 102 A38 38 0 0 0 ${160-ax} ${ay}`} fill="none" stroke="#1d4ed8" strokeWidth="3"/>
        <text x="160" y="22" textAnchor="middle" fontSize="12" fontWeight="900">الزاويتان من العمود المقام</text>
        <text x="268" y="58" textAnchor="middle" fontSize="11" fontWeight="900" fill="#b45309">{`سقوط ${s}°`}</text>
        <text x="52" y="58" textAnchor="middle" fontSize="11" fontWeight="900" fill="#1d4ed8">{`انعكاس ${s}°`}</text>
        <text x="160" y="167" textAnchor="middle" fontSize="11" fontWeight="900">مرآة مستوية</text>
      </svg>); }
      case 'phys_lenses': { const fx=140+s*4; const ey=90+1225/(s*4); return (<svg viewBox="0 0 320 175" className={`${box} bg-teal-50`}>
        <line x1="15" y1="90" x2="308" y2="90" stroke="#94a3b8" strokeWidth="2" strokeDasharray="6 4"/>
        <ellipse cx="140" cy="90" rx="18" ry="62" fill="#99f6e4" stroke="#0f766e" strokeWidth="3"/>
        <line x1="25" y1="55" x2="140" y2="55" stroke="#f59e0b" strokeWidth="4"/><path d="M92 55 l -12 -6 v 12 z" fill="#b45309"/>
        <line x1="140" y1="55" x2={fx} y2="90" stroke="#f59e0b" strokeWidth="4"/>
        <line x1={fx} y1="90" x2={fx+32} y2={ey} stroke="#f59e0b" strokeWidth="3"/>
        <line x1="25" y1="125" x2="140" y2="125" stroke="#f59e0b" strokeWidth="4"/><path d="M92 125 l -12 -6 v 12 z" fill="#b45309"/>
        <line x1="140" y1="125" x2={fx} y2="90" stroke="#f59e0b" strokeWidth="4"/>
        <line x1={fx} y1="90" x2={fx+32} y2={180-ey} stroke="#f59e0b" strokeWidth="3"/>
        <circle cx={fx} cy="90" r="6" fill="#dc2626" stroke="#fff" strokeWidth="2"/>
        <line x1="140" y1="150" x2={fx} y2="150" stroke="#dc2626" strokeWidth="3"/>
        <line x1="140" y1="143" x2="140" y2="157" stroke="#dc2626" strokeWidth="3"/>
        <line x1={fx} y1="143" x2={fx} y2="157" stroke="#dc2626" strokeWidth="3"/>
        <text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">{`عدسة محدبة: البعد البؤري ${s} سنتيمترًا`}</text>
        <text x="62" y="42" textAnchor="middle" fontSize="11" fontWeight="900">أشعة متوازية</text>
        <text x={fx} y="168" textAnchor="middle" fontSize="11" fontWeight="900" fill="#b91c1c">البؤرة</text>
      </svg>); }
      case 'phys_optics': { const di=10*s/(s-10); const m=di/s; const ox=170-s*3; const ix=170+di*3; const iy=95+32*m; return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`}>
        <line x1="15" y1="95" x2="308" y2="95" stroke="#94a3b8" strokeWidth="2" strokeDasharray="6 4"/>
        <ellipse cx="170" cy="95" rx="14" ry="58" fill="#ddd6fe" stroke="#7c3aed" strokeWidth="3"/>
        <line x1={ox} y1="63" x2="170" y2="63" stroke="#f59e0b" strokeWidth="3"/>
        <line x1="170" y1="63" x2={ix} y2={iy} stroke="#f59e0b" strokeWidth="3"/>
        <line x1={ox} y1="63" x2={ix} y2={iy} stroke="#0891b2" strokeWidth="3"/>
        <circle cx="170" cy="95" r="4" fill="#0e7490"/>
        <line x1={ox} y1="95" x2={ox} y2="70" stroke="#16a34a" strokeWidth="5"/>
        <path d={`M${ox} 63 l -7 11 h 14 z`} fill="#16a34a"/>
        <line x1={ix} y1="95" x2={ix} y2={iy-7} stroke="#dc2626" strokeWidth="5"/>
        <path d={`M${ix} ${iy} l -7 -11 h 14 z`} fill="#dc2626"/>
        <circle cx="140" cy="95" r="4" fill="#7c3aed"/><circle cx="200" cy="95" r="4" fill="#7c3aed"/>
        <text x="140" y="114" textAnchor="middle" fontSize="10" fontWeight="900" fill="#5b21b6">البؤرة</text>
        <text x="200" y="114" textAnchor="middle" fontSize="10" fontWeight="900" fill="#5b21b6">البؤرة</text>
        <text x="170" y="132" textAnchor="middle" fontSize="9" fontWeight="900" fill="#155e75">مركز العدسة</text>
        <text x="160" y="20" textAnchor="middle" fontSize="11" fontWeight="900">{`بعد الجسم ${s} سم — بعد الصورة ${fmt(di)} سم — التكبير ${fmt(m)}`}</text>
        <text x="272" y="42" textAnchor="middle" fontSize="11" fontWeight="900" fill="#b91c1c">صورة مقلوبة</text>
        <text x="48" y="42" textAnchor="middle" fontSize="11" fontWeight="900" fill="#15803d">جسم</text>
      </svg>); }
      case 'phys_interference': { const wave=(cy:number,amp:number,phase:number)=>Array.from({length:61},(_,i)=>`${15+i*3.83},${cy-amp*Math.sin(2*Math.PI*(3*i/60+phase))}`).join(' '); const amp=22*Math.cos(Math.PI*s); return (<svg viewBox="0 0 320 175" className={`${box} bg-fuchsia-50`}>
        <text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">{`فرق المسار ${fmt(s)} طول موجي`}</text>
        <line x1="15" y1="42" x2="245" y2="42" stroke="#cbd5e1" strokeWidth="2"/>
        <line x1="15" y1="82" x2="245" y2="82" stroke="#cbd5e1" strokeWidth="2"/>
        <line x1="15" y1="128" x2="245" y2="128" stroke="#cbd5e1" strokeWidth="2"/>
        <polyline points={wave(42,11,0)} fill="none" stroke="#2563eb" strokeWidth="3"/>
        <polyline points={wave(82,11,s)} fill="none" stroke="#dc2626" strokeWidth="3"/>
        <polyline points={wave(128,amp,s/2)} fill="none" stroke="#7c3aed" strokeWidth="4"/>
        <text x="278" y="46" textAnchor="middle" fontSize="11" fontWeight="900" fill="#1d4ed8">الموجة الأولى</text>
        <text x="278" y="86" textAnchor="middle" fontSize="11" fontWeight="900" fill="#b91c1c">الموجة الثانية</text>
        <text x="278" y="132" textAnchor="middle" fontSize="11" fontWeight="900" fill="#6d28d9">المحصلة</text>
        <text x="160" y="167" textAnchor="middle" fontSize="11" fontWeight="900">{Number.isInteger(s)?'تداخل بناء: سعة المحصلة مضاعفة':'تداخل هدام: سعة المحصلة صفر'}</text>
      </svg>); }
      case 'phys_coulomb': { const f=9/(s*s); const len=12+30/(s*s); const x1=160-(30+s*13); const x2=160+(30+s*13); return (<svg viewBox="0 0 320 175" className={`${box} bg-amber-50`}>
        <text x="160" y="24" textAnchor="middle" fontSize="12" fontWeight="900">{`قوة التنافر ${fmt(f)} مللي نيوتن`}</text>
        <line x1={x1-19} y1="85" x2={x1-19-len} y2="85" stroke="#dc2626" strokeWidth="6"/>
        <path d={`M ${x1-31-len} 85 l 14 -8 v 16 z`} fill="#dc2626"/>
        <line x1={x2+19} y1="85" x2={x2+19+len} y2="85" stroke="#dc2626" strokeWidth="6"/>
        <path d={`M ${x2+31+len} 85 l -14 -8 v 16 z`} fill="#dc2626"/>
        <text x={x1-25-len/2} y="66" textAnchor="middle" fontSize="10" fontWeight="900" fill="#b91c1c">تنافر</text>
        <text x={x2+25+len/2} y="66" textAnchor="middle" fontSize="10" fontWeight="900" fill="#b91c1c">تنافر</text>
        <circle cx={x1} cy="85" r="19" fill="#dc2626"/><circle cx={x2} cy="85" r="19" fill="#dc2626"/>
        <text x={x1} y="93" textAnchor="middle" fontSize="18" fontWeight="900" fill="#fff">+</text>
        <text x={x2} y="93" textAnchor="middle" fontSize="18" fontWeight="900" fill="#fff">+</text>
        <line x1={x1} y1="104" x2={x1} y2="138" stroke="#94a3b8" strokeWidth="2" strokeDasharray="4 3"/>
        <line x1={x2} y1="104" x2={x2} y2="138" stroke="#94a3b8" strokeWidth="2" strokeDasharray="4 3"/>
        <line x1={x1} y1="132" x2={x2} y2="132" stroke="#334155" strokeWidth="3"/>
        <line x1={x1} y1="125" x2={x1} y2="139" stroke="#334155" strokeWidth="3"/>
        <line x1={x2} y1="125" x2={x2} y2="139" stroke="#334155" strokeWidth="3"/>
        <text x="160" y="155" textAnchor="middle" fontSize="11" fontWeight="900">{`المسافة بين المركزين ${s} متر — كل شحنة 1 ميكروكولوم`}</text>
      </svg>); }
      case 'math_solids': { const p=15*s,dx=0.35*p,dy=-0.28*p,x0=82,y0=145; const idx=Array.from({length:s+1},(_,i)=>i); return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`} style={{direction:'ltr'}}>
        <text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">{`الحرف ${fmt(s)} سم — الحجم ${s**3} سم³`}</text>
        <polygon points={`${x0+p},${y0-p} ${x0+p+dx},${y0-p+dy} ${x0+p+dx},${y0+dy} ${x0+p},${y0}`} fill="#c4b5fd" stroke="#7c3aed" strokeWidth="2.5"/>
        <polygon points={`${x0},${y0-p} ${x0+dx},${y0-p+dy} ${x0+p+dx},${y0-p+dy} ${x0+p},${y0-p}`} fill="#ddd6fe" stroke="#7c3aed" strokeWidth="2.5"/>
        <rect x={x0} y={y0-p} width={p} height={p} fill="#ede9fe" stroke="#7c3aed" strokeWidth="2.5"/>
        {idx.map((i)=>(<g key={i} stroke="#7c3aed" strokeWidth="1.2" opacity="0.75">
          <line x1={x0+i*15} y1={y0-p} x2={x0+i*15} y2={y0}/><line x1={x0} y1={y0-i*15} x2={x0+p} y2={y0-i*15}/>
          <line x1={x0+i*15} y1={y0-p} x2={x0+i*15+dx} y2={y0-p+dy}/><line x1={x0+dx*i/s} y1={y0-p+dy*i/s} x2={x0+p+dx*i/s} y2={y0-p+dy*i/s}/>
          <line x1={x0+p} y1={y0-i*15} x2={x0+p+dx} y2={y0-i*15+dy}/><line x1={x0+p+dx*i/s} y1={y0-p+dy*i/s} x2={x0+p+dx*i/s} y2={y0+dy*i/s}/>
        </g>))}
        <text x="238" y="70" textAnchor="middle" fontSize="11" fontWeight="900" fill="#5b21b6">{`${s} × ${s} × ${s}`}</text>
        <text x="238" y="92" textAnchor="middle" fontSize="11" fontWeight="900" fill="#5b21b6">{`= ${s**3} مكعب وحدة`}</text>
        <text x="160" y="168" textAnchor="middle" fontSize="11" fontWeight="800">{`المساحة السطحية ${6*s*s} سم²`}</text>
      </svg>); }
      case 'math_transformations': { const ox=70,oy=140,u2=22; const tri=(dx:number)=>`${ox+(1+dx)*u2},${oy-u2} ${ox+(3+dx)*u2},${oy-u2} ${ox+(1+dx)*u2},${oy-3*u2}`; return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`}><line x1="45" y1={oy} x2="300" y2={oy} stroke="#334155" strokeWidth="2"/><line x1={ox} y1="20" x2={ox} y2="155" stroke="#334155" strokeWidth="2"/><polygon points={tri(0)} fill="#ddd6fe" stroke="#7c3aed" strokeWidth="3"/><polygon points={tri(s)} fill="#a7f3d0" stroke="#059669" strokeWidth="3"/><line x1={ox+u2} y1={oy-2*u2} x2={ox+(1+s)*u2} y2={oy-2*u2} stroke="#dc2626" strokeWidth="3" strokeDasharray="5 4"/><text x="185" y="22" textAnchor="middle" fontSize="12" fontWeight="900">{`إزاحة ${s} وحدات يمينًا`}</text><text x="185" y="168" textAnchor="middle" fontSize="11" fontWeight="800" style={L}>{`(1, 2) → (${1+s}, 2)`}</text></svg>); }
      case 'math_probability': { const pts=Array.from({length:s},(_,i)=>{const a=-Math.PI/2+i*2*Math.PI/s;return[160+52*Math.cos(a),88+52*Math.sin(a)];}); return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`}>{pts.map((p,i)=>pts.slice(i+1).map((q,j)=>(<line key={`${i}-${j}`} x1={p[0]} y1={p[1]} x2={q[0]} y2={q[1]} stroke="#a78bfa" strokeWidth="2"/>)))}{pts.map((p,i)=>(<circle key={i} cx={p[0]} cy={p[1]} r="9" fill="#7c3aed"/>))}<text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">{`${s} أشخاص`}</text><text x="160" y="168" textAnchor="middle" fontSize="11" fontWeight="800">{`المصافحات ${s*(s-1)/2}`}</text></svg>); }
      case 'math_polynomials': { const pts=Array.from({length:31},(_,i)=>-1.5+i*0.1).filter((x)=>Math.abs(s*x*x*x)<=3.9).map((x)=>`${160+62*x},${92-16*s*x*x*x}`).join(' '); return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`} style={{direction:'ltr'}}>
        <text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900" style={L}>{s===0?'f(x) = 0 : ليست تكعيبية':`f(x) = ${fmt(s)}x³ : الدرجة 3`}</text>
        <line x1="35" y1="92" x2="292" y2="92" stroke="#334155" strokeWidth="2"/><line x1="160" y1="26" x2="160" y2="152" stroke="#334155" strokeWidth="2"/>
        {[-1,0,1].map((k)=>(<text key={k} x={160+62*k} y="108" textAnchor="middle" fontSize="10" fontWeight="800" style={L}>{k}</text>))}
        {[-4,4].map((k)=>(<text key={k} x="150" y={96-16*k} textAnchor="end" fontSize="10" fontWeight="800" style={L}>{k}</text>))}
        <polyline points={pts} fill="none" stroke="#7c3aed" strokeWidth="3.5" strokeLinejoin="round"/>
        <text x="52" y={s>0?128:s<0?58:128} textAnchor="middle" fontSize="11" fontWeight="900" fill="#5b21b6" style={L}>{`x→−∞ : f→${s>0?'−∞':s<0?'+∞':'0'}`}</text>
        <text x="268" y={s>0?58:s<0?128:128} textAnchor="middle" fontSize="11" fontWeight="900" fill="#5b21b6" style={L}>{`x→+∞ : f→${s>0?'+∞':s<0?'−∞':'0'}`}</text>
        <text x="160" y="170" textAnchor="middle" fontSize="11" fontWeight="800">{s===0?'عند المعامل صفر تختفي الدرجة الثالثة':'طرفا التكعيبية متعاكسان دائمًا'}</text>
      </svg>); }
      case 'math_exp_log': { return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`} style={{direction:'ltr'}}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900" style={L}>{`log₂(2${sup(s)}) = ${fmt(s)}`}</text><line x1="35" y1="150" x2="300" y2="150" stroke="#334155" strokeWidth="3"/>{[1,2,3,4,5].map((e)=>(<g key={e}><rect x={45+(e-1)*52} y={150-3.2*2**e} width="34" height={3.2*2**e} fill={e===s?'#7c3aed':'#c4b5fd'} stroke="#7c3aed" strokeWidth="2"/><text x={62+(e-1)*52} y={142-3.2*2**e} textAnchor="middle" fontSize="11" fontWeight="900">{2**e}</text><text x={62+(e-1)*52} y="166" textAnchor="middle" fontSize="11" fontWeight="800" style={L}>{`2${sup(e)}`}</text></g>))}</svg>); }
      case 'math_matrices': { const cell=(x:number,y:number,v:string,hot:boolean)=>(<g><rect x={x} y={y} width="58" height="44" rx="8" fill={hot?'#ddd6fe':'#fff'} stroke="#7c3aed" strokeWidth="2"/><text x={x+29} y={y+29} textAnchor="middle" fontSize="16" fontWeight="900">{v}</text></g>); return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`}>{cell(95,38,String(s),true)}{cell(165,38,'1',false)}{cell(95,92,'2',false)}{cell(165,92,'3',true)}<path d="M82 32 L72 32 L72 142 L82 142 M238 32 L248 32 L248 142 L238 142" fill="none" stroke="#334155" strokeWidth="4"/><text x="160" y="22" textAnchor="middle" fontSize="12" fontWeight="900">القطر الرئيس مظلل</text><text x="160" y="166" textAnchor="middle" fontSize="11" fontWeight="800" style={L}>{`det = ${s}×3 - 1×2 = ${3*s-2}`}</text></svg>); }
      case 'math_trig_identities': { const a=s*Math.PI/180,px=160+58*Math.cos(a),py=92-58*Math.sin(a); return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`}><circle cx="160" cy="92" r="58" fill="#ede9fe" stroke="#7c3aed" strokeWidth="3"/><line x1="90" y1="92" x2="230" y2="92" stroke="#334155" strokeWidth="2"/><line x1="160" y1="25" x2="160" y2="158" stroke="#334155" strokeWidth="2"/><line x1="160" y1="92" x2={px} y2={py} stroke="#dc2626" strokeWidth="3"/><line x1={px} y1={py} x2={px} y2="92" stroke="#059669" strokeWidth="3" strokeDasharray="5 4"/><line x1="160" y1="92" x2={px} y2="92" stroke="#2563eb" strokeWidth="4"/><circle cx={px} cy={py} r="6" fill="#dc2626"/><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900" style={L}>{`θ = ${s}°`}</text><text x="160" y="170" textAnchor="middle" fontSize="11" fontWeight="800" style={L}>sin²θ + cos²θ = 1</text></svg>); }
      case 'math_sine_law': { const r=7*s,ax=160-r,bx=160+r/2,by=92-0.866*r,cx=160+r; const u1=[(ax-bx)/(1.732*r),(92-by)/(1.732*r)],u2=[(cx-bx)/r,(92-by)/r]; const q1=[bx+14*u1[0],by+14*u1[1]],q2=[bx+14*u1[0]+14*u2[0],by+14*u1[1]+14*u2[1]],q3=[bx+14*u2[0],by+14*u2[1]]; return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`} style={{direction:'ltr'}}>
        <circle cx="160" cy="92" r={r} fill="#ede9fe" stroke="#7c3aed" strokeWidth="3"/>
        <polygon points={`${ax},92 ${bx},${by} ${cx},92`} fill="rgba(167,139,250,0.35)" stroke="#7c3aed" strokeWidth="3"/>
        <path d={`M ${ax+24} 92 A24 24 0 0 0 ${ax+20.8} 80`} fill="none" stroke="#dc2626" strokeWidth="3"/>
        <path d={`M ${q1[0]} ${q1[1]} L ${q2[0]} ${q2[1]} L ${q3[0]} ${q3[1]}`} fill="none" stroke="#059669" strokeWidth="2.5"/>
        <line x1="160" y1="92" x2={cx} y2="92" stroke="#dc2626" strokeWidth="3"/><circle cx="160" cy="92" r="4" fill="#dc2626"/>
        <text x={ax+30} y="86" fontSize="11" fontWeight="900" fill="#991b1b" stroke="#ffffff" strokeWidth="3" paintOrder="stroke" style={L}>A=30°</text>
        <text x={Math.min(292,(bx+cx)/2+24)} y={(by+92)/2-12} textAnchor="middle" fontSize="11" fontWeight="900" style={L}>{`a=${fmt(s)}`}</text>
        <text x={160+r/2} y="82" textAnchor="middle" fontSize="10" fontWeight="900" fill="#991b1b" stroke="#ffffff" strokeWidth="3" paintOrder="stroke" style={L}>{`R=${fmt(s)}`}</text>
        <text x="160" y="122" textAnchor="middle" fontSize="11" fontWeight="900" style={L}>{`b = 2R = ${fmt(2*s)}`}</text>
        <text x="160" y="170" textAnchor="middle" fontSize="11" fontWeight="800">الضلع المقابل لزاوية 30° يساوي نصف قطر الدائرة المحيطة</text>
      </svg>); }
      case 'math_circular_functions': { const pts=Array.from({length:37},(_,i)=>{const d=i*10;return `${40+d*250/360},${92-42*Math.sin(d*Math.PI/180)}`;}).join(' '); const px=40+s*250/360,py=92-42*Math.sin(s*Math.PI/180); return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`}><line x1="35" y1="92" x2="300" y2="92" stroke="#334155" strokeWidth="2"/><line x1="40" y1="30" x2="40" y2="150" stroke="#334155" strokeWidth="2"/><polyline points={pts} fill="none" stroke="#7c3aed" strokeWidth="3"/><circle cx={px} cy={py} r="7" fill="#dc2626"/><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900" style={L}>{`y = sin x , x = ${s}°`}</text>{[0,90,180,270,360].map((d)=>(<text key={d} x={40+d*250/360} y="166" textAnchor="middle" fontSize="10" fontWeight="800">{d}°</text>))}</svg>); }
      case 'math_trig_equations': { const a=s*Math.PI/180,px=160+52*Math.cos(a),py=88-52*Math.sin(a),cv=Math.cos(a); return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`} style={{direction:'ltr'}}>
        <text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">حل المعادلة cos x = 0 في [0°, 360°)</text>
        <circle cx="160" cy="88" r="52" fill="#ede9fe" stroke="#7c3aed" strokeWidth="3"/>
        <line x1="88" y1="88" x2="232" y2="88" stroke="#334155" strokeWidth="2"/><line x1="160" y1="24" x2="160" y2="152" stroke="#334155" strokeWidth="2"/>
        <line x1={px} y1="88" x2={px} y2={py} stroke="#059669" strokeWidth="3" strokeDasharray="5 4"/>
        <line x1="160" y1="88" x2={px} y2={py} stroke="#dc2626" strokeWidth="3"/>
        <circle cx="160" cy="36" r="8" fill="#059669" stroke="#ffffff" strokeWidth="2"/><circle cx="160" cy="140" r="8" fill="#059669" stroke="#ffffff" strokeWidth="2"/>
        <text x="174" y="40" fontSize="11" fontWeight="900" fill="#047857" style={L}>90°</text>
        <text x="174" y="144" fontSize="11" fontWeight="900" fill="#047857" style={L}>270°</text>
        <circle cx={px} cy={py} r="6" fill="#dc2626" stroke="#ffffff" strokeWidth="2"/>
        <text x={Math.min(278,Math.max(42,px))} y={py<80?py-12:py+22} textAnchor="middle" fontSize="11" fontWeight="900" fill="#991b1b" stroke="#ffffff" strokeWidth="3" paintOrder="stroke" style={L}>{`${fmt(s)}°`}</text>
        <text x="160" y="170" textAnchor="middle" fontSize="12" fontWeight="900" style={L}>{`cos ${fmt(s)}° = ${fmt(cv)}${Math.abs(cv)<0.01?'  ✓ حل':''}`}</text>
      </svg>); }
      case 'math_conics': { const pts=Array.from({length:21},(_,i)=>{const t=-5+i*0.5;return `${90+12*t*t/(4*s)},${92+12*t}`;}).join(' '); return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`} style={{direction:'ltr'}}>
        <line x1="24" y1="92" x2="300" y2="92" stroke="#334155" strokeWidth="2"/><line x1="90" y1="24" x2="90" y2="158" stroke="#94a3b8" strokeWidth="2"/>
        <polyline points={pts} fill="none" stroke="#7c3aed" strokeWidth="3.5" strokeLinejoin="round"/>
        <line x1={90-12*s} y1="30" x2={90-12*s} y2="155" stroke="#059669" strokeWidth="3" strokeDasharray="6 4"/>
        <line x1="90" y1="104" x2={90+12*s} y2="104" stroke="#dc2626" strokeWidth="3"/><line x1="90" y1="99" x2="90" y2="109" stroke="#dc2626" strokeWidth="2"/><line x1={90+12*s} y1="99" x2={90+12*s} y2="109" stroke="#dc2626" strokeWidth="2"/>
        <circle cx="90" cy="92" r="5" fill="#334155"/><circle cx={90+12*s} cy="92" r="6" fill="#dc2626"/>
        <text x="84" y="84" textAnchor="end" fontSize="10" fontWeight="900" style={L}>(0, 0)</text>
        <text x={124+12*s} y="76" textAnchor="middle" fontSize="11" fontWeight="900" fill="#991b1b">{`البؤرة (${fmt(s)}, 0)`}</text>
        <text x={Math.max(28,86-12*s)} y="24" textAnchor="middle" fontSize="11" fontWeight="900" fill="#047857">الدليل</text>
        <text x={90+6*s} y="120" textAnchor="middle" fontSize="10" fontWeight="900" fill="#991b1b" style={L}>{`p=${fmt(s)}`}</text>
        <text x="228" y="168" textAnchor="middle" fontSize="11" fontWeight="800" style={L}>{`y² = ${4*s}x`}</text>
        <text x="228" y="42" textAnchor="middle" fontSize="10" fontWeight="800" fill="#475569">الرأس عند الأصل</text>
      </svg>); }
      case 'chem_vsepr': { const pts=s===2?[[65,92],[255,92]]:s===3?[[160,50],[72,128],[248,128]]:[[70,64],[250,64],[160,142],[160,48]]; return (<svg viewBox="0 0 320 175" className={`${box} bg-pink-50`}>{s===4?(<><line x1="160" y1="92" x2="70" y2="60" stroke="#9d174d" strokeWidth="4"/><line x1="160" y1="92" x2="250" y2="60" stroke="#9d174d" strokeWidth="4"/><polygon points="160,92 146,146 174,146" fill="#9d174d"/><line x1="160" y1="92" x2="160" y2="42" stroke="#9d174d" strokeWidth="4" strokeDasharray="3 6"/><text x="192" y="130" fontSize="9" fontWeight="800" fill="#831843">نحوك</text><text x="184" y="44" fontSize="9" fontWeight="800" fill="#831843">بعيدًا عنك</text></>):pts.map((p,i)=>(<line key={i} x1="160" y1="92" x2={p[0]} y2={p[1]} stroke="#9d174d" strokeWidth="4"/>))}{pts.map((p,i)=>(<circle key={i} cx={p[0]} cy={p[1]} r="19" fill="#f9a8d4" stroke="#9d174d" strokeWidth="2"/>))}<circle cx="160" cy="92" r="24" fill="#be185d"/><text x="160" y="97" textAnchor="middle" fontSize="11" fontWeight="900" fill="#fff">مركزية</text><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">{s===2?'خطي — 180°':s===3?'مثلث مستوٍ — 120°':'رباعي الأوجه — 109.5°'}</text></svg>); }
      case 'chem_equilibrium': { const left=[[70,70],[105,60],[70,105],[105,112],[88,86],[125,82],[58,128],[128,128]].slice(0,9-s); const right=[[205,62],[240,58],[272,70],[205,100],[240,96],[272,108],[222,128],[258,130]].slice(0,s+2); return (<svg viewBox="0 0 320 175" className={`${box} bg-pink-50`}><rect x="35" y="38" width="250" height="108" rx="14" fill="#fff" stroke="#9d174d" strokeWidth="2"/><line x1="160" y1="42" x2="160" y2="142" stroke="#f9a8d4" strokeWidth="2" strokeDasharray="5 4"/>{left.map((p,i)=>(<circle key={i} cx={p[0]} cy={p[1]} r="11" fill="#38bdf8"/>))}{right.map((p,i)=>(<circle key={i} cx={p[0]} cy={p[1]} r="12" fill="#22c55e"/>))}<text x="160" y="24" textAnchor="middle" fontSize="12" fontWeight="900">{`الضغط ${s} — نحو الأمونيا`}</text><text x="97" y="164" textAnchor="middle" fontSize="11" fontWeight="900">متفاعلات غازية</text><text x="238" y="164" textAnchor="middle" fontSize="11" fontWeight="900">أمونيا</text><text x="160" y="92" textAnchor="middle" fontSize="18" fontWeight="900" fill="#9d174d">⇌</text></svg>); }
      case 'chem_titration': { const cx=55+s*4.6; const cy=125-83/(1+Math.exp(-(s-25)/3)); return (<svg viewBox="0 0 320 175" className={`${box} bg-pink-50`}><line x1="55" y1="140" x2="292" y2="140" stroke="#334155" strokeWidth="2"/><line x1="55" y1="140" x2="55" y2="30" stroke="#334155" strokeWidth="2"/><path d="M55 125 C145 125 162 122 170 84 C178 47 205 43 288 41" fill="none" stroke="#be185d" strokeWidth="4"/><line x1="170" y1="35" x2="170" y2="140" stroke="#16a34a" strokeWidth="2" strokeDasharray="6 4"/><circle cx={cx} cy={cy} r="8" fill="#f59e0b" stroke="#92400e" strokeWidth="2"/><text x="170" y="24" textAnchor="middle" fontSize="12" fontWeight="900" fill="#15803d">التكافؤ 25 مل</text><text x="42" y="36" textAnchor="middle" fontSize="11" fontWeight="900">pH</text><text x="215" y="164" textAnchor="middle" fontSize="11" fontWeight="900">حجم القاعدة المضافة</text><text x="92" y="164" textAnchor="middle" fontSize="11" fontWeight="900">{`${s} مل`}</text></svg>); }
      case 'chem_analysis': { const h=72-(s-10)*2.4; return (<svg viewBox="0 0 320 175" className={`${box} bg-pink-50`}><rect x="146" y="18" width="28" height="92" rx="6" fill="#fff" stroke="#334155" strokeWidth="3"/><rect x="150" y={106-h} width="20" height={h} fill="#38bdf8"/><path d="M160 110 L160 124 M138 124 L182 124 L198 158 L122 158 Z" fill="#fdf2f8" stroke="#9d174d" strokeWidth="3"/><path d="M132 146 L188 146 L198 158 L122 158 Z" fill="#f9a8d4"/><text x="160" y="14" textAnchor="middle" fontSize="11" fontWeight="900">سحاحة</text><text x="82" y="82" textAnchor="middle" fontSize="12" fontWeight="900">{`استهلك ${s} مل`}</text><text x="242" y="82" textAnchor="middle" fontSize="12" fontWeight="900">{`التركيز ${fmt(0.5*s/25)}`}</text><text x="160" y="171" textAnchor="middle" fontSize="11" fontWeight="900">عينة حمض 25 مل</text></svg>); }
      case 'chem_thermochem': { const w=24+s*0.11; return (<svg viewBox="0 0 320 175" className={`${box} bg-pink-50`}><line x1="205" y1="35" x2="205" y2="140" stroke="#334155" strokeWidth="3"/><rect x="125" y="48" width="80" height="24" rx="6" fill="#38bdf8"/><rect x={205-w} y="88" width={w} height="24" rx="6" fill="#22c55e"/><text x="160" y="24" textAnchor="middle" fontSize="12" fontWeight="900">{`الطاقة الحرة ${fmt(-100-0.2*s)} كيلوجول`}</text><text x="82" y="64" textAnchor="middle" fontSize="11" fontWeight="900">الإنثالبي سالب</text><text x="82" y="104" textAnchor="middle" fontSize="11" fontWeight="900">أثر الإنتروبي</text><text x="238" y="82" textAnchor="middle" fontSize="11" fontWeight="900">الصفر</text><text x="160" y="162" textAnchor="middle" fontSize="12" fontWeight="900" fill="#15803d">تلقائي — أكثر سالبية مع الحرارة</text></svg>); }
      case 'chem_heat_reactions': { const rx=14+5*s; const ry=20+5*s; return (<svg viewBox="0 0 320 175" className={`${box} bg-orange-50`}><rect x="102" y="28" width="116" height="72" rx="8" fill="#fff" stroke="#334155" strokeWidth="3"/><rect x="106" y="62" width="108" height="34" fill="#7dd3fc"/><ellipse cx="160" cy={138-ry/2} rx={rx} ry={ry} fill="#f97316"/><ellipse cx="160" cy={142-ry/3} rx={rx/2} ry={ry/2} fill="#facc15"/><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">{`${s} مول — يطلق ${890*s} كيلوجول`}</text><text x="160" y="52" textAnchor="middle" fontSize="11" fontWeight="900">ماء المسعر يسخن</text><text x="160" y="169" textAnchor="middle" fontSize="11" fontWeight="900">احتراق الميثان طارد للحرارة</text></svg>); }
      case 'chem_redox': { const dots=[[205,70],[235,92],[205,116],[238,128],[178,88]].slice(0,6-s); return (<svg viewBox="0 0 320 175" className={`${box} bg-sky-50`}><rect x="62" y="42" width="196" height="108" rx="10" fill="#dbeafe" stroke="#0369a1" strokeWidth="3"/><rect x="102" y="30" width="26" height="112" fill="#94a3b8" stroke="#475569" strokeWidth="2"/><rect x={128} y="52" width={4+3*s} height="90" fill="#f97316"/>{dots.map((p,i)=>(<circle key={i} cx={p[0]} cy={p[1]} r="10" fill="#2563eb"/>))}<text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">{`إلكترونات منقولة ${2*s} مول`}</text><text x="115" y="164" textAnchor="middle" fontSize="11" fontWeight="900">زنك يتأكسد</text><text x="222" y="164" textAnchor="middle" fontSize="11" fontWeight="900">أيونات نحاس تختزل</text></svg>); }
      case 'chem_galvanic': { const znW=16-s; const cuW=10+s*2; return (<svg viewBox="0 0 320 175" className={`${box} bg-pink-50`}><text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">خلية جلفانية: طاقة كيميائية إلى كهربائية</text><path d="M52 62 L58 142 Q59 150 68 150 L128 150 Q137 150 138 142 L144 62" fill="#fef3c7" fillOpacity="0.8" stroke="#334155" strokeWidth="3"/><path d="M176 62 L182 142 Q183 150 192 150 L252 150 Q261 150 262 142 L268 62" fill="#dbeafe" fillOpacity="0.8" stroke="#334155" strokeWidth="3"/><rect x={98-znW/2} y="48" width={znW} height="92" fill="#64748b"/><rect x={222-cuW/2} y="48" width={cuW} height="92" fill="#b45309"/><text x="76" y="44" textAnchor="middle" fontSize="11" fontWeight="900" style={L}>Zn</text><text x="244" y="44" textAnchor="middle" fontSize="11" fontWeight="900" style={L}>Cu</text><path d="M98 48 L98 34 L222 34 L222 48" fill="none" stroke="#334155" strokeWidth="3"/><circle cx="160" cy="34" r="13" fill="#fde047" stroke="#ca8a04" strokeWidth="2"/><path d="M153 34 L160 27 L167 34 M153 40 L160 33 L167 40" fill="none" stroke="#92400e" strokeWidth="2"/><path d="M118 34 L136 34" stroke="#dc2626" strokeWidth="3"/><polygon points="142,34 130,29 130,39" fill="#dc2626"/><text x="160" y="58" textAnchor="middle" fontSize="9" fontWeight="800">إلكترونات في السلك</text><path d="M128 78 Q160 58 192 78 L192 92 Q160 72 128 92 Z" fill="#e0e7ff" stroke="#6366f1" strokeWidth="2"/><text x="160" y="112" textAnchor="middle" fontSize="10" fontWeight="900" fill="#3730a3">قنطرة ملحية: أيونات</text><text x="98" y="166" textAnchor="middle" fontSize="11" fontWeight="900">مصعد سالب: أكسدة</text><text x="222" y="166" textAnchor="middle" fontSize="11" fontWeight="900">مهبط موجب: اختزال</text><text x="160" y="130" textAnchor="middle" fontSize="11" fontWeight="900" fill="#9d174d">{`التيار ${s} أمبير`}</text></svg>); }case 'chem_electrochem': { const cells=Array.from({length:s},(_,i)=>160-(s-1)*23+i*46); return (<svg viewBox="0 0 320 175" className={`${box} bg-yellow-50`}><circle cx="160" cy="52" r={18+3*s} fill="#fde047" opacity={0.35+0.11*s}/><circle cx="160" cy="52" r="17" fill="#fef9c3" stroke="#ca8a04" strokeWidth="3"/><path d="M148 84 L148 104 L58 104 M172 84 L172 104 L262 104" fill="none" stroke="#334155" strokeWidth="3"/>{cells.map((x,i)=>(<g key={i}><rect x={x-19} y="104" width="38" height="42" rx="6" fill="#f9a8d4" stroke="#9d174d" strokeWidth="2"/><text x={x} y="130" textAnchor="middle" fontSize="10" fontWeight="900">1.10</text></g>))}<text x="160" y="22" textAnchor="middle" fontSize="12" fontWeight="900">{`${s} خلايا على التوالي — ${fmt(1.1*s)} فولت`}</text><text x="160" y="166" textAnchor="middle" fontSize="11" fontWeight="900">جهود الخلايا تجمع على التوالي</text></svg>); }
      case 'chem_organic_intro': { const pts=Array.from({length:s},(_,i)=>({x:160-(s-1)*22+i*44,y:i%2?108:78})); return (<svg viewBox="0 0 320 175" className={`${box} bg-pink-50`}>{pts.slice(1).map((p,i)=>(<line key={i} x1={pts[i].x} y1={pts[i].y} x2={p.x} y2={p.y} stroke="#9d174d" strokeWidth="5"/>))}{pts.map((p,i)=>(<g key={i}><circle cx={p.x} cy={p.y} r="19" fill="#be185d"/><text x={p.x} y={p.y+5} textAnchor="middle" fontSize="13" fontWeight="900" fill="#fff">C</text></g>))}<text x="160" y="28" textAnchor="middle" fontSize="14" fontWeight="900" style={L}>{s===1?'CH4':`C${s}H${2*s+2}`}</text><text x="160" y="158" textAnchor="middle" fontSize="12" fontWeight="900">ألكان مشبع بروابط أحادية</text></svg>); }
      case 'chem_functional_groups': { const g=['-OH','-COOH','-NH₂','-CHO'][s-1]; const fam=['الكحولات','الأحماض الكربوكسيلية','الأمينات','الألدهيدات'][s-1]; const ex=['الإيثانول CH3CH2OH','حمض الأسيتيك CH3COOH','الميثيل أمين CH3NH2','الأسيتالدهيد CH3CHO'][s-1]; const carbons=s===1?[[92,92],[142,72]]:[[118,82]]; return (<svg viewBox="0 0 320 175" className={`${box} bg-pink-50`}>{carbons.length>1?<line x1="92" y1="92" x2="142" y2="72" stroke="#9d174d" strokeWidth="5"/>:null}<line x1={carbons[carbons.length-1][0]} y1={carbons[carbons.length-1][1]} x2="196" y2="92" stroke="#9d174d" strokeWidth="5"/>{carbons.map((p,i)=>(<g key={i}><circle cx={p[0]} cy={p[1]} r="19" fill="#be185d"/><text x={p[0]} y={p[1]+5} textAnchor="middle" fontSize="13" fontWeight="900" fill="#fff" style={L}>C</text></g>))}<rect x="196" y="62" width="92" height="60" rx="12" fill="#fde047" stroke="#ca8a04" strokeWidth="3"/><text x="242" y="99" textAnchor="middle" fontSize="17" fontWeight="900" style={L}>{g}</text><text x="160" y="28" textAnchor="middle" fontSize="13" fontWeight="900">{fam}</text><text x="160" y="146" textAnchor="middle" fontSize="11" fontWeight="900">المجموعة المظللة تحدد العائلة</text><text x="160" y="164" textAnchor="middle" fontSize="11" fontWeight="800" fill="#9d174d"><tspan>مثال: </tspan><tspan style={L}>{ex}</tspan></text></svg>); }case 'bio_mendel': { const bx=70+s*3.6; return (<svg viewBox="0 0 320 175" className={`${box} bg-lime-50`}><text x="160" y="22" textAnchor="middle" fontSize="12" fontWeight="900">جينان مرتبطان على كروموسوم واحد</text><rect x="35" y="58" width="250" height="20" rx="10" fill="#bbf7d0" stroke="#16a34a" strokeWidth="2"/><rect x="35" y="105" width="250" height="20" rx="10" fill="#dbeafe" stroke="#2563eb" strokeWidth="2"/><line x1={(70+bx)/2-14} y1="78" x2={(70+bx)/2+14} y2="105" stroke="#dc2626" strokeWidth="3"/><line x1={(70+bx)/2+14} y1="78" x2={(70+bx)/2-14} y2="105" stroke="#dc2626" strokeWidth="3"/><circle cx="70" cy="68" r="10" fill="#16a34a"/><circle cx={bx} cy="68" r="10" fill="#f59e0b"/><circle cx="70" cy="115" r="10" fill="#2563eb"/><circle cx={bx} cy="115" r="10" fill="#7c3aed"/><text x="70" y="48" textAnchor="middle" fontSize="11" fontWeight="900" style={L}>A</text><text x={bx} y="48" textAnchor="middle" fontSize="11" fontWeight="900" style={L}>B</text><text x="160" y="152" textAnchor="middle" fontSize="11" fontWeight="900">{`المسافة ${s} — مؤتلفات متوقعة ${s} من 100`}</text><text x="160" y="168" textAnchor="middle" fontSize="10" fontWeight="700">العلامة الحمراء موضع عبور محتمل</text></svg>); }
      case 'bio_dna': { const pairs=[['A','T'],['T','A'],['G','C'],['C','G'],['A','T']]; const n=s/100; return (<svg viewBox="0 0 320 175" className={`${box} bg-lime-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">قواعد متكاملة ومتعاكسة الاتجاه</text><polygon points="160,28 148,44 172,44" fill="#dc2626"/><path d="M35 62 Q85 42 135 62 T235 62 T300 58" fill="none" stroke="#16a34a" strokeWidth="4"/><path d="M35 118 Q85 138 135 118 T235 118 T300 122" fill="none" stroke="#2563eb" strokeWidth="4"/>{pairs.slice(0,n).map((p,i)=>(<g key={i}><line x1={160+(i-(n-1)/2)*48} y1="62" x2={160+(i-(n-1)/2)*48} y2="118" stroke="#94a3b8" strokeWidth="3"/><circle cx={160+(i-(n-1)/2)*48} cy="62" r="13" fill="#16a34a"/><circle cx={160+(i-(n-1)/2)*48} cy="118" r="13" fill="#2563eb"/><text x={160+(i-(n-1)/2)*48} y="67" textAnchor="middle" fontSize="11" fontWeight="900" fill="#fff" style={L}>{p[0]}</text><text x={160+(i-(n-1)/2)*48} y="123" textAnchor="middle" fontSize="11" fontWeight="900" fill="#fff" style={L}>{p[1]}</text></g>))}<text x="160" y="152" textAnchor="middle" fontSize="11" fontWeight="900">{`الطول ${s} زوج قواعد — النيوكليوتيدات ${2*s}`}</text><text x="160" y="168" textAnchor="middle" fontSize="10" fontWeight="700">المثلث الأحمر إنزيم قطع عند موقع محدد</text></svg>); }
      case 'bio_mutations': { const shift=s%3!==0; const after=[['AUG','UUG','GCA','AA.'],['AUG','UGG','CAA','A..'],['AUG','GGC','AAA','---'],['AUG','GCA','AA.','---'],['AUG','CAA','A..','---'],['AUG','AAA','---','---']][s-1]; return (<svg viewBox="0 0 320 175" className={`${box} bg-lime-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">حذف قواعد وإطار قراءة الكودونات</text>{Array.from({length:s},(_,i)=>(<g key={i}><rect x={118+i*16} y="28" width="12" height="12" fill="#dc2626"/><line x1={118+i*16} y1="28" x2={130+i*16} y2="40" stroke="#fff" strokeWidth="2"/></g>))}{['AUG','UUU','GGC','AAA'].map((c,i)=>(<g key={c}><rect x={28+i*68} y="50" width="60" height="30" rx="7" fill="#dbeafe" stroke="#2563eb" strokeWidth="2"/><text x={58+i*68} y="70" textAnchor="middle" fontSize="12" fontWeight="900" style={L}>{c}</text></g>))}{after.map((c,i)=>(<g key={i}><rect x={28+i*68+(shift?14:0)} y="98" width="60" height="30" rx="7" fill={shift?'#fee2e2':'#dcfce7'} stroke={shift?'#dc2626':'#16a34a'} strokeWidth="2"/><text x={58+i*68+(shift?14:0)} y="118" textAnchor="middle" fontSize="12" fontWeight="900" style={L}>{c}</text></g>))}<text x="160" y="150" textAnchor="middle" fontSize="11" fontWeight="900">{`حذف ${s} قواعد — ${shift?'إزاحة إطار القراءة':'لا إزاحة للإطار'}`}</text><text x="160" y="167" textAnchor="middle" fontSize="10" fontWeight="700">الصف العلوي قبل الحذف والسفلي بعده</text></svg>); }
      case 'bio_evolution': { const pts=[[112,52],[208,52],[108,86],[212,86],[118,120],[202,120],[138,38],[182,38],[132,142],[188,142]]; const dark=Math.round((20+1.5*s)/10); return (<svg viewBox="0 0 320 175" className={`${box} bg-lime-50`}><rect x="145" y="28" width="30" height="122" rx="10" fill="#92400e"/><path d="M160 28 L118 8 M160 28 L205 8" stroke="#92400e" strokeWidth="7" strokeLinecap="round"/>{pts.map((p,i)=>(<g key={i}><ellipse cx={p[0]-11} cy={p[1]} rx="14" ry="8" fill={i<dark?'#334155':'#e2e8f0'} stroke="#64748b" transform={`rotate(-25 ${p[0]-11} ${p[1]})`}/><ellipse cx={p[0]+11} cy={p[1]} rx="14" ry="8" fill={i<dark?'#334155':'#e2e8f0'} stroke="#64748b" transform={`rotate(25 ${p[0]+11} ${p[1]})`}/><ellipse cx={p[0]} cy={p[1]} rx="4" ry="10" fill="#78350f"/></g>))}<text x="160" y="167" textAnchor="middle" fontSize="11" fontWeight="900">{`بعد ${s} أجيال: الداكنة ${fmt(20+1.5*s)}٪ تقريبًا`}</text></svg>); }
      case 'bio_classification': { const ranks=['مملكة الحيوان','شعبة الحبليات','طائفة الثدييات','رتبة الرئيسيات','فصيلة الإنسانية','جنس الإنسان']; return (<svg viewBox="0 0 320 175" className={`${box} bg-lime-50`}><text x="160" y="18" textAnchor="middle" fontSize="11" fontWeight="900">من الأعم إلى الأخص — تصنيف الإنسان</text>{ranks.map((r,i)=>(<g key={r}><rect x={22+i*17} y={28+i*20} width={276-i*34} height="18" rx="8" fill={s===i+1?'#16a34a':'#dcfce7'} stroke="#65a30d" strokeWidth="1.5"/>{s===i+1?<text x="160" y={42+i*20} textAnchor="middle" fontSize="11" fontWeight="900" fill="#fff">{r}</text>:null}</g>))}<text x="160" y="166" textAnchor="middle" fontSize="10" fontWeight="800">الفيروس خارج الهرم: لا خلية ولا أيض مستقل</text></svg>); }
      case 'bio_bacteria': { const n=2**s; return (<svg viewBox="0 0 320 175" className={`${box} bg-lime-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">انشطار ثنائي بدءًا من خلية واحدة</text><circle cx="160" cy="90" r="62" fill="#fef9c3" stroke="#ca8a04" strokeWidth="3"/>{Array.from({length:n},(_,i)=>(<ellipse key={i} cx={112+(i%8)*15} cy={58+Math.floor(i/8)*22} rx="7" ry="3.5" fill="#65a30d" transform={`rotate(${i%2?35:-35} ${112+(i%8)*15} ${58+Math.floor(i/8)*22})`}/>))}<text x="160" y="166" textAnchor="middle" fontSize="11" fontWeight="900">{`${s} انشطارات — ${n} خلية بكتيرية`}</text></svg>); }
      case 'bio_protists': { const names=['الأميبا','البراميسيوم','اليوجلينا','الدياتوم']; return (<svg viewBox="0 0 320 175" className={`${box} bg-lime-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">طلائعيات حقيقية النواة متنوعة</text>{s===1?<g><path d="M92 92 Q78 58 118 52 Q132 30 164 48 Q205 34 218 70 Q248 84 228 112 Q240 140 198 138 Q176 156 142 140 Q102 150 96 118 Q70 108 92 92Z" fill="#bbf7d0" stroke="#16a34a" strokeWidth="3"/><circle cx="160" cy="95" r="20" fill="#7c3aed"/></g>:s===2?<g>{Array.from({length:14},(_,i)=>(<line key={i} x1={78+i*13} y1={i%2?58:128} x2={74+i*13} y2={i%2?44:142} stroke="#0891b2" strokeWidth="3"/>))}<ellipse cx="160" cy="93" rx="88" ry="34" fill="#cffafe" stroke="#0891b2" strokeWidth="3"/><ellipse cx="160" cy="93" rx="24" ry="14" fill="#7c3aed"/></g>:s===3?<g><path d="M78 108 Q150 52 238 72 Q252 76 238 88 Q150 132 82 120Z" fill="#bbf7d0" stroke="#16a34a" strokeWidth="3"/><path d="M238 80 Q272 62 286 38" fill="none" stroke="#16a34a" strokeWidth="4"/><circle cx="218" cy="80" r="8" fill="#dc2626"/><ellipse cx="140" cy="92" rx="24" ry="10" fill="#22c55e"/><ellipse cx="180" cy="84" rx="20" ry="8" fill="#22c55e"/><circle cx="112" cy="100" r="11" fill="#7c3aed"/></g>:<g><ellipse cx="160" cy="93" rx="92" ry="42" fill="#fef3c7" stroke="#d97706" strokeWidth="4"/>{[-60,-36,-12,12,36,60].map((d)=>(<line key={d} x1={160+d} y1="58" x2={160+d} y2="128" stroke="#d97706" strokeWidth="2"/>))}<ellipse cx="160" cy="93" rx="34" ry="16" fill="#fde68a" stroke="#d97706" strokeWidth="2"/></g>}<text x="160" y="163" textAnchor="middle" fontSize="12" fontWeight="900">{names[s-1]}</text></svg>); }
      case 'bio_fungi': { const h=s/20; return (<svg viewBox="0 0 320 175" className={`${box} bg-lime-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">خيوط فطرية وجسم ثمري وأبواغ</text><rect x="35" y="126" width="250" height="30" rx="13" fill="#92400e"/>{Array.from({length:h},(_,i)=>(<path key={i} d={`M160 128 Q${95+i*42} 112 ${62+i*62} 140`} fill="none" stroke="#fef3c7" strokeWidth="3"/>))}<rect x="150" y={104-6*h} width="20" height={28+6*h} rx="8" fill="#fef3c7" stroke="#d97706" strokeWidth="2"/><ellipse cx="160" cy={100-6*h} rx={34+9*h} ry={17+3*h} fill="#dc2626" stroke="#991b1b" strokeWidth="2"/>{Array.from({length:2*h},(_,i)=>(<circle key={i} cx={92+i*24} cy={58+(i%2)*14} r="4" fill="#f59e0b"/>))}<text x="160" y="168" textAnchor="middle" fontSize="11" fontWeight="900">{`رطوبة ${s}٪ — نمو نسبي ${fmt(s/10)} وحدات`}</text></svg>); }
      case 'bio_plants': { const names=['حزاز','سرخس','صنوبر','مزهر']; return (<svg viewBox="0 0 320 175" className={`${box} bg-lime-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">من اللاوعائية إلى مغطاة البذور</text><rect x={8+(s-1)*78} y="30" width="72" height="112" rx="12" fill="#dcfce7" stroke="#16a34a" strokeWidth="3"/><path d="M24 132 Q34 104 44 132 Q54 100 64 132" fill="none" stroke="#65a30d" strokeWidth="6" strokeLinecap="round"/><path d="M122 134 Q112 82 92 58 M122 134 Q124 76 122 48 M122 134 Q138 82 154 58" fill="none" stroke="#16a34a" strokeWidth="5" strokeLinecap="round"/><rect x="196" y="112" width="10" height="24" fill="#92400e"/><polygon points="201,34 176,82 226,82" fill="#15803d"/><polygon points="201,58 170,112 232,112" fill="#16a34a"/><ellipse cx="216" cy="104" rx="8" ry="13" fill="#b45309"/><line x1="280" y1="136" x2="280" y2="78" stroke="#16a34a" strokeWidth="5"/><ellipse cx="264" cy="108" rx="14" ry="7" fill="#22c55e" transform="rotate(-25 264 108)"/>{[0,72,144,216,288].map((a)=>(<circle key={a} cx={280+16*Math.cos(a*Math.PI/180)} cy={62+16*Math.sin(a*Math.PI/180)} r="11" fill="#ec4899"/>))}<circle cx="280" cy="62" r="9" fill="#facc15"/>{names.map((n,i)=>(<text key={n} x={44+i*78} y="160" textAnchor="middle" fontSize="11" fontWeight="900">{n}</text>))}</svg>); }
      case 'bio_plant_hormones': { const b=s-50; return (<svg viewBox="0 0 320 175" className={`${box} bg-lime-50`}><circle cx="46" cy="36" r="20" fill="#facc15" stroke="#ca8a04" strokeWidth="2"/><path d="M74 44 L118 66 M68 62 L104 92" stroke="#f59e0b" strokeWidth="4" strokeLinecap="round"/><polygon points="126,142 194,142 184,168 136,168" fill="#b45309"/><path d={`M160 142 Q162 98 ${160-b} 58`} fill="none" stroke="#16a34a" strokeWidth="7" strokeLinecap="round"/><ellipse cx={138-b} cy="66" rx="22" ry="10" fill="#22c55e" transform={`rotate(-28 ${138-b} 66)`}/><ellipse cx={182-b} cy="52" rx="22" ry="10" fill="#16a34a" transform={`rotate(24 ${182-b} 52)`}/>{Array.from({length:(s-40)/10},(_,i)=>(<circle key={i} cx={170-i*3} cy={128-i*16} r="5" fill="#7c3aed"/>))}<text x="238" y="48" textAnchor="middle" fontSize="11" fontWeight="900">أوكسين في المظلل</text><text x="185" y="20" textAnchor="middle" fontSize="11" fontWeight="900">{`الانحناء نحو الضوء ${b} درجة`}</text></svg>); }
      case 'bio_invertebrates': { const names=['إسفنج','لاسع','دودة','رخوي','مفصلي']; return (<svg viewBox="0 0 320 175" className={`${box} bg-lime-50`}><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">لافقاريات بلا عمود فقري</text><rect x={5+(s-1)*63} y="30" width="58" height="112" rx="12" fill="#dcfce7" stroke="#16a34a" strokeWidth="3"/><path d="M16 128 Q10 82 34 62 Q58 82 52 128Z" fill="#f59e0b" stroke="#b45309" strokeWidth="2"/>{[[26,88],[40,78],[34,108],[46,116]].map((p,i)=>(<circle key={i} cx={p[0]} cy={p[1]} r="5" fill="#fff7ed"/>))}<path d="M72 82 Q97 42 122 82Z" fill="#f9a8d4" stroke="#db2777" strokeWidth="2"/><path d="M80 82 Q74 108 82 130 M97 82 Q97 110 90 132 M114 82 Q120 108 112 130" fill="none" stroke="#db2777" strokeWidth="4" strokeLinecap="round"/>{[0,1,2,3].map((i)=>(<ellipse key={i} cx={142+i*15} cy={104-(i%2)*12} rx="13" ry="10" fill="#fca5a5" stroke="#dc2626" strokeWidth="2"/>))}<ellipse cx="226" cy="122" rx="28" ry="10" fill="#a7f3d0" stroke="#059669" strokeWidth="2"/><circle cx="218" cy="92" r="27" fill="#fbbf24" stroke="#b45309" strokeWidth="3"/><circle cx="218" cy="92" r="15" fill="none" stroke="#b45309" strokeWidth="3"/><circle cx="218" cy="92" r="6" fill="#b45309"/><ellipse cx="290" cy="94" rx="13" ry="18" fill="#334155"/><path d="M280 76 L262 56 M280 86 L256 76 M280 98 L254 100 M280 110 L262 130 M300 76 L312 58 M300 86 L316 78 M300 98 L317 102 M300 110 L312 128" stroke="#334155" strokeWidth="4" strokeLinecap="round"/>{names.map((n,i)=>(<text key={n} x={34+i*63} y="160" textAnchor="middle" fontSize="10" fontWeight="900">{n}</text>))}</svg>); }
      case 'quant_angles': { const dx=62.5/Math.tan(s*Math.PI/180); return (<svg viewBox="0 0 320 175" className={`${box} bg-blue-50`}><line x1="30" y1="55" x2="290" y2="55" stroke="#1d4ed8" strokeWidth="3"/><line x1="30" y1="120" x2="290" y2="120" stroke="#1d4ed8" strokeWidth="3"/><line x1={160-dx} y1="25" x2={160+dx} y2="150" stroke="#dc2626" strokeWidth="3"/><circle cx={160-dx*0.48} cy="55" r="5" fill="#dc2626"/><circle cx={160+dx*0.56} cy="120" r="5" fill="#dc2626"/><text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">{`زاوية ${ar(s)}° ومتناظرتها ${ar(s)}°`}</text><text x="160" y="168" textAnchor="middle" fontSize="11" fontWeight="700">{`المتكاملة المجاورة ${ar(180-s)}°`}</text></svg>); }
      case 'quant_areas': { const w=s*18; const x=(320-w)/2; return (<svg viewBox="0 0 320 175" className={`${box} bg-emerald-50`}><rect x={x} y="35" width={w} height="90" fill="#6ee7b7" stroke="#047857" strokeWidth="3"/><rect x={x+w-36} y="35" width="36" height="36" fill="#ffffff" stroke="#dc2626" strokeWidth="2" strokeDasharray="5 4"/><text x={x+w-18} y="57" textAnchor="middle" fontSize="10" fontWeight="800" fill="#b91c1c">٢×٢</text><text x="160" y="22" textAnchor="middle" fontSize="12" fontWeight="900">{`طول ${ar(s)} سم × عرض ٥ سم`}</text><text x="160" y="148" textAnchor="middle" fontSize="12" fontWeight="900">{`المساحة الباقية ${ar(5*s-4)} سم²`}</text><text x="160" y="167" textAnchor="middle" fontSize="10" fontWeight="700">المربع الأبيض محذوف</text></svg>); }
      case 'quant_circle_angles': { const a1=(-90-s/2)*Math.PI/180; const a2=(-90+s/2)*Math.PI/180; const ax=160+58*Math.cos(a1); const ay=88+58*Math.sin(a1); const bx=160+58*Math.cos(a2); const by=88+58*Math.sin(a2); return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`}><circle cx="160" cy="88" r="58" fill="#ede9fe" stroke="#6d28d9" strokeWidth="3"/><path d={`M ${ax} ${ay} A 58 58 0 0 1 ${bx} ${by}`} fill="none" stroke="#dc2626" strokeWidth="5"/><line x1="160" y1="88" x2={ax} y2={ay} stroke="#334155" strokeWidth="2"/><line x1="160" y1="88" x2={bx} y2={by} stroke="#334155" strokeWidth="2"/><line x1="160" y1="146" x2={ax} y2={ay} stroke="#059669" strokeWidth="2"/><line x1="160" y1="146" x2={bx} y2={by} stroke="#059669" strokeWidth="2"/><circle cx="160" cy="88" r="4" fill="#0f172a"/><circle cx="160" cy="146" r="4" fill="#059669"/><text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">{`مركزية ${ar(s)}° — محيطية ${ar(s/2)}°`}</text><text x="160" y="168" textAnchor="middle" fontSize="11" fontWeight="700">القوس الأحمر مشترك بينهما</text></svg>); }
      case 'quant_solids': { const h=s*16; return (<svg viewBox="0 0 320 175" className={`${box} bg-amber-50`}><path d={`M 90 45 L 90 ${45+h} A 70 16 0 0 0 230 ${45+h} L 230 45`} fill="#fde68a" stroke="#b45309" strokeWidth="3"/><ellipse cx="160" cy="45" rx="70" ry="16" fill="#fef3c7" stroke="#b45309" strokeWidth="3"/><line x1="160" y1="45" x2="230" y2="45" stroke="#dc2626" strokeWidth="3"/><text x="195" y="38" textAnchor="middle" fontSize="11" fontWeight="900" fill="#b91c1c">نق ٣</text><line x1="252" y1="45" x2="252" y2={45+h} stroke="#334155" strokeWidth="2"/><text x="272" y={50+h/2} textAnchor="middle" fontSize="11" fontWeight="900">{`ع ${ar(s)}`}</text><text x="160" y="168" textAnchor="middle" fontSize="12" fontWeight="900">{`الحجم ${ar(9*s)}ط سم³`}</text></svg>); }
      case 'quant_similarity': { const bw=15*s; const bh=20*s; return (<svg viewBox="0 0 320 175" className={`${box} bg-teal-50`}><path d="M 35 140 L 50 140 L 50 120 Z" fill="#99f6e4" stroke="#0f766e" strokeWidth="3"/><path d={`M 130 140 L ${130+bw} 140 L ${130+bw} ${140-bh} Z`} fill="#5eead4" stroke="#0f766e" strokeWidth="3"/><text x="50" y="160" textAnchor="middle" fontSize="11" fontWeight="800">الصغير ٤</text><text x={130+bw/2} y="160" textAnchor="middle" fontSize="11" fontWeight="800">{`الكبير ${ar(4*s)}`}</text><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">{`معامل التكبير ${ar(s)} والزوايا ثابتة`}</text></svg>); }
      case 'quant_coordinate': { const dx=Math.min(200,115/s); return (<svg viewBox="0 0 320 175" className={`${box} bg-sky-50`}><line x1="60" y1="145" x2="295" y2="145" stroke="#334155" strokeWidth="2"/><line x1="60" y1="145" x2="60" y2="22" stroke="#334155" strokeWidth="2"/><line x1="60" y1="145" x2={60+dx} y2={145-s*dx} stroke="#2563eb" strokeWidth="3"/><path d={`M 84 145 L 84 ${145-24*s} L 60 145`} fill="none" stroke="#dc2626" strokeWidth="2" strokeDasharray="5 4"/><circle cx="84" cy={145-24*s} r="5" fill="#dc2626"/><text x="288" y="163" textAnchor="middle" fontSize="11" fontWeight="900">س</text><text x="45" y="30" textAnchor="middle" fontSize="11" fontWeight="900">ص</text><text x="185" y="24" textAnchor="middle" fontSize="12" fontWeight="900">{`الميل ${ar(s)} = ارتفاع ${ar(s)} على امتداد ١`}</text><text x="185" y="168" textAnchor="middle" fontSize="11" fontWeight="700">{`عند س ٢ تكون ص ${ar(2*s)}`}</text></svg>); }
      case 'quant_scale': { const w=s*35; const x=(320-w)/2; return (<svg viewBox="0 0 320 175" className={`${box} bg-lime-50`}><rect x={x} y="42" width={w} height="62" fill="#d9f99d" stroke="#4d7c0f" strokeWidth="3"/><line x1={x} y1="122" x2={x+w} y2="122" stroke="#334155" strokeWidth="3"/>{Array.from({length:s+1},(_,k)=>(<g key={k}><line x1={x+k*35} y1="114" x2={x+k*35} y2="130" stroke="#334155" strokeWidth="2"/><text x={x+k*35} y="146" textAnchor="middle" fontSize="10" fontWeight="800">{ar(k)}</text></g>))}<text x="160" y="24" textAnchor="middle" fontSize="12" fontWeight="900">{`على الرسم ${ar(s)} سم`}</text><text x="160" y="167" textAnchor="middle" fontSize="12" fontWeight="900">{`في الحقيقة ${ar(50*s)} سم`}</text></svg>); }
      case 'quant_graphs': { const vals=[10,20,15,25,30]; return (<svg viewBox="0 0 320 175" className={`${box} bg-indigo-50`}><line x1="42" y1="140" x2="298" y2="140" stroke="#334155" strokeWidth="2"/><line x1="42" y1="30" x2="42" y2="140" stroke="#334155" strokeWidth="2"/>{[0,10,20,30].map(t=>(<g key={t}><line x1="38" y1={140-t*3.4} x2="298" y2={140-t*3.4} stroke="#e0e7ff"/><text x="34" y={144-t*3.4} textAnchor="end" fontSize="9" fontWeight="800">{ar(t)}</text></g>))}{vals.map((v,k)=>(<g key={k}><rect x={58+k*48} y={140-v*3.4} width="34" height={v*3.4} fill={k===s-1?'#dc2626':'#818cf8'} stroke="#3730a3" strokeWidth="2"/><text x={75+k*48} y={132-v*3.4} textAnchor="middle" fontSize="11" fontWeight="900">{ar(v)}</text><text x={75+k*48} y="158" textAnchor="middle" fontSize="10" fontWeight="800">{`شهر ${ar(k+1)}`}</text></g>))}<text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">{`قيمة الشهر ${ar(s)} هي ${ar(vals[s-1])}`}</text></svg>); }
      case 'quant_comparison': { const a=s*s; const b=3*s; return (<svg viewBox="0 0 320 175" className={`${box} bg-rose-50`}><rect x="70" y={140-a*2.4} width="62" height={a*2.4} fill="#f43f5e" stroke="#881337" strokeWidth="2"/><rect x="188" y={140-b*2.4} width="62" height={b*2.4} fill="#38bdf8" stroke="#075985" strokeWidth="2"/><text x="101" y={132-a*2.4} textAnchor="middle" fontSize="12" fontWeight="900">{ar(a)}</text><text x="219" y={132-b*2.4} textAnchor="middle" fontSize="12" fontWeight="900">{ar(b)}</text><text x="101" y="160" textAnchor="middle" fontSize="11" fontWeight="800">الأولى س²</text><text x="219" y="160" textAnchor="middle" fontSize="11" fontWeight="800">الثانية ٣س</text><text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">{`عند س ${ar(s)}`}</text></svg>); }
      case 'quant_insufficient': { const w=s*20; const x=(320-w)/2; return (<svg viewBox="0 0 320 175" className={`${box} bg-orange-50`}><path d={`M ${x} 132 L ${x+w} 132 L 160 48 Z`} fill="#fed7aa" stroke="#c2410c" strokeWidth="3"/><line x1="160" y1="48" x2="160" y2="132" stroke="#dc2626" strokeWidth="2" strokeDasharray="6 4"/><text x="182" y="94" textAnchor="middle" fontSize="12" fontWeight="900" fill="#b91c1c">الارتفاع ؟</text><text x="160" y="24" textAnchor="middle" fontSize="12" fontWeight="900">القاعدة معلومة والارتفاع مجهول</text><text x="160" y="154" textAnchor="middle" fontSize="12" fontWeight="900">{`القاعدة ${ar(s)} سم`}</text><text x="160" y="170" textAnchor="middle" fontSize="11" fontWeight="700">المساحة لا تتعين برقم واحد</text></svg>); }
      case 'quant_counting': { return (<svg viewBox="0 0 320 175" className={`${box} bg-cyan-50`}>{Array.from({length:s},(_,c)=>Array.from({length:3},(_,r)=>(<circle key={`${c}-${r}`} cx={160-(s-1)*24+c*48} cy={58+r*36} r="13" fill="#22d3ee" stroke="#155e75" strokeWidth="2"/>)))}<text x="160" y="24" textAnchor="middle" fontSize="12" fontWeight="900">{`${ar(s)} قمصان × ٣ بناطيل`}</text><text x="160" y="164" textAnchor="middle" fontSize="12" fontWeight="900">{`النواتج ${ar(3*s)} طقمًا`}</text></svg>); }
      case 'phys_electric_field': { const y=3*s; const r=7+2*s; const fl=18+9*s; return (<svg viewBox="0 0 320 175" className={`${box} bg-sky-50`}>
        <text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">شحنة موجبة بين لوحين في مجال ثابت</text>
        <rect x="42" y="34" width="10" height="96" fill="#dc2626"/><rect x="268" y="34" width="10" height="96" fill="#2563eb"/>
        <text x="47" y="28" textAnchor="middle" fontSize="13" fontWeight="900" fill="#dc2626">+</text>
        <text x="273" y="28" textAnchor="middle" fontSize="13" fontWeight="900" fill="#2563eb">−</text>
        {[92,160,228].map((xx)=>(<line key={xx} x1={xx} y1="40" x2={xx} y2="124" stroke="#a78bfa" strokeWidth="2" strokeDasharray="3 4"/>))}
        <text x="160" y="36" textAnchor="middle" fontSize="9" fontWeight="800" fill="#6d28d9">خطوط تساوي الجهد</text>
        {[52,82,112].map((yy)=>(<g key={yy}><line x1="58" y1={yy} x2="262" y2={yy} stroke="#f59e0b" strokeWidth="2" strokeDasharray="7 5"/><polygon points={`262,${yy} 250,${yy-5} 250,${yy+5}`} fill="#f59e0b"/></g>))}
        <circle cx="140" cy="82" r={r} fill="#facc15" stroke="#b45309" strokeWidth="2"/>
        <text x="140" y="87" textAnchor="middle" fontSize="13" fontWeight="900">+</text>
        <line x1={140+r} y1="82" x2={140+r+fl} y2="82" stroke="#dc2626" strokeWidth="5"/>
        <polygon points={`${148+r+fl},82 ${140+r+fl},74 ${140+r+fl},90`} fill="#dc2626"/>
        <text x="140" y="122" textAnchor="middle" fontSize="11" fontWeight="800">{`الشحنة ${fmt(s)} ميكروكولوم`}</text>
        <text x="160" y="146" textAnchor="middle" fontSize="11" fontWeight="800">المجال من الموجب إلى السالب والجهد يقل باتجاهه</text>
        <text x="160" y="166" textAnchor="middle" fontSize="12" fontWeight="900" fill="#991b1b">{`القوة ${fmt(y)} مللي نيوتن باتجاه المجال`}</text>
      </svg>); }
      case 'phys_capacitors': { const y=6*s; const n=Math.max(1,Math.round(s)); const slab=18+13*s; return (<svg viewBox="0 0 320 175" className={`${box} bg-sky-50`}>
        <text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">مكثف لوحين موصول ببطارية 6 فولت</text>
        <rect x="118" y="34" width="9" height="82" fill="#334155"/><rect x="193" y="34" width="9" height="82" fill="#334155"/>
        <rect x="127" y={75-slab/2} width="66" height={slab} fill="#bae6fd" stroke="#0284c7" strokeDasharray="4 3"/>
        <text x="160" y="79" textAnchor="middle" fontSize="10" fontWeight="800" fill="#075985">عازل</text>
        {Array.from({length:n},(_,k)=>(<g key={k}><text x="122" y={50+k*15} textAnchor="middle" fontSize="14" fontWeight="900" fill="#fca5a5">+</text><text x="197" y={50+k*15} textAnchor="middle" fontSize="14" fontWeight="900" fill="#93c5fd">−</text></g>))}
        <path d="M122 116 L122 136 L152 136 M164 136 L198 136 L198 116" fill="none" stroke="#334155" strokeWidth="3"/>
        <line x1="152" y1="124" x2="152" y2="148" stroke="#0f172a" strokeWidth="5"/>
        <line x1="164" y1="130" x2="164" y2="142" stroke="#0f172a" strokeWidth="2"/>
        <text x="152" y="120" textAnchor="middle" fontSize="12" fontWeight="900" fill="#dc2626">+</text>
        <text x="164" y="120" textAnchor="middle" fontSize="12" fontWeight="900" fill="#2563eb">−</text>
        <text x="96" y="140" textAnchor="middle" fontSize="11" fontWeight="900">بطارية</text>
        <text x="224" y="140" textAnchor="middle" fontSize="11" fontWeight="900">6 فولت</text>
        <text x="160" y="168" textAnchor="middle" fontSize="12" fontWeight="900" fill="#075985">{`السعة ${fmt(s)} ميكروفاراد — الشحنة ${fmt(y)} ميكروكولوم`}</text>
      </svg>); }
      case 'phys_current_resistance': { const y=12/s; const n=Math.max(2,Math.round(s)); const glow=10+3*y; const zig=Array.from({length:n*2+1},(_,k)=>`${118+k*(84/(n*2))},${44+(k%2? -9:9)*(k===0||k===n*2?0:1)}`).join(" "); return (<svg viewBox="0 0 320 175" className={`${box} bg-amber-50`}>
        <text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">دائرة مغلقة: بطارية ومقاومة ومصباح وأميتر</text>
        <path d="M62 72 L62 44 L118 44 M202 44 L258 44 L258 67 M258 99 L258 122 L178 122 M142 122 L62 122 L62 86" fill="none" stroke="#334155" strokeWidth="3"/>
        <polyline points={zig} fill="none" stroke="#b45309" strokeWidth="4"/>
        <text x="160" y="30" textAnchor="middle" fontSize="11" fontWeight="800">{`مقاومة ${fmt(s)} أوم`}</text>
        <line x1="44" y1="72" x2="80" y2="72" stroke="#0f172a" strokeWidth="5"/>
        <line x1="52" y1="86" x2="72" y2="86" stroke="#0f172a" strokeWidth="2"/>
        <text x="34" y="82" textAnchor="middle" fontSize="11" fontWeight="900" style={L}>12 V</text>
        <circle cx="258" cy="83" r={glow} fill="#fde047" fillOpacity="0.55"/>
        <circle cx="258" cy="83" r="16" fill="#fef9c3" stroke="#b45309" strokeWidth="2"/>
        <path d="M250 75 L266 91 M266 75 L250 91" stroke="#92400e" strokeWidth="2"/>
        <text x="222" y="87" textAnchor="middle" fontSize="11" fontWeight="900">مصباح</text>
        <line x1="212" y1="44" x2="238" y2="44" stroke="#dc2626" strokeWidth="4"/>
        <path d="M248 44 l -12 -6 v 12 z" fill="#dc2626"/>
        <circle cx="160" cy="122" r="18" fill="#fff" stroke="#334155" strokeWidth="3"/>
        <text x="160" y="128" textAnchor="middle" fontSize="14" fontWeight="900" style={L}>A</text>
        <text x="160" y="104" textAnchor="middle" fontSize="10" fontWeight="800">أميتر في الدائرة</text>
        <text x="160" y="156" textAnchor="middle" fontSize="11" fontWeight="800">مقاومة أكبر يعني تيارًا أضعف ومصباحًا أخفت</text>
        <text x="160" y="172" textAnchor="middle" fontSize="12" fontWeight="900" fill="#991b1b">{`التيار ${fmt(y)} أمبير`}</text>
      </svg>); }
      case 'phys_kirchhoff': { const y=s+2; return (<svg viewBox="0 0 320 175" className={`${box} bg-sky-50`}><text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">عقدة تجمع تيارين في سلك واحد</text><path d="M36 46 L150 86 M36 126 L150 86 M150 86 L284 86" fill="none" stroke="#334155" strokeWidth="3"/><line x1="62" y1="56" x2={62+11*s} y2={56+4*s} stroke="#0284c7" strokeWidth={2+2*s}/><polygon points={`${70+11*s},${59+4*s} ${60+11*s},${50+4*s} ${58+11*s},${63+4*s}`} fill="#0284c7"/><line x1="62" y1="117" x2="96" y2="105" stroke="#059669" strokeWidth="6"/><polygon points="104,102 92,99 96,112" fill="#059669"/><circle cx="152" cy="86" r="9" fill="#facc15" stroke="#334155" strokeWidth="2"/><text x="152" y="70" textAnchor="middle" fontSize="11" fontWeight="900">عقدة</text><line x1="176" y1="86" x2={176+13*y} y2="86" stroke="#dc2626" strokeWidth={2+2*y}/><polygon points={`${186+13*y},86 ${176+13*y},78 ${176+13*y},94`} fill="#dc2626"/><text x="74" y="40" textAnchor="middle" fontSize="11" fontWeight="800" fill="#075985">{`داخل ${fmt(s)} أمبير`}</text><text x="74" y="144" textAnchor="middle" fontSize="11" fontWeight="800" fill="#065f46">داخل 2 أمبير</text><text x="238" y="70" textAnchor="middle" fontSize="11" fontWeight="800" fill="#991b1b">خارج</text><text x="160" y="166" textAnchor="middle" fontSize="12" fontWeight="900" fill="#991b1b">{`التيار الخارج ${fmt(y)} أمبير`}</text></svg>); }
      case 'phys_magnetism': { const y=2*s; return (<svg viewBox="0 0 320 175" className={`${box} bg-sky-50`}><text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">{`سلك يحمل تيارًا بين قطبي مغناطيس — المجال ${fmt(s)} تسلا`}</text><rect x="70" y="28" width="180" height="24" fill="#dc2626"/><rect x="70" y="118" width="180" height="24" fill="#2563eb"/><text x="160" y="45" textAnchor="middle" fontSize="13" fontWeight="900" fill="#fff">N قطب شمالي</text><text x="160" y="135" textAnchor="middle" fontSize="13" fontWeight="900" fill="#fff">S قطب جنوبي</text>{[100,140,180,220].map((xx)=>(<g key={xx}><line x1={xx} y1="56" x2={xx} y2="112" stroke="#64748b" strokeWidth={1+s} strokeDasharray="5 4"/><polygon points={`${xx},116 ${xx-5},105 ${xx+5},105`} fill="#64748b"/></g>))}<line x1="42" y1="86" x2="278" y2="86" stroke="#b45309" strokeWidth="7"/><polygon points="286,86 272,79 272,93" fill="#b45309"/><text x="52" y="72" textAnchor="middle" fontSize="11" fontWeight="900">تيار</text><circle cx="160" cy="86" r={10+s*2} fill="#ecfdf5" stroke="#059669" strokeWidth="4"/><path d={`M${152-s*1.4} ${78-s*1.4} L${168+s*1.4} ${94+s*1.4} M${168+s*1.4} ${78-s*1.4} L${152-s*1.4} ${94+s*1.4}`} stroke="#059669" strokeWidth="4"/><text x="160" y="160" textAnchor="middle" fontSize="11" fontWeight="800">القوة إلى داخل الصفحة ⊗ عمودية على السلك والمجال</text><text x="160" y="173" textAnchor="middle" fontSize="12" fontWeight="900" fill="#065f46">{`القوة ${fmt(y)} نيوتن`}</text></svg>); }
      case 'phys_induction': { const y=5*s; const mx=34+13*s; const ang=-55+6*y; const nx=238+34*Math.sin(ang*Math.PI/180); const ny=112-34*Math.cos(ang*Math.PI/180); return (<svg viewBox="0 0 320 175" className={`${box} bg-sky-50`}><text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">مغناطيس يقترب من ملف 5 لفات</text><rect x={mx} y="58" width="58" height="30" fill="#dc2626"/><rect x={mx+29} y="58" width="29" height="30" fill="#2563eb"/><text x={mx+14} y="78" textAnchor="middle" fontSize="13" fontWeight="900" fill="#fff">N</text><text x={mx+43} y="78" textAnchor="middle" fontSize="13" fontWeight="900" fill="#fff">S</text>{[0,1,2].map((k)=>(<line key={k} x1={mx-8-k*10} y1="73" x2={mx-20-k*10} y2="73" stroke="#94a3b8" strokeWidth={2+s}/>))}<polygon points={`${mx+72},73 ${mx+60},66 ${mx+60},80`} fill="#334155"/>{[0,1,2,3,4].map((k)=>(<ellipse key={k} cx={168+k*13} cy="73" rx="8" ry="34" fill="none" stroke="#b45309" strokeWidth="4"/>))}<text x="194" y="122" textAnchor="middle" fontSize="11" fontWeight="800">ملف 5 لفات</text><path d="M194 107 L194 132 L220 132" fill="none" stroke="#334155" strokeWidth="2"/><circle cx="238" cy="112" r="25" fill="#fff" stroke="#334155" strokeWidth="2"/><line x1="238" y1="112" x2={nx} y2={ny} stroke="#dc2626" strokeWidth="3"/><text x="238" y="128" textAnchor="middle" fontSize="11" fontWeight="900" style={L}>V</text><text x="110" y="122" textAnchor="middle" fontSize="11" fontWeight="800">{`معدل التدفق ${fmt(s)} وبر/ثانية`}</text><text x="160" y="154" textAnchor="middle" fontSize="11" fontWeight="800">اقتراب أسرع ← إبرة الفولتميتر تنحرف أكثر</text><text x="160" y="170" textAnchor="middle" fontSize="12" fontWeight="900" fill="#991b1b">{`القوة الدافعة ${fmt(y)} فولت`}</text></svg>); }
      case 'phys_transformer': { const y=10*s; const n=Math.max(1,Math.round(s)); const glow=10+2.2*s; return (<svg viewBox="0 0 320 175" className={`${box} bg-sky-50`}>
        <text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">محول: قلب حديدي وملفان ومصباح</text>
        <rect x="104" y="34" width="112" height="96" rx="8" fill="none" stroke="#475569" strokeWidth="14"/>
        <rect x="104" y="34" width="112" height="96" rx="8" fill="none" stroke="#94a3b8" strokeWidth="3" strokeDasharray="6 5"/>
        {[0,1,2,3].map((k)=>(<ellipse key={k} cx="104" cy={52+k*20} rx="17" ry="9" fill="none" stroke="#b45309" strokeWidth="4"/>))}
        {Array.from({length:n+2},(_,k)=>(<ellipse key={k} cx="216" cy={42+k*(80/(n+1))} rx="17" ry="8" fill="none" stroke="#0284c7" strokeWidth="4"/>))}
        <path d="M87 52 L48 52 L48 68 M48 96 L48 112 L87 112" fill="none" stroke="#334155" strokeWidth="3"/>
        <circle cx="48" cy="82" r="14" fill="#fff" stroke="#dc2626" strokeWidth="3"/>
        <path d="M40 82 q4-9 8 0 q4 9 8 0" fill="none" stroke="#dc2626" strokeWidth="2.5"/>
        <path d="M233 52 L282 52 L282 66 M282 98 L282 112 L233 112" fill="none" stroke="#334155" strokeWidth="3"/>
        <circle cx="282" cy="82" r={glow} fill="#fde047" fillOpacity="0.55"/>
        <circle cx="282" cy="82" r="16" fill="#fef9c3" stroke="#b45309" strokeWidth="2"/>
        <path d="M275 75 L289 89 M289 75 L275 89" stroke="#92400e" strokeWidth="2"/>
        <text x="52" y="140" textAnchor="middle" fontSize="11" fontWeight="800">أولي 100 لفة</text>
        <text x="52" y="155" textAnchor="middle" fontSize="11" fontWeight="800">10 فولت متردد</text>
        <text x="228" y="148" textAnchor="middle" fontSize="11" fontWeight="800">{`ثانوي ${fmt(s*100)} لفة`}</text>
        <text x="290" y="128" textAnchor="middle" fontSize="10" fontWeight="800">مصباح</text>
        <text x="160" y="168" textAnchor="middle" fontSize="12" fontWeight="900" fill="#075985">{`جهد الثانوي ${fmt(y)} فولت`}</text>
      </svg>); }
      case 'phys_quantum': { const y=4*s; const cycles=Math.max(2,Math.round(s)+2); const pts=Array.from({length:41},(_,k)=>`${28+k*3},${58+11*Math.sin(k/40*cycles*2*Math.PI)}`).join(" "); const lvl=118-13*s; return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`}><text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">فوتون يرفع إلكترونًا لمستوى أعلى</text><polyline points={pts} fill="none" stroke="#d97706" strokeWidth="3"/><polygon points="158,58 146,51 146,65" fill="#d97706"/><text x="82" y="38" textAnchor="middle" fontSize="11" fontWeight="800" fill="#92400e">{`فوتون تردده ${fmt(s)}`}</text><circle cx="196" cy="82" r="13" fill="#dc2626"/><text x="196" y="87" textAnchor="middle" fontSize="11" fontWeight="900" fill="#fff">+</text><ellipse cx="196" cy="82" rx="34" ry="24" fill="none" stroke="#94a3b8" strokeWidth="2" strokeDasharray="5 4"/><ellipse cx="196" cy="82" rx={34+7*s} ry={24+5*s} fill="none" stroke="#7c3aed" strokeWidth="2"/><circle cx={196+34+7*s} cy="82" r="7" fill="#2563eb"/><text x={196+34+7*s} y="68" textAnchor="middle" fontSize="11" fontWeight="900" fill="#1d4ed8">e−</text>{[0,1,2,3,4].map((k)=>(<line key={k} x1="272" y1={118-13*k} x2="304" y2={118-13*k} stroke={k===Math.round(s)?"#7c3aed":"#cbd5e1"} strokeWidth={k===Math.round(s)?4:2}/>))}<circle cx="288" cy={lvl} r="6" fill="#2563eb"/><text x="288" y="140" textAnchor="middle" fontSize="10" fontWeight="800">مستويات طاقة</text><line x1="52" y1="128" x2={52+11*y} y2="128" stroke="#d97706" strokeWidth="6"/><polygon points={`${60+11*y},128 ${52+11*y},121 ${52+11*y},135`} fill="#d97706"/><text x="110" y="148" textAnchor="middle" fontSize="11" fontWeight="800">تردد أعلى ← موجة أقصر وطاقة أكبر</text><text x="160" y="168" textAnchor="middle" fontSize="12" fontWeight="900" fill="#6d28d9">{`طاقة الفوتون ${fmt(y)} وحدة طاقة`}</text></svg>); }
      case 'phys_photoelectric': { const y=Math.max(0,2*s-6); const cycles=Math.max(3,Math.round(s)); const pts=Array.from({length:31},(_,k)=>`${30+k*3.2},${52+9*Math.sin(k/30*cycles*2*Math.PI)}`).join(" "); const el=6+4*y; return (<svg viewBox="0 0 320 175" className={`${box} bg-amber-50`}>
        <text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">الظاهرة الكهروضوئية: ضوء يحرر إلكترونات من معدن</text>
        <rect x="150" y="34" width="118" height="96" rx="22" fill="#e0f2fe" fillOpacity="0.55" stroke="#7dd3fc" strokeWidth="2"/>
        <polyline points={pts} fill="none" stroke="#d97706" strokeWidth="3"/>
        <polygon points="138,52 126,45 126,59" fill="#d97706"/>
        <text x="78" y="34" textAnchor="middle" fontSize="11" fontWeight="800" fill="#92400e">{`تردد الضوء ${fmt(s)}`}</text>
        <text x="78" y="78" textAnchor="middle" fontSize="11" fontWeight="800">العتبة 3 — الشدة ثابتة</text>
        <rect x="142" y="58" width="12" height="62" fill="#64748b"/>
        <text x="148" y="136" textAnchor="middle" fontSize="11" fontWeight="800">معدن</text>
        {[72,92,112].map((yy,k)=>(<g key={yy}><circle cx={168+k*8} cy={yy} r="6" fill="#2563eb"/><line x1={176+k*8} y1={yy} x2={176+k*8+el} y2={yy-8} stroke="#2563eb" strokeWidth="3"/><polygon points={`${184+k*8+el},${yy-9} ${176+k*8+el},${yy-15} ${178+k*8+el},${yy-2}`} fill="#2563eb"/></g>))}
        <text x="224" y="48" textAnchor="middle" fontSize="11" fontWeight="800" fill="#1d4ed8">3 إلكترونات: العدد ثابت</text>
        <rect x="252" y="70" width="8" height="42" fill="#334155"/>
        <text x="256" y="128" textAnchor="middle" fontSize="10" fontWeight="800">مجمع</text>
        <text x="160" y="152" textAnchor="middle" fontSize="11" fontWeight="800">التردد الأعلى يطيل أسهم السرعة لا عدد الإلكترونات</text>
        <text x="160" y="169" textAnchor="middle" fontSize="12" fontWeight="900" fill="#1d4ed8">{`طاقة الحركة القصوى ${fmt(y)} وحدة طاقة مبسطة`}</text>
      </svg>); }
      case 'phys_spectra': { const y=12/s; const mx=62+30*s; const cols=["#7c3aed","#2563eb","#059669","#eab308","#f97316","#dc2626"]; return (<svg viewBox="0 0 320 175" className={`${box} bg-slate-50`}><text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">منشور يفرق الضوء إلى طيف</text><line x1="24" y1="58" x2="104" y2="74" stroke="#334155" strokeWidth="5"/><text x="58" y="46" textAnchor="middle" fontSize="11" fontWeight="800">ضوء أبيض</text><polygon points="126,34 92,112 164,112" fill="#bae6fd" fillOpacity="0.7" stroke="#0284c7" strokeWidth="2"/><text x="128" y="128" textAnchor="middle" fontSize="11" fontWeight="800">منشور</text>{cols.map((c,k)=>(<line key={c} x1="142" y1="82" x2="286" y2={42+(5-k)*13} stroke={c} strokeWidth="5" strokeOpacity="0.85"/>))}<rect x="42" y="140" width="236" height="14" fill="#0f172a"/>{cols.map((c,k)=>(<rect key={c} x={52+k*38} y="142" width="7" height="10" fill={c}/>))}<line x1={mx} y1="134" x2={mx} y2="160" stroke="#0f172a" strokeWidth="3"/><polygon points={`${mx},132 ${mx-6},122 ${mx+6},122`} fill="#0f172a"/><text x={mx} y="116" textAnchor="middle" fontSize="10" fontWeight="900">{`${fmt(s*100)} نانومتر`}</text><text x="160" y="170" textAnchor="middle" fontSize="12" fontWeight="900" fill="#6d28d9">{`طاقة الفوتون ${fmt(y)} إلكترون فولت`}</text></svg>); }
      case 'phys_semiconductors': { const y=Math.max(0,2*s-2); const n=Math.max(1,Math.round(y)); const glow=10+2*y; return (<svg viewBox="0 0 320 175" className={`${box} bg-emerald-50`}>
        <text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">دائرة مغلقة: شبه موصل وثنائي ومصباح</text>
        <path d="M55 45 L85 45 M165 45 L190 45 M218 45 L265 45 L265 72 M265 104 L265 130 L148 130 M132 130 L55 130 L55 45" fill="none" stroke="#334155" strokeWidth="3"/>
        <rect x="85" y="32" width="80" height="26" rx="6" fill="#134e4a"/>
        {Array.from({length:n},(_,k)=>(<circle key={k} cx={96+(k%5)*14} cy={41+Math.floor(k/5)*13} r="5" fill="#fde047"/>))}
        <text x="125" y="76" textAnchor="middle" fontSize="11" fontWeight="900">شريحة شبه موصل</text>
        <polygon points="190,32 190,58 214,45" fill="#059669" stroke="#065f46" strokeWidth="2"/>
        <line x1="218" y1="32" x2="218" y2="58" stroke="#065f46" strokeWidth="5"/>
        <text x="204" y="76" textAnchor="middle" fontSize="11" fontWeight="900">ثنائي</text>
        <circle cx="265" cy="88" r={glow} fill="#fde047" fillOpacity="0.55"/>
        <circle cx="265" cy="88" r="16" fill="#fef9c3" stroke="#b45309" strokeWidth="2"/>
        <path d="M258 81 L272 95 M272 81 L258 95" stroke="#92400e" strokeWidth="2"/>
        <text x="228" y="92" textAnchor="middle" fontSize="11" fontWeight="900">مصباح</text>
        <line x1="132" y1="116" x2="132" y2="144" stroke="#0f172a" strokeWidth="5"/>
        <line x1="148" y1="122" x2="148" y2="138" stroke="#0f172a" strokeWidth="2"/>
        <text x="140" y="158" textAnchor="middle" fontSize="11" fontWeight="900">بطارية</text>
        <path d="M78 118 L78 84" stroke="#dc2626" strokeWidth="7" strokeLinecap="round"/>
        <circle cx="78" cy="124" r="10" fill="#dc2626"/>
        <rect x="73" y={118-7*s} width="10" height={7*s} fill="#f97316"/>
        <text x="104" y="112" textAnchor="middle" fontSize="11" fontWeight="900" fill="#991b1b">{`الحرارة ${fmt(s*10)}°`}</text>
        <text x="160" y="170" textAnchor="middle" fontSize="12" fontWeight="900" fill="#065f46">{`التوصيلية النسبية ${fmt(y)} وحدة`}</text>
      </svg>); }
      case 'math_polar': { const px=95+8*s; const py=125-13.856*s; return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`} style={{direction:'ltr'}}>
        <text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">الإحداثيات القطبية على شبكة</text>
        {[0,1,2,3,4].map((k)=>(<g key={k}><line x1={95+16*k} y1="30" x2={95+16*k} y2="125" stroke="#e9d5ff"/><line x1="79" y1={125-16*k} x2="175" y2={125-16*k} stroke="#e9d5ff"/><text x={95+16*k} y="140" textAnchor="middle" fontSize="9" fontWeight="800" style={L}>{k}</text>{k>0?<text x="86" y={129-16*k} textAnchor="end" fontSize="9" fontWeight="800" style={L}>{k}</text>:null}</g>))}
        <line x1="55" y1="125" x2="255" y2="125" stroke="#334155" strokeWidth="2.5"/><line x1="95" y1="145" x2="95" y2="28" stroke="#94a3b8" strokeWidth="2"/>
        <path d="M133 125 A38 38 0 0 0 114 92.1" fill="none" stroke="#d97706" strokeWidth="3"/>
        <text x="140" y="114" fontSize="11" fontWeight="900" fill="#92400e" style={L}>60°</text>
        <line x1="95" y1="125" x2={px} y2={py} stroke="#7c3aed" strokeWidth="4" strokeLinecap="round"/>
        <line x1={px} y1={py} x2={px} y2="125" stroke="#059669" strokeWidth="2.5" strokeDasharray="5 4"/>
        <line x1="95" y1={py} x2={px} y2={py} stroke="#059669" strokeWidth="2" strokeDasharray="4 4"/>
        <circle cx="95" cy="125" r="5" fill="#334155"/><circle cx={px} cy={py} r="7" fill="#dc2626" stroke="#ffffff" strokeWidth="2"/>
        <text x={px+11} y={Math.max(30,py-4)} fontSize="11" fontWeight="900" fill="#991b1b" style={L}>{`(${fmt(0.5*s)}, ${fmt(0.866*s)})`}</text>
        <text x={px+11} y={Math.max(46,py+14+(s<=2?14:0))} fontSize="11" fontWeight="900" fill="#7c3aed" style={L}>{`r = ${fmt(s)}`}</text>
        <text x="262" y="121" fontSize="11" fontWeight="800" style={L}>x</text>
        <text x="160" y="160" textAnchor="middle" fontSize="11" fontWeight="900" style={L}>{`x = r cos60° = ${fmt(0.5*s)} , y = r sin60° = ${fmt(0.866*s)}`}</text>
        <text x="160" y="173" textAnchor="middle" fontSize="10" fontWeight="800" fill="#475569">كل مربع في الشبكة وحدة واحدة</text>
      </svg>); }
      case 'math_statistics': { const dev=[-4,-1,0,1,4]; const sd=Math.sqrt(34/5)*s; return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`} style={{direction:'ltr'}}>
        <text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">المتوسط والانحراف المعياري</text>
        <text x="160" y="35" textAnchor="middle" fontSize="11" fontWeight="900" fill="#b91c1c">{`المتوسط = 10 — σ = ${fmt(sd)}`}</text>
        {dev.map((d,k)=>{ const v=10+d*s; const x=52+k*48; return (<g key={k}><rect x={x} y={140-5.2*v} width="34" height={5.2*v} rx="3" fill="#7c3aed" fillOpacity="0.85"/><text x={x+17} y={133-5.2*v} textAnchor="middle" fontSize="11" fontWeight="900" fill="#5b21b6" style={L}>{fmt(v)}</text></g>); })}
        <line x1="38" y1="88" x2="292" y2="88" stroke="#dc2626" strokeWidth="3" strokeDasharray="7 4"/>
        <line x1="38" y1="140" x2="292" y2="140" stroke="#334155" strokeWidth="3"/>
        <text x="160" y="158" textAnchor="middle" fontSize="11" fontWeight="800">{s===0?'كل القيم متساوية: لا تشتت حول المتوسط':'كلما ابتعدت القيم عن المتوسط كبر الانحراف المعياري'}</text>
        <text x="160" y="173" textAnchor="middle" fontSize="11" fontWeight="800" fill="#475569">{`عامل التشتت = ${fmt(s)}`}</text>
      </svg>); }
      case 'math_conditional_normal': { const bell=(x:number)=>132-88*Math.exp(-((x-160)*(x-160))/(2*28*28)); const pts=Array.from({length:41},(_,i)=>{ const x=45+i*5.75; return `${x},${bell(x)}`; }).join(' '); const lo=160-28*s,hi=160+28*s; const shade=[`${lo},132`,...Array.from({length:25},(_,i)=>{ const x=lo+(hi-lo)*i/24; return `${x},${bell(x)}`; }),`${hi},132`].join(' '); return (<svg viewBox="0 0 320 215" className={`${box} bg-violet-50`} style={{direction:'ltr'}}>
        <text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">الاحتمال الشرطي والتوزيع الطبيعي</text>
        <polygon points={shade} fill="#7c3aed" fillOpacity="0.45"/><polyline points={pts} fill="none" stroke="#7c3aed" strokeWidth="3.5" strokeLinejoin="round"/>
        <line x1="35" y1="132" x2="290" y2="132" stroke="#334155" strokeWidth="3"/>
        <line x1="160" y1="132" x2="160" y2="40" stroke="#dc2626" strokeWidth="2" strokeDasharray="5 4"/>
        <line x1={lo} y1="132" x2={lo} y2={bell(lo)} stroke="#059669" strokeWidth="2.5" strokeDasharray="4 3"/><line x1={hi} y1="132" x2={hi} y2={bell(hi)} stroke="#059669" strokeWidth="2.5" strokeDasharray="4 3"/>
        <text x="160" y="148" textAnchor="middle" fontSize="11" fontWeight="900" fill="#b91c1c" style={L}>μ</text>
        <text x={lo-4} y="148" textAnchor="end" fontSize="10" fontWeight="900" fill="#047857" style={L}>{`μ−${fmt(s)}σ`}</text>
        <text x={hi+4} y="148" textAnchor="start" fontSize="10" fontWeight="900" fill="#047857" style={L}>{`μ+${fmt(s)}σ`}</text>
        <text x="160" y="166" textAnchor="middle" fontSize="12" fontWeight="900">{`داخل النطاق نحو ${s===1?68:95}٪ من القيم`}</text>
        <text x="160" y="186" textAnchor="middle" fontSize="11" fontWeight="900" fill="#5b21b6" style={L}>P(A|B) = P(A∩B)/P(B) = 0.2/0.5 = 0.4</text>
        <rect x="70" y="193" width="180" height="12" rx="4" fill="#ede9fe" stroke="#a78bfa" strokeWidth="2"/>
        <rect x="70" y="193" width="72" height="12" rx="4" fill="#7c3aed"/>
        <text x="70" y="214" textAnchor="middle" fontSize="9" fontWeight="800" style={L}>0</text>
        <text x="142" y="214" textAnchor="middle" fontSize="9" fontWeight="900" fill="#5b21b6" style={L}>0.4</text>
        <text x="250" y="214" textAnchor="middle" fontSize="9" fontWeight="800" style={L}>1</text>
      </svg>); }
      case 'math_induction_binomial': { const rows=[[1],[1,1],[1,2,1],[1,3,3,1],[1,4,6,4,1],[1,5,10,10,5,1],[1,6,15,20,15,6,1]]; const sel=Math.round(s); const mid=Math.floor(sel/2); return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`} style={{direction:'ltr'}}>
        <text x="160" y="17" textAnchor="middle" fontSize="12" fontWeight="900">مثلث باسكال ومعاملات ذات الحدين</text>
        {rows.map((row,r)=>(<g key={r}>{row.map((v,k)=>{ const x=160+(k-r/2)*36; const y=34+r*16; const on=r===sel; const isMid=on&&(k===mid||k===sel-mid); return (<g key={k}><circle cx={x} cy={y} r={isMid?12:on?11:9} fill={isMid?'#dc2626':on?'#7c3aed':'#ede9fe'} stroke={isMid?'#991b1b':on?'#5b21b6':'#a78bfa'} strokeWidth="2"/><text x={x} y={y+4} textAnchor="middle" fontSize={v>=10?9:11} fontWeight="900" fill={on?'#ffffff':'#5b21b6'} style={L}>{v}</text></g>); })}</g>))}
        <text x="160" y="152" textAnchor="middle" fontSize="11" fontWeight="900" style={L}>{`(a+b)${sup(sel)} coefficients: ${rows[sel].join(', ')}`}</text>
        <text x="160" y="170" textAnchor="middle" fontSize="12" fontWeight="900">{`معامل الحد الأوسط = ${rows[sel][mid]}`}</text>
      </svg>); }
      case 'math_extrema': { const f=(x:number)=>-x*x+6*x; const X=(x:number)=>55+36*x; const Y=(y:number)=>140-10*y; const pts=Array.from({length:31},(_,i)=>{ const x=i*0.2; return `${X(x)},${Y(f(x))}`; }).join(" "); const x1=Math.max(0,s-0.8); const x2=Math.min(6,s+0.8); const ty=(x:number)=>f(s)+(6-2*s)*(x-s); return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`}>
        <text x="160" y="17" textAnchor="middle" fontSize="12" fontWeight="900">تطبيقات التفاضل والقيم القصوى</text>
        <line x1="45" y1="140" x2="292" y2="140" stroke="#334155" strokeWidth="2.5"/><line x1="55" y1="140" x2="55" y2="32" stroke="#94a3b8" strokeWidth="2"/>
        {[0,3,6].map((k)=>(<text key={k} x={X(k)} y="155" textAnchor="middle" fontSize="10" fontWeight="800" style={L}>{k}</text>))}
        <polyline points={pts} fill="none" stroke="#7c3aed" strokeWidth="3.5" strokeLinejoin="round"/>
        <line x1={X(3)} y1="140" x2={X(3)} y2={Y(9)} stroke="#059669" strokeWidth="2" strokeDasharray="5 4"/>
        <circle cx={X(3)} cy={Y(9)} r="6" fill="#059669" stroke="#ffffff" strokeWidth="2"/>
        <text x={X(3)+10} y={Y(9)-4} fontSize="11" fontWeight="900" fill="#047857" style={L}>max (3, 9)</text>
        <line x1={X(x1)} y1={Y(ty(x1))} x2={X(x2)} y2={Y(ty(x2))} stroke="#dc2626" strokeWidth="3" strokeLinecap="round"/>
        <line x1={X(s)} y1="140" x2={X(s)} y2={Y(f(s))} stroke="#dc2626" strokeWidth="2" strokeDasharray="4 3"/>
        <circle cx={X(s)} cy={Y(f(s))} r="7" fill="#dc2626" stroke="#ffffff" strokeWidth="2"/>
        <text x="88" y="42" fontSize="11" fontWeight="900" fill="#5b21b6" style={L}>f(x) = −x² + 6x</text>
        <text x="160" y="171" textAnchor="middle" fontSize="12" fontWeight="900">{`قيمة الدالة ${fmt(-1*s*s+6*s)} وحدة`}</text>
      </svg>); }
      case 'math_related_rates': { const r=14+9*s; return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`}>
        <text x="160" y="17" textAnchor="middle" fontSize="12" fontWeight="900">معدلات التغير المرتبطة</text>
        <circle cx="128" cy="90" r={r+10} fill="none" stroke="#059669" strokeWidth="2.5" strokeDasharray="6 5"/>
        <circle cx="128" cy="90" r={r} fill="#7c3aed" fillOpacity="0.28" stroke="#7c3aed" strokeWidth="3.5"/>
        <line x1="128" y1="90" x2={128+r*0.707} y2={90-r*0.707} stroke="#dc2626" strokeWidth="3.5"/>
        <circle cx="128" cy="90" r="5" fill="#334155"/><circle cx={128+r*0.707} cy={90-r*0.707} r="6" fill="#dc2626"/>
        <text x={128+r*0.35} y={82-r*0.35} fontSize="11" fontWeight="900" fill="#b91c1c" style={L}>{`r = ${fmt(s)}`}</text>
        <path d={`M ${128+r+16} 78 L ${128+r+26} 90 L ${128+r+16} 102`} fill="none" stroke="#059669" strokeWidth="3.5" strokeLinecap="round"/>
        <text x="238" y="62" fontSize="11" fontWeight="900" fill="#047857" style={L}>dr/dt = 1</text>
        <text x="238" y="84" fontSize="11" fontWeight="900" fill="#5b21b6" style={L}>A = πr²</text>
        <text x="238" y="106" fontSize="11" fontWeight="900" fill="#5b21b6" style={L}>dA/dt = 2πr</text>
        <text x="238" y="128" fontSize="10" fontWeight="800" fill="#475569" style={L}>π ≈ 3</text>
        <text x="160" y="168" textAnchor="middle" fontSize="12" fontWeight="900">{`معدل المساحة ${fmt(6*s+0)} وحدة²/زمن (π ≈ 3)`}</text>
      </svg>); }
      case 'math_indefinite_integral': { const X=(x:number)=>110+38*x; const Y=(y:number)=>142-9*y; const curve=(c:number)=>Array.from({length:25},(_,i)=>{ const x=-1.6+i*0.175; return `${X(x)},${Y(x*x+c)}`; }).join(" "); return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`}>
        <text x="160" y="17" textAnchor="middle" fontSize="12" fontWeight="900">التكامل غير المحدود</text>
        <line x1="38" y1="142" x2="292" y2="142" stroke="#334155" strokeWidth="2.5"/><line x1="110" y1="142" x2="110" y2="30" stroke="#94a3b8" strokeWidth="2"/>
        {[0,1,2,3,4].map((c)=>(<polyline key={c} points={curve(c)} fill="none" stroke={c===Math.round(s)?"#7c3aed":"#c4b5fd"} strokeWidth={c===Math.round(s)?4:2} strokeLinejoin="round"/>))}
        <line x1={X(2)} y1="142" x2={X(2)} y2={Y(4+s)} stroke="#dc2626" strokeWidth="2.5" strokeDasharray="5 4"/>
        <circle cx={X(2)} cy={Y(4+s)} r="7" fill="#dc2626" stroke="#ffffff" strokeWidth="2"/>
        <text x={X(2)} y="157" textAnchor="middle" fontSize="11" fontWeight="900" style={L}>x = 2</text>
        <text x={X(2)+11} y={Y(4+s)+4} fontSize="11" fontWeight="900" fill="#b91c1c" style={L}>{`4 + ${fmt(s)}`}</text>
        <text x="42" y="42" fontSize="11" fontWeight="900" fill="#5b21b6" style={L}>{`∫2x dx = x² + C , C = ${fmt(s)}`}</text>
        <text x="160" y="171" textAnchor="middle" fontSize="12" fontWeight="900">{`قيمة الدالة الأصلية عند 2 ${fmt(1*s+4)} وحدة`}</text>
      </svg>); }
      case 'math_definite_integral': { const X=(x:number)=>60+42*x; const Y=(y:number)=>138-11*y; return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`} style={{direction:'ltr'}}>
        <text x="160" y="17" textAnchor="middle" fontSize="12" fontWeight="900">عكس حدي التكامل يعكس الإشارة</text>
        <polygon points={`${X(0)},138 ${X(s)},138 ${X(s)},${Y(2*s)}`} fill="#7c3aed" fillOpacity="0.42"/>
        <line x1="45" y1="138" x2="292" y2="138" stroke="#334155" strokeWidth="2.5"/><line x1="60" y1="138" x2="60" y2="30" stroke="#94a3b8" strokeWidth="2"/>
        <line x1={X(0)} y1={Y(0)} x2={X(4)} y2={Y(8)} stroke="#7c3aed" strokeWidth="3.5"/>
        <line x1={X(s)} y1="138" x2={X(s)} y2={Y(2*s)} stroke="#dc2626" strokeWidth="3" strokeDasharray="5 4"/>
        <circle cx={X(s)} cy={Y(2*s)} r="6" fill="#dc2626" stroke="#ffffff" strokeWidth="2"/>
        <text x={X(s)} y={Y(2*s)-11} textAnchor="middle" fontSize="11" fontWeight="900" fill="#991b1b" style={L}>{fmt(s)}</text>
        <text x="50" y="154" textAnchor="middle" fontSize="11" fontWeight="900" style={L}>0</text>
        <text x="238" y="42" fontSize="11" fontWeight="900" fill="#5b21b6" style={L}>y = 2x</text>
        <text x={62+24*s} y={132-7*s} textAnchor="middle" fontSize="12" fontWeight="900" fill="#4c1d95" style={L}>{`+${fmt(s*s)}`}</text>
        <line x1={X(s)} y1="152" x2="70" y2="152" stroke="#059669" strokeWidth="3"/><polygon points="60,152 72,146 72,158" fill="#059669"/>
        <text x="160" y="170" textAnchor="middle" fontSize="11" fontWeight="900" style={L}>{`∫0→${fmt(s)} 2x dx = +${fmt(s*s)}   ,   ∫${fmt(s)}→0 2x dx = −${fmt(s*s)}`}</text>
      </svg>); }
      case 'math_riemann': { const n=Math.max(1,Math.round(s)); const w=220/n; return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`}>
        <text x="160" y="17" textAnchor="middle" fontSize="12" fontWeight="900">تقريب المساحات ومجاميع ريمان</text>
        {Array.from({length:n},(_,k)=>{ const h=24*(4*(k+1)/n); return (<rect key={k} x={55+k*w} y={142-h} width={w} height={h} fill="#7c3aed" fillOpacity="0.38" stroke="#5b21b6" strokeWidth="2"/>); })}
        <line x1="42" y1="142" x2="292" y2="142" stroke="#334155" strokeWidth="2.5"/><line x1="55" y1="142" x2="55" y2="32" stroke="#94a3b8" strokeWidth="2"/>
        <line x1="55" y1="142" x2="275" y2="46" stroke="#dc2626" strokeWidth="3.5"/>
        <text x="238" y="40" fontSize="11" fontWeight="900" fill="#b91c1c" style={L}>y = x</text>
        <text x="55" y="157" textAnchor="middle" fontSize="11" fontWeight="900" style={L}>0</text>
        <text x="275" y="157" textAnchor="middle" fontSize="11" fontWeight="900" style={L}>4</text>
        <text x="92" y="46" fontSize="11" fontWeight="900" fill="#5b21b6" style={L}>{`n = ${fmt(s)}`}</text>
        <text x="160" y="171" textAnchor="middle" fontSize="12" fontWeight="900">{`مجموع ريمان الأيمن ${fmt(8/s+8)} وحدة²`}</text>
      </svg>); }
      case 'math_differential_equations': { const X=(t:number)=>55+110*t; const Y=(y:number)=>142-9*y; const pts=Array.from({length:31},(_,i)=>{ const t=i/15; return `${X(t)},${Y(3*Math.exp(0.3*s*(t-1)))}`; }).join(" "); return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`}>
        <text x="160" y="17" textAnchor="middle" fontSize="12" fontWeight="900">المعادلات التفاضلية البسيطة</text>
        {[0.25,0.75,1.25,1.75].map((t)=>[1.5,3.5,5.5].map((y)=>{ const d=Math.min(15,0.65*s*y); return (<line key={`${t}-${y}`} x1={X(t)-8} y1={Y(y)+d} x2={X(t)+8} y2={Y(y)-d} stroke="#c4b5fd" strokeWidth="2.5" strokeLinecap="round"/>); }))}
        <line x1="42" y1="142" x2="292" y2="142" stroke="#334155" strokeWidth="2.5"/><line x1="55" y1="142" x2="55" y2="30" stroke="#94a3b8" strokeWidth="2"/>
        <polyline points={pts} fill="none" stroke="#7c3aed" strokeWidth="3.5" strokeLinejoin="round"/>
        <line x1={X(1)-26} y1={Y(3)+Math.min(26,6.4*s)} x2={X(1)+26} y2={Y(3)-Math.min(26,6.4*s)} stroke="#dc2626" strokeWidth="3" strokeLinecap="round"/>
        <circle cx={X(1)} cy={Y(3)} r="7" fill="#dc2626" stroke="#ffffff" strokeWidth="2"/>
        <text x={X(1)+12} y={Y(3)+16} fontSize="11" fontWeight="900" fill="#b91c1c" style={L}>y = 3</text>
        <text x="205" y="42" fontSize="12" fontWeight="900" fill="#5b21b6" style={L}>{`y′ = ${fmt(s)}y`}</text>
        <text x="160" y="168" textAnchor="middle" fontSize="12" fontWeight="900">{`المعدل الحالي ${fmt(3*s+0)} وحدة/زمن`}</text>
      </svg>); }
      case 'math_vectors': { const ox=105,oy=132,ux=193,uy=132,vx=ox+22*s,vy=66; const ang=Math.atan2(vy-oy,vx-ox); const ah=(a:number)=>`${vx-14*Math.cos(ang+a)},${vy-14*Math.sin(ang+a)}`; return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`} style={{direction:'ltr'}}>
        <text x="160" y="17" textAnchor="middle" fontSize="12" fontWeight="900">متجهان وضربهما القياسي</text>
        {[-3,-2,-1,0,1,2,3,4].map((k)=>(<line key={k} x1={ox+22*k} y1="42" x2={ox+22*k} y2="132" stroke="#e9d5ff"/>))}
        {[0,1,2,3].map((k)=>(<line key={k} x1="39" y1={oy-22*k} x2="215" y2={oy-22*k} stroke="#e9d5ff"/>))}
        <line x1="30" y1="132" x2="255" y2="132" stroke="#334155" strokeWidth="2.5"/><line x1="105" y1="148" x2="105" y2="34" stroke="#94a3b8" strokeWidth="2"/>
        {s===0?<path d="M105 118 L119 118 L119 132" fill="none" stroke="#059669" strokeWidth="3"/>:null}
        <line x1={ox} y1={oy} x2={ux} y2={uy} stroke="#dc2626" strokeWidth="4" strokeLinecap="round"/><polygon points={`${ux+10},${uy} ${ux-4},${uy-7} ${ux-4},${uy+7}`} fill="#dc2626"/>
        <line x1={ox} y1={oy} x2={vx} y2={vy} stroke="#7c3aed" strokeWidth="4" strokeLinecap="round"/><polygon points={`${vx},${vy} ${ah(0.42)} ${ah(-0.42)}`} fill="#7c3aed"/>
        <text x="150" y="152" textAnchor="middle" fontSize="11" fontWeight="900" fill="#991b1b" style={L}>u = (4, 0)</text>
        <text x={Math.min(272,Math.max(48,vx))} y="52" textAnchor="middle" fontSize="11" fontWeight="900" fill="#5b21b6" style={L}>{`v = (${fmt(s)}, 3)`}</text>
        <text x="252" y="86" textAnchor="middle" fontSize="11" fontWeight="900" fill="#334155" style={L}>{`u·v = ${fmt(4*s)}`}</text>
        <text x="160" y="170" textAnchor="middle" fontSize="12" fontWeight="900">{s===0?'الضرب القياسي صفر: المتجهان متعامدان':`u·v = 4×${fmt(s)} + 0×3 = ${fmt(4*s)}`}</text>
      </svg>); }
      case 'chem_hydrocarbons': { const n=Math.max(1,Math.min(5,Math.round(s))); const pts=Array.from({length:n},(_,i)=>({x:160-(n-1)*24+i*48,y:i%2?96:76})); const hs=pts.flatMap((p,i)=>{const a=[{x:p.x,y:p.y-24},{x:p.x,y:p.y+24}]; if(i===0)a.push({x:p.x-24,y:p.y}); if(i===n-1&&n>1)a.push({x:p.x+24,y:p.y}); if(n===1)a.push({x:p.x+24,y:p.y}); return a.map(h=>({...h,cx:p.x,cy:p.y}));}); return (<svg viewBox="0 0 320 175" className={`${box} bg-pink-50`}>
<text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">سلسلة ألكان تنمو ذرة كربون كل مرة</text>
{hs.map((h,i)=>(<line key={'b'+i} x1={h.cx} y1={h.cy} x2={h.x} y2={h.y} stroke="#94a3b8" strokeWidth="2"/>))}
{pts.slice(1).map((p,i)=>(<line key={'c'+i} x1={pts[i].x} y1={pts[i].y} x2={p.x} y2={p.y} stroke="#334155" strokeWidth="4"/>))}
{hs.map((h,i)=>(<g key={'h'+i}><circle cx={h.x} cy={h.y} r="8" fill="#fff" stroke="#64748b"/><text x={h.x} y={h.y+3} textAnchor="middle" fontSize="8" fontWeight="800" style={L}>H</text></g>))}
{pts.map((p,i)=>(<g key={'a'+i}><circle cx={p.x} cy={p.y} r="13" fill="#1e293b" stroke="#fff" strokeWidth="2"/><text x={p.x} y={p.y+4} textAnchor="middle" fontSize="11" fontWeight="900" fill="#fff" style={L}>C</text></g>))}
<text x="160" y="140" textAnchor="middle" fontSize="13" fontWeight="900" fill="#9d174d" style={L}>{`C${n}H${2*n+2}`}</text>
<text x="160" y="162" textAnchor="middle" fontSize="12" fontWeight="900">{`عدد الهيدروجين ${fmt(2*s+2)} ذرة`}</text>
</svg>); }
      case 'chem_organic_derivatives': { const n=Math.max(1,Math.min(4,Math.round(s))); const pts=Array.from({length:n},(_,i)=>({x:52+i*46,y:i%2?98:78})); const last=pts[n-1]; const ox=last.x+48; const oy=last.y===78?98:78; return (<svg viewBox="0 0 320 175" className={`${box} bg-pink-50`}>
<text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">مشتق عضوي: سلسلة كربون تحمل مجموعة وظيفية</text>
{pts.map((p,i)=>(<g key={'h'+i}><line x1={p.x} y1={p.y} x2={p.x} y2={p.y-22} stroke="#94a3b8" strokeWidth="2"/><line x1={p.x} y1={p.y} x2={p.x} y2={p.y+22} stroke="#94a3b8" strokeWidth="2"/><circle cx={p.x} cy={p.y-24} r="7" fill="#fff" stroke="#64748b"/><circle cx={p.x} cy={p.y+24} r="7" fill="#fff" stroke="#64748b"/><text x={p.x} y={p.y-21} textAnchor="middle" fontSize="7" fontWeight="800" style={L}>H</text><text x={p.x} y={p.y+27} textAnchor="middle" fontSize="7" fontWeight="800" style={L}>H</text></g>))}
{pts.slice(1).map((p,i)=>(<line key={'c'+i} x1={pts[i].x} y1={pts[i].y} x2={p.x} y2={p.y} stroke="#334155" strokeWidth="4"/>))}
<line x1={last.x} y1={last.y} x2={ox} y2={oy} stroke="#dc2626" strokeWidth="4"/>
{pts.map((p,i)=>(<g key={'a'+i}><circle cx={p.x} cy={p.y} r="13" fill="#1e293b" stroke="#fff" strokeWidth="2"/><text x={p.x} y={p.y+4} textAnchor="middle" fontSize="11" fontWeight="900" fill="#fff" style={L}>C</text></g>))}
<circle cx={ox} cy={oy} r="14" fill="#dc2626" stroke="#fff" strokeWidth="2"/><text x={ox} y={oy+4} textAnchor="middle" fontSize="11" fontWeight="900" fill="#fff" style={L}>O</text>
<line x1={ox+12} y1={oy-7} x2={ox+30} y2={oy-18} stroke="#dc2626" strokeWidth="3"/><circle cx={ox+36} cy={oy-21} r="8" fill="#fff" stroke="#64748b"/><text x={ox+36} y={oy-18} textAnchor="middle" fontSize="8" fontWeight="800" style={L}>H</text>
<rect x={ox-24} y="122" width="72" height="20" rx="9" fill="#fee2e2" stroke="#dc2626"/><text x={ox+12} y="136" textAnchor="middle" fontSize="11" fontWeight="900" fill="#991b1b" style={L}>-OH كحول</text>
<text x="48" y="136" textAnchor="middle" fontSize="11" fontWeight="800" fill="#475569">{`سلسلة ${fmt(s)} كربون`}</text>
<text x="160" y="162" textAnchor="middle" fontSize="12" fontWeight="900">{`الكتلة المولية ${fmt(14*s+18)} غ/مول`}</text>
</svg>); }
      case 'chem_polymers': { const n=Math.max(1,Math.min(6,Math.round(s))); const units=Array.from({length:n},(_,i)=>i); const x0=210-n*15; return (<svg viewBox="0 0 320 175" className={`${box} bg-pink-50`}>
<text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">بلمرة الإيثيلين: وحدات متكررة في سلسلة</text>
<g><line x1="34" y1="66" x2="58" y2="66" stroke="#334155" strokeWidth="3"/><line x1="34" y1="74" x2="58" y2="74" stroke="#334155" strokeWidth="3"/><circle cx="30" cy="70" r="11" fill="#1e293b"/><circle cx="62" cy="70" r="11" fill="#1e293b"/><text x="30" y="74" textAnchor="middle" fontSize="9" fontWeight="900" fill="#fff" style={L}>C</text><text x="62" y="74" textAnchor="middle" fontSize="9" fontWeight="900" fill="#fff" style={L}>C</text><text x="46" y="98" textAnchor="middle" fontSize="10" fontWeight="800" style={L}>CH₂=CH₂</text><text x="46" y="112" textAnchor="middle" fontSize="10" fontWeight="700">مونومر</text></g>
<path d="M82 70 L104 70 M96 62 L105 70 L96 78" fill="none" stroke="#db2777" strokeWidth="3"/>
<path d={`M${x0+8} 42 L${x0} 42 L${x0} 104 L${x0+8} 104`} fill="none" stroke="#334155" strokeWidth="3"/>
<path d={`M${x0+n*30-8} 42 L${x0+n*30} 42 L${x0+n*30} 104 L${x0+n*30-8} 104`} fill="none" stroke="#334155" strokeWidth="3"/>
{units.map(i=>(<g key={i}><line x1={x0+6+i*30} y1={i%2?84:62} x2={x0+20+i*30} y2={i%2?62:84} stroke="#334155" strokeWidth="3"/>{i<n-1?<line x1={x0+20+i*30} y1={i%2?62:84} x2={x0+36+i*30} y2={i%2?62:84} stroke="#334155" strokeWidth="3"/>:null}<circle cx={x0+6+i*30} cy={i%2?84:62} r="9" fill="#2563eb"/><circle cx={x0+20+i*30} cy={i%2?62:84} r="9" fill="#059669"/><text x={x0+6+i*30} y={(i%2?84:62)+3} textAnchor="middle" fontSize="7" fontWeight="900" fill="#fff" style={L}>C</text><text x={x0+20+i*30} y={(i%2?62:84)+3} textAnchor="middle" fontSize="7" fontWeight="900" fill="#fff" style={L}>C</text></g>))}
<text x={x0+n*30+12} y="112" fontSize="14" fontWeight="900" fill="#9d174d" style={L}>{n}</text>
<text x="205" y="128" textAnchor="middle" fontSize="11" fontWeight="800" style={L}>{`[-CH2-CH2-]${n}`}</text>
<text x="160" y="162" textAnchor="middle" fontSize="12" fontWeight="900">{`كتلة السلسلة ${fmt(28*s)} غ/مول`}</text>
</svg>); }
      case 'chem_biochem': { const n=Math.max(1,Math.min(6,Math.round(s))); const cols=["#2563eb","#059669","#d97706","#7c3aed","#db2777","#0891b2"]; const pts=Array.from({length:n},(_,i)=>({x:160-(n-1)*24+i*48,y:66+(i%2)*16})); return (<svg viewBox="0 0 320 175" className={`${box} bg-pink-50`}>
<text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">ببتيد من أحماض أمينية تربطها روابط ببتيدية</text>
{pts.slice(1).map((p,i)=>(<g key={'b'+i}><line x1={pts[i].x+14} y1={pts[i].y} x2={p.x-14} y2={p.y} stroke="#dc2626" strokeWidth="5"/><text x={(pts[i].x+p.x)/2} y={Math.min(pts[i].y,p.y)-10} textAnchor="middle" fontSize="8" fontWeight="900" fill="#991b1b" style={L}>CO-NH</text></g>))}
{pts.map((p,i)=>(<g key={i}><line x1={p.x} y1={p.y-14} x2={p.x+(i%2?10:-10)} y2={p.y-30} stroke={cols[i]} strokeWidth="3"/><circle cx={p.x+(i%2?13:-13)} cy={p.y-34} r="8" fill={cols[i]} opacity="0.55"/><text x={p.x+(i%2?13:-13)} y={p.y-31} textAnchor="middle" fontSize="8" fontWeight="900" fill="#fff" style={L}>R</text><circle cx={p.x} cy={p.y} r="16" fill={cols[i]} stroke="#fff" strokeWidth="2"/><text x={p.x} y={p.y+3} textAnchor="middle" fontSize="8" fontWeight="900" fill="#fff" style={L}>AA</text></g>))}
<g opacity="0.9"><path d="M52 132 Q82 112 112 132 T172 132 T232 132 T292 132" fill="none" stroke="#2563eb" strokeWidth="3"/><path d="M52 132 Q82 150 112 132 T172 132 T232 132 T292 132" fill="none" stroke="#db2777" strokeWidth="3"/>{[67,97,127,157,187,217,247,277].map(x=>(<line key={x} x1={x} y1="124" x2={x} y2="140" stroke="#94a3b8" strokeWidth="2"/>))}<text x="160" y="152" textAnchor="middle" fontSize="9" fontWeight="700" fill="#475569">DNA يحمل شفرة ترتيب الأحماض في البروتين</text></g>
<text x="160" y="166" textAnchor="middle" fontSize="12" fontWeight="900">{`عدد الروابط الببتيدية ${fmt(s-1)} رابطة`}</text>
</svg>); }
      case 'chem_nuclear': { const t=Math.max(0,Math.min(4,Math.round(s))); const remain=Math.round(16/(2**t)); const pos=Array.from({length:16},(_,i)=>({x:88+(i%4)*22-33+(Math.floor(i/4)%2)*7,y:58+Math.floor(i/4)*22})); return (<svg viewBox="0 0 320 175" className={`${box} bg-pink-50`}>
<text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">اضمحلال نووي: نصف النوى يتحلل كل عمر نصف</text>
<circle cx="88" cy="82" r="52" fill="#ede9fe" stroke="#7c3aed" strokeWidth="2" strokeDasharray="5 4"/>
{pos.map((p,i)=>(<g key={i} opacity={i<remain?1:0.18}><circle cx={p.x} cy={p.y} r="10" fill={i%2?"#64748b":"#dc2626"} stroke="#fff"/><text x={p.x} y={p.y+3} textAnchor="middle" fontSize="8" fontWeight="900" fill="#fff" style={L}>{i%2?"n":"p"}</text></g>))}
<text x="88" y="148" textAnchor="middle" fontSize="10" fontWeight="800">{`نوى باقية ${remain} من 16`}</text>
<path d="M146 62 Q205 38 258 48" fill="none" stroke="#d97706" strokeWidth="3" strokeDasharray="6 4"/><path d="M248 40 L260 48 L247 55" fill="none" stroke="#d97706" strokeWidth="3"/>
<g><circle cx="272" cy="42" r="9" fill="#dc2626"/><circle cx="288" cy="42" r="9" fill="#64748b"/><circle cx="272" cy="58" r="9" fill="#64748b"/><circle cx="288" cy="58" r="9" fill="#dc2626"/><text x="280" y="80" textAnchor="middle" fontSize="11" fontWeight="900" fill="#92400e" style={L}>α = He</text></g>
<path d="M146 104 Q200 126 250 112" fill="none" stroke="#2563eb" strokeWidth="3" strokeDasharray="2 5"/><circle cx="262" cy="110" r="8" fill="#2563eb"/><text x="262" y="113" textAnchor="middle" fontSize="9" fontWeight="900" fill="#fff" style={L}>e-</text><text x="262" y="132" textAnchor="middle" fontSize="10" fontWeight="900" fill="#1d4ed8" style={L}>β</text>
<path d="M170 84 q8-12 16 0 q8 12 16 0 q8-12 16 0" fill="none" stroke="#059669" strokeWidth="3"/><text x="228" y="88" fontSize="12" fontWeight="900" fill="#047857" style={L}>γ</text>
<text x="160" y="166" textAnchor="middle" fontSize="12" fontWeight="900">{`الكتلة المتبقية ${fmt(80/(2**s))} غرام بعد ${fmt(s)} عمر نصف`}</text>
</svg>); }
      case 'chem_industrial_env': { const eff=Math.max(1,Math.min(9,Math.round(s))); const out=10-eff; const dots=Array.from({length:10},(_,i)=>i); return (<svg viewBox="0 0 320 175" className={`${box} bg-pink-50`}>
<text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">مصنع ومرشح يحجز الملوثات قبل خروجها</text>
<rect x="22" y="92" width="76" height="48" fill="#cbd5e1" stroke="#334155" strokeWidth="2"/><path d="M22 92 L48 72 L72 92 L98 72 L98 92" fill="#94a3b8" stroke="#334155" strokeWidth="2"/><rect x="34" y="42" width="14" height="42" fill="#64748b"/><rect x="62" y="52" width="14" height="32" fill="#64748b"/>
{[38,56,74].map((x,i)=>(<circle key={x} cx={x} cy={34-i*4} r={7+i*2} fill="#94a3b8" opacity="0.65"/>))}
<rect x="36" y="108" width="16" height="16" fill="#fde68a" stroke="#334155"/><rect x="62" y="108" width="16" height="16" fill="#fde68a" stroke="#334155"/>
<path d="M104 88 L132 88 M124 80 L133 88 L124 96" fill="none" stroke="#334155" strokeWidth="3"/>
<rect x="140" y="52" width="52" height="88" rx="8" fill="#ecfdf5" stroke="#059669" strokeWidth="3"/>
{[152,166,180].map(x=>(<line key={x} x1={x} y1="56" x2={x} y2="136" stroke="#059669" strokeWidth="2" strokeDasharray="4 3"/>))}
{dots.slice(0,eff).map(i=>(<circle key={'t'+i} cx={150+(i%3)*16} cy={66+Math.floor(i/3)*24} r="6" fill="#78350f"/>))}
<text x="166" y="154" textAnchor="middle" fontSize="10" fontWeight="900" fill="#047857">{`محتجزة ${eff*10}٪`}</text>
<path d="M198 88 L224 88 M216 80 L225 88 L216 96" fill="none" stroke="#059669" strokeWidth="3"/>
{dots.slice(0,out).map(i=>(<circle key={'o'+i} cx={242+(i%3)*22} cy={62+Math.floor(i/3)*24} r="7" fill="#a16207" opacity="0.8"/>))}
<path d="M238 128 q18-12 36 0 q18 12 36 0" fill="none" stroke="#38bdf8" strokeWidth="3"/>
<text x="274" y="148" textAnchor="middle" fontSize="10" fontWeight="800" fill="#0369a1">هواء أنقى</text>
<text x="160" y="168" textAnchor="middle" fontSize="12" fontWeight="900">{`الملوث الخارج ${fmt(-10*s+100)} وحدة`}</text>
</svg>); }
      case 'chem_naming': { const n=Math.max(1,Math.min(4,Math.round(s))); const around=[{x:160,y:42},{x:216,y:88},{x:160,y:132},{x:104,y:88}].slice(0,n); const grid=[0,1,2,3].flatMap(r=>[0,1,2,3].map(c=>({x:28+c*18,y:48+r*24,plus:(r+c)%2===0}))); return (<svg viewBox="0 0 320 175" className={`${box} bg-pink-50`}>
<text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">تسمية أيونية: الشحنات تتوازن في الشبكة البلورية</text>
{grid.map((g,i)=>(<g key={i} opacity="0.75"><circle cx={g.x} cy={g.y} r={g.plus?7:9} fill={g.plus?"#f59e0b":"#38bdf8"} stroke="#fff"/><text x={g.x} y={g.y+3} textAnchor="middle" fontSize="8" fontWeight="900" fill="#fff" style={L}>{g.plus?"+":"-"}</text></g>))}
<text x="55" y="150" textAnchor="middle" fontSize="9" fontWeight="700" fill="#475569">شبكة أيونية</text>
{around.map((p,i)=>(<line key={'l'+i} x1="160" y1="88" x2={p.x} y2={p.y} stroke="#94a3b8" strokeWidth="2" strokeDasharray="4 3"/>))}
<circle cx="160" cy="88" r="24" fill="#f59e0b" stroke="#92400e" strokeWidth="2"/><text x="160" y="84" textAnchor="middle" fontSize="13" fontWeight="900" fill="#fff" style={L}>M</text><text x="160" y="100" textAnchor="middle" fontSize="11" fontWeight="900" fill="#fff" style={L}>{`${n}+`}</text>
{around.map((p,i)=>(<g key={i}><circle cx={p.x} cy={p.y} r="17" fill="#38bdf8" stroke="#0369a1" strokeWidth="2"/><text x={p.x} y={p.y+1} textAnchor="middle" fontSize="11" fontWeight="900" fill="#fff" style={L}>X</text><text x={p.x} y={p.y+13} textAnchor="middle" fontSize="10" fontWeight="900" fill="#fff" style={L}>1-</text></g>))}
<rect x="238" y="58" width="68" height="54" rx="9" fill="#fff" stroke="#db2777" strokeWidth="2"/><text x="272" y="80" textAnchor="middle" fontSize="16" fontWeight="900" fill="#9d174d" style={L}>{n===1?"MX":`MX${n}`}</text><text x="272" y="100" textAnchor="middle" fontSize="9" fontWeight="800">كاتيون ثم أنيون</text>
<text x="160" y="166" textAnchor="middle" fontSize="12" fontWeight="900">{`عدد الأنيونات ${fmt(s)} أنيون`}</text>
</svg>); }
      case 'chem_alkenes_alkynes': { const n=Math.max(2,Math.min(5,Math.round(s))); const pts=Array.from({length:n},(_,i)=>({x:160-(n-1)*27+i*54,y:i<2?86:(i%2?98:76)})); const hs=pts.flatMap((p,i)=>{const c=i===0?1:i===1?(n===2?1:0):i===n-1?3:2; const dirs=[{x:p.x,y:p.y-25},{x:p.x,y:p.y+25},{x:p.x+25,y:p.y}]; return dirs.slice(0,c).map(h=>({...h,cx:p.x,cy:p.y}));}); return (<svg viewBox="0 0 320 175" className={`${box} bg-pink-50`}>
<text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">ألكاين: رابطة ثلاثية تنقص الهيدروجين</text>
<g><rect x="240" y="26" width="72" height="20" rx="10" fill="#dbeafe" stroke="#2563eb"/><text x="276" y="40" textAnchor="middle" fontSize="10" fontWeight="900" fill="#1d4ed8">ألكين C=C</text></g>
{hs.map((h,i)=>(<line key={'b'+i} x1={h.cx} y1={h.cy} x2={h.x} y2={h.y} stroke="#94a3b8" strokeWidth="2"/>))}
{[-6,0,6].map(d=>(<line key={d} x1={pts[0].x+12} y1={86+d} x2={pts[1].x-12} y2={86+d} stroke="#db2777" strokeWidth="3"/>))}
{pts.slice(2).map((p,i)=>(<line key={'c'+i} x1={pts[i+1].x} y1={pts[i+1].y} x2={p.x} y2={p.y} stroke="#334155" strokeWidth="4"/>))}
{hs.map((h,i)=>(<g key={'h'+i}><circle cx={h.x} cy={h.y} r="8" fill="#fff" stroke="#64748b"/><text x={h.x} y={h.y+3} textAnchor="middle" fontSize="8" fontWeight="800" style={L}>H</text></g>))}
{pts.map((p,i)=>(<g key={'a'+i}><circle cx={p.x} cy={p.y} r="13" fill={i<2?"#9d174d":"#1e293b"} stroke="#fff" strokeWidth="2"/><text x={p.x} y={p.y+4} textAnchor="middle" fontSize="11" fontWeight="900" fill="#fff" style={L}>C</text></g>))}
<text x={(pts[0].x+pts[1].x)/2} y="122" textAnchor="middle" fontSize="11" fontWeight="900" fill="#9d174d" style={L}>C≡C</text>
<text x="160" y="142" textAnchor="middle" fontSize="12" fontWeight="900" style={L}>{`C${n}H${2*n-2}`}</text>
<text x="160" y="164" textAnchor="middle" fontSize="12" fontWeight="900">{`عدد الهيدروجين ${fmt(2*s-2)} ذرة`}</text>
</svg>); }
      case 'chem_esters_amides': { const n=Math.max(2,Math.min(6,Math.round(s))); const left=Array.from({length:n-2},(_,i)=>({x:118-i*30,y:i%2?98:80})); return (<svg viewBox="0 0 320 175" className={`${box} bg-pink-50`}>
<text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">إستر: كربونيل مرتبط بأكسجين، وقارنه بالأميد</text>
{left.slice(1).map((p,i)=>(<line key={i} x1={left[i].x} y1={left[i].y} x2={p.x} y2={p.y} stroke="#334155" strokeWidth="4"/>))}
<line x1={left[0].x} y1={left[0].y} x2="150" y2="88" stroke="#334155" strokeWidth="4"/>
{left.map((p,i)=>(<g key={'c'+i}><circle cx={p.x} cy={p.y} r="12" fill="#1e293b" stroke="#fff" strokeWidth="2"/><text x={p.x} y={p.y+4} textAnchor="middle" fontSize="10" fontWeight="900" fill="#fff" style={L}>C</text></g>))}
<line x1="146" y1="78" x2="146" y2="52" stroke="#dc2626" strokeWidth="3"/><line x1="154" y1="78" x2="154" y2="52" stroke="#dc2626" strokeWidth="3"/>
<circle cx="150" cy="88" r="14" fill="#9d174d" stroke="#fff" strokeWidth="2"/><text x="150" y="92" textAnchor="middle" fontSize="11" fontWeight="900" fill="#fff" style={L}>C</text>
<circle cx="150" cy="42" r="12" fill="#dc2626" stroke="#fff" strokeWidth="2"/><text x="150" y="46" textAnchor="middle" fontSize="10" fontWeight="900" fill="#fff" style={L}>O</text>
<line x1="162" y1="94" x2="190" y2="106" stroke="#dc2626" strokeWidth="4"/><circle cx="200" cy="110" r="13" fill="#dc2626" stroke="#fff" strokeWidth="2"/><text x="200" y="114" textAnchor="middle" fontSize="11" fontWeight="900" fill="#fff" style={L}>O</text>
<line x1="212" y1="104" x2="236" y2="90" stroke="#334155" strokeWidth="4"/><circle cx="246" cy="86" r="12" fill="#1e293b" stroke="#fff" strokeWidth="2"/><text x="246" y="90" textAnchor="middle" fontSize="10" fontWeight="900" fill="#fff" style={L}>C</text>
<rect x="126" y="122" width="112" height="21" rx="10" fill="#fce7f3" stroke="#db2777"/><text x="182" y="137" textAnchor="middle" fontSize="11" fontWeight="900" fill="#9d174d" style={L}>-C(=O)-O- إستر</text>
<g><rect x="238" y="116" width="72" height="30" rx="8" fill="#eff6ff" stroke="#2563eb"/><text x="274" y="130" textAnchor="middle" fontSize="10" fontWeight="900" fill="#1d4ed8" style={L}>-C(=O)-N-</text><text x="274" y="142" textAnchor="middle" fontSize="9" fontWeight="800">أميد</text></g>
<text x="160" y="164" textAnchor="middle" fontSize="12" fontWeight="900">{`الكتلة المولية التقريبية ${fmt(14*s+32)} غ/مول`}</text>
</svg>); }
      case 'chem_amino_acids': { const n=Math.max(1,Math.min(6,Math.round(s))); const beads=Array.from({length:n},(_,i)=>i); return (<svg viewBox="0 0 320 175" className={`${box} bg-pink-50`}>
<text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">حمض أميني: أمين وكربوكسيل حول كربون ألفا</text>
<line x1="118" y1="76" x2="76" y2="58" stroke="#2563eb" strokeWidth="4"/><line x1="118" y1="76" x2="162" y2="58" stroke="#dc2626" strokeWidth="4"/><line x1="118" y1="76" x2="118" y2="38" stroke="#059669" strokeWidth="4"/><line x1="118" y1="76" x2="118" y2="108" stroke="#94a3b8" strokeWidth="3"/>
<circle cx="62" cy="52" r="17" fill="#2563eb" stroke="#fff" strokeWidth="2"/><text x="62" y="56" textAnchor="middle" fontSize="10" fontWeight="900" fill="#fff" style={L}>NH2</text>
<circle cx="178" cy="52" r="19" fill="#dc2626" stroke="#fff" strokeWidth="2"/><text x="178" y="56" textAnchor="middle" fontSize="10" fontWeight="900" fill="#fff" style={L}>COOH</text>
<circle cx="118" cy="30" r="12" fill="#059669" stroke="#fff" strokeWidth="2"/><text x="118" y="34" textAnchor="middle" fontSize="11" fontWeight="900" fill="#fff" style={L}>R</text>
<circle cx="118" cy="76" r="15" fill="#1e293b" stroke="#fff" strokeWidth="2"/><text x="118" y="80" textAnchor="middle" fontSize="11" fontWeight="900" fill="#fff" style={L}>Cα</text>
<circle cx="118" cy="116" r="9" fill="#fff" stroke="#64748b"/><text x="118" y="119" textAnchor="middle" fontSize="8" fontWeight="800" style={L}>H</text>
<text x="62" y="84" textAnchor="middle" fontSize="9" fontWeight="800" fill="#1d4ed8">قاعدي</text><text x="178" y="84" textAnchor="middle" fontSize="9" fontWeight="800" fill="#991b1b">حمضي</text>
<g><path d="M228 44 q14 20 0 30 q-14-10 0-30" fill="#38bdf8" stroke="#0369a1"/><text x="228" y="88" textAnchor="middle" fontSize="10" fontWeight="900" fill="#0369a1" style={L}>-H2O</text><text x="228" y="102" textAnchor="middle" fontSize="9" fontWeight="700">عند كل رابطة</text></g>
{beads.map(i=>(<g key={i}>{i>0?<line x1={196+(i-1)*20} y1="128" x2={196+i*20} y2="128" stroke="#dc2626" strokeWidth="4"/>:null}<circle cx={196+i*20} cy="128" r="9" fill="#7c3aed" stroke="#fff"/><text x={196+i*20} y="131" textAnchor="middle" fontSize="7" fontWeight="900" fill="#fff" style={L}>AA</text></g>))}
<text x="62" y="140" textAnchor="middle" fontSize="10" fontWeight="800">{`ببتيد من ${fmt(s)}`}</text>
<text x="160" y="164" textAnchor="middle" fontSize="12" fontWeight="900">{`الكتلة التقريبية ${fmt(82*s+18)} غ/مول`}</text>
</svg>); }
      case 'chem_green': { const n=Math.max(1,Math.min(9,Math.round(s))); const tilt=(5-n)*1.6; const dots=Array.from({length:10},(_,i)=>i); return (<svg viewBox="0 0 320 175" className={`${box} bg-pink-50`}>
<text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">اقتصاد الذرة: كم من المتفاعلات صار ناتجًا مرغوبًا؟</text>
<line x1="160" y1="42" x2="160" y2="118" stroke="#334155" strokeWidth="5"/><path d="M132 140 L188 140 L160 112 Z" fill="#cbd5e1" stroke="#334155" strokeWidth="2"/><circle cx="160" cy="42" r="7" fill="#334155"/>
<g transform={`rotate(${tilt} 160 42)`}><line x1="58" y1="42" x2="262" y2="42" stroke="#334155" strokeWidth="4"/>
<line x1="72" y1="42" x2="48" y2="78" stroke="#64748b" strokeWidth="2"/><line x1="72" y1="42" x2="96" y2="78" stroke="#64748b" strokeWidth="2"/><path d="M42 78 Q72 98 102 78" fill="#e0f2fe" stroke="#0369a1" strokeWidth="3"/>
<line x1="248" y1="42" x2="224" y2="78" stroke="#64748b" strokeWidth="2"/><line x1="248" y1="42" x2="272" y2="78" stroke="#64748b" strokeWidth="2"/><path d="M218 78 Q248 98 278 78" fill="#dcfce7" stroke="#059669" strokeWidth="3"/></g>
{dots.map(i=>(<circle key={'a'+i} cx={52+(i%5)*11} cy={62+Math.floor(i/5)*13} r="5" fill={i<n?"#059669":"#94a3b8"}/>))}
<text x="72" y="112" textAnchor="middle" fontSize="10" fontWeight="800">متفاعلات 100 غ</text>
{dots.slice(0,n).map(i=>(<circle key={'p'+i} cx={228+(i%5)*11} cy={62+Math.floor(i/5)*13} r="5" fill="#059669"/>))}
<text x="248" y="112" textAnchor="middle" fontSize="10" fontWeight="900" fill="#047857">{`ناتج ${n*10} غ`}</text>
{dots.slice(0,10-n).map(i=>(<circle key={'w'+i} cx={286+(i%2)*12} cy={118+Math.floor(i/2)*10} r="4" fill="#94a3b8"/>))}
<text x="292" y="108" textAnchor="middle" fontSize="9" fontWeight="800" fill="#64748b">نفايات</text>
<text x="160" y="164" textAnchor="middle" fontSize="12" fontWeight="900">{`اقتصاد الذرة ${fmt(10*s)} ٪`}</text>
</svg>); }
      case 'bio_worms_mollusks': { const names=["الدودة المفلطحة","الدودة الأسطوانية","دودة الأرض","الحلزون","الأخطبوط"]; const feats=["جسم مفلطح بلا تجويف","جسم أسطواني مدبب الطرفين","جسم مقسم إلى حلقات","قدم عضلية وصدفة","أذرع وقدم عضلية معدلة"]; const i=Math.min(4,Math.max(0,s-1)); const cx=[36,98,160,222,284]; return (<svg viewBox="0 0 320 175" className={`${box} bg-lime-50`}>
<text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">الديدان والرخويات</text>
<path d="M0 132 Q80 122 160 132 T320 132 V175 H0 Z" fill="#d9f99d" opacity="0.7"/>
<ellipse cx={cx[i]} cy="82" rx="30" ry="44" fill="none" stroke="#16a34a" strokeWidth="3" strokeDasharray="6 4"/>
<g opacity={i===0?1:0.4}><path d="M8 82 Q36 58 64 82 Q36 106 8 82 Z" fill="#f9a8d4" stroke="#9d174d" strokeWidth="2"/><path d="M16 82 Q36 72 56 82" fill="none" stroke="#9d174d" strokeWidth="1.5"/><circle cx="52" cy="76" r="2.5" fill="#111"/><circle cx="52" cy="88" r="2.5" fill="#111"/></g>
<g opacity={i===1?1:0.4}><path d="M74 104 Q92 62 112 66 Q128 70 118 96 Q110 116 92 112" fill="none" stroke="#fbbf24" strokeWidth="9" strokeLinecap="round"/><path d="M74 104 Q92 62 112 66 Q128 70 118 96" fill="none" stroke="#92400e" strokeWidth="1.5"/></g>
<g opacity={i===2?1:0.4}><path d="M134 102 Q150 66 176 68 Q194 70 188 94" fill="none" stroke="#b45309" strokeWidth="13" strokeLinecap="round"/>{[0,1,2,3,4,5].map(k=>(<line key={k} x1={140+k*8} y1={92-k*4} x2={146+k*8} y2={104-k*4} stroke="#78350f" strokeWidth="2"/>))}<ellipse cx="166" cy="72" rx="7" ry="8" fill="#f59e0b" transform="rotate(35 166 72)"/></g>
<g opacity={i===3?1:0.4}><path d="M198 112 Q222 100 250 110 L252 118 Q222 124 198 118 Z" fill="#86efac" stroke="#166534" strokeWidth="2"/><circle cx="222" cy="84" r="24" fill="#fbbf24" stroke="#92400e" strokeWidth="2"/><circle cx="222" cy="84" r="16" fill="none" stroke="#92400e" strokeWidth="2"/><circle cx="222" cy="84" r="8" fill="none" stroke="#92400e" strokeWidth="2"/><circle cx="222" cy="84" r="3" fill="#92400e"/><path d="M244 108 Q252 92 250 78 M238 110 Q242 94 238 80" stroke="#166534" strokeWidth="2.5" fill="none"/><circle cx="250" cy="76" r="3" fill="#111"/><circle cx="238" cy="78" r="3" fill="#111"/></g>
<g opacity={i===4?1:0.4}><path d="M262 92 Q262 56 284 56 Q306 56 306 92 Q296 84 284 92 Q272 84 262 92 Z" fill="#c084fc" stroke="#6b21a8" strokeWidth="2"/><path d="M268 92 Q262 110 254 114 M278 94 Q276 112 268 118 M290 94 Q292 112 300 118 M300 92 Q306 110 314 114" fill="none" stroke="#9333ea" strokeWidth="5" strokeLinecap="round"/><circle cx="276" cy="76" r="3.5" fill="#111"/><circle cx="292" cy="76" r="3.5" fill="#111"/></g>
{["مفلطحة","أسطوانية","دودة الأرض","الحلزون","الأخطبوط"].map((n,k)=>(<text key={n} x={cx[k]} y="144" textAnchor="middle" fontSize="9" fontWeight={k===i?"900":"700"} fill={k===i?"#14532d":"#64748b"}>{n}</text>))}
<text x="160" y="166" textAnchor="middle" fontSize="11" fontWeight="900" fill="#14532d">{`${names[i]} — ${feats[i]}`}</text></svg>); }
      case 'bio_arthropods': { const names=["النحلة","العنكبوت","الجمبري","أم أربع وأربعين","نجم البحر"]; const feats=["ست أرجل وثلاثة أجزاء","ثماني أرجل وجزآن","عشر أرجل وقشرة","أرجل كثيرة وجسم مقسم","تماثل شعاعي وأقدام أنبوبية"]; const i=Math.min(4,Math.max(0,s-1)); const cx=[36,98,160,222,284]; return (<svg viewBox="0 0 320 175" className={`${box} bg-lime-50`}>
<text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">المفصليات وشوكيات الجلد</text>
<ellipse cx={cx[i]} cy="82" rx="30" ry="44" fill="none" stroke="#16a34a" strokeWidth="3" strokeDasharray="6 4"/>
<g opacity={i===0?1:0.4}><ellipse cx="28" cy="58" rx="14" ry="7" fill="#bae6fd" opacity="0.85" transform="rotate(-25 28 58)"/><ellipse cx="46" cy="58" rx="14" ry="7" fill="#bae6fd" opacity="0.85" transform="rotate(25 46 58)"/><ellipse cx="36" cy="86" rx="17" ry="22" fill="#facc15" stroke="#854d0e" strokeWidth="2"/><path d="M21 76 H51 M20 88 H52 M23 100 H49" stroke="#111" strokeWidth="5"/><circle cx="36" cy="60" r="8" fill="#111"/><path d="M22 96 L10 110 M24 104 L14 118 M50 96 L62 110 M48 104 L58 118 M20 86 L7 94 M52 86 L65 94" stroke="#111" strokeWidth="2.5"/></g>
<g opacity={i===1?1:0.4}><path d="M88 70 L66 48 M86 80 L60 72 M86 92 L60 100 M88 102 L68 120 M108 70 L130 48 M110 80 L136 72 M110 92 L136 100 M108 102 L128 120" stroke="#374151" strokeWidth="3" fill="none" strokeLinecap="round"/><ellipse cx="98" cy="96" rx="15" ry="19" fill="#6b7280" stroke="#111" strokeWidth="2"/><circle cx="98" cy="72" r="10" fill="#374151"/><circle cx="94" cy="70" r="2" fill="#fff"/><circle cx="102" cy="70" r="2" fill="#fff"/></g>
<g opacity={i===2?1:0.4}><path d="M140 62 Q178 52 186 82 Q190 106 166 114 Q146 120 140 104 Q160 104 168 92 Q174 76 156 72 Q142 70 140 62 Z" fill="#fda4af" stroke="#be123c" strokeWidth="2"/><path d="M152 66 Q158 84 150 102 M166 64 Q174 84 164 108 M180 74 Q186 92 176 110" fill="none" stroke="#be123c" strokeWidth="2"/><path d="M140 62 Q122 44 112 48 M142 68 Q126 58 116 64" fill="none" stroke="#be123c" strokeWidth="2"/><path d="M140 104 L128 116 L142 118 L136 128 L152 120" fill="#fb7185" stroke="#be123c" strokeWidth="1.5"/><circle cx="148" cy="66" r="3" fill="#111"/></g>
<g opacity={i===3?1:0.4}>{[0,1,2,3,4,5,6,7].map(k=>(<g key={k}><line x1={198+k*7} y1="88" x2={192+k*7} y2="108" stroke="#92400e" strokeWidth="2"/><line x1={198+k*7} y1="78" x2={192+k*7} y2="58" stroke="#92400e" strokeWidth="2"/></g>))}<path d="M194 84 Q222 70 252 80" fill="none" stroke="#b45309" strokeWidth="11" strokeLinecap="round"/>{[0,1,2,3,4,5,6].map(k=>(<line key={k} x1={202+k*7} y1="74" x2={202+k*7} y2="88" stroke="#78350f" strokeWidth="2"/>))}<path d="M252 78 Q264 68 270 58 M252 84 Q266 84 272 76" fill="none" stroke="#92400e" strokeWidth="2"/></g>
<g opacity={i===4?1:0.4}><polygon points="284,52 291,72 312,71 295,83 301,104 284,92 267,104 273,83 256,71 277,72" fill="#fb923c" stroke="#9a3412" strokeWidth="2" strokeLinejoin="round"/><circle cx="284" cy="82" r="5" fill="#fed7aa"/>{[0,1,2,3,4].map(k=>(<circle key={k} cx={284+15*Math.sin(k*1.257)} cy={82-15*Math.cos(k*1.257)} r="2.2" fill="#9a3412"/>))}</g>
{["النحلة ٦ أرجل","العنكبوت ٨ أرجل","الجمبري","أم أربع وأربعين","نجم البحر"].map((n,k)=>(<text key={n} x={cx[k]} y="144" textAnchor="middle" fontSize="8.5" fontWeight={k===i?"900":"700"} fill={k===i?"#14532d":"#64748b"}>{n}</text>))}
<text x="160" y="166" textAnchor="middle" fontSize="11" fontWeight="900" fill="#14532d">{`${names[i]} — ${feats[i]}`}</text></svg>); }
      case 'bio_vertebrates': { const names=["السمكة","الضفدع","السحلية","العصفور","الأرنب"]; const feats=["خياشيم وزعانف","جلد رطب وتحول","حراشف جافة","ريش وأجنحة","شعر وغدد لبنية"]; const i=Math.min(4,Math.max(0,s-1)); const cx=[36,98,160,222,284]; return (<svg viewBox="0 0 320 175" className={`${box} bg-lime-50`}>
<text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">الفقاريات وتنوعها — عمود فقري في كل منها</text>
<ellipse cx={cx[i]} cy="84" rx="30" ry="42" fill="none" stroke="#16a34a" strokeWidth="3" strokeDasharray="6 4"/>
<g opacity={i===0?1:0.4}><path d="M12 86 Q34 62 56 86 Q34 110 12 86 Z" fill="#38bdf8" stroke="#075985" strokeWidth="2"/><polygon points="12,86 2,70 2,102" fill="#0284c7"/><path d="M18 86 H50" stroke="#fff" strokeWidth="3" strokeDasharray="4 3"/><path d="M42 72 Q38 86 42 100" fill="none" stroke="#075985" strokeWidth="2"/><polygon points="30,98 22,112 38,108" fill="#0284c7"/><circle cx="50" cy="82" r="3" fill="#111"/></g>
<g opacity={i===1?1:0.4}><ellipse cx="98" cy="94" rx="20" ry="16" fill="#4ade80" stroke="#166534" strokeWidth="2"/><circle cx="86" cy="76" r="7" fill="#4ade80" stroke="#166534" strokeWidth="2"/><circle cx="110" cy="76" r="7" fill="#4ade80" stroke="#166534" strokeWidth="2"/><circle cx="86" cy="76" r="3" fill="#111"/><circle cx="110" cy="76" r="3" fill="#111"/><path d="M84 102 Q70 112 74 122 M112 102 Q126 112 122 122" fill="none" stroke="#166534" strokeWidth="5" strokeLinecap="round"/><path d="M86 94 Q98 102 110 94" fill="none" stroke="#166534" strokeWidth="2"/></g>
<g opacity={i===2?1:0.4}><path d="M136 96 Q156 78 178 88 Q196 96 188 108 Q160 116 140 106 Z" fill="#a3e635" stroke="#3f6212" strokeWidth="2"/><path d="M140 102 Q122 112 112 124" fill="none" stroke="#65a30d" strokeWidth="6" strokeLinecap="round"/><path d="M150 108 L144 122 M172 108 L178 122 M150 86 L142 72 M172 86 L180 72" stroke="#3f6212" strokeWidth="4" strokeLinecap="round"/><path d="M146 94 Q162 86 180 94" fill="none" stroke="#fff" strokeWidth="3" strokeDasharray="4 3"/><circle cx="182" cy="92" r="3" fill="#111"/></g>
<g opacity={i===3?1:0.4}><path d="M204 104 Q200 72 228 64 Q250 70 246 96 Q242 116 218 114 Q206 112 204 104 Z" fill="#fbbf24" stroke="#92400e" strokeWidth="2"/><path d="M210 84 Q228 74 240 88 Q226 106 210 100 Z" fill="#f59e0b" stroke="#92400e" strokeWidth="1.5"/><polygon points="246,74 260,80 246,86" fill="#ea580c"/><path d="M206 106 L192 122 M214 112 L204 126" stroke="#92400e" strokeWidth="4" strokeLinecap="round"/><circle cx="238" cy="76" r="3.5" fill="#111"/><path d="M220 114 L220 126 M232 112 L232 126" stroke="#92400e" strokeWidth="2.5"/></g>
<g opacity={i===4?1:0.4}><ellipse cx="282" cy="102" rx="22" ry="16" fill="#e7e5e4" stroke="#78716c" strokeWidth="2"/><circle cx="300" cy="84" r="11" fill="#e7e5e4" stroke="#78716c" strokeWidth="2"/><ellipse cx="294" cy="58" rx="5" ry="17" fill="#e7e5e4" stroke="#78716c" strokeWidth="2"/><ellipse cx="306" cy="58" rx="5" ry="17" fill="#e7e5e4" stroke="#78716c" strokeWidth="2"/><ellipse cx="294" cy="60" rx="2" ry="12" fill="#f9a8d4"/><ellipse cx="306" cy="60" rx="2" ry="12" fill="#f9a8d4"/><circle cx="303" cy="82" r="2.5" fill="#111"/><circle cx="260" cy="96" r="7" fill="#fff" stroke="#78716c" strokeWidth="1.5"/><path d="M268 116 H296" stroke="#78716c" strokeWidth="5" strokeLinecap="round"/></g>
{names.map((n,k)=>(<text key={n} x={cx[k]} y="144" textAnchor="middle" fontSize="9" fontWeight={k===i?"900":"700"} fill={k===i?"#14532d":"#64748b"}>{n}</text>))}
<text x="160" y="166" textAnchor="middle" fontSize="11" fontWeight="900" fill="#14532d">{`${names[i]} — ${feats[i]}`}</text></svg>); }
      case 'bio_fish_amphibians': { const names=["السمكة","الشرغوف","الضفدع البالغ","السلمندر","سمكة الرئة"]; const feats=["خياشيم وزعانف","خياشيم وذيل سباحة","رئتان وجلد رطب","جلد رطب وذيل","خياشيم ورئة بدائية"]; const i=Math.min(4,Math.max(0,s-1)); const cx=[36,98,160,222,284]; return (<svg viewBox="0 0 320 175" className={`${box} bg-sky-50`}>
<text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">الأسماك والبرمائيات — من الماء إلى اليابسة</text>
<path d="M0 96 Q40 88 80 96 T160 96 T240 96 T320 96 V150 H0 Z" fill="#bae6fd" opacity="0.8"/><path d="M190 150 Q240 118 320 128 V150 Z" fill="#bbf7d0"/>
<ellipse cx={cx[i]} cy="84" rx="30" ry="42" fill="none" stroke="#0284c7" strokeWidth="3" strokeDasharray="6 4"/>
<g opacity={i===0?1:0.4}><path d="M12 88 Q34 64 58 88 Q34 112 12 88 Z" fill="#38bdf8" stroke="#075985" strokeWidth="2"/><polygon points="12,88 2,72 2,104" fill="#0284c7"/><path d="M44 74 Q40 88 44 102" fill="none" stroke="#dc2626" strokeWidth="3"/><circle cx="52" cy="84" r="3" fill="#111"/><circle cx="58" cy="66" r="3" fill="none" stroke="#0284c7"/><circle cx="64" cy="56" r="2" fill="none" stroke="#0284c7"/></g>
<g opacity={i===1?1:0.4}><circle cx="108" cy="82" r="16" fill="#78716c" stroke="#44403c" strokeWidth="2"/><path d="M94 88 Q72 96 64 118 Q84 112 96 98" fill="#a8a29e" stroke="#44403c" strokeWidth="2"/><path d="M118 72 Q126 82 118 92" fill="none" stroke="#dc2626" strokeWidth="2.5"/><circle cx="114" cy="78" r="3" fill="#111"/></g>
<g opacity={i===2?1:0.4}><ellipse cx="160" cy="96" rx="21" ry="16" fill="#4ade80" stroke="#166534" strokeWidth="2"/><circle cx="148" cy="78" r="7" fill="#4ade80" stroke="#166534" strokeWidth="2"/><circle cx="172" cy="78" r="7" fill="#4ade80" stroke="#166534" strokeWidth="2"/><circle cx="148" cy="78" r="3" fill="#111"/><circle cx="172" cy="78" r="3" fill="#111"/><path d="M146 104 Q132 114 136 124 M174 104 Q188 114 184 124" fill="none" stroke="#166534" strokeWidth="5" strokeLinecap="round"/><ellipse cx="160" cy="100" rx="10" ry="7" fill="#dcfce7"/></g>
<g opacity={i===3?1:0.4}><path d="M198 92 Q222 76 246 88 Q252 98 238 104 Q212 108 200 100 Z" fill="#292524" stroke="#111" strokeWidth="2"/><path d="M202 98 Q188 108 180 122" fill="none" stroke="#292524" strokeWidth="7" strokeLinecap="round"/><path d="M212 102 L206 116 M234 102 L240 116 M214 84 L208 70 M234 84 L240 70" stroke="#111" strokeWidth="4" strokeLinecap="round"/><circle cx="220" cy="90" r="4" fill="#facc15"/><circle cx="234" cy="94" r="3" fill="#facc15"/><circle cx="244" cy="90" r="2.5" fill="#fff"/></g>
<g opacity={i===4?1:0.4}><path d="M258 90 Q284 66 310 88 Q286 112 260 100 Q254 96 258 90 Z" fill="#a78bfa" stroke="#5b21b6" strokeWidth="2"/><polygon points="260,94 248,80 250,108" fill="#7c3aed"/><ellipse cx="290" cy="90" rx="9" ry="7" fill="#f9a8d4" stroke="#be185d" strokeWidth="1.5"/><path d="M300 76 Q296 90 300 104" fill="none" stroke="#dc2626" strokeWidth="2.5"/><circle cx="304" cy="84" r="3" fill="#111"/></g>
{["سمكة","شرغوف","ضفدع بالغ","سلمندر","سمكة رئة"].map((n,k)=>(<text key={n} x={cx[k]} y="144" textAnchor="middle" fontSize="9" fontWeight={k===i?"900":"700"} fill={k===i?"#075985":"#64748b"}>{n}</text>))}
<text x="160" y="166" textAnchor="middle" fontSize="11" fontWeight="900" fill="#075985">{`${names[i]} — ${feats[i]}`}</text></svg>); }
      case 'bio_reptiles_birds': { const names=["السحلية","الثعبان","السلحفاة","العصفور","البطريق"]; const feats=["حراشف وأربع أرجل","حراشف بلا أرجل","درع عظمي","ريش وطيران","ريش وسباحة"]; const i=Math.min(4,Math.max(0,s-1)); const cx=[36,98,160,222,284]; return (<svg viewBox="0 0 320 175" className={`${box} bg-lime-50`}>
<text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">الزواحف والطيور — حراشف في مقابل ريش</text>
<ellipse cx={cx[i]} cy="84" rx="30" ry="42" fill="none" stroke="#16a34a" strokeWidth="3" strokeDasharray="6 4"/>
<g opacity={i===0?1:0.4}><path d="M14 96 Q34 78 56 88 Q64 96 52 104 Q28 110 16 104 Z" fill="#a3e635" stroke="#3f6212" strokeWidth="2"/><path d="M16 102 Q6 112 2 124" fill="none" stroke="#65a30d" strokeWidth="6" strokeLinecap="round"/><path d="M26 104 L20 118 M46 104 L52 118 M28 86 L20 72 M46 86 L54 72" stroke="#3f6212" strokeWidth="4" strokeLinecap="round"/><path d="M24 92 Q36 86 48 92 M26 100 Q38 94 50 100" fill="none" stroke="#3f6212" strokeWidth="1.5"/><circle cx="54" cy="92" r="3" fill="#111"/></g>
<g opacity={i===1?1:0.4}><path d="M72 118 Q98 100 124 116 Q132 104 112 98 Q88 92 84 78 Q82 64 100 60" fill="none" stroke="#16a34a" strokeWidth="11" strokeLinecap="round"/><path d="M78 112 Q98 98 120 112 M88 96 Q104 90 116 100" fill="none" stroke="#14532d" strokeWidth="2"/><circle cx="104" cy="58" r="8" fill="#22c55e" stroke="#14532d" strokeWidth="2"/><path d="M111 56 L124 50 M111 60 L124 64" stroke="#dc2626" strokeWidth="2"/><circle cx="106" cy="55" r="2.5" fill="#111"/></g>
<g opacity={i===2?1:0.4}><path d="M134 102 Q136 68 162 66 Q188 68 190 102 Q162 112 134 102 Z" fill="#65a30d" stroke="#365314" strokeWidth="2"/><path d="M146 84 H178 M154 70 V102 M170 70 V102 M140 96 H184" stroke="#365314" strokeWidth="1.8"/><circle cx="196" cy="94" r="8" fill="#a3e635" stroke="#365314" strokeWidth="2"/><path d="M142 106 L138 120 M182 106 L186 120" stroke="#365314" strokeWidth="6" strokeLinecap="round"/><circle cx="198" cy="92" r="2.5" fill="#111"/></g>
<g opacity={i===3?1:0.4}><path d="M204 100 Q202 68 230 60 Q252 66 248 92 Q244 112 220 110 Q206 108 204 100 Z" fill="#38bdf8" stroke="#075985" strokeWidth="2"/><path d="M208 78 Q190 56 172 58 Q188 82 206 92 Z" fill="#0284c7" stroke="#075985" strokeWidth="1.5"/><path d="M214 82 Q232 72 242 86 Q228 102 214 96 Z" fill="#7dd3fc" stroke="#075985" strokeWidth="1.5"/><polygon points="248,70 262,76 248,82" fill="#f59e0b"/><path d="M206 104 L192 120 M216 108 L206 124" stroke="#075985" strokeWidth="4" strokeLinecap="round"/><circle cx="240" cy="72" r="3.5" fill="#111"/></g>
<g opacity={i===4?1:0.4}><ellipse cx="284" cy="92" rx="19" ry="30" fill="#1e293b" stroke="#0f172a" strokeWidth="2"/><ellipse cx="284" cy="100" rx="12" ry="21" fill="#fff"/><path d="M266 84 Q254 98 258 114 M302 84 Q314 98 310 114" fill="none" stroke="#1e293b" strokeWidth="7" strokeLinecap="round"/><polygon points="278,70 290,70 284,78" fill="#f59e0b"/><circle cx="277" cy="64" r="3" fill="#fff"/><circle cx="291" cy="64" r="3" fill="#fff"/><path d="M272 124 H282 M286 124 H296" stroke="#f59e0b" strokeWidth="4" strokeLinecap="round"/></g>
{names.map((n,k)=>(<text key={n} x={cx[k]} y="144" textAnchor="middle" fontSize="9" fontWeight={k===i?"900":"700"} fill={k===i?"#14532d":"#64748b"}>{n}</text>))}
<text x="160" y="166" textAnchor="middle" fontSize="11" fontWeight="900" fill="#14532d">{`${names[i]} — ${feats[i]}`}</text></svg>); }
      case 'bio_mammals': { const names=["الأرنب","الخفاش","الحوت","خلد الماء","الكنغر"]; const feats=["شعر ورضاعة","أجنحة جلدية ورضاعة","زعانف ورضاعة","يضع البيض ويرضع","جراب لحمل الصغير"]; const i=Math.min(4,Math.max(0,s-1)); const cx=[36,98,160,222,284]; return (<svg viewBox="0 0 320 175" className={`${box} bg-lime-50`}>
<text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">الثدييات — شعر ورضاعة مهما اختلف الشكل</text>
<ellipse cx={cx[i]} cy="84" rx="30" ry="42" fill="none" stroke="#16a34a" strokeWidth="3" strokeDasharray="6 4"/>
<g opacity={i===0?1:0.4}><ellipse cx="34" cy="104" rx="21" ry="15" fill="#e7e5e4" stroke="#78716c" strokeWidth="2"/><circle cx="52" cy="86" r="11" fill="#e7e5e4" stroke="#78716c" strokeWidth="2"/><ellipse cx="46" cy="60" rx="5" ry="17" fill="#e7e5e4" stroke="#78716c" strokeWidth="2"/><ellipse cx="58" cy="60" rx="5" ry="17" fill="#e7e5e4" stroke="#78716c" strokeWidth="2"/><ellipse cx="46" cy="62" rx="2" ry="12" fill="#f9a8d4"/><ellipse cx="58" cy="62" rx="2" ry="12" fill="#f9a8d4"/><circle cx="55" cy="84" r="2.5" fill="#111"/><circle cx="13" cy="98" r="7" fill="#fff" stroke="#78716c"/><path d="M20 118 H48" stroke="#78716c" strokeWidth="5" strokeLinecap="round"/></g>
<g opacity={i===1?1:0.4}><path d="M98 84 Q78 58 62 66 Q72 78 66 90 Q80 90 84 104 Q92 96 98 100 Q104 96 112 104 Q116 90 130 90 Q124 78 134 66 Q118 58 98 84 Z" fill="#78716c" stroke="#44403c" strokeWidth="2"/><ellipse cx="98" cy="94" rx="10" ry="16" fill="#57534e"/><circle cx="98" cy="74" r="9" fill="#57534e"/><polygon points="91,68 88,54 96,64" fill="#57534e"/><polygon points="105,68 108,54 100,64" fill="#57534e"/><circle cx="94" cy="73" r="2" fill="#fff"/><circle cx="102" cy="73" r="2" fill="#fff"/></g>
<g opacity={i===2?1:0.4}><path d="M132 92 Q150 66 182 72 Q198 76 196 92 Q192 110 162 112 Q138 110 132 92 Z" fill="#38bdf8" stroke="#075985" strokeWidth="2"/><polygon points="134,88 118,72 122,92 118,110" fill="#0284c7"/><path d="M150 110 Q158 124 172 122 Q164 110 156 106" fill="#0284c7"/><path d="M168 72 Q166 56 156 50 M176 72 Q178 56 188 50" fill="none" stroke="#7dd3fc" strokeWidth="3" strokeLinecap="round"/><circle cx="188" cy="88" r="3" fill="#111"/><path d="M140 100 Q166 108 192 98" fill="none" stroke="#e0f2fe" strokeWidth="3"/></g>
<g opacity={i===3?1:0.4}><ellipse cx="220" cy="96" rx="24" ry="15" fill="#92400e" stroke="#451a03" strokeWidth="2"/><path d="M198 92 Q182 84 176 96 Q184 108 200 104 Z" fill="#b45309" stroke="#451a03" strokeWidth="2"/><ellipse cx="246" cy="90" rx="13" ry="8" fill="#374151" stroke="#111" strokeWidth="2"/><path d="M208 108 L202 120 M232 108 L238 120" stroke="#451a03" strokeWidth="6" strokeLinecap="round"/><circle cx="238" cy="88" r="3" fill="#111"/><ellipse cx="214" cy="122" rx="8" ry="6" fill="#fff" stroke="#a8a29e"/></g>
<g opacity={i===4?1:0.4}><path d="M278 118 Q272 78 292 62 Q306 70 302 96 Q300 116 288 122 Z" fill="#d97706" stroke="#92400e" strokeWidth="2"/><circle cx="296" cy="54" r="10" fill="#d97706" stroke="#92400e" strokeWidth="2"/><polygon points="288,48 282,32 294,42" fill="#d97706" stroke="#92400e"/><polygon points="302,48 306,32 298,42" fill="#d97706" stroke="#92400e"/><path d="M280 116 Q262 124 254 132" fill="none" stroke="#b45309" strokeWidth="7" strokeLinecap="round"/><path d="M282 96 Q292 108 302 96 Q300 112 292 114 Q284 112 282 96 Z" fill="#fde68a" stroke="#92400e" strokeWidth="1.5"/><circle cx="292" cy="96" r="6" fill="#f59e0b" stroke="#92400e"/><circle cx="299" cy="52" r="2.5" fill="#111"/><path d="M284 122 L278 134 M296 122 L302 134" stroke="#92400e" strokeWidth="5" strokeLinecap="round"/></g>
{names.map((n,k)=>(<text key={n} x={cx[k]} y="144" textAnchor="middle" fontSize="9" fontWeight={k===i?"900":"700"} fill={k===i?"#14532d":"#64748b"}>{n}</text>))}
<text x="160" y="166" textAnchor="middle" fontSize="11" fontWeight="900" fill="#14532d">{`${names[i]} — ${feats[i]}`}</text></svg>); }
      case 'bio_skeletal_muscular': { const names=["العظم","العضلة","المفصل","الوتر","الرباط"]; const feats=["دعم وحماية","انقباض وحركة","محور دوران","يصل عضلة بعظم","يصل عظمًا بعظم"]; const i=Math.min(4,Math.max(0,s-1)); const a=(-8-s*10)*Math.PI/180; const hx=152+72*Math.cos(a); const hy=96+72*Math.sin(a); const hl=(k:number)=>k===i?"#b91c1c":"#64748b"; return (<svg viewBox="0 0 320 175" className={`${box} bg-rose-50`}>
<text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">الذراع رافعة: عضلة تشد وعظم يدور حول مفصل</text>
<path d="M52 44 Q78 34 96 52 L152 96" fill="none" stroke="#fda4af" strokeWidth="30" strokeLinecap="round"/>
<path d={`M152 96 L${hx} ${hy}`} stroke="#fda4af" strokeWidth="24" strokeLinecap="round"/>
<path d="M66 50 L152 96" stroke={i===0?"#facc15":"#fff"} strokeWidth={i===0?11:8} strokeLinecap="round"/>
<path d={`M152 96 L${hx} ${hy}`} stroke={i===0?"#facc15":"#fff"} strokeWidth={i===0?10:7} strokeLinecap="round"/>
<ellipse cx="104" cy="58" rx={30-s*2} ry={13+s*1.6} fill={i===1?"#dc2626":"#f87171"} stroke="#991b1b" strokeWidth={i===1?3:1.5} transform="rotate(28 104 58)"/>
<path d={`M128 72 L${152+26*Math.cos(a)} ${96+26*Math.sin(a)}`} stroke={i===3?"#facc15":"#fef3c7"} strokeWidth={i===3?7:4} strokeLinecap="round"/>
<circle cx="152" cy="96" r={i===2?15:11} fill="#fff" stroke={i===2?"#dc2626":"#78716c"} strokeWidth={i===2?4:2}/><circle cx="152" cy="96" r="3.5" fill="#44403c"/>
<path d="M140 82 Q152 96 164 110 M164 82 Q152 96 140 110" fill="none" stroke={i===4?"#7c3aed":"#c4b5fd"} strokeWidth={i===4?6:3.5} strokeLinecap="round"/>
<circle cx={hx} cy={hy} r="11" fill="#fda4af" stroke="#be123c" strokeWidth="2"/>
<g stroke="#334155" strokeWidth="5" strokeLinecap="round"><line x1={hx-16} y1={hy-14} x2={hx+16} y2={hy+14}/></g><circle cx={hx-18} cy={hy-16} r="9" fill="#334155"/><circle cx={hx+18} cy={hy+16} r="9" fill="#334155"/>
<text x="58" y="92" fontSize="10" fontWeight="900" fill={hl(0)}>العظم</text><text x="82" y="34" fontSize="10" fontWeight="900" fill={hl(1)}>العضلة تنقبض</text>
<text x="128" y="132" fontSize="10" fontWeight="900" fill={hl(2)}>المفصل</text><text x="196" y="128" fontSize="10" fontWeight="900" fill={hl(3)}>الوتر</text><text x="238" y="106" fontSize="10" fontWeight="900" fill={hl(4)}>الرباط</text>
<path d="M170 96 A18 18 0 0 0 162 80" fill="none" stroke="#475569" strokeWidth="2" strokeDasharray="4 3"/>
<text x="160" y="166" textAnchor="middle" fontSize="11" fontWeight="900" fill="#881337">{`${names[i]} — ${feats[i]}`}</text></svg>); }
      case 'bio_nervous_hormonal': { const names=["الخلية العصبية","الدماغ","الغدة النخامية","البنكرياس","الغدة الدرقية"]; const feats=["تنقل إشارة كهربائية","يعالج ويصدر الأوامر","تنظم غددًا أخرى","يفرز الإنسولين","تنظم الأيض"]; const i=Math.min(4,Math.max(0,s-1)); const sx=96+i*38; const hl=(k:number)=>k===i?"#b91c1c":"#64748b"; return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`}>
<text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">إشارة عصبية سريعة وهرمونات تسري في الدم</text>
<g opacity={i===0?1:0.75}><path d="M34 44 L58 58 M30 66 L56 66 M36 88 L58 74 M48 38 L62 56 M48 94 L62 76" stroke="#7c3aed" strokeWidth="3" strokeLinecap="round"/><circle cx="72" cy="66" r="17" fill="#c4b5fd" stroke="#6d28d9" strokeWidth={i===0?4:2}/><circle cx="72" cy="66" r="7" fill="#7c3aed"/><path d="M89 66 H238" stroke="#f59e0b" strokeWidth="9" strokeLinecap="round"/><path d="M110 60 V72 M140 60 V72 M170 60 V72 M200 60 V72" stroke="#fff" strokeWidth="3"/><path d="M238 66 L262 50 M238 66 L266 66 M238 66 L262 82" stroke="#7c3aed" strokeWidth="3.5" strokeLinecap="round"/><circle cx="266" cy="50" r="5" fill="#a78bfa"/><circle cx="270" cy="66" r="5" fill="#a78bfa"/><circle cx="266" cy="82" r="5" fill="#a78bfa"/><circle cx={sx} cy="66" r="6" fill="#facc15" stroke="#b45309" strokeWidth="2"/></g>
<text x="66" y="104" textAnchor="middle" fontSize="9.5" fontWeight="900" fill={hl(0)}>خلية عصبية</text><text x="258" y="104" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#6d28d9">تشابك عصبي</text>
<g opacity={i===1?1:0.45}><path d="M36 128 Q28 108 48 106 Q54 96 68 104 Q84 100 84 116 Q92 128 78 134 Q70 144 56 138 Q40 142 36 128 Z" fill="#f9a8d4" stroke="#be185d" strokeWidth={i===1?3.5:2}/><path d="M46 114 Q56 120 48 130 M66 108 Q60 120 70 130" fill="none" stroke="#be185d" strokeWidth="1.8"/></g>
<g opacity={i===2?1:0.45}><path d="M128 106 V118" stroke="#be185d" strokeWidth="3"/><circle cx="128" cy="128" r="11" fill="#f472b6" stroke="#be185d" strokeWidth={i===2?3.5:2}/>{[0,1,2].map(k=>(<circle key={k} cx={116+k*12} cy={146} r="2.5" fill="#ec4899"/>))}</g>
<g opacity={i===3?1:0.45}><path d="M176 128 Q198 112 224 122 Q230 134 210 140 Q186 144 176 128 Z" fill="#fbbf24" stroke="#b45309" strokeWidth={i===3?3.5:2}/><circle cx="198" cy="128" r="5" fill="#fff7ed" stroke="#b45309"/></g>
<g opacity={i===4?1:0.45}><path d="M262 112 Q250 130 262 142 Q272 132 284 142 Q296 130 284 112 Q273 122 262 112 Z" fill="#fb7185" stroke="#be123c" strokeWidth={i===4?3.5:2}/></g>
<text x="60" y="160" textAnchor="middle" fontSize="9.5" fontWeight="900" fill={hl(1)}>الدماغ</text><text x="128" y="160" textAnchor="middle" fontSize="9.5" fontWeight="900" fill={hl(2)}>النخامية</text><text x="202" y="160" textAnchor="middle" fontSize="9.5" fontWeight="900" fill={hl(3)}>البنكرياس</text><text x="273" y="160" textAnchor="middle" fontSize="9.5" fontWeight="900" fill={hl(4)}>الدرقية</text>
<text x="160" y="170" textAnchor="middle" fontSize="10.5" fontWeight="900" fill="#581c87">{`${names[i]} — ${feats[i]}`}</text></svg>); }
      case 'bio_circulatory_respiratory': { const names=["القلب","الشريان","الوريد","الشعيرة","الحويصلة"]; const feats=["يضخ الدم","يحمل الدم بعيدًا عن القلب","يعيد الدم إلى القلب","مكان التبادل مع الخلايا","تبادل الغازات"]; const i=Math.min(4,Math.max(0,s-1)); const hl=(k:number)=>k===i?"#b91c1c":"#64748b"; const beat=1+(s%2)*0.08; return (<svg viewBox="0 0 320 175" className={`${box} bg-rose-50`}>
<text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">القلب والرئتان: أكسجين يدخل وثاني أكسيد يخرج</text>
<path d="M160 34 V62 M160 52 L128 68 M160 52 L192 68" stroke="#38bdf8" strokeWidth="7" fill="none" strokeLinecap="round"/>
<path d="M126 66 Q96 72 92 108 Q94 136 122 134 Q140 128 138 96 Q136 72 126 66 Z" fill="#fda4af" stroke="#be123c" strokeWidth="2"/>
<path d="M194 66 Q224 72 228 108 Q226 136 198 134 Q180 128 182 96 Q184 72 194 66 Z" fill="#fda4af" stroke="#be123c" strokeWidth="2"/>
<g transform={`translate(160 102) scale(${i===0?beat+0.12:beat}) translate(-160 -102)`}><path d="M160 132 Q128 108 134 84 Q140 66 160 78 Q180 66 186 84 Q192 108 160 132 Z" fill="#dc2626" stroke="#7f1d1d" strokeWidth={i===0?4:2}/><path d="M160 80 V124" stroke="#fca5a5" strokeWidth="2.5"/></g>
<path d="M172 76 Q220 52 268 58" fill="none" stroke="#dc2626" strokeWidth={i===1?9:6} strokeLinecap="round"/>
<path d="M148 76 Q100 52 52 58" fill="none" stroke="#2563eb" strokeWidth={i===2?9:6} strokeLinecap="round"/>
<circle cx={196+i*16} cy={62-i*2} r="5" fill="#fff" stroke="#dc2626" strokeWidth="2"/><circle cx={124-i*16} cy={62-i*2} r="5" fill="#fff" stroke="#2563eb" strokeWidth="2"/>
<text x="262" y="46" textAnchor="middle" fontSize="10" fontWeight="900" fill={hl(1)}>شريان →</text><text x="58" y="46" textAnchor="middle" fontSize="10" fontWeight="900" fill={hl(2)}>→ وريد</text>
<g opacity={i===3?1:0.55} stroke={i===3?"#7c3aed":"#a78bfa"} strokeWidth={i===3?3:2} fill="none"><path d="M28 142 Q52 130 76 142 M28 152 Q52 140 76 152 M40 136 V156 M56 134 V156"/></g>
<text x="52" y="168" textAnchor="middle" fontSize="9.5" fontWeight="900" fill={hl(3)}>شعيرات</text>
<g opacity={i===4?1:0.55}>{[[252,138],[268,130],[284,138],[260,150],[278,150]].map((p,k)=>(<circle key={k} cx={p[0]} cy={p[1]} r="10" fill="#bae6fd" stroke="#0284c7" strokeWidth={i===4?3:1.8}/>))}<path d="M244 124 L262 134" stroke="#38bdf8" strokeWidth="5" strokeLinecap="round"/></g>
<text x="268" y="168" textAnchor="middle" fontSize="9.5" fontWeight="900" fill={hl(4)}>حويصلات</text>
<text x="160" y="152" textAnchor="middle" fontSize="10" fontWeight="900" fill={hl(0)}>القلب</text>
<text x="160" y="169" textAnchor="middle" fontSize="10.5" fontWeight="900" fill="#881337">{`${names[i]} — ${feats[i]}`}</text></svg>); }
      case 'bio_excretory_digestive': { const names=["المعدة","الأمعاء الدقيقة","الكبد","الكلية","المثانة"]; const feats=["هضم ميكانيكي وكيميائي","امتصاص الغذاء","إنتاج العصارة الصفراوية","ترشيح الدم","تخزين البول"]; const i=Math.min(4,Math.max(0,s-1)); const hl=(k:number)=>k===i?"#b91c1c":"#64748b"; return (<svg viewBox="0 0 320 175" className={`${box} bg-amber-50`}>
<text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">الهضم يمتص الغذاء والكلية ترشح الدم</text>
<path d="M92 30 V58" stroke="#f59e0b" strokeWidth="8" strokeLinecap="round"/>
<g opacity={i===2?1:0.55}><path d="M118 42 Q168 30 196 48 Q188 66 142 66 Q116 62 118 42 Z" fill="#991b1b" stroke="#450a0a" strokeWidth={i===2?4:2}/><circle cx="168" cy="70" r="8" fill="#65a30d" stroke="#365314" strokeWidth="1.5"/></g>
<text x="160" y="38" textAnchor="middle" fontSize="10" fontWeight="900" fill={hl(2)}>الكبد</text>
<g opacity={i===0?1:0.55}><path d="M92 58 Q72 66 78 90 Q84 112 112 108 Q132 104 128 84 Q124 68 104 70" fill="#f9a8d4" stroke="#be185d" strokeWidth={i===0?4:2}/><path d="M88 84 Q102 76 116 86" fill="none" stroke="#be185d" strokeWidth="2"/></g>
<text x="62" y="92" textAnchor="middle" fontSize="10" fontWeight="900" fill={hl(0)}>المعدة</text>
<g opacity={i===1?1:0.55} fill="none" stroke="#ea580c" strokeWidth={i===1?8:6} strokeLinecap="round"><path d="M118 112 Q142 100 158 112 Q174 124 152 130 Q128 136 124 124"/><path d="M132 140 Q156 130 176 140 Q192 148 172 154 Q146 158 136 148"/></g>
<text x="58" y="142" textAnchor="middle" fontSize="9.5" fontWeight="900" fill={hl(1)}>الأمعاء: امتصاص</text>
<g opacity={i===3?1:0.55}><path d="M248 52 Q276 44 284 72 Q288 102 262 112 Q240 108 238 82 Q238 60 248 52 Z" fill="#b91c1c" stroke="#450a0a" strokeWidth={i===3?4:2}/><path d="M252 62 Q268 72 264 92 Q256 102 248 92 Q244 72 252 62 Z" fill="#fca5a5"/><path d="M244 78 H222 M244 92 H224" stroke="#dc2626" strokeWidth="5" strokeLinecap="round"/><path d="M244 86 H224" stroke="#2563eb" strokeWidth="5"/></g>
<text x="264" y="40" textAnchor="middle" fontSize="10" fontWeight="900" fill={hl(3)}>الكلية</text>
<path d="M258 112 Q252 132 240 140" fill="none" stroke="#f59e0b" strokeWidth="4"/>
<g opacity={i===4?1:0.55}><path d="M222 140 Q240 128 256 140 Q252 160 238 162 Q224 158 222 140 Z" fill="#fde68a" stroke="#b45309" strokeWidth={i===4?4:2}/></g>
<text x="282" y="152" textAnchor="middle" fontSize="10" fontWeight="900" fill={hl(4)}>المثانة</text>
{[0,1,2].map(k=>(<circle key={k} cx={96+k*10} cy={82+((s+k)%3)*8} r="3" fill="#facc15"/>))}
<text x="160" y="170" textAnchor="middle" fontSize="10.5" fontWeight="900" fill="#881337">{`${names[i]} — ${feats[i]}`}</text></svg>); }
      case 'bio_immune': { const names=["الخلية البائية","الخلية التائية","الجسم المضاد","خلية الذاكرة","الخلية البلعمية"]; const feats=["تنتج الأجسام المضادة","تنسق وتقتل المصابة","يرتبط بالمستضد","استجابة سريعة لاحقة","تبتلع الممرضات"]; const i=Math.min(4,Math.max(0,s-1)); const hl=(k:number)=>k===i?"#b91c1c":"#64748b"; return (<svg viewBox="0 0 320 175" className={`${box} bg-teal-50`}>
<text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">الجسم المضاد يمسك المستضد بشكل حرف Y</text>
<g><circle cx="160" cy="66" r="26" fill="#a3e635" stroke="#3f6212" strokeWidth="2.5"/>{[0,1,2,3,4,5,6,7].map(k=>(<g key={k}><line x1={160+24*Math.cos(k*0.785)} y1={66+24*Math.sin(k*0.785)} x2={160+34*Math.cos(k*0.785)} y2={66+34*Math.sin(k*0.785)} stroke="#65a30d" strokeWidth="3"/><circle cx={160+36*Math.cos(k*0.785)} cy={66+36*Math.sin(k*0.785)} r="4" fill="#dc2626"/></g>))}<circle cx="152" cy="62" r="4" fill="#365314"/><circle cx="168" cy="72" r="5" fill="#365314"/></g>
<text x="160" y="118" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#3f6212">ممرض ومستضدات</text>
<g opacity={i===2?1:0.8} stroke={i===2?"#7c3aed":"#a78bfa"} strokeWidth={i===2?7:5} strokeLinecap="round" fill="none"><path d="M196 34 L212 52 L228 34 M212 52 V78"/><path d="M104 30 L118 46 L132 30 M118 46 V66"/></g>
<text x="226" y="92" fontSize="9.5" fontWeight="900" fill={hl(2)}>جسم مضاد</text>
<g opacity={i===0?1:0.45}><circle cx="52" cy="66" r="24" fill="#bae6fd" stroke="#0369a1" strokeWidth={i===0?4:2}/><circle cx="52" cy="66" r="10" fill="#0284c7"/><path d="M78 52 L88 62 L98 52 M88 62 V76" stroke="#7c3aed" strokeWidth="4" fill="none" strokeLinecap="round"/></g>
<text x="52" y="106" textAnchor="middle" fontSize="9.5" fontWeight="900" fill={hl(0)}>خلية بائية</text>
<g opacity={i===1?1:0.45}><circle cx="272" cy="66" r="24" fill="#fbcfe8" stroke="#be185d" strokeWidth={i===1?4:2}/><circle cx="272" cy="66" r="10" fill="#db2777"/>{[0,1,2,3,4,5].map(k=>(<circle key={k} cx={272+22*Math.cos(k*1.047)} cy={66+22*Math.sin(k*1.047)} r="3.5" fill="#f472b6"/>))}</g>
<text x="272" y="106" textAnchor="middle" fontSize="9.5" fontWeight="900" fill={hl(1)}>خلية تائية</text>
<g opacity={i===3?1:0.45}><circle cx="70" cy="124" r="17" fill="#ddd6fe" stroke="#6d28d9" strokeWidth={i===3?4:2}/><circle cx="70" cy="124" r="8" fill="#7c3aed"/><path d="M70 113 V135 M59 124 H81" stroke="#fff" strokeWidth="2"/></g>
<text x="70" y="154" textAnchor="middle" fontSize="9.5" fontWeight="900" fill={hl(3)}>خلية ذاكرة</text>
<g opacity={i===4?1:0.45}><path d="M238 112 Q264 102 282 120 Q292 140 268 148 Q242 150 234 132 Q230 118 238 112 Z" fill="#fed7aa" stroke="#c2410c" strokeWidth={i===4?4:2}/><circle cx="260" cy="128" r="11" fill="#a3e635" stroke="#3f6212" strokeWidth="2"/><circle cx="260" cy="128" r="4" fill="#365314"/></g>
<text x="262" y="160" textAnchor="middle" fontSize="9.5" fontWeight="900" fill={hl(4)}>خلية بلعمية تبتلع</text>
<text x="160" y="170" textAnchor="middle" fontSize="10.5" fontWeight="900" fill="#134e4a">{`${names[i]} — ${feats[i]}`}</text></svg>); }
      case 'quant_linear_equations': { const y=2*s+4; return (<svg viewBox="0 0 320 175" className={`${box} bg-blue-50`}>
  <text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">المعادلات الخطية والتعويض</text>
  <line x1="45" y1="42" x2="275" y2="42" stroke="#334155" strokeWidth="4" strokeLinecap="round"/>
  <polygon points="160,42 145,118 175,118" fill="#94a3b8"/><line x1="125" y1="120" x2="195" y2="120" stroke="#334155" strokeWidth="4" strokeLinecap="round"/>
  <circle cx="160" cy="42" r="6" fill="#0f172a"/>
  <line x1="85" y1="42" x2="48" y2="100" stroke="#64748b" strokeWidth="2"/><line x1="85" y1="42" x2="122" y2="100" stroke="#64748b" strokeWidth="2"/>
  <line x1="235" y1="42" x2="198" y2="100" stroke="#64748b" strokeWidth="2"/><line x1="235" y1="42" x2="272" y2="100" stroke="#64748b" strokeWidth="2"/>
  <rect x="50" y={86-Math.min(18,s*3)} width="30" height={14+Math.min(18,s*3)} rx="4" fill="#2563eb"/>
  <rect x="84" y={86-Math.min(18,s*3)} width="30" height={14+Math.min(18,s*3)} rx="4" fill="#2563eb"/>
  <text x="65" y="94" textAnchor="middle" fontSize="11" fontWeight="900" fill="#fff">{`س=${ar(s)}`}</text>
  <text x="99" y="94" textAnchor="middle" fontSize="11" fontWeight="900" fill="#fff">{`س=${ar(s)}`}</text>
  {[0,1,2,3].map((k)=>(<g key={k}><circle cx={58+k*18} cy="59" r="7" fill="#f59e0b" stroke="#92400e"/><text x={58+k*18} y="63" textAnchor="middle" fontSize="9" fontWeight="900">١</text></g>))}
  <path d="M42 100 Q85 116 128 100" fill="none" stroke="#334155" strokeWidth="4"/>
  {Array.from({length:y},(_,k)=>(<rect key={k} x={205+(k%4)*16} y={88-Math.floor(k/4)*15} width="13" height="13" rx="3" fill="#059669"/>))}
  <path d="M192 100 Q235 116 278 100" fill="none" stroke="#334155" strokeWidth="4"/>
  <text x="85" y="134" textAnchor="middle" fontSize="11" fontWeight="900" fill="#1d4ed8" style={L}>{`2×${ar(s)}+٤`}</text>
  <text x="235" y="134" textAnchor="middle" fontSize="11" fontWeight="900" fill="#047857">{ar(y)}</text>
  <text x="160" y="154" textAnchor="middle" fontSize="12" fontWeight="900">{`قيمة الطرف ${ar(y)} وحدة`}</text>
  <text x="160" y="169" textAnchor="middle" fontSize="11" fontWeight="800">{`القيمة المختارة ${ar(s)}`}</text>
</svg>); }
      case 'quant_exponents_powers': { const y=2**s; return (<svg viewBox="0 0 320 175" className={`${box} bg-blue-50`}>
  <text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">الأسس والقوى</text>
  <line x1="25" y1="138" x2="300" y2="138" stroke="#334155" strokeWidth="3"/>
  {Array.from({length:s+1},(_,k)=>{ const n=2**k; const cx=42+k*46; const bh=Math.max(5,n*3); return (<g key={k}>
    {Array.from({length:n},(_,j)=>(<rect key={j} x={cx-13+(j%2)*14} y={134-Math.floor(j/2)*6} width="12" height="5" rx="1" fill={k===s?"#dc2626":"#2563eb"} opacity={k===s?1:0.55}/>))}
    <text x={cx} y={128-bh} textAnchor="middle" fontSize="10" fontWeight="900" fill={k===s?"#991b1b":"#334155"}>{ar(n)}</text>
    <text x={cx} y="153" textAnchor="middle" fontSize="10" fontWeight="800" style={L}>{`٢^${ar(k)}`}</text>
    {k<s?<path d={`M${cx+17} 112 Q${cx+23} 100 ${cx+29} 112`} fill="none" stroke="#d97706" strokeWidth="2"/>:null}
    {k<s?<text x={cx+23} y="98" textAnchor="middle" fontSize="9" fontWeight="900" fill="#92400e">×٢</text>:null}
  </g>); })}
  <text x="160" y="169" textAnchor="middle" fontSize="12" fontWeight="900">{`القيمة ${ar(y)} وحدة — القيمة المختارة ${ar(s)}`}</text>
</svg>); }
      case 'quant_roots': { const y=s*s; const side=s*15; const x0=105-side/2; const y0=118-side; return (<svg viewBox="0 0 320 175" className={`${box} bg-blue-50`}>
  <text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">العمليات على الجذور</text>
  <rect x={x0} y={y0} width={side} height={side} fill="#bfdbfe" stroke="#2563eb" strokeWidth="3"/>
  {Array.from({length:s+1},(_,k)=>(<g key={k}><line x1={x0+k*15} y1={y0} x2={x0+k*15} y2={y0+side} stroke="#60a5fa"/><line x1={x0} y1={y0+k*15} x2={x0+side} y2={y0+k*15} stroke="#60a5fa"/></g>))}
  <line x1={x0} y1="130" x2={x0+side} y2="130" stroke="#dc2626" strokeWidth="3"/>
  <line x1={x0} y1="125" x2={x0} y2="135" stroke="#dc2626" strokeWidth="2"/><line x1={x0+side} y1="125" x2={x0+side} y2="135" stroke="#dc2626" strokeWidth="2"/>
  <text x="105" y="145" textAnchor="middle" fontSize="11" fontWeight="900" fill="#991b1b">{`الضلع ${ar(s)}`}</text>
  <text x="242" y="58" textAnchor="middle" fontSize="13" fontWeight="900" fill="#1d4ed8" style={L}>{`√${ar(y)} = ${ar(s)}`}</text>
  <text x="242" y="82" textAnchor="middle" fontSize="11" fontWeight="800">{`${ar(s)} × ${ar(s)} = ${ar(y)}`}</text>
  <text x="242" y="104" textAnchor="middle" fontSize="10" fontWeight="700" fill="#475569">كل مربع صغير وحدة²</text>
  <text x="160" y="166" textAnchor="middle" fontSize="12" fontWeight="900">{`المساحة ${ar(y)} وحدة² — القيمة المختارة ${ar(s)}`}</text>
</svg>); }
      case 'quant_quadratic_identities': { const y=s*s+6*s; const u=12; const a=s*u; const b=3*u; const x0=92; const y0=118-(a+b); return (<svg viewBox="0 0 320 175" className={`${box} bg-blue-50`}>
  <text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">المتطابقات التربيعية والفرق بين مربعين</text>
  <rect x={x0} y={y0} width={a} height={a} fill="#2563eb"/>
  <rect x={x0+a} y={y0} width={b} height={a} fill="#38bdf8"/>
  <rect x={x0} y={y0+a} width={a} height={b} fill="#38bdf8"/>
  <rect x={x0+a} y={y0+a} width={b} height={b} fill="#e2e8f0" stroke="#64748b" strokeDasharray="4 3"/>
  <line x1={x0+a} y1={y0+a} x2={x0+a+b} y2={y0+a+b} stroke="#dc2626" strokeWidth="2"/>
  <line x1={x0+a+b} y1={y0+a} x2={x0+a} y2={y0+a+b} stroke="#dc2626" strokeWidth="2"/>
  <text x={x0+a/2} y={y0+a/2+4} textAnchor="middle" fontSize="11" fontWeight="900" fill="#fff">س²</text>
  <text x={x0+a+b/2} y={y0+a/2+4} textAnchor="middle" fontSize="11" fontWeight="900">٣س</text>
  <text x={x0+a/2} y={y0+a+b/2+4} textAnchor="middle" fontSize="11" fontWeight="900">٣س</text>
  <text x={x0+a+b/2} y={y0+a+b/2+4} textAnchor="middle" fontSize="11" fontWeight="900" fill="#991b1b">٩−</text>
  <text x={x0+a/2} y={y0-6} textAnchor="middle" fontSize="11" fontWeight="900">{`س=${ar(s)}`}</text>
  <text x={x0+a+b/2} y={y0-6} textAnchor="middle" fontSize="11" fontWeight="900">٣</text>
  <text x={x0-12} y={y0+a/2+4} textAnchor="middle" fontSize="11" fontWeight="900">س</text>
  <text x={x0-12} y={y0+a+b/2+4} textAnchor="middle" fontSize="11" fontWeight="900">٣</text>
  <text x="258" y="62" textAnchor="middle" fontSize="11" fontWeight="900" style={L}>{`(س+٣)²−٩`}</text>
  <text x="258" y="84" textAnchor="middle" fontSize="11" fontWeight="800">{`= ${ar(s*s)}+${ar(6*s)}`}</text>
  <text x="160" y="140" textAnchor="middle" fontSize="12" fontWeight="900">{`قيمة المتطابقة ناقص ٩ ${ar(y)} وحدة²`}</text>
  <text x="160" y="160" textAnchor="middle" fontSize="11" fontWeight="800">{`القيمة المختارة ${ar(s)}`}</text>
</svg>); }
      case 'quant_inequalities_abs': { const d=s*21; return (<svg viewBox="0 0 320 175" className={`${box} bg-blue-50`}>
  <text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">المتباينات والقيمة المطلقة</text>
  <line x1="22" y1="102" x2="300" y2="102" stroke="#334155" strokeWidth="3"/>
  <polygon points="300,102 288,96 288,108" fill="#334155"/>
  {[-6,-5,-4,-3,-2,-1,0,1,2,3,4,5,6].map((k)=>(<g key={k}><line x1={160+k*21} y1="95" x2={160+k*21} y2="109" stroke="#334155" strokeWidth="2"/><text x={160+k*21} y="126" textAnchor="middle" fontSize="10" fontWeight="700" style={L}>{k<0?`-${ar(-k)}`:ar(k)}</text></g>))}
  <path d={`M${160-d} 88 Q${160-d/2} ${88-Math.max(18,d*0.35)} 160 88`} fill="none" stroke="#dc2626" strokeWidth="3"/>
  <path d={`M160 88 Q${160+d/2} ${88-Math.max(18,d*0.35)} ${160+d} 88`} fill="none" stroke="#059669" strokeWidth="2" strokeDasharray="5 4"/>
  <circle cx={160-d} cy="102" r="8" fill="#dc2626" stroke="#fff" strokeWidth="2"/>
  <circle cx="160" cy="102" r="6" fill="#0f172a"/>
  <circle cx={160+d} cy="102" r="8" fill="#fff" stroke="#059669" strokeWidth="3"/>
  <text x={160-d} y="70" textAnchor="middle" fontSize="12" fontWeight="900" fill="#991b1b" style={L}>{`-${ar(s)}`}</text>
  <text x={160+d} y="70" textAnchor="middle" fontSize="12" fontWeight="900" fill="#047857">{`+${ar(s)}`}</text>
  <text x={160-d/2} y="48" textAnchor="middle" fontSize="11" fontWeight="900" fill="#991b1b">{`المسافة ${ar(s)}`}</text>
  <text x="160" y="150" textAnchor="middle" fontSize="12" fontWeight="900" style={L}>{`|-${ar(s)}| = ${ar(s)} وحدة`}</text>
  <text x="160" y="168" textAnchor="middle" fontSize="11" fontWeight="800">{`القيمة المطلقة ${ar(s)} وحدة — القيمة المختارة ${ar(s)}`}</text>
</svg>); }
      case 'quant_patterns_sequences': { const y=4*s-1; return (<svg viewBox="0 0 320 175" className={`${box} bg-blue-50`}>
  <text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">الأنماط والمتتابعات</text>
  <line x1="22" y1="132" x2="300" y2="132" stroke="#334155" strokeWidth="3"/>
  {[1,2,3,4,5,6].map((k)=>{ const n=4*k-1; const cx=42+(k-1)*47; const active=k===s; return (<g key={k} opacity={active?1:0.38}>
    {Array.from({length:n},(_,j)=>(<circle key={j} cx={cx-9+(j%3)*9} cy={126-Math.floor(j/3)*9} r="3.6" fill={active?"#dc2626":"#2563eb"}/>))}
    <rect x={cx-17} y={118-Math.ceil(n/3)*9} width="34" height={Math.ceil(n/3)*9+16} fill="none" stroke={active?"#dc2626":"#94a3b8"} strokeWidth={active?2.5:1} rx="5"/>
    <text x={cx} y="148" textAnchor="middle" fontSize="10" fontWeight="900">{`شكل ${ar(k)}`}</text>
    <text x={cx} y="162" textAnchor="middle" fontSize="11" fontWeight="900" fill={active?"#991b1b":"#334155"}>{ar(n)}</text>
    {k<6?<text x={cx+23} y="112" textAnchor="middle" fontSize="9" fontWeight="900" fill="#92400e">+٤</text>:null}
  </g>); })}
  <text x="160" y="173" textAnchor="middle" fontSize="11" fontWeight="900">{`قيمة الحد ${ar(y)} وحدة — القيمة المختارة ${ar(s)}`}</text>
</svg>); }
      case 'quant_system_equations': { const y=10-s; const ox=68; const oy=136; const u=20; const px=ox+s*u; const py=oy-y*10; const sx=ox+7*u; const sy=oy-30; return (<svg viewBox="0 0 320 175" className={`${box} bg-blue-50`}>
  <text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">حل نظام معادلتين خطيتين</text>
  <line x1={ox} y1={oy} x2="292" y2={oy} stroke="#334155" strokeWidth="2.5"/>
  <line x1={ox} y1={oy} x2={ox} y2="28" stroke="#334155" strokeWidth="2.5"/>
  {[0,2,4,6,8,10].map((k)=>(<g key={k}><line x1={ox+k*u} y1={oy} x2={ox+k*u} y2={oy+5} stroke="#64748b"/><text x={ox+k*u} y={oy+17} textAnchor="middle" fontSize="9" fontWeight="700">{ar(k)}</text><line x1={ox-5} y1={oy-k*10} x2={ox} y2={oy-k*10} stroke="#64748b"/><text x={ox-10} y={oy-k*10+3} textAnchor="end" fontSize="9" fontWeight="700">{ar(k)}</text></g>))}
  <line x1={ox} y1={oy-100} x2={ox+200} y2={oy} stroke="#2563eb" strokeWidth="3.5"/>
  <line x1={ox+80} y1={oy} x2={ox+200} y2={oy-60} stroke="#059669" strokeWidth="3.5"/>
  <circle cx={sx} cy={sy} r="8" fill="#dc2626" stroke="#fff" strokeWidth="2"/>
  <circle cx={px} cy={py} r="5" fill="#f59e0b" stroke="#fff" strokeWidth="2"/>
  <text x="120" y="44" fontSize="11" fontWeight="900" fill="#1d4ed8">س + ص = ١٠</text>
  <text x="238" y="62" fontSize="11" fontWeight="900" fill="#047857">س − ص = ٤</text>
  <text x={sx+14} y={sy+24} fontSize="11" fontWeight="900" fill="#991b1b">الحل (٧، ٣)</text>
  <text x="292" y={oy-7} fontSize="11" fontWeight="900">س</text>
  <text x={ox+7} y="38" fontSize="11" fontWeight="900">ص</text>
  <text x="160" y="168" textAnchor="middle" fontSize="12" fontWeight="900">{s===7?'وصلت إلى نقطة التقاطع: س = ٧ وص = ٣':`النقطة البرتقالية على الخط الأول: س = ${ar(s)} وص = ${ar(y)}`}</text>
</svg>); }case 'quant_compound_percent': { const before=10*s; const after=9*s; const w1=58+before*0.55; const w2=58+after*0.55; return (<svg viewBox="0 0 320 175" className={`${box} bg-blue-50`}>
  <text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">النسبة المئوية المركبة والخصومات المتتابعة</text>
  <g transform={`rotate(-5 82 76)`}>
    <path d={`M${82-w1/2} 46 L${82+w1/2-16} 46 L${82+w1/2} 76 L${82+w1/2-16} 106 L${82-w1/2} 106 Z`} fill="#fef3c7" stroke="#d97706" strokeWidth="2.5"/>
    <circle cx={82+w1/2-24} cy="76" r="6" fill="#fff" stroke="#d97706" strokeWidth="2"/>
    <text x="76" y="68" textAnchor="middle" fontSize="11" fontWeight="800">بعد الخصم الأول</text>
    <text x="76" y="92" textAnchor="middle" fontSize="14" fontWeight="900">{`${ar(before)} ريال`}</text>
  </g>
  <path d="M150 76 L184 76" stroke="#dc2626" strokeWidth="4"/><polygon points="190,76 176,68 176,84" fill="#dc2626"/>
  <rect x="143" y="42" width="54" height="24" rx="12" fill="#dc2626"/>
  <text x="170" y="58" textAnchor="middle" fontSize="11" fontWeight="900" fill="#fff">خصم ١٠٪</text>
  <text x="170" y="102" textAnchor="middle" fontSize="10" fontWeight="800" fill="#991b1b">{`ننقص ${ar(s)}`}</text>
  <g transform={`rotate(4 248 76)`}>
    <path d={`M${248-w2/2} 46 L${248+w2/2-16} 46 L${248+w2/2} 76 L${248+w2/2-16} 106 L${248-w2/2} 106 Z`} fill="#dcfce7" stroke="#059669" strokeWidth="2.5"/>
    <circle cx={248+w2/2-24} cy="76" r="6" fill="#fff" stroke="#059669" strokeWidth="2"/>
    <text x="242" y="68" textAnchor="middle" fontSize="11" fontWeight="800">بعد الخصم الثاني</text>
    <text x="242" y="92" textAnchor="middle" fontSize="14" fontWeight="900" fill="#047857">{`${ar(after)} ريال`}</text>
  </g>
  <rect x="42" y="122" width={before*1.7} height="10" rx="5" fill="#f59e0b"/>
  <rect x="42" y="136" width={after*1.7} height="10" rx="5" fill="#059669"/>
  <text x="160" y="164" textAnchor="middle" fontSize="12" fontWeight="900">{`السعر بعد الخصم ${ar(after)} ريال — القيمة المختارة ${ar(s)}`}</text>
</svg>); }
      case 'quant_relative_speed': { const v2=10*s; const gap=176-s*13; const leftX=160-gap/2-52; const rightX=160+gap/2; return (<svg viewBox="0 0 320 175" className={`${box} bg-blue-50`}>
  <text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">السرعة النسبية والتقابل</text>
  <rect x="15" y="104" width="290" height="34" fill="#475569"/>
  {[0,1,2,3,4,5,6].map((k)=>(<rect key={k} x={28+k*42} y="119" width="24" height="4" fill="#fde68a"/>))}
  <g>
    <path d={`M${leftX} 104 L${leftX+6} 84 L${leftX+18} 82 L${leftX+26} 70 L${leftX+42} 70 L${leftX+50} 82 L${leftX+54} 104 Z`} fill="#2563eb"/>
    <rect x={leftX+28} y="74" width="13" height="9" fill="#bfdbfe"/>
    <circle cx={leftX+14} cy="106" r="8" fill="#0f172a"/><circle cx={leftX+42} cy="106" r="8" fill="#0f172a"/>
    <line x1={leftX+58} y1="88" x2={leftX+58+32} y2="88" stroke="#2563eb" strokeWidth="4"/><polygon points={`${leftX+98},88 ${leftX+86},81 ${leftX+86},95`} fill="#2563eb"/>
    <text x={leftX+27} y="58" textAnchor="middle" fontSize="11" fontWeight="900" fill="#1d4ed8">٤٠ كم/ساعة</text>
  </g>
  <g>
    <path d={`M${rightX} 104 L${rightX-6} 84 L${rightX-18} 82 L${rightX-26} 70 L${rightX-42} 70 L${rightX-50} 82 L${rightX-54} 104 Z`} fill="#dc2626"/>
    <rect x={rightX-41} y="74" width="13" height="9" fill="#fecaca"/>
    <circle cx={rightX-14} cy="106" r="8" fill="#0f172a"/><circle cx={rightX-42} cy="106" r="8" fill="#0f172a"/>
    <line x1={rightX-58} y1="88" x2={rightX-58-v2*0.55} y2="88" stroke="#dc2626" strokeWidth="4"/><polygon points={`${rightX-66-v2*0.55},88 ${rightX-54-v2*0.55},81 ${rightX-54-v2*0.55},95`} fill="#dc2626"/>
    <text x={rightX-27} y="58" textAnchor="middle" fontSize="11" fontWeight="900" fill="#991b1b" style={L}>{`${ar(v2)} كم/ساعة`}</text>
  </g>
  <line x1={leftX+56} y1="148" x2={rightX-56} y2="148" stroke="#d97706" strokeWidth="2.5" strokeDasharray="5 4"/>
  <text x="160" y="144" textAnchor="middle" fontSize="10" fontWeight="800" fill="#92400e">المسافة تقصر بالسرعتين معًا</text>
  <text x="160" y="167" textAnchor="middle" fontSize="12" fontWeight="900">{`سرعة الاقتراب ${ar(40+v2)} كم/ساعة — القيمة المختارة ${ar(s)}`}</text>
</svg>); }
      case 'quant_weighted_mean': { const mean=(10*s+40)/(s+10); const tilt=Math.min(13,Math.max(0,(s-10)*0.55)); const mx=70+(mean-4)/6*180; return (<svg viewBox="0 0 320 175" className={`${box} bg-blue-50`}>
  <text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">المتوسط المرجح والمجموعات</text>
  <line x1="48" y1={42+tilt} x2="272" y2={42-tilt} stroke="#334155" strokeWidth="4" strokeLinecap="round"/>
  <polygon points="160,42 146,104 174,104" fill="#94a3b8"/>
  <line x1="48" y1={42+tilt} x2="48" y2={66+tilt} stroke="#64748b" strokeWidth="2"/>
  <line x1="272" y1={42-tilt} x2="272" y2={66-tilt} stroke="#64748b" strokeWidth="2"/>
  <path d={`M8 ${88+tilt} Q48 ${104+tilt} 88 ${88+tilt}`} fill="none" stroke="#2563eb" strokeWidth="4"/>
  <path d={`M232 ${88-tilt} Q272 ${104-tilt} 312 ${88-tilt}`} fill="none" stroke="#d97706" strokeWidth="4"/>
  {Array.from({length:s},(_,k)=>(<circle key={k} cx={18+(k%10)*7} cy={82+tilt-Math.floor(k/10)*9} r="3.2" fill="#2563eb"/>))}
  {Array.from({length:10},(_,k)=>(<circle key={k} cx={248+(k%5)*12} cy={82-tilt-Math.floor(k/5)*11} r="4" fill="#f59e0b"/>))}
  <text x="48" y={112+tilt} textAnchor="middle" fontSize="10" fontWeight="900" fill="#1d4ed8">{`${ar(s)} طالبًا × ١٠`}</text>
  <text x="272" y={112-tilt} textAnchor="middle" fontSize="10" fontWeight="900" fill="#92400e">١٠ طلاب × ٤</text>
  <line x1="70" y1="140" x2="250" y2="140" stroke="#334155" strokeWidth="3"/>
  {[4,6,8,10].map((k)=>(<g key={k}><line x1={70+(k-4)*30} y1="134" x2={70+(k-4)*30} y2="146" stroke="#334155"/><text x={70+(k-4)*30} y="158" textAnchor="middle" fontSize="10" fontWeight="800">{ar(k)}</text></g>))}
  <polygon points={`${mx},128 ${mx-7},116 ${mx+7},116`} fill="#dc2626"/>
  <text x="160" y="172" textAnchor="middle" fontSize="12" fontWeight="900">{`المتوسط المرجح تقريبًا ${ar(mean)} درجة — العدد ${ar(s)}`}</text>
</svg>); }
      case 'quant_order_operations': { const y=3*s+2; return (<svg viewBox="0 0 320 175" className={`${box} bg-blue-50`}>
  <text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">ترتيب العمليات الحسابية</text>
  <text x="160" y="38" textAnchor="middle" fontSize="14" fontWeight="900" style={L}>{`٢ + ٣ × ${ar(s)}`}</text>
  <line x1="160" y1="46" x2="92" y2="66" stroke="#64748b" strokeWidth="2.5"/>
  <line x1="160" y1="46" x2="228" y2="66" stroke="#dc2626" strokeWidth="3.5"/>
  <circle cx="160" cy="48" r="13" fill="#334155"/><text x="160" y="53" textAnchor="middle" fontSize="13" fontWeight="900" fill="#fff">+</text>
  <circle cx="92" cy="74" r="17" fill="#e2e8f0" stroke="#64748b" strokeWidth="2"/><text x="92" y="79" textAnchor="middle" fontSize="13" fontWeight="900">٢</text>
  <rect x="188" y="58" width="82" height="34" rx="10" fill="#fee2e2" stroke="#dc2626" strokeWidth="3"/>
  <text x="229" y="80" textAnchor="middle" fontSize="13" fontWeight="900" fill="#991b1b">{`٣ × ${ar(s)} = ${ar(3*s)}`}</text>
  <circle cx="270" cy="56" r="11" fill="#dc2626"/><text x="270" y="60" textAnchor="middle" fontSize="11" fontWeight="900" fill="#fff">١</text>
  <text x="229" y="106" textAnchor="middle" fontSize="10" fontWeight="900" fill="#991b1b">الضرب أولًا</text>
  {[0,1,2].map((g)=>(<g key={g}><rect x={176+g*38} y="112" width="34" height="20" rx="6" fill="#fff7ed" stroke="#f59e0b"/>{Array.from({length:s},(_,k)=>(<circle key={k} cx={183+g*38+(k%3)*10} cy={119+Math.floor(k/3)*9} r="3" fill="#d97706"/>))}</g>))}
  <path d="M92 94 L92 118 Q92 130 118 130 L150 130" fill="none" stroke="#64748b" strokeWidth="2.5"/>
  <circle cx="118" cy="108" r="10" fill="#64748b"/><text x="118" y="112" textAnchor="middle" fontSize="10" fontWeight="900" fill="#fff">٢</text>
  <text x="82" y="146" textAnchor="middle" fontSize="10" fontWeight="800">ثم الجمع</text>
  <rect x="28" y="150" width="108" height="20" rx="8" fill="#dcfce7" stroke="#059669"/>
  <text x="82" y="164" textAnchor="middle" fontSize="11" fontWeight="900" fill="#047857">{`٢+${ar(3*s)}=${ar(y)}`}</text>
  <text x="228" y="164" textAnchor="middle" fontSize="11" fontWeight="900">{`قيمة التعبير ${ar(y)} وحدة`}</text>
</svg>); }
      case 'phys_rotation_torque': { const ex=62+58*s; return (<svg viewBox="0 0 320 175" className={`${box} bg-sky-50`}>
        <text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">قوة ثابتة عمودية على ذراع حول مفصلة</text>
        <rect x="38" y="40" width="16" height="104" fill="#64748b"/>
        <rect x="62" y="78" width={ex-62} height="16" rx="7" fill="#b45309"/>
        <circle cx="62" cy="86" r="11" fill="#facc15" stroke="#334155" strokeWidth="3"/>
        <circle cx="62" cy="86" r="3" fill="#334155"/>
        <text x="62" y="62" textAnchor="middle" fontSize="11" fontWeight="900">مفصلة</text>
        <line x1={ex} y1="38" x2={ex} y2="70" stroke="#dc2626" strokeWidth="6"/>
        <polygon points={`${ex},80 ${ex-8},68 ${ex+8},68`} fill="#dc2626"/>
        <text x={ex} y="30" textAnchor="middle" fontSize="11" fontWeight="900" fill="#991b1b">قوة ثابتة 4 نيوتن</text>
        <path d="M92 104 A32 32 0 0 1 74 114" fill="none" stroke="#059669" strokeWidth="4"/>
        <polygon points="70,122 66,108 80,112" fill="#059669"/>
        <line x1="62" y1="124" x2={ex} y2="124" stroke="#334155" strokeWidth="2"/>
        <line x1="62" y1="117" x2="62" y2="131" stroke="#334155" strokeWidth="2"/>
        <line x1={ex} y1="117" x2={ex} y2="131" stroke="#334155" strokeWidth="2"/>
        <text x={(62+ex)/2} y="142" textAnchor="middle" fontSize="11" fontWeight="900">{`طول الذراع ${fmt(s)} متر`}</text>
        <text x="160" y="166" textAnchor="middle" fontSize="12" fontWeight="900" fill="#065f46">{`العزم = 4 × ${fmt(s)} = ${fmt(4*s)} نيوتن·متر`}</text>
      </svg>); }
      case 'phys_oscillations': { const x1=62+16*s; const coils=8; const pts=Array.from({length:coils*2+1},(_,k)=>`${44+k*((x1-44)/(coils*2))},${62+(k===0||k===coils*2?0:(k%2?-14:14))}`).join(" "); const len=28+14*s; const bx=240+len*Math.sin(0.35); const by=38+len*Math.cos(0.35); return (<svg viewBox="0 0 320 175" className={`${box} bg-sky-50`}>
        <text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">نابض يتمدد وبندول يطول خيطه</text>
        <rect x="28" y="34" width="16" height="72" fill="#64748b"/>
        <polyline points={pts} fill="none" stroke="#0284c7" strokeWidth="4"/>
        <line x1="62" y1="38" x2="62" y2="92" stroke="#94a3b8" strokeWidth="2" strokeDasharray="5 4"/>
        <rect x={x1} y="44" width="36" height="36" rx="7" fill="#f59e0b" stroke="#92400e" strokeWidth="2"/>
        <text x={x1+18} y="67" textAnchor="middle" fontSize="11" fontWeight="900">كتلة</text>
        <text x="92" y="30" textAnchor="middle" fontSize="11" fontWeight="900">نابض</text>
        <text x="92" y="112" textAnchor="middle" fontSize="11" fontWeight="800">{`استطالة ${fmt(s)} سم`}</text>
        <text x="92" y="130" textAnchor="middle" fontSize="11" fontWeight="900" fill="#991b1b">{`قوة النابض ${fmt(10*s)} نيوتن`}</text>
        <line x1="205" y1="38" x2="278" y2="38" stroke="#334155" strokeWidth="4"/>
        <line x1="240" y1="38" x2="240" y2="140" stroke="#94a3b8" strokeWidth="2" strokeDasharray="5 4"/>
        <line x1="240" y1="38" x2={bx} y2={by} stroke="#334155" strokeWidth="3"/>
        <circle cx="240" cy="38" r="5" fill="#334155"/>
        <circle cx={bx} cy={by} r="14" fill="#2563eb" stroke="#1e3a8a" strokeWidth="2"/>
        <text x="240" y="30" textAnchor="middle" fontSize="11" fontWeight="900">بندول</text>
        <text x="240" y="156" textAnchor="middle" fontSize="11" fontWeight="800">{`طول الخيط ${fmt(s)} وحدة`}</text>
        <text x="160" y="170" textAnchor="middle" fontSize="11" fontWeight="900" fill="#1d4ed8">{`الزمن الدوري النسبي للبندول ${fmt(Math.sqrt(s))} ويزيد مع طول الخيط`}</text>
      </svg>); }
      case 'phys_archimedes': { const lvl=76-3*s; const top=42+3*s; const bot=top+56; const bl=12+7*s; return (<svg viewBox="0 0 320 175" className={`${box} bg-sky-50`}>
        <text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">جسم يزيح الماء: الطفو يقابل الوزن</text>
        <path d="M62 44 L62 138 L258 138 L258 44" fill="none" stroke="#334155" strokeWidth="4"/>
        <rect x="66" y={lvl} width="188" height={138-lvl} fill="#7dd3fc" fillOpacity="0.75"/>
        <path d={`M66 ${lvl} q16-7 32 0 t32 0 t32 0 t32 0 t32 0 t28 0`} fill="none" stroke="#0284c7" strokeWidth="3"/>
        <rect x="126" y={top} width="68" height="56" rx="7" fill="#f59e0b" stroke="#92400e" strokeWidth="2"/>
        <text x="160" y={top+32} textAnchor="middle" fontSize="12" fontWeight="900">جسم</text>
        <line x1="140" y1={bot} x2="140" y2={bot-bl} stroke="#059669" strokeWidth="6"/>
        <polygon points={`140,${bot-bl-10} 132,${bot-bl+2} 148,${bot-bl+2}`} fill="#059669"/>
        <text x="108" y={bot-bl} textAnchor="middle" fontSize="10" fontWeight="900" fill="#065f46">{`طفو ${fmt(10*s)}`}</text>
        <line x1="182" y1={top} x2="182" y2={top+33} stroke="#dc2626" strokeWidth="6"/>
        <polygon points={`182,${top+43} 174,${top+31} 190,${top+31}`} fill="#dc2626"/>
        <text x="216" y={top+24} textAnchor="middle" fontSize="10" fontWeight="900" fill="#991b1b">وزن 30</text>
        <text x="160" y="154" textAnchor="middle" fontSize="11" fontWeight="800">{`ماء مزاح ${fmt(s)} لترات — التساوي عند 3 لترات`}</text>
        <text x="160" y="170" textAnchor="middle" fontSize="12" fontWeight="900" fill="#065f46">{`قوة الطفو ${fmt(10*s)} نيوتن`}</text>
      </svg>); }
      case 'phys_nuclear_energy': { const y=9.31*s; const cluster=(cx:number,cy:number,r:number)=>(<g><circle cx={cx} cy={cy} r={r} fill="#dc2626" stroke="#fff" strokeWidth="2"/><circle cx={cx-r} cy={cy-r*0.7} r={r} fill="#2563eb" stroke="#fff" strokeWidth="2"/><circle cx={cx+r} cy={cy-r*0.7} r={r} fill="#dc2626" stroke="#fff" strokeWidth="2"/><circle cx={cx-r} cy={cy+r*0.8} r={r} fill="#2563eb" stroke="#fff" strokeWidth="2"/><circle cx={cx+r} cy={cy+r*0.8} r={r} fill="#dc2626" stroke="#fff" strokeWidth="2"/></g>); return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`}>
        <text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">اندماج نواتين خفيفتين يطلق طاقة</text>
        {cluster(62,82,11)}
        <text x="102" y="90" textAnchor="middle" fontSize="18" fontWeight="900">+</text>
        {cluster(138,82,11)}
        <line x1="168" y1="82" x2="196" y2="82" stroke="#059669" strokeWidth="5"/>
        <path d="M206 82 l -12 -7 v 14 z" fill="#059669"/>
        <text x="186" y="66" textAnchor="middle" fontSize="11" fontWeight="900" fill="#065f46">اندماج</text>
        {cluster(240,82,15)}
        <path d="M258 58 q8-12 16 0 q8 12 16 0" fill="none" stroke="#d97706" strokeWidth="4"/>
        <path d="M298 58 l -12 -4 l 4 12 z" fill="#d97706"/>
        <text x="272" y="40" textAnchor="middle" fontSize="11" fontWeight="900" fill="#92400e">أشعة غاما</text>
        <text x="100" y="126" textAnchor="middle" fontSize="11" fontWeight="800">نواتان خفيفتان</text>
        <text x="240" y="126" textAnchor="middle" fontSize="11" fontWeight="800">نواة أثقل وأكثر استقرارًا</text>
        <text x="160" y="150" textAnchor="middle" fontSize="11" fontWeight="800">{`نقص الكتلة ${fmt(s)} من وحدات 0.01 وحدة كتل ذرية`}</text>
        <text x="160" y="168" textAnchor="middle" fontSize="12" fontWeight="900" fill="#6d28d9">{`الطاقة المنطلقة ${fmt(y)} ميغا إلكترون فولت`}</text>
      </svg>); }
      case 'phys_em_waves': { const y=12/s; const lam=13*y; const pts=Array.from({length:81},(_,k)=>{const xx=92+k*2.55; return `${xx},${72+26*Math.sin((xx-92)/lam*2*Math.PI)}`;}).join(" "); return (<svg viewBox="0 0 320 175" className={`${box} bg-sky-50`}><text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">هوائي يبث موجة كهرومغناطيسية</text><line x1="58" y1="138" x2="58" y2="42" stroke="#334155" strokeWidth="5"/><path d="M58 58 L34 84 M58 58 L82 84 M58 84 L38 108 M58 84 L78 108" stroke="#334155" strokeWidth="3"/><circle cx="58" cy="38" r="7" fill="#dc2626"/><text x="58" y="156" textAnchor="middle" fontSize="11" fontWeight="800">هوائي إرسال</text><polyline points={pts} fill="none" stroke="#0284c7" strokeWidth="4"/><line x1="92" y1="72" x2="296" y2="72" stroke="#94a3b8" strokeWidth="1" strokeDasharray="4 4"/><line x1={92+lam/4} y1="118" x2={92+lam*1.25} y2="118" stroke="#dc2626" strokeWidth="3"/><line x1={92+lam/4} y1="111" x2={92+lam/4} y2="125" stroke="#dc2626" strokeWidth="3"/><line x1={92+lam*1.25} y1="111" x2={92+lam*1.25} y2="125" stroke="#dc2626" strokeWidth="3"/><text x={92+lam*0.75} y="140" textAnchor="middle" fontSize="11" fontWeight="900" fill="#991b1b">طول موجي واحد</text><text x="196" y="34" textAnchor="middle" fontSize="11" fontWeight="800">{`التردد ${fmt(s)} — السرعة ثابتة`}</text><text x="160" y="168" textAnchor="middle" fontSize="12" fontWeight="900" fill="#075985">{`الطول الموجي ${fmt(y)} وحدة طول`}</text></svg>); }
      case 'phys_snell': { const y=3000/s; const n=s/10; const crit=Math.asin(1/n)*180/Math.PI; const inc=70; const ix=160-78*Math.sin(inc*Math.PI/180); const iy=88+78*Math.cos(inc*Math.PI/180); const rx=160+78*Math.sin(inc*Math.PI/180); return (<svg viewBox="0 0 320 175" className={`${box} bg-sky-50`}><text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">انعكاس كلي داخلي: من الأكثف إلى الأخف</text><rect x="30" y="88" width="260" height="58" fill="#bae6fd"/><line x1="30" y1="88" x2="290" y2="88" stroke="#0284c7" strokeWidth="3"/><text x="58" y="62" textAnchor="middle" fontSize="11" fontWeight="800">هواء أخف</text><text x="58" y="108" textAnchor="middle" fontSize="11" fontWeight="800" fill="#075985">وسط أكثف</text><line x1="160" y1="34" x2="160" y2="146" stroke="#64748b" strokeWidth="2" strokeDasharray="6 5"/><text x="186" y="44" textAnchor="middle" fontSize="10" fontWeight="800">العمودي</text><line x1={ix} y1={iy} x2="160" y2="88" stroke="#d97706" strokeWidth="5"/><polygon points="160,88 145,86 150,74" fill="#d97706"/><text x={ix} y={iy+24} textAnchor="middle" fontSize="11" fontWeight="800" fill="#92400e">شعاع ساقط</text><line x1="160" y1="88" x2={rx} y2={iy} stroke="#dc2626" strokeWidth="5"/><polygon points={`${rx},${iy} ${rx-14},${iy-2} ${rx-9},${iy-13}`} fill="#dc2626"/><text x={rx} y={iy+24} textAnchor="middle" fontSize="11" fontWeight="800" fill="#991b1b">منعكس كليًا</text><path d="M160 120 A32 32 0 0 1 190 99" fill="none" stroke="#334155" strokeWidth="2"/><path d="M160 120 A32 32 0 0 0 130 99" fill="none" stroke="#334155" strokeWidth="2"/><text x="252" y="42" textAnchor="middle" fontSize="11" fontWeight="900">{`معامل الانكسار ${fmt(n)}`}</text><text x="160" y="160" textAnchor="middle" fontSize="11" fontWeight="800">{`زاوية السقوط 70° أكبر من الحرجة ${fmt(crit)}° فلا شعاع منكسر`}</text><text x="160" y="173" textAnchor="middle" fontSize="11" fontWeight="900" fill="#075985">{`سرعة الضوء في الوسط ${fmt(y)} مليون متر/ثانية`}</text></svg>); }case 'phys_parallel_circuits': { const y=2*s; const n=Math.max(1,Math.round(s)); const ys=Array.from({length:n},(_,k)=>n===1?82:40+k*(84/(n-1))); return (<svg viewBox="0 0 320 175" className={`${box} bg-amber-50`}><text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">مقاومات متماثلة على التوازي</text><line x1="92" y1="34" x2="92" y2="130" stroke="#334155" strokeWidth="3"/><line x1="252" y1="34" x2="252" y2="130" stroke="#334155" strokeWidth="3"/><path d="M92 82 L58 82 M252 82 L286 82 L286 138 L38 138 L38 82 L48 82" fill="none" stroke="#334155" strokeWidth="3"/><line x1="48" y1="68" x2="48" y2="96" stroke="#0f172a" strokeWidth="6"/><line x1="58" y1="74" x2="58" y2="90" stroke="#0f172a" strokeWidth="2"/><text x="38" y="60" textAnchor="middle" fontSize="11" fontWeight="900" style={L}>12 V</text>{ys.map((yy,k)=>(<g key={k}><line x1="92" y1={yy} x2="252" y2={yy} stroke="#334155" strokeWidth="2"/><polyline points={`138,${yy} 146,${yy-8} 156,${yy+8} 166,${yy-8} 176,${yy+8} 184,${yy}`} fill="none" stroke="#b45309" strokeWidth="3"/><circle cx="216" cy={yy} r="10" fill="#fde047" stroke="#b45309" strokeWidth="2"/><path d={`M210 ${yy-6} L222 ${yy+6} M222 ${yy-6} L210 ${yy+6}`} stroke="#92400e" strokeWidth="1.5"/><circle cx="92" cy={yy} r="4" fill="#334155"/><circle cx="252" cy={yy} r="4" fill="#334155"/></g>))}<text x="172" y="146" textAnchor="middle" fontSize="11" fontWeight="800">{`${fmt(s)} فروع × 6 أوم — كل فرع 2 أمبير`}</text><line x1="256" y1="82" x2={256+4*y} y2="82" stroke="#dc2626" strokeWidth={2+y}/><text x="160" y="166" textAnchor="middle" fontSize="12" fontWeight="900" fill="#991b1b">{`التيار الكلي ${fmt(y)} أمبير`}</text></svg>); }
      case 'phys_gravity_kepler': { const y=36/(s*s); const cx=175; const a=112; const b=54; const c=Math.sqrt(a*a-b*b); const starX=cx-c; const px=starX+34*s; const py=86-b*Math.sqrt(Math.max(0,1-Math.pow((px-cx)/a,2))); const fl=Math.max(10,Math.min(40,4*y)); const dx=starX-px; const dy=86-py; const dl=Math.hypot(dx,dy); const ux=dx/dl; const uy=dy/dl; return (<svg viewBox="0 0 320 175" className={`${box} bg-slate-50`}><text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">مدار إهليجي والنجم عند إحدى بؤرتيه</text><ellipse cx={cx} cy="86" rx={a} ry={b} fill="none" stroke="#94a3b8" strokeWidth="2" strokeDasharray="6 5"/><circle cx={cx+c} cy="86" r="3" fill="#94a3b8"/><text x={cx+c} y="104" textAnchor="middle" fontSize="9" fontWeight="800" fill="#64748b">البؤرة الأخرى</text><circle cx={starX} cy="86" r="20" fill="#f59e0b" stroke="#b45309" strokeWidth="3"/><text x={starX} y="90" textAnchor="middle" fontSize="10" fontWeight="900">نجم</text><text x={starX} y="122" textAnchor="middle" fontSize="9" fontWeight="800" fill="#92400e">بؤرة المدار</text><circle cx={px} cy={py} r="13" fill="#38bdf8" stroke="#0369a1" strokeWidth="2"/><text x={px} y={py+28} textAnchor="middle" fontSize="11" fontWeight="900" fill="#075985">كوكب</text><line x1={px+ux*15} y1={py+uy*15} x2={px+ux*(15+fl)} y2={py+uy*(15+fl)} stroke="#dc2626" strokeWidth="5"/><polygon points={`${px+ux*(23+fl)},${py+uy*(23+fl)} ${px+ux*(13+fl)-uy*7},${py+uy*(13+fl)+ux*7} ${px+ux*(13+fl)+uy*7},${py+uy*(13+fl)-ux*7}`} fill="#dc2626"/><line x1={starX} y1="140" x2={px} y2="140" stroke="#334155" strokeWidth="2"/><line x1={starX} y1="134" x2={starX} y2="146" stroke="#334155" strokeWidth="2"/><line x1={px} y1="134" x2={px} y2="146" stroke="#334155" strokeWidth="2"/><text x={(starX+px)/2} y="156" textAnchor="middle" fontSize="11" fontWeight="900">{`المسافة ${fmt(s)} وحدات`}</text><text x="160" y="171" textAnchor="middle" fontSize="12" fontWeight="900" fill="#991b1b">{`قوة الجذب ${fmt(y)} وحدة قوة`}</text></svg>); }case 'math_complex': { const ox=110; const oy=140; const px=ox+60; const py=oy-20*s; const ang=Math.atan2(py-oy,px-ox); const ah=(a:number)=>`${px-14*Math.cos(ang+a)},${py-14*Math.sin(ang+a)}`; return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`}>
        <text x="160" y="17" textAnchor="middle" fontSize="12" fontWeight="900">الأعداد المركبة والعمليات عليها</text>
        {[1,2,3,4,5].map((k)=>(<g key={k}><line x1={ox+20*k} y1="32" x2={ox+20*k} y2="140" stroke="#e9d5ff"/><line x1="70" y1={oy-20*k} x2="230" y2={oy-20*k} stroke="#e9d5ff"/></g>))}
        <line x1="55" y1="140" x2="262" y2="140" stroke="#334155" strokeWidth="2.5"/><line x1="110" y1="150" x2="110" y2="28" stroke="#334155" strokeWidth="2.5"/>
        <line x1={ox} y1={oy} x2={px} y2={oy} stroke="#059669" strokeWidth="3" strokeDasharray="6 4"/><line x1={px} y1={oy} x2={px} y2={py} stroke="#d97706" strokeWidth="3" strokeDasharray="6 4"/>
        <line x1={ox} y1={oy} x2={px} y2={py} stroke="#7c3aed" strokeWidth="4" strokeLinecap="round"/><polygon points={`${px},${py} ${ah(0.42)} ${ah(-0.42)}`} fill="#7c3aed"/>
        <circle cx={px} cy={py} r="6" fill="#dc2626" stroke="#ffffff" strokeWidth="2"/>
        <text x={px+10} y={Math.max(34,py-8)} fontSize="11" fontWeight="900" fill="#991b1b" style={L}>{`(3, ${fmt(s)})`}</text>
        <text x="238" y="134" fontSize="11" fontWeight="900" style={L}>Re</text><text x="118" y="38" fontSize="11" fontWeight="900" style={L}>Im</text>
        <text x="228" y="70" fontSize="12" fontWeight="900" fill="#5b21b6" style={L}>{`z = 3 + ${fmt(s)}i`}</text>
        <text x="160" y="171" textAnchor="middle" fontSize="12" fontWeight="900">{`مقياس العدد المركب ${fmt(Math.sqrt(9+s*s))} وحدة`}</text>
      </svg>); }
      case 'math_rational_functions': { const X=(x:number)=>160+25*x; const Y=(y:number)=>100-6*y; const branch=(sign:number)=>Array.from({length:37},(_,i)=>{ const x=sign*(0.5+i*0.125); return `${X(x)},${Y(6/x)}`; }).join(' '); return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`} style={{direction:'ltr'}}>
        <text x="160" y="17" textAnchor="middle" fontSize="12" fontWeight="900">فرعا الدالة النسبية وخطا التقارب</text>
        {[-4,-2,2,4].map((k)=>(<text key={k} x={X(k)} y="114" textAnchor="middle" fontSize="9" fontWeight="800" style={L}>{k}</text>))}
        <line x1="30" y1="100" x2="300" y2="100" stroke="#334155" strokeWidth="2.5" strokeDasharray="8 4"/>
        <line x1="160" y1="158" x2="160" y2="26" stroke="#dc2626" strokeWidth="2.5" strokeDasharray="8 4"/>
        <polyline points={branch(1)} fill="none" stroke="#7c3aed" strokeWidth="3.5" strokeLinejoin="round"/>
        <polyline points={branch(-1)} fill="none" stroke="#059669" strokeWidth="3.5" strokeLinejoin="round"/>
        <line x1={X(s)} y1="100" x2={X(s)} y2={Y(6/s)} stroke="#dc2626" strokeWidth="2.5" strokeDasharray="5 4"/>
        <circle cx={X(s)} cy={Y(6/s)} r="7" fill="#dc2626" stroke="#ffffff" strokeWidth="2"/>
        <text x={s>=4?314:X(s)+10} y={Math.max(34,Y(6/s)-8)} textAnchor={s>=4?'end':'start'} fontSize="10" fontWeight="900" fill="#991b1b" style={L}>{`(${fmt(s)}, ${fmt(6/s)})`}</text>
        <text x="238" y="42" fontSize="12" fontWeight="900" fill="#5b21b6" style={L}>y = 6/x</text>
        <text x="152" y="34" textAnchor="end" fontSize="10" fontWeight="900" fill="#991b1b" style={L}>x = 0</text>
        <text x="286" y="92" fontSize="10" fontWeight="900" fill="#334155" style={L}>y = 0</text>
        <text x="160" y="140" textAnchor="middle" fontSize="11" fontWeight="800">كلما اقتربت x من الصفر ابتعدت القيمة عن الصفر</text>
        <text x="160" y="162" textAnchor="middle" fontSize="12" fontWeight="900">{`عند x = ${fmt(s)} قيمة الدالة ${fmt(6/s)} وحدة`}</text>
      </svg>); }
      case 'math_inverse_composite': { const X=(x:number)=>55+13*x; const Y=(y:number)=>150-13*y; return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`} style={{direction:'ltr'}}>
        <text x="160" y="17" textAnchor="middle" fontSize="12" fontWeight="900">الدالة وعكسها بمقياس متساوٍ للمحورين</text>
        {[0,2,4,6,8].map((k)=>(<g key={k}><line x1={X(k)} y1="33" x2={X(k)} y2="150" stroke="#e9d5ff"/><line x1="55" y1={Y(k)} x2="172" y2={Y(k)} stroke="#e9d5ff"/><text x={X(k)} y="164" textAnchor="middle" fontSize="9" fontWeight="800" style={L}>{k}</text><text x="48" y={Y(k)+3} textAnchor="end" fontSize="9" fontWeight="800" style={L}>{k}</text></g>))}
        <line x1="45" y1="150" x2="185" y2="150" stroke="#334155" strokeWidth="2.5"/><line x1="55" y1="158" x2="55" y2="28" stroke="#94a3b8" strokeWidth="2"/>
        <line x1={X(0)} y1={Y(0)} x2={X(9)} y2={Y(9)} stroke="#94a3b8" strokeWidth="2.5" strokeDasharray="7 5"/>
        <line x1={X(0)} y1={Y(1)} x2={X(4)} y2={Y(9)} stroke="#7c3aed" strokeWidth="3.5"/>
        <line x1={X(1)} y1={Y(0)} x2={X(9)} y2={Y(4)} stroke="#059669" strokeWidth="3.5"/>
        <line x1={X(s)} y1={Y(2*s+1)} x2={X(2*s+1)} y2={Y(s)} stroke="#dc2626" strokeWidth="2.5" strokeDasharray="5 4"/>
        <circle cx={X(s)} cy={Y(2*s+1)} r="7" fill="#7c3aed" stroke="#ffffff" strokeWidth="2"/><circle cx={X(2*s+1)} cy={Y(s)} r="7" fill="#059669" stroke="#ffffff" strokeWidth="2"/>
        <text x="196" y="52" fontSize="11" fontWeight="900" fill="#5b21b6" style={L}>f(x) = 2x + 1</text>
        <text x="196" y="76" fontSize="11" fontWeight="900" fill="#047857" style={L}>f⁻¹(x) = (x−1)/2</text>
        <text x="196" y="100" fontSize="11" fontWeight="900" fill="#64748b" style={L}>y = x</text>
        <text x={Math.max(58,X(s)-42)} y={s>=4?Y(2*s+1)+18:Y(2*s+1)-10} fontSize="10" fontWeight="900" fill="#5b21b6" stroke="#ffffff" strokeWidth="3" paintOrder="stroke" style={L}>{`(${fmt(s)}, ${fmt(2*s+1)})`}</text>
        <text x={Math.min(150,X(2*s+1)+10)} y={s<=2?Y(s)-10:Y(s)+16} fontSize="10" fontWeight="900" fill="#047857" stroke="#ffffff" strokeWidth="3" paintOrder="stroke" style={L}>{`(${fmt(2*s+1)}, ${fmt(s)})`}</text>
        <text x="248" y="150" textAnchor="middle" fontSize="11" fontWeight="800">انعكاس حول y = x</text>
      </svg>); }
      case 'math_continuity': { const X=(x:number)=>60+36*x; const Y=(y:number)=>145-14*y; return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`}>
        <text x="160" y="17" textAnchor="middle" fontSize="12" fontWeight="900">تحليل الدوال والاتصال وسلوك الطرفين</text>
        <line x1="45" y1="145" x2="292" y2="145" stroke="#334155" strokeWidth="2.5"/><line x1="60" y1="152" x2="60" y2="30" stroke="#94a3b8" strokeWidth="2"/>
        <line x1={X(0)} y1={Y(2)} x2={X(1.82)} y2={Y(3.82)} stroke="#7c3aed" strokeWidth="4" strokeLinecap="round"/>
        <line x1={X(2.18)} y1={Y(4.18)} x2={X(5.6)} y2={Y(7.6)} stroke="#7c3aed" strokeWidth="4" strokeLinecap="round"/>
        <circle cx={X(2)} cy={Y(4)} r="8" fill="#ffffff" stroke="#dc2626" strokeWidth="3.5"/>
        <line x1={X(2)} y1="145" x2={X(2)} y2={Y(4)} stroke="#dc2626" strokeWidth="2" strokeDasharray="4 4"/>
        <text x={X(2)} y="159" textAnchor="middle" fontSize="11" fontWeight="900" fill="#b91c1c" style={L}>x = 2</text>
        <text x={X(2)+13} y={Y(4)-8} fontSize="11" fontWeight="900" fill="#b91c1c">فجوة</text>
        {s===2 ? <circle cx={X(s)} cy={Y(s+2)} r="13" fill="none" stroke="#d97706" strokeWidth="3"/> : <circle cx={X(s)} cy={Y(s+2)} r="7" fill="#059669" stroke="#ffffff" strokeWidth="2"/>}
        <text x={Math.min(252,Math.max(66,X(s)+11))} y={Math.max(34,Y(s+2)-10)} fontSize="11" fontWeight="900" fill="#047857" style={L}>{`(${fmt(s)}, ${fmt(s+2)})`}</text>
        <text x="205" y="44" fontSize="12" fontWeight="900" fill="#5b21b6" style={L}>f(x) = x + 2</text>
        <text x="160" y="171" textAnchor="middle" fontSize="12" fontWeight="900">{s===2 ? 'عند الفجوة: لا قيمة، والنهاية 4' : `قيمة الدالة ${fmt(s+2)} وحدة`}</text>
      </svg>); }
      case 'math_space_vectors': { const ox=92,oy=128,vx=ox+17*s,vy=oy-10*s,cz=oy-34*s; return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`} style={{direction:'ltr'}}>
        <text x="160" y="17" textAnchor="middle" fontSize="12" fontWeight="900">الضرب الاتجاهي عمودي على المتجهين</text>
        <line x1={ox} y1={oy} x2="168" y2="164" stroke="#94a3b8" strokeWidth="2"/><line x1={ox} y1={oy} x2="168" y2="84" stroke="#94a3b8" strokeWidth="2"/><line x1={ox} y1={oy} x2={ox} y2="40" stroke="#94a3b8" strokeWidth="2"/>
        <text x="174" y="166" fontSize="11" fontWeight="900" style={L}>x</text><text x="174" y="84" fontSize="11" fontWeight="900" style={L}>y</text><text x="78" y="44" fontSize="11" fontWeight="900" style={L}>z</text>
        <line x1={ox} y1={oy} x2="126" y2="144" stroke="#dc2626" strokeWidth="4" strokeLinecap="round"/><polygon points="134,148 120,148 124,136" fill="#dc2626"/>
        <line x1={ox} y1={oy} x2={vx} y2={vy} stroke="#059669" strokeWidth="4" strokeLinecap="round"/>
        {s>0?<polygon points={`${vx+8},${vy-5} ${vx-8},${vy-2} ${vx-1},${vy+9}`} fill="#059669"/>:null}
        {s>0?<><line x1={ox} y1={oy} x2={ox} y2={cz} stroke="#7c3aed" strokeWidth="4" strokeLinecap="round"/><polygon points={`${ox},${cz-10} ${ox-7},${cz+4} ${ox+7},${cz+4}`} fill="#7c3aed"/></>:<circle cx={ox} cy={oy} r="6" fill="#7c3aed"/>}
        <path d="M92 114 L104 120 L116 114" fill="none" stroke="#334155" strokeWidth="2"/>
        <text x="138" y="154" fontSize="11" fontWeight="900" fill="#991b1b" style={L}>u = (2, 0, 0)</text>
        <text x="150" y="106" fontSize="11" fontWeight="900" fill="#047857" style={L}>{`v = (0, ${fmt(s)}, 0)`}</text>
        <text x="104" y="62" fontSize="11" fontWeight="900" fill="#5b21b6" style={L}>{`u×v = (0, 0, ${fmt(2*s)})`}</text>
        <text x="160" y="170" textAnchor="middle" fontSize="12" fontWeight="900">{s===0?'عند v = 0 يصفر الضرب الاتجاهي':`|u×v| = ${fmt(2*s)} وحدة، واتجاهه عمودي عليهما`}</text>
      </svg>); }
      case 'math_triangle_congruence': { const w=12*s; const h=(Math.sqrt(3)/2)*w; const y=130; const tri=(cx:number)=>`${cx-w/2},${y} ${cx+w/2},${y} ${cx},${y-h}`; const tick=(x:number,yy:number,a:number)=>(<line x1={x-5*Math.cos(a)} y1={yy-5*Math.sin(a)} x2={x+5*Math.cos(a)} y2={yy+5*Math.sin(a)} stroke="#dc2626" strokeWidth="3" strokeLinecap="round"/>); return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`} style={{direction:'ltr'}}>
        <text x="160" y="17" textAnchor="middle" fontSize="12" fontWeight="900">مثلثان متساويا الأضلاع ومتطابقان</text>
        <polygon points={tri(92)} fill="#7c3aed" fillOpacity="0.30" stroke="#7c3aed" strokeWidth="3.5" strokeLinejoin="round"/>
        <polygon points={tri(228)} fill="#059669" fillOpacity="0.26" stroke="#059669" strokeWidth="3.5" strokeLinejoin="round"/>
        <line x1="92" y1={y-h} x2="92" y2={y} stroke="#334155" strokeWidth="2" strokeDasharray="4 3"/>
        {tick(92,y,Math.PI/2)}{tick(92-w/4,y-h/2,Math.PI/6)}{tick(92+w/4,y-h/2,-Math.PI/6)}
        {tick(228,y,Math.PI/2)}{tick(228-w/4,y-h/2,Math.PI/6)}{tick(228+w/4,y-h/2,-Math.PI/6)}
        <text x="92" y="146" textAnchor="middle" fontSize="11" fontWeight="900" fill="#5b21b6" style={L}>{fmt(s)}</text>
        <text x="228" y="146" textAnchor="middle" fontSize="11" fontWeight="900" fill="#047857" style={L}>{fmt(s)}</text>
        <text x="160" y={y-h/2} textAnchor="middle" fontSize="20" fontWeight="900" fill="#334155" style={L}>≅</text>
        <text x="160" y="160" textAnchor="middle" fontSize="11" fontWeight="800" style={L}>{`height = (√3/2)×${fmt(s)} ≈ ${fmt(0.866*s)}`}</text>
        <text x="160" y="173" textAnchor="middle" fontSize="11" fontWeight="900">{`محيط كل مثلث ${fmt(3*s)} سنتيمتر`}</text>
      </svg>); }
      case 'math_determinants_cramer': { const ox=80,oy=138,ax=ox+26*s,ay=oy-26,bx=ox+26,by=oy-52,cx=ax+26,cy=ay-52; return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`} style={{direction:'ltr'}}>
        <text x="160" y="17" textAnchor="middle" fontSize="12" fontWeight="900">صفا المصفوفة هما متجها متوازي الأضلاع</text>
        <polygon points={`${ox},${oy} ${ax},${ay} ${cx},${cy} ${bx},${by}`} fill="#7c3aed" fillOpacity="0.34" stroke="#7c3aed" strokeWidth="2.5" strokeLinejoin="round"/>
        <line x1="45" y1="138" x2="292" y2="138" stroke="#334155" strokeWidth="2.5"/><line x1="80" y1="148" x2="80" y2="32" stroke="#94a3b8" strokeWidth="2"/>
        <line x1={ox} y1={oy} x2={ax} y2={ay} stroke="#dc2626" strokeWidth="4" strokeLinecap="round"/>
        <line x1={ox} y1={oy} x2={bx} y2={by} stroke="#059669" strokeWidth="4" strokeLinecap="round"/>
        <circle cx={ax} cy={ay} r="6" fill="#dc2626"/><circle cx={bx} cy={by} r="6" fill="#059669"/><circle cx={ox} cy={oy} r="5" fill="#334155"/>
        <text x={(ox+ax)/2} y="154" textAnchor="middle" fontSize="11" fontWeight="900" fill="#991b1b" style={L}>{`row1 a = (${fmt(s)}, 1)`}</text>
        <text x="28" y={by-8} fontSize="11" fontWeight="900" fill="#047857" style={L}>row2 b = (1, 2)</text>
        <text x="252" y="38" textAnchor="middle" fontSize="12" fontWeight="900" fill="#991b1b" style={L}>{`| ${fmt(s)}  1 |`}</text>
        <text x="252" y="56" textAnchor="middle" fontSize="12" fontWeight="900" fill="#047857" style={L}>| 1  2 |</text>
        <text x="160" y="170" textAnchor="middle" fontSize="12" fontWeight="900" style={L}>{`det = ${fmt(s)}×2 − 1×1 = ${fmt(2*s-1)}`}</text>
      </svg>); }
      case 'math_double_half_angle': { const ox=105; const oy=132; const rad=(d:number)=>d*Math.PI/180; const P=(r:number,d:number)=>`${ox+r*Math.cos(rad(d))},${oy-r*Math.sin(rad(d))}`; return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`}>
        <text x="160" y="17" textAnchor="middle" fontSize="12" fontWeight="900">متطابقات ضعف الزاوية ونصفها</text>
        <line x1="45" y1="132" x2="292" y2="132" stroke="#334155" strokeWidth="2.5"/>
        <path d={`M ${P(82,0)} A82 82 0 0 0 ${P(82,180)}`} fill="none" stroke="#e9d5ff" strokeWidth="2"/>
        <line x1={ox} y1={oy} x2={ox+82*Math.cos(rad(s))} y2={oy-82*Math.sin(rad(s))} stroke="#059669" strokeWidth="4" strokeLinecap="round"/>
        <line x1={ox} y1={oy} x2={ox+82*Math.cos(rad(2*s))} y2={oy-82*Math.sin(rad(2*s))} stroke="#7c3aed" strokeWidth="4" strokeLinecap="round"/>
        <path d={`M ${P(38,0)} A38 38 0 0 0 ${P(38,s)}`} fill="none" stroke="#059669" strokeWidth="3.5"/>
        <path d={`M ${P(58,0)} A58 58 0 0 0 ${P(58,2*s)}`} fill="none" stroke="#7c3aed" strokeWidth="3.5"/>
        <circle cx={ox} cy={oy} r="5" fill="#334155"/>
        <circle cx={ox+82*Math.cos(rad(s))} cy={oy-82*Math.sin(rad(s))} r="6" fill="#059669"/>
        <circle cx={ox+82*Math.cos(rad(2*s))} cy={oy-82*Math.sin(rad(2*s))} r="6" fill="#7c3aed"/>
        <text x={ox+48*Math.cos(rad(s/2))} y={oy-48*Math.sin(rad(s/2))+4} textAnchor="middle" fontSize="11" fontWeight="900" fill="#047857" style={L}>{`θ=${fmt(s)}°`}</text>
        <text x={Math.max(38,ox+72*Math.cos(rad(s)))} y={Math.max(34,oy-72*Math.sin(rad(s)))} textAnchor="middle" fontSize="11" fontWeight="900" fill="#5b21b6" style={L}>{`2θ=${fmt(2*s)}°`}</text>
        <text x="240" y="62" textAnchor="middle" fontSize="11" fontWeight="900" fill="#5b21b6" style={L}>sin2θ = 2sinθcosθ</text>
        <text x="160" y="166" textAnchor="middle" fontSize="12" fontWeight="900">{`ضعف الزاوية ${fmt(2*s)} درجة`}</text>
      </svg>); }
      case 'chem_reaction_types': { const n=Math.max(1,Math.min(5,Math.round(s))); const h2=Array.from({length:2*n},(_,i)=>i); const o2=Array.from({length:n},(_,i)=>i); const water=Array.from({length:2*n},(_,i)=>i); return (<svg viewBox="0 0 320 175" className={`${box} bg-pink-50`}>
<text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">تفاعل اتحاد ووزن المعادلة بالجسيمات</text>
<text x="62" y="38" textAnchor="middle" fontSize="11" fontWeight="900" style={L}>{`${2*n}H2 + ${n}O2`}</text>
{h2.map(i=>(<g key={'h'+i}><circle cx={28+(i%5)*18} cy={58+Math.floor(i/5)*24} r="6" fill="#fff" stroke="#64748b"/><circle cx={38+(i%5)*18} cy={58+Math.floor(i/5)*24} r="6" fill="#fff" stroke="#64748b"/><text x={33+(i%5)*18} y={61+Math.floor(i/5)*24} textAnchor="middle" fontSize="6" fontWeight="900" style={L}>HH</text></g>))}
{o2.map(i=>(<g key={'o'+i}><circle cx={30+i*19} cy="116" r="8" fill="#dc2626"/><circle cx={42+i*19} cy="116" r="8" fill="#dc2626"/><text x={36+i*19} y="119" textAnchor="middle" fontSize="6" fontWeight="900" fill="#fff" style={L}>OO</text></g>))}
<path d="M132 82 L168 82 M158 72 L169 82 L158 92" fill="none" stroke="#db2777" strokeWidth="4"/>
<text x="248" y="38" textAnchor="middle" fontSize="11" fontWeight="900" fill="#0369a1" style={L}>{`${2*n}H2O`}</text>
{water.map(i=>{const x=196+(i%5)*26; const y=62+Math.floor(i/5)*42; return (<g key={'w'+i}><line x1={x} y1={y} x2={x-10} y2={y-10} stroke="#64748b" strokeWidth="2"/><line x1={x} y1={y} x2={x+10} y2={y-10} stroke="#64748b" strokeWidth="2"/><circle cx={x-12} cy={y-12} r="6" fill="#fff" stroke="#64748b"/><circle cx={x+12} cy={y-12} r="6" fill="#fff" stroke="#64748b"/><circle cx={x} cy={y} r="9" fill="#dc2626"/><text x={x} y={y+3} textAnchor="middle" fontSize="8" fontWeight="900" fill="#fff" style={L}>O</text></g>);})}
<text x="160" y="142" textAnchor="middle" fontSize="10" fontWeight="800">الذرات نفسها قبل السهم وبعده، أعيد ترتيبها فقط</text>
<text x="160" y="164" textAnchor="middle" fontSize="12" fontWeight="900">{`جزيئات الماء ${fmt(2*s)} جزيء ماء`}</text>
</svg>); }
      case 'chem_empirical_formula': { const n=Math.max(1,Math.min(5,Math.round(s))); const groups=Array.from({length:n},(_,i)=>i); const x0=160-(n-1)*27; return (<svg viewBox="0 0 320 175" className={`${box} bg-pink-50`}>
<text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">الصيغة الأولية أبسط نسبة، والجزيئية تكرارها</text>
<rect x="118" y="28" width="84" height="24" rx="12" fill="#fce7f3" stroke="#db2777"/><text x="160" y="44" textAnchor="middle" fontSize="12" fontWeight="900" fill="#9d174d" style={L}>CH2O = 30</text>
{groups.map(i=>{const x=x0+i*54; return (<g key={i}><rect x={x-24} y="62" width="48" height="58" rx="10" fill="#fff" stroke="#db2777" strokeWidth="2" strokeDasharray="5 3"/>
<circle cx={x} cy="80" r="10" fill="#1e293b"/><text x={x} y="84" textAnchor="middle" fontSize="9" fontWeight="900" fill="#fff" style={L}>C</text>
<circle cx={x-12} cy="104" r="8" fill="#fff" stroke="#64748b"/><circle cx={x+1} cy="108" r="8" fill="#fff" stroke="#64748b"/><text x={x-12} y="107" textAnchor="middle" fontSize="7" fontWeight="900" style={L}>H</text><text x={x+1} y="111" textAnchor="middle" fontSize="7" fontWeight="900" style={L}>H</text>
<circle cx={x+14} cy="100" r="9" fill="#dc2626"/><text x={x+14} y="103" textAnchor="middle" fontSize="8" fontWeight="900" fill="#fff" style={L}>O</text>
<text x={x} y="134" textAnchor="middle" fontSize="9" fontWeight="900" fill="#9d174d" style={L}>1:2:1</text></g>);})}
<text x="160" y="150" textAnchor="middle" fontSize="12" fontWeight="900" style={L}>{`C${n}H${2*n}O${n} = (CH2O)${n}`}</text>
<text x="160" y="168" textAnchor="middle" fontSize="12" fontWeight="900">{`الكتلة الجزيئية ${fmt(30*s)} غرام/مول`}</text>
</svg>); }
      case 'chem_electron_config': { const n=Math.max(1,Math.min(4,Math.round(s))); const boxes=n*n; const subs=["s","p","d","f"].slice(0,n); const cells=Array.from({length:boxes},(_,i)=>i); return (<svg viewBox="0 0 320 175" className={`${box} bg-pink-50`}>
<text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">مستوى الطاقة وأفلاكه: كل فلك يستوعب إلكترونين</text>
<circle cx="72" cy="86" r="13" fill="#7c3aed"/><text x="72" y="90" textAnchor="middle" fontSize="10" fontWeight="900" fill="#fff" style={L}>+</text>
{Array.from({length:n},(_,i)=>(<circle key={i} cx="72" cy="86" r={22+i*13} fill="none" stroke={i===n-1?"#db2777":"#cbd5e1"} strokeWidth={i===n-1?3:2} strokeDasharray="5 4"/>))}
<text x="72" y="152" textAnchor="middle" fontSize="11" fontWeight="900" fill="#9d174d">{`المستوى ${fmt(s)}`}</text>
<text x="222" y="42" textAnchor="middle" fontSize="11" fontWeight="900" style={L}>{subs.map(x=>`${n}${x}`).join("  ")}</text>
{cells.map(i=>{const col=i%8; const row=Math.floor(i/8); const x=142+col*21; const y=56+row*34; return (<g key={i}><rect x={x} y={y} width="18" height="26" rx="3" fill="#fff" stroke="#334155" strokeWidth="2"/><text x={x+5} y={y+18} textAnchor="middle" fontSize="13" fontWeight="900" fill="#2563eb" style={L}>↑</text><text x={x+13} y={y+18} textAnchor="middle" fontSize="13" fontWeight="900" fill="#dc2626" style={L}>↓</text></g>);})}
<text x="222" y="142" textAnchor="middle" fontSize="10" fontWeight="800">{`${boxes} فلكًا × إلكترونين`}</text>
<text x="160" y="166" textAnchor="middle" fontSize="12" fontWeight="900">{`السعة القصوى للمستوى ${fmt(2*s*s)} إلكترون`}</text>
</svg>); }
      case 'chem_lewis_hybrid': { const n=Math.max(2,Math.min(5,Math.round(s))); const angles=n===2?[180,0]:n===3?[-90,30,150]:n===4?[-90,0,90,180]:[-90,90,180,0,35]; const geo=n===2?"خطي 180° · sp":n===3?"مثلث مستوٍ 120° · sp2":n===4?"رباعي أوجه 109.5° · sp3":"ثنائي هرم مثلثي · sp3d"; const pts=angles.map(a=>({x:160+72*Math.cos(a*Math.PI/180),y:88+46*Math.sin(a*Math.PI/180)})); return (<svg viewBox="0 0 320 175" className={`${box} bg-pink-50`}>
<text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">تركيب لويس: مجالات إلكترونية تتنافر حول المركز</text>
{pts.map((p,i)=>(<line key={'l'+i} x1="160" y1="88" x2={p.x} y2={p.y} stroke="#334155" strokeWidth="4"/>))}
{pts.map((p,i)=>(<g key={i}><circle cx={p.x} cy={p.y} r="16" fill="#38bdf8" stroke="#0369a1" strokeWidth="2"/><text x={p.x} y={p.y+4} textAnchor="middle" fontSize="11" fontWeight="900" fill="#fff" style={L}>X</text>
<circle cx={p.x-20} cy={p.y-14} r="3" fill="#1d4ed8"/><circle cx={p.x-14} cy={p.y-20} r="3" fill="#1d4ed8"/><circle cx={p.x+20} cy={p.y-14} r="3" fill="#1d4ed8"/><circle cx={p.x+14} cy={p.y-20} r="3" fill="#1d4ed8"/></g>))}
<circle cx="160" cy="88" r="20" fill="#9d174d" stroke="#fff" strokeWidth="2"/><text x="160" y="93" textAnchor="middle" fontSize="13" fontWeight="900" fill="#fff" style={L}>A</text>
<text x="160" y="148" textAnchor="middle" fontSize="11" fontWeight="900" fill="#9d174d">{geo}</text>
<text x="160" y="166" textAnchor="middle" fontSize="12" fontWeight="900">{`عدد المجالات ${fmt(s)} مجال`}</text>
</svg>); }
      case 'chem_intermolecular': { const n=Math.max(1,Math.min(5,Math.round(s))); const pts=Array.from({length:n},(_,i)=>({x:160-(n-1)*27+i*54})); return (<svg viewBox="0 0 320 175" className={`${box} bg-pink-50`}>
<text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">قوى تشتت لحظية بين سلسلتين هيدروكربونيتين</text>
{pts.slice(1).map((p,i)=>(<g key={'b'+i}><line x1={pts[i].x} y1={i%2?66:52} x2={p.x} y2={i%2?52:66} stroke="#334155" strokeWidth="4"/><line x1={pts[i].x} y1={i%2?112:126} x2={p.x} y2={i%2?126:112} stroke="#334155" strokeWidth="4"/></g>))}
{pts.map((p,i)=>(<g key={i}><circle cx={p.x} cy={i%2?66:52} r="14" fill="#1e293b" stroke="#fff" strokeWidth="2"/><circle cx={p.x} cy={i%2?112:126} r="14" fill="#475569" stroke="#fff" strokeWidth="2"/><text x={p.x} y={(i%2?66:52)+4} textAnchor="middle" fontSize="10" fontWeight="900" fill="#fff" style={L}>C</text><text x={p.x} y={(i%2?112:126)+4} textAnchor="middle" fontSize="10" fontWeight="900" fill="#fff" style={L}>C</text>
<path d={`M${p.x} 74 L${p.x} 104 M${p.x-5} 80 L${p.x} 73 L${p.x+5} 80 M${p.x-5} 98 L${p.x} 105 L${p.x+5} 98`} fill="none" stroke="#db2777" strokeWidth={1.5+n*0.5} strokeDasharray="4 3"/>
<text x={p.x+15} y="82" fontSize="9" fontWeight="900" fill="#9d174d" style={L}>δ+</text><text x={p.x+15} y="102" fontSize="9" fontWeight="900" fill="#1d4ed8" style={L}>δ-</text></g>))}
<text x="160" y="148" textAnchor="middle" fontSize="10" fontWeight="800">كل كربون إضافي يزيد سطح التلامس والجذب</text>
<text x="160" y="166" textAnchor="middle" fontSize="12" fontWeight="900">{`قوة التشتت النسبية ${fmt(10*s)} وحدة نسبية`}</text>
</svg>); }
      case 'chem_ksp': { const n=Math.max(1,Math.min(5,Math.round(s))); const ions=Array.from({length:n},(_,i)=>i); const crystals=Array.from({length:n===1?4:4+n*2},(_,i)=>i); return (<svg viewBox="0 0 320 175" className={`${box} bg-pink-50`}>
<text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">{n===1?'مشبع في اتزان: Q يساوي Ksp':'Q أكبر من Ksp: يترسب الفائض'}</text>
<path d="M92 38 L104 140 Q105 148 114 148 L206 148 Q215 148 216 140 L228 38" fill="#e0f2fe" fillOpacity="0.65" stroke="#334155" strokeWidth="3"/>
<path d="M98 66 L222 66" stroke="#38bdf8" strokeWidth="3"/>
{ions.map(i=>(<g key={i}><circle cx={118+i*18} cy={86+(i%2)*18} r="10" fill="#f59e0b" stroke="#fff"/><text x={118+i*18} y={89+(i%2)*18} textAnchor="middle" fontSize="7" fontWeight="900" fill="#fff" style={L}>Ag⁺</text><circle cx={128+i*18} cy={112-(i%2)*14} r="10" fill="#22c55e" stroke="#fff"/><text x={128+i*18} y={115-(i%2)*14} textAnchor="middle" fontSize="7" fontWeight="900" fill="#fff" style={L}>Cl⁻</text></g>))}
{crystals.map(i=>(<rect key={'c'+i} x={108+(i%9)*12} y={136-Math.floor(i/9)*10} width="10" height="10" rx="2" fill="#fff" stroke="#94a3b8" transform={`rotate(45 ${113+(i%9)*12} ${141-Math.floor(i/9)*10})`}/>))}
<text x="160" y="56" textAnchor="middle" fontSize="10" fontWeight="800" fill="#0369a1">{n===1?'محلول مشبع':'محلول فوق مشبع مؤقتًا'}</text>
<g><rect x="232" y="46" width="84" height="78" rx="9" fill="#fff" stroke="#db2777" strokeWidth="2"/><text x="274" y="66" textAnchor="middle" fontSize="11" fontWeight="900" style={L}>AgCl(s) ⇌</text><text x="274" y="84" textAnchor="middle" fontSize="10" fontWeight="900" style={L}>Ag⁺ + Cl⁻</text><text x="274" y="102" textAnchor="middle" fontSize="10" fontWeight="900" fill="#9d174d" style={L}>{`Q = ${n*n}×10⁻¹⁰`}</text><text x="274" y="118" textAnchor="middle" fontSize="10" fontWeight="900" fill="#9d174d" style={L}>Ksp = 1×10⁻¹⁰</text></g>
<text x="52" y="128" textAnchor="middle" fontSize="10" fontWeight="800">راسب AgCl</text><path d="M78 128 L104 136" stroke="#64748b" strokeWidth="2"/>
<text x="160" y="166" textAnchor="middle" fontSize="12" fontWeight="900"><tspan>حاصل ضرب التركيزين </tspan><tspan style={L}>{`Q = (${n}×10⁻⁵)² = ${n*n}×10⁻¹⁰`}</tspan></text>
</svg>); }case 'chem_acid_base_theories': { const poh=Math.max(1,Math.min(13,s)); const ph=14-poh; const px=42+ph/14*236; const hp=92+Math.min(1,Math.max(0,(poh-1)/6))*112; return (<svg viewBox="0 0 320 175" className={`${box} bg-pink-50`}>
<text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">برونستد–لوري: انتقال بروتون من حمض إلى قاعدة</text>
<circle cx="66" cy="66" r="20" fill="#22c55e" stroke="#166534" strokeWidth="2"/><text x="66" y="70" textAnchor="middle" fontSize="12" fontWeight="900" fill="#fff" style={L}>Cl</text>
<text x="66" y="100" textAnchor="middle" fontSize="10" fontWeight="800">قاعدة مرافقة</text>
<circle cx="254" cy="66" r="22" fill="#2563eb" stroke="#1e3a8a" strokeWidth="2"/><text x="254" y="70" textAnchor="middle" fontSize="11" fontWeight="900" fill="#fff" style={L}>NH₃</text>
<text x="254" y="100" textAnchor="middle" fontSize="10" fontWeight="800">قاعدة تستقبل</text>
<path d="M92 58 Q160 28 228 58" fill="none" stroke="#db2777" strokeWidth="3" strokeDasharray="6 4"/><path d="M218 50 L230 59 L216 64" fill="none" stroke="#db2777" strokeWidth="3"/>
<circle cx={hp} cy={58-Math.sin((hp-92)/112*Math.PI)*18} r="12" fill="#dc2626" stroke="#fff" strokeWidth="2"/><text x={hp} y={62-Math.sin((hp-92)/112*Math.PI)*18} textAnchor="middle" fontSize="10" fontWeight="900" fill="#fff" style={L}>H⁺</text>
<text x="160" y="112" textAnchor="middle" fontSize="11" fontWeight="900" style={L}>HCl + NH₃ → Cl⁻ + NH₄⁺</text>
{[0,1,2,3,4,5,6,7,8,9,10,11,12,13].map(i=>(<rect key={i} x={42+i*16.86} y="126" width="16.86" height="13" fill={i<7?"#f87171":i===7?"#a3e635":"#60a5fa"} stroke="#fff"/>))}
<path d={`M${px} 118 L${px-7} 106 L${px+7} 106 Z`} fill="#111827"/><text x="42" y="152" fontSize="9" fontWeight="800">حمضي 0</text><text x="160" y="152" textAnchor="middle" fontSize="9" fontWeight="800">متعادل 7</text><text x="278" y="152" textAnchor="middle" fontSize="9" fontWeight="800">قاعدي 14</text>
<text x="160" y="168" textAnchor="middle" fontSize="12" fontWeight="900">{`الرقم الهيدروجيني ${fmt(14-s)} درجة`}</text>
</svg>); }
      case 'chem_isomers_aromatics': { const n=Math.max(1,Math.min(5,Math.round(s))); const verts=Array.from({length:6},(_,i)=>{const a=(-90+i*60)*Math.PI/180; return {x:138+46*Math.cos(a),y:88+46*Math.sin(a),ox:138+60*Math.cos(a),oy:88+60*Math.sin(a)};}); return (<svg viewBox="0 0 320 175" className={`${box} bg-pink-50`}>
<text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">حلقة بنزين: مستبدلات تحل محل الهيدروجين</text>
<polygon points={verts.map(v=>`${v.x},${v.y}`).join(" ")} fill="#fff7ed" stroke="#334155" strokeWidth="4"/>
<circle cx="138" cy="88" r="26" fill="none" stroke="#db2777" strokeWidth="3"/>
{verts.map((v,i)=>(<g key={i}><line x1={v.x} y1={v.y} x2={v.ox} y2={v.oy} stroke={i<n?"#dc2626":"#94a3b8"} strokeWidth="3"/><circle cx={v.x} cy={v.y} r="11" fill="#1e293b" stroke="#fff" strokeWidth="2"/><text x={v.x} y={v.y+4} textAnchor="middle" fontSize="9" fontWeight="900" fill="#fff" style={L}>C</text><circle cx={v.ox} cy={v.oy} r={i<n?12:9} fill={i<n?"#dc2626":"#fff"} stroke={i<n?"#991b1b":"#64748b"} strokeWidth="2"/><text x={v.ox} y={v.oy+3} textAnchor="middle" fontSize="9" fontWeight="900" fill={i<n?"#fff":"#334155"} style={L}>{i<n?"X":"H"}</text></g>))}
<g><rect x="238" y="42" width="70" height="78" rx="9" fill="#fff" stroke="#db2777" strokeWidth="2"/><text x="273" y="62" textAnchor="middle" fontSize="10" fontWeight="900" fill="#9d174d">مواضع الاستبدال</text><text x="273" y="82" textAnchor="middle" fontSize="10" fontWeight="800">أورثو · ميتا</text><text x="273" y="100" textAnchor="middle" fontSize="10" fontWeight="800">بارا</text><text x="273" y="114" textAnchor="middle" fontSize="9" fontWeight="700" fill="#64748b">متشكلات موضعية</text></g>
<text x="273" y="142" textAnchor="middle" fontSize="12" fontWeight="900" style={L}>{`C6H${6-n}X${n}`}</text>
<text x="160" y="168" textAnchor="middle" fontSize="12" fontWeight="900">{`هيدروجينات الحلقة الباقية ${fmt(6-s)} ذرة هيدروجين`}</text>
</svg>); }
      case 'bio_mitosis': { const y=2**s; const cols=y<=4?4:8; const r=y>16?8:11; return (<svg viewBox="0 0 320 175" className={`${box} bg-green-50`}>
<text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">الانقسام المتساوي: خلية تصبح خليتين متماثلتين</text>
<g><circle cx="52" cy="52" r="19" fill="#dcfce7" stroke="#16a34a" strokeWidth="2.5"/><circle cx="52" cy="52" r="9" fill="#bbf7d0" stroke="#15803d"/><path d="M46 46 L58 58 M58 46 L46 58" stroke="#7c3aed" strokeWidth="2.5"/></g>
<path d="M78 52 H94" stroke="#475569" strokeWidth="3"/><polygon points="94,46 104,52 94,58" fill="#475569"/>
<g><ellipse cx="132" cy="52" rx="24" ry="19" fill="#dcfce7" stroke="#16a34a" strokeWidth="2.5"/><path d="M132 38 V66" stroke="#86efac" strokeDasharray="4 3"/>{[-8,0,8].map((d,k)=>(<path key={k} d={`M${126+d} ${44+k*7} L${138+d} ${52+k*7} M${138+d} ${44+k*7} L${126+d} ${52+k*7}`} stroke="#7c3aed" strokeWidth="2.2"/>))}</g>
<path d="M162 52 H178" stroke="#475569" strokeWidth="3"/><polygon points="178,46 188,52 178,58" fill="#475569"/>
<g><ellipse cx="218" cy="52" rx="27" ry="19" fill="#dcfce7" stroke="#16a34a" strokeWidth="2.5"/><path d="M218 36 Q210 52 218 68" fill="none" stroke="#16a34a" strokeWidth="2"/><circle cx="204" cy="52" r="7" fill="#bbf7d0"/><circle cx="232" cy="52" r="7" fill="#bbf7d0"/></g>
<path d="M250 52 H264" stroke="#475569" strokeWidth="3"/><polygon points="264,46 274,52 264,58" fill="#475569"/>
<g><circle cx="292" cy="44" r="13" fill="#dcfce7" stroke="#16a34a" strokeWidth="2.5"/><circle cx="292" cy="44" r="5" fill="#15803d"/><circle cx="292" cy="66" r="13" fill="#dcfce7" stroke="#16a34a" strokeWidth="2.5"/><circle cx="292" cy="66" r="5" fill="#15803d"/></g>
<text x="160" y="88" textAnchor="middle" fontSize="10" fontWeight="800" fill="#166534">{`بعد ${ar(s)} انقسام: تتضاعف الخلايا`}</text>
{Array.from({length:y},(_,k)=>(<g key={k}><circle cx={160-(cols-1)*17+k%cols*34} cy={100+Math.floor(k/cols)*17} r={r} fill="#bbf7d0" stroke="#16a34a" strokeWidth="2"/><circle cx={160-(cols-1)*17+k%cols*34} cy={100+Math.floor(k/cols)*17} r={r*0.42} fill="#15803d"/></g>))}
<text x="160" y="166" textAnchor="middle" fontSize="12" fontWeight="900" fill="#14532d">{`عدد الخلايا ${fmt(y)} خلية`}</text></svg>); }
      case 'bio_meiosis': { const y=4*s; const px=(k:number)=>160-(s-1)*31+k*62; return (<svg viewBox="0 0 320 175" className={`${box} bg-green-50`}>
<text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">الانقسام المنصف: كل خلية أصلية تعطي أربعة جاميتات</text>
{Array.from({length:s},(_,k)=>(<g key={k}><circle cx={px(k)} cy="54" r="21" fill="#dcfce7" stroke="#16a34a" strokeWidth="2.5"/><path d={`M${px(k)-8} 44 L${px(k)+2} 62 M${px(k)+2} 44 L${px(k)-8} 62 M${px(k)+4} 44 L${px(k)+12} 62 M${px(k)+12} 44 L${px(k)+4} 62`} stroke="#7c3aed" strokeWidth="2.4"/><text x={px(k)} y="90" textAnchor="middle" fontSize="10" fontWeight="900" fill="#166534" style={L}>2n</text><path d={`M${px(k)} 94 V106`} stroke="#475569" strokeWidth="2.5"/><polygon points={`${px(k)-5},106 ${px(k)+5},106 ${px(k)},114`} fill="#475569"/></g>))}
{Array.from({length:y},(_,k)=>{ const g=Math.floor(k/4); const j=k%4; const cx=px(g)+(j%2===0?-13:13); const cy=j<2?128:150; return (<g key={k}><circle cx={cx} cy={cy} r="10" fill={["#bbf7d0","#fbcfe8","#bae6fd","#fde68a","#ddd6fe"][g%5]} stroke="#15803d" strokeWidth="2"/><path d={`M${cx-4} ${cy-5} L${cx+4} ${cy+5} M${cx+4} ${cy-5} L${cx-4} ${cy+5}`} stroke="#7c3aed" strokeWidth="1.8"/></g>); })}
<text x="160" y="172" textAnchor="middle" fontSize="12" fontWeight="900" fill="#14532d">{`عدد الجاميتات ${fmt(y)} جاميت`}</text></svg>); }
      case 'bio_complex_inheritance': { const y=s/4; const cells=[["AB","#dc2626"],["A","#f97316"],["B","#2563eb"],["O","#64748b"]]; return (<svg viewBox="0 0 320 175" className={`${box} bg-rose-50`}>
<text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">فصائل الدم: أب A هجين وأم B هجينة</text>
<text x="92" y="38" textAnchor="middle" fontSize="11" fontWeight="900" style={L}>Iᴮ</text><text x="140" y="38" textAnchor="middle" fontSize="11" fontWeight="900" style={L}>i</text>
<text x="52" y="72" textAnchor="middle" fontSize="11" fontWeight="900" style={L}>Iᴬ</text><text x="52" y="120" textAnchor="middle" fontSize="11" fontWeight="900" style={L}>i</text>
{cells.map((c,k)=>(<g key={c[0]}><rect x={68+(k%2)*48} y={46+Math.floor(k/2)*48} width="48" height="48" fill={k===0?"#fee2e2":"#fff"} stroke={k===0?"#dc2626":"#94a3b8"} strokeWidth={k===0?3.5:1.8}/><path d={`M${92+(k%2)*48} ${58+Math.floor(k/2)*48} q-10 12 0 22 q10-10 0-22`} fill={c[1]}/><text x={92+(k%2)*48} y={90+Math.floor(k/2)*48} textAnchor="middle" fontSize="12" fontWeight="900" fill={c[1]} style={L}>{c[0]}</text></g>))}
<text x="116" y="158" textAnchor="middle" fontSize="10" fontWeight="800" fill="#881337">مربع بانيت: ربع AB</text>
<text x="248" y="42" textAnchor="middle" fontSize="10.5" fontWeight="900" fill="#334155">{`الأبناء: ${ar(s)}`}</text>
{Array.from({length:s},(_,k)=>{ const t=Math.floor(k/Math.max(1,y)); const c=cells[Math.min(3,t)]; return (<g key={k}><circle cx={206+(k%4)*28} cy={62+Math.floor(k/4)*28} r="11" fill={c[1]} opacity={t===0?1:0.45} stroke={t===0?"#7f1d1d":"none"} strokeWidth="2.5"/><text x={206+(k%4)*28} y={66+Math.floor(k/4)*28} textAnchor="middle" fontSize="8.5" fontWeight="900" fill="#fff" style={L}>{c[0]}</text></g>); })}
<text x="160" y="172" textAnchor="middle" fontSize="12" fontWeight="900" fill="#881337">{`الأبناء المتوقعون بفصيلة AB ${fmt(y)} ابن`}</text></svg>); }
      case 'bio_protein_synthesis': { const y=s-1; const codons=[...["AUG","UUU","GGA","CUA","AAA"].slice(0,s-1),"UAA"]; const rx=58+(s-1)*40; return (<svg viewBox="0 0 320 175" className={`${box} bg-violet-50`}>
<text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">الريبوسوم يقرأ الكودونات ويبني سلسلة الأحماض</text>
<path d={`M${rx} 62 Q${rx-30} 34 ${Math.max(34,rx-y*34)} 40`} fill="none" stroke="#7c3aed" strokeWidth="3"/>
{Array.from({length:y},(_,k)=>(<g key={k}><circle cx={rx-18-k*32} cy={52-k*4} r="11" fill={["#f472b6","#38bdf8","#4ade80","#fbbf24","#a78bfa"][k%5]} stroke="#581c87" strokeWidth="2"/><text x={rx-18-k*32} y={56-k*4} textAnchor="middle" fontSize="8" fontWeight="900" fill="#fff" style={L}>{["Met","Phe","Gly","Leu","Lys"][k%5]}</text></g>))}
<text x="70" y="34" fontSize="10" fontWeight="900" fill="#6d28d9">سلسلة أحماض أمينية</text>
<path d="M28 122 Q90 112 160 122 T292 122" fill="none" stroke="#f59e0b" strokeWidth="5" strokeLinecap="round"/>
{Array.from({length:s},(_,k)=>(<g key={k}><rect x={40+k*40} y="126" width="36" height="22" rx="7" fill={k===s-1?"#fee2e2":"#fef3c7"} stroke={k===s-1?"#dc2626":"#d97706"} strokeWidth="2"/><text x={58+k*40} y="141" textAnchor="middle" fontSize="10" fontWeight="900" fill={k===s-1?"#b91c1c":"#92400e"} style={L}>{codons[k]}</text></g>))}
<g><ellipse cx={rx} cy="96" rx="30" ry="17" fill="#c4b5fd" stroke="#6d28d9" strokeWidth="2.5"/><ellipse cx={rx} cy="116" rx="24" ry="12" fill="#ddd6fe" stroke="#6d28d9" strokeWidth="2.5"/><circle cx={rx-8} cy="94" r="4" fill="#7c3aed"/><circle cx={rx+9} cy="98" r="3" fill="#7c3aed"/></g>
<text x={rx} y="82" textAnchor="middle" fontSize="10" fontWeight="900" fill="#581c87">ريبوسوم</text>
<text x="292" y="112" textAnchor="middle" fontSize="9.5" fontWeight="900" fill="#b91c1c">توقف</text>
<text x="36" y="112" fontSize="10" fontWeight="900" fill="#92400e" style={L}>mRNA</text>
<text x="160" y="168" textAnchor="middle" fontSize="12" fontWeight="900" fill="#581c87">{`الأحماض الأمينية في السلسلة ${fmt(y)} حمض أميني`}</text></svg>); }
      case 'bio_human_reproduction': { const y=14-s; const day=Math.min(28,Math.max(1,s)); const ang=(d:number)=>(-90+(d-1)*360/28)*Math.PI/180; const mx=128+52*Math.cos(ang(day)); const my=92+52*Math.sin(ang(day)); const ox=128+52*Math.cos(ang(14)); const oy=92+52*Math.sin(ang(14)); return (<svg viewBox="0 0 320 175" className={`${box} bg-pink-50`}>
<text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">عجلة الدورة: الإباضة المتوقعة في اليوم الرابع عشر</text>
<circle cx="128" cy="92" r="52" fill="#fff" stroke="#f9a8d4" strokeWidth="3"/>
{Array.from({length:28},(_,k)=>(<circle key={k} cx={128+52*Math.cos(ang(k+1))} cy={92+52*Math.sin(ang(k+1))} r={k+1===14?6:3.2} fill={k+1===14?"#dc2626":k<5?"#f472b6":"#fbcfe8"} stroke="#be185d" strokeWidth="0.8"/>))}
<circle cx={mx} cy={my} r="10" fill="none" stroke="#7c3aed" strokeWidth="3.5"/>
<path d={`M128 92 L${mx} ${my}`} stroke="#7c3aed" strokeWidth="2.5"/>
<text x="128" y="88" textAnchor="middle" fontSize="11" fontWeight="900" fill="#831843">{`اليوم ${ar(day)}`}</text>
<text x="128" y="106" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#be185d">من الدورة</text>
<text x={ox+16} y={oy+4} fontSize="10" fontWeight="900" fill="#b91c1c">إباضة ١٤</text>
<g><ellipse cx="248" cy="78" rx="34" ry="26" fill="#fbcfe8" stroke="#be185d" strokeWidth="2.5"/><circle cx="248" cy="78" r={6+Math.min(14,day)} fill="#fff" stroke="#db2777" strokeWidth="2.5"/><circle cx="248" cy="78" r="4" fill="#f472b6"/><path d="M222 62 Q206 44 192 50 M274 62 Q290 44 304 50" fill="none" stroke="#db2777" strokeWidth="4" strokeLinecap="round"/></g>
<text x="248" y="122" textAnchor="middle" fontSize="10" fontWeight="900" fill="#831843">حويصلة تنمو في المبيض</text>
<text x="248" y="140" textAnchor="middle" fontSize="10" fontWeight="800" fill="#be185d">{y>0?`تقترب البويضة من الانطلاق`:`حان موعد الإباضة المتوقعة`}</text>
<text x="160" y="166" textAnchor="middle" fontSize="12" fontWeight="900" fill="#831843">{`الأيام الباقية للإباضة المتوقعة ${fmt(y)} يوم`}</text></svg>); }
      case 'bio_flower_reproduction': { const y=s; return (<svg viewBox="0 0 320 175" className={`${box} bg-pink-50`}>
<text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">التلقيح ثم الإخصاب: كل بويضة مخصبة تصبح بذرة</text>
<path d="M104 96 Q100 132 104 158" fill="none" stroke="#16a34a" strokeWidth="6" strokeLinecap="round"/>
<path d="M102 132 Q76 120 64 136 Q84 148 102 140 Z" fill="#4ade80" stroke="#166534" strokeWidth="2"/>
{[0,1,2,3,4,5].map(k=>(<ellipse key={k} cx={104+34*Math.cos(k*1.047-1.57)} cy={70+34*Math.sin(k*1.047-1.57)} rx="17" ry="25" fill="#f9a8d4" stroke="#be185d" strokeWidth="2" transform={`rotate(${k*60} ${104+34*Math.cos(k*1.047-1.57)} ${70+34*Math.sin(k*1.047-1.57)})`}/>))}
<circle cx="104" cy="70" r="15" fill="#facc15" stroke="#a16207" strokeWidth="2"/>
{[0,1,2,3,4,5].map(k=>(<g key={k}><line x1="104" y1="70" x2={104+24*Math.cos(k*1.047+0.5)} y2={70+24*Math.sin(k*1.047+0.5)} stroke="#a16207" strokeWidth="2"/><circle cx={104+26*Math.cos(k*1.047+0.5)} cy={70+26*Math.sin(k*1.047+0.5)} r="4" fill="#f59e0b"/></g>))}
<path d="M104 70 Q118 48 132 44" fill="none" stroke="#16a34a" strokeWidth="4" strokeLinecap="round"/><circle cx="134" cy="43" r="6" fill="#4ade80" stroke="#166534" strokeWidth="2"/>
<text x="104" y="26" textAnchor="middle" fontSize="9.5" fontWeight="900" fill="#831843">ميسم وقلم ومبيض</text>
<g><ellipse cx="196" cy="52" rx="19" ry="14" fill="#facc15" stroke="#854d0e" strokeWidth="2"/><path d="M186 40 V64 M196 38 V66 M206 40 V64" stroke="#111" strokeWidth="5"/><ellipse cx="188" cy="34" rx="13" ry="6" fill="#bae6fd" opacity="0.9" transform="rotate(-25 188 34)"/><ellipse cx="206" cy="34" rx="13" ry="6" fill="#bae6fd" opacity="0.9" transform="rotate(25 206 34)"/><circle cx="214" cy="50" r="7" fill="#111"/>{Array.from({length:Math.min(6,s)},(_,k)=>(<circle key={k} cx={172+k*7} cy={72+(k%2)*7} r="2.6" fill="#f59e0b"/>))}</g>
<text x="196" y="92" textAnchor="middle" fontSize="9.5" fontWeight="900" fill="#854d0e">نحلة تحمل حبوب اللقاح</text>
<g><path d="M238 158 Q228 108 268 100 Q306 108 298 158 Q268 168 238 158 Z" fill="#fda4af" stroke="#be123c" strokeWidth="2.5"/><path d="M268 100 Q272 86 286 82" fill="none" stroke="#16a34a" strokeWidth="4" strokeLinecap="round"/>{Array.from({length:y},(_,k)=>(<ellipse key={k} cx={248+(k%3)*20} cy={122+Math.floor(k/3)*22} rx="7" ry="10" fill="#fef3c7" stroke="#92400e" strokeWidth="2"/>))}</g>
<text x="268" y="172" textAnchor="middle" fontSize="9.5" fontWeight="900" fill="#881337">ثمرة وبذورها</text>
<text x="104" y="172" textAnchor="middle" fontSize="12" fontWeight="900" fill="#831843">{`عدد البذور المتكونة ${fmt(y)} بذرة`}</text></svg>); }
      case 'bio_senses': { const y=100/(s*s); const sx=150-s*19; const amp=Math.max(0.18,1/s); return (<svg viewBox="0 0 320 175" className={`${box} bg-sky-50`}>
<text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">الأذن تلتقط الصوت ويضعف كلما ابتعد المصدر</text>
<g><polygon points={`${sx},72 ${sx+26},54 ${sx+26},118 ${sx},100`} fill="#334155"/><rect x={sx-16} y="76" width="16" height="20" rx="3" fill="#475569"/><circle cx={sx+13} cy="86" r="7" fill="#facc15"/></g>
<text x={sx+4} y="136" textAnchor="middle" fontSize="10" fontWeight="900" fill="#334155">مصدر الصوت</text>
{[0,1,2,3].map(k=>(<path key={k} d={`M${sx+38+k*24} ${86-24-k*9} Q${sx+52+k*24} 86 ${sx+38+k*24} ${86+24+k*9}`} fill="none" stroke="#0284c7" strokeWidth={4-k*0.7} opacity={amp*(1-k*0.18)} strokeLinecap="round"/>))}
<g><path d="M252 34 Q292 36 296 76 Q298 104 284 122 L286 142 L252 142 L250 118 Q232 108 234 78 Q236 42 252 34 Z" fill="#fda4af" stroke="#be123c" strokeWidth="2.5"/><path d="M258 62 Q276 58 278 78 Q276 98 260 100 Q248 92 252 76 Q254 66 258 62 Z" fill="#fbcfe8" stroke="#be185d" strokeWidth="2.5"/><path d="M262 72 Q270 78 264 90" fill="none" stroke="#be185d" strokeWidth="2.5"/></g>
<text x="266" y="160" textAnchor="middle" fontSize="10" fontWeight="900" fill="#881337">أذن</text>
<line x1={sx+26} y1="126" x2="252" y2="126" stroke="#475569" strokeWidth="2" strokeDasharray="5 4"/>
<text x={(sx+278)/2} y="120" textAnchor="middle" fontSize="10.5" fontWeight="900" fill="#334155">{`المسافة ${ar(s)} م`}</text>
<text x="160" y="168" textAnchor="middle" fontSize="12" fontWeight="900" fill="#075985">{`شدة الصوت النسبية ${fmt(y)} وحدة نسبية`}</text></svg>); }
      case 'quant_integers': { const y=s*(s+1)/2; const xOf=(v:number)=>28+v*12.4; let acc=0; const jumps=Array.from({length:s},(_,k)=>{ const from=acc; acc+=k+1; return {k:k+1,from,to:acc}; }); return (<svg viewBox="0 0 320 175" className={`${box} bg-blue-50`}>
  <text x="160" y="20" textAnchor="middle" fontSize="12" fontWeight="900">الأعداد الصحيحة وخواص الأعداد</text>
  <line x1="22" y1="118" x2="302" y2="118" stroke="#334155" strokeWidth="3"/>
  <polygon points="302,118 290,112 290,124" fill="#334155"/>
  {[0,3,6,9,12,15,18,21].map((k)=>(<g key={k}><line x1={xOf(k)} y1="111" x2={xOf(k)} y2="125" stroke="#334155" strokeWidth="2"/><text x={xOf(k)} y="140" textAnchor="middle" fontSize="10" fontWeight="800">{ar(k)}</text></g>))}
  {jumps.map((j)=>(<g key={j.k}>
    <path d={`M${xOf(j.from)} 112 Q${(xOf(j.from)+xOf(j.to))/2} ${104-j.k*11} ${xOf(j.to)} 112`} fill="none" stroke={j.k===s?"#dc2626":"#2563eb"} strokeWidth={j.k===s?3.5:2.5}/>
    <polygon points={`${xOf(j.to)},112 ${xOf(j.to)-8},104 ${xOf(j.to)-2},116`} fill={j.k===s?"#dc2626":"#2563eb"}/>
    <text x={(xOf(j.from)+xOf(j.to))/2} y={94-j.k*11} textAnchor="middle" fontSize="10" fontWeight="900" fill={j.k===s?"#991b1b":"#1d4ed8"}>{`+${ar(j.k)}`}</text>
    <circle cx={xOf(j.to)} cy="118" r="4.5" fill={j.k===s?"#dc2626":"#2563eb"}/>
  </g>))}
  <circle cx={xOf(0)} cy="118" r="5" fill="#0f172a"/>
  <text x="160" y="158" textAnchor="middle" fontSize="11" fontWeight="800">{`١+٢+…+${ar(s)}`}</text>
  <text x="160" y="172" textAnchor="middle" fontSize="12" fontWeight="900">{`مجموع الأعداد = ${ar(y)} وحدة`}</text>
</svg>); }
      case 'quant_quadratic_equations': { const y=s+2; const mid=(s+2)/2; const ox=58; const oy=88; const u=30; const pts=Array.from({length:29},(_,i)=>{ const t=-2.3+i*(4.6/28); const xv=mid+t; const yv=t*t-Math.pow((s-2)/2,2); return `${ox+xv*u},${oy-yv*13}`; }).join(" "); return (<svg viewBox="0 0 320 175" className={`${box} bg-blue-50`}>
  <text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">المعادلات التربيعية والتحليل</text>
  <line x1="38" y1={oy} x2="298" y2={oy} stroke="#334155" strokeWidth="2.5"/>
  <line x1={ox} y1="28" x2={ox} y2="142" stroke="#94a3b8" strokeWidth="2"/>
  {[0,1,2,3,4,5,6,7].map((k)=>(<g key={k}><line x1={ox+k*u} y1={oy} x2={ox+k*u} y2={oy+5} stroke="#64748b"/><text x={ox+k*u} y={oy+18} textAnchor="middle" fontSize="9" fontWeight="700">{ar(k)}</text></g>))}
  <polyline points={pts} fill="none" stroke="#7c3aed" strokeWidth="3.5" strokeLinecap="round"/>
  <line x1={ox+2*u} y1={oy-8} x2={ox+s*u} y2={oy-8} stroke="#d97706" strokeWidth="3"/>
  <circle cx={ox+2*u} cy={oy} r="7" fill="#dc2626" stroke="#fff" strokeWidth="2"/>
  <circle cx={ox+s*u} cy={oy} r="7" fill="#059669" stroke="#fff" strokeWidth="2"/>
  <text x={ox+2*u} y={oy-16} textAnchor="middle" fontSize="11" fontWeight="900" fill="#991b1b">الجذر ٢</text>
  <text x={ox+s*u} y={oy-16} textAnchor="middle" fontSize="11" fontWeight="900" fill="#047857">{s===2?"جذر مكرر":`الجذر ${ar(s)}`}</text>
  <circle cx={ox+mid*u} cy={oy+Math.pow((s-2)/2,2)*13} r="5" fill="#7c3aed"/>
  <text x={ox+mid*u+20} y={oy+Math.pow((s-2)/2,2)*13+4} textAnchor="middle" fontSize="10" fontWeight="800" fill="#5b21b6">الرأس</text>
  <text x="248" y="42" textAnchor="middle" fontSize="11" fontWeight="900">(س−٢)(س−{ar(s)})=٠</text>
  <text x="160" y="158" textAnchor="middle" fontSize="12" fontWeight="900">{`مجموع الجذرين = ${ar(y)} وحدة`}</text>
  <text x="160" y="172" textAnchor="middle" fontSize="10" fontWeight="700" fill="#475569">{`٢ + ${ar(s)} = ${ar(y)}`}</text>
</svg>); }
      case 'quant_mixtures': { const y=100*s; const level=16+s*13; const ly=138-level; const hw=30+(level/104)*12; return (<svg viewBox="0 0 320 175" className={`${box} bg-blue-50`}>
  <text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">مسائل الخلط والمحاليل الكمية</text>
  <path d="M118 34 L202 34 L190 138 L130 138 Z" fill="#eff6ff" stroke="#334155" strokeWidth="3"/>
  <polygon points={`${160-hw},${ly} ${160+hw},${ly} 190,138 130,138`} fill="#38bdf8" opacity="0.75"/>
  {Array.from({length:s*5},(_,k)=>(<circle key={k} cx={140+((k*29)%42)} cy={130-((k*23)%Math.max(12,level-16))} r="3" fill="#0369a1"/>))}
  {[1,2,3,4,5,6].map((k)=>(<g key={k}><line x1="206" y1={138-k*13} x2="216" y2={138-k*13} stroke="#64748b" strokeWidth="2"/><text x="220" y={141-k*13} fontSize="9" fontWeight="800">{`${ar(k)} كجم`}</text></g>))}
  <g>
    <ellipse cx="62" cy="126" rx={16+s*4} ry={7+s*1.6} fill="#f8fafc" stroke="#94a3b8" strokeWidth="2"/>
    <path d={`M${62-(12+s*3)} 126 Q62 ${104-s*3} ${62+(12+s*3)} 126`} fill="#ffffff" stroke="#94a3b8" strokeWidth="2"/>
    <text x="62" y="146" textAnchor="middle" fontSize="10" fontWeight="900">المذاب</text>
    <path d="M80 104 Q104 78 132 60" fill="none" stroke="#d97706" strokeWidth="2.5" strokeDasharray="4 4"/>
    <polygon points="136,58 124,58 130,68" fill="#d97706"/>
  </g>
  <rect x="238" y="42" width="72" height="48" rx="9" fill="#fff" stroke="#38bdf8" strokeWidth="2"/>
  <text x="274" y="62" textAnchor="middle" fontSize="11" fontWeight="900">التركيز ١٠٪</text>
  <text x="274" y="80" textAnchor="middle" fontSize="10" fontWeight="800">{`الكتلة ${ar(s)} كجم`}</text>
  <text x="160" y="160" textAnchor="middle" fontSize="12" fontWeight="900">{`كتلة المذاب = ${ar(y)} غرام`}</text>
  <text x="160" y="173" textAnchor="middle" fontSize="10" fontWeight="700" fill="#475569">عُشر كتلة المحلول مذاب</text>
</svg>); }
      case 'quant_interest': { const y=100*s; return (<svg viewBox="0 0 320 175" className={`${box} bg-blue-50`}>
  <text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">الفائدة البسيطة والمركبة</text>
  <g>
    {Array.from({length:10},(_,k)=>(<g key={k}><ellipse cx="58" cy={128-k*8} rx="30" ry="7" fill="#f59e0b" stroke="#92400e"/><text x="58" y={131-k*8} textAnchor="middle" fontSize="7" fontWeight="900">١٠٠</text></g>))}
    <text x="58" y="150" textAnchor="middle" fontSize="11" fontWeight="900">الأصل ١٠٠٠ ريال</text>
  </g>
  <text x="104" y="92" textAnchor="middle" fontSize="16" fontWeight="900" fill="#64748b">+</text>
  {Array.from({length:s},(_,yr)=>(<g key={yr}>
    {Array.from({length:4},(_,k)=>(<ellipse key={k} cx={140+yr*34} cy={128-k*8} rx="15" ry="6" fill="#34d399" stroke="#047857"/>))}
    <text x={140+yr*34} y="112" textAnchor="middle" fontSize="9" fontWeight="900" fill="#047857">١٠٠</text>
    <text x={140+yr*34} y="150" textAnchor="middle" fontSize="10" fontWeight="800">{`سنة ${ar(yr+1)}`}</text>
  </g>))}
  <line x1="118" y1="136" x2="302" y2="136" stroke="#334155" strokeWidth="2.5"/>
  <rect x="196" y="34" width="104" height="34" rx="9" fill="#ecfdf5" stroke="#059669" strokeWidth="2"/>
  <text x="248" y="55" textAnchor="middle" fontSize="11" fontWeight="900" fill="#047857">{`١٠٪ × ${ar(s)} سنوات`}</text>
  <text x="160" y="168" textAnchor="middle" fontSize="12" fontWeight="900">{`الفائدة البسيطة = ${ar(y)} ريال`}</text>
</svg>); }
      case 'quant_venn': { const y=35-s; const d=98-s*8; const cx1=160-d/2; const cx2=160+d/2; return (<svg viewBox="0 0 320 175" className={`${box} bg-blue-50`}>
  <text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">المجموعات ومخطط فن</text>
  <rect x="28" y="28" width="264" height="112" rx="10" fill="#f8fafc" stroke="#94a3b8" strokeDasharray="5 4"/>
  <circle cx={cx1} cy="86" r="50" fill="#2563eb" opacity="0.38" stroke="#2563eb" strokeWidth="3"/>
  <circle cx={cx2} cy="86" r="50" fill="#f59e0b" opacity="0.42" stroke="#d97706" strokeWidth="3"/>
  <text x={cx1-24} y="48" textAnchor="middle" fontSize="11" fontWeight="900" fill="#1d4ed8">أ = ٢٠</text>
  <text x={cx2+24} y="48" textAnchor="middle" fontSize="11" fontWeight="900" fill="#92400e">ب = ١٥</text>
  <text x={cx1-26} y="92" textAnchor="middle" fontSize="15" fontWeight="900" fill="#1e3a8a">{ar(20-s)}</text>
  <text x={cx1-26} y="108" textAnchor="middle" fontSize="9" fontWeight="800">أ فقط</text>
  <text x="160" y="92" textAnchor="middle" fontSize="16" fontWeight="900" fill="#7c2d12">{ar(s)}</text>
  <text x="160" y="108" textAnchor="middle" fontSize="9" fontWeight="800">التقاطع</text>
  <text x={cx2+26} y="92" textAnchor="middle" fontSize="15" fontWeight="900" fill="#78350f">{ar(15-s)}</text>
  <text x={cx2+26} y="108" textAnchor="middle" fontSize="9" fontWeight="800">ب فقط</text>
  <text x="160" y="156" textAnchor="middle" fontSize="11" fontWeight="800">{`٢٠ + ١٥ − ${ar(s)}`}</text>
  <text x="160" y="172" textAnchor="middle" fontSize="12" fontWeight="900">{`عدد عناصر الاتحاد = ${ar(y)} عنصر`}</text>
</svg>); }
      case 'quant_trains': { const y=360/s; const front=118+s*17; const tx=front-96; return (<svg viewBox="0 0 320 175" className={`${box} bg-blue-50`}>
  <text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">مسائل القطارات والأنفاق</text>
  <path d="M176 138 L206 42 Q244 24 282 42 L308 138 Z" fill="#a8a29e"/>
  <path d="M206 58 L232 34 L252 54 L272 38 L292 70 L282 42 Q244 24 206 42 Z" fill="#78716c" opacity="0.7"/>
  <path d="M214 138 L214 88 Q214 58 246 58 Q278 58 278 88 L278 138 Z" fill="#1c1917"/>
  <line x1="12" y1="138" x2="310" y2="138" stroke="#334155" strokeWidth="4"/>
  {[0,1,2,3,4,5,6,7,8,9,10,11].map((k)=>(<line key={k} x1={20+k*26} y1="132" x2={14+k*26} y2="144" stroke="#92400e" strokeWidth="3"/>))}
  <g>
    <rect x={tx} y="82" width="82" height="42" rx="7" fill="#2563eb"/>
    <path d={`M${tx+82} 92 L${front} 104 L${front} 124 L${tx+82} 124 Z`} fill="#1d4ed8"/>
    {[0,1,2,3].map((k)=>(<rect key={k} x={tx+8+k*18} y="90" width="13" height="14" rx="2" fill="#bfdbfe"/>))}
    <rect x={tx+6} y="112" width="70" height="5" fill="#f59e0b"/>
    <circle cx={tx+16} cy="130" r="8" fill="#0f172a"/><circle cx={tx+42} cy="130" r="8" fill="#0f172a"/><circle cx={tx+70} cy="130" r="8" fill="#0f172a"/>
    <circle cx={front-3} cy="112" r="4" fill="#fde68a"/>
  </g>
  <path d="M214 138 L214 88 Q214 58 246 58 Q278 58 278 88 L278 138" fill="none" stroke="#44403c" strokeWidth="7"/>
  {[0,1,2].map((k)=>(<line key={k} x1={Math.max(14,tx-12-s*5)} y1={92+k*13} x2={tx-8} y2={92+k*13} stroke="#38bdf8" strokeWidth="3" strokeLinecap="round"/>))}
  <text x="72" y="52" textAnchor="middle" fontSize="11" fontWeight="900" fill="#1d4ed8">{`السرعة ${ar(10*s)} كم/ساعة`}</text>
  <text x="72" y="70" textAnchor="middle" fontSize="10" fontWeight="800">مسافة العبور ١٠٠٠ متر</text>
  <text x="246" y="48" textAnchor="middle" fontSize="11" fontWeight="900" fill="#fff" stroke="#44403c" strokeWidth="3" paintOrder="stroke">النفق</text>
  <text x="160" y="162" textAnchor="middle" fontSize="12" fontWeight="900">{`زمن العبور = ${ar(y)} ثانية`}</text>
</svg>); }
      case 'quant_algebraic_simplify': { const y=2*s+6; const tw=14+s*6; const gw=tw+34; return (<svg viewBox="0 0 320 175" className={`${box} bg-blue-50`}>
  <text x="160" y="18" textAnchor="middle" fontSize="12" fontWeight="900">تبسيط العبارات الجبرية الكمية</text>
  <text x="160" y="36" textAnchor="middle" fontSize="12" fontWeight="900">٣(س+٢) − س</text>
  {[0,1,2].map((g)=>{ const gx=22+g*(gw+8); return (<g key={g}>
    <rect x={gx-4} y="44" width={gw+4} height="42" rx="7" fill="none" stroke="#94a3b8" strokeDasharray="4 3"/>
    <rect x={gx} y="52" width={tw} height="26" rx="4" fill={g===0?"#fecaca":"#2563eb"}/>
    <text x={gx+tw/2} y="69" textAnchor="middle" fontSize="12" fontWeight="900" fill={g===0?"#991b1b":"#fff"}>س</text>
    {[0,1].map((k)=>(<g key={k}><rect x={gx+tw+4+k*15} y="57" width="13" height="16" rx="3" fill="#f59e0b"/><text x={gx+tw+10.5+k*15} y="69" textAnchor="middle" fontSize="10" fontWeight="900">١</text></g>))}
    {g===0?<g><line x1={gx} y1="52" x2={gx+tw} y2="78" stroke="#dc2626" strokeWidth="3"/><line x1={gx+tw} y1="52" x2={gx} y2="78" stroke="#dc2626" strokeWidth="3"/></g>:null}
  </g>); })}
  <text x="52" y="100" textAnchor="middle" fontSize="10" fontWeight="900" fill="#991b1b">نلغي س واحدة</text>
  <path d="M160 96 L160 112" stroke="#059669" strokeWidth="3"/><polygon points="160,118 153,106 167,106" fill="#059669"/>
  <g>
    {[0,1].map((g)=>(<g key={g}><rect x={58+g*(tw+8)} y="122" width={tw} height="26" rx="4" fill="#2563eb"/><text x={58+g*(tw+8)+tw/2} y="139" textAnchor="middle" fontSize="12" fontWeight="900" fill="#fff">س</text></g>))}
    {Array.from({length:6},(_,k)=>(<g key={k}><rect x={66+2*tw+k*16} y="127" width="14" height="16" rx="3" fill="#f59e0b"/><text x={73+2*tw+k*16} y="139" textAnchor="middle" fontSize="10" fontWeight="900">١</text></g>))}
  </g>
  <text x="160" y="164" textAnchor="middle" fontSize="12" fontWeight="900">{`٢س+٦ — قيمة العبارة = ${ar(y)} وحدة`}</text>
</svg>); }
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
      {(() => { const stepNo = stage === 'predict' ? 1 : stage === 'scene' ? 2 : stage === 'check' ? 3 : stage === 'rule' ? 4 : stage === 'summary' ? 5 : 6; const stepName = ['التوقع','المشهد التفاعلي','التحقق','القاعدة والفخ','الملخص','سؤال الانتقال'][stepNo-1]; return (
        <div data-testid="surgical-step-progress" className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
          <div className="flex items-center justify-between text-xs font-extrabold text-slate-800">
            <span>{stage === 'complete' ? 'اكتملت الخطوات الست كلها' : `الخطوة ${stepNo} من 6: ${stepName}`}</span>
            <span className="text-slate-500">المختبر 6 خطوات، ويُحفظ إكماله بعد الخطوة الأخيرة</span>
          </div>
          <div className="flex gap-1" aria-hidden="true">{[1,2,3,4,5,6].map((k)=>(<span key={k} className={`h-2 flex-1 rounded-full ${k <= stepNo ? 'bg-emerald-600' : 'bg-slate-200'}`} />))}</div>
        </div> ); })()}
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
                  ? opt === lab.predictionCorrect ? 'border-emerald-600 bg-emerald-100 text-emerald-950' : 'border-rose-500 bg-rose-100 text-rose-950'
                  : predPick !== null && opt === lab.predictionCorrect ? 'border-emerald-600 bg-emerald-50 text-emerald-950 ring-2 ring-emerald-300'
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
      {showScene && (lab.section !== 'PHYS' || stage === 'scene') ? (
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
              disabled={stage !== 'scene'} dir="ltr" className="h-7 w-full cursor-pointer accent-emerald-600 disabled:opacity-50"
            />
          </label>
          {lab.id === 'math_reflection' ? (
            <label className="block space-y-1.5">
              <span className="flex items-center justify-between text-xs font-bold text-slate-800"><span>إحداثي y للنقطة</span><bdi dir="ltr" className="rounded bg-white px-2 py-0.5 font-mono text-emerald-800">{extraVal}</bdi></span>
              <input type="range" min={-4} max={4} step={1} value={extraVal} disabled={stage !== 'scene'} dir="ltr" onChange={(e)=>{const val=Number(e.target.value);setExtraVal(val);setVisited((prev)=>(prev.includes(`y:${val}`)?prev:[...prev,`y:${val}`]));}} className="h-7 w-full cursor-pointer accent-emerald-600" />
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
                  if (ok) { setStage('rule'); }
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
            <div className="font-extrabold text-rose-900">الفخ الشائع (ضمن الخطوة 4)</div>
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
            <>
              <p role="status" className="rounded-lg bg-amber-100 px-3 py-2 font-extrabold text-amber-950">{persistedCompleted ? 'إكمالك السابق محفوظ، ولإنهاء هذه المحاولة تبقّت الخطوة الأخيرة (6 من 6).' : 'لم يكتمل المختبر بعد ولم يُحفظ تقدمك — تبقّت خطوة أخيرة واحدة (6 من 6): سؤال الانتقال.'}</p>
              <button
                type="button"
                onClick={() => setStage('transfer')}
                className="min-h-[40px] w-full rounded-xl bg-emerald-600 text-xs font-extrabold text-white"
              >
                الخطوة الأخيرة (6 من 6): سؤال الانتقال — به يكتمل المختبر ويُحفظ
              </button>
            </>
          ) : null}
        </div>
      ) : null}

      {/* Stage 6: Transfer (hidden until check correct) */}
      {showTransfer ? (
        <div data-testid="surgical-stage-transfer" className="space-y-2 rounded-2xl border border-violet-200 bg-violet-50/60 p-3.5">
          <div className="text-xs font-extrabold text-violet-900">6. سؤال الانتقال — الخطوة الأخيرة، بإجابته يكتمل المختبر ويُحفظ</div>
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
