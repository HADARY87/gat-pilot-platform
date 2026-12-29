import { GAT_SKILL_LABS } from './gatLabs';
import { STEP_SKILL_LABS } from './stepLabs';
import { TAHSILI_BIOLOGY_LABS } from './tahsiliBiologyLabs';
import { TAHSILI_CHEMISTRY_LABS } from './tahsiliChemistryLabs';
import { TAHSILI_MATH_EXTRA_LABS } from './tahsiliMathExtraLabs';
import { TAHSILI_MATH_LABS } from './tahsiliMathLabs';
import { TAHSILI_PHYSICS_LABS } from './tahsiliPhysicsLabs';
import type { LabSkillDefinition } from './types';

function normalizeLabToken(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[\s_-]+/g, ' ')
    .trim();
}

export const REGISTERED_SKILL_LABS: readonly LabSkillDefinition[] = [
  ...TAHSILI_MATH_LABS,
  ...TAHSILI_MATH_EXTRA_LABS,
  ...TAHSILI_PHYSICS_LABS,
  ...TAHSILI_CHEMISTRY_LABS,
  ...TAHSILI_BIOLOGY_LABS,
  ...GAT_SKILL_LABS,
  ...STEP_SKILL_LABS,
];

const LAB_ALIAS_INDEX = new Map<string, LabSkillDefinition>();
const LAB_NORMALIZED_ALIASES: Array<{ key: string; rawKey: string; lab: LabSkillDefinition }> = [];

for (const lab of REGISTERED_SKILL_LABS) {
  const rawId = lab.id.trim().toLowerCase();
  const normId = normalizeLabToken(lab.id);
  LAB_ALIAS_INDEX.set(rawId, lab);
  LAB_ALIAS_INDEX.set(normId, lab);
  LAB_NORMALIZED_ALIASES.push({ key: normId, rawKey: rawId, lab });

  for (const alias of lab.aliases) {
    const rawAlias = alias.trim().toLowerCase();
    const normAlias = normalizeLabToken(alias);
    LAB_ALIAS_INDEX.set(rawAlias, lab);
    LAB_ALIAS_INDEX.set(normAlias, lab);
    if (normAlias.length >= 4) {
      LAB_NORMALIZED_ALIASES.push({ key: normAlias, rawKey: rawAlias, lab });
    }
  }
}

// Prioritize longest (most specific) aliases so specific concepts never get shadowed
LAB_NORMALIZED_ALIASES.sort((a, b) => b.key.length - a.key.length);

const UNSUPPORTED_SUBJECT_HINT_RE =
  /(^|\b)(chem|chemistry|bio|biology)\b|كيمي|احياء|علوم البيئه|خليه|وراثه|انزيم/;

/**
 * Deterministic, zero-AI, 100% question-decoupled skill/concept lab registry.
 * Keys strictly off immutable curriculum identity (`track`, `conceptId`, `skillSlug`,
 * `skillTitle`, `skillId`, `subject`) — never reads `question_id`, `stem_ar`, or distractors.
 * Supports Tahsili Math (22 labs) and Tahsili Physics (32 labs covering all live slugs).
 */
export function resolveSkillLab(params: {
  track?: string | null;
  conceptId?: string | null;
  skillId?: string | null;
  skillTitle?: string | null;
  skillSlug?: string | null;
  subject?: string | null;
}): LabSkillDefinition | null {
  const track = (params.track ?? '').trim().toLowerCase();
  if (track && track !== 'tahsili') {
    return null;
  }

  const contextStr = normalizeLabToken(
    `${params.subject ?? ''} ${params.conceptId ?? ''} ${params.skillSlug ?? ''} ${params.skillTitle ?? ''} ${params.skillId ?? ''}`
  );
  if (UNSUPPORTED_SUBJECT_HINT_RE.test(contextStr)) {
    return null;
  }

  const rawCandidates = [
    params.skillSlug,
    params.conceptId,
    params.skillTitle,
    params.skillId,
  ]
    .map((v) => (v ?? '').trim().toLowerCase())
    .filter(Boolean);

  // 1) Exact match against skillSlug / conceptId / skillTitle / skillId
  for (const raw of rawCandidates) {
    const exact = LAB_ALIAS_INDEX.get(raw) ?? LAB_ALIAS_INDEX.get(normalizeLabToken(raw));
    if (exact) return exact;
  }

  // 2) Substring alias match against immutable skill/concept metadata
  for (const raw of rawCandidates) {
    const norm = normalizeLabToken(raw);
    for (const entry of LAB_NORMALIZED_ALIASES) {
      if (norm.includes(entry.key) || raw.includes(entry.rawKey)) {
        return entry.lab;
      }
    }
  }

  return null;
}
