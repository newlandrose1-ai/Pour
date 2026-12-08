import {
  ImpliedEconomyOutcome,
  MinigameResult,
  OrderInput,
  PERFECT_HIT_THRESHOLD_GRAMS,
} from './types';

export interface ToleranceBand {
  targetWeight: number;
  toleranceGrams: number;
  minWeight: number;
  maxWeight: number;
}

export function computeToleranceBand(order: OrderInput): ToleranceBand {
  const toleranceGrams = order.targetWeight * order.tolerancePercentage;
  return {
    targetWeight: order.targetWeight,
    toleranceGrams,
    minWeight: order.targetWeight - toleranceGrams,
    maxWeight: order.targetWeight + toleranceGrams,
  };
}

/**
 * Pure settlement evaluation obeying Pinned Laws #1, #2, #3, and #4:
 * - Evaluates strictly against exact `actualWeight` (never noisy display weight).
 * - Tolerance band: |finalWeight - targetWeight| <= tolerance.
 * - Exposes unresolved open-question hooks cleanly without implementing trust/reward/retry logic.
 */
export function evaluatePour(actualWeight: number, order: OrderInput): MinigameResult {
  const band = order.targetWeight * order.tolerancePercentage;
  const delta = actualWeight - order.targetWeight;
  const overfilled = delta > band;
  const underfilled = delta < -band;
  const inBand = !overfilled && !underfilled;
  const accuracy = Math.max(0, 1 - Math.abs(delta) / order.targetWeight);
  const perfectHitCandidate = Math.abs(delta) <= PERFECT_HIT_THRESHOLD_GRAMS;

  return {
    finalWeight: actualWeight,
    delta,
    overfilled,
    underfilled,
    inBand,
    accuracy,
    hooks: {
      perfectHitCandidate,
      trustMappingInput: {
        accuracy,
        inBand,
        overfilled,
        underfilled,
      },
      retryPolicyInput: {
        underfilled,
        retryPolicyStatus: 'unresolved',
      },
    },
  };
}

/**
 * Computes the implied economic consequence without mutating any global state.
 * - Pinned Law #1: consumption = Math.ceil(ingredientPerGram * finalWeight)
 * - Revenue = order.fixedSalePrice (never scales with poured weight)
 */
export function calculateImpliedEconomy(
  order: OrderInput,
  result: MinigameResult
): ImpliedEconomyOutcome {
  const ingredientsConsumed = Math.ceil(order.ingredientPerGram * result.finalWeight);
  const targetIngredientsExpected = Math.ceil(order.ingredientPerGram * order.targetWeight);
  const wasteGrams = Math.max(0, result.finalWeight - order.targetWeight);
  const wasteIngredients = Math.max(0, ingredientsConsumed - targetIngredientsExpected);

  let status: ImpliedEconomyOutcome['status'] = 'in_band';
  if (result.overfilled) {
    status = 'overfilled_waste';
  } else if (result.underfilled) {
    status = 'underfilled_dissatisfaction';
  }

  return {
    fixedSalePrice: order.fixedSalePrice,
    targetIngredientsExpected,
    ingredientsConsumed,
    wasteGrams,
    wasteIngredients,
    status,
  };
}
