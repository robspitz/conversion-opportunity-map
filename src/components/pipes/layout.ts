// Geometry for the pipe system. Pure: no React, no DOM.
// "along" (a) runs with the flow, "across" (c) runs across the pipe.
// Desktop pipes run left to right, phone pipes run top to bottom.
import type { Analysis } from "@/engine";

export type Orientation = "h" | "v";

export interface UnitGeom {
  index: number;
  a0: number;
  a1: number;
  crack0: number;
  crack1: number;
  /** Where normal drop-off drains away. */
  junction: number;
  reducer0: number;
  reducer1: number;
  hIn: number;
  hOut: number;
  outletHalf: number;
  outletLen: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface PipeLayout {
  orientation: Orientation;
  width: number;
  height: number;
  axis: number;
  start: number;
  pipeEnd: number;
  unitLength: number;
  hMax: number;
  units: UnitGeom[];
  profile: { a: number; h: number }[];
  tank: Rect;
  drain: { x: number; y: number; half: number; len: number };
  tankCrack: { x0: number; x1: number; y: number };
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Square-root scale, so small stages stay visible. Illustrative only. */
export function halfThickness(count: number, visitors: number, hMin: number, hMax: number): number {
  if (!(visitors > 0) || !Number.isFinite(count)) return hMin;
  return hMin + (hMax - hMin) * Math.sqrt(clamp(count / visitors, 0, 1));
}

export function buildLayout(width: number, analysis: Analysis): PipeLayout {
  const n = Math.max(1, analysis.steps.length);
  const tankW = 270;
  const wideUnit = (width - 28 - tankW - 12) / n;
  const orientation: Orientation = width >= 760 && wideUnit >= 185 ? "h" : "v";
  const horizontal = orientation === "h";

  const start = horizontal ? 28 : 20;
  const unitLength = horizontal ? wideUnit : 300;
  const axis = horizontal ? 250 : 78;
  const hMax = horizontal ? 30 : 26;
  const hMin = 5;
  const fractions = horizontal
    ? { crack0: 0.14, crack1: 0.56, junction: 0.72, reducer0: 0.8, reducer1: 0.9 }
    : { crack0: 0.34, crack1: 0.64, junction: 0.78, reducer0: 0.85, reducer1: 0.93 };

  const units: UnitGeom[] = analysis.steps.map((step, index) => {
    const a0 = start + index * unitLength;
    const normalLost = Math.max(0, step.usersLost - step.usersLostToGap);
    return {
      index,
      a0,
      a1: a0 + unitLength,
      crack0: a0 + unitLength * fractions.crack0,
      crack1: a0 + unitLength * fractions.crack1,
      junction: a0 + unitLength * fractions.junction,
      reducer0: a0 + unitLength * fractions.reducer0,
      reducer1: a0 + unitLength * fractions.reducer1,
      hIn: halfThickness(step.usersIn, analysis.visitors, hMin, hMax),
      hOut: halfThickness(step.usersOut, analysis.visitors, hMin, hMax),
      outletHalf: halfThickness(normalLost, analysis.visitors, 3, 11),
      outletLen: horizontal ? 54 : 30,
    };
  });

  const pipeEnd = start + units.length * unitLength;
  const profile: { a: number; h: number }[] = [];
  for (const unit of units) {
    profile.push({ a: unit.a0, h: unit.hIn }, { a: unit.reducer0, h: unit.hIn });
    profile.push({ a: unit.reducer1, h: unit.hOut }, { a: unit.a1, h: unit.hOut });
  }

  const tank: Rect = horizontal
    ? { x: pipeEnd, y: axis - 150, w: tankW, h: 296 }
    : { x: 12, y: pipeEnd, w: Math.max(200, width - 24), h: 250 };

  return {
    orientation,
    width,
    height: horizontal ? 500 : pipeEnd + tank.h + 96,
    axis,
    start,
    pipeEnd,
    unitLength,
    hMax,
    units,
    profile,
    tank,
    // The drain sits at the far right and the crack at the far left, so the spray
    // never crowds the drain's label.
    drain: { x: tank.x + tank.w * 0.88, y: tank.y + tank.h, half: 6, len: 38 },
    tankCrack: { x0: tank.x + tank.w * 0.07, x1: tank.x + tank.w * 0.36, y: tank.y + tank.h },
  };
}

/** Half thickness of the main pipe at a point along it. */
export function halfAt(profile: readonly { a: number; h: number }[], a: number): number {
  const first = profile[0];
  if (!first) return 0;
  if (a <= first.a) return first.h;
  for (let i = 1; i < profile.length; i += 1) {
    const before = profile[i - 1];
    const after = profile[i];
    if (!before || !after) continue;
    if (a <= after.a) {
      const span = after.a - before.a;
      return span > 0 ? before.h + ((after.h - before.h) * (a - before.a)) / span : after.h;
    }
  }
  return profile[profile.length - 1]?.h ?? first.h;
}

export function toXY(layout: PipeLayout, a: number, c: number): [number, number] {
  return layout.orientation === "h" ? [a, c] : [c, a];
}

/** A rectangle given in along/across terms, as x/y/width/height. */
export function rectAC(layout: PipeLayout, a0: number, a1: number, c0: number, c1: number) {
  return layout.orientation === "h"
    ? { x: a0, y: c0, width: a1 - a0, height: c1 - c0 }
    : { x: c0, y: a0, width: c1 - c0, height: a1 - a0 };
}

/** Closed outline of the main pipe, optionally inset for the liquid inside. */
export function pipeOutline(layout: PipeLayout, inset = 0): string {
  const near = layout.profile.map(({ a, h }) =>
    toXY(layout, a, layout.axis - Math.max(1, h - inset)),
  );
  const far = layout.profile
    .map(({ a, h }) => toXY(layout, a, layout.axis + Math.max(1, h - inset)))
    .reverse();
  return `M${[...near, ...far].map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join("L")}Z`;
}
