import type { LabCheckQuestion, LabControlValues, LabPredictionPrompt, LabSkillDefinition } from './types';
import { shuffleOptionsDeterministic } from './tahsiliPhysicsLabs';

function num(values: LabControlValues, key: string, fallback: number): number {
  const v = values[key];
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

function fmt(v: number): string {
  return Number.isInteger(v) ? String(v) : Number(v.toFixed(2)).toString();
}

function makeChemCheck(
  promptAr: string,
  correctVal: number,
  unit: string,
  distractors: readonly [number, number, number],
  feedbackAr: string
): LabCheckQuestion {
  const fmtOpt = (n: number) => `${fmt(n)}${unit ? ` ${unit}` : ''}`;
  const raw = [fmtOpt(correctVal), ...distractors.map(fmtOpt)];
  const unique: string[] = [];
  for (const item of raw) {
    if (!unique.includes(item)) unique.push(item);
  }
  let bump = 1;
  while (unique.length < 4) {
    const alt = fmtOpt(Number((correctVal + bump).toFixed(2)));
    if (!unique.includes(alt)) unique.push(alt);
    bump += 1;
  }
  const shuffled = shuffleOptionsDeterministic<string>(unique, 0, promptAr);
  return { promptAr, options: shuffled.options, correctIndex: shuffled.correctIndex, feedbackAr };
}

const RAW_TAHSILI_CHEMISTRY_LABS: readonly LabSkillDefinition[] = [
  // 1. Isotopes
  {
    id: 'chem_isotopes', track: 'tahsili', subject: 'chemistry',
    titleAr: 'النظائر والعدد الكتلي',
    summaryAr: 'غيّر عدد النيوترونات لمشاهدة كيف يتغير العدد الكتلي دون تغيير العنصر.',
    trapNoteAr: 'النظائر تتفق في عدد البروتونات وتختلف في عدد النيوترونات.',
    prediction: { promptAr: 'عند إضافة نيوترون إلى نواة الكربون-12، ماذا يتغير؟', choices: ['العدد الكتلي فقط', 'العدد الذري فقط', 'نوع العنصر'], correctIndex: 0, revealAr: 'إضافة نيوترون ترفع العدد الكتلي A = Z + N مع بقاء عدد البروتونات ثابتاً.', actionLabelAr: 'عدّل النيوترونات' },
    aliases: ['chem_isotopes', 'النظائر'],
    controls: [{ kind: 'slider', id: 'n', labelAr: 'عدد النيوترونات N', min: 6, max: 10, step: 1, defaultValue: 6 }],
    compute(values) {
      const n = num(values, 'n', 6);
      const a = 6 + n;
      return { formulaLtr: `A = Z + N = 6 + ${n}`, resultLabelAr: 'العدد الكتلي', resultValueLtr: `C-${a}`, insightAr: 'العدد الذري (Z = 6) يحدد هوية العنصر دائماً.', visual: { kind: 'physics-bar-meter', labelLtr: 'Mass Number A', value: a, max: 18, unit: '' }, checkQuestion: makeChemCheck(`نواة بها 6 بروتونات و${n} نيوترونات، ما عددها الكتلي؟`, a, '', [n, 6, a + 2], `A = 6 + ${n} = ${a}.`) };
    },
  },
  // 2. Atomic structure
  {
    id: 'chem_atomic_structure', track: 'tahsili', subject: 'chemistry',
    titleAr: 'التركيب الذري ومستويات الطاقة',
    summaryAr: 'حدّد رقم مستوى الطاقة الرئيسي n لحساب أقصى سعة من الإلكترونات.',
    trapNoteAr: 'أقصى عدد للإلكترونات في المستوى الرئيسي هو 2n².',
    prediction: { promptAr: 'كم أقصى عدد من الإلكترونات يستوعبه المستوى الرئيسي الثالث (n = 3)؟', choices: ['8 إلكترونات', '18 إلكتروناً', '32 إلكتروناً'], correctIndex: 1, revealAr: 'وفق قاعدة 2n²: 2 × 3² = 18 إلكتروناً.', actionLabelAr: 'اختر المستوى' },
    aliases: ['chem_atomic_structure', 'التركيب الذري', 'مستويات الطاقة'],
    controls: [{ kind: 'slider', id: 'lvl', labelAr: 'رقم المستوى n', min: 1, max: 4, step: 1, defaultValue: 3 }],
    compute(values) {
      const lvl = num(values, 'lvl', 3);
      const maxE = 2 * lvl * lvl;
      return { formulaLtr: `e⁻ = 2n² = 2 × ${lvl}²`, resultLabelAr: 'أقصى سعة إلكترونية', resultValueLtr: `${maxE} e⁻`, insightAr: 'توزيع الإلكترونات يحدد موقع العنصر في الجدول الدوري.', visual: { kind: 'physics-bar-meter', labelLtr: 'Max Electrons', value: maxE, max: 32, unit: 'e⁻' }, checkQuestion: makeChemCheck(`ما أقصى سعة للمستوى الرئيسي n = ${lvl}؟`, maxE, 'e⁻', [2 * lvl, lvl * lvl, maxE + 2], `2 × ${lvl}² = ${maxE}.`) };
    },
  },
  // 3. Periodic trends (existing reused)
  {
    id: 'chem_periodic_trends', track: 'tahsili', subject: 'chemistry',
    titleAr: 'التدرج في خواص الجدول الدوري',
    summaryAr: 'حرّك موقع العنصر في الدورة لمشاهدة تغيّر نصف القطر والكهروسالبية.',
    trapNoteAr: 'نصف القطر الذري يقل بالانتقال من اليسار لليمين في الدورة الواحدة.',
    prediction: { promptAr: 'بالانتقال من اليسار إلى اليمين في الدورة الواحدة، كيف يتغيّر نصف القطر الذري؟', choices: ['يزداد تدريجياً', 'يبقى ثابتاً', 'يقل تدريجياً'], correctIndex: 2, revealAr: 'زيادة الشحنة الفعّالة تجذب الإلكترونات بقوة أكبر فيصغر نصف القطر.', actionLabelAr: 'تحرك في الدورة' },
    aliases: ['chem_periodic_trends', 'الجدول الدوري', 'خواص العناصر'],
    controls: [{ kind: 'slider', id: 'group', labelAr: 'موقع العنصر في الدورة', min: 1, max: 7, step: 1, defaultValue: 3 }],
    compute(values) {
      const g = num(values, 'group', 3);
      const r = 180 - g * 15;
      return { formulaLtr: `r ≈ 180 - 15g`, resultLabelAr: 'نصف القطر التقريبي', resultValueLtr: `${r} pm`, insightAr: 'الهالوجينات ذات كهروسالبية عالية ونصف قطر صغير.', visual: { kind: 'physics-bar-meter', labelLtr: 'Atomic Radius', value: r, max: 200, unit: 'pm' }, checkQuestion: makeChemCheck(`عند الموقع ${g} (r = 180 - 15g)، ما نصف القطر؟`, r, 'pm', [180 + g * 15, r + 30, 150], `r = ${r} pm.`) };
    },
  },
  // 4. Chemical bonds
  {
    id: 'chem_bonds_naming', track: 'tahsili', subject: 'chemistry',
    titleAr: 'الروابط الكيميائية والكهروسالبية',
    summaryAr: 'غيّر فرق الكهروسالبية لتحديد نوع الرابطة (تساهمية غير قطبية، قطبية، أيونية).',
    trapNoteAr: 'إذا زاد فرق الكهروسالبية عن 1.7 تكون الرابطة غالباً أيونية.',
    prediction: { promptAr: 'إذا كان فرق الكهروسالبية بين ذرتين 2.1، فما نوع الرابطة؟', choices: ['أيونية', 'تساهمية غير قطبية', 'فلزية'], correctIndex: 0, revealAr: 'الفرق الأكبر من 1.7 يعني انتقال إلكترونات وتكوّن رابطة أيونية.', actionLabelAr: 'اختبر الفرق' },
    aliases: ['chem_bonds_naming', 'الروابط الكيميائية'],
    controls: [{ kind: 'slider', id: 'diff', labelAr: 'فرق الكهروسالبية ΔEN', min: 0, max: 3, step: 0.2, defaultValue: 1.2 }],
    compute(values) {
      const d = num(values, 'diff', 1.2);
      const typeAr = d < 0.4 ? 'تساهمية غير قطبية' : d <= 1.7 ? 'تساهمية قطبية' : 'أيونية';
      return { formulaLtr: `ΔEN = ${d}`, resultLabelAr: `نوع الرابطة: ${typeAr}`, resultValueLtr: `${d}`, insightAr: 'كلما زاد ΔEN زادت قطبية الرابطة.', visual: { kind: 'physics-bar-meter', labelLtr: 'ΔEN', value: d, max: 3, unit: '' }, checkQuestion: makeChemCheck(`إذا كان ΔEN = ${d} وضاعفناه، كم يصبح؟`, Number((d * 2).toFixed(2)), '', [d, Number((d + 1).toFixed(2)), Number((d / 2).toFixed(2))], `${d} × 2 = ${fmt(d * 2)}.`) };
    },
  },
  // 5. VSEPR
  {
    id: 'chem_vsepr_shapes', track: 'tahsili', subject: 'chemistry',
    titleAr: 'أشكال الجزيئات ونظرية VSEPR',
    summaryAr: 'غيّر عدد الأزواج غير الرابطة لملاحظة تنافرها وتقليص زاوية الرابطة.',
    trapNoteAr: 'الأزواج الحرة تتنافر بقوة أكبر من الأزواج الرابطة فتقلص الزاوية في الماء إلى 104.5°.',
    prediction: { promptAr: 'لماذا تكون زاوية الرابطة في الماء (104.5°) أصغر من الميثان (109.5°)؟', choices: ['بسبب كبر ذرة الهيدروجين', 'بسبب تنافر الأزواج غير الرابطة', 'لأن الماء خطي'], correctIndex: 1, revealAr: 'الزوجان الحران على الأكسجين يدفعان الرابطتين نحو بعضهما.', actionLabelAr: 'زد الأزواج الحرة' },
    aliases: ['chem_vsepr_shapes', 'VSEPR', 'أشكال الجزيئات'],
    controls: [{ kind: 'slider', id: 'lp', labelAr: 'الأزواج غير الرابطة', min: 0, max: 2, step: 1, defaultValue: 2 }],
    compute(values) {
      const lp = num(values, 'lp', 2);
      const angle = lp === 0 ? 109.5 : lp === 1 ? 107 : 104.5;
      return { formulaLtr: `Lone pairs = ${lp} → ${angle}°`, resultLabelAr: 'زاوية الرابطة', resultValueLtr: `${angle}°`, insightAr: 'كل زوج غير رابط يقلّص الزاوية بنحو 2.5°.', visual: { kind: 'physics-bar-meter', labelLtr: 'Bond Angle', value: angle, max: 120, unit: '°' }, checkQuestion: makeChemCheck(`عند وجود ${lp} زوج غير رابط، ما الزاوية المتوقعة؟`, angle, '°', [109.5, 180, 90], `الزاوية = ${angle}°.`) };
    },
  },
  // 6. Mole calculations (existing reused)
  {
    id: 'chem_moles_concentration', track: 'tahsili', subject: 'chemistry',
    titleAr: 'المولات والمولارية والتركيز',
    summaryAr: 'غيّر عدد المولات وحجم المحلول لحساب المولارية (M) مباشرة.',
    trapNoteAr: 'حجم المحلول في قانون المولارية يجب أن يكون باللتر (L).',
    prediction: { promptAr: 'إذا ضاعفنا حجم محلول بالماء مع ثبوت عدد المولات، فإن المولارية:', choices: ['تتضاعف مرتين', 'تبقى ثابتة', 'تنخفض إلى النصف'], correctIndex: 2, revealAr: 'المولارية M = n / V تتناسب عكسياً مع الحجم.', actionLabelAr: 'خفّف المحلول' },
    aliases: ['chem_moles_concentration', 'المولات والمولارية', 'المولارية'],
    controls: [{ kind: 'slider', id: 'n', labelAr: 'عدد المولات n', min: 1, max: 10, step: 1, defaultValue: 4, unit: ' mol' }, { kind: 'slider', id: 'v', labelAr: 'الحجم V', min: 1, max: 5, step: 1, defaultValue: 2, unit: ' L' }],
    compute(values) {
      const n = num(values, 'n', 4);
      const v = num(values, 'v', 2);
      const m = n / v;
      return { formulaLtr: `M = n / V = ${n} / ${v}`, resultLabelAr: 'المولارية', resultValueLtr: `${fmt(m)} M`, insightAr: 'التركيز يساوي نسبة المولات إلى حجم المحلول باللتر.', visual: { kind: 'physics-bar-meter', labelLtr: 'Molarity M', value: m, max: 10, unit: 'M' }, checkQuestion: makeChemCheck(`محلول به ${n} mol في ${v} L، ما مولاريته؟`, m, 'M', [n * v, n + v, m * 2], `M = ${fmt(m)} M.`) };
    },
  },
  // 7. Yield & limiting reactant (existing balanced reactions reused)
  {
    id: 'chem_balanced_reactions', track: 'tahsili', subject: 'chemistry',
    titleAr: 'وزن المعادلات والمادة المحددة',
    summaryAr: 'اضبط مولات المتفاعلات لحساب الناتج وتحديد المادة المحددة.',
    trapNoteAr: 'المادة المحددة للتفاعل هي التي تُستهلك أولاً وتوقف التفاعل.',
    prediction: { promptAr: 'في تفاعل 2H₂ + O₂ → 2H₂O، كم مول ماء ينتج من 4 مول H₂ مع فائض O₂؟', choices: ['4 مولات', '2 مول', '6 مولات'], correctIndex: 0, revealAr: 'نسبة H₂ إلى H₂O هي 1:1 فينتج 4 مولات ماء.', actionLabelAr: 'وازن التفاعل' },
    aliases: ['chem_balanced_reactions', 'وزن المعادلات', 'المادة المحددة'],
    controls: [{ kind: 'slider', id: 'molesH2', labelAr: 'مولات H₂', min: 2, max: 12, step: 2, defaultValue: 4, unit: ' mol' }],
    compute(values) {
      const h2 = num(values, 'molesH2', 4);
      const o2 = h2 / 2;
      return { formulaLtr: `2H₂ + O₂ → 2H₂O`, resultLabelAr: 'مولات O₂ اللازمة', resultValueLtr: `${o2} mol`, insightAr: 'نسبة H₂:O₂ هي 2:1 دائماً.', visual: { kind: 'physics-bar-meter', labelLtr: 'H₂O Moles', value: h2, max: 14, unit: 'mol' }, checkQuestion: makeChemCheck(`كم مول O₂ يلزم للتفاعل مع ${h2} mol من H₂؟`, o2, 'mol', [h2, h2 * 2, o2 + 1], `يلزم ${o2} mol.`) };
    },
  },
  // 8. States & heating gases
  {
    id: 'chem_states_heating', track: 'tahsili', subject: 'chemistry',
    titleAr: 'حالات المادة والتسخين والجسيمات',
    summaryAr: 'ارفع درجة الحرارة لمشاهدة تسارع الجسيمات وزيادة تباعدها.',
    trapNoteAr: 'أثناء تغيّر الحالة (الانصهار/الغليان) تبقى درجة الحرارة ثابتة رغم التسخين.',
    prediction: { promptAr: 'ماذا يحدث لسرعة جسيمات الغاز عند رفع درجة حرارته بالكلفن؟', choices: ['تقل سرعتها', 'تزداد سرعتها وطاقتها الحركية', 'تتوقف عن الحركة'], correctIndex: 1, revealAr: 'متوسط الطاقة الحركية للجسيمات يتناسب طردياً مع درجة الحرارة المطلقة.', actionLabelAr: 'سخّن الغاز' },
    aliases: ['chem_states_heating', 'حالات المادة'],
    controls: [{ kind: 'slider', id: 't', labelAr: 'درجة الحرارة (K)', min: 200, max: 600, step: 50, defaultValue: 300, unit: ' K' }],
    compute(values) {
      const t = num(values, 't', 300);
      return { formulaLtr: `KE ∝ T (${t} K)`, resultLabelAr: 'الطاقة الحركية النسبية', resultValueLtr: `${t} K`, insightAr: 'التحول من صلب لسائل يتطلب طاقة انصهار كامنة.', visual: { kind: 'physics-bar-meter', labelLtr: 'Temp K', value: t, max: 600, unit: 'K' }, checkQuestion: makeChemCheck(`درجة حرارة غاز ${t} K، ما قيمتها بزيادة 100 K؟`, t + 100, 'K', [t, t - 100, t * 2], `${t} + 100 = ${t + 100} K.`) };
    },
  },
  // 9. Gas laws (existing reused)
  {
    id: 'chem_gas_laws', track: 'tahsili', subject: 'chemistry',
    titleAr: 'قوانين الغازات (بويل وشارل)',
    summaryAr: 'اضغط الغاز وشاهد العلاقة العكسية بين الضغط والحجم.',
    trapNoteAr: 'يجب استخدام الكلفن (K) في جميع قوانين الغازات.',
    prediction: { promptAr: 'عند ثبوت الحرارة، إذا قل حجم غاز للنصف فإن ضغطه:', choices: ['ينخفض للنصف', 'يبقى ثابتاً', 'يتضاعف مرتين'], correctIndex: 2, revealAr: 'قانون بويل: P₁V₁ = P₂V₂ (علاقة عكسية).', actionLabelAr: 'اضغط الغاز' },
    aliases: ['chem_gas_laws', 'قوانين الغازات', 'قانون بويل'],
    controls: [{ kind: 'slider', id: 'v1', labelAr: 'الحجم V₁', min: 2, max: 10, step: 2, defaultValue: 6, unit: ' L' }, { kind: 'slider', id: 'p1', labelAr: 'الضغط P₁', min: 1, max: 5, step: 1, defaultValue: 2, unit: ' atm' }],
    compute(values) {
      const v1 = num(values, 'v1', 6);
      const p1 = num(values, 'p1', 2);
      const p2 = (p1 * v1) / 2;
      return { formulaLtr: `P₂ = (P₁ · V₁) / 2`, resultLabelAr: 'الضغط عند 2 L', resultValueLtr: `${fmt(p2)} atm`, insightAr: 'تقليص الحجم يزيد عدد التصادمات بالثانية.', visual: { kind: 'physics-bar-meter', labelLtr: 'Gas P₂', value: p2, max: 30, unit: 'atm' }, checkQuestion: makeChemCheck(`غاز ضغطه ${p1} atm وحجمه ${v1} L ضُغط إلى 2 L، ما P₂؟`, p2, 'atm', [p1, p1 + v1, p2 * 2], `P₂ = ${fmt(p2)} atm.`) };
    },
  },
  // 10. Solutions dilution
  {
    id: 'chem_solutions_dilution', track: 'tahsili', subject: 'chemistry',
    titleAr: 'المحاليل والتخفيف (M₁V₁ = M₂V₂)',
    summaryAr: 'زد حجم المذيب مع ثبوت المذاب لمراقبة انخفاض التركيز.',
    trapNoteAr: 'في التخفيف يبقى عدد مولات المذاب ثابتاً: M₁V₁ = M₂V₂.',
    prediction: { promptAr: 'عند إضافة ماء لمضاعفة حجم محلول تركيزه 2 M، ما تركيزه الجديد؟', choices: ['1 M', '2 M', '4 M'], correctIndex: 0, revealAr: 'مضاعفة الحجم تخفض التركيز إلى النصف (1 M).', actionLabelAr: 'خفّف المحلول' },
    aliases: ['chem_solutions_dilution', 'التخفيف'],
    controls: [{ kind: 'slider', id: 'm1', labelAr: 'التركيز M₁', min: 2, max: 8, step: 2, defaultValue: 4, unit: ' M' }],
    compute(values) {
      const m1 = num(values, 'm1', 4);
      const m2 = m1 / 2;
      return { formulaLtr: `M₂ = M₁ / 2 = ${m2} M`, resultLabelAr: 'التركيز بعد مضاعفة الحجم', resultValueLtr: `${m2} M`, insightAr: 'كمية المذاب لم تتغير، فقط توزع في حجم أكبر.', visual: { kind: 'physics-bar-meter', labelLtr: 'Diluted M₂', value: m2, max: 8, unit: 'M' }, checkQuestion: makeChemCheck(`محلول تركيزه ${m1} M ضُوعف حجمه بالماء، ما M₂؟`, m2, 'M', [m1, m1 * 2, m2 + 1], `M₂ = ${m2} M.`) };
    },
  },
  // 11. Colligative properties
  {
    id: 'chem_colligative_boiling', track: 'tahsili', subject: 'chemistry',
    titleAr: 'الخواص الجامعة للمحاليل (الغليان)',
    summaryAr: 'زد تركيز الملح لملاحظة ارتفاع درجة الغليان.',
    trapNoteAr: 'إضافة مذاب غير متطاير ترفع درجة الغليان وتخفض درجة التجمد.',
    prediction: { promptAr: 'ماذا يحدث لدرجة غليان الماء عند إذابة ملح الطعام فيه؟', choices: ['تنخفض', 'ترتفع عن 100°C', 'تبقى 100°C'], correctIndex: 1, revealAr: 'الخواص الجامعة تعتمد على عدد الجسيمات المذابة وترفع درجة الغليان.', actionLabelAr: 'أضف الملح' },
    aliases: ['chem_colligative_boiling', 'الخواص الجامعة', 'درجة الغليان'],
    controls: [{ kind: 'slider', id: 'm', labelAr: 'المولالية m', min: 0, max: 5, step: 1, defaultValue: 2 }],
    compute(values) {
      const m = num(values, 'm', 2);
      const bp = Number((100 + m * 0.5).toFixed(2));
      return { formulaLtr: `ΔTb = 0.5 × ${m}`, resultLabelAr: 'درجة الغليان', resultValueLtr: `${bp} °C`, insightAr: 'الأيونات المفككة تضاعف تأثير الارتفاع في الغليان.', visual: { kind: 'physics-bar-meter', labelLtr: 'Boiling °C', value: bp, max: 105, unit: '°C' }, checkQuestion: makeChemCheck(`عند مولالية ${m} (ΔTb = 0.5m)، ما درجة الغليان؟`, bp, '°C', [100, 100 - m * 0.5, bp + 1], `Tb = 100 + ${m * 0.5} = ${bp} °C.`) };
    },
  },
  // 12. Reaction rate
  {
    id: 'chem_reaction_rate', track: 'tahsili', subject: 'chemistry',
    titleAr: 'سرعة التفاعل ونظرية التصادم',
    summaryAr: 'ارفع الحرارة أو التركيز لمضاعفة التصادمات الفعّالة.',
    trapNoteAr: 'الحفّاز يسرّع التفاعل بخفض طاقة التنشيط فقط دون استهلاكه.',
    prediction: { promptAr: 'كيف يسرّع العامل الحفّاز التفاعل الكيميائي؟', choices: ['برفع حرارة المتفاعلات', 'بتقليل النواتج', 'بخفض طاقة التنشيط'], correctIndex: 2, revealAr: 'الحفاز يوفر مساراً بديلاً بطاقة تنشيط أقل.', actionLabelAr: 'ارفع السرعة' },
    aliases: ['chem_reaction_rate', 'سرعة التفاعل'],
    controls: [{ kind: 'slider', id: 'conc', labelAr: 'التركيز النسبي', min: 1, max: 5, step: 1, defaultValue: 3 }],
    compute(values) {
      const c = num(values, 'conc', 3);
      const rate = c * 10;
      return { formulaLtr: `Rate ∝ [Reactants]`, resultLabelAr: 'السرعة النسبية', resultValueLtr: `${rate} units`, insightAr: 'زيادة مساحة السطح ترفع عدد التصادمات الفعّالة.', visual: { kind: 'physics-bar-meter', labelLtr: 'Rate', value: rate, max: 50, unit: '' }, checkQuestion: makeChemCheck(`إذا كانت السرعة = 10 × التركيز عند ${c}، ما السرعة؟`, rate, '', [c, c + 10, rate * 2], `10 × ${c} = ${rate}.`) };
    },
  },
  // 13. Equilibrium
  {
    id: 'chem_equilibrium_lechatelier', track: 'tahsili', subject: 'chemistry',
    titleAr: 'الاتزان الكيميائي ومبدأ لوتشاتلييه',
    summaryAr: 'غيّر الضغط لملاحظة انزياح التفاعل نحو الطرف الأقل مولات غازية.',
    trapNoteAr: 'العامل الحفّاز لا يغيّر موضع الاتزان، بل يسرّع الوصول إليه فقط.',
    prediction: { promptAr: 'عند زيادة الضغط على تفاعل غازي متزن، نحو أي جهة ينزاح الاتزان؟', choices: ['الجهة ذات المولات الغازية الأقل', 'الجهة ذات المولات الأكثر', 'لا يتأثر الاتزان'], correctIndex: 0, revealAr: 'النظام يقاوم زيادة الضغط بتقليل عدد مولات الغاز.', actionLabelAr: 'زد الضغط' },
    aliases: ['chem_equilibrium_lechatelier', 'الاتزان الكيميائي', 'لوتشاتلييه'],
    controls: [{ kind: 'slider', id: 'p', labelAr: 'الضغط (atm)', min: 1, max: 10, step: 1, defaultValue: 4, unit: ' atm' }],
    compute(values) {
      const p = num(values, 'p', 4);
      const yieldPct = Math.min(95, 30 + p * 6);
      return { formulaLtr: `↑P → fewer gas moles`, resultLabelAr: 'مردود الناتج التقريبي', resultValueLtr: `${yieldPct}%`, insightAr: 'زيادة تركيز المتفاعلات تدفع الاتزان نحو النواتج.', visual: { kind: 'physics-bar-meter', labelLtr: 'Yield %', value: yieldPct, max: 100, unit: '%' }, checkQuestion: makeChemCheck(`عند ضغط ${p} atm (30 + 6p)، ما المردود (%)؟`, yieldPct, '%', [30 + p, yieldPct - 10, 50], `30 + 6×${p} = ${yieldPct}%.`) };
    },
  },
  // 14. Acids/Bases pH (existing reused)
  {
    id: 'chem_ph_scale', track: 'tahsili', subject: 'chemistry',
    titleAr: 'مقياس pH والأحماض والقواعد',
    summaryAr: 'غيّر قيمة pH لمشاهدة تحوّل الوسط بين حمضي ومتعادل وقاعدي.',
    trapNoteAr: 'انخفاض pH بمقدار 1 يعني زيادة تركيز H⁺ بمقدار 10 أضعاف.',
    prediction: { promptAr: 'إذا انخفض pH من 5 إلى 3، فكم مرة يزداد تركيز H⁺؟', choices: ['مرتان فقط', '100 ضعف', 'ينخفض للنصف'], correctIndex: 1, revealAr: 'فرق وحدتين على المقياس اللوغاريتمي = 10² = 100 ضعف.', actionLabelAr: 'اختبر pH' },
    aliases: ['chem_ph_scale', 'مقياس pH', 'الأحماض والقواعد'],
    controls: [{ kind: 'slider', id: 'ph', labelAr: 'قيمة pH', min: 1, max: 13, step: 1, defaultValue: 7 }],
    compute(values) {
      const ph = num(values, 'ph', 7);
      const poh = 14 - ph;
      return { formulaLtr: `pOH = 14 - pH = ${poh}`, resultLabelAr: ph < 7 ? 'حمضي' : ph === 7 ? 'متعادل' : 'قاعدي', resultValueLtr: `pH = ${ph}`, insightAr: 'عند 25°C دائماً pH + pOH = 14.', visual: { kind: 'physics-bar-meter', labelLtr: 'pH Level', value: ph, max: 14, unit: '' }, checkQuestion: makeChemCheck(`محلول pH = ${ph}، ما قيمة pOH؟`, poh, '', [ph, 14 + ph, Math.abs(7 - ph)], `pOH = ${poh}.`) };
    },
  },
  // 15. Titration
  {
    id: 'chem_titration_buffer', track: 'tahsili', subject: 'chemistry',
    titleAr: 'المعايرة والمحاليل المنظمة',
    summaryAr: 'راقب نقطة التكافؤ عند إضافة قاعدة إلى حمض.',
    trapNoteAr: 'المحلول المنظم يقاوم التغيرات الكبيرة في pH عند إضافة كمية قليلة من حمض أو قاعدة.',
    prediction: { promptAr: 'عند نقطة التكافؤ في معايرة حمض قوي مع قاعدة قوية، يكون pH يساوي:', choices: ['3', '11', '7'], correctIndex: 2, revealAr: 'الملح المتكون متعادل، لذا pH = 7.', actionLabelAr: 'أضف القاعدة' },
    aliases: ['chem_titration_buffer', 'المعايرة', 'المحاليل المنظمة'],
    controls: [{ kind: 'slider', id: 'ml', labelAr: 'حجم القاعدة المضاف (mL)', min: 0, max: 40, step: 5, defaultValue: 20, unit: ' mL' }],
    compute(values) {
      const ml = num(values, 'ml', 20);
      const ph = ml < 20 ? 3 + ml * 0.1 : ml === 20 ? 7 : 10 + (ml - 20) * 0.1;
      return { formulaLtr: `M₁V₁ = M₂V₂`, resultLabelAr: 'قيمة pH', resultValueLtr: `${fmt(ph)}`, insightAr: 'يتغير لون الكاشف عند نقطة النهاية القريبة من التكافؤ.', visual: { kind: 'physics-bar-meter', labelLtr: 'Titration pH', value: ph, max: 14, unit: '' }, checkQuestion: makeChemCheck(`إذا أضيف ${ml} mL وكانت نقطة التكافؤ عند 20 mL، كم الفارق؟`, Math.abs(ml - 20), 'mL', [ml, 20, ml + 20], `|${ml} - 20| = ${Math.abs(ml - 20)} mL.`) };
    },
  },
  // 16. Chemical analysis
  {
    id: 'chem_analysis_burette', track: 'tahsili', subject: 'chemistry',
    titleAr: 'التحليل الكيميائي وتحديد التركيز المجهول',
    summaryAr: 'احسب تركيز المحلول المجهول من قراءة السحاحة.',
    trapNoteAr: 'يُقرأ مستوى السائل في السحاحة عند أسفل التقعر (meniscus).',
    prediction: { promptAr: 'أين تقع القراءة الصحيحة للسائل الشفاف في السحاحة؟', choices: ['أسفل التقعر', 'أعلى التقعر', 'فوق الخط مباشرة'], correctIndex: 0, revealAr: 'القراءة العلمية الدقيقة دائماً عند أسفل السطح المقعر.', actionLabelAr: 'اقرأ السحاحة' },
    aliases: ['chem_analysis_burette', 'التحليل الكيميائي'],
    controls: [{ kind: 'slider', id: 'v', labelAr: 'الحجم المقروء (mL)', min: 10, max: 50, step: 5, defaultValue: 25, unit: ' mL' }],
    compute(values) {
      const v = num(values, 'v', 25);
      const m = Number((v / 50).toFixed(2));
      return { formulaLtr: `C = V / 50`, resultLabelAr: 'التركيز المجهول', resultValueLtr: `${m} M`, insightAr: 'الدقة في قراءة السحاحة تقلل الخطأ التجريبي.', visual: { kind: 'physics-bar-meter', labelLtr: 'Unknown M', value: m, max: 1.2, unit: 'M' }, checkQuestion: makeChemCheck(`عند قراءة ${v} mL (C = V/50)، ما التركيز؟`, m, 'M', [v, Number((m * 2).toFixed(2)), 1], `${v} / 50 = ${m} M.`) };
    },
  },
  // 17. Thermochemistry calorimeter
  {
    id: 'chem_thermochem_calorimeter', track: 'tahsili', subject: 'chemistry',
    titleAr: 'الكيمياء الحرارية والمسعر الحراري',
    summaryAr: 'احسب كمية الحرارة q من الكتلة والحرارة النوعية وتغير الحرارة.',
    trapNoteAr: 'في المعادلة q = mcΔT، تكون إشارة q سالبة عند التبريد وموجبة عند التسخين.',
    prediction: { promptAr: 'إذا امتصّ جسم حرارة فارتفعت حرارته، فإشارة ΔT تكون:', choices: ['سالبة', 'موجبة', 'صفراً'], correctIndex: 1, revealAr: 'ΔT = T_final − T_initial موجبة عند ارتفاع الحرارة.', actionLabelAr: 'قس الحرارة' },
    aliases: ['chem_thermochem_calorimeter', 'المسعر الحراري', 'الكيمياء الحرارية'],
    controls: [{ kind: 'slider', id: 'm', labelAr: 'الكتلة (g)', min: 10, max: 100, step: 10, defaultValue: 50, unit: ' g' }, { kind: 'slider', id: 'dt', labelAr: 'ΔT (°C)', min: 2, max: 10, step: 2, defaultValue: 4, unit: ' °C' }],
    compute(values) {
      const m = num(values, 'm', 50);
      const dt = num(values, 'dt', 4);
      const q = m * 4 * dt;
      return { formulaLtr: `q = m · c · ΔT`, resultLabelAr: 'كمية الحرارة (c≈4)', resultValueLtr: `${q} J`, insightAr: 'السعة الحرارية النوعية للماء مرتفعة نسبياً.', visual: { kind: 'physics-bar-meter', labelLtr: 'Heat q', value: q, max: 4000, unit: 'J' }, checkQuestion: makeChemCheck(`كتلة ${m} g تغيرت حرارتها ${dt}°C (c=4)، ما q؟`, q, 'J', [m * dt, m + dt, q * 2], `${m}×4×${dt} = ${q} J.`) };
    },
  },
  // 18. Exo/Endothermic
  {
    id: 'chem_heat_energy_curves', track: 'tahsili', subject: 'chemistry',
    titleAr: 'التفاعلات الطاردة والماصة للحرارة',
    summaryAr: 'قارن طاقة النواتج بالمتفاعلات لتحديد إشارة ΔH.',
    trapNoteAr: 'ΔH سالبة تعني تفاعلاً طارداً للحرارة، وموجبة تعني ماصاً للحرارة.',
    prediction: { promptAr: 'في التفاعل الطارد للحرارة، تكون طاقة النواتج:', choices: ['أعلى من المتفاعلات', 'مساوية للمتفاعلات', 'أقل من المتفاعلات'], correctIndex: 2, revealAr: 'الفرق في الطاقة يُطرد للوسط الخارجي فتكون طاقة النواتج أقل.', actionLabelAr: 'قارن الطاقة' },
    aliases: ['chem_heat_energy_curves', 'طارد للحرارة', 'ماص للحرارة'],
    controls: [{ kind: 'slider', id: 'dh', labelAr: 'التغير في المحتوى ΔH (kJ)', min: -100, max: 100, step: 25, defaultValue: -50, unit: ' kJ' }],
    compute(values) {
      const dh = num(values, 'dh', -50);
      return { formulaLtr: `ΔH = H_prod - H_react = ${dh} kJ`, resultLabelAr: dh < 0 ? 'طارد للحرارة' : dh > 0 ? 'ماص للحرارة' : 'متوازن', resultValueLtr: `${dh} kJ`, insightAr: 'تفاعلات الاحتراق دائماً طاردة للحرارة.', visual: { kind: 'physics-bar-meter', labelLtr: '|ΔH|', value: Math.abs(dh), max: 100, unit: 'kJ' }, checkQuestion: makeChemCheck(`إذا كان ΔH = ${dh} kJ، ما قيمته المطلقة؟`, Math.abs(dh), 'kJ', [100, 0, Math.abs(dh) + 25], `|ΔH| = ${Math.abs(dh)} kJ.`) };
    },
  },
  // 19. Redox
  {
    id: 'chem_redox_oxidation', track: 'tahsili', subject: 'chemistry',
    titleAr: 'الأكسدة والاختزال وانتقال الإلكترونات',
    summaryAr: 'راقب تغيّر عدد التأكسد لتحديد الأكسدة (فقد) والاختزال (اكتساب).',
    trapNoteAr: 'الأكسدة تعني فقد إلكترونات (ارتفاع عدد التأكسد).',
    prediction: { promptAr: 'عندما يتحول Fe²⁺ إلى Fe³⁺ فإن الحديد قد:', choices: ['تأكسد وفقد إلكتروناً', 'اختُزل واكتسب إلكتروناً', 'لم يتغير عدد تأكسده'], correctIndex: 0, revealAr: 'ارتفاع الشحنة من +2 إلى +3 يعني فقد إلكترون (أكسدة).', actionLabelAr: 'تتبّع الإلكترون' },
    aliases: ['chem_redox_oxidation', 'الأكسدة والاختزال'],
    controls: [{ kind: 'slider', id: 'ox', labelAr: 'عدد الإلكترونات المفقودة', min: 1, max: 4, step: 1, defaultValue: 2 }],
    compute(values) {
      const ox = num(values, 'ox', 2);
      return { formulaLtr: `M → M^${ox}+ + ${ox}e⁻`, resultLabelAr: 'شحنة الأيون الناتج', resultValueLtr: `+${ox}`, insightAr: 'العامل المؤكسد هو الذي يُختزل ويكتسب إلكترونات.', visual: { kind: 'physics-bar-meter', labelLtr: 'Charge +', value: ox, max: 4, unit: '' }, checkQuestion: makeChemCheck(`ذرة متعادلة فقدت ${ox} إلكترون، ما شحنتها الجديدة؟`, ox, '+', [-ox, 0, ox + 1], `الشحنة = +${ox}.`) };
    },
  },
  // 20. Galvanic/electrolysis
  {
    id: 'chem_galvanic_electrolysis', track: 'tahsili', subject: 'chemistry',
    titleAr: 'الخلايا الجلفانية والتحليل الكهربائي',
    summaryAr: 'حدّد اتجاه حركة الإلكترونات في السلك الخارجي.',
    trapNoteAr: 'في الخلايا الجلفانية يكون التفاعل تلقائياً، وفي التحليل الكهربائي غير تلقائي.',
    prediction: { promptAr: 'في أي اتجاه تتحرك الإلكترونات في الخلية الجلفانية؟', choices: ['من الكاثود إلى الأنود', 'من الأنود إلى الكاثود', 'عبر القنطرة الملحية'], correctIndex: 1, revealAr: 'تنتقل الإلكترونات عبر السلك الخارجي من الأنود إلى الكاثود دائماً.', actionLabelAr: 'تتبّع التيار' },
    aliases: ['chem_galvanic_electrolysis', 'التحليل الكهربائي', 'الخلايا الجلفانية'],
    controls: [{ kind: 'slider', id: 'amps', labelAr: 'شدة التيار (A)', min: 1, max: 10, step: 1, defaultValue: 4, unit: ' A' }],
    compute(values) {
      const a = num(values, 'amps', 4);
      const q = a * 10;
      return { formulaLtr: `Q = I × t (t = 10 s)`, resultLabelAr: 'الشحنة المنقولة', resultValueLtr: `${q} C`, insightAr: 'القنطرة الملحية تسمح بحركة الأيونات لحفظ التعادل الكهربائي.', visual: { kind: 'physics-bar-meter', labelLtr: 'Charge Q', value: q, max: 100, unit: 'C' }, checkQuestion: makeChemCheck(`تيار ${a} A لمدة 10 s، ما الشحنة بالكولوم؟`, q, 'C', [a + 10, a, q * 2], `${a} × 10 = ${q} C.`) };
    },
  },
  // 21. Electrochem applications (existing reused)
  {
    id: 'chem_electrochem_cells', track: 'tahsili', subject: 'chemistry',
    titleAr: 'الخلايا الكهروكيميائية وجهد الخلية',
    summaryAr: 'احسب جهد الخلية الجلفانية من جهدَي الكاثود والأنود.',
    trapNoteAr: 'التفاعل تلقائي إذا كان جهد الخلية القياسي موجباً.',
    prediction: { promptAr: 'عند أي قطب تحدث الأكسدة في الخلية الجلفانية؟', choices: ['الكاثود', 'القنطرة الملحية', 'الأنود'], correctIndex: 2, revealAr: 'الأكسدة عند الأنود والاختزال عند الكاثود.', actionLabelAr: 'قس الجهد' },
    aliases: ['chem_electrochem_cells', 'الخلايا الكهروكيميائية', 'جهد الخلية'],
    controls: [{ kind: 'slider', id: 'cathode', labelAr: 'جهد الكاثود (V)', min: 0, max: 2, step: 0.2, defaultValue: 0.8, unit: ' V' }, { kind: 'slider', id: 'anode', labelAr: 'جهد الأنود (V)', min: -2, max: 0, step: 0.2, defaultValue: -0.4, unit: ' V' }],
    compute(values) {
      const c = num(values, 'cathode', 0.8);
      const a = num(values, 'anode', -0.4);
      const eCell = Number((c - a).toFixed(2));
      return { formulaLtr: `E°cell = E°c - E°a`, resultLabelAr: 'جهد الخلية', resultValueLtr: `${fmt(eCell)} V`, insightAr: 'جهد الخلية الموجب يعني تفاعلاً تلقائياً.', visual: { kind: 'physics-bar-meter', labelLtr: 'E°cell', value: Math.max(0, eCell), max: 4, unit: 'V' }, checkQuestion: makeChemCheck(`E°c = ${c} V وE°a = ${a} V، ما E°cell؟`, eCell, 'V', [Number((c + a).toFixed(2)), Number((a - c).toFixed(2)), Number((eCell + 0.5).toFixed(2))], `E°cell = ${fmt(eCell)} V.`) };
    },
  },
  // 22. Organic intro (existing reused)
  {
    id: 'chem_organic_basics', track: 'tahsili', subject: 'chemistry',
    titleAr: 'أساسيات الكيمياء العضوية والهيدروكربونات',
    summaryAr: 'غيّر عدد ذرات الكربون لحساب الهيدروجين في الألكانات.',
    trapNoteAr: 'الألكانات مشبعة (روابط أحادية) وصيغتها CₙH₂ₙ₊₂.',
    prediction: { promptAr: 'كم ذرة هيدروجين في الألكان ذي 4 ذرات كربون (البيوتان)؟', choices: ['10 ذرات', '8 ذرات', '6 ذرات'], correctIndex: 0, revealAr: 'CₙH₂ₙ₊₂ تعطي 2(4) + 2 = 10 ذرات هيدروجين.', actionLabelAr: 'كوّن الجزيء' },
    aliases: ['chem_organic_basics', 'الكيمياء العضوية', 'الألكانات'],
    controls: [{ kind: 'slider', id: 'n', labelAr: 'عدد ذرات الكربون n', min: 1, max: 8, step: 1, defaultValue: 4 }],
    compute(values) {
      const n = num(values, 'n', 4);
      const h = 2 * n + 2;
      return { formulaLtr: `C${n}H${h}`, resultLabelAr: 'ذرات الهيدروجين', resultValueLtr: `${h} H`, insightAr: 'الألكينات CₙH₂ₙ والألكاينات CₙH₂ₙ₋₂.', visual: { kind: 'physics-bar-meter', labelLtr: 'H Atoms', value: h, max: 20, unit: 'H' }, checkQuestion: makeChemCheck(`كم ذرة H في ألكان به ${n} كربون؟`, h, 'H', [2 * n, 2 * n - 2, h + 2], `H = ${h}.`) };
    },
  },
  // 23. Functional groups
  {
    id: 'chem_functional_groups', track: 'tahsili', subject: 'chemistry',
    titleAr: 'المجموعات الوظيفية في المركبات العضوية',
    summaryAr: 'تعرّف المجموعة الوظيفية المميزة لكل عائلة عضوية.',
    trapNoteAr: 'مجموعة الهيدروكسيل (−OH) تميز الكحولات، والكربوكسيل (−COOH) تميز الأحماض.',
    prediction: { promptAr: 'أي مجموعة وظيفية تميز الكحولات؟', choices: ['−COOH', '−OH', '−NH₂'], correctIndex: 1, revealAr: 'الكحولات تحتوي مجموعة الهيدروكسيل (−OH).', actionLabelAr: 'استكشف المجموعة' },
    aliases: ['chem_functional_groups', 'المجموعات الوظيفية'],
    controls: [{ kind: 'slider', id: 'fam', labelAr: 'رقم العائلة (1=كحول، 2=حمض، 3=أمين)', min: 1, max: 3, step: 1, defaultValue: 1 }],
    compute(values) {
      const f = num(values, 'fam', 1);
      const map: Record<number, string> = { 1: '−OH (كحول)', 2: '−COOH (حمض كربوكسيلي)', 3: '−NH₂ (أمين)' };
      return { formulaLtr: map[f] ?? map[1], resultLabelAr: 'المجموعة الوظيفية', resultValueLtr: map[f] ?? map[1], insightAr: 'المجموعة الوظيفية تحدد الخواص الكيميائية للمركب.', visual: { kind: 'physics-bar-meter', labelLtr: 'Family Index', value: f, max: 3, unit: '' }, checkQuestion: makeChemCheck(`اختر الرقم الممثل للعائلة رقم ${f}`, f, '', [f + 1, Math.max(1, f - 1), 4], `الإجابة ${f}.`) };
    },
  },
  // 24. Hydrocarbons naming
  {
    id: 'chem_hydrocarbons_naming', track: 'tahsili', subject: 'chemistry',
    titleAr: 'تسمية الهيدروكربونات وسلاسل الكربون',
    summaryAr: 'احسب عدد ذرات الهيدروجين في الألكينات غير المشبعة.',
    trapNoteAr: 'يُرقَّم الكربون من الطرف الأقرب للرابطة الثنائية أو الثلاثية.',
    prediction: { promptAr: 'ما الصيغة العامة للألكينات التي تحتوي رابطة ثنائية واحدة؟', choices: ['CₙH₂ₙ₊₂', 'CₙH₂ₙ₋₂', 'CₙH₂ₙ'], correctIndex: 2, revealAr: 'وجود رابطة ثنائية ينقص ذرتي هيدروجين عن الألكان: CₙH₂ₙ.', actionLabelAr: 'ابنِ السلسلة' },
    aliases: ['chem_hydrocarbons_naming', 'تسمية الهيدروكربونات'],
    controls: [{ kind: 'slider', id: 'n', labelAr: 'ذرات الكربون n', min: 2, max: 8, step: 1, defaultValue: 4 }],
    compute(values) {
      const n = num(values, 'n', 4);
      const h = 2 * n;
      return { formulaLtr: `Alkene: C${n}H${h}`, resultLabelAr: 'ذرات الهيدروجين', resultValueLtr: `${h} H`, insightAr: 'الألكينات مركبات غير مشبعة.', visual: { kind: 'physics-bar-meter', labelLtr: 'Alkene H', value: h, max: 16, unit: 'H' }, checkQuestion: makeChemCheck(`كم ذرة H في ألكين يحتوي ${n} كربون؟`, h, 'H', [2 * n + 2, 2 * n - 2, n], `2 × ${n} = ${h}.`) };
    },
  },
  // 25. Organic derivatives
  {
    id: 'chem_organic_derivatives', track: 'tahsili', subject: 'chemistry',
    titleAr: 'مشتقات الهيدروكربونات (الكحول والأحماض)',
    summaryAr: 'قارن درجة غليان الكحول والألكان المقابل بسبب الروابط الهيدروجينية.',
    trapNoteAr: 'الكحولات والأحماض الكربوكسيلية تكوّن روابط هيدروجينية فترتفع درجة غليانها.',
    prediction: { promptAr: 'لماذا تغلي الإيثانول عند درجة أعلى بكثير من الإيثان؟', choices: ['لتكوّن روابط هيدروجينية', 'لأن الإيثانول أخف', 'لأن الإيثان قطبي'], correctIndex: 0, revealAr: 'مجموعة −OH تكوّن روابط هيدروجينية بين الجزيئات.', actionLabelAr: 'قارن الغليان' },
    aliases: ['chem_organic_derivatives', 'مشتقات الهيدروكربونات'],
    controls: [{ kind: 'slider', id: 'c', labelAr: 'طول السلسلة', min: 1, max: 6, step: 1, defaultValue: 2 }],
    compute(values) {
      const c = num(values, 'c', 2);
      const bp = 40 + c * 19;
      return { formulaLtr: `Alcohol BP ≈ 40 + 19c`, resultLabelAr: 'درجة الغليان التقريبية', resultValueLtr: `${bp} °C`, insightAr: 'تزداد درجة الغليان بزيادة طول السلسلة الكربونية.', visual: { kind: 'physics-bar-meter', labelLtr: 'Boiling °C', value: bp, max: 160, unit: '°C' }, checkQuestion: makeChemCheck(`عند طول سلسلة ${c} (40 + 19c)، ما الغليان؟`, bp, '°C', [40 + c, bp - 20, bp + 20], `BP = ${bp} °C.`) };
    },
  },
  // 26. Polymers
  {
    id: 'chem_polymers', track: 'tahsili', subject: 'chemistry',
    titleAr: 'البوليمرات ووحدات المونومر',
    summaryAr: 'احسب الكتلة المولية للبوليمر من عدد وحدات المونومر.',
    trapNoteAr: 'البوليمر جزيء ضخم ينتج عن ارتباط مئات أو آلاف المونومرات.',
    prediction: { promptAr: 'ما اسم الوحدة البنائية الصغيرة التي يتكوّن منها البوليمر؟', choices: ['الأيون', 'المونومر', 'النظير'], correctIndex: 1, revealAr: 'المونومرات ترتبط معاً لتكوين سلسلة البوليمر.', actionLabelAr: 'اربط الوحدات' },
    aliases: ['chem_polymers', 'البوليمرات'],
    controls: [{ kind: 'slider', id: 'units', labelAr: 'عدد المونومرات', min: 10, max: 100, step: 10, defaultValue: 50 }],
    compute(values) {
      const u = num(values, 'units', 50);
      const mass = u * 28;
      return { formulaLtr: `M_poly = ${u} × 28`, resultLabelAr: 'الكتلة المولية (إيثين)', resultValueLtr: `${mass} g/mol`, insightAr: 'البولي إيثيلين ينتج عن بلمرة الإضافة للإيثين.', visual: { kind: 'physics-bar-meter', labelLtr: 'Chain Mass', value: mass, max: 3000, unit: 'g/mol' }, checkQuestion: makeChemCheck(`بوليمر من ${u} وحدة إيثين (28 g/mol)، ما كتلته؟`, mass, 'g/mol', [u + 28, mass / 2, mass + 28], `${u}×28 = ${mass}.`) };
    },
  },
  // 27. Biomolecules
  {
    id: 'chem_biomolecules', track: 'tahsili', subject: 'chemistry',
    titleAr: 'الجزيئات الحيوية (البروتينات والسكريات)',
    summaryAr: 'اربط عدد الأحماض الأمينية بعدد الروابط الببتيدية المتكوّنة.',
    trapNoteAr: 'تكوين رابطة ببتيدية واحدة يحرر جزيء ماء واحد (H₂O).',
    prediction: { promptAr: 'كم رابطة ببتيدية تتكون عند ارتباط 5 أحماض أمينية في سلسلة واحدة؟', choices: ['5 روابط', '6 روابط', '4 روابط'], correctIndex: 2, revealAr: 'عدد الروابط الببتيدية = عدد الأحماض الأمينية − 1.', actionLabelAr: 'كوّن السلسلة' },
    aliases: ['chem_biomolecules', 'الجزيئات الحيوية'],
    controls: [{ kind: 'slider', id: 'aa', labelAr: 'عدد الأحماض الأمينية', min: 2, max: 12, step: 1, defaultValue: 5 }],
    compute(values) {
      const aa = num(values, 'aa', 5);
      const bonds = aa - 1;
      return { formulaLtr: `Bonds = n - 1 = ${bonds}`, resultLabelAr: 'الروابط الببتيدية', resultValueLtr: `${bonds}`, insightAr: 'كل رابطة ببتيدية تتكون بتفاعل تكاثف يطلق ماءً.', visual: { kind: 'physics-bar-meter', labelLtr: 'Peptide Bonds', value: bonds, max: 12, unit: '' }, checkQuestion: makeChemCheck(`سلسلة من ${aa} أحماض أمينية، كم رابطة ببتيدية بها؟`, bonds, '', [aa, aa + 1, Math.max(0, bonds - 1)], `${aa} − 1 = ${bonds}.`) };
    },
  },
  // 28. Biochemistry enzyme
  {
    id: 'chem_biochem_enzyme', track: 'tahsili', subject: 'chemistry',
    titleAr: 'الإنزيمات وتأثير الحرارة',
    summaryAr: 'ارفع الحرارة لمشاهدة ذروة نشاط الإنزيم ثم تمسخه.',
    trapNoteAr: 'الحرارة العالية جداً تفسد البنية الثلاثية للإنزيم وتوقفه (تمسّخ).',
    prediction: { promptAr: 'ماذا يحدث لنشاط إنزيم بشري عند تسخينه إلى 80°C؟', choices: ['يتوقف بسبب التمسّخ', 'يزداد إلى أقصى سرعة', 'لا يتأثر أبداً'], correctIndex: 0, revealAr: 'درجة الحرارة العالية تكسر الروابط الضعيفة في الإنزيم.', actionLabelAr: 'سخّن الإنزيم' },
    aliases: ['chem_biochem_enzyme', 'الإنزيمات'],
    controls: [{ kind: 'slider', id: 't', labelAr: 'درجة الحرارة (°C)', min: 10, max: 80, step: 10, defaultValue: 37, unit: ' °C' }],
    compute(values) {
      const t = num(values, 't', 37);
      const act = t <= 40 ? Math.min(100, t * 2.5) : Math.max(0, 100 - (t - 40) * 3);
      return { formulaLtr: `Optimal ≈ 37 °C`, resultLabelAr: 'النشاط النسبي', resultValueLtr: `${Math.round(act)}%`, insightAr: 'الإنزيمات تعمل بكفاءة عند درجة حرارة الجسم المثلى.', visual: { kind: 'physics-bar-meter', labelLtr: 'Activity %', value: Math.round(act), max: 100, unit: '%' }, checkQuestion: makeChemCheck(`الدرجة المثلى للإنزيم البشري هي 37°C، ما الفرق عن ${t}°C؟`, Math.abs(t - 37), '°C', [t, 37, t + 37], `|${t} - 37| = ${Math.abs(t - 37)} °C.`) };
    },
  },
  // 29. Nuclear half-life
  {
    id: 'chem_nuclear_halflife', track: 'tahsili', subject: 'chemistry',
    titleAr: 'الكيمياء النووية وعمر النصف',
    summaryAr: 'غيّر عدد أنصاف العمر لحساب الكتلة المتبقية من النظير المشع.',
    trapNoteAr: 'بعد كل فترة عمر نصف تتبقى نصف الكمية السابقة فقط.',
    prediction: { promptAr: 'كم يتبقى من عينة مشعة كتلتها 80 g بعد فترتي عمر نصف؟', choices: ['40 g', '20 g', '0 g'], correctIndex: 1, revealAr: '80 → 40 → 20 g بعد فترتين.', actionLabelAr: 'شغّل الاضمحلال' },
    aliases: ['chem_nuclear_halflife', 'عمر النصف', 'الكيمياء النووية'],
    controls: [{ kind: 'slider', id: 'halves', labelAr: 'عدد أنصاف العمر', min: 1, max: 4, step: 1, defaultValue: 2 }],
    compute(values) {
      const h = num(values, 'halves', 2);
      const rem = 80 / Math.pow(2, h);
      return { formulaLtr: `m = 80 / 2^${h}`, resultLabelAr: 'الكتلة المتبقية', resultValueLtr: `${rem} g`, insightAr: 'الاضمحلال الإشعاعي يتبع منحنى أسياً لا يصل للصفر فوراً.', visual: { kind: 'physics-bar-meter', labelLtr: 'Remaining g', value: rem, max: 80, unit: 'g' }, checkQuestion: makeChemCheck(`عينة 80 g بعد ${h} فترة عمر نصف، كم يتبقى؟`, rem, 'g', [80 - h * 20, rem * 2, 0], `80 / 2^${h} = ${rem} g.`) };
    },
  },
  // 30. Industrial/environmental chemistry
  {
    id: 'chem_industrial_env', track: 'tahsili', subject: 'chemistry',
    titleAr: 'الكيمياء الصناعية والبيئية والمرشحات',
    summaryAr: 'اضبط كفاءة المرشح لحساب نسبة تقليل الانبعاثات الضارة.',
    trapNoteAr: 'استخدام المحفزات والمرشحات يقلل الانبعاثات دون إيقاف الإنتاج.',
    prediction: { promptAr: 'إذا أزال مرشح 75% من انبعاثات 200 kg، فكم كيلو يتبقى؟', choices: ['150 kg', '100 kg', '50 kg'], correctIndex: 2, revealAr: 'المتبقي = 25% × 200 = 50 kg.', actionLabelAr: 'شغّل المرشح' },
    aliases: ['chem_industrial_env', 'الكيمياء البيئية', 'الكيمياء الصناعية'],
    controls: [{ kind: 'slider', id: 'eff', labelAr: 'كفاءة المرشح (%)', min: 20, max: 90, step: 10, defaultValue: 70, unit: '%' }],
    compute(values) {
      const eff = num(values, 'eff', 70);
      const rem = 200 * (1 - eff / 100);
      return { formulaLtr: `Out = 200 × (1 - ${eff}%)`, resultLabelAr: 'الانبعاث المتبقي', resultValueLtr: `${rem} kg`, insightAr: 'الكيمياء الخضراء تهدف لمنع التلوث من المصدر.', visual: { kind: 'physics-bar-meter', labelLtr: 'Emissions kg', value: rem, max: 200, unit: 'kg' }, checkQuestion: makeChemCheck(`انبعاث 200 kg بمرشح كفاءته ${eff}%، كم يتبقى؟`, rem, 'kg', [200 - rem, eff, rem + 20], `200 × ${(1 - eff / 100).toFixed(2)} = ${rem} kg.`) };
    },
  },
];

export const TAHSILI_CHEMISTRY_LABS: readonly LabSkillDefinition[] = RAW_TAHSILI_CHEMISTRY_LABS.map((lab) => {
  const specPred: LabPredictionPrompt | undefined = lab.prediction;
  if (!specPred) {
    throw new Error(`Missing prediction for chemistry lab '${lab.id}'`);
  }
  const shuffled = shuffleOptionsDeterministic<string>(
    specPred.choices,
    specPred.correctIndex,
    `${lab.id}:prediction`
  );
  const choices: readonly [string, string, string] = [
    shuffled.options[0],
    shuffled.options[1],
    shuffled.options[2],
  ];
  const correctIndex: 0 | 1 | 2 =
    shuffled.correctIndex === 1 ? 1 : shuffled.correctIndex === 2 ? 2 : 0;
  return {
    ...lab,
    prediction: {
      ...specPred,
      choices,
      correctIndex,
    },
  };
});
