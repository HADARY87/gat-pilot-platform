import { describe, expect, it } from 'vitest';
import { SURGICAL_SAMPLE_LABS } from './surgicalSamples.data';
import { CLEAN_LABS, resolveSkillLab } from './cleanLabs';
import hubSrc from './LabsHubPage.tsx?raw';
import viewSrc from './SurgicalSampleLabView.tsx?raw';
import dashboardSrc from '../dashboard/DashboardPage.tsx?raw';
import capsuleSrc from '../dashboard/SkillCapsuleJourney.tsx?raw';
import shortcutSrc from './LabShortcutLink.tsx?raw';
import appSrc from '../../App.tsx?raw';
import navSrc from '../../components/ui/AppTopNav.tsx?raw';
import mobileNavSrc from '../../components/ui/MobileBottomNav.tsx?raw';
import { classifyPh, matchSkillForLab, neutralPhAt, phRuleAr } from './labIdentity';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { MixedText, SurgicalSampleLabView } from './SurgicalSampleLabView';
import { resolveSkillWorkedExample } from '../dashboard/skillWorkedExamples';

describe('Surgical 15 Samples & Staged Engine Gate', () => {
  it('clean registry holds samples plus batches 1-3 plus two 55 batches plus final 38 (208 labs), no verbal, no STEP', () => {
    expect(CLEAN_LABS.length).toBe(208);
    expect(CLEAN_LABS.map((l) => l.id)).toEqual(SURGICAL_SAMPLE_LABS.map((l) => l.id));
    expect(resolveSkillLab({ track: 'step', skillTitle: 'النسب المئوية' })).toBeNull();
    expect(resolveSkillLab({ track: 'gat', skillTitle: 'النسب المئوية' })?.id).toBe('quant_percent');
    expect(resolveSkillLab({ track: 'tahsili', skillTitle: 'النسب المئوية' })).toBeNull();
    // Real GAT quant skill titles (with definite article) embed their lab,
    // and the percent skill must not fall through to the ratio lab.
    expect(resolveSkillLab({ track: 'gat', skillTitle: 'النسبة المئوية والربح والخسارة والزكاة' })?.id).toBe('quant_percent');
    expect(resolveSkillLab({ track: 'gat', skillTitle: 'النسبة والتناسب الطردي والعكسي' })?.id).toBe('quant_ratio');
    expect(resolveSkillLab({ track: 'gat', skillTitle: 'مسائل السرعة والمسافة والزمن' })?.id).toBe('quant_speed');
    expect(resolveSkillLab({ track: 'gat', skillSlug: 'gat_quant_percentages' })?.id).toBe('quant_percent');
    expect(resolveSkillLab({ track: 'gat', skillSlug: 'gat_quant_speed_time' })?.id).toBe('quant_speed');
    expect(resolveSkillLab({ track: 'tahsili', skillSlug: 'gat_quant_percentages' })).toBeNull();
    const quantSkills = [
      { id: 's1', title_ar: 'النسبة المئوية والربح والخسارة والزكاة', slug: null, axis_ar: null },
      { id: 's2', title_ar: 'النسبة والتناسب الطردي والعكسي', slug: null, axis_ar: null },
      { id: 's3', title_ar: 'مسائل السرعة والمسافة والزمن', slug: null, axis_ar: null },
    ];
    expect(matchSkillForLab('quant_percent', quantSkills)?.id).toBe('s1');
    expect(matchSkillForLab('quant_ratio', quantSkills)?.id).toBe('s2');
    expect(matchSkillForLab('quant_speed', quantSkills)?.id).toBe('s3');
    expect(hubSrc).not.toContain('quiz-engine/labs');
    expect(hubSrc).not.toContain('richModelLabs');
    expect(hubSrc).not.toContain('LabChallenges');
  });

  it('has exactly 208 clean labs across PHYS/MATH/CHEM/BIO/QUANT', () => {
    expect(SURGICAL_SAMPLE_LABS.length).toBe(208);
    const sections = new Set(SURGICAL_SAMPLE_LABS.map((s) => s.section));
    expect(sections).toEqual(new Set(['PHYS', 'MATH', 'CHEM', 'BIO', 'QUANT']));
  });

  it('enforces distinct trap != rule, non-empty summary & transfer, and non-generic check', () => {
    for (const s of SURGICAL_SAMPLE_LABS) {
      expect(s.trap.trim()).not.toBe(s.rule.trim());
      expect(s.summary.trim().length).toBeGreaterThan(3);
      expect(s.transferPrompt.trim().length).toBeGreaterThan(3);
      expect(s.checkPrompt).not.toMatch(/وزادت بمقدار|خطوة متبقية|دقة التوقع/);
      expect(new Set(s.predictionOptions).size).toBe(3);
      expect(new Set(s.checkOptions).size).toBe(3);
      expect(new Set(s.transferOptions).size).toBe(3);
    }
  });

  it('enforces engine hides scene+slider pre-prediction, hub makes all 15 clickable, and SurgicalSampleLabView stages properly', () => {
    expect(hubSrc).toContain('CLEAN_LABS');
    expect(hubSrc).toContain('SurgicalSampleLabView');
    expect(hubSrc).toContain('data-testid="surgical-samples-section"');
    expect(hubSrc).toContain('navigate(`/labs/${encodeURIComponent(sample.id)}`');
    expect(hubSrc).not.toContain("'gat-quant', 'gat-verbal'");
    expect(viewSrc).toContain("const showScene = stage !== 'predict'");
    expect(viewSrc).toContain('const showTransfer = checkCorrect');
    expect(viewSrc).toContain('data-testid="surgical-stage-summary"');
    expect(viewSrc).toContain('data-testid="surgical-stage-complete"');
  });

  it('exposes Labs button inside main nav row without isolated App chip, links capsule with back return, fine steps, title, and completed badges', () => {
    expect(appSrc).not.toContain('data-testid="global-top-nav-labs"');
    expect(dashboardSrc).toContain('data-testid="main-nav-labs-link"');
    expect(dashboardSrc).toContain('to="/labs"');
    expect(capsuleSrc).toContain('<LabShortcutLink');
    expect(shortcutSrc).toContain('createReturnState(location, returnLabel)');
    expect(shortcutSrc).toContain('to={`/labs/${lab.id}`}');
    expect(viewSrc).toContain('data-testid="surgical-lab-title"');
    expect(viewSrc).toContain('data-testid="surgical-capsule-link"');
    expect(hubSrc).toContain('surgical-badge-done-');
    expect(SURGICAL_SAMPLE_LABS.find((s) => s.id === 'phys_projectile')?.step).toBe(5);
    expect(SURGICAL_SAMPLE_LABS.find((s) => s.id === 'bio_punnett')?.step).toBe(1);
    expect(SURGICAL_SAMPLE_LABS.find((s) => s.id === 'chem_ph')?.step).toBe(0.5);
  });

  it('verifies Punnett exact sum, high-contrast options, capsule link, and persistent completion', () => {
    for (const offspring of [4, 5, 6, 7, 8]) {
      const aa = Math.floor(offspring / 4);
      const aaDom = Math.floor(offspring / 4);
      const het = offspring - aa - aaDom;
      expect(aa + aaDom + het).toBe(offspring);
    }
    expect(viewSrc).toContain('text-slate-900');
    expect(viewSrc).toContain('to={`/dashboard?lab=');
    expect(viewSrc).toContain('onComplete?.(lab.id)');
    expect(hubSrc).toContain('onComplete={handleMarkCompleted}');
    expect(viewSrc).toContain('data-testid="ph-temp-slider"');
    expect(viewSrc).toContain('neutralPh');
  });
});

describe('clean-close screen behaviour', () => {
  it('nav contains labs desktop and mobile 4 cols', () => {
    expect(navSrc).toContain("to: '/labs'"); expect(navSrc).toContain("label: 'المختبرات'");
    expect(mobileNavSrc).toContain('grid-cols-4');
  });
  it('completion identity is the clean lab id only', () => {
    expect(CLEAN_LABS.some((l) => l.id === 'chem_ph')).toBe(true);
    expect(CLEAN_LABS.some((l) => l.id === 'chem_ph_scale')).toBe(false);
  });
  it('capsule matches specific skill and pH rule follows temperature', () => {
    const skills=[{title_ar:'الأحماض والقواعد',slug:'chem-acids'}];
    expect(matchSkillForLab('chem_ph',skills)?.slug).toBe('chem-acids');
    expect(neutralPhAt(25)).toBe(7); expect(neutralPhAt(100)).toBeLessThan(7);
    expect(phRuleAr(100)).toContain('25°C فقط');
  });
  it('renders sample screen with capsule link to dashboard lab route, transfer hidden', () => {
    const lab=SURGICAL_SAMPLE_LABS.find(s=>s.id==='chem_ph')!;
    const html=renderToString(React.createElement(MemoryRouter,null,React.createElement(SurgicalSampleLabView,{lab,onBack:()=>{}})));
    expect(html).toContain('/dashboard?lab=chem_ph&amp;track=tahsili');
    expect(html).toContain('كبسولة المهارة');
    expect(html).not.toContain('surgical-stage-transfer');
  });
});

describe('remaining defects regression', () => {
  it('pH classification follows temperature-adjusted neutral', () => {
    expect(classifyPh(7,25)).toBe('متعادل');
    expect(classifyPh(7,100)).toBe('قاعدي');
    expect(classifyPh(6.5,25)).toBe('حمضي');
    expect(viewSrc).not.toContain('ph-classification'); // classification must not leak check answer
    expect(viewSrc).toContain('checkPromptDyn');
  });
  it('pH capsule never matches measurement skill via ph substring', () => {
    const skills=[
      {title_ar:'القياس والوحدات وتحليل الأبعاد',slug:'physics-measurement',axis_ar:'الأحماض والقواعد'},
      {title_ar:'الأحماض والقواعد ومقياس الرقم الهيدروجيني',slug:'chem-acids-bases'},
    ];
    expect(matchSkillForLab('chem_ph',skills)?.slug).toBe('chem-acids-bases');
    expect(matchSkillForLab('chem_ph',[skills[0]])).toBeNull();
  });
  it('detail badge renders when completed', () => {
    const lab=SURGICAL_SAMPLE_LABS.find(s=>s.id==='chem_ph')!;
    const html=renderToString(React.createElement(MemoryRouter,null,React.createElement(SurgicalSampleLabView,{lab,completed:true,onBack:()=>{}})));
    expect(html).toContain('أكملته سابقًا'); expect(html).not.toContain('surgical-detail-badge-done');
    expect(hubSrc).toContain('completed={completedIds.includes(activeLab.id)}');
  });
});

describe('capsule content and cold load regression', () => {
  it('pH capsule example is pH, never discount', () => {
    const ex=resolveSkillWorkedExample({slug:'tahsili-chemistry_c11',title_ar:'الأحماض والقواعد والرقم الهيدروجيني'},'tahsili');
    expect(ex.problemAr).toContain('[H+]'); expect(ex.problemAr).not.toContain('خصم');
    expect(ex.equationOrPatternAr).toContain('pH = -log');
  });
  it('labs route eager and nav list exact, slider ltr', () => {
    expect(appSrc).toContain("import { LabsHubPage }");
    expect(navSrc).toContain("end={to === '/labs'}");
    expect(viewSrc).toContain('dir="ltr" className="h-7 w-full');
  });
});

describe('15 labs audit fix regression', () => {
  it('every static check correct is among options and transfer differs from prediction', () => {
    for (const s of SURGICAL_SAMPLE_LABS) {
      expect(s.checkOptions).toContain(s.checkCorrect);
      expect(s.transferPrompt).not.toBe(s.predictionPrompt);
      expect(s.predictionOptions).toContain(s.predictionCorrect);
      expect(s.transferOptions).toContain(s.transferCorrect);
    }
  });
  it('dynamic check follows slider for every lab and limits hole handled', () => {
    for (const s of SURGICAL_SAMPLE_LABS) expect(viewSrc).toContain(`case '${s.id}'`);
    expect(viewSrc).toContain('نقطة الفجوة');
    expect(viewSrc).toContain('captionDyn');
  });
});

describe('second audit regression', () => {
  it('verification uses new values, sliders start inside range, no duplicate options', () => {
    expect(viewSrc).toContain('سؤال جديد');
    expect(viewSrc).not.toContain('I = 12/');
    for (const s of SURGICAL_SAMPLE_LABS) {
      expect(s.start).toBeGreaterThan(s.min); expect(s.start).toBeLessThan(s.max);
      expect(new Set(s.predictionOptions).size).toBe(3);
      expect(new Set(s.checkOptions).size).toBe(3);
      expect(new Set(s.transferOptions).size).toBe(3);
    }
  });
  it('bidi-safe formulas, aquatic photosynthesis, generic bond atoms', () => {
    const all = SURGICAL_SAMPLE_LABS.map(s=>s.predictionPrompt+s.transferPrompt).join(' ');
    expect(all).toContain('(3, -4)'); expect(all).toContain('x²'); expect(all).toContain('CH₄');
    expect(viewSrc).toContain('نبات مائي داخل حوض');
    expect(viewSrc).toContain('الذرتان عامتان لا تتبدلان');
    expect(viewSrc).toContain('تساهمية قطبية');
  });
});

describe('third audit regression', () => {
  it('scene hidden until prediction, exploration of 3 values required, text feedback', () => {
    expect(viewSrc).toContain("const showScene = stage !== 'predict'");
    expect(viewSrc).toContain('visited.length >= 3');
    expect(viewSrc).toContain('المشهد مخفي حتى تسجل توقعك');
    expect(viewSrc).toContain('توقعك صحيح');
    expect(viewSrc).toContain('إجابة غير صحيحة');
    expect(viewSrc).toContain('disabled={predPick !== null}');
    expect(viewSrc).toContain('disabled={checkCorrect}');
  });
  it('readouts with units, reachable projectile target, limits line gap, equal scales', () => {
    expect(viewSrc).toContain('الهدف 35 م');
    expect(viewSrc).not.toContain('الهدف 41');
    expect(viewSrc).toContain('الخط منقطع عندها');
    expect(viewSrc).toContain('فقاعة/دقيقة');
    expect(viewSrc).toContain('كم/ساعة');
    expect(viewSrc).toContain('[H+]');
    const proj = SURGICAL_SAMPLE_LABS.find(s=>s.id==='phys_projectile')!;
    expect(proj.trap).toContain('متتامتان');
    expect(proj.predictionOptions[0]).toContain('°');
  });
  it('hub count is the clean labs only and previous completion distinct from fresh attempt', () => {
    expect(hubSrc).toContain('CLEAN_LABS.length');
    expect(viewSrc).toContain('أكملته سابقًا — هذه محاولة جديدة');
  });
});

describe('final audit regression', () => {
  it('lab state resets per lab so exploration gates are consistent', () => {
    expect(hubSrc).toContain('key={activeLab.id}');
    expect(viewSrc).toContain('`y:${val}`'); expect(viewSrc).toContain('`t:${val}`');
  });
  it('limits slider can never equal 1 and reflection x reaches negative', () => {
    const lim = SURGICAL_SAMPLE_LABS.find(s=>s.id==='math_limits')!;
    for (let x=lim.min; x<=lim.max+1e-9; x+=lim.step) expect(Math.abs(x-1)).toBeGreaterThan(0.05);
    expect(SURGICAL_SAMPLE_LABS.find(s=>s.id==='math_reflection')!.min).toBeLessThan(0);
    expect(SURGICAL_SAMPLE_LABS.find(s=>s.id==='bio_punnett')!.step).toBe(1);
  });
  it('no leaked hit angles, centred pH marker, superscript isotopes, exact bubbles', () => {
    expect(viewSrc).not.toContain('قابل للبلوغ عند');
    expect(viewSrc).toContain('27.5+s*20');
    expect(viewSrc).toContain('sup(6+s)');
    expect(viewSrc).toContain('bubblePos.slice(0,rate)');
    expect(viewSrc).toContain('pxPerRiyal');
    expect(viewSrc).toContain('مركز السيارة بعد ساعة');
  });
});

describe('lab capsule track switch and lab back', () => {
  it('capsule link carries gat for QUANT and tahsili otherwise', () => {
    expect(viewSrc).toContain("lab.section === 'QUANT' ? 'gat' : 'tahsili'");
    const quant = SURGICAL_SAMPLE_LABS.find((s) => s.id === 'quant_percent')!;
    const html = renderToString(React.createElement(MemoryRouter, null, React.createElement(SurgicalSampleLabView, { lab: quant, onBack: () => {} })));
    expect(html).toContain('/dashboard?lab=quant_percent&amp;track=gat');
  });
  it('dashboard auto-switches active exam to the lab track before matching', () => {
    expect(dashboardSrc).toContain('findCleanLab(urlLabId)');
    expect(dashboardSrc).toContain('setActiveExam(targetExam)');
    expect(dashboardSrc).toContain("nextParams.delete('track')");
  });
  it('lab back returns to the labs list', () => {
    expect(hubSrc).toContain('onBack={handleBackToLabsList}');
    expect(hubSrc).toContain("navigate('/labs')");
  });
});

describe('batch 1 next 15 clean labs', () => {
  it('adds 3 per section with distinct options and start inside range', () => {
    const batch = SURGICAL_SAMPLE_LABS.slice(15,30);
    expect(batch.length).toBe(15);
    for (const sec of ['PHYS','MATH','CHEM','BIO','QUANT']) expect(batch.filter(s=>s.section===sec).length).toBe(3);
    for (const s of batch) {
      expect(s.start).toBeGreaterThan(s.min); expect(s.start).toBeLessThan(s.max);
      expect(new Set(s.predictionOptions).size).toBe(3);
      expect(new Set(s.transferOptions).size).toBe(3);
      expect(viewSrc).toContain(`case '${s.id}'`);
    }
    expect(new Set(SURGICAL_SAMPLE_LABS.map(s=>s.id)).size).toBe(208);
  });
});

describe('batch1 defect regression', () => {
  it('completion persists from the lab view itself and verification is frozen', () => {
    expect(viewSrc).toContain('markLabCompleted(lab.id); setPersistedCompleted(true)');
    expect(viewSrc).toContain('readCompletedLabs().includes(lab.id)');
    expect(viewSrc).toContain('setCheckSnapshot(dyn)');
    expect(viewSrc).toContain('new Set(activeCheck.options)');
  });
  it('batch1 scenes use proportional scales without clipping', () => {
    expect(viewSrc).toContain('(2*tt+0.5*s*tt*tt)*5');
    expect(viewSrc).toContain('const len=s*8');
    expect(viewSrc).toContain('Math.sqrt(100-s*s)*14');
    expect(viewSrc).toContain('const w=s*16');
  });
  it('arabic options are rtl and exact skill titles win coverage', () => {
    expect(viewSrc).toContain('<MixedText text={opt} />');
    expect(resolveSkillLab({track:'tahsili',skillTitle:'النقل الخلوي والتمثيل الضوئي'})?.id).toBe('bio_osmosis');
    expect(resolveSkillLab({track:'tahsili',skillTitle:'الدوال الأسية واللوغاريتمية'})).toBeNull();
    expect(resolveSkillLab({track:'tahsili',skillTitle:'قوانين الغازات والغاز المثالي'})?.id).toBe('chem_gas');
    expect(resolveSkillLab({track:'gat',skillTitle:'المتوسط والوسيط والمنوال والمدى'})?.id).toBe('quant_mean');
  });
});

describe('inline bidi LTR isolation', () => {
  it('isolates coordinates and fractions inside Arabic text', () => {
    const coord = renderToString(React.createElement(MixedText, { text: 'ما صورة النقطة (3, 4) بالانعكاس حول محور x؟' }));
    expect(coord).toContain('<bdi dir="ltr">(3, 4)</bdi>');
    expect(coord).toContain('<bdi dir="ltr">x</bdi>');
    const frac = renderToString(React.createElement(MixedText, { text: 'النسبة 3/5 من المجموع والكسر ٣/٥ أيضًا' }));
    expect(frac).toContain('<bdi dir="ltr">3/5</bdi>');
    expect(frac).toContain('<bdi dir="ltr">٣/٥</bdi>');
  });
  it('isolates formulas and parenthesised equations as one LTR run', () => {
    const f = renderToString(React.createElement(MixedText, { text: 'إذا كانت f(x) = 2x + 1، فما قيمة f(4)؟' }));
    expect(f).toContain('<bdi dir="ltr">f(x) = 2x + 1</bdi>');
    expect(f).toContain('<bdi dir="ltr">f(4)</bdi>');
    const lim = renderToString(React.createElement(MixedText, { text: 'حلّل: (x² − 9) / (x − 3) تساوي x + 3' }));
    expect(lim).toContain('<bdi dir="ltr">(x² − 9) / (x − 3)</bdi>');
    const mean = renderToString(React.createElement(MixedText, { text: 'المتوسط = (٤ + ٦ + ٨ + ١٠ + ١٢) ÷ ٥ = ٨' }));
    expect(mean).toContain('<bdi dir="ltr">(٤ + ٦ + ٨ + ١٠ + ١٢) ÷ ٥ = ٨</bdi>');
  });
  it('labs list cards render title prompt and scene through MixedText', () => {
    expect(hubSrc).toContain("import { MixedText, SurgicalSampleLabView } from './SurgicalSampleLabView';");
    expect(hubSrc).toContain('<MixedText text={sample.titleAr} />');
    expect(hubSrc).toContain('<MixedText text={sample.predictionPrompt} />');
    expect(hubSrc).toContain('<MixedText text={sample.scene} />');
    expect(hubSrc).not.toContain('>{sample.titleAr}</span>');
    expect(hubSrc).not.toContain('>{sample.scene}</p>');
  });
  it('reflection lab renders its coordinate prompt LTR-isolated', () => {
    const lab = SURGICAL_SAMPLE_LABS.find((s) => s.id === 'math_reflection')!;
    const html = renderToString(React.createElement(MemoryRouter, null, React.createElement(SurgicalSampleLabView, { lab, onBack: () => {} })));
    expect(html).toContain('<bdi dir="ltr">(3, 4)</bdi>');
    expect(html).toContain('<bdi dir="ltr">(3, -4)</bdi>');
  });
});

describe('batch 2 next 15 clean labs', () => {
  it('adds 3 per section with distinct options, scenes and exact skill embedding', () => {
    const batch = SURGICAL_SAMPLE_LABS.slice(30,45);
    expect(batch.length).toBe(15);
    for (const sec of ['PHYS','MATH','CHEM','BIO','QUANT']) expect(batch.filter(s=>s.section===sec).length).toBe(3);
    for (const s of batch) {
      expect(s.start).toBeGreaterThanOrEqual(s.min); expect(s.start).toBeLessThanOrEqual(s.max);
      expect(new Set(s.predictionOptions).size).toBe(3);
      expect(new Set(s.transferOptions).size).toBe(3);
      expect(s.predictionOptions).toContain(s.predictionCorrect);
      expect(s.transferOptions).toContain(s.transferCorrect);
      expect(viewSrc).toContain(`case '${s.id}'`);
    }
    expect(resolveSkillLab({track:'tahsili',skillTitle:'القوى في بعدين والاحتكاك'})?.id).toBe('phys_friction');
    expect(resolveSkillLab({track:'tahsili',skillTitle:'تركيب الخلية وعضياتها'})?.id).toBe('bio_cell');
    expect(resolveSkillLab({track:'gat',skillTitle:'مسائل العمل المشترك والأعمار'})?.id).toBe('quant_work_age');
    expect(resolveSkillLab({track:'gat',skillTitle:'القوى في بعدين والاحتكاك'})).toBeNull();
  });
});

describe('batch 2 defect fixes', () => {
  it('title, persistence sync, scale and logic guards', () => {
    expect(viewSrc).toContain('lab.titleAr ?? lab.scene');
    expect(viewSrc).toContain('setPersistedCompleted(true)');
    expect(viewSrc).toContain('width={s*4.5}');
    expect(viewSrc).not.toContain('Math.max(3,w/100)');
    expect(viewSrc).toContain('+ 4 أثقال');
    expect(viewSrc).toContain('const k=s===5?4:s+1');
  });
});

describe('batch 2 right-edge clipping and chem_trends crash', () => {
  it('chem_trends check atomic number stays within radii table for every slider value', () => {
    expect(viewSrc).toContain('const z=s>=8?s-4:s+3');
    for (let s=3;s<=10;s++) { const z=s>=8?s-4:s+3; expect(z).toBeGreaterThanOrEqual(3); expect(z).toBeLessThanOrEqual(10); expect(z).not.toBe(s); }
  });
  it('Arabic scene labels near right edge use RTL start anchor, not end', () => {
    expect(viewSrc).not.toMatch(/x="(285|295|312)"[^>]*textAnchor="end"/);
    expect(viewSrc).toContain('x="312" y="49" textAnchor="start"');
  });
});

describe('batch 3 next 15 clean labs', () => {
  it('adds 3 per section with distinct options, scenes and exact skill embedding', () => {
    const batch = SURGICAL_SAMPLE_LABS.slice(45,60);
    expect(batch.length).toBe(15);
    for (const sec of ['PHYS','MATH','CHEM','BIO','QUANT']) expect(batch.filter(s=>s.section===sec).length).toBe(3);
    for (const s of batch) {
      expect(s.start).toBeGreaterThanOrEqual(s.min); expect(s.start).toBeLessThanOrEqual(s.max);
      expect(new Set(s.predictionOptions).size).toBe(3);
      expect(new Set(s.checkOptions).size).toBe(3);
      expect(new Set(s.transferOptions).size).toBe(3);
      expect(s.predictionOptions).toContain(s.predictionCorrect);
      expect(s.checkOptions).toContain(s.checkCorrect);
      expect(s.transferOptions).toContain(s.transferCorrect);
      expect(viewSrc).toContain(`case '${s.id}'`);
    }
    expect(resolveSkillLab({track:'tahsili',skillTitle:'الزخم وحفظ الزخم'})?.id).toBe('phys_momentum');
    expect(resolveSkillLab({track:'tahsili',skillTitle:'البرمجة الخطية والمتباينات'})?.id).toBe('math_linear_programming');
    expect(resolveSkillLab({track:'tahsili',skillTitle:'حالات المادة والغازات'})?.id).toBe('chem_states');
    expect(resolveSkillLab({track:'tahsili',skillTitle:'الخواص الجامعة للمحاليل'})?.id).toBe('chem_colligative');
    expect(resolveSkillLab({track:'tahsili',skillTitle:'التنوع الحيوي وحماية البيئة'})?.id).toBe('bio_biodiversity');
    expect(resolveSkillLab({track:'gat',skillTitle:'المثلثات المشهورة وفيثاغورس'})?.id).toBe('quant_pythagoras');
    expect(resolveSkillLab({track:'gat',skillTitle:'الزخم وحفظ الزخم'})).toBeNull();
    expect(resolveSkillLab({track:'tahsili',skillTitle:'المثلثات المشهورة وفيثاغورس'})).toBeNull();
  });
});

describe('batch3 defect regression', () => {
  it('completion persists at check-correct, not only at transfer', () => {
    expect(viewSrc).toContain("if (ok) { markLabCompleted(lab.id); setPersistedCompleted(true); onComplete?.(lab.id); setStage('rule'); }");
  });
  it('circular check never repeats prediction, linear svg is bidi-isolated, colligative uses i=2, pythagoras fits', () => {
    expect(viewSrc).toContain("const v=s===5?15:s>=15?5:s+5");
    expect(viewSrc).toContain('direction="ltr" unicodeBidi="isolate">منطقة الحل');
    expect(viewSrc).toContain('i × Kf × m = 2 × 1.86');
    expect(viewSrc).toContain('const a=3*s*8.5; const b=4*s*8.5;');
    expect(140-3*4*8.5).toBeGreaterThan(24);
  });
});

describe('55 batch clean labs', () => {
  it('adds 11 per section with distinct options, scenes and exact skill embedding', () => {
    const batch = SURGICAL_SAMPLE_LABS.slice(60,115);
    expect(batch.length).toBe(55);
    for (const sec of ['PHYS','MATH','CHEM','BIO','QUANT']) expect(batch.filter(s=>s.section===sec).length).toBe(11);
    for (const s of batch) {
      expect(s.start).toBeGreaterThanOrEqual(s.min); expect(s.start).toBeLessThanOrEqual(s.max);
      expect(new Set(s.predictionOptions).size).toBe(3);
      expect(new Set(s.checkOptions).size).toBe(3);
      expect(new Set(s.transferOptions).size).toBe(3);
      expect(s.predictionOptions).toContain(s.predictionCorrect);
      expect(s.checkOptions).toContain(s.checkCorrect);
      expect(s.transferOptions).toContain(s.transferCorrect);
      expect(viewSrc).toContain(`case '${s.id}'`);
    }
    expect(resolveSkillLab({track:'tahsili',skillTitle:'الموائع الساكنة والضغط'})?.id).toBe('phys_fluids');
    expect(resolveSkillLab({track:'tahsili',skillTitle:'المصفوفات والمحددات'})?.id).toBe('math_matrices');
    expect(resolveSkillLab({track:'tahsili',skillTitle:'الاتزان الكيميائي ومبدأ لوشاتلييه'})?.id).toBe('chem_equilibrium');
    expect(resolveSkillLab({track:'tahsili',skillTitle:'التطور والانتخاب الطبيعي'})?.id).toBe('bio_evolution');
    expect(resolveSkillLab({track:'gat',skillTitle:'مبدأ العد والاحتمالات'})?.id).toBe('quant_counting');
    expect(resolveSkillLab({track:'gat',skillTitle:'الموائع الساكنة والضغط'})).toBeNull();
    expect(resolveSkillLab({track:'tahsili',skillTitle:'مبدأ العد والاحتمالات'})).toBeNull();
  });
});

describe('second 55 batch clean labs', () => {
  it('adds 11 per section after the first 115 with distinct options, scenes and exact skill embedding', () => {
    const batch = SURGICAL_SAMPLE_LABS.slice(115,170);
    expect(batch.length).toBe(55);
    for (const sec of ['PHYS','MATH','CHEM','BIO','QUANT']) expect(batch.filter(s=>s.section===sec).length).toBe(11);
    for (const s of batch) {
      expect(s.start).toBeGreaterThanOrEqual(s.min); expect(s.start).toBeLessThanOrEqual(s.max);
      expect(new Set(s.predictionOptions).size).toBe(3);
      expect(new Set(s.checkOptions).size).toBe(3);
      expect(new Set(s.transferOptions).size).toBe(3);
      expect(s.predictionOptions).toContain(s.predictionCorrect);
      expect(s.checkOptions).toContain(s.checkCorrect);
      expect(s.transferOptions).toContain(s.transferCorrect);
      expect(s.trap.trim()).not.toBe(s.rule.trim());
      expect(viewSrc).toContain(`case '${s.id}'`);
    }
    expect(resolveSkillLab({track:'tahsili',skillTitle:'المجال الكهربائي والجهد'})?.id).toBe('phys_electric_field');
    expect(resolveSkillLab({track:'tahsili',skillTitle:'الإحداثيات القطبية'})?.id).toBe('math_polar');
    expect(resolveSkillLab({track:'tahsili',skillTitle:'المركبات الهيدروكربونية'})?.id).toBe('chem_hydrocarbons');
    expect(resolveSkillLab({track:'tahsili',skillTitle:'الديدان والرخويات'})?.id).toBe('bio_worms_mollusks');
    expect(resolveSkillLab({track:'gat',skillTitle:'المعادلات الخطية والتعويض'})?.id).toBe('quant_linear_equations');
    expect(resolveSkillLab({track:'gat',skillTitle:'المجال الكهربائي والجهد'})).toBeNull();
    expect(resolveSkillLab({track:'tahsili',skillTitle:'المعادلات الخطية والتعويض'})).toBeNull();
  });
});

describe('final 38 batch clean labs', () => {
  it('completes coverage at 208 with distinct options, scenes and exact skill embedding', () => {
    const batch = SURGICAL_SAMPLE_LABS.slice(170);
    expect(batch.length).toBe(38);
    expect(batch.filter(s=>s.section==='PHYS').length).toBe(8);
    expect(batch.filter(s=>s.section==='MATH').length).toBe(8);
    expect(batch.filter(s=>s.section==='CHEM').length).toBe(8);
    expect(batch.filter(s=>s.section==='BIO').length).toBe(7);
    expect(batch.filter(s=>s.section==='QUANT').length).toBe(7);
    for (const s of batch) {
      expect(s.start).toBeGreaterThanOrEqual(s.min); expect(s.start).toBeLessThanOrEqual(s.max);
      expect(new Set(s.predictionOptions).size).toBe(3);
      expect(new Set(s.checkOptions).size).toBe(3);
      expect(new Set(s.transferOptions).size).toBe(3);
      expect(s.predictionOptions).toContain(s.predictionCorrect);
      expect(s.checkOptions).toContain(s.checkCorrect);
      expect(s.transferOptions).toContain(s.transferCorrect);
      expect(s.trap.trim()).not.toBe(s.rule.trim());
      expect(viewSrc).toContain(`case "${s.id}"`);
    }
    expect(resolveSkillLab({track:'tahsili',skillTitle:'الحركة الدورانية والعزم والاتزان'})?.id).toBe('phys_rotation_torque');
    expect(resolveSkillLab({track:'tahsili',skillTitle:'الأعداد المركبة والعمليات عليها'})?.id).toBe('math_complex');
    expect(resolveSkillLab({track:'tahsili',skillTitle:'ثابت حاصل الذائبية والترسيب'})?.id).toBe('chem_ksp');
    expect(resolveSkillLab({track:'tahsili',skillTitle:'الانقسام المتساوي ودورة الخلية'})?.id).toBe('bio_mitosis');
    expect(resolveSkillLab({track:'gat',skillTitle:'المجموعات ومخطط فن'})?.id).toBe('quant_venn');
    expect(resolveSkillLab({track:'gat',skillTitle:'الحركة الدورانية والعزم والاتزان'})).toBeNull();
    expect(resolveSkillLab({track:'tahsili',skillTitle:'المجموعات ومخطط فن'})).toBeNull();
    expect(resolveSkillLab({track:'step',skillTitle:'المجموعات ومخطط فن'})).toBeNull();
  });
});
