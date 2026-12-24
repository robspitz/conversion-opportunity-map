// Canvas particles for the liquid. Framework-free.
// Motion explains something: flow along the pipe, calm drop-off, and leak spray.
import { halfAt } from "./layout";

export interface SprayEmitter {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  /** Unit direction the spray leaves in. */
  dx: number;
  dy: number;
  /** 0-1.25: money lost each month, relative to the largest leak. */
  scale: number;
}

export interface Scene {
  width: number;
  height: number;
  vertical: boolean;
  axis: number;
  start: number;
  end: number;
  profile: { a: number; h: number }[];
  junctions: { a: number; keep: number; hIn: number; len: number; half: number }[];
  sprays: SprayEmitter[];
  drains: { x: number; y: number; len: number }[];
  flowCount: number;
}

interface Flow {
  a: number;
  u: number;
  speed: number;
  size: number;
  temp: boolean;
}

interface Loose {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  gravity: number;
}

const rand = (min: number, max: number) => min + Math.random() * (max - min);

export class ParticleField {
  private ctx: CanvasRenderingContext2D | null;
  private scene: Scene | null = null;
  private flows: Flow[] = [];
  private calm: Loose[] = [];
  private spray: Loose[] = [];
  private frameId = 0;
  private last = 0;
  private quality = 1;
  private slowFrames = 0;
  private frames = 0;
  private carry: number[] = [];

  constructor(
    private canvas: HTMLCanvasElement,
    private colours: { liquid: string; leak: string },
  ) {
    this.ctx = canvas.getContext("2d");
  }

  setScene(scene: Scene) {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(scene.width * ratio);
    const h = Math.round(scene.height * ratio);
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
      this.ctx?.setTransform(ratio, 0, 0, ratio, 0, 0);
    }
    const first = this.scene === null;
    const moved =
      !first && (this.scene?.vertical !== scene.vertical || this.scene?.end !== scene.end);
    this.scene = scene;
    if (first || moved) {
      this.flows = [];
      this.calm = [];
      this.spray = [];
      const count = Math.round(scene.flowCount * this.quality);
      for (let i = 0; i < count; i += 1) this.flows.push(this.spawn(true));
    }
  }

  start() {
    if (this.frameId) return;
    this.last = performance.now();
    const tick = (now: number) => {
      const elapsed = (now - this.last) / 1000;
      this.last = now;
      this.adapt(elapsed);
      this.update(Math.min(0.05, elapsed));
      this.draw();
      this.frameId = requestAnimationFrame(tick);
    };
    this.frameId = requestAnimationFrame(tick);
  }

  stop() {
    cancelAnimationFrame(this.frameId);
    this.frameId = 0;
  }

  /** A patch has landed: a surge of liquid runs downstream from it. */
  burst(a: number) {
    for (let i = 0; i < Math.round(36 * this.quality); i += 1) {
      this.flows.push({
        a: a + rand(-10, 30),
        u: rand(-1, 1),
        speed: rand(170, 260),
        size: rand(1.6, 2.6),
        temp: true,
      });
    }
  }

  // If frames run slow, thin the particles out rather than stutter.
  private adapt(elapsed: number) {
    this.frames += 1;
    if (elapsed > 0.024 && elapsed < 0.25) this.slowFrames += 1;
    if (this.frames >= 60) {
      if (this.slowFrames > 20 && this.quality > 0.35) {
        this.quality = Math.max(0.35, this.quality * 0.75);
        const keep = Math.round((this.scene?.flowCount ?? 0) * this.quality);
        this.flows.length = Math.min(this.flows.length, keep);
      }
      this.frames = 0;
      this.slowFrames = 0;
    }
  }

  private spawn(anywhere: boolean): Flow {
    const scene = this.scene;
    const flow: Flow = {
      a: scene?.start ?? 0,
      u: rand(-1, 1),
      speed: rand(55, 105),
      size: rand(1.2, 2.2),
      temp: false,
    };
    if (scene && anywhere) {
      flow.a = rand(scene.start, scene.end);
      for (const junction of scene.junctions) {
        if (junction.a < flow.a && Math.random() > junction.keep) {
          flow.a = rand(scene.start, junction.a);
          break;
        }
      }
    }
    return flow;
  }

  private point(a: number, c: number): [number, number] {
    return this.scene?.vertical ? [c, a] : [a, c];
  }

  private update(dt: number) {
    const scene = this.scene;
    if (!scene) return;

    const target = Math.round(scene.flowCount * this.quality);
    let steady = 0;
    for (const flow of this.flows) if (!flow.temp) steady += 1;
    for (let i = steady; i < target; i += 1) this.flows.push(this.spawn(false));

    for (let i = this.flows.length - 1; i >= 0; i -= 1) {
      const flow = this.flows[i];
      if (!flow) continue;
      const before = flow.a;
      flow.a += flow.speed * dt;
      if (!flow.temp) {
        for (const junction of scene.junctions) {
          if (before < junction.a && flow.a >= junction.a && Math.random() > junction.keep) {
            // Normal drop-off: drains away quietly.
            const [x, y] = this.point(
              junction.a + rand(-junction.half, junction.half),
              scene.axis + junction.hIn,
            );
            const [vx, vy] = this.point(0, 26);
            if (this.calm.length < 260) {
              this.calm.push({
                x,
                y,
                vx,
                vy,
                life: junction.len / 26,
                max: junction.len / 26,
                size: 1.5,
                gravity: 0,
              });
            }
            flow.a = scene.start;
            flow.u = rand(-1, 1);
            break;
          }
        }
      }
      if (flow.a >= scene.end) {
        if (flow.temp) this.flows.splice(i, 1);
        else {
          flow.a = scene.start;
          flow.u = rand(-1, 1);
        }
      }
    }

    scene.drains.forEach((drain) => {
      if (Math.random() < 9 * dt * this.quality && this.calm.length < 260) {
        this.calm.push({
          x: drain.x + rand(-3, 3),
          y: drain.y,
          vx: 0,
          vy: 26,
          life: drain.len / 26,
          max: drain.len / 26,
          size: 1.5,
          gravity: 0,
        });
      }
    });

    // Leak spray: the amount and the reach both follow money lost each month.
    scene.sprays.forEach((emitter, index) => {
      const rate = (8 + 70 * emitter.scale) * this.quality;
      let due = (this.carry[index] ?? 0) + rate * dt;
      while (due >= 1 && this.spray.length < 420) {
        due -= 1;
        const t = Math.random();
        const angle = rand(-1, 1) * (0.22 + 0.3 * emitter.scale);
        const speed = (60 + 130 * emitter.scale) * rand(0.55, 1);
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        const life = (0.4 + 0.45 * emitter.scale) * rand(0.7, 1);
        this.spray.push({
          x: emitter.x0 + (emitter.x1 - emitter.x0) * t,
          y: emitter.y0 + (emitter.y1 - emitter.y0) * t,
          vx: (emitter.dx * cos - emitter.dy * sin) * speed,
          vy: (emitter.dx * sin + emitter.dy * cos) * speed,
          life,
          max: life,
          size: rand(1.1, 1.6 + emitter.scale),
          gravity: 150,
        });
      }
      this.carry[index] = Math.min(due, 2);
    });

    for (const list of [this.calm, this.spray]) {
      for (let i = list.length - 1; i >= 0; i -= 1) {
        const p = list[i];
        if (!p) continue;
        p.life -= dt;
        if (p.life <= 0) {
          list[i] = list[list.length - 1] as Loose;
          list.pop();
          continue;
        }
        p.vy += p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
    }
  }

  private draw() {
    const { ctx, scene } = this;
    if (!ctx || !scene) return;
    ctx.clearRect(0, 0, scene.width, scene.height);

    ctx.fillStyle = this.colours.liquid;
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    for (const flow of this.flows) {
      const h = Math.max(1, halfAt(scene.profile, flow.a) - 3.5);
      const [x, y] = this.point(flow.a, scene.axis + flow.u * h);
      ctx.moveTo(x + flow.size, y);
      ctx.arc(x, y, flow.size, 0, Math.PI * 2);
    }
    ctx.fill();

    // Calm and muted: this is drop-off, not a leak.
    ctx.globalAlpha = 0.32;
    ctx.beginPath();
    for (const p of this.calm) {
      ctx.moveTo(p.x + p.size, p.y);
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    }
    ctx.fill();

    ctx.fillStyle = this.colours.leak;
    for (const p of this.spray) {
      ctx.globalAlpha = Math.min(1, (p.life / p.max) * 1.6);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}
