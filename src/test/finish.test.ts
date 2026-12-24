import { describe, expect, it } from "vitest";

import { DIAGNOSIS_COPY } from "@/data/diagnosis";
import { SAMPLE_FORM, SAMPLE_INPUT } from "@/data/sample";
import { analyse, formatPrice, type FunnelInput, type StageInput } from "@/engine";
import { diagnose } from "@/engine/diagnosis";
import {
  decodeShare,
  encodeShare,
  shareFacts,
  sharedInput,
  summaryText,
  toShared,
} from "@/journey/share";

const withStages = (stages: StageInput[], extra: Partial<FunnelInput> = {}): FunnelInput => ({
  ...SAMPLE_INPUT,
  retention: null,
  retentionTarget: null,
  ...extra,
  stages,
});
const targets = (signup: number | null, activation: number | null, paid: number | null) =>
  SAMPLE_INPUT.stages.map((stage, index) => ({
    ...stage,
    target: [null, signup, activation, paid][index] ?? null,
  }));
const idOf = (input: FunnelInput) => diagnose(analyse(input)).id;

describe("diagnosis title", () => {
  it("the sample is The Activation Problem", () => {
    const diagnosis = diagnose(analyse(SAMPLE_INPUT));
    expect(diagnosis.id).toBe("activation-problem");
    expect(DIAGNOSIS_COPY[diagnosis.id].title).toBe("The Activation Problem");
    expect(diagnosis.topLeak?.name).toBe("Signups to Activated");
  });

  it("any step without a target is The Unsolved Case", () => {
    expect(idOf(withStages(targets(0.06, null, 0.22)))).toBe("unsolved");
  });

  it("no leaks at all is The Watertight", () => {
    expect(idOf(withStages(targets(0.05, 0.3, 0.2)))).toBe("watertight");
  });

  it("health of 90 or more is The Almost There, unless retention is the top leak", () => {
    expect(idOf(withStages(targets(0.051, 0.3, 0.2)))).toBe("almost-there");
    expect(
      idOf(withStages(targets(0.051, 0.3, 0.2), { retention: 0.8, retentionTarget: 0.95 })),
    ).toBe("retention-disaster");
  });

  it("three leaks with at least 20% of the value each is The Leaky Bucket", () => {
    expect(idOf(withStages(targets(0.07, 0.42, 0.28)))).toBe("leaky-bucket");
  });

  it("otherwise the top leak's type names it", () => {
    expect(idOf(withStages(targets(0.1, 0.3, 0.2)))).toBe("traffic-collector");
    expect(idOf(withStages(targets(0.05, 0.6, 0.2)))).toBe("activation-problem");
    expect(idOf(withStages(targets(0.05, 0.3, 0.4)))).toBe("conversion-killer");
  });

  it("The Conversion Killer uses the real price and currency", () => {
    const line = DIAGNOSIS_COPY["conversion-killer"].line;
    expect(line(formatPrice(50, "$"))).toBe("They like it. They just don't like it $50 much.");
    expect(line(formatPrice(9.5, "€"))).toBe("They like it. They just don't like it €9.50 much.");
    expect(line(null)).not.toMatch(/[$£€\d]/);
  });
});

describe("share link", () => {
  const shared = toShared(SAMPLE_INPUT, SAMPLE_FORM.currency);
  const fragment = encodeShare(shared);

  it("carries rates, stage names, step types and the currency symbol", () => {
    expect(decodeShare(fragment)).toEqual(shared);
    expect(shared.steps.map((step) => step.rate)).toEqual([0.05, 0.3, 0.2]);
    expect(shared.steps.map((step) => step.target)).toEqual([0.06, 0.4, 0.22]);
    expect(shared.firstStage).toBe("Visitors");
    expect(shared.currency).toBe("$");
  });

  it("carries no user counts, revenue or spend", () => {
    const text = decodeURIComponent(fragment);
    for (const secret of ["40000", "2000", "600", "120", "80000", "6000", "50"]) {
      expect(text).not.toContain(secret);
    }
    const awkward = toShared(
      withStages([
        { name: "Visitors", count: 41, target: null, stepType: "interest" },
        { name: "Leads", count: 3, target: 0.1, stepType: "interest" },
        { name: "Customers", count: 1, target: 0.5, stepType: "purchase" },
      ]),
      "$",
    );
    // 3 / 41 is rounded, so the fraction can't be traced back to the counts.
    expect(awkward.steps[0]?.rate).toBe(0.0732);
  });

  it("gives the recipient the same diagnosis and health score from percentages alone", () => {
    const theirs = analyse(sharedInput(shared));
    const mine = analyse(SAMPLE_INPUT);
    expect(diagnose(theirs).id).toBe("activation-problem");
    expect(theirs.healthScore).toBeCloseTo(mine.healthScore ?? 0, 6);
    expect(theirs.leaks.map((leak) => leak.name)).toEqual(mine.leaks.map((leak) => leak.name));
    expect(theirs.leaks[0]?.traffic?.share).toBeCloseTo(1 / 3, 6);
  });

  it("rejects anything that isn't a share link", () => {
    expect(decodeShare("")).toBeNull();
    expect(decodeShare("#share=nonsense")).toBeNull();
    expect(decodeShare(`#share=${encodeURIComponent('{"v":1,"s":[["A","interest",7,null]]}')}`)).toBeNull();
  });
});

describe("share card and summary", () => {
  const analysis = analyse(SAMPLE_INPUT);
  const diagnosis = diagnose(analysis);
  const copy = { title: "The Activation Problem", line: DIAGNOSIS_COPY[diagnosis.id].line("$50") };

  it("show percentages only by default", () => {
    const facts = shareFacts(analysis, copy, diagnosis.topLeak, {
      includeRevenue: false,
      currency: "$",
    });
    expect(facts.worth).toBeNull();
    expect(facts.health).toBe("Funnel health: 57 out of 100");
    expect(facts.biggest).toBe("Biggest leak: Signups to Activated - 30% now, 40% target");
    expect(facts.traffic).toBe("Fixing it is like buying 33% more traffic.");
    const text = summaryText(facts, null);
    expect(text).not.toMatch(/[$£€]/);
    expect(text).not.toContain("2,000");
  });

  it("show revenue only when the user turns it on", () => {
    const facts = shareFacts(analysis, copy, diagnosis.topLeak, {
      includeRevenue: true,
      currency: "$",
    });
    expect(facts.worth).toBe("Worth $2,000 a month, or $110,837 over 12 months");
    expect(summaryText(facts, null)).toContain("$2,000 a month");
  });
});
