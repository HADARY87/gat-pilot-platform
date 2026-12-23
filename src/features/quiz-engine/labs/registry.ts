import { TAHSILI_MATH_LABS } from './tahsiliMathLabs';
import type { LabSkillDefinition } from './types';

const LAB_ALIAS_INDEX = new Map<string, LabSkillDefinition>();

for (const lab of TAHSILI_MATH_LABS) {
  LAB_ALIAS_INDEX.set(lab.id.toLowerCase(), lab);
  for (const alias of lab.aliases) {
    LAB_ALIAS_INDEX.set(alias.trim().toLowerCase(), lab);
  }
}

/**
 * Deterministic, zero-AI skill/concept lab registry.
 * Looks up a matching pilot Tahsili Math lab by `conceptId` or `skillId` (exact id or alias).
 * Returns `null` cleanly for unmapped skills so `ConceptLabPanel` uses its safe fallback.
 */
export function resolveSkillLab(params: {
  track?: string | null;
  conceptId?: string | null;
  skillId?: string | null;
}): LabSkillDefinition | null {
  const track = (params.track ?? '').trim().toLowerCase();
  // Pilot strictly scoped to Tahsili (never hijacks GAT/STEP)
  if (track && track !== 'tahsili') {
    return null;
  }

  const candidates = [params.conceptId, params.skillId]
    .map((v) => (v ?? '').trim().toLowerCase())
    .filter(Boolean);

  for (const cand of candidates) {
    const exact = LAB_ALIAS_INDEX.get(cand);
    if (exact) return exact;
  }

  for (const cand of candidates) {
    for (const [alias, lab] of LAB_ALIAS_INDEX.entries()) {
      if (alias.length >= 4 && cand.includes(alias)) {
        return lab;
      }
    }
  }

  return null;
}

export const REGISTERED_SKILL_LABS: readonly LabSkillDefinition[] = TAHSILI_MATH_LABS;
