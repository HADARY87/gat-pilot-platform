import { describe, expect, it } from 'vitest';
import {
  STEP_CAPSULES,
  STEP_CAPSULE_COUNT_BY_BUCKET,
  resolveStepCapsule,
} from './stepCapsules';

describe('STEP per-skill capsules', () => {
  it('covers all 36 skills: Reading 19, Grammar 9, Listening 3, Compositional 5', () => {
    expect(STEP_CAPSULES).toHaveLength(36);
    expect(STEP_CAPSULE_COUNT_BY_BUCKET).toEqual({
      reading: 19,
      grammar: 9,
      listening: 3,
      compositional: 5,
    });
    expect(new Set(STEP_CAPSULES.map((c) => c.key)).size).toBe(36);
  });

  it('every capsule has rule, pattern, problem, steps, worked example, answer, trap, shortcut', () => {
    for (const capsule of STEP_CAPSULES) {
      const l = capsule.lesson;
      expect(l.title_ar?.trim(), capsule.key).toBeTruthy();
      expect(l.core_rule_ar?.trim(), capsule.key).toBeTruthy();
      expect(l.equation_ar?.trim(), capsule.key).toBeTruthy();
      expect(l.problem_ar?.trim(), capsule.key).toBeTruthy();
      expect(l.steps?.length, capsule.key).toBeGreaterThanOrEqual(3);
      expect(l.worked_example_ar?.trim(), capsule.key).toBeTruthy();
      expect(l.final_answer_ar?.trim(), capsule.key).toBeTruthy();
      expect(l.common_trap_ar?.trim(), capsule.key).toBeTruthy();
      expect(l.shortcut_ar?.trim(), capsule.key).toBeTruthy();
    }
  });

  it('resolves distinct capsules for representative skills in each bucket', () => {
    const cases: Array<[string, string, string]> = [
      ['step-reading-main-idea', 'الفكرة الرئيسة', 'الفكرة الرئيسة (Main Idea)'],
      ['step-grammar-conditionals', 'الجمل الشرطية', 'الجمل الشرطية (Conditionals)'],
      ['step-listening-details', 'التفاصيل في المسموع', 'التفاصيل في المسموع (Listening Details)'],
      ['step-compositional-punctuation', 'علامات الترقيم', 'علامات الترقيم (Punctuation)'],
      ['step-reading-pronoun-reference', 'مرجع الضمير', 'مرجع الضمير (Pronoun Reference)'],
      ['step-listening-inference', 'الاستنتاج في المسموع', 'الاستنتاج ونبرة المتحدث (Listening Inference)'],
    ];
    for (const [slug, title, expected] of cases) {
      expect(resolveStepCapsule(slug, title)?.title_ar, slug).toBe(expected);
    }
  });

  it('returns null for unknown skills so the bundle template fallback applies', () => {
    expect(resolveStepCapsule('step-unknown-xyz', 'مهارة غير معروفة')).toBeNull();
    expect(resolveStepCapsule('', '')).toBeNull();
    expect(resolveStepCapsule(null, null)).toBeNull();
  });
});
