import { describe, expect, it } from 'vitest';
import { GAT_SKILL_LABS } from '../quiz-engine/labs/gatLabs';

describe('Verbal GAT Labs Exact Gate (15 labs)', () => {
  const verbalLabs = GAT_SKILL_LABS.filter((lab) => lab.subject === 'gat-verbal');

  it('has exactly 15 verbal labs and zero STEP labs', () => {
    expect(verbalLabs.length).toBe(15);
    expect(GAT_SKILL_LABS.some((l) => l.id.toLowerCase().includes('step'))).toBe(false);
  });

  it('rejects trap == rule on every verbal lab', () => {
    for (const lab of verbalLabs) {
      expect(lab.prediction).toBeTruthy();
      expect(lab.trapNoteAr.trim()).not.toBe(lab.prediction!.revealAr.trim());
    }
  });

  it('rejects generic arithmetic check questions on every verbal lab', () => {
    for (const lab of verbalLabs) {
      const out = lab.compute({});
      expect(out.checkQuestion).toBeTruthy();
      const prompt = out.checkQuestion!.promptAr;
      expect(prompt).not.toMatch(/وزادت بمقدار|خطوة متبقية|دقة التوقع/);
      expect(out.checkQuestion!.options.length).toBe(3);
      expect(new Set(out.checkQuestion!.options).size).toBe(3);
    }
  });

  it('has 3 distinct prediction choices and valid correctIndex', () => {
    for (const lab of verbalLabs) {
      const pred = lab.prediction!;
      expect(pred.choices.length).toBe(3);
      expect(new Set(pred.choices).size).toBe(3);
      expect(pred.correctIndex).toBeGreaterThanOrEqual(0);
      expect(pred.correctIndex).toBeLessThanOrEqual(2);
    }
  });
});
