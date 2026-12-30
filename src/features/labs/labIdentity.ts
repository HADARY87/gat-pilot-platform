export const LAB_SKILL_KEYWORDS: Record<string, readonly string[]> = {
  phys_projectile:['مقذوف','قذيفة','حركة في بعدين'], phys_circuits:['دوائر','تيار','مقاومة'], phys_measurement:['قياس','وحدات'],
  math_derivative:['مشتقة','مشتقات','تفاضل'], math_reflection:['انعكاس','تحويلات هندسية'], math_limits:['نهايات','نهاية'],
  chem_isotopes:['نظائر','ذرة','عدد كتلي'], chem_ph:['أحماض','قواعد','حموضة','قلوية','رقم هيدروجيني','هيدروجيني'], chem_bonds:['روابط','رابطة'],
  bio_punnett:['وراثة','مندل','بانيت'], bio_photosynthesis:['بناء ضوئي','تمثيل ضوئي'], bio_scientific:['منهج علمي','تجربة','متغيرات'],
  // Real GAT skill titles carry the definite article (النسبة المئوية…), so
  // keywords must match inside it; generic 'نسب' is excluded because it
  // made the percent skill resolve to the ratio lab.
  quant_percent:['مئوية','مئوي','ربح','خسارة','زكاة','percent','percentages'],
  quant_ratio:['تناسب','طردي','عكسي','ratio'],
  quant_speed:['سرعة','مسافة','زمن','speed'],
  phys_motion_graph:['تمثيل بياني','منحنى الموضع','motion'], phys_acceleration:['تسارع','بعد واحد','acceleration'], phys_newton:['نيوتن','newton'],
  math_functions:['دوال','علاقات','functions'], math_trig:['مثلثية','جيب','trig'], math_sequences:['متتابعات','متسلسلات','sequences'],
  chem_mole:['مول','mole'], chem_gas:['غازات','غاز مثالي','بويل','gas'], chem_concentration:['محاليل','ذائبية','تركيز','concentration'],
  bio_osmosis:['نقل خلوي','أسموزية','osmosis'], bio_respiration:['تنفس خلوي','respiration'], bio_population:['جماعات حيوية','ديناميكية الجماعات','population'],
  quant_fractions:['كسور','fractions'], quant_divisibility:['قابلية القسمة','أعداد أولية','divisibility'], quant_mean:['متوسط','وسيط','منوال','mean'],
};
export const LAB_SKILL_SLUG_ALIASES: Record<string, readonly string[]> = {
  quant_percent:['gat_quant_percentages','gat_quant_percent','quant_percent'],
  quant_ratio:['gat_quant_ratio','gat_quant_ratios','quant_ratio'],
  quant_speed:['gat_quant_speed_time','gat_quant_speed','quant_speed'],
  quant_fractions:['gat_quant_fractions','quant_fractions'], quant_divisibility:['gat_quant_divisibility','quant_divisibility'], quant_mean:['gat_quant_mean','gat_quant_statistics','quant_mean'],
};
export function matchSkillForLab<T extends {title_ar?:string|null;slug?:string|null;axis_ar?:string|null}>(labId:string, skills:readonly T[]): T|null {
  const aliases=LAB_SKILL_SLUG_ALIASES[labId]??[];
  const bySlug=skills.find((s)=>aliases.includes((s.slug??'').toLowerCase()));
  if(bySlug) return bySlug;
  const keys=LAB_SKILL_KEYWORDS[labId]??[]; if(!keys.length) return null;
  let best:T|null=null; let bestScore=0;
  for(const s of skills){
    const title=(s.title_ar??'').toLowerCase(); const axis=(s.axis_ar??'').toLowerCase();
    const slugTokens=(s.slug??'').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
    let score=0;
    for(const k0 of keys){ const k=k0.toLowerCase();
      if(/^[a-z]+$/.test(k)){ if(slugTokens.includes(k)) score+=2; }
      else { if(title.includes(k)) score+=3; else if(axis.includes(k)) score+=1; }
    }
    // Never let a generic measurement skill win a chemistry lab via axis text.
    if(labId.startsWith('chem_') && /قياس|وحدات|أبعاد/.test(title)) score=0;
    if(score>bestScore){bestScore=score;best=s;}
  }
  return bestScore>=3?best:null;
}
export type PhClass='حمضي'|'متعادل'|'قاعدي';
export function classifyPh(ph:number,tempC:number):PhClass{
  const n=neutralPhAt(tempC); if(Math.abs(ph-n)<0.05) return 'متعادل'; return ph<n?'حمضي':'قاعدي';
}
export function neutralPhAt(tempC:number):number{return Number((7-(tempC-25)*0.0115).toFixed(2));}
export function phRuleAr(tempC:number):string{const n=neutralPhAt(tempC);return `عند ${tempC}°C التعادل ${n}: أقل منه حمضي، وأكبر منه قاعدي. سبعة للتعادل عند 25°C فقط.`;}
