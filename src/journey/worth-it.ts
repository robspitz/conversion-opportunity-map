// Hands an experiment to the Worth It? app, and builds the text for "Copy experiment".
// The explicit handoff includes step traffic and monthly customer price only.
// Copied experiment text remains revenue-free.
import type { Experiment } from "@/data/experiments";
import { formatPercent, formatRateDigits } from "@/engine/format";

export interface ExperimentBrief {
  experiment: Experiment;
  /** For example "Signups to Activated conversion". */
  metric: string;
  currentRate: number;
  targetRate: number;
  /** Monthly users entering this step, not site-wide traffic. */
  monthlyVisitors: number;
  /** Monthly price only; unknown for a one-off order. */
  revenuePerCustomer: number | null;
}

/** Everything travels after the #, so it is never sent to a server. Null when the link isn't set. */
export function worthItUrl(baseUrl: string, brief: ExperimentBrief): string | null {
  const base = baseUrl.trim();
  if (!base) return null;
  const params = new URLSearchParams({
    experiment: brief.experiment.name,
    metric: brief.metric,
    current: formatRateDigits(brief.currentRate),
    target: formatRateDigits(brief.targetRate),
  });
  if (Number.isFinite(brief.monthlyVisitors) && brief.monthlyVisitors >= 0) {
    params.set("monthlyVisitors", String(brief.monthlyVisitors));
  }
  if (brief.revenuePerCustomer !== null && Number.isFinite(brief.revenuePerCustomer) && brief.revenuePerCustomer > 0) {
    params.set("revenuePerCustomer", String(brief.revenuePerCustomer));
  }
  return `${base.replace(/#.*$/, "")}#${params.toString()}`;
}

export function experimentText(brief: ExperimentBrief, testLine: string | null): string {
  return [
    `Experiment: ${brief.experiment.name}`,
    `Hypothesis: ${brief.experiment.hypothesis}.`,
    `Target metric: ${brief.metric}`,
    `Current rate: ${formatPercent(brief.currentRate)}`,
    `Target rate: ${formatPercent(brief.targetRate)}`,
    `Difficulty: ${brief.experiment.difficulty}`,
    ...(testLine ? [testLine] : []),
  ].join("\n");
}
