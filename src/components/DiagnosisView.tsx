import { Droplets } from "lucide-react";
import type { ReactNode } from "react";

import { trafficSentence } from "@/components/engine/Results";
import { AcquisitionWarning } from "@/components/AcquisitionWarning";
import { testLine } from "@/components/fix/ExperimentList";
import { CATEGORY_LABELS } from "@/components/fix/PriorityPanel";
import { CAUSES } from "@/data/causes";
import { ASSUMPTIONS, DIAGNOSIS_COPY } from "@/data/diagnosis";
import { EXPERIMENTS } from "@/data/experiments";
import {
  formatMoney,
  formatNumber,
  formatPercent,
  formatPrice,
  type Analysis,
  type FunnelInput,
  type Leak,
} from "@/engine";
import { diagnose } from "@/engine/diagnosis";
import { partGapScenario, partRetentionGapScenario, testPlan } from "@/engine/experiment";
import { leakKey, type Priority } from "@/engine/priority";
import { rankingSensitivity } from "@/engine/sensitivity";
import { rankingLine } from "@/journey/ranking-line";

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="break-inside-avoid border-t border-border pt-5">
      <h2 className="text-sm font-medium uppercase tracking-wide text-brass">{title}</h2>
      <div className="mt-2">{children}</div>
    </section>
  );
}

/**
 * The diagnosis itself, in the brief's order. With `percentOnly` it shows no money at all,
 * which is what someone opening a share link sees.
 */
export function DiagnosisView({
  analysis,
  input,
  currency,
  percentOnly,
  priorities,
}: {
  analysis: Analysis;
  input: FunnelInput;
  currency: string;
  percentOnly: boolean;
  /** In value order, with a category and reason each. Leave empty to list actions without them. */
  priorities: Priority[];
}) {
  const diagnosis = diagnose(analysis);
  const copy = DIAGNOSIS_COPY[diagnosis.id];
  const top = diagnosis.topLeak;
  const money = (value: number | null | undefined) => formatMoney(value, currency);
  const byKey = new Map(analysis.leaks.map((leak) => [leakKey(leak), leak]));

  // Top three actions, most valuable first.
  const actions: { leak: Leak; priority: Priority | null }[] = (
    priorities.length > 0
      ? priorities.flatMap((priority) => {
          const leak = byKey.get(priority.leakKey);
          return leak ? [{ leak, priority }] : [];
        })
      : analysis.ranked
        ? analysis.leaks.map((leak) => ({ leak, priority: null }))
        : []
  ).slice(0, 3);

  const first = actions[0]?.leak ?? null;
  const options = first ? EXPERIMENTS.filter((item) => item.type === first.stepType) : [];
  // The easiest experiment for the first action, so there is something to start on Monday.
  const experiment = options.find((item) => item.difficulty === "Easy") ?? options[0] ?? null;
  const firstStep = first?.stepIndex != null ? analysis.steps[first.stepIndex] : undefined;
  const quarter =
    percentOnly || !first
      ? null
      : first.stepIndex !== null
        ? partGapScenario(input, first.stepIndex)
        : partRetentionGapScenario(input);
  const plan =
    percentOnly || !firstStep ? null : testPlan(firstStep.rate, firstStep.target, firstStep.usersIn);

  const ranking = rankingLine(rankingSensitivity(input, analysis), !percentOnly);
  const share = top?.traffic?.share ?? null;
  const basis = analysis.rankBasis === "twelve-month" ? "12-month value" : "monthly uplift";

  return (
    <article className="max-w-3xl space-y-6">
      <header>
        <p className="text-sm text-muted-foreground">
          {percentOnly ? "A shared Growth Leak diagnosis" : "Your diagnosis"}
        </p>
        <h1
          className="mt-1 font-display text-5xl font-bold leading-none sm:text-7xl"
          data-testid="diagnosis-title"
        >
          {copy.title}
        </h1>
        <p className="mt-3 text-xl">
          {copy.line(percentOnly ? null : formatPrice(input.revenuePerCustomer, currency))}
        </p>
      </header>

      <Block title="Funnel health score">
        {analysis.healthScore === null ? (
          <p>No score yet. It appears once every step has a target - we never guess one.</p>
        ) : (
          <>
            <p className="font-display text-6xl font-bold leading-none">
              {formatNumber(analysis.healthScore)}
              <span className="text-2xl font-medium text-muted-foreground"> out of 100</span>
            </p>
            <p className="mt-2">
              {percentOnly ? "This funnel is" : "You're"} winning{" "}
              {formatNumber(analysis.healthScore)}% of the customers{" "}
              {percentOnly ? "its" : "your"} own targets say {percentOnly ? "it" : "you"} could.
            </p>
          </>
        )}
        {input.retention !== null ? (
          <p className="mt-1 text-sm text-muted-foreground">
            Retention is reported separately: {formatPercent(input.retention)} stay each month
            {input.retentionTarget !== null
              ? `, against a target of ${formatPercent(input.retentionTarget)}`
              : ", with no target set"}
            .
          </p>
        ) : null}
      </Block>

      <Block title="Biggest leak">
        {top ? (
          <>
            <p className="flex items-start gap-2 font-display text-2xl font-semibold text-coral">
              <Droplets aria-hidden className="mt-1 size-5 shrink-0" />
              <span>
                <span className="sr-only">Leak: </span>
                {top.name}
              </span>
            </p>
            <p className="mt-1">
              {formatPercent(top.currentRate)} now, against {percentOnly ? "a" : "your"} target of{" "}
              {formatPercent(top.targetRate)}.
            </p>
            {percentOnly ? null : (
              <p className="mt-1" data-testid="diagnosis-worth">
                {top.monthlyUplift === null
                  ? `Fixing it is worth ${money(top.twelveMonthValue)} over 12 months.`
                  : `Fixing it is worth ${money(top.monthlyUplift)} a month, or ${money(top.twelveMonthValue)} in 12-month value of customers won over the next year.`}
              </p>
            )}
            <p className="mt-1 text-sm text-muted-foreground">
              Leaks are ranked by {basis}
              {percentOnly ? ", compared as shares because no money was shared" : ""}.
            </p>
            {ranking ? (
              <p className="mt-1 text-sm" data-testid="diagnosis-ranking">
                How solid is that? {ranking}
              </p>
            ) : null}
          </>
        ) : diagnosis.id === "unsolved" ? (
          <p>
            We can't name it yet. Add a target for each step and we'll rank your leaks by value.
          </p>
        ) : (
          <p>None. Every step meets its target.</p>
        )}
      </Block>

      <Block title="Traffic equivalent">
        {top && share !== null && share > 0 ? (
          <p>
            {percentOnly
              ? `Fixing this is like buying ${formatPercent(share, 0)} more traffic. Assumes extra traffic converts like current traffic.`
              : trafficSentence(top.traffic, currency)}
          </p>
        ) : top ? (
          <p>
            Retention keeps customers already won, so it has no traffic equivalent. Its value shows
            over 12 months.
          </p>
        ) : (
          <p>Nothing to compare with traffic yet.</p>
        )}
      </Block>

      {!percentOnly ? (
        <AcquisitionWarning input={input} costPerCustomer={analysis.costPerCustomer} currency={currency} />
      ) : null}

      <Block title="Top three actions">
        {actions.length === 0 ? (
          <p>
            {diagnosis.id === "unsolved"
              ? "Set a target on every step first. Then we can say what to fix, in order."
              : "Nothing to fix against your current targets. Raise a target if you think a step could do better."}
          </p>
        ) : (
          <ol className="space-y-3">
            {actions.map(({ leak, priority }, index) => (
              <li key={leakKey(leak)} className="grid grid-cols-[2rem_minmax(0,1fr)] gap-x-2">
                <span className="font-display text-2xl font-bold leading-tight text-brass">
                  {index + 1}
                </span>
                <div>
                  <p className="font-medium">
                    Raise {leak.name} from {formatPercent(leak.currentRate)} to{" "}
                    {formatPercent(leak.targetRate)}
                    {priority ? (
                      <span className="font-normal text-muted-foreground">
                        {" "}
                        - {CATEGORY_LABELS[priority.category]}
                      </span>
                    ) : null}
                  </p>
                  {priority ? <p className="text-sm">{priority.reason}</p> : null}
                  <p className="text-sm text-muted-foreground">
                    Check first: {CAUSES[leak.stepType].checkFirst.toLowerCase()}.
                  </p>
                </div>
              </li>
            ))}
          </ol>
        )}
      </Block>

      <Block title="First experiment to run">
        {experiment && first ? (
          <>
            <p className="font-display text-xl font-semibold">{experiment.name}</p>
            <p className="mt-1">{experiment.hypothesis}.</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Target metric:{" "}
              {firstStep
                ? `${firstStep.fromName} to ${firstStep.toName} conversion`
                : "Monthly customer retention"}{" "}
              ({formatPercent(first.currentRate)} now, {formatPercent(first.targetRate)} target).
              Difficulty: {experiment.difficulty.toLowerCase()}.
            </p>
            {quarter ? (
              <p className="mt-1 text-sm">
                Closing a quarter of this gap is worth about{" "}
                {first.stepIndex !== null
                  ? `${money(quarter.monthlyUplift)} a month`
                  : `${money(quarter.twelveMonthUplift)} over 12 months`}
                . We don't predict what the experiment will do.
              </p>
            ) : null}
            {plan ? <p className="mt-1 text-sm">Can you test it? {testLine(plan)}</p> : null}
          </>
        ) : (
          <p>No experiment to suggest until there is a leak to fix.</p>
        )}
      </Block>

      <Block title="Assumptions and limitations">
        <ul className="list-disc space-y-1 pl-5 text-sm">
          {ASSUMPTIONS.map((item) => (
            <li key={item}>{item}</li>
          ))}
          {analysis.twelveMonth.basis === "first-payments" ? (
            <li>
              No retention figure was given, so 12-month values count first payments only and
              exclude renewals.
            </li>
          ) : null}
          {analysis.twelveMonth.basis === "one-off" &&
          analysis.twelveMonth.repeatOrdersAssumedZero ? (
            <li>Repeat orders were left blank, so they are treated as 0.</li>
          ) : null}
          {percentOnly ? (
            <li>This shared view holds percentages only. No user counts, revenue or spend.</li>
          ) : null}
        </ul>
      </Block>
    </article>
  );
}
