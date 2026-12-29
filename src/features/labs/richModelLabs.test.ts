import { describe, expect, it } from 'vitest';
import { RICH_MODEL_LABS } from './richModelLabs.data';

const EXACT_12_TITLES = [
  'المقذوفات',
  'الدوائر الكهربائية',
  'الرقم الهيدروجيني',
  'النظائر',
  'مربع بانيت',
  'البناء الضوئي',
  'المشتقة والميل',
  'مماسا الدائرة',
  'النسب المئوية',
  'السرعة والزمن',
  'التناظر اللفظي',
  'إكمال الجمل',
] as const;

describe('12 Exact Rich Model Labs Contract', () => {
  it('contains exactly the 12 verbatim titles with no STEP models', () => {
    expect(RICH_MODEL_LABS.length).toBe(12);
    expect(RICH_MODEL_LABS.map((l) => l.titleAr)).toEqual([...EXACT_12_TITLES]);
    expect(RICH_MODEL_LABS.some((l) => l.id.includes('step'))).toBe(false);
  });
});
