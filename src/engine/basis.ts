// One basis for ranking, spray size and the money beside each crack:
// 12-month value when retention is known, monthly uplift otherwise.
import type { Analysis, Leak, RankBasis, ScenarioResult } from "./types";

/** The figure a leak is ranked on. */
export function leakValue(analysis: Analysis, leak: Leak): number {
  return analysis.rankBasis === "twelve-month" ? leak.twelveMonthValue : (leak.monthlyUplift ?? 0);
}

/** The same figure for any scenario. */
export function scenarioValue(basis: RankBasis, scenario: ScenarioResult): number {
  return basis === "twelve-month" ? scenario.twelveMonthUplift : scenario.monthlyUplift;
}
