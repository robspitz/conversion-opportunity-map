import { describe, expect, it } from "vitest";

import { WORTH_IT_URL } from "@/config";
import { EXPERIMENTS } from "@/data/experiments";
import { SAMPLE_FORM, SAMPLE_INPUT } from "@/data/sample";
import { analyse, formatMoney, formatNumber, type FunnelInput } from "@/engine";
import { partGapScenario, partRetentionGapScenario, testPlan } from "@/engine/experiment";
import {
  DEFAULT_FIX_SETTINGS,
  dataQualityScore,
  prioritise,
  type FixSettings,
} from "@/engine/priority";
import { bestSprint, sprintEffort, sprintResult } from "@/engine/sprint";
import { EMPTY_ANSWERS } from "@/journey/quick";
import { experimentText, worthItUrl } from "@/journey/worth-it";

const analysis = analyse(SAMPLE_INPUT);
const SIGNUP = "step-0";
const ACTIVATION = "step-1";
const PAID = "step-2";

describe("default currency", () => {
  it("is dollars for the sample and for a new diagnosis", () => {
    expect(SAMPLE_FORM.currency).toBe("$");
    expect(EMPTY_ANSWERS.currency).toBe("$");
    expect(formatMoney(analysis.monthlyRevenue, SAMPLE_FORM.currency)).toBe("$6,000");
  });
});

describe("one sprint", () => {
  const efforts = { [SIGNUP]: 2, [ACTIVATION]: 3, [PAID]: 2 };

  it("best sprint for the sample is signup plus activation: 72 customers, $3,600 a month", () => {
    const best = bestSprint(SAMPLE_INPUT, analysis, efforts, { includeRetention: false });
    expect(best?.keys).toEqual([SIGNUP, ACTIVATION]);
    expect(best?.effort).toBe(5);
    expect(best?.result.extraCustomers).toBeCloseTo(72, 9);
    expect(formatMoney(best?.result.monthlyUplift, "$")).toBe("$3,600");
  });

  it("recalculates the chain once rather than adding the two fixes together", () => {
    const combined = sprintResult(SAMPLE_INPUT, analysis, [SIGNUP, ACTIVATION]);
    expect(combined.monthlyUplift).toBeCloseTo(3600, 9);
    // The two fixes on their own add up to $3,200, which would be wrong.
    expect(1200 + 2000).toBeLessThan(combined.monthlyUplift);
  });

  it("never spends more than 5 points", () => {
    const best = bestSprint(SAMPLE_INPUT, analysis, efforts);
    expect(best).not.toBeNull();
    expect(sprintEffort(best?.keys ?? [], efforts)).toBeLessThanOrEqual(5);
  });

  it("uses a default effort of 3, so only one patch fits", () => {
    const best = bestSprint(SAMPLE_INPUT, analysis);
    expect(best?.keys).toEqual([ACTIVATION]);
    expect(best?.effort).toBe(3);
  });

  it("breaks ties by lower total effort", () => {
    // Two steps with the same gap are worth the same, so the cheaper one wins.
    const twins: FunnelInput = {
      ...SAMPLE_INPUT,
      retention: null,
      retentionTarget: null,
      stages: [
        { name: "Visitors", count: 10000, target: null, stepType: "interest" },
        { name: "Leads", count: 1000, target: 0.2, stepType: "interest" },
        { name: "Customers", count: 100, target: 0.2, stepType: "purchase" },
      ],
    };
    const best = bestSprint(twins, analyse(twins), { "step-0": 5, "step-1": 4 });
    expect(best?.keys).toEqual(["step-1"]);
    expect(best?.effort).toBe(4);
  });

  it("returns nothing when there are no leaks", () => {
    const tight: FunnelInput = {
      ...SAMPLE_INPUT,
      retentionTarget: null,
      stages: SAMPLE_INPUT.stages.map((stage) => ({ ...stage, target: stage.target && 0.01 })),
    };
    expect(bestSprint(tight, analyse(tight))).toBeNull();
  });
});

describe("priority", () => {
  const byKey = (settings: Record<string, FixSettings> = {}) =>
    new Map(prioritise(analysis, settings).map((item) => [item.leakKey, item]));

  it("data quality follows the rules of thumb", () => {
    expect(dataQualityScore(1000, 100)).toBe(5);
    expect(dataQualityScore(999, 100)).toBe(3);
    expect(dataQualityScore(100, 10)).toBe(3);
    expect(dataQualityScore(99, 10)).toBe(1);
  });

  it("keeps leaks in value order, with a plain-English reason and no weighted score", () => {
    const list = prioritise(analysis);
    expect(list.map((item) => item.leakKey)).toEqual([ACTIVATION, SIGNUP, PAID, "retention"]);
    expect(list.map((item) => item.rank)).toEqual([1, 2, 3, 4]);
    const activation = byKey().get(ACTIVATION);
    expect(activation?.reason).toBe(
      "Ranked first because it's worth the most and your data is solid.",
    );
    expect(activation?.category).toBe("high-impact");
    expect(activation).not.toHaveProperty("score");
    expect(activation).not.toHaveProperty("factors");
  });

  it("assigns the first category that applies", () => {
    const scores = byKey({
      [SIGNUP]: { effort: 2, confidence: "some", speed: "fast" },
      [ACTIVATION]: { effort: 1, confidence: "guess", speed: "fast" },
    });
    expect(scores.get(ACTIVATION)?.category).toBe("investigate");
    expect(scores.get(SIGNUP)?.category).toBe("quick-win");
    expect(scores.get(PAID)?.category).toBe("longer-term");
    expect(scores.get("retention")?.category).toBe("longer-term");
  });

  it("an easy fix says so in its reason", () => {
    const paid = byKey({ [PAID]: { ...DEFAULT_FIX_SETTINGS, effort: 1 } }).get(PAID);
    expect(paid?.reason).toBe(
      "Ranked third because it's easy to fix, even though it's worth less than your biggest leak.",
    );
  });

  it("gives nothing while a target is missing", () => {
    const missing: FunnelInput = {
      ...SAMPLE_INPUT,
      stages: SAMPLE_INPUT.stages.map((stage, index) =>
        index === 2 ? { ...stage, target: null } : stage,
      ),
    };
    expect(prioritise(analyse(missing))).toEqual([]);
  });
});

describe("experiments", () => {
  it("has three or four experiments for every kind of leak", () => {
    for (const type of ["interest", "activation", "purchase", "retention"] as const) {
      const count = EXPERIMENTS.filter((experiment) => experiment.type === type).length;
      expect(count).toBeGreaterThanOrEqual(3);
      expect(count).toBeLessThanOrEqual(4);
    }
  });

  it("closing a quarter of the activation gap is worth $500 a month", () => {
    expect(formatMoney(partGapScenario(SAMPLE_INPUT, 1)?.monthlyUplift, "$")).toBe("$500");
  });

  it("values a quarter of the retention gap over 12 months, with no monthly uplift", () => {
    const quarter = partRetentionGapScenario(SAMPLE_INPUT);
    expect(quarter?.monthlyUplift).toBe(0);
    expect(quarter?.twelveMonthUplift).toBeGreaterThan(0);
    expect(quarter?.twelveMonthUplift).toBeLessThan(22100);
  });

  it("signup and activation show 14 days", () => {
    for (const index of [0, 1]) {
      const step = analysis.steps[index];
      const plan = testPlan(step?.rate ?? 0, step?.target ?? null, step?.usersIn ?? 0);
      expect(plan?.days).toBe(14);
      expect(plan?.enoughTraffic).toBe(true);
    }
    expect(testPlan(0.3, 0.4, 2000)?.usersPerVersion).toBeCloseTo(336, 9);
  });

  it("paid shows about 649 days and not enough traffic", () => {
    const plan = testPlan(0.2, 0.22, 600);
    expect(plan?.usersPerVersion).toBeCloseTo(6400, 6);
    expect(formatNumber(plan?.days)).toBe("649");
    expect(plan?.enoughTraffic).toBe(false);
  });

  it("gives no plan without a gap or without users", () => {
    expect(testPlan(0.4, 0.4, 2000)).toBeNull();
    expect(testPlan(0.3, null, 2000)).toBeNull();
    expect(testPlan(0.3, 0.4, 0)).toBeNull();
  });
});

describe("Worth It? link and copy", () => {
  const experiment = EXPERIMENTS.find((item) => item.type === "activation");
  if (!experiment) throw new Error("No activation experiment");
  const brief = {
    experiment,
    metric: "Signups to Activated conversion",
    currentRate: 0.3,
    targetRate: 0.4,
    monthlyVisitors: 2000,
    revenuePerCustomer: 50,
  };

  it("puts the name, metric, rates, step traffic and monthly customer price after the #", () => {
    const url = worthItUrl(WORTH_IT_URL, brief);
    expect(url?.startsWith("https://worthit.robspitz.com#")).toBe(true);
    const params = new URLSearchParams(url?.split("#")[1]);
    expect(params.get("experiment")).toBe(experiment.name);
    expect(params.get("metric")).toBe("Signups to Activated conversion");
    expect(params.get("current")).toBe("30");
    expect(params.get("target")).toBe("40");
    expect(params.get("monthlyVisitors")).toBe("2000");
    expect(params.get("revenuePerCustomer")).toBe("50");
    expect([...params.keys()]).toEqual(["experiment", "metric", "current", "target", "monthlyVisitors", "revenuePerCustomer"]);
  });

  it("leaves out all other revenue figures, and keeps copied text revenue-free", () => {
    const text = `${worthItUrl(WORTH_IT_URL, brief)}\n${experimentText(brief, null)}`;
    expect(text).not.toMatch(/[$£€]/);
    expect(text).not.toContain("6000");
    expect(text).not.toContain("80000");
    expect(experimentText(brief, null)).not.toContain("50");
  });

  it("omits unknown monthly price and preserves zero and fractional step traffic", () => {
    for (const monthlyVisitors of [0, 123.45]) {
      const url = worthItUrl(WORTH_IT_URL, { ...brief, monthlyVisitors, revenuePerCustomer: null });
      const params = new URLSearchParams(url?.split("#")[1]);
      expect(params.get("monthlyVisitors")).toBe(String(monthlyVisitors));
      expect(params.has("revenuePerCustomer")).toBe(false);
    }
  });

  it("never passes non-finite or invalid traffic or price", () => {
    for (const value of [NaN, Infinity, -1]) {
      const url = worthItUrl(WORTH_IT_URL, { ...brief, monthlyVisitors: value, revenuePerCustomer: value });
      const params = new URLSearchParams(url?.split("#")[1]);
      expect(params.has("monthlyVisitors")).toBe(false);
      expect(params.has("revenuePerCustomer")).toBe(false);
    }
  });

  it("hides the link when the address isn't set", () => {
    expect(worthItUrl("", brief)).toBeNull();
  });
});
