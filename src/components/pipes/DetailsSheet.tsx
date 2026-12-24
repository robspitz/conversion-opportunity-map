import { Droplets } from "lucide-react";
import { useState, type ReactNode } from "react";

import { Tag } from "@/components/engine/Tag";
import { trafficSentence } from "@/components/engine/Results";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { CAUSES, LEAK_TYPE_LABELS, type LeakType } from "@/data/causes";
import { EXPERIMENTS } from "@/data/experiments";
import {
  formatMoney,
  formatNumber,
  formatPercent,
  parseNumber,
  runScenario,
  type Analysis,
  type CurrencySymbol,
  type FunnelInput,
} from "@/engine";
import type { Patches } from "@/engine/patch";

import type { DetailTarget } from "./PipeSystem";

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

/** The number-input alternative to dragging a patch. */
function PatchNumber({
  id,
  label,
  from,
  to,
  value,
  onChange,
  onClear,
}: {
  id: string;
  label: string;
  from: number;
  to: number;
  value: number;
  onChange: (rate: number) => void;
  onClear: () => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const shown = formatNumber(value * 100, 2).replace(/,/g, "");
  const parsed = draft === null ? null : parseNumber(draft);
  const outOfRange =
    parsed !== null &&
    (parsed.kind === "invalid" ||
      (parsed.kind === "number" &&
        (parsed.value / 100 < from - 1e-9 || parsed.value / 100 > to + 1e-9)));
  return (
    <div className="rounded-md border border-brass/60 p-3">
      <Label htmlFor={id}>{label}</Label>
      <div className="mt-1 flex flex-wrap items-center gap-2">
        <Input
          id={id}
          inputMode="decimal"
          className="w-28"
          value={draft ?? shown}
          aria-describedby={`${id}-hint`}
          onFocus={(event) => setDraft(event.target.value)}
          onBlur={() => setDraft(null)}
          onChange={(event) => {
            setDraft(event.target.value);
            const next = parseNumber(event.target.value);
            if (
              next.kind === "number" &&
              next.value / 100 >= from - 1e-9 &&
              next.value / 100 <= to + 1e-9
            ) {
              onChange(Math.min(to, Math.max(from, next.value / 100)));
            }
          }}
        />
        <Button type="button" size="sm" onClick={() => onChange(to)} disabled={value >= to}>
          Patch to target
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={onClear}
          disabled={value <= from}
        >
          Remove patch
        </Button>
      </div>
      <p
        id={`${id}-hint`}
        className={
          outOfRange
            ? "mt-1 text-sm font-medium text-destructive"
            : "mt-1 text-xs text-muted-foreground"
        }
      >
        Between {formatPercent(from)} (today) and {formatPercent(to)} (your target). A patch never
        goes beyond your target.
      </p>
    </div>
  );
}

/** The user's own target. We never suggest one. */
function TargetControl({
  id,
  title,
  current,
  target,
  onSet,
}: {
  id: string;
  title: string;
  current: number;
  target: number | null;
  onSet: (rate: number | null) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const shown = target === null ? "" : formatNumber(target * 100, 2).replace(/,/g, "");
  const parsed = draft === null ? null : parseNumber(draft);
  const bad =
    parsed !== null &&
    (parsed.kind === "invalid" ||
      (parsed.kind === "number" && (parsed.value < 0 || parsed.value > 100)));
  // Nudge by a tenth of a point for small rates, a whole point otherwise.
  const step = current < 0.02 ? 0.001 : 0.01;
  const nudge = (direction: 1 | -1) => {
    const from = target ?? current;
    onSet(Math.min(1, Math.max(0, Math.round((from + direction * step) * 10000) / 10000)));
  };
  return (
    <div className="rounded-md border border-brass/60 p-3">
      <Label htmlFor={id} className="font-display text-base font-semibold">
        {title}
      </Label>
      <p className="text-xs text-muted-foreground">
        Your own target, as a percentage - the best you've hit, or are aiming for. Today:{" "}
        {formatPercent(current)}.
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => nudge(-1)}
          aria-label="Lower the target"
        >
          -
        </Button>
        <Input
          id={id}
          inputMode="decimal"
          className="w-24"
          placeholder="Not set"
          value={draft ?? shown}
          aria-invalid={bad}
          onFocus={(event) => setDraft(event.target.value)}
          onBlur={() => setDraft(null)}
          onChange={(event) => {
            setDraft(event.target.value);
            const next = parseNumber(event.target.value);
            if (next.kind === "blank") onSet(null);
            else if (next.kind === "number" && next.value >= 0 && next.value <= 100)
              onSet(next.value / 100);
          }}
        />
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => nudge(1)}
          aria-label="Raise the target"
        >
          +
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => onSet(null)}
          disabled={target === null}
        >
          Remove target
        </Button>
      </div>
      {bad ? (
        <p className="mt-1 text-sm font-medium text-destructive">
          A target must be between 0% and 100%.
        </p>
      ) : null}
    </div>
  );
}

function Advice({ type }: { type: LeakType }) {
  const causes = CAUSES[type];
  return (
    <>
      <section>
        <h3 className="font-display text-base font-semibold">Possible causes</h3>
        <p className="text-xs text-muted-foreground">
          Possibilities to rule in or out, not a diagnosis.
        </p>
        <ul className="mt-1 list-disc pl-5 text-sm">
          {causes.possibleCauses.map((cause) => (
            <li key={cause}>It could be: {cause.toLowerCase()}</li>
          ))}
        </ul>
      </section>
      <section>
        <h3 className="font-display text-base font-semibold">Check first</h3>
        <p className="mt-1 text-sm">{causes.checkFirst}</p>
      </section>
      <section>
        <h3 className="font-display text-base font-semibold">Experiments to try</h3>
        <ul className="mt-1 divide-y divide-border">
          {EXPERIMENTS.filter((experiment) => experiment.type === type).map((experiment) => (
            <li key={experiment.name} className="py-2 text-sm">
              <p className="font-medium">
                {experiment.name}{" "}
                <span className="font-normal text-muted-foreground">- {experiment.difficulty}</span>
              </p>
              <p className="text-muted-foreground">{experiment.hypothesis}.</p>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

function LeakBadge({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-center gap-1.5 text-sm font-semibold text-coral">
      <Droplets aria-hidden className="size-4 shrink-0" />
      {children}
    </p>
  );
}

export function DetailsSheet({
  target,
  onClose,
  bottom,
  input,
  base,
  patches,
  currency,
  onPatchStep,
  onPatchRetention,
  onSetTarget,
  onSetRetentionTarget,
}: {
  target: DetailTarget | null;
  onClose: () => void;
  /** True on a phone: the details rise from the bottom. */
  bottom: boolean;
  input: FunnelInput;
  base: Analysis;
  patches: Patches;
  currency: CurrencySymbol;
  onPatchStep: (index: number, rate: number | null) => void;
  onPatchRetention: (rate: number | null) => void;
  onSetTarget: (index: number, rate: number | null) => void;
  onSetRetentionTarget: (rate: number | null) => void;
}) {
  const money = (value: number | null | undefined) => formatMoney(value, currency);
  const step = target?.kind === "step" ? base.steps[target.index] : undefined;
  const recurring = input.revenueModel === "recurring";

  let title = "";
  let subtitle = "";
  let body: ReactNode = null;

  if (step) {
    const patched = patches.rates[step.index];
    const alone =
      patched !== undefined ? runScenario(input, { rates: { [step.index]: patched } }) : null;
    const traffic = trafficSentence(step.opportunity?.traffic ?? null, currency);
    title = `${step.fromName} to ${step.toName}`;
    subtitle = `${LEAK_TYPE_LABELS[step.stepType]} step. Figures are for today, before patches.`;
    body = (
      <>
        <dl>
          <Row label="Users in" value={formatNumber(step.usersIn, 2)} yours />
          <Row label="Users out" value={formatNumber(step.usersOut, 2)} yours />
          <Row label="Conversion" value={step.rateDefined ? formatPercent(step.rate) : "–"} />
          <Row
            label="Target"
            value={step.target === null ? "Not set" : formatPercent(step.target)}
            yours
          />
          <Row label="Users lost" value={formatNumber(step.usersLost, 2)} />
          {step.target !== null ? (
            <Row label="Lost to the gap" value={formatNumber(step.usersLostToGap, 2)} />
          ) : null}
        </dl>

        {step.rateDefined ? (
          <TargetControl
            id={`target-step-${step.index}`}
            title="What would good look like?"
            current={step.rate}
            target={step.target}
            onSet={(rate) => onSetTarget(step.index, rate)}
          />
        ) : null}
        {step.target === null ? (
          <p className="border-l-4 border-brass pl-3 text-sm">
            Add a target for this step and we'll show what it's worth. We never guess one.
          </p>
        ) : step.isLeak && step.opportunity ? (
          <section className="space-y-2">
            <h3 className="font-display text-base font-semibold">Money at stake</h3>
            <LeakBadge>Leak: {money(step.opportunity.monthlyUplift)} a month</LeakBadge>
            <dl>
              <Row
                label="Extra customers a month"
                value={formatNumber(step.opportunity.extraCustomers, 2)}
              />
              <Row label="Monthly uplift" value={money(step.opportunity.monthlyUplift)} />
              <Row label="12-month value" value={money(step.opportunity.twelveMonthUplift)} />
            </dl>
            {traffic ? <p className="text-sm">{traffic}</p> : null}
            <PatchNumber
              id={`patch-step-${step.index}`}
              label="Patched conversion %"
              from={step.rate}
              to={step.target}
              value={patched ?? step.rate}
              onChange={(rate) => onPatchStep(step.index, rate)}
              onClear={() => onPatchStep(step.index, null)}
            />
            {alone ? (
              <p className="text-sm">
                On its own, this patch is worth {money(alone.monthlyUplift)} a month
                <Tag kind="estimate" />
              </p>
            ) : null}
          </section>
        ) : (
          <p className="border-l-4 border-mint pl-3 text-sm">
            This step meets its target. No leak here.
          </p>
        )}

        {step.target !== null && step.isLeak ? <Advice type={step.stepType} /> : null}
      </>
    );
  } else if (target?.kind === "retention") {
    const value = base.retentionOpportunity;
    title = recurring ? "Retention tank" : "After the sale";
    subtitle = recurring
      ? "Customers collect here and drain away as they cancel. It works on a longer timescale than the pipes."
      : "One-off purchases have no monthly retention, so nothing drains from this tank.";
    body = recurring ? (
      <>
        <dl>
          <Row label="New customers a month" value={formatNumber(base.customers, 2)} />
          <Row
            label="Monthly retention"
            value={input.retention === null ? "Not set" : formatPercent(input.retention)}
            yours
          />
          <Row
            label="Target retention"
            value={
              input.retentionTarget === null ? "Not set" : formatPercent(input.retentionTarget)
            }
            yours
          />
        </dl>
        {input.retention !== null ? (
          <TargetControl
            id="target-retention"
            title="What would good retention look like?"
            current={input.retention}
            target={input.retentionTarget}
            onSet={onSetRetentionTarget}
          />
        ) : null}
        {value === null ? (
          <p className="border-l-4 border-brass pl-3 text-sm">
            {input.retention === null
              ? "Add your monthly retention in Your numbers to see what this is worth."
              : "Set a retention target above to see what this is worth."}
          </p>
        ) : value > 0 && input.retention !== null && input.retentionTarget !== null ? (
          <section className="space-y-2">
            <h3 className="font-display text-base font-semibold">Money at stake</h3>
            <LeakBadge>Retention leak: {money(value)} over 12 months</LeakBadge>
            <p className="text-xs text-muted-foreground">
              Retention has no monthly uplift, so the tank's spray is sized on a twelfth of this
              figure.
            </p>
            <PatchNumber
              id="patch-retention"
              label="Patched retention %"
              from={input.retention}
              to={input.retentionTarget}
              value={patches.retention ?? input.retention}
              onChange={(rate) => onPatchRetention(rate)}
              onClear={() => onPatchRetention(null)}
            />
          </section>
        ) : (
          <p className="border-l-4 border-mint pl-3 text-sm">
            Retention meets its target. No leak here.
          </p>
        )}
        {value !== null && value > 0 ? <Advice type="retention" /> : null}
      </>
    ) : (
      <dl>
        <Row label="New customers a month" value={formatNumber(base.customers, 2)} />
        <Row
          label="Repeat orders in 12 months"
          value={
            input.repeatOrders === null
              ? "Blank, treated as 0"
              : formatNumber(input.repeatOrders, 2)
          }
          yours
        />
      </dl>
    );
  }

  return (
    <Sheet open={target !== null} onOpenChange={(open) => (open ? undefined : onClose())}>
      <SheetContent
        side={bottom ? "bottom" : "right"}
        className={
          bottom
            ? "max-h-[85dvh] overflow-y-auto rounded-t-xl border-brass/50 bg-surface"
            : "w-full overflow-y-auto border-brass/50 bg-surface sm:max-w-md"
        }
      >
        <SheetHeader className="text-left">
          <SheetTitle className="font-display text-2xl">{title}</SheetTitle>
          <SheetDescription>{subtitle}</SheetDescription>
        </SheetHeader>
        <div className="mt-4 space-y-5">{body}</div>
      </SheetContent>
    </Sheet>
  );
}
