import { Check, Droplets } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import {
  formatMoney,
  formatNumber,
  formatPercent,
  type Analysis,
  type CurrencySymbol,
  type FunnelInput,
} from "@/engine";
import type { Patches } from "@/engine/patch";

import { buildLayout, pipeOutline, rectAC, toXY, type PipeLayout } from "./layout";
import { ParticleField, type Scene, type SprayEmitter } from "./particles";
import { PatchSlider } from "./PatchSlider";
import { RateBox } from "./RateBox";

export type DetailTarget = { kind: "step"; index: number } | { kind: "retention" };

// The canvas cannot read design tokens, so the two liquid colours are repeated here.
const CANVAS_COLOURS = { liquid: "#7FE7D6", leak: "#FF6B4A" };

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const count = (value: number) => formatNumber(value, value < 1000 && value % 1 !== 0 ? 1 : 0);
const points = (list: [number, number][]) =>
  list.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");

interface LeakView {
  /** 0 is unpatched, 1 is patched to target. */
  fraction: number;
  rate: number;
  target: number;
  /** Money still leaking each month. */
  remaining: number;
  /** Spray size, from money lost each month. */
  scale: number;
  emitter: SprayEmitter | null;
}

function sprayLines(emitter: SprayEmitter) {
  const reach = 14 + 52 * emitter.scale;
  return Array.from({ length: 7 }, (_, i) => {
    const t = (i + 0.5) / 7;
    const angle = (t - 0.5) * 2 * (0.25 + 0.3 * emitter.scale);
    const length = reach * (0.6 + 0.4 * Math.abs(Math.sin(i * 2.4 + 1)));
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const x = emitter.x0 + (emitter.x1 - emitter.x0) * t;
    const y = emitter.y0 + (emitter.y1 - emitter.y0) * t;
    return {
      x1: x,
      y1: y,
      x2: x + (emitter.dx * cos - emitter.dy * sin) * length,
      y2: y + (emitter.dx * sin + emitter.dy * cos) * length,
    };
  });
}

function Spray({ emitter, strong }: { emitter: SprayEmitter; strong: boolean }) {
  return (
    <g opacity={strong ? 0.9 : 0.3}>
      {sprayLines(emitter).map((line, i) => (
        <g key={i}>
          <line
            {...line}
            stroke="var(--coral)"
            strokeWidth={1.5}
            strokeLinecap="round"
            strokeDasharray="5 4"
          />
          <circle cx={line.x2} cy={line.y2} r={1.8} fill="var(--coral)" />
        </g>
      ))}
    </g>
  );
}

function Chevron({
  layout,
  a,
  c,
  muted,
}: {
  layout: PipeLayout;
  a: number;
  c: number;
  muted?: boolean;
}) {
  return (
    <polyline
      points={points([toXY(layout, a - 4, c - 4), toXY(layout, a, c), toXY(layout, a - 4, c + 4)])}
      fill="none"
      stroke="var(--mint)"
      strokeWidth={1.8}
      strokeLinecap="round"
      opacity={muted ? 0.35 : 0.8}
    />
  );
}

export function PipeSystem({
  input,
  base,
  live,
  patches,
  currency,
  onPatchStep,
  onPatchRetention,
  onSetTarget,
  onOpen,
}: {
  input: FunnelInput;
  /** Today, before patches. */
  base: Analysis;
  /** With the patches in place. */
  live: Analysis;
  patches: Patches;
  currency: CurrencySymbol;
  onPatchStep: (index: number, rate: number) => void;
  onPatchRetention: (rate: number) => void;
  /** The user's own target for a step. Null removes it. */
  onSetTarget: (index: number, rate: number | null) => void;
  onOpen: (target: DetailTarget) => void;
}) {
  const holder = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const field = useRef<ParticleField | null>(null);
  const [width, setWidth] = useState<number | null>(null);
  const [reduced, setReduced] = useState(false);
  const [landed, setLanded] = useState<Record<string, number>>({});
  // The step whose target is being set right now, so its control stays put mid-drag.
  const [settingTarget, setSettingTarget] = useState<number | null>(null);
  const targetMode = (index: number) => {
    const step = base.steps[index];
    return (
      step !== undefined &&
      step.rateDefined &&
      step.rate < 1 &&
      (step.target === null || settingTarget === index)
    );
  };

  useEffect(() => {
    const element = holder.current;
    if (!element) return;
    const observer = new ResizeObserver((entries) => {
      const next = entries[0]?.contentRect.width;
      if (next) setWidth(Math.round(next));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);

  const layout = useMemo(() => (width ? buildLayout(width, live) : null), [width, live]);

  // Spray is sized against the largest leak today, always on monthly money lost.
  const largest = useMemo(
    () => Math.max(0, ...base.steps.map((step) => step.opportunity?.monthlyUplift ?? 0)),
    [base],
  );

  const stepLeaks = useMemo<(LeakView | null)[]>(() => {
    if (!layout) return [];
    const horizontal = layout.orientation === "h";
    return base.steps.map((step, index) => {
      const unit = layout.units[index];
      if (!unit || !step.isLeak || step.target === null) return null;
      const rate = patches.rates[index] ?? step.rate;
      const fraction = clamp((rate - step.rate) / (step.target - step.rate), 0, 1);
      const remaining = live.steps[index]?.opportunity?.monthlyUplift ?? 0;
      const stillLeaking = live.steps[index]?.isLeak ?? false;
      const scale = stillLeaking ? clamp(largest > 0 ? remaining / largest : 0.4, 0.14, 1.25) : 0;
      const cover = unit.crack0 + fraction * (unit.crack1 - unit.crack0);
      const edge = layout.axis - unit.hIn;
      const [x0, y0] = toXY(layout, cover, edge);
      const [x1, y1] = toXY(layout, unit.crack1, edge);
      return {
        fraction,
        rate,
        target: step.target,
        remaining,
        scale,
        emitter: stillLeaking
          ? { x0, y0, x1, y1, dx: horizontal ? 0 : -1, dy: horizontal ? -1 : 0, scale }
          : null,
      };
    });
  }, [layout, base, live, patches, largest]);

  const retentionLeak = useMemo<LeakView | null>(() => {
    if (!layout || input.retention === null || input.retentionTarget === null) return null;
    if (!(base.retentionOpportunity !== null && base.retentionOpportunity > 0)) return null;
    const rate = patches.retention ?? input.retention;
    const fraction = clamp(
      (rate - input.retention) / (input.retentionTarget - input.retention),
      0,
      1,
    );
    const remaining = live.retentionOpportunity ?? 0;
    // Retention has no monthly uplift, so the tank's spray uses a twelfth of its 12-month value.
    const scale =
      remaining > 0 ? clamp(largest > 0 ? remaining / 12 / largest : 0.4, 0.14, 1.25) : 0;
    const { x0, x1, y } = layout.tankCrack;
    return {
      fraction,
      rate,
      target: input.retentionTarget,
      remaining,
      scale,
      emitter:
        remaining > 0
          ? { x0: x0 + fraction * (x1 - x0), y0: y, x1, y1: y, dx: 0, dy: 1, scale }
          : null,
    };
  }, [layout, input, base, live, patches, largest]);

  const scene = useMemo<Scene | null>(() => {
    if (!layout) return null;
    const sprays: SprayEmitter[] = [];
    for (const leak of stepLeaks) if (leak?.emitter) sprays.push(leak.emitter);
    if (retentionLeak?.emitter) sprays.push(retentionLeak.emitter);
    return {
      width: layout.width,
      height: layout.height,
      vertical: layout.orientation === "v",
      axis: layout.axis,
      start: layout.start,
      end: layout.pipeEnd,
      profile: layout.profile,
      junctions: layout.units.map((unit) => ({
        a: unit.junction,
        keep: clamp(unit.hIn > 0 ? unit.hOut / unit.hIn : 1, 0.12, 1),
        hIn: unit.hIn,
        len: unit.outletLen,
        half: unit.outletHalf,
      })),
      sprays,
      drains: input.revenueModel === "recurring" ? [layout.drain] : [],
      flowCount: layout.orientation === "h" ? 150 : 110,
    };
  }, [layout, stepLeaks, retentionLeak, input.revenueModel]);

  useEffect(() => {
    if (reduced || !scene || !canvas.current) {
      field.current?.stop();
      field.current = null;
      return;
    }
    if (!field.current) {
      field.current = new ParticleField(canvas.current, CANVAS_COLOURS);
      field.current.start();
    }
    field.current.setScene(scene);
  }, [scene, reduced]);

  useEffect(
    () => () => {
      field.current?.stop();
      field.current = null;
    },
    [],
  );

  const land = (id: string, along: number | null) => {
    setLanded((current) => ({ ...current, [id]: (current[id] ?? 0) + 1 }));
    if (along !== null) field.current?.burst(along);
    if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate(18);
  };

  if (!layout) return <div ref={holder} className="min-h-[490px] w-full" />;

  const horizontal = layout.orientation === "h";
  const lastStage = input.stages[input.stages.length - 1];
  const recurring = input.revenueModel === "recurring";
  const retentionNow = patches.retention ?? input.retention;
  const tank = layout.tank;
  const tankInner = { top: tank.y + 6, bottom: tank.y + tank.h - 6 };
  const levelY = (share: number) =>
    tankInner.bottom - (tankInner.bottom - tankInner.top) * clamp(share, 0.08, 0.97);
  const tankLevel = recurring && retentionNow !== null ? retentionNow : 0.4;

  return (
    <div ref={holder} className="w-full">
      <div className="relative" style={{ height: layout.height }}>
        <svg
          width={layout.width}
          height={layout.height}
          viewBox={`0 0 ${layout.width} ${layout.height}`}
          className="absolute inset-0"
          aria-hidden
        >
          {/* Overflow outlets: normal drop-off, calm and muted. */}
          {layout.units.map((unit) => {
            const c0 = layout.axis + unit.hIn - 1;
            const c1 = layout.axis + unit.hIn + unit.outletLen;
            const [g0x, g0y] = toXY(layout, unit.junction - unit.outletHalf - 5, c1);
            const [g1x, g1y] = toXY(layout, unit.junction + unit.outletHalf + 5, c1);
            return (
              <g key={`outlet-${unit.index}`} opacity={0.6}>
                <rect
                  {...rectAC(
                    layout,
                    unit.junction - unit.outletHalf,
                    unit.junction + unit.outletHalf,
                    c0,
                    c1,
                  )}
                  fill="var(--pipe-inner)"
                  stroke="var(--brass)"
                  strokeWidth={1.5}
                />
                <rect
                  {...rectAC(
                    layout,
                    unit.junction - unit.outletHalf + 2,
                    unit.junction + unit.outletHalf - 2,
                    c0,
                    c1,
                  )}
                  fill="var(--mint)"
                  opacity={0.12}
                />
                <line
                  x1={g0x}
                  y1={g0y}
                  x2={g1x}
                  y2={g1y}
                  stroke="var(--brass)"
                  strokeWidth={3}
                  strokeLinecap="round"
                />
                {reduced ? (
                  <polyline
                    points={points([
                      toXY(layout, unit.junction - 4, c1 - 14),
                      toXY(layout, unit.junction, c1 - 9),
                      toXY(layout, unit.junction + 4, c1 - 14),
                    ])}
                    fill="none"
                    stroke="var(--mint)"
                    strokeWidth={1.6}
                  />
                ) : null}
              </g>
            );
          })}

          {/* The main pipe and its liquid. */}
          <path
            d={pipeOutline(layout)}
            fill="var(--pipe-inner)"
            stroke="var(--brass)"
            strokeWidth={2.5}
            strokeLinejoin="round"
          />
          <path d={pipeOutline(layout, 3)} fill="var(--mint)" opacity={0.16} />

          {/* Brass fittings. */}
          {layout.units.map((unit) => (
            <g key={`fitting-${unit.index}`}>
              <rect
                {...rectAC(
                  layout,
                  unit.a0 - 4,
                  unit.a0 + 4,
                  layout.axis - unit.hIn - 6,
                  layout.axis + unit.hIn + 6,
                )}
                rx={2}
                fill="var(--brass)"
              />
              <rect
                {...rectAC(
                  layout,
                  unit.reducer1 - 2.5,
                  unit.reducer1 + 2.5,
                  layout.axis - unit.hOut - 4,
                  layout.axis + unit.hOut + 4,
                )}
                rx={1.5}
                fill="var(--brass)"
                opacity={0.8}
              />
              {reduced ? (
                <>
                  <Chevron layout={layout} a={unit.a0 + 22} c={layout.axis} />
                  <Chevron layout={layout} a={unit.a0 + 32} c={layout.axis} muted />
                </>
              ) : null}
            </g>
          ))}

          {/* Cracks, patches and spray. Coral appears here and nowhere else. */}
          {layout.units.map((unit) => {
            const leak = stepLeaks[unit.index];
            if (!leak) return null;
            const span = unit.crack1 - unit.crack0;
            const cover = unit.crack0 + leak.fraction * span;
            const edge = layout.axis - unit.hIn;
            const zigzag: [number, number][] = [];
            for (let a = cover, i = 0; a <= unit.crack1; a += 6, i += 1) {
              zigzag.push(toXY(layout, a, edge + (i % 2 === 0 ? -2.5 : 2.5)));
            }
            const depth = Math.max(4, unit.hIn * 0.7);
            return (
              <g key={`crack-${unit.index}`}>
                {leak.fraction < 1 ? (
                  <>
                    <polyline
                      points={points(zigzag)}
                      fill="none"
                      stroke="var(--coral)"
                      strokeWidth={2.2}
                      strokeLinejoin="round"
                    />
                    {[0.25, 0.6, 0.9].map((t) => {
                      const a = cover + (unit.crack1 - cover) * t;
                      return (
                        <polyline
                          key={t}
                          points={points([
                            toXY(layout, a, edge),
                            toXY(layout, a + 3, edge + depth * 0.45),
                            toXY(layout, a - 2, edge + depth * 0.7),
                            toXY(layout, a + 2, edge + depth),
                          ])}
                          fill="none"
                          stroke="var(--coral)"
                          strokeWidth={1.4}
                        />
                      );
                    })}
                  </>
                ) : null}
                {leak.emitter ? <Spray emitter={leak.emitter} strong={reduced} /> : null}
                {leak.fraction > 0 ? (
                  <g
                    key={landed[`step-${unit.index}`] ?? 0}
                    className={
                      leak.fraction >= 1 && landed[`step-${unit.index}`] ? "patch-clunk" : undefined
                    }
                  >
                    <rect
                      {...rectAC(
                        layout,
                        unit.crack0 - 9,
                        cover + 9,
                        edge - 5,
                        layout.axis + unit.hIn + 5,
                      )}
                      rx={3}
                      fill="var(--brass)"
                      stroke="var(--background)"
                      strokeWidth={1.5}
                    />
                    {[unit.crack0 - 3, cover + 3].flatMap((a) =>
                      [edge - 1, layout.axis + unit.hIn + 1].map((c) => {
                        const [cx, cy] = toXY(layout, a, c);
                        return (
                          <circle
                            key={`${a}-${c}`}
                            cx={cx}
                            cy={cy}
                            r={2}
                            fill="var(--background)"
                          />
                        );
                      }),
                    )}
                  </g>
                ) : null}
              </g>
            );
          })}

          {/* The retention tank, with its own outflow. */}
          <rect
            x={tank.x}
            y={tank.y}
            width={tank.w}
            height={tank.h}
            rx={10}
            fill="var(--pipe-inner)"
            stroke="var(--brass)"
            strokeWidth={3}
          />
          <rect
            x={tank.x + 5}
            y={levelY(tankLevel)}
            width={tank.w - 10}
            height={tankInner.bottom - levelY(tankLevel)}
            rx={5}
            fill="var(--mint)"
            opacity={0.16}
          />
          <line
            x1={tank.x + 5}
            x2={tank.x + tank.w - 5}
            y1={levelY(tankLevel)}
            y2={levelY(tankLevel)}
            stroke="var(--mint)"
            strokeWidth={1.5}
            opacity={0.7}
          />
          {recurring && input.retentionTarget !== null ? (
            <line
              x1={tank.x + 5}
              x2={tank.x + tank.w - 5}
              y1={levelY(input.retentionTarget)}
              y2={levelY(input.retentionTarget)}
              stroke="var(--foreground)"
              strokeWidth={1}
              strokeDasharray="4 4"
              opacity={0.6}
            />
          ) : null}
          {recurring ? (
            <g opacity={0.6}>
              <rect
                x={layout.drain.x - layout.drain.half}
                y={layout.drain.y - 1}
                width={layout.drain.half * 2}
                height={layout.drain.len}
                fill="var(--pipe-inner)"
                stroke="var(--brass)"
                strokeWidth={1.5}
              />
              <line
                x1={layout.drain.x - layout.drain.half - 5}
                x2={layout.drain.x + layout.drain.half + 5}
                y1={layout.drain.y + layout.drain.len}
                y2={layout.drain.y + layout.drain.len}
                stroke="var(--brass)"
                strokeWidth={3}
                strokeLinecap="round"
              />
            </g>
          ) : null}
          {retentionLeak ? (
            <g>
              {retentionLeak.fraction < 1 ? (
                <polyline
                  points={points(
                    Array.from(
                      {
                        length: Math.max(
                          2,
                          Math.floor(
                            (layout.tankCrack.x1 -
                              (retentionLeak.emitter?.x0 ?? layout.tankCrack.x1)) /
                              6,
                          ) + 1,
                        ),
                      },
                      (_, i) => [
                        (retentionLeak.emitter?.x0 ?? layout.tankCrack.x0) + i * 6,
                        layout.tankCrack.y + (i % 2 === 0 ? -2.5 : 2.5),
                      ],
                    ),
                  )}
                  fill="none"
                  stroke="var(--coral)"
                  strokeWidth={2.2}
                  strokeLinejoin="round"
                />
              ) : null}
              {retentionLeak.emitter ? (
                <Spray emitter={retentionLeak.emitter} strong={reduced} />
              ) : null}
              {retentionLeak.fraction > 0 ? (
                <rect
                  key={landed["retention"] ?? 0}
                  className={
                    retentionLeak.fraction >= 1 && landed["retention"] ? "patch-clunk" : undefined
                  }
                  x={layout.tankCrack.x0 - 8}
                  y={layout.tankCrack.y - 7}
                  width={retentionLeak.fraction * (layout.tankCrack.x1 - layout.tankCrack.x0) + 16}
                  height={14}
                  rx={3}
                  fill="var(--brass)"
                  stroke="var(--background)"
                  strokeWidth={1.5}
                />
              ) : null}
            </g>
          ) : null}
        </svg>

        {reduced ? null : (
          <canvas
            ref={canvas}
            aria-hidden
            className="pointer-events-none absolute inset-0"
            style={{ width: layout.width, height: layout.height }}
          />
        )}

        {/* One section per step. Tap or click for details. */}
        {layout.units.map((unit) => {
          const step = live.steps[unit.index];
          const today = base.steps[unit.index];
          const leak = stepLeaks[unit.index];
          if (!step || !today) return null;
          const patched = leak !== null && leak !== undefined && leak.fraction > 0;
          const info = horizontal ? { left: 8, right: 8 } : { left: 132, right: 8 };
          return (
            <button
              key={`section-${unit.index}`}
              type="button"
              onClick={() => onOpen({ kind: "step", index: unit.index })}
              aria-label={`Details: ${step.fromName} to ${step.toName}`}
              className="absolute cursor-pointer rounded-md text-left outline-offset-[-2px] transition-colors hover:bg-surface/40 focus-visible:outline-2 focus-visible:outline-mint"
              style={
                horizontal
                  ? { left: unit.a0, top: 0, width: layout.unitLength, height: layout.height }
                  : { left: 0, top: unit.a0, width: layout.width, height: layout.unitLength }
              }
            >
              <span className="absolute block" style={{ ...info, top: horizontal ? 8 : 0 }}>
                <span className="block truncate font-display text-xl font-semibold leading-tight">
                  {step.fromName}
                </span>
                <span className="block text-base">{count(step.usersIn)}</span>
                <span className="block truncate text-sm text-muted-foreground">
                  <span className={patched ? "font-semibold text-mint" : "text-foreground"}>
                    {step.rateDefined ? formatPercent(step.rate) : "–"}
                  </span>{" "}
                  become {step.toName.toLowerCase()}
                  {patched ? ` (was ${formatPercent(today.rate)})` : ""}
                </span>
                <span className="block text-xs text-muted-foreground underline underline-offset-2">
                  Details
                </span>
              </span>

              {targetMode(unit.index) ? (
                <span
                  className="absolute block text-sm leading-snug"
                  style={
                    horizontal
                      ? { left: 8, right: 8, top: 100 }
                      : { ...info, top: unit.crack0 - unit.a0 - 10 }
                  }
                >
                  {horizontal || today.target === null ? (
                    <span className="block font-medium">What would good look like?</span>
                  ) : (
                    <span className="block font-medium">
                      Good would be {formatPercent(today.target)}
                    </span>
                  )}
                  {horizontal ? (
                    <span className="block text-xs text-muted-foreground">
                      {today.target === null
                        ? "Your own target - the best you've hit, or are aiming for."
                        : `Good would be ${formatPercent(today.target)}.${
                            leak && leak.remaining > 0
                              ? ` That gap is worth ${formatMoney(leak.remaining, currency)} a month.`
                              : ""
                          }`}
                    </span>
                  ) : null}
                </span>
              ) : leak ? (
                <span
                  className="absolute block text-sm leading-snug"
                  style={
                    horizontal
                      ? { left: unit.crack0 - unit.a0 - 22, right: 4, top: 100 }
                      : { ...info, top: unit.crack0 - unit.a0 - 12 }
                  }
                >
                  {leak.fraction >= 1 ? (
                    <span className="flex items-center gap-1 font-semibold text-mint">
                      <Check aria-hidden className="size-4 shrink-0" strokeWidth={3} />
                      Patched to {formatPercent(leak.target)}
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 font-semibold text-coral">
                      <Droplets aria-hidden className="size-4 shrink-0" />
                      Leak: {formatMoney(leak.remaining, currency)} a month
                    </span>
                  )}
                  {horizontal && leak.fraction === 0 ? (
                    <span className="block text-xs text-muted-foreground">
                      Drag the brass patch along the crack
                    </span>
                  ) : null}
                </span>
              ) : null}

              <span
                className="absolute block text-xs leading-snug text-muted-foreground"
                style={
                  horizontal
                    ? {
                        left: unit.junction - unit.a0 - 80,
                        width: 160,
                        top: layout.axis + layout.hMax + unit.outletLen + 12,
                        textAlign: "center",
                      }
                    : { left: 146, right: 8, top: unit.junction - unit.a0 - 16 }
                }
              >
                Normal drop-off
                <span className="block text-sm text-foreground/80">
                  {count(Math.max(0, step.usersLost - step.usersLostToGap))}
                </span>
              </span>
            </button>
          );
        })}

        {/* Patches, each with an editable number. They drag sideways, so the page still scrolls. */}
        {layout.units.map((unit) => {
          const leak = stepLeaks[unit.index];
          const today = base.steps[unit.index];
          if (!today) return null;
          const id = `step-${unit.index}`;
          const names = `${today.fromName} to ${today.toName}`;

          if (targetMode(unit.index)) {
            // "What would good look like?" The slider reaches to double today's rate; the box takes any figure.
            const cap = Math.min(1, Math.max(today.rate * 2, today.rate + 0.05));
            const fraction =
              today.target === null
                ? 0
                : clamp((today.target - today.rate) / (cap - today.rate), 0, 1);
            const grooveWidth = clamp(layout.unitLength - 16 - 86, 110, 250);
            return (
              <div key={`target-${unit.index}`}>
                <PatchSlider
                  variant="groove"
                  clunk={false}
                  text={{ idle: "Drag to set", moving: "Target", full: "Type for more" }}
                  value={fraction}
                  label={`Your target for ${names}`}
                  valueText={
                    today.target === null
                      ? "No target set"
                      : `Target ${formatPercent(today.target)}`
                  }
                  onChange={(next) =>
                    onSetTarget(
                      unit.index,
                      next <= 0 ? null : today.rate + next * (cap - today.rate),
                    )
                  }
                  onActiveChange={(active) =>
                    setSettingTarget((current) =>
                      active ? unit.index : current === unit.index ? null : current,
                    )
                  }
                  style={
                    horizontal
                      ? { left: unit.a0 + 8, width: grooveWidth, top: 146, height: 44 }
                      : { left: 132, right: 82, top: unit.crack0 + 20 }
                  }
                />
                <RateBox
                  label={`Your target conversion % for ${names}`}
                  value={today.target}
                  min={0}
                  max={1}
                  onChange={(rate) => onSetTarget(unit.index, rate)}
                  onActiveChange={(active) =>
                    setSettingTarget((current) =>
                      active ? unit.index : current === unit.index ? null : current,
                    )
                  }
                  style={
                    horizontal
                      ? { left: unit.a0 + 8 + grooveWidth + 8, width: 78, top: 146, height: 44 }
                      : { right: 8, width: 68, top: unit.crack0 + 20, height: 48 }
                  }
                />
              </div>
            );
          }

          if (!leak) return null;
          return (
            <div key={`patch-${unit.index}`}>
              <PatchSlider
                variant={horizontal ? "pipe" : "groove"}
                value={leak.fraction}
                label={`Patch ${names}`}
                valueText={`${formatPercent(leak.rate)} conversion, target ${formatPercent(leak.target)}`}
                onChange={(fraction) =>
                  onPatchStep(unit.index, today.rate + fraction * (leak.target - today.rate))
                }
                onLand={() => land(id, unit.crack1)}
                style={
                  horizontal
                    ? {
                        left: unit.crack0 - 22,
                        width: unit.crack1 - unit.crack0 + 44,
                        top: layout.axis - Math.max(24, unit.hIn + 14),
                        height: Math.max(48, unit.hIn * 2 + 28),
                      }
                    : { left: 132, right: 82, top: unit.crack0 + 20 }
                }
              />
              <RateBox
                label={`Patched conversion % for ${names}`}
                value={leak.rate}
                min={today.rate}
                max={leak.target}
                onChange={(rate) => onPatchStep(unit.index, rate)}
                style={
                  horizontal
                    ? {
                        left: unit.crack0 - 22,
                        width: 84,
                        top: layout.axis + layout.hMax + 10,
                        height: 36,
                      }
                    : { right: 8, width: 68, top: unit.crack0 + 20, height: 48 }
                }
              />
            </div>
          );
        })}

        {/* The tank. */}
        <button
          type="button"
          onClick={() => onOpen({ kind: "retention" })}
          aria-label={recurring ? "Details: retention" : "Details: after the sale"}
          className="absolute flex cursor-pointer flex-col items-stretch justify-start rounded-lg p-3.5 pt-9 text-left outline-offset-[-2px] transition-colors hover:bg-surface/40 focus-visible:outline-2 focus-visible:outline-mint"
          style={{ left: tank.x, top: tank.y, width: tank.w, height: tank.h }}
        >
          <span className="block truncate font-display text-xl font-semibold leading-tight">
            {lastStage?.name ?? "Customers"}
          </span>
          <span className="block text-base">{count(live.customers)} new a month</span>
          {recurring ? (
            retentionNow !== null ? (
              <span className="mt-1 block text-sm text-muted-foreground">
                <span
                  className={
                    patches.retention !== null ? "font-semibold text-mint" : "text-foreground"
                  }
                >
                  {formatPercent(retentionNow)}
                </span>{" "}
                stay each month
                {input.retentionTarget !== null
                  ? `, target ${formatPercent(input.retentionTarget)}`
                  : ""}
              </span>
            ) : (
              <span className="mt-1 block text-sm text-muted-foreground">
                Add retention in Your numbers to see what drains from the tank.
              </span>
            )
          ) : (
            <span className="mt-1 block text-sm text-muted-foreground">
              {input.repeatOrders !== null
                ? `${formatNumber(input.repeatOrders, 2)} repeat orders each in 12 months`
                : "Repeat orders left blank, so treated as 0."}
            </span>
          )}
          {recurring && input.retention !== null && input.retentionTarget === null ? (
            <span className="mt-1 block text-sm">
              What would good retention look like? Set it in Details.
            </span>
          ) : null}
          {retentionLeak ? (
            retentionLeak.fraction >= 1 ? (
              <span className="mt-1.5 flex items-center gap-1 text-sm font-semibold text-mint">
                <Check aria-hidden className="size-4 shrink-0" strokeWidth={3} />
                Patched to {formatPercent(retentionLeak.target)}
              </span>
            ) : (
              <span className="mt-1.5 flex items-start gap-1 text-sm font-semibold leading-snug text-coral">
                <Droplets aria-hidden className="mt-0.5 size-4 shrink-0" />
                Retention leak: {formatMoney(retentionLeak.remaining, currency)} over 12 months
              </span>
            )
          ) : null}
          <span className="block text-xs text-muted-foreground underline underline-offset-2">
            Details
          </span>
        </button>

        {retentionLeak && input.retention !== null ? (
          <>
            <PatchSlider
              variant="groove"
              value={retentionLeak.fraction}
              label="Patch retention"
              valueText={`${formatPercent(retentionLeak.rate)} retention, target ${formatPercent(retentionLeak.target)}`}
              onChange={(fraction) =>
                onPatchRetention(
                  (input.retention ?? 0) +
                    fraction * (retentionLeak.target - (input.retention ?? 0)),
                )
              }
              onLand={() => land("retention", null)}
              style={{ left: tank.x + 14, width: tank.w - 28 - 86, top: tank.y + tank.h - 64 }}
            />
            <RateBox
              label="Patched retention %"
              value={retentionLeak.rate}
              min={input.retention}
              max={retentionLeak.target}
              onChange={onPatchRetention}
              style={{
                left: tank.x + tank.w - 14 - 78,
                width: 78,
                top: tank.y + tank.h - 64,
                height: 48,
              }}
            />
          </>
        ) : null}

        {recurring && retentionNow !== null ? (
          <p
            className="pointer-events-none absolute text-xs text-muted-foreground"
            style={{
              left: Math.min(layout.drain.x + 16 - 130, layout.width - 134),
              width: 130,
              top: layout.drain.y + layout.drain.len + 8,
              textAlign: "right",
            }}
          >
            {formatPercent(1 - retentionNow)} leave each month
          </p>
        ) : null}
      </div>

      <p className="mt-2 text-sm text-muted-foreground">
        Pipe width is illustrative. The numbers are exact. Spray size shows money lost each month,
        not users lost.
      </p>
    </div>
  );
}
