// The "Sample company". These figures are also the automated test case from the brief.
import type { FormState, FunnelInput } from "@/engine";

export const SAMPLE_INPUT: FunnelInput = {
  revenueModel: "recurring",
  stages: [
    { name: "Visitors", count: 40000, target: null, stepType: "interest" },
    { name: "Signups", count: 2000, target: 0.06, stepType: "interest" },
    { name: "Activated", count: 600, target: 0.4, stepType: "activation" },
    { name: "Paying", count: 120, target: 0.22, stepType: "purchase" },
  ],
  revenuePerCustomer: 50,
  spend: 80000,
  retention: 0.9,
  retentionTarget: 0.92,
  repeatOrders: null,
};

export const SAMPLE_FORM: FormState = {
  currency: "$",
  revenueModel: "recurring",
  stages: [
    { id: "visitors", name: "Visitors", count: "40000", target: "", stepType: "interest" },
    { id: "signups", name: "Signups", count: "2000", target: "6", stepType: "interest" },
    { id: "activated", name: "Activated", count: "600", target: "40", stepType: "activation" },
    { id: "paying", name: "Paying", count: "120", target: "22", stepType: "purchase" },
  ],
  revenuePerCustomer: "50",
  spend: "80000",
  retention: "90",
  retentionTarget: "92",
  repeatOrders: "",
};
