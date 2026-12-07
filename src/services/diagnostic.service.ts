// ============================================================================
// Public Free Diagnostic Service (No Login Required) — Isolated DAL
// ============================================================================

import { supabase } from '../lib/supabaseClient';
import type { OptionKey } from '../types/domain';
import {
  FALLBACK_GAT_DIAGNOSTIC,
  FALLBACK_STEP_DIAGNOSTIC,
  type FallbackDiagnosticQuestion,
} from '../features/diagnostic/fallbackDiagnosticBank';

export type DiagnosticExamSlug = 'gat' | 'step';

export interface PublicDiagnosticQuestion {
  id: string;
  skill_id: string;
  skill_title_ar: string;
  question_type: 'mcq' | 'comparison';
  stem_ar: string;
  media_rel_path: string | null;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  target_time_sec: number;
  passage_text: string | null;
  audio_url: string | null;
  listening_script: string | null;
}

export interface DiagnosticSkillBreakdown {
  skill_id: string;
  skill_title_ar: string;
  total: number;
  correct: number;
  accuracy_pct: number;
}

export interface PublicDiagnosticResult {
  examSlug: DiagnosticExamSlug;
  examTitleAr: string;
  totalQuestions: number;
  answeredCount: number;
  correctCount: number;
  accuracyPct: number;
  scoreRangeMin: number;
  scoreRangeMax: number;
  weakestThreeSkills: DiagnosticSkillBreakdown[];
  completedAt: string;
}

export const GUEST_DIAGNOSTIC_STORAGE_KEY = 'alsafwa_guest_diagnostic_v1';

export function saveGuestDiagnosticResult(result: PublicDiagnosticResult): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(GUEST_DIAGNOSTIC_STORAGE_KEY, JSON.stringify(result));
  } catch {
    // ignore private-mode storage errors
  }
}

export function readGuestDiagnosticResult(): PublicDiagnosticResult | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(GUEST_DIAGNOSTIC_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PublicDiagnosticResult>;
    if (!parsed || typeof parsed.accuracyPct !== 'number' || !parsed.examSlug) {
      return null;
    }
    return parsed as PublicDiagnosticResult;
  } catch {
    return null;
  }
}

function computeScoreRange(accuracyPct: number): { min: number; max: number } {
  const center = Math.min(95, Math.max(44, Math.round(accuracyPct * 0.94 + 4)));
  const min = Math.max(40, center - 4);
  const max = Math.min(99, center + 4);
  return { min, max };
}

function mapFallbackQuestion(q: FallbackDiagnosticQuestion): PublicDiagnosticQuestion {
  return {
    id: q.id,
    skill_id: q.skill_id,
    skill_title_ar: q.skill_title_ar,
    question_type: q.question_type,
    stem_ar: q.stem_ar,
    media_rel_path: null,
    option_a: q.option_a,
    option_b: q.option_b,
    option_c: q.option_c,
    option_d: q.option_d,
    target_time_sec: q.target_time_sec,
    passage_text: q.passage_text ?? null,
    audio_url: null,
    listening_script: q.listening_script ?? null,
  };
}

export const diagnosticService = {
  /**
   * Fetches 20 published active diagnostic questions via public RPC.
   * Gracefully falls back to the built-in curated 20-question bank if the RPC
   * hasn't been deployed yet or returns no rows.
   */
  async getPublicDiagnosticQuestions(
    examSlug: DiagnosticExamSlug,
    limit = 20
  ): Promise<{ questions: PublicDiagnosticQuestion[]; source: 'supabase' | 'fallback' }> {
    try {
      const { data, error } = await supabase.rpc('get_public_diagnostic_questions', {
        p_exam_slug: examSlug,
        p_limit: limit,
      });

      if (!error && Array.isArray(data) && data.length >= 5) {
        const mapped: PublicDiagnosticQuestion[] = (data as Record<string, unknown>[]).map(
          (row) => ({
            id: String(row.id ?? ''),
            skill_id: String(row.skill_id ?? ''),
            skill_title_ar: String(row.skill_title_ar ?? 'مهارة عامة'),
            question_type: row.question_type === 'comparison' ? 'comparison' : 'mcq',
            stem_ar: String(row.stem_ar ?? ''),
            media_rel_path: row.media_rel_path ? String(row.media_rel_path) : null,
            option_a: String(row.option_a ?? ''),
            option_b: String(row.option_b ?? ''),
            option_c: String(row.option_c ?? ''),
            option_d: String(row.option_d ?? ''),
            target_time_sec: Number(row.target_time_sec ?? 45),
            passage_text: row.passage_text ? String(row.passage_text) : null,
            audio_url: row.audio_url ? String(row.audio_url) : null,
            listening_script: row.listening_script ? String(row.listening_script) : null,
          })
        );
        return { questions: mapped.slice(0, limit), source: 'supabase' };
      }
    } catch {
      // Fall through to built-in curated bank
    }

    const bank = examSlug === 'step' ? FALLBACK_STEP_DIAGNOSTIC : FALLBACK_GAT_DIAGNOSTIC;
    return {
      questions: bank.slice(0, limit).map(mapFallbackQuestion),
      source: 'fallback',
    };
  },

  /**
   * Grades the guest diagnostic exam via secure server-side RPC (when questions came from Supabase)
   * or locally against the curated fallback bank.
   */
  async gradePublicDiagnostic(params: {
    examSlug: DiagnosticExamSlug;
    questions: PublicDiagnosticQuestion[];
    answersByQuestionId: Record<string, OptionKey>;
    source: 'supabase' | 'fallback';
  }): Promise<PublicDiagnosticResult> {
    const { examSlug, questions, answersByQuestionId, source } = params;
    const examTitleAr =
      examSlug === 'step' ? 'اختبار كفايات اللغة الإنجليزية (STEP)' : 'اختبار القدرات العامة (GAT)';
    const totalQuestions = questions.length;
    const answeredCount = Object.keys(answersByQuestionId).length;

    if (source === 'supabase') {
      const payload = questions.map((q) => ({
        question_id: q.id,
        selected_option: answersByQuestionId[q.id] ?? '',
      }));

      const { data, error } = await supabase.rpc('grade_public_diagnostic', {
        p_answers: payload,
      });

      if (!error && data) {
        const raw = data as Record<string, unknown>;
        const correctCount = Number(raw.correct_count ?? 0);
        const accuracyPct =
          totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;
        const range = computeScoreRange(accuracyPct);

        const rawBreakdown = Array.isArray(raw.skill_breakdown) ? raw.skill_breakdown : [];
        const skillBreakdown: DiagnosticSkillBreakdown[] = rawBreakdown
          .map((item) => {
            const entry = item as Record<string, unknown>;
            return {
              skill_id: String(entry.skill_id ?? ''),
              skill_title_ar: String(entry.skill_title_ar ?? 'مهارة عامة'),
              total: Number(entry.total ?? 0),
              correct: Number(entry.correct ?? 0),
              accuracy_pct: Number(entry.accuracy_pct ?? 0),
            };
          })
          .sort((a, b) => a.accuracy_pct - b.accuracy_pct || b.total - a.total);

        const result: PublicDiagnosticResult = {
          examSlug,
          examTitleAr,
          totalQuestions,
          answeredCount,
          correctCount,
          accuracyPct,
          scoreRangeMin: range.min,
          scoreRangeMax: range.max,
          weakestThreeSkills: skillBreakdown.slice(0, 3),
          completedAt: new Date().toISOString(),
        };
        saveGuestDiagnosticResult(result);
        return result;
      }
    }

    // Local grading for built-in curated diagnostic bank
    const bank = examSlug === 'step' ? FALLBACK_STEP_DIAGNOSTIC : FALLBACK_GAT_DIAGNOSTIC;
    const correctById = new Map<string, OptionKey>(bank.map((q) => [q.id, q.correct_option]));
    const skillMap = new Map<string, { title: string; total: number; correct: number }>();

    let correctCount = 0;
    for (const q of questions) {
      const selected = answersByQuestionId[q.id];
      const isCorrect = Boolean(selected && selected === correctById.get(q.id));
      if (isCorrect) correctCount += 1;

      const existing = skillMap.get(q.skill_id) ?? {
        title: q.skill_title_ar,
        total: 0,
        correct: 0,
      };
      existing.total += 1;
      if (isCorrect) existing.correct += 1;
      skillMap.set(q.skill_id, existing);
    }

    const accuracyPct =
      totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;
    const range = computeScoreRange(accuracyPct);

    const skillBreakdown: DiagnosticSkillBreakdown[] = Array.from(skillMap.entries())
      .map(([skillId, stat]) => ({
        skill_id: skillId,
        skill_title_ar: stat.title,
        total: stat.total,
        correct: stat.correct,
        accuracy_pct: stat.total > 0 ? Math.round((stat.correct / stat.total) * 100) : 0,
      }))
      .sort((a, b) => a.accuracy_pct - b.accuracy_pct || b.total - a.total);

    const result: PublicDiagnosticResult = {
      examSlug,
      examTitleAr,
      totalQuestions,
      answeredCount,
      correctCount,
      accuracyPct,
      scoreRangeMin: range.min,
      scoreRangeMax: range.max,
      weakestThreeSkills: skillBreakdown.slice(0, 3),
      completedAt: new Date().toISOString(),
    };
    saveGuestDiagnosticResult(result);
    return result;
  },
};
