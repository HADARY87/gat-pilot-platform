import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

describe('PACK 1: Security (RESTRICT FK + CORS) + Sticky Button + Foundation Back', () => {
  it('migration replaces ON DELETE CASCADE with ON DELETE RESTRICT on questions.skill_id and adds archive columns', () => {
    const sql = fs.readFileSync(
      path.resolve(process.cwd(), 'supabase/migrations/20261229_restrict_questions_skill_fk_and_archive.sql'),
      'utf8'
    );
    expect(sql).toContain('ON DELETE RESTRICT');
    expect(sql).toContain('questions_skill_id_fkey');
    expect(sql).toContain('is_active BOOLEAN NOT NULL DEFAULT true');
    expect(sql).toContain('archived_at TIMESTAMPTZ NULL');
    expect(sql).not.toMatch(/DELETE\s+FROM\s+public\.questions/i);
  });

  it('payment webhook restricts CORS strictly to allowlisted platform origins (never wildcard *)', () => {
    const src = fs.readFileSync(
      path.resolve(process.cwd(), 'workers/payment-webhook.ts'),
      'utf8'
    );
    expect(src).toContain('DEFAULT_ALLOWED_ORIGINS');
    expect(src).toContain('https://alsafwa-platform.alsafwa-platform.workers.dev');
    expect(src).toContain('Vary');
    expect(src).not.toContain("request.headers.get('origin') || '*'");
  });

  it('SkillCapsuleJourney check-answer bar is in normal flow (never sticky over option D) and foundation button always visible in feedback', () => {
    const src = fs.readFileSync(
      path.resolve(process.cwd(), 'src/features/dashboard/SkillCapsuleJourney.tsx'),
      'utf8'
    );
    expect(src).toContain('data-testid="capsule-action-bar"');
    expect(src).not.toContain('sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))]');
    expect(src).not.toContain('!feedback.is_correct && hasFoundationContent');
    expect(src).toContain('مراجعة بطاقة التأسيس لهذه المهارة');
  });
});
