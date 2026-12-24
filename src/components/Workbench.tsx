import { Droplets, SlidersHorizontal } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { FunnelInputs } from "@/components/engine/FunnelInputs";
import { Results } from "@/components/engine/Results";
import { Tag } from "@/components/engine/Tag";
import { JourneyHeader } from "@/components/journey-header";
import { DetailsSheet } from "@/components/pipes/DetailsSheet";
import { PipeSystem, type DetailTarget } from "@/components/pipes/PipeSystem";
import { ScenarioCompare } from "@/components/ScenarioCompare";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  PRESETS,
  analyse,
  formatMoney,
  formatNumber,
  formatPercent,
  runScenario,
  type TrafficEquivalent,
} from "@/engine";
import { applyPatches, scalePatches } from "@/engine/patch";
import { useIsMobile } from "@/hooks/use-mobile";
import type { Workspace } from "@/hooks/use-workspace";
import { MAX_SCENARIOS } from "@/journey/storage";
import { cn } from "@/lib/utils";

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="min-w-0 border-l border-brass/50 pl-3">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="font-display text-xl font-semibold leading-tight">{value}</dd>
      {note ? <dd className="text-xs text-muted-foreground">{note}</dd> : null}
    </div>
  );
}

/** Eases between the before (0) and after (1) views. Jumps for people who prefer less motion. */
function useBlend(target: 0 | 1): number {
  const [value, setValue] = useState<number>(target);
  const current = useRef<number>(target);
  useEffect(() => {
    if (current.current === target) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      current.current = target;
      setValue(target);
      return;
    }
    const from = current.current;
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / 650);
      const next = from + (target - from) * (1 - (1 - t) ** 3);
      current.current = next;
      setValue(next);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target]);
  return value;
}

/** Screen 3: the pipes, the headline numbers and the patch controls. */
export function Workbench({ workspace }: { workspace: Workspace }) {
  const { validInput, base, patches, currency, isSample, scenarios } = workspace;
  const [detail, setDetail] = useState<DetailTarget | null>(null);
  const [inputsOpen, setInputsOpen] = useState(false);
  const [showBefore, setShowBefore] = useState(false);
  const isMobile = useIsMobile();

  const patchCount = Object.keys(patches.rates).length + (patches.retention !== null ? 1 : 0);
  const blend = useBlend(showBefore && patchCount > 0 ? 0 : 1);
  const view = useMemo(
    () => scalePatches(validInput, patches, blend),
    [validInput, patches, blend],
  );
  const viewing = Object.keys(view.rates).length + (view.retention !== null ? 1 : 0);

  const live = useMemo(() => analyse(applyPatches(validInput, view)), [validInput, view]);
  // Every patch goes into one recalculation of the whole chain. Nothing is added up.
  const scenario = useMemo(
    () =>
      runScenario(validInput, {
        rates: view.rates,
        ...(view.retention !== null ? { retention: view.retention } : {}),
      }),
    [validInput, view],
  );

  const money = (value: number | null | undefined, decimals = 0) =>
    formatMoney(value, currency, decimals);
  const patchStep = (index: number, rate: number | null) => {
    setShowBefore(false);
    workspace.patchStep(index, rate);
  };
  const patchRetention = (rate: number | null) => {
    setShowBefore(false);
    workspace.patchRetention(rate);
  };

  const fixAll = base.combinedFunnel;
  const fixAllYear = (base.combinedWithRetention ?? base.combinedFunnel)?.twelveMonthUplift ?? null;
  const hasLeaks = base.leaks.length > 0;
  const stillLeaking = live.combinedFunnel?.monthlyUplift ?? 0;
  const basisNote =
    live.twelveMonth.basis === "first-payments"
      ? "first payments only, excludes renewals"
      : live.twelveMonth.basis === "one-off" && live.twelveMonth.repeatOrdersAssumedZero
        ? "repeat orders treated as 0"
        : undefined;

  // Lead with the monthly figure and what it equals in traffic. The 12-month figure comes second.
  const trafficLead = (traffic: TrafficEquivalent, subject: string): string | null => {
    if (traffic.share === null || !(traffic.share > 0)) return null;
    const cost =
      traffic.monthlyCost === null
        ? ""
        : ` At your current costs, that's about ${money(traffic.monthlyCost)} a month.`;
    return `${subject} like buying ${formatPercent(traffic.share, 0)} more traffic.${cost}`;
  };
  const trafficNote = (traffic: TrafficEquivalent): string =>
    traffic.extraVisitors === null || !(traffic.extraVisitors > 0)
      ? ""
      : `That's ${formatNumber(traffic.extraVisitors)} extra visitors a month. Assumes extra traffic converts like your current traffic. `;
  const multiply = "Fixes multiply each other, so the combined total isn't a simple sum.";

  let headline: {
    label: string;
    leak: boolean;
    figure: string;
    mint: boolean;
    traffic: string | null;
    second: string;
    note: string;
  };
  if (viewing > 0) {
    headline = {
      label: `Won back each month with your ${patchCount === 1 ? "patch" : "patches"}`,
      leak: false,
      figure: `+${money(scenario.monthlyUplift)}`,
      mint: true,
      traffic: trafficLead(
        scenario.traffic,
        patchCount === 1 ? "This patch is" : "These patches are",
      ),
      second: `12-month value: +${money(scenario.twelveMonthUplift)}. Still leaking: ${money(stillLeaking)} a month.`,
      note: `${trafficNote(scenario.traffic)}${patchCount > 1 ? multiply : ""}`,
    };
  } else if (fixAll) {
    headline = {
      label: "Leaking each month",
      leak: true,
      figure: money(fixAll.monthlyUplift),
      mint: false,
      traffic: trafficLead(fixAll.traffic, "Fixing every leak is"),
      second: `12-month value of fixing every leak${base.combinedWithRetention ? ", retention included" : ""}: ${money(fixAllYear)}.`,
      note: `${trafficNote(fixAll.traffic)}${multiply}`,
    };
  } else {
    headline = {
      label: "Monthly new-customer revenue",
      leak: false,
      figure: money(base.monthlyRevenue),
      mint: false,
      traffic: null,
      second: base.allTargetsSet
        ? hasLeaks
          ? "Your funnel steps meet their targets. See the tank for retention."
          : "Nothing is leaking. Every step meets your target."
        : "Add a target for each step and we'll rank your leaks by value. Drag the bar on any section to say what good would look like.",
      note: "",
    };
  }

  return (
    <div className="mx-auto max-w-[1280px] px-4 pb-10 pt-5 sm:px-6">
      <JourneyHeader>
        <Button
          type="button"
          variant="outline"
          className="h-11 border-brass/70"
          onClick={() => setInputsOpen(true)}
        >
          <SlidersHorizontal aria-hidden className="size-4" />
          Your numbers
        </Button>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button type="button" variant="ghost" className="h-11 px-2 sm:px-4">
              Reset
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent className="border-brass/50 bg-surface">
            <AlertDialogHeader>
              <AlertDialogTitle className="font-display">Reset everything?</AlertDialogTitle>
              <AlertDialogDescription>
                This clears your numbers, targets, patches and saved scenarios from this browser and
                goes back to the sample. It can't be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Keep my work</AlertDialogCancel>
              <AlertDialogAction onClick={workspace.reset}>Yes, reset</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </JourneyHeader>

      {workspace.issues.length > 0 ? (
        <p role="status" className="mt-4 rounded-md border border-destructive p-3 text-sm">
          Some of your numbers need fixing, so the pipes are showing your last valid figures.{" "}
          <button
            type="button"
            className="cursor-pointer underline"
            onClick={() => setInputsOpen(true)}
          >
            Open Your numbers
          </button>
        </p>
      ) : null}

      <div className="flex flex-col">
        <section aria-labelledby="headline" className="mt-6 min-h-[16rem] sm:min-h-[11rem]">
          <p className="flex flex-wrap items-center gap-2 text-sm">
            {isSample ? (
              <span className="rounded-sm border border-brass px-1.5 py-0.5 font-medium text-brass">
                Sample company
              </span>
            ) : null}
            <span
              id="headline"
              className={cn(
                "flex items-center gap-1",
                headline.leak ? "font-semibold text-coral" : "text-muted-foreground",
              )}
            >
              {headline.leak ? <Droplets aria-hidden className="size-4" /> : null}
              {headline.label}
            </span>
            <Tag kind="estimate" />
            {showBefore && patchCount > 0 ? (
              <span className="text-muted-foreground">- showing today, before patches</span>
            ) : null}
          </p>
          <p
            className={cn(
              "mt-1 font-display text-6xl font-bold leading-none sm:text-7xl",
              headline.mint && "text-mint",
            )}
            data-testid="headline-figure"
          >
            {headline.figure}
          </p>
          {headline.traffic ? (
            <p className="mt-2 max-w-3xl text-base" data-testid="headline-traffic">
              {headline.traffic}
            </p>
          ) : null}
          <p className="mt-1 max-w-3xl text-sm text-muted-foreground">{headline.second}</p>
        </section>

        <div
          className="order-2 mt-4 flex flex-wrap items-center gap-x-5 gap-y-3 md:order-none"
          aria-label="Scenario controls"
        >
          <div role="group" aria-label="Presets" className="flex flex-wrap items-center gap-2">
            <span className="text-sm text-muted-foreground">Close the gap:</span>
            {PRESETS.map((preset) => (
              <Button
                key={preset.id}
                type="button"
                variant="outline"
                className="h-11 border-brass/70"
                disabled={!hasLeaks}
                onClick={() => {
                  setShowBefore(false);
                  workspace.applyPreset(preset.fraction);
                }}
              >
                {preset.label} {formatPercent(preset.fraction, 0)}
              </Button>
            ))}
          </div>
          {patchCount > 0 ? (
            <>
              <div
                role="group"
                aria-label="Before and after"
                className="flex rounded-md border border-brass/70"
              >
                {[
                  { label: "Before", before: true },
                  { label: "After", before: false },
                ].map((option) => (
                  <button
                    key={option.label}
                    type="button"
                    aria-pressed={showBefore === option.before}
                    onClick={() => setShowBefore(option.before)}
                    className={cn(
                      "h-11 cursor-pointer px-4 text-sm outline-offset-2 first:rounded-l-md last:rounded-r-md focus-visible:outline-2 focus-visible:outline-mint",
                      showBefore === option.before
                        ? "bg-brass font-semibold text-background"
                        : "hover:bg-surface",
                    )}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
              <Button
                type="button"
                variant="outline"
                className="h-11 border-brass/70"
                disabled={scenarios.length >= MAX_SCENARIOS}
                onClick={workspace.saveScenario}
              >
                Save scenario ({scenarios.length} of {MAX_SCENARIOS})
              </Button>
              <Button
                type="button"
                variant="ghost"
                className="h-11"
                onClick={workspace.clearPatches}
              >
                Remove {patchCount === 1 ? "the patch" : `all ${patchCount} patches`}
              </Button>
            </>
          ) : null}
          {!hasLeaks && !base.allTargetsSet ? (
            <p className="text-sm text-muted-foreground">
              Presets need targets. Set one on any section first.
            </p>
          ) : null}
        </div>

        <section aria-label="Your funnel as pipes" className="order-1 mt-6 md:order-none">
          <PipeSystem
            input={validInput}
            base={base}
            live={live}
            patches={view}
            currency={currency}
            onPatchStep={patchStep}
            onPatchRetention={patchRetention}
            onSetTarget={workspace.setTarget}
            onOpen={setDetail}
          />
        </section>

        {headline.note ? (
          <p className="order-2 mt-3 max-w-3xl text-sm text-muted-foreground md:order-none">
            {headline.note}
          </p>
        ) : null}

        {/* On a phone the pipes come first, so these sit below them. */}
        <dl className="order-3 mt-6 grid grid-cols-2 gap-x-5 gap-y-3 md:mt-6 md:flex md:flex-wrap md:gap-x-7">
          <Stat label="Monthly new-customer revenue" value={money(live.monthlyRevenue)} />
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
      </div>

      <section aria-labelledby="leaks-heading" className="mt-10 max-w-3xl">
        <h2 id="leaks-heading" className="font-display text-2xl font-semibold">
          {viewing > 0 ? "What's still leaking" : "Your leaks"}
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

      <ScenarioCompare workspace={workspace} />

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
        {workspace.storageOk
          ? ""
          : " This browser won't save your work, so it will be gone when you close the page."}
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
        onSetTarget={workspace.setTarget}
        onSetRetentionTarget={workspace.setRetentionTarget}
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
              form={workspace.form}
              issues={workspace.issues}
              isSample={isSample}
              businessType={workspace.businessType}
              onBusinessType={workspace.changeBusinessType}
              onUpdate={workspace.update}
            />
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
