import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { TAHSILI_PHYSICS_LABS } from '../../src/features/quiz-engine/labs/tahsiliPhysicsLabs';
import { getInitialLabValues } from '../../src/features/quiz-engine/labs/types';

const outDir = path.resolve(process.cwd(), 'reports/labs_philosophy_proof');
fs.mkdirSync(outDir, { recursive: true });
const htmlPath = path.join(outDir, 'heat_and_5_labs_360px.html');
const pngPath = path.join(outDir, 'heat_and_5_labs_360px.png');

const targetIds = ['phys_11_06', 'phys_10_06', 'phys_10_02', 'phys_11_09', 'phys_12_04', 'phys_12_13'];
const labs = targetIds.map((id) => TAHSILI_PHYSICS_LABS.find((l) => l.id === id)).filter(Boolean);

const heatSvg = `<svg viewBox="0 0 220 150" width="100%" style="max-width:260px;background:#f0fdf4;border:1px solid #a7f3d0;border-radius:10px" role="img">
  <rect x="14" y="22" width="76" height="72" rx="8" fill="#fef2f2" stroke="#e11d48" stroke-width="2"/>
  <text x="52" y="16" text-anchor="middle" font-size="10" font-weight="800" fill="#be123c">80 °C</text>
  <circle cx="34" cy="44" r="4" fill="#e11d48"/><circle cx="56" cy="38" r="4" fill="#e11d48"/><circle cx="72" cy="64" r="4" fill="#e11d48"/><circle cx="42" cy="74" r="4" fill="#e11d48"/><circle cx="62" cy="80" r="4" fill="#e11d48"/>
  <rect x="90" y="50" width="40" height="14" fill="#cbd5e1" stroke="#64748b"/>
  <line x1="94" y1="57" x2="124" y2="57" stroke="#d97706" stroke-width="3"/>
  <polygon points="128,57 120,52 120,62" fill="#d97706"/>
  <text x="110" y="42" text-anchor="middle" font-size="8.5" font-weight="800" fill="#b45309">Heat →</text>
  <rect x="130" y="22" width="76" height="72" rx="8" fill="#eff6ff" stroke="#0284c7" stroke-width="2"/>
  <text x="168" y="16" text-anchor="middle" font-size="10" font-weight="800" fill="#0369a1">20 °C</text>
  <circle cx="148" cy="48" r="4" fill="#0284c7"/><circle cx="168" cy="42" r="4" fill="#0284c7"/><circle cx="186" cy="58" r="4" fill="#0284c7"/><circle cx="158" cy="72" r="4" fill="#0284c7"/><circle cx="178" cy="76" r="4" fill="#0284c7"/>
  <text x="110" y="112" text-anchor="middle" font-size="9.5" font-weight="700" fill="#334155">Thermal Expansion (+6.8%)</text>
  <rect x="20" y="120" width="180" height="14" rx="4" fill="#f1f5f9" stroke="#cbd5e1"/>
  <rect x="20" y="120" width="158" height="14" rx="4" fill="#f59e0b" stroke="#b45309"/>
  <text x="110" y="146" text-anchor="middle" font-size="9.5" font-weight="800" fill="#065f46">Teq = 50 °C</text>
</svg>`;

const cards = labs.map((lab) => {
  const out = lab.compute(getInitialLabValues(lab));
  const pred = lab.prediction;
  const q = out.checkQuestion;
  return `<article style="width:360px;background:#fff;border:1px solid #cbd5e1;border-radius:16px;padding:14px;box-sizing:border-box;display:flex;flex-direction:column;gap:10px">
    <div style="display:flex;justify-content:space-between;align-items:center">
      <strong style="font-size:13.5px;color:#0f172a">${lab.titleAr}</strong>
      <code style="background:#dcfce7;color:#166534;padding:2px 7px;border-radius:999px;font-size:10px;font-weight:700">${lab.id}</code>
    </div>
    <div style="border:1.5px solid #f59e0b;background:#fffbeb;border-radius:10px;padding:9px">
      <div style="font-size:10.5px;font-weight:800;color:#92400e;margin-bottom:4px">١. توقّع يستهدف فخاً مفاهيمياً حقيقياً (مخلوط)</div>
      <p style="margin:0 0 6px;font-size:11.5px;font-weight:700;line-height:1.5">${pred.promptAr}</p>
      <div style="display:flex;flex-direction:column;gap:4px">
        ${pred.choices.map((c, idx) => `<div style="padding:5px 7px;border-radius:7px;font-size:11px;border:1px solid ${idx === pred.correctIndex ? '#059669' : '#e2e8f0'};background:${idx === pred.correctIndex ? '#d1fae5' : '#fff'};font-weight:${idx === pred.correctIndex ? '700' : '400'}">${idx + 1}. ${c} ${idx === pred.correctIndex ? '✓' : ''}</div>`).join('')}
      </div>
    </div>
    ${lab.id === 'phys_11_06' ? `<div style="text-align:center">${heatSvg}</div>` : ''}
    <div style="background:#f8fafc;border:1px dashed #cbd5e1;border-radius:8px;padding:6px 9px;font-size:10.5px;color:#92400e;font-weight:700">القانون مخفي قبل الملاحظة: حرّك المشهد وراقب الظاهرة أولاً</div>
    <div style="border:1px solid #a7f3d0;background:#ecfdf5;border-radius:10px;padding:9px">
      <div style="font-size:10.5px;font-weight:800;color:#065f46;margin-bottom:4px">٢. سؤال انتقال معرفي (مخلوط — موقع #${q.correctIndex + 1})</div>
      <p style="margin:0 0 6px;font-size:11.5px;font-weight:700;line-height:1.45">${q.promptAr}</p>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:5px">
        ${q.options.map((opt, idx) => `<div dir="ltr" style="text-align:center;padding:5px;border-radius:6px;font-size:11px;font-weight:${idx === q.correctIndex ? '800' : '500'};border:1px solid ${idx === q.correctIndex ? '#059669' : '#cbd5e1'};background:${idx === q.correctIndex ? '#d1fae5' : '#fff'}">${opt}</div>`).join('')}
      </div>
    </div>
  </article>`;
}).join('\n');

const html = `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:18px;background:#f1f5f9;font-family:system-ui,-apple-system,sans-serif">
<h1 style="margin:0 0 14px;font-size:18px;color:#0f172a">إعادة تصميم فلسفة المختبرات (41/41 توقّعات خاصة بالمهارة + مختبر حرارة جسيمات حي)</h1>
<section style="display:flex;flex-wrap:wrap;gap:14px;align-items:flex-start">${cards}</section>
</body></html>`;

fs.writeFileSync(htmlPath, html, 'utf8');
const chromeCandidates = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
];
const executablePath = chromeCandidates.find((p) => fs.existsSync(p));
const browser = await chromium.launch({ headless: true, ...(executablePath ? { executablePath } : {}) });
try {
  const page = await browser.newPage({ viewport: { width: 1180, height: 960 }, deviceScaleFactor: 1 });
  await page.goto(pathToFileURL(htmlPath).href, { waitUntil: 'networkidle' });
  await page.screenshot({ path: pngPath, fullPage: true });
  console.log(JSON.stringify({ htmlPath, pngPath }, null, 2));
} finally {
  await browser.close();
}
