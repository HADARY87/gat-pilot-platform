import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CONCEPTS_PATH = path.join(__dirname, "concepts_map.json");
const concepts = JSON.parse(fs.readFileSync(CONCEPTS_PATH, "utf8").replace(/^\uFEFF/, ""));
const conceptById = new Map(concepts.map((c) => [c.id, c]));

const SUBJECTS = ["math", "physics", "chemistry", "biology"];
const GRADE_WEIGHTS = { 10: 0.2, 11: 0.3, 12: 0.5 };
const VALID_MODES = new Set(["recall", "compare", "apply", "trap"]);

function normalizeText(str) {
  return String(str || "").trim().replace(/\s+/g, " ").toLowerCase();
}

function computeContentHash(q) {
  const payload = [
    q.concept_id,
    normalizeText(q.stem),
    ...(Array.isArray(q.options) ? q.options.map(normalizeText) : []),
  ].join("|");
  return crypto.createHash("sha256").update(payload, "utf8").digest("hex").slice(0, 24);
}

function hasBalancedKatex(text) {
  if (!text) return true;
  const unescaped = String(text).replace(/\\\$/g, "");
  return ((unescaped.match(/\$/g) || []).length % 2) === 0;
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- Retained for the offline factory; not wired to a CLI.
function buildQuotaPlan(totalQuestions) {
  const perSubject = Math.floor(totalQuestions / 4);
  const plan = [];
  const summary = { total: 0, bySubject: {}, byGrade: { 10: 0, 11: 0, 12: 0 } };

  for (const subject of SUBJECTS) {
    summary.bySubject[subject] = 0;
    for (const grade of [10, 11, 12]) {
      const target = Math.round(perSubject * GRADE_WEIGHTS[grade]);
      const group = concepts.filter((c) => c.subject === subject && c.grade_level === grade);
      const base = Math.floor(target / group.length);
      let rem = target % group.length;

      for (const c of group) {
        const quota = base + (rem > 0 ? 1 : 0);
        if (rem > 0) rem--;
        if (quota > 0) {
          plan.push({
            concept_id: c.id,
            subject: c.subject,
            grade_level: c.grade_level,
            title_ar: c.title_ar,
            quota,
          });
          summary.total += quota;
          summary.bySubject[subject] += quota;
          summary.byGrade[grade] += quota;
        }
      }
    }
  }

  const outPath = path.join(__dirname, "quota_plan.json");
  fs.writeFileSync(outPath, JSON.stringify({ summary, plan }, null, 2), "utf8");
  console.log("Tahsili quota plan saved:", outPath);
  console.table(summary.bySubject);
  console.table(summary.byGrade);
  console.log("Total planned questions:", summary.total);
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- Retained for the offline factory; not wired to a CLI.
function validateBatch(inputPath) {
  const raw = JSON.parse(fs.readFileSync(inputPath, "utf8").replace(/^\uFEFF/, ""));
  const items = Array.isArray(raw) ? raw : raw.questions || [];
  const seenHashes = new Set();
  const errors = [];
  const clean = [];

  const arabicIndicRegex = /[\u0660-\u0669]/;
  const visualTriggerRegex = /(الشكل المجاور|الرسم البياني|الشكل المقابل|الدائرة المجاورة|الجدول المجاور|الشكل أدناه)/;

  items.forEach((q, idx) => {
    const tag = `Item[${idx}]`;
    const concept = conceptById.get(q.concept_id);
    if (!concept) errors.push(`${tag}: unknown concept_id "${q.concept_id}"`);
    if (!q.stem || String(q.stem).trim().length < 8) errors.push(`${tag}: stem too short`);
    if (!Array.isArray(q.options) || q.options.length !== 4) errors.push(`${tag}: must have exactly 4 options`);
    if (typeof q.correct_index !== "number" || q.correct_index < 0 || q.correct_index > 3) {
      errors.push(`${tag}: invalid correct_index`);
    }
    if (!VALID_MODES.has(q.cognitive_mode)) errors.push(`${tag}: invalid cognitive_mode "${q.cognitive_mode}"`);
    if (!q.trigger_hint || !q.core_solution) errors.push(`${tag}: missing trigger_hint or core_solution`);
    if (!q.distractor_map || typeof q.distractor_map !== "object") errors.push(`${tag}: missing distractor_map`);

    const textFields = [q.stem, q.trigger_hint, q.core_solution, ...(q.options || [])];

    // بوابة 1: منع الأرقام العربية الهندية (التحصيلي أرقام إنجليزية فقط)
    if (textFields.some((f) => arabicIndicRegex.test(String(f || "")))) {
      errors.push(`${tag}: Arabic-Indic digits (٠-٩) found; Tahsili requires English digits (0-9)`);
    }

    // بوابة 2: منع إهمال الرسومات
    if (visualTriggerRegex.test(String(q.stem || "")) && !q.diagram_svg && !q.diagram_url) {
      errors.push(`${tag}: visual stem requires diagram_svg or diagram_url`);
    }

    // بوابة 3: سلامة KaTeX
    if (textFields.some((f) => !hasBalancedKatex(f))) {
      errors.push(`${tag}: unbalanced KaTeX '$' delimiter`);
    }

    // بوابة 4: منع التكرار
    const hash = computeContentHash(q);
    if (seenHashes.has(hash)) {
      errors.push(`${tag}: duplicate question detected (${hash})`);
    } else {
      seenHashes.add(hash);
    }

    if (concept) {
      clean.push({
        ...q,
        subject: concept.subject,
        grade_level: concept.grade_level,
        content_hash: hash,
      });
    }
  });

  if (errors.length > 0) {
    console.error(`Validation FAILED (${errors.length} issues):`);
    errors.slice(0, 20).forEach((e) => console.error(" -", e));
    process.exit(1);
  }

  console.log(`Validation PASSED: ${clean.length} clean Tahsili questions, 0 duplicates, 0 digit/diagram/KaTeX errors.`);
  return clean;
}

function sqlEsc(val) {
  if (val === null || val === undefined) return "NULL";
  return "'" + String(val).replace(/'/g, "''") + "'";
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- Retained for the offline factory; not wired to a CLI.
function exportToSql(questions, batchId) {
  const optionLetters = ["A", "B", "C", "D"];
  const lines = [
    "BEGIN;",
    "-- Auto-generated Tahsili pilot seed aligned with public.questions actual columns",
    `-- Batch: ${batchId}`,
    `WITH ref_skill AS (SELECT id, section_id FROM public.skills ORDER BY id LIMIT 1),`,
    `ref_section AS (SELECT id, exam_id FROM public.sections WHERE id = (SELECT section_id FROM ref_skill) LIMIT 1),`,
    `ref_exam AS (SELECT COALESCE((SELECT id FROM public.exams WHERE lower(slug) LIKE '%tahsili%' LIMIT 1), (SELECT exam_id FROM ref_section), (SELECT id FROM public.exams ORDER BY id LIMIT 1)) AS id)`
  ];

  for (const q of questions) {
    const opts = Array.isArray(q.options) ? q.options : ["", "", "", ""];
    const correctOption = optionLetters[q.correct_index] || "A";
    const questionType = q.cognitive_mode === "compare" ? "comparison" : "mcq";
    const difficultyLevel = Math.min(5, Math.max(1, Number(q.difficulty_level || (q.cognitive_mode === "trap" ? 4 : 3))));
    const targetTimeSec = Math.max(15, Number(q.target_time_sec || (q.diagram_svg || q.diagram_url ? 75 : 60)));
    const distractorJson = JSON.stringify(q.distractor_map || {});
    const explanationAr = q.core_solution || q.trigger_hint || "";

    lines.push(
      `INSERT INTO public.questions (` +
      `exam_id, section_id, skill_id, subject, grade_level, concept_id, cognitive_mode, question_type, difficulty_level, target_time_sec, ` +
      `stem_ar, option_a, option_b, option_c, option_d, correct_option, explanation_ar, trigger_hint, core_solution, distractor_map, diagram_svg, diagram_url, batch_id, is_active, content_hash` +
      `) SELECT ` +
      `(SELECT id FROM ref_exam), (SELECT section_id FROM ref_skill), (SELECT id FROM ref_skill), ` +
      `${sqlEsc(q.subject)}, ${q.grade_level}, ${sqlEsc(q.concept_id)}, ${sqlEsc(q.cognitive_mode)}, ${sqlEsc(questionType)}, ${difficultyLevel}, ${targetTimeSec}, ` +
      `${sqlEsc(q.stem)}, ${sqlEsc(opts[0] || "")}, ${sqlEsc(opts[1] || "")}, ${sqlEsc(opts[2] || "")}, ${sqlEsc(opts[3] || "")}, ` +
      `${sqlEsc(correctOption)}, ${sqlEsc(explanationAr)}, ${sqlEsc(q.trigger_hint)}, ${sqlEsc(q.core_solution)}, ` +
      `${sqlEsc(distractorJson)}::jsonb, ${sqlEsc(q.diagram_svg || null)}, ${sqlEsc(q.diagram_url || null)}, ${sqlEsc(batchId)}, true, ${sqlEsc(q.content_hash)} ` +
      `ON CONFLICT DO NOTHING;`
    );
  }

  lines.push("COMMIT;");
  return lines.join("\n") + "\n";
}
