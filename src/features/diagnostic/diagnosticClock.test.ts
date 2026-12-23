import { expect, it } from 'vitest';
import { diagnosticRemainingSeconds } from './diagnosticClock';

it('counts elapsed wall-clock time even when no interval callback fired', () => {
  const start = 10_000;
  const deadline = start + 8 * 60 * 1000;
  expect(diagnosticRemainingSeconds(deadline, start)).toBe(480);
  expect(diagnosticRemainingSeconds(deadline, start + 240_300)).toBe(240);
  expect(diagnosticRemainingSeconds(deadline, deadline - 1)).toBe(1);
  expect(diagnosticRemainingSeconds(deadline, deadline + 30_000)).toBe(0);
});
