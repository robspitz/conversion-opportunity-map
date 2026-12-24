// Editable content: diagnosis titles and their one dry line.
// Humour belongs here and nowhere else. Numbers and advice stay straight.
import type { DiagnosisId } from "@/engine/diagnosis";

export interface DiagnosisCopy {
  title: string;
  /** `price` is what a customer pays, for example "$50". Null when it must not be shown. */
  line: (price: string | null) => string;
}

export const DIAGNOSIS_COPY: Record<DiagnosisId, DiagnosisCopy> = {
  unsolved: {
    title: "The Unsolved Case",
    line: () => "We can see the drops. Add targets and we'll name the culprit.",
  },
  watertight: {
    title: "The Watertight",
    line: () => "Everything meets your targets. Suspicious, but congratulations.",
  },
  "almost-there": {
    title: "The Almost There",
    line: () => "No drama. Just a few drips worth fixing.",
  },
  "leaky-bucket": {
    title: "The Leaky Bucket",
    line: () => "It's not one hole. It's more of a colander.",
  },
  "traffic-collector": {
    title: "The Traffic Collector",
    line: () => "Lots of visitors. Not many introductions.",
  },
  "activation-problem": {
    title: "The Activation Problem",
    line: () => "They came in, looked around and quietly left.",
  },
  "conversion-killer": {
    title: "The Conversion Killer",
    line: (price) =>
      price
        ? `They like it. They just don't like it ${price} much.`
        : "They like it. They just don't like it that much.",
  },
  "retention-disaster": {
    title: "The Retention Disaster",
    line: () => "You're filling the bath with the plug out.",
  },
};

export const ASSUMPTIONS: string[] = [
  "Based on your own numbers and targets, not industry averages.",
  "Each estimate assumes the step reaches the target you set while every other step keeps converting as it does today.",
  "The traffic equivalent assumes extra traffic converts like your current traffic.",
  "The 12-month value is the value of customers won over the next year. It is not a revenue forecast, and it excludes your existing customers.",
  "Fixes multiply each other, so the combined total isn't a simple sum.",
  "Possible causes are possibilities to check, not findings. Test lengths are a rough planning guide.",
  "Customer numbers can be fractions, because they are monthly averages.",
];
