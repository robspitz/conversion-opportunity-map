// Editable content: experiments to try for each kind of leak.
import type { LeakType } from "./causes";

export interface Experiment {
  type: LeakType;
  name: string;
  hypothesis: string;
  difficulty: "Easy" | "Medium" | "Hard";
}

export const EXPERIMENTS: Experiment[] = [
  {
    type: "interest",
    name: "Rewrite the headline around the outcome",
    hypothesis: "Visitors will act if they see the benefit straight away",
    difficulty: "Easy",
  },
  {
    type: "interest",
    name: "Cut the form to the essentials",
    hypothesis: "Fewer fields will mean fewer abandoned signups",
    difficulty: "Easy",
  },
  {
    type: "interest",
    name: "Put specific proof beside the main button",
    hypothesis: "Real evidence at the decision point will reduce doubt",
    difficulty: "Easy",
  },
  {
    type: "interest",
    name: "Match landing pages to the top traffic source",
    hypothesis: "A consistent message will convert more of that source",
    difficulty: "Medium",
  },
  {
    type: "activation",
    name: "Remove every step before the first win",
    hypothesis: "Users who see value sooner will be more likely to activate",
    difficulty: "Medium",
  },
  {
    type: "activation",
    name: "Start with a template or sample data",
    hypothesis: "Avoiding a blank screen will help users begin",
    difficulty: "Medium",
  },
  {
    type: "activation",
    name: "Send a nudge based on the step they missed",
    hypothesis: "A relevant reminder will bring back stalled users",
    difficulty: "Easy",
  },
  {
    type: "activation",
    name: "Tailor setup to the user's goal",
    hypothesis: "A relevant path will feel quicker and clearer",
    difficulty: "Hard",
  },
  {
    type: "purchase",
    name: "Ask for the upgrade right after a success",
    hypothesis: "Users will be readier to pay when value is fresh",
    difficulty: "Medium",
  },
  {
    type: "purchase",
    name: "Simplify the plan comparison",
    hypothesis: "An easier choice will reduce hesitation",
    difficulty: "Easy",
  },
  {
    type: "purchase",
    name: "Show total cost and terms earlier",
    hypothesis: "Fewer surprises will mean fewer abandoned checkouts",
    difficulty: "Easy",
  },
  {
    type: "purchase",
    name: "Answer the top objection beside the price",
    hypothesis: "Handling the main worry will help more people commit",
    difficulty: "Easy",
  },
  {
    type: "retention",
    name: "Recover failed payments automatically",
    hypothesis: "Fixing billing errors will save customers who meant to stay",
    difficulty: "Medium",
  },
  {
    type: "retention",
    name: "Contact customers when usage drops",
    hypothesis: "Early help will prevent some cancellations",
    difficulty: "Medium",
  },
  {
    type: "retention",
    name: "Offer pause or downgrade before cancelling",
    hypothesis: "Some customers need less, not nothing",
    difficulty: "Medium",
  },
  {
    type: "retention",
    name: "Show customers the value they've had",
    hypothesis: "A regular reminder will strengthen the reason to stay",
    difficulty: "Easy",
  },
];
