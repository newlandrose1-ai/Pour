import { evaluatePour } from './rules';
import {
  MinigameLifecycleCallbacks,
  MinigameResult,
  ModifierId,
  OrderInput,
} from './types';

interface WeightSample {
  timeMs: number;
  weight: number;
}

export interface EngineSnapshot {
  actualWeight: number;
  displayedWeight: number;
  pouring: boolean;
  instantRate: number;
  baselineRate: number;
}

export interface EngineConfig {
  baselineFlowRate?: number; // g/s
  cheapScaleLagMs?: number;  // ms
  cheapScaleStep?: number;   // g
}

/**
 * FlourPouringEngine — isolated minigame state & physics controller.
 * - Zero DOM dependencies; zero coupling to global money, trust, AP, or inventory.
 * - Manual submit only: no auto-success condition exists anywhere in this class.
 * - Noise doctrine: ShakyHands perturbs instantaneous stream rate; CheapScale lags and rounds
 *   display weight; neither alters the exact integration of `actualWeight`.
 */
export class FlourPouringEngine {
  public order: OrderInput;
  public modifiers: ModifierId[];
  public readonly baselineFlowRate: number;
  public readonly cheapScaleLagMs: number;
  public readonly cheapScaleStep: number;

  private actualWeight: number = 0; // true ledger — always exact
  private pouring: boolean = false;
  private instantRate: number = 0;
  private tremorPhase: number = 0;
  private weightHistory: WeightSample[] = [];
  private lastSampleTimeMs: number = 0;
  private callbacks: MinigameLifecycleCallbacks;

  constructor(
    order: OrderInput,
    modifiers: ModifierId[] = [],
    config: EngineConfig = {},
    callbacks: MinigameLifecycleCallbacks = {},
    initialTimeMs: number = 0
  ) {
    this.order = { ...order };
    this.modifiers = [...modifiers];
    this.baselineFlowRate = config.baselineFlowRate ?? 42;
    this.cheapScaleLagMs = config.cheapScaleLagMs ?? 380;
    this.cheapScaleStep = config.cheapScaleStep ?? 10;
    this.callbacks = callbacks;
    this.reset(order, modifiers, initialTimeMs);
  }

  public hasModifier(id: ModifierId): boolean {
    return this.modifiers.includes(id);
  }

  public setModifiers(modifiers: ModifierId[]): void {
    this.modifiers = [...modifiers];
  }

  public reset(
    order: OrderInput = this.order,
    modifiers: ModifierId[] = this.modifiers,
    initialTimeMs: number = 0
  ): void {
    this.order = { ...order };
    this.modifiers = [...modifiers];
    this.actualWeight = 0;
    this.pouring = false;
    this.instantRate = 0;
    this.tremorPhase = 0;
    this.lastSampleTimeMs = initialTimeMs;
    this.weightHistory = [{ timeMs: initialTimeMs, weight: 0 }];
  }

  public startPour(): void {
    if (this.pouring) return;
    this.pouring = true;
    this.callbacks.onPourStart?.();
  }

  public stopPour(): void {
    if (!this.pouring) return;
    this.pouring = false;
    this.instantRate = 0;
    this.callbacks.onPourStop?.(this.actualWeight);
  }

  public tick(dtSeconds: number, nowMs: number): EngineSnapshot {
    const dt = Math.min(Math.max(dtSeconds, 0), 0.1);

    if (this.pouring && dt > 0) {
      let rate = this.baselineFlowRate;
      if (this.hasModifier('ShakyHands')) {
        // Input noise: stream wobbles smoothly + stochastically without corrupting ledger accounting
        this.tremorPhase += dt * 19;
        const surge = Math.sin(this.tremorPhase) * 0.14;
        const jitter = (Math.random() - 0.5) * 0.36;
        rate *= Math.max(0.45, 1 + surge + jitter);
      }
      this.instantRate = rate;
      this.actualWeight += rate * dt;
    } else {
      this.instantRate = 0;
    }

    if (nowMs - this.lastSampleTimeMs >= 14) {
      this.weightHistory.push({ timeMs: nowMs, weight: this.actualWeight });
      this.lastSampleTimeMs = nowMs;

      const cutoff = nowMs - 3000;
      while (this.weightHistory.length > 2 && this.weightHistory[1].timeMs < cutoff) {
        this.weightHistory.shift();
      }
    }

    return {
      actualWeight: this.actualWeight,
      displayedWeight: this.getDisplayWeight(nowMs),
      pouring: this.pouring,
      instantRate: this.instantRate,
      baselineRate: this.baselineFlowRate,
    };
  }

  /**
   * Information channel: CheapScale reads delayed history and snaps to 10 g increments.
   */
  public getDisplayWeight(nowMs: number): number {
    if (!this.hasModifier('CheapScale')) {
      return this.actualWeight;
    }

    const targetTime = nowMs - this.cheapScaleLagMs;
    let laggedWeight = 0;

    for (let i = this.weightHistory.length - 1; i >= 0; i--) {
      if (this.weightHistory[i].timeMs <= targetTime) {
        laggedWeight = this.weightHistory[i].weight;
        break;
      }
    }

    return Math.round(laggedWeight / this.cheapScaleStep) * this.cheapScaleStep;
  }

  public getActualWeight(): number {
    return this.actualWeight;
  }

  public isPouring(): boolean {
    return this.pouring;
  }

  /**
   * Manual submit ONLY — returns the MinigameResult object to the calling harness.
   */
  public submit(): MinigameResult {
    this.stopPour();
    const result = evaluatePour(this.actualWeight, this.order);
    this.callbacks.onSubmit?.(result);
    return result;
  }
}
