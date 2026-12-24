// Draws the share card on a canvas, in the browser. Nothing is uploaded anywhere.
import type { ShareFacts } from "@/journey/share";

export const CARD_SIZES = {
  wide: { width: 1200, height: 630, label: "1200 x 630 - links and posts" },
  tall: { width: 1080, height: 1350, label: "1080 x 1350 - portrait" },
} as const;
export type CardSize = keyof typeof CARD_SIZES;

export interface CardStep {
  /** The stage this step leads into. */
  name: string;
  rate: number;
  target: number | null;
  leak: boolean;
  /** For example "30% - target 40%". */
  label: string;
}

export interface CardModel {
  facts: ShareFacts;
  firstStage: string;
  steps: CardStep[];
  /** Health score as text, or null. */
  score: string | null;
  footer: string;
}

const C = {
  background: "#0B1B1E",
  surface: "#12282C",
  brass: "#C89B5A",
  mint: "#7FE7D6",
  coral: "#FF6B4A",
  text: "#F1EDE2",
  muted: "#A9BDB8",
};
const DISPLAY = '"Bricolage Grotesque", system-ui, sans-serif';
const BODY = '"Instrument Sans", system-ui, sans-serif';

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > maxWidth) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

function fit(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let cut = text;
  while (cut.length > 1 && ctx.measureText(`${cut}...`).width > maxWidth) cut = cut.slice(0, -1);
  return `${cut.trimEnd()}...`;
}

/** A small droplet, so coral never appears without an icon. */
function droplet(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  ctx.beginPath();
  ctx.moveTo(x, y - size);
  ctx.bezierCurveTo(x + size * 0.9, y - size * 0.1, x + size * 0.7, y + size * 0.8, x, y + size * 0.8);
  ctx.bezierCurveTo(x - size * 0.7, y + size * 0.8, x - size * 0.9, y - size * 0.1, x, y - size);
  ctx.fillStyle = C.coral;
  ctx.fill();
}

function pipes(
  ctx: CanvasRenderingContext2D,
  model: CardModel,
  box: { x: number; y: number; w: number; h: number },
  font: number,
) {
  const count = model.steps.length;
  if (count === 0) return;
  const unit = box.w / count;
  const mid = box.y + box.h * 0.62;
  const maxHalf = Math.min(box.h * 0.2, 46);
  // Square-root scale, so small stages stay visible.
  let flow = 1;
  const halves = [maxHalf];
  for (const step of model.steps) {
    flow *= step.rate;
    halves.push(Math.max(5, maxHalf * Math.sqrt(Math.max(0, flow))));
  }

  model.steps.forEach((step, index) => {
    const x0 = box.x + index * unit;
    const x1 = x0 + unit;
    const a = halves[index] ?? maxHalf;
    const b = halves[index + 1] ?? 5;
    const neck = x1 - unit * 0.16;
    ctx.beginPath();
    ctx.moveTo(x0, mid - a);
    ctx.lineTo(neck, mid - a);
    ctx.lineTo(x1, mid - b);
    ctx.lineTo(x1, mid + b);
    ctx.lineTo(neck, mid + a);
    ctx.lineTo(x0, mid + a);
    ctx.closePath();
    ctx.fillStyle = "rgba(127, 231, 214, 0.28)";
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = C.brass;
    ctx.stroke();
    // A flange at the start of each section.
    ctx.fillStyle = C.brass;
    ctx.fillRect(x0 - 4, mid - a - 6, 8, a * 2 + 12);

    ctx.textAlign = "left";
    ctx.font = `600 ${font}px ${BODY}`;
    ctx.fillStyle = C.text;
    const from = index === 0 ? model.firstStage : (model.steps[index - 1]?.name ?? "");
    ctx.fillText(fit(ctx, from, index === count - 1 ? unit * 0.55 : unit - 16), x0 + 8, box.y + font);

    const labelY = mid + maxHalf + font * 1.9;
    if (step.leak) {
      // The crack and its spray.
      const cx0 = x0 + unit * 0.2;
      const cx1 = x0 + unit * 0.7;
      ctx.beginPath();
      for (let x = cx0, i = 0; x <= cx1; x += 7, i += 1) {
        const y = mid - a + (i % 2 === 0 ? -3 : 3);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = C.coral;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.setLineDash([5, 6]);
      ctx.lineWidth = 2;
      for (let i = 0; i < 5; i += 1) {
        const t = i / 4;
        const sx = cx0 + t * (cx1 - cx0);
        ctx.beginPath();
        ctx.moveTo(sx, mid - a - 4);
        ctx.lineTo(sx + (t - 0.5) * 26, mid - a - 14 - Math.sin(t * Math.PI) * 16);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      droplet(ctx, x0 + 8 + font * 0.35, labelY - font * 0.35, font * 0.45);
      ctx.fillStyle = C.coral;
      ctx.font = `700 ${font}px ${BODY}`;
      ctx.fillText(fit(ctx, `Leak: ${step.label}`, unit - 20 - font), x0 + 8 + font, labelY);
    } else {
      ctx.fillStyle = C.muted;
      ctx.font = `400 ${font}px ${BODY}`;
      ctx.fillText(fit(ctx, step.label, unit - 16), x0 + 8, labelY);
    }
  });

  // The last stage, as the tank at the end of the pipes.
  const last = model.steps[count - 1];
  if (last) {
    ctx.textAlign = "right";
    ctx.font = `600 ${font}px ${BODY}`;
    ctx.fillStyle = C.text;
    ctx.fillText(fit(ctx, last.name, unit * 0.4), box.x + box.w, box.y + font);
    ctx.textAlign = "left";
  }
}

/** Draws the card. Wait for `document.fonts.ready` first so the type is right. */
export function drawCard(canvas: HTMLCanvasElement, size: CardSize, model: CardModel): void {
  const { width, height } = CARD_SIZES[size];
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const tall = size === "tall";
  const pad = tall ? 72 : 56;
  const inner = width - pad * 2;

  ctx.fillStyle = C.background;
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = C.brass;
  ctx.lineWidth = 4;
  ctx.strokeRect(18, 18, width - 36, height - 36);
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";

  let y = pad + (tall ? 40 : 26);
  ctx.font = `700 ${tall ? 38 : 30}px ${DISPLAY}`;
  ctx.fillStyle = C.brass;
  ctx.fillText("Growth Leak", pad, y);

  const titleSize = tall ? 104 : 76;
  ctx.font = `800 ${titleSize}px ${DISPLAY}`;
  ctx.fillStyle = C.text;
  y += tall ? 150 : 92;
  for (const line of wrap(ctx, model.facts.title, inner)) {
    ctx.fillText(line, pad, y);
    y += titleSize * 1.02;
  }
  const lineSize = tall ? 40 : 30;
  ctx.font = `400 ${lineSize}px ${BODY}`;
  ctx.fillStyle = C.muted;
  y += lineSize * 0.3 - titleSize * (tall ? 0.6 : 0.85);
  for (const line of wrap(ctx, model.facts.line, inner)) {
    y += lineSize * 1.3;
    ctx.fillText(line, pad, y);
  }

  const bottomH = tall ? 400 : 150;
  const bottomY = height - pad - bottomH;
  const pipeTop = y + (tall ? 70 : 26);
  pipes(ctx, model, { x: pad, y: pipeTop, w: inner, h: bottomY - pipeTop - (tall ? 60 : 14) }, tall ? 24 : 19);

  // Health score.
  const scoreSize = tall ? 150 : 96;
  let by = bottomY + scoreSize * 0.86;
  ctx.font = `800 ${scoreSize}px ${DISPLAY}`;
  ctx.fillStyle = C.text;
  const score = model.score ?? "-";
  ctx.fillText(score, pad, by);
  const scoreW = ctx.measureText(score).width;
  ctx.font = `400 ${tall ? 30 : 22}px ${BODY}`;
  ctx.fillStyle = C.muted;
  const noteX = pad + scoreW + 18;
  const noteLines = model.score
    ? ["funnel health", "out of 100, against", "their own targets"]
    : ["funnel health", "appears once every", "step has a target"];
  noteLines.forEach((text, index) =>
    ctx.fillText(text, noteX, by - scoreSize * 0.62 + index * (tall ? 38 : 28)),
  );

  // Biggest leak.
  const leakX = tall ? pad : pad + inner * 0.42;
  const leakW = tall ? inner : inner * 0.58;
  by = tall ? by + 90 : bottomY + 30;
  const body = tall ? 34 : 25;
  const { biggest, traffic, worth } = model.facts;
  if (biggest) {
    const [head = "", ...rest] = biggest.split(": ");
    droplet(ctx, leakX + body * 0.4, by - body * 0.35, body * 0.5);
    ctx.font = `700 ${body}px ${BODY}`;
    ctx.fillStyle = C.coral;
    ctx.fillText(head, leakX + body * 1.1, by);
    ctx.fillStyle = C.text;
    ctx.font = `600 ${body}px ${BODY}`;
    for (const line of wrap(ctx, rest.join(": "), leakW)) {
      by += body * 1.35;
      ctx.fillText(line, leakX, by);
    }
    ctx.font = `400 ${body * 0.88}px ${BODY}`;
    for (const extra of [worth, traffic]) {
      if (!extra) continue;
      ctx.fillStyle = extra === worth ? C.text : C.muted;
      for (const line of wrap(ctx, extra, leakW)) {
        by += body * 1.25;
        ctx.fillText(line, leakX, by);
      }
    }
  } else {
    ctx.font = `600 ${body}px ${BODY}`;
    ctx.fillStyle = C.text;
    for (const line of wrap(
      ctx,
      model.score ? "No leaks. Every step meets its target." : "No culprit named yet.",
      leakW,
    )) {
      ctx.fillText(line, leakX, by);
      by += body * 1.35;
    }
  }

  ctx.font = `400 ${tall ? 24 : 18}px ${BODY}`;
  ctx.fillStyle = C.muted;
  ctx.textAlign = "right";
  ctx.fillText(model.footer, width - pad, height - (tall ? 44 : 34));
  ctx.textAlign = "left";
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
