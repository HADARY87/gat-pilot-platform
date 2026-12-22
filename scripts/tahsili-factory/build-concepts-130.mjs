import fs from 'node:fs';
import path from 'node:path';

const quotas = [
  { subject: 'math', total: 36, g10: 7, g11: 11, g12: 18 },
  { subject: 'physics', total: 32, g10: 6, g11: 10, g12: 16 },
  { subject: 'chemistry', total: 32, g10: 6, g11: 10, g12: 16 },
  { subject: 'biology', total: 30, g10: 6, g11: 9, g12: 15 },
];

const labTypes = ['graph-sandbox', 'law-proportionality', 'reaction-explorer', 'compare-hotspot'];
const concepts = [];

for (const q of quotas) {
  let idx = 1;
  const grades = [
    ...Array.from({ length: q.g10 }, () => 10),
    ...Array.from({ length: q.g11 }, () => 11),
    ...Array.from({ length: q.g12 }, () => 12),
  ];
  for (const grade of grades) {
    const slug = `tahsili-${q.subject}-g${grade}-c${String(idx).padStart(2, '0')}`;
    concepts.push({
      concept_id: slug,
      slug,
      subject: q.subject,
      grade_level: grade,
      title_ar: `مفهوم ${q.subject} صف ${grade} رقم ${idx}`,
      lab_type: labTypes[(idx - 1) % labTypes.length],
      video_duration_sec: 90,
      r2_key: `tahsili/${q.subject}/${slug}.mp4`,
    });
    idx++;
  }
}

if (concepts.length !== 130) {
  throw new Error(`Expected 130 concepts, got ${concepts.length}`);
}

const outPath = path.resolve('data/tahsili-concepts-130.json');
fs.writeFileSync(outPath, JSON.stringify({ total: concepts.length, concepts }, null, 2), 'utf8');
console.log(`OK: generated ${concepts.length} concepts -> ${outPath}`);
