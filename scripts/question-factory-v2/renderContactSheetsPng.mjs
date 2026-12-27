import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

const dir = path.resolve(process.cwd(), 'reports/diagram_contact_sheets');
const htmlFiles = fs
  .readdirSync(dir)
  .filter((f) => f.endsWith('.html'))
  .sort();

const chromeCandidates = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
];
const executablePath = chromeCandidates.find((p) => fs.existsSync(p));

const browser = await chromium.launch({
  headless: true,
  ...(executablePath ? { executablePath } : {}),
});

try {
  const page = await browser.newPage({ viewport: { width: 1180, height: 900 }, deviceScaleFactor: 1 });
  const outputs = [];
  for (const file of htmlFiles) {
    const htmlPath = path.join(dir, file);
    const pngPath = htmlPath.replace(/\.html$/i, '.png');
    await page.goto(pathToFileURL(htmlPath).href, { waitUntil: 'networkidle' });
    await page.screenshot({ path: pngPath, fullPage: true });
    outputs.push(pngPath);
  }
  console.log(JSON.stringify({ renderedPngs: outputs }, null, 2));
} finally {
  await browser.close();
}
