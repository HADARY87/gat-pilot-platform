import fs from 'node:fs';
import path from 'node:path';

const MOJIBAKE_RE = /ط§ظ|طھط|ظ…ظ|ط¥ط|ظ†ط/;
const CORE_BIDI_SCREENS = [
  'src/features/quiz-engine/QuizSessionPage.tsx',
  'src/features/quiz-engine/AnswerFeedbackPanel.tsx',
  'src/features/mistakes/MistakeNotebookPage.tsx',
  'src/features/cbt-simulator/CbtSimulatorPage.tsx',
];

function walkFiles(dir, results = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(full, results);
    } else if (/\.(ts|tsx|css|js|mjs)$/.test(entry.name)) {
      results.push(full);
    }
  }
  return results;
}

const errors = [];

// 1. Check src/ for mojibake
const srcFiles = walkFiles(path.resolve('src'));
for (const file of srcFiles) {
  const content = fs.readFileSync(file, 'utf8');
  if (MOJIBAKE_RE.test(content)) {
    errors.push(`MOJIBAKE detected in ${path.relative(process.cwd(), file)}`);
  }
}

// 2. Check unified BiDiSafeText usage in core display screens
for (const rel of CORE_BIDI_SCREENS) {
  const full = path.resolve(rel);
  if (!fs.existsSync(full)) {
    errors.push(`Missing core screen: ${rel}`);
    continue;
  }
  const content = fs.readFileSync(full, 'utf8');
  if (!content.includes('BiDiSafeText')) {
    errors.push(`BiDiSafeText not used in ${rel}`);
  }
}

// 3. Check standalone LabsHubPage & LabShortcutLink decoupling
const labsHubPath = path.resolve('src/features/labs/LabsHubPage.tsx');
const labShortcutPath = path.resolve('src/features/labs/LabShortcutLink.tsx');
if (!fs.existsSync(labsHubPath)) {
  errors.push('Missing src/features/labs/LabsHubPage.tsx');
} else {
  const hubSrc = fs.readFileSync(labsHubPath, 'utf8');
  if (/questionId\s*:/.test(hubSrc) || /question_id/.test(hubSrc)) {
    errors.push('LabsHubPage.tsx must not depend on question_id');
  }
}
if (!fs.existsSync(labShortcutPath)) {
  errors.push('Missing src/features/labs/LabShortcutLink.tsx');
} else {
  const linkSrc = fs.readFileSync(labShortcutPath, 'utf8');
  if (/questionId\s*:/.test(linkSrc) || /question_id/.test(linkSrc)) {
    errors.push('LabShortcutLink.tsx must not depend on question_id');
  }
}

if (errors.length > 0) {
  console.error('Decoupling verification FAILED:');
  for (const err of errors) console.error(`  - ${err}`);
  process.exit(1);
}

console.log(
  JSON.stringify(
    {
      status: 'OK',
      scannedSrcFiles: srcFiles.length,
      coreBidiScreensChecked: CORE_BIDI_SCREENS.length,
      conceptLabDecoupled: true,
      mojibakeFound: 0,
    },
    null,
    2
  )
);
