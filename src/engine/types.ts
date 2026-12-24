export type RevenueModel = "recurring" | "one-off";
export type StepType = "interest" | "activation" | "purchase";

/** One stage of the funnel. `target` and `stepType` describe the step INTO this stage. */
export interface StageInput {
  name: string;
  /** Monthly users at this stage. May be fractional. */
  count: number;
  /** Target conversion into this stage, as a fraction (0-1). Ignored on the first stage. */
  target: number | null;
  stepType: StepType;
}

export interface FunnelInput {
  revenueModel: RevenueModel;
  /** Visitors first, paying customers last. */
  stages: StageInput[];
  /** P: revenue per customer, per month (recurring) or per order (one-off). */
  revenuePerCustomer: number;
  /** S: monthly acquisition spend. */
  spend: number | null;
  /** s: monthly customer retention as a fraction. Recurring only. */
  retention: number | null;
  /** st: target monthly retention as a fraction. Recurring only. */
  retentionTarget: number | null;
  /** q: average repeat orders per customer in 12 months. One-off only. */
  repeatOrders: number | null;
}

export type TwelveMonthBasis = "retention" | "first-payments" | "one-off";

export interface TwelveMonthFactor {
  multiplier: number;
  basis: TwelveMonthBasis;
  /** True when a one-off business left repeat orders blank and 0 was used. */
  repeatOrdersAssumedZero: boolean;
}

export interface TrafficEquivalent {
  /** C' / C - 1. Null when there are no customers today to compare with. */
  share: number | null;
  /** N0 x (C' / C - 1). */
  extraVisitors: number | null;
  /** extraVisitors x (S / N0). Null when spend is blank. */
  monthlyCost: number | null;
}

/** A change to test. Step index i is the step from stage i to stage i + 1. */
export interface ScenarioChange {
  rates?: Readonly<Record<number, number>>;
  retention?: number;
}

export interface ScenarioResult {
  rates: number[];
  customers: number;
  extraCustomers: number;
  monthlyRevenue: number;
  monthlyUplift: number;
  /** 12-month value of customers won over the next year, under this scenario. */
  twelveMonthValue: number;
  twelveMonthUplift: number;
  overallConversion: number;
  costPerCustomer: number | null;
  traffic: TrafficEquivalent;
}

export interface StepAnalysis {
  /** Step i runs from stage i to stage i + 1. */
  index: number;
  fromName: string;
  toName: string;
  stepType: StepType;
  usersIn: number;
  usersOut: number;
  /** Conversion as a fraction. 0 when nobody enters the step. */
  rate: number;
  /** False when nobody enters the step, so the rate cannot be measured. */
  rateDefined: boolean;
  target: number | null;
  usersLost: number;
  /** Users lost because the step is below target. 0 when there is no leak. */
  usersLostToGap: number;
  isLeak: boolean;
  /** Result of fixing only this step. Null when it is not a leak. */
  opportunity: ScenarioResult | null;
}

export interface Leak {
  kind: "step" | "retention";
  /** Step index for funnel leaks, null for retention. */
  stepIndex: number | null;
  name: string;
  stepType: StepType | "retention";
  currentRate: number;
  targetRate: number;
  extraCustomers: number | null;
  monthlyUplift: number | null;
  twelveMonthValue: number;
  traffic: TrafficEquivalent | null;
  /** 1 for the most valuable leak. Null when leaks cannot be ranked. */
  rank: number | null;
}

export type RankBasis = "twelve-month" | "monthly";

export interface Analysis {
  visitors: number;
  rates: number[];
  customers: number;
  monthlyRevenue: number;
  overallConversion: number;
  costPerCustomer: number | null;
  twelveMonth: TwelveMonthFactor;
  twelveMonthValue: number;
  steps: StepAnalysis[];
  allTargetsSet: boolean;
  /** Leaks, most valuable first when `ranked` is true, otherwise in funnel order. */
  leaks: Leak[];
  ranked: boolean;
  rankBasis: RankBasis;
  /** 0-100. Null until every step has a target. */
  healthScore: number | null;
  /** Every below-target step fixed at once, chain recalculated once. Null with no funnel leaks. */
  combinedFunnel: ScenarioResult | null;
  /** Funnel fixes plus the retention fix, recalculated once. Null without a retention leak. */
  combinedWithRetention: ScenarioResult | null;
  /** C x P x (K(st) - K(s)). Null unless both retention figures are known. */
  retentionOpportunity: number | null;
}

export interface ValidationIssue {
  /** For example "stages.1.count" or "revenuePerCustomer". */
  field: string;
  message: string;
}
