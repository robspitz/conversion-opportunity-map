import { Check, Copy, ExternalLink } from "lucide-react";
import { useState } from "react";

import { WORTH_IT_URL } from "@/config";
import { EXPERIMENTS } from "@/data/experiments";
import type { LeakType } from "@/data/causes";
import { formatNumber, formatPercent } from "@/engine";
import type { TestPlan } from "@/engine/experiment";
import { experimentText, worthItUrl, type ExperimentBrief } from "@/journey/worth-it";

export const NOT_ENOUGH_TRAFFIC =
  "You don't have enough traffic for a reliable A/B test. Make a bolder change and compare before and after.";

/** One line on whether a 50/50 test is practical. Null when it doesn't apply. */
export function testLine(plan: TestPlan | null): string | null {
  if (!plan) return null;
  if (!plan.enoughTraffic) {
    return `${NOT_ENOUGH_TRAFFIC} A 50/50 test would need about ${formatNumber(plan.days)} days.`;
  }
  return `About ${formatNumber(plan.days)} days for a 50/50 test, with about ${formatNumber(plan.usersPerVersion)} users in each version.`;
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Older browsers, or a page without clipboard permission.
    try {
      const area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand("copy");
      area.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

const ACTION =
  "inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-md border border-brass/70 px-3 text-sm font-medium outline-offset-2 hover:bg-background focus-visible:outline-2 focus-visible:outline-mint";

export function ExperimentList({
  type,
  metric,
  currentRate,
  targetRate,
  monthlyVisitors,
  revenuePerCustomer,
  quarterLine,
  plan,
}: {
  type: LeakType;
  /** For example "Signups to Activated conversion". */
  metric: string;
  currentRate: number;
  targetRate: number;
  monthlyVisitors: number;
  revenuePerCustomer: number | null;
  /** What closing a quarter of the gap is worth. Never a predicted impact. */
  quarterLine: string | null;
  /** Null for retention, where a 50/50 test guide doesn't apply. */
  plan: TestPlan | null;
}) {
  const [copied, setCopied] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const line = testLine(plan);

  return (
    <section>
      <h3 className="font-display text-base font-semibold">Experiments to try</h3>
      <ul className="mt-1 divide-y divide-border">
        {EXPERIMENTS.filter((experiment) => experiment.type === type).map((experiment) => {
          const brief: ExperimentBrief = { experiment, metric, currentRate, targetRate, monthlyVisitors, revenuePerCustomer };
          const url = worthItUrl(WORTH_IT_URL, brief);
          const text = experimentText(brief, line ? `Can you test it? ${line}` : null);
          return (
            <li key={experiment.name} className="py-3 text-sm">
              <p className="font-medium">
                {experiment.name}{" "}
                <span className="font-normal text-muted-foreground">- {experiment.difficulty}</span>
              </p>
              <p className="text-muted-foreground">{experiment.hypothesis}.</p>
              <dl className="mt-2 space-y-1">
                <div>
                  <dt className="inline text-muted-foreground">Target metric: </dt>
                  <dd className="inline">
                    {metric} ({formatPercent(currentRate)} now, {formatPercent(targetRate)} target)
                  </dd>
                </div>
                {quarterLine ? (
                  <div>
                    <dt className="inline text-muted-foreground">If it works: </dt>
                    <dd className="inline">{quarterLine}</dd>
                  </div>
                ) : null}
                {line ? (
                  <div>
                    <dt className="inline text-muted-foreground">Can you test it? </dt>
                    <dd className="inline">{line}</dd>
                  </div>
                ) : null}
              </dl>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {url ? (
                  <a href={url} target="_blank" rel="noopener noreferrer" className={ACTION}>
                    Is it worth it?
                    <ExternalLink aria-hidden className="size-4" />
                    <span className="sr-only">(opens Worth It? in a new tab)</span>
                  </a>
                ) : null}
                <button
                  type="button"
                  className={ACTION}
                  onClick={async () => {
                    const ok = await copyText(text);
                    setCopied(ok ? experiment.name : null);
                    setFailed(ok ? null : experiment.name);
                  }}
                >
                  {copied === experiment.name ? (
                    <Check aria-hidden className="size-4 text-mint" />
                  ) : (
                    <Copy aria-hidden className="size-4" />
                  )}
                  Copy experiment
                </button>
                <span role="status" className="text-xs text-muted-foreground">
                  {copied === experiment.name ? "Copied." : ""}
                </span>
              </div>
              {failed === experiment.name ? (
                <textarea
                  readOnly
                  aria-label="Experiment text to copy by hand"
                  className="mt-2 h-32 w-full rounded-md border border-border bg-background p-2 text-xs"
                  value={text}
                  onFocus={(event) => event.target.select()}
                />
              ) : null}
            </li>
          );
        })}
      </ul>
      <p className="mt-1 text-xs text-muted-foreground">
        {quarterLine
          ? "We don't predict what an experiment will do. The figure shows what success would be worth. "
          : ""}
        {plan
          ? "The test length is a rough planning guide at 80% power and 5% significance. It assumes the full gap is closed, so smaller effects need more time. "
          : ""}
        "Is it worth it?" sends the experiment name, metric, two rates and monthly traffic entering
        this step, plus monthly revenue per customer when known. No other revenue or spend figures.
        Copy experiment includes no revenue figures.
      </p>
    </section>
  );
}
