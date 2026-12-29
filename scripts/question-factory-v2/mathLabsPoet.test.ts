import { describe, expect, it } from 'vitest';
import { MATH_LAB_PREDICTIONS } from '../../src/features/quiz-engine/labs/mathLabPredictions';
import { TAHSILI_MATH_LABS } from '../../src/features/quiz-engine/labs/tahsiliMathLabs';
import { PHYSICS_LAB_PREDICTIONS } from '../../src/features/quiz-engine/labs/physicsLabPredictions';

describe('Pack 4 Priority 1: Tahsili Math POET & Source Index Diversity', () => {
  it('gives all 22 Tahsili math labs a unique, skill-specific POET prediction', () => {
    expect(TAHSILI_MATH_LABS.length).toBe(22);
    const seenPrompts = new Set<string>();
    for (const lab of TAHSILI_MATH_LABS) {
      expect(lab.prediction, `missing prediction on ${lab.id}`).toBeDefined();
      expect(lab.prediction!.choices.length).toBe(3);
      expect([0, 1, 2]).toContain(lab.prediction!.correctIndex);
      seenPrompts.add(lab.prediction!.promptAr);
    }
    expect(seenPrompts.size).toBe(22);
  });

  it('distributes source correctIndex evenly across 0, 1, and 2 in both math and physics predictions', () => {
    const mathDist = [0, 0, 0];
    for (const pred of Object.values(MATH_LAB_PREDICTIONS)) {
      mathDist[pred.correctIndex] += 1;
    }
    expect(mathDist[0]).toBeGreaterThanOrEqual(5);
    expect(mathDist[1]).toBeGreaterThanOrEqual(5);
    expect(mathDist[2]).toBeGreaterThanOrEqual(5);

    const physDist = [0, 0, 0];
    for (const pred of Object.values(PHYSICS_LAB_PREDICTIONS)) {
      physDist[pred.correctIndex] += 1;
    }
    expect(physDist[0]).toBeGreaterThanOrEqual(10);
    expect(physDist[1]).toBeGreaterThanOrEqual(10);
    expect(physDist[2]).toBeGreaterThanOrEqual(10);
  });
});
