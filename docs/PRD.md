# Product Requirements Document (PRD) — Saudi GAT Adaptive Platform
**Version:** 1.0 (Locked Master Baseline — Pilot Ready & Scale-Up Architected)  
**Target Market:** Kingdom of Saudi Arabia (High School Students preparing for Qiyas GAT / اختبار القدرات العامة + Parents)  
**Primary Language & Direction:** Arabic (`ar-SA`, strict `RTL`)

---

## 1. Strategic Objective & Competitive Positioning
This platform is **NOT** a static question bank. It is an **Adaptive Diagnostic & Time-Analytics Engine** designed to solve student distraction and exam time-pressure while engaging parents (the economic buyers) through transparent progress tracking.

**Core Differentiation:**
1. **Free Diagnostic Funnel:** Zero-friction onboarding (no credit card) to diagnose weaknesses immediately.
2. **Speed vs. Accuracy Matrix:** Measures every answer against a per-question `target_time_sec` benchmark (e.g., 45s) to detect "Correct but Slow" risks.
3. **Zero-Cost Distractor Feedback:** Pre-authored JSON explanations for why each wrong option (أ، ب، ج، د) is a trap—instant delivery with 0 SAR ongoing AI API cost.
4. **Parent Accountability Loop:** Shareable weekly progress report with an Estimated Qiyas Score.
5. **Multi-Exam Modular Core:** Built on a top-level `exams` hierarchy (GAT now; Tahsili & STEP later without schema rewrites).

---

## 2. Locked Feature Matrix (12 Features — Pilot vs. Scale-Up)

| # | Feature | Pilot Scope (MVP — 0 SAR) | Day-1 DB Schema | Scale-Up Scope |
| :-: | :--- | :--- | :--- | :--- |
| 1 | **Adaptive Diagnostic Funnel** | Active (Free, 24 questions: 12 Quant + 12 Verbal) | Active | Active (Lead Magnet) |
| 2 | **Speed vs. Accuracy Matrix** | Active (`target_time_sec` vs. `time_spent_sec`) | Active | Active |
| 3 | **Auto Daily Practice Plan** | Active (Weighted by `target_exam_date` + weakest skills) | Active | Active |
| 4 | **Zero-Cost Distractor Feedback** | Active (`distractor_explanations` JSONB per option) | Active | Active |
| 5 | **Smart Mistake Notebook (SRS)** | Active (Spaced Repetition: 1d -> 3d -> 7d) | Active | Active |
| 6 | **Qiyas CBT Simulator** | Active (Flag for Review, Section Timer, Question Grid) | Active | Active |
| 7 | **Parent Report & Estimated Score** | Active (Read-only secure link + WhatsApp Share button) | Active | Automated Weekly Cron |
| 8 | **Mobile-First RTL PWA + KaTeX** | Active (Installable on iOS/Android, crisp math rendering) | N/A | Active |
| 9 | **Question Error Reporting** | Active ("تبليغ عن خطأ" button -> `question_reports`) | Active | Admin Moderation Queue |
| 10 | **Modular Multi-Exam Engine** | GAT Only (`exam_slug = 'gat'`) | **Full `exams` table** | Add Tahsili & STEP |
| 11 | **Seasonal Plans & Payments** | Manual Access Codes (`access_codes` redemption) | **Full `plans` & `subscriptions`** | Moyasar Webhooks (Mada / Apple Pay) |
| 12 | **Referral Growth Loop** | Hidden in UI | **Reserved `referral_code`** | Active (+7 days both users) |

---

## 3. Core Functional & Business Logic Specifications

### 3.1 Authentication & Onboarding
- Email + Password authentication via Supabase Auth.
- Upon first login, student completes a quick profile setup:
  - Full Name (`full_name`)
  - Target Exam Date (`target_exam_date`) — optional, defaults to +60 days.
  - Parent WhatsApp Number (`parent_phone`) — optional during signup, prompted after diagnostic.
- **Entitlement Tiers:**
  - `free`: Can take the Diagnostic Test once and view the Diagnostic Summary Report.
  - `active` (unlocked via Access Code in Pilot, or Moyasar Payment in Scale-Up): Full access to Daily Plan, Mistake Notebook, CBT Simulator, and Parent Report link.

### 3.2 Diagnostic Test & Speed/Accuracy Classification
- **Composition:** 24 curated questions covering 4 core pilot skills (e.g., 2 Quantitative: الهندسة، الجبر والحساب + 2 Verbal: التناظر اللفظي، إكمال الجمل).
- **Per-Question Timing:** Independent timer tracks `time_spent_sec` from question render to submission (capped at 300s to ignore idle tabs).
- **4-Quadrant Classification Logic:**
  1. `fast_correct`: Correct AND `time_spent_sec <= target_time_sec` (Mastered).
  2. `slow_correct`: Correct AND `time_spent_sec > target_time_sec` (Time Risk — needs speed drills).
  3. `rushed_wrong`: Incorrect AND `time_spent_sec < (target_time_sec * 0.5)` (Careless/Guessing).
  4. `slow_wrong`: Incorrect AND `time_spent_sec >= (target_time_sec * 0.5)` (Conceptual Gap — highest priority).

### 3.3 Auto Daily Practice Plan Algorithm
- Calculates remaining days until `target_exam_date`.
- Ranks skills by weakness score: `weakness_weight = (wrong_rate * 0.7) + (slow_correct_rate * 0.3)`.
- Generates a daily focused set (default: 15 questions/day):
  - 40% from due items in **Smart Mistake Notebook** (`next_review_at <= NOW()`).
  - 45% from the student's **weakest 2 skills**.
  - 15% mixed retention review.

### 3.4 Smart Mistake Notebook (Spaced Repetition System - SRS)
- Every incorrect attempt automatically inserts/updates a record in `student_mistakes`.
- **Review Intervals (`srs_stage`):**
  - Stage 0 (Wrong): Due in `+1 day`.
  - Stage 1 (Solved correctly once): Due in `+3 days`.
  - Stage 2 (Solved correctly twice): Due in `+7 days`.
  - Stage 3 (Solved correctly 3 consecutive times): Marked `mastered = true` and removed from active due queue.
- Any wrong answer during review resets `srs_stage = 0` (`+1 day`).

### 3.5 Qiyas CBT Simulator Mode
- Emulates the official Qiyas Computer-Based Test (CBT) interface:
  - Countdown timer per section (e.g., 12 minutes for a 12-question mini-section in Pilot).
  - **Flag for Review (`تمييز للمراجعة`)** toggle button per question.
  - **Question Navigator Drawer/Grid** showing statuses: Answered (Green), Unanswered (Gray), Flagged (Amber).
  - Answers and distractor explanations are **hidden** during CBT mode and revealed only after clicking "إنهاء القسم / التسليم".

### 3.6 Parent Report & Estimated Qiyas Score
- Accessible via a unique unguessable token URL (`/report/:share_token`) requiring no login for the parent, plus a 1-click **"مشاركة التقرير مع ولي الأمر عبر واتساب"** button using `https://wa.me/`.
- Displays:
  - **Estimated Qiyas Score (0–100):** Calculated from weighted rolling accuracy across sections with a speed adjustment factor (`base_accuracy * 100 - slow_penalty`, bounded `[40, 99]`, clearly labeled as *"تقدير تدريبي مبني على أدائك الحالي"*).
  - Questions solved this week & active streak.
  - Top 3 weakest skills & average time vs. benchmark.

### 3.7 Question Quality Control
- Every question screen (after answering or in review) includes a subtle **"تبليغ عن خطأ في السؤال"** modal with preset reasons (`خطأ في الإجابة الصحيحة`, `خطأ في المعادلة أو الرسم`, `خطأ إملائي`, `الشرح غير واضح`) saved to `question_reports`.

---

## 4. Pilot Validation Gate (Go / No-Go Criteria)
- **Cohort:** 20–30 high school students for 14 days (maximum 30% relatives/acquaintances to prevent Courtesy Bias).
- **Content Baseline:** 80–100 verified, error-free questions (Quant with KaTeX + Verbal).
- **Pass Condition:** Achieve at least **4 out of 5 KPIs** (KPI #4 is mandatory):
  1. Diagnostic Completion Rate `>= 75%`
  2. Voluntary Day-7 Retention `>= 40%`
  3. Measurable Lift in weakest skill (accuracy or speed) `>= 15%`
  4. Willingness to Pay (converting to paid founding plan) `>= 15%`
  5. Technical Error Rate `< 2%` with