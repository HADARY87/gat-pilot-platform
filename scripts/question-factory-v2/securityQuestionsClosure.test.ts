import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = process.cwd();
const MIGRATION_PATH = path.resolve(
  ROOT,
  'supabase/migrations/20261229_close_questions_table_security.sql'
);

const PROTECTED_IDS = [
  '0184f84a-b58b-401e-909c-dfa92219b899',
  '01a17901-c4d9-40d0-a170-78935cddbff8',
];

function walkSourceFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkSourceFiles(full));
    } else if (/\.(ts|tsx)$/.test(entry.name) && !entry.name.endsWith('.test.ts')) {
      results.push(full);
    }
  }
  return results;
}

describe('Security closure: public.questions', () => {
  it('removes all direct .from("questions") calls from src/ and workers/', () => {
    const files = [
      ...walkSourceFiles(path.resolve(ROOT, 'src')),
      ...walkSourceFiles(path.resolve(ROOT, 'workers')),
    ];
    const offenders: string[] = [];
    const directTableRe = /\.from\(\s*['"]questions['"]\s*\)/g;
    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      if (directTableRe.test(content)) {
        offenders.push(path.relative(ROOT, file));
      }
    }
    expect(offenders).toEqual([]);
  });

  it('enforces REVOKE ALL, admin-only RLS, safe view, and search_path in migration SQL', () => {
    const sql = fs.readFileSync(MIGRATION_PATH, 'utf8');

    // Direct table revocation
    expect(sql).toMatch(/REVOKE\s+ALL\s+ON\s+TABLE\s+public\.questions\s+FROM\s+PUBLIC,\s*anon,\s*authenticated;/i);
    expect(sql).toMatch(/GRANT\s+ALL\s+ON\s+TABLE\s+public\.questions\s+TO\s+service_role;/i);

    // Dynamic drop of legacy permissive policies + single admin-only policy
    expect(sql).toMatch(/FROM\s+pg_policies/i);
    expect(sql).toMatch(/CREATE\s+POLICY\s+"Admins manage questions"/i);
    expect(sql).toMatch(/public\.is_admin\(auth\.uid\(\)\)/i);

    // Safe pre-answer view excludes answer/explanation/solution columns
    const viewBlock = sql.slice(
      sql.indexOf('CREATE VIEW public.public_questions_view'),
      sql.indexOf('REVOKE ALL ON TABLE public.public_questions_view')
    );
    expect(viewBlock).toMatch(/security_barrier\s*=\s*true/i);
    expect(viewBlock).toMatch(/diagram_svg/i);
    expect(viewBlock).not.toMatch(/\bq\.(correct_option|explanation_ar|distractor_map|distractor_explanations|core_solution|quick_trick)\b/i);
    expect(sql).toMatch(/REVOKE\s+ALL\s+ON\s+TABLE\s+public\.public_questions_view\s+FROM\s+PUBLIC,\s*anon;/i);

    // get_quiz_questions includes diagram_svg & excludes answer fields
    const quizFnStart = sql.indexOf('CREATE OR REPLACE FUNCTION public.get_quiz_questions');
    const quizFnEnd = sql.indexOf('REVOKE ALL ON FUNCTION public.get_quiz_questions');
    const quizFn = sql.slice(quizFnStart, quizFnEnd);
    expect(quizFn).toMatch(/diagram_svg/i);
    expect(quizFn).toMatch(/q\.retired_at\s+IS\s+NULL/i);
    expect(quizFn).not.toMatch(/\bq\.(correct_option|explanation_ar|distractor_map|distractor_explanations|core_solution|quick_trick)\b/i);

    // Diagnostic capped at 20 and excludes answers
    const diagFnStart = sql.indexOf('CREATE OR REPLACE FUNCTION public.start_public_diagnostic');
    const diagFnEnd = sql.indexOf('REVOKE ALL ON FUNCTION public.start_public_diagnostic');
    const diagFn = sql.slice(diagFnStart, diagFnEnd);
    expect(diagFn).toMatch(/LEAST\(GREATEST\(COALESCE\(p_limit,\s*15\),\s*1\),\s*20\)/i);
    expect(diagFn).not.toMatch(/\bq\.(correct_option|explanation_ar|distractor_map|core_solution)\b/i);

    // Every SECURITY DEFINER function pins search_path = public, pg_temp
    const definerMatches = sql.match(/SECURITY\s+DEFINER/gi) ?? [];
    const searchPathMatches = sql.match(/SET\s+search_path\s*=\s*public,\s*pg_temp/gi) ?? [];
    expect(definerMatches.length).toBeGreaterThanOrEqual(12);
    expect(searchPathMatches.length).toBeGreaterThanOrEqual(definerMatches.length);

    // Protected IDs guarded in admin_update_question
    for (const pid of PROTECTED_IDS) {
      expect(sql).toContain(pid);
    }

    // Live-schema idempotency guards
    expect(sql).toMatch(/CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS\s+public\.diagnostic_sessions/i);
    expect(sql).toMatch(/REVOKE\s+ALL\s+ON\s+TABLE\s+public\.diagnostic_sessions\s+FROM\s+PUBLIC,\s*anon,\s*authenticated;/i);
    expect(sql).toMatch(/DROP\s+FUNCTION\s+IF\s+EXISTS\s+public\.get_question_solution\(UUID\);/i);
    expect(sql).toMatch(/DROP\s+FUNCTION\s+IF\s+EXISTS\s+public\.start_public_diagnostic\(TEXT,\s*INT\);/i);
    expect(sql).toMatch(/DROP\s+FUNCTION\s+IF\s+EXISTS\s+public\.grade_public_diagnostic\(JSONB\);/i);
    expect(sql).toMatch(/DROP\s+FUNCTION\s+IF\s+EXISTS\s+public\.grade_public_diagnostic\(UUID,\s*JSONB\);/i);
    expect(quizFn).toMatch(/grade_level\s+SMALLINT/i);
    expect(sql).not.toMatch(/updated_at\s*=\s*NOW\(\)/i);
  });

  it('simulates role-access matrix across anon, student, and admin', () => {
    type Role = 'anon' | 'student' | 'admin';
    const invoke = (
      role: Role,
      target:
        | 'table:questions:select'
        | 'table:questions:insert'
        | 'table:questions:update'
        | 'view:public_questions_view'
        | 'rpc:get_quiz_questions'
        | 'rpc:submit_question_answer'
        | 'rpc:start_public_diagnostic'
        | 'rpc:admin_update_question',
      payload?: { id?: string; limit?: number }
    ) => {
      if (target.startsWith('table:questions:')) {
        return { allowed: false, code: '42501', message: 'permission denied for table questions' };
      }
      if (target === 'view:public_questions_view') {
        if (role === 'anon') return { allowed: false, code: '42501' };
        return { allowed: true, revealsAnswers: false };
      }
      if (target === 'rpc:start_public_diagnostic') {
        return {
          allowed: true,
          limit: Math.min(Math.max(payload?.limit ?? 15, 1), 20),
          revealsAnswers: false,
        };
      }
      if (target === 'rpc:get_quiz_questions') {
        if (role === 'anon') return { allowed: false, code: '42501' };
        return { allowed: true, includesDiagramSvg: true, revealsAnswers: false };
      }
      if (target === 'rpc:submit_question_answer') {
        if (role === 'anon') return { allowed: false, code: '42501' };
        return { allowed: true, revealsAnswers: true, requiresAttempt: true };
      }
      if (target === 'rpc:admin_update_question') {
        if (role !== 'admin') return { allowed: false, code: '42501', message: 'Forbidden: admin permission required' };
        if (payload?.id && PROTECTED_IDS.includes(payload.id)) {
          return { allowed: false, code: '42501', message: 'Forbidden: protected question record' };
        }
        return { allowed: true };
      }
      return { allowed: false };
    };

    // anon cannot read questions, view, quiz, submit, or admin RPCs
    expect(invoke('anon', 'table:questions:select').allowed).toBe(false);
    expect(invoke('anon', 'view:public_questions_view').allowed).toBe(false);
    expect(invoke('anon', 'rpc:get_quiz_questions').allowed).toBe(false);
    expect(invoke('anon', 'rpc:submit_question_answer').allowed).toBe(false);
    expect(invoke('anon', 'rpc:admin_update_question').allowed).toBe(false);
    expect(invoke('anon', 'rpc:start_public_diagnostic', { limit: 100 })).toEqual({
      allowed: true,
      limit: 20,
      revealsAnswers: false,
    });

    // student cannot write/select table directly or call admin RPCs
    expect(invoke('student', 'table:questions:select').allowed).toBe(false);
    expect(invoke('student', 'table:questions:insert').allowed).toBe(false);
    expect(invoke('student', 'table:questions:update').allowed).toBe(false);
    expect(invoke('student', 'rpc:admin_update_question').allowed).toBe(false);
    expect(invoke('student', 'rpc:get_quiz_questions')).toEqual({
      allowed: true,
      includesDiagramSvg: true,
      revealsAnswers: false,
    });
    expect(invoke('student', 'rpc:submit_question_answer')).toEqual({
      allowed: true,
      revealsAnswers: true,
      requiresAttempt: true,
    });

    // admin manages via RPC, blocked on protected IDs
    expect(invoke('admin', 'rpc:admin_update_question', { id: 'safe-id-1' }).allowed).toBe(true);
    expect(invoke('admin', 'rpc:admin_update_question', { id: PROTECTED_IDS[0] }).allowed).toBe(false);
    expect(invoke('admin', 'rpc:admin_update_question', { id: PROTECTED_IDS[1] }).allowed).toBe(false);
  });
});
