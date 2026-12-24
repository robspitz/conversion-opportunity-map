import { useMemo, useRef } from "react";

import { DiagnosisView } from "@/components/DiagnosisView";
import { JourneyHeader } from "@/components/journey-header";
import { ShareCard, cardModel } from "@/components/share/ShareCard";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { LEAK_TYPE_LABELS } from "@/data/causes";
import { DIAGNOSIS_COPY } from "@/data/diagnosis";
import { analyse, formatPercent } from "@/engine";
import { diagnose } from "@/engine/diagnosis";
import { shareFacts, sharedInput, type SharedFunnel } from "@/journey/share";

/** What someone sees when they open a share link: percentages only. */
export function SharedDiagnosis({ shared, onExit }: { shared: SharedFunnel; onExit: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const input = useMemo(() => sharedInput(shared), [shared]);
  const analysis = useMemo(() => analyse(input), [input]);
  const model = useMemo(() => {
    const diagnosis = diagnose(analysis);
    const copy = DIAGNOSIS_COPY[diagnosis.id];
    return cardModel(
      analysis,
      shareFacts(analysis, { title: copy.title, line: copy.line(null) }, diagnosis.topLeak, {
        includeRevenue: false,
        currency: shared.currency,
      }),
    );
  }, [analysis, shared.currency]);

  return (
    <div className="mx-auto max-w-[1280px] px-4 pb-10 pt-5 sm:px-6">
      <JourneyHeader>
        <Button type="button" className="h-11" onClick={onExit}>
          Find my own leak
        </Button>
      </JourneyHeader>
      <p className="mt-6 max-w-3xl border-l-4 border-brass pl-3 text-sm">
        Someone shared this diagnosis with you. It shows percentages only - no user counts, revenue
        or spend were shared.
      </p>

      <div className="mt-6">
        <DiagnosisView
          analysis={analysis}
          input={input}
          currency={shared.currency}
          percentOnly
          priorities={[]}
        />
      </div>

      <section aria-labelledby="shared-funnel" className="mt-10 max-w-3xl">
        <h2 id="shared-funnel" className="font-display text-2xl font-semibold">
          The funnel
        </h2>
        <div className="mt-3">
          <ShareCard model={model} size="wide" canvasRef={canvasRef} />
        </div>
        <Table className="mt-4">
          <TableHeader>
            <TableRow>
              <TableHead>Step</TableHead>
              <TableHead>Type</TableHead>
              <TableHead className="text-right">Conversion</TableHead>
              <TableHead className="text-right">Target</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {analysis.steps.map((step) => (
              <TableRow key={step.index}>
                <TableCell>
                  {step.fromName} to {step.toName}
                </TableCell>
                <TableCell>{LEAK_TYPE_LABELS[step.stepType]}</TableCell>
                <TableCell className="text-right">{formatPercent(step.rate)}</TableCell>
                <TableCell className="text-right">
                  {step.target === null ? "Not set" : formatPercent(step.target)}
                </TableCell>
              </TableRow>
            ))}
            {shared.retention !== null ? (
              <TableRow>
                <TableCell>Monthly retention</TableCell>
                <TableCell>Retention</TableCell>
                <TableCell className="text-right">{formatPercent(shared.retention)}</TableCell>
                <TableCell className="text-right">
                  {shared.retentionTarget === null
                    ? "Not set"
                    : formatPercent(shared.retentionTarget)}
                </TableCell>
              </TableRow>
            ) : null}
          </TableBody>
        </Table>
      </section>

      <div className="mt-10 max-w-3xl">
        <p className="font-display text-2xl font-semibold">Where's your growth disappearing?</p>
        <p className="mt-1 text-muted-foreground">
          About 30 seconds, six questions. Your numbers stay in this browser.
        </p>
        <Button type="button" className="mt-3 h-11" onClick={onExit}>
          Find my own leak
        </Button>
      </div>
    </div>
  );
}
