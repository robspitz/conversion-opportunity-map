// Picks the diagnosis title. Pure: the wording lives in src/data/diagnosis.ts.
import { leakValue } from "./priority";
import type { Analysis, Leak } from "./types";

export type DiagnosisId =
  | "unsolved"
  | "watertight"
  | "almost-there"
  | "leaky-bucket"
  | "traffic-collector"
  | "activation-problem"
  | "conversion-killer"
  | "retention-disaster";

export interface Diagnosis {
  id: DiagnosisId;
  /** The most valuable leak. Null when leaks can't be ranked or there are none. */
  topLeak: Leak | null;
}

/** The first rule that matches wins. */
export function diagnose(analysis: Analysis): Diagnosis {
  if (!analysis.allTargetsSet) return { id: "unsolved", topLeak: null };
  const topLeak = analysis.leaks[0] ?? null;
  if (topLeak === null) return { id: "watertight", topLeak: null };

  if (
    analysis.healthScore !== null &&
    analysis.healthScore >= 90 &&
    topLeak.kind !== "retention"
  ) {
    return { id: "almost-there", topLeak };
  }

  // Each leak's share of the individual values. These are only compared, never shown as a total.
  const values = analysis.leaks.map((leak) => leakValue(analysis, leak));
  const total = values.reduce((sum, value) => sum + value, 0);
  const sizeable = total > 0 ? values.filter((value) => value / total >= 0.2).length : 0;
  if (sizeable >= 3) return { id: "leaky-bucket", topLeak };

  switch (topLeak.stepType) {
    case "interest":
      return { id: "traffic-collector", topLeak };
    case "activation":
      return { id: "activation-problem", topLeak };
    case "purchase":
      return { id: "conversion-killer", topLeak };
    case "retention":
      return { id: "retention-disaster", topLeak };
  }
}
