import { Check, ChevronsRight } from "lucide-react";
import { useRef, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";

import { cn } from "@/lib/utils";

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const THUMB = { pipe: 44, groove: 60 } as const;
const PATCH_TEXT = { idle: "Drag to patch", moving: "More", full: "Patched" };

/**
 * Drag a patch over a crack. 0 is no patch, 1 is fully patched.
 * Drags sideways only, so on a phone an up or down swipe still scrolls the page.
 * Arrow keys, Page Up/Down, Home and End do the same job.
 */
export function PatchSlider({
  value,
  onChange,
  onLand,
  label,
  valueText,
  variant,
  text = PATCH_TEXT,
  clunk = true,
  onActiveChange,
  className,
  style,
}: {
  value: number;
  onChange: (value: number) => void;
  onLand?: () => void;
  label: string;
  valueText: string;
  variant: "pipe" | "groove";
  /** Words shown in the groove: untouched, part-way and at the end. */
  text?: { idle: string; moving: string; full: string };
  /** False for sliders that are not patches, so nothing clunks. */
  clunk?: boolean;
  /** Told when the handle is being dragged or has keyboard focus. */
  onActiveChange?: (active: boolean) => void;
  className?: string;
  style?: CSSProperties;
}) {
  const track = useRef<HTMLDivElement>(null);
  const handle = useRef<HTMLDivElement>(null);
  const drag = useRef<{ startX: number; startValue: number; travel: number } | null>(null);
  const latest = useRef(value);
  latest.current = value;
  const thumb = THUMB[variant];
  const full = value >= 1;

  const set = (next: number) => {
    const clean = clamp01(next);
    if (clunk && clean >= 1 && latest.current < 1) {
      onLand?.();
      // The clunk: one short, heavy settle. Skipped for people who prefer less motion.
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        handle.current?.animate(
          [
            { transform: "scale(1.25)" },
            { transform: "scale(0.92)" },
            { transform: "scale(1.05)" },
            { transform: "scale(1)" },
          ],
          { duration: 420, easing: "cubic-bezier(0.2, 0.9, 0.3, 1.2)" },
        );
      }
    }
    latest.current = clean;
    onChange(clean);
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 && event.pointerType === "mouse") return;
    const width = track.current?.getBoundingClientRect().width ?? 0;
    const travel = width - thumb;
    if (travel <= 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { startX: event.clientX, startValue: latest.current, travel };
    onActiveChange?.(true);
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const current = drag.current;
    if (!current) return;
    set(current.startValue + (event.clientX - current.startX) / current.travel);
  };

  const endDrag = (snap: boolean) => {
    if (!drag.current) return;
    drag.current = null;
    onActiveChange?.(false);
    // Let go close to the end and the patch seats itself.
    if (snap && latest.current > 0.92 && latest.current < 1) set(1);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const moves: Record<string, number> = {
      ArrowRight: 0.05,
      ArrowUp: 0.05,
      ArrowLeft: -0.05,
      ArrowDown: -0.05,
      PageUp: 0.25,
      PageDown: -0.25,
    };
    const move = moves[event.key];
    if (move !== undefined) set(Math.round((latest.current + move) * 100) / 100);
    else if (event.key === "Home") set(0);
    else if (event.key === "End") set(1);
    else return;
    event.preventDefault();
  };

  return (
    <div
      ref={track}
      style={style}
      className={cn(
        "absolute z-10 select-none",
        variant === "groove" && "h-12 rounded-md border border-brass/70 bg-surface",
        // On the pipe only the patch itself takes clicks, so the section behind stays tappable.
        variant === "pipe" && "pointer-events-none",
        className,
      )}
    >
      {variant === "groove" ? (
        <>
          <div
            aria-hidden
            className="absolute inset-y-0 left-0 rounded-l-md bg-brass/35"
            style={{ width: `calc(${thumb / 2}px + (100% - ${thumb}px) * ${value})` }}
          />
          {/* The words sit in whichever side of the groove the patch is not covering. */}
          <span
            aria-hidden
            className="absolute inset-y-0 flex items-center justify-center overflow-hidden whitespace-nowrap px-1.5 text-[13px] text-foreground"
            style={
              value < 0.5
                ? { left: `calc(${thumb}px + (100% - ${thumb}px) * ${value})`, right: 0 }
                : { left: 0, right: `calc(100% - (100% - ${thumb}px) * ${value})` }
            }
          >
            {full ? text.full : value > 0 ? text.moving : text.idle}
          </span>
        </>
      ) : null}
      <div
        ref={handle}
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(value * 100)}
        aria-valuetext={valueText}
        aria-orientation="horizontal"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={() => endDrag(true)}
        onPointerCancel={() => endDrag(false)}
        onKeyDown={onKeyDown}
        onFocus={() => onActiveChange?.(true)}
        onBlur={() => onActiveChange?.(false)}
        className={cn(
          "pointer-events-auto absolute inset-y-0 flex touch-pan-y cursor-grab items-center justify-center rounded-md border-2 border-background bg-brass text-background shadow-md outline-offset-2 active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-mint",
          variant === "groove" && "-inset-y-px",
        )}
        style={{ width: thumb, left: `calc((100% - ${thumb}px) * ${value})` }}
      >
        {full && clunk ? (
          <Check aria-hidden className="size-6" strokeWidth={3} />
        ) : (
          <ChevronsRight aria-hidden className="size-6" strokeWidth={2.5} />
        )}
      </div>
    </div>
  );
}
