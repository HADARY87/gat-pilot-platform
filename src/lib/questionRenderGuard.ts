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