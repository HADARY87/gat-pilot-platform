import { describe, expect, it } from 'vitest';
import { computeSessionScorePct } from '../dbErrors';

describe('existing score result priorities', () => {
  it('keeps explicit zero and uses accuracy before deriving a percentage', () => {
    expect(computeSessionScorePct({ score_pct: 0, accuracy_pct: 90 })).toBe(0);
    expect(computeSessionScorePct({ accuracy_pct: '62.5', correct_count: 3, total_questions: 3 })).toBe(62.5);
  });

  it('rounds a derived result and leaves an unavailable result blank', () => {
    expect(computeSessionScorePct({ correct_count: 2, total_questions: 3 })).toBe(66.67);
    expect(computeSessionScorePct({ total_questions: 0 })).toBeNull();
  });
});
