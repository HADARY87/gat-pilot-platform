import { isEnglishContent } from './textDirection';

export { isEnglishContent };

export interface ArabicNotationOptions {
  /** Enable GAT Arabic notation conversion (`0-9` -> `٠-٩`, `x, y, z` -> `س, ص, ع`). Defaults to `false`. */
  enabled?: boolean;
  /** Convert ASCII digits `0-9` to Arabic-Indic `٠-٩`. Defaults to `true` when `enabled` is `true`. */
  convertDigits?: boolean;
  /** Convert standalone math variables `x, y, z` to `س, ص, ع`. Defaults to `true` when `enabled` is `true`. */
  convertVariables?: boolean;
}

export const GAT_ARABIC_OPTION_LABELS: Record<'A' | 'B' | 'C' | 'D', string> = {
  A: 'أ',
  B: 'ب',
  C: 'ج',
  D: 'د',
};

const ARABIC_INDIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'] as const;

const VARIABLE_MAP: Record<string, string> = {
  x: 'س',
  X: 'س',
  y: 'ص',
  Y: 'ص',
  z: 'ع',
  Z: 'ع',
  n: 'ن',
  m: 'م',
  k: 'ك',
  a: 'أ',
  b: 'ب',
};

const STANDALONE_VAR_RE = /(?<![\\A-Za-z])([xyzXYZnmkab])(?![A-Za-z(])/g;
const STANDALONE_XY_PRODUCT_RE = /(?<![\\A-Za-z])(?:xy|XY)(?![A-Za-z])/g;
const STANDALONE_RADIUS_RE = /(?<![\\A-Za-z])r(?![A-Za-z(])/g;
const ARABIC_OPTION_REF_RE =
  /(الخيار|الإجابة(?:\s+الصحيحة)?|البديل|فقرة)\s*(\(\s*)?([ABCD])(\s*\))?(?![A-Za-z])/g;

const GAT_GEOMETRY_SEGMENT_MAP: Record<string, string> = {
  AB: 'أ ب',
  AC: 'أ جـ',
  AD: 'أ د',
  BC: 'ب جـ',
  BD: 'ب د',
  CD: 'جـ د',
  DA: 'د أ',
  CB: 'جـ ب',
  BA: 'ب أ',
};

const GAT_GEOMETRY_CONTEXT_RE = /(?:مثلث|الضلع|الوتر|القطعة|أ ب|ب جـ)/;
const GAT_GEOMETRY_SEGMENT_RE = /(?<![\\A-Za-z])(AB|AC|AD|BC|BD|CD|DA|CB|BA)(?![A-Za-z])/g;

/**
 * Narrow GAT-only geometry segment label normalizer (never affects STEP or English prose).
 * Converts standalone uppercase 2-letter segment tokens (AB, AC, AD, BC, BD, CD, DA, CB, BA)
 * to Arabic segment notation (أ ب, أ جـ, ...) ONLY when the surrounding context contains
 * Arabic geometry markers (مثلث، الضلع، الوتر، القطعة، أ ب، ب جـ).
 */
export function normalizeGatGeometrySegments(value: string, context?: string): string {
  if (!value) return value;
  const scope = context ?? value;
  if (!GAT_GEOMETRY_CONTEXT_RE.test(scope)) {
    return value;
  }
  return value.replace(
    GAT_GEOMETRY_SEGMENT_RE,
    (match) => GAT_GEOMETRY_SEGMENT_MAP[match] ?? match
  );
}

/**
 * Converts ASCII digits (`0-9`) to Arabic-Indic digits (`٠-٩`).
 */
export function toArabicIndicDigits(value: string): string {
  return value.replace(/[0-9]/g, (digit) => ARABIC_INDIC_DIGITS[Number(digit)] ?? digit);
}

/**
 * Converts Arabic-Indic (`٠-٩`) and Extended Arabic-Indic (`۰-۹`) digits to Western ASCII digits (`0-9`).
 */
export function toWesternDigits(value: string): string {
  return value
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

/**
 * Canonical UI chrome & counter formatter: guarantees crisp Western decimal digits (`0-9`)
 * across timers, progress badges, navigation counters, and summaries.
 */
export function formatUiText(value: string | number): string {
  const str = String(value);
  return /[\u0660-\u0669\u06F0-\u06F9]/.test(str) ? toWesternDigits(str) : str;
}

/**
 * Formats a duration in seconds as an LTR-safe `MM:SS` decimal clock string (`00:00`).
 */
export function formatClockTimer(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * Resolves explicit `'ltr' | 'rtl'` content direction for question/explanation blocks.
 */
export function resolveContentDir(
  text: string | null | undefined,
  examSlug?: string | null
): 'ltr' | 'rtl' {
  return isEnglishContent(text, examSlug) ? 'ltr' : 'rtl';
}

/**
 * Converts standalone Latin math variables (`x, y, z, n, m, k, r, a, b`), `\pi`/`π` (`ط`),
 * and Arabic option references (`الخيار A` -> `الخيار أ`) to Saudi GAT Arabic notation
 * without altering English words or LaTeX commands.
 */
export function toArabicMathVariables(value: string): string {
  const isCombinatoricsContext = /[PC]\s*\(|تباديل|توافيق/.test(value);
  return value
    .replace(/\u03C0/g, 'ط')
    .replace(
      ARABIC_OPTION_REF_RE,
      (_m, prefix: string, openParen: string | undefined, opt: string, closeParen: string | undefined) => {
        const mapped = GAT_ARABIC_OPTION_LABELS[opt as 'A' | 'B' | 'C' | 'D'] ?? opt;
        return `${prefix} ${openParen ?? ''}${mapped}${closeParen ?? ''}`;
      }
    )
    .replace(STANDALONE_XY_PRODUCT_RE, 'س ص')
    .replace(STANDALONE_RADIUS_RE, () => (isCombinatoricsContext ? 'ر' : 'نق'))
    .replace(STANDALONE_VAR_RE, (match) => VARIABLE_MAP[match] ?? match);
}

/**
 * Applies GAT (القدرات) Arabic math notation (`0-9` -> `٠-٩`, `x, y, z` -> `س, ص, ع`)
 * only when `options.enabled` is explicitly `true`. Leaves STEP and default content untouched.
 */
export function formatArabicNotation(
  value: string,
  options?: ArabicNotationOptions
): string {
  if (!value || !options?.enabled) {
    return value;
  }

  let result = value;
  if (options.convertVariables !== false) {
    result = toArabicMathVariables(result);
  }
  if (options.convertDigits !== false) {
    result = toArabicIndicDigits(result);
  }
  return result;
}

/**
 * Localizes `<text>` and `<tspan>` content inside a GAT SVG diagram to Arabic-Indic digits (`٠-٩`)
 * and Arabic math variables (`س, ص, ع`) while preserving XML tags/attributes and preventing
 * degree-sign (`°`) bidi inversion.
 */
export function localizeGatSvgXml(svgXml: string): string {
  if (!svgXml || !/<svg\b/i.test(svgXml)) {
    return svgXml;
  }
  return svgXml.replace(
    /(<text\b[^>]*>)([\s\S]*?)(<\/text>)/gi,
    (_full, openTag: string, inner: string, closeTag: string) => {
      const updatedOpen = openTag.replace(/\bdirection="ltr"/gi, 'direction="rtl"');
      const localizedInner = inner
        .split(/(<[^>]+>|&(?:#[0-9]+|#x[0-9a-fA-F]+|[A-Za-z]+);)/g)
        .map((chunk, idx) => {
          if (idx % 2 === 1 || !chunk) return chunk;
          const converted = formatArabicNotation(chunk, { enabled: true });
          return converted.replace(
            /([\u0660-\u0669]+(?:\.[\u0660-\u0669]+)?)\s*°/g,
            '\u200E$1\u200E°\u200E'
          );
        })
        .join('');
      return `${updatedOpen}${localizedInner}${closeTag}`;
    }
  );
}
