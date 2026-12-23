import { describe, expect, it } from 'vitest';
import { tokenizeMathText } from './MathText';

describe('math token compatibility', () => {
  it.each([
    ['\x09imes', '\\times'],
    ['\x09ext{value}', '\\text{value}'],
    ['\x0crac{1}{2}', '\\frac{1}{2}'],
    ['\x08eta', '\\beta'],
  ])('retains the repaired math segment for %j', (damaged, normal) => {
    const canonical = tokenizeMathText(`الناتج $${normal}$`);
    expect(canonical).toContainEqual({ type: 'inline-math', latex: normal });
    expect(tokenizeMathText(`الناتج $${damaged}$`)).toEqual(canonical);
  });
});
