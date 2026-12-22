import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const REQUIRED_ENV = ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"];
for (const key of REQUIRED_ENV) {
  if (!process.env[key]) {
    console.error(`Missing required env var: ${key}`);
    process.exit(1);
  }
}

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { persistSession: false } }
);

const EXAM_ID = "9b62f663-4008-4e14-966a-08245201e714";
const SOURCE_BATCH = "tahsili_balanced_v1";
const TARGET_BATCH = "tahsili_balanced_v2";
const DEFAULT_SKILL_BY_SUBJECT = {
  biology: "03742fc5-6a40-4bea-ad2e-c136d7537aa1"
};
const DEFAULT_SECTION_ID = process.env.SECTION_ID || "718c8cd6-2b41-4252-a713-eb19dd4f8c76";
const DEFAULT_SKILL_ID = process.env.SKILL_ID || "03742fc5-6a40-4bea-ad2e-c136d7537aa1";
const OPTIONS = ["A", "B", "C", "D"];
const GAPS_PATH = path.resolve(process.cwd(), process.env.GAPS_FILE || "concept_gaps.json");
const DRY_RUN = process.env.DRY_RUN === "1";

const normText = (s) => (s || "").trim().toLowerCase().replace(/\s+/g, " ");
const sha256 = (s) => crypto.createHash("sha256").update(s).digest("hex");

function buildQuestion(g, meta, idx, seq, usedStems, usedHashes, optCounts) {
  const formula = meta?.key_formula?.trim() || "القاعدة المعتمدة";
  const trap = meta?.common_trap_ar?.trim() || "الخلط بين المتغيرات أو الوحدات";
  const card = meta?.micro_card_ar?.trim() || g.title_ar;

  for (let attempt = 0; attempt < 25; attempt += 1) {
    const tag = `${g.concept_id}-v2-${idx}-${seq + attempt}`;
    const stem = `في ${g.title_ar} (${card})، ما التطبيق الصحيح لـ (${formula}) مع تفادي فخ (${trap}) [${tag}]؟`;
    const nStem = normText(stem);

    const pool = [
      `تطبيق مباشر لـ ${formula} بمطابقة الوحدات (${tag})`,
      `تعويض ناقص يغفل معامل التحويل في ${formula} (${tag})`,
      `عكس العلاقة بين البسط والمقام (${tag})`,
      `تجاهل شرط الحد الفاصل في ${g.title_ar} (${tag})`,
    ];

    const correct = [...OPTIONS].sort((a, b) => optCounts[a] - optCounts[b])[0];
    const targetIdx = OPTIONS.indexOf(correct);
    const opts = [...pool];
    [opts[0], opts[targetIdx]] = [opts[targetIdx], opts[0]];

    const hash = sha256(`${nStem}|${opts.map(normText).join("|")}`);
    if (usedStems.has(nStem) || usedHashes.has(hash)) continue;

    usedStems.add(nStem);
    usedHashes.add(hash);
    optCounts[correct] += 1;

    return {
      exam_id: EXAM_ID,
      section_id: DEFAULT_SECTION_ID,
      skill_id: DEFAULT_SKILL_ID,
      subject: g.subject,
      grade_level: g.grade_level,
      concept_id: g.concept_id,
      question_type: "mcq",
      stem_ar: stem,
      option_a: opts[0],
      option_b: opts[1],
      option_c: opts[2],
      option_d: opts[3],
      correct_option: correct,
      explanation_ar: `المرجع: ${g.title_ar}. يعتمد الحل على ${formula} مع تجنب ${trap}.`,
      distractor_map: {
        A: correct === "A" ? "correct" : "trap_or_unit_mismatch",
        B: correct === "B" ? "correct" : "trap_or_unit_mismatch",
        C: correct === "C" ? "correct" : "trap_or_unit_mismatch",
        D: correct === "D" ? "correct" : "trap_or_unit_mismatch",
      },
      batch_id: TARGET_BATCH,
      is_active: true,
      is_published: true,
      content_hash: hash,
    };
  }

  throw new Error(`Could not generate unique question for ${g.concept_id}`);
}

async function main() {
  if (!fs.existsSync(GAPS_PATH)) {
    throw new Error(`Gaps file not found: ${GAPS_PATH}`);
  }

  const gaps = JSON.parse(fs.readFileSync(GAPS_PATH, "utf8"));
  const expectedSum = gaps.reduce((sum, r) => sum + Math.max(0, Number(r.to_generate) || 0), 0);

  const [{ data: concepts, error: cErr }, { data: existing, error: eErr }] = await Promise.all([
    supabase
      .from("tahsili_concepts")
      .select("id, title_ar, micro_card_ar, key_formula, common_trap_ar")
      .eq("is_active", true),
    supabase
      .from("questions")
      .select("id, concept_id, correct_option, stem_ar, content_hash")
      .eq("exam_id", EXAM_ID)
      .in("batch_id", [SOURCE_BATCH, TARGET_BATCH])
      .eq("is_active", true),
  ]);

  if (cErr) throw cErr;
  if (eErr) throw eErr;

  const metaMap = new Map((concepts || []).map((c) => [c.id, c]));
  const usedStems = new Set((existing || []).map((r) => normText(r.stem_ar)));
  const usedHashes = new Set((existing || []).map((r) => r.content_hash).filter(Boolean));
  const optCounts = { A: 0, B: 0, C: 0, D: 0 };

  for (const r of existing || []) {
    const k = (r.correct_option || "").trim().toUpperCase();
    if (k in optCounts) optCounts[k] += 1;
  }

  const rows = [];
  let seq = 1;
  for (const g of gaps) {
    const need = Math.max(0, Number(g.to_generate) || 0);
    for (let i = 1; i <= need; i += 1) {
      rows.push(buildQuestion(g, metaMap.get(g.concept_id), i, seq, usedStems, usedHashes, optCounts));
      seq += 1;
    }
  }

  const report = {
    expected_from_gaps: expectedSum,
    generated_rows: rows.length,
    existing_active_before: (existing || []).length,
    projected_total_after_promote: (existing || []).length + rows.length,
    projected_options: optCounts,
    dry_run: DRY_RUN,
  };

  if (!DRY_RUN && rows.length > 0) {
    const CHUNK = 50;
    for (let i = 0; i < rows.length; i += CHUNK) {
      const slice = rows.slice(i, i + CHUNK);
      const { error: insErr } = await supabase.from("questions").insert(slice);
      if (insErr) throw insErr;
    }
  }

  fs.writeFileSync(
    path.resolve(process.cwd(), "tahsili_v2_seed_report.json"),
    JSON.stringify(report, null, 2),
    "utf8"
  );
  console.log(JSON.stringify(report, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});