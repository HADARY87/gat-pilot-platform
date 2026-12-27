import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  normalizeBareEquationsToLatex,
  runTahsiliBidiAudit,
  type TahsiliBidiAdapter,
} from './auditAndFixTahsiliBidi';
import { PROTECTED_QUESTION_IDS } from './auditAndFixPhysicsDiagrams';

describe('Tahsili BiDi Direction Audit & Equation Normalization', () => {
  it('wraps bare physics equations (f = R/2, v = f lambda, 1/f = 1/do + 1/di) in $...$ without double-wrapping', () => {
    const trap = normalizeBareEquationsToLatex('فخ شائع: استخدام f = R/2 بشكل معكوس في المرايا.');
    expect(trap.replacements).toBe(1);
    expect(trap.text).toContain('$f = R/2$');

    const wave = normalizeBareEquationsToLatex('سرعة الموجة v = f lambda دائماً ثابتة في نفس الوسط.');
    expect(wave.replacements).toBe(1);
    expect(wave.text).toContain('$v = f lambda$');

    const lens = normalizeBareEquationsToLatex('قانون العدسات 1/f = 1/do + 1/di لحساب بعد الصورة.');
    expect(lens.replacements).toBe(1);
    expect(lens.text).toContain('$1/f = 1/do + 1/di$');

    const already = normalizeBareEquationsToLatex('قانون أوم هو $I = V/R$ دائماً.');
    expect(already.replacements).toBe(0);
    expect(already.text).toBe('قانون أوم هو $I = V/R$ دائماً.');
  });

  it('audits and normalizes rows safely while skipping protected IDs', async () => {
    const protectedId = [...PROTECTED_QUESTION_IDS][0];
    const patchedQ: string[] = [];
    const adapter: TahsiliBidiAdapter = {
      async fetchTahsiliQuestions() {
        return [
          {
            id: protectedId,
            stem_ar: 'سؤال محمي f = R/2',
          },
          {
            id: 'q-phys-trap',
            stem_ar: 'مرآة مقعرة نصف قطر تكورها 20 سم',
            trigger_hint: 'تذكّر أن البعد البؤري f = R/2 وليس العكس.',
            explanation_ar: 'نعوض في المعادلة f = R/2 فينتج 10 سم.',
          },
        ];
      },
      async patchQuestion(id) {
        patchedQ.push(id);
      },
      async fetchTahsiliSkills() {
        return [];
      },
      async patchSkillLesson() {},
    };

    const dry = await runTahsiliBidiAudit({ write: false, adapter });
    expect(dry.dryRun).toBe(true);
    expect(dry.protectedSkipped).toBe(1);
    expect(dry.questionsWithBareEquations).toBe(1);
    expect(patchedQ).toEqual([]);

    const live = await runTahsiliBidiAudit({ write: true, adapter });
    expect(live.dryRun).toBe(false);
    expect(patchedQ).toEqual(['q-phys-trap']);
  });

  it('MathText includes PLAIN_LATIN_PHYSICS_EQ_RE for RTL-safe LTR isolation', () => {
    const src = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/math/MathText.tsx'),
      'utf8'
    );
    expect(src).toContain('PLAIN_LATIN_PHYSICS_EQ_RE');
    expect(src).toContain('data-math-ltr="true"');
    expect(src).toContain("unicodeBidi: 'isolate'");
  });
});
