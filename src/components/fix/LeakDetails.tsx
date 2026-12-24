import { ChevronDown, Droplets } from "lucide-react";
import { useMemo, useState } from "react";

import { trafficSentence } from "@/components/engine/Results";
import { Tag } from "@/components/engine/Tag";
import { Button } from "@/components/ui/button";
import { LEAK_TYPE_LABELS } from "@/data/causes";
import { formatMoney, formatNumber, formatPercent, type Leak } from "@/engine";
import { leakKey, prioritise, settingsFor } from "@/engine/priority";
import { rankingSensitivity } from "@/engine/sensitivity";
import type { Workspace } from "@/hooks/use-workspace";
import { rankingLine } from "@/journey/ranking-line";
import { cn } from "@/lib/utils";

import { LeakAdvice, type LeakTarget } from "./LeakAdvice";
import { CategoryBadge, PriorityPanel } from "./PriorityPanel";

function Row({ label, value, yours }: { label: string; value: string; yours?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-border py-1.5">
      <dt className="text-sm text-muted-foreground">
        {label}
        <Tag kind={yours ? "yours" : "estimate"} />
      </dt>
      <dd className="text-right font-medium">{value}</dd>
    </div>
  );
}

const targetOf = (leak: Leak): LeakTarget =>
  leak.kind === "step" && leak.stepIndex !== null
    ? { kind: "step", index: leak.stepIndex }
    : { kind: "retention" };

/** Every leak, most valuable first, with what it costs, why it might be happening and what to try. */
export function LeakDetails({
  workspace,
  onShowOnPipes,
}: {
  workspace: Workspace;
  onShowOnPipes: (target: LeakTarget) => void;
}) {
  const { base, validInput, currency, fixSettings, patches } = workspace;
  const money = (value: number | null | undefined) => formatMoney(value, currency);
  const priorities = useMemo(
    () => new Map(prioritise(base, fixSettings).map((item) => [item.leakKey, item])),
    [base, fixSettings],
  );
  const ranking = rankingLine(rankingSensitivity(validInput, base));
  const firstKey = base.leaks[0] ? leakKey(base.leaks[0]) : null;
  const [openKey, setOpenKey] = useState<string | null | undefined>(undefined);
  // Until someone chooses, the most valuable leak is open.
  const open = openKey === undefined ? (base.ranked ? firstKey : null) : openKey;

  return (
    <section aria-labelledby="leaks-heading" className="mt-10 max-w-3xl">
      <h2 id="leaks-heading" className="font-display text-2xl font-semibold">
        What to fix
      </h2>
      {base.ranked ? (
        <p className="mt-1 text-sm text-muted-foreground">
          Your leaks, most valuable first, ranked by{" "}
          {base.rankBasis === "twelve-month" ? "12-month value" : "monthly uplift"}. Figures are for
          today, before patches. Spray size in the pipes uses the same basis.
          {ranking ? (
            <span className="mt-1 block text-foreground" data-testid="ranking-line">
              {ranking}
            </span>
          ) : null}
        </p>
      ) : (
        <p role="status" className="mt-1 border-l-4 border-brass pl-3 text-sm">
          Add a target for each step and we'll rank your leaks by value.
          {base.leaks.length > 0 ? " Until then these are in funnel order, not ranked." : ""}
        </p>
      )}

      {base.leaks.length === 0 ? (
        base.allTargetsSet ? (
          <p className="mt-3">No leaks. Every step meets its target.</p>
        ) : null
      ) : (
        <ol className="mt-3 divide-y divide-border border-y border-border">
          {base.leaks.map((leak) => {
            const key = leakKey(leak);
            const isOpen = open === key;
            const priority = priorities.get(key);
            const step = leak.stepIndex !== null ? base.steps[leak.stepIndex] : undefined;
            const patched =
              leak.stepIndex !== null
                ? patches.rates[leak.stepIndex] !== undefined
                : patches.retention !== null;
            const traffic = trafficSentence(leak.traffic, currency);
            return (
              <li key={key}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={`leak-${key}`}
                  onClick={() => setOpenKey(isOpen ? null : key)}
                  className="grid w-full cursor-pointer grid-cols-[2rem_minmax(0,1fr)_1rem] items-start gap-x-3 gap-y-1 py-3 text-left outline-offset-2 hover:bg-surface/60 focus-visible:outline-2 focus-visible:outline-mint sm:grid-cols-[2rem_minmax(0,1fr)_auto_1rem]"
                >
                  <span className="font-display text-2xl font-bold leading-tight text-brass">
                    {leak.rank ?? "-"}
                  </span>
                  <span className="min-w-0">
                    <span className="block font-medium">{leak.name}</span>
                    <span className="block text-sm text-muted-foreground">
                      {formatPercent(leak.currentRate)} now, {formatPercent(leak.targetRate)} target
                      {patched ? " - patched in the pipes" : ""}
                    </span>
                  </span>
                  <span className="col-start-2 row-start-2 sm:col-start-3 sm:row-start-1 sm:text-right">
                    <span className="flex items-center gap-1 font-semibold text-coral sm:justify-end">
                      <Droplets aria-hidden className="size-4 shrink-0" />
                      <span className="sr-only">Leak:</span>
                      {leak.monthlyUplift === null
                        ? "No monthly figure"
                        : `${money(leak.monthlyUplift)} a month`}
                    </span>
                    <span className="block text-sm text-muted-foreground">
                      {money(leak.twelveMonthValue)} over 12 months
                    </span>
                  </span>
                  <ChevronDown
                    aria-hidden
                    className={cn(
                      "col-start-3 row-start-1 mt-1 size-4 shrink-0 text-brass sm:col-start-4",
                      isOpen && "rotate-180",
                    )}
                  />
                  {priority ? (
                    <span className="col-span-2 col-start-2 text-sm sm:col-span-3">
                      {priority.reason} <CategoryBadge category={priority.category} />
                    </span>
                  ) : null}
                </button>

                {isOpen ? (
                  <div id={`leak-${key}`} className="space-y-5 pb-6 pl-0 sm:pl-11">
                    <section>
                      <h3 className="font-display text-base font-semibold">Where it is</h3>
                      <p className="mt-1 text-sm">
                        {step
                          ? `Between ${step.fromName} and ${step.toName} - ${LEAK_TYPE_LABELS[step.stepType].toLowerCase()} step.`
                          : "In the retention tank, after people become customers."}
                      </p>
                      <dl className="mt-2">
                        <Row
                          label={step ? "Conversion now" : "Monthly retention now"}
                          value={formatPercent(leak.currentRate)}
                        />
                        <Row label="Your target" value={formatPercent(leak.targetRate)} yours />
                        {step ? (
                          <>
                            <Row
                              label="Users lost in total"
                              value={`${formatNumber(step.usersLost, 1)} a month`}
                            />
                            <Row
                              label="Of those, lost to the gap"
                              value={`${formatNumber(step.usersLostToGap, 1)} a month`}
                            />
                            <Row
                              label="Extra customers if fixed"
                              value={`${formatNumber(leak.extraCustomers, 1)} a month`}
                            />
                            <Row label="Monthly uplift" value={money(leak.monthlyUplift)} />
                          </>
                        ) : null}
                        <Row label="12-month value" value={money(leak.twelveMonthValue)} />
                      </dl>
                      {traffic ? <p className="mt-2 text-sm">{traffic}</p> : null}
                      {step ? null : (
                        <p className="mt-2 text-sm text-muted-foreground">
                          Retention keeps the customers you already win, so it has no monthly uplift
                          or traffic equivalent. Its value shows over 12 months.
                        </p>
                      )}
                      <Button
                        type="button"
                        variant="outline"
                        className="mt-3 h-11 border-brass/70"
                        onClick={() => onShowOnPipes(targetOf(leak))}
                      >
                        Patch this leak
                      </Button>
                    </section>

                    {priority ? (
                      <PriorityPanel
                        priority={priority}
                        settings={settingsFor(fixSettings, key)}
                        onChange={(change) => workspace.setFixSetting(key, change)}
                      />
                    ) : null}

                    <LeakAdvice
                      target={targetOf(leak)}
                      input={validInput}
                      analysis={base}
                      currency={currency}
                    />
                  </div>
                ) : null}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
