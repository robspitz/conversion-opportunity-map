import {
  PRESETS,
  formatMoney,
  formatNumber,
  formatPercent,
  presetRates,
  runScenario,
  type Analysis,
  type CurrencySymbol,
  type FunnelInput,
  type TrafficEquivalent,
} from "@/engine";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import { rankingSensitivity } from "@/engine/sensitivity";
import { rankingLine } from "@/journey/ranking-line";

import { Tag } from "./Tag";

const TWELVE_MONTH_LABEL = "12-month value of customers won over the next year";

export function trafficSentence(
  traffic: TrafficEquivalent | null,
  currency: string,
): string | null {
  if (!traffic || traffic.share === null || traffic.extraVisitors === null) return null;
  const lead = `Fixing this is like buying ${formatPercent(traffic.share, 0)} more traffic (${formatNumber(traffic.extraVisitors)} extra visitors a month).`;
  const cost =
    traffic.monthlyCost === null
      ? ""
      : ` At your current costs, that's about ${formatMoney(traffic.monthlyCost, currency)} a month.`;
  return `${lead}${cost} Assumes extra traffic converts like your current traffic.`;
}

function Figure({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 border-b py-2">
      <dt className="text-sm">
        {label}
        <Tag kind="estimate" />
      </dt>
      <dd className="text-right font-semibold tabular-nums">
        {value}
        {note ? (
          <span className="block text-xs font-normal text-muted-foreground">{note}</span>
        ) : null}
      </dd>
    </div>
  );
}

export function Results({
  input,
  analysis,
  currency,
}: {
  input: FunnelInput;
  analysis: Analysis;
  currency: CurrencySymbol;
}) {
  const money = (value: number | null | undefined, decimals = 0) =>
    formatMoney(value, currency, decimals);
  const basisNote =
    analysis.twelveMonth.basis === "first-payments"
      ? "First payments only, excludes renewals."
      : analysis.twelveMonth.basis === "one-off" && analysis.twelveMonth.repeatOrdersAssumedZero
        ? "Repeat orders left blank, so treated as 0."
        : undefined;

  return (
    <div className="space-y-8">
      <section aria-labelledby="headline-heading">
        <h2 id="headline-heading" className="text-lg font-semibold">
          Headline numbers
        </h2>
        <dl className="mt-2">
          <Figure label="Customers a month" value={formatNumber(analysis.customers, 2)} />
          <Figure label="Monthly new-customer revenue" value={money(analysis.monthlyRevenue)} />
          <Figure label="Overall conversion" value={formatPercent(analysis.overallConversion, 3)} />
          <Figure
            label="Cost per customer"
            value={money(analysis.costPerCustomer, 2)}
            {...(analysis.costPerCustomer === null
              ? {
                  note:
                    input.spend === null
                      ? "Add acquisition spend to see this."
                      : "No customers yet.",
                }
              : {})}
          />
          <Figure
            label={TWELVE_MONTH_LABEL}
            value={money(analysis.twelveMonthValue)}
            {...(basisNote ? { note: basisNote } : {})}
          />
          <Figure
            label="Funnel health score"
            value={formatNumber(analysis.healthScore)}
            note={
              analysis.healthScore === null
                ? analysis.allTargetsSet
                  ? "Not available while the funnel has no customers to win."
                  : "Shown once every step has a target."
                : `You're winning ${formatNumber(analysis.healthScore)}% of the customers your own targets say you could.`
            }
          />
        </dl>
        <p className="mt-2 text-xs text-muted-foreground">
          The 12-month value is not a revenue forecast, and it excludes your existing customer base.
        </p>
      </section>

      <section aria-labelledby="steps-heading">
        <h2 id="steps-heading" className="text-lg font-semibold">
          Steps
        </h2>
        <div className="mt-2 overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Step</TableHead>
                <TableHead className="text-right">Users in</TableHead>
                <TableHead className="text-right">Users out</TableHead>
                <TableHead className="text-right">Conversion</TableHead>
                <TableHead className="text-right">Target</TableHead>
                <TableHead className="text-right">Users lost</TableHead>
                <TableHead className="text-right">Lost to the gap</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {analysis.steps.map((step) => (
                <TableRow key={step.index}>
                  <TableCell>
                    {step.fromName} to {step.toName}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatNumber(step.usersIn, 2)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatNumber(step.usersOut, 2)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {step.rateDefined ? formatPercent(step.rate) : "–"}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {step.target === null ? "Not set" : formatPercent(step.target)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatNumber(step.usersLost, 2)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {step.target === null ? "–" : formatNumber(step.usersLostToGap, 2)}
                  </TableCell>
                  <TableCell>
                    {step.target === null ? "No target" : step.isLeak ? "Leak" : "Meets target"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </section>

      <section aria-labelledby="leaks-heading">
        <h2 id="leaks-heading" className="text-lg font-semibold">
          Leaks
        </h2>
        {!analysis.allTargetsSet ? (
          <p role="status" className="mt-2 border-l-4 border-foreground pl-3 text-sm">
            Add a target for each step and we'll rank your leaks by value.
          </p>
        ) : null}
        {analysis.ranked && analysis.leaks.length > 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">
            Ranked by {analysis.rankBasis === "twelve-month" ? "12-month value" : "monthly uplift"}.{" "}
            {rankingLine(rankingSensitivity(input, analysis))}
          </p>
        ) : null}
        {analysis.leaks.length === 0 ? (
          <p className="mt-2 text-sm">
            {analysis.allTargetsSet
              ? "No leaks. Every step meets its target."
              : "No leaks to show yet. A leak only exists where a step is below a target you've set."}
          </p>
        ) : (
          <ol className="mt-3 space-y-4">
            {analysis.leaks.map((leak) => {
              const traffic = trafficSentence(leak.traffic, currency);
              return (
                <li
                  key={leak.kind === "step" ? `step-${leak.stepIndex}` : "retention"}
                  className="rounded-md border p-4"
                >
                  <h3 className="font-semibold">
                    {leak.rank === null ? "" : `${leak.rank}. `}
                    {leak.name}: {formatPercent(leak.currentRate)} now,{" "}
                    {formatPercent(leak.targetRate)} target
                  </h3>
                  <dl className="mt-2 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-3">
                    <div>
                      <dt className="text-muted-foreground">Extra customers a month</dt>
                      <dd className="font-medium tabular-nums">
                        {formatNumber(leak.extraCustomers, 2)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Monthly uplift</dt>
                      <dd className="font-medium tabular-nums">{money(leak.monthlyUplift)}</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">12-month value</dt>
                      <dd className="font-medium tabular-nums">{money(leak.twelveMonthValue)}</dd>
                    </div>
                  </dl>
                  {traffic ? <p className="mt-2 text-sm">{traffic}</p> : null}
                </li>
              );
            })}
          </ol>
        )}
      </section>

      {analysis.combinedFunnel ? (
        <section aria-labelledby="combined-heading">
          <h2 id="combined-heading" className="text-lg font-semibold">
            Every funnel fix together
          </h2>
          <dl className="mt-2">
            <Figure
              label="Extra customers a month"
              value={formatNumber(analysis.combinedFunnel.extraCustomers, 2)}
            />
            <Figure label="Monthly uplift" value={money(analysis.combinedFunnel.monthlyUplift)} />
            <Figure
              label="12-month value"
              value={money(analysis.combinedFunnel.twelveMonthUplift)}
            />
            {analysis.combinedWithRetention ? (
              <Figure
                label="12-month value, with the retention fix as well"
                value={money(analysis.combinedWithRetention.twelveMonthUplift)}
              />
            ) : null}
          </dl>
          <p className="mt-2 text-sm">
            Fixes multiply each other, so the combined total isn't a simple sum.
          </p>
        </section>
      ) : null}

      {analysis.combinedFunnel ? (
        <section aria-labelledby="presets-heading">
          <h2 id="presets-heading" className="text-lg font-semibold">
            Presets
          </h2>
          <p className="text-sm text-muted-foreground">
            Each closes part of the gap to your targets, across the funnel steps only.
          </p>
          <dl className="mt-2">
            {PRESETS.map((preset) => {
              const result = runScenario(input, { rates: presetRates(input, preset.fraction) });
              return (
                <Figure
                  key={preset.id}
                  label={`${preset.label} (${formatPercent(preset.fraction, 0)} of each gap)`}
                  value={`${money(result.monthlyUplift)} a month`}
                  note={`${formatNumber(result.extraCustomers, 2)} extra customers, ${money(result.twelveMonthUplift)} over 12 months`}
                />
              );
            })}
          </dl>
        </section>
      ) : null}

      {input.revenueModel === "recurring" ? (
        <section aria-labelledby="retention-heading">
          <h2 id="retention-heading" className="text-lg font-semibold">
            Retention
          </h2>
          <dl className="mt-2">
            <Figure
              label="Retention opportunity over 12 months"
              value={money(analysis.retentionOpportunity)}
              {...(analysis.retentionOpportunity === null
                ? { note: "Needs both current and target retention." }
                : {})}
            />
          </dl>
        </section>
      ) : null}
    </div>
  );
}
