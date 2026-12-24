// Priority scores: which leak to work on first, and why, in plain English.
// Pure and framework-free. Confidence, effort and speed are the user's own calls.
import type { Analysis, Leak } from "./types";

export type Confidence = "guess" | "some" | "proven";
export type Speed = "fast" | "medium" | "slow";

export interface FixSettings {
  /** Effort points, 1 to 5. */
  effort: number;
  confidence: Confidence;
  speed: Speed;
}

export const DEFAULT_FIX_SETTINGS: FixSettings = { effort: 3, confidence: "some", speed: "medium" };

export const CONFIDENCE_SCORES: Record<Confidence, number> = { guess: 1, some: 3, proven: 5 };
export const SPEED_SCORES: Record<Speed, number> = { fast: 5, medium: 3, slow: 1 };

export const WEIGHTS = { impact: 0.4, confidence: 0.2, ease: 0.2, speed: 0.1, dataQuality: 0.1 } as const;
export type FactorId = keyof typeof WEIGHTS;

export type PriorityCategory = "investigate" | "quick-win" | "high-impact" | "longer-term";

export interface PriorityFactor {
  id: FactorId;
  weight: number;
  /** 1 to 5, full precision. */
  score: number;
}

export interface Priority {
  leakKey: string;
  /** The figure leaks are ranked on: 12-month value when retention is known, otherwise monthly uplift. */
  value: number;
  factors: PriorityFactor[];
  /** Out of 100, full precision. */
  score: number;
  category: PriorityCategory;
  /** 1 is the first thing to work on. */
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

/** The figure a leak is ranked on. */
export function leakValue(analysis: Analysis, leak: Leak): number {
  return analysis.rankBasis === "twelve-month" ? leak.twelveMonthValue : (leak.monthlyUplift ?? 0);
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
  return `${lead} with a middling score on every factor.`;
}

/**
 * Scores every leak. Returns nothing until every step has a target,
 * because ranking with a target missing would be a guess.
 */
export function prioritise(
  analysis: Analysis,
  settings: Readonly<Record<string, FixSettings>> = {},
): Priority[] {
  if (!analysis.ranked || analysis.leaks.length === 0) return [];
  const largest = Math.max(...analysis.leaks.map((leak) => leakValue(analysis, leak)));

  const scored = analysis.leaks.map((leak) => {
    const key = leakKey(leak);
    const own = settingsFor(settings, key);
    const value = leakValue(analysis, leak);
    const share = largest > 0 ? value / largest : 0;
    const step = leak.stepIndex !== null ? analysis.steps[leak.stepIndex] : undefined;
    // Retention has no step, so it uses new customers a month and how many of them stay.
    const dataQuality = step
      ? dataQualityScore(step.usersIn, step.usersOut)
      : dataQualityScore(analysis.customers, analysis.customers * leak.currentRate);
    const confidence = CONFIDENCE_SCORES[own.confidence];
    const speed = SPEED_SCORES[own.speed];

    const factors: PriorityFactor[] = [
      { id: "impact", weight: WEIGHTS.impact, score: 1 + 4 * share },
      { id: "confidence", weight: WEIGHTS.confidence, score: confidence },
      { id: "ease", weight: WEIGHTS.ease, score: 6 - own.effort },
      { id: "speed", weight: WEIGHTS.speed, score: speed },
      { id: "dataQuality", weight: WEIGHTS.dataQuality, score: dataQuality },
    ];
    // Each factor is 1 to 5, so the weighted total is 1 to 5. Out of 5 becomes out of 100.
    const weighted = factors.reduce((total, factor) => total + factor.score * factor.weight, 0);

    // The first category that applies.
    const category: PriorityCategory =
      confidence === 1 || dataQuality === 1
        ? "investigate"
        : own.effort <= 2 && own.speed === "fast"
          ? "quick-win"
          : share >= 0.5
            ? "high-impact"
            : "longer-term";

    return { leakKey: key, value, share, own, dataQuality, factors, score: weighted * 20, category };
  });

  scored.sort((a, b) => b.score - a.score || b.value - a.value);
  return scored.map((item, index) => ({
    leakKey: item.leakKey,
    value: item.value,
    factors: item.factors,
    score: item.score,
    category: item.category,
    rank: index + 1,
    reason: reasonFor(index + 1, item.share, item.own, item.dataQuality),
  }));
}
