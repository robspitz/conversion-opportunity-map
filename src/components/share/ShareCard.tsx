import { useEffect, type RefObject } from "react";

import { PRODUCT_URL } from "@/config";
import { formatNumber, formatPercent, type Analysis } from "@/engine";
import type { ShareFacts } from "@/journey/share";

import { CARD_SIZES, drawCard, type CardModel, type CardSize } from "./card";

export function cardModel(analysis: Analysis, facts: ShareFacts): CardModel {
  return {
    facts,
    firstStage: analysis.steps[0]?.fromName ?? "",
    steps: analysis.steps.map((step) => ({
      name: step.toName,
      rate: step.rate,
      target: step.target,
      leak: step.isLeak,
      label:
        step.target === null
          ? formatPercent(step.rate)
          : `${formatPercent(step.rate)} - target ${formatPercent(step.target)}`,
    })),
    score: analysis.healthScore === null ? null : formatNumber(analysis.healthScore),
    footer: PRODUCT_URL.replace(/^https?:\/\//, ""),
  };
}

/** The share card, drawn in this browser. The text alternative says everything the picture does. */
export function ShareCard({
  model,
  size,
  canvasRef,
}: {
  model: CardModel;
  size: CardSize;
  canvasRef: RefObject<HTMLCanvasElement | null>;
}) {
  useEffect(() => {
    let cancelled = false;
    const draw = () => {
      if (!cancelled && canvasRef.current) drawCard(canvasRef.current, size, model);
    };
    draw();
    // Draw again once the fonts have arrived, so the type is right.
    Promise.all([
      document.fonts.load('800 76px "Bricolage Grotesque"'),
      document.fonts.load('600 24px "Instrument Sans"'),
    ])
      .then(draw)
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [model, size, canvasRef]);

  const { facts } = model;
  const { width, height } = CARD_SIZES[size];
  return (
    <canvas
      ref={canvasRef}
      role="img"
      width={width}
      height={height}
      data-testid="share-card"
      aria-label={[
        `Share card: ${facts.title}.`,
        facts.line,
        facts.health ? `${facts.health}.` : "",
        facts.biggest ? `${facts.biggest}.` : "",
        facts.worth ? `${facts.worth}.` : "",
        facts.traffic ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
      className="h-auto w-full rounded-md border border-border"
      style={{ maxWidth: size === "tall" ? 360 : 640 }}
    />
  );
}
