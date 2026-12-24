import type { FunnelInput, ValidationIssue } from "./types";

export const MIN_STAGES = 3;
export const MAX_STAGES = 8;

const isNumber = (value: number | null): value is number =>
  typeof value === "number" && Number.isFinite(value);

const lowerFirst = (text: string): string => text.charAt(0).toLowerCase() + text.slice(1);

/** Returns every problem with the input. An empty list means it is safe to analyse. */
export function validateInput(input: FunnelInput): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const add = (field: string, message: string) => issues.push({ field, message });

  if (input.stages.length < MIN_STAGES || input.stages.length > MAX_STAGES) {
    add("stages", `A funnel needs between ${MIN_STAGES} and ${MAX_STAGES} stages.`);
  }

  input.stages.forEach((stage, index) => {
    const label = stage.name.trim() || `Stage ${index + 1}`;
    if (stage.name.trim() === "") add(`stages.${index}.name`, "Give this stage a name.");

    if (!isNumber(stage.count)) {
      add(`stages.${index}.count`, `Enter a number for ${lowerFirst(label)}.`);
    } else if (stage.count < 0) {
      add(`stages.${index}.count`, `${label} can't be negative.`);
    } else if (index === 0 && stage.count <= 0) {
      add(`stages.${index}.count`, `${label} must be above zero.`);
    } else if (index > 0) {
      const previous = input.stages[index - 1];
      if (previous && isNumber(previous.count) && stage.count > previous.count) {
        const previousLabel = previous.name.trim() || `stage ${index}`;
        add(
          `stages.${index}.count`,
          `${label} can't exceed ${lowerFirst(previousLabel)}. Are both figures for the same month?`,
        );
      }
    }

    if (index > 0 && stage.target !== null) {
      if (!isNumber(stage.target) || stage.target < 0 || stage.target > 1) {
        add(`stages.${index}.target`, `The target for ${lowerFirst(label)} must be between 0% and 100%.`);
      }
    }
  });

  if (!isNumber(input.revenuePerCustomer) || input.revenuePerCustomer <= 0) {
    add("revenuePerCustomer", "Enter what a customer pays. It must be above zero.");
  }
  if (input.spend !== null && (!isNumber(input.spend) || input.spend < 0)) {
    add("spend", "Acquisition spend can't be negative.");
  }
  if (input.retention !== null && (!isNumber(input.retention) || input.retention < 0 || input.retention > 1)) {
    add("retention", "Retention must be between 0% and 100%.");
  }
  if (
    input.retentionTarget !== null &&
    (!isNumber(input.retentionTarget) || input.retentionTarget < 0 || input.retentionTarget > 1)
  ) {
    add("retentionTarget", "Target retention must be between 0% and 100%.");
  }
  if (input.repeatOrders !== null && (!isNumber(input.repeatOrders) || input.repeatOrders < 0)) {
    add("repeatOrders", "Repeat orders can't be negative.");
  }

  return issues;
}
