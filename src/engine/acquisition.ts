import type { FunnelInput } from "./types";

/** Lifetime revenue at constant monthly churn, not profit or the 12-month cohort value. */
export function acquisitionEconomics(input: FunnelInput, costPerCustomer: number | null) {
  if (input.revenueModel !== "recurring" || input.retention === null ||
      !Number.isFinite(input.retention) || input.retention < 0 || input.retention >= 1 ||
      !Number.isFinite(input.revenuePerCustomer) || input.revenuePerCustomer <= 0 ||
      costPerCustomer === null || !Number.isFinite(costPerCustomer) || costPerCustomer < 0) {
    return null;
  }
  const churn = 1 - input.retention;
  const lifetimeRevenue = input.revenuePerCustomer / churn;
  if (!Number.isFinite(lifetimeRevenue)) return null;
  return { churn, lifetimeRevenue, costPerCustomer, exceedsLifetimeRevenue: costPerCustomer > lifetimeRevenue };
}