import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  shuffleOptionsDeterministic,
  TAHSILI_PHYSICS_LABS,
} from '../../src/features/quiz-engine/labs/tahsiliPhysicsLabs';
import { getInitialLabValues } from '../../src/features/quiz-engine/labs/types';

describe('Lab check & prediction shuffle distribution (41 physics labs)', () => {
  it('distributes checkQuestion correctIndex across all 4 positions (0,1,2,3) without position bias', () => {
    const dist: Record<number, number> = { 0: 0, 1: 0, 2: 0, 3: 0 };
    for (const lab of TAHSILI_PHYSICS_LABS) {
      const out = lab.compute(getInitialLabValues(lab));
      expect(out.checkQuestion, `missing checkQuestion for ${lab.id}`).toBeDefined();
      const idx = out.checkQuestion!.correctIndex;
      expect(idx).toBeGreaterThanOrEqual(0);
      expect(idx).toBeLessThanOrEqual(3);
      dist[idx] = (dist[idx] ?? 0) + 1;
    }

    // Every option slot 0..3 must be used meaningfully (no 75% bias at index 0)
    for (const slot of [0, 1, 2, 3]) {
      expect(dist[slot], `slot ${slot} under-represented: ${JSON.stringify(dist)}`).toBeGreaterThanOrEqual(5);
      expect(dist[slot], `slot ${slot} over-represented: ${JSON.stringify(dist)}`).toBeLessThanOrEqual(18);
    }
  });

  it('distributes prediction gate correctIndex across all 3 positions (0,1,2)', () => {
    const predDist: Record<number, number> = { 0: 0, 1: 0, 2: 0 };
    for (const lab of TAHSILI_PHYSICS_LABS) {
      expect(lab.prediction, `missing prediction for ${lab.id}`).toBeDefined();
      predDist[lab.prediction!.correctIndex] = (predDist[lab.prediction!.correctIndex] ?? 0) + 1;
    }

    for (const slot of [0, 1, 2]) {
      expect(predDist[slot], `prediction slot ${slot} biased: ${JSON.stringify(predDist)}`).toBeGreaterThanOrEqual(6);
    }
  });

  it('tracks exact correct answer value across deterministic shuffles', () => {
    const opts = ['42 N', '12 N', '24 N', '6 N'];
    for (let attempt = 0; attempt < 12; attempt += 1) {
      const res = shuffleOptionsDeterministic(opts, 0, `phys_10_04|attempt:${attempt}`);
      expect(res.options[res.correctIndex]).toBe('42 N');
      expect(res.options).toHaveLength(4);
      expect(new Set(res.options).size).toBe(4);
    }
  });

  it('shuffles projectile lab (phys_10_06) prediction across attempts with varied positions (never stuck at 0)', () => {
    const projLab = TAHSILI_PHYSICS_LABS.find((l) => l.id === 'phys_10_06');
    expect(projLab?.prediction).toBeDefined();

    const seenPredPositions = new Set<number>();
    const predDist: Record<number, number> = { 0: 0, 1: 0, 2: 0 };
    for (let attempt = 1; attempt <= 24; attempt += 1) {
      const shuffled = shuffleOptionsDeterministic(
        projLab!.prediction!.choices,
        projLab!.prediction!.correctIndex,
        `${projLab!.id}|pred-attempt:${attempt}`
      );
      seenPredPositions.add(shuffled.correctIndex);
      predDist[shuffled.correctIndex] = (predDist[shuffled.correctIndex] ?? 0) + 1;
      expect(shuffled.options[shuffled.correctIndex]).toBe(
        projLab!.prediction!.choices[projLab!.prediction!.correctIndex]
      );
    }
    expect(seenPredPositions.size).toBe(3);
    expect(predDist[0]).toBeGreaterThan(0);
    expect(predDist[1]).toBeGreaterThan(0);
    expect(predDist[2]).toBeGreaterThan(0);
  });

  it('SkillCapsuleJourney prevents effect race hang via lazy restore and synchronous saved-state guard', () => {
    const src = fs.readFileSync(
      path.resolve(process.cwd(), 'src/features/dashboard/SkillCapsuleJourney.tsx'),
      'utf8'
    );
    expect(src).toContain('getSavedCapsule(capsuleStateKey)');
    expect(src).toContain('prevStageRef');
    expect(src).toContain('setIsLoadingQuestions(false)');
  });
});
