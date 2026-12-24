// Patches: a pure helper that turns "today plus these patches" into a new funnel,
// so the same analysis can describe what is still leaking after a patch.
import { stepRates } from "./calc";
import type { FunnelInput } from "./types";

export interface Patches {
  /** Patched conversion per step index. */
  rates: Readonly<Record<number, number>>;
  /** Patched monthly retention, or null for none. */
  retention: number | null;
}

export const NO_PATCHES: Patches = { rates: {}, retention: null };

/** Keeps only patches on leaking steps, held between today's rate and the target. */
export function clampPatches(input: FunnelInput, patches: Patches): Patches {
  const base = stepRates(input.stages.map((stage) => stage.count));
  const rates: Record<number, number> = {};
  base.forEach((rate, index) => {
    const target = input.stages[index + 1]?.target ?? null;
    const patched = patches.rates[index];
    if (patched === undefined || target === null || !(target > rate)) return;
    if (!Number.isFinite(patched)) return;
    const value = Math.min(target, Math.max(rate, patched));
    if (value > rate) rates[index] = value;
  });

  let retention: number | null = null;
  if (
    input.revenueModel === "recurring" &&
    patches.retention !== null &&
    Number.isFinite(patches.retention) &&
    input.retention !== null &&
    input.retentionTarget !== null &&
    input.retentionTarget > input.retention
  ) {
    const value = Math.min(input.retentionTarget, Math.max(input.retention, patches.retention));
    if (value > input.retention) retention = value;
  }
  return { rates, retention };
}

/** The funnel as it would be with the patches in place. The whole chain is recalculated. */
export function applyPatches(input: FunnelInput, patches: Patches): FunnelInput {
  const clean = clampPatches(input, patches);
  const base = stepRates(input.stages.map((stage) => stage.count));
  let running = input.stages[0]?.count ?? 0;
  const stages = input.stages.map((stage, index) => {
    if (index > 0) running *= clean.rates[index - 1] ?? base[index - 1] ?? 0;
    return { ...stage, count: Number.isFinite(running) ? running : 0 };
  });
  return { ...input, stages, retention: clean.retention ?? input.retention };
}

/** Part-way between today (0) and the patches (1). Used for the before/after view. */
export function scalePatches(input: FunnelInput, patches: Patches, share: number): Patches {
  const clean = clampPatches(input, patches);
  const t = Math.min(1, Math.max(0, share));
  if (t >= 1) return clean;
  const base = stepRates(input.stages.map((stage) => stage.count));
  const rates: Record<number, number> = {};
  for (const [key, rate] of Object.entries(clean.rates)) {
    const index = Number(key);
    const today = base[index] ?? 0;
    if (t > 0) rates[index] = today + t * (rate - today);
  }
  const retention =
    clean.retention !== null && input.retention !== null && t > 0
      ? input.retention + t * (clean.retention - input.retention)
      : null;
  return { rates, retention };
}
