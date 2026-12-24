// Says, in one plain sentence, how solid the leak ranking is.
import { formatPercent } from "@/engine/format";
import type { RankingSensitivity } from "@/engine/sensitivity";

/** `own` is false for someone reading a shared diagnosis, where "your" would be wrong. */
export function rankingLine(sensitivity: RankingSensitivity | null, own = true): string | null {
  if (!sensitivity) return null;
  const top = sensitivity.top.name;
  const whose = own ? "your" : "the";
  if (sensitivity.kind === "only-leak") {
    return `${top} is ${whose} only leak, so nothing can overtake it.`;
  }
  const runnerUp = sensitivity.runnerUp;
  const target =
    runnerUp.kind === "retention" ? `${whose} target retention` : `${whose} ${runnerUp.name} target`;
  if (sensitivity.kind === "cannot-flip") {
    return `${top} stays ${whose} top leak whatever happens to ${target} - even 100% wouldn't overtake it.`;
  }
  return `${top} stays ${whose} top leak unless ${target} goes above ${formatPercent(sensitivity.threshold, 1)}.`;
}
