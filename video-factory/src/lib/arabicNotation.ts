export interface ArabicNotationOptions {
  /** Enable GAT Arabic notation conversion (`0-9` -> `٠-٩`, `x, y, z` -> `س, ص, ع`). Defaults to `false`. */
  enabled?: boolean;
  /** Convert ASCII digits `0-9` to Arabic-Indic `٠-٩`. Defaults to `true` when `enabled` is `true`. */
  convertDigits?: boolean;
  /** Convert standalone math variables `x, y, z` to `س, ص, ع`. Defaults to `true` when `enabled` is `true`. */
  convertVariables?: boolean;
}

const ARABIC_INDIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'] as const;

const VARIABLE_MAP: Record<string, string> = {
  x: 'س',
  X: 'س',
  y: 'ص',
  Y: 'ص',
  z: 'ع',
  Z: 'ع',
};

const STANDALONE_VAR_RE = /(?<![\\A-Za-z])([xyzXYZ])(?![A-Za-z])/g;

/**
 * Converts ASCII digits (`0-9`) to Arabic-Indic digits (`٠-٩`).
 */
export function toArabicIndicDigits(value: string): string {
  return value.replace(/[0-9]/g, (digit) => ARABIC_INDIC_DIGITS[Number(digit)] ?? digit);
}

/**
 * Converts standalone Latin math variables (`x, y, z`) to Arabic variables (`س, ص, ع`)
 * without altering English words or LaTeX commands.
 */
export function toArabicMathVariables(value: string): string {
  return value.replace(STANDALONE_VAR_RE, (match) => VARIABLE_MAP[match] ?? match);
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
