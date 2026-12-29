import { describe, expect, it } from 'vitest';
import { TAHSILI_PHYSICS_LABS } from '../../src/features/quiz-engine/labs/tahsiliPhysicsLabs';
import { getInitialLabValues } from '../../src/features/quiz-engine/labs/types';
import { resolveSkillLab } from '../../src/features/quiz-engine/labs/registry';
import { PHYSICS_FACTORY_TO_LIVE_SLUG_MAP } from './liveSkillSlugMap';

describe('Physics Labs Philosophy Redesign (41/41 misconception-targeted + Heat phenomenon)', () => {
  it('zero generic prediction templates across all 41 physics labs and every prompt is unique', () => {
    expect(TAHSILI_PHYSICS_LABS).toHaveLength(41);
    const prompts = new Set<string>();
    for (const lab of TAHSILI_PHYSICS_LABS) {
      const prompt = lab.prediction?.promptAr ?? '';
      expect(prompt.length, `empty prediction for ${lab.id}`).toBeGreaterThan(20);
      expect(prompt, `generic template left in ${lab.id}`).not.toContain('إذا ضاعفنا المؤثر الأساسي');
      expect(prompts.has(prompt), `duplicate prediction in ${lab.id}`).toBe(false);
      prompts.add(prompt);
    }
    expect(prompts.size).toBe(41);
  });

  it('Heat lab (phys_11_06) simulates particle phenomenon, thermal expansion, and heat flow equilibrium', () => {
    const heatLab = TAHSILI_PHYSICS_LABS.find((l) => l.id === 'phys_11_06');
    expect(heatLab).toBeDefined();
    const out = heatLab!.compute(getInitialLabValues(heatLab!));
    expect(out.visual?.kind).toBe('physics-heat');
    if (out.visual?.kind === 'physics-heat') {
      expect(out.visual.tempHotC).toBe(80);
      expect(out.visual.tempColdC).toBe(20);
      expect(out.visual.eqTempC).toBe(50);
      expect(out.visual.expansionPct).toBeGreaterThan(0);
    }
    expect(out.checkQuestion?.promptAr).toContain('الاتزان');
  });

  it('resolves all 37 unique live physics skill slugs cleanly', () => {
    const unique = [...new Set(PHYSICS_FACTORY_TO_LIVE_SLUG_MAP.map((m) => m.liveSlug))];
    expect(unique).toHaveLength(37);
    for (const slug of unique) {
      const lab = resolveSkillLab({ track: 'tahsili', skillSlug: slug, subject: 'physics' });
      expect(lab, `missing lab for live slug ${slug}`).not.toBeNull();
    }
  });
});
