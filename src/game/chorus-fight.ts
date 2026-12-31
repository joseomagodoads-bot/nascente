import type { Host } from "./chorus.ts";
import type { Place } from "./puppets.ts";

type Spell = "laser" | "seal" | "grip";
const distances = (a: Place, b: Place) => Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
const unit = (v: number) => Math.max(0, Math.min(1, v));
const chest = (p: Place) => ({ x: p.x, y: p.y + 1, z: p.z });
const impact = { laser: 1.8, seal: 2.3, grip: 1.6 };
const duration = { laser: 3, seal: 3.2, grip: 3.6 };
export const CHORUS_HP = 999_999_999;
const sequence: Spell[] = ["laser", "seal", "grip", "laser", "laser", "seal", "grip", "seal"];
export function beamRange(o: Place, t: Place, p: Place) {
  const x = t.x - o.x,
    y = t.y - o.y,
    z = t.z - o.z;
  const f = unit(
    ((p.x - o.x) * x + (p.y - o.y) * y + (p.z - o.z) * z) / (x * x + y * y + z * z || 1),
  );
  return Math.hypot(p.x - o.x - f * x, p.y - o.y - f * y, p.z - o.z - f * z);
}

// Mesmo volume para os projéteis das classes e para a Repetidora em voo.
// Retorna a distância ao primeiro ponto de impacto no tronco e nos ombros.
export function intercept(from: Place, dir: Place, center: Place, yaw: number, scale: number) {
  if (scale < 0.1) return Infinity;
  const co = Math.cos(yaw),
    si = Math.sin(yaw);
  const x = (from.x - center.x) * co - (from.z - center.z) * si;
  const z = (from.z - center.z) * co + (from.x - center.x) * si;
  const u = dir.x * co - dir.z * si,
    w = dir.z * co + dir.x * si;
  let best = Infinity;
  for (const [cx, cy, cz, rx, ry, rz] of shapes) {
    const a = (x - cx * scale) / (rx * scale),
      b = (from.y - center.y - cy * scale) / (ry * scale),
      c = (z - cz * scale) / (rz * scale);
    const f = u / (rx * scale),
      g = dir.y / (ry * scale),
      h = w / (rz * scale);
    const qa = f * f + g * g + h * h,
      qb = a * f + b * g + c * h,
      qc = a * a + b * b + c * c - 1;
    if (qc <= 0) return 0;
    const disc = qb * qb - qa * qc;
    if (qb < 0 && disc >= 0) best = Math.min(best, (-qb - Math.sqrt(disc)) / qa);
  }
  return best;
}
const shapes = [
  [0, 2, 0, 16, 24, 14],
  [0, 23, 0, 10, 12, 9],
  [-19, 6, 1, 9, 13, 8],
  [19, 6, 1, 9, 13, 8],
  [0, -19, 1, 10, 11, 9],
];
export class ChorusFight {
  readonly host: Host;
  readonly trial: boolean;
  center = { x: 0, y: 0, z: 0 };
  eye = { x: 0, y: 0, z: 0 };
  target = { x: 0, y: 0, z: 0 };
  origin = { x: 0, y: 0, z: 0 };
  hp = CHORUS_HP;
  age = 0;
  yaw = 0;
  anger = 0;
  hit = 0;
  spell: Spell | null = null;
  spellAge = 0;
  done = false;
  private index = 0;
  private fired = false;
  private struck = false;
  private attackAt = Infinity;
  private endAt = Infinity;
  private lost = 0;
  private echo = 0;
  private lastPulse = 0;
  reached = false;
  private winding = false;
  private start: Place;
  constructor(h: Host, trial: boolean) {
    this.host = h;
    this.trial = trial;
    this.start = chest(h.hero);
    this.spawn();
    h.cue("rise");
    h.line("Todos entraram na partida", "entrou", 4);
  }
  private spawn() {
    const p = this.host.hero,
      a = this.host.yaw();
    const range = 94;
    // Verificar o olho sozinho ainda deixava as presas e os nomes atrás de
    // colunas da catedral. Procure uma abertura para a largura dos ombros.
    let best = -Infinity;
    for (const da of [
      0,
      0.42,
      -0.42,
      0.83,
      -0.83,
      1.25,
      -1.25,
      1.65,
      -1.65,
      2.1,
      -2.1,
      2.57,
      -2.57,
      Math.PI,
    ]) {
      const r = a + da,
        x = Math.sin(r),
        z = Math.cos(r);
      const center = { x: p.x - x * range, y: p.y + 17, z: p.z - z * range };
      let score = -Math.abs(da) * 0.23;
      for (const [off, h, weight] of [
        [0, 6, 8],
        [0, -6, 5],
        [-14, 0, 3],
        [14, 0, 3],
        [-17, -9, 2],
        [17, -9, 2],
        [-27, 9, 1],
        [27, 9, 1],
      ]) {
        if (
          this.host.clear(chest(p), {
            x: center.x + z * off,
            y: center.y + h,
            z: center.z - x * off,
          })
        )
          score += weight;
      }
      if (score > best) {
        this.center = center;
        best = score;
      }
      if (score > 24) break;
    }
    this.yaw = Math.atan2(p.x - this.center.x, p.z - this.center.z);
    this.lost = 0;
  }
  get scale() {
    const t = unit(this.age / 4);
    return t * t * (3 - 2 * t);
  }
  get chaos() {
    return unit(this.anger * 0.42 + unit(1 - (this.endAt - this.age) / 18) * 0.58);
  }
  get final() {
    return unit(1 - (this.endAt - this.age) / 4);
  }
  get charge() {
    return this.spell
      ? unit(this.spellAge / impact[this.spell]) * unit((duration[this.spell] - this.spellAge) * 2)
      : 0;
  }
  get warning() {
    if (this.final > 0) return "";
    if (!this.spell || this.fired) return "";
    return this.spell === "laser"
      ? "Saia da linha do olho"
      : this.spell === "seal"
        ? "Fuja do círculo"
        : "Afaste-se dos fios";
  }
  hitDistance(p: Place, d: Place) {
    return intercept(p, d, this.center, this.yaw, this.scale);
  }
  strike(power: number) {
    if (this.done || this.age < 1 || !(power > 0) || !Number.isFinite(power)) return 0;
    const n = Math.min(this.hp - 1, Math.round(Math.max(1, Math.min(power, 1000000))));
    this.hp -= n;
    this.hit = 1;
    // Basta uma rajada para provocar o ataque. As feridas voltam a fechar.
    if (this.age > 6 && !this.anger && this.hp < CHORUS_HP - 1500) this.enrage();
    return n;
  }
  private enrage() {
    if (this.anger) return;
    this.anger = 0.01;
    this.attackAt = this.age + 1.5;
    this.endAt = this.age + (this.trial ? 32 : 62);
    this.host.cue("snap");
  }
  private cast() {
    const h = this.host;
    this.spell = sequence[this.index++ % sequence.length];
    this.spellAge = 0;
    this.fired = this.struck = false;
    this.origin = { ...this.eye };
    this.target = chest(h.hero);
    h.cue("spell");
  }
  private attack(dt: number) {
    const h = this.host,
      p = chest(h.hero),
      s = this.spell!;
    this.spellAge += dt;
    const t = this.spellAge;
    if (!this.fired && t >= impact[s]) {
      this.fired = true;
      h.cue("fire");
      if (s === "seal" && distances(p, this.target) <= 5 && h.clear(this.target, p))
        h.wound(0.48, "O selo do Coro");
      if (s === "grip") this.reached = distances(p, this.target) < 6 && h.clear(this.origin, p);
    }
    if (
      s === "laser" &&
      t >= 1.8 &&
      t <= 2.35 &&
      !this.struck &&
      beamRange(this.origin, this.target, p) <= 1.45 &&
      h.clear(this.origin, p)
    ) {
      this.struck = true;
      h.wound(0.38, "O olho do Coro");
    }
    if (s === "grip" && t >= 1.6 && t <= 3.1 && this.reached && h.clear(this.origin, p)) {
      const r = (dt * 6) / Math.max(1, distances(p, this.origin));
      h.shove((this.origin.x - p.x) * r, (this.origin.z - p.z) * r);
    }
    if (t >= duration[s]) {
      this.spell = null;
      this.attackAt = this.age + (this.trial ? 0.65 : 1.6) - 0.3 * this.chaos;
    }
  }
  step(dt: number) {
    const h = this.host,
      p = h.hero;
    if (this.done || p.dead) return;
    this.age += dt;
    const b = this.center;
    const d = distances(chest(p), b);
    this.hit = Math.max(0, this.hit - dt * 4);
    if (this.hit === 0) this.hp = Math.min(CHORUS_HP, this.hp + 500 * dt);
    if (
      this.age > 4 &&
      (distances(this.start, chest(p)) > 15 || d > 105 || this.age > (this.trial ? 10 : 21))
    )
      this.enrage();
    if (this.anger) this.anger = unit(this.anger + dt * 0.19);
    if (d > 164 && this.final === 0) {
      this.lost += dt;
      if (this.lost > 1.2 && !this.spell) {
        this.spawn();
        h.cue("crack");
        this.echo = 1;
      }
    } else this.lost = 0;
    this.echo = Math.max(0, this.echo - dt);
    if (this.age > 4 && !this.spell && !this.echo) {
      const step = Math.min(
        1,
        (dt * (this.anger ? (this.trial ? 1.55 : 3.3) : 1.45)) / Math.max(1, d),
      );
      b.x += (p.x - b.x) * step;
      b.z += (p.z - b.z) * step;
      b.y += (p.y + 12 - b.y) * Math.min(1, dt * 0.9);
    }
    if (!this.spell) this.yaw = Math.atan2(p.x - b.x, p.z - b.z);
    this.eye = { x: b.x + Math.sin(this.yaw) * 14, y: b.y + 6, z: b.z + Math.cos(this.yaw) * 14 };
    if (this.age > 4 && d < 19 && this.final === 0 && !this.winding) {
      this.winding = true;
      h.cue("hit");
      this.done = true;
      h.caught("O Coro te alcançou. Tem mais uma voz lá dentro.");
      return;
    }
    if (this.age >= this.attackAt && !this.spell && this.endAt - this.age > 5) this.cast();
    if (this.spell) this.attack(dt);
    if (this.chaos > 0.5 && this.age - this.lastPulse > 2.2) {
      this.lastPulse = this.age;
      h.cue("crack");
    }
    if (this.final > 0 && !this.winding) {
      this.winding = true;
      h.line("Você saiu da partida", "saiu", 4);
      h.cue("snap");
    }
    if (this.age >= this.endAt && !p.dead) {
      this.done = true;
      h.disconnect();
    }
  }
}
