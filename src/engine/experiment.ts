// What an experiment could be worth, and whether there is enough traffic to test it.
// Nothing here predicts an impact: it only values closing part of the user's own gap.
import { runScenario } from "./calc";
import type { FunnelInput, ScenarioResult } from "./types";

export const MIN_TEST_DAYS = 14;
export const MAX_TEST_DAYS = 90;
const DAYS_PER_MONTH = 30.4;

/** The whole chain recalculated with `share` of one step's gap to target closed. Null without a gap. */
export function partGapScenario(
  input: FunnelInput,
  stepIndex: number,
  share = 0.25,
): ScenarioResult | null {
  const base = runScenario(input);
  const rate = base.rates[stepIndex];
  const target = input.stages[stepIndex + 1]?.target ?? null;
  if (rate === undefined || target === null || !(target > rate)) return null;
  return runScenario(input, { rates: { [stepIndex]: rate + share * (target - rate) } });
}

/** The same for retention, valued over 12 months. Null without a retention gap. */
export function partRetentionGapScenario(input: FunnelInput, share = 0.25): ScenarioResult | null {
  if (input.revenueModel !== "recurring") return null;
  const { retention, retentionTarget } = input;
  if (retention === null || retentionTarget === null || !(retentionTarget > retention)) return null;
  return runScenario(input, { retention: retention + share * (retentionTarget - retention) });
}

export interface TestPlan {
  /** Users needed per version of a 50/50 test: 16 x r x (1 - r) / (target - r)^2. */
  usersPerVersion: number;
  /** 2 x users per version / monthly users entering the step x 30.4. */
  rawDays: number;
  /** At least 14 days. */
  days: number;
  /** False when the test would need more than 90 days. */
  enoughTraffic: boolean;
}

/**
 * A rough planning guide at 80% power and 5% significance, assuming the full gap is closed.
 * Null when there is no gap or nobody enters the step.
 */
export function testPlan(rate: number, target: number | null, usersIn: number): TestPlan | null {
  if (target === null || !(target > rate) || !(usersIn > 0)) return null;
  const usersPerVersion = (16 * rate * (1 - rate)) / (target - rate) ** 2;
  const rawDays = ((2 * usersPerVersion) / usersIn) * DAYS_PER_MONTH;
  if (!Number.isFinite(usersPerVersion) || !Number.isFinite(rawDays)) return null;
  return {
    usersPerVersion,
    rawDays,
    days: Math.max(MIN_TEST_DAYS, rawDays),
    enoughTraffic: rawDays <= MAX_TEST_DAYS,
  };
}
