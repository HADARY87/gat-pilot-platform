// ============================================================================
// Domain Types — Saudi GAT Adaptive Platform
// Strictly aligned with docs/schema.sql (Tables, Views, RLS & RPC contracts)
// ============================================================================

export type UUID = string;

export type OptionKey = 'A' | 'B' | 'C' | 'D';

export type QuestionType = 'mcq' | 'comparison';

export type DifficultyLevel = 1 | 2 | 3 | 4 | 5;

export type UserRole = 'student' | 'admin';

export type QuizMode = 'diagnostic' | 'daily_plan' | 'mistake_review' | 'cbt_sim';

export type QuizSessionStatus = 'in_progress' | 'completed' | 'abandoned';

export type SpeedQuadrant =
  | 'fast_correct'
  | 'slow_correct'
  | 'rushed_wrong'
  | 'slow_wrong';

export type PaymentProvider = 'access_code' | 'moyasar' | 'manual';

export type SubscriptionStatus = 'active' | 'expired' | 'cancelled';

export type QuestionReportReason =
  | 'wrong_answer'
  | 'math_or_diagram'
  | 'typo'
  | 'unclear_explanation';

export type QuestionReportStatus = 'open' | 'reviewed' | 'resolved';

export type MistakeReason = 'rushed' | 'forgot_rule' | 'misread_stem' | 'time_out';

export type DistractorExplanations = Partial<Record<OptionKey, string>>;

// ----------------------------------------------------------------------------
// 1. Modular Multi-Exam Catalog Entities
// ----------------------------------------------------------------------------

export interface Exam {
  id: UUID;
  slug: string;
  title_ar: string;
  is_active: boolean;
  created_at: string;
}

export interface Section {
  id: UUID;
  exam_id: UUID;
  slug: string;
  title_ar: string;
  default_question_sec: number;
  sort_order: number;
  weight?: number | null;
  created_at: string;
}

export interface Skill {
  id: UUID;
  exam_id: UUID;
  section_id: UUID;
  slug: string;
  title_ar: string;
  axis_ar?: string | null;
  axis_order?: number | null;
  sort_order?: number | null;
  target_time_sec: number;
  video_url?: string | null;
  video_start_sec?: number | null;
  video_end_sec?: number | null;
  video_duration_sec?: number | null;
  is_video_ready?: boolean;
  created_at: string;
}

export interface ExamCatalog {
  exam: Exam;
  sections: Section[];
  skills: Skill[];
}

// ----------------------------------------------------------------------------
// 2. Questions (Guardrail 4: Zero-Leak Sanitized vs. Admin-Only Full Entity)
// ----------------------------------------------------------------------------

/**
 * Sanitized question shape returned by `get_quiz_questions` RPC & `public_questions_view`.
 * NEVER contains `correct_option`, `explanation_ar`, or `distractor_explanations`.
 */
export interface PublicQuestion {
  id: UUID;
  exam_id: UUID;
  section_id: UUID;
  skill_id: UUID;
  question_type: QuestionType;
  stem_ar: string;
  media_rel_path: string | null;
  image_url?: string | null;
  diagram_svg?: string | null;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  target_time_sec: number;
  difficulty_level: DifficultyLevel;
  /** Optional Tahsili / multi-track metadata fields */
  subject?: string | null;
  grade_level?: number | string | null;
  concept_id?: string | null;
  cognitive_mode?: 'recall' | 'compare' | 'apply' | 'trap' | string | null;
  trigger_hint?: string | null;
  core_solution?: string | null;
  quick_trick_ar?: string | null;
  distractor_map?: DistractorExplanations | null;
  batch_id?: string | null;
  is_active?: boolean;
  retired_at?: string | null;
  /** Optional STEP / reading comprehension, listening, video & modular bank lifecycle fields */
  passage_text?: string | null;
  reading_passage?: string | null;
  context?: string | null;
  audio_url?: string | null;
  audio_lang?: 'ar-SA' | 'en-US' | string | null;
  video_url?: string | null;
  listening_script?: string | null;
  lifecycle_status?: 'active' | 'retired' | null;
  content_hash?: string | null;
  batch_label?: string | null;
}

/**
 * Full question entity in `public.questions` (accessible ONLY to admin users via RLS).
 */
export interface AdminQuestion extends PublicQuestion {
  correct_option: OptionKey;
  explanation_ar: string;
  quick_trick?: string | null;
  is_explanation_complete?: boolean;
  distractor_explanations: DistractorExplanations;
  is_diagnostic_eligible: boolean;
  is_published: boolean;
  created_at: string;
}

export interface CreateQuestionInput {
  exam_id: UUID;
  section_id: UUID;
  skill_id: UUID;
  question_type: QuestionType;
  stem_ar: string;
  media_rel_path?: string | null;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correct_option: OptionKey;
  target_time_sec?: number;
  difficulty_level?: DifficultyLevel;
  explanation_ar: string;
  quick_trick?: string | null;
  distractor_explanations?: DistractorExplanations;
  passage_text?: string | null;
  audio_url?: string | null;
  audio_lang?: 'ar-SA' | 'en-US' | string | null;
  video_url?: string | null;
  listening_script?: string | null;
  lifecycle_status?: 'active' | 'retired';
  content_hash?: string | null;
  batch_label?: string | null;
  is_diagnostic_eligible?: boolean;
  is_published?: boolean;
}

// ----------------------------------------------------------------------------
// 2.5 Phase 7.1: AI Media Explanations & Daily Drip Entities
// ----------------------------------------------------------------------------

export interface DailyLesson {
  id: UUID;
  exam_id: UUID;
  skill_id: UUID | null;
  title_ar: string;
  summary_ar: string | null;
  question_ids: UUID[];
  scheduled_at: string;
  is_published: boolean;
  created_at: string;
  is_completed?: boolean;
  score_percent?: number | null;
}

export interface StudentDailyProgress {
  id: UUID;
  user_id: UUID;
  lesson_id: UUID;
  completed_at: string;
  score_percent: number;
}

export interface QuestionSolutionPayload {
  question_id: UUID;
  correct_answer: OptionKey;
  explanation_ar: string;
  quick_trick: string | null;
  audio_url: string | null;
  audio_lang: string;
  skill_id: UUID | null;
  skill_title_ar: string | null;
  video_url: string | null;
  video_start_sec: number;
  video_end_sec: number | null;
  video_duration_sec: number | null;
  is_video_ready: boolean;
}

export interface ExamCompletenessStats {
  exam_id: UUID;
  total_questions: number;
  published_questions: number;
  draft_questions: number;
  complete_explanations: number;
  with_audio: number;
  skills_total: number;
  skills_with_video: number;
  explanation_pct: number;
  audio_pct: number;
  video_pct: number;
}

export type UpdateQuestionInput = Partial<CreateQuestionInput>;

// ----------------------------------------------------------------------------
// 3. Auth, Profiles & Roles
// ----------------------------------------------------------------------------

export interface AuthUser {
  id: UUID;
  email: string | null;
}

export interface AuthSessionInfo {
  user: AuthUser;
  accessToken: string;
  expiresAt?: number;
}

export interface SignUpCredentials {
  email: string;
  password: string;
  fullName: string;
  captchaToken?: string;
}

export interface SignInCredentials {
  email: string;
  password: string;
  captchaToken?: string;
}

export interface Profile {
  id: UUID;
  full_name: string;
  role: UserRole;
  target_exam_id: UUID | null;
  target_exam_date: string | null;
  referral_code: string;
  referred_by_profile_id: UUID | null;
  created_at: string;
  updated_at: string;
}

export interface UpdateProfileInput {
  full_name?: string;
  target_exam_id?: UUID | null;
  target_exam_date?: string | null;
}

// ----------------------------------------------------------------------------
// 4. Plans, Access Codes & Subscriptions
// ----------------------------------------------------------------------------

export interface Plan {
  id: UUID;
  exam_id: UUID;
  code: string;
  title_ar: string;
  duration_days: number;
  price_sar: number;
  is_active: boolean;
  created_at: string;
}

export interface AccessCode {
  id: UUID;
  code: string;
  plan_id: UUID;
  max_uses: number;
  used_count: number;
  expires_at: string | null;
  created_at: string;
}

export interface CreateAccessCodeInput {
  code: string;
  plan_id: UUID;
  max_uses?: number;
  expires_at?: string | null;
}

export interface Subscription {
  id: UUID;
  user_id: UUID;
  plan_id: UUID;
  payment_provider: PaymentProvider;
  payment_reference: string | null;
  status: SubscriptionStatus;
  starts_at: string;
  ends_at: string;
  created_at: string;
}

export interface RedeemAccessCodeResult {
  plan_title_ar: string;
  starts_at: string;
  ends_at: string;
}

// ----------------------------------------------------------------------------
// 5. Quiz Sessions, Question Attempts, SRS Mistake Notebook & Error Reports
// ----------------------------------------------------------------------------

export interface QuizSession {
  id: UUID;
  user_id: UUID;
  exam_id: UUID;
  mode: QuizMode;
  status: QuizSessionStatus;
  total_questions: number;
  correct_count: number;
  score_pct: number | null;
  duration_limit_sec: number | null;
  started_at: string;
  completed_at: string | null;
}

export interface CreateQuizSessionInput {
  examId: UUID;
  mode: QuizMode;
  totalQuestions?: number;
  durationLimitSec?: number | null;
}

export interface QuestionAttempt {
  id: UUID;
  session_id: UUID;
  user_id: UUID;
  question_id: UUID;
  skill_id: UUID;
  selected_option: OptionKey;
  is_correct: boolean;
  time_spent_sec: number;
  speed_quadrant: SpeedQuadrant;
  flagged_for_review: boolean;
  created_at: string;
}

export interface StudentMistake {
  id: UUID;
  user_id: UUID;
  question_id: UUID;
  skill_id: UUID;
  srs_stage: number;
  review_stage?: number;
  consecutive_correct?: number;
  mistake_reason?: MistakeReason | null;
  wrong_count: number;
  last_selected_option: OptionKey | null;
  next_review_at: string;
  is_mastered: boolean;
  updated_at: string;
}

export interface QuestionReport {
  id: UUID;
  question_id: UUID;
  user_id: UUID;
  reason: QuestionReportReason;
  notes: string | null;
  status: QuestionReportStatus;
  created_at: string;
}

export interface CreateQuestionReportInput {
  questionId: UUID;
  reason: QuestionReportReason;
  notes?: string | null;
}

// ----------------------------------------------------------------------------
// 6. Server-Side RPC Payloads & Responses
// ----------------------------------------------------------------------------

export interface GetQuizQuestionsParams {
  examSlug: string;
  mode: QuizMode;
  limit?: number;
  skillIds?: UUID[] | null;
}

export interface SubmitQuestionAnswerParams {
  sessionId: UUID;
  questionId: UUID;
  selectedOption: OptionKey;
  timeSpentSec: number;
  flaggedForReview?: boolean;
}

export interface SubmitAnswerResult {
  is_correct: boolean;
  correct_option: OptionKey;
  target_time_sec: number;
  time_spent_sec: number;
  speed_quadrant: SpeedQuadrant;
  explanation_ar: string;
  selected_distractor_reason: string;
  quick_trick?: string | null;
  core_solution?: string | null;
}

export interface WeakSkillSummary {
  skill_title: string;
  attempts_count: number;
  wrong_pct: number;
}

// ----------------------------------------------------------------------------
// 7. Analytics & Daily Plan Models
// ----------------------------------------------------------------------------

export interface SkillPerformanceMetric {
  skill_id: UUID;
  section_id: UUID;
  skill_slug: string;
  skill_title_ar: string;
  target_time_sec: number;
  attempts_count: number;
  correct_count: number;
  wrong_rate: number;
  slow_correct_rate: number;
  avg_time_sec: number;
  weakness_weight: number;
}

export interface StudentAnalyticsOverview {
  total_attempts: number;
  correct_attempts: number;
  accuracy_pct: number;
  avg_time_sec: number;
  estimated_score: number;
  due_mistakes_count: number;
  quadrant_counts: Record<SpeedQuadrant, number>;
  skill_metrics: SkillPerformanceMetric[];
}
