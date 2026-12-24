// The opening counter: "Lost to leaks so far this month". An estimate.

/** Share of the current calendar month that has elapsed, from 0 to 1. */
export function monthElapsedShare(now: Date): number {
  const start = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 1).getTime();
  const share = (now.getTime() - start) / (end - start);
  return Number.isFinite(share) ? Math.min(1, Math.max(0, share)) : 0;
}

/** Combined monthly opportunity x the share of this month that has gone. */
export function lostSoFarThisMonth(monthlyOpportunity: number | null, now: Date): number {
  if (
    monthlyOpportunity === null ||
    !Number.isFinite(monthlyOpportunity) ||
    monthlyOpportunity <= 0
  )
    return 0;
  return monthlyOpportunity * monthElapsedShare(now);
}
