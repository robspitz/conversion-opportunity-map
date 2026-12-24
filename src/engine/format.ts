// Display rounding lives here and nowhere else. Nothing here ever prints NaN or Infinity.
const DASH = "–";

const usable = (value: number | null | undefined): value is number =>
  typeof value === "number" && Number.isFinite(value);

export function formatNumber(value: number | null | undefined, maxDecimals = 0): string {
  if (!usable(value)) return DASH;
  return value.toLocaleString("en-GB", { minimumFractionDigits: 0, maximumFractionDigits: maxDecimals });
}

export function formatMoney(value: number | null | undefined, symbol: string, decimals = 0): string {
  if (!usable(value)) return DASH;
  const text = Math.abs(value).toLocaleString("en-GB", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return `${value < 0 ? "-" : ""}${symbol}${text}`;
}

/** Takes a fraction: 0.05 becomes "5%". */
export function formatPercent(fraction: number | null | undefined, maxDecimals = 2): string {
  if (!usable(fraction)) return DASH;
  return `${formatNumber(fraction * 100, maxDecimals)}%`;
}

/** A rate as plain percentage digits for links and copied text: 0.05 becomes "5". */
export function formatRateDigits(fraction: number | null | undefined, maxDecimals = 2): string {
  if (!usable(fraction)) return "";
  return String(Number((fraction * 100).toFixed(maxDecimals)));
}
