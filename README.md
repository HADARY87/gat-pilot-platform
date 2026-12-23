# منصة القدرات الذكية — Saudi GAT Adaptive Platform (`gat-pilot-platform`)

منصة تشخيص وتدريب تكيّفي لاختبار القدرات العامة (قياس GAT) موجّهة لطلاب المرحلة الثانوية وأولياء أمورهم في المملكة العربية السعودية، مبنية بتقنية **React 18 + TypeScript + Vite + Tailwind RTL + KaTeX + PWA + Supabase + Cloudflare**.

---

## المزايا الأساسية في النسخة التجريبية (Pilot v1.0)
- **الاختبار التشخيصي المجاني** (24 سؤالاً) مع **مصفوفة السرعة مقابل الدقة** بأرباعها الأربعة (`إتقان سريع`، `بطء في الحل`، `تسرّع خاطئ`، `تعثّر وبطء`).
- **تفسير فوري للمشتتات (Zero-Cost Distractor Feedback)** والشرح الكامل مع عزل كامل لمعادلات **KaTeX** داخل النص العربي (`dir="ltr"` + `unicode-bidi: isolate`).
- **مولّد الخطة اليومية التلقائية** (40% أخطاء مستحقة، 45% أضعف مهارتين، 15% مراجعة متنوعة).
- **دفتر الأخطاء الذكي (SRS)** بجدولة التكرار المتباعد (`1 يوم → 3 أيام → 7 أيام → متقن`) ونظام التبليغ عن أخطاء الأسئلة.
- **محاكي اختبار قياس المحوسب (CBT)** بمؤقت تنازلي حي وتسليم تلقائي وتمييز الأسئلة للمراجعة وشبكة تنقل سريعة.
- **بوابة ولي الأمر والتقرير العام القابل للمشاركة** (`/report/:share_token` دون تسجيل دخول + مشاركة واتساب بضغطة زر).
- **لوحة المشرف الخفيفة** (`/admin` محمية عبر دالة الخادم `is_admin`) لإضافة/تعديل الأسئلة وتوليد أكواد التفعيل.

---

## القواعد المعمارية المطبّقة (Architectural Guardrails)
1. **مفاتيح UUID شاملة** لجميع جداول قاعدة البيانات لدعم الترحيل السلس مستقبلاً.
2. **مسارات صور نسبية فقط على Cloudflare R2** تُبنى مركزياً عبر `src/lib/media.ts` و`VITE_MEDIA_BASE_URL`.
3. **عزل صارم لطبقة البيانات (`src/services/`)**: يُمنع استيراد `supabaseClient` أو `@supabase/supabase-js` خارج `src/services/` (ويُفحص تلقائياً عند كل بناء عبر حارس `enforceDalIsolation` في `vite.config.ts`).
4. **حماية الإجابات على الخادم (Zero-Leak)**: لا تصل `correct_option` أو `explanation_ar` للمتصفح قبل تسليم الإجابة عبر دوال `SECURITY DEFINER` (`get_quiz_questions` و`submit_question_answer`).
5. **بنية متعددة الاختبارات** مرتبطة بجدول `exams` (القدرات الآن، والتحصيلي وSTEP لاحقاً دون إعادة كتابة).

---

## 1. التشغيل المحلي (Local Development)

### المتطلبات
- استخدم **Node.js 22 LTS** (الإصدار 22.13 أو أحدث ضمن سلسلة 22) محليًا وعلى GitHub.

### الخطوات
```bash
# 1. تثبيت الحزم
npm ci

# 2. إنشاء ملف البيئة المحلي من القالب
cp .env.example .env.local
```

حدّث القيم داخل `.env.local`:
```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY
VITE_MEDIA_BASE_URL=https://pub-YOUR_R2_BUCKET.r2.dev
VITE_APP_BASE_URL=http://localhost:5173
```

ثم شغّل خادم التطوير:
```bash
npm run dev
```

### فحص الأنواع وبناء الإنتاج
```bash
npm run typecheck
npm run lint:eslint
npm test
npm run build
npm run security:audit
```

`npm run lint` اسم قديم لفحص الأنواع فقط؛ `npm run lint:eslint` يفحص قواعد الكود. على ويندوز، انسخ ملف إعدادات التطوير بأمر `Copy-Item .env.example .env.local` من PowerShell بدل `cp` عند الحاجة.

لشرح مسارات الترحيـلات وأدوات المحتوى، راجع [صيانة الكود محليًا](docs/local-maintenance.md).

---

## 2. إعداد Supabase وقاعدة البيانات
1. أنشئ مشروعاً جديداً في [Supabase](https://supabase.com/).
2. افتح **SQL Editor** ونفّذ كامل محتوى الملف [docs/schema.sql](docs/schema.sql) لإنشاء الجداول، سياسات RLS، الدوال الآمنة (RPCs)، والبيانات الأولية لاختبار `gat` والمهارات الأربع والباقة التجريبية `pilot-30d`.
3. من **Authentication → Providers → Email**: فعّل الدخول بالبريد الإلكتروني وكلمة المرور (يمكنك تعطيل *Confirm email* أثناء التجربة الميدانية لتسريع دخول الطلاب).
4. لترقية حسابك إلى مشرف للوصول إلى `/admin`، نفّذ في SQL Editor:
   ```sql
   UPDATE public.profiles
   SET role = 'admin'
   WHERE id = 'YOUR_AUTH_USER_UUID';
   ```

---

## 3. إعداد وسائط Cloudflare R2 (للرسوم الهندسية)
1. أنشئ Bucket جديداً في **Cloudflare R2** وفعّل الوصول العام (`r2.dev` أو نطاق فرعي مخصص مثل `media.yourdomain.com`).
2. ارفع صور الهندسة بصيغة WebP داخل مسارات منظمة مثل: `gat/quant/geo-001.webp`.
3. ضع رابط النطاق الأساسي في `VITE_MEDIA_BASE_URL` (بدون `/` في النهاية)، واحفظ في عمود `media_rel_path` المسار النسبي فقط (`gat/quant/geo-001.webp`).

---

## 4. النشر الإنتاجي على Cloudflare Pages
1. اربط مستودع Git بـ **Cloudflare Pages**.
2. اضبط إعدادات البناء:
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
3. أضف متغيرات البيئة الأربعة (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_MEDIA_BASE_URL`, `VITE_APP_BASE_URL`) في إعدادات المشروع على Cloudflare Pages (مع تعيين `VITE_APP_BASE_URL` إلى رابط الإنتاج مثل `https://your-app.pages.dev`).
4. ملفات [public/_redirects](public/_redirects) و[public/_headers](public/_headers) مهيّأة مسبقاً لدعم مسارات SPA وترويسات الأمان.
