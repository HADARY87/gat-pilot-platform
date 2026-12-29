import { describe, expect, it } from 'vitest';
import { RICH_MODEL_LABS } from './richModelLabs.data';

describe('14 Rich Model Labs Contract', () => {
  it('contains exactly 14 unique model labs with POET fields and no STEP sliders', () => {
    expect(RICH_MODEL_LABS.length).toBe(14);
    const ids = new Set(RICH_MODEL_LABS.map((l) => l.id));
    expect(ids.size).toBe(14);

    for (const lab of RICH_MODEL_LABS) {
      expect(lab.hookAr.length).toBeGreaterThan(5);
      expect(lab.predictionOptions.length).toBe(3);
      expect([0, 1, 2]).toContain(lab.correctIndex);
      expect(lab.summaryPoints.length).toBe(3);
      expect(lab.transferPromptAr.length).toBeGreaterThan(5);
      expect(lab.transferAnswerAr.length).toBeGreaterThan(0);
    }

    const reading = RICH_MODEL_LABS.find((l) => l.id === 'model_13_step_reading');
    const cond = RICH_MODEL_LABS.find((l) => l.id === 'model_14_step_conditionals');
    expect(reading?.usesSlider).toBe(false);
    expect(cond?.usesSlider).toBe(false);
  });
});
