import { describe, expect, it } from "vitest";

import { SAMPLE_FORM, SAMPLE_INPUT } from "@/data/sample";
import { TEMPLATES } from "@/data/templates";
import {
  MAX_STAGES,
  MIN_STAGES,
  PRESETS,
  analyse,
  formatMoney,
  parseForm,
  presetRates,
  runScenario,
} from "@/engine";
import { lostSoFarThisMonth, monthElapsedShare } from "@/engine/month";
import { applyPatches, scalePatches } from "@/engine/patch";
import {
  EMPTY_ANSWERS,
  applyTemplate,
  buildQuickForm,
  checkCount,
  checkPrice,
  checkTarget,
} from "@/journey/quick";
import { parseSavedWork } from "@/journey/storage";

describe("opening counter", () => {
  it("is the combined monthly opportunity x the share of the month elapsed", () => {
    const combined = analyse(SAMPLE_INPUT).combinedFunnel?.monthlyUplift ?? null;
    expect(combined).toBeCloseTo(4560, 9);
    // The start of 16 June is exactly half way through a 30-day month.
    const halfway = new Date(2026, 5, 16, 0, 0, 0);
    expect(monthElapsedShare(halfway)).toBeCloseTo(0.5, 9);
    expect(lostSoFarThisMonth(combined, halfway)).toBeCloseTo(2280, 6);
    expect(lostSoFarThisMonth(combined, new Date(2026, 5, 1, 0, 0, 0))).toBe(0);
  });

  it("ticks up in pence", () => {
    const a = lostSoFarThisMonth(4560, new Date(2026, 5, 16, 0, 0, 0));
    const b = lostSoFarThisMonth(4560, new Date(2026, 5, 16, 0, 1, 0));
    expect(b - a).toBeGreaterThan(0.09);
    expect(b - a).toBeLessThan(0.12);
  });

  it("is zero, never NaN, when there is nothing to lose", () => {
    expect(lostSoFarThisMonth(null, new Date())).toBe(0);
    expect(lostSoFarThisMonth(Number.NaN, new Date())).toBe(0);
  });
});

describe("presets as patches", () => {
  it.each([
    { id: "careful", shown: "£996" },
    { id: "solid", shown: "£2,085" },
    { id: "full", shown: "£4,560" },
  ])("$id gives about $shown a month on the sample", ({ id, shown }) => {
    const preset = PRESETS.find((item) => item.id === id);
    const rates = presetRates(SAMPLE_INPUT, preset?.fraction ?? 0);
    const live = analyse(applyPatches(SAMPLE_INPUT, { rates, retention: null }));
    expect(formatMoney(live.monthlyRevenue - 6000, "£")).toBe(shown);
    expect(formatMoney(runScenario(SAMPLE_INPUT, { rates }).monthlyUplift, "£")).toBe(shown);
  });

  it("before/after blends between today and the patches", () => {
    const patches = { rates: { 1: 0.4 }, retention: 0.92 };
    expect(scalePatches(SAMPLE_INPUT, patches, 0)).toEqual({ rates: {}, retention: null });
    const half = scalePatches(SAMPLE_INPUT, patches, 0.5);
    expect(half.rates[1]).toBeCloseTo(0.35, 12);
    expect(half.retention).toBeCloseTo(0.91, 12);
    expect(scalePatches(SAMPLE_INPUT, patches, 1)).toEqual(patches);
  });
});

describe("quick diagnosis", () => {
  const answers = {
    ...EMPTY_ANSWERS,
    visitors: "40,000",
    firstStep: "2000",
    customers: "120",
    price: "50",
  };

  it("builds a valid three-stage funnel from six answers", () => {
    const parsed = parseForm(buildQuickForm({ ...answers, targets: ["6", "8"] }));
    expect(parsed.issues).toEqual([]);
    expect(parsed.input?.stages.map((stage) => stage.name)).toEqual([
      "Visitors",
      "Signups",
      "Paying",
    ]);
    expect(parsed.input?.stages[1]?.target).toBeCloseTo(0.06, 12);
    const analysis = analyse(parsed.input!);
    expect(analysis.monthlyRevenue).toBeCloseTo(6000, 9);
    expect(analysis.ranked).toBe(true);
  });

  it("skipping targets shows the funnel and drop-offs, with no ranking and nothing invented", () => {
    const parsed = parseForm(buildQuickForm(answers));
    expect(parsed.input?.stages.every((stage) => stage.target === null)).toBe(true);
    const analysis = analyse(parsed.input!);
    expect(analysis.steps.map((step) => step.usersLost)).toEqual([38000, 1880]);
    expect(analysis.leaks).toEqual([]);
    expect(analysis.ranked).toBe(false);
    expect(analysis.healthScore).toBeNull();
  });

  it("says why a stage can't be larger than the one before", () => {
    expect(checkCount("50000", "Signups", { max: { value: "40000", label: "Visitors" } })).toBe(
      "Signups can't exceed visitors. Are both figures for the same month?",
    );
    expect(checkCount("0", "Visitors", { aboveZero: true })).toBe("Visitors must be above zero.");
    expect(checkCount("-1", "Signups")).toBe("Signups can't be negative.");
    expect(
      checkCount("2000", "Signups", { max: { value: "40000", label: "Visitors" } }),
    ).toBeNull();
  });

  it("requires a price and keeps targets between 0% and 100%", () => {
    expect(checkPrice("")).not.toBeNull();
    expect(checkPrice("0")).not.toBeNull();
    expect(checkPrice("50")).toBeNull();
    expect(checkTarget("")).toBeNull();
    expect(checkTarget("101")).not.toBeNull();
    expect(checkTarget("40")).toBeNull();
  });
});

describe("business templates", () => {
  it.each(TEMPLATES)("$label has 3 to 8 stages and carries no targets", (template) => {
    expect(template.stages.length).toBeGreaterThanOrEqual(MIN_STAGES);
    expect(template.stages.length).toBeLessThanOrEqual(MAX_STAGES);
    const form = applyTemplate(SAMPLE_FORM, template.id);
    expect(form.stages.map((stage) => stage.name)).toEqual(
      template.stages.map((stage) => stage.name),
    );
    expect(form.stages.every((stage) => stage.target === "")).toBe(true);
    expect(form.stages[0]?.count).toBe("40000");
    expect(form.stages[form.stages.length - 1]?.count).toBe("120");
  });

  it("has the seven default funnels", () => {
    expect(TEMPLATES.map((template) => template.label)).toEqual([
      "SaaS",
      "E-commerce",
      "Mobile app",
      "Web3",
      "Subscription",
      "Lead generation",
      "Other",
    ]);
  });
});

describe("saved work", () => {
  it("ignores anything it can't trust", () => {
    expect(parseSavedWork(null)).toBeNull();
    expect(parseSavedWork("not json")).toBeNull();
    expect(parseSavedWork(JSON.stringify({ version: 2 }))).toBeNull();
  });

  it("reads back what was saved, and keeps at most three scenarios", () => {
    const patches = { rates: { 1: 0.4 }, retention: null };
    const scenarios = [1, 2, 3, 4].map((n) => ({ id: `s${n}`, name: `Scenario ${n}`, patches }));
    const saved = parseSavedWork(
      JSON.stringify({
        version: 1,
        form: SAMPLE_FORM,
        validForm: SAMPLE_FORM,
        businessType: "saas",
        isSample: false,
        patches,
        scenarios,
      }),
    );
    expect(saved?.form).toEqual(SAMPLE_FORM);
    expect(saved?.patches).toEqual(patches);
    expect(saved?.scenarios).toHaveLength(3);
  });
});
