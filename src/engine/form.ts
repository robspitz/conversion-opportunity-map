// Turns what someone typed (text) into engine input (numbers), with validation.
import type { FunnelInput, RevenueModel, StepType, ValidationIssue } from "./types";
import { validateInput } from "./validate";

export type CurrencySymbol = "£" | "$" | "€";

export interface StageForm {
  id: string;
  name: string;
  count: string;
  /** Target conversion into this stage, as a percentage. Blank means no target. */
  target: string;
  stepType: StepType;
}

export interface FormState {
  currency: CurrencySymbol;
  revenueModel: RevenueModel;
  stages: StageForm[];
  revenuePerCustomer: string;
  spend: string;
  /** Percentage. */
  retention: string;
  /** Percentage. */
  retentionTarget: string;
  repeatOrders: string;
}

type Parsed = { kind: "blank" } | { kind: "invalid" } | { kind: "number"; value: number };

export function parseNumber(text: string): Parsed {
  const cleaned = text.replace(/[,\s£$€%]/g, "");
  if (cleaned === "") return { kind: "blank" };
  if (!/^-?(\d+\.?\d*|\.\d+)$/.test(cleaned)) return { kind: "invalid" };
  const value = Number(cleaned);
  return Number.isFinite(value) ? { kind: "number", value } : { kind: "invalid" };
}

export interface ParsedForm {
  /** Null while anything is invalid. */
  input: FunnelInput | null;
  issues: ValidationIssue[];
}

export function parseForm(form: FormState): ParsedForm {
  const issues: ValidationIssue[] = [];
  const add = (field: string, message: string) => issues.push({ field, message });

  const optional = (text: string, field: string, label: string, scale = 1): number | null => {
    const parsed = parseNumber(text);
    if (parsed.kind === "number") return parsed.value / scale;
    if (parsed.kind === "invalid") add(field, `${label} must be a number.`);
    return null;
  };

  const stages = form.stages.map((stage, index) => {
    const label = stage.name.trim() || `Stage ${index + 1}`;
    const count = parseNumber(stage.count);
    if (count.kind === "blank") add(`stages.${index}.count`, `Enter a number for ${label}.`);
    if (count.kind === "invalid") add(`stages.${index}.count`, `${label} must be a number.`);
    return {
      name: stage.name,
      count: count.kind === "number" ? count.value : Number.NaN,
      target:
        index === 0
          ? null
          : optional(stage.target, `stages.${index}.target`, `The target for ${label}`, 100),
      stepType: stage.stepType,
    };
  });

  const price = parseNumber(form.revenuePerCustomer);
  if (price.kind === "blank") add("revenuePerCustomer", "Enter what a customer pays.");
  if (price.kind === "invalid") add("revenuePerCustomer", "What a customer pays must be a number.");

  const recurring = form.revenueModel === "recurring";
  const candidate: FunnelInput = {
    revenueModel: form.revenueModel,
    stages,
    revenuePerCustomer: price.kind === "number" ? price.value : Number.NaN,
    spend: optional(form.spend, "spend", "Acquisition spend"),
    retention: recurring ? optional(form.retention, "retention", "Retention", 100) : null,
    retentionTarget: recurring
      ? optional(form.retentionTarget, "retentionTarget", "Target retention", 100)
      : null,
    repeatOrders: recurring ? null : optional(form.repeatOrders, "repeatOrders", "Repeat orders"),
  };

  // Only run the range checks on fields that parsed, so each field reports once.
  const seen = new Set(issues.map((issue) => issue.field));
  for (const issue of validateInput(candidate)) {
    if (!seen.has(issue.field)) issues.push(issue);
  }

  return { input: issues.length === 0 ? candidate : null, issues };
}
