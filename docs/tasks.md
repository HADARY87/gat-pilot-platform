# Atomic Execution Tasks — Saudi GAT Adaptive Platform (Pilot v1.0)
**Execution Rule:** Execute ONE task per session in strict numerical order (`T-01` -> `T-10`). Read `docs/PRD.md`, `docs/architecture.md`, and `docs/schema.sql` before writing code.

---

## T-01: Vite + React + TypeScript + Tailwind RTL + KaTeX + PWA Bootstrap
- **Scope:** Initialize React + TypeScript + Vite project, configure `<html lang="ar" dir="rtl">`, load `IBM Plex Sans Arabic`, install `katex`, `@types/katex`, `lucide-react`, `@tanstack/react-query`, `react-router-dom`, `@supabase/supabase-js`, and `vite-plugin-pwa`, and configure `.env.example` and `.gitignore`.
- **Acceptance Criteria:**
  - `npx tsc --noEmit` and `npm run build` pass with 0 errors.
  - Root renders RTL Arabic layout with `IBM Plex Sans Arabic` font and PWA manifest linked.

## T-02: Domain Types, Media Helper & Isolated Data Access Layer (`src/services/`)
- **Scope:** Create `src/types/domain.ts`, `src/config/env.ts`, `src/lib/supabaseClient.ts`, `src/lib/media.ts` (Cloudflare R2 relative path builder), and service stubs in `src/services/` (`auth.service.ts`, `exam.service.ts`, `practice.service.ts`, `analytics.service.ts`, `subscription.service.ts`, `report.service.ts`). Enforce zero direct `supabase` imports inside UI folders.
- **Acceptance Criteria:**
  - All DB queries and RPC calls live exclusively in `src/services/`.
  - TypeScript compiles cleanly with strict mode enabled.

## T-03: Mixed RTL + KaTeX MathText Component & Mobile-First UI Primitives
- **Scope:** Build `src/components/math/MathText.tsx` (handles inline `$...$`, block `$$...$$`, isolated `dir="ltr"` + `unicode-bidi: isolate` wrappers, `throwOnError: false`) and mobile-first RTL primitives (`Button`, `Card`, `Badge`, `TimerBadge`, `Modal`) with minimum `52px` touch targets on option cards.
- **Acceptance Criteria:**
  - Fractions, square roots, inequalities, and Arabic prose render cleanly on `375px` mobile width without RTL sign inversion.

## T-04: Authentication, Onboarding & Access Code Subscription Redemption
- **Scope:** Build Login, Register, and Profile Onboarding (`full_name`, `target_exam_date`, `parent_phone`), plus Access Code redemption UI calling `redeem_access_code` RPC to unlock paid modes (`daily_plan`, `mistake_review`, `cbt_sim`).
- **Acceptance Criteria:**
  - New user signs up, profile row exists in `public.profiles`, and redeeming a valid access code activates subscription immediately.

## T-05: Student Dashboard & Auto Daily Practice Plan Generator
- **Scope:** Build Student Dashboard showing subscription status, `target_exam_date`, weakest skills ranked by wrong/slow rate, due Mistake Notebook count, and Auto Daily Practice Plan generator (40% due mistakes, 45% weakest skills, 15% mixed review).
- **Acceptance Criteria:**
  - Dashboard accurately summarizes user performance from `question_attempts` and `student_mistakes` and launches a tailored practice session.

## T-06: Diagnostic Test & Speed vs. Accuracy Matrix + Distractor Feedback
- **Scope:** Build Diagnostic Test (24 questions across pilot skills) using `get_quiz_questions` and `submit_question_answer` RPCs. Display per-question timer, 4-quadrant speed/accuracy feedback (`fast_correct`, `slow_correct`, `rushed_wrong`, `slow_wrong`), full explanation, and why the chosen wrong option was a trap (`selected_distractor_reason`).
- **Acceptance Criteria:**
  - Answers are validated server-side via RPC (no answer leak in client network responses); speed quadrant and explanation display accurately after each submission.

## T-07: Smart Mistake Notebook (SRS 1d -> 3d -> 7d) & Question Error Reporting
- **Scope:** Build Mistake Notebook screen listing active due items (`next_review_at <= NOW()`), `srs_stage` progress, and review quiz mode; add "تبليغ عن خطأ في السؤال" modal on quiz/review screens inserting into `question_reports`.
- **Acceptance Criteria:**
  - Answering a wrong question schedules review in `+1 day`; succeeding advances SRS stage (`3d` -> `7d` -> `mastered`); submitting a report saves cleanly to `question_reports`.

## T-08: Qiyas CBT Simulator Mode (Section Timer, Flag for Review, Question Grid)
- **Scope:** Build CBT Simulator mode with section countdown timer, "تمييز للمراجعة" flag toggle, and interactive question navigator grid (Answered / Unanswered / Flagged), withholding answer feedback until session completion.
- **Acceptance Criteria:**
  - Flagging, navigating between questions, section countdown, and end-of-session score summary work smoothly on mobile viewports.

## T-09: Shareable Parent Report Link + WhatsApp Share & Estimated Qiyas Score
- **Scope:** Build `/report/:share_token` page calling `get_parent_report` RPC (no login required for parent), displaying Estimated Qiyas Score (`40–99` labeled as training estimate), accuracy rate, average time per question, top 3 weakest skills, and a 1-click WhatsApp share button.
- **Acceptance Criteria:**
  - Opening `/report/:share_token` in an incognito browser shows live student metrics without exposing sensitive credentials.

## T-10: Lightweight Admin Panel & Production Build Verification
- **Scope:** Build basic `/admin` route (protected by `is_admin`) to add/edit questions (including `distractor_explanations` JSON) and generate pilot access codes; run full `npx tsc --noEmit` and `npm run build` verification.
- **Acceptance Criteria:**
  - Non-admin users are blocked from `/admin`; admin can create a question and an access code; production bundle builds with zero errors.
---
## ملخص الإغلاق النهائي والتحقق (تم التحقق عبر 
px tsc --noEmit و
pm run build)
- **البند 3 (بوابة الدفع الفورية):** مستبعد بطلب المالك.
- **النزاهة الأكاديمية والتقدير التدريبي:** توحيد الصياغة نحو «تقدير تدريبي» في MistakeNotebookPage.tsx وCbtSimulatorPage.tsx وتوضيح عدم كونها زيادة مضمونة للدرجة.
- **حالات التحميل والوصولية والتنقل:** إضافة حالة التحميل الواضحة في GuaranteeTrackerCard.tsx وسمات الإتاحة في PracticeHubPage.tsx ورفع مساحة اللمس والتركيز ocus-visible في AppTopNav.tsx.
- **إعدادات PWA والكاش:** تفعيل egisterType: 'autoUpdate'، استبعاد supabase.co و/rest/v1/ عبر NetworkOnly، وضبط public/_headers وpublic/manifest.webmanifest.
- **حالة البناء:** ناجح بالكامل (1780 modules transformed وdist/sw.js وdist/workbox-abeb32eb.js).
