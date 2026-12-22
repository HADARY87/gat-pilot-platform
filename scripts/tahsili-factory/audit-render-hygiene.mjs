import fs from 'node:fs';
import path from 'node:path';

const targets = [
  'src/components/quiz/QuestionStimulusPanel.tsx',
  'src/components/media/StudentFlexCard.tsx',
  'src/components/math/MathText.tsx',
  'src/features/quiz-engine/AnswerFeedbackPanel.tsx',
  'src/features/quiz-engine/QuizSessionPage.tsx',
  'src/features/mistakes/MistakeNotebookPage.tsx',
  'src/features/cbt-simulator/CbtSimulatorPage.tsx',
  'src/lib/examQueries.ts',
];

const report = [];

for (const rel of targets) {
  const full = path.resolve(rel);
  if (!fs.existsSync(full)) {
    report.push({ file: rel, status: 'MISSING' });
    continue;
  }
  const src = fs.readFileSync(full, 'utf8');
  const findings = [];

  if (/dangerouslySetInnerHTML/.test(src)) findings.push('has_dangerouslySetInnerHTML');
  if (/<svg(?![^>]*viewBox=)/i.test(src)) findings.push('svg_missing_viewBox');
  if (/unicodeBidi/.test(src) === false && rel.includes('Feedback')) findings.push('missing_unicodeBidi');
  if (rel === 'src/lib/examQueries.ts' && !/distractor_map/.test(src)) findings.push('missing_distractor_map_select');

  report.push({
    file: rel,
    findingsCount: findings.length,
    findings,
  });
}

const hasRisk = report.some((r) => r.findings?.includes('svg_missing_viewBox') || r.findings?.includes('missing_distractor_map_select'));
console.log(JSON.stringify({ checkedAt: new Date().toISOString(), report }, null, 2));
if (hasRisk) process.exit(1);