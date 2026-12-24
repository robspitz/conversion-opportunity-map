import { formatMoney, formatPercent, type FunnelInput } from "@/engine";
import { acquisitionEconomics } from "@/engine/acquisition";

export function AcquisitionWarning({ input, costPerCustomer, currency }: {
  input: FunnelInput;
  costPerCustomer: number | null;
  currency: string;
}) {
  const economics = acquisitionEconomics(input, costPerCustomer);
  if (!economics?.exceedsLifetimeRevenue) return null;
  return (
    <aside aria-label="Acquisition cost warning" className="border-l-4 border-brass bg-surface p-3 text-sm">
      <p className="font-semibold">
        You pay more to acquire a customer than they return - fix retention or acquisition cost before scaling spend.
      </p>
      <p className="mt-1">
        Acquisition cost (CAC): {formatMoney(economics.costPerCustomer, currency)} per customer.
        Estimated lifetime revenue: about {formatMoney(economics.lifetimeRevenue, currency)} per customer
        ({formatMoney(input.revenuePerCustomer, currency)} a month / {formatPercent(economics.churn)} monthly churn).
      </p>
      <p className="mt-1 text-muted-foreground">Assumes price and churn stay constant. This is revenue, not profit.</p>
    </aside>
  );
}