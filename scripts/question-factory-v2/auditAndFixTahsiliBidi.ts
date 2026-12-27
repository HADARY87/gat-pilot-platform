import { PROTECTED_QUESTION_IDS } from './auditAndFixPhysicsDiagrams';

const BARE_LATIN_EQ_RE =
  /(?<![A-Za-z0-9\\])((?:[0-9]+\s*\/\s*)?[A-Za-z][A-Za-z0-9_⁰¹²³⁴⁵⁶⁷⁸⁹]*(?:\s*[+\-−–×÷*/]\s*(?:[0-9]+(?:[.,][0-9]+)?|[A-Za-z][A-Za-z0-9_⁰¹²³⁴⁵⁶⁷⁸⁹]*|\s*\/\s*[A-Za-z][A-Za-z0-9_]*)){0,3}\s*(?:=|<=|>=|≤|≥|≠|<|>)\s*[-−–+]?(?:[0-9]+(?:[.,][0-9]+)?|[A-Za-zλμΩΔ][A-Za-z0-9_⁰¹²³⁴⁵⁶⁷⁸⁹]*)(?:\s*(?:[+\-−–×÷*/]|\s(?=[A-Za-zλμΩΔ]))\s*(?:[0-9]+(?:[.,][0-9]+)?|[A-Za-zλμΩΔ][A-Za-z0-9_⁰¹²³⁴⁵⁶⁷⁸⁹]*)){0,4})(?![A-Za-z0-9\\])/g;

/**
 * Wraps bare Latin equations (e.g. `f = R/2`, `v = f lambda`, `1/f = 1/do + 1/di`)
 * outside `$...$` delimiters with `$...$` so KaTeX and BiDi isolation always
 * render them strictly LTR inside RTL Arabic prose.
 */
export function normalizeBareEquationsToLatex(input: string): {
  text: string;
  replacements: number;
} {
  if (!input || !/[=≤≥≠<>]/.test(input) || !/[A-Za-z]/.test(input)) {
    return { text: input, replacements: 0 };
  }

  // Split by existing $...$ or $$...$$ segments so we never double-wrap math
  const segments = input.split(/(\$\$[\s\S]*?\$\$|\$[^$\n]+\$)/g);
  let replacements = 0;

  const updated = segments.map((seg, idx) => {
    if (idx % 2 === 1) return seg; // already inside LaTeX delimiters
    if (!/[\u0600-\u06FF]/.test(input)) return seg; // leave pure English/STEP prose untouched
    return seg.replace(BARE_LATIN_EQ_RE, (match) => {
      replacements += 1;
      return `$${match.trim()}$`;
    });
  });

  return { text: updated.join(''), replacements };
}

export interface TahsiliBidiQuestionRow {
  id: string;
  section_id?: string | null;
  stem_ar?: string | null;
  option_a?: string | null;
  option_b?: string | null;
  option_c?: string | null;
  option_d?: string | null;
  explanation_ar?: string | null;
  trigger_hint?: string | null;
  core_solution?: string | null;
}

export interface TahsiliBidiAuditReport {
  dryRun: boolean;
  questionsScanned: number;
  questionsWithBareEquations: number;
  questionsUpdated: number;
  protectedSkipped: number;
  totalReplacements: number;
  skillsScanned: number;
  skillsUpdated: number;
}

export interface TahsiliBidiAdapter {
  fetchTahsiliQuestions: () => Promise<TahsiliBidiQuestionRow[]>;
  patchQuestion: (id: string, fields: Record<string, string>) => Promise<void>;
  fetchTahsiliSkills: () => Promise<Array<{ id: string; slug: string; foundation_lesson: Record<string, unknown> | null }>>;
  patchSkillLesson: (id: string, foundationLesson: Record<string, unknown>) => Promise<void>;
}

export function createSupabaseTahsiliBidiAdapter(
  env: Record<string, string | undefined>,
  fetchImpl: typeof fetch = fetch
): TahsiliBidiAdapter {
  const url = (env.SUPABASE_URL ?? env.VITE_SUPABASE_URL ?? '').replace(/\/+$/, '');
  const key = env.SUPABASE_SERVICE_ROLE_KEY ?? '';
  if (!url || !key) {
    throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in environment (session-only, never stored in repo).');
  }
  const headers = {
    apikey: key,
    Authorization: `Bearer ${key}`,
    'Content-Type': 'application/json',
  };

  return {
    async fetchTahsiliQuestions() {
      const res = await fetchImpl(
        `${url}/rest/v1/questions?select=id,section_id,stem_ar,option_a,option_b,option_c,option_d,explanation_ar,trigger_hint,core_solution&batch_id=ilike.phys*&limit=2000`,
        { headers }
      );
      if (!res.ok) throw new Error(`Failed to fetch questions: HTTP ${res.status} ${await res.text()}`);
      return (await res.json()) as TahsiliBidiQuestionRow[];
    },
    async patchQuestion(id, fields) {
      const res = await fetchImpl(`${url}/rest/v1/questions?id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify(fields),
      });
      if (!res.ok) throw new Error(`Failed to patch question ${id}: HTTP ${res.status} ${await res.text()}`);
    },
    async fetchTahsiliSkills() {
      const res = await fetchImpl(
        `${url}/rest/v1/skills?select=id,slug,foundation_lesson&slug=ilike.tahsili-*&limit=500`,
        { headers }
      );
      if (!res.ok) throw new Error(`Failed to fetch skills: HTTP ${res.status} ${await res.text()}`);
      return (await res.json()) as Array<{ id: string; slug: string; foundation_lesson: Record<string, unknown> | null }>;
    },
    async patchSkillLesson(id, foundationLesson) {
      const res = await fetchImpl(`${url}/rest/v1/skills?id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ foundation_lesson: foundationLesson }),
      });
      if (!res.ok) throw new Error(`Failed to patch skill ${id}: HTTP ${res.status} ${await res.text()}`);
    },
  };
}

export async function runTahsiliBidiAudit(options: {
  write: boolean;
  env?: Record<string, string | undefined>;
  adapter?: TahsiliBidiAdapter;
}): Promise<TahsiliBidiAuditReport> {
  const adapter = options.adapter ?? createSupabaseTahsiliBidiAdapter(options.env ?? process.env);
  const questions = await adapter.fetchTahsiliQuestions();
  const skills = await adapter.fetchTahsiliSkills();

  let questionsWithBareEquations = 0;
  let questionsUpdated = 0;
  let protectedSkipped = 0;
  let totalReplacements = 0;

  const textFields: Array<keyof TahsiliBidiQuestionRow> = [
    'stem_ar',
    'option_a',
    'option_b',
    'option_c',
    'option_d',
    'explanation_ar',
    'trigger_hint',
    'core_solution',
  ];

  for (const q of questions) {
    if (PROTECTED_QUESTION_IDS.has(q.id)) {
      protectedSkipped += 1;
      continue;
    }
    const patch: Record<string, string> = {};
    let rowReps = 0;
    for (const f of textFields) {
      const val = q[f];
      if (typeof val !== 'string' || !val) continue;
      const { text, replacements } = normalizeBareEquationsToLatex(val);
      if (replacements > 0) {
        patch[f] = text;
        rowReps += replacements;
      }
    }
    if (rowReps > 0) {
      questionsWithBareEquations += 1;
      totalReplacements += rowReps;
      if (options.write) {
        await adapter.patchQuestion(q.id, patch);
      }
      questionsUpdated += 1;
    }
  }

  let skillsUpdated = 0;
  for (const sk of skills) {
    if (!sk.foundation_lesson || typeof sk.foundation_lesson !== 'object') continue;
    let changed = false;
    const nextLesson: Record<string, unknown> = { ...sk.foundation_lesson };
    for (const [k, v] of Object.entries(nextLesson)) {
      if (typeof v === 'string') {
        const res = normalizeBareEquationsToLatex(v);
        if (res.replacements > 0) {
          nextLesson[k] = res.text;
          changed = true;
          totalReplacements += res.replacements;
        }
      }
    }
    if (changed) {
      if (options.write) {
        await adapter.patchSkillLesson(sk.id, nextLesson);
      }
      skillsUpdated += 1;
    }
  }

  return {
    dryRun: !options.write,
    questionsScanned: questions.length,
    questionsWithBareEquations,
    questionsUpdated,
    protectedSkipped,
    totalReplacements,
    skillsScanned: skills.length,
    skillsUpdated,
  };
}
