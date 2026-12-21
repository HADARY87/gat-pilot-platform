import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const idx = trimmed.indexOf('=');
    if (idx === -1) continue;
    const key = trimmed.slice(0, idx).trim();
    let val = trimmed.slice(idx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}

loadEnvFile(path.resolve('scripts/.env.r2'));
loadEnvFile(path.resolve('video-factory/.env'));

const SUPABASE_URL = process.env.SUPABASE_URL;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

const R2_ACCOUNT_ID = process.env.R2_ACCOUNT_ID;
const R2_ACCESS_KEY_ID = process.env.R2_ACCESS_KEY_ID;
const R2_SECRET_ACCESS_KEY = process.env.R2_SECRET_ACCESS_KEY;
const R2_BUCKET_NAME = process.env.R2_BUCKET_NAME;

if (!SUPABASE_URL || !SERVICE_KEY || !GEMINI_API_KEY) {
  console.error('Missing SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, or GEMINI_API_KEY');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SERVICE_KEY, {
  auth: { persistSession: false },
});

const GAT_EXAM_ID = '0aed56c8-4bd7-4d37-b5f7-1698306a0429';
const STEP_EXAM_ID = 'f27e248b-0c70-478b-8787-e4aa28e0632d';

const ARABIC_INDIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
const GAT_VAR_MAP = { x: 'س', X: 'س', y: 'ص', Y: 'ص', z: 'ع', Z: 'ع' };
const XML_ENTITY_SPLIT_RE = /(&(?:#[0-9]+|#x[0-9a-fA-F]+|[A-Za-z]+);)/g;

/**
 * Formats GAT-only text to use Arabic-Indic digits (`٠-٩`) and Arabic math variables (`س، ص، ع`)
 * while preserving XML/HTML entities and LaTeX command names. Never invoked for STEP content.
 */
function formatGatArabicNotation(value) {
  if (typeof value !== 'string' || !value) return value;
  return value
    .split(XML_ENTITY_SPLIT_RE)
    .map((chunk, idx) => {
      if (idx % 2 === 1) return chunk;
      return chunk
        .replace(/(?<![\\A-Za-z])([xyzXYZ])(?![A-Za-z])/g, (m) => GAT_VAR_MAP[m] ?? m)
        .replace(/[0-9]/g, (d) => ARABIC_INDIC_DIGITS[Number(d)] ?? d);
    })
    .join('');
}

/**
 * Ensures GAT SVG markup uses RTL direction and formats visible `<text>`/`<tspan>` nodes
 * with Arabic-Indic digits and Arabic variables without mutating coordinates, viewBox, or colors.
 */
function formatGatSvgMarkup(svgMarkup) {
  if (typeof svgMarkup !== 'string' || !svgMarkup.includes('<svg')) return svgMarkup;
  let out = svgMarkup.replace(/<svg\b([^>]*)>/i, (_full, attrs) => {
    const hasDir = /\bdir\s*=/i.test(attrs);
    const hasDirection = /\bdirection\s*=/i.test(attrs);
    const extra = `${hasDir ? '' : ' dir="rtl"'}${hasDirection ? '' : ' direction="rtl"'}`;
    return `<svg${attrs}${extra}>`;
  });
  out = out.replace(
    /(<(?:text|tspan)\b[^>]*>)([^<]+)(<\/(?:text|tspan)>)/gi,
    (_m, open, inner, close) => `${open}${formatGatArabicNotation(inner)}${close}`
  );
  return out;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function parseArgs(argv) {
  const out = {
    mode: 'lessons',
    exam: 'all',
    count: 30,
    batch: 'hybrid-batch-1',
    skillId: null,
    balancedSkills: false,
  };
  const tokens = argv.slice(2);
  for (let i = 0; i < tokens.length; i++) {
    const arg = tokens[i];
    if (!arg.startsWith('--')) continue;
    const raw = arg.slice(2);
    const eqIdx = raw.indexOf('=');
    let key;
    let val;
    if (eqIdx !== -1) {
      key = raw.slice(0, eqIdx);
      val = raw.slice(eqIdx + 1);
    } else {
      key = raw;
      const next = tokens[i + 1];
      if (next && !next.startsWith('--')) {
        val = next;
        i += 1;
      } else {
        val = 'true';
      }
    }
    if (key === 'skill-id' || key === 'skillId') {
      out.skillId = val && val !== 'true' ? val.trim() : null;
    } else if (key === 'balanced-skills' || key === 'balancedSkills') {
      out.balancedSkills = val !== 'false' && val !== '0';
    } else if (key) {
      out[key] = val;
    }
  }
  out.count = Number(out.count) || 30;
  return out;
}

function sha256Hex(input) {
  return crypto.createHash('sha256').update(input).digest('hex');
}

function hmac(key, data, encoding = undefined) {
  return crypto.createHmac('sha256', key).update(data).digest(encoding);
}

async function uploadSvgToR2(relKey, svgContent) {
  if (!R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY || !R2_BUCKET_NAME) {
    return null;
  }
  const cleanKey = relKey.replace(/^\/+/, '');
  const host = `${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`;
  const endpoint = `https://${host}/${R2_BUCKET_NAME}/${cleanKey}`;
  const bodyBuf = Buffer.from(svgContent, 'utf8');
  const payloadHash = sha256Hex(bodyBuf);

  const now = new Date();
  const amzDate = now.toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const dateStamp = amzDate.slice(0, 8);
  const region = 'auto';
  const service = 's3';

  const canonicalHeaders =
    `content-type:image/svg+xml\n` +
    `host:${host}\n` +
    `x-amz-content-sha256:${payloadHash}\n` +
    `x-amz-date:${amzDate}\n`;
  const signedHeaders = 'content-type;host;x-amz-content-sha256;x-amz-date';

  const canonicalRequest = [
    'PUT',
    `/${R2_BUCKET_NAME}/${cleanKey}`,
    '',
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join('\n');

  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join('\n');

  const kDate = hmac(`AWS4${R2_SECRET_ACCESS_KEY}`, dateStamp);
  const kRegion = hmac(kDate, region);
  const kService = hmac(kRegion, service);
  const kSigning = hmac(kService, 'aws4_request');
  const signature = hmac(kSigning, stringToSign, 'hex');

  const authorization =
    `AWS4-HMAC-SHA256 Credential=${R2_ACCESS_KEY_ID}/${credentialScope}, ` +
    `SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const res = await fetch(endpoint, {
    method: 'PUT',
    headers: {
      'Content-Type': 'image/svg+xml',
      'x-amz-content-sha256': payloadHash,
      'x-amz-date': amzDate,
      Authorization: authorization,
    },
    body: bodyBuf,
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`R2 upload failed (${res.status}) for ${cleanKey}: ${errText}`);
  }
  return cleanKey;
}

function sanitizeLooseJson(src) {
  return src
    .replace(/,\s*([}\]])/g, '$1')
    .replace(/([{,]\s*)'([^'\\]*(?:\\.[^'\\]*)*)'\s*:/g, '$1"$2":')
    .replace(/:\s*'([^'\\]*(?:\\.[^'\\]*)*)'(\s*[,}\]])/g, (_, val, tail) => {
      const escaped = val.replace(/"/g, '\\"');
      return `: "${escaped}"${tail}`;
    });
}

function parseJsonLoose(rawText) {
  const cleaned = String(rawText || '')
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  const candidates = [cleaned];
  const firstArr = cleaned.indexOf('[');
  const lastArr = cleaned.lastIndexOf(']');
  if (firstArr !== -1 && lastArr > firstArr) {
    candidates.push(cleaned.slice(firstArr, lastArr + 1));
  }
  const firstObj = cleaned.indexOf('{');
  const lastObj = cleaned.lastIndexOf('}');
  if (firstObj !== -1 && lastObj > firstObj) {
    candidates.push(cleaned.slice(firstObj, lastObj + 1));
  }
  for (const cand of candidates) {
    try {
      return JSON.parse(cand);
    } catch {
      try {
        return JSON.parse(sanitizeLooseJson(cand));
      } catch {
        // try next candidate
      }
    }
  }
  throw new Error('Unable to parse JSON payload from Gemini response');
}

async function callGeminiJson(prompt) {
  const envModels = (process.env.GEMINI_MODELS || process.env.GEMINI_MODEL || '')
    .split(',')
    .map((m) => m.trim())
    .filter(Boolean);
  const models = envModels.length > 0 ? envModels : ['gemini-3.5-flash-lite', 'gemini-3.8-flash'];
  let lastErr = null;

  for (const model of models) {
    for (let attempt = 1; attempt <= 4; attempt++) {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.7,
            responseMimeType: 'application/json',
          },
        }),
      });

      if (res.status === 429 || res.status >= 500) {
        lastErr = new Error(`Gemini ${model} returned ${res.status} on attempt ${attempt}`);
        await sleep(8000 * attempt);
        continue;
      }
      if (!res.ok) {
        throw new Error(`Gemini ${model} error ${res.status}: ${await res.text()}`);
      }

      const data = await res.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) throw new Error(`Empty response from ${model}`);
      return parseJsonLoose(text);
    }
  }

  throw lastErr || new Error('Gemini call failed');
}

async function runLessonsMode(args) {
  const { data: skills, error } = await supabase
    .from('skills')
    .select('id, exam_id, section_id, slug, title_ar, axis_ar, axis_order, sort_order, foundation_lesson')
    .not('axis_ar', 'is', null)
    .order('exam_id', { ascending: true })
    .order('sort_order', { ascending: true });

  if (error) throw error;

  const filtered = skills.filter((s) => {
    const hasLesson = s.foundation_lesson && Object.keys(s.foundation_lesson).length > 0;
    if (hasLesson) return false;
    if (args.exam === 'gat') return s.exam_id === GAT_EXAM_ID;
    if (args.exam === 'step') return s.exam_id === STEP_EXAM_ID;
    return true;
  });

  const chunk = filtered.slice(0, args.count);
  console.log(`Found ${filtered.length} skills needing foundation_lesson; processing ${chunk.length}...`);

  for (const skill of chunk) {
    const isStep = skill.exam_id === STEP_EXAM_ID;
    const isGat = skill.exam_id === GAT_EXAM_ID;
    const gatNotationRule = isGat
      ? '\n- GAT Arabic notation rule: Use Arabic-Indic digits (٠-٩) and Arabic math variables (س، ص، ع) in all Arabic text, examples, and SVG labels, and include dir="rtl" direction="rtl" on <svg>.'
      : '';
    const prompt = `
You are an expert Saudi Qiyas (ETEC) curriculum architect for ${isStep ? 'STEP English Exam' : 'Qudurat (GAT) Exam'}.
Create a concise, high-impact foundation lesson JSON for the skill:
- slug: "${skill.slug}"
- title: "${skill.title_ar}"
- axis: "${skill.axis_ar}"

Return STRICT JSON with this shape:
{
  "golden_rule_ar": "concise rule in Arabic (include exact English term when STEP/math)",
  "steps_ar": ["step 1", "step 2", "step 3"],
  "exam_trap_ar": "most common Qiyas trap and how to avoid it",
  "example": {
    "stem": "original practice problem",
    "options": { "A": "...", "B": "...", "C": "...", "D": "..." },
    "correct": "A",
    "systematic_solution_ar": "clear step-by-step solution",
    "quick_trick_ar": "fast shortcut under 25 seconds"
  },
  "needs_svg": true,
  "svg_markup": "<svg viewBox=\\"0 0 400 220\\" width=\\"400\\" height=\\"220\\" xmlns=\\"http://www.w3.org/2000/svg\\"${isGat ? ' dir=\\"rtl\\" direction=\\"rtl\\"' : ''}><rect width=\\"400\\" height=\\"220\\" fill=\\"#FFFFFF\\"/><g id=\\"base-layer\\">...</g><g id=\\"hint-layer\\">...</g></svg>"
}
Rules:
- Only set needs_svg=true and provide svg_markup for geometry, graphs, charts, or visual diagrams; otherwise set needs_svg=false and svg_markup="".
- When svg_markup is provided, use #090D16 for main strokes, #1D4ED8 for helper/dimension lines, #059669 for highlighted solution area, and place solution hints inside <g id="hint-layer">.${gatNotationRule}
`;
    const lesson = await callGeminiJson(prompt);
    let diagramRelPath = null;

    if (lesson.needs_svg && lesson.svg_markup && lesson.svg_markup.includes('<svg')) {
      const svgContent = isGat && !isStep ? formatGatSvgMarkup(lesson.svg_markup) : lesson.svg_markup;
      const relKey = `foundation/svg/${skill.slug}.svg`;
      fs.writeFileSync(path.resolve('scripts/factory-out/svg', `${skill.slug}.svg`), svgContent, 'utf8');
      diagramRelPath = await uploadSvgToR2(relKey, svgContent);
    }

    const fmtGatText = (v) => (isGat && !isStep && typeof v === 'string' ? formatGatArabicNotation(v) : v);
    const formattedExample = lesson.example
      ? {
          ...lesson.example,
          stem: fmtGatText(lesson.example.stem),
          options: lesson.example.options
            ? Object.fromEntries(
                Object.entries(lesson.example.options).map(([k, val]) => [k, fmtGatText(val)])
              )
            : lesson.example.options,
          systematic_solution_ar: fmtGatText(lesson.example.systematic_solution_ar),
          quick_trick_ar: fmtGatText(lesson.example.quick_trick_ar),
        }
      : null;

    const payloadLesson = {
      golden_rule_ar: fmtGatText(lesson.golden_rule_ar),
      steps_ar: (lesson.steps_ar || []).map((s) => fmtGatText(s)),
      exam_trap_ar: fmtGatText(lesson.exam_trap_ar),
      example: formattedExample,
    };

    const { error: updErr } = await supabase
      .from('skills')
      .update({
        foundation_lesson: payloadLesson,
        diagram_rel_path: diagramRelPath,
      })
      .eq('id', skill.id);

    if (updErr) throw updErr;
    console.log(`Updated skill: ${skill.slug} (diagram: ${diagramRelPath || 'none'})`);
    await sleep(350);
  }
}

/**
 * Builds a complete SKILL_WEIGHTS map covering every `skill_id` across all
 * sections in `pool` without excluding any micro-skill.
 */
function buildSkillWeightsMap(pool, sectionsById) {
  const skillsBySection = new Map();
  for (const s of pool) {
    const list = skillsBySection.get(s.section_id) || [];
    list.push(s);
    skillsBySection.set(s.section_id, list);
  }

  const weights = {};
  for (const [sectionId, secSkills] of skillsBySection.entries()) {
    const sec = sectionsById.get(sectionId);
    const sectionWeight =
      sec && Number(sec.weight) > 0 ? Number(sec.weight) : 1;
    const perSkillWeight = Math.max(0.01, sectionWeight / Math.max(1, secSkills.length));
    for (const sk of secSkills) {
      weights[sk.id] = perSkillWeight;
    }
  }

  // Safety guarantee: ensure every skill_id in pool has a positive weight
  for (const sk of pool) {
    if (!(sk.id in weights) || !(weights[sk.id] > 0)) {
      weights[sk.id] = 1;
    }
  }
  return weights;
}

/**
 * Selects `toAsk` skills for the next generation chunk.
 * In `--balanced-skills` mode, computes `gap = targetCount - currentCount` for
 * every micro-skill inside its section and prioritizes the most under-represented skills.
 */
function selectSkillsForBatch(pool, toAsk, insertedTotal, args, skillStats) {
  if (!args.balancedSkills || pool.length <= 1) {
    return Array.from({ length: toAsk }, (_, i) => pool[(insertedTotal + i) % pool.length]);
  }

  const chosen = [];
  const tempCountBySkill = new Map(skillStats.currentCountBySkill);

  for (let i = 0; i < toAsk; i++) {
    let bestSkill = pool[0];
    let bestGap = -Infinity;
    let bestCount = Infinity;

    for (const sk of pool) {
      const currentCount = tempCountBySkill.get(sk.id) ?? 0;
      const targetCount = skillStats.targetCountBySkill.get(sk.id) ?? 1;
      const gap = targetCount - currentCount;

      if (
        gap > bestGap ||
        (gap === bestGap && currentCount < bestCount)
      ) {
        bestGap = gap;
        bestCount = currentCount;
        bestSkill = sk;
      }
    }

    chosen.push(bestSkill);
    tempCountBySkill.set(bestSkill.id, (tempCountBySkill.get(bestSkill.id) ?? 0) + 1);
  }

  return chosen;
}

async function runQuestionsMode(args) {
  let skillsQuery = supabase
    .from('skills')
    .select('id, exam_id, section_id, slug, title_ar, axis_ar, target_time_sec, sort_order');

  if (args.skillId) {
    skillsQuery = skillsQuery.eq('id', args.skillId);
  } else {
    skillsQuery = skillsQuery.not('axis_ar', 'is', null);
  }

  const { data: skills, error } = await skillsQuery.order('sort_order', { ascending: true });

  if (error) throw error;

  const pool = skills.filter((s) => {
    if (args.skillId) return s.id === args.skillId;
    if (args.exam === 'gat') return s.exam_id === GAT_EXAM_ID;
    if (args.exam === 'step') return s.exam_id === STEP_EXAM_ID;
    return true;
  });

  if (pool.length === 0) throw new Error('No skills matched filter');

  const poolSkillIds = pool.map((s) => s.id);

  // Load section weights + current active question counts per skill_id for balanced gap calculation
  const [{ data: sectionsData }, { data: existingQuestions }, { data: existingHashes }] =
    await Promise.all([
      supabase.from('sections').select('id, exam_id, slug, title_ar, weight'),
      supabase
        .from('questions')
        .select('skill_id')
        .in('skill_id', poolSkillIds)
        .eq('lifecycle_status', 'active')
        .limit(50000),
      supabase
        .from('questions')
        .select('content_hash')
        .not('content_hash', 'is', null)
        .limit(50000),
    ]);

  const sectionsById = new Map((sectionsData || []).map((sec) => [sec.id, sec]));
  const SKILL_WEIGHTS = buildSkillWeightsMap(pool, sectionsById);

  const currentCountBySkill = new Map(pool.map((s) => [s.id, 0]));
  for (const row of existingQuestions || []) {
    if (currentCountBySkill.has(row.skill_id)) {
      currentCountBySkill.set(row.skill_id, (currentCountBySkill.get(row.skill_id) ?? 0) + 1);
    }
  }

  const totalExisting = Array.from(currentCountBySkill.values()).reduce((a, b) => a + b, 0);
  const projectedTotal = totalExisting + args.count;
  const totalWeight = pool.reduce((sum, s) => sum + (SKILL_WEIGHTS[s.id] || 1), 0) || pool.length;

  const targetCountBySkill = new Map();
  for (const s of pool) {
    const share = (SKILL_WEIGHTS[s.id] || 1) / totalWeight;
    targetCountBySkill.set(s.id, Math.max(1, Math.round(projectedTotal * share)));
  }

  const skillStats = { currentCountBySkill, targetCountBySkill };

  if (args.balancedSkills) {
    console.log(
      `Balanced mode active across ${pool.length} skills (SKILL_WEIGHTS mapped for 100% of skills).`
    );
  } else if (args.skillId) {
    console.log(`Single-skill mode active for skill_id=${args.skillId} (${pool[0].slug}).`);
  }

  const seenHashes = new Set((existingHashes || []).map((r) => r.content_hash));

  const perChunk = Math.min(6, args.count);
  let insertedTotal = 0;
  const optionsCycle = ['A', 'B', 'C', 'D'];
  const diffCycle = [1, 2, 2, 3];

  while (insertedTotal < args.count) {
    const toAsk = Math.min(perChunk, args.count - insertedTotal);
    const chosenSkills = selectSkillsForBatch(pool, toAsk, insertedTotal, args, skillStats);

    const prompt = `
Generate ${toAsk} 100% original Saudi Qiyas (ETEC) practice questions simulating modern 2026/2027 question patterns without copying any copyrighted textbook verbatim.
Distribute answers evenly across A, B, C, D and difficulty_level across 1 (easy), 2 (medium), 3 (hard).
CRITICAL ALIGNMENT RULE: Each question's stem_ar, all four options (option_a..option_d), and explanation_ar MUST strictly test and match the exact assigned skill_title_ar and axis_ar for that skill_index.

Target skills list:
${JSON.stringify(chosenSkills.map((s, idx) => ({
  index: idx,
  skill_id: s.id,
  exam_id: s.exam_id,
  section_id: s.section_id,
  slug: s.slug,
  skill_title_ar: s.title_ar,
  axis_ar: s.axis_ar,
  target_time_sec: s.target_time_sec || 50,
  required_option: optionsCycle[(insertedTotal + idx) % 4],
  required_difficulty: diffCycle[(insertedTotal + idx) % 4]
})), null, 2)}

Return STRICT JSON array of ${toAsk} items:
[
  {
    "skill_index": 0,
    "question_type": "mcq",
    "stem_ar": "question stem (for STEP questions, keep English stem/passage clear and isolate English properly)",
    "passage_text": "null or passage string for reading comprehension questions",
    "evidence_quote": "null or exact quote inside passage_text proving the answer",
    "option_a": "...",
    "option_b": "...",
    "option_c": "...",
    "option_d": "...",
    "correct_option": "A",
    "difficulty_level": 2,
    "explanation_ar": "clear step-by-step Arabic explanation",
    "quick_trick_ar": "fast mental shortcut or rule",
    "distractor_explanations": {
      "A": "why A is right or why it is a trap",
      "B": "why B is right or why it is a trap",
      "C": "why C is right or why it is a trap",
      "D": "why D is right or why it is a trap"
    },
    "needs_svg": false,
    "svg_markup": ""
  }
]
Rules:
- Only set needs_svg=true and generate svg_markup (<svg viewBox="0 0 400 220" ...>) when the question genuinely depends on a geometry figure, angle/triangle/circle, or statistical chart/graph.
- Inside svg_markup, put base drawing in <g id="base-layer"> and solution highlights/helper lines in <g id="hint-layer">.
- For GAT (exam_id="${GAT_EXAM_ID}") items and SVGs ONLY: use Arabic-Indic digits (٠-٩), Arabic math variables (س، ص، ع), and dir="rtl" direction="rtl" on <svg>.
- For STEP (exam_id="${STEP_EXAM_ID}") items: keep standard English digits, variables, and LTR formatting completely unchanged.
- Never leave explanation_ar or quick_trick_ar empty.
`;

    const items = await callGeminiJson(prompt);
    if (!Array.isArray(items)) continue;

    const rowsToInsert = [];

    for (const item of items) {
      const skillObj = chosenSkills[item.skill_index] || chosenSkills[0];
      const isGat = skillObj.exam_id === GAT_EXAM_ID && skillObj.exam_id !== STEP_EXAM_ID;
      const fmtGat = (v) => (isGat ? formatGatArabicNotation(v) : v);

      const stem = fmtGat(String(item.stem_ar || '').trim());
      const optA = fmtGat(String(item.option_a || '').trim());
      const optB = fmtGat(String(item.option_b || '').trim());
      const optC = fmtGat(String(item.option_c || '').trim());
      const optD = fmtGat(String(item.option_d || '').trim());
      const explanationAr = fmtGat(String(item.explanation_ar || '').trim());

      if (!stem || !optA || !optB || !optC || !optD || !explanationAr) {
        continue;
      }

      const normKey = `${skillObj.id}|${stem}|${optA}`;
      const contentHash = sha256Hex(normKey);
      if (seenHashes.has(contentHash)) continue;
      seenHashes.add(contentHash);

      let mediaRelPath = null;
      if (item.needs_svg && item.svg_markup && item.svg_markup.includes('<svg')) {
        const svgContent = isGat ? formatGatSvgMarkup(item.svg_markup) : item.svg_markup;
        const fileName = `${skillObj.slug}-${contentHash.slice(0, 10)}.svg`;
        const relKey = `questions/svg/${skillObj.slug}/${fileName}`;
        fs.mkdirSync(path.resolve('scripts/factory-out/svg', skillObj.slug), { recursive: true });
        fs.writeFileSync(path.resolve('scripts/factory-out/svg', skillObj.slug, fileName), svgContent, 'utf8');
        mediaRelPath = await uploadSvgToR2(relKey, svgContent);
      }

      const correctOpt = ['A', 'B', 'C', 'D'].includes(String(item.correct_option).toUpperCase())
        ? String(item.correct_option).toUpperCase()
        : 'A';

      const rawDistractors = item.distractor_explanations || {};
      const formattedDistractors = isGat
        ? Object.fromEntries(
            Object.entries(rawDistractors).map(([k, val]) => [
              k,
              typeof val === 'string' ? formatGatArabicNotation(val) : val,
            ])
          )
        : rawDistractors;

      rowsToInsert.push({
        exam_id: skillObj.exam_id,
        section_id: skillObj.section_id,
        skill_id: skillObj.id,
        question_type: item.question_type === 'comparison' ? 'comparison' : 'mcq',
        stem_ar: stem,
        passage_text: item.passage_text && item.passage_text !== 'null' ? String(item.passage_text) : null,
        evidence_quote: item.evidence_quote && item.evidence_quote !== 'null' ? String(item.evidence_quote) : null,
        media_rel_path: mediaRelPath,
        option_a: optA,
        option_b: optB,
        option_c: optC,
        option_d: optD,
        correct_option: correctOpt,
        difficulty_level: [1, 2, 3].includes(Number(item.difficulty_level)) ? Number(item.difficulty_level) : 2,
        target_time_sec: skillObj.target_time_sec || 50,
        explanation_ar: explanationAr,
        quick_trick_ar: fmtGat(String(item.quick_trick_ar || '').trim()),
        distractor_explanations: formattedDistractors,
        is_published: true,
        lifecycle_status: 'active',
        batch_label: args.batch,
        content_hash: contentHash,
      });
    }

    if (rowsToInsert.length > 0) {
      const { error: insErr } = await supabase.from('questions').insert(rowsToInsert);
      if (insErr) throw insErr;
      for (const row of rowsToInsert) {
        currentCountBySkill.set(row.skill_id, (currentCountBySkill.get(row.skill_id) ?? 0) + 1);
      }
      insertedTotal += rowsToInsert.length;
      console.log(`Inserted ${insertedTotal}/${args.count} published active questions (batch: ${args.batch})`);
    }
    await sleep(400);
  }
}

(async () => {
  const args = parseArgs(process.argv);
  if (args.mode === 'lessons') {
    await runLessonsMode(args);
  } else if (args.mode === 'questions') {
    await runQuestionsMode(args);
  } else {
    console.error('Unknown --mode. Use lessons or questions.');
    process.exit(1);
  }
  console.log('Done.');
})().catch((err) => {
  console.error(err);
  process.exit(1);
});





