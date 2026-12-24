// Growth Leak calculation engine.
// Pure and framework-free. Full precision throughout: round only for display.
import type {
  Analysis,
  FunnelInput,
  Leak,
  RankBasis,
  RevenueModel,
  ScenarioChange,
  ScenarioResult,
  StepAnalysis,
  TrafficEquivalent,
  TwelveMonthFactor,
} from "./types";

const finite = (value: number): number => (Number.isFinite(value) ? value : 0);
const finiteOrNull = (value: number): number | null => (Number.isFinite(value) ? value : null);

/** Step conversion ri = Ni / N(i-1). A step nobody enters has a rate of 0. */
export function stepRates(counts: readonly number[]): number[] {
  const rates: number[] = [];
  for (let i = 1; i < counts.length; i += 1) {
    const previous = counts[i - 1] ?? 0;
    const current = counts[i] ?? 0;
    rates.push(previous > 0 ? finite(current / previous) : 0);
  }
  return rates;
}

/** C = N0 x r1 x r2 x ... x rn. */
export function chainCustomers(visitors: number, rates: readonly number[]): number {
  let customers = visitors;
  for (const rate of rates) customers *= rate;
  return finite(customers);
}

/** K(s): for each month m from 1 to 12, the sum of s^0 + s^1 + ... + s^(m-1). */
export function kFactor(retention: number): number {
  let total = 0;
  let monthSum = 0;
  let power = 1;
  for (let month = 1; month <= 12; month += 1) {
    monthSum += power;
    power *= retention;
    total += monthSum;
  }
  return total;
}

/** The multiplier that turns monthly new-customer revenue into 12-month value. */
export function twelveMonthFactor(
  revenueModel: RevenueModel,
  retention: number | null,
  repeatOrders: number | null,
): TwelveMonthFactor {
  if (revenueModel === "one-off") {
    return {
      multiplier: 12 * (1 + (repeatOrders ?? 0)),
      basis: "one-off",
      repeatOrdersAssumedZero: repeatOrders === null,
    };
  }
  if (retention === null) {
    return { multiplier: 12, basis: "first-payments", repeatOrdersAssumedZero: false };
  }
  return { multiplier: kFactor(retention), basis: "retention", repeatOrdersAssumedZero: false };
}

function trafficEquivalent(
  visitors: number,
  customers: number,
  scenarioCustomers: number,
  spend: number | null,
): TrafficEquivalent {
  if (!(customers > 0) || !(visitors > 0)) {
    return { share: null, extraVisitors: null, monthlyCost: null };
  }
  const share = finiteOrNull(scenarioCustomers / customers - 1);
  if (share === null) return { share: null, extraVisitors: null, monthlyCost: null };
  const extraVisitors = visitors * share;
  return {
    share,
    extraVisitors,
    monthlyCost: spend === null ? null : finiteOrNull(extraVisitors * (spend / visitors)),
  };
}

const counts = (input: FunnelInput): number[] => input.stages.map((stage) => stage.count);

/**
 * Apply a change and recalculate the whole chain once.
 * Never add individual opportunities together: pass every change in one call.
 */
export function runScenario(input: FunnelInput, change: ScenarioChange = {}): ScenarioResult {
  const visitors = input.stages[0]?.count ?? 0;
  const baseRates = stepRates(counts(input));
  const rates = baseRates.map((rate, index) => change.rates?.[index] ?? rate);
  const price = input.revenuePerCustomer;

  const baseCustomers = chainCustomers(visitors, baseRates);
  const customers = chainCustomers(visitors, rates);

  const baseFactor = twelveMonthFactor(input.revenueModel, input.retention, input.repeatOrders);
  const scenarioRetention =
    input.revenueModel === "recurring" && change.retention !== undefined
      ? change.retention
      : input.retention;
  const factor = twelveMonthFactor(input.revenueModel, scenarioRetention, input.repeatOrders);

  const baseTwelveMonth = baseCustomers * price * baseFactor.multiplier;
  const twelveMonthValue = customers * price * factor.multiplier;

  return {
    rates,
    customers,
    extraCustomers: customers - baseCustomers,
    monthlyRevenue: customers * price,
    monthlyUplift: (customers - baseCustomers) * price,
    twelveMonthValue,
    twelveMonthUplift: twelveMonthValue - baseTwelveMonth,
    overallConversion: visitors > 0 ? finite(customers / visitors) : 0,
    costPerCustomer:
      input.spend !== null && customers > 0 ? finiteOrNull(input.spend / customers) : null,
    traffic: trafficEquivalent(visitors, baseCustomers, customers, input.spend),
  };
}

/**
 * Rates after closing `fraction` of each gap to target (0.25, 0.5 or 1).
 * A rate never moves beyond its target, and steps without a target stay put.
 */
export function presetRates(input: FunnelInput, fraction: number): Record<number, number> {
  const share = Math.min(1, Math.max(0, fraction));
  const rates = stepRates(counts(input));
  const result: Record<number, number> = {};
  rates.forEach((rate, index) => {
    const target = input.stages[index + 1]?.target ?? null;
    if (target !== null && target > rate) result[index] = rate + share * (target - rate);
  });
  return result;
}

export const PRESETS = [
  { id: "careful", label: "Careful", fraction: 0.25 },
  { id: "solid", label: "Solid", fraction: 0.5 },
  { id: "full", label: "Full fix", fraction: 1 },
] as const;

/** C x P x (K(st) - K(s)). Needs both current and target retention. */
export function retentionOpportunity(input: FunnelInput): number | null {
  if (input.revenueModel !== "recurring") return null;
  if (input.retention === null || input.retentionTarget === null) return null;
  if (input.retentionTarget <= input.retention) return 0;
  const customers = chainCustomers(input.stages[0]?.count ?? 0, stepRates(counts(input)));
  return (
    customers *
    input.revenuePerCustomer *
    (kFactor(input.retentionTarget) - kFactor(input.retention))
  );
}

export function analyse(input: FunnelInput): Analysis {
  const stageCounts = counts(input);
  const visitors = stageCounts[0] ?? 0;
  const rates = stepRates(stageCounts);
  const base = runScenario(input);
  const twelveMonth = twelveMonthFactor(input.revenueModel, input.retention, input.repeatOrders);

  const steps: StepAnalysis[] = rates.map((rate, index) => {
    const from = input.stages[index];
    const to = input.stages[index + 1];
    const usersIn = from?.count ?? 0;
    const usersOut = to?.count ?? 0;
    const target = to?.target ?? null;
    // A leak exists only where a step converts below its target.
    const isLeak = target !== null && rate < target;
    return {
      index,
      fromName: from?.name ?? "",
      toName: to?.name ?? "",
      stepType: to?.stepType ?? "interest",
      usersIn,
      usersOut,
      rate,
      rateDefined: usersIn > 0,
      target,
      usersLost: usersIn - usersOut,
      usersLostToGap: isLeak && target !== null ? usersIn * (target - rate) : 0,
      isLeak,
      opportunity: isLeak && target !== null ? runScenario(input, { rates: { [index]: target } }) : null,
    };
  });

  const allTargetsSet = steps.length > 0 && steps.every((step) => step.target !== null);
  const fullFixRates = presetRates(input, 1);
  const hasFunnelLeak = steps.some((step) => step.isLeak);
  const combinedFunnel = hasFunnelLeak ? runScenario(input, { rates: fullFixRates }) : null;

  const retentionValue = retentionOpportunity(input);
  const hasRetentionLeak = retentionValue !== null && retentionValue > 0;
  const combinedWithRetention =
    hasRetentionLeak && input.retentionTarget !== null
      ? runScenario(input, { rates: fullFixRates, retention: input.retentionTarget })
      : null;

  // Rank by 12-month value when retention is known, so the retention leak and
  // the funnel leaks share the same basis. Otherwise rank by monthly uplift.
  const rankBasis: RankBasis =
    input.revenueModel === "recurring" && input.retention !== null ? "twelve-month" : "monthly";

  const leaks: Leak[] = [];
  for (const step of steps) {
    if (!step.isLeak || step.opportunity === null || step.target === null) continue;
    leaks.push({
      kind: "step",
      stepIndex: step.index,
      name: `${step.fromName} to ${step.toName}`,
      stepType: step.stepType,
      currentRate: step.rate,
      targetRate: step.target,
      extraCustomers: step.opportunity.extraCustomers,
      monthlyUplift: step.opportunity.monthlyUplift,
      twelveMonthValue: step.opportunity.twelveMonthUplift,
      traffic: step.opportunity.traffic,
      rank: null,
    });
  }
  if (hasRetentionLeak && input.retention !== null && input.retentionTarget !== null) {
    leaks.push({
      kind: "retention",
      stepIndex: null,
      name: "Retention",
      stepType: "retention",
      currentRate: input.retention,
      targetRate: input.retentionTarget,
      extraCustomers: null,
      monthlyUplift: null,
      twelveMonthValue: retentionValue,
      traffic: null,
      rank: null,
    });
  }

  // No ranking without targets: with a target missing, the unknown step could
  // be the most valuable leak, so any order would be a guess.
  const ranked = allTargetsSet;
  if (ranked) {
    const value = (leak: Leak): number =>
      rankBasis === "twelve-month" ? leak.twelveMonthValue : (leak.monthlyUplift ?? 0);
    leaks.sort((a, b) => value(b) - value(a));
    leaks.forEach((leak, index) => {
      leak.rank = index + 1;
    });
  }

  let healthScore: number | null = null;
  if (allTargetsSet) {
    const potential = combinedFunnel?.customers ?? base.customers;
    healthScore = potential > 0 ? finiteOrNull((base.customers / potential) * 100) : null;
  }

  return {
    visitors,
    rates,
    customers: base.customers,
    monthlyRevenue: base.monthlyRevenue,
    overallConversion: base.overallConversion,
    costPerCustomer: base.costPerCustomer,
    twelveMonth,
    twelveMonthValue: base.twelveMonthValue,
    steps,
    allTargetsSet,
    leaks,
    ranked,
    rankBasis,
    healthScore,
    combinedFunnel,
    combinedWithRetention,
    retentionOpportunity: retentionValue,
  };
}
