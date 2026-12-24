// How solid is the ranking? Finds the target at which the runner-up would overtake the top leak,
// varying only the runner-up's own target and holding everything else fixed.
import { leakValue } from "./basis";
import { kFactor } from "./calc";
import type { Analysis, FunnelInput, Leak } from "./types";

export type RankingSensitivity =
  /** Only one leak, so nothing can overtake it. */
  | { kind: "only-leak"; top: Leak }
  /** The runner-up overtakes once its target goes above `threshold` (a fraction). */
  | { kind: "threshold"; top: Leak; runnerUp: Leak; threshold: number }
  /** Even a 100% target on the runner-up would not overtake the top leak. */
  | { kind: "cannot-flip"; top: Leak; runnerUp: Leak };

/** The retention at which K(s) reaches `wanted`. K rises steadily from 12 at 0% to 78 at 100%. */
function retentionForK(wanted: number): number | null {
  if (!(wanted <= kFactor(1))) return null;
  let low = 0;
  let high = 1;
  for (let i = 0; i < 60; i += 1) {
    const mid = (low + high) / 2;
    if (kFactor(mid) < wanted) low = mid;
    else high = mid;
  }
  return high;
}

/** Null when leaks aren't ranked or there are none. */
export function rankingSensitivity(input: FunnelInput, analysis: Analysis): RankingSensitivity | null {
  const top = analysis.leaks[0];
  if (!analysis.ranked || !top) return null;
  const runnerUp = analysis.leaks[1];
  if (!runnerUp) return { kind: "only-leak", top };

  const topValue = leakValue(analysis, top);
  const price = input.revenuePerCustomer;
  let threshold: number | null = null;

  if (runnerUp.kind === "retention") {
    // C x P x (K(st) - K(s)) = top value, solved for st.
    const perK = analysis.customers * price;
    if (perK > 0 && input.retention !== null) {
      threshold = retentionForK(kFactor(input.retention) + topValue / perK);
    }
  } else {
    // A step's value rises in a straight line with its target: today's value x (t / r - 1).
    const today =
      analysis.rankBasis === "twelve-month" ? analysis.twelveMonthValue : analysis.monthlyRevenue;
    if (today > 0 && runnerUp.currentRate > 0) {
      threshold = runnerUp.currentRate * (1 + topValue / today);
    }
  }

  if (threshold === null || !Number.isFinite(threshold) || threshold > 1) {
    return { kind: "cannot-flip", top, runnerUp };
  }
  return { kind: "threshold", top, runnerUp, threshold };
}
