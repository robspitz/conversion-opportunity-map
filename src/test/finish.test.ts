import { describe, expect, it } from "vitest";

import { DIAGNOSIS_COPY } from "@/data/diagnosis";
import { SAMPLE_FORM, SAMPLE_INPUT } from "@/data/sample";
import { analyse, formatPrice, type FunnelInput, type StageInput } from "@/engine";
import { diagnose } from "@/engine/diagnosis";
import { formatBasisMoney } from "@/engine";
import { scenarioValue } from "@/engine/basis";
import { rankingSensitivity } from "@/engine/sensitivity";
import { rankingLine } from "@/journey/ranking-line";
import {
  decodeShare,
  decodeTeamShare,
  encodeShare,
  encodeTeamShare,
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

describe("ranking sensitivity", () => {
  const lineFor = (input: FunnelInput) => rankingLine(rankingSensitivity(input, analyse(input)));

  it("sample: activation stays top unless the signup target goes above 6.7%", () => {
    const result = rankingSensitivity(SAMPLE_INPUT, analyse(SAMPLE_INPUT));
    if (result?.kind !== "threshold") throw new Error("Expected a threshold");
    expect(result.top.name).toBe("Signups to Activated");
    expect(result.runnerUp.name).toBe("Visitors to Signups");
    // Activation is worth 40 extra customers a month. Signup matches that at a 6.67% target.
    expect(result.threshold).toBeCloseTo(0.05 * (1 + 40 / 120), 12);
    expect(rankingLine(result)).toBe(
      "Signups to Activated stays your top leak unless your Visitors to Signups target goes above 6.7%.",
    );
  });

  it("the threshold really is where the runner-up draws level", () => {
    const result = rankingSensitivity(SAMPLE_INPUT, analyse(SAMPLE_INPUT));
    if (result?.kind !== "threshold") throw new Error("Expected a threshold");
    const at = (target: number) =>
      analyse({
        ...SAMPLE_INPUT,
        stages: SAMPLE_INPUT.stages.map((stage, index) =>
          index === 1 ? { ...stage, target } : stage,
        ),
      });
    expect(at(result.threshold - 0.0005).leaks[0]?.name).toBe("Signups to Activated");
    expect(at(result.threshold + 0.0005).leaks[0]?.name).toBe("Visitors to Signups");
  });

  it("gives the same threshold when ranking by monthly uplift", () => {
    const monthly = { ...SAMPLE_INPUT, retention: null, retentionTarget: null };
    const result = rankingSensitivity(monthly, analyse(monthly));
    expect(result?.kind === "threshold" && result.threshold).toBeCloseTo(0.2 / 3, 12);
  });

  it("says so when there is no runner-up", () => {
    expect(lineFor(withStages(targets(0.05, 0.4, 0.2)))).toBe(
      "Signups to Activated is your only leak, so nothing can overtake it.",
    );
  });

  it("says the ranking cannot flip when the threshold would be above 100%", () => {
    // Paying would need a target of 20% x (1 + 9) = 200% to match a tenfold activation fix.
    const fixed = withStages(
      SAMPLE_INPUT.stages.map((stage, index) => ({
        ...stage,
        count: [40000, 2000, 200, 40][index] ?? 0,
        target: [null, 0.05, 1, 0.21][index] ?? null,
      })),
    );
    const result = rankingSensitivity(fixed, analyse(fixed));
    expect(result?.kind).toBe("cannot-flip");
    expect(rankingLine(result)).toBe(
      "Signups to Activated stays your top leak whatever happens to your Activated to Paying target - even 100% wouldn't overtake it.",
    );
  });

  it("varies target retention when retention is the runner-up", () => {
    const input = withStages(targets(0.05, 0.4, 0.2), { retention: 0.9, retentionTarget: 0.92 });
    const result = rankingSensitivity(input, analyse(input));
    if (result?.kind !== "threshold") throw new Error("Expected a threshold");
    expect(result.runnerUp.kind).toBe("retention");
    expect(result.threshold).toBeGreaterThan(0.92);
    // At the threshold the retention leak is worth exactly what the top leak is.
    const level = analyse({ ...input, retentionTarget: result.threshold });
    expect(level.retentionOpportunity).toBeCloseTo(result.top.twelveMonthValue, 4);
    expect(rankingLine(result)).toMatch(
      /^Signups to Activated stays your top leak unless your target retention goes above \d+(\.\d)?%\.$/,
    );
  });

  it("gives nothing while leaks can't be ranked", () => {
    expect(lineFor(withStages(targets(0.06, null, 0.22)))).toBeNull();
  });
});

describe("spray and crack labels use the ranking basis", () => {
  it("12-month value when retention is known, monthly uplift otherwise", () => {
    const known = analyse(SAMPLE_INPUT);
    const fix = known.steps[1]?.opportunity;
    if (!fix) throw new Error("No activation fix");
    expect(known.rankBasis).toBe("twelve-month");
    expect(formatBasisMoney(scenarioValue(known.rankBasis, fix), "$", known.rankBasis)).toBe(
      "$110,837 over 12 months",
    );
    const unknown = analyse({ ...SAMPLE_INPUT, retention: null, retentionTarget: null });
    const monthlyFix = unknown.steps[1]?.opportunity;
    if (!monthlyFix) throw new Error("No activation fix");
    expect(
      formatBasisMoney(scenarioValue(unknown.rankBasis, monthlyFix), "$", unknown.rankBasis),
    ).toBe("$2,000 a month");
  });
});

describe("send to my team", () => {
  it("a team link carries the real figures and reads back exactly", () => {
    const fragment = encodeTeamShare(SAMPLE_INPUT, "$");
    expect(fragment.startsWith("#team=")).toBe(true);
    expect(decodeTeamShare(fragment)).toEqual({ currency: "$", input: SAMPLE_INPUT });
  });

  it("a public link is never read as a team link, or the other way round", () => {
    expect(decodeTeamShare(encodeShare(toShared(SAMPLE_INPUT, "$")))).toBeNull();
    expect(decodeShare(encodeTeamShare(SAMPLE_INPUT, "$"))).toBeNull();
  });

  it("rejects figures that fail validation", () => {
    const bad = { ...SAMPLE_INPUT, revenuePerCustomer: -5 };
    expect(decodeTeamShare(encodeTeamShare(bad, "$"))).toBeNull();
    expect(decodeTeamShare("#team=rubbish")).toBeNull();
  });
});
