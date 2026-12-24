import { CAUSES } from "@/data/causes";
import { formatMoney, type Analysis, type CurrencySymbol, type FunnelInput } from "@/engine";
import { partGapScenario, partRetentionGapScenario, testPlan } from "@/engine/experiment";

import { ExperimentList } from "./ExperimentList";
import { AcquisitionWarning } from "@/components/AcquisitionWarning";

export type LeakTarget = { kind: "step"; index: number } | { kind: "retention" };

/** Possible causes, what to check first and experiments for one leak. */
export function LeakAdvice({
  target,
  input,
  analysis,
  currency,
}: {
  target: LeakTarget;
  input: FunnelInput;
  analysis: Analysis;
  currency: CurrencySymbol;
}) {
  const step = target.kind === "step" ? analysis.steps[target.index] : undefined;
  const type = step ? step.stepType : "retention";
  const causes = CAUSES[type];

  let experiments = null;
  if (step && step.target !== null) {
    // The whole chain is recalculated with a quarter of the gap closed.
    const quarter = partGapScenario(input, step.index);
    experiments = (
      <ExperimentList
        type={type}
        metric={`${step.fromName} to ${step.toName} conversion`}
        currentRate={step.rate}
        targetRate={step.target}
        monthlyVisitors={step.usersIn}
        revenuePerCustomer={input.revenueModel === "recurring" ? input.revenuePerCustomer : null}
        quarterLine={
          quarter
            ? `Closing a quarter of this gap is worth about ${formatMoney(quarter.monthlyUplift, currency)} a month.`
            : null
        }
        plan={testPlan(step.rate, step.target, step.usersIn)}
      />
    );
  } else if (target.kind === "retention" && input.retention !== null && input.retentionTarget !== null) {
    const quarter = partRetentionGapScenario(input);
    experiments = (
      <ExperimentList
        type="retention"
        metric="Monthly customer retention"
        currentRate={input.retention}
        targetRate={input.retentionTarget}
        monthlyVisitors={analysis.customers}
        revenuePerCustomer={input.revenueModel === "recurring" ? input.revenuePerCustomer : null}
        quarterLine={
          quarter
            ? `Closing a quarter of this gap is worth about ${formatMoney(quarter.twelveMonthUplift, currency)} over 12 months.`
            : null
        }
        plan={null}
      />
    );
  }

  return (
    <>
      <AcquisitionWarning input={input} costPerCustomer={analysis.costPerCustomer} currency={currency} />
      <section>
        <h3 className="font-display text-base font-semibold">Possible causes</h3>
        <p className="text-xs text-muted-foreground">
          Possibilities to rule in or out, not a diagnosis.
        </p>
        <ul className="mt-1 list-disc pl-5 text-sm">
          {causes.possibleCauses.map((cause) => (
            <li key={cause}>It could be: {cause.toLowerCase()}</li>
          ))}
        </ul>
      </section>
      <section>
        <h3 className="font-display text-base font-semibold">What to check first</h3>
        <p className="mt-1 text-sm">{causes.checkFirst}</p>
      </section>
      {experiments}
    </>
  );
}
