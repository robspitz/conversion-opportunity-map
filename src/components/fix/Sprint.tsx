import { Minus, Plus } from "lucide-react";
import { useMemo, useState } from "react";

import { Tag } from "@/components/engine/Tag";
import { Button } from "@/components/ui/button";
import { formatMoney, formatNumber, formatPercent, runScenario } from "@/engine";
import { leakKey, settingsFor } from "@/engine/priority";
import { SPRINT_POINTS, bestSprint } from "@/engine/sprint";
import type { Workspace } from "@/hooks/use-workspace";
import { cn } from "@/lib/utils";

const join = (names: string[]): string =>
  names.length <= 1
    ? (names[0] ?? "")
    : `${names.slice(0, -1).join(", ")} plus ${names[names.length - 1]}`;

/** The prioritisation game: five effort points to spend on patches. */
export function Sprint({
  workspace,
  onChange,
}: {
  workspace: Workspace;
  /** Called whenever the sprint changes the patches, so the pipes can show the result. */
  onChange: () => void;
}) {
  const { base, validInput, currency, patches, fixSettings } = workspace;
  const [bestNote, setBestNote] = useState<string | null>(null);
  const money = (value: number | null | undefined) => formatMoney(value, currency);

  // Funnel order, with retention last, so the rows match the pipes.
  const rows = useMemo(
    () =>
      [...base.leaks]
        .sort((a, b) => (a.stepIndex ?? Infinity) - (b.stepIndex ?? Infinity))
        .map((leak) => {
          const key = leakKey(leak);
          const patchedRate =
            leak.stepIndex !== null ? patches.rates[leak.stepIndex] : (patches.retention ?? undefined);
          return {
            key,
            leak,
            effort: settingsFor(fixSettings, key).effort,
            placed: patchedRate !== undefined,
            full: patchedRate !== undefined && patchedRate >= leak.targetRate - 1e-12,
            patchedRate,
          };
        }),
    [base.leaks, patches, fixSettings],
  );

  const spent = rows.reduce((total, row) => total + (row.placed ? row.effort : 0), 0);
  const left = SPRINT_POINTS - spent;
  const placed = rows.filter((row) => row.placed);
  // One recalculation of the whole chain with every placed patch in it.
  const combined = useMemo(
    () =>
      runScenario(validInput, {
        rates: patches.rates,
        ...(patches.retention !== null ? { retention: patches.retention } : {}),
      }),
    [validInput, patches],
  );

  if (rows.length === 0) return null;

  const efforts = Object.fromEntries(rows.map((row) => [row.key, row.effort]));
  const toggle = (key: string, on: boolean) => {
    setBestNote(null);
    onChange();
    const row = rows.find((item) => item.key === key);
    if (!row) return;
    if (row.leak.stepIndex !== null) {
      workspace.patchStep(row.leak.stepIndex, on ? row.leak.targetRate : null);
    } else {
      workspace.patchRetention(on ? row.leak.targetRate : null);
    }
  };

  const showBest = () => {
    const best = bestSprint(validInput, base, efforts);
    if (!best) {
      setBestNote(
        `Nothing fits in ${SPRINT_POINTS} points. Lower an effort score to make room for a patch.`,
      );
      return;
    }
    onChange();
    workspace.placeSprint(best.keys);
    const names = rows.filter((row) => best.keys.includes(row.key)).map((row) => row.leak.name);
    setBestNote(
      `Best sprint: ${join(names)}, for ${best.effort} of your ${SPRINT_POINTS} points. We tried every combination you can afford and this one has the highest combined ${base.rankBasis === "twelve-month" ? "12-month value" : "monthly uplift"}.`,
    );
  };

  return (
    <section aria-labelledby="sprint-heading" className="mt-10 max-w-3xl">
      <h2 id="sprint-heading" className="font-display text-2xl font-semibold">
        You've got one sprint
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        You have {SPRINT_POINTS} effort points. Each patch costs 1 to 5 points - you decide how
        many. Place patches and watch the pipes.
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <div
          role="img"
          aria-label={`${Math.max(left, 0)} of ${SPRINT_POINTS} effort points left`}
          className="flex gap-1.5"
        >
          {Array.from({ length: SPRINT_POINTS }, (_, index) => (
            <span
              key={index}
              className={cn(
                "size-6 rounded-full border-2 border-brass",
                index < left ? "bg-brass" : "bg-transparent",
              )}
            />
          ))}
        </div>
        <p className="font-display text-lg font-semibold" data-testid="sprint-points">
          {left >= 0
            ? `${left} of ${SPRINT_POINTS} points left`
            : `${-left} ${left === -1 ? "point" : "points"} over`}
        </p>
        <Button
          type="button"
          className="h-11"
          disabled={!base.allTargetsSet}
          onClick={showBest}
        >
          Show me the best sprint
        </Button>
      </div>
      {!base.allTargetsSet ? (
        <p className="mt-2 text-sm text-muted-foreground">
          The best sprint needs a target on every step. You can still place patches yourself.
        </p>
      ) : null}
      {left < 0 ? (
        <p role="alert" className="mt-2 border-l-4 border-destructive pl-3 text-sm">
          These patches need {spent} points and you have {SPRINT_POINTS}. Remove a patch or lower an
          effort score.
        </p>
      ) : null}

      <ul className="mt-4 divide-y divide-border border-y border-border">
        {rows.map((row) => {
          const affordable = row.placed || row.effort <= left;
          return (
            <li
              key={row.key}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 py-3 sm:grid-cols-[minmax(0,1fr)_auto_auto]"
            >
              <div className="min-w-0">
                <p className="font-medium">{row.leak.name}</p>
                <p className="text-sm text-muted-foreground">
                  {row.leak.monthlyUplift === null
                    ? `Worth ${money(row.leak.twelveMonthValue)} over 12 months on its own`
                    : `Worth ${money(row.leak.monthlyUplift)} a month on its own`}
                  {row.placed && !row.full && row.patchedRate !== undefined
                    ? ` - part patched, to ${formatPercent(row.patchedRate)}`
                    : ""}
                </p>
              </div>
              <div
                role="group"
                aria-label={`Effort points for ${row.leak.name}`}
                className="flex items-center gap-1"
              >
                <button
                  type="button"
                  aria-label={`Lower the effort for ${row.leak.name}`}
                  disabled={row.effort <= 1}
                  onClick={() => {
                    setBestNote(null);
                    workspace.setFixSetting(row.key, { effort: row.effort - 1 });
                  }}
                  className="flex size-11 cursor-pointer items-center justify-center rounded-md border border-brass/60 outline-offset-2 hover:bg-surface focus-visible:outline-2 focus-visible:outline-mint disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Minus aria-hidden className="size-4" />
                </button>
                <span className="w-16 text-center text-sm">
                  <span className="block font-display text-xl font-semibold leading-none">
                    {row.effort}
                  </span>
                  {row.effort === 1 ? "point" : "points"}
                </span>
                <button
                  type="button"
                  aria-label={`Raise the effort for ${row.leak.name}`}
                  disabled={row.effort >= 5}
                  onClick={() => {
                    setBestNote(null);
                    workspace.setFixSetting(row.key, { effort: row.effort + 1 });
                  }}
                  className="flex size-11 cursor-pointer items-center justify-center rounded-md border border-brass/60 outline-offset-2 hover:bg-surface focus-visible:outline-2 focus-visible:outline-mint disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Plus aria-hidden className="size-4" />
                </button>
              </div>
              <div className="col-span-2 sm:col-span-1 sm:w-40">
                <Button
                  type="button"
                  variant={row.placed ? "default" : "outline"}
                  aria-pressed={row.placed}
                  disabled={!affordable}
                  className={cn("h-11 w-full", !row.placed && "border-brass/70")}
                  onClick={() => toggle(row.key, !row.placed)}
                >
                  {row.placed ? "Remove patch" : "Place patch"}
                </Button>
                {!affordable ? (
                  <p className="mt-1 text-xs text-muted-foreground">Not enough points left</p>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>

      <div className="mt-4" role="status" data-testid="sprint-result">
        {placed.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No patches placed yet. Place one above, or drag a patch on the pipes.
          </p>
        ) : (
          <>
            <p className="text-sm text-muted-foreground">
              This sprint, combined
              <Tag kind="estimate" />
            </p>
            <p className="font-display text-3xl font-bold text-mint">
              +{money(combined.monthlyUplift)} a month
            </p>
            <p className="mt-1 text-sm">
              {formatNumber(combined.extraCustomers, 1)} extra customers a month. 12-month value: +
              {money(combined.twelveMonthUplift)}.
            </p>
            {placed.length > 1 ? (
              <p className="mt-1 text-sm text-muted-foreground">
                Fixes multiply each other, so the combined total isn't a simple sum.
              </p>
            ) : null}
          </>
        )}
        {bestNote ? <p className="mt-2 border-l-4 border-mint pl-3 text-sm">{bestNote}</p> : null}
      </div>
    </section>
  );
}
