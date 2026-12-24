import { describe, expect, it } from "vitest";

import { SAMPLE_INPUT } from "@/data/sample";
import { analyse, formatMoney, runScenario } from "@/engine";
import { applyPatches, clampPatches, NO_PATCHES } from "@/engine/patch";

describe("patches", () => {
  it("no patches leaves the funnel as it is", () => {
    const patched = applyPatches(SAMPLE_INPUT, NO_PATCHES);
    expect(patched.stages.map((stage) => stage.count)).toEqual([40000, 2000, 600, 120]);
  });

  it("a full activation patch swells everything downstream", () => {
    const patched = applyPatches(SAMPLE_INPUT, { rates: { 1: 0.4 }, retention: null });
    const live = analyse(patched);
    expect(patched.stages[2]?.count).toBeCloseTo(800, 9);
    expect(live.customers).toBeCloseTo(160, 9);
    expect(live.monthlyRevenue).toBeCloseTo(8000, 9);
    // The patched step no longer leaks, so it sprays nothing.
    expect(live.steps[1]?.isLeak).toBe(false);
    expect(live.steps[1]?.opportunity).toBeNull();
  });

  it("agrees with a single scenario recalculation", () => {
    const rates = { 0: 0.055, 1: 0.35, 2: 0.21 };
    const live = analyse(applyPatches(SAMPLE_INPUT, { rates, retention: null }));
    const scenario = runScenario(SAMPLE_INPUT, { rates });
    expect(live.customers).toBeCloseTo(scenario.customers, 9);
    expect(formatMoney(scenario.monthlyUplift, "$")).toBe("$2,085");
  });

  it("a half patch leaves half the gap still leaking", () => {
    const live = analyse(applyPatches(SAMPLE_INPUT, { rates: { 1: 0.35 }, retention: null }));
    expect(live.steps[1]?.isLeak).toBe(true);
    // 2,000 signups x (40% - 35%) x 20% x $50.
    expect(live.steps[1]?.opportunity?.monthlyUplift).toBeCloseTo(1000, 9);
  });

  it("never moves a rate beyond its target, or below today's rate", () => {
    expect(clampPatches(SAMPLE_INPUT, { rates: { 1: 0.9 }, retention: 0.99 })).toEqual({
      rates: { 1: 0.4 },
      retention: 0.92,
    });
    expect(clampPatches(SAMPLE_INPUT, { rates: { 1: 0.1 }, retention: 0.5 })).toEqual(NO_PATCHES);
  });

  it("ignores a patch on a step with no target", () => {
    const input = structuredClone(SAMPLE_INPUT);
    input.stages[2]!.target = null;
    expect(clampPatches(input, { rates: { 1: 0.4 }, retention: null }).rates).toEqual({});
  });

  it("a retention patch shrinks the retention leak to nothing at target", () => {
    const live = analyse(applyPatches(SAMPLE_INPUT, { rates: {}, retention: 0.92 }));
    expect(live.retentionOpportunity).toBe(0);
    expect(live.leaks.some((leak) => leak.kind === "retention")).toBe(false);
  });
});
