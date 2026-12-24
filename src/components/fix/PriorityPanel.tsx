import {
  CONFIDENCE_SCORES,
  SPEED_SCORES,
  type Confidence,
  type FactorId,
  type FixSettings,
  type Priority,
  type PriorityCategory,
  type Speed,
} from "@/engine/priority";
import { formatNumber, formatPercent } from "@/engine";
import { cn } from "@/lib/utils";

export const CATEGORY_LABELS: Record<PriorityCategory, string> = {
  investigate: "Investigate first",
  "quick-win": "Quick win",
  "high-impact": "High impact",
  "longer-term": "Longer-term",
};

const CATEGORY_NOTES: Record<PriorityCategory, string> = {
  investigate: "The cause is a guess or the data is thin, so find out more before you build.",
  "quick-win": "Low effort and done in under two weeks.",
  "high-impact": "Worth at least half as much as your largest leak.",
  "longer-term": "Worth doing, but not the first thing.",
};

const FACTOR_LABELS: Record<FactorId, string> = {
  impact: "Financial impact",
  confidence: "Confidence in the cause",
  ease: "Ease",
  speed: "Speed",
  dataQuality: "Data quality",
};

const CONFIDENCE_OPTIONS: { value: Confidence; label: string }[] = [
  { value: "guess", label: "A guess" },
  { value: "some", label: "Some evidence" },
  { value: "proven", label: "Proven" },
];

const SPEED_OPTIONS: { value: Speed; label: string }[] = [
  { value: "fast", label: "Under 2 weeks" },
  { value: "medium", label: "2-6 weeks" },
  { value: "slow", label: "Longer" },
];

const EFFORT_OPTIONS = [1, 2, 3, 4, 5].map((value) => ({ value, label: String(value) }));

export function Choice<T extends string | number>({
  label,
  hint,
  options,
  value,
  onChange,
}: {
  label: string;
  hint?: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label}>
      <p className="text-sm font-medium">
        {label}
        {hint ? <span className="font-normal text-muted-foreground"> - {hint}</span> : null}
      </p>
      <div className="mt-1 flex flex-wrap gap-1.5">
        {options.map((option) => (
          <button
            key={String(option.value)}
            type="button"
            aria-pressed={option.value === value}
            onClick={() => onChange(option.value)}
            className={cn(
              "h-11 min-w-11 cursor-pointer rounded-md border px-3 text-sm outline-offset-2 focus-visible:outline-2 focus-visible:outline-mint",
              option.value === value
                ? "border-brass bg-brass font-semibold text-background"
                : "border-brass/60 hover:bg-background",
            )}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function CategoryBadge({ category }: { category: PriorityCategory }) {
  return (
    <span className="whitespace-nowrap rounded-sm border border-brass px-1.5 py-0.5 text-xs font-medium text-brass">
      {CATEGORY_LABELS[category]}
    </span>
  );
}

/** Why a leak is ranked where it is, and the three calls only the user can make. */
export function PriorityPanel({
  priority,
  settings,
  onChange,
}: {
  priority: Priority;
  settings: FixSettings;
  onChange: (change: Partial<FixSettings>) => void;
}) {
  return (
    <section className="rounded-md border border-brass/60 p-3">
      <h3 className="font-display text-base font-semibold">Priority</h3>
      <p className="mt-1 text-base">{priority.reason}</p>
      <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        <CategoryBadge category={priority.category} />
        <span>{CATEGORY_NOTES[priority.category]}</span>
      </p>

      <div className="mt-3 space-y-3">
        <Choice
          label="Effort points"
          hint="what this patch costs in your sprint"
          options={EFFORT_OPTIONS}
          value={settings.effort}
          onChange={(effort) => onChange({ effort })}
        />
        <Choice
          label="How sure are you of the cause?"
          options={CONFIDENCE_OPTIONS}
          value={settings.confidence}
          onChange={(confidence) => onChange({ confidence })}
        />
        <Choice
          label="How long would a fix take?"
          options={SPEED_OPTIONS}
          value={settings.speed}
          onChange={(speed) => onChange({ speed })}
        />
      </div>

      <details className="mt-3 text-sm">
        <summary className="cursor-pointer">
          Priority score: {formatNumber(priority.score)} out of 100 - see how it's worked out
        </summary>
        <table className="mt-2 w-full text-left">
          <thead className="text-xs text-muted-foreground">
            <tr>
              <th className="py-1 font-normal">Factor</th>
              <th className="py-1 text-right font-normal">Weight</th>
              <th className="py-1 text-right font-normal">Score out of 5</th>
            </tr>
          </thead>
          <tbody>
            {priority.factors.map((factor) => (
              <tr key={factor.id} className="border-t border-border">
                <td className="py-1">{FACTOR_LABELS[factor.id]}</td>
                <td className="py-1 text-right">{formatPercent(factor.weight, 0)}</td>
                <td className="py-1 text-right">{formatNumber(factor.score, 1)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-2 text-xs text-muted-foreground">
          Impact compares this leak with your largest. Ease is 6 minus the effort points. Confidence
          scores {CONFIDENCE_SCORES.guess}, {CONFIDENCE_SCORES.some} or {CONFIDENCE_SCORES.proven},
          and speed {SPEED_SCORES.fast}, {SPEED_SCORES.medium} or {SPEED_SCORES.slow}. Data quality
          is a rule of thumb: 5 with at least 1,000 users entering the step and 100 converting, 3
          with at least 100 and 10, otherwise 1.
        </p>
      </details>
    </section>
  );
}
