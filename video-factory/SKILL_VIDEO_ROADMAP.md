# خريطة طريق فيديوهات المهارات الفرعية — Alsafwa Video Factory

هذا الملف هو المرجع التشغيلي الموحّد لإنتاج ورفع فيديوهات المهارات الفرعية لمنصة الصفوة التعليمية عبر `video-factory`، حتى نكمل من آخر نقطة موثّقة دائماً دون البدء من الصفر.

---

## 1. قواعد الاستمرارية (Continuity Rules)

1. **التسجيل الإلزامي لكل مهارة فرعية (`slug`)** قبل البدء فيها وبعد إنهائها في الجدول أدناه عبر الحقول الخمسة:
   - `slug` (المعرّف المطابق لـ `public.skills.slug` أو اسم ملف البيانات `src/data/<slug>.json`).
   - **القسم / الاختبار** (`GAT` / `STEP` / `Tahsili` والقسم).
   - **حالة التوليد والضغط** (`pending` / `audio-ready` / `rendered` — عبر `generate-voiceover.mjs --slug=<slug>` و`render-optimized.mjs --slug=<slug>` لإخراج `out/<slug>.mp4`).
   - **حالة الرفع إلى R2** (`not-uploaded` / `uploaded` إلى `alsafwa-audio/videos/skills/<slug>.mp4`).
   - **حالة التحقق** (`unverified` / `verified 200 OK` عبر فحص `HEAD` على الرابط العام `R2_PUBLIC_BASE_URL/videos/skills/<slug>.mp4`).
2. **عدم تكرار العمل المكتمل:** أي مهارة حالتها `uploaded & verified` لا يُعاد توليدها أو رفعها إلا عند تعديل محتوى الدرس أو إصلاح خلل موثّق.
3. **خط الإنتاج القياسي لكل مهارة جديدة:**
   1. إنشاء `video-factory/src/data/<slug>.json` وفق بنية `SkillLessonData` وبصوتيات عربية بلهجة سعودية (`ar-SA`) مطابقة للنمط القائم.
   2. توليد الصوتيات وضبط التوقيت:
      `node scripts/generate-voiceover.mjs --slug=<slug>`
   3. التصيير والضغط إلى `1080x1080`:
      `node scripts/render-optimized.mjs --slug=<slug>`
   4. الرفع إلى Cloudflare R2 (باكت `alsafwa-audio`):
      `npx wrangler r2 object put alsafwa-audio/videos/skills/<slug>.mp4 --file=out/<slug>.mp4 --content-type=video/mp4 --remote`
   5. التحقق من استجابة `HTTP 200 OK` (`Content-Type: video/mp4`) وتحديث حالة الصف في هذا الملف فوراً.

---

## 2. جدول المهارات الفرعية المرصودة في المشروع

> **ملاحظة:** تم استخلاص القائمة أدناه قرائياً من ملفات المستودع الحالية (`video-factory/src/data/`، `src/features/skills/PublicSkillsPage.tsx`، `src/lib/stepSections.ts`، و`supabase/migrations/`). عند رصد مهارات إضافية من جدول `public.skills` في Supabase، تُضاف إلى هذا الجدول بنفس الـ `slug`.

| # | `slug` | المهارة / الوصف | الاختبار / القسم | ملف الدرس (`src/data/`) | التوليد والضغط (`out/`) | الرفع إلى `alsafwa-audio/videos/skills/` | التحقق (`200 OK`) | الحالة الإجمالية |
|---:|---|---|---|---|---|---|---|---|
| 1 | `quant-powers` | الأسس والقوى | GAT — الكمي (`quant`) | `quant-powers.json` + `quant-powers-timing.json` | `rendered` (`out/quant-powers.mp4`) | `uploaded` (`videos/skills/quant-powers.mp4`) | `verified 200 OK` | **uploaded & verified** |
| 2 | `gat-exponents` | الأسس والقوى (الضرب والجمع) | GAT — الكمي (`PublicSkills`) | `pending` | `pending` | `not-uploaded` | `unverified` | **pending** |
| 3 | `gat-inequalities` | المتباينات والقيمة المطلقة | GAT — الكمي (`PublicSkills`) | `gat-inequalities.json` + `gat-inequalities-timing.json` (`٠-٩` / `س، ص، ع` / `أ، ب، ج، د`) | `rendered` (`out/gat-inequalities.mp4` • `2,560,069` بايت / `2.44 MB`) | `uploaded` (`videos/skills/gat-inequalities.mp4` • `2026-12-16`) | `verified 200 OK` ([رابط](https://pub-e5a38e70269e406893e6500fa83a298e.r2.dev/videos/skills/gat-inequalities.mp4)) | **updated & awaiting feedback** |
| 4 | `gat-analogy` | التناظر اللفظي | GAT — اللفظي (`PublicSkills`) | `pending` | `pending` | `not-uploaded` | `unverified` | **pending** |
| 5 | `step-reading` | استيعاب المقروء (`Reading Comprehension`) | STEP — (`PublicSkills`) | `pending` | `pending` | `not-uploaded` | `unverified` | **pending** |
| 6 | `step-reading-core` | Reading Comprehension | STEP — (`step-reading`) | `pending` | `pending` | `not-uploaded` | `unverified` | **pending** |
| 7 | `step-grammar` | القواعد والتراكيب (`Grammar & Structure`) | STEP — (`PublicSkills`) | `pending` | `pending` | `not-uploaded` | `unverified` | **pending** |
| 8 | `step-grammar-core` | Grammar & Structure | STEP — (`step-grammar`) | `pending` | `pending` | `not-uploaded` | `unverified` | **pending** |
| 9 | `step-listening` | فهم المسموع (`Listening`) | STEP — (`PublicSkills`) | `pending` | `pending` | `not-uploaded` | `unverified` | **pending** |
| 10 | `step-listening-core` | Listening Comprehension | STEP — (`step-listening`) | `pending` | `pending` | `not-uploaded` | `unverified` | **pending** |
| 11 | `step-compositional-core` | Compositional Analysis | STEP — (`step-compositional`) | `pending` | `pending` | `not-uploaded` | `unverified` | **pending** |
| 12 | `cohesion` | ترابط الجمل (`Cohesion`) | STEP — (`step-compositional` sub-skill) | `pending` | `pending` | `not-uploaded` | `unverified` | **pending** |
| 13 | `punctuation` | علامات الترقيم (`Punctuation`) | STEP — (`step-compositional` sub-skill) | `pending` | `pending` | `not-uploaded` | `unverified` | **pending** |
| 14 | `spelling` | الإملاء (`Spelling`) | STEP — (`step-compositional` sub-skill) | `pending` | `pending` | `not-uploaded` | `unverified` | **pending** |
| 15 | `capitalization` | الحروف الكبيرة (`Capitalization`) | STEP — (`step-compositional` sub-skill) | `pending` | `pending` | `not-uploaded` | `unverified` | **pending** |

---

## 3. خطة المقاطع عالية القيمة (بعد إنهاء كل المهارات الفرعية)

بعد اكتمال تغطية جميع المهارات الفرعية ورفعها والتحقق منها، ننتقل إلى إنتاج حزمة المقاطع عالية القيمة التالية:

1. **فخاخ الاختبار والتجميعات المتكررة (Exam Traps & Recurring Patterns):**
   - تشريح أشهر المشتتات التي يقع فيها الطلاب في القدرات (الكمي واللفظي) وSTEP مع عرض سبب الخطأ الشائع في 60 ثانية.
2. **استراتيجية الحل السريع (Speed-Solving Playbook):**
   - تقنيات الحذف السريع، التجريب العكسي، التقدير الذهني، وإدارة الوقت (45–55 ثانية للسؤال) دون حسابات مطوّلة.
3. **تشريح الأخطاء بعد المحاكاة (Post-CBT Error Autopsy):**
   - مقاطع قصيرة مرتبطة بنتائج المحاكاة (`slow_incorrect` / `fast_incorrect`) تشرح كيف يحوّل الطالب أخطاءه المتكررة إلى نقاط مضمونة.
4. **خارطة الاستعداد (Readiness & Blueprint Roadmap):**
   - توجيه عملي لتوزيع الجهد حسب الأوزان الرسمية (مثل أوزان STEP: 40% قراءة، 30% قواعد، 20% استماع، 10% تحليل كتابي).
5. **المراجعات السريعة (Rapid Pre-Exam Sprints):**
   - كبسولات مراجعة مكثفة لليلة الاختبار تلخص القواعد الذهبية في دقائق معدودة.

---

## 4. القيود الثابتة للمشروع

- **عدم لمس أو تعديل** `src/features/admin/AiContentStudioTab.tsx` نهائياً.
- **عدم لمس أو حذف** جدول `public.questions_backup_slot_replace_20261214` أو أي بيانات فيه.
- **استبعاد `is_explanation_complete`** من أي فحص أو منطق تدقيق أو توليد.
- **عدم المساس بالمقاطع الصوتية المنفصلة** في المنصة، والحفاظ على اللهجة السعودية (`ar-SA`) والنمط القائم.
- **الالتزام بالضوابط 1 إلى 10 و`Guardrail 3`:**
  - منع `any` في TypeScript.
  - منع `alert` / `confirm` / `prompt`.
  - منع `Math.random()` / `Date.now()` لتوليد المعرّفات أو المفاتيح.
  - منع طباعة أو تضمين أي مفاتيح أو قيم اعتماد سرية في الكود أو المخرجات.
