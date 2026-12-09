import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';

const LEAKED_PATTERNS = [
  /انتظر/,
  /عذراً/,
  /لنعدل/,
  /لحظة/,
  /دعنا/,
  /الإندكس/,
  /\bLet's\b/i,
  /\bActually\b/i,
  /\bWait\b/i,
];

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  for (const line of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const i = t.indexOf('=');
    if (i === -1) continue;
    const k = t.slice(0, i).trim();
    let v = t.slice(i + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      v = v.slice(1, -1);
    }
    if (!process.env[k]) process.env[k] = v;
  }
}

function walkFiles(dir, exts, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === '.git') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(full, exts, out);
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      out.push(full);
    }
  }
  return out;
}

function findLeaksInText(text) {
  if (!text) return [];
  const hits = [];
  for (const re of LEAKED_PATTERNS) {
    if (re.test(text)) hits.push(re.source);
  }
  return hits;
}

function scanLocalFiles() {
  const files = [
    ...walkFiles(path.resolve('src'), ['.ts', '.tsx', '.json']),
    ...walkFiles(path.resolve('scripts'), ['.mjs', '.js', '.json']),
  ];
  const findings = [];
  for (const filePath of files) {
    if (path.basename(filePath) === 'audit-leaked-phrases.mjs') continue;
    const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
    lines.forEach((line, idx) => {
      const hits = findLeaksInText(line);
      if (hits.length > 0) {
        findings.push({
          file: path.relative(process.cwd(), filePath).replace(/\\/g, '/'),
          line: idx + 1,
          patterns: hits,
          snippet: line.trim().slice(0, 140),
        });
      }
    });
  }
  return findings;
}

async function scanDatabaseQuestions() {
  loadEnvFile(path.resolve('scripts/.env.r2'));
  loadEnvFile(path.resolve('video-factory/.env'));
  loadEnvFile(path.resolve('.env'));

  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return { skipped: true, reason: 'Missing SUPABASE credentials', leakedRows: [], duplicateOptionRows: [] };
  }

  const sb = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
  });

  const rows = [];
  let from = 0;
  const pageSize = 1000;
  while (true) {
    const { data, error } = await sb
      .from('questions')
      .select('id, skill_id, stem_ar, option_a, option_b, option_c, option_d, explanation_ar, quick_trick')
      .eq('is_published', true)
      .eq('lifecycle_status', 'active')
      .order('id', { ascending: true })
      .range(from, from + pageSize - 1);
    if (error) throw error;
    if (!data || data.length === 0) break;
    rows.push(...data);
    if (data.length < pageSize) break;
    from += pageSize;
  }

  const leakedRows = [];
  const duplicateOptionRows = [];

  for (const r of rows) {
    const fields = {
      stem_ar: r.stem_ar,
      option_a: r.option_a,
      option_b: r.option_b,
      option_c: r.option_c,
      option_d: r.option_d,
      explanation_ar: r.explanation_ar,
      quick_trick: r.quick_trick,
    };
    const fieldHits = {};
    for (const [key, val] of Object.entries(fields)) {
      const hits = findLeaksInText(val);
      if (hits.length > 0) fieldHits[key] = hits;
    }
    if (Object.keys(fieldHits).length > 0) {
      leakedRows.push({ id: r.id, skill_id: r.skill_id, fieldHits });
    }

    const isPunctuationSkill = r.skill_id === '9c1eb5f9-bd02-47b0-8dbb-70c1b3da62f4';
    const opts = [r.option_a, r.option_b, r.option_c, r.option_d]
      .map((o) => {
        const s = String(o || '').trim().replace(/\s+/g, ' ');
        return isPunctuationSkill ? s : s.toLowerCase();
      })
      .filter(Boolean);
    if (new Set(opts).size < opts.length) {
      duplicateOptionRows.push({
        id: r.id,
        skill_id: r.skill_id,
        options: [r.option_a, r.option_b, r.option_c, r.option_d],
      });
    }
  }

  return {
    skipped: false,
    totalScanned: rows.length,
    leakedRows,
    duplicateOptionRows,
  };
}

const localFindings = scanLocalFiles();
const dbReport = await scanDatabaseQuestions();

const report = {
  generatedAt: new Date().toISOString(),
  localFilesMatchCount: localFindings.length,
  localFindings,
  database: dbReport,
};

const reportDir = path.resolve('reports');
fs.mkdirSync(reportDir, { recursive: true });
fs.writeFileSync(path.join(reportDir, 'audit-report.json'), JSON.stringify(report, null, 2), 'utf8');
console.log(
  JSON.stringify(
    {
      localFilesMatchCount: localFindings.length,
      dbTotalScanned: dbReport.totalScanned ?? 0,
      dbLeakedCount: dbReport.leakedRows.length,
      dbDuplicateOptionsCount: dbReport.duplicateOptionRows.length,
    },
    null,
    2
  )
);
