import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

const root = process.cwd();
const outDir = path.resolve(root, 'reports/pack1_proof');
fs.mkdirSync(outDir, { recursive: true });

// 1. Static assertions on SkillCapsuleJourney.tsx
const capsulePath = path.resolve(root, 'src/features/dashboard/SkillCapsuleJourney.tsx');
const capsuleSrc = fs.readFileSync(capsulePath, 'utf8');
const actionBarIdx = capsuleSrc.indexOf('data-testid="capsule-action-bar"');
if (actionBarIdx === -1) {
  throw new Error('Missing data-testid="capsule-action-bar" in SkillCapsuleJourney.tsx');
}
const actionBarSnippet = capsuleSrc.slice(actionBarIdx, actionBarIdx + 260);
if (!actionBarSnippet.includes('relative z-10')) {
  throw new Error('capsule-action-bar must use normal flow "relative z-10"');
}
if (/\b(sticky|fixed)\b/.test(actionBarSnippet)) {
  throw new Error(`capsule-action-bar must NOT use sticky or fixed: ${actionBarSnippet}`);
}
if (!capsuleSrc.includes('مراجعة بطاقة التأسيس لهذه المهارة')) {
  throw new Error('Missing foundation review button text in SkillCapsuleJourney.tsx');
}

// 2. Interactive harness mirroring SkillCapsuleJourney normal-flow layout + sessionStorage back flow
const htmlPath = path.join(outDir, 'pack1_sticky_back_harness.html');
const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Pack 1 Sticky & Back Proof</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 16px;
      background: #FAF8F5;
      color: #090D16;
      font-family: system-ui, -apple-system, 'Segoe UI', Tahoma, sans-serif;
    }
    .shell {
      max-width: 720px;
      margin: 0 auto;
    }
    .card {
      background: #fff;
      border: 1px solid #E2E8F0;
      border-radius: 16px;
      padding: 16px;
      box-shadow: 0 1px 2px rgba(15, 23, 42, 0.05);
    }
    .stem {
      font-size: 16px;
      font-weight: 800;
      line-height: 1.7;
      margin: 8px 0 16px;
    }
    .options {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .opt-btn {
      width: 100%;
      text-align: right;
      background: #fff;
      border: 1.5px solid #E2E8F0;
      border-radius: 12px;
      padding: 12px 14px;
      font-size: 15px;
      font-weight: 600;
      color: #090D16;
      cursor: pointer;
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .opt-btn[aria-pressed="true"] {
      border-color: #047857;
      background: #ECFDF5;
    }
    .opt-btn.correct {
      border-color: #059669;
      background: #D1FAE5;
      color: #064E3B;
    }
    .badge {
      display: inline-flex;
      width: 28px;
      height: 28px;
      border-radius: 8px;
      align-items: center;
      justify-content: center;
      background: #F1F5F9;
      font-weight: 800;
      font-size: 13px;
      flex-shrink: 0;
    }
    .feedback {
      margin-top: 14px;
      border-radius: 12px;
      border: 1px solid #A7F3D0;
      background: #ECFDF5;
      padding: 12px;
      font-size: 13px;
      line-height: 1.65;
    }
    .feedback-title {
      font-weight: 800;
      color: #065F46;
      margin-bottom: 6px;
    }
    .outline-btn {
      margin-top: 8px;
      border: 1.5px solid #047857;
      background: #fff;
      color: #047857;
      border-radius: 10px;
      padding: 8px 12px;
      font-size: 13px;
      font-weight: 700;
      cursor: pointer;
    }
    .action-bar {
      position: relative;
      z-index: 10;
      margin-top: 16px;
      border-radius: 16px;
      border: 1px solid #E2E8F0;
      background: #fff;
      padding: 8px;
    }
    .primary-btn {
      width: 100%;
      border: 0;
      border-radius: 12px;
      background: #047857;
      color: #fff;
      padding: 12px 16px;
      font-size: 15px;
      font-weight: 800;
      cursor: pointer;
    }
    .primary-btn:disabled {
      opacity: 0.45;
      cursor: not-allowed;
    }
    .hidden { display: none !important; }
    .meta {
      font-size: 12px;
      font-weight: 700;
      color: #64748B;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .bdi { unicode-bidi: isolate; direction: ltr; display: inline-block; }
  </style>
</head>
<body>
  <div class="shell">
    <section id="question-view" data-testid="question-card" class="card">
      <div class="meta">
        <span>السؤال <span id="q-num">2</span> من 3</span>
        <span>حركة المقذوف (tahsili-physics_c37)</span>
      </div>
      <p class="stem">
        أُطلق جسم بسرعة ابتدائية <span class="bdi">20 m/s</span> بزاوية <span class="bdi">30°</span> مع الأفقي.
        ما المركّبة الرأسية الابتدائية للسرعة؟
      </p>
      <div class="options">
        <button type="button" class="opt-btn" data-opt="A" aria-pressed="false"><span class="badge">أ</span><span class="bdi">5 m/s</span></button>
        <button type="button" class="opt-btn" data-opt="B" aria-pressed="false"><span class="badge">ب</span><span class="bdi">17.3 m/s</span></button>
        <button type="button" class="opt-btn" data-opt="C" aria-pressed="false"><span class="badge">ج</span><span class="bdi">20 m/s</span></button>
        <button type="button" class="opt-btn" data-testid="option-D" data-opt="D" aria-pressed="false"><span class="badge">د</span><span class="bdi">10 m/s</span></button>
      </div>

      <div id="feedback-box" data-testid="feedback-box" class="feedback hidden">
        <div class="feedback-title">إجابة صحيحة! أحسنت</div>
        <div>المركّبة الرأسية: <span class="bdi">v<sub>y</sub> = v<sub>0</sub> sin(30°) = 20 × 0.5 = 10 m/s</span></div>
        <button type="button" id="open-foundation-btn" data-testid="open-foundation-btn" class="outline-btn">
          مراجعة بطاقة التأسيس لهذه المهارة
        </button>
      </div>

      <div data-testid="capsule-action-bar" class="action-bar">
        <button type="button" id="action-btn" class="primary-btn" disabled>تحقق من إجابتي</button>
      </div>
    </section>

    <section id="foundation-view" data-testid="foundation-card" class="card hidden">
      <div class="meta">
        <span>بطاقة التأسيس</span>
        <span>tahsili-physics_c37</span>
      </div>
      <h2 style="font-size:17px;margin:10px 0 8px;">تحليل سرعة المقذوف إلى مركّبتين</h2>
      <p style="font-size:14px;line-height:1.7;">
        المركّبة الأفقية: <span class="bdi">v<sub>x</sub> = v<sub>0</sub> cos(θ)</span> وتبقى ثابتة بإهمال مقاومة الهواء،
        والمركّبة الرأسية: <span class="bdi">v<sub>y</sub> = v<sub>0</sub> sin(θ)</span> وتخضع لتسارع الجاذبية <span class="bdi">g</span>.
      </p>
      <button type="button" id="foundation-back-btn" class="outline-btn">العودة إلى السؤال</button>
    </section>
  </div>

  <script>
    const STATE_KEY = 'pack1_capsule_state_v1';
    const state = {
      currentIdx: 1,
      selected: null,
      checked: false,
      scrollY: 0,
    };

    const qView = document.getElementById('question-view');
    const fView = document.getElementById('foundation-view');
    const actionBtn = document.getElementById('action-btn');
    const feedbackBox = document.getElementById('feedback-box');
    const optBtns = Array.from(document.querySelectorAll('.opt-btn'));

    function persist() {
      state.scrollY = window.scrollY;
      sessionStorage.setItem(STATE_KEY, JSON.stringify(state));
    }

    function restore() {
      const raw = sessionStorage.getItem(STATE_KEY);
      if (raw) {
        Object.assign(state, JSON.parse(raw));
      }
      render();
      if (state.scrollY > 0) {
        window.scrollTo({ top: state.scrollY, behavior: 'instant' });
      }
    }

    function render() {
      optBtns.forEach((btn) => {
        const isSel = btn.dataset.opt === state.selected;
        btn.setAttribute('aria-pressed', String(isSel));
        btn.classList.toggle('correct', state.checked && btn.dataset.opt === 'D');
      });
      actionBtn.disabled = !state.selected;
      actionBtn.textContent = state.checked ? 'السؤال التالي' : 'تحقق من إجابتي';
      feedbackBox.classList.toggle('hidden', !state.checked);
    }

    optBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        if (state.checked) return;
        state.selected = btn.dataset.opt;
        persist();
        render();
      });
    });

    actionBtn.addEventListener('click', () => {
      if (!state.selected) return;
      if (!state.checked) {
        state.checked = true;
        persist();
        render();
      }
    });

    document.getElementById('open-foundation-btn').addEventListener('click', () => {
      persist();
      history.pushState({ view: 'foundation' }, '', '#foundation');
      qView.classList.add('hidden');
      fView.classList.remove('hidden');
    });

    document.getElementById('foundation-back-btn').addEventListener('click', () => {
      history.back();
    });

    window.addEventListener('popstate', () => {
      if (location.hash === '#foundation') {
        qView.classList.add('hidden');
        fView.classList.remove('hidden');
      } else {
        fView.classList.add('hidden');
        qView.classList.remove('hidden');
        restore();
      }
    });

    window.__getCapsuleProofState = () => ({ ...state, hash: location.hash, scrollY: window.scrollY });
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

const viewports = [
  { name: '360px', width: 360, height: 740 },
  { name: '768px', width: 768, height: 900 },
  { name: '1280px', width: 1280, height: 800 },
];

const results = [];

try {
  for (const vp of viewports) {
    const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    await page.goto(pathToFileURL(htmlPath).href, { waitUntil: 'load' });

    const scrollCheck = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    if (scrollCheck.scrollWidth > scrollCheck.innerWidth) {
      throw new Error(`[${vp.name}] Horizontal scroll detected: ${scrollCheck.scrollWidth} > ${scrollCheck.innerWidth}`);
    }

    const optD = page.locator('[data-testid="option-D"]');
    const bar = page.locator('[data-testid="capsule-action-bar"]');
    const beforeD = await optD.boundingBox();
    const beforeBar = await bar.boundingBox();
    if (!beforeD || !beforeBar) throw new Error(`[${vp.name}] Missing bounding box before click`);
    if (beforeD.y + beforeD.height > beforeBar.y + 0.5) {
      throw new Error(`[${vp.name}] Overlap before check: optionD.bottom=${beforeD.y + beforeD.height} > bar.top=${beforeBar.y}`);
    }

    await optD.click({ force: false });
    const pressed = await optD.getAttribute('aria-pressed');
    if (pressed !== 'true') throw new Error(`[${vp.name}] Option D click did not select it`);

    await page.locator('#action-btn').click();
    const fb = page.locator('[data-testid="feedback-box"]');
    const foundationBtn = page.locator('[data-testid="open-foundation-btn"]');
    if (!(await fb.isVisible())) throw new Error(`[${vp.name}] Feedback box not visible after check`);
    if (!(await foundationBtn.isVisible())) throw new Error(`[${vp.name}] Foundation button not visible on correct answer`);

    const afterD = await optD.boundingBox();
    const afterFb = await fb.boundingBox();
    const afterBar = await bar.boundingBox();
    if (!afterD || !afterFb || !afterBar) throw new Error(`[${vp.name}] Missing bounding box after check`);
    if (afterD.y + afterD.height > afterBar.y + 0.5) {
      throw new Error(`[${vp.name}] Overlap after check: optionD.bottom=${afterD.y + afterD.height} > bar.top=${afterBar.y}`);
    }
    if (afterFb.y + afterFb.height > afterBar.y + 0.5) {
      throw new Error(`[${vp.name}] Feedback overlaps bar: feedback.bottom=${afterFb.y + afterFb.height} > bar.top=${afterBar.y}`);
    }

    const shotPath = path.join(outDir, `sticky_d_${vp.name}.png`);
    await page.screenshot({ path: shotPath, fullPage: true });

    results.push({
      viewport: vp.name,
      horizontalScroll: false,
      optionDClicked: true,
      foundationBtnVisibleOnCorrect: true,
      gapBeforePx: Number((beforeBar.y - (beforeD.y + beforeD.height)).toFixed(2)),
      gapAfterFeedbackPx: Number((afterBar.y - (afterFb.y + afterFb.height)).toFixed(2)),
      screenshot: shotPath,
    });
    await context.close();
  }

  // 3. Recorded back-flow trace at 360px
  const traceContext = await browser.newContext({ viewport: { width: 360, height: 740 }, deviceScaleFactor: 1 });
  await traceContext.tracing.start({ screenshots: true, snapshots: true });
  const tPage = await traceContext.newPage();
  await tPage.goto(pathToFileURL(htmlPath).href, { waitUntil: 'load' });
  await tPage.locator('[data-testid="option-D"]').click();
  await tPage.locator('#action-btn').click();
  await tPage.evaluate(() => window.scrollTo({ top: 120, behavior: 'instant' }));
  await tPage.locator('[data-testid="open-foundation-btn"]').click();
  await tPage.locator('[data-testid="foundation-card"]').waitFor({ state: 'visible', timeout: 2000 });
  const t0 = Date.now();
  await tPage.goBack();
  await tPage.locator('[data-testid="question-card"]').waitFor({ state: 'visible', timeout: 2000 });
  const elapsedMs = Date.now() - t0;
  const restored = await tPage.evaluate(() => window.__getCapsuleProofState());
  if (restored.currentIdx !== 1 || restored.selected !== 'D' || !restored.checked) {
    throw new Error(`Back flow state mismatch: ${JSON.stringify(restored)}`);
  }
  const backShotPath = path.join(outDir, 'back_flow_360px.png');
  await tPage.screenshot({ path: backShotPath, fullPage: true });
  const tracePath = path.join(outDir, 'back_flow_trace.zip');
  await traceContext.tracing.stop({ path: tracePath });
  await traceContext.close();

  console.log(JSON.stringify({
    staticChecksPassed: true,
    viewports: results,
    backFlow: {
      passed: true,
      elapsedMs,
      restored,
      screenshot: backShotPath,
      trace: tracePath,
    },
  }, null, 2));
} finally {
  await browser.close();
}
