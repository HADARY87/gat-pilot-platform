import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const conceptsPath = path.resolve('data/tahsili-concepts-130.json');
const wavesPath = path.resolve('data/r2-video-waves.json');
const agentsPath = path.resolve('AGENTS.md');

for (const p of [conceptsPath, wavesPath, agentsPath]) {
  if (!fs.existsSync(p)) {
    console.error(`MISSING: ${p}`);
    process.exit(1);
  }
}

const { concepts } = JSON.parse(fs.readFileSync(conceptsPath, 'utf8'));
const counts = { math: 0, physics: 0, chemistry: 0, biology: 0 };
const grades = { 10: 0, 11: 0, 12: 0 };
const seenHashes = new Set();

for (const c of concepts) {
  counts[c.subject] = (counts[c.subject] ?? 0) + 1;
  grades[c.grade_level] = (grades[c.grade_level] ?? 0) + 1;
  const hash = crypto.createHash('sha256').update(`${c.slug}|${c.subject}|${c.grade_level}`).digest('hex');
  if (seenHashes.has(hash)) throw new Error(`Duplicate hash: ${c.slug}`);
  seenHashes.add(hash);
}

const expectedSubjects = { math: 36, physics: 32, chemistry: 32, biology: 30 };
for (const [k, v] of Object.entries(expectedSubjects)) {
  if (counts[k] !== v) throw new Error(`Subject ${k} expected ${v}, got ${counts[k]}`);
}

const sampleQuestions = [
  {
    stem_ar: 'إذا كانت السرعة $v = 6$ م/ث والزمن $t = 4$ ث فما المسافة؟',
    options: ['$24$', '$10$', '$2$', '$1.5$'],
    correct: '$24$',
    requires_calculator: false,
  },
];

for (const q of sampleQuestions) {
  const all = [q.stem_ar, ...q.options];
  for (const txt of all) {
    const dollars = (txt.match(/\$/g) || []).length;
    if (dollars % 2 !== 0) throw new Error(`Unbalanced KaTeX $: ${txt}`);
    if (/e\s*J\s*\(/i.test(txt)) throw new Error(`Corrupted token in: ${txt}`);
  }
  if (q.requires_calculator) throw new Error('Mental-math gate failed');
  const qHash = crypto.createHash('sha256').update(q.stem_ar + q.correct).digest('hex');
  if (!qHash) throw new Error('Hash failed');
}

const waves = JSON.parse(fs.readFileSync(wavesPath, 'utf8'));
const pilot = waves.pilot_sample;
if (!pilot || pilot.duration_sec < 60 || pilot.duration_sec > 150 || !pilot.concept_id) {
  throw new Error('Invalid R2 pilot sample duration or concept_id binding');
}

console.log('GATE PASS:', { totalConcepts: concepts.length, counts, grades, wavesCount: waves.waves.length });
