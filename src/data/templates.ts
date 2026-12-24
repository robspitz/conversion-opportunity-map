// Editable content: default funnels for each kind of business.
// These are starting stage names only. They carry no targets and no benchmarks.
import type { RevenueModel, StepType } from "@/engine";

export type TemplateId =
  "saas" | "ecommerce" | "mobile" | "web3" | "subscription" | "leadgen" | "other";

export interface Template {
  id: TemplateId;
  label: string;
  /** Stages up to the customer. The first has no step type of its own. */
  stages: { name: string; stepType: StepType }[];
  revenueModel: RevenueModel;
  /** Wording for the price question. */
  priceQuestion: string;
  priceNote?: string;
}

export const TEMPLATES: Template[] = [
  {
    id: "saas",
    label: "SaaS",
    stages: [
      { name: "Visitors", stepType: "interest" },
      { name: "Signups", stepType: "interest" },
      { name: "Activated", stepType: "activation" },
      { name: "Paying", stepType: "purchase" },
    ],
    revenueModel: "recurring",
    priceQuestion: "What does a customer pay?",
  },
  {
    id: "ecommerce",
    label: "E-commerce",
    stages: [
      { name: "Visitors", stepType: "interest" },
      { name: "Product views", stepType: "interest" },
      { name: "Add to cart", stepType: "interest" },
      { name: "Checkout", stepType: "purchase" },
      { name: "Purchase", stepType: "purchase" },
    ],
    revenueModel: "one-off",
    priceQuestion: "What does a customer pay?",
  },
  {
    id: "mobile",
    label: "Mobile app",
    stages: [
      { name: "Store visits", stepType: "interest" },
      { name: "Installs", stepType: "interest" },
      { name: "Activated", stepType: "activation" },
      { name: "Paying", stepType: "purchase" },
    ],
    revenueModel: "recurring",
    priceQuestion: "What does a customer pay?",
  },
  {
    id: "web3",
    label: "Web3",
    stages: [
      { name: "Visitors", stepType: "interest" },
      { name: "Wallet connections", stepType: "interest" },
      { name: "Registrations", stepType: "activation" },
      { name: "First transaction", stepType: "purchase" },
    ],
    revenueModel: "recurring",
    priceQuestion: "What do you earn from each transacting user?",
    priceNote:
      "Use your revenue per transacting user, such as fees. Transaction volume is not revenue.",
  },
  {
    id: "subscription",
    label: "Subscription",
    stages: [
      { name: "Visitors", stepType: "interest" },
      { name: "Plan views", stepType: "interest" },
      { name: "Checkout", stepType: "purchase" },
      { name: "Subscribed", stepType: "purchase" },
    ],
    revenueModel: "recurring",
    priceQuestion: "What does a subscriber pay?",
  },
  {
    id: "leadgen",
    label: "Lead generation",
    stages: [
      { name: "Visitors", stepType: "interest" },
      { name: "Leads", stepType: "interest" },
      { name: "Qualified leads", stepType: "activation" },
      { name: "Customers", stepType: "purchase" },
    ],
    revenueModel: "one-off",
    priceQuestion: "What is a customer worth to you?",
  },
  {
    id: "other",
    label: "Other",
    stages: [
      { name: "Visitors", stepType: "interest" },
      { name: "Interested", stepType: "interest" },
      { name: "Customers", stepType: "purchase" },
    ],
    revenueModel: "recurring",
    priceQuestion: "What does a customer pay?",
  },
];

export function getTemplate(id: TemplateId): Template {
  return TEMPLATES.find((template) => template.id === id) ?? (TEMPLATES[0] as Template);
}
