import * as THREE from "three";
import { beamHits, bodyDistance, facing, inArc } from "./combat-aim";
import type { Act, FormId, Basic } from "@/game/classes";
import type { Host } from "@/game/combat";
import type { Mob } from "@/game/horde";
import { haloAt, type Live } from "@/game/vfx";

/**
 * Os golpes que continuam depois do gesto: ondas, órbitas, minas, marcas,
 * correntes, muros, redemoinhos, iscas, sopros. `combat.ts` começa cada um e
 * pergunta a cada passo; o acerto em si é sempre o `strike` de lá, para que
 * raça, classe e estado valham igual em tudo.
 */

export type Src = { power: number; dom: boolean; ult: boolean; hue: number; fx: number; fz: number; pitch?: number; ax: number; ay?: number; az: number; target?: number; aimed: boolean; echo?: boolean; charged?: boolean };
export type Hit = { basic?: boolean; first?: boolean; ranged?: boolean; st?: Act["st"]; t?: number; knock?: number; heal?: number; k?: string; label?: string; up?: number; stT?: number; hue?: number };
type Spot = { x: number; z: number };

/** O que `Combat` empresta. */
export type Core = {
  h: Host;
  inside(x: number, z: number, r: number, dot: number, fx: number, fz: number): Mob[];
  strike(m: Mob, src: Src, mul: number, o: Hit, kx?: number, kz?: number): number;
  status(m: Mob, st: NonNullable<Act["st"]>, t: number | undefined, power: number): void;
  play(list: Act[], src: Src, from?: Spot): void;
  after(t: number, run: () => void): void;
  nearest(x: number, z: number, r: number, skip?: Set<number>): Mob | null;
  mend(amount: number, show?: boolean): void;
  petal(x: number, z: number): void;
  haste(k: number): void;
};

type Wave = { x: number; z: number; y: number; fx: number; fz: number; left: number; v: number; next: number; hits: Set<number>; a: Act; src: Src };
type Orbit = { t: number; age: number; a: Act; src: Src; cool: Map<number, number>; art: Live[] };
type Trap = { x: number; y: number; z: number; t: number; arm: number; a: Act; src: Src; art: Live[] };
type Mark = { m: Mob; t: number; sum: number; a: Act; src: Src; art: Live };
type Tether = { mobs: Mob[]; t: number; a: Act; src: Src; art: Live[] };
type Wall = { x: number; z: number; rx: number; rz: number; half: number; t: number; a: Act; src: Src; hits: Set<number> };
type Vortex = { x: number; y: number; z: number; fx: number; fz: number; t: number; tick: number; a: Act; src: Src };
type Hold = { t: number; tick: number; a: Act; src: Src; art?: Live; prey?: Mob };
type Flurry = { left: number; next: number; a: Act; src: Src; home: Spot; i: number };
type Grab = { m: Mob; t: number; fly: number; a: Act; src: Src };
type Lure = { x: number; y: number; z: number; t: number; a: Act; src: Src };
type Pet = { t: number; next: number; a: Act; src: Src; at: THREE.Vector3; go: Mob | null; u: number; art: Live | null };
type Bubble = { x: number; y: number; z: number; r: number; t: number; tick: number; a: Act; src: Src };
type Air = { m: Mob; y: number; v: number; src: Src };

const GRAVITY = 17;

/** Golpes comuns das formas emprestadas. */
export const FORMS: Record<FormId, Basic> = {
  fera: { clips: ["clawDrain", "crossCut", "axeWheel"], durs: [0.38, 0.36, 0.5], mul: [1, 1, 1.5], stam: [8, 8, 12], range: 2.7, arc: -0.1, look: "claw", st: "bleed" },
  urso: { clips: ["wideCut", "clawDrain", "maceSlam"], durs: [0.5, 0.48, 0.66], mul: [1.35, 1.35, 2.1], stam: [6, 6, 9], range: 3.1, arc: -0.1, look: "claw", st: "slow" },
  lich: { clips: ["staffHover", "boneRise", "sparkClap"], durs: [0.44, 0.44, 0.48], mul: [0.42, 0.42, 0.5], stam: [0], mana: 3, range: 11, arc: 0.4, shot: { shape: "skull", speed: 13, n: 3, s: 0.5, st: "curse" } },
};

export class Arts {
  private waves: Wave[] = [];
  private orbits: Orbit[] = [];
  private traps: Trap[] = [];
  private marks: Mark[] = [];
  private tethers: Tether[] = [];
  private walls: Wall[] = [];
  private vortices: Vortex[] = [];
  private breaths: Hold[] = [];
  private rays: Hold[] = [];
  private leeches: Hold[] = [];
  private whirls: Hold[] = [];
  private flurries: Flurry[] = [];
  private grabs: Grab[] = [];
  private lures: Lure[] = [];
  private pets: Pet[] = [];
  private bubbles: Bubble[] = [];
  private cages: { x: number; z: number; t: number; a: Act; src: Src; tick: number }[] = [];
  private airs: Air[] = [];
  private dead: { x: number; z: number; t: number }[] = [];
  private parry: { t: number; a: Act; src: Src } | null = null;
  private sharing = false;
  private turnOf = new Map<Act, number>();
  charm: { n: number; t: number; a: Act; src: Src } | null = null;
  form: { id: FormId; t: number } | null = null;
  spot: (Spot & { y: number; t: number; art: Live | null }) | null = null;

  constructor(private readonly c: Core) {}

  clear() {
    const { vfx } = this.c.h;
    const arts = [...this.orbits, ...this.traps, ...this.tethers].flatMap((o) => o.art);
    for (const l of [...arts, ...this.marks.map((m) => m.art), ...this.pets.map((p) => p.art), ...this.leeches.map((l) => l.art), this.spot?.art]) if (l) vfx.drop(l);
    for (const a of this.airs) a.m.air = 0;
    this.waves = [];
    this.orbits = [];
    this.traps = [];
    this.marks = [];
    this.tethers = [];
    this.walls = [];
    this.vortices = [];
    this.breaths = [];
    this.rays = [];
    this.leeches = [];
    this.whirls = [];
    this.flurries = [];
    this.grabs = [];
    this.lures = [];
    this.pets = [];
    this.bubbles = [];
    this.cages = [];
    this.airs = [];
    this.dead = [];
    this.parry = this.charm = this.form = this.spot = null;
    this.turnOf.clear();
  }

  /** Girando ou soprando o herói continua andando. */
  get glide() {
    return this.whirls.length ? 0.85 : this.breaths.length || this.leeches.length ? 0.5 : this.rays.length ? 0.25 : 0;
  }
  /** No meio de uma sequência de cortes o corpo some da tela dos monstros. */
  get busy() {
    return this.flurries.length > 0 || this.grabs.length > 0;
  }
  /** Onde os monstros acham que o herói está. */
  bait(x: number, z: number): { x: number; y: number; z: number } | null {
    let best: Lure | null = null;
    let bd = 13;
    for (const l of this.lures) {
      const d = Math.hypot(l.x - x, l.z - z);
      if (d < bd) {
        bd = d;
        best = l;
      }
    }
    return best;
  }
  aloft(m: Mob) {
    return (m.air ?? 0) > 0.25;
  }

  // ---- começar

  start(a: Act, src: Src, x: number, y: number, z: number, cx: number, cy: number, cz: number) {
    const { h } = this.c;
    const { p, vfx } = h;
    const hue = a.hue ?? src.hue;
    const n = a.n ?? 1;
    const t = a.t ?? 1;
    const { fx, fz } = src;
    switch (a.k) {
      case "guard":
        this.parry = { t, a, src };
        break;
      case "wave": {
        const base = Math.atan2(fx, fz) + (a.turn ?? 0);
        const round = n * (a.s ?? 0) > 6;
        for (let i = 0; i < n; i++) {
          const w = base + (round ? i : i - (n - 1) / 2) * (a.s ?? 0.3);
          this.waves.push({ x: x + Math.sin(w) * 0.7, z: z + Math.cos(w) * 0.7, y, fx: Math.sin(w), fz: Math.cos(w), left: a.d ?? 7, v: a.v ?? 13, next: 0, hits: new Set(), a, src });
        }
        break;
      }
      case "orbit": {
        for (const o of this.orbits.filter((q) => q.a.shape === a.shape)) this.endOrbit(o, false);
        this.orbits = this.orbits.filter((q) => q.a.shape !== a.shape);
        this.orbits.push({ t, age: 0, a, src, cool: new Map(), art: vfx.halo(a.shape ?? "orb", n, a.r ?? 1.8, hue, t + 0.1, a.v ?? 3, () => h.hero().group.position) });
        break;
      }
      case "trap":
        for (let i = 0; i < n; i++) {
          const w = Math.atan2(fx, fz) + (i - (n - 1) / 2) * (a.s ?? 0.6);
          const d = a.d ?? 0;
          const tx = x + Math.sin(w) * d;
          const tz = z + Math.cos(w) * d;
          const ty = h.floor(tx, tz, y);
          if (this.traps.length >= 6) this.traps.shift()!.art.forEach((l) => vfx.drop(l));
          const spin = { x: tx, y: ty + 0.22, z: tz, vx: 0, vy: 0, vz: 1 };
          this.traps.push({ x: tx, y: ty, z: tz, t, arm: 0.45, a, src, art: [vfx.glyph("eye", tx, ty, tz, a.r ?? 1.5, hue, t), vfx.prop(a.shape ?? "gear", hue, t, 1.1, () => spin)] });
          vfx.bursts.emit(tx, ty + 0.2, tz, { n: 8, color: hue, size: 0.16, speed: 1.6, up: 1, life: 0.4, spread: 0.2 });
        }
        break;
      case "mark": {
        const list = this.c.inside(cx, cz, a.r ?? 8, a.s ?? -1, fx, fz).sort((m, o) => Math.hypot(m.x - x, m.z - z) - Math.hypot(o.x - x, o.z - z)).slice(0, n);
        for (const m of list) {
          this.marks = this.marks.filter((k) => k.m !== m || k.a !== a || (vfx.drop(k.art), false));
          this.marks.push({ m, t, sum: 0, a, src, art: vfx.glyph(a.fatal ? "eye" : "mark", m.x, m.y, m.z, 0.65 + m.scale * 0.45, hue, t + 0.05, () => m) });
        }
        break;
      }
      case "tether": {
        const mobs = this.c.inside(x, z, a.r ?? 7, -1, fx, fz).sort((m, o) => Math.hypot(m.x - x, m.z - z) - Math.hypot(o.x - x, o.z - z)).slice(0, n);
        if (!mobs.length) break;
        const chest = (m: Mob) => {
          const v = new THREE.Vector3();
          return () => v.set(m.x, m.y + m.alt + (m.air ?? 0) + m.crown * m.scale * 0.5, m.z);
        };
        const art = mobs.map((m, i) => vfx.link(chest(m), mobs.length > 1 ? chest(mobs[(i + 1) % mobs.length]) : () => new THREE.Vector3(m.x, m.y, m.z), hue, t, 0.09));
        for (const m of mobs) this.c.strike(m, src, 0.35, { st: a.st, t: a.stT });
        this.tethers.push({ mobs, t, a, src, art });
        break;
      }
      case "wall":
        this.walls.push({ x: cx, z: cz, rx: fz, rz: -fx, half: a.r ?? 3, t, a, src, hits: new Set() });
        h.shake(0.2);
        break;
      case "vortex": {
        const v: Vortex = { x: cx, y: cy, z: cz, fx, fz, t, tick: 0.1, a, src };
        vfx.twister(cx, cy, cz, (a.r ?? 3) * 0.5, hue, t, () => v);
        this.vortices.push(v);
        break;
      }
      case "breath":
        this.breaths.push({ t, tick: 0, a, src });
        break;
      case "ray":
        this.rays.push({ t, tick: 0, a, src });
        break;
      case "leech": {
        const prey = this.aim(src, a.r ?? 9);
        if (!prey) break;
        const from = new THREE.Vector3();
        const to = new THREE.Vector3();
        const art = vfx.link(() => h.hero().muzzle(from), () => to.set(prey.x, prey.y + prey.alt + prey.crown * prey.scale * 0.5, prey.z), hue, t, 0.12, false);
        this.leeches.push({ t, tick: 0, a, src, art, prey });
        break;
      }
      case "whirl":
        this.whirls.push({ t, tick: 0, a, src });
        break;
      case "flurry":
        this.flurries.push({ left: n, next: 0, a, src, home: { x: p.x, z: p.z }, i: 0 });
        break;
      case "grab": {
        const m = this.c.inside(p.x, p.z, a.r ?? 3, 0, fx, fz).sort((q, o) => Math.hypot(q.x - p.x, q.z - p.z) - Math.hypot(o.x - p.x, o.z - p.z))[0];
        if (!m) break;
        this.c.strike(m, src, a.m ?? 1, {});
        // Boss e bicho pesado não saem do chão: o arremesso vira pancada ali mesmo.
        if (!m.alive || m.boss || m.poise > 0.6) this.c.play(a.then ?? [], src, m);
        else this.grabs.push({ m, t, fly: 0, a, src });
        break;
      }
      case "lure":
        this.lures.push({ x, y, z, t, a, src });
        break;
      case "charm":
        this.charm = { n, t, a, src };
        break;
      case "form":
        if (a.form) this.form = { id: a.form, t };
        break;
      case "spiral":
        for (let i = 0; i < n; i++)
          this.c.after((i / n) * t, () => {
            const w = Math.atan2(fx, fz) + i * 0.97;
            this.c.play([{ ...a, k: "bolt", n: 1, t: undefined }], { ...src, fx: Math.sin(w), fz: Math.cos(w), aimed: false });
          });
        break;
      case "shove":
        for (const m of this.c.inside(p.x, p.z, a.r ?? 4, a.s ?? 0, fx, fz)) {
          const out = (a.s ?? 0) <= -1;
          const l = Math.hypot(m.x - p.x, m.z - p.z) || 1;
          this.push(m, out ? (m.x - p.x) / l : fx, out ? (m.z - p.z) / l : fz, a.knock ?? 4, src, a.m ?? 1);
          this.c.strike(m, src, a.m ?? 1, { ...a, knock: 0 });
        }
        h.shake(0.16);
        break;
      case "clash": {
        const list = this.c.inside(p.x, p.z, a.r ?? 7, -1, fx, fz).slice(0, 7);
        const k = 1 + Math.max(0, list.length - 1) * 0.22;
        for (const m of list) {
          const firm = 1 - m.poise * 0.85;
          const gx = (cx - m.x) * firm;
          const gz = (cz - m.z) * firm;
          for (let i = 1; i <= 7; i++) this.c.after(i * 0.024, () => m.alive && h.pushMob(m, gx / 8, gz / 8));
        }
        this.c.after(0.19, () => {
          for (const m of list) if (m.alive) this.c.strike(m, src, (a.m ?? 1) * k, { ...a, knock: 0 }, m.x - cx, m.z - cz);
          vfx.bursts.emit(cx, cy + 1, cz, { n: 20, color: hue, size: 0.24, speed: 4, up: 2, life: 0.4, spread: 0.4 });
          h.shake(0.26);
          h.freezeFrame(0.06);
        });
        break;
      }
      case "bubble":
        this.bubbles.push({ x: cx, y: cy, z: cz, r: a.r ?? 4, t, tick: 0, a, src });
        break;
      case "cage":
        this.cages = [{ x, z, t, a, src, tick: 0 }];
        break;
      case "corpse": {
        const list = this.dead.filter((d) => Math.hypot(d.x - x, d.z - z) < (a.r ?? 12)).slice(-n);
        if (!list.length) {
          this.c.play(a.pick?.[0].acts ?? [], src);
          break;
        }
        this.dead = this.dead.filter((d) => !list.includes(d));
        list.forEach((d, i) => this.c.after(i * 0.12, () => {
          this.c.play(a.then ?? [], src, d);
          h.shake(0.2);
        }));
        break;
      }
      case "meteor":
        this.c.after(t, () => {
          for (const m of this.c.inside(cx, cz, a.r ?? 3, -1, fx, fz)) this.c.strike(m, src, a.m ?? 2, { ...a, t: a.stT, k: "pillar" }, m.x - cx, m.z - cz);
          vfx.land(a, cx, cy, cz, a.r ?? 3, Math.atan2(-fx, -fz), src.hue, h.hero());
          vfx.ring(cx, cy, cz, (a.r ?? 3) * 1.1, hue, 0.55);
          vfx.crack(cx, cy, cz, (a.r ?? 3) * 0.95, hue);
          vfx.flash(cx, cy, cz, hue, 1.6);
          vfx.bursts.emit(cx, cy + 0.3, cz, { n: 34, color: hue, size: 0.34, speed: (a.r ?? 3) * 2, up: 4.5, life: 0.8, spread: 0.8, fall: 6 });
          h.shake((a.r ?? 3) > 4 ? 0.5 : 0.28);
          h.audio.hit();
          if (a.then) this.c.play(a.then, src, { x: cx, z: cz });
        });
        break;
      case "familiar": {
        for (const o of this.pets) if (o.art) vfx.drop(o.art);
        const at = new THREE.Vector3(p.x, p.y + 3, p.z);
        const pet: Pet = { t, next: 0.5, a, src, at, go: null, u: 0, art: null };
        const last = at.clone();
        pet.art = vfx.prop(a.shape ?? "bird", hue, t, a.label === "nuvem" ? 2.4 : 1.5, () => {
          const v = { x: at.x, y: at.y, z: at.z, vx: at.x - last.x + 0.001, vy: (at.y - last.y) * 0.5, vz: at.z - last.z };
          last.copy(at);
          return v;
        });
        this.pets = [pet];
        break;
      }
      case "dice": {
        const list = a.pick ?? [];
        if (!list.length) break;
        const i = a.cycle ? (this.turnOf.get(a) ?? 0) % list.length : Math.floor(Math.random() * list.length);
        this.turnOf.set(a, i + 1);
        if (list[i].name) h.floatAt(p.x, p.y + 2.1, p.z, list[i].name.toLowerCase(), "#ffe7a3");
        this.c.play(list[i].acts, src);
        break;
      }
      case "zip": {
        const m = a.to === "foe" ? this.aim(src, a.r ?? 10) : null;
        const goal = m ?? (a.to === "anchor" ? this.spot : null);
        if (!goal) break;
        const dx = goal.x - p.x;
        const dz = goal.z - p.z;
        const l = Math.hypot(dx, dz);
        if (m) {
          const from = new THREE.Vector3(p.x, p.y + 1.1, p.z);
          vfx.link(() => from.set(p.x, p.y + 1.1, p.z), () => new THREE.Vector3(m.x, m.y + 0.9, m.z), hue, 0.35, 0.07);
        }
        if (l > 0.6) this.c.play([{ at: 0, k: "dash", d: Math.max(0.5, l - (m ? 1.2 : 0)), m: a.m, v: a.v ?? 28, pierce: true, hue }], { ...src, fx: dx / l, fz: dz / l, aimed: false });
        if (!m && this.spot?.art) vfx.drop(this.spot.art);
        if (!m) this.spot = null;
        break;
      }
      case "anchor":
        this.plant(p.x, p.y, p.z, hue, null);
        break;
      case "haste":
        this.c.haste(a.heal ?? 0.3);
        break;
      case "bloom":
        for (let i = 0; i < n; i++) this.c.petal(x + Math.sin(i * 1.257) * (a.r ?? 2.5), z + Math.cos(i * 1.257) * (a.r ?? 2.5));
        break;
    }
  }

  /** Marca o ponto para onde `zip` volta: a arma fincada ou o rastro do corpo. */
  plant(x: number, y: number, z: number, hue: number, shape: Act["shape"] | null) {
    const { vfx } = this.c.h;
    if (this.spot?.art) vfx.drop(this.spot.art);
    const pose = { x, y: y + 0.5, z, vx: 0.25, vy: -1, vz: 0.1 };
    this.spot = { x, y, z, t: 6, art: shape ? vfx.prop(shape, hue, 6, 1.2, () => pose) : vfx.glyph("sigil", x, y, z, 0.9, hue, 6) };
  }

  private aim(src: Src, r: number): Mob | null {
    const { p, mobs, canReach } = this.c.h;
    const from = { x: p.x, y: p.y + 1.1, z: p.z };
    const dir = facing(src);
    let best: Mob | null = null;
    let score = Infinity;
    for (const m of mobs) {
      if (!m.alive || m.team !== "wild" || !beamHits(from, dir, r, m) || !canReach(m)) continue;
      const d = bodyDistance(from,m);
      if (d > r) continue;
      if (m.id === src.target) return m;
      if (d < score) {
        score = d;
        best = m;
      }
    }
    return best;
  }

  /** Joga para cima. Peso ignora: boss não voa. */
  toss(m: Mob, up: number, src: Src) {
    const high = up * (1 - m.poise * 0.9);
    if (m.boss || high < 0.3) return;
    const v = Math.sqrt(2 * GRAVITY * high);
    const old = this.airs.find((o) => o.m === m);
    if (old) {
      old.v = Math.max(old.v, v * 0.8);
      return;
    }
    this.airs.push({ m, y: 0.02, v, src });
  }

  /** Empurra em passos curtos. Quem trava no caminho bateu em alguma coisa. */
  push(m: Mob, dx: number, dz: number, far: number, src: Src, mul: number) {
    const go = far * (1 - m.poise * 0.85);
    let hit = false;
    for (let i = 1; i <= 10; i++)
      this.c.after(i * 0.022, () => {
        if (!m.alive || hit) return;
        const x = m.x;
        const z = m.z;
        const step = (go / 10) * (1.45 - i * 0.082);
        this.c.h.pushMob(m, dx * step, dz * step);
        if (step < 0.1 || Math.hypot(m.x - x, m.z - z) > step * 0.4) return;
        hit = true;
        this.c.strike(m, src, mul * 0.6, { st: "stun", t: 1 });
        this.c.h.vfx.crack(m.x, m.y, m.z, 1.2, src.hue);
        this.c.h.shake(0.18);
      });
  }

  // ---- perguntas do combate

  /** O golpe caiu na guarda. Devolve true quando não dói nada. */
  parried(from: Mob | null): boolean {
    const g = this.parry;
    if (!g) return false;
    const { p, vfx, playClip, audio, shake, freezeFrame, floatAt } = this.c.h;
    this.parry = null;
    let { fx, fz } = g.src;
    if (from) {
      const l = Math.hypot(from.x - p.x, from.z - p.z) || 1;
      fx = (from.x - p.x) / l;
      fz = (from.z - p.z) / l;
      p.yaw = Math.atan2(-fx, -fz);
      this.c.status(from, "stun", 1.2, g.src.power);
    }
    p.invuln = Math.max(p.invuln, 0.6);
    vfx.spark(p.x + fx * 0.6, p.y + 1.1, p.z + fz * 0.6, 0xfff0c0, 3, 0.3);
    floatAt(p.x, p.y + 2, p.z, "aparou", "#ffe7a3");
    audio.lock();
    shake(0.2);
    freezeFrame(0.1);
    if (g.a.clip) playClip(g.a.clip, 0.6);
    this.c.after(0.16, () => this.c.play(g.a.then ?? [], { ...g.src, fx, fz, ax: from?.x ?? 0, az: from?.z ?? 0, aimed: from !== null }));
    return true;
  }

  /** Alguém acabou de sofrer `dealt`: marcas somam, correntes repassam. */
  felt(m: Mob, dealt: number) {
    if (this.sharing) return;
    for (const k of this.marks) if (k.m === m) k.sum += dealt;
    for (const c of this.tethers) {
      if (!c.mobs.includes(m)) continue;
      this.sharing = true;
      for (const o of c.mobs) if (o !== m && o.alive) this.c.h.hurtMob(o, dealt * (c.a.m ?? 0.4), 0, 0);
      this.sharing = false;
    }
  }

  /** Golpe comum que acertou: o encanto solta a parte dele. */
  struck(m: Mob) {
    const c = this.charm;
    if (!c) return;
    c.n--;
    if (c.n <= 0) this.charm = null;
    this.c.play(c.a.then ?? [], c.src, { x: m.x, z: m.z });
  }

  fell(m: Mob) {
    this.dead.push({ x: m.x, z: m.z, t: 14 });
    if (this.dead.length > 12) this.dead.shift();
    for (const k of this.marks) if (k.m === m && k.a.fatal) this.c.after(0.12, () => this.contagion(k));
  }

  private contagion(k: Mark) {
    const x = k.m.x;
    const z = k.m.z;
    this.c.play(k.a.then ?? [], k.src, { x, z });
    // A marca muda de corpo com o tempo que restava.
    const next = this.c.nearest(x, z, 6);
    if (!next || k.t < 0.5) return;
    const { vfx } = this.c.h;
    this.marks.push({ ...k, m: next, sum: 0, art: vfx.glyph("eye", next.x, next.y, next.z, 0.65 + next.scale * 0.45, k.src.hue, k.t, () => next) });
  }

  private endOrbit(o: Orbit, fly: boolean) {
    const { h } = this.c;
    const { p, vfx } = h;
    for (const l of o.art) vfx.drop(l);
    if (!fly || !o.a.home) return;
    const n = o.a.n ?? 1;
    for (let i = 0; i < n; i++) {
      const w = haloAt(o.age, i, n, o.a.v ?? 3);
      const at = { x: p.x + Math.sin(w) * (o.a.r ?? 1.8), z: p.z + Math.cos(w) * (o.a.r ?? 1.8) };
      this.c.after(i * 0.05, () => this.c.play([{ at: 0, k: "bolt", m: (o.a.m ?? 0.4) * 1.5, v: 17, shape: o.a.shape, home: true, st: o.a.st, hue: o.a.hue }], { ...o.src, fx: Math.sin(w), fz: Math.cos(w), aimed: false }, at));
    }
  }

  // ---- relógio

  step(dt: number) {
    const { h } = this.c;
    const { p, vfx } = h;
    if (this.charm && (this.charm.t -= dt) <= 0) this.charm = null;
    if (this.form && (this.form.t -= dt) <= 0) this.form = null;
    if (this.spot && (this.spot.t -= dt) <= 0) this.spot = null;
    for (const d of this.dead) d.t -= dt;
    if (this.dead.length && this.dead[0].t <= 0) this.dead.shift();

    if (this.parry) {
      const g = this.parry;
      g.t -= dt;
      h.eachShot((s) => {
        if (s.team !== "wild" || Math.hypot(s.x - p.x, s.z - p.z) > 1.9 || Math.abs(s.y - p.y - 1) > 1.6) return;
        // O tiro aparado volta para quem atirou.
        s.team = "ally";
        s.vx *= -1.3;
        s.vy *= -0.6;
        s.vz *= -1.3;
        s.homing = 0;
        s.life = Math.max(s.life, 1.4);
        s.dmg *= 2;
        vfx.spark(s.x, s.y, s.z, 0xfff0c0, 1.6, 0.2);
        this.c.after(0, () => this.parried(null));
      });
      // Ninguém mordeu: sai a versão curta, para o dom nunca ser jogado fora.
      if (this.parry === g && g.t <= 0) {
        this.parry = null;
        if (g.a.clip) h.playClip(g.a.clip, 0.55);
        this.c.after(0.14, () => this.c.play(g.a.then ?? [], { ...g.src, power: g.src.power * 0.45 }));
      }
    }

    this.waves = this.waves.filter((w) => {
      const go = w.v * dt;
      if (w.a.home) {
        const m = this.c.nearest(w.x, w.z, 6, w.hits);
        if (m) {
          const l = Math.hypot(m.x - w.x, m.z - w.z) || 1;
          const k = Math.min(1, dt * 6);
          w.fx += ((m.x - w.x) / l - w.fx) * k;
          w.fz += ((m.z - w.z) / l - w.fz) * k;
        }
      }
      w.x += w.fx * go;
      w.z += w.fz * go;
      w.left -= go;
      const y = h.floor(w.x, w.z, w.y + 0.6);
      if (Math.abs(y - w.y) > 1.6) return false;
      w.y = y;
      w.next -= go;
      const hue = w.a.hue ?? w.src.hue;
      if (w.next <= 0) {
        w.next = 1.15;
        vfx.spikes(w.x, y, w.z, (w.a.r ?? 1) * 0.72, hue, 0.55);
      }
      for (const m of this.c.inside(w.x, w.z, w.a.r ?? 1, -1, w.fx, w.fz)) {
        if (w.hits.has(m.id)) continue;
        w.hits.add(m.id);
        this.c.strike(m, w.src, w.a.m ?? 1, w.a, w.fx, w.fz);
      }
      return w.left > 0;
    });

    this.orbits = this.orbits.filter((o) => {
      o.t -= dt;
      o.age += dt;
      for (const [id, c] of o.cool) if (c <= dt) o.cool.delete(id);
        else o.cool.set(id, c - dt);
      for (const m of this.c.inside(p.x, p.z, (o.a.r ?? 1.8) + 0.35, -1, 0, 1)) {
        if (o.cool.has(m.id)) continue;
        o.cool.set(m.id, 0.55);
        this.c.strike(m, o.src, o.a.m ?? 0.3, { st: o.a.st }, m.x - p.x, m.z - p.z);
      }
      if (o.t > 0 && !p.dead) return true;
      this.endOrbit(o, !p.dead);
      return false;
    });

    this.traps = this.traps.filter((t) => {
      t.t -= dt;
      t.arm -= dt;
      if (t.t <= 0) return false;
      if (t.arm > 0 || !this.c.nearest(t.x, t.z, t.a.r ?? 1.5)) return true;
      for (const l of t.art) vfx.drop(l);
      this.c.play(t.a.then ?? [], t.src, t);
      h.shake(0.18);
      h.audio.hit();
      return false;
    });

    const due: Mark[] = [];
    this.marks = this.marks.filter((k) => {
      k.t -= dt;
      if (!k.m.alive) {
        vfx.drop(k.art);
        // O duelo vencido antes da hora também paga: a flor abre onde ele caiu.
        if (k.a.then && !k.a.fatal) this.c.play(k.a.then, k.src, { x: k.m.x, z: k.m.z });
        return false;
      }
      if (k.t > 0) return true;
      due.push(k);
      return false;
    });
    for (const k of due) {
      if (k.a.fatal) continue;
      const { m } = k;
      const yaw = Math.random() * 6.28;
      vfx.slash(m.x, m.y + (m.air ?? 0), m.z, yaw, 1.5 + m.scale * 0.5, k.a.hue ?? k.src.hue, k.a.look ?? "cross", false, 0.3);
      if (k.a.flat) this.c.strike(m, k.src, k.a.m ?? 1, { ...k.a, t: k.a.stT });
      else if (k.sum > 0) h.hurtMob(m, k.sum * (k.a.m ?? 0.4), 0, 0);
      if (k.a.then) this.c.play(k.a.then, k.src, { x: m.x, z: m.z });
      h.freezeFrame(0.03);
    }

    this.tethers = this.tethers.filter((c) => {
      c.t -= dt;
      const alive = c.mobs.filter((m) => m.alive);
      if (c.t > 0 && alive.length) {
        if (alive.length < c.mobs.length) {
          c.mobs.forEach((m, i) => {
            if (m.alive) return;
            vfx.stop(c.art[i]);
            const prev = (i + c.mobs.length - 1) % c.mobs.length;
            vfx.stop(c.art[prev]);
          });
          c.art = c.art.filter((_, i) => c.mobs[i].alive);
          c.mobs = alive;
        }
        return true;
      }
      for (const l of c.art) vfx.stop(l);
      return false;
    });

    this.walls = this.walls.filter((w) => {
      w.t -= dt;
      const across = (x: number, z: number) => (x - w.x) * -w.rz + (z - w.z) * w.rx;
      const along = (x: number, z: number) => (x - w.x) * w.rx + (z - w.z) * w.rz;
      for (const m of h.mobs) {
        if (!m.alive || m.team !== "wild") continue;
        const side = across(m.x, m.z);
        const thick = 0.6 + m.scale * 0.3;
        if (Math.abs(side) > thick || Math.abs(along(m.x, m.z)) > w.half + 0.3) continue;
        if (!w.hits.has(m.id)) {
          w.hits.add(m.id);
          this.c.strike(m, w.src, w.a.m ?? 0.6, w.a);
        }
        if (m.boss) {
          // Boss atravessa, mas o muro cobra o passo.
          m.slow = Math.max(m.slow, 1.2);
          continue;
        }
        const s = Math.sign(side) || 1;
        h.pushMob(m, -w.rz * s * (thick - Math.abs(side)), w.rx * s * (thick - Math.abs(side)));
      }
      h.eachShot((s) => {
        if (s.team !== "wild" || Math.abs(across(s.x, s.z)) > 0.55 || Math.abs(along(s.x, s.z)) > w.half + 0.4) return;
        s.life = 0;
        vfx.spark(s.x, s.y, s.z, w.src.hue, 1.2, 0.2);
      });
      return w.t > 0;
    });

    this.vortices = this.vortices.filter((v) => {
      v.t -= dt;
      const r = v.a.r ?? 3;
      const m = v.a.v ? this.c.nearest(v.x, v.z, 8) : null;
      if (m) {
        const l = Math.hypot(m.x - v.x, m.z - v.z) || 1;
        const k = Math.min(1, dt * 1.8);
        v.fx += ((m.x - v.x) / l - v.fx) * k;
        v.fz += ((m.z - v.z) / l - v.fz) * k;
      }
      const go = (v.a.v ?? 0) * dt;
      const y = h.floor(v.x + v.fx * go, v.z + v.fz * go, v.y + 0.6);
      if (Math.abs(y - v.y) < 1.6) {
        v.x += v.fx * go;
        v.z += v.fz * go;
        v.y = y;
      }
      v.tick -= dt;
      const beat = v.tick <= 0;
      if (beat) v.tick = 0.3;
      for (const o of this.c.inside(v.x, v.z, r, -1, 0, 1)) {
        const dx = v.x - o.x;
        const dz = v.z - o.z;
        const l = Math.hypot(dx, dz) || 1;
        const k = (1 - o.poise * 0.85) * dt;
        // Puxa para o meio e arrasta em volta.
        if (l > 0.5) h.pushMob(o, (dx / l) * 3.4 * k + (-dz / l) * 2.2 * k, (dz / l) * 3.4 * k + (dx / l) * 2.2 * k);
        if (beat) this.c.strike(o, v.src, v.a.m ?? 0.3, { st: v.a.st }, 0, 0);
      }
      if (v.t > 0) return true;
      if (v.a.then) this.c.play(v.a.then, v.src, v);
      return false;
    });

    this.breaths = this.breaths.filter((b) => {
      const r = b.a.r ?? 5;
      this.steer(b, r + 1, 2.4, dt);
      b.tick -= dt;
      if (b.tick <= 0) {
        b.tick = 0.15;
        const d = facing(b.src);
        for (const m of h.mobs) {
          if (m.alive && m.team === "wild" && inArc(p,b.src,r,b.a.s ?? .6,m) && h.canReach(m))
            this.c.strike(m,b.src,b.a.m ?? .25,{ st:b.a.st, ranged:true });
        }
        for (let i = 1; i <= 3; i++) {
          const dist = i * r * .28;
          vfx.bursts.emit(p.x + d.x * dist, p.y + .9 + d.y * dist, p.z + d.z * dist, { n: 3, color: b.a.hue ?? b.src.hue, size: 0.2 + i * 0.09, speed: 1.8, up: 1.2, life: 0.4, spread: i * 0.3 });
        }
      }
      b.t -= dt;
      return b.t > 0 && p.poseT > 0 && p.rollT <= 0;
    });

    this.rays = this.rays.filter((b) => {
      this.steer(b, b.a.r ?? 12, 1.5, dt);
      b.tick -= dt;
      if (b.tick <= 0) {
        b.tick = 0.13;
        this.c.play([{ at: 0, k: "beam", r: b.a.r, m: (b.a.m ?? 0.5) * 0.9, hue: b.a.hue }], { ...b.src, fx: -Math.sin(p.yaw), fz: -Math.cos(p.yaw) });
        h.shake(0.09);
      }
      b.t -= dt;
      return b.t > 0 && p.poseT > 0 && p.rollT <= 0;
    });

    this.leeches = this.leeches.filter((b) => {
      const m = b.prey!;
      b.t -= dt;
      const on = m.alive && p.poseT > 0 && p.rollT <= 0 && Math.hypot(m.x - p.x, m.z - p.z) < (b.a.r ?? 9) + 3;
      if (on) {
        p.yaw = Math.atan2(p.x - m.x, p.z - m.z);
        b.tick -= dt;
        if (b.tick <= 0) {
          b.tick = 0.2;
          this.c.strike(m, b.src, b.a.m ?? 0.3, { st: "slow", t: 0.6, heal: b.a.heal, ranged: true }, 0, 0);
          vfx.spark(p.x, p.y + 1.1, p.z, b.src.hue, 0.8, 0.2);
        }
      }
      if (on && b.t > 0) return true;
      if (b.art) vfx.stop(b.art);
      return false;
    });

    this.whirls = this.whirls.filter((b) => {
      b.tick -= dt;
      if (b.tick <= 0) {
        b.tick = 0.26;
        const hits = this.c.inside(p.x, p.z, b.a.r ?? 3, -1, 0, 1);
        hits.forEach((m) => this.c.strike(m, b.src, b.a.m ?? 0.4, { st: b.a.st, knock: 0.15 }, m.x - p.x, m.z - p.z));
        vfx.slash(p.x, p.y - 0.1 + Math.random() * 0.3, p.z, p.yaw + Math.random() * 6, b.a.r ?? 3, b.a.hue ?? b.src.hue, "spin", false, 0.3);
        if (hits.length) h.audio.hit();
      }
      b.t -= dt;
      return b.t > 0 && p.poseT > 0 && p.rollT <= 0;
    });

    this.flurries = this.flurries.filter((f) => {
      p.invuln = Math.max(p.invuln, 0.2);
      f.next -= dt;
      if (f.next > 0) return true;
      f.next = f.a.v ?? 0.09;
      const list = this.c.inside(f.home.x, f.home.z, f.a.r ?? 8, -1, 0, 1);
      if (f.left-- <= 0 || (!list.length && f.i > 3)) {
        if (f.a.back) this.hop(f.home.x, f.home.z);
        this.c.play(f.a.then ?? [], f.src);
        return false;
      }
      const m = list[f.i++ % Math.max(1, list.length)];
      const w = f.i * 2.4;
      if (m) {
        vfx.after(h.hero(), f.src.hue, 0.28);
        this.hop(m.x + Math.sin(w) * 1.2, m.z + Math.cos(w) * 1.2);
        p.yaw = Math.atan2(p.x - m.x, p.z - m.z);
        this.c.strike(m, f.src, f.a.m ?? 0.4, {}, m.x - p.x, m.z - p.z);
        vfx.slash(m.x, m.y, m.z, w, 1.5 + m.scale * 0.4, f.src.hue, f.i % 3 ? "cross" : "thrust", f.i % 2 === 0, 0.22);
        h.audio.hit();
      } else vfx.slash(p.x + Math.sin(w) * 1.6, p.y, p.z + Math.cos(w) * 1.6, w, 1.8, f.src.hue, "cross", f.i % 2 === 0, 0.24);
      return true;
    });

    this.grabs = this.grabs.filter((g) => {
      const { m } = g;
      if (!m.alive) {
        m.air = 0;
        return false;
      }
      m.stun = Math.max(m.stun, 0.3);
      if (g.fly <= 0) {
        g.t -= dt;
        m.air = Math.min(1.9, (m.air ?? 0) + dt * 9);
        h.pushMob(m, (p.x - Math.sin(p.yaw) * 0.35 - m.x) * Math.min(1, dt * 16), (p.z - Math.cos(p.yaw) * 0.35 - m.z) * Math.min(1, dt * 16));
        if (g.t <= 0) g.fly = 0.001;
        return true;
      }
      g.fly += dt;
      const u = Math.min(1, g.fly / 0.42);
      m.air = 1.9 * (1 - u * u);
      h.pushMob(m, (g.src.fx * (g.a.d ?? 6) * dt) / 0.42, (g.src.fz * (g.a.d ?? 6) * dt) / 0.42);
      if (u < 1) return true;
      m.air = 0;
      this.c.play(g.a.then ?? [], g.src, m);
      return false;
    });

    this.lures = this.lures.filter((l) => {
      l.t -= dt;
      if (l.t > 0) return true;
      if (l.a.then) this.c.play(l.a.then, l.src, l);
      return false;
    });

    for (const o of this.pets) this.fly(o, dt);
    this.pets = this.pets.filter((o) => o.t > 0);

    this.bubbles = this.bubbles.filter((b) => {
      b.t -= dt;
      b.tick -= dt;
      const beat = b.tick <= 0;
      if (beat) b.tick = 0.5;
      for (const m of this.c.inside(b.x, b.z, b.r, -1, 0, 1)) {
        m.slow = Math.max(m.slow, 0.3);
        // Quase parado: metade do tempo dele não passa.
        if (!m.boss) m.stun = Math.max(m.stun, Math.sin(b.t * 7) > 0 ? 0.06 : 0);
        if (beat) this.c.strike(m, b.src, b.a.m ?? 0.2, {}, 0, 0);
      }
      const hold = Math.exp(-dt * 7);
      h.eachShot((s) => {
        if (s.team !== "wild" || Math.hypot(s.x - b.x, s.z - b.z) > b.r || Math.abs(s.y - b.y) > b.r) return;
        s.vx *= hold;
        s.vy *= hold;
        s.vz *= hold;
        s.homing = 0;
      });
      return b.t > 0;
    });

    this.cages = this.cages.filter((c) => {
      c.t -= dt;
      const r = c.a.r ?? 6;
      for (const m of h.mobs) {
        if (!m.alive || m.team !== "wild" || m.boss) continue;
        const d = Math.hypot(m.x - c.x, m.z - c.z) || 1;
        const edge = 0.5 + m.scale * 0.3;
        if (Math.abs(d - r) > edge) continue;
        const s = d < r ? -1 : 1;
        h.pushMob(m, ((m.x - c.x) / d) * s * (edge - Math.abs(d - r)), ((m.z - c.z) / d) * s * (edge - Math.abs(d - r)));
        if (c.tick <= 0) this.c.strike(m, c.src, c.a.m ?? 0.3, { st: "slow", t: 1 }, c.x - m.x, c.z - m.z);
      }
      c.tick = c.tick <= 0 ? 0.6 : c.tick - dt;
      return c.t > 0;
    });

    this.airs = this.airs.filter((a) => {
      a.v -= GRAVITY * dt;
      a.y += a.v * dt;
      if (a.m.alive && a.y > 0) {
        a.m.air = a.y;
        a.m.stun = Math.max(a.m.stun, 0.12);
        return true;
      }
      a.m.air = 0;
      if (!a.m.alive) return false;
      vfx.ring(a.m.x, a.m.y, a.m.z, 1.1, 0xd8ccb0, 0.3);
      vfx.bursts.emit(a.m.x, a.m.y + 0.1, a.m.z, { n: 8, color: 0xcbb894, size: 0.2, speed: 2, up: 0.8, life: 0.4, spread: 0.3 });
      this.c.strike(a.m, a.src, 0.3, { st: "stun", t: 0.5 }, 0, 0);
      return false;
    });
  }

  /** Vira o herói devagar para o alvo mais à frente enquanto o golpe dura. */
  get attackPitch() {
    return this.rays[0]?.src.pitch ?? this.breaths[0]?.src.pitch;
  }

  private steer(b: Hold, r: number, rate: number, dt: number) {
    const { p, aim } = this.c.h;
    const next = aim(r);
    const off = Math.atan2(-next.fx, -next.fz) - p.yaw;
    const w = Math.atan2(Math.sin(off), Math.cos(off));
    p.yaw += Math.max(-rate * dt, Math.min(rate * dt, w));
    b.src.fx = -Math.sin(p.yaw);
    b.src.fz = -Math.cos(p.yaw);
    const pitch = b.src.pitch ?? 0;
    b.src.pitch = pitch + Math.max(-rate * dt, Math.min(rate * dt, next.pitch - pitch));
  }

  /** Leva o herói até lá sem atravessar parede. */
  private hop(x: number, z: number) {
    const { p, slide } = this.c.h;
    const dx = x - p.x;
    const dz = z - p.z;
    const n = Math.ceil(Math.hypot(dx, dz) / 0.3);
    for (let i = 0; i < n; i++) slide(dx / n, dz / n);
  }

  private fly(o: Pet, dt: number) {
    const { h } = this.c;
    const { p, vfx } = h;
    o.t -= p.dead ? 99 : dt;
    if (o.t <= 0 && o.art) vfx.drop(o.art);
    const cloud = o.a.label === "nuvem";
    const w = o.t * (cloud ? 0.9 : 2.1);
    const hx = p.x + Math.sin(w) * (cloud ? 0.5 : 1.7);
    const hy = p.y + (cloud ? 3.6 : 2.7) + Math.sin(w * 2.3) * 0.2;
    const hz = p.z + Math.cos(w) * (cloud ? 0.5 : 1.7);
    o.next -= dt;
    if (o.next <= 0 && !o.go) {
      const near = this.c.inside(p.x, p.z, o.a.r ?? 11, -1, 0, 1);
      const m = cloud ? near[Math.floor(Math.random() * near.length)] : this.c.nearest(p.x, p.z, o.a.r ?? 11);
      o.next = o.a.v ?? 1;
      if (m && cloud) {
        const top = new THREE.Vector3(o.at.x, o.at.y, o.at.z);
        vfx.bolt(top, new THREE.Vector3(m.x, m.y + m.alt + 0.5, m.z), o.src.hue, 0.15, 0.24);
        vfx.crack(m.x, m.y, m.z, 1, o.src.hue);
        this.c.strike(m, o.src, o.a.m ?? 0.5, { st: o.a.st, t: o.a.stT, ranged: true });
      } else if (m) {
        o.go = m;
        o.u = 0;
      }
    }
    if (o.go) {
      // Mergulha, crava e sobe de volta.
      const m = o.go;
      o.u += dt / 0.55;
      const k = Math.sin(Math.min(1, o.u) * Math.PI);
      const was = o.u - dt / 0.55;
      const ty = m.y + m.alt + m.crown * m.scale * 0.6;
      o.at.set(hx + (m.x - hx) * k, hy + (ty - hy) * k, hz + (m.z - hz) * k);
      if (was < 0.5 && o.u >= 0.5 && m.alive) {
        this.c.strike(m, o.src, o.a.m ?? 0.5, { st: o.a.st, t: o.a.stT, ranged: true }, m.x - p.x, m.z - p.z);
        vfx.slash(m.x, m.y + 0.2, m.z, Math.random() * 6, 1.3, o.src.hue, "claw", false, 0.2);
      }
      if (o.u >= 1) o.go = null;
      return;
    }
    const k = Math.min(1, dt * 7);
    o.at.x += (hx - o.at.x) * k;
    o.at.y += (hy - o.at.y) * k;
    o.at.z += (hz - o.at.z) * k;
  }
}
