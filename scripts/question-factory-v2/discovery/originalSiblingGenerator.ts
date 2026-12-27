import type { FetchFn } from '../connectors/youtubeConnector';
import { renderFigureSvg } from '../diagramRenderer';
import { computeStemSimilarity } from '../mimicryExtractor';
import { normalizeRawItem } from '../normalizer';
import { classifySkillWithEvidence } from '../skillClassifier';
import type { FigureSpec, OptionKey, QuestionCard, RawIntakeItem } from '../types';
import {
  ALL_PHYSICS_GENERATOR_SLUGS,
  generatePhysicsBlueprintAll,
} from './physicsGeneratorsAll';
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
  if (skillSlug.startsWith('phys_')) {
    return generatePhysicsBlueprintAll(skillSlug, seed, attempt);
  }

  const n = seed + attempt * 7;
  const actor = pick(CONTEXT_ACTORS, n);

  switch (skillSlug) {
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

const PHYSICS_SKILL_ROTATION = ALL_PHYSICS_GENERATOR_SLUGS;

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
