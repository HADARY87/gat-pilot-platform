// ============================================================================
// Parent Report & Question Quality Control Service — Isolated Data Access Layer
// ============================================================================

import { env } from '../config/env';
import { supabase } from '../lib/supabaseClient';
import type {
  CreateQuestionReportInput,
  ParentReportSummary,
  QuestionReport,
  QuestionReportStatus,
  UUID,
  WeakSkillSummary,
} from '../types/domain';

export const reportService = {
  /**
   * Fetches read-only Parent Report summary via `get_parent_report` SECURITY DEFINER RPC.
   * Works without login using the student's unguessable `parent_share_token` UUID.
   */
  async getParentReport(shareToken: UUID): Promise<ParentReportSummary | null> {
    const cleanToken = shareToken.trim();
    if (!cleanToken) {
      return null;
    }

    const { data, error } = await supabase.rpc('get_parent_report', {
      p_share_token: cleanToken,
    });

    if (error) {
      throw new Error(error.message);
    }

    if (!data) {
      return null;
    }

    const raw = data as Record<string, unknown>;
    const rawSkills = Array.isArray(raw.weakest_skills) ? raw.weakest_skills : [];

    const weakestSkills: WeakSkillSummary[] = rawSkills.map((item) => {
      const entry = item as Record<string, unknown>;
      return {
        skill_title: String(entry.skill_title ?? ''),
        attempts_count: Number(entry.attempts_count ?? 0),
        wrong_pct: Number(entry.wrong_pct ?? 0),
      };
    });

    return {
      student_name: String(raw.student_name ?? 'طالب'),
      target_exam_date:
        raw.target_exam_date !== null && raw.target_exam_date !== undefined
          ? String(raw.target_exam_date)
          : null,
      total_attempts: Number(raw.total_attempts ?? 0),
      accuracy_pct: Number(raw.accuracy_pct ?? 0),
      avg_time_sec: Number(raw.avg_time_sec ?? 0),
      estimated_score: Number(raw.estimated_score ?? 50),
      weakest_skills: weakestSkills,
    };
  },

  /**
   * Builds the full shareable URL for the read-only Parent Report screen.
   */
  buildParentReportUrl(shareToken: UUID): string {
    return `${env.appBaseUrl}/report/${encodeURIComponent(shareToken.trim())}`;
  },

  /**
   * Builds a 1-click WhatsApp share deep link (`https://wa.me/...`) for the Parent Report.
   */
  buildWhatsAppShareUrl(params: {
    shareToken: UUID;
    studentName?: string;
    parentPhone?: string | null;
  }): string {
    const reportUrl = this.buildParentReportUrl(params.shareToken);
    const displayName = params.studentName?.trim() || 'الطالب';
    const message = `تقرير متابعة الأداء والتقدير التدريبي لاختبار القدرات (${displayName}):\n${reportUrl}`;

    const digitsOnly = params.parentPhone ? params.parentPhone.replace(/\D/g, '') : '';
    const phoneSegment = digitsOnly.length >= 9 ? digitsOnly : '';

    return `https://wa.me/${phoneSegment}?text=${encodeURIComponent(message)}`;
  },

  /**
   * Submits a student error report ("تبليغ عن خطأ في السؤال") into `public.question_reports`.
   */
  async submitQuestionReport({
    questionId,
    reason,
    notes = null,
  }: CreateQuestionReportInput): Promise<QuestionReport> {
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      throw new Error(authError?.message ?? 'يرجى تسجيل الدخول لإرسال البلاغ.');
    }

    const { data, error } = await supabase
      .from('question_reports')
      .insert({
        question_id: questionId,
        user_id: user.id,
        reason,
        notes: notes?.trim() ? notes.trim() : null,
      })
      .select('*')
      .single();

    if (error || !data) {
      throw new Error(error?.message ?? 'تعذّر إرسال البلاغ.');
    }

    return data as QuestionReport;
  },

  // --------------------------------------------------------------------------
  // Admin-Only Report Moderation (Protected by RLS `is_admin`)
  // --------------------------------------------------------------------------

  async listQuestionReports(): Promise<QuestionReport[]> {
    const { data, error } = await supabase
      .from('question_reports')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      throw new Error(error.message);
    }

    return (data ?? []) as QuestionReport[];
  },

  async updateQuestionReportStatus(
    reportId: UUID,
    status: QuestionReportStatus
  ): Promise<QuestionReport> {
    const { data, error } = await supabase
      .from('question_reports')
      .update({ status })
      .eq('id', reportId)
      .select('*')
      .single();

    if (error || !data) {
      throw new Error(error?.message ?? 'تعذّر تحديث حالة البلاغ.');
    }

    return data as QuestionReport;
  },
};
