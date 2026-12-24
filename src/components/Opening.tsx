import { Droplets } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { Tag } from "@/components/engine/Tag";
import { JourneyHeader } from "@/components/journey-header";
import { DetailsSheet } from "@/components/pipes/DetailsSheet";
import { PipeSystem, type DetailTarget } from "@/components/pipes/PipeSystem";
import { Button } from "@/components/ui/button";
import { analyse, formatMoney } from "@/engine";
import { lostSoFarThisMonth } from "@/engine/month";
import { applyPatches } from "@/engine/patch";
import { useIsMobile } from "@/hooks/use-mobile";
import type { Workspace } from "@/hooks/use-workspace";

/** Screen 1: the leak is already running. */
export function Opening({ workspace }: { workspace: Workspace }) {
  const { validInput, base, patches, currency } = workspace;
  const [now, setNow] = useState<Date | null>(null);
  const [detail, setDetail] = useState<DetailTarget | null>(null);
  const isMobile = useIsMobile();
  const live = useMemo(() => analyse(applyPatches(validInput, patches)), [validInput, patches]);

  // The clock only exists in the browser, so the counter starts once the page is running.
  useEffect(() => {
    setNow(new Date());
    const timer = window.setInterval(() => setNow(new Date()), 500);
    return () => window.clearInterval(timer);
  }, []);

  const monthly = base.combinedFunnel?.monthlyUplift ?? null;
  const lost = now ? lostSoFarThisMonth(monthly, now) : null;

  return (
    <div className="mx-auto max-w-[1280px] px-4 pb-10 pt-5 sm:px-6">
      <JourneyHeader />

      <section className="mt-8">
        <h1 className="max-w-3xl font-display text-3xl font-bold leading-tight sm:text-5xl">
          You're getting traffic. You're getting signups. So where's your growth disappearing?
        </h1>

        <p className="mt-6 flex flex-wrap items-center gap-2 text-sm">
          <span className="rounded-sm border border-brass px-1.5 py-0.5 font-medium text-brass">
            Sample company
          </span>
          <span className="flex items-center gap-1 font-semibold text-coral">
            <Droplets aria-hidden className="size-4" />
            Lost to leaks so far this month
          </span>
          <Tag kind="estimate" />
        </p>
        <p
          className="mt-1 font-display text-6xl font-bold leading-none sm:text-8xl"
          data-testid="lost-counter"
        >
          {lost === null ? `${currency}–` : formatMoney(lost, currency, 2)}
        </p>
        <p className="mt-2 max-w-xl text-sm text-muted-foreground">
          {formatMoney(monthly, currency)} a month leaks from this sample funnel, against its own
          targets. The counter is that figure spread across the month so far.
        </p>

        <div className="mt-6 flex flex-wrap gap-3">
          <Button
            type="button"
            size="lg"
            className="h-14 px-7 text-lg font-semibold"
            onClick={() => workspace.setScreen("quiz")}
          >
            Find my leak
          </Button>
          <Button
            type="button"
            size="lg"
            variant="outline"
            className="h-14 border-brass/70 px-7 text-lg"
            onClick={workspace.playSample}
          >
            Play with the sample
          </Button>
        </div>
        <p className="mt-3 text-sm text-muted-foreground">
          About 30 seconds, six questions. Your numbers stay in this browser.
        </p>
      </section>

      <section aria-label="The sample funnel as pipes" className="mt-8">
        <PipeSystem
          input={validInput}
          base={base}
          live={live}
          patches={patches}
          currency={currency}
          onPatchStep={workspace.patchStep}
          onPatchRetention={workspace.patchRetention}
          onSetTarget={workspace.setTarget}
          onOpen={setDetail}
        />
      </section>

      <DetailsSheet
        target={detail}
        onClose={() => setDetail(null)}
        bottom={isMobile}
        input={validInput}
        base={base}
        patches={patches}
        currency={currency}
        onPatchStep={workspace.patchStep}
        onPatchRetention={workspace.patchRetention}
        onSetTarget={workspace.setTarget}
        onSetRetentionTarget={workspace.setRetentionTarget}
      />
    </div>
  );
}
