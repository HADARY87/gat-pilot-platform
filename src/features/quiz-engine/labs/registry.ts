import { TAHSILI_MATH_LABS } from './tahsiliMathLabs';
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

const LAB_ALIAS_INDEX = new Map<string, LabSkillDefinition>();
const LAB_NORMALIZED_ALIASES: Array<{ key: string; rawKey: string; lab: LabSkillDefinition }> = [];

for (const lab of TAHSILI_MATH_LABS) {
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

const PHYSICS_HINT_RE = /(^|\b)(phys|physics|optics|mirror|lens|snell)\b|فيزي|مرايا|انكسار/;

/**
 * Deterministic, zero-AI skill/concept lab registry.
 * Looks up a matching pilot Tahsili Math lab by `conceptId` or `skillId` (exact id or alias).
 * Returns `null` cleanly for unmapped skills so `ConceptLabPanel` uses its safe fallback.
 */
export function resolveSkillLab(params: {
  track?: string | null;
  conceptId?: string | null;
  skillId?: string | null;
  subject?: string | null;
}): LabSkillDefinition | null {
  const track = (params.track ?? '').trim().toLowerCase();
  // Pilot strictly scoped to Tahsili (never hijacks GAT/STEP)
  if (track && track !== 'tahsili') {
    return null;
  }

  const rawCandidates = [params.conceptId, params.skillId]
    .map((v) => (v ?? '').trim().toLowerCase())
    .filter(Boolean);

  for (const raw of rawCandidates) {
    const exact = LAB_ALIAS_INDEX.get(raw) ?? LAB_ALIAS_INDEX.get(normalizeLabToken(raw));
    if (exact) return exact;
  }

  // Prevent math coordinate reflection aliases (reflection / انعكاس) from matching physics optics
  const isPhysicsContext = PHYSICS_HINT_RE.test(
    normalizeLabToken(`${params.subject ?? ''} ${params.conceptId ?? ''} ${params.skillId ?? ''}`)
  );

  for (const raw of rawCandidates) {
    const norm = normalizeLabToken(raw);
    for (const entry of LAB_NORMALIZED_ALIASES) {
      if (isPhysicsContext && entry.lab.subject === 'math') continue;
      if (norm.includes(entry.key) || raw.includes(entry.rawKey)) {
        return entry.lab;
      }
    }
  }

  return null;
}

export const REGISTERED_SKILL_LABS: readonly LabSkillDefinition[] = TAHSILI_MATH_LABS;
