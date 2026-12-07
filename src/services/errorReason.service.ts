// ============================================================================
// Error Reason Diagnosis Service (Dual Supabase + localStorage Persistence)
// ============================================================================

import { supabase } from '../lib/supabaseClient';
import type { UUID } from '../types/domain';

export type ErrorReasonKey =
  | 'rushed_reading'
  | 'concept_gap'
  | 'time_pressure'
  | 'guessing';

export interface ErrorReasonOption {
  key: ErrorReasonKey;
  labelAr: string;
  tipAr: string;
}

export const ERROR_REASON_OPTIONS: readonly ErrorReasonOption[] = [
  {
    key: 'rushed_reading',
    labelAr: 'تسرّعت في القراءة',
    tipAr: 'أغلب أخطائك بسبب التسرّع في القراءة — تمهّل 5 ثوانٍ لقراءة المعطيات قبل اختيار الإجابة.',
  },
  {
    key: 'concept_gap',
    labelAr: 'جهلت القاعدة / الفكرة',
    tipAr: 'أغلب أخطائك بسبب فجوة في القاعدة أو الفكرة — راجع الشرح واحفظ القانون قبل الانتقال.',
  },
  {
    key: 'time_pressure',
    labelAr: 'ضاق عليّ الوقت',
    tipAr: 'أغلب أخطائك بسبب ضيق الوقت — درّب نفسك بسبرنت الـ 3 دقائق لرفع سرعة استرجاع الحل.',
  },
  {
    key: 'guessing',
    labelAr: 'تخمين',
    tipAr: 'أغلب أخطائك ناتجة عن التخمين — استخدم أداة استبعاد الخيارات الخاطئة لرفع دقة اختيارك.',
  },
] as const;

interface StoredErrorReasonEntry {
  questionId: UUID;
  examSlug: string;
  reason: ErrorReasonKey;
  recordedAt: string;
}

const STORAGE_KEY = 'alsafwa_error_reasons_v1';

function readStoredEntries(): StoredErrorReasonEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredErrorReasonEntry[]) : [];
  } catch {
    return [];
  }
}

function writeStoredEntries(entries: StoredErrorReasonEntry[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries.slice(-300)));
  } catch {
    // ignore storage errors
  }
}

export interface TopErrorReasonSummary {
  totalTagged: number;
  topReason: ErrorReasonOption;
  topCount: number;
  topPct: number;
  countsByReason: Record<ErrorReasonKey, number>;
}

export const errorReasonService = {
  /**
   * Saves the student's self-diagnosed error reason locally immediately,
   * and persists it best-effort to Supabase (`student_mistakes` & latest `question_attempts`)
   * without throwing if the SQL migration hasn't been applied yet.
   */
  async recordErrorReason(params: {
    questionId: UUID;
    examSlug?: string | null;
    reason: ErrorReasonKey;
    userId?: UUID;
  }): Promise<void> {
    const { questionId, examSlug = 'gat', reason, userId } = params;

    // 1. Immediate localStorage persistence
    const existing = readStoredEntries();
    existing.push({
      questionId,
      examSlug: (examSlug || 'gat').toLowerCase(),
      reason,
      recordedAt: new Date().toISOString(),
    });
    writeStoredEntries(existing);

    // 2. Best-effort DB persistence (safe if error_reason column not migrated yet)
    try {
      let targetUserId = userId;
      if (!targetUserId) {
        const { data } = await supabase.auth.getUser();
        targetUserId = data.user?.id;
      }
      if (!targetUserId) return;

      await supabase
        .from('student_mistakes')
        .update({ error_reason: reason })
        .eq('user_id', targetUserId)
        .eq('question_id', questionId);
    } catch {
      // Non-blocking fallback: localStorage already captured the diagnosis
    }
  },

  /**
   * Computes the student's most frequent error reason for the active exam
   * (or across all tagged mistakes if exam-specific count is 0).
   */
  getTopErrorReasonSummary(examSlug?: string | null): TopErrorReasonSummary | null {
    const all = readStoredEntries();
    if (all.length === 0) return null;

    const normalizedSlug = (examSlug || '').toLowerCase();
    const scoped = normalizedSlug
      ? all.filter((e) => e.examSlug === normalizedSlug)
      : all;
    const source = scoped.length > 0 ? scoped : all;

    const counts: Record<ErrorReasonKey, number> = {
      rushed_reading: 0,
      concept_gap: 0,
      time_pressure: 0,
      guessing: 0,
    };

    for (const item of source) {
      if (item.reason in counts) {
        counts[item.reason] += 1;
      }
    }

    let topOption = ERROR_REASON_OPTIONS[0];
    let topCount = 0;
    for (const opt of ERROR_REASON_OPTIONS) {
      if (counts[opt.key] > topCount) {
        topCount = counts[opt.key];
        topOption = opt;
      }
    }

    if (topCount === 0) return null;

    return {
      totalTagged: source.length,
      topReason: topOption,
      topCount,
      topPct: Math.round((topCount / source.length) * 100),
      countsByReason: counts,
    };
  },
};
