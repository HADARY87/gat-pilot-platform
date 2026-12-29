import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { tokenizeBidiText } from '../../src/lib/bidiTokenizer';

const outDir = path.resolve(process.cwd(), 'reports/bidi_architecture_matrix');
fs.mkdirSync(outDir, { recursive: true });
const htmlPath = path.join(outDir, 'matrix_gat_tahsili_step.html');
const pngPath = path.join(outDir, 'matrix_gat_tahsili_step.png');

function renderHtml(text, ctx) {
  const toks = tokenizeBidiText(text, ctx);
  return toks
    .map((t) =>
      t.type === 'ltr-island'
        ? `<bdi dir="ltr" data-math-ltr="true" style="unicode-bidi:isolate;display:inline-block;background:#ecfdf5;color:#065f46;padding:1px 5px;border-radius:5px;font-weight:700;margin:0 2px">${t.value}</bdi>`
        : t.value
    )
    .join('');
}

const rows = [
  {
    label: 'GAT — نسبة مئوية معزولة LTR داخل جملة عربية',
    ctx: 'gat',
    dir: 'rtl',
    text: 'ارتفعت مبيعات متجر بنسبة %15 ثم انخفضت بنسبة ٪5 من السعر الجديد.',
  },
  {
    label: 'Tahsili — معادلات ووحدات وأسس وجذور ومركب كيميائي معزولة LTR',
    ctx: 'tahsili',
    dir: 'rtl',
    text: 'في المرآة المقعرة f = R/2 وسرعة الموجة v = f λ وتسارع الجاذبية -9.8 m/s² ومركب H₂O ونتيجة √25.',
  },
  {
    label: 'Tahsili — معادلة العدسة الرقيقة في فخ شائع',
    ctx: 'tahsili',
    dir: 'rtl',
    text: 'فخ شائع: استخدام 1/f = 1/do + 1/di مع نسيان قلب الكسر في نهاية الحساب.',
  },
  {
    label: 'STEP — إنجليزية كاملة باتجاه LTR',
    ctx: 'step',
    dir: 'ltr',
    text: 'Although the train was delayed by 15%, passengers arrived safely at 10:30 AM.',
  },
];

const cards = (width) =>
  rows
    .map(
      (r) => `<article style="width:${width}px;background:#fff;border:1px solid #cbd5e1;border-radius:14px;padding:14px;box-sizing:border-box;display:flex;flex-direction:column;gap:8px">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
          <strong style="font-size:11.5px;color:#0f172a">${r.label}</strong>
          <code style="background:#f1f5f9;color:#334155;padding:2px 6px;border-radius:6px;font-size:10px">${r.ctx.toUpperCase()} • ${width}px</code>
        </div>
        <div dir="${r.dir}" style="font-size:13.5px;line-height:1.8;color:#0f172a;text-align:${r.dir === 'ltr' ? 'left' : 'right'}">${renderHtml(r.text, r.ctx)}</div>
      </article>`
    )
    .join('\n');

const html = `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:20px;background:#f1f5f9;font-family:system-ui,-apple-system,sans-serif">
<h1 style="margin:0 0 12px;font-size:18px;color:#0f172a">مصفوفة التحقق البصري لمعمارية BiDi الموحدة (GAT • Tahsili • STEP)</h1>
<h2 style="margin:12px 0 8px;font-size:14px;color:#334155">عرض الجوال (360px)</h2>
<section style="display:flex;flex-wrap:wrap;gap:12px;align-items:flex-start">${cards(360)}</section>
<h2 style="margin:20px 0 8px;font-size:14px;color:#334155">عرض سطح المكتب (740px)</h2>
<section style="display:flex;flex-direction:column;gap:12px;align-items:flex-start">${cards(740)}</section>
</body></html>`;

fs.writeFileSync(htmlPath, html, 'utf8');
const chromeCandidates = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
];
const executablePath = chromeCandidates.find((p) => fs.existsSync(p));
const browser = await chromium.launch({ headless: true, ...(executablePath ? { executablePath } : {}) });
const png360Path = path.join(outDir, 'bidi_matrix_360px.png');
const png1280Path = path.join(outDir, 'bidi_matrix_1280px.png');
try {
  const page360 = await browser.newPage({ viewport: { width: 360, height: 900 }, deviceScaleFactor: 1 });
  await page360.goto(pathToFileURL(htmlPath).href, { waitUntil: 'networkidle' });
  const isolatedCount = await page360.locator('bdi[dir="ltr"][data-math-ltr="true"]').count();
  if (isolatedCount < 5) {
    throw new Error(`Expected >= 5 isolated LTR bdi elements, got ${isolatedCount}`);
  }
  await page360.screenshot({ path: png360Path, fullPage: true });
  await page360.close();

  const page1280 = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 });
  await page1280.goto(pathToFileURL(htmlPath).href, { waitUntil: 'networkidle' });
  await page1280.screenshot({ path: png1280Path, fullPage: true });
  await page1280.close();

  console.log(JSON.stringify({ htmlPath, png360Path, png1280Path, isolatedCount }, null, 2));
} finally {
  await browser.close();
}
