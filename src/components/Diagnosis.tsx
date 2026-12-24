import { useMemo, useRef, useState } from "react";

import { DiagnosisView } from "@/components/DiagnosisView";
import { Results } from "@/components/engine/Results";
import { copyText } from "@/components/fix/ExperimentList";
import { JourneyHeader } from "@/components/journey-header";
import { CARD_SIZES, downloadBlob, type CardSize } from "@/components/share/card";
import { ShareCard, cardModel } from "@/components/share/ShareCard";
import { Button } from "@/components/ui/button";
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
import { DIAGNOSIS_COPY } from "@/data/diagnosis";
import { formatPrice } from "@/engine";
import { diagnose } from "@/engine/diagnosis";
import { prioritise } from "@/engine/priority";
import type { Workspace } from "@/hooks/use-workspace";
import { rankingSensitivity } from "@/engine/sensitivity";
import { rankingLine } from "@/journey/ranking-line";
import {
  encodeShare,
  encodeTeamShare,
  shareFacts,
  summaryText,
  toShared,
  type ShareMode,
} from "@/journey/share";
import { cn } from "@/lib/utils";

const MODES: { id: ShareMode; label: string; note: string }[] = [
  {
    id: "public",
    label: "Share publicly",
    note: "Percentages only, no revenue. For LinkedIn or X.",
  },
  {
    id: "team",
    label: "Send to my team",
    note: "Includes revenue figures. For making the case internally.",
  },
];

/** Screen 5: the diagnosis, and the ways to share it. */
export function Diagnosis({ workspace }: { workspace: Workspace }) {
  const { base, validInput, currency, fixSettings, isSample } = workspace;
  // Percentages only unless the user picks "Send to my team".
  const [mode, setMode] = useState<ShareMode>("public");
  const team = mode === "team";
  const includeRevenue = team;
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
      ranking: rankingLine(rankingSensitivity(validInput, base)),
    });
    return cardModel(base, facts);
  }, [base, validInput, currency, includeRevenue]);

  const say = (ok: boolean, done: string) =>
    setStatus(ok ? done : "Your browser wouldn't copy that. Select the text and copy it by hand.");

  const download = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { width, height } = CARD_SIZES[size];
    canvas.toBlob((blob) => {
      if (!blob) return;
      downloadBlob(blob, `growth-leak-${team ? "team" : "public"}-${width}x${height}.png`);
      setStatus("Image downloaded.");
    }, "image/png");
  };

  const link = (kind: ShareMode) =>
    `${window.location.origin}${window.location.pathname}${
      kind === "team"
        ? encodeTeamShare(validInput, currency)
        : encodeShare(toShared(validInput, currency))
    }`;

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
          Pick who it's for. Everything is made in this browser, and nothing is uploaded.
        </p>

        <div role="radiogroup" aria-label="Who is this for?" className="mt-4 grid gap-2 sm:grid-cols-2">
          {MODES.map((option) => (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={mode === option.id}
              onClick={() => {
                setMode(option.id);
                setStatus("");
              }}
              className={cn(
                "cursor-pointer rounded-md border p-3 text-left outline-offset-2 focus-visible:outline-2 focus-visible:outline-mint",
                mode === option.id ? "border-brass bg-surface" : "border-border hover:bg-surface/60",
              )}
            >
              <span className="flex items-center gap-2 font-display text-lg font-semibold">
                <span
                  aria-hidden
                  className={cn(
                    "size-3.5 shrink-0 rounded-full border-2 border-brass",
                    mode === option.id && "bg-brass",
                  )}
                />
                {option.label}
              </span>
              <span className="mt-1 block text-sm text-muted-foreground">{option.note}</span>
            </button>
          ))}
        </div>
        <p className="mt-2 text-sm" role="status" data-testid="share-mode-note">
          {team
            ? "Includes revenue: the card, summary and link below show your real figures."
            : "Percentages only: no revenue, user counts or spend appear below."}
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
            Download {team ? "team" : "public"} image
          </Button>
          <Button
            type="button"
            variant="outline"
            className="h-11 border-brass/70"
            onClick={async () =>
              say(
                await copyText(summaryText(model.facts, null)),
                team ? "Team summary copied. It includes revenue." : "Public summary copied.",
              )
            }
          >
            Copy {team ? "team" : "public"} summary
          </Button>
          {team ? (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button type="button" variant="outline" className="h-11 border-brass/70">
                  Copy team link
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent className="border-brass/50 bg-surface">
                <AlertDialogHeader>
                  <AlertDialogTitle className="font-display">
                    This link contains your real figures
                  </AlertDialogTitle>
                  <AlertDialogDescription>
                    Anyone who gets this link can read your user counts, what a customer pays, your
                    spend and your revenue. Nothing is uploaded - the figures travel inside the link
                    itself - but only send it to people who should see them. For anywhere public, use
                    "Share publicly" instead.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={async () =>
                      say(
                        await copyText(link("team")),
                        "Team link copied. It contains your real figures.",
                      )
                    }
                  >
                    Copy link with my figures
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          ) : (
            <Button
              type="button"
              variant="outline"
              className="h-11 border-brass/70"
              onClick={async () => say(await copyText(link("public")), "Public link copied.")}
            >
              Copy public link
            </Button>
          )}
        </div>
        <p role="status" className="mt-2 min-h-5 text-sm text-mint">
          {status}
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          {team
            ? "The team link holds your full figures after the #, so your team sees the same diagnosis you do. You'll be asked to confirm before it's copied."
            : "The public link holds your conversion rates, targets, stage names, step types and currency symbol, all after the #. It never holds user counts, revenue or spend, and whoever opens it sees percentages only."}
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
