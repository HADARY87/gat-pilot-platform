import { describe, expect, it } from 'vitest';
import {
  formatExponentsAndLimits,
  hasMissingDiagramReference,
  isMeaningfulDistractorText,
  isolateMathAndUnits,
  MISSING_DIAGRAM_WARNING_AR,
  normalizeOptionText,
  resolveDistractorTrapMessage,
  resolveTrackBadgeLabel,
  stripBackticks,
} from '../textSanitizer';

describe('textSanitizer.stripBackticks', () => {
  it('removes wrapping backticks from (1, 2), 5, and AA x aa', () => {
    expect(stripBackticks('النقطة `(1, 2)` تقع في الربع الأول')).toBe(
      'النقطة (1, 2) تقع في الربع الأول'
    );
    expect(stripBackticks('الناتج يساوي `5` فقط')).toBe('الناتج يساوي 5 فقط');
    expect(stripBackticks('التزاوج `AA x aa` يعطي جيلاً هجيناً')).toBe(
      'التزاوج AA x aa يعطي جيلاً هجيناً'
    );
  });

  it('removes wrapping and lone backticks while keeping KaTeX math expressions intact', () => {
    expect(stripBackticks('احسب قيمة `$x^2 + 2x + 1$` عندما `x = 3`')).toBe(
      'احسب قيمة $x^2 + 2x + 1$ عندما x = 3'
    );
    expect(stripBackticks('المعادلة `$$\\frac{a}{b} = 5$$` صحيحة')).toBe(
      'المعادلة $$\\frac{a}{b} = 5$$ صحيحة'
    );
    expect(stripBackticks('قيمة `س + 1 = 5')).toBe('قيمة س + 1 = 5');
    expect(stripBackticks('`$$\\sqrt{x + y}$$` و `(1, 2)`')).toBe(
      '$$\\sqrt{x + y}$$ و (1, 2)'
    );
  });
});

describe('textSanitizer.resolveDistractorTrapMessage', () => {
  it('ignores empty, short (< 15 chars), enum, and truncated values like "يحدث"', () => {
    expect(isMeaningfulDistractorText('')).toBe(false);
    expect(isMeaningfulDistractorText('يحدث')).toBe(false);
    expect(isMeaningfulDistractorText('trap_or_unit_mismatch')).toBe(false);
    expect(isMeaningfulDistractorText('خطأ شائع')).toBe(false);
    expect(
      isMeaningfulDistractorText('هذا الخيار يخلط بين معامل التحويل والمقام في القانون الأساسي')
    ).toBe(true);
  });

  it('builds a coherent fallback from explanation_ar when distractor text is truncated', () => {
    const res = resolveDistractorTrapMessage({
      candidates: ['يحدث', 'correct'],
      selectedOptionLabel: 'ب',
      correctOptionLabel: 'أ',
      explanationAr: 'لأن الصيغة الوراثية `AA x aa` تنتج جميع الأفراد بطراز هجين `Aa`.',
    });
    expect(res.hasSpecificReason).toBe(false);
    expect(res.text).toContain('ب');
    expect(res.text).toContain('أ');
    expect(res.text).toContain('AA x aa');
    expect(res.text).not.toContain('`');
    expect(res.text).not.toContain('يحدث');
  });
});

describe('textSanitizer.resolveTrackBadgeLabel', () => {
  it('maps tahsili track and subject instead of falling back to مهارة قدرات', () => {
    expect(resolveTrackBadgeLabel({ examSlug: 'tahsili', subject: 'biology' })).toBe(
      'الأحياء وعلوم البيئة • التحصيلي'
    );
    expect(resolveTrackBadgeLabel({ examSlug: 'tahsili' })).toBe('التحصيلي');
    expect(resolveTrackBadgeLabel({ examSlug: 'step' })).toBe('مهارة STEP');
    expect(resolveTrackBadgeLabel({ examSlug: 'gat' })).toBe('مهارة قدرات');
  });
});

describe('textSanitizer.isolateMathAndUnits', () => {
  it('wraps negative tokens and trig/radical expressions in LRI/PDI', () => {
    expect(isolateMathAndUnits('-0.5')).toBe('\u2066-0.5\u2069');
    expect(isolateMathAndUnits('-sqrt(3)/2')).toBe('\u2066-sqrt(3)/2\u2069');
    expect(isolateMathAndUnits('-5/12')).toBe('\u2066-5/12\u2069');
    expect(isolateMathAndUnits('قيمة cos(120°) تساوي -0.5')).toBe(
      'قيمة \u2066cos(120°)\u2069 تساوي \u2066-0.5\u2069'
    );
    expect(isolateMathAndUnits('المتطابقة sin²(θ) + cos²(θ) = 1 صحيحة')).toBe(
      'المتطابقة \u2066sin²(θ) + cos²(θ) = 1\u2069 صحيحة'
    );
  });

  it('wraps numeric values with units and degrees in LRI/PDI without double-wrapping', () => {
    expect(isolateMathAndUnits('الشغل يساوي 72 J عند شحنة 6 C وفرق جهد 12 V')).toBe(
      'الشغل يساوي \u206672 J\u2069 عند شحنة \u20666 C\u2069 وفرق جهد \u206612 V\u2069'
    );
    expect(isolateMathAndUnits('التيار 8 A أو 2 A والطاقة 0.5 J')).toBe(
      'التيار \u20668 A\u2069 أو \u20662 A\u2069 والطاقة \u20660.5 J\u2069'
    );
    expect(isolateMathAndUnits('الزاوية 45° أو 90°')).toBe(
      'الزاوية \u206645°\u2069 أو \u206690°\u2069'
    );
    // Idempotent & preserves KaTeX segments
    const once = normalizeOptionText('`-0.5` و `72 J` و `$x^2 - 1$`');
    expect(once).toBe('\u2066-0.5\u2069 و \u206672 J\u2069 و $x^2 - 1$');
    expect(isolateMathAndUnits(once)).toBe(once);
  });
});

describe('textSanitizer.hasMissingDiagramReference', () => {
  it('flags stems referencing a circuit/diagram when image asset is missing or broken', () => {
    expect(
      hasMissingDiagramReference({
        stem_ar: 'في الدائرة الموضحة، احسب التيار الكهربائي المار في المقاومة.',
        media_rel_path: null,
        image_url: null,
      })
    ).toBe(true);

    expect(
      hasMissingDiagramReference({
        stem_ar: 'في الدائرة الموضحة، احسب التيار الكهربائي المار في المقاومة.',
        media_rel_path: 'questions/circuit-1.png',
      })
    ).toBe(false);

    expect(
      hasMissingDiagramReference(
        {
          stem_ar: 'في الدائرة الموضحة، احسب التيار الكهربائي المار في المقاومة.',
          media_rel_path: 'questions/circuit-1.png',
        },
        true
      )
    ).toBe(true);

    expect(
      hasMissingDiagramReference({
        stem_ar: 'ما قيمة cos(120°)؟',
        media_rel_path: null,
      })
    ).toBe(false);

    expect(MISSING_DIAGRAM_WARNING_AR).toContain('تنبيه:');
  });
});

describe('textSanitizer.formatExponentsAndLimits & derivatives/integrals', () => {
  it('converts caret exponents and normalizes limits & rational expressions idempotently', () => {
    expect(formatExponentsAndLimits('x^2')).toBe('x²');
    expect(formatExponentsAndLimits('x^3 + (x^2 - 4)')).toBe('x³ + (x² - 4)');

    const limitRes = normalizeOptionText('احسب lim_{x -> 2} (x - 2) / (x^2 - 4)');
    expect(limitRes).toBe('احسب \u2066lim (x → 2)\u2069 \u2066(x - 2) / (x² - 4)\u2069');
    expect(normalizeOptionText(limitRes)).toBe(limitRes);

    // Preserves KaTeX expressions untouched
    expect(formatExponentsAndLimits('الصيغة $x^2 + 10^-4$ خارجياً x^2')).toBe(
      'الصيغة $x^2 + 10^-4$ خارجياً x²'
    );
  });

  it('formats negative exponents and keeps trailing units attached inside LRI/PDI', () => {
    expect(normalizeOptionText('10^-10 M')).toBe('\u206610⁻¹⁰ M\u2069');
    expect(normalizeOptionText('10^-4 M')).toBe('\u206610⁻⁴ M\u2069');
    expect(normalizeOptionText('10^-7 M')).toBe('\u206610⁻⁷ M\u2069');
    expect(normalizeOptionText('المقاومة 12 ohm والشحنة 6 C')).toBe(
      'المقاومة \u206612 ohm\u2069 والشحنة \u20666 C\u2069'
    );
    expect(normalizeOptionText(normalizeOptionText('10^-10 M'))).toBe('\u206610⁻¹⁰ M\u2069');
  });

  it('repairs corrupted Arabic integral phrasing without breaking valid ∫ expressions', () => {
    const repaired = normalizeOptionText('احسب التكامل المحدد من 0 إلى 4 ل 2 dx.');
    expect(repaired).toBe('احسب التكامل المحدد \u2066∫_{0}^{4} 2 dx\u2069.');
    expect(normalizeOptionText(repaired)).toBe(repaired);

    const validIntegral = normalizeOptionText('احسب ∫_{0}^{4} 2x dx.');
    expect(validIntegral).toBe('احسب \u2066∫_{0}^{4} 2x dx\u2069.');
  });

  it('isolates derivative expressions and inequalities so primes and operators never flip', () => {
    expect(normalizeOptionText("إذا كانت f''(x) > 0 فالدالة مقعرة لأعلى")).toBe(
      "إذا كانت \u2066f''(x) > 0\u2069 فالدالة مقعرة لأعلى"
    );
    expect(normalizeOptionText("الشرط 0 < f''(x) يحدد التقعر")).toBe(
      "الشرط \u20660 < f''(x)\u2069 يحدد التقعر"
    );
    expect(normalizeOptionText("المشتقة f'(x) و f''(x) < 0")).toBe(
      "المشتقة \u2066f'(x)\u2069 و \u2066f''(x) < 0\u2069"
    );
  });
});
