import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { shuffleOptionsDeterministic, TAHSILI_PHYSICS_LABS } from '../../src/features/quiz-engine/labs/tahsiliPhysicsLabs';
import { getInitialLabValues } from '../../src/features/quiz-engine/labs/types';

const outDir = path.resolve(process.cwd(), 'reports/projectile_3_attempts');
fs.mkdirSync(outDir, { recursive: true });

const projLab = TAHSILI_PHYSICS_LABS.find((l) => l.id === 'phys_10_06');
if (!projLab || !projLab.prediction) throw new Error('phys_10_06 not found');
const rawOut = projLab.compute(getInitialLabValues(projLab));
if (!rawOut.checkQuestion) throw new Error('phys_10_06 missing checkQuestion');

// Find 3 distinct attempt seeds giving distinct prediction positions 0, 1, 2
const chosen = [];
for (const targetPredPos of [0, 1, 2]) {
  for (let seed = 1; seed <= 50; seed += 1) {
    const pShuf = shuffleOptionsDeterministic(
      projLab.prediction.choices,
      projLab.prediction.correctIndex,
      `${projLab.id}|pred-attempt:${seed}`
    );
    if (pShuf.correctIndex === targetPredPos) {
      const cShuf = shuffleOptionsDeterministic(
        rawOut.checkQuestion.options,
        rawOut.checkQuestion.correctIndex,
        `${projLab.id}|attempt:${seed}|${rawOut.checkQuestion.promptAr}`
      );
      chosen.push({ seed, pShuf, cShuf });
      break;
    }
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
  for (let i = 0; i < chosen.length; i += 1) {
    const { seed, pShuf, cShuf } = chosen[i];
    const html = `<!doctype html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:16px;background:#f1f5f9;font-family:system-ui,-apple-system,sans-serif;color:#0f172a">
  <div style="width:360px;background:#fff;border:1px solid #cbd5e1;border-radius:16px;padding:16px;box-sizing:border-box;display:flex;flex-direction:column;gap:12px">
    <div style="display:flex;justify-content:space-between;align-items:center">
      <strong style="font-size:14px">${projLab.titleAr} — محاولة ${i + 1}</strong>
      <code style="background:#f1f5f9;color:#334155;padding:3px 8px;border-radius:999px;font-size:10.5px">seed=${seed}</code>
    </div>
    <div style="border:2px solid #f59e0b;background:#fffbeb;border-radius:12px;padding:10px">
      <div style="font-size:11.5px;font-weight:800;color:#92400e;margin-bottom:6px">التوقّع (الإجابة الصحيحة: موقع #${pShuf.correctIndex + 1})</div>
      <div style="display:flex;flex-direction:column;gap:5px">
        ${pShuf.options.map((c, idx) => `<div style="padding:7px 9px;border-radius:8px;font-size:11.5px;border:${idx === pShuf.correctIndex ? '2px solid #059669' : '1px solid #e2e8f0'};background:${idx === pShuf.correctIndex ? '#d1fae5' : '#fff'};font-weight:${idx === pShuf.correctIndex ? '800' : '500'}">${idx + 1}. ${c} ${idx === pShuf.correctIndex ? '✓' : ''}</div>`).join('')}
      </div>
    </div>
    <div style="border:1px solid #a7f3d0;background:#ecfdf5;border-radius:12px;padding:12px">
      <div style="font-size:11px;font-weight:800;color:#065f46;margin-bottom:6px">تحقّق من فهمك (الإجابة الصحيحة: موقع #${cShuf.correctIndex + 1})</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">
        ${cShuf.options.map((opt, idx) => `<div dir="ltr" style="text-align:center;padding:8px;border-radius:8px;font-size:12px;font-weight:${idx === cShuf.correctIndex ? '800' : '500'};border:${idx === cShuf.correctIndex ? '2px solid #059669' : '1px solid #e2e8f0'};background:${idx === cShuf.correctIndex ? '#d1fae5' : '#fff'}">${opt} ${idx === cShuf.correctIndex ? '✓' : ''}</div>`).join('')}
      </div>
    </div>
  </div>
</body></html>`;
    const htmlPath = path.join(outDir, `projectile_attempt_${i + 1}_predPos${pShuf.correctIndex}.html`);
    const pngPath = htmlPath.replace(/\.html$/i, '.png');
    fs.writeFileSync(htmlPath, html, 'utf8');
    await page.goto(pathToFileURL(htmlPath).href, { waitUntil: 'networkidle' });
    await page.screenshot({ path: pngPath, fullPage: true });
    rendered.push({ attempt: i + 1, seed, predPos: pShuf.correctIndex, checkPos: cShuf.correctIndex, pngPath });
  }
  console.log(JSON.stringify({ rendered }, null, 2));
} finally {
  await browser.close();
}
