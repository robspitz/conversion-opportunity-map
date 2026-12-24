// Editable content: what might be behind a leak, and what to look at first.
// Causes are possibilities, never diagnoses.
import type { StepType } from "@/engine";

export type LeakType = StepType | "retention";

export const LEAK_TYPE_LABELS: Record<LeakType, string> = {
  interest: "Interest",
  activation: "Activation",
  purchase: "Purchase",
  retention: "Retention",
};

export const CAUSES: Record<LeakType, { possibleCauses: string[]; checkFirst: string }> = {
  interest: {
    possibleCauses: ["Wrong audience", "Unclear offer", "Too much friction"],
    checkFirst: "Conversion by traffic source and by device",
  },
  activation: {
    possibleCauses: ["Slow first win", "Confusing setup", "Wrong expectations"],
    checkFirst: "Where new users stop in their first session",
  },
  purchase: {
    possibleCauses: ["Unclear value", "Price concerns", "Checkout friction"],
    checkFirst: "Behaviour of buyers compared with non-buyers",
  },
  retention: {
    possibleCauses: ["Weak habit", "Poor fit", "Failed payments"],
    checkFirst: "Cancellations by reason and by customer age",
  },
};
