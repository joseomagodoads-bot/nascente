import { SHELLS, mobDmg, type Rank } from "@/game/bestiary";
import type { BiomeId } from "@/game/content";
import type { FalseRuin } from "@/game/false-ruin";
import type { Mob } from "@/game/horde";
import { findPath, lineOfSight, stepFloor } from "@/game/monster-mind";
import type { Place } from "@/game/puppets";
import { SPAWN_X, SPAWN_Z, WATER, type World } from "@/game/world";

export const SWEEP_HALF = Math.PI * 0.39;
export const HIT_AT = 0.7;
export type Corruption = {
  phase: "idle" | "reveal" | "strike" | "sprint" | "hide" | "crouch" | "jump" | "fuse";
  progress: number;
  radius: number;
};
type Shell = (typeof SHELLS)[number];
type Terrain = Pick<World, "ruined" | "standY" | "floorY" | "solid" | "has" | "biomeId">;
type Mask = Pick<FalseRuin, "canPlace" | "show" | "hide" | "unfold" | "dispose">;
type Hero = Place & { dead: boolean; yaw: number };
type Effect = "reveal" | "strike" | "arm" | "step" | "hide" | "bounce" | "fuse" | "burst";
type Hooks = {
  spawn(kind: "mimico" | Shell, at: Place, rank?: Rank, level?: number): Mob;
  retire(m: Mob): void;
  damage(m: Mob, damage: number): void;
  effect(event: Effect, m: Mob): void;
  hint(text: string): void;
  seen(q: Place): boolean;
  lava(q: Place): boolean;
  random(): number;
};
type Hideout = { at: Place; form: number; count: number; hp?: number; rank?: Rank; level?: number };
type Runner = {
  m: Mob;
  count: number;
  form: number;
  route: Place[];
  anchor?: Place;
  state: "reveal" | "rush" | "strike" | "escape" | "hide";
  t: number;
  tries: number;
};
type Jumper = {
  m: Mob;
  from: Place;
  to: Place;
  duration: number;
  time: number;
  age: number;
  hops: number;
  h: number;
};

const dist = (a: Place, b: Place) => Math.hypot(a.x - b.x, a.z - b.z);
const camp = (q: Place) => Math.hypot(q.x - SPAWN_X, q.z - SPAWN_Z);
const point = ({ x, y, z }: Place) => ({ x, y, z });
const stop = (m: Mob) => Math.max(m.stun, m.daze, m.air || 0) > 0;
const aim = (m: Mob, q: Place) => {
  if (dist(m, q) > 0.001) m.face = m.yaw = Math.atan2(m.x - q.x, m.z - q.z);
};
const atAngle = (q: Place, angle: number, r: number) => ({
  x: Math.floor(q.x + Math.sin(angle) * r) + 0.5,
  z: Math.floor(q.z + Math.cos(angle) * r) + 0.5,
});
function setPose(m: Mob, phase: Corruption["phase"], progress = 0) {
  const c = (m.corruption ??= { phase, progress, radius: m.def.range });
  c.phase = phase;
  c.progress = Math.min(1, Math.max(0, progress));
}
export function shellFor(biome: BiomeId, roll: number): Shell {
  // A região favorece uma casca sem excluir as outras.
  if (roll < 0.52) {
    if (biome === "gelo" || biome === "brejoazul" || biome === "pantano") return SHELLS[1];
    if (biome === "prisma" || biome === "sagrado" || biome === "trevas") return SHELLS[3];
    if (biome === "pedral" || biome === "salinas" || biome === "floresta" || biome === "mata")
      return SHELLS[2];
    return SHELLS[0];
  }
  return SHELLS[Math.min(3, Math.floor((roll - 0.52) / 0.12))];
}

/** O limite do aviso no chão é também o limite do acerto. Portas, rocha e
 * diferença de altura protegem o jogador. A esquiva cabe ao combate do herói. */
export function reaches(world: Pick<World, "solid">, m: Mob, p: Place) {
  const c = m.corruption;
  if (!c || (c.phase !== "strike" && c.phase !== "fuse") || !m.alive || camp(p) < 10) return false;
  const d = dist(m, p);
  const sweep = c.phase === "strike";
  if (d > c.radius || Math.abs(p.y - m.y) > (sweep ? 2.65 : 2.15)) return false;
  if (
    sweep &&
    -(p.x - m.x) * Math.sin(m.face) - (p.z - m.z) * Math.cos(m.face) < d * Math.cos(SWEEP_HALF)
  )
    return false;
  return lineOfSight(
    world,
    { x: m.x, y: m.y + (sweep ? 1.45 : 0.7), z: m.z },
    { x: p.x, y: p.y + 1, z: p.z },
  );
}

/** Só um prédio pode estar vivo. Ao virar pedra sai da lista de alvos,
 * guardando a vida e a contagem de encontros independentemente do corpo reciclado. */
export class CorruptionWatch {
  private readonly world: Terrain;
  private readonly mask: Mask;
  private readonly on: Hooks;
  private readonly drill: boolean;
  private den?: Hideout;
  private runner?: Runner;
  private readonly pack: Jumper[] = [];
  private seek = 0;
  private packDelay = 10;
  private wave = 0;
  private reserve = 0;

  constructor(world: Terrain, mask: Mask, on: Hooks, drill = false) {
    this.world = world;
    this.mask = mask;
    this.on = on;
    this.drill = drill;
    if (drill) this.packDelay = Infinity;
  }

  private ground(x: number, z: number, y: number, max = 5): Place | undefined {
    const w = this.world;
    if (!w.has(x, z)) return;
    const f = w.standY(x, z);
    if (f === null || f < WATER || Math.abs(f - y) > max) return;
    const q = { x, y: f, z };
    if (camp(q) < 14 || this.on.lava(q)) return;
    return q;
  }

  private search(p: Hero) {
    // Em uma visita descartável os três locais ficam na mesma estrada.
    if (this.drill) {
      const at = { x: 626.5, y: 64, z: 424.5 };
      if (dist(p, at) > 6.6 && this.mask.show(at.x, at.y, at.z, 0)) {
        this.den = { at, form: 0, count: 0 };
        this.on.hint("Aproxime-se da casa no caminho.");
      }
      return;
    }
    const form = Math.floor(this.on.random() * 3);
    const start = p.yaw + Math.PI;
    for (let i = 0; i < 18; i++) {
      const angle =
        start + (i < 9 ? (this.on.random() - 0.5) * 1.4 : this.on.random() * Math.PI * 2);
      const { x, z } = atAngle(p, angle, 21 + this.on.random() * 18);
      const at = this.ground(x, z, p.y, 8);
      if (!at || (dist(at, p) < 28 && this.on.seen(at))) continue;
      if (this.mask.show(x, at.y, z, form)) {
        this.den = { at, form, count: 0 };
        return;
      }
    }
  }

  private reveal(p: Hero, den: Hideout) {
    this.mask.unfold(0.001);
    const m = this.on.spawn("mimico", den.at, den.rank, den.level);
    if (den.hp !== undefined) m.hp = Math.min(m.max, den.hp);
    aim(m, p);
    setPose(m, "reveal");
    this.runner = {
      m,
      form: den.form,
      count: den.count + 1,
      t: 0,
      state: "reveal",
      route: [],
      tries: 0,
    };
    this.den = undefined;
    this.on.effect("reveal", m);
  }

  private freeStep(q: Place, high: number) {
    if (q.y < WATER || camp(q) < 11 || !this.world.has(q.x, q.z) || this.on.lava(q)) return false;
    for (let i = 2; i < high; i++)
      if (this.world.solid(Math.floor(q.x), q.y + i, Math.floor(q.z))) return false;
    return true;
  }

  private route(m: Mob, dest: Place): Place[] {
    const high = Math.ceil(m.crown * m.scale);
    const cells = findPath(
      this.world,
      m.x,
      m.y,
      m.z,
      dest.x,
      dest.z,
      160,
      (q) => !this.freeStep(q, high),
    );
    const last = cells.at(-1);
    if (!last || Math.hypot(last.x - dest.x, last.z - dest.z) > 0.1) return [];
    const out: Place[] = [];
    let y = m.y;
    for (const cell of cells) {
      const f = stepFloor(this.world, cell.x, cell.z, y);
      if (f === null) return [];
      y = f;
      out.push({ ...cell, y });
    }
    return out;
  }

  private getAway(r: Runner, p: Hero) {
    const { m } = r;
    this.mask.hide();
    r.state = "escape";
    r.t = 0;
    r.tries++;
    r.route = [];
    const direction = Math.atan2(m.x - p.x, m.z - p.z);
    // Rotas curtas inteiras. Nenhum passo instantâneo atravessa uma parede.
    let paths = 0;
    for (let i = 0; i < 30 && paths < 3; i++) {
      const fixed = this.drill && i === 0 && r.count <= 2;
      const a = direction + (i % 2 ? -1 : 1) * (i / 30) * (r.tries > 1 ? 3.14 : 2.25);
      const { x, z } = fixed
        ? { x: 626.5, z: 424.5 - r.count * 18 }
        : atAngle(m, a, 12 + this.on.random() * 11);
      const dest = this.ground(x, z, m.y, 7);
      if (!dest || dist(dest, p) < 11 || !this.mask.canPlace(x, dest.y, z)) continue;
      paths++;
      r.route = this.route(m, dest);
      if (r.route.length) break;
    }
    if (r.route.length) {
      r.form = (r.form + (this.drill || this.on.random() < 0.5 ? 1 : 2)) % 3;
      aim(m, r.route[0]);
      setPose(m, "sprint");
    } else {
      setPose(m, "idle");
    }
  }

  private run(r: Runner, p: Hero, dt: number) {
    const { m } = r;
    if (!m.alive || dist(m, p) > 65 || Math.abs(p.y - m.y) > 24) {
      if (m.alive) this.on.retire(m);
      this.mask.hide();
      this.runner = undefined;
      this.seek = this.drill ? Infinity : 24;
      if (this.drill) this.packDelay = 1.8;
      return;
    }
    if (stop(m)) return;
    if (m.slow > 0) dt *= 0.58;
    const old = r.t;
    r.t += dt;
    if (r.state === "reveal") {
      const u = Math.min(1, r.t / 0.88);
      this.mask.unfold(u);
      setPose(m, "reveal", u);
      aim(m, p);
      if (u < 1) return;
      this.mask.hide();
      if (r.count === 1) this.getAway(r, p);
      else {
        r.state = "rush";
        r.t = 0;
        setPose(m, "sprint");
      }
    } else if (r.state === "rush") {
      aim(m, p);
      const gap = dist(m, p) - 3.6;
      if (gap > 0.1 && r.t < 0.34) {
        const d = Math.min(gap, dt * 11, 0.65);
        const x = m.x - Math.sin(m.face) * d,
          z = m.z - Math.cos(m.face) * d;
        const y = stepFloor(this.world, x, z, m.y);
        if (y !== null && this.freeStep({ x, y, z }, Math.ceil(m.crown * m.scale))) {
          m.x = x;
          m.y = y;
          m.z = z;
          return;
        }
      }
      r.state = "strike";
      r.t = 0;
      setPose(m, "strike");
      this.on.effect("arm", m);
    } else if (r.state === "strike") {
      const duration = 1.2;
      setPose(m, "strike", r.t / duration);
      if (old < duration * HIT_AT && r.t >= duration * HIT_AT) {
        this.on.effect("strike", m);
        if (reaches(this.world, m, p)) this.on.damage(m, mobDmg(m.def, m.rank, m.level));
      }
      if (r.t >= duration) this.getAway(r, p);
    } else if (r.state === "escape") {
      if (!r.route.length) {
        if (r.t < 0.32) return;
        if (r.tries < 8) this.getAway(r, p);
        else {
          // Encurralado: continua vulnerável, sem desaparecer na frente do herói.
          if (dist(m, p) > 20 && !this.on.seen(m)) {
            this.on.retire(m);
            this.runner = undefined;
            this.seek = 4;
          } else {
            r.t = -1;
            r.tries = 0;
          }
        }
        return;
      }
      const pace = r.count === 1 ? 14 : 23;
      let length = dt * pace;
      while (length > 0 && r.route.length) {
        const next = r.route[0],
          d = dist(m, next);
        if (d > 1.8) {
          this.getAway(r, p);
          return;
        }
        aim(m, next);
        const f = d > 0 ? Math.min(1, length / d) : 1;
        m.x += (next.x - m.x) * f;
        m.z += (next.z - m.z) * f;
        if (Math.floor(m.x) === Math.floor(next.x) && Math.floor(m.z) === Math.floor(next.z))
          m.y = next.y;
        length -= d;
        if (f === 1) r.route.shift();
      }
      setPose(m, "sprint", r.t % 1);
      if (Math.floor(old * 7) !== Math.floor(r.t * 7)) this.on.effect("step", m);
      if (!r.route.length) {
        if (dist(m, p) < 8.5 || !this.mask.show(m.x, m.y, m.z, r.form)) return this.getAway(r, p);
        this.mask.unfold(1);
        r.anchor = point(m);
        r.state = "hide";
        r.t = 0;
        setPose(m, "hide");
        this.on.effect("hide", m);
      }
    } else {
      if (dist(p, m) < 6.7 || !r.anchor || dist(m, r.anchor) > 0.4 || m.y !== r.anchor.y) return this.getAway(r, p);
      const u = Math.min(1, r.t / 0.64);
      setPose(m, "hide", u);
      this.mask.unfold(1 - u);
      if (u >= 1) {
        this.den = {
          at: r.anchor,
          form: r.form,
          count: r.count,
          hp: m.hp,
          rank: m.rank,
          level: m.level,
        };
        this.on.retire(m);
        this.runner = undefined;
        if (this.drill && r.count === 1)
          this.on.hint("Siga até a torre. Role quando os braços se abrirem.");
        if (r.count === 2) this.packDelay = this.drill ? 1.45 : Math.max(this.packDelay, 3);
      }
    }
  }

  private spawnPack(p: Hero) {
    const count = this.drill ? 2 : this.on.random() < 0.65 ? 2 : 3;
    const base = p.yaw + Math.PI;
    for (let i = 0; i < 26 && this.pack.length < count; i++) {
      const n = this.pack.length;
      const angle =
        base +
        (this.drill && i < 2
          ? i
            ? -0.32
            : 0.32
          : (this.on.random() - 0.5) * (i < 12 ? 2.7 : 6.28));
      const { x, z } = atAngle(p, angle, this.drill ? 10 + n * 1.5 : 12 + this.on.random() * 6);
      const q = this.ground(x, z, p.y, 3);
      if (
        !q ||
        this.pack.some((j) => dist(j.m, q) < 2.2) ||
        (this.den && dist(this.den.at, q) < 5.5)
      )
        continue;
      if (!lineOfSight(this.world, { ...q, y: q.y + 0.9 }, { ...point(p), y: p.y + 1.2 })) continue;
      const kind = this.drill
        ? SHELLS[(this.wave * 2 + n) % 4]
        : shellFor(this.world.biomeId(x, z), this.on.random());
      const m = this.on.spawn(kind, q);
      aim(m, p);
      setPose(m, "crouch");
      this.pack.push({
        m,
        from: q,
        to: q,
        duration: 0.42 + n * 0.45,
        time: 0,
        age: 0,
        hops: 0,
        h: 0,
      });
    }
    if (this.pack.length) {
      this.wave++;
      if (this.drill) this.on.hint("Saltadores à frente. Saia do círculo ou acerte o núcleo.");
    }
    this.packDelay = this.pack.length ? (this.drill ? 4 : 17 + this.on.random() * 15) : 1.2;
  }

  private leap(j: Jumper, p: Hero) {
    const { m } = j;
    const a = Math.atan2(p.x - m.x, p.z - m.z);
    const span = m.kind === "saltadorMinerio" ? 3.2 : m.kind === "saltadorCristal" ? 4.7 : 4.1;
    for (const turn of [0, 0.42, -0.42, 0.88, -0.88, 1.6, -1.6]) {
      const d = Math.min(span, Math.max(0.8, dist(m, p) - 0.65));
      const x = m.x + Math.sin(a + turn) * d,
        z = m.z + Math.cos(a + turn) * d;
      const q = this.ground(x, z, m.y, 2);
      if (!q || this.pack.some((other) => other !== j && dist(other.to, q) < 0.8)) continue;
      const h = 1.35 + 0.14 * d;
      let safe = true;
      for (let k = 1; k <= 16; k++) {
        const t = k / 16,
          ix = Math.floor(m.x + (x - m.x) * t),
          iz = Math.floor(m.z + (z - m.z) * t);
        const y = m.y + (q.y - m.y) * t + 4 * h * t * (1 - t);
        if (
          this.world.solid(ix, Math.floor(y), iz) ||
          this.world.solid(ix, Math.floor(y + 0.96), iz)
        ) {
          safe = false;
          break;
        }
      }
      if (!safe) continue;
      j.from = point(m);
      j.to = q;
      j.h = h;
      j.duration = 0.43 + d * 0.047;
      j.time = 0;
      j.hops++;
      aim(m, q);
      setPose(m, "jump");
      this.on.effect("bounce", m);
      return;
    }
    j.time = 0;
    j.duration = 0.42;
  }

  private hop(j: Jumper, p: Hero, dt: number) {
    const { m } = j;
    if (!m.alive || dist(m, p) > 38 || Math.abs(m.y - p.y) > 14 || (j.age += dt) > 23) return false;
    if (stop(m)) return true;
    const c = m.corruption!;
    j.time += dt * (m.slow > 0 ? 0.64 : 1);
    const t = Math.min(1, j.time / j.duration);
    c.progress = t;
    if (c.phase === "jump") {
      m.x = j.from.x + (j.to.x - j.from.x) * t;
      m.y = j.from.y + (j.to.y - j.from.y) * t;
      m.z = j.from.z + (j.to.z - j.from.z) * t;
      m.alt = 4 * j.h * t * (1 - t);
      if (t === 1) {
        j.time = 0;
        if (dist(m, p) < m.def.range * 0.81 || j.hops >= 6) {
          j.duration = m.kind === "saltadorMinerio" ? 1.25 : m.kind === "saltadorCristal" ? 0.8 : 1;
          setPose(m, "fuse");
          this.on.effect("fuse", m);
        } else {
          j.duration = 0.22;
          setPose(m, "crouch");
        }
      }
    } else if (c.phase === "fuse" && t === 1) {
      this.on.effect("burst", m);
      if (reaches(this.world, m, p)) this.on.damage(m, mobDmg(m.def, m.rank, m.level));
      return false;
    } else if (c.phase === "crouch" && t === 1) this.leap(j, p);
    return true;
  }

  private clear() {
    if (this.runner?.m.alive) this.on.retire(this.runner.m);
    for (const { m } of this.pack) if (m.alive) this.on.retire(m);
    this.pack.length = 0;
    this.den = this.runner = undefined;
    this.mask.hide();
  }

  /** O fantoche tem prioridade sobre novos encontros. Uma perseguição
   * iniciada segura a cena só até o último salto ou o próximo disfarce. */
  step(dt: number, p: Hero, sceneBusy: boolean) {
    if (!this.world.ruined) return false;
    if (p.dead || camp(p) < 10 || sceneBusy) {
      if (this.runner || this.pack.length || p.dead) this.clear();
      if (this.den && dist(this.den.at, p) < 7) this.clear();
      return false;
    }
    this.seek -= dt;
    if (this.reserve > 0) this.reserve -= dt;
    if (this.runner) {
      this.run(this.runner, p, dt);
      this.reserve = 0.65;
      return true;
    }
    if (this.den && dist(this.den.at, p) > 70) {
      this.mask.hide();
      this.den = undefined;
    }
    if (this.pack.length) {
      for (let i = this.pack.length - 1; i >= 0; i--) {
        const j = this.pack[i];
        if (!p.dead && this.hop(j, p, dt)) continue;
        if (j.m.alive) this.on.retire(j.m);
        this.pack.splice(i, 1);
      }
      this.reserve = 0.55;
      return true;
    }
    if (
      this.den &&
      dist(this.den.at, p) <= 6.6 &&
      p.y >= this.den.at.y - 3 &&
      p.y <= this.den.at.y + 10
    ) {
      this.reveal(p, this.den);
      return true;
    }
    if (!this.den && this.seek <= 0 && camp(p) > 15) {
      this.seek = this.drill ? 0.25 : 0.85;
      this.search(p);
    }
    if (camp(p) > 18 && (this.packDelay -= dt) <= 0 && (!this.den || dist(this.den.at, p) > 11))
      this.spawnPack(p);
    return this.reserve > 0;
  }

  dispose() {
    this.clear();
    this.mask.dispose();
  }
}
