import { attackDuration, borealBite, contactTime, crossesContact } from "./boreal-chain";
import { borealHit, FRACTURE_STEP, type BorealWarning } from "./boreal-hit";
import { moonIndex } from "./sky-clock";
import type { HudBoss } from "./horde";

export const LEVIATHAN = "Orvath";
export const ECLIPSE_HP = 1_200_000;
export const SUMMON_RADIUS = 114;
export const INTRO = 9;
export const REACH = 132;
export const ECLIPSE_NAME = "Lago do Eclipse";

type Point = { x: number; y: number; z: number };
type Move = BorealWarning["kind"];
export type BorealReaction = {
  kind: "harpoon" | "escape";
  stage: "ready" | "hit" | "perfect" | "miss";
  progress: number;
};
type Counter = {
  kind: BorealReaction["kind"];
  start: number;
  impact: number;
  perfect: boolean;
  progress: number;
};
const responseTime = { bite: 1.65, vortex: 1.85 } as const;
type Event =
  "harpoon" | "escape" | "repel" | "charge" | "rise" | "expose" | "death" | "phase" | Move;
type Host = {
  signal: (event: Event, at: Point) => void;
  damage: (amount: number, move: string) => void;
  blocked: (from: Point, to: Point) => boolean;
  pull: (x: number, z: number) => void;
};
const moves = {
  bite: {
    name: "Presa polar",
    radius: 6,
    delay: contactTime,
    hint: "Saia do círculo",
    damage: 0.39,
  },
  wave: { name: "Maré de gelo", radius: 38, delay: 3.8, hint: "Mergulhe 3 m", damage: 0.46 },
  vortex: { name: "Redemoinho", radius: 10, delay: 3.3, hint: "Volte à tona", damage: 0.34 },
  fracture: { name: "Maré de Estilhaços", radius: 32, delay: 3.85, hint: "Saia pelo turquesa", damage: 0.81 },
};
const sequences: Move[][] = [
  ["bite", "wave", "vortex", "fracture"],
  ["wave", "vortex", "fracture", "bite", "bite"],
  ["wave", "vortex", "bite", "fracture", "wave", "vortex", "bite", "bite"],
];
const delayOf = (w: BorealWarning) => w.echo ? 2.45 : moves[w.kind].delay;
const smooth = (t: number) => (t = Math.max(0, Math.min(1, t))) ** 2 * (3 - 2 * t);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/** A mesma noite atravessa a meia-noite. Recarregar não renova o prêmio. */
export function eclipseNight(day: number, hour: number) {
  if (moonIndex(day, hour) !== 4 || (hour >= 5.2 && hour < 18.8)) return null;
  return Math.floor(day) - (hour < 12 ? 1 : 0);
}

/** Primeiro volume alcançado pelo raio. O olho e a boca são alvos da própria pose. */
export function borealAim(
  path: readonly Point[],
  eye: Point,
  mouth: Point,
  from: Point,
  dir: Point,
) {
  let best = REACH,
    at: Point | undefined,
    critical = false;
  for (let i = -2; i < path.length; i++) {
    const j = i === -2 ? eye : i === -1 ? mouth : path[i];
    const dx = j.x - from.x,
      dy = j.y - from.y,
      dz = j.z - from.z;
    const t = dx * dir.x + dy * dir.y + dz * dir.z;
    if (t < 0) continue;
    const r =
      (i < 0 ? 5.3 : i < 3 ? 5.5 : 5.1 - 3.7 * (i / path.length) ** 3) + Math.min(1.3, t * 0.018);
    const q = r * r - (dx * dx + dy * dy + dz * dz - t * t);
    if (q < 0) continue;
    const edge = t - Math.sqrt(q);
    if (edge >= best) continue;
    at = j;
    best = edge;
    critical = i < 3;
  }
  return at && { at, critical };
}

export class EclipseFight {
  readonly practice: boolean;
  readonly night: number;
  private readonly host: Host;
  readonly surface: number;
  readonly origin = { x: 0, y: 0, z: 0 };
  private focus = { x: 0, z: 0 };
  private angle = 0;
  private heading = 0;
  private age = 0;
  private dive = 0;
  private move?: Move;
  private sequence = 0;
  private afterWave = false;
  private recovery = 0;
  private fired = false;
  private lastHit = -1;
  private counter?: Counter;
  private missed?: { kind: BorealReaction["kind"]; end: number };
  private anchored = { x: 0, y: 0, z: 0 };
  private anchorYaw = 0;
  private deathY = 0;
  private deathExposure = 0;
  private deathAge = -1;
  private deathBite = -1;
  time = 0;
  swimTime = 0;
  yaw = 0;
  exposure = 0;
  turn = 0;
  biteAge = -1;
  hp = ECLIPSE_HP;
  exposed = 0;
  locked = true;
  warning: BorealWarning | null = null;

  constructor(
    p: Point,
    center: { x: number; z: number },
    surface: number,
    night: number,
    practice: boolean,
    host: Host,
  ) {
    this.night = night;
    this.practice = practice;
    this.surface = surface;
    this.host = host;
    // Frente +Z. Mesmo chegando do norte, a criatura vem do centro do lago.
    this.heading = Math.atan2(p.x - center.x, p.z - center.z);
    this.focus = { x: p.x, z: p.z };
    this.swim(0, p);
  }
  get phase() {
    return this.hp > ECLIPSE_HP * 0.65 ? 0 : this.hp > ECLIPSE_HP * 0.3 ? 1 : 2;
  }
  get finished() {
    return this.deathAge >= 5;
  }
  get fighting() {
    return this.hp > 0 && this.time >= INTRO;
  }
  get active() {
    return this.hp > 0;
  }
  get intro() {
    return this.time < INTRO;
  }

  // O botão e o golpe compartilham o mesmo relógio. Uma esquiva comum
  // ainda vale, sem penalidade por ignorar um comando fora da área atingida.
  reaction(p: Point): BorealReaction | undefined {
    if (!this.fighting) return;
    const c = this.counter;
    if (c) {
      if (this.time - c.start < 1.05)
        return { kind: c.kind, progress: c.progress, stage: c.perfect ? "perfect" : "hit" };
      return;
    }
    if (this.missed && this.time < this.missed.end)
      return { kind: this.missed.kind, progress: 1, stage: "miss" };
    const w = this.warning;
    if (!w || w.kind === "wave" || w.kind === "fracture" || !borealHit(w, p, this.surface)) return;
    const left = moves[w.kind].delay - this.age;
    if (left <= 0 || left > responseTime[w.kind]) return;
    return {
      kind: w.kind === "bite" ? "harpoon" : "escape",
      progress: 1 - left / responseTime[w.kind],
      stage: "ready",
    };
  }

  get response() {
    return this.active ? this.counter : undefined;
  }

  get updraft() {
    const c = this.response;
    return c?.kind === "escape" && this.time - c.start < 1.05 ? (c.perfect ? 12 : 8) : 0;
  }

  react(p: Point, fang: Point) {
    const r = this.reaction(p);
    const w = this.warning;
    if (!w || !r || r.stage !== "ready") return false;
    const from = { x: p.x, y: p.y + 1.4, z: p.z };
    if (r.kind === "harpoon" && (distance(from, fang) > REACH || this.host.blocked(from, fang)))
      return false;
    const perfect = r.progress >= 0.6 && r.progress <= 0.88;
    this.counter = {
      kind: r.kind,
      start: this.time,
      impact: this.time + moves[w.kind].delay - this.age,
      perfect,
      progress: r.progress,
    };
    if (r.kind === "escape") this.exposed = Math.max(this.exposed, perfect ? 7 : 4);
    this.host.signal(r.kind, r.kind === "harpoon" ? fang : from);
    return true;
  }

  private swim(dt: number, p: Point) {
    const u = smooth((this.time - 3.2) / (INTRO - 3.2));
    const follow = 1 - Math.exp(-dt * 1.8);
    this.focus.x = mix(this.focus.x, p.x, follow);
    this.focus.z = mix(this.focus.z, p.z, follow);
    // A primeira passagem é de perfil. A cauda rompe a água atrás da nuca.
    const a = this.heading + this.angle;
    const r = 94 + 6 * Math.sin(this.swimTime * 0.48) - 27 * (1 - smooth((this.time - 4.4) / 3.6));
    const side = (1 - u) * (19 - this.time * 6);
    this.origin.x = this.focus.x - Math.sin(a) * r + Math.cos(a) * side;
    this.origin.z = this.focus.z - Math.cos(a) * r - Math.sin(a) * side;
    this.yaw = a - (1 - u) * 1.24;
    this.turn = 0.68 * Math.sin(this.swimTime * 0.49);
    const rise = smooth((this.time - 0.9) / 3.5);
    const resting = 0.81 + 0.15 * Math.sin(this.swimTime * 1.25);
    // A fase pode mudar durante a maré. O novo golpe sempre herda a
    // profundidade já atingida, inclusive se não for um redemoinho.
    this.dive = Math.min(
      1,
      Math.max(
        0,
        this.dive +
          dt *
            (this.move === "wave"
              ? 1 / 3.45
              : this.move === "vortex" && this.age < 1.25
                ? 0
                : -1 / 2.2),
      ),
    );
    const dive = smooth(this.dive);
    this.exposure = mix(rise, resting, u) * (1 - dive);
    this.origin.y = this.surface - borealBite.y - 6 * (1 - rise) - 2 * dive;

    if (this.move === "fracture" && this.warning) {
      // O dorso eleva a coroa de gelo, depois a cabeça rompe a superfície.
      const u = this.warning.progress;
      const surge = Math.sin(Math.PI * u);
      this.origin.y += surge * (this.warning.echo ? 7 : 11) - 3 * u ** 5;
      this.turn += 0.6 * surge * (this.warning.echo ? -1 : 1);
      this.exposure = Math.min(1, this.exposure + surge * 0.25);
    }
    if (this.move === "bite" && this.warning) {
      const k = smooth(this.age / 1.75);
      const q = this.warning,
        h = this.anchorYaw;
      // Leva a presa à marca congelada antes do contato, sem corrigir a mira
      // se o jogador se esquivou. O impulso em Z já faz parte da coluna.
      this.yaw = h;
      this.origin.x = mix(
        this.anchored.x,
        q.x - Math.sin(h) * borealBite.z - Math.cos(h) * borealBite.x,
        k,
      );
      this.origin.z = mix(
        this.anchored.z,
        q.z - Math.cos(h) * borealBite.z + Math.sin(h) * borealBite.x,
        k,
      );
      this.origin.y = mix(this.anchored.y, this.surface - borealBite.y, k);
    }
    if (this.move === "bite" && this.fired) {
      const k = smooth((this.age - contactTime) / (attackDuration - contactTime));
      this.origin.x = mix(this.anchored.x, this.origin.x, k);
      this.origin.z = mix(this.anchored.z, this.origin.z, k);
    }
  }

  /** A âncora de repouso fica separada do recuo para não somá-lo a cada quadro. */
  get recoil() {
    const c = this.response;
    if (c?.kind !== "harpoon") return 0;
    const t = this.time - c.impact;
    const taut = smooth((this.time - c.start) / 0.31);
    const back = 1 - smooth((t - 0.24) / 1.76);
    const kick = smooth(t / 0.28) * (1 - smooth((t - 0.28) / 0.68));
    return taut * back * (14 + kick * (c.perfect ? 11 : 6));
  }

  private begin(p: Point) {
    const list = sequences[this.phase];
    // O mergulho faz parte de um par. Uma mudança de fase não pode
    // emendar outra onda enquanto o jogador precisa recuperar o ar.
    let kind = list[this.sequence % list.length];
    if (this.afterWave && kind !== "vortex") kind = "vortex";
    else this.sequence++;
    this.counter = undefined;
    this.missed = undefined;
    this.move = kind;
    this.afterWave = kind === "wave";
    this.fired = false;
    this.age = 0;
    this.anchorYaw = this.yaw;
    Object.assign(this.anchored, this.origin);
    this.warning = { kind, x: p.x, z: p.z, radius: moves[kind].radius, progress: 0 };
    if (kind === "fracture") this.warning.yaw = Math.PI / 2 - this.anchorYaw;
    this.host.signal("charge", this.origin);
  }

  step(dt: number, p: Point) {
    if (dt <= 0 || this.finished) return;
    const prev = this.time;
    this.time += dt;
    this.swimTime += dt * (1 + 0.19 * this.phase);
    if (!this.active) {
      this.deathAge += dt;
      const sink = smooth(this.deathAge / 4.6);
      this.exposure = this.deathExposure * (1 - sink);
      this.biteAge =
        this.deathBite < 0 ? -1 : Math.min(attackDuration, this.deathBite + this.deathAge);
      this.origin.y = mix(this.deathY, this.surface - 28, sink);
      return;
    }
    this.exposed = Math.max(0, this.exposed - dt);
    if (prev < 2.4 && this.time >= 2.4) this.host.signal("rise", this.origin);
    if (this.intro) {
      this.swim(dt, p);
      return;
    }
    this.recovery -= dt;
    if (!this.move && this.recovery <= 0) this.begin(p);
    const kind = this.move;
    if (!kind || kind !== "bite")
      this.angle += dt * (0.118 + 0.045 * this.phase) * (this.sequence % 2 === 0 ? 1 : -1);
    const before = this.age;
    this.age += dt;
    this.biteAge = kind === "bite" ? this.age : -1;
    this.swim(dt, p);
    if (!kind) return;
    const m = moves[kind],
      w = this.warning;
    const delay = w ? delayOf(w) : m.delay;
    if (w) {
      w.progress = Math.min(1, this.age / delay);
      if (kind === "vortex" && !this.counter) {
        const x = w.x - p.x,
          z = w.z - p.z,
          d = Math.hypot(x, z);
        if (d > 0.1 && d < 16 && p.y < this.surface - 0.8) {
          const k = Math.min(1, (dt * (1.25 + 2.3 * w.progress)) / d);
          this.host.pull(x * k, z * k);
        }
      }
      if (
        kind === "bite" ? crossesContact(before, this.age) : before < delay && this.age >= delay
      ) {
        this.fired = true;
        this.warning = null;
        Object.assign(this.anchored, this.origin);
        const at = { x: w.x, y: this.surface, z: w.z };
        if (this.counter?.kind === "harpoon") {
          this.exposed = this.counter.perfect ? 7 : 4;
          this.host.signal("repel", at);
        } else if (!this.counter) this.host.signal(kind, at);
        const chest = { x: p.x, y: p.y + 1.1, z: p.z };
        // A mordida vem de cima, não atravessa uma cobertura construída.
        const source = kind === "bite" ? { x: w.x, y: this.surface + 9, z: w.z } : at;
        if (
          !this.counter &&
          borealHit(w, p, this.surface) &&
          (kind !== "bite" || !this.host.blocked(source, chest))
        ) {
          if (kind === "bite" || kind === "vortex")
            this.missed = {
              kind: kind === "bite" ? "harpoon" : "escape",
              end: this.time + 0.65,
            };
          this.host.damage((w.echo ? 0.68 : m.damage) * (1 + 0.1 * this.phase), m.name);
        } else if (
          kind === "wave" &&
          chest.y < this.surface - 2.5 &&
          distance(chest, at) <= m.radius
        ) {
          this.exposed = 7;
          this.host.signal("expose", at);
        }
        if (kind === "fracture" && !w.echo) {
          // A mira original permanece fixa mesmo se o jogador sair da marca.
          this.warning = { ...w, yaw: (w.yaw ?? 0) + FRACTURE_STEP / 2, progress: 0, echo: true };
          this.age = 0;
          this.fired = false;
          this.host.signal("charge", this.origin);
          return;
        }
      }
    }
    if (this.age >= (kind === "bite" ? attackDuration : delay)) {
      this.move = undefined;
      this.biteAge = -1;
      this.recovery = kind === "wave" ? 0 : 2.3 - this.phase * 0.55;
    }
  }

  strike(
    from: Point,
    hit: { at: Point; critical: boolean },
    power: number,
    type: "basic" | "skill" | "ult",
    lethal = false,
  ) {
    const { at, critical } = hit;
    if (
      !this.fighting ||
      power <= 0 ||
      !Number.isFinite(power) ||
      distance(from, at) > REACH ||
      this.time - this.lastHit < 0.12 ||
      this.host.blocked(from, at)
    )
      return;
    this.lastHit = this.time;
    const base = type === "ult" ? 39000 : type === "skill" ? 8000 : 3100;
    const amount = Math.round(
      (base + power * 80) * (critical ? 1.65 : 1) * (this.exposed > 0 ? 4 : 1),
    );
    const damage = lethal && !this.practice ? this.hp : Math.min(this.hp, amount);
    const old = this.phase;
    const lastRecoil = this.recoil;
    this.hp -= damage;
    if (!this.hp) {
      // Preserva o último deslocamento do arpão ao iniciar a queda.
      const push = lastRecoil;
      this.origin.x -= Math.sin(this.yaw) * push;
      this.origin.z -= Math.cos(this.yaw) * push;
      this.origin.y += 0.32 * push;
      this.warning = null;
      this.locked = false;
      this.deathAge = 0;
      this.deathBite = this.biteAge;
      this.deathExposure = this.exposure;
      this.deathY = this.origin.y;
      this.host.signal("death", at);
    } else if (this.phase !== old) this.host.signal("phase", at);
    return { damage, critical, killed: !this.hp };
  }

  hud(p: Point): HudBoss {
    const w = this.warning;
    const depth = Math.max(0, this.surface - p.y - 1.1);
    const safe = w && !borealHit(w, p, this.surface);
    const m = w && moves[w.kind];
    const time = m && w ? (delayOf(w) * (1 - w.progress)).toFixed(1).replace(".", ",") : "";
    const cue =
      this.counter && w
        ? this.counter.kind === "harpoon"
          ? "Arpão preso · segure o ataque"
          : "Corrente rompida · subindo"
        : m && w
          ? m.name + " · " + (safe ? "A salvo" : w.echo ? "Troque de faixa" : m.hint) + " · " + time + " s"
          : "";
    const form = this.intro
      ? this.time < 4.5
        ? "O gelo está cedendo…"
        : "Entre na água e prepare-se para mergulhar"
      : this.exposed > 0
        ? "Olho exposto · dano ×4 · " + Math.ceil(this.exposed) + " s"
        : "Mire na cabeça · " + this.hp.toLocaleString("pt-BR") + " PV";
    return {
      name: LEVIATHAN,
      title: ["Leviatã do Eclipse", "Fome das Profundezas", "Última Maré"][this.phase],
      rank: "SSS+",
      hp: this.hp,
      max: ECLIPSE_HP,
      charging: true,
      strain: w?.progress ?? 0,
      dazed: false,
      cue,
      form: form + (depth > 1 ? " · " + Math.floor(depth) + " m" : ""),
    };
  }
}
