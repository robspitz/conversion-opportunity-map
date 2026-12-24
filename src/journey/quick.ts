// Quick diagnosis: six short answers become a funnel. Pure helpers, no React.
import { getTemplate, type Template, type TemplateId } from "@/data/templates";
import {
  parseNumber,
  type CurrencySymbol,
  type FormState,
  type RevenueModel,
  type StageForm,
} from "@/engine";

export interface QuickAnswers {
  template: TemplateId;
  currency: CurrencySymbol;
  visitors: string;
  firstStep: string;
  customers: string;
  price: string;
  revenueModel: RevenueModel;
  /** Optional targets, as percentages: into the first key step, then into customers. */
  targets: [string, string];
}

export const EMPTY_ANSWERS: QuickAnswers = {
  template: "saas",
  currency: "£",
  visitors: "",
  firstStep: "",
  customers: "",
  price: "",
  revenueModel: "recurring",
  targets: ["", ""],
};

/** The quick diagnosis asks about three stages: the first, the first key step and the customer. */
export function quickStages(template: Template) {
  const first = template.stages[0];
  const second = template.stages[1];
  const last = template.stages[template.stages.length - 1];
  if (!first || !second || !last)
    throw new Error(`Template ${template.id} needs at least three stages`);
  return [first, second, { name: last.name, stepType: "purchase" as const }] as const;
}

const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

/** Checks one count. Returns a message to show, or null when it is fine. */
export function checkCount(
  text: string,
  label: string,
  options: { aboveZero?: boolean; max?: { value: string; label: string } } = {},
): string | null {
  const parsed = parseNumber(text);
  if (parsed.kind === "blank") return `Enter a number for ${lowerFirst(label)}.`;
  if (parsed.kind === "invalid") return `${label} must be a number.`;
  if (parsed.value < 0) return `${label} can't be negative.`;
  if (options.aboveZero && parsed.value <= 0) return `${label} must be above zero.`;
  if (options.max) {
    const max = parseNumber(options.max.value);
    if (max.kind === "number" && parsed.value > max.value) {
      return `${label} can't exceed ${lowerFirst(options.max.label)}. Are both figures for the same month?`;
    }
  }
  return null;
}

export function checkPrice(text: string): string | null {
  const parsed = parseNumber(text);
  if (parsed.kind === "blank") return "Enter what a customer pays.";
  if (parsed.kind === "invalid") return "What a customer pays must be a number.";
  if (parsed.value <= 0) return "It must be above zero.";
  return null;
}

/** Targets are optional. Blank is fine: we never fill one in. */
export function checkTarget(text: string): string | null {
  const parsed = parseNumber(text);
  if (parsed.kind === "blank") return null;
  if (parsed.kind === "invalid") return "A target must be a number.";
  if (parsed.value < 0 || parsed.value > 100) return "A target must be between 0% and 100%.";
  return null;
}

export function buildQuickForm(answers: QuickAnswers): FormState {
  const [first, second, last] = quickStages(getTemplate(answers.template));
  return {
    currency: answers.currency,
    revenueModel: answers.revenueModel,
    stages: [
      {
        id: "stage-1",
        name: first.name,
        count: answers.visitors.trim(),
        target: "",
        stepType: first.stepType,
      },
      {
        id: "stage-2",
        name: second.name,
        count: answers.firstStep.trim(),
        target: answers.targets[0].trim(),
        stepType: second.stepType,
      },
      {
        id: "stage-3",
        name: last.name,
        count: answers.customers.trim(),
        target: answers.targets[1].trim(),
        stepType: last.stepType,
      },
    ],
    revenuePerCustomer: answers.price.trim(),
    spend: "",
    retention: "",
    retentionTarget: "",
    repeatOrders: "",
  };
}

/**
 * Switch an existing form to a template's full set of stages.
 * The first and last counts carry over. Everything in between starts blank, with no targets.
 */
export function applyTemplate(form: FormState, id: TemplateId): FormState {
  const template = getTemplate(id);
  const firstCount = form.stages[0]?.count ?? "";
  const lastCount = form.stages[form.stages.length - 1]?.count ?? "";
  const stages: StageForm[] = template.stages.map((stage, index) => ({
    id: `${id}-${index}`,
    name: stage.name,
    count: index === 0 ? firstCount : index === template.stages.length - 1 ? lastCount : "",
    target: "",
    stepType: stage.stepType,
  }));
  return { ...form, revenueModel: template.revenueModel, stages };
}
