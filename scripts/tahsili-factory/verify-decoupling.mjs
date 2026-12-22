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

// 3. Check ConceptLabPanel decoupling & fallback
const labPath = path.resolve('src/features/quiz-engine/ConceptLabPanel.tsx');
if (!fs.existsSync(labPath)) {
  errors.push('Missing src/features/quiz-engine/ConceptLabPanel.tsx');
} else {
  const labSrc = fs.readFileSync(labPath, 'utf8');
  if (!labSrc.includes('skill_fallback')) {
    errors.push('ConceptLabPanel.tsx is missing skill_fallback generator');
  }
  if (/questionId\s*:/.test(labSrc) || /question_id/.test(labSrc)) {
    errors.push('ConceptLabPanel.tsx must not depend on question_id');
  }
  if (!labSrc.includes('PanelErrorBoundary')) {
    errors.push('ConceptLabPanel.tsx must stay wrapped in PanelErrorBoundary');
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
