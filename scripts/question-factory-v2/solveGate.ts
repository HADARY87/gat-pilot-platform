import type { IndependentSolver, OptionKey, QuestionCard, SolveGateResult } from './types';

/**
 * Offline deterministic fixture solver for Phase 1 unit tests & Golden Set.
 * Uses explicit `solverClaim` when provided on fixtures, otherwise trusts key only
 * for verified fixture cards. In Phase 2, swap with an LLM/CAS independent solver.
 */
export class DeterministicFixtureSolver implements IndependentSolver {
  readonly name = 'deterministic-fixture-solver-v1';

  async solve(card: QuestionCard): Promise<OptionKey | null> {
    if (card.solverClaim) return card.solverClaim;
    return card.answer;
  }
}

export async function runIndependentSolveGate(
  card: QuestionCard,
  solver: IndependentSolver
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

  const solvedOption = await solver.solve(card);
  if (!solvedOption) {
    return {
      status: 'manual_review',
      solvedOption: null,
      keyOption: card.answer,
      solverName: solver.name,
      reason: 'Independent solver could not determine an option.',
    };
  }

  if (solvedOption !== card.answer) {
    return {
      status: 'quarantined',
      solvedOption,
      keyOption: card.answer,
      solverName: solver.name,
      reason: `Answer key mismatch: key='${card.answer}', solver='${solvedOption}'. Quarantined and blocked from publish.`,
    };
  }

  return {
    status: 'verified',
    solvedOption,
    keyOption: card.answer,
    solverName: solver.name,
    reason: 'Independent solver agrees with answer key.',
  };
}
