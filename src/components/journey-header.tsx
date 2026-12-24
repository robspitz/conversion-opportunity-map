import type { ReactNode } from "react";

/** The small product header shared by every screen. */
export function JourneyHeader({ children }: { children?: ReactNode }) {
  return (
    <header className="grid grid-cols-1 items-start gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
      <div className="min-w-0">
        <p className="whitespace-nowrap font-display text-2xl font-bold leading-none text-brass">
          Growth Leak
        </p>
        <p
          className={
            children
              ? "mt-1 hidden text-sm text-muted-foreground sm:block"
              : "mt-1 text-sm text-muted-foreground"
          }
        >
          Find the leak. Calculate the opportunity. Fix what matters.
        </p>
      </div>
      {children ? (
        <div className="flex min-w-0 flex-wrap justify-start gap-2 sm:justify-end">{children}</div>
      ) : null}
    </header>
  );
}
