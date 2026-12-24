// Which leak to work on first, and why, in plain English.
// Pure and framework-free. Confidence, effort and speed are the user's own calls.
// There is no weighted score: leaks keep their value order, and the sprint game does the prioritising.
import { leakValue } from "./basis";
import type { Analysis, Leak } from "./types";

export { leakValue };

export type Confidence = "guess" | "some" | "proven";
export type Speed = "fast" | "medium" | "slow";

export interface FixSettings {
  /** Effort points, 1 to 5. */
  effort: number;
  confidence: Confidence;
  speed: Speed;
}

export const DEFAULT_FIX_SETTINGS: FixSettings = { effort: 3, confidence: "some", speed: "medium" };

export type PriorityCategory = "investigate" | "quick-win" | "high-impact" | "longer-term";

export interface Priority {
  leakKey: string;
  /** The figure leaks are ranked on: 12-month value when retention is known, otherwise monthly uplift. */
  value: number;
  /** A rule of thumb: 5 solid, 3 fair, 1 thin. */
  dataQuality: number;
  category: PriorityCategory;
  /** The leak's place by value. 1 is the most valuable. */
  rank: number;
  reason: string;
}

/** A stable name for a leak: "step-1" for the step from stage 1 to stage 2, or "retention". */
export const leakKey = (leak: Pick<Leak, "kind" | "stepIndex">): string =>
  leak.kind === "step" && leak.stepIndex !== null ? `step-${leak.stepIndex}` : "retention";

export const clampEffort = (effort: number): number =>
  Number.isFinite(effort) ? Math.min(5, Math.max(1, Math.round(effort))) : DEFAULT_FIX_SETTINGS.effort;

export const settingsFor = (
  settings: Readonly<Record<string, FixSettings>>,
  key: string,
): FixSettings => {
  const found = settings[key] ?? DEFAULT_FIX_SETTINGS;
  return { ...found, effort: clampEffort(found.effort) };
};

/** A rule of thumb: is there enough data behind this step to trust its rate? */
export function dataQualityScore(usersIn: number, usersOut: number): number {
  if (usersIn >= 1000 && usersOut >= 100) return 5;
  if (usersIn >= 100 && usersOut >= 10) return 3;
  return 1;
}

const ORDINALS = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth"];
const ordinal = (rank: number): string => ORDINALS[rank - 1] ?? `number ${rank}`;

const join = (parts: string[]): string =>
  parts.length <= 1 ? (parts[0] ?? "") : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;

function reasonFor(rank: number, share: number, settings: FixSettings, dataQuality: number): string {
  const good: string[] = [];
  const bad: string[] = [];
  if (share >= 1) good.push("it's worth the most");
  else if (share >= 0.5) good.push("it's worth a lot");
  else bad.push("it's worth less than your biggest leak");
  if (dataQuality === 5) good.push("your data is solid");
  if (dataQuality === 1) bad.push("there isn't much data behind it");
  if (settings.confidence === "proven") good.push("you've proven the cause");
  if (settings.confidence === "guess") bad.push("the cause is still a guess");
  if (settings.effort <= 2) good.push("it's easy to fix");
  if (settings.effort >= 4) bad.push("it takes a lot of effort");
  if (settings.speed === "fast") good.push("it's quick to do");
  if (settings.speed === "slow") bad.push("it will take a while");

  const lead = `Ranked ${ordinal(rank)}`;
  const strengths = join(good.slice(0, 2));
  const weaknesses = join(bad.slice(0, 2));
  if (strengths && weaknesses) return `${lead} because ${strengths}, even though ${weaknesses}.`;
  if (strengths) return `${lead} because ${strengths}.`;
  if (weaknesses) return `${lead} because ${weaknesses}.`;
  return `${lead} by value, with nothing else to set it apart.`;
}

/**
 * A category and a plain-English reason for every leak, in value order.
 * Returns nothing until every step has a target, because ranking with a target missing would be a guess.
 */
export function prioritise(
  analysis: Analysis,
  settings: Readonly<Record<string, FixSettings>> = {},
): Priority[] {
  if (!analysis.ranked || analysis.leaks.length === 0) return [];
  const largest = Math.max(...analysis.leaks.map((leak) => leakValue(analysis, leak)));

  return analysis.leaks.map((leak, index) => {
    const key = leakKey(leak);
    const own = settingsFor(settings, key);
    const value = leakValue(analysis, leak);
    const share = largest > 0 ? value / largest : 0;
    const step = leak.stepIndex !== null ? analysis.steps[leak.stepIndex] : undefined;
    // Retention has no step, so it uses new customers a month and how many of them stay.
    const dataQuality = step
      ? dataQualityScore(step.usersIn, step.usersOut)
      : dataQualityScore(analysis.customers, analysis.customers * leak.currentRate);

    // The first category that applies.
    const category: PriorityCategory =
      own.confidence === "guess" || dataQuality === 1
        ? "investigate"
        : own.effort <= 2 && own.speed === "fast"
          ? "quick-win"
          : share >= 0.5
            ? "high-impact"
            : "longer-term";

    const rank = leak.rank ?? index + 1;
    return {
      leakKey: key,
      value,
      dataQuality,
      category,
      rank,
      reason: reasonFor(rank, share, own, dataQuality),
    };
  });
}
