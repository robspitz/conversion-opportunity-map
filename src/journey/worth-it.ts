// Hands an experiment to the Worth It? app, and builds the text for "Copy experiment".
// Rates only: revenue figures never go in the link or the copied text.
import type { Experiment } from "@/data/experiments";
import { formatPercent, formatRateDigits } from "@/engine/format";

export interface ExperimentBrief {
  experiment: Experiment;
  /** For example "Signups to Activated conversion". */
  metric: string;
  currentRate: number;
  targetRate: number;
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
