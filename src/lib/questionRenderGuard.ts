export type ExamTrack = 'tahsili' | 'gat' | 'step';

export interface NormalizedFeedbackFields {
  triggerHint: string | null;
  coreSolution: string | null;
  distractors: Record<string, string>;
}

const UNSAFE_SVG_PATTERNS = [
  /<script\b[^>]*>[\s\S]*?<\/script>/gi,
  /<foreignObject\b[^>]*>[\s\S]*?<\/foreignObject>/gi,
  /\son[a-z]+\s*=\s*(['"]).*?\1/gi,
  /javascript\s*:/gi,
];

export function sanitizeInlineSvg(rawSvg?: string | null): string | null {
  if (!rawSvg) return null;
  let cleaned = rawSvg.trim();
  if (!cleaned.startsWith('<svg')) return null;

  for (const pattern of UNSAFE_SVG_PATTERNS) {
    cleaned = cleaned.replace(pattern, '');
  }

  const hasViewBox = /viewBox\s*=\s*['"][^'"]+['"]/i.test(cleaned);
  if (!hasViewBox) return null;

  return cleaned;
}

export function resolveOptionDirection(
  text: string,
  track: ExamTrack = 'tahsili'
): 'ltr' | 'auto' {
  if (track === 'step') return 'ltr';
  const trimmed = text.trim();
  const hasArabic = /[\u0600-\u06FF]/.test(trimmed);
  const looksLikeFormulaOrFraction = /^[$\\(]/.test(trimmed) || /^[A-Za-z0-9\s/+\-−=^().]+$/.test(trimmed);
  if (!hasArabic && looksLikeFormulaOrFraction) return 'ltr';
  return 'auto';
}

export function normalizeLegacyFeedback(input: {
  trigger_hint?: string | null;
  quick_trick?: string | null;
  core_solution?: string | null;
  explanation_ar?: string | null;
  distractor_map?: Record<string, string | undefined> | null;
  distractor_explanations?: Record<string, string | undefined> | null;
}): NormalizedFeedbackFields {
  const triggerHint = input.trigger_hint?.trim() || input.quick_trick?.trim() || null;
  const coreSolution = input.core_solution?.trim() || input.explanation_ar?.trim() || null;

  const merged: Record<string, string> = {};
  const sources = [input.distractor_explanations, input.distractor_map];
  for (const src of sources) {
    if (!src) continue;
    for (const [key, val] of Object.entries(src)) {
      const cleanVal = val?.trim();
      if (cleanVal) merged[key] = cleanVal;
    }
  }

  return { triggerHint, coreSolution, distractors: merged };
}

export function detectWordingFlags(text?: string | null): string[] {
  if (!text) return [];
  const flags: string[] = [];
  const dollars = (text.match(/\$/g) || []).length;
  if (dollars % 2 !== 0) flags.push('unbalanced_katex_dollar');
  if (/e\s*J\s*\(/i.test(text)) flags.push('corrupted_math_token');
  if (/\b(عشان|مره|مرة|شوف|يبغى)\b/.test(text) && /\b(يتفاعل|الأكسدة|الإنزيم|المصفوفة)\b/.test(text)) {
    flags.push('mixed_dialect_technical_tone');
  }
  return flags;
}
export function normalizeDistractorMap(
  distractorMap?: Record<string, string | undefined> | null,
  distractorExplanations?: Record<string, string | undefined> | null
): Record<string, string> {
  return normalizeLegacyFeedback({
    distractor_map: distractorMap,
    distractor_explanations: distractorExplanations,
  }).distractors;
}

export function resolveTrackDirection(
  track: ExamTrack | string | undefined,
  text?: string
): 'ltr' | 'rtl' {
  if (track === 'step') return 'ltr';
  if (text) {
    const dir = resolveOptionDirection(text, (track as ExamTrack) || 'tahsili');
    if (dir === 'ltr') return 'ltr';
  }
  return 'rtl';
}

export function safeJsonParseObject<T extends Record<string, unknown>>(
  raw: unknown
): Partial<T> {
  if (!raw) return {};
  if (typeof raw === 'object' && !Array.isArray(raw)) return raw as Partial<T>;
  if (typeof raw !== 'string') return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Partial<T>)
      : {};
  } catch {
    return {};
  }
}

export function clampFiniteNumber(value: unknown, fallback: number, min: number, max: number): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

export function sanitizeHttpsMediaUrl(rawUrl?: string | null): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function normalizeOptionForDuplicateCheck(raw?: string | null): string {
  if (!raw) return '';
  return raw
    .trim()
    .toLowerCase()
    .replace(/[\s$]+/g, '')
    .replace(/سم/g, 'cm');
}

export function hasDuplicateOptions(q: {
  option_a?: string | null;
  option_b?: string | null;
  option_c?: string | null;
  option_d?: string | null;
}): boolean {
  const normalized = [q.option_a, q.option_b, q.option_c, q.option_d]
    .map(normalizeOptionForDuplicateCheck)
    .filter(Boolean);
  if (normalized.length < 4) return true;
  return new Set(normalized).size < 4;
}