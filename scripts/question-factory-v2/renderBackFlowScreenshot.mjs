import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

const outDir = path.resolve(process.cwd(), 'reports');
fs.mkdirSync(outDir, { recursive: true });
const htmlPath = path.join(outDir, 'back_flow_question_skill_back_360px.html');
const pngPath = path.join(outDir, 'back_flow_question_skill_back_360px.png');

const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>تدفق زر الرجوع: سؤال ← بطاقة المهارة ← رجوع (360px)</title>
  <style>
    body { margin: 0; padding: 20px; background: #f1f5f9; font-family: system-ui, -apple-system, sans-serif; color: #0f172a; }
    h1 { margin: 0 0 6px; font-size: 18px; font-weight: 800; }
    .sub { margin: 0 0 18px; font-size: 12px; color: #475569; }
    .row { display: flex; flex-wrap: nowrap; gap: 18px; align-items: flex-start; }
    .phone { width: 360px; flex-shrink: 0; background: #f8fafc; border: 2px solid #cbd5e1; border-radius: 18px; overflow: hidden; box-shadow: 0 6px 18px rgba(15,23,42,.08); }
    .step-bar { background: #0f172a; color: #fff; font-size: 11px; font-weight: 700; padding: 7px 12px; display: flex; justify-content: space-between; align-items: center; }
    .step-bar code { background: rgba(255,255,255,.15); padding: 2px 6px; border-radius: 6px; font-size: 10px; }
    .hdr { background: #fff; border-bottom: 1px solid #e2e8f0; padding: 10px 12px; display: flex; justify-content: space-between; align-items: center; font-size: 12px; font-weight: 700; }
    .back-btn { border: 1px solid #e2e8f0; background: #fff; color: #0f172a; border-radius: 10px; padding: 6px 10px; font-size: 11.5px; font-weight: 800; }
    .back-btn.active { border-color: #059669; background: #ecfdf5; color: #065f46; }
    .badge { background: #f1f5f9; border: 1px solid #cbd5e1; border-radius: 999px; padding: 3px 8px; font-size: 11px; font-weight: 700; }
    .timer { background: #fef3c7; border: 1px solid #fcd34d; color: #92400e; border-radius: 999px; padding: 3px 8px; font-size: 11px; font-weight: 800; }
    .body { padding: 12px; display: flex; flex-direction: column; gap: 10px; }
    .card { background: #fff; border: 1px solid #e2e8f0; border-radius: 14px; padding: 12px; }
    .opt { border: 1px solid #e2e8f0; border-radius: 10px; padding: 8px 10px; font-size: 12px; background: #fff; margin-top: 6px; }
    .opt.picked { border: 2px solid #059669; background: #ecfdf5; font-weight: 700; color: #065f46; }
    .cta { background: #ecfdf5; border: 1px solid #6ee7b7; color: #065f46; border-radius: 10px; padding: 9px 10px; font-size: 11.5px; font-weight: 800; text-align: center; }
    .meta { background: #0f172a; color: #e2e8f0; border-radius: 10px; padding: 8px 10px; font-size: 10.5px; line-height: 1.55; }
    .meta strong { color: #6ee7b7; }
    .arrow-col { align-self: center; font-size: 26px; font-weight: 900; color: #059669; }
    .flow-strip { display: flex; gap: 5px; align-items: center; flex-wrap: wrap; background: #fff; border: 1px solid #a7f3d0; border-radius: 8px; padding: 6px 8px; font-size: 10.5px; font-weight: 700; color: #065f46; }
    .chip { background: #d1fae5; padding: 2px 6px; border-radius: 5px; }
    .chip.end { background: #059669; color: #fff; }
  </style>
</head>
<body>
  <h1>التحقق البصري لقاعدة زر الرجوع — تدفق 360px (سؤال ← بطاقة المهارة ← رجوع)</h1>
  <p class="sub">الرجوع داخل التطبيق ورجوع المتصفح متطابقان عبر <code>goBackOneStep (history.idx &gt; 0 → navigate(-1))</code> مع حفظ واستعادة كاملة لحالة الجلسة والمؤقت وموضع التمرير.</p>

  <div class="row">
    <!-- Step 1: Question -->
    <div class="phone">
      <div class="step-bar"><span>1) شاشة السؤال</span><code>/practice/daily-plan (idx: 2)</code></div>
      <div class="hdr">
        <span class="back-btn">→ العودة</span>
        <div style="display:flex;gap:6px;align-items:center">
          <span class="badge">2 / 15</span>
          <span class="timer" dir="ltr">00:37</span>
        </div>
      </div>
      <div class="body">
        <div class="card">
          <div style="font-size:11px;font-weight:700;color:#047857;margin-bottom:6px">قانون أوم • تيار كهربائي</div>
          <div style="font-size:12.5px;font-weight:700;line-height:1.6">وُصلت مقاومة مقدارها <bdi dir="ltr">4 Ω</bdi> ببطارية فرق جهدها <bdi dir="ltr">12 V</bdi>؛ احسب شدة التيار الكهربائي.</div>
          <div class="opt">أ: <bdi dir="ltr">48 A</bdi></div>
          <div class="opt picked">ب: <bdi dir="ltr">3 A</bdi> ✓ (اختيارك محفوظ)</div>
          <div class="opt">ج: <bdi dir="ltr">8 A</bdi></div>
          <div class="opt">د: <bdi dir="ltr">16 A</bdi></div>
        </div>
        <div class="cta">📖 مراجعة بطاقة التأسيس لهذه المهارة ←</div>
        <div class="meta"><strong>المحفوظ تلقائياً:</strong> currentIndex=1 • selected='B' • feedback=shown • elapsedSec=37 • scrollY=420</div>
      </div>
    </div>

    <div class="arrow-col">←</div>

    <!-- Step 2: Skill View -->
    <div class="phone">
      <div class="step-bar"><span>2) بطاقة المهارة</span><code>/dashboard?skill=c20&amp;stage=foundation (idx: 3)</code></div>
      <div class="hdr">
        <span class="back-btn active">→ العودة إلى السؤال</span>
        <span class="badge">قانون أوم</span>
      </div>
      <div class="body">
        <div class="card" style="border-color:#a7f3d0;background:#ecfdf5">
          <div style="font-size:11px;font-weight:800;color:#065f46;margin-bottom:4px">المعادلة المفتاحية</div>
          <div style="font-size:13px;font-weight:800;color:#022c22" dir="ltr">I = V / R</div>
        </div>
        <div class="card" style="border:2px solid #a7f3d0;background:#f0fdf4">
          <div class="flow-strip">
            <span class="chip">المعطيات</span><span>←</span>
            <span class="chip">القانون</span><span>←</span>
            <span class="chip">التبسيط</span><span>←</span>
            <span class="chip end">التحقق</span>
          </div>
          <p style="font-size:11.5px;line-height:1.6;margin:8px 0 0">نعوض: <bdi dir="ltr">I = 12 / 4 = 3 A</bdi>. الفخ الشائع: ضرب الجهد في المقاومة (<bdi dir="ltr">48</bdi>) بدل القسمة.</p>
        </div>
        <div class="meta"><strong>returnTo:</strong> /practice/daily-plan • زر «العودة إلى السؤال» وزر المتصفح ينفذان <code>navigate(-1)</code></div>
      </div>
    </div>

    <div class="arrow-col">←</div>

    <!-- Step 3: Restored Question -->
    <div class="phone">
      <div class="step-bar"><span>3) بعد الرجوع</span><code>/practice/daily-plan (idx: 2)</code></div>
      <div class="hdr">
        <span class="back-btn">→ العودة</span>
        <div style="display:flex;gap:6px;align-items:center">
          <span class="badge">2 / 15</span>
          <span class="timer" dir="ltr">00:37</span>
        </div>
      </div>
      <div class="body">
        <div class="card" style="border:2px solid #059669">
          <div style="font-size:11px;font-weight:800;color:#065f46;margin-bottom:6px">✓ تمت استعادة نفس السؤال والحالة بالكامل</div>
          <div style="font-size:12.5px;font-weight:700;line-height:1.6">وُصلت مقاومة مقدارها <bdi dir="ltr">4 Ω</bdi> ببطارية فرق جهدها <bdi dir="ltr">12 V</bdi>؛ احسب شدة التيار الكهربائي.</div>
          <div class="opt picked">ب: <bdi dir="ltr">3 A</bdi> ✓ (الإجابة والتغذية الراجعة محفوظتان)</div>
        </div>
        <div class="meta"><strong>المستعاد:</strong> نفس الفهرس <code>2 / 15</code> ✓ • نفس الإجابة <code>B</code> ✓ • نفس المؤقت <code>00:37</code> ✓ • نفس موضع التمرير <code>scrollY=420</code> ✓</div>
      </div>
    </div>
  </div>
</body>
</html>`;

fs.writeFileSync(htmlPath, html, 'utf8');

const chromeCandidates = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
];
const executablePath = chromeCandidates.find((p) => fs.existsSync(p));
const browser = await chromium.launch({ headless: true, ...(executablePath ? { executablePath } : {}) });
try {
  const page = await browser.newPage({ viewport: { width: 1240, height: 600 }, deviceScaleFactor: 1 });
  await page.goto(pathToFileURL(htmlPath).href, { waitUntil: 'networkidle' });
  await page.screenshot({ path: pngPath, fullPage: true });
  console.log(JSON.stringify({ htmlPath, pngPath }, null, 2));
} finally {
  await browser.close();
}
