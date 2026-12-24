import { useState, type CSSProperties } from "react";

import { formatNumber, parseNumber } from "@/engine";
import { cn } from "@/lib/utils";

/**
 * The editable number beside a slider. Takes and gives fractions, shows a percentage.
 * Typing outside the allowed range changes nothing and flags the box.
 */
export function RateBox({
  value,
  min,
  max,
  onChange,
  label,
  onActiveChange,
  className,
  style,
}: {
  value: number | null;
  min: number;
  max: number;
  onChange: (rate: number) => void;
  label: string;
  /** Told when the box gains or loses focus. */
  onActiveChange?: (active: boolean) => void;
  className?: string;
  style?: CSSProperties;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const shown = value === null ? "" : formatNumber(value * 100, 2).replace(/,/g, "");
  const check = (text: string) => {
    const parsed = parseNumber(text);
    if (parsed.kind !== "number") return null;
    const rate = parsed.value / 100;
    return rate >= min - 1e-9 && rate <= max + 1e-9 ? Math.min(max, Math.max(min, rate)) : null;
  };
  const bad = draft !== null && draft.trim() !== "" && check(draft) === null;

  return (
    <label
      style={style}
      className={cn(
        "absolute z-10 flex items-center rounded-md border bg-surface pr-2 text-base focus-within:outline-2 focus-within:outline-mint",
        bad ? "border-destructive" : "border-brass/70",
        className,
      )}
    >
      <span className="sr-only">{label}</span>
      <input
        inputMode="decimal"
        autoComplete="off"
        className="h-full w-full min-w-0 bg-transparent pl-2 pr-1 text-right outline-hidden"
        value={draft ?? shown}
        aria-invalid={bad}
        onFocus={(event) => {
          setDraft(event.target.value);
          event.target.select();
          onActiveChange?.(true);
        }}
        onBlur={() => {
          setDraft(null);
          onActiveChange?.(false);
        }}
        onChange={(event) => {
          setDraft(event.target.value);
          const rate = check(event.target.value);
          if (rate !== null) onChange(rate);
        }}
      />
      <span aria-hidden className="text-muted-foreground">
        %
      </span>
    </label>
  );
}
