import { Droplets, SlidersHorizontal } from "lucide-react";
import { useMemo, useState } from "react";

import { FunnelInputs } from "@/components/engine/FunnelInputs";
import { Results, trafficSentence } from "@/components/engine/Results";
import { Tag } from "@/components/engine/Tag";
import { DetailsSheet } from "@/components/pipes/DetailsSheet";
import { PipeSystem, type DetailTarget } from "@/components/pipes/PipeSystem";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { SAMPLE_FORM, SAMPLE_INPUT } from "@/data/sample";
import {
  analyse,
  formatMoney,
  formatNumber,
  formatPercent,
  parseForm,
  runScenario,
  type CurrencySymbol,
  type FormState,
  type FunnelInput,
} from "@/engine";
import { applyPatches, clampPatches, NO_PATCHES, type Patches } from "@/engine/patch";
import { useIsMobile } from "@/hooks/use-mobile";

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="min-w-0 border-l border-brass/50 pl-3">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="font-display text-xl font-semibold leading-tight">{value}</dd>
      {note ? <dd className="text-xs text-muted-foreground">{note}</dd> : null}
    </div>
  );
}

export function Workbench() {
  const [form, setForm] = useState<FormState>(SAMPLE_FORM);
  const [validInput, setValidInput] = useState<FunnelInput>(SAMPLE_INPUT);
  const [currency, setCurrency] = useState<CurrencySymbol>(SAMPLE_FORM.currency);
  const [isSample, setIsSample] = useState(true);
  const [rawPatches, setRawPatches] = useState<Patches>(NO_PATCHES);
  const [detail, setDetail] = useState<DetailTarget | null>(null);
  const [inputsOpen, setInputsOpen] = useState(false);
  const isMobile = useIsMobile();

  const parsed = useMemo(() => parseForm(form), [form]);

  // Keep the last valid result on screen while an input is invalid.
  const update = (next: FormState, sample = false) => {
    setForm(next);
    setIsSample(sample);
    const result = parseForm(next);
    if (result.input) {
      if (sample || result.input.stages.length !== validInput.stages.length)
        setRawPatches(NO_PATCHES);
      setValidInput(result.input);
      setCurrency(next.currency);
    }
  };

  const patches = useMemo(() => clampPatches(validInput, rawPatches), [validInput, rawPatches]);
  const base = useMemo(() => analyse(validInput), [validInput]);
  const live = useMemo(() => analyse(applyPatches(validInput, patches)), [validInput, patches]);
  // Every patch goes into one recalculation of the whole chain. Nothing is added up.
  const scenario = useMemo(
    () =>
      runScenario(validInput, {
        rates: patches.rates,
        ...(patches.retention !== null ? { retention: patches.retention } : {}),
      }),
    [validInput, patches],
  );

  const patchCount = Object.keys(patches.rates).length + (patches.retention !== null ? 1 : 0);
  const money = (value: number | null | undefined, decimals = 0) =>
    formatMoney(value, currency, decimals);

  const patchStep = (index: number, rate: number | null) =>
    setRawPatches((current) => {
      const rates = { ...current.rates };
      if (rate === null) delete rates[index];
      else rates[index] = rate;
      return { ...current, rates };
    });
  const patchRetention = (rate: number | null) =>
    setRawPatches((current) => ({ ...current, retention: rate }));

  const traffic =
    patchCount > 0 && scenario.extraCustomers > 0
      ? trafficSentence(scenario.traffic, currency)
      : null;
  const basisNote =
    live.twelveMonth.basis === "first-payments"
      ? "first payments only, excludes renewals"
      : live.twelveMonth.basis === "one-off" && live.twelveMonth.repeatOrdersAssumedZero
        ? "repeat orders treated as 0"
        : undefined;

  return (
    <div className="mx-auto max-w-[1280px] px-4 pb-10 pt-5 sm:px-6">
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-bold leading-none text-brass">Growth Leak</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Find the leak. Calculate the opportunity. Fix what matters.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          className="h-11 shrink-0 border-brass/70"
          onClick={() => setInputsOpen(true)}
        >
          <SlidersHorizontal aria-hidden className="size-4" />
          Your numbers
        </Button>
      </header>

      <div className="flex flex-col">
        <section aria-labelledby="headline" className="mt-6">
          <p className="flex flex-wrap items-center gap-2 text-sm">
            {isSample ? (
              <span className="rounded-sm border border-brass px-1.5 py-0.5 font-medium text-brass">
                Sample company
              </span>
            ) : null}
            <span id="headline" className="text-muted-foreground">
              Monthly new-customer revenue
              <Tag kind="estimate" />
            </span>
          </p>
          <div className="mt-1 flex min-h-[7.5rem] flex-wrap content-start items-baseline gap-x-5 gap-y-1 sm:min-h-0">
            <p
              className="font-display text-6xl font-bold leading-none sm:text-7xl"
              data-testid="headline-revenue"
            >
              {money(live.monthlyRevenue)}
            </p>
            {patchCount > 0 ? (
              <p className="text-base">
                <span className="font-semibold text-mint" data-testid="patch-uplift">
                  +{money(scenario.monthlyUplift)} a month
                </span>{" "}
                <span className="text-muted-foreground">
                  with your {patchCount === 1 ? "patch" : "patches"}. Today:{" "}
                  {money(base.monthlyRevenue)}.
                </span>
              </p>
            ) : (
              <p className="max-w-md text-sm text-muted-foreground">
                Coral spray is money leaking out. Drag a brass patch over a crack to see what fixing
                it is worth.
              </p>
            )}
          </div>
        </section>

        {/* On a phone the pipes come first, so these sit below them. */}
        <dl className="order-3 mt-6 grid grid-cols-2 gap-x-5 gap-y-3 md:order-none md:mt-5 md:flex md:flex-wrap md:gap-x-7">
          <Stat label="Customers a month" value={formatNumber(live.customers, 1)} />
          <Stat label="Overall conversion" value={formatPercent(live.overallConversion, 3)} />
          <Stat label="Cost per customer" value={money(live.costPerCustomer, 2)} />
          <Stat
            label="12-month value of customers won over the next year"
            value={money(live.twelveMonthValue)}
            {...(basisNote ? { note: basisNote } : {})}
          />
          <Stat
            label="Funnel health score"
            value={live.healthScore === null ? "–" : formatNumber(live.healthScore)}
            note={
              live.healthScore === null
                ? "shown once every step has a target"
                : "out of 100, against your own targets"
            }
          />
        </dl>

        <section aria-label="Your funnel as pipes" className="order-1 mt-6 md:order-none">
          <PipeSystem
            input={validInput}
            base={base}
            live={live}
            patches={patches}
            currency={currency}
            onPatchStep={patchStep}
            onPatchRetention={patchRetention}
            onOpen={setDetail}
          />
        </section>

        {/* Below the pipes, so nothing shifts under your finger mid-drag. */}
        {patchCount > 0 ? (
          <div className="order-2 mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setRawPatches(NO_PATCHES)}
            >
              Remove {patchCount === 1 ? "the patch" : `all ${patchCount} patches`}
            </Button>
            <p className="min-w-0 max-w-3xl">
              {traffic
                ? traffic.replace(
                    "Fixing this is",
                    patchCount === 1 ? "This patch is" : "These patches are",
                  )
                : null}
              {patchCount > 1
                ? " Fixes multiply each other, so the combined total isn't a simple sum."
                : null}
            </p>
          </div>
        ) : null}
      </div>

      <section aria-labelledby="leaks-heading" className="mt-10 max-w-3xl">
        <h2 id="leaks-heading" className="font-display text-2xl font-semibold">
          {patchCount > 0 ? "What's still leaking" : "Your leaks"}
        </h2>
        {live.ranked ? (
          <p className="mt-1 text-sm text-muted-foreground">
            Ranked by {live.rankBasis === "twelve-month" ? "12-month value" : "monthly uplift"}.
            Spray size in the pipes always shows monthly money lost.
          </p>
        ) : (
          <p role="status" className="mt-1 border-l-4 border-brass pl-3 text-sm">
            Add a target for each step and we'll rank your leaks by value.
            {live.leaks.length > 0 ? " Until then these are in funnel order, not ranked." : ""}
          </p>
        )}
        {live.leaks.length === 0 ? (
          live.allTargetsSet ? (
            <p className="mt-3">No leaks. Every step meets its target.</p>
          ) : null
        ) : (
          <ol className="mt-3 divide-y divide-border border-y border-border">
            {live.leaks.map((leak) => (
              <li key={leak.kind === "step" ? `step-${leak.stepIndex}` : "retention"}>
                <button
                  type="button"
                  onClick={() =>
                    setDetail(
                      leak.kind === "step" && leak.stepIndex !== null
                        ? { kind: "step", index: leak.stepIndex }
                        : { kind: "retention" },
                    )
                  }
                  className="grid w-full cursor-pointer grid-cols-[2rem_minmax(0,1fr)_auto] items-baseline gap-x-3 py-3 text-left outline-offset-2 hover:bg-surface/60 focus-visible:outline-2 focus-visible:outline-mint"
                >
                  <span className="font-display text-2xl font-bold text-brass">
                    {leak.rank ?? "-"}
                  </span>
                  <span className="min-w-0">
                    <span className="block font-medium">{leak.name}</span>
                    <span className="block text-sm text-muted-foreground">
                      {formatPercent(leak.currentRate)} now, {formatPercent(leak.targetRate)} target
                    </span>
                  </span>
                  <span className="text-right">
                    <span className="flex items-center justify-end gap-1 font-semibold text-coral">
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
                </button>
              </li>
            ))}
          </ol>
        )}
      </section>

      <details className="mt-10 rounded-md border border-border bg-surface p-4">
        <summary className="cursor-pointer font-display text-lg font-semibold">
          All the numbers, as tables
        </summary>
        <p className="mb-4 mt-1 text-sm text-muted-foreground">
          Today's figures, before any patches.
        </p>
        <Results input={validInput} analysis={base} currency={currency} />
      </details>

      <p className="mt-8 text-sm text-muted-foreground">
        Your numbers stay in this browser. Based on your own numbers and targets, not industry
        averages.
      </p>

      <DetailsSheet
        target={detail}
        onClose={() => setDetail(null)}
        bottom={isMobile}
        input={validInput}
        base={base}
        patches={patches}
        currency={currency}
        onPatchStep={patchStep}
        onPatchRetention={patchRetention}
      />

      <Sheet open={inputsOpen} onOpenChange={setInputsOpen}>
        <SheetContent
          side={isMobile ? "bottom" : "right"}
          className={
            isMobile
              ? "max-h-[88dvh] overflow-y-auto rounded-t-xl border-brass/50 bg-surface"
              : "w-full overflow-y-auto border-brass/50 bg-surface sm:max-w-xl"
          }
        >
          <SheetHeader className="text-left">
            <SheetTitle className="font-display text-2xl">Your numbers</SheetTitle>
            <SheetDescription>
              Change anything here and the pipes update straight away.
            </SheetDescription>
          </SheetHeader>
          <div className="mt-4">
            <FunnelInputs
              form={form}
              issues={parsed.issues}
              isSample={isSample}
              onUpdate={update}
            />
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
