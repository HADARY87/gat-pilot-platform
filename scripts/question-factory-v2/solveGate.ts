import type { IndependentSolver, OptionKey, QuestionCard, SolveGateResult } from './types';

const OPTION_KEYS: ReadonlyArray<OptionKey> = ['A', 'B', 'C', 'D'];

function extractFirstNumber(text: string): number | null {
  const match = text.replace(/\\text\{[^}]*\}/g, '').match(/-?\d+(?:\.\d+)?/);
  if (!match) return null;
  const n = Number.parseFloat(match[0]);
  return Number.isNaN(n) ? null : n;
}

export function recomputeNumericAnswer(card: QuestionCard): number | null {
  const spec = card.calcSpec;
  if (!spec || spec.operands.length === 0) return null;
  const [a, b] = spec.operands;
  switch (spec.formula) {
    case 'product':
      return b !== undefined ? a * b : null;
    case 'quotient':
    case 'ohm_current':
      return b !== undefined && b !== 0 ? a / b : null;
    case 'sum':
      return b !== undefined ? a + b : null;
    case 'diff':
      return b !== undefined ? a - b : null;
    case 'percentage':
      return b !== undefined ? (a * b) / 100 : null;
    case 'mirror_focal':
      return a / 2;
    case 'lens_image':
      return b !== undefined && b !== a ? (a * b) / (b - a) : null;
  }
}

function findMatchingOptions(card: QuestionCard, value: number): OptionKey[] {
  const matches: OptionKey[] = [];
  for (const key of OPTION_KEYS) {
    const parsed = extractFirstNumber(card.options[key]);
    if (parsed !== null && Math.abs(parsed - value) <= 1e-3) {
      matches.push(key);
    }
  }
  return matches;
}

/**
 * Offline deterministic fixture solver for Phase 1/Stage 2 unit tests.
 * Uses numeric recomputation when `calcSpec` is present, otherwise explicit `solverClaim`,
 * otherwise fixture key.
 */
export class DeterministicFixtureSolver implements IndependentSolver {
  readonly name = 'deterministic-fixture-solver-v2';

  async solve(card: QuestionCard): Promise<OptionKey | null> {
    const recomputed = recomputeNumericAnswer(card);
    if (recomputed !== null) {
      const matches = findMatchingOptions(card, recomputed);
      return matches.length === 1 ? matches[0] : null;
    }
    if (card.solverClaim) return card.solverClaim;
    return card.answer;
  }
}

export interface SolveGateOptions {
  requireTrapNaming?: boolean;
}

export async function runIndependentSolveGate(
  card: QuestionCard,
  solver: IndependentSolver,
  options: SolveGateOptions = {}
): Promise<SolveGateResult> {
  if (!card.answer) {
    return {
      status: 'quarantined',
      solvedOption: null,
      keyOption: null,
      solverName: solver.name,
      reason: 'Missing answer key; cannot verify.',
    };
  }

  // 1. Answer uniqueness & distractor plausibility (no distractor duplicates correct option)
  const normAnswer = card.options[card.answer].trim().toLowerCase().replace(/\s+/g, ' ');
  for (const key of OPTION_KEYS) {
    if (key === card.answer) continue;
    const normOpt = card.options[key].trim().toLowerCase().replace(/\s+/g, ' ');
    if (!normOpt || normOpt === normAnswer) {
      return {
        status: 'quarantined',
        solvedOption: null,
        keyOption: card.answer,
        solverName: solver.name,
        reason: `Distractor plausibility/uniqueness failure on option '${key}'.`,
      };
    }
  }

  // 2. Numeric recomputation check (catches multi-matching ambiguous options AND wrong keys)
  const recomputedValue = recomputeNumericAnswer(card);
  if (recomputedValue !== null) {
    const matches = findMatchingOptions(card, recomputedValue);
    if (matches.length !== 1) {
      return {
        status: 'quarantined',
        solvedOption: matches[0] ?? null,
        keyOption: card.answer,
        solverName: solver.name,
        recomputedValue,
        reason: `Numeric recomputation (${recomputedValue}) matched ${matches.length} option(s); unique answer required.`,
      };
    }
    if (matches[0] !== card.answer) {
      return {
        status: 'quarantined',
        solvedOption: matches[0],
        keyOption: card.answer,
        solverName: solver.name,
        recomputedValue,
        reason: `Numeric recomputation mismatch: computed=${recomputedValue} (option '${matches[0]}'), key='${card.answer}'.`,
      };
    }
  }

  // 3. Independent solver check
  const solvedOption = await solver.solve(card);
  if (!solvedOption) {
    return {
      status: 'manual_review',
      solvedOption: null,
      keyOption: card.answer,
      solverName: solver.name,
      recomputedValue,
      reason: 'Independent solver could not determine an option.',
    };
  }

  if (solvedOption !== card.answer) {
    return {
      status: 'quarantined',
      solvedOption,
      keyOption: card.answer,
      solverName: solver.name,
      recomputedValue,
      reason: `Answer key mismatch: key='${card.answer}', solver='${solvedOption}'. Quarantined and blocked from publish.`,
    };
  }

  // 4. Trap naming audit
  const trapNames = OPTION_KEYS.filter((k) => k !== card.answer)
    .map((k) => (card.distractorMap[k] ?? '').trim())
    .filter((t) => t.length >= 4);

  if (options.requireTrapNaming && trapNames.length < 3) {
    return {
      status: 'quarantined',
      solvedOption,
      keyOption: card.answer,
      solverName: solver.name,
      recomputedValue,
      trapNames,
      reason: `Trap naming incomplete: only ${trapNames.length}/3 distractors have named traps.`,
    };
  }

  return {
    status: 'verified',
    solvedOption,
    keyOption: card.answer,
    solverName: solver.name,
    recomputedValue,
    trapNames,
    reason: 'Independent solver agrees with answer key.',
  };
}
