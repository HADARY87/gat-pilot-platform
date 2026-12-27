import { normalizeRawItem } from './normalizer';
import type { FigureSpec, OptionKey, QuestionCard, RawIntakeItem } from './types';

export type DraftStatus = 'draft_ready' | 'quarantined';

export interface DraftExtractionResult {
  card: QuestionCard;
  isDraft: true;
  status: DraftStatus;
  quarantineReasons: string[];
}

const ARABIC_TO_OPTION: Record<string, OptionKey> = {
  أ: 'A',
  ا: 'A',
  ب: 'B',
  ج: 'C',
  د: 'D',
  A: 'A',
  B: 'B',
  C: 'C',
  D: 'D',
};

function parseStructuredOptionsFromText(text: string): {
  stem: string;
  options: Partial<Record<OptionKey, string>>;
  answer?: OptionKey;
} {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const stemLines: string[] = [];
  const options: Partial<Record<OptionKey, string>> = {};
  let answer: OptionKey | undefined;

  const optionRegex = /^(?:([أابجدABCD])\s*[).:-]\s*)(.+)$/i;
  const answerRegex = /^(?:الإجابة|الجواب|الحل|Answer)\s*[:：-]\s*([أابجدABCD])/i;

  for (const line of lines) {
    const ansMatch = line.match(answerRegex);
    if (ansMatch) {
      const mapped = ARABIC_TO_OPTION[ansMatch[1].toUpperCase()] ?? ARABIC_TO_OPTION[ansMatch[1]];
      if (mapped) answer = mapped;
      continue;
    }

    const optMatch = line.match(optionRegex);
    if (optMatch) {
      const key = ARABIC_TO_OPTION[optMatch[1].toUpperCase()] ?? ARABIC_TO_OPTION[optMatch[1]];
      if (key && !options[key]) {
        options[key] = optMatch[2].trim();
        continue;
      }
    }

    stemLines.push(line);
  }

  return {
    stem: stemLines.join(' ').trim() || text.trim(),
    options,
    answer,
  };
}

export function guessFigureSpecFromStem(stem: string): FigureSpec | null {
  const numbers = Array.from(stem.matchAll(/\d+(?:\.\d+)?/g)).map((m) => Number.parseFloat(m[0]));

  if (/موجة موقوفة|بطون|عقد/i.test(stem)) {
    return {
      kind: 'standing_wave',
      title: 'Draft Standing Wave',
      harmonics: numbers[0] && numbers[0] <= 6 ? Math.round(numbers[0]) : 3,
      length: numbers[1] ?? 1.5,
      unit: 'm',
    };
  }
  if (/سعة الموجة|طولها الموجي|موجة جيبية/i.test(stem) && /في الشكل|من الرسم/i.test(stem)) {
    return {
      kind: 'sine_wave',
      title: 'Draft Sine Wave',
      amplitude: numbers[0] ?? 4,
      wavelength: numbers[1] ?? 2,
      unitX: 'm',
      unitY: 'cm',
    };
  }
  if (/مرآة|زاوية السقوط/i.test(stem) && /في الشكل|الشكل المجاور/i.test(stem)) {
    return {
      kind: 'mirror_reflection',
      title: 'Draft Mirror Reflection',
      mirrorType: /مقعرة/.test(stem) ? 'concave' : /محدبة/.test(stem) ? 'convex' : 'plane',
      incidenceAngleDeg: numbers[0] ?? 35,
    };
  }
  if (/عدسة/i.test(stem) && /في الشكل|الشكل المجاور/i.test(stem)) {
    return {
      kind: 'lens_ray',
      title: 'Draft Lens Ray',
      lensType: /مقعرة/.test(stem) ? 'concave' : 'convex',
      focalLength: numbers[0] ?? 10,
      objectDistance: numbers[1] ?? 20,
      unit: 'cm',
    };
  }
  if (/الدائرة الكهربائية|بطارية|مقاومة/i.test(stem) && /في الشكل|الدائرة الكهربائية المجاورة/i.test(stem)) {
    return {
      kind: 'circuit',
      title: 'Draft Circuit',
      voltageV: numbers[0] ?? 12,
      resistorOhm: numbers[1] ?? 4,
      layout: /توازي/.test(stem) ? 'parallel' : 'series',
    };
  }
  return null;
}

export interface ExtractDraftOptions {
  minConfidence?: number;
}

export function extractDraftCard(
  raw: RawIntakeItem,
  options: ExtractDraftOptions = {}
): DraftExtractionResult {
  const minConfidence = options.minConfidence ?? 0.65;

  const hasStructuredOptions = Boolean(
    raw.options.A?.trim() && raw.options.B?.trim() && raw.options.C?.trim() && raw.options.D?.trim()
  );

  let enriched: RawIntakeItem = raw;
  if (!hasStructuredOptions) {
    const parsed = parseStructuredOptionsFromText(raw.stem);
    enriched = {
      ...raw,
      stem: parsed.stem,
      options: {
        A: raw.options.A ?? parsed.options.A,
        B: raw.options.B ?? parsed.options.B,
        C: raw.options.C ?? parsed.options.C,
        D: raw.options.D ?? parsed.options.D,
      },
      answer: raw.answer ?? parsed.answer,
    };
  }

  if (!enriched.figureSpec) {
    const guessedFigure = guessFigureSpecFromStem(enriched.stem);
    if (guessedFigure) {
      enriched = { ...enriched, figureSpec: guessedFigure };
    }
  }

  const card = normalizeRawItem(enriched);
  const quarantineReasons: string[] = [];

  if (!card.answer) {
    quarantineReasons.push('Missing answer key in extracted draft.');
  }
  if (card.skillConfidence < minConfidence || card.skillSlug === 'unclassified') {
    quarantineReasons.push(
      `Low skill confidence (${card.skillConfidence.toFixed(2)} < ${minConfidence.toFixed(2)}).`
    );
  }
  if (!card.options.A || !card.options.B || !card.options.C || !card.options.D) {
    quarantineReasons.push('Incomplete options (A-D required).');
  }

  return {
    card,
    isDraft: true,
    status: quarantineReasons.length > 0 ? 'quarantined' : 'draft_ready',
    quarantineReasons,
  };
}

export function extractDraftCards(
  rawItems: ReadonlyArray<RawIntakeItem>,
  options: ExtractDraftOptions = {}
): DraftExtractionResult[] {
  return rawItems.map((item) => extractDraftCard(item, options));
}
