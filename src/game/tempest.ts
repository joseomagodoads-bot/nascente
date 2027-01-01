import { BOSS_BY_KIND } from "./bestiary";
import { SKY_CEILING } from "./flight";

export type Point = { x: number; y: number; z: number };
export const DRAGON = "Canglong";
export const DRAGON_HP = 100 * Math.max(...Object.values(BOSS_BY_KIND).map((b) => b.hp));
export const CLOUD_GATE = 134;
export const REACH = 110;
const MIN_HEAD = 149;
const MAX_HEAD = SKY_CEILING - 3;
const LINK = 1.6;
const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const towards = (a: Point, b: Point, u: number) => ({
  x: a.x + (b.x - a.x) * u,
  y: a.y + (b.y - a.y) * u,
  z: a.z + (b.z - a.z) * u,
});
const center = (p: Point) => ({ x: p.x, y: p.y + 1.1, z: p.z });
const random = (seed: number, n: number) => {
  let x = (seed ^ Math.imul(n, 0x9e3779b1)) | 0;
  x = Math.imul(x ^ (x >>> 16), 0x21f0aaad);
  x = Math.imul(x ^ (x >>> 15), 0x735a2d97);
  return ((x ^ (x >>> 15)) >>> 0) / 4294967296;
};

// Mesmo relógio de sky-clock. A janela das 18h48 atravessa a meia-noite.
// Um único sorteio por semente e frente, independente do FPS e de recarregar.
export function forecast(seed: number, day: number, hour: number, practice = false) {
  const seconds = 1024 * day + hour * 20 + 40 * clamp(hour - 5.2, 0, 13.6);
  const id = Math.floor((seconds + 104) / 256);
  const age = seconds + 104 - id * 256;
  const night = id % 4 === 0 && age < 208;
  const blood = night && (practice || id % 32 === 4);
  const start = blood ? 0 : 10 + random(seed, id * 7 + 1) * 31;
  const duration = blood ? 208 : 125 + random(seed, id * 7 + 2) * 63;
  const roll = random(seed, id * 7 + 3);
  const wet = blood || roll < 0.81;
  const thunder = blood || roll < 0.49;
  const weight = wet ? clamp(Math.min(age - start, start + duration - age) / 8) : 0;
  const storm = thunder ? weight : 0;
  return {
    id,
    rain: weight * (thunder ? 1 : 0.54),
    storm,
    blood: blood ? clamp(Math.min(age, 208 - age) / 5) : 0,
    dragon: storm > 0.58 && (practice || random(seed, id * 7 + 4) < (blood ? 0.7 : 0.3)),
  };
}

export type TempestSave = {
  id: number;
  hp: number;
  practice?: boolean;
  head?: Point;
  heading?: number;
  hunting?: boolean;
  locked?: boolean;
  phase?: number;
};
export const STORM_ULTIMATE = "Firmamento Partido";
export const STORM_HALF_HEIGHT = 4.8;
export type AttackName = "Presa celeste" | "Coroa de raios" | "Sopro do trovão" | typeof STORM_ULTIMATE;
export type Spell = {
  name: AttackName;
  marks: Point[];
  radius: number;
  left: number;
  duration: number;
};
export type Arc = {
  from: Point;
  to: Point;
  life: number;
  max: number;
  kind: "hero" | "strike" | "death";
};
type Sound = "" | "roar" | "strike" | "death" | "shot";
type Pilot = Point & { dead: boolean; flying: boolean; blocked: boolean; yaw: number };
type Callbacks = {
  message: (text: string) => void;
  damage: (move: AttackName, scale: number) => void;
};

export function separation(p: Point, a: Point, b: Point) {
  const x = b.x - a.x,
    y = b.y - a.y,
    z = b.z - a.z;
  const u = clamp(
    ((p.x - a.x) * x + (p.y - a.y) * y + (p.z - a.z) * z) / (x * x + y * y + z * z || 1),
  );
  return distance(p, towards(a, b, u));
}

/** O sopro atravessa o segmento inteiro, a ultimate corta um andar inteiro
 * das nuvens. As outras magias explodem nas esferas
 * marcadas. O ponto de impacto fica congelado desde o primeiro aviso. */
export function insideSpell(move: Spell, mouth: Point, p: Point) {
  if (move.name === STORM_ULTIMATE) {
    const q = move.marks[0];
    return Math.abs(p.y - q.y) <= STORM_HALF_HEIGHT && Math.hypot(p.x - q.x, p.z - q.z) <= move.radius;
  }
  return move.marks.some(
    (m) =>
      (move.name === "Sopro do trovão" ? separation(p, mouth, m) : distance(p, m)) <= move.radius,
  );
}

/** Raio da mira contra cada articulação. A assistência cresce até 1,6 bloco.
 * Uma volta da cauda diante da cabeça também intercepta o feixe. */
export function aimJoint(path: readonly Point[], eye: Point, dir: Point) {
  let nearest = REACH,
    joint = -1;
  for (let i = 0; i < path.length; i++) {
    const a = path[i],
      x = a.x - eye.x,
      y = a.y - eye.y,
      z = a.z - eye.z;
    const depth = x * dir.x + y * dir.y + z * dir.z;
    if (depth <= 0 || depth > REACH + 5) continue;
    const radius =
      (i === 0 ? 2.35 : i < 28 ? 1.65 : 1.65 - (i - 28) * 0.135) + Math.min(1.6, depth * 0.022);
    const d = radius * radius - (x * x + y * y + z * z - depth * depth);
    if (d < 0) continue;
    const edge = depth - Math.sqrt(d);
    if (edge < nearest) {
      nearest = edge;
      joint = i;
    }
  }
  return joint;
}

export class Tempest {
  readonly path: Point[] = [];
  readonly arcs: Arc[] = [];
  rain = 0;
  storm = 0;
  blood = 0;
  flash = 0;
  hp = DRAGON_HP;
  practice = false;
  hunting = false;
  locked = false;
  spell?: Spell;
  sound: Sound = "";
  private id = -1;
  private phase = 0;
  private heading = 0;
  private nextFlash = 2;
  private interval = 2;
  private sequence = 0;
  private retreat = 0;
  private readonly seed: number;
  private readonly on: Callbacks;
  constructor(seed: number, on: Callbacks, saved?: TempestSave, owner = false) {
    this.seed = seed;
    this.on = on;
    if (
      !saved ||
      !Number.isInteger(saved.id) ||
      !Number.isFinite(saved.hp) ||
      (saved.practice && !owner)
    )
      return;
    this.id = saved.id;
    this.hp = clamp(saved.hp, 0, DRAGON_HP);
    this.practice = !!saved.practice;
    const h = saved.head;
    if (h && [h.x, h.y, h.z, saved.heading, saved.phase].every(Number.isFinite) && this.hp > 0) {
      this.phase = saved.phase!;
      this.spawn({ x: h.x, y: clamp(h.y, MIN_HEAD, MAX_HEAD), z: h.z }, saved.heading!);
      this.hunting = !!saved.hunting;
      this.locked = this.hunting && saved.locked !== false;
    }
  }
  save(): TempestSave {
    return {
      id: this.id,
      hp: this.hp,
      practice: this.practice,
      head: this.head && { ...this.head },
      heading: this.heading,
      hunting: this.hunting,
      locked: this.locked,
      phase: this.phase,
    };
  }
  get head(): Point | undefined {
    return this.path[0];
  }
  get mouth() {
    return towards(this.path[0], this.path[1], -2.7 / LINK);
  }
  get charge() {
    return this.spell ? 1 - clamp(this.spell.left / this.spell.duration) : 0;
  }
  get furious() {
    return this.hp < DRAGON_HP * 0.5;
  }
  get lift() {
    return !!this.head && this.hp > 0;
  }
  get label() {
    return this.blood > 0
      ? "Lua de Sangue"
      : this.storm > 0
        ? "Tempestade"
        : this.rain > 0
          ? "Chuva"
          : "";
  }
  range(p: Point) {
    return this.head ? distance(this.head, p) : 999;
  }
  private spawn(h: Point, yaw: number) {
    this.heading = yaw;
    this.path.length = 0;
    for (let i = 0; i < 37; i++)
      this.path.push({
        x: h.x - Math.cos(yaw) * LINK * i,
        y: h.y,
        z: h.z - Math.sin(yaw) * LINK * i,
      });
  }
  private calm() {
    this.hunting = this.locked = false;
    this.retreat = 0;
    this.spell = undefined;
    this.interval = 2;
  }
  summon(day: number, hour: number) {
    this.calm();
    this.path.length = this.arcs.length = 0;
    this.id = forecast(this.seed, day, hour).id;
    this.hp = DRAGON_HP;
    this.phase = this.sequence = this.flash = 0;
    this.sound = "";
    this.practice = true;
    this.nextFlash = 1.35;
  }
  private arc(from: Point, to: Point, kind: Arc["kind"], max: number) {
    this.arcs.push({ from: { ...from }, to: { ...to }, life: max, max, kind });
  }
  private move(dt: number, p: Pilot) {
    const h = this.head!;
    const t = this.phase;
    // Em cruzeiro o dragão faz passagens largas, levado pelo tempo e pelo vento.
    // Em combate dá voltas no jogador e acelera quando este tenta ganhar distância.
    const a = t * (this.hunting ? 0.57 : 0.21);
    const radius = this.hunting ? 29 + 11 * Math.sin(t * 0.89) : 62 + 13 * Math.sin(t * 0.4);
    // Ao encurtar a distância, abre a curva pela tangente em vez de cruzar
    // o corpo do jogador e inverter a câmera travada.
    const rx = h.x - p.x,
      rz = h.z - p.z;
    const gap = Math.hypot(rx, rz);
    const peel = this.hunting ? clamp((32 - gap) / 18) : 0;
    const side = peel / Math.max(gap, 0.01);
    const dx = Math.cos(a) * radius - rx + (rx * 70 - rz * 45) * side,
      dz = Math.sin(a) * radius - rz + (rz * 70 + rx * 45) * side;
    const yaw = Math.atan2(dz, dx) + 0.16 * Math.sin(t * 1.84);
    const range = this.range(p);
    const chase = this.hunting ? clamp((range - 40) / 36) : 0;
    const turn = this.hunting ? 1.68 + chase + peel * 2.8 : 0.55;
    this.heading += clamp(
      Math.atan2(Math.sin(yaw - this.heading), Math.cos(yaw - this.heading)),
      -turn * dt,
      turn * dt,
    );
    const speed = this.hunting
      ? clamp(18 + (range - 39) * 0.48 + 10 * chase + peel * 16, 15, 54)
      : clamp(Math.hypot(dx, dz) * 0.37, 12, 27);
    // Acompanha a subida de combate (96 m/s) com atraso. O disparo em voo
    // livre ainda permite escapar tanto na vertical quanto na horizontal.
    const alt = this.hunting
      ? clamp(p.y + 6 + Math.sin(t * 0.77) * 10, MIN_HEAD, MAX_HEAD)
      : 161 + Math.sin(t * 0.5) * 11;
    const lift = this.hunting ? 120 : 29;
    const rise = clamp(
      (alt - h.y) * Math.min(1, dt * (this.hunting ? 5 : 2)),
      -lift * dt,
      lift * dt,
    );
    // Mesmo num mergulho com poucos quadros, a cabeça nunca salta um elo.
    const travel = speed * dt;
    const steps = Math.max(1, Math.ceil(Math.hypot(travel, rise) / (LINK * 0.75)));
    const mx = (Math.cos(this.heading) * travel) / steps,
      mz = (Math.sin(this.heading) * travel) / steps;
    for (let step = 0; step < steps; step++) {
      h.x += mx;
      h.y += rise / steps;
      h.z += mz;
      this.followHead();
    }
  }
  private followHead() {
    for (let i = 1; i < this.path.length; i++) {
      const prev = this.path[i - 1],
        n = this.path[i],
        k = LINK / (distance(prev, n) || 1);
      n.x = prev.x + (n.x - prev.x) * k;
      n.y = prev.y + (n.y - prev.y) * k;
      n.z = prev.z + (n.z - prev.z) * k;
    }
  }
  private mark(p: Pilot) {
    const n = this.sequence++ % 4;
    if (n === 3) {
      const duration = this.furious ? 2.24 : 2.72;
      this.spell = { name: STORM_ULTIMATE, marks: [center(p)], duration, left: duration, radius: 24 };
      this.on.message("Ultimate · Firmamento Partido · suba ou mergulhe");
      this.sound = "roar";
      return;
    }
    const name: AttackName = ["Presa celeste", "Coroa de raios", "Sopro do trovão"][
      n
    ] as AttackName;
    const marks = [center(p)];
    if (n === 1) {
      const count = this.furious ? 8 : 5;
      for (let i = 0; i < count; i++) {
        const a = (i * Math.PI * 2) / count + this.phase;
        marks.push({ x: p.x + Math.cos(a) * 9, y: p.y + 1.1, z: p.z + Math.sin(a) * 9 });
      }
    }
    const duration =
      [1.65, 2.1, 1.8][n] * (this.furious ? 0.82 : 1) * (this.blood > 0.1 ? 0.93 : 1);
    this.spell = { name, marks, duration, left: duration, radius: [4.2, 3.55, 3.9][n] };
  }
  private strike(p: Pilot, spell: Spell) {
    const origin = this.mouth;
    const breath = spell.name === "Sopro do trovão";
    for (const m of spell.marks) {
      if (spell.name === STORM_ULTIMATE) {
        for (let i = 0; i < 8; i++) {
          const a = i * Math.PI / 4;
          this.arc(m, { x: m.x + spell.radius * Math.cos(a), y: m.y, z: m.z + spell.radius * Math.sin(a) }, "strike", 0.62);
        }
      } else if (breath) this.arc(origin, m, "strike", 0.42);
      else this.arc({ ...m, y: m.y + 47 }, m, "strike", 0.34);
    }
    this.sound = "strike";
    this.spell = undefined;
    this.interval = (this.furious ? 1.2 : 2.05) * (this.blood > 0.1 ? 0.8 : 1);
    if (insideSpell(spell, origin, center(p)))
      this.on.damage(spell.name, spell.name === STORM_ULTIMATE ? 0.98 : breath ? 0.78 : spell.marks.length > 1 ? 0.47 : 0.58);
  }
  step(dt: number, day: number, hour: number, p: Pilot) {
    if (dt <= 0) return;
    for (let i = this.arcs.length - 1; i >= 0; i--)
      if ((this.arcs[i].life -= dt) <= 0) this.arcs.splice(i, 1);
    if (this.hunting && (p.dead || p.blocked || !p.flying || p.y < 112 || this.range(p) > 200)) {
      this.calm();
      if (!p.dead && !p.blocked) this.on.message("Você escapou de Canglong");
    }
    let f = forecast(this.seed, day, hour, this.practice);
    if (this.practice && this.id !== f.id) f = forecast(this.seed, day, hour);
    // O duelo mantém a frente ativa até a fuga ou vitória. Nunca encerra a luta
    // só porque o relógio chegou ao fim da chuva.
    if (!this.hunting && this.id !== f.id) {
      this.hp = DRAGON_HP;
      this.id = f.id;
      this.practice = false;
      this.phase = this.sequence = this.path.length = 0;
    }
    this.rain = this.hunting ? 1 : f.rain;
    this.storm = this.hunting ? 1 : f.storm;
    if (!this.blood && f.blood) this.on.message("Lua de Sangue · os trovões estão mais fortes");
    this.blood = f.blood;
    this.flash = Math.max(0, this.flash - dt / 0.45);
    if (this.storm > 0.4 && (this.nextFlash -= dt) <= 0) {
      this.flash = 1;
      this.nextFlash = 4.25 + random(this.seed, this.id * 300 + Math.round(this.phase)) * 5;
    }
    if (!this.hunting && !f.dragon) {
      if (this.head && p.flying) this.on.message("A corrente de ar se desfez");
      this.path.length = 0;
      return;
    }
    if (this.hp <= 0) return;
    this.phase += dt;
    if (!this.head) {
      const x = Math.cos(p.yaw),
        z = -Math.sin(p.yaw);
      const pass = this.practice && p.y < 105;
      // Só a invocação de treino pode iniciar o encontro acima das nuvens.
      const high = this.practice && p.flying && p.y > 180 && !p.blocked && !p.dead;
      const reach = pass ? 83 : 50,
        lead = pass ? 29 : 42;
      this.spawn(
        {
          x: p.x + z * reach - x * lead,
          y: high ? Math.min(MAX_HEAD, p.y + 6) : 160,
          z: p.z - x * reach - z * lead,
        },
        Math.atan2(z, x),
      );
      if (!high) this.on.message("Canglong nas nuvens · toque duas vezes para frente e segure para subir");
    }
    this.move(dt, p);
    const d = this.range(p);
    if (!this.hunting && !p.dead && !p.blocked && p.flying && p.y >= CLOUD_GATE && d <= 104) {
      this.hunting = this.locked = true;
      this.sound = "roar";
      this.interval = 2.7;
      this.on.message("Mire na cabeça e segure o ataque · desvie dos círculos");
    }
    if (!this.hunting) return;
    this.retreat = p.y < 125 || d > 145 ? this.retreat + dt : 0;
    if (this.retreat > 3) {
      this.calm();
      return;
    }
    if (this.spell) {
      if ((this.spell.left -= dt) <= 0) this.strike(p, this.spell);
    } else if ((this.interval -= dt) <= 0 && d < 98) this.mark(p);
  }

  shoot(from: Point, eye: Point, dir: Point, power: number, lethal: boolean) {
    if (!this.hunting || !this.head || !this.hp) return;
    const joint = aimJoint(this.path, eye, dir);
    const hit = joint >= 0 ? this.path[joint] : undefined;
    this.arc(
      from,
      hit ?? { x: eye.x + dir.x * REACH, y: eye.y + dir.y * REACH, z: eye.z + dir.z * REACH },
      "hero",
      0.18,
    );
    if (!this.sound) this.sound = "shot";
    if (!hit || distance(hit, from) > REACH) return;
    return this.hitJoint(joint, power, lethal);
  }

  /** O projétil já percorreu o trajeto. A câmera pode ter virado desde o tiro. */
  hitJoint(joint: number, power: number, lethal: boolean) {
    const hit = this.path[joint];
    if (!hit || !this.hunting || !this.hp) return;
    const critical = joint === 0;
    const damage = Math.min(
      this.hp,
      lethal && !this.practice
        ? this.hp
        : Math.round((critical ? 2.4 : 1) * clamp(power, 1, 12000) * (this.spell ? 1.35 : 1)),
    );
    this.hp -= damage;
    if (!this.hp) {
      for (let i = 0; i < this.path.length; i += 4) {
        const v = this.path[i];
        this.arc(
          v,
          { x: v.x + Math.sin(i) * 12, y: v.y + 30, z: v.z + Math.cos(i) * 12 },
          "death",
          0.65 + i * 0.018,
        );
      }
      this.sound = "death";
      this.calm();
      this.path.length = 0;
    }
    return { damage, critical, at: hit, killed: !this.hp };
  }
}
