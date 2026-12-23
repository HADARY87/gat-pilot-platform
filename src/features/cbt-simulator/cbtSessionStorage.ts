import type { OptionKey, PublicQuestion, QuizSession, UUID } from '../../types/domain';

const CBT_STORAGE_PREFIX = 'alsafwa_cbt_active_session_v1:';

export interface SavedCbtSnapshot {
  examSlug: string;
  selectedPreset: CbtPresetMode;
  selectedSectionId?: string;
  session: QuizSession;
  questions: PublicQuestion[];
  currentIndex: number;
  answersByQuestionId: Record<UUID, OptionKey>;
  flaggedIds: UUID[];
  timeSpentByQuestionId: Record<UUID, number>;
  startedAtMs?: number;
  durationLimitSec?: number;
  endsAtMs?: number;
  remainingSec: number;
  savedAt: string;
}

export function computeRemainingFromReference(
  startedAtMs: number,
  durationLimitSec: number,
  nowMs: number = Date.now()
): number {
  const elapsedSec = Math.max(0, Math.floor((nowMs - startedAtMs) / 1000));
  return Math.max(0, durationLimitSec - elapsedSec);
}

function getCbtStorageKey(
  examSlug: string,
  preset: CbtPresetMode,
  userId?: string | null
): string {
  return `${CBT_STORAGE_PREFIX}${userId || 'anon'}:${examSlug.toLowerCase()}:${preset}`;
}

function getLegacyCbtStorageKey(examSlug: string, userId?: string | null): string {
  return `${CBT_STORAGE_PREFIX}${userId || 'anon'}:${examSlug.toLowerCase()}`;
}

function hydrateSnapshotRemaining(parsed: SavedCbtSnapshot): SavedCbtSnapshot | null {
  if (!parsed?.session?.id || !Array.isArray(parsed.questions) || parsed.questions.length === 0) {
    return null;
  }
  const nowMs = Date.now();
  let remainingSec = parsed.remainingSec;
  let startedAtMs = parsed.startedAtMs;
  let durationLimitSec = parsed.durationLimitSec;

  if (typeof startedAtMs === 'number' && typeof durationLimitSec === 'number' && durationLimitSec > 0) {
    remainingSec = computeRemainingFromReference(startedAtMs, durationLimitSec, nowMs);
  } else if (typeof parsed.endsAtMs === 'number') {
    remainingSec = Math.max(0, Math.ceil((parsed.endsAtMs - nowMs) / 1000));
    durationLimitSec = parsed.session.duration_limit_sec ?? Math.max(remainingSec, 60);
    startedAtMs = parsed.endsAtMs - durationLimitSec * 1000;
  } else if (parsed.savedAt) {
    const savedAtMs = Date.parse(parsed.savedAt);
    if (!Number.isNaN(savedAtMs)) {
      const elapsedSinceSave = Math.max(0, Math.floor((nowMs - savedAtMs) / 1000));
      remainingSec = Math.max(0, parsed.remainingSec - elapsedSinceSave);
      durationLimitSec = parsed.session.duration_limit_sec ?? Math.max(parsed.remainingSec, 60);
      startedAtMs = nowMs - Math.max(0, durationLimitSec - remainingSec) * 1000;
    }
  }

  if (remainingSec <= 0) return null;
  return {
    ...parsed,
    startedAtMs,
    durationLimitSec,
    endsAtMs:
      typeof startedAtMs === 'number' && typeof durationLimitSec === 'number'
        ? startedAtMs + durationLimitSec * 1000
        : parsed.endsAtMs,
    remainingSec,
  };
}

export function readSavedCbtSnapshot(
  examSlug: string,
  preset: CbtPresetMode,
  userId?: string | null
): SavedCbtSnapshot | null {
  if (typeof window === 'undefined' || !examSlug) return null;
  try {
    const raw = window.localStorage.getItem(getCbtStorageKey(examSlug, preset, userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedCbtSnapshot;
    if (parsed.selectedPreset !== preset) return null;
    return hydrateSnapshotRemaining(parsed);
  } catch {
    return null;
  }
}

export function writeSavedCbtSnapshot(snapshot: SavedCbtSnapshot, userId?: string | null): void {
  if (typeof window === 'undefined' || !snapshot.examSlug) return;
  try {
    window.localStorage.setItem(
      getCbtStorageKey(snapshot.examSlug, snapshot.selectedPreset, userId),
      JSON.stringify(snapshot)
    );
  } catch {
    // Ignore quota errors
  }
}

export function clearSavedCbtSnapshot(
  examSlug?: string | null,
  userId?: string | null,
  preset?: CbtPresetMode
): void {
  if (typeof window === 'undefined' || !examSlug) return;
  try {
    if (preset) {
      window.localStorage.removeItem(getCbtStorageKey(examSlug, preset, userId));
    } else {
      window.localStorage.removeItem(getCbtStorageKey(examSlug, 'quick', userId));
      window.localStorage.removeItem(getCbtStorageKey(examSlug, 'official', userId));
    }
    window.localStorage.removeItem(getLegacyCbtStorageKey(examSlug, userId));
  } catch {
    // Ignore storage errors
  }
}

export type CbtPresetMode = 'quick' | 'official';
