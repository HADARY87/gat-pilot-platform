import type { FetchFn } from '../connectors/youtubeConnector';
import { renderFigureSvg } from '../diagramRenderer';
import { computeStemSimilarity } from '../mimicryExtractor';
import { normalizeRawItem } from '../normalizer';
import { classifySkillWithEvidence } from '../skillClassifier';
import type { FigureSpec, OptionKey, QuestionCard, RawIntakeItem } from '../types';
import { safeFetch } from './resilientFetch';

export interface SiblingGenerationOptions {
  seedIndex: number;
  maxAttempts?: number;
  similarityThreshold?: number;
  minSkillConfidence?: number;
  sectionHint?: string;
  env?: Record<string, string | undefined>;
  fetchFn?: FetchFn;
  forceStemForTest?: (attempt: number) => string | undefined;
}

export interface SiblingGenerationResult {
  card: QuestionCard;
  attempts: number;
  similarityToSource: number;
  generatorMode: 'deterministic' | 'gemini_llm' | 'unmapped';
  status: 'generated_ready' | 'quarantined';
  quarantineReasons: string[];
  warnings: string[];
}

interface GeneratedBlueprint {
  stem: string;
  options: Record<OptionKey, string>;
  answer: OptionKey;
  explanation: string;
  triggerHint: string;
  distractorMap: Partial<Record<OptionKey, string>>;
  figureSpec?: FigureSpec | null;
  calcSpec?: RawIntakeItem['calcSpec'];
  grade: 10 | 11 | 12;
  subject: RawIntakeItem['subjectHint'];
}

const CONTEXT_ACTORS = ['سلمان', 'نورة', 'خالد', 'ليان', 'طارق', 'سارة'];
const PHYSICS_LAB_SETTINGS = ['مختبر المدرسة', 'تجربة عملية', 'نشاط صفي', 'مشروع علمي'];

function pick<T>(arr: ReadonlyArray<T>, idx: number): T {
  return arr[Math.abs(idx) % arr.length];
}

function generateDeterministicBlueprint(
  skillSlug: string,
  seed: number,
  attempt: number
): GeneratedBlueprint | null {
  const n = seed + attempt * 7;
  const actor = pick(CONTEXT_ACTORS, n);
  const setting = pick(PHYSICS_LAB_SETTINGS, n + 1);

  switch (skillSlug) {
    case 'phys_11_09': {
      const f = 3 + (n % 6);
      const lambda = 2 + ((n + 1) % 4);
      const v = f * lambda;
      const amp = 2 + (n % 5);
      const withFigure = n % 2 === 0;
      return {
        subject: 'physics',
        grade: 11,
        stem: withFigure
          ? `في الشكل المجاور أثناء ${setting}، رصد ${actor} موجة جيبية سعتها $${amp}$ سم وطولها الموجي $${lambda}$ م وترددها $${f}$ هرتز؛ احسب سرعة انتشار الموجة.`
          : `أثناء ${setting}، قاس ${actor} موجة مستعرضة ترددها $${f}$ هرتز وطولها الموجي $${lambda}$ م، ما سرعة انتشار هذه الموجة؟`,
        options: {
          A: `$${v}$ م/ث`,
          B: `$${f + lambda}$ م/ث`,
          C: `$${Number((f / lambda).toFixed(2))}$ م/ث`,
          D: `$${Number((lambda / f).toFixed(2))}$ م/ث`,
        },
        answer: 'A',
        explanation: `نطبق قانون سرعة الموجة: $v = f \\lambda = ${f} \\times ${lambda} = ${v}$ م/ث.`,
        triggerHint: 'سرعة الموجة تساوي حاصل ضرب التردد في الطول الموجي (لا تجمع ولا تقسم).',
        distractorMap: {
          B: 'فخ الجمع: جمع التردد مع الطول الموجي بدلاً من ضربهما.',
          C: 'فخ القسمة: قسمة التردد على الطول الموجي.',
          D: 'فخ عكس القانون: قسمة الطول الموجي على التردد.',
        },
        figureSpec: withFigure
          ? { kind: 'sine_wave', title: 'Wave Speed Lab', amplitude: amp, wavelength: lambda, unitX: 'm', unitY: 'cm' }
          : null,
        calcSpec: { formula: 'product', operands: [f, lambda] },
      };
    }

    case 'phys_11_10': {
      const lambda = 0.4 * (1 + (n % 4));
      const cleanLambda = Number(lambda.toFixed(1));
      const pipeLen = Number((cleanLambda / 4).toFixed(2));
      return {
        subject: 'physics',
        grade: 11,
        stem: `في ${setting} عن الصوت والرنين في عمود هوائي مغلق، استخدم ${actor} شوكة رنانة تنتج موجة صوتية طولها الموجي $${cleanLambda}$ م، ما أقصر طول للعمود يحدث رنيناً؟`,
        options: {
          A: `$${cleanLambda}$ م`,
          B: `$${pipeLen}$ م`,
          C: `$${Number((cleanLambda / 2).toFixed(2))}$ م`,
          D: `$${Number((cleanLambda * 2).toFixed(1))}$ م`,
        },
        answer: 'B',
        explanation: `في العمود الهوائي المغلق يحدث الرنين الأول عند $L = \\frac{\\lambda}{4} = \\frac{${cleanLambda}}{4} = ${pipeLen}$ م.`,
        triggerHint: 'أقصر عمود مغلق يساوي ربع الطول الموجي، بينما المفتوح يساوي نصفه.',
        distractorMap: {
          A: 'فخ المساواة: افتراض طول العمود مساوياً لطول موجي كامل.',
          C: 'فخ العمود المفتوح: استخدام نصف الطول الموجي بدلاً من الربع.',
          D: 'فخ المضاعفة: ضرب الطول الموجي في 2.',
        },
        calcSpec: { formula: 'quotient', operands: [cleanLambda, 4] },
      };
    }

    case 'phys_12_01': {
      const dFactor = 2 + (n % 3);
      const initialLux = 36 * (1 + (n % 2));
      const newLux = Number((initialLux / (dFactor * dFactor)).toFixed(2));
      return {
        subject: 'physics',
        grade: 12,
        stem: `قاس ${actor} شدة الاستضاءة للضوء على شاشة فوجدها $${initialLux}$ لوكس؛ إذا أُبعد المصدر الضوئي إلى $${dFactor}$ أمثال المسافة الأصلية، فكم تصبح شدة الاستضاءة؟`,
        options: {
          A: `$${Number((initialLux / dFactor).toFixed(2))}$ لوكس`,
          B: `$${initialLux * dFactor}$ لوكس`,
          C: `$${newLux}$ لوكس`,
          D: `$${initialLux}$ لوكس`,
        },
        answer: 'C',
        explanation: `تتناسب شدة الاستضاءة عكسياً مع مربع المسافة: $E_2 = \\frac{${initialLux}}{${dFactor}^2} = ${newLux}$ لوكس.`,
        triggerHint: 'لا تنسَ تربيع عامل المسافة في قانون التربيع العكسي للضوء.',
        distractorMap: {
          A: 'فخ نسيان التربيع: القسمة على المسافة دون تربيعها.',
          B: 'فخ التناسب الطردي: ضرب الاستضاءة في المسافة.',
          D: 'فخ الثبات: افتراض عدم تأثر الاستضاءة بالمسافة.',
        },
        calcSpec: { formula: 'quotient', operands: [initialLux, dFactor * dFactor] },
      };
    }

    case 'phys_12_02': {
      const r = 12 + (n % 5) * 4;
      const f = r / 2;
      const inc = 25 + (n % 5) * 5;
      return {
        subject: 'physics',
        grade: 12,
        stem: `في الشكل المجاور لمرآة كروية مقعرة نصف قطر تكورها $${r}$ سم، اختبر ${actor} الانعكاس عليها في ${setting}؛ ما مقدار البعد البؤري لهذه المرآة؟`,
        options: {
          A: `$${f}$ سم`,
          B: `$${r * 2}$ سم`,
          C: `$${r}$ سم`,
          D: `$${r / 4}$ سم`,
        },
        answer: 'A',
        explanation: `البعد البؤري للمرآة الكروية يساوي نصف نصف قطر التكور: $f = \\frac{R}{2} = \\frac{${r}}{2} = ${f}$ سم.`,
        triggerHint: 'تذكّر دائماً أن $f = R/2$ وليس ضعف نصف قطر التكور.',
        distractorMap: {
          B: 'فخ الضرب في 2: مضاعفة نصف قطر التكور بدلاً من تنصيفه.',
          C: 'فخ المساواة: الخلط بين البعد البؤري ونصف قطر التكور.',
          D: 'فخ القسمة على 4: تنصيف القيمة مرتين.',
        },
        figureSpec: { kind: 'mirror_reflection', title: 'Spherical Mirror Lab', mirrorType: 'concave', incidenceAngleDeg: inc, focalLength: f },
        calcSpec: { formula: 'mirror_focal', operands: [r] },
      };
    }

    case 'phys_12_03': {
      const vSpeed = 15 + (n % 3) * 5; // in 10^7 m/s scale -> use c=30
      const indexVal = Number((30 / vSpeed).toFixed(2));
      return {
        subject: 'physics',
        grade: 12,
        stem: `في تجربة انكسار الضوء وقانون سنل، وجد ${actor} أن سرعة الضوء في وسط شفاف تساوي $${vSpeed} \\times 10^7$ م/ث (وسرعته في الفراغ $30 \\times 10^7$ م/ث)، ما معامل الانكسار للوسط؟`,
        options: {
          A: `$${Number((vSpeed / 30).toFixed(2))}$`,
          B: `$${indexVal}$`,
          C: `$${30 - vSpeed}$`,
          D: `$${30 + vSpeed}$`,
        },
        answer: 'B',
        explanation: `معامل الانكسار $n = \\frac{c}{v} = \\frac{30}{${vSpeed}} = ${indexVal}$.`,
        triggerHint: 'معامل الانكسار دائماً أكبر من أو يساوي 1 لأن $c$ في البسط.',
        distractorMap: {
          A: 'فخ قلب الكسر: وضع سرعة الوسط في البسط بدلاً من سرعة الفراغ.',
          C: 'فخ الطرح: طرح السرعتين بدلاً من قسمتهما.',
          D: 'فخ الجمع: جمع السرعتين.',
        },
        calcSpec: { formula: 'quotient', operands: [30, vSpeed] },
      };
    }

    case 'phys_12_04': {
      const f = 10 + (n % 3) * 5;
      const doVal = f * 2;
      const diVal = (f * doVal) / (doVal - f);
      return {
        subject: 'physics',
        grade: 12,
        stem: `في الشكل المجاور لعدسة محدبة بعدها البؤري $${f}$ سم، وضع ${actor} جسماً على بعد $${doVal}$ سم منها في ${setting}؛ على أي بعد تتكون الصورة الحقيقية؟`,
        options: {
          A: `$${f}$ سم`,
          B: `$${f / 2}$ سم`,
          C: `$${diVal}$ سم`,
          D: `$${doVal + f}$ سم`,
        },
        answer: 'C',
        explanation: `بتطبيق معادلة العدسة الرقيقة $d_i = \\frac{f d_o}{d_o - f} = \\frac{${f} \\times ${doVal}}{${doVal} - ${f}} = ${diVal}$ سم.`,
        triggerHint: 'عندما يوضع الجسم عند $2f$ تتكون الصورة الحقيقية عند $2f$ في الجهة المقابلة.',
        distractorMap: {
          A: 'فخ البؤرة: افتراض تكون الصورة عند البعد البؤري.',
          B: 'فخ التنصيف: قسمة البعد البؤري على 2.',
          D: 'فخ الجمع: جمع بعد الجسم والبعد البؤري.',
        },
        figureSpec: { kind: 'lens_ray', title: 'Convex Lens Lab', lensType: 'convex', focalLength: f, objectDistance: doVal, unit: 'cm' },
        calcSpec: { formula: 'lens_image', operands: [f, doVal] },
      };
    }

    case 'phys_12_05': {
      const mOrder = 1 + (n % 3);
      const lambda = 400 + (n % 4) * 100;
      const pathDiff = mOrder * lambda;
      return {
        subject: 'physics',
        grade: 12,
        stem: `في تجربة شقي يونج للتداخل والحيود، استخدم ${actor} ضوءاً طوله الموجي $${lambda}$ نانومتر، ما فرق المسار للهدب المضيء ذي الرتبة $m = ${mOrder}$؟`,
        options: {
          A: `$${pathDiff}$ نانومتر`,
          B: `$${lambda + mOrder}$ نانومتر`,
          C: `$${Number((lambda / (mOrder + 1)).toFixed(1))}$ نانومتر`,
          D: `$${pathDiff + lambda / 2}$ نانومتر`,
        },
        answer: 'A',
        explanation: `شرط التداخل البناء في شقي يونج هو $\\Delta L = m \\lambda = ${mOrder} \\times ${lambda} = ${pathDiff}$ نانومتر.`,
        triggerHint: 'التداخل البناء مضاعف صحيح للطول الموجي $m\\lambda$، والهدام $(m+0.5)\\lambda$.',
        distractorMap: {
          B: 'فخ الجمع: جمع الرتبة مع الطول الموجي.',
          C: 'فخ القسمة: قسمة الطول الموجي على الرتبة.',
          D: 'فخ التداخل الهدام: إضافة نصف طول موجي.',
        },
        calcSpec: { formula: 'product', operands: [mOrder, lambda] },
      };
    }

    case 'phys_12_08': {
      const r = 2 + (n % 5);
      const iVal = 2 + ((n + 2) % 4);
      const v = r * iVal;
      return {
        subject: 'physics',
        grade: 12,
        stem: `في الدائرة الكهربائية المجاورة داخل ${setting}، وصل ${actor} بطارية جهدها $${v}$ فولت بمقاومة مقدارها $${r}$ أوم؛ احسب شدة التيار الكهربائي المار في الدائرة.`,
        options: {
          A: `$${v * r}$ أمبير`,
          B: `$${iVal}$ أمبير`,
          C: `$${v - r}$ أمبير`,
          D: `$${v + r}$ أمبير`,
        },
        answer: 'B',
        explanation: `بتطبيق قانون أوم: $I = \\frac{V}{R} = \\frac{${v}}{${r}} = ${iVal}$ أمبير.`,
        triggerHint: 'في قانون أوم التيار يساوي الجهد مقسوماً على المقاومة ($I = V/R$).',
        distractorMap: {
          A: 'فخ الضرب: ضرب الجهد في المقاومة بدلاً من القسمة.',
          C: 'فخ الطرح: طرح المقاومة من الجهد.',
          D: 'فخ الجمع: جمع الجهد والمقاومة.',
        },
        figureSpec: { kind: 'circuit', title: 'Ohm Law Lab', voltageV: v, resistorOhm: r, bulbPowerW: v * iVal, layout: 'series' },
        calcSpec: { formula: 'ohm_current', operands: [v, r] },
      };
    }

    case 'phys_10_02': {
      const t = 2 + (n % 4);
      const v = 3 + ((n + 1) % 5);
      const x = t * v;
      return {
        subject: 'physics',
        grade: 10,
        stem: `من الرسم البياني لمنحنى الموقع والزمن، سجل ${actor} إزاحة جسم مقدرها $${x}$ م خلال زمن $${t}$ ثوانٍ؛ ما السرعة المتوسطة للجسم؟`,
        options: {
          A: `$${v}$ م/ث`,
          B: `$${x * t}$ م/ث`,
          C: `$${x - t}$ م/ث`,
          D: `$${x + t}$ م/ث`,
        },
        answer: 'A',
        explanation: `السرعة المتوسطة تساوي ميل منحنى الموقع والزمن: $v = \\frac{\\Delta x}{\\Delta t} = \\frac{${x}}{${t}} = ${v}$ م/ث.`,
        triggerHint: 'السرعة المتوسطة هي الإزاحة مقسومة على الزمن.',
        distractorMap: {
          B: 'فخ الضرب: ضرب الإزاحة في الزمن.',
          C: 'فخ الطرح: طرح الزمن من الإزاحة.',
          D: 'فخ الجمع: جمع الإزاحة والزمن.',
        },
        figureSpec: {
          kind: 'displacement_time',
          title: 'Motion x-t Graph',
          points: [{ t: 0, x: 0 }, { t: t / 2, x: x / 2 }, { t, x }],
          xLabel: 't (s)',
          yLabel: 'x (m)',
        },
        calcSpec: { formula: 'quotient', operands: [x, t] },
      };
    }

    case 'phys_11_05': {
      const m = 2 * (1 + (n % 4));
      const v = 2 + (n % 4);
      const ke = 0.5 * m * v * v;
      return {
        subject: 'physics',
        grade: 11,
        stem: `في ${setting} عن حفظ الطاقة، يتحرك جسم كتلته $${m}$ كجم بسرعة $${v}$ م/ث؛ احسب الطاقة الحركية للجسم.`,
        options: {
          A: `$${m * v}$ جول`,
          B: `$${m * v * v}$ جول`,
          C: `$${ke}$ جول`,
          D: `$${0.5 * m * v}$ جول`,
        },
        answer: 'C',
        explanation: `الطاقة الحركية $KE = \\frac{1}{2} m v^2 = \\frac{1}{2} \\times ${m} \\times ${v}^2 = ${ke}$ جول.`,
        triggerHint: 'لا تنسَ معامل النصف وتربيع السرعة في قانون الطاقة الحركية.',
        distractorMap: {
          A: 'فخ الزخم: حساب $mv$ بدلاً من الطاقة الحركية.',
          B: 'فخ نسيان النصف: حساب $mv^2$ بدون ضرب في 0.5.',
          D: 'فخ نسيان التربيع: حساب $0.5 m v$ بدون تربيع السرعة.',
        },
        calcSpec: { formula: 'product', operands: [0.5 * m, v * v] },
      };
    }

    case 'quant-percentages': {
      const price = 100 * (2 + (n % 5));
      const pct = 10 + (n % 4) * 5;
      const discount = (price * pct) / 100;
      return {
        subject: 'gat',
        grade: 11,
        stem: `خُفّض سعر جهاز تعليمي اشتراه ${actor} بنسبة مئوية قدرها $${pct}\\%$ من السعر الأصلي البالغ $${price}$ ريال، كم قيمة الخصم بالريال؟`,
        options: {
          A: `$${discount}$ ريال`,
          B: `$${price - discount}$ ريال`,
          C: `$${pct}$ ريال`,
          D: `$${discount * 2}$ ريال`,
        },
        answer: 'A',
        explanation: `قيمة الخصم $= ${price} \\times \\frac{${pct}}{100} = ${discount}$ ريال.`,
        triggerHint: 'فرّق بين المطلوب: قيمة الخصم أم السعر بعد الخصم.',
        distractorMap: {
          B: 'فخ السعر النهائي: حساب السعر بعد الخصم بدلاً من قيمة الخصم.',
          C: 'فخ النسبة المباشرة: أخذ النسبة المئوية كقيمة بالريال.',
          D: 'فخ المضاعفة: مضاعفة مقدار الخصم.',
        },
        calcSpec: { formula: 'percentage', operands: [price, pct] },
      };
    }

    case 'quant-triangles-pythagoras': {
      const k = 1 + (n % 3);
      const a = 3 * k;
      const b = 4 * k;
      const c = 5 * k;
      return {
        subject: 'gat',
        grade: 10,
        stem: `في الشكل المجاور لمثلث قائم الزاوية رسمه ${actor}، طولا ضلعيه القائمين $${a}$ سم و$${b}$ سم؛ احسب طول الوتر باستخدام فيثاغورس.`,
        options: {
          A: `$${a + b}$ سم`,
          B: `$${c}$ سم`,
          C: `$${b - a}$ سم`,
          D: `$${a * b}$ سم`,
        },
        answer: 'B',
        explanation: `بتطبيق فيثاغورس: $c = \\sqrt{${a}^2 + ${b}^2} = ${c}$ سم.`,
        triggerHint: 'ثلاثية فيثاغورس الشهيرة $(3,4,5)$ ومضاعفاتها توفر الوقت.',
        distractorMap: {
          A: 'فخ الجمع: جمع طولي الضلعين القائمين.',
          C: 'فخ الطرح: طرح الضلعين القائمين.',
          D: 'فخ الضرب: ضرب الضلعين القائمين.',
        },
        figureSpec: { kind: 'geometry_triangle', title: 'Pythagoras Triangle', sideA: a, sideB: b, sideC: c, rightAngle: true, unit: 'cm' },
        calcSpec: { formula: 'product', operands: [5, k] },
      };
    }

    case 'step-grammar-core': {
      return {
        subject: 'step',
        grade: 12,
        stem: `Choose the correct verb tense in this conditional clause: If ${actor === 'نورة' ? 'Noura' : 'Salman'} had reviewed the notes, the exam ___ been easier.`,
        options: { A: 'would have', B: 'will have', C: 'has', D: 'had' },
        answer: 'A',
        explanation: 'Third conditional requires "had + past participle" in the if-clause and "would have + past participle" in the main clause.',
        triggerHint: 'Match past perfect in the if-clause with "would have" in the result clause.',
        distractorMap: {
          B: 'Future perfect mismatch with past conditional.',
          C: 'Present perfect does not complete third conditional.',
          D: 'Repeating past perfect in the result clause.',
        },
      };
    }

    default:
      return null;
  }
}

const PHYSICS_SKILL_ROTATION = [
  'phys_11_09',
  'phys_11_10',
  'phys_12_01',
  'phys_12_02',
  'phys_12_03',
  'phys_12_04',
  'phys_12_05',
  'phys_12_08',
  'phys_10_02',
  'phys_11_05',
];

async function generateViaGeminiLlm(
  sourceItem: RawIntakeItem,
  skillSlug: string,
  apiKey: string,
  fetchFn?: FetchFn
): Promise<GeneratedBlueprint | null> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
  const prompt = `Create ONE original Saudi exam MCQ sibling in Arabic (or English for STEP) for skill "${skillSlug}" inspired only by the pattern of: "${sourceItem.stem}". Return JSON with keys: stem, options {A,B,C,D}, answer, explanation, triggerHint, distractorMap.`;

  const res = await safeFetch(url, {
    fetchFn: fetchFn
      ? (u) => fetchFn(u)
      : (u, init) =>
          globalThis.fetch(u, {
            ...init,
            method: 'POST',
            headers: { ...(init?.headers ?? {}), 'Content-Type': 'application/json' },
            body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
          }),
    retries: 1,
    timeoutMs: 10_000,
  });

  if (!res.ok) return null;
  try {
    const data = (await res.response.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return null;
    const parsed = JSON.parse(jsonMatch[0]) as Partial<GeneratedBlueprint>;
    if (!parsed.stem || !parsed.options || !parsed.answer) return null;
    return {
      stem: parsed.stem,
      options: parsed.options as Record<OptionKey, string>,
      answer: parsed.answer,
      explanation: parsed.explanation ?? 'شرح المسألة.',
      triggerHint: parsed.triggerHint ?? 'تلميح سريع.',
      distractorMap: parsed.distractorMap ?? {},
      grade: parsed.grade ?? 12,
      subject: parsed.subject ?? sourceItem.subjectHint ?? 'biology',
    };
  } catch {
    return null;
  }
}

export async function generateOriginalSiblingWithRetry(
  sourceItem: RawIntakeItem,
  options: SiblingGenerationOptions
): Promise<SiblingGenerationResult> {
  const maxAttempts = options.maxAttempts ?? 3;
  const similarityThreshold = options.similarityThreshold ?? 0.72;
  const minSkillConfidence = options.minSkillConfidence ?? 0.65;
  const env = options.env ?? process.env;
  const geminiKey = env.GEMINI_API_KEY?.trim() ?? '';
  const warnings: string[] = [];

  const initialClass = classifySkillWithEvidence(sourceItem);
  let targetSkill = initialClass.skillSlug;
  if (targetSkill === 'unclassified' && options.sectionHint === 'physics') {
    targetSkill = pick(PHYSICS_SKILL_ROTATION, options.seedIndex);
  }

  let bestCard: QuestionCard | null = null;
  let bestSimilarity = 1;
  let generatorMode: SiblingGenerationResult['generatorMode'] = 'unmapped';
  let attempts = 0;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    attempts = attempt + 1;
    let blueprint = generateDeterministicBlueprint(targetSkill, options.seedIndex, attempt);

    if (blueprint) {
      generatorMode = 'deterministic';
    } else if (geminiKey) {
      blueprint = await generateViaGeminiLlm(sourceItem, targetSkill, geminiKey, options.fetchFn);
      if (blueprint) generatorMode = 'gemini_llm';
    } else {
      if (attempt === 0) {
        warnings.push(
          `GEMINI_API_KEY is not set; deterministic-only mode cannot generate non-calculable skill '${targetSkill}'.`
        );
      }
      break;
    }

    if (!blueprint) break;

    const overriddenStem = options.forceStemForTest?.(attempt);
    const candidateStem = overriddenStem ?? blueprint.stem;
    const sim = computeStemSimilarity(sourceItem.stem, candidateStem);

    const siblingRaw: RawIntakeItem = {
      rawId: `${sourceItem.rawId}-orig-${attempt + 1}`,
      provenance: sourceItem.provenance,
      stem: candidateStem,
      options: blueprint.options,
      answer: blueprint.answer,
      explanation: blueprint.explanation,
      triggerHint: blueprint.triggerHint,
      distractorMap: blueprint.distractorMap,
      subjectHint: blueprint.subject,
      gradeHint: blueprint.grade,
      figureSpec: blueprint.figureSpec ?? null,
      calcSpec: blueprint.calcSpec,
    };

    const card = normalizeRawItem(siblingRaw);
    if (card.figureSpec) {
      card.diagramSvg = renderFigureSvg(card.figureSpec);
    }
    card.sourceStemSimilarity = sim;

    bestCard = card;
    bestSimilarity = sim;

    if (sim < similarityThreshold) {
      break;
    }
  }

  if (!bestCard) {
    const fallbackCard = normalizeRawItem(sourceItem);
    return {
      card: fallbackCard,
      attempts,
      similarityToSource: 1,
      generatorMode,
      status: 'quarantined',
      quarantineReasons: [`NO_GENERATOR_FOR_SKILL: '${targetSkill}'`],
      warnings,
    };
  }

  const quarantineReasons: string[] = [];
  if (bestSimilarity >= similarityThreshold) {
    quarantineReasons.push(
      `TOO_SIMILAR_AFTER_${attempts}_TRIES: similarity ${bestSimilarity.toFixed(2)} >= ${similarityThreshold.toFixed(2)}`
    );
  }

  // Re-classify generated question WITHOUT hint to verify genuine evidence & >= 0.65 confidence
  const verifiedClass = classifySkillWithEvidence({
    rawId: bestCard.rawId,
    provenance: bestCard.provenance,
    stem: bestCard.stem,
    options: bestCard.options,
    explanation: bestCard.coreSolution,
    subjectHint: bestCard.subject,
  });
  bestCard.skillSlug = verifiedClass.skillSlug;
  bestCard.skillConfidence = verifiedClass.confidence;
  bestCard.skillEvidenceWords = verifiedClass.evidenceWords;
  bestCard.skillAmbiguous = verifiedClass.ambiguous;

  if (verifiedClass.confidence < minSkillConfidence || verifiedClass.evidenceWords.length === 0) {
    quarantineReasons.push(
      `LOW_SKILL_CONFIDENCE: ${verifiedClass.confidence.toFixed(2)} < ${minSkillConfidence.toFixed(2)}`
    );
  }

  return {
    card: bestCard,
    attempts,
    similarityToSource: bestSimilarity,
    generatorMode,
    status: quarantineReasons.length > 0 ? 'quarantined' : 'generated_ready',
    quarantineReasons,
    warnings,
  };
}
