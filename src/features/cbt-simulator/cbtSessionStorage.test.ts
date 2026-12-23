import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  clearSavedCbtSnapshot,
  readSavedCbtSnapshot,
  writeSavedCbtSnapshot,
  type SavedCbtSnapshot,
} from './cbtSessionStorage';

const savedAt = '2026-01-01T12:00:00.000Z';
const startedAtMs = Date.parse(savedAt);
const fixture: SavedCbtSnapshot = {
  examSlug: 'GAT',
  selectedPreset: 'quick',
  session: {
    id: 'session-fixture', user_id: 'student-fixture', exam_id: 'exam-fixture', mode: 'cbt_sim',
    status: 'in_progress', total_questions: 1, correct_count: 0, score_pct: null,
    duration_limit_sec: 120, started_at: savedAt, completed_at: null,
  },
  questions: [{
    id: 'q1', exam_id: 'exam-fixture', section_id: 's1', skill_id: 'skill1',
    question_type: 'mcq', stem_ar: 'سؤال وهمي للاختبار', media_rel_path: null,
    option_a: '1', option_b: '2', option_c: '3', option_d: '4', target_time_sec: 30,
    difficulty_level: 1,
  }],
  currentIndex: 0,
  answersByQuestionId: { q1: 'B' },
  flaggedIds: ['q1'],
  timeSpentByQuestionId: { q1: 17 },
  startedAtMs,
  durationLimitSec: 120,
  remainingSec: 120,
  savedAt,
};

function setUpFakeStorage() {
  const data = new Map<string, string>();
  vi.stubGlobal('window', { localStorage: {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
    removeItem: (key: string) => data.delete(key),
  } });
  return data;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('CBT storage compatibility', () => {
  it('restores the saved answer and remaining time from the existing storage key', () => {
    const data = setUpFakeStorage();
    vi.useFakeTimers();
    vi.setSystemTime(startedAtMs + 37_500);
    writeSavedCbtSnapshot(fixture, 'student-fixture');
    expect(data.has('alsafwa_cbt_active_session_v1:student-fixture:gat:quick')).toBe(true);
    expect(readSavedCbtSnapshot('gat', 'official', 'student-fixture')).toBeNull();
    expect(readSavedCbtSnapshot('gat', 'quick', 'another-student')).toBeNull();
    expect(readSavedCbtSnapshot('gat', 'quick', 'student-fixture')).toEqual({
      ...fixture, remainingSec: 83, endsAtMs: startedAtMs + 120_000,
    });
  });

  it('rejects expired and malformed snapshots without failing the page', () => {
    const data = setUpFakeStorage();
    vi.useFakeTimers();
    vi.setSystemTime(startedAtMs + 120_000);
    writeSavedCbtSnapshot(fixture, 'student-fixture');
    expect(readSavedCbtSnapshot('gat', 'quick', 'student-fixture')).toBeNull();
    data.set('alsafwa_cbt_active_session_v1:student-fixture:gat:quick', '{');
    expect(readSavedCbtSnapshot('gat', 'quick', 'student-fixture')).toBeNull();
  });

  it('keeps the existing legacy deadline calculation and clearing rules', () => {
    const data = setUpFakeStorage();
    vi.useFakeTimers();
    vi.setSystemTime(startedAtMs + 100_250);
    writeSavedCbtSnapshot({ ...fixture, startedAtMs: undefined, durationLimitSec: undefined, endsAtMs: startedAtMs + 120_000 });
    expect(readSavedCbtSnapshot('gat', 'quick')).toMatchObject({ remainingSec: 20 });
    writeSavedCbtSnapshot({ ...fixture, selectedPreset: 'official' });
    data.set('alsafwa_cbt_active_session_v1:anon:gat', 'legacy');
    clearSavedCbtSnapshot('GAT', undefined, 'quick');
    expect([...data.keys()]).toEqual(['alsafwa_cbt_active_session_v1:anon:gat:official']);
  });
});
