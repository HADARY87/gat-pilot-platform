import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { hasDuplicateOptions, normalizeOptionForDuplicateCheck } from '../../src/lib/questionRenderGuard';

const ROOT = process.cwd();

describe('Submit/Reveal, Browser Back & Duplicate-Option Quarantine', () => {
  it('detects duplicate options including right-triangle 6-8 (C=D=14cm)', () => {
    expect(
      hasDuplicateOptions({
        option_a: '6 cm',
        option_b: '10 cm',
        option_c: '14 cm',
        option_d: '14 cm',
      })
    ).toBe(true);

    expect(
      hasDuplicateOptions({
        option_a: '6 سم',
        option_b: '10 سم',
        option_c: '14 سم',
        option_d: '14 cm',
      })
    ).toBe(true);

    expect(normalizeOptionForDuplicateCheck(' $14 cm$ ')).toBe('14cm');

    expect(
      hasDuplicateOptions({
        option_a: '6 cm',
        option_b: '8 cm',
        option_c: '10 cm',
        option_d: '14 cm',
      })
    ).toBe(false);
  });

  it('fixes submit_question_answer RPC and quarantines duplicate options non-destructively', () => {
    const closeSql = fs.readFileSync(
      path.resolve(ROOT, 'supabase/migrations/20261229_close_questions_table_security.sql'),
      'utf8'
    );
    const fixSql = fs.readFileSync(
      path.resolve(ROOT, 'supabase/migrations/20261229_fix_submit_rpc_and_quarantine_dup_options.sql'),
      'utf8'
    );

    const overloadSql = fs.readFileSync(
      path.resolve(ROOT, 'supabase/migrations/20261229_fix_submit_overload_and_quadrant.sql'),
      'utf8'
    );

    for (const sql of [closeSql, fixSql, overloadSql]) {
      const codeOnly = sql.replace(/--.*$/gm, '');
      expect(codeOnly).not.toMatch(/ON\s+CONFLICT\s*\(\s*session_id\s*,\s*question_id\s*\)/i);
      expect(codeOnly).toMatch(/EXCEPTION\s+WHEN\s+unique_violation/i);
      expect(codeOnly).toMatch(/to_jsonb\(v_question\)/i);
      expect(codeOnly).toMatch(/to_jsonb\(v_session\)/i);
      expect(codeOnly).toMatch(/to_jsonb\(v_attempt\)/i);
      expect(codeOnly).toMatch(/p\.proname\s*=\s*'submit_question_answer'/i);
      expect(codeOnly).toMatch(/'rushed_wrong'/);
      expect(codeOnly).toMatch(/'slow_wrong'/);
      expect(codeOnly).not.toMatch(/'fast_incorrect'/);
      expect(codeOnly).not.toMatch(/'slow_incorrect'/);
    }

    expect(overloadSql).toMatch(/NOTIFY\s+pgrst,\s*'reload schema'/i);

    // Non-destructive quarantine (no DELETE, no missing needs_admin_review column) excluding protected IDs
    expect(fixSql).not.toMatch(/needs_admin_review/i);
    expect(fixSql).not.toMatch(/\bDELETE\s+FROM\s+public\.questions\b/i);
    expect(fixSql).toMatch(/lifecycle_status\s*=\s*'quarantined'/i);
    expect(fixSql).toContain('0184f84a-b58b-401e-909c-dfa92219b899');
    expect(fixSql).toContain('01a17901-c4d9-40d0-a170-78935cddbff8');
  });

  it('surfaces submit errors in UI with retry and pushes history on questions->foundation', () => {
    const capsule = fs.readFileSync(
      path.resolve(ROOT, 'src/features/dashboard/SkillCapsuleJourney.tsx'),
      'utf8'
    );
    const dashboard = fs.readFileSync(
      path.resolve(ROOT, 'src/features/dashboard/DashboardPage.tsx'),
      'utf8'
    );
    const practice = fs.readFileSync(
      path.resolve(ROOT, 'src/services/practice.service.ts'),
      'utf8'
    );

    expect(capsule).toContain('const [submitError, setSubmitError] = useState<string | null>(null);');
    expect(capsule).toContain('data-testid="capsule-submit-error"');
    expect(capsule).toContain('setSubmitError(');
    expect(capsule).toContain('withTimeout(');
    expect(dashboard).toContain("nextParams.set('from', 'questions');");
    expect(practice).toContain('!hasDuplicateOptions(q)');
  });
});
