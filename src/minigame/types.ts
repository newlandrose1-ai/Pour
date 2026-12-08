/**
 * Pinned Law #5: Order Object shape passed from the calling system.
 */
export interface OrderInput {
  targetWeight: number;
  tolerancePercentage: number; // e.g. 0.05 = ±5%
  fixedSalePrice: number;
  ingredientPerGram: number;
}

export type ToleranceTier = 'easy' | 'standard' | 'tight';

export interface OrderPreset {
  id: ToleranceTier;
  label: string;
  subtitle: string;
  order: OrderInput;
}

/**
 * Modifiers corrupt hands (input noise) or eyes (information noise),
 * never the underlying weight ledger or economy calculation.
 */
export type ModifierId = 'ShakyHands' | 'CheapScale';

export interface ModifierMeta {
  id: ModifierId;
  label: string;
  channel: 'hands' | 'eyes';
  summary: string;
}

export const MODIFIER_CATALOG: Record<ModifierId, ModifierMeta> = {
  ShakyHands: {
    id: 'ShakyHands',
    label: 'Shaky Hands',
    channel: 'hands',
    summary: 'Input noise: pour stream wobbles and surges in flow rate.',
  },
  CheapScale: {
    id: 'CheapScale',
    label: 'Cheap Scale',
    channel: 'eyes',
    summary: 'Information noise: scale rounds to 10 g steps and lags ~380 ms behind truth.',
  },
};

/**
 * OPEN QUESTION HOOKS (intentionally unresolved; no trust/reward/retry effects implemented):
 *
 * 1. Trust mapping (unresolved):
 *    The caller receives `accuracy`, `inBand`, `overfilled`, and `underfilled` and owns all trust changes.
 * 2. Perfect hit beat (proposed rule: within 1 g of target counts as a perfect hit):
 *    `PERFECT_HIT_THRESHOLD_GRAMS = 1` is exposed for inspection via `hooks.perfectHitCandidate`,
 *    without granting bonus currency, trust, or economy changes inside the minigame.
 * 3. Underfilled retry policy (unresolved):
 *    `hooks.retryEligibleCandidate` flags underfilled pours for the caller to decide retry rules.
 */
export const PERFECT_HIT_THRESHOLD_GRAMS = 1.0;

export interface OpenQuestionHooks {
  /** Proposed rule: Math.abs(delta) <= 1.0 g. Exposed as read-only flag; no reward applied. */
  perfectHitCandidate: boolean;
  /** Unresolved: caller decides how accuracy maps to trust. */
  trustMappingInput: {
    accuracy: number;
    inBand: boolean;
    overfilled: boolean;
    underfilled: boolean;
  };
  /** Unresolved: caller decides whether underfilled orders may be retried. */
  retryPolicyInput: {
    underfilled: boolean;
    retryPolicyStatus: 'unresolved';
  };
}

/**
 * Required Deliverable #7: Settlement result object returned by the minigame.
 * Never mutates money, trust, AP, or inventory.
 */
export interface MinigameResult {
  finalWeight: number;
  delta: number;
  overfilled: boolean;
  underfilled: boolean;
  inBand: boolean;
  accuracy: number;
  /** Read-only open-question hooks for outer-loop integration without rewriting the minigame. */
  hooks: OpenQuestionHooks;
}

/**
 * Economic outcome implied by the minigame result (displayed for verification;
 * never applied to global player money or trust inside this prototype).
 */
export interface ImpliedEconomyOutcome {
  fixedSalePrice: number;
  targetIngredientsExpected: number;
  ingredientsConsumed: number;
  wasteGrams: number;
  wasteIngredients: number;
  status: 'in_band' | 'overfilled_waste' | 'underfilled_dissatisfaction';
}

export interface MinigameLifecycleCallbacks {
  onPourStart?: () => void;
  onPourStop?: (actualWeight: number) => void;
  onSubmit?: (result: MinigameResult) => void;
}
