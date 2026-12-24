// Sharing: the link, the summary text and the words on the share card.
// A share link carries rates, stage names, step types and the currency symbol - never counts,
// revenue or spend. Revenue appears in a card or summary only when the user turns it on.
import { formatMoney, formatNumber, formatPercent, shareRate } from "@/engine/format";
import type { Analysis, FunnelInput, Leak, RevenueModel, StepType } from "@/engine/types";

export interface SharedStep {
  /** The stage this step leads into. */
  name: string;
  stepType: StepType;
  rate: number;
  target: number | null;
}

export interface SharedFunnel {
  currency: string;
  revenueModel: RevenueModel;
  firstStage: string;
  steps: SharedStep[];
  retention: number | null;
  retentionTarget: number | null;
}

const STEP_TYPES: readonly StepType[] = ["interest", "activation", "purchase"];
export const SHARE_PREFIX = "#share=";

/** Strips a funnel down to what may be shared. */
export function toShared(input: FunnelInput, currency: string): SharedFunnel {
  const steps: SharedStep[] = [];
  for (let index = 1; index < input.stages.length; index += 1) {
    const previous = input.stages[index - 1];
    const stage = input.stages[index];
    if (!previous || !stage) continue;
    steps.push({
      name: stage.name,
      stepType: stage.stepType,
      rate: shareRate(previous.count > 0 ? stage.count / previous.count : 0),
      target: stage.target === null ? null : shareRate(stage.target),
    });
  }
  const recurring = input.revenueModel === "recurring";
  return {
    currency,
    revenueModel: input.revenueModel,
    firstStage: input.stages[0]?.name ?? "Visitors",
    steps,
    retention: recurring && input.retention !== null ? shareRate(input.retention) : null,
    retentionTarget:
      recurring && input.retentionTarget !== null ? shareRate(input.retentionTarget) : null,
  };
}

/** Everything goes after the #, which browsers never send to a server. */
export function encodeShare(shared: SharedFunnel): string {
  const compact = {
    v: 1,
    c: shared.currency,
    m: shared.revenueModel === "recurring" ? "r" : "o",
    f: shared.firstStage,
    s: shared.steps.map((step) => [step.name, step.stepType, step.rate, step.target]),
    r: shared.retention,
    t: shared.retentionTarget,
  };
  return `${SHARE_PREFIX}${encodeURIComponent(JSON.stringify(compact))}`;
}

const isRate = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 1;
const rateOrNull = (value: unknown): number | null => (isRate(value) ? value : null);

/** Reads a share link's fragment. Null when it isn't one, or can't be trusted. */
export function decodeShare(hash: string): SharedFunnel | null {
  if (!hash.startsWith(SHARE_PREFIX)) return null;
  try {
    const data: unknown = JSON.parse(decodeURIComponent(hash.slice(SHARE_PREFIX.length)));
    if (typeof data !== "object" || data === null) return null;
    const record = data as Record<string, unknown>;
    if (record["v"] !== 1 || !Array.isArray(record["s"])) return null;
    const steps: SharedStep[] = [];
    for (const item of record["s"]) {
      if (!Array.isArray(item)) return null;
      const [name, type, rate, target] = item as unknown[];
      const stepType = STEP_TYPES.find((option) => option === type);
      if (typeof name !== "string" || !stepType || !isRate(rate)) return null;
      steps.push({ name: name.slice(0, 60), stepType, rate, target: rateOrNull(target) });
    }
    if (steps.length < 2 || steps.length > 7) return null;
    const currency = record["c"];
    const first = record["f"];
    return {
      currency: typeof currency === "string" ? currency.slice(0, 3) : "$",
      revenueModel: record["m"] === "o" ? "one-off" : "recurring",
      firstStage: typeof first === "string" ? first.slice(0, 60) : "Visitors",
      steps,
      retention: record["m"] === "o" ? null : rateOrNull(record["r"]),
      retentionTarget: record["m"] === "o" ? null : rateOrNull(record["t"]),
    };
  } catch {
    return null;
  }
}

/**
 * A stand-in funnel for someone who opens a share link. It starts from an index of 100 and a
 * price of 1, so only percentages and comparisons mean anything - which is all the recipient sees.
 */
export function sharedInput(shared: SharedFunnel): FunnelInput {
  let running = 100;
  return {
    revenueModel: shared.revenueModel,
    stages: [
      { name: shared.firstStage, count: running, target: null, stepType: "interest" },
      ...shared.steps.map((step) => {
        running *= step.rate;
        return { name: step.name, count: running, target: step.target, stepType: step.stepType };
      }),
    ],
    revenuePerCustomer: 1,
    spend: null,
    retention: shared.retention,
    retentionTarget: shared.retentionTarget,
    repeatOrders: null,
  };
}

export interface ShareFacts {
  title: string;
  line: string;
  /** For example "Funnel health: 57 out of 100". Null until every step has a target. */
  health: string | null;
  /** For example "Biggest leak: Signups to Activated - 30% now, 40% target". */
  biggest: string | null;
  /** For example "Fixing it is like buying 33% more traffic." */
  traffic: string | null;
  /** Revenue. Null unless the user chose to include it. */
  worth: string | null;
}

export function leakWorth(leak: Leak, currency: string): string {
  return leak.monthlyUplift === null
    ? `Worth ${formatMoney(leak.twelveMonthValue, currency)} over 12 months`
    : `Worth ${formatMoney(leak.monthlyUplift, currency)} a month, or ${formatMoney(leak.twelveMonthValue, currency)} over 12 months`;
}

/** The words that go on a share card or in a copied summary. Percentages only by default. */
export function shareFacts(
  analysis: Analysis,
  copy: { title: string; line: string },
  topLeak: Leak | null,
  options: { includeRevenue: boolean; currency: string },
): ShareFacts {
  const share = topLeak?.traffic?.share ?? null;
  return {
    title: copy.title,
    line: copy.line,
    health:
      analysis.healthScore === null
        ? null
        : `Funnel health: ${formatNumber(analysis.healthScore)} out of 100`,
    biggest: topLeak
      ? `Biggest leak: ${topLeak.name} - ${formatPercent(topLeak.currentRate)} now, ${formatPercent(topLeak.targetRate)} target`
      : null,
    traffic:
      share !== null && share > 0
        ? `Fixing it is like buying ${formatPercent(share, 0)} more traffic.`
        : null,
    worth: options.includeRevenue && topLeak ? leakWorth(topLeak, options.currency) : null,
  };
}

export function summaryText(facts: ShareFacts, link: string | null): string {
  return [
    `${facts.title} - my Growth Leak diagnosis`,
    facts.line,
    ...(facts.health ? [facts.health] : []),
    ...(facts.biggest ? [facts.biggest] : []),
    ...(facts.worth ? [`${facts.worth}.`] : []),
    ...(facts.traffic ? [facts.traffic] : []),
    ...(link ? [link] : []),
  ].join("\n");
}
