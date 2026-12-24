// "You've got one sprint": spend effort points on patches and see the combined result.
// Every combination is one recalculation of the whole chain. Nothing is added up.
import { runScenario } from "./calc";
import { clampEffort, leakKey } from "./priority";
import type { Analysis, FunnelInput, ScenarioResult } from "./types";

export const SPRINT_POINTS = 5;
export const DEFAULT_EFFORT = 3;

export interface SprintPlan {
  /** Leak keys, in funnel order with retention last. */
  keys: string[];
  effort: number;
  /** The figure combinations are compared on: 12-month value when retention is known, otherwise monthly uplift. */
  value: number;
  result: ScenarioResult;
}

interface Candidate {
  key: string;
  stepIndex: number | null;
  targetRate: number;
  effort: number;
}

function candidates(
  analysis: Analysis,
  efforts: Readonly<Record<string, number>>,
  includeRetention: boolean,
): Candidate[] {
  return analysis.leaks
    .filter((leak) => includeRetention || leak.kind === "step")
    .map((leak) => {
      const key = leakKey(leak);
      return {
        key,
        stepIndex: leak.stepIndex,
        targetRate: leak.targetRate,
        effort: clampEffort(efforts[key] ?? DEFAULT_EFFORT),
      };
    })
    .sort((a, b) => (a.stepIndex ?? Infinity) - (b.stepIndex ?? Infinity));
}

function run(input: FunnelInput, chosen: readonly Candidate[]): ScenarioResult {
  const rates: Record<number, number> = {};
  let retention: number | undefined;
  for (const item of chosen) {
    if (item.stepIndex === null) retention = item.targetRate;
    else rates[item.stepIndex] = item.targetRate;
  }
  return runScenario(input, { rates, ...(retention !== undefined ? { retention } : {}) });
}

/** The combined result of fully patching the chosen leaks, recalculated once. */
export function sprintResult(
  input: FunnelInput,
  analysis: Analysis,
  keys: readonly string[],
): ScenarioResult {
  const wanted = new Set(keys);
  return run(
    input,
    candidates(analysis, {}, true).filter((item) => wanted.has(item.key)),
  );
}

/** Effort points used by the chosen leaks. */
export function sprintEffort(
  keys: readonly string[],
  efforts: Readonly<Record<string, number>>,
): number {
  return keys.reduce((total, key) => total + clampEffort(efforts[key] ?? DEFAULT_EFFORT), 0);
}

/**
 * Tries every affordable combination and picks the highest combined value.
 * Ties go to the lower total effort. Null when nothing is affordable.
 */
export function bestSprint(
  input: FunnelInput,
  analysis: Analysis,
  efforts: Readonly<Record<string, number>> = {},
  options: { points?: number; includeRetention?: boolean } = {},
): SprintPlan | null {
  const points = options.points ?? SPRINT_POINTS;
  const pool = candidates(analysis, efforts, options.includeRetention ?? true);
  let best: SprintPlan | null = null;

  for (let mask = 1; mask < 1 << pool.length; mask += 1) {
    const chosen = pool.filter((_, index) => (mask & (1 << index)) !== 0);
    const effort = chosen.reduce((total, item) => total + item.effort, 0);
    if (effort > points) continue;
    const result = run(input, chosen);
    const value =
      analysis.rankBasis === "twelve-month" ? result.twelveMonthUplift : result.monthlyUplift;
    if (!Number.isFinite(value)) continue;
    const tolerance = 1e-9 * Math.max(1, Math.abs(best?.value ?? 0));
    const better =
      best === null ||
      value > best.value + tolerance ||
      (Math.abs(value - best.value) <= tolerance && effort < best.effort);
    if (better) best = { keys: chosen.map((item) => item.key), effort, value, result };
  }
  return best;
}
