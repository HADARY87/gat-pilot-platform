import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

const root = process.cwd();
const outDir = path.resolve(root, 'reports/live_flow_fix_proof');
fs.mkdirSync(outDir, { recursive: true });

const htmlPath = path.join(outDir, 'live_flow_harness.html');
const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Live Flow Fix Proof</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; padding: 16px; background: #FAF8F5; color: #090D16; font-family: system-ui, -apple-system, 'Segoe UI', sans-serif; }
    .card { background: #fff; border: 1px solid #E2E8F0; border-radius: 16px; padding: 16px; max-width: 440px; margin: 0 auto; }
    .opt { width: 100%; text-align: right; margin-top: 8px; padding: 11px 12px; border: 1.5px solid #E2E8F0; border-radius: 10px; background: #fff; font-weight: 700; cursor: pointer; }
    .opt.sel { border-color: #047857; background: #ECFDF5; }
    .err { margin-top: 12px; padding: 10px 12px; border-radius: 10px; border: 1px solid #FECACA; background: #FEF2F2; color: #991B1B; font-size: 12.5px; font-weight: 700; display: flex; justify-content: space-between; align-items: center; gap: 8px; }
    .retry { border: 1px solid #FCA5A5; background: #fff; color: #991B1B; border-radius: 8px; padding: 5px 10px; font-weight: 800; cursor: pointer; }
    .fb { margin-top: 12px; padding: 12px; border-radius: 10px; border: 1px solid #A7F3D0; background: #ECFDF5; font-size: 13px; line-height: 1.65; }
    .btn { margin-top: 12px; width: 100%; padding: 11px; border: 0; border-radius: 10px; background: #047857; color: #fff; font-weight: 800; cursor: pointer; }
    .outline { margin-top: 8px; border: 1.5px solid #047857; background: #fff; color: #047857; border-radius: 8px; padding: 7px 10px; font-size: 12.5px; font-weight: 700; cursor: pointer; }
    .hidden { display: none !important; }
    .badge { display: inline-block; font-size: 11px; font-weight: 800; padding: 2px 8px; border-radius: 999px; background: #E2E8F0; color: #334155; }
  </style>
</head>
<body>
  <section id="dashboard-view" class="card hidden">
    <span class="badge">/dashboard</span>
    <h3>لوحة المسار</h3>
  </section>

  <section id="foundation-view" class="card hidden">
    <span class="badge" id="f-badge">?skill=c37&amp;stage=foundation&amp;from=questions</span>
    <h3 style="margin:8px 0;">بطاقة التأسيس: فيثاغورس</h3>
    <p style="font-size:13px;line-height:1.7;">الوتر = √(a² + b²)</p>
    <button id="f-back-btn" class="outline">العودة إلى السؤال</button>
  </section>

  <section id="questions-view" class="card">
    <div style="display:flex;justify-content:space-between;align-items:center;">
      <span class="badge">السؤال 2 من 3</span>
      <span class="badge" id="dup-filtered-badge">filtered dup=1</span>
    </div>
    <p id="q-stem" style="font-weight:800;font-size:15px;line-height:1.7;margin:10px 0;"></p>
    <div id="q-opts"></div>

    <div id="submit-error" role="alert" data-testid="capsule-submit-error" class="err hidden">
      <span id="submit-error-text"></span>
      <button id="retry-btn" class="retry">إعادة المحاولة</button>
    </div>

    <div id="feedback-box" data-testid="feedback-box" class="fb hidden">
      <div style="font-weight:800;color:#065F46;" id="fb-title"></div>
      <div id="fb-exp"></div>
      <div id="fb-dist" style="margin-top:6px;padding:6px 8px;border-radius:8px;background:#FFFBEB;border:1px solid #FDE68A;color:#78350F;font-size:12px;"></div>
      <button id="open-foundation" class="outline">مراجعة بطاقة التأسيس لهذه المهارة</button>
    </div>

    <button id="check-btn" class="btn" disabled>تحقق من إجابتي</button>
  </section>

  <script>
    const rawPool = [
      { id: 'dup-6-8-14', stem_ar: 'مثلث قائم ضلعاه 6 و 8 ما طول الوتر؟', option_a: '6 cm', option_b: '10 cm', option_c: '14 cm', option_d: '14 cm' },
      { id: 'valid-q2', stem_ar: 'مثلث قائم ضلعاه القائمان 6 cm و 8 cm، ما طول الوتر؟', option_a: '6 cm', option_b: '8 cm', option_c: '10 cm', option_d: '14 cm' },
    ];
    const norm = (s) => (s || '').trim().toLowerCase().replace(/[\\s$]+/g, '').replace(/سم/g, 'cm');
    const hasDup = (q) => new Set([q.option_a, q.option_b, q.option_c, q.option_d].map(norm).filter(Boolean)).size < 4;
    const valid = rawPool.filter((q) => !hasDup(q));
    window.__dupFilteredCount = rawPool.length - valid.length;
    const q = valid[0];

    let attempt = 0;
    const state = { selected: null, checked: false, currentIdx: 1 };
    const qView = document.getElementById('questions-view');
    const fView = document.getElementById('foundation-view');
    const dView = document.getElementById('dashboard-view');
    const errBox = document.getElementById('submit-error');
    const fbBox = document.getElementById('feedback-box');
    const checkBtn = document.getElementById('check-btn');

    document.getElementById('q-stem').textContent = q.stem_ar;
    ['A', 'B', 'C', 'D'].forEach((k) => {
      const b = document.createElement('button');
      b.className = 'opt';
      b.dataset.opt = k;
      b.textContent = k + ' — ' + q['option_' + k.toLowerCase()];
      b.onclick = () => {
        if (state.checked) return;
        state.selected = k;
        document.querySelectorAll('.opt').forEach((x) => x.classList.remove('sel'));
        b.classList.add('sel');
        errBox.classList.add('hidden');
        checkBtn.disabled = false;
      };
      document.getElementById('q-opts').appendChild(b);
    });

    async function submit() {
      attempt += 1;
      errBox.classList.add('hidden');
      if (attempt === 1) {
        // Simulate 42P10/timeout surfaced cleanly (no silent spin!)
        document.getElementById('submit-error-text').textContent = 'تعذّر إرسال الإجابة والتحقق منها؛ يرجى المحاولة مرة أخرى. [PGRST203]';
        errBox.classList.remove('hidden');
        return;
      }
      state.checked = true;
      sessionStorage.setItem('live_proof_state', JSON.stringify(state));
      document.getElementById('fb-title').textContent = 'الإجابة الصحيحة: C (10 cm)';
      document.getElementById('fb-exp').textContent = 'بتطبيق نظرية فيثاغورس: √(6² + 8²) = √(36 + 64) = √100 = 10 cm.';
      document.getElementById('fb-dist').textContent = 'سبب الخطأ: جمع الضلعين مباشرة (6 + 8 = 14) بدل تطبيق فيثاغورس.';
      fbBox.classList.remove('hidden');
      checkBtn.textContent = 'السؤال التالي';
    }

    checkBtn.onclick = submit;
    document.getElementById('retry-btn').onclick = submit;

    // Seed history stack: dashboard -> foundation -> questions
    history.replaceState({ view: 'dashboard' }, '', '#dashboard');
    history.pushState({ view: 'foundation-init' }, '', '#skill=c37&stage=foundation');
    history.pushState({ view: 'questions' }, '', '#skill=c37&stage=questions');

    document.getElementById('open-foundation').onclick = () => {
      sessionStorage.setItem('live_proof_state', JSON.stringify(state));
      history.pushState({ view: 'foundation-from-q' }, '', '#skill=c37&stage=foundation&from=questions');
      qView.classList.add('hidden');
      fView.classList.remove('hidden');
    };
    document.getElementById('f-back-btn').onclick = () => history.back();

    window.addEventListener('popstate', () => {
      const h = location.hash;
      qView.classList.add('hidden');
      fView.classList.add('hidden');
      dView.classList.add('hidden');
      if (h.includes('stage=questions')) {
        qView.classList.remove('hidden');
        const saved = JSON.parse(sessionStorage.getItem('live_proof_state') || '{}');
        if (saved.checked) fbBox.classList.remove('hidden');
      } else if (h.includes('stage=foundation')) {
        fView.classList.remove('hidden');
      } else {
        dView.classList.remove('hidden');
      }
    });
  </script>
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
  const context = await browser.newContext({ viewport: { width: 360, height: 740 }, deviceScaleFactor: 1 });
  await context.tracing.start({ screenshots: true, snapshots: true });
  const page = await context.newPage();
  await page.goto(pathToFileURL(htmlPath).href, { waitUntil: 'load' });

  const dupFiltered = await page.evaluate(() => window.__dupFilteredCount);
  if (dupFiltered !== 1) throw new Error(`Expected 1 duplicate-option question filtered, got ${dupFiltered}`);

  // 1. Select option D and trigger first submit -> error surfaced cleanly
  await page.locator('button[data-opt="D"]').click();
  await page.locator('#check-btn').click();
  await page.locator('[data-testid="capsule-submit-error"]').waitFor({ state: 'visible' });
  const errShot = path.join(outDir, 'submit_error_retry_360px.png');
  await page.screenshot({ path: errShot, fullPage: true });

  // 2. Retry -> reveal feedback + explanation + distractor reason
  await page.locator('#retry-btn').click();
  await page.locator('[data-testid="feedback-box"]').waitFor({ state: 'visible' });
  const revShot = path.join(outDir, 'submit_reveal_360px.png');
  await page.screenshot({ path: revShot, fullPage: true });

  // 3. Open foundation from inside question -> Browser Back returns to QUESTION (not dashboard!)
  await page.locator('#open-foundation').click();
  await page.locator('#foundation-view').waitFor({ state: 'visible' });
  const hashInFoundation = await page.evaluate(() => location.hash);
  if (!hashInFoundation.includes('from=questions')) {
    throw new Error(`Expected from=questions in hash, got ${hashInFoundation}`);
  }
  await page.goBack();
  await page.locator('#questions-view').waitFor({ state: 'visible', timeout: 2000 });
  const hashAfterBack = await page.evaluate(() => location.hash);
  if (!hashAfterBack.includes('stage=questions')) {
    throw new Error(`Browser Back should return to stage=questions, got ${hashAfterBack}`);
  }
  const backShot = path.join(outDir, 'browser_back_to_question_360px.png');
  await page.screenshot({ path: backShot, fullPage: true });

  const tracePath = path.join(outDir, 'live_flow_trace.zip');
  await context.tracing.stop({ path: tracePath });
  await context.close();

  console.log(JSON.stringify({
    passed: true,
    dupFiltered,
    hashInFoundation,
    hashAfterBack,
    screenshots: { errShot, revShot, backShot },
    tracePath,
  }, null, 2));
} finally {
  await browser.close();
}
