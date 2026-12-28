import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { TAHSILI_PHYSICS_LABS } from '../../src/features/quiz-engine/labs/tahsiliPhysicsLabs';
import { getInitialLabValues } from '../../src/features/quiz-engine/labs/types';

const outDir = path.resolve(process.cwd(), 'reports/lab_shuffle_proof');
fs.mkdirSync(outDir, { recursive: true });

// Pick 5 labs covering ALL 4 distinct correctIndex positions (0, 1, 2, 3)
const picked = [];
const wantedPositions = [0, 1, 2, 3, 1];
const used = new Set();
for (const pos of wantedPositions) {
  const found = TAHSILI_PHYSICS_LABS.find((l) => {
    if (used.has(l.id)) return false;
    const o = l.compute(getInitialLabValues(l));
    return o.checkQuestion && o.checkQuestion.correctIndex === pos;
  });
  if (found) {
    used.add(found.id);
    picked.push(found);
  }
}

const chromeCandidates = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
];
const executablePath = chromeCandidates.find((p) => fs.existsSync(p));
const browser = await chromium.launch({ headless: true, ...(executablePath ? { executablePath } : {}) });

const rendered = [];
try {
  const page = await browser.newPage({ viewport: { width: 420, height: 640 }, deviceScaleFactor: 1 });
  for (let i = 0; i < picked.length; i += 1) {
    const lab = picked[i];
    const out = lab.compute(getInitialLabValues(lab));
    const q = out.checkQuestion;
    const pred = lab.prediction;

    const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:16px;background:#f1f5f9;font-family:system-ui,-apple-system,sans-serif;color:#0f172a">
  <div style="width:360px;background:#fff;border:1px solid #cbd5e1;border-radius:16px;padding:16px;box-sizing:border-box;display:flex;flex-direction:column;gap:12px">
    <div style="display:flex;justify-content:space-between;align-items:center">
      <strong style="font-size:14px">${lab.titleAr}</strong>
      <code style="background:#ecfdf5;color:#065f46;padding:3px 8px;border-radius:999px;font-size:11px;font-weight:700">الإجابة الصحيحة: موقع #${q.correctIndex + 1}</code>
    </div>
    <div style="border:1px solid #fcd34d;background:#fffbeb;border-radius:12px;padding:10px">
      <div style="font-size:11px;font-weight:800;color:#92400e;margin-bottom:6px">التوقّع (الإجابة الصحيحة: #${pred.correctIndex + 1})</div>
      <div style="display:flex;flex-direction:column;gap:5px">
        ${pred.choices.map((c, idx) => `<div style="padding:6px 8px;border-radius:8px;font-size:11.5px;border:1px solid ${idx === pred.correctIndex ? '#059669' : '#e2e8f0'};background:${idx === pred.correctIndex ? '#ecfdf5' : '#fff'};font-weight:${idx === pred.correctIndex ? '700' : '400'}">${idx + 1}. ${c} ${idx === pred.correctIndex ? '✓' : ''}</div>`).join('')}
      </div>
    </div>
    <div style="border:1px solid #a7f3d0;background:#ecfdf5;border-radius:12px;padding:12px">
      <div style="font-size:11px;font-weight:800;color:#065f46;margin-bottom:6px">تحقّق من فهمك (من قيمك الحالية)</div>
      <p style="margin:0 0 8px;font-size:12.5px;font-weight:700;line-height:1.5">${q.promptAr}</p>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">
        ${q.options.map((opt, idx) => `<div dir="ltr" style="text-align:center;padding:8px;border-radius:8px;font-size:12px;font-weight:${idx === q.correctIndex ? '800' : '500'};border:2px solid ${idx === q.correctIndex ? '#059669' : '#e2e8f0'};background:${idx === q.correctIndex ? '#d1fae5' : '#fff'};color:${idx === q.correctIndex ? '#065f46' : '#334155'}">${opt} ${idx === q.correctIndex ? '✓' : ''}</div>`).join('')}
      </div>
    </div>
    <div style="font-size:10.5px;color:#475569;text-align:center"><code>${lab.id}</code> • correctIndex = <strong>${q.correctIndex}</strong> • predCorrectIndex = <strong>${pred.correctIndex}</strong></div>
  </div>
</body></html>`;

    const htmlPath = path.join(outDir, `lab_${i + 1}_${lab.id}_pos${q.correctIndex}.html`);
    const pngPath = htmlPath.replace(/\.html$/i, '.png');
    fs.writeFileSync(htmlPath, html, 'utf8');
    await page.goto(pathToFileURL(htmlPath).href, { waitUntil: 'networkidle' });
    await page.screenshot({ path: pngPath, fullPage: true });
    rendered.push({ labId: lab.id, checkPos: q.correctIndex, predPos: pred.correctIndex, pngPath });
  }
  console.log(JSON.stringify({ rendered }, null, 2));
} finally {
  await browser.close();
}
