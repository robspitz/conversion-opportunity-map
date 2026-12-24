import { useState, type ReactNode } from "react";

import { SAMPLE_FORM } from "@/data/sample";
import { getTemplate, TEMPLATES, type TemplateId } from "@/data/templates";
import {
  MAX_STAGES,
  MIN_STAGES,
  formatNumber,
  parseNumber,
  type CurrencySymbol,
  type FormState,
  type ValidationIssue,
  type RevenueModel,
  type StageForm,
  type StepType,
} from "@/engine";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { Tag } from "./Tag";

const STEP_TYPES: { value: StepType; label: string }[] = [
  { value: "interest", label: "Interest" },
  { value: "activation", label: "Activation" },
  { value: "purchase", label: "Purchase" },
];

const numberOf = (text: string): number | null => {
  const parsed = parseNumber(text);
  return parsed.kind === "number" ? parsed.value : null;
};

/** A conversion-rate box. Shows the calculated rate until someone types their own. */
function RateInput({
  id,
  rate,
  onCommit,
}: {
  id: string;
  rate: number | null;
  onCommit: (percent: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <Input
      id={id}
      inputMode="decimal"
      value={draft ?? (rate === null ? "" : formatNumber(rate * 100, 4).replace(/,/g, ""))}
      onFocus={(event) => setDraft(event.target.value)}
      onChange={(event) => {
        setDraft(event.target.value);
        const parsed = parseNumber(event.target.value);
        if (parsed.kind === "number" && parsed.value >= 0 && parsed.value <= 100)
          onCommit(parsed.value);
      }}
      onBlur={() => setDraft(null)}
    />
  );
}

function Field({
  id,
  label,
  error,
  hint,
  children,
}: {
  id: string;
  label: string;
  error: string | undefined;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <Label htmlFor={id}>
        {label}
        <Tag kind="yours" />
      </Label>
      <div className="mt-1">{children}</div>
      {hint ? <p className="mt-1 text-xs text-muted-foreground">{hint}</p> : null}
      {error ? (
        <p role="alert" className="mt-1 text-sm font-medium text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** The plain inputs. Holds no state of its own: the workbench owns the numbers. */
export function FunnelInputs({
  form,
  issues,
  isSample,
  businessType,
  onBusinessType,
  onUpdate,
}: {
  form: FormState;
  issues: ValidationIssue[];
  isSample: boolean;
  businessType: TemplateId;
  /** Switches to that business type's default stages. */
  onBusinessType: (type: TemplateId) => void;
  onUpdate: (next: FormState, sample?: boolean) => void;
}) {
  const update = onUpdate;
  const errorFor = (field: string) => issues.find((issue) => issue.field === field)?.message;

  const setStage = (index: number, patch: Partial<StageForm>) =>
    update({
      ...form,
      stages: form.stages.map((stage, i) => (i === index ? { ...stage, ...patch } : stage)),
    });

  // Entering a rate sets this stage's count, and keeps later stages' rates as they were.
  const setRate = (index: number, percent: number) => {
    const previous = numberOf(form.stages[index - 1]?.count ?? "");
    const current = numberOf(form.stages[index]?.count ?? "");
    if (previous === null) return;
    const nextCount = (previous * percent) / 100;
    const scale = current !== null && current > 0 ? nextCount / current : null;
    update({
      ...form,
      stages: form.stages.map((stage, i) => {
        if (i === index) return { ...stage, count: String(nextCount) };
        const count = numberOf(stage.count);
        if (i > index && scale !== null && count !== null)
          return { ...stage, count: String(count * scale) };
        return stage;
      }),
    });
  };

  const addStage = () => {
    const last = form.stages.length - 1;
    const stages = [...form.stages];
    stages.splice(last, 0, {
      id: crypto.randomUUID(),
      name: "New stage",
      count: stages[last]?.count ?? "",
      target: "",
      stepType: "activation",
    });
    update({ ...form, stages });
  };

  const moveStage = (index: number, by: 1 | -1) => {
    const stages = [...form.stages];
    const a = stages[index];
    const b = stages[index + by];
    if (!a || !b) return;
    stages[index] = b;
    stages[index + by] = a;
    update({ ...form, stages });
  };

  const removeStage = (index: number) =>
    update({ ...form, stages: form.stages.filter((_, i) => i !== index) });

  const clear = () =>
    update({
      ...form,
      stages: form.stages.map((stage) => ({ ...stage, count: "", target: "" })),
      revenuePerCustomer: "",
      spend: "",
      retention: "",
      retentionTarget: "",
      repeatOrders: "",
    });

  const recurring = form.revenueModel === "recurring";
  const priceNote = getTemplate(businessType).priceNote;

  return (
    <form className="space-y-6" onSubmit={(event) => event.preventDefault()} noValidate>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="mr-auto font-display text-lg font-semibold">
          {isSample ? "Sample company" : "Your company"}
        </h2>
        <Button type="button" variant="outline" size="sm" onClick={() => update(SAMPLE_FORM, true)}>
          Load sample
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={clear}>
          Clear figures
        </Button>
      </div>

      {issues.length > 0 ? (
        <div role="status" className="rounded-md border border-destructive p-3 text-sm">
          <p className="font-medium">
            The pipes are showing your last valid numbers. Fix these to update them:
          </p>
          <ul className="mt-1 list-disc pl-5">
            {issues.map((issue) => (
              <li key={`${issue.field}-${issue.message}`}>{issue.message}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <div>
        <Label htmlFor="business-type">Kind of business</Label>
        <Select value={businessType} onValueChange={(value) => onBusinessType(value as TemplateId)}>
          <SelectTrigger id="business-type" className="mt-1">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {TEMPLATES.map((template) => (
              <SelectItem key={template.id} value={template.id}>
                {template.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="mt-1 text-xs text-muted-foreground">
          Choosing one swaps in its usual stages. Your first and last figures carry over, the ones
          in between start blank, and targets are cleared.
        </p>
        {priceNote ? <p className="mt-1 text-xs">{priceNote}</p> : null}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="revenue-model">How customers pay</Label>
          <Select
            value={form.revenueModel}
            onValueChange={(value) => update({ ...form, revenueModel: value as RevenueModel })}
          >
            <SelectTrigger id="revenue-model" className="mt-1">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="recurring">Recurring, per month</SelectItem>
              <SelectItem value="one-off">One-off, per order</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label htmlFor="currency">Currency symbol</Label>
          <Select
            value={form.currency}
            onValueChange={(value) => update({ ...form, currency: value as CurrencySymbol })}
          >
            <SelectTrigger id="currency" className="mt-1">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="$">$</SelectItem>
              <SelectItem value="£">£</SelectItem>
              <SelectItem value="€">€</SelectItem>
            </SelectContent>
          </Select>
          <p className="mt-1 text-xs text-muted-foreground">Display only. Nothing is converted.</p>
        </div>
      </div>

      <fieldset className="space-y-4">
        <legend className="font-medium">Funnel stages, as monthly figures</legend>
        {form.stages.map((stage, index) => {
          const previous = numberOf(form.stages[index - 1]?.count ?? "");
          const count = numberOf(stage.count);
          const rate =
            index > 0 && previous !== null && previous > 0 && count !== null
              ? count / previous
              : null;
          return (
            <div key={stage.id} className="rounded-md border p-3">
              <div className="mb-2 flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={index === 0}
                  onClick={() => moveStage(index, -1)}
                  aria-label={`Move ${stage.name || "stage"} earlier`}
                >
                  Move up
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={index === form.stages.length - 1}
                  onClick={() => moveStage(index, 1)}
                  aria-label={`Move ${stage.name || "stage"} later`}
                >
                  Move down
                </Button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field
                  id={`name-${stage.id}`}
                  label="Stage name"
                  error={errorFor(`stages.${index}.name`)}
                >
                  <Input
                    id={`name-${stage.id}`}
                    value={stage.name}
                    onChange={(event) => setStage(index, { name: event.target.value })}
                  />
                </Field>
                <Field
                  id={`count-${stage.id}`}
                  label={`${stage.name || "Stage"}: users a month`}
                  error={errorFor(`stages.${index}.count`)}
                >
                  <Input
                    id={`count-${stage.id}`}
                    inputMode="decimal"
                    value={stage.count}
                    onChange={(event) => setStage(index, { count: event.target.value })}
                  />
                </Field>
                {index > 0 ? (
                  <>
                    <div>
                      <Label htmlFor={`rate-${stage.id}`}>
                        {stage.name || "Stage"}: conversion %
                        <Tag kind="estimate" />
                      </Label>
                      <div className="mt-1">
                        <RateInput
                          id={`rate-${stage.id}`}
                          rate={rate}
                          onCommit={(percent) => setRate(index, percent)}
                        />
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Calculated from the counts. Type a rate instead and the count is worked out.
                      </p>
                    </div>
                    <Field
                      id={`target-${stage.id}`}
                      label={`${stage.name || "Stage"}: best month you've had % (your target)`}
                      error={errorFor(`stages.${index}.target`)}
                      hint="Optional. The best rate you've actually hit - a memory, not a guess. Blank means no crack and no ranking."
                    >
                      <Input
                        id={`target-${stage.id}`}
                        inputMode="decimal"
                        value={stage.target}
                        onChange={(event) => setStage(index, { target: event.target.value })}
                      />
                    </Field>
                    <div>
                      <Label htmlFor={`type-${stage.id}`}>Step type</Label>
                      <Select
                        value={stage.stepType}
                        onValueChange={(value) => setStage(index, { stepType: value as StepType })}
                      >
                        <SelectTrigger id={`type-${stage.id}`} className="mt-1">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {STEP_TYPES.map((type) => (
                            <SelectItem key={type.value} value={type.value}>
                              {type.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="flex items-end">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={form.stages.length <= MIN_STAGES}
                        onClick={() => removeStage(index)}
                      >
                        Remove {stage.name || "stage"}
                      </Button>
                    </div>
                  </>
                ) : null}
              </div>
            </div>
          );
        })}
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={form.stages.length >= MAX_STAGES}
          onClick={addStage}
        >
          Add a stage
        </Button>
        <p className="text-xs text-muted-foreground">
          Between {MIN_STAGES} and {MAX_STAGES} stages. New stages go in before the last one.
        </p>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          id="price"
          label={`Revenue per customer, ${recurring ? "per month" : "per order"} (${form.currency})`}
          error={errorFor("revenuePerCustomer")}
        >
          <Input
            id="price"
            inputMode="decimal"
            value={form.revenuePerCustomer}
            onChange={(event) => update({ ...form, revenuePerCustomer: event.target.value })}
          />
        </Field>
        <Field
          id="spend"
          label={`Monthly acquisition spend (${form.currency})`}
          error={errorFor("spend")}
          hint="Optional."
        >
          <Input
            id="spend"
            inputMode="decimal"
            value={form.spend}
            onChange={(event) => update({ ...form, spend: event.target.value })}
          />
        </Field>
        {recurring ? (
          <>
            <Field
              id="retention"
              label="Monthly retention %"
              error={errorFor("retention")}
              hint="Optional."
            >
              <Input
                id="retention"
                inputMode="decimal"
                value={form.retention}
                onChange={(event) => update({ ...form, retention: event.target.value })}
              />
            </Field>
            <Field
              id="retention-target"
              label="Best monthly retention you've had % (your target)"
              error={errorFor("retentionTarget")}
              hint="Optional."
            >
              <Input
                id="retention-target"
                inputMode="decimal"
                value={form.retentionTarget}
                onChange={(event) => update({ ...form, retentionTarget: event.target.value })}
              />
            </Field>
          </>
        ) : (
          <Field
            id="repeat-orders"
            label="Repeat orders per customer in 12 months"
            error={errorFor("repeatOrders")}
            hint="Optional. Treated as 0 if blank."
          >
            <Input
              id="repeat-orders"
              inputMode="decimal"
              value={form.repeatOrders}
              onChange={(event) => update({ ...form, repeatOrders: event.target.value })}
            />
          </Field>
        )}
      </div>

      <p className="text-sm text-muted-foreground">
        Your numbers stay in this browser. Based on your own numbers and targets, not industry
        averages.
      </p>
    </form>
  );
}
