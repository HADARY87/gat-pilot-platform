import { describe, expect, it } from 'vitest';
import {
  normalizePercentTokens,
  tokenizeBidiText,
  toWesternDigits,
} from '../../src/lib/bidiTokenizer';
import {
  BIDI_GOLDEN_FIXTURES,
  validateAndNormalizeBidiText,
} from './bidiArchitectureValidator';

describe('Central BiDi Architecture (GAT, Tahsili, STEP)', () => {
  it('auto-isolates GAT percentages (15%), normalizing reversed %15 and ٪١٥', () => {
    expect(normalizePercentTokens('خصم بنسبة %15 ثم ٪١٥')).toBe('خصم بنسبة 15% ثم 15%');
    const tokens = tokenizeBidiText('ارتفعت الأرباح بنسبة %15 في العام الأول.', 'gat');
    const islands = tokens.filter((t) => t.type === 'ltr-island').map((t) => t.value);
    expect(islands).toContain('15%');
  });

  it('auto-isolates Tahsili physics equations, units, roots, exponents, and subscripts without author markup', () => {
    const sample = 'في المرآة المقعرة f = R/2 وسرعة الموجة v = f λ والتسارع -9.8 m/s² ومركب H₂O ونتيجة √25';
    const tokens = tokenizeBidiText(sample, 'tahsili');
    const islands = tokens.filter((t) => t.type === 'ltr-island').map((t) => t.value);
    expect(islands.some((i) => i.includes('f = R/2'))).toBe(true);
    expect(islands.some((i) => i.includes('v = f λ'))).toBe(true);
    expect(islands.some((i) => i.includes('-9.8 m/s²'))).toBe(true);
    expect(islands.some((i) => i.includes('H₂O'))).toBe(true);
    expect(islands.some((i) => i.includes('√25'))).toBe(true);
  });

  it('covers regression corpus: formulas, exponents, fractions, units, English terms, percentages, mixed options', () => {
    const cases: Array<{ ctx: 'gat' | 'tahsili' | 'step'; input: string; expectIsland: string }> = [
      { ctx: 'tahsili', input: 'معادلة المرآة f = R/2', expectIsland: 'f = R/2' },
      { ctx: 'tahsili', input: 'العدسة الرقيقة 1/f = 1/do + 1/di', expectIsland: '1/f = 1/do + 1/di' },
      { ctx: 'tahsili', input: 'قانون أوم I = V/R عند 12 V ومقاومة 4 Ω', expectIsland: '12 V' },
      { ctx: 'tahsili', input: 'قيمة الثابت 10^3 والكتلة 50 cm³ عند 25 °C', expectIsland: '10^3' },
      { ctx: 'tahsili', input: 'الكسر 3/4 يعادل 75% تقريباً', expectIsland: '3/4' },
      { ctx: 'gat', input: 'زيادة بنسبة ٪١٥ ثم خصم 20%', expectIsland: '15%' },
      { ctx: 'tahsili', input: 'الطاقة الحركية 500 nm وسرعة 9.8 m/s²', expectIsland: '9.8 m/s²' },
      { ctx: 'tahsili', input: 'الوسط المتعادل pH = 7 لمركب H₂O', expectIsland: 'pH = 7' },
      { ctx: 'step', input: 'English passage with 15% growth and 10:30 AM.', expectIsland: 'English passage with 15% growth and 10:30 AM.' },
    ];
    for (const c of cases) {
      const islands = tokenizeBidiText(c.input, c.ctx)
        .filter((t) => t.type === 'ltr-island')
        .map((t) => t.value);
      expect(
        islands.some((i) => i.includes(c.expectIsland)),
        `Expected island "${c.expectIsland}" in [${islands.join(', ')}] for "${c.input}"`
      ).toBe(true);
    }
  });

  it('keeps STEP context as a single full-English LTR island', () => {
    const tokens = tokenizeBidiText('She has lived in Riyadh since 2021 (100% certain).', 'step');
    expect(tokens).toEqual([
      { type: 'ltr-island', value: 'She has lived in Riyadh since 2021 (100% certain).' },
    ]);
  });

  it('factory validator passes all 5 golden fixtures across GAT, Tahsili, and STEP', () => {
    for (const fx of BIDI_GOLDEN_FIXTURES) {
      const res = validateAndNormalizeBidiText(fx.input, fx.context);
      expect(res.normalizedText, `canonical mismatch for ${fx.id}`).toBe(fx.expectedCanonical);
      for (const def of fx.expectedDefects) {
        expect(res.defects, `missing defect ${def} for ${fx.id}`).toContain(def);
      }
      if (fx.expectedDefects.length === 0) {
        expect(res.valid).toBe(true);
      }
    }
    expect(toWesternDigits('٠١٢٣٤٥٦٧٨٩')).toBe('0123456789');
  });
});
