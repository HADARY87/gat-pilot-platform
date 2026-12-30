export const LAB_ID_ALIASES: Record<string,string> = {
  chem_ph:'chem_ph_scale', chem_ph_scale:'chem_ph',
  chem_bonds:'chem_bonds_naming', chem_bonds_naming:'chem_bonds',
  math_derivative:'derivative-power', 'derivative-power':'math_derivative',
  math_limits:'limits-rational', 'limits-rational':'math_limits',
  math_reflection:'reflection-lab', 'reflection-lab':'math_reflection',
  quant_percent:'gat_quant_percentages', gat_quant_percentages:'quant_percent',
  quant_speed:'gat_quant_speed_time', gat_quant_speed_time:'quant_speed',
};
export function expandLabIds(ids: readonly string[]): string[] {
  const out=new Set<string>(); for(const id of ids){out.add(id); const a=LAB_ID_ALIASES[id]; if(a) out.add(a);} return [...out];
}
export const LAB_SKILL_KEYWORDS: Record<string, readonly string[]> = {
  phys_projectile:['مقذوف','قذيفة','حركة في بعدين'], phys_circuits:['دوائر','تيار','مقاومة'], phys_measurement:['قياس','وحدات'],
  math_derivative:['مشتقة','مشتقات','تفاضل'], math_reflection:['انعكاس','تحويلات هندسية'], math_limits:['نهايات','نهاية'],
  chem_isotopes:['نظائر','ذرة','عدد كتلي'], chem_ph:['أحماض','قواعد','ph'], chem_bonds:['روابط','رابطة'],
  bio_punnett:['وراثة','مندل','بانيت'], bio_photosynthesis:['بناء ضوئي','تمثيل ضوئي'], bio_scientific:['منهج علمي','تجربة','متغيرات'],
  quant_percent:['نسب مئوية','نسبة مئوية','percent'], quant_ratio:['نسب','تناسب','ratio'], quant_speed:['سرعة','مسافة','زمن'],
};
export function matchSkillForLab<T extends {title_ar?:string|null;slug?:string|null;axis_ar?:string|null}>(labId:string, skills:readonly T[]): T|null {
  const keys=LAB_SKILL_KEYWORDS[labId]??[]; if(!keys.length) return null;
  return skills.find(s=>{const hay=`${s.title_ar??''} ${s.slug??''} ${s.axis_ar??''}`.toLowerCase(); return keys.some(k=>hay.includes(k.toLowerCase()));})??null;
}
export function neutralPhAt(tempC:number):number{return Number((7-(tempC-25)*0.0115).toFixed(2));}
export function phRuleAr(tempC:number):string{const n=neutralPhAt(tempC);return `عند ${tempC}°C التعادل ${n}: أقل منه حمضي، وأكبر منه قاعدي. سبعة للتعادل عند 25°C فقط.`;}
