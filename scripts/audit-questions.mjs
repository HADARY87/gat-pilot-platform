/**
 * Alsafwa Platform — Read-Only Question Bank Quality Audit
 * Strictly READ-ONLY: never inserts, updates, or deletes any database record.
 *
 * Output: reports/AUDIT_REPORT.md
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const REPORT_PATH = path.join(ROOT_DIR, 'reports', 'AUDIT_REPORT.md');

function loadEnvFile(filePath, target) {
  if (!fs.existsSync(filePath)) return;
  for (const rawLine of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq <= 0) continue;
    const k = line.slice(0, eq).trim();
    const v = line.slice(eq + 1).trim().replace(/^['"]|['"]$/g, '');
    if (k && !target[k]) target[k] = v;
  }
}

function normalizeArabicText(input) {
  return String(input || '')
    .normalize('NFKC')
    .replace(/[\u064B-\u065F\u0670]/g, '') // strip Arabic diacritics
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .toLowerCase();
}

function contentHash(text) {
  return crypto.createHash('sha256').update(normalizeArabicText(text)).digest('hex').slice(0, 16);
}

function hasArabic(text) {
  return /[\u0600-\u06FF]/.test(String(text || ''));
}

function isPredominantlyEnglish(text) {
  const s = String(text || '');
  const latin = (s.match(/[A-Za-z]/g) || []).length;
  const arabic = (s.match(/[\u0600-\u06FF]/g) || []).length;
  return latin >= 15 && latin > arabic * 3;
}

function isPredominantlyArabic(text) {
  const s = String(text || '');
  const latin = (s.match(/[A-Za-z]/g) || []).length;
  const arabic = (s.match(/[\u0600-\u06FF]/g) || []).length;
  return arabic >= 15 && arabic > latin * 3;
}

function detectGatNotationIssues(text) {
  const cleaned = String(text || '')
    .replace(/\\[A-Za-z]+/g, ' ')
    .replace(/&(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);/g, ' ');
  const hasEnglishDigits = /[0-9]/.test(cleaned);
  const hasLatinVars = /(?<![A-Za-z])[xyzXYZ](?![A-Za-z])/.test(cleaned);
  return { hasEnglishDigits, hasLatinVars };
}

function auditPublicQuestionSvgs(rootDir) {
  const svgRoot = path.join(rootDir, 'public', 'questions', 'svg');
  if (!fs.existsSync(svgRoot)) {
    return { total: 0, clean: 0, dirtyFiles: [] };
  }

  const files = [];
  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.svg')) files.push(full);
    }
  }
  walk(svgRoot);

  const dirtyFiles = [];
  let clean = 0;
  for (const file of files) {
    const xml = fs.readFileSync(file, 'utf8');
    const matches = [...xml.matchAll(/<(text|tspan)\b[^>]*>([\s\S]*?)<\/\1>/gi)];
    const badSamples = [];
    for (const m of matches) {
      const rawText = m[2]
        .replace(/<[^>]+>/g, '')
        .replace(/&(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);/g, ' ')
        .trim();
      if (/[0-9A-Za-z]/.test(rawText)) {
        badSamples.push(rawText.slice(0, 60));
      }
    }
    if (badSamples.length === 0) {
      clean++;
    } else {
      dirtyFiles.push({
        file: path.relative(svgRoot, file).replace(/\\/g, '/'),
        samples: badSamples.slice(0, 3),
      });
    }
  }

  return { total: files.length, clean, dirtyFiles };
}

async function fetchRest(baseUrl, apiKey, resource, selectCols) {
  const all = [];
  const pageSize = 500;
  let offset = 0;

  while (true) {
    const url = `${baseUrl}/rest/v1/${resource}?select=${encodeURIComponent(selectCols)}&limit=${pageSize}&offset=${offset}`;
    const reqHeaders = { apikey: apiKey };
    if (apiKey.startsWith('eyJ')) {
      reqHeaders.Authorization = `Bearer ${apiKey}`;
    }
    const res = await fetch(url, {
      headers: reqHeaders,
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      return { ok: false, status: res.status, error: txt.slice(0, 220), rows: [] };
    }
    const batch = await res.json();
    if (!Array.isArray(batch) || batch.length === 0) break;
    all.push(...batch);
    if (batch.length < pageSize) break;
    offset += pageSize;
  }

  return { ok: true, status: 200, error: null, rows: all };
}

async function main() {
  const env = { ...process.env };
  loadEnvFile(path.join(ROOT_DIR, 'scripts', '.env.r2'), env);
  loadEnvFile(path.join(ROOT_DIR, '.env.local'), env);

  const supabaseUrl = (env.SUPABASE_URL || env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
  const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY || '';
  const anonKey = env.VITE_SUPABASE_ANON_KEY || '';

  const notes = [];
  let sourceLabel = 'Live Supabase REST';
  let exams = [];
  let skills = [];
  let questions = [];
  let hasSensitiveCols = false;

  if (supabaseUrl && (serviceKey || anonKey)) {
    const primaryKey = serviceKey || anonKey;
    const examsRes = await fetchRest(supabaseUrl, primaryKey, 'exams', 'id,slug,title_ar,is_active');
    if (examsRes.ok) {
      exams = examsRes.rows;
    } else if (anonKey && primaryKey !== anonKey) {
      const fallback = await fetchRest(supabaseUrl, anonKey, 'exams', 'id,slug,title_ar,is_active');
      if (fallback.ok) exams = fallback.rows;
      else notes.push(`exams query failed (service=${examsRes.status}, anon=${fallback.status})`);
    }

    const skillsRes = await fetchRest(
      supabaseUrl,
      primaryKey,
      'skills',
      'id,exam_id,section_id,slug,title_ar,video_url,is_video_ready'
    );
    if (skillsRes.ok) {
      skills = skillsRes.rows;
    } else if (anonKey && primaryKey !== anonKey) {
      const fallback = await fetchRest(
        supabaseUrl,
        anonKey,
        'skills',
        'id,exam_id,section_id,slug,title_ar,video_url,is_video_ready'
      );
      if (fallback.ok) skills = fallback.rows;
      else notes.push(`skills query failed (service=${skillsRes.status}, anon=${fallback.status})`);
    }

    // Try full questions table with service_role first; if blocked by grants, fall back to public_questions_view via anon
    if (serviceKey) {
      const qFull = await fetchRest(
        supabaseUrl,
        serviceKey,
        'questions',
        'id,exam_id,section_id,skill_id,stem_ar,option_a,option_b,option_c,option_d,correct_option,explanation_ar,quick_trick,difficulty_level,is_published,created_at'
      );
      if (qFull.ok) {
        questions = qFull.rows;
        hasSensitiveCols = true;
        sourceLabel = 'Live Supabase (`public.questions` via service_role)';
      } else {
        notes.push(
          `Direct \`public.questions\` read via service_role returned HTTP ${qFull.status} (${qFull.error}) — falling back to sanitized \`public_questions_view\` via anon key.`
        );
      }
    }

    if (questions.length === 0 && anonKey) {
      const qPublic = await fetchRest(
        supabaseUrl,
        anonKey,
        'public_questions_view',
        'id,exam_id,section_id,skill_id,stem_ar,option_a,option_b,option_c,option_d,difficulty_level,is_published'
      );
      if (qPublic.ok) {
        questions = qPublic.rows;
        hasSensitiveCols = false;
        sourceLabel = 'Live Supabase (`public_questions_view` via anon key — answers/explanations securely hidden by RLS)';
      } else {
        notes.push(`public_questions_view query failed (HTTP ${qPublic.status}: ${qPublic.error})`);
      }
    }
  } else {
    notes.push('Missing Supabase environment variables in `.env.local` / `scripts/.env.r2`.');
  }

  const examById = new Map(exams.map((e) => [e.id, e]));
  const skillById = new Map(skills.map((s) => [s.id, s]));

  // 1. Exact / normalized duplicates
  const hashGroups = new Map();
  for (const q of questions) {
    const h = contentHash(q.stem_ar);
    if (!hashGroups.has(h)) hashGroups.set(h, []);
    hashGroups.get(h).push(q.id);
  }
  const duplicateGroups = [...hashGroups.entries()].filter(([, ids]) => ids.length > 1);
  const duplicateQuestionIds = duplicateGroups.flatMap(([, ids]) => ids.slice(1));

  // 2. Completeness & orphan skill links
  const missingExplanationIds = [];
  const missingQuickTrickIds = [];
  const orphanSkillIds = [];

  // 3. Options & answer integrity
  const invalidCorrectIds = [];
  const emptyOptionIds = [];
  const duplicateOptionIds = [];

  // 4. Cross-exam contamination, raw math direction & GAT-only Arabic notation
  const crossExamIds = [];
  const unisolatedMathIds = [];
  const gatEnglishDigitsIds = [];
  const gatLatinVarsIds = [];
  let gatQuestionsCount = 0;

  // 5. Difficulty distribution & lifecycle
  const diffCounts = { 1: 0, 2: 0, 3: 0, other: 0 };

  for (const q of questions) {
    const published = q.is_published !== false;
    if (published) {
      if (hasSensitiveCols) {
        if (!String(q.explanation_ar || '').trim()) missingExplanationIds.push(q.id);
        if (!String(q.quick_trick || '').trim()) missingQuickTrickIds.push(q.id);
      }
      if (!q.skill_id || (skills.length > 0 && !skillById.has(q.skill_id))) {
        orphanSkillIds.push(q.id);
      }
    }

    if (hasSensitiveCols) {
      const ans = String(q.correct_option || '').trim().toUpperCase();
      if (!['A', 'B', 'C', 'D'].includes(ans)) invalidCorrectIds.push(q.id);
    }

    const opts = [q.option_a, q.option_b, q.option_c, q.option_d].map((o) => String(o ?? '').trim());
    if (opts.some((o) => !o)) {
      emptyOptionIds.push(q.id);
    } else {
      const normOpts = opts.map((o) => normalizeArabicText(o) || o.toLowerCase());
      if (new Set(normOpts).size < 4) {
        duplicateOptionIds.push(q.id);
      }
    }

    const examSlug = String(examById.get(q.exam_id)?.slug || '').toLowerCase();
    if (examSlug === 'gat' && isPredominantlyEnglish(q.stem_ar)) {
      crossExamIds.push(`${q.id} (EN in GAT)`);
    } else if (examSlug === 'step' && isPredominantlyArabic(q.stem_ar)) {
      crossExamIds.push(`${q.id} (AR in STEP)`);
    }

    if (examSlug === 'gat') {
      gatQuestionsCount++;
      const fieldsToCheck = [q.stem_ar, q.option_a, q.option_b, q.option_c, q.option_d];
      if (hasSensitiveCols) {
        fieldsToCheck.push(q.explanation_ar, q.quick_trick);
      }
      let hasDigits = false;
      let hasVars = false;
      for (const fieldVal of fieldsToCheck) {
        const res = detectGatNotationIssues(fieldVal);
        if (res.hasEnglishDigits) hasDigits = true;
        if (res.hasLatinVars) hasVars = true;
      }
      if (hasDigits) gatEnglishDigitsIds.push(q.id);
      if (hasVars) gatLatinVarsIds.push(q.id);
    }

    if (hasArabic(q.stem_ar) && /[0-9]+\^[0-9]+|\\frac|\\sqrt/.test(String(q.stem_ar || '')) && !String(q.stem_ar).includes('$')) {
      unisolatedMathIds.push(q.id);
    }

    const d = Number(q.difficulty_level);
    if (d === 1 || d === 2 || d === 3) diffCounts[d]++;
    else diffCounts.other++;
  }

  const totalQ = questions.length;
  const pct = (n) => (totalQ > 0 ? `${((n / totalQ) * 100).toFixed(1)}%` : '0%');
  const skillsMissingVideo = skills.filter((s) => !String(s.video_url || '').trim());
  const svgAudit = auditPublicQuestionSvgs(ROOT_DIR);

  const md = [
    '# تقرير فحص جودة بنك الأسئلة — منصة الصفوة التعليمية',
    '',
    `- **تاريخ الفحص:** ${new Date().toISOString()}`,
    `- **مصدر البيانات:** ${sourceLabel}`,
    `- **إجمالي الاختبارات النشطة:** ${exams.length}`,
    `- **إجمالي المهارات:** ${skills.length}`,
    `- **إجمالي الأسئلة المفحوصة:** ${totalQ}`,
    '',
    notes.length > 0 ? `> **ملاحظات الاتصال:**\n${notes.map((n) => `> - ${n}`).join('\n')}\n` : '',
    '## 1. ملخص المؤشرات (Executive Metrics)',
    '',
    '| المؤشر | النتيجة | الحالة |',
    '| :--- | :--- | :---: |',
    `| إجمالي الأسئلة المفحوصة | ${totalQ} | ${totalQ > 0 ? '✅' : '⚠️'} |`,
    `| الأسئلة المكررة (Normalized Hash) | ${duplicateQuestionIds.length} (ضمن ${duplicateGroups.length} مجموعات) | ${duplicateQuestionIds.length === 0 ? '✅' : '⚠️'} |`,
    `| منشور بدون شرح (\`explanation_ar\`) | ${hasSensitiveCols ? missingExplanationIds.length : 'محمي بـ RLS (يتطلب صلاحية service_role)'} | ${!hasSensitiveCols ? '🔒' : missingExplanationIds.length === 0 ? '✅' : '🔴'} |`,
    `| منشور بدون تريكّة (\`quick_trick\`) | ${hasSensitiveCols ? missingQuickTrickIds.length : 'محمي بـ RLS (يتطلب صلاحية service_role)'} | ${!hasSensitiveCols ? '🔒' : missingQuickTrickIds.length === 0 ? '✅' : '⚠️'} |`,
    `| أسئلة يتيمة (بدون \`skill_id\` صالح) | ${orphanSkillIds.length} | ${orphanSkillIds.length === 0 ? '✅' : '🔴'} |`,
    `| خيارات فارغة | ${emptyOptionIds.length} | ${emptyOptionIds.length === 0 ? '✅' : '🔴'} |`,
    `| خيارات مكررة داخل نفس السؤال | ${duplicateOptionIds.length} | ${duplicateOptionIds.length === 0 ? '✅' : '🔴'} |`,
    `| إجابة صحيحة خارج (A, B, C, D) | ${hasSensitiveCols ? invalidCorrectIds.length : 'محمي بـ RLS'} | ${!hasSensitiveCols ? '🔒' : invalidCorrectIds.length === 0 ? '✅' : '🔴'} |`,
    `| تداخل لغوي بين GAT و STEP | ${crossExamIds.length} | ${crossExamIds.length === 0 ? '✅' : '⚠️'} |`,
    `| معادلات رياضية غير معزولة بـ \`$\` | ${unisolatedMathIds.length} | ${unisolatedMathIds.length === 0 ? '✅' : '⚠️'} |`,
    `| أرقام إنجليزية (0-9) في أسئلة GAT فقط (من ${gatQuestionsCount}) | ${gatEnglishDigitsIds.length} | ${gatEnglishDigitsIds.length === 0 ? '✅' : '⚠️'} |`,
    `| متغيرات لاتينية (x, y, z) في أسئلة GAT فقط (من ${gatQuestionsCount}) | ${gatLatinVarsIds.length} | ${gatLatinVarsIds.length === 0 ? '✅' : '⚠️'} |`,
    `| رسوم \`public/questions/svg/\` النظيفة (بلا 0-9 أو A-Za-z) | ${svgAudit.clean}/${svgAudit.total} | ${svgAudit.dirtyFiles.length === 0 ? '✅' : '⚠️'} |`,
    `| مهارات تفتقر إلى \`skills.video_url\` | ${skillsMissingVideo.length} من ${skills.length} | ${skillsMissingVideo.length === 0 ? '✅' : '⚠️'} |`,
    '',
    '## 2. توازن الصعوبة (معيار قياس: 25% سهل / 50% متوسط / 25% صعب)',
    '',
    `- **سهل (1):** ${diffCounts[1]} (${pct(diffCounts[1])})`,
    `- **متوسط (2):** ${diffCounts[2]} (${pct(diffCounts[2])})`,
    `- **صعب (3):** ${diffCounts[3]} (${pct(diffCounts[3])})`,
    `- **غير مصنّف:** ${diffCounts.other} (${pct(diffCounts.other)})`,
    '',
    '## 3. قائمة المعرّفات المصابة حسب الخطورة (Read-Only)',
    '',
    '### خطورة حرجة (Critical)',
    `- **خيارات فارغة (${emptyOptionIds.length}):** ${emptyOptionIds.slice(0, 30).join(', ') || 'لا يوجد'}`,
    `- **خيارات مكررة داخل السؤال (${duplicateOptionIds.length}):** ${duplicateOptionIds.slice(0, 30).join(', ') || 'لا يوجد'}`,
    `- **أسئلة يتيمة بدون مهارة صالحة (${orphanSkillIds.length}):** ${orphanSkillIds.slice(0, 30).join(', ') || 'لا يوجد'}`,
    `- **إجابة خارج A-D (${invalidCorrectIds.length}):** ${invalidCorrectIds.slice(0, 30).join(', ') || 'لا يوجد'}`,
    '',
    '### خطورة متوسطة (Medium)',
    `- **مكررات نصية (${duplicateQuestionIds.length}):** ${duplicateQuestionIds.slice(0, 30).join(', ') || 'لا يوجد'}`,
    `- **تداخل أقسام/اختبارات (${crossExamIds.length}):** ${crossExamIds.slice(0, 30).join(', ') || 'لا يوجد'}`,
    `- **معادلات بدون عزل \`$\` (${unisolatedMathIds.length}):** ${unisolatedMathIds.slice(0, 30).join(', ') || 'لا يوجد'}`,
    `- **أرقام إنجليزية في أسئلة GAT (${gatEnglishDigitsIds.length}):** ${gatEnglishDigitsIds.slice(0, 30).join(', ') || 'لا يوجد'}`,
    `- **متغيرات لاتينية (x, y, z) في أسئلة GAT (${gatLatinVarsIds.length}):** ${gatLatinVarsIds.slice(0, 30).join(', ') || 'لا يوجد'}`,
    `- **ملفات SVG غير نظيفة في \`public/questions/svg/\` (${svgAudit.dirtyFiles.length}):** ${svgAudit.dirtyFiles.slice(0, 30).map((d) => d.file).join(', ') || 'لا يوجد'}`,
    '',
    '### المهارات التي تفتقر إلى فيديو شرح (`skills.video_url`)',
    ...(skillsMissingVideo.length > 0
      ? skillsMissingVideo.map((s) => `- \`${s.slug}\` — ${s.title_ar} (\`${s.id}\`)`)
      : ['- جميع المهارات مرتبطة بفيديوهات شرح.']),
    '',
  ].join('\n');

  fs.mkdirSync(path.dirname(REPORT_PATH), { recursive: true });
  fs.writeFileSync(REPORT_PATH, md, 'utf8');

  console.log(`=== Audit Complete -> reports/AUDIT_REPORT.md ===`);
  console.log(
    JSON.stringify(
      {
        source: sourceLabel,
        totalQuestions: totalQ,
        duplicates: duplicateQuestionIds.length,
        missingExplanation: hasSensitiveCols ? missingExplanationIds.length : 'RLS_PROTECTED',
        emptyOptions: emptyOptionIds.length,
        duplicateOptions: duplicateOptionIds.length,
        orphanSkills: orphanSkillIds.length,
        crossExam: crossExamIds.length,
        gatQuestionsScanned: gatQuestionsCount,
        gatEnglishDigits: gatEnglishDigitsIds.length,
        gatLatinVars: gatLatinVarsIds.length,
        publicSvgTotal: svgAudit.total,
        publicSvgClean: svgAudit.clean,
        publicSvgDirty: svgAudit.dirtyFiles.length,
        difficulty: {
          easy: `${diffCounts[1]} (${pct(diffCounts[1])})`,
          medium: `${diffCounts[2]} (${pct(diffCounts[2])})`,
          hard: `${diffCounts[3]} (${pct(diffCounts[3])})`,
        },
        skillsTotal: skills.length,
        skillsMissingVideo: skillsMissingVideo.length,
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error('[AUDIT ERROR]', err?.message || err);
  process.exit(1);
});
