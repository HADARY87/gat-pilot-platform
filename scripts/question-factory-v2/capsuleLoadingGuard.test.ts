import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { withTimeout } from '../../src/lib/asyncTimeout';

describe('Capsule loading guard & zero infinite spinner', () => {
  it('withTimeout resolves normal async responses and rejects hung fetches', async () => {
    const ok = await withTimeout(Promise.resolve(['q1', 'q2', 'q3']), 200);
    expect(ok).toEqual(['q1', 'q2', 'q3']);

    await expect(
      withTimeout(
        new Promise(() => {
          // intentionally never resolves
        }),
        30,
        'انتهت مهلة تحميل أسئلة هذه المهارة؛ اضغط إعادة المحاولة.'
      )
    ).rejects.toThrow('انتهت مهلة تحميل أسئلة هذه المهارة');
  });

  it('SkillCapsuleJourney guards against refetch loops and infinite loading', () => {
    const src = fs.readFileSync(
      path.resolve(process.cwd(), 'src/features/dashboard/SkillCapsuleJourney.tsx'),
      'utf8'
    );
    expect(src).toContain('withTimeout(');
    expect(src).toContain('if (questions.length > 0 || loadError) return;');
    expect(src).toContain('setIsLoadingQuestions(false)');
  });

  it('DashboardPage URL-sync effect excludes selectedSkill from deps to prevent loop', () => {
    const src = fs.readFileSync(
      path.resolve(process.cwd(), 'src/features/dashboard/DashboardPage.tsx'),
      'utf8'
    );
    expect(src).toContain(
      '[location.pathname, location.search, location.state, navigate, skills, dashboardScrollKey, dashboardViewKey]'
    );
  });
});
