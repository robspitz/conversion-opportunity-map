import { useState, type FormEvent, type ReactNode } from "react";

import { JourneyHeader } from "@/components/journey-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getTemplate, TEMPLATES } from "@/data/templates";
import { formatPercent, parseNumber, type CurrencySymbol, type RevenueModel } from "@/engine";
import type { Workspace } from "@/hooks/use-workspace";
import {
  EMPTY_ANSWERS,
  buildQuickForm,
  checkCount,
  checkPrice,
  checkTarget,
  quickStages,
  type QuickAnswers,
} from "@/journey/quick";
import { cn } from "@/lib/utils";

const TOTAL = 6;
const CURRENCIES: CurrencySymbol[] = ["$", "£", "€"];

const numberOf = (text: string) => {
  const parsed = parseNumber(text);
  return parsed.kind === "number" ? parsed.value : null;
};

function Choice({
  pressed,
  onClick,
  children,
}: {
  pressed: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        "min-h-12 cursor-pointer rounded-md border px-4 py-2 text-left text-base outline-offset-2 focus-visible:outline-2 focus-visible:outline-mint",
        pressed
          ? "border-brass bg-brass font-semibold text-background"
          : "border-brass/60 hover:bg-surface",
      )}
    >
      {children}
    </button>
  );
}

/** Screen 2: one question at a time. */
export function QuickDiagnosis({ workspace }: { workspace: Workspace }) {
  const [step, setStep] = useState(1);
  const [answers, setAnswers] = useState<QuickAnswers>(EMPTY_ANSWERS);
  const [error, setError] = useState<string | null>(null);

  const template = getTemplate(answers.template);
  const [first, second, last] = quickStages(template);
  const set = (patch: Partial<QuickAnswers>) => {
    setAnswers((current) => ({ ...current, ...patch }));
    setError(null);
  };
  const go = (next: number) => {
    setError(null);
    setStep(next);
  };
  const finish = (targets: [string, string]) =>
    workspace.startOwn(buildQuickForm({ ...answers, targets }), answers.template);

  const visitors = numberOf(answers.visitors);
  const firstStep = numberOf(answers.firstStep);
  const customers = numberOf(answers.customers);
  const rates = [
    visitors && firstStep !== null ? firstStep / visitors : null,
    firstStep && customers !== null ? customers / firstStep : null,
  ];

  const next = (event: FormEvent) => {
    event.preventDefault();
    let problem: string | null = null;
    if (step === 2) problem = checkCount(answers.visitors, first.name, { aboveZero: true });
    if (step === 3) {
      problem = checkCount(answers.firstStep, second.name, {
        max: { value: answers.visitors, label: first.name },
      });
    }
    if (step === 4) {
      problem = checkCount(answers.customers, last.name, {
        max: { value: answers.firstStep, label: second.name },
      });
    }
    if (step === 5) problem = checkPrice(answers.price);
    if (step === 6) problem = checkTarget(answers.targets[0]) ?? checkTarget(answers.targets[1]);
    if (problem) {
      setError(problem);
      return;
    }
    if (step === 6) finish(answers.targets);
    else go(step + 1);
  };

  const bigInput = "h-14 text-2xl md:text-2xl";

  return (
    <div className="mx-auto max-w-[1280px] px-4 pb-10 pt-5 sm:px-6">
      <JourneyHeader>
        <Button
          type="button"
          variant="outline"
          className="h-11 border-brass/70"
          onClick={() => workspace.setScreen("opening")}
        >
          Back to the sample
        </Button>
      </JourneyHeader>

      <form onSubmit={next} noValidate className="mx-auto mt-10 max-w-xl">
        <p className="text-sm text-muted-foreground" aria-live="polite">
          Question {step} of {TOTAL}
        </p>
        <div className="mt-2 h-1.5 rounded-full bg-surface" aria-hidden>
          <div
            className="h-full rounded-full bg-brass"
            style={{ width: `${(step / TOTAL) * 100}%` }}
          />
        </div>

        <div key={step} className="mt-8">
          {step === 1 ? (
            <fieldset>
              <legend className="font-display text-3xl font-bold leading-tight">
                What kind of business is it?
              </legend>
              <div className="mt-5 grid gap-2 sm:grid-cols-2">
                {TEMPLATES.map((item) => (
                  <Choice
                    key={item.id}
                    pressed={answers.template === item.id}
                    onClick={() => {
                      set({ template: item.id, revenueModel: item.revenueModel });
                      go(2);
                    }}
                  >
                    {item.label}
                    <span
                      className={cn(
                        "block text-xs font-normal",
                        answers.template === item.id ? "" : "text-muted-foreground",
                      )}
                    >
                      {item.stages.map((stage) => stage.name).join(", ")}
                    </span>
                  </Choice>
                ))}
              </div>
            </fieldset>
          ) : null}

          {step === 2 ? (
            <>
              <h1 className="font-display text-3xl font-bold leading-tight">
                How many visitors do you get a month?
              </h1>
              <Label htmlFor="quick-visitors" className="mt-5 block">
                {first.name} a month
              </Label>
              <Input
                id="quick-visitors"
                autoFocus
                inputMode="decimal"
                className={cn("mt-1", bigInput)}
                value={answers.visitors}
                onChange={(event) => set({ visitors: event.target.value })}
              />
            </>
          ) : null}

          {step === 3 ? (
            <>
              <h1 className="font-display text-3xl font-bold leading-tight">
                How many sign up, or take your first key step?
              </h1>
              <Label htmlFor="quick-first" className="mt-5 block">
                {second.name} a month
              </Label>
              <Input
                id="quick-first"
                autoFocus
                inputMode="decimal"
                className={cn("mt-1", bigInput)}
                value={answers.firstStep}
                onChange={(event) => set({ firstStep: event.target.value })}
              />
            </>
          ) : null}

          {step === 4 ? (
            <>
              <h1 className="font-display text-3xl font-bold leading-tight">
                How many become paying customers?
              </h1>
              <Label htmlFor="quick-customers" className="mt-5 block">
                {last.name} a month
              </Label>
              <Input
                id="quick-customers"
                autoFocus
                inputMode="decimal"
                className={cn("mt-1", bigInput)}
                value={answers.customers}
                onChange={(event) => set({ customers: event.target.value })}
              />
            </>
          ) : null}

          {step === 5 ? (
            <>
              <h1 className="font-display text-3xl font-bold leading-tight">
                {template.priceQuestion}
              </h1>
              {template.priceNote ? <p className="mt-2 text-sm">{template.priceNote}</p> : null}
              <div
                className="mt-5 flex flex-wrap gap-2"
                role="group"
                aria-label="How customers pay"
              >
                {(["recurring", "one-off"] as RevenueModel[]).map((model) => (
                  <Choice
                    key={model}
                    pressed={answers.revenueModel === model}
                    onClick={() => set({ revenueModel: model })}
                  >
                    {model === "recurring" ? "Per month" : "Per order"}
                  </Choice>
                ))}
              </div>
              <div className="mt-4 flex items-end gap-2">
                <div role="group" aria-label="Currency symbol" className="flex gap-1">
                  {CURRENCIES.map((symbol) => (
                    <Choice
                      key={symbol}
                      pressed={answers.currency === symbol}
                      onClick={() => set({ currency: symbol })}
                    >
                      {symbol}
                    </Choice>
                  ))}
                </div>
                <div className="min-w-0 flex-1">
                  <Label htmlFor="quick-price">
                    {answers.revenueModel === "recurring" ? "Per customer, per month" : "Per order"}
                  </Label>
                  <Input
                    id="quick-price"
                    autoFocus
                    inputMode="decimal"
                    className={cn("mt-1", bigInput)}
                    value={answers.price}
                    onChange={(event) => set({ price: event.target.value })}
                  />
                </div>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                The symbol is for display only. Nothing is converted.
              </p>
            </>
          ) : null}

          {step === 6 ? (
            <>
              <h1 className="font-display text-3xl font-bold leading-tight">
                Think of the best month you've had. What did each step convert at?
              </h1>
              <p className="mt-2 text-sm text-muted-foreground">
                A memory, not a guess: the best rate you've actually achieved at each step. We use
                it as your target, so your biggest leak is the step furthest from what you've already
                proved possible. Not sure? Skip it and add it later in Your numbers.
              </p>
              {[
                { label: `${first.name} to ${second.name}`, id: "quick-target-1" },
                { label: `${second.name} to ${last.name}`, id: "quick-target-2" },
              ].map((row, index) => (
                <div key={row.id} className="mt-5">
                  <Label htmlFor={row.id}>
                    {row.label} - best month %{" "}
                    <span className="font-normal text-muted-foreground">
                      (today: {formatPercent(rates[index])})
                    </span>
                  </Label>
                  <Input
                    id={row.id}
                    autoFocus={index === 0}
                    inputMode="decimal"
                    className={cn("mt-1", bigInput)}
                    value={answers.targets[index] ?? ""}
                    onChange={(event) => {
                      const targets: [string, string] = [...answers.targets];
                      targets[index] = event.target.value;
                      set({ targets });
                    }}
                  />
                </div>
              ))}
            </>
          ) : null}
        </div>

        {error ? (
          <p role="alert" className="mt-3 text-base font-medium text-destructive">
            {error}
          </p>
        ) : null}

        <div className="mt-8 flex flex-wrap items-center gap-3">
          {step > 1 ? (
            <Button
              type="button"
              variant="outline"
              className="h-12 border-brass/70 px-5"
              onClick={() => go(step - 1)}
            >
              Back
            </Button>
          ) : null}
          {step > 1 && step < 6 ? (
            <Button type="submit" className="h-12 px-7 text-base font-semibold">
              Next
            </Button>
          ) : null}
          {step === 6 ? (
            <>
              <Button type="submit" className="h-12 px-7 text-base font-semibold">
                Show my leaks
              </Button>
              <Button
                type="button"
                variant="outline"
                className="h-12 border-brass/70 px-5"
                onClick={() => finish(["", ""])}
              >
                Skip for now
              </Button>
            </>
          ) : null}
        </div>

        <p className="mt-8 text-sm text-muted-foreground">Your numbers stay in this browser.</p>
      </form>
    </div>
  );
}
