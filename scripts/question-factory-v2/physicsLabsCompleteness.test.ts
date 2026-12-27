import { describe, expect, it } from 'vitest';
import { TAHSILI_PHYSICS_LABS } from '../../src/features/quiz-engine/labs/tahsiliPhysicsLabs';
import { resolveSkillLab } from '../../src/features/quiz-engine/labs/registry';
import { getInitialLabValues } from '../../src/features/quiz-engine/labs/types';
import { PHYSICS_FACTORY_TO_LIVE_SLUG_MAP } from './liveSkillSlugMap';

const ALL_32_PHYSICS_SLUGS = [
  'phys_10_01', 'phys_10_02', 'phys_10_03', 'phys_10_04', 'phys_10_05', 'phys_10_06',
  'phys_11_01', 'phys_11_02', 'phys_11_03', 'phys_11_04', 'phys_11_05',
  'phys_11_06', 'phys_11_07', 'phys_11_08', 'phys_11_09', 'phys_11_10',
  'phys_12_01', 'phys_12_02', 'phys_12_03', 'phys_12_04', 'phys_12_05',
  'phys_12_06', 'phys_12_07', 'phys_12_08', 'phys_12_09', 'phys_12_10',
  'phys_12_11', 'phys_12_12', 'phys_12_13', 'phys_12_14', 'phys_12_15', 'phys_12_16',
];

describe('Tahsili Physics Labs Completeness (32/32 + All Live Slugs)', () => {
  it('registers all 41 physics labs with interactive controls, visual preview, and computed checkQuestion', () => {
    expect(TAHSILI_PHYSICS_LABS).toHaveLength(41);

    for (const slug of ALL_32_PHYSICS_SLUGS) {
      const lab = resolveSkillLab({ track: 'tahsili', subject: 'physics', skillSlug: slug });
      expect(lab, `Missing lab for factory slug ${slug}`).not.toBeNull();
      expect(lab!.subject).toBe('physics');
      expect(lab!.prediction, `Missing predict-before-manipulate on ${slug}`).toBeDefined();
      expect(lab!.prediction!.choices).toHaveLength(3);
      expect(lab!.controls.length).toBeGreaterThanOrEqual(1);

      const initial = getInitialLabValues(lab!);
      const out1 = lab!.compute(initial);
      expect(out1.formulaLtr.length).toBeGreaterThan(0);
      expect(out1.resultValueLtr.length).toBeGreaterThan(0);
      expect(out1.visual).toBeDefined();
      expect(out1.checkQuestion).toBeDefined();
      expect(out1.checkQuestion!.options).toHaveLength(4);
      expect(out1.checkQuestion!.correctIndex).toBeGreaterThanOrEqual(0);
      expect(out1.checkQuestion!.correctIndex).toBeLessThan(4);

      // Manipulating first slider recomputes checkQuestion key dynamically
      const firstSlider = lab!.controls.find((c) => c.kind === 'slider');
      if (firstSlider && firstSlider.kind === 'slider') {
        const nextVal =
          firstSlider.defaultValue + firstSlider.step <= firstSlider.max
            ? Number((firstSlider.defaultValue + firstSlider.step).toFixed(2))
            : Number((firstSlider.defaultValue - firstSlider.step).toFixed(2));
        const out2 = lab!.compute({ ...initial, [firstSlider.id]: nextVal });
        expect(out2.checkQuestion).toBeDefined();
        const key1 = out1.checkQuestion!.options[out1.checkQuestion!.correctIndex];
        const key2 = out2.checkQuestion!.options[out2.checkQuestion!.correctIndex];
        expect(key2).not.toBe(key1);
      }
    }
  });

  it('resolves EVERY live Supabase physics skill slug to a dedicated interactive physics lab', () => {
    const liveSlugs = Array.from(new Set(PHYSICS_FACTORY_TO_LIVE_SLUG_MAP.map((m) => m.liveSlug)));
    expect(liveSlugs.length).toBeGreaterThanOrEqual(37);

    for (const liveSlug of liveSlugs) {
      const lab = resolveSkillLab({ track: 'tahsili', subject: 'physics', skillSlug: liveSlug });
      expect(lab, `Unresolved live slug: ${liveSlug}`).not.toBeNull();
      expect(lab!.subject).toBe('physics');
      expect(lab!.prediction).toBeDefined();
      const out = lab!.compute(getInitialLabValues(lab!));
      expect(out.visual).toBeDefined();
      expect(out.checkQuestion).toBeDefined();
    }
  });
});
