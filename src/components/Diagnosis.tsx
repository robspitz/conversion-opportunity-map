import { useMemo, useRef, useState } from "react";

import { DiagnosisView } from "@/components/DiagnosisView";
import { Results } from "@/components/engine/Results";
import { copyText } from "@/components/fix/ExperimentList";
import { JourneyHeader } from "@/components/journey-header";
import { CARD_SIZES, downloadBlob, type CardSize } from "@/components/share/card";
import { ShareCard, cardModel } from "@/components/share/ShareCard";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { DIAGNOSIS_COPY } from "@/data/diagnosis";
import { formatPrice } from "@/engine";
import { diagnose } from "@/engine/diagnosis";
import { prioritise } from "@/engine/priority";
import type { Workspace } from "@/hooks/use-workspace";
import { encodeShare, shareFacts, summaryText, toShared } from "@/journey/share";
import { cn } from "@/lib/utils";

/** Screen 5: the diagnosis, and the ways to share it. */
export function Diagnosis({ workspace }: { workspace: Workspace }) {
  const { base, validInput, currency, fixSettings, isSample } = workspace;
  const [includeRevenue, setIncludeRevenue] = useState(false);
  const [size, setSize] = useState<CardSize>("wide");
  const [status, setStatus] = useState("");
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const priorities = useMemo(() => prioritise(base, fixSettings), [base, fixSettings]);
  const model = useMemo(() => {
    const diagnosis = diagnose(base);
    const copy = DIAGNOSIS_COPY[diagnosis.id];
    // What a customer pays is a revenue figure too, so it stays out unless revenue is switched on.
    const price = includeRevenue ? formatPrice(validInput.revenuePerCustomer, currency) : null;
    const facts = shareFacts(base, { title: copy.title, line: copy.line(price) }, diagnosis.topLeak, {
      includeRevenue,
      currency,
    });
    return cardModel(base, facts);
  }, [base, validInput.revenuePerCustomer, currency, includeRevenue]);

  const say = (ok: boolean, done: string) =>
    setStatus(ok ? done : "Your browser wouldn't copy that. Select the text and copy it by hand.");

  const download = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { width, height } = CARD_SIZES[size];
    canvas.toBlob((blob) => {
      if (!blob) return;
      downloadBlob(blob, `growth-leak-diagnosis-${width}x${height}.png`);
      setStatus("Image downloaded.");
    }, "image/png");
  };

  const link = () =>
    `${window.location.origin}${window.location.pathname}${encodeShare(toShared(validInput, currency))}`;

  return (
    <div className="mx-auto max-w-[1280px] px-4 pb-10 pt-5 sm:px-6">
      <div className="print:hidden">
        <JourneyHeader>
          <Button
            type="button"
            variant="outline"
            className="h-11 border-brass/70"
            onClick={() => workspace.setScreen("workbench")}
          >
            Back to the pipes
          </Button>
        </JourneyHeader>
      </div>
      <p className="hidden font-display text-xl font-bold print:block">
        Growth Leak - your report, with all your figures
      </p>

      <div className="mt-8">
        {isSample ? (
          <p className="mb-3">
            <span className="rounded-sm border border-brass px-1.5 py-0.5 text-sm font-medium text-brass">
              Sample company
            </span>
          </p>
        ) : null}
        <DiagnosisView
          analysis={base}
          input={validInput}
          currency={currency}
          percentOnly={false}
          priorities={priorities}
        />
      </div>

      <section aria-labelledby="share-heading" className="mt-12 max-w-3xl print:hidden">
        <h2 id="share-heading" className="font-display text-2xl font-semibold">
          Share it
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          The card, summary and link show percentages only. Everything is made in this browser, and
          nothing is uploaded.
        </p>

        <div className="mt-4 flex items-center gap-3">
          <Switch
            id="include-revenue"
            checked={includeRevenue}
            onCheckedChange={setIncludeRevenue}
          />
          <Label htmlFor="include-revenue">Include revenue figures on the card and summary</Label>
        </div>
        <p className="mt-1 text-sm text-muted-foreground" role="status">
          {includeRevenue
            ? "Revenue is on: the card and summary now show what the biggest leak is worth."
            : "Revenue is off: no money figures appear."}
        </p>

        <div role="group" aria-label="Card size" className="mt-4 flex flex-wrap gap-2">
          {(Object.keys(CARD_SIZES) as CardSize[]).map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={size === option}
              onClick={() => setSize(option)}
              className={cn(
                "h-11 cursor-pointer rounded-md border px-3 text-sm outline-offset-2 focus-visible:outline-2 focus-visible:outline-mint",
                size === option
                  ? "border-brass bg-brass font-semibold text-background"
                  : "border-brass/60 hover:bg-surface",
              )}
            >
              {CARD_SIZES[option].label}
            </button>
          ))}
        </div>

        <div className="mt-4">
          <ShareCard model={model} size={size} canvasRef={canvasRef} />
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <Button type="button" className="h-11" onClick={download}>
            Download image
          </Button>
          <Button
            type="button"
            variant="outline"
            className="h-11 border-brass/70"
            onClick={async () =>
              say(await copyText(summaryText(model.facts, null)), "Summary copied.")
            }
          >
            Copy summary
          </Button>
          <Button
            type="button"
            variant="outline"
            className="h-11 border-brass/70"
            onClick={async () => say(await copyText(link()), "Share link copied.")}
          >
            Copy share link
          </Button>
        </div>
        <p role="status" className="mt-2 min-h-5 text-sm text-mint">
          {status}
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          The share link holds your conversion rates, targets, stage names, step types and currency
          symbol, all after the #. It never holds user counts, revenue or spend, and whoever opens
          it sees percentages only - whatever the switch above says.
        </p>

        <h3 className="mt-8 font-display text-xl font-semibold">Your own report</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          The PDF is for you, so it includes all your figures - counts, revenue and spend. In the
          print dialog, choose "Save as PDF".
        </p>
        <Button
          type="button"
          variant="outline"
          className="mt-3 h-11 border-brass/70"
          onClick={() => window.print()}
        >
          Print or save as PDF - includes all your figures
        </Button>
      </section>

      {/* Only on paper: every figure behind the diagnosis. */}
      <div className="mt-10 hidden print:block">
        <h2 className="mb-3 font-display text-2xl font-semibold">All your figures</h2>
        <Results input={validInput} analysis={base} currency={currency} />
      </div>

      <p className="mt-8 text-sm text-muted-foreground">
        Your numbers stay in this browser. Based on your own numbers and targets, not industry
        averages.
      </p>
    </div>
  );
}
