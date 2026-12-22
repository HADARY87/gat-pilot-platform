// ============================================================================
// Shared Text Sanitizer & Track/Distractor Display Helpers
// Removes stray Markdown backticks (`) without corrupting KaTeX ($...$, $$...$$).
// ============================================================================

const MATH_SEGMENT_RE = /(\$\$[\s\S]*?\$\$|\$[^$\n]+\$)/g;
const LRI = '\u2066';
const PDI = '\u2069';
const RLM = '\u200F';
const EXISTING_ISOLATE_RE = /(\u2066[^\u2069]*\u2069)/g;

const SI_UNIT_ALT =
  'C|V|J|A|W|N|F|H|T|K|L|M|g|m|s|Ω|ohm|Pa|Hz|mol|kg|mg|cm|mm|km|mL|kJ|kW|mA|μC|nC|m\\/s²|m\\/s|km\\/h|J\\/kg|N\\/m|rad\\/s';

const SUPERSCRIPT_MAP: Record<string, string> = {
  '0': '⁰',
  '1': '¹',
  '2': '²',
  '3': '³',
  '4': '⁴',
  '5': '⁵',
  '6': '⁶',
  '7': '⁷',
  '8': '⁸',
  '9': '⁹',
  '-': '⁻',
  '−': '⁻',
  '+': '⁺',
  '(': '⁽',
  ')': '⁾',
  '=': '⁼',
  a: 'ᵃ',
  b: 'ᵇ',
  c: 'ᶜ',
  d: 'ᵈ',
  e: 'ᵉ',
  f: 'ᶠ',
  g: 'ᵍ',
  h: 'ʰ',
  i: 'ⁱ',
  k: 'ᵏ',
  m: 'ᵐ',
  n: 'ⁿ',
  o: 'ᵒ',
  p: 'ᵖ',
  r: 'ʳ',
  s: 'ˢ',
  t: 'ᵗ',
  u: 'ᵘ',
  v: 'ᵛ',
  w: 'ʷ',
  x: 'ˣ',
  y: 'ʸ',
  z: 'ᶻ',
};

function toSuperscript(exp: string): string {
  return exp
    .replace(/\s+/g, '')
    .replace(/[0-9+\-−()=a-z]/g, (ch) => SUPERSCRIPT_MAP[ch] ?? ch);
}

const SUPERSCRIPT_CHARS_SRC = '[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁽⁾⁼ᵃᵇᶜᵈᵉᶠᵍʰⁱᵏᵐⁿᵒᵖʳˢᵗᵘᵛʷˣʸᶻ]+';
const EXP_TERM_SRC = `(?:[-−+]?[0-9]+(?:\\.[0-9]+)?\\s*)?(?:[A-Za-z]\\s+)?[A-Za-z]${SUPERSCRIPT_CHARS_SRC}`;
const DERIV_ATOM_SRC = "[A-Za-z]['′’]{1,3}\\([^()\\n]+\\)";
const DERIV_EXPR_SRC = `(?:[-−+]?[0-9]+(?:\\.[0-9]+)?\\s*(?:<=|>=|[<>≤≥≠=])\\s*)?${DERIV_ATOM_SRC}(?:\\s*(?:<=|>=|[<>≤≥≠=])\\s*[-−+]?[0-9]+(?:\\.[0-9]+)?)?`;
const INTEGRAL_EXPR_SRC =
  '∫(?:_\\{[^}\\n]+\\}\\^\\{[^}\\n]+\\})?\\s*[^\\n.!؟،]+?\\s*d[xyzut]';
const FUNC_CALL_SRC =
  '[-−+]?(?:sin|cos|tan|cot|sec|csc|log|ln|sqrt)[²³⁰¹⁴⁵⁶⁷⁸⁹0-9]*\\([^()\\n]+\\)(?:\\s*\\/\\s*[0-9]+(?:\\.[0-9]+)?)?';
const MATH_RHS_ATOM_SRC = `(?:${FUNC_CALL_SRC}|[-−+]?[0-9]+(?:\\.[0-9]+)?(?:\\s*\\/\\s*[0-9]+(?:\\.[0-9]+)?)?)`;
const FUNC_OR_TRIG_EXPR_SRC = `${FUNC_CALL_SRC}(?:\\s*[+\\-−×÷*/=^]\\s*${MATH_RHS_ATOM_SRC})*`;
const SCI_OR_NUM_SRC = `[-−+]?[0-9]+(?:\\.[0-9]+)?(?:(?:\\s*[×x*]\\s*10)?${SUPERSCRIPT_CHARS_SRC}|\\s*\\/\\s*[0-9]+(?:\\.[0-9]+)?)?`;
const NUMBER_WITH_UNIT_SRC = `${SCI_OR_NUM_SRC}(?:\\s*°|\\s+(?:${SI_UNIT_ALT})(?![A-Za-z]))`;
const STANDALONE_SUPER_NUM_SRC = `[-−+]?[0-9]+(?:\\.[0-9]+)?(?:\\s*[×*]\\s*10)?${SUPERSCRIPT_CHARS_SRC}`;
const NEGATIVE_NUM_OR_FRAC_SRC =
  '[-−](?:√\\s*[0-9]+(?:\\.[0-9]+)?|[0-9]+(?:\\.[0-9]+)?)(?:\\s*\\/\\s*[0-9]+(?:\\.[0-9]+)?)?(?:\\s*[°%])?';

const BIDI_ISOLATE_TOKEN_RE = new RegExp(
  `(?<![A-Za-z0-9\\u2066])(${DERIV_EXPR_SRC}|${INTEGRAL_EXPR_SRC}|${FUNC_OR_TRIG_EXPR_SRC}|${EXP_TERM_SRC}|${NUMBER_WITH_UNIT_SRC}|${STANDALONE_SUPER_NUM_SRC}|${NEGATIVE_NUM_OR_FRAC_SRC})(?![A-Za-z0-9\\u2069])`,
  'g'
);

const CARET_EXPONENT_RE =
  /([A-Za-z0-9)])\^(?:\{([+\-−]?[0-9a-zA-Z+\-−\s]{1,12})\}|\(([+\-−]?[0-9a-zA-Z+\-−\s]{1,12})\)|([+\-−]?[0-9]+|[a-z]))/g;
const LIMIT_EXPR_RE = /\blim_\{([^{}\n]+?)\}/gi;
const RATIONAL_PAREN_RE = /(?<!\u2066)(\([^()\n]+\)\s*\/\s*\([^()\n]+\))(?!\u2069)/g;
const CORRUPTED_INTEGRAL_RE =
  /(?<!∫\s*)من\s+([-−+]?[0-9]+(?:\.[0-9]+)?)\s+إل[ىي]\s+([-−+]?[0-9]+(?:\.[0-9]+)?)\s+لـ?\s+([^\n.!؟،]+?\s*d[xyzut])(?=[.!؟،\s]|$)/g;

const DIAGRAM_REFERENCE_RE =
  /(?:الشكل\s+(?:المجاور|الموضح|التالي|أدناه|المقابل)|الرسم\s+(?:البياني|المجاور|الموضح|التالي|أدناه)|الدائرة\s+(?:الموضحة|المجاورة|الكهربائية\s+الموضحة)|في\s+الشكل|في\s+الرسم|في\s+الدائرة\s+الموضحة|المخطط\s+(?:الموضح|المجاور)|الجدول\s+الموضح|figure\s+below|shown\s+diagram|circuit\s+shown|graph\s+below)/i;

export const MISSING_DIAGRAM_WARNING_AR =
  'تنبيه: هذا السؤال يعتمد على رسم/دائرة غير مرفقة حالياً — يُنصح بتجاوزه أو التحقق من معطياته قبل الاعتماد.';

/**
 * Strips stray/wrapping Markdown backticks (`` ` ``) from Arabic/English text
 * while keeping KaTeX math expressions (`$...$` and `$$...$$`) completely intact.
 *
 * Examples:
 * - `` `(1, 2)` `` -> `(1, 2)`
 * - `` `5` `` -> `5`
 * - `` `AA x aa` `` -> `AA x aa`
 * - `` `$x^2 + 1$` `` -> `$x^2 + 1$`
 */
export function stripBackticks(text: string | null | undefined): string {
  if (!text) return '';

  let input = String(text);
  if (!input.includes('`')) {
    return input;
  }

  // First remove wrapping backticks around entire KaTeX blocks (e.g. `$x^2$` or `$$...$$`)
  input = input
    .replace(/`{1,3}(\$\$[\s\S]*?\$\$)`{1,3}/g, '$1')
    .replace(/`{1,3}(\$[^$\n]+\$)`{1,3}/g, '$1');

  // Split by KaTeX segments so math syntax itself is untouched
  return input
    .split(MATH_SEGMENT_RE)
    .map((segment, idx) => {
      if (!segment) return '';
      if (idx % 2 === 1) {
        // Inside KaTeX math ($...$ or $$...$$): leave formula intact, strip only accidental stray backtick chars
        return segment.includes('`') ? segment.replace(/`/g, '') : segment;
      }
      // Outside math: remove triple-backtick fences and wrapping/lone backticks
      return segment
        .replace(/```(?:[a-zA-Z0-9_-]+)?/g, '')
        .replace(/`+([^`]+)`+/g, '$1')
        .replace(/`/g, '');
    })
    .join('');
}

/**
 * Idempotently formats plain-text caret exponents (`x^2` -> `x²`, `10^-10` -> `10⁻¹⁰`),
 * limit notation (`lim_{x -> 2}` -> `\u2066lim (x → 2)\u2069`), rational expressions
 * (`(x - 2) / (x² - 4)` -> `\u2066(x - 2) / (x² - 4)\u2069`), and corrupted Arabic
 * definite-integral phrasing (`من 0 إلى 4 ل 2 dx` -> `\u2066∫_{0}^{4} 2 dx\u2069`)
 * strictly outside KaTeX delimiters (`$...$`, `$$...$$`).
 */
export function formatExponentsAndLimits(text: string | null | undefined): string {
  if (!text) return '';
  const input = String(text);

  return input
    .split(MATH_SEGMENT_RE)
    .map((segment, idx) => {
      if (!segment || idx % 2 === 1) return segment;
      return segment
        .split(EXISTING_ISOLATE_RE)
        .map((part, pIdx) => {
          if (!part || pIdx % 2 === 1) return part;
          let out = part;

          // 1. Convert numeric and symbolic caret exponents (e.g. x^2, 10^-10, e^x, x e^(x-1))
          out = out.replace(
            CARET_EXPONENT_RE,
            (
              _m,
              base: string,
              braced: string | undefined,
              paren: string | undefined,
              plain: string | undefined
            ) => `${base}${toSuperscript((braced ?? paren ?? plain ?? '').toLowerCase())}`
          );

          // 2. Repair corrupted Arabic integral phrasing without breaking valid ∫ expressions
          out = out.replace(
            CORRUPTED_INTEGRAL_RE,
            (_m, lower: string, upper: string, integrand: string) =>
              `${LRI}∫_{${lower}}^{${upper}} ${integrand.trim()}${PDI}`
          );

          // 3. Normalize limit notation `lim_{x -> 2}` into isolated `lim (x → 2)`
          out = out.replace(LIMIT_EXPR_RE, (_m, rawInner: string) => {
            const inner = rawInner
              .trim()
              .replace(/\s*->\s*/g, ' → ')
              .replace(/\s+/g, ' ');
            return `${LRI}lim (${inner})${PDI}`;
          });

          // 4. Wrap rational expressions `(a) / (b)` inside LRI..PDI so `/` never splits across RTL lines
          out = out
            .split(EXISTING_ISOLATE_RE)
            .map((sub, sIdx) => {
              if (!sub || sIdx % 2 === 1) return sub;
              return sub.replace(RATIONAL_PAREN_RE, `${LRI}$1${PDI}`);
            })
            .join('');

          return out;
        })
        .join('');
    })
    .join('');
}

/**
 * Isolates negative numeric tokens (`-0.5`, `-5/12`), radicals/trig expressions
 * (`-sqrt(3)/2`, `cos(120°)`, `sin²(θ) + cos²(θ) = 1`), derivatives/inequalities
 * (`f'(x)`, `f''(x) > 0`, `0 < f''(x)`), integrals, and value+unit pairs
 * (`6 C`, `12 V`, `72 J`, `0.5 J`, `8 A`, `2 A`, `10⁻¹⁰ M`, `45°`, `90°`) with Unicode
 * Left-to-Right Isolate (`\u2066`..`\u2069`) so RTL prose never reverses signs or units.
 * Preserves KaTeX (`$...$`, `$$...$$`) and already-isolated spans intact.
 */
export function isolateMathAndUnits(text: string | null | undefined): string {
  if (!text) return '';
  const input = String(text);

  const isolated = input
    .split(MATH_SEGMENT_RE)
    .map((segment, idx) => {
      if (!segment || idx % 2 === 1) return segment;
      return segment
        .split(EXISTING_ISOLATE_RE)
        .map((part, pIdx) => {
          if (!part || pIdx % 2 === 1) return part;
          return part.replace(BIDI_ISOLATE_TOKEN_RE, `${LRI}$1${PDI}`);
        })
        .join('');
    })
    .join('');

  // Anchor Arabic question mark '؟' cleanly to the RTL sentence end after LTR formulas
  if (/[\u0600-\u06FF]/.test(isolated) && isolated.includes('؟')) {
    return isolated.replace(new RegExp(`(${PDI}|\\$)[ \\t]*(?!${RLM})؟`, 'g'), `$1${RLM}؟`);
  }
  return isolated;
}

/**
 * Normalizes a question option or display string by stripping raw Markdown backticks,
 * formatting exponents/limits/integrals, and isolating LTR math signs/units/derivatives.
 */
export function normalizeOptionText(text: string | null | undefined): string {
  return isolateMathAndUnits(formatExponentsAndLimits(stripBackticks(text)));
}

/**
 * Detects when a question stem references a diagram/circuit/figure whose image asset
 * is missing (`!media_rel_path && !image_url && !diagram_svg`) or failed to load.
 */
export function hasMissingDiagramReference(
  question:
    | {
        stem_ar?: string | null;
        media_rel_path?: string | null;
        image_url?: string | null;
        diagram_svg?: string | null;
      }
    | null
    | undefined,
  imageLoadFailed = false
): boolean {
  if (!question) return false;
  if (imageLoadFailed) return true;
  const hasAsset = Boolean(
    question.image_url?.trim() || question.media_rel_path?.trim() || question.diagram_svg?.trim()
  );
  if (hasAsset) return false;
  return DIAGRAM_REFERENCE_RE.test(question.stem_ar ?? '');
}

const TAHSILI_SUBJECT_LABELS: Record<string, string> = {
  math: 'الرياضيات • التحصيلي',
  mathematics: 'الرياضيات • التحصيلي',
  physics: 'الفيزياء • التحصيلي',
  chemistry: 'الكيمياء • التحصيلي',
  biology: 'الأحياء وعلوم البيئة • التحصيلي',
  'رياضيات': 'الرياضيات • التحصيلي',
  'الرياضيات': 'الرياضيات • التحصيلي',
  'فيزياء': 'الفيزياء • التحصيلي',
  'الفيزياء': 'الفيزياء • التحصيلي',
  'كيمياء': 'الكيمياء • التحصيلي',
  'الكيمياء': 'الكيمياء • التحصيلي',
  'أحياء': 'الأحياء وعلوم البيئة • التحصيلي',
  'الأحياء': 'الأحياء وعلوم البيئة • التحصيلي',
  'احياء': 'الأحياء وعلوم البيئة • التحصيلي',
  'الأحياء وعلوم البيئة': 'الأحياء وعلوم البيئة • التحصيلي',
};

/**
 * Resolves the top badge label for a question based on its actual exam track,
 * skill title, and subject (never defaulting Tahsili/STEP questions to "مهارة قدرات").
 */
export function resolveTrackBadgeLabel(params: {
  skillTitleAr?: string | null;
  examSlug?: string | null;
  subject?: string | null;
}): string {
  const skillTitle = params.skillTitleAr?.trim();
  if (skillTitle) {
    return stripBackticks(skillTitle);
  }

  const slug = (params.examSlug ?? '').trim().toLowerCase();
  const subjectKey = (params.subject ?? '').trim().toLowerCase();

  if (slug === 'tahsili' || (subjectKey && subjectKey in TAHSILI_SUBJECT_LABELS)) {
    return TAHSILI_SUBJECT_LABELS[subjectKey] ?? 'التحصيلي';
  }
  if (slug === 'step') {
    return 'مهارة STEP';
  }
  if (slug === 'gat') {
    return 'مهارة قدرات';
  }
  return 'مسار تدريبي';
}

export function resolveExamDisplayNameAr(examSlug?: string | null): string {
  const slug = (examSlug ?? '').trim().toLowerCase();
  if (slug === 'tahsili') return 'التحصيلي';
  if (slug === 'step') return 'STEP';
  return 'القدرات';
}

const MIN_DISTRACTOR_LENGTH = 15;
const RAW_OR_TRUNCATED_DISTRACTOR_TOKENS = new Set([
  'correct',
  'wrong',
  'trap',
  'trap_or_unit_mismatch',
  'unit_mismatch',
  'sign_error',
  'misread',
  'guess',
  'none',
  'n/a',
  'null',
  'undefined',
  'يحدث',
  'خطأ',
  'مضلل',
  'غير صحيح',
  'إجابة خاطئة',
]);

/**
 * Validates whether a distractor explanation/map value is meaningful enough
 * to display directly to a student inside «تنبيه فخ شائع».
 */
export function isMeaningfulDistractorText(raw: string | null | undefined): boolean {
  const cleaned = stripBackticks(raw).replace(/\s+/g, ' ').trim();
  if (!cleaned) return false;
  if (cleaned.length < MIN_DISTRACTOR_LENGTH) return false;

  const normalizedLower = cleaned.toLowerCase().replace(/[.،,:;؛!؟?]+$/g, '').trim();
  if (RAW_OR_TRUNCATED_DISTRACTOR_TOKENS.has(normalizedLower)) return false;

  // Reject snake_case enum tokens like `trap_or_unit_mismatch`
  if (/^[a-z0-9_]+$/.test(normalizedLower) && normalizedLower.includes('_')) return false;

  // Reject truncated single words or two tiny words lacking explanatory substance
  const wordCount = cleaned.split(/\s+/).filter(Boolean).length;
  if (wordCount < 2) return false;

  return true;
}

/**
 * Returns a coherent Arabic trap-alert explanation for a wrongly selected option,
 * guarding against empty, raw enum, or truncated distractor strings (< 15 chars / "يحدث").
 */
export function resolveDistractorTrapMessage(params: {
  candidates: Array<string | null | undefined>;
  selectedOptionLabel: string;
  correctOptionLabel: string;
  explanationAr?: string | null;
}): { text: string; hasSpecificReason: boolean } {
  for (const candidate of params.candidates) {
    if (isMeaningfulDistractorText(candidate)) {
      return {
        text: stripBackticks(candidate).trim(),
        hasSpecificReason: true,
      };
    }
  }

  const cleanExplanation = stripBackticks(params.explanationAr)
    .replace(/\s+/g, ' ')
    .trim();

  if (cleanExplanation.length >= 20) {
    const firstSentence = cleanExplanation.split(/(?<=[.!؟])\s+/)[0]?.trim() || cleanExplanation;
    const excerpt =
      firstSentence.length > 180 ? `${firstSentence.slice(0, 177).trim()}...` : firstSentence;
    return {
      text: `الخيار (${params.selectedOptionLabel}) مضلل مقارنة بالإجابة الصحيحة (${params.correctOptionLabel}) لأن الحل الصحيح يعتمد على التالي: ${excerpt}`,
      hasSpecificReason: false,
    };
  }

  return {
    text: `الخيار (${params.selectedOptionLabel}) مضلل مقارنة بالإجابة الصحيحة (${params.correctOptionLabel}) — تأكد من مطابقة القاعدة والمعطيات الأساسية في السؤال لتجنب هذا الفخ في الاختبار.`,
    hasSpecificReason: false,
  };
}
