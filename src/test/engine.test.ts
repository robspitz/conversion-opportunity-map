import { describe, expect, it } from "vitest";

import { SAMPLE_FORM, SAMPLE_INPUT } from "@/data/sample";
import { acquisitionEconomics } from "@/engine/acquisition";
import {
  analyse,
  chainCustomers,
  formatMoney,
  formatNumber,
  formatPercent,
  kFactor,
  parseForm,
  presetRates,
  retentionOpportunity,
  runScenario,
  stepRates,
  validateInput,
  type Analysis,
  type FunnelInput,
  type ScenarioResult,
} from "@/engine";

const clone = (): FunnelInput => structuredClone(SAMPLE_INPUT);

describe("acquisition cost versus lifetime revenue", () => {
  it("flags the sample: CAC $667 exceeds about $500 lifetime revenue at 10% churn", () => {
    const result = acquisitionEconomics(SAMPLE_INPUT, analyse(SAMPLE_INPUT).costPerCustomer);
    expect(result?.churn).toBeCloseTo(0.1, 12);
    expect(result?.lifetimeRevenue).toBeCloseTo(500, 12);
    expect(result?.costPerCustomer).toBeCloseTo(80000 / 120, 12);
    expect(result?.exceedsLifetimeRevenue).toBe(true);
  });

  it("flags only cost above lifetime revenue, not equal or below", () => {
    const input = { ...SAMPLE_INPUT, retention: 0.5 };
    expect(acquisitionEconomics(input, 101)?.exceedsLifetimeRevenue).toBe(true);
    expect(acquisitionEconomics(input, 100)?.exceedsLifetimeRevenue).toBe(false);
    expect(acquisitionEconomics(input, 99)?.exceedsLifetimeRevenue).toBe(false);
  });

  it("does not invent lifetime revenue with missing retention, no churn or one-off revenue", () => {
    expect(acquisitionEconomics({ ...SAMPLE_INPUT, retention: null }, 667)).toBeNull();
    expect(acquisitionEconomics({ ...SAMPLE_INPUT, retention: 1 }, 667)).toBeNull();
    expect(acquisitionEconomics({ ...SAMPLE_INPUT, revenueModel: "one-off" }, 667)).toBeNull();
    expect(acquisitionEconomics(SAMPLE_INPUT, null)).toBeNull();
    expect(acquisitionEconomics(SAMPLE_INPUT, Infinity)).toBeNull();
    expect(acquisitionEconomics({ ...SAMPLE_INPUT, retention: NaN }, 667)).toBeNull();
  });

  it("handles 100% churn as one month's revenue", () => {
    expect(acquisitionEconomics({ ...SAMPLE_INPUT, retention: 0 }, 51)?.lifetimeRevenue).toBe(50);
    expect(acquisitionEconomics({ ...SAMPLE_INPUT, retention: 0 }, 51)?.exceedsLifetimeRevenue).toBe(true);
  });
});

/** Every number anywhere in a result must be finite: never NaN or Infinity. */
function expectAllFinite(value: unknown, path = "result"): void {
  if (typeof value === "number") {
    expect(Number.isFinite(value), `${path} is ${value}`).toBe(true);
  } else if (Array.isArray(value)) {
    value.forEach((item, index) => expectAllFinite(item, `${path}[${index}]`));
  } else if (value !== null && typeof value === "object") {
    for (const [key, item] of Object.entries(value)) expectAllFinite(item, `${path}.${key}`);
  }
}

const leakFor = (analysis: Analysis, stepIndex: number | null) => {
  const leak = analysis.leaks.find((item) => item.stepIndex === stepIndex);
  if (!leak) throw new Error(`No leak for step ${stepIndex}`);
  return leak;
};

describe("section 4 test case: the sample company", () => {
  const analysis = analyse(SAMPLE_INPUT);

  it("works out step conversion and customers", () => {
    expect(analysis.rates[0]).toBeCloseTo(0.05, 12);
    expect(analysis.rates[1]).toBeCloseTo(0.3, 12);
    expect(analysis.rates[2]).toBeCloseTo(0.2, 12);
    expect(analysis.customers).toBeCloseTo(120, 9);
    expect(analysis.overallConversion).toBeCloseTo(0.003, 12);
  });

  it("monthly new-customer revenue is $6,000", () => {
    expect(analysis.monthlyRevenue).toBeCloseTo(6000, 9);
    expect(formatMoney(analysis.monthlyRevenue, "$")).toBe("$6,000");
  });

  it("cost per customer is $666.67", () => {
    expect(formatMoney(analysis.costPerCustomer, "$", 2)).toBe("$666.67");
  });

  it("health score is 57", () => {
    expect(analysis.healthScore).toBeCloseTo((120 / 211.2) * 100, 9);
    expect(formatNumber(analysis.healthScore)).toBe("57");
  });

  it.each([
    { fix: "Activation to 40%", step: 1, customers: 40, monthly: 2000, year: "$110,837" },
    { fix: "Signup to 6%", step: 0, customers: 24, monthly: 1200, year: "$66,502" },
    { fix: "Paid to 22%", step: 2, customers: 12, monthly: 600, year: "$33,251" },
  ])("$fix", ({ step, customers, monthly, year }) => {
    const leak = leakFor(analysis, step);
    expect(leak.extraCustomers).toBeCloseTo(customers, 9);
    expect(leak.monthlyUplift).toBeCloseTo(monthly, 9);
    expect(formatMoney(leak.twelveMonthValue, "$")).toBe(year);
  });

  it("retention to 92% is worth $22,100 over 12 months", () => {
    expect(formatMoney(analysis.retentionOpportunity, "$")).toBe("$22,100");
    const leak = leakFor(analysis, null);
    expect(leak.kind).toBe("retention");
    expect(leak.extraCustomers).toBeNull();
    expect(leak.monthlyUplift).toBeNull();
    expect(formatMoney(leak.twelveMonthValue, "$")).toBe("$22,100");
  });

  it("all three funnel fixes: 91.2 customers, $4,560 a month, $252,709 over 12 months", () => {
    const combined = analysis.combinedFunnel as ScenarioResult;
    expect(combined.extraCustomers).toBeCloseTo(91.2, 9);
    expect(combined.monthlyUplift).toBeCloseTo(4560, 9);
    expect(formatMoney(combined.twelveMonthUplift, "$")).toBe("$252,709");
  });

  it("the combined figure is recalculated, not a sum of the parts", () => {
    const combined = analysis.combinedFunnel as ScenarioResult;
    const sum = [0, 1, 2].reduce((total, step) => total + (leakFor(analysis, step).monthlyUplift ?? 0), 0);
    expect(sum).toBeCloseTo(3800, 9);
    expect(combined.monthlyUplift).toBeGreaterThan(sum);
  });

  it("the activation fix equals 13,333 extra visitors, or $26,667 of traffic a month", () => {
    const traffic = leakFor(analysis, 1).traffic;
    expect(formatNumber(traffic?.extraVisitors)).toBe("13,333");
    expect(formatMoney(traffic?.monthlyCost, "$")).toBe("$26,667");
    expect(formatPercent(traffic?.share, 0)).toBe("33%");
  });

  it("ranks by 12-month value: activation, signup, paid, retention", () => {
    expect(analysis.ranked).toBe(true);
    expect(analysis.rankBasis).toBe("twelve-month");
    expect(analysis.leaks.map((leak) => leak.stepIndex)).toEqual([1, 0, 2, null]);
    expect(analysis.leaks.map((leak) => leak.rank)).toEqual([1, 2, 3, 4]);
  });

  it("the biggest drop is not the most valuable leak", () => {
    const biggestDrop = [...analysis.steps].sort((a, b) => b.usersLost - a.usersLost)[0];
    expect(biggestDrop?.index).toBe(0);
    expect(biggestDrop?.usersLost).toBe(38000);
    expect(analysis.leaks[0]?.stepIndex).toBe(1);
  });

  it("splits users lost into the total and the part due to the gap", () => {
    expect(analysis.steps[1]?.usersLost).toBe(1400);
    expect(analysis.steps[1]?.usersLostToGap).toBeCloseTo(200, 9);
  });

  it("12-month value uses K(s), the summed survival of 12 monthly cohorts", () => {
    let expected = 0;
    for (let m = 1; m <= 12; m += 1) for (let j = 0; j < m; j += 1) expected += 0.9 ** j;
    expect(kFactor(0.9)).toBeCloseTo(expected, 10);
    expect(kFactor(0)).toBe(12);
    expect(kFactor(1)).toBe(78);
    expect(analysis.twelveMonth.basis).toBe("retention");
    expect(analysis.twelveMonthValue).toBeCloseTo(6000 * expected, 6);
  });
});

describe("section 10 presets against the sample", () => {
  it.each([
    { name: "Careful", fraction: 0.25, shown: "$996", exact: 995.625 },
    { name: "Solid", fraction: 0.5, shown: "$2,085", exact: 2085 },
    { name: "Full fix", fraction: 1, shown: "$4,560", exact: 4560 },
  ])("$name gives about $shown a month", ({ fraction, shown, exact }) => {
    const result = runScenario(SAMPLE_INPUT, { rates: presetRates(SAMPLE_INPUT, fraction) });
    expect(result.monthlyUplift).toBeCloseTo(exact, 9);
    expect(formatMoney(result.monthlyUplift, "$")).toBe(shown);
  });

  it("never moves a rate beyond its target", () => {
    const rates = presetRates(SAMPLE_INPUT, 5);
    expect(rates[0]).toBeCloseTo(0.06, 12);
    expect(rates[1]).toBeCloseTo(0.4, 12);
    expect(rates[2]).toBeCloseTo(0.22, 12);
  });
});

describe("combined funnel and retention scenario", () => {
  const analysis = analyse(SAMPLE_INPUT);
  const combined = analysis.combinedWithRetention as ScenarioResult;

  it("recalculates customers and retention together, once", () => {
    // 211.2 customers a month at $50, valued at 92% retention, less today's value.
    const expected = 211.2 * 50 * kFactor(0.92) - 120 * 50 * kFactor(0.9);
    expect(combined.customers).toBeCloseTo(211.2, 9);
    expect(combined.monthlyUplift).toBeCloseTo(4560, 9);
    expect(combined.twelveMonthUplift).toBeCloseTo(expected, 6);
    expect(formatMoney(combined.twelveMonthUplift, "$")).toBe("$291,606");
  });

  it("is not the funnel figure plus the retention figure", () => {
    const funnel = (analysis.combinedFunnel as ScenarioResult).twelveMonthUplift;
    const naiveSum = funnel + (analysis.retentionOpportunity ?? 0);
    expect(formatMoney(naiveSum, "$")).toBe("$274,809");
    expect(combined.twelveMonthUplift).toBeGreaterThan(naiveSum);
  });

  it("matches a direct call with every change passed at once", () => {
    const direct = runScenario(SAMPLE_INPUT, {
      rates: { 0: 0.06, 1: 0.4, 2: 0.22 },
      retention: 0.92,
    });
    expect(direct.twelveMonthUplift).toBeCloseTo(combined.twelveMonthUplift, 9);
  });
});

describe("edge cases", () => {
  it("zero users at a stage: no NaN or Infinity anywhere", () => {
    const input = clone();
    input.stages[1]!.count = 0;
    input.stages[2]!.count = 0;
    input.stages[3]!.count = 0;
    const analysis = analyse(input);
    expectAllFinite(analysis);
    expect(analysis.customers).toBe(0);
    expect(analysis.monthlyRevenue).toBe(0);
    expect(analysis.costPerCustomer).toBeNull();
    expect(analysis.steps[1]?.rateDefined).toBe(false);
    expect(analysis.steps[1]?.rate).toBe(0);
    expect(leakFor(analysis, 0).traffic?.share).toBeNull();
    expect(leakFor(analysis, 0).traffic?.extraVisitors).toBeNull();
    expect(formatMoney(analysis.costPerCustomer, "$", 2)).toBe("–");
  });

  it("zero paying customers only: fixes still have a value, traffic equivalent does not", () => {
    const input = clone();
    input.stages[3]!.count = 0;
    const analysis = analyse(input);
    expectAllFinite(analysis);
    expect(analysis.healthScore).toBe(0);
    // Paid to 22% of 600 activated users.
    expect(leakFor(analysis, 2).extraCustomers).toBeCloseTo(132, 9);
    expect(leakFor(analysis, 2).traffic?.extraVisitors).toBeNull();
  });

  it("a step at 100% is not a leak", () => {
    const input = clone();
    input.stages[2]!.count = 2000;
    input.stages[2]!.target = 1;
    const analysis = analyse(input);
    expectAllFinite(analysis);
    expect(analysis.rates[1]).toBe(1);
    expect(analysis.steps[1]?.isLeak).toBe(false);
    expect(analysis.steps[1]?.opportunity).toBeNull();
    expect(analysis.steps[1]?.usersLost).toBe(0);
  });

  it("a missing target: no ranking and no health score, and nothing invented", () => {
    const input = clone();
    input.stages[2]!.target = null;
    const analysis = analyse(input);
    expectAllFinite(analysis);
    expect(analysis.allTargetsSet).toBe(false);
    expect(analysis.ranked).toBe(false);
    expect(analysis.healthScore).toBeNull();
    expect(analysis.leaks.every((leak) => leak.rank === null)).toBe(true);
    expect(analysis.steps[1]?.target).toBeNull();
    expect(analysis.steps[1]?.isLeak).toBe(false);
    expect(analysis.steps[1]?.opportunity).toBeNull();
    // Steps that do have a target still show what they are worth.
    expect(leakFor(analysis, 0).monthlyUplift).toBeCloseTo(1200, 9);
    expect(presetRates(input, 1)[1]).toBeUndefined();
  });

  it("no targets at all: the funnel and drop-offs only", () => {
    const input = clone();
    input.stages.forEach((stage) => {
      stage.target = null;
    });
    input.retentionTarget = null;
    const analysis = analyse(input);
    expectAllFinite(analysis);
    expect(analysis.leaks).toEqual([]);
    expect(analysis.ranked).toBe(false);
    expect(analysis.healthScore).toBeNull();
    expect(analysis.combinedFunnel).toBeNull();
    expect(analysis.steps.map((step) => step.usersLost)).toEqual([38000, 1400, 480]);
  });

  it("missing retention: first payments only, ranked by monthly uplift", () => {
    const input = clone();
    input.retention = null;
    const analysis = analyse(input);
    expectAllFinite(analysis);
    expect(analysis.twelveMonth.basis).toBe("first-payments");
    expect(analysis.twelveMonthValue).toBeCloseTo(120 * 50 * 12, 9);
    expect(analysis.retentionOpportunity).toBeNull();
    expect(retentionOpportunity(input)).toBeNull();
    expect(analysis.rankBasis).toBe("monthly");
    expect(analysis.leaks.map((leak) => leak.stepIndex)).toEqual([1, 0, 2]);
    expect(leakFor(analysis, 1).twelveMonthValue).toBeCloseTo(40 * 50 * 12, 9);
    expect(analysis.combinedWithRetention).toBeNull();
  });

  it("missing target retention: no retention opportunity", () => {
    const input = clone();
    input.retentionTarget = null;
    const analysis = analyse(input);
    expect(analysis.retentionOpportunity).toBeNull();
    expect(analysis.leaks.some((leak) => leak.kind === "retention")).toBe(false);
  });

  it("missing spend: no cost per customer and no traffic cost", () => {
    const input = clone();
    input.spend = null;
    const analysis = analyse(input);
    expectAllFinite(analysis);
    expect(analysis.costPerCustomer).toBeNull();
    const traffic = leakFor(analysis, 1).traffic;
    expect(formatNumber(traffic?.extraVisitors)).toBe("13,333");
    expect(traffic?.monthlyCost).toBeNull();
  });

  it("a step already above its target has zero opportunity and is not a leak", () => {
    const input = clone();
    input.stages[2]!.target = 0.25;
    const analysis = analyse(input);
    expectAllFinite(analysis);
    expect(analysis.steps[1]?.isLeak).toBe(false);
    expect(analysis.steps[1]?.usersLostToGap).toBe(0);
    expect(analysis.leaks.some((leak) => leak.stepIndex === 1)).toBe(false);
    // The rate is never pulled down to the target.
    expect(presetRates(input, 1)[1]).toBeUndefined();
    expect(analysis.combinedFunnel?.rates[1]).toBeCloseTo(0.3, 12);
    // Health: 120 / (40,000 x 6% x 30% x 22%).
    expect(analysis.healthScore).toBeCloseTo((120 / 158.4) * 100, 9);
  });

  it("no leaks at all: health is 100 and there is nothing to rank", () => {
    const input = clone();
    input.stages[1]!.target = 0.05;
    input.stages[2]!.target = 0.3;
    input.stages[3]!.target = 0.2;
    input.retentionTarget = 0.9;
    const analysis = analyse(input);
    expect(analysis.leaks).toEqual([]);
    expect(analysis.healthScore).toBeCloseTo(100, 9);
    expect(analysis.retentionOpportunity).toBe(0);
  });

  it("one-off purchases: 12 x (1 + q), with q treated as 0 when blank", () => {
    const input = clone();
    input.revenueModel = "one-off";
    input.retention = null;
    input.retentionTarget = null;
    const blank = analyse(input);
    expect(blank.twelveMonth.repeatOrdersAssumedZero).toBe(true);
    expect(blank.twelveMonthValue).toBeCloseTo(120 * 50 * 12, 9);
    input.repeatOrders = 1.5;
    const repeat = analyse(input);
    expect(repeat.twelveMonth.repeatOrdersAssumedZero).toBe(false);
    expect(repeat.twelveMonthValue).toBeCloseTo(120 * 50 * 12 * 2.5, 9);
    expect(repeat.retentionOpportunity).toBeNull();
  });

  it("keeps fractional customers and full precision", () => {
    const result = runScenario(SAMPLE_INPUT, { rates: presetRates(SAMPLE_INPUT, 0.25) });
    expect(result.customers).toBeCloseTo(139.9125, 10);
    expect(chainCustomers(40000, stepRates([40000, 2000, 600, 120]))).toBeCloseTo(120, 10);
  });
});

describe("validation", () => {
  const messages = (input: FunnelInput) => validateInput(input).map((issue) => issue.message);

  it("accepts the sample", () => {
    expect(validateInput(SAMPLE_INPUT)).toEqual([]);
    expect(parseForm(SAMPLE_FORM).input).toEqual(SAMPLE_INPUT);
  });

  it("a stage can't be larger than the one before, and says why", () => {
    const input = clone();
    input.stages[1]!.count = 50000;
    expect(messages(input)).toContain(
      "Signups can't exceed visitors. Are both figures for the same month?",
    );
  });

  it("counts can't be negative and visitors must be above zero", () => {
    const negative = clone();
    negative.stages[3]!.count = -1;
    expect(messages(negative)).toContain("Paying can't be negative.");
    const empty = clone();
    empty.stages.forEach((stage) => {
      stage.count = 0;
    });
    expect(messages(empty)).toContain("Visitors must be above zero.");
  });

  it("targets and retention must be between 0% and 100%", () => {
    const input = clone();
    input.stages[1]!.target = 1.2;
    input.retention = 1.01;
    input.retentionTarget = -0.1;
    const fields = validateInput(input).map((issue) => issue.field);
    expect(fields).toEqual(["stages.1.target", "retention", "retentionTarget"]);
  });

  it("revenue per customer is required, and a funnel has 3 to 8 stages", () => {
    const input = clone();
    input.revenuePerCustomer = 0;
    input.stages = input.stages.slice(0, 2);
    const fields = validateInput(input).map((issue) => issue.field);
    expect(fields).toContain("revenuePerCustomer");
    expect(fields).toContain("stages");
  });

  it("the form rejects text that is not a number and returns no input", () => {
    const form = structuredClone(SAMPLE_FORM);
    form.stages[1]!.count = "lots";
    form.revenuePerCustomer = "";
    const parsed = parseForm(form);
    expect(parsed.input).toBeNull();
    expect(parsed.issues.map((issue) => issue.field)).toEqual([
      "stages.1.count",
      "revenuePerCustomer",
    ]);
  });

  it("blank optional fields become unknown, never zero or a guess", () => {
    const form = structuredClone(SAMPLE_FORM);
    form.stages[2]!.target = "";
    form.spend = "";
    form.retention = "";
    const parsed = parseForm(form);
    expect(parsed.input?.stages[2]?.target).toBeNull();
    expect(parsed.input?.spend).toBeNull();
    expect(parsed.input?.retention).toBeNull();
  });
});

describe("display formatting", () => {
  it("never prints NaN or Infinity", () => {
    for (const bad of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, null, undefined]) {
      expect(formatMoney(bad, "$")).toBe("–");
      expect(formatNumber(bad)).toBe("–");
      expect(formatPercent(bad)).toBe("–");
    }
  });

  it("rounds only at the edge", () => {
    expect(formatNumber(91.2, 1)).toBe("91.2");
    expect(formatPercent(0.05)).toBe("5%");
    expect(formatMoney(995.625, "$")).toBe("$996");
  });
});
