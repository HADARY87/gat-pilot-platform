export type BidiExamContext = 'gat' | 'tahsili' | 'step';

export interface BidiToken {
  type: 'text' | 'ltr-island';
  value: string;
}

const ARABIC_INDIC_MAP: Record<string, string> = {
  '٠': '0',
  '١': '1',
  '٢': '2',
  '٣': '3',
  '٤': '4',
  '٥': '5',
  '٦': '6',
  '٧': '7',
  '٨': '8',
  '٩': '9',
};

/**
 * Converts Arabic-Indic digits (٠-٩) to Western digits (0-9).
 */
export function toWesternDigits(input: string): string {
  return input.replace(/[٠-٩]/g, (ch) => ARABIC_INDIC_MAP[ch] ?? ch);
}

/**
 * Normalizes reversed percents (%15, ٪15, ٪١٥) to canonical Western form (15%).
 */
export function normalizePercentTokens(input: string): string {
  return input
    .replace(/[%٪]\s*([0-9٠-٩]+(?:[.,٫][0-9٠-٩]+)?)/g, (_, num: string) => `${toWesternDigits(num).replace('٫', '.')}%`)
    .replace(/([0-9٠-٩]+(?:[.,٫][0-9٠-٩]+)?)\s*٪/g, (_, num: string) => `${toWesternDigits(num).replace('٫', '.')}%`);
}

// Unified atomic LTR island matcher for Arabic prose (GAT & Tahsili):
// 1. LaTeX-less Latin equations (f = R/2, v = f λ, 1/f = 1/do + 1/di, I = V/R, pH = 7)
// 2. Percentages (15%, 12.5%, -3%)
// 3. Numbers with SI/scientific units (9.8 m/s², 12 V, 4 Ω, 50 cm³, 25 °C, 500 nm)
// 4. Chemical formulas / exponents / roots / subscripts (H₂O, CO₂, 10^3, √25, m/s², x_i)
// 5. Standalone comparisons, fractions, signed numbers, arrows (≤, ≥, ≠, →, ←, 1/2, -5)
const CENTRAL_LTR_ISLAND_RE = new RegExp(
  [
    // Latin equation (at least one letter/symbol + operator + right side)
    String.raw`(?:[0-9]+\s*\/\s*)?[A-Za-z][A-Za-z0-9_⁰¹²³⁴⁵⁶⁷⁸⁹]*(?:\s*[+\-−–×÷*/]\s*(?:[0-9]+(?:[.,][0-9]+)?|[A-Za-zλμΩΔ][A-Za-z0-9_⁰¹²³⁴⁵⁶⁷⁸⁹]*))*\s*(?:=|<=|>=|≤|≥|≠|∝|<|>)\s*[-−–+]?(?:[0-9]+(?:[.,][0-9]+)?|[A-Za-zλμΩΔ][A-Za-z0-9_⁰¹²³⁴⁵⁶⁷⁸⁹]*)(?:\s*(?:[+\-−–×÷*/]|\s(?=[A-Za-zλμΩΔ]))\s*(?:[0-9]+(?:[.,][0-9]+)?|[A-Za-zλμΩΔ][A-Za-z0-9_⁰¹²³⁴⁵⁶⁷⁸⁹]*))*`,
    // Percentage
    String.raw`[-−–+]?[0-9]+(?:[.,][0-9]+)?\s*%`,
    // Number + SI/science unit
    String.raw`[-−–+]?[0-9]+(?:[.,][0-9]+)?\s*(?:cm³|cm²|m\/s²|m\/s|km\/h|km|mm|nm|µF|μF|µC|μC|nC|kg|mg|mol|atm|ohm|Ω|Pa|kPa|Hz|kHz|kJ|kW|mA|mL|eV|lux|°C|°|J|V|A|C|N|W|M|K|L|T|s|m)(?![A-Za-z])`,
    // Roots & exponents
    String.raw`√\s*\(?[0-9A-Za-z.+−\-*/]+\)?`,
    String.raw`[0-9A-Za-z]+\^(?:\{[^}]+\}|[0-9A-Za-z+\-]+)`,
    // Chemical formulas / Latin symbols with subscripts (e.g. H₂O, CO₂, d_o, v_f)
    String.raw`[A-Z][a-z]?(?:[₀₁₂₃₄₅₆₇₈₉]+|[0-9]+)(?:[A-Z][a-z]?(?:[₀₁₂₃₄₅₆₇₈₉]+|[0-9]+)*)*`,
    String.raw`[A-Za-z]+_[A-Za-z0-9]+`,
    // Coordinate pairs (e.g. (0, b), (3, -5))
    String.raw`\([+-−–]?\s*[0-9A-Za-z.]+\s*,\s*[+-−–]?\s*[0-9A-Za-z.]+\)`,
    // Symbolic signed fractions (e.g. -1/m, 1/f)
    String.raw`[-−–+]?[0-9A-Za-z]+\s*\/\s*[0-9A-Za-z]+`,
    // Plain arithmetic / fractions / signed numbers
    String.raw`[-−–+]?[0-9]+(?:[.,][0-9]+)?(?:\s*\/\s*[0-9]+(?:[.,][0-9]+)?)+`,
    String.raw`[0-9]+(?:[.,][0-9]+)?\s*[+\-−–×÷≤≥≠<>]\s*[0-9]+(?:[.,][0-9]+)?`,
    String.raw`[-−–][0-9]+(?:[.,][0-9]+)?`,
    // Standalone arrows
    String.raw`(?:<=>|->|=>|<-|⇌|→|←|⇒|⇔)`,
  ]
    .map((p) => `(?:${p})`)
    .join('|'),
  'g'
);

/**
 * Splits any Arabic/mixed string into plain text and isolated LTR islands.
 * For `step` context (full English), returns the entire text as a single LTR island.
 */
export function tokenizeBidiText(
  raw: string,
  context: BidiExamContext = 'tahsili'
): BidiToken[] {
  if (!raw) return [];
  if (context === 'step') {
    return [{ type: 'ltr-island', value: raw }];
  }

  const normalized = normalizePercentTokens(raw);
  const tokens: BidiToken[] = [];
  let lastIndex = 0;

  CENTRAL_LTR_ISLAND_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = CENTRAL_LTR_ISLAND_RE.exec(normalized)) !== null) {
    const start = match.index;
    const end = start + match[0].length;
    if (start > lastIndex) {
      tokens.push({ type: 'text', value: normalized.slice(lastIndex, start) });
    }
    tokens.push({ type: 'ltr-island', value: match[0] });
    lastIndex = end;
  }

  if (lastIndex < normalized.length) {
    tokens.push({ type: 'text', value: normalized.slice(lastIndex) });
  }

  return tokens.length > 0 ? tokens : [{ type: 'text', value: normalized }];
}
