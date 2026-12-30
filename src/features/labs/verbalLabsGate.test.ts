import { describe, expect, it } from 'vitest';
import { GAT_SKILL_LABS } from '../quiz-engine/labs/gatLabs';
import { REGISTERED_SKILL_LABS } from '../quiz-engine/labs/registry';

describe('Verbal Labs Removed & Quant 29 Retained Gate', () => {
  it('has zero verbal labs and zero STEP labs in registry', () => {
    expect(REGISTERED_SKILL_LABS.filter((l) => l.subject === 'gat-verbal').length).toBe(0);
    expect(REGISTERED_SKILL_LABS.some((l) => l.id.toLowerCase().includes('step'))).toBe(false);
  });

  it('keeps exactly 29 quantitative GAT labs and 169 total registered labs', () => {
    expect(GAT_SKILL_LABS.length).toBe(29);
    expect(GAT_SKILL_LABS.every((l) => l.subject === 'gat-quant')).toBe(true);
    expect(REGISTERED_SKILL_LABS.length).toBe(169);
  });
});
