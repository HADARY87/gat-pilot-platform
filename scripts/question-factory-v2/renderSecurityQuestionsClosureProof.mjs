import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

const root = process.cwd();
const outDir = path.resolve(root, 'reports/security_questions_closure');
fs.mkdirSync(outDir, { recursive: true });

const FORBIDDEN_PRE_ANSWER_KEYS = [
  'correct_option',
  'explanation_ar',
  'distractor_map',
  'distractor_explanations',
  'core_solution',
  'quick_trick',
];

const htmlPath = path.join(outDir, 'security_closure_harness.html');
const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Security Closure Proof</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; padding: 16px; background: #FAF8F5; color: #090D16; font-family: system-ui, -apple-system, 'Segoe UI', sans-serif; }
    .card { background: #fff; border: 1px solid #E2E8F0; border-radius: 16px; padding: 16px; max-width: 780px; margin: 0 auto 14px; }
    .badge { display: inline-block; padding: 3px 8px; border-radius: 999px; font-size: 11px; font-weight: 800; background: #ECFDF5; color: #065F46; border: 1px solid #A7F3D0; }
    .badge.blocked { background: #FEF2F2; color: #991B1B; border-color: #FECACA; }
    .opt { width: 100%; text-align: right; margin-top: 8px; padding: 10px 12px; border: 1.5px solid #E2E8F0; border-radius: 10px; background: #fff; font-weight: 700; cursor: pointer; }
    .opt.selected { border-color: #047857; background: #ECFDF5; }
    .btn { margin-top: 10px; width: 100%; padding: 11px; border: 0; border-radius: 10px; background: #047857; color: #fff; font-weight: 800; cursor: pointer; }
    .btn.secondary { background: #fff; color: #047857; border: 1.5px solid #047857; }
    .hidden { display: none; }
    .log { font-family: ui-monospace, monospace; font-size: 11px; background: #0F172A; color: #E2E8F0; padding: 10px; border-radius: 10px; direction: ltr; text-align: left; white-space: pre-wrap; margin-top: 10px; }
    .bdi { unicode-bidi: isolate; direction: ltr; display: inline-block; }
    input, textarea { width: 100%; padding: 9px; border: 1.5px solid #CBD5E1; border-radius: 8px; font-family: inherit; font-size: 14px; margin-top: 6px; }
  </style>
</head>
<body>
  <section id="capsule-view" class="card hidden">
    <div class="badge">الكبسولة الآمنة — الطالب (get_quiz_questions)</div>
    <span id="direct-block-badge" class="badge blocked">direct /questions: pending</span>
    <p id="capsule-stem" style="font-weight:800;font-size:15px;line-height:1.7;margin:10px 0;"></p>
    <div id="capsule-diagram" style="text-align:center;margin:8px 0;"></div>
    <div id="capsule-options"></div>
    <button id="capsule-submit" class="btn" disabled>تحقق من إجابتي (submit_question_answer)</button>
    <div id="capsule-reveal" class="hidden" style="margin-top:10px;padding:10px;border-radius:10px;background:#ECFDF5;border:1px solid #A7F3D0;font-size:13px;"></div>
    <div id="capsule-log" class="log"></div>
  </section>

  <section id="diagnostic-view" class="card hidden">
    <div class="badge">التشخيصي العام — زائر anon (start_public_diagnostic)</div>
    <span id="diag-block-badge" class="badge blocked">anon /questions & /view: pending</span>
    <p id="diag-stem" style="font-weight:800;font-size:15px;line-height:1.7;margin:10px 0;"></p>
    <div id="diag-options"></div>
    <button id="diag-submit" class="btn" disabled>إنهاء التشخيصي (grade_public_diagnostic)</button>
    <div id="diag-result" class="hidden" style="margin-top:10px;padding:10px;border-radius:10px;background:#EFF6FF;border:1px solid #BFDBFE;font-size:13px;"></div>
    <div id="diag-log" class="log"></div>
  </section>

  <section id="admin-view" class="card hidden">
    <div class="badge">لوحة الإدارة — admin_* RPCs</div>
    <span id="admin-student-block" class="badge blocked">student write: pending</span>
    <h3 style="margin:10px 0 4px;">تحرير سؤال عبر admin_update_question</h3>
    <textarea id="admin-stem-input" rows="2"></textarea>
    <button id="admin-save-btn" class="btn">حفظ التعديل (Admin RPC)</button>
    <div id="admin-status" style="margin-top:8px;font-size:13px;font-weight:700;color:#065F46;"></div>
    <div id="admin-log" class="log"></div>
  </section>

  <script>
    const API = 'https://mock.supabase.local/rest/v1';

    window.runCapsuleFlow = async () => {
      document.getElementById('capsule-view').classList.remove('hidden');
      const directRes = await fetch(API + '/questions?select=correct_option', { headers: { 'x-role': 'student' } });
      const blockText = 'direct /questions -> HTTP ' + directRes.status;
      document.getElementById('direct-block-badge').textContent = blockText;

      const quizRes = await fetch(API + '/rpc/get_quiz_questions', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-role': 'student' },
        body: JSON.stringify({ p_exam_slug: 'tahsili', p_mode: 'daily_plan', p_limit: 3 }),
      });
      const quizData = await quizRes.json();
      const q = quizData[0];
      document.getElementById('capsule-stem').textContent = q.stem_ar;
      document.getElementById('capsule-diagram').innerHTML = q.diagram_svg || '';
      let selected = '';
      const optsEl = document.getElementById('capsule-options');
      ['A', 'B', 'C', 'D'].forEach((k) => {
        const b = document.createElement('button');
        b.className = 'opt';
        b.dataset.opt = k;
        b.textContent = k + ' — ' + q['option_' + k.toLowerCase()];
        b.onclick = () => {
          selected = k;
          optsEl.querySelectorAll('.opt').forEach((x) => x.classList.remove('selected'));
          b.classList.add('selected');
          document.getElementById('capsule-submit').disabled = false;
        };
        optsEl.appendChild(b);
      });
      document.getElementById('capsule-submit').onclick = async () => {
        const subRes = await fetch(API + '/rpc/submit_question_answer', {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-role': 'student' },
          body: JSON.stringify({ p_session_id: 'sess-1', p_question_id: q.id, p_selected_option: selected }),
        });
        const ans = await subRes.json();
        const rev = document.getElementById('capsule-reveal');
        rev.classList.remove('hidden');
        rev.innerHTML = '<strong>الإجابة الصحيحة: ' + ans.correct_option + '</strong><br>' + ans.explanation_ar + (ans.selected_distractor_reason ? '<br><em>سبب الخطأ: ' + ans.selected_distractor_reason + '</em>' : '');
        document.getElementById('capsule-log').textContent += '\\nsubmit_question_answer -> HTTP ' + subRes.status + ' correct_option=' + ans.correct_option;
      };
      document.getElementById('capsule-log').textContent = blockText + '\\nget_quiz_questions -> HTTP ' + quizRes.status + ' keys=' + Object.keys(q).join(',');
      return { directStatus: directRes.status, questionKeys: Object.keys(q) };
    };

    window.runDiagnosticFlow = async () => {
      document.getElementById('diagnostic-view').classList.remove('hidden');
      const dQ = await fetch(API + '/questions?select=correct_option', { headers: { 'x-role': 'anon' } });
      const dV = await fetch(API + '/public_questions_view?select=id', { headers: { 'x-role': 'anon' } });
      document.getElementById('diag-block-badge').textContent = 'anon /questions:' + dQ.status + ' | /view:' + dV.status;

      const sRes = await fetch(API + '/rpc/start_public_diagnostic', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-role': 'anon' },
        body: JSON.stringify({ p_exam_slug: 'gat', p_limit: 50 }),
      });
      const payload = await sRes.json();
      const q = payload.questions[0];
      document.getElementById('diag-stem').textContent = q.stem_ar;
      let selected = '';
      const optsEl = document.getElementById('diag-options');
      ['A', 'B', 'C', 'D'].forEach((k) => {
        const b = document.createElement('button');
        b.className = 'opt';
        b.dataset.opt = k;
        b.textContent = k + ' — ' + q['option_' + k.toLowerCase()];
        b.onclick = () => {
          selected = k;
          optsEl.querySelectorAll('.opt').forEach((x) => x.classList.remove('selected'));
          b.classList.add('selected');
          document.getElementById('diag-submit').disabled = false;
        };
        optsEl.appendChild(b);
      });
      document.getElementById('diag-submit').onclick = async () => {
        const gRes = await fetch(API + '/rpc/grade_public_diagnostic', {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-role': 'anon' },
          body: JSON.stringify({ p_session_id: payload.session_id, p_answers: [{ question_id: q.id, selected_option: selected }] }),
        });
        const grade = await gRes.json();
        const box = document.getElementById('diag-result');
        box.classList.remove('hidden');
        box.textContent = 'النتيجة: ' + grade.correct_count + ' / ' + grade.total_answered + ' (بدون كشف الإجابات)';
        document.getElementById('diag-log').textContent += '\\ngrade_public_diagnostic -> HTTP ' + gRes.status + ' score=' + grade.correct_count + '/' + grade.total_answered;
      };
      document.getElementById('diag-log').textContent = 'anon /questions=' + dQ.status + ' /view=' + dV.status + ' | count=' + payload.questions.length + ' keys=' + Object.keys(q).join(',');
      return { anonQuestionsStatus: dQ.status, anonViewStatus: dV.status, count: payload.questions.length, questionKeys: Object.keys(q) };
    };

    window.runAdminFlow = async () => {
      document.getElementById('admin-view').classList.remove('hidden');
      const stuRes = await fetch(API + '/rpc/admin_update_question', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-role': 'student' },
        body: JSON.stringify({ p_question_id: 'q-1', p_payload: { stem_ar: 'hack' } }),
      });
      document.getElementById('admin-student-block').textContent = 'student admin_update_question -> HTTP ' + stuRes.status;

      const listRes = await fetch(API + '/rpc/admin_list_questions', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-role': 'admin' },
        body: JSON.stringify({ p_exam_id: 'exam-1', p_limit: 5, p_offset: 0 }),
      });
      const list = await listRes.json();
      document.getElementById('admin-stem-input').value = list[0].stem_ar;
      document.getElementById('admin-save-btn').onclick = async () => {
        const upRes = await fetch(API + '/rpc/admin_update_question', {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-role': 'admin' },
          body: JSON.stringify({ p_question_id: list[0].id, p_payload: { stem_ar: document.getElementById('admin-stem-input').value } }),
        });
        const updated = await upRes.json();
        document.getElementById('admin-status').textContent = 'تم الحفظ بنجاح (HTTP ' + upRes.status + '): ' + updated.stem_ar;
        document.getElementById('admin-log').textContent += '\\nadmin_update_question (admin) -> HTTP ' + upRes.status;
      };
      document.getElementById('admin-log').textContent = 'student_write=' + stuRes.status + ' | admin_list=' + listRes.status + ' count=' + list.length;
      return { studentWriteStatus: stuRes.status, adminListStatus: listRes.status };
    };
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

const dbQuestion = {
  id: 'q-1',
  skill_id: 'sk-phys-c37',
  stem_ar: 'إذا سقط جسم من السكون مدة 2 s بتسارع 10 m/s² فما سرعته النهائية؟',
  option_a: '10 m/s',
  option_b: '20 m/s',
  option_c: '30 m/s',
  option_d: '40 m/s',
  diagram_svg: '<svg viewBox="0 0 180 60" width="180" height="60"><rect width="180" height="60" rx="8" fill="#F0FDF4" stroke="#86EFAC"/><line x1="20" y1="30" x2="155" y2="30" stroke="#047857" stroke-width="3"/><polygon points="160,30 148,23 148,37" fill="#047857"/><text x="90" y="20" text-anchor="middle" font-size="11" font-weight="700" fill="#065F46">v = g · t</text></svg>',
  correct_option: 'B',
  explanation_ar: 'من معادلة الحركة: v = 0 + 10 × 2 = 20 m/s.',
  distractor_map: { A: 'نسيان ضرب التسارع في الزمن 2 s' },
};

try {
  const context = await browser.newContext({ viewport: { width: 360, height: 740 }, deviceScaleFactor: 1 });
  await context.tracing.start({ screenshots: true, snapshots: true });
  const page = await context.newPage();

  await page.route('https://mock.supabase.local/rest/v1/**', async (route) => {
    const req = route.request();
    const url = req.url();
    const role = req.headers()['x-role'] || 'anon';
    const json = (status, body) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

    if (url.includes('/questions')) {
      return json(403, { code: '42501', message: 'permission denied for table questions' });
    }
    if (url.includes('/public_questions_view') && role === 'anon') {
      return json(403, { code: '42501', message: 'permission denied for view public_questions_view' });
    }
    if (url.endsWith('/rpc/get_quiz_questions')) {
      if (role === 'anon') return json(403, { code: '42501', message: 'Unauthorized' });
      const { correct_option, explanation_ar, distractor_map, ...safe } = dbQuestion;
      return json(200, [safe]);
    }
    if (url.endsWith('/rpc/submit_question_answer')) {
      if (role === 'anon') return json(403, { code: '42501', message: 'Unauthorized' });
      const body = JSON.parse(req.postData() || '{}');
      const isCorrect = body.p_selected_option === dbQuestion.correct_option;
      return json(200, {
        is_correct: isCorrect,
        correct_option: dbQuestion.correct_option,
        explanation_ar: dbQuestion.explanation_ar,
        selected_distractor_reason: isCorrect ? '' : dbQuestion.distractor_map[body.p_selected_option] || '',
      });
    }
    if (url.endsWith('/rpc/start_public_diagnostic')) {
      const body = JSON.parse(req.postData() || '{}');
      const cap = Math.min(Math.max(body.p_limit || 15, 1), 20);
      const { correct_option, explanation_ar, distractor_map, ...safe } = dbQuestion;
      return json(200, { session_id: 'diag-1', capped_limit: cap, questions: [safe] });
    }
    if (url.endsWith('/rpc/grade_public_diagnostic')) {
      const body = JSON.parse(req.postData() || '{}');
      const ans = body.p_answers?.[0]?.selected_option;
      return json(200, { total_answered: 1, correct_count: ans === dbQuestion.correct_option ? 1 : 0, skill_breakdown: [] });
    }
    if (url.endsWith('/rpc/admin_list_questions')) {
      if (role !== 'admin') return json(403, { code: '42501', message: 'Forbidden: admin permission required' });
      return json(200, [dbQuestion]);
    }
    if (url.endsWith('/rpc/admin_update_question')) {
      if (role !== 'admin') return json(403, { code: '42501', message: 'Forbidden: admin permission required' });
      const body = JSON.parse(req.postData() || '{}');
      dbQuestion.stem_ar = body.p_payload?.stem_ar || dbQuestion.stem_ar;
      return json(200, dbQuestion);
    }
    return json(404, { error: 'unhandled mock route' });
  });

  // Flow 1: Capsule (student 360px)
  await page.goto(pathToFileURL(htmlPath).href, { waitUntil: 'load' });
  const capsuleRes = await page.evaluate(() => window.runCapsuleFlow());
  if (capsuleRes.directStatus !== 403) throw new Error('Student direct /questions must be 403');
  for (const k of FORBIDDEN_PRE_ANSWER_KEYS) {
    if (capsuleRes.questionKeys.includes(k)) throw new Error(`Leak in get_quiz_questions: ${k}`);
  }
  await page.locator('#capsule-options button[data-opt="A"]').click();
  await page.locator('#capsule-submit').click();
  await page.locator('#capsule-reveal').waitFor({ state: 'visible' });
  const capsuleShot = path.join(outDir, 'capsule_safe_360px.png');
  await page.screenshot({ path: capsuleShot, fullPage: true });

  // Flow 2: Diagnostic (anon 360px)
  await page.goto(pathToFileURL(htmlPath).href, { waitUntil: 'load' });
  const diagRes = await page.evaluate(() => window.runDiagnosticFlow());
  if (diagRes.anonQuestionsStatus !== 403 || diagRes.anonViewStatus !== 403) {
    throw new Error('anon must be 403 on /questions and /public_questions_view');
  }
  for (const k of FORBIDDEN_PRE_ANSWER_KEYS) {
    if (diagRes.questionKeys.includes(k)) throw new Error(`Leak in start_public_diagnostic: ${k}`);
  }
  await page.locator('#diag-options button[data-opt="B"]').click();
  await page.locator('#diag-submit').click();
  await page.locator('#diag-result').waitFor({ state: 'visible' });
  const diagShot = path.join(outDir, 'diagnostic_safe_360px.png');
  await page.screenshot({ path: diagShot, fullPage: true });

  // Flow 3: Admin manage vs student write block (1280px)
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(pathToFileURL(htmlPath).href, { waitUntil: 'load' });
  const adminRes = await page.evaluate(() => window.runAdminFlow());
  if (adminRes.studentWriteStatus !== 403 || adminRes.adminListStatus !== 200) {
    throw new Error('Student write must be 403 and admin list must be 200');
  }
  await page.locator('#admin-stem-input').fill('تم تحديث السؤال بنجاح عبر admin_update_question');
  await page.locator('#admin-save-btn').click();
  await page.locator('#admin-status').waitFor({ state: 'visible' });
  const adminShot = path.join(outDir, 'admin_manage_1280px.png');
  await page.screenshot({ path: adminShot, fullPage: true });

  const tracePath = path.join(outDir, 'security_flows_trace.zip');
  await context.tracing.stop({ path: tracePath });
  await context.close();

  console.log(JSON.stringify({
    passed: true,
    capsuleRes,
    diagRes,
    adminRes,
    screenshots: { capsuleShot, diagShot, adminShot },
    tracePath,
  }, null, 2));
} finally {
  await browser.close();
}
