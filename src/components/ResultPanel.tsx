import React from 'react';
import { CheckCircle2, AlertTriangle, XCircle, RotateCcw, ArrowRight } from 'lucide-react';
import {
  ImpliedEconomyOutcome,
  MinigameResult,
  OrderInput,
} from '../minigame/types';

interface ResultPanelProps {
  order: OrderInput;
  result: MinigameResult;
  economy: ImpliedEconomyOutcome;
  displayedWeightAtSubmit: number;
  usedCheapScale: boolean;
  onReplaySame: () => void;
  onNextPreset: () => void;
}

export const ResultPanel: React.FC<ResultPanelProps> = ({
  order,
  result,
  economy,
  displayedWeightAtSubmit,
  usedCheapScale,
  onReplaySame,
  onNextPreset,
}) => {
  const bandGrams = order.targetWeight * order.tolerancePercentage;
  const deltaSign = result.delta >= 0 ? '+' : '';

  let bannerStyles = 'bg-[#065F46]/20 border-[#10B981]/50 text-[#A7F3D0]';
  let StatusIcon = CheckCircle2;
  let statusHeading = 'In-Band Success';
  let statusDetail = 'Weight landed within the customer tolerance band. Order fulfilled cleanly.';

  if (result.overfilled) {
    bannerStyles = 'bg-[#7F1D1D]/25 border-[#EF4444]/60 text-[#FECACA]';
    StatusIcon = AlertTriangle;
    statusHeading = 'Overfilled Waste';
    statusDetail =
      'Exceeded the upper tolerance band. You are charged for every extra gram poured while sale price remains fixed.';
  } else if (result.underfilled) {
    bannerStyles = 'bg-[#78350F]/30 border-[#F59E0B]/60 text-[#FDE68A]';
    StatusIcon = XCircle;
    statusHeading = 'Underfilled Dissatisfaction';
    statusDetail =
      'Fell short of the lower tolerance band. Customer dissatisfaction flagged for the caller to resolve.';
  }

  const callerPayload = {
    finalWeight: Number(result.finalWeight.toFixed(2)),
    delta: Number(result.delta.toFixed(2)),
    overfilled: result.overfilled,
    underfilled: result.underfilled,
    inBand: result.inBand,
    accuracy: Number(result.accuracy.toFixed(4)),
    hooks: result.hooks,
  };

  return (
    <div className="space-y-6">
      {/* Distinct Visual Outcome Banner (Icon + Text + Surface Contrast) */}
      <div className={`rounded-xl border p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${bannerStyles}`}>
        <div className="flex items-start gap-3.5">
          <StatusIcon className="w-6 h-6 shrink-0 mt-0.5" />
          <div>
            <h2 className="text-xl font-display font-semibold">{statusHeading}</h2>
            <p className="text-sm opacity-90 mt-1">{statusDetail}</p>
          </div>
        </div>
        <div className="font-mono text-sm font-semibold whitespace-nowrap shrink-0 tabular-nums">
          Success: {result.inBand ? 'TRUE' : 'FALSE'}
        </div>
      </div>

      {/* Two-Column Breakdown: Settlement Metrics & Implied Fixed-Price Economy */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 ticket-paper rounded-xl p-6 border border-[#D6CFC2]">
          <div className="text-xs font-mono text-[#78716C] pb-3 border-b border-[#D6CFC2]">
            SETTLEMENT RESULT METRICS
          </div>

          <dl className="mt-4 space-y-2.5 text-sm">
            <div className="flex justify-between">
              <dt className="text-[#57534E]">Final Weight (True Ledger)</dt>
              <dd className="font-mono font-semibold text-[#1C1917] tabular-nums">
                {result.finalWeight.toFixed(2)} g
              </dd>
            </div>
            {usedCheapScale && (
              <div className="flex justify-between text-xs text-[#92400E]">
                <dt>Cheap Scale Display at Submit</dt>
                <dd className="font-mono tabular-nums">{displayedWeightAtSubmit.toFixed(0)} g</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-[#57534E]">Target Weight</dt>
              <dd className="font-mono tabular-nums">
                {order.targetWeight.toFixed(1)} g (±{bandGrams.toFixed(1)} g)
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#57534E]">Delta from Target</dt>
              <dd className="font-mono font-medium tabular-nums">
                {deltaSign}{result.delta.toFixed(2)} g
              </dd>
            </div>
            <div className="flex justify-between pt-2 border-t border-[#E5DEC9]">
              <dt className="text-[#57534E]">Band Flags</dt>
              <dd className="font-mono text-xs text-[#1C1917]">
                inBand={String(result.inBand)} · over={String(result.overfilled)} · under={String(result.underfilled)}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#57534E]">Accuracy Metric</dt>
              <dd className="font-mono font-semibold text-[#1C1917] tabular-nums">
                {(result.accuracy * 100).toFixed(2)}% ({result.accuracy.toFixed(4)})
              </dd>
            </div>
            <div className="flex justify-between text-xs text-[#57534E] pt-2 border-t border-[#E5DEC9]">
              <dt>Perfect-Hit Hook (&le; 1.0 g)</dt>
              <dd className="font-mono">
                {result.hooks.perfectHitCandidate ? 'true (reward unresolved)' : 'false'}
              </dd>
            </div>
          </dl>
        </div>

        <div className="lg:col-span-6 ticket-paper rounded-xl p-6 border border-[#D6CFC2] flex flex-col justify-between">
          <div>
            <div className="text-xs font-mono text-[#78716C] pb-3 border-b border-[#D6CFC2]">
              IMPLIED ECONOMIC OUTCOME (UNAPPLIED)
            </div>

            <dl className="mt-4 space-y-2.5 text-sm">
              <div className="flex justify-between">
                <dt className="text-[#57534E]">Fixed Sale Price (Target Only)</dt>
                <dd className="font-mono font-semibold text-[#065F46] tabular-nums">
                  ${economy.fixedSalePrice}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#57534E]">Target Ingredient Expected</dt>
                <dd className="font-mono tabular-nums">
                  {economy.targetIngredientsExpected} units ({order.ingredientPerGram.toFixed(2)} / g)
                </dd>
              </div>
              <div className="flex justify-between pt-2 border-t border-[#E5DEC9]">
                <dt className="font-semibold text-[#1C1917]">Ingredient Consumed (Ceil)</dt>
                <dd className="font-mono font-semibold text-[#1C1917] tabular-nums">
                  {economy.ingredientsConsumed} units
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#57534E]">Excess Overfill Waste</dt>
                <dd
                  className={`font-mono font-semibold tabular-nums ${
                    economy.wasteIngredients > 0 ? 'text-[#991B1B]' : 'text-[#57534E]'
                  }`}
                >
                  {economy.wasteIngredients > 0
                    ? `+${economy.wasteGrams.toFixed(2)} g (+${economy.wasteIngredients} units wasted, $0 extra pay)`
                    : '0 units'}
                </dd>
              </div>
            </dl>
          </div>

          <p className="mt-5 pt-3 border-t border-[#D6CFC2] text-xs text-[#57534E]">
            Fixed-price demonstration only: global money, trust, AP, and inventory are untouched by the minigame.
          </p>
        </div>
      </div>

      {/* Returned Settlement Result Object (for caller inspection) */}
      <div className="bg-[#1C1917] border border-[#2E2925] rounded-xl p-5">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-xs font-semibold text-[#A8A29E]">
            Returned Result Object (Delivered to Caller)
          </h3>
          <span className="text-xs font-mono text-[#78716C]">
            Trust &amp; Retry Hooks: Unresolved
          </span>
        </div>
        <pre className="text-xs font-mono text-[#E7E0D3] overflow-x-auto leading-relaxed">
          {JSON.stringify(callerPayload, null, 2)}
        </pre>
      </div>

      {/* Clean Reset / Next Order Controls */}
      <div className="flex flex-wrap items-center justify-end gap-3">
        <button
          type="button"
          onClick={onReplaySame}
          className="min-h-[44px] px-5 py-2.5 rounded-lg border border-[#3A342F] bg-[#1C1917] hover:bg-[#292524] text-[#F4EFE6] text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          <span>Pour Same Order</span>
        </button>
        <button
          type="button"
          onClick={onNextPreset}
          className="min-h-[44px] px-5 py-2.5 rounded-lg bg-[#D97706] hover:bg-[#B45309] text-[#12100E] text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
        >
          <span>Next Order Configuration</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
