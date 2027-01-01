import type { Core, Hit, Src } from "./arts";
import type { Mob } from "./horde";

/** Metros para a direita, altura e distância para a frente, relativos à mira inicial. */
export type V = [number, number, number];
export type Ink = {
  low: boolean;
  line(a: V, b: V, width: number, color: number, alpha?: number): void;
  path(points: V[], width: number, color: number, alpha?: number): void;
  tri(a: V, b: V, c: V, color: number, alpha?: number): void;
  orb(center: V, radius: number, color: number, alpha?: number): void;
  glow(center: V, radius: number, color: number, alpha?: number): void;
  ring(center: V, radius: number, width: number, color: number, alpha?: number, plane?: "xz" | "xy" | "yz"): void;
  shard(a: V, b: V, radius: number, color: number, alpha?: number): void;
};
export type Legend = {
  name: string; blurb: string; duration: number;
  /** Ataques à distância contra Canglong e Orvath concentram o dano no contato principal. */
  discharge: [seconds: number, multiplier: number];
  cast(s: Stage): void;
};
type LegendHost = Pick<Core["h"], "mobs" | "canReach" | "floor" | "eachShot" | "pushMob" | "shake" | "freezeFrame" | "conduct"> & {
  p: Pick<Core["h"]["p"], "x" | "y" | "z" | "dead" | "hp" | "maxHp">;
  audio: Pick<Core["h"]["audio"], "boom">;
};
export type LegendCore = Pick<Core, "play" | "strike" | "mend"> & { h: LegendHost };
type Draw = (g: Ink, u: number, t: number) => void;

/** O relógio da simulação governa tanto os contatos como as poses. As funções
 * de desenho podem ser puladas, inclusive em aparelhos lentos. */
export class Stage {
  readonly origin: V;
  readonly center: V;
  readonly forward: V;
  private readonly events: { time: number; run: () => void }[] = [];
  private readonly tracks: { start: number; end: number; paint: Draw }[] = [];
  private readonly identities = new Map<Mob, number>();
  private next = 0;
  private elapsed = 0;
  private impact = -1;
  private stopped = false;

  readonly core: LegendCore;
  readonly src: Src;
  readonly move: Legend;

  constructor(core: LegendCore, src: Src, move: Legend) {
    this.core = core;
    this.src = src;
    this.move = move;
    const { p, mobs, canReach, floor } = core.h;
    let pick: Mob | undefined;
    let best = Infinity;
    for (const m of mobs) {
      if (m.team !== "wild" || !m.alive) continue;
      const dx = m.x - p.x, dz = m.z - p.z;
      const d = Math.hypot(dx, dz, m.y + m.alt - p.y);
      const front = dx * src.fx + dz * src.fz;
      if (d > 14 + m.scale * .5 || (m.id !== src.target && d > 1.5 && front < d * .2)) continue;
      const score = m.id === src.target ? -1 : d + (d - front) * 1.4;
      if (score < best && canReach(m)) { pick = m; best = score; }
    }
    const x = pick?.x ?? p.x + src.fx * 5, z = pick?.z ?? p.z + src.fz * 5;
    const y = pick ? pick.y + pick.alt : floor(x, z, p.y);
    this.center = [x, Number.isFinite(y) && Math.abs(y - p.y) < 18 ? y : p.y, z];
    const length = Math.hypot(x - p.x, z - p.z);
    this.forward = length > .001 ? [(x - p.x) / length, 0, (z - p.z) / length] : [src.fx, 0, src.fz];
    this.origin = [0, p.y - this.center[1], -length];
    move.cast(this);
    const [release, multiplier] = move.discharge;
    this.at(release, () => core.h.conduct?.(src.power * multiplier, "ult"));
    this.events.sort((a, b) => a.time - b.time);
  }

  /** Na criação de personagem não há mundo, consumo de mana ou efeitos de status. */
  static preview(move: Legend, hue: number, yaw: number) {
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    const noop = () => {};
    const core: LegendCore = {
      play: noop, mend: noop, strike: () => 0,
      h: {
        p: { x: 0, y: 0, z: 0, hp: 100, maxHp: 100, dead: false },
        mobs: [], floor: () => 0, eachShot: noop, pushMob: noop, canReach: () => false,
        shake: noop, freezeFrame: noop, audio: { boom: noop },
      },
    };
    return new Stage(core, { power: 1, dom: true, ult: true, hue, fx, fz, ax: fx*5, az: fz*5, aimed: false }, move);
  }

  pos(m: Mob): V {
    const dx = m.x - this.center[0], dz = m.z - this.center[2];
    const [fx, , fz] = this.forward;
    return [-fz * dx + fx * dz, m.y + m.alt - this.center[1], fx * dx + fz * dz];
  }
  private eligible(m: Mob) {
    return m.alive && m.team === "wild" && (this.identities.get(m) ?? m.id) === m.id &&
      Math.abs(m.y + m.alt - this.center[1]) <= 5 + m.scale * .5 &&
      Math.hypot(m.x - this.center[0], m.z - this.center[2]) <= 24 && this.core.h.canReach(m);
  }
  foes() {
    return this.core.h.mobs.filter(m => {
      if (!this.eligible(m)) return false;
      this.identities.set(m, m.id);
      return true;
    });
  }
  pull(m: Mob, toward: V, strength: number) {
    if (!this.eligible(m)) return;
    const [x, , z] = this.pos(m), [fx, , fz] = this.forward;
    const a = toward[0] - x, b = toward[2] - z;
    const k = Math.min(1, strength / (Math.hypot(a, b) || 1)) * (1 - .85 * m.poise);
    this.core.h.pushMob(m, (b * fx - a * fz) * k, (b * fz + a * fx) * k);
  }
  hit(m: Mob, mul: number, options: Hit = {}) {
    if (!this.eligible(m) || !(mul > 0)) return;
    const [fx, , fz] = this.forward;
    // Impulso apenas quando pedido. O recuo automático de cada microgolpe
    // tiraria a vítima da área antes da conclusão de um feixe.
    const dealt = this.core.strike(m, this.src, mul, options, options.knock ? fx : 0, options.knock ? fz : 0);
    if (dealt && mul >= 3 && this.elapsed - this.impact > .32) {
      this.impact = this.elapsed;
      this.core.h.shake(Math.min(.52, mul * .055));
      this.core.h.freezeFrame(Math.min(.065, mul * .006));
      this.core.h.audio.boom(Math.max(.55, 1.1 - .03 * mul));
    }
  }
  blast([x, y, z]: V, radius: number, mul: number, options: Hit = {}) {
    for (const m of this.foes()) {
      const [mx, my, mz] = this.pos(m);
      const dy = Math.max(0, my - y, y - my - m.crown * m.scale);
      if (Math.hypot(mx - x, dy, mz - z) <= radius + m.scale * .3) this.hit(m, mul, options);
    }
  }
  at(time: number, run: () => void) { this.events.push({ time, run }); }
  draw(start: number, end: number, paint: Draw) { this.tracks.push({ start, end, paint }); }
  get time() { return this.elapsed; }
  get finished() { return this.stopped || this.elapsed >= this.move.duration; }
  stop() { this.stopped = true; }
  advance(dt: number) {
    if (this.core.h.p.dead) this.stop();
    if (this.finished) return;
    this.elapsed = Math.min(this.move.duration, this.elapsed + dt);
    while (!this.stopped && this.next < this.events.length && this.events[this.next].time <= this.elapsed + 1e-7) {
      this.events[this.next++].run();
    }
  }
  paint(g: Ink) {
    if (this.finished) return;
    for (const { start, end, paint } of this.tracks) if (this.elapsed >= start && this.elapsed < end)
      paint(g, (this.elapsed - start) / (end - start), this.elapsed);
  }
}
