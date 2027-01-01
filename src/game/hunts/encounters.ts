import { strikeTime } from "../boss-model";
import * as THREE from "three";
import type { Mob, Stage as Arena } from "../horde";
import type { CoreBiomeId } from "../content";
import type { HordeFx } from "../horde-fx";
import { cellKey } from "../world.ts";
import { rankIndex } from "../bestiary.ts";
import { findPath, lineOfSight } from "../monster-mind.ts";
import { salvo, travelLimit, type Pulse } from "./salvos.ts";
import {
  hunts,
  stage,
  plan,
  offset,
  distance,
  facing,
  inArc,
  inLine,
  wolf,
  type Plan,
  type HuntBoss,
  type Position,
  type Point,
} from "./rules.ts";
import { Warnings } from "./warnings.ts";
import { makeCreature, poseCreature, type CreatureRig } from "./creatures.ts";
import { disposeModel } from "./sculpt.ts";
import { MONSTERS } from "./rules.ts";

type Action = Plan & {
  t: number;
  origin: Position;
  target: Position;
  yaw: number;
  hit: Set<number>;
  path: Position[];
  pulses: (Position & Pulse)[];
  block: Position | null;
  limit: number;
};
type Hazard = Position & {
  source: Mob;
  life: number;
  delay: number;
  radius: number;
  type: "ice" | "magma" | "burst" | "log";
  hit: boolean;
};
export type Mode = "lesson" | "boss" | "training" | "rival";
export type Hunter = Mob & {
  model: CreatureRig;
  action: Action | null;
  turn: number;
  signal: number;
  secondBell: number;
};
type Material = "tronco" | "argila" | "pilar" | "escoria" | "rachada";
export class Encounters {
  private warnings: Warnings;
  private history: Position[] = [];
  private sampleIn = 0;
  private hazards: Hazard[] = [];
  private cover = new Map<number, Material>();
  private pillars = new Map<string, THREE.Mesh<THREE.BoxGeometry, THREE.MeshStandardMaterial>>();
  private on: Arena;
  private mobs: Mob[];
  active: { region: CoreBiomeId; mode: Mode; enemy: Mob; center: Position; radius: number } | null =
    null;
  private fx?: HordeFx;
  constructor(on: Arena, mobs: Mob[], fx?: HordeFx) {
    this.fx = fx;
    this.on = on;
    this.mobs = mobs;
    this.warnings = new Warnings(on.scene);
  }
  private floor(q: Point, reference = this.on.hero.y) {
    return { x: q.x, z: q.z, y: this.on.world.floorY(q.x, q.z, reference + 1.05) };
  }
  private canReach(a: Position, b: Position) {
    return (
      Math.abs(a.y - b.y) < 1.6 &&
      lineOfSight(this.on.world, { x: a.x, y: a.y + 0.9, z: a.z }, { x: b.x, y: b.y + 0.9, z: b.z })
    );
  }
  private walk(m: Mob, dest: Point, speed: number) {
    const d = distance(m, dest);
    if (d < 0.001) return true;
    const q = offset(m, facing(m, dest), Math.min(speed, d));
    const w = this.on.world,
      x = Math.floor(q.x),
      z = Math.floor(q.z),
      y = w.floorY(q.x, q.z, m.y + 1.05);
    if (y > m.y + 1.05 || y < m.y - 2 || w.solid(x, y, z) || w.solid(x, y + 1, z)) return false;
    m.x = q.x;
    m.z = q.z;
    m.y = y;
    return true;
  }
  /** Só busca um desvio durante a aproximação. Uma investida já anunciada
   * não muda de rota, para que o jogador possa atrair o inimigo a um tronco. */
  private approach(m: Hunter, target: Point, speed: number) {
    const end = m.path[m.path.length - 1];
    if (end && m.pathT <= 0 && distance(end, target) > 2) m.path = [];
    while (m.path.length && distance(m, m.path[0]) < 0.2) m.path.shift();
    const goal = m.path[0] ?? target;
    m.yaw = facing(m, goal);
    if (this.walk(m, goal, speed) || m.pathT > 0) return;
    m.pathT = 0.65;
    m.path = findPath(this.on.world, m.x, m.y, m.z, target.x, target.z, 84, (q) =>
      this.on.protectedAt(q),
    );
  }

  pillar(q: Point, material: Material) {
    const w = this.on.world,
      x = Math.floor(q.x),
      z = Math.floor(q.z),
      y = w.standY(q.x, q.z);
    if (
      y === null ||
      distance(q, this.on.hero) < 1.1 ||
      this.mobs.some((m) => m.alive && distance(q, m) < 1)
    )
      return;
    for (let j = 0; j < 3; j++)
      if (w.solid(x, y + j, z) || w.carved.has(cellKey(x, y + j, z))) return;
    for (let j = 0; j < 3; j++) {
      const k = cellKey(x, y + j, z);
      this.cover.set(k, material);
      w.blockers.add(k);
    }
    const color = {
      tronco: 0x704832,
      argila: 0xb97044,
      pilar: 0x635b57,
      escoria: 0x234c68,
      rachada: 0xee8a47,
    }[material];
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(1, 3, 1),
      new THREE.MeshStandardMaterial({ color }),
    );
    mesh.position.set(x + 0.5, y + 1.5, z + 0.5);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.pillars.set(x + "," + z, mesh);
    this.on.scene.add(mesh);
  }
  private removePillar(q: Point, crack = false) {
    const x = Math.floor(q.x),
      z = Math.floor(q.z),
      key = x + "," + z,
      mesh = this.pillars.get(key);
    if (!mesh) return;
    for (let j = 0; j < 3; j++) {
      const k = cellKey(x, mesh.position.y - 1.5 + j, z);
      if (crack) this.cover.set(k, "rachada");
      else {
        this.cover.delete(k);
        this.on.world.blockers.delete(k);
      }
    }
    if (crack) mesh.material.color.set(0xee8a47);
    else {
      mesh.removeFromParent();
      mesh.material.dispose();
      mesh.geometry.dispose();
      this.pillars.delete(key);
    }
  }
  attach(m: Mob) {
    const def = MONSTERS[m.kind];
    if (!def) return;
    const actor = m.rig.bossBody?.(false);
    let rig: CreatureRig;
    if (actor) {
      // Um único corpo no mundo. Os sinais do ataque usam a raiz do próprio GLB.
      rig = {
        kind: m.kind,
        root: actor.group,
        arms: [],
        legs: [],
        wings: [],
        materials: [],
        moving: false,
        stride: 0,
        strike: 0,
      };
      m.gem.visible = false;
      m.rig.aura.visible = false;
    } else {
      const creature = makeCreature(m.kind, def.color, def.accent);
      m.mesh.removeFromParent();
      m.mesh = creature.group;
      m.crown = creature.crown;
      rig = creature.rig;
      this.on.scene.add(m.mesh);
    }
    Object.assign(m, { model: rig, action: null, turn: 0, signal: 0, secondBell: 0, phase: 1 });
    m.hp = m.max = def.hp;
    m.scale = def.scale;
    m.age = 1;
  }
  custom(m: Mob): m is Hunter {
    return "model" in m;
  }
  clear() {
    this.active = null;
    this.history.length = this.hazards.length = this.sampleIn = 0;
    this.warnings.clear();
    for (const mesh of this.pillars.values()) this.removePillar(mesh.position);
    for (const m of this.mobs)
      if (this.custom(m)) {
        m.mesh.removeFromParent();
        if (!m.rig.bossBody) disposeModel(m.mesh);
      }
  }
  dispose() {
    this.clear();
    this.warnings.dispose();
  }
  tick(dt: number) {
    if (!this.active) return;
    const p = this.on.hero;
    // Três segundos de passos, independentemente da frequência de simulação.
    if (this.active.enemy.kind === "colecionador") {
      this.sampleIn -= dt;
      if (this.sampleIn <= 0) {
        this.sampleIn += 1 / 30;
        this.history.push(this.floor(p));
        if (this.history.length > 90) this.history.shift();
      }
    }
    this.tickHazards(dt);
  }
  update(m: Hunter, dt: number) {
    const encounter = this.active,
      p = this.on.hero;
    if (!encounter || p.dead) return;
    m.ox = m.x;
    m.oy = m.y;
    m.oz = m.z;
    m.signal = Math.max(0, m.signal - dt);
    if (m.secondBell > 0) {
      m.secondBell -= dt;
      if (m.secondBell <= 0) this.signal(m, "bell");
    }
    for (const key of ["slow", "hurt", "cd", "stun", "daze", "pathT"] as const)
      m[key] = Math.max(0, m[key] - dt);
    if (m.daze > 0 || m.stun > 0 || m.act?.mv.ultimate) return;
    if (m.action) this.advanceAction(m, m.action, dt);
    else {
      if (m.phase === 1 && m.hp / m.max < hunts[encounter.region].phase) {
        m.phase = 2;
        m.phase2 = true;
        m.turn = 3;
        m.cd = 0.95;
        this.signal(m, "bell");
        m.secondBell = 0.36;
        this.on.say("Fase 2 · novo padrão");
      }
      m.yaw = facing(m, p);
      const spec = plan(m.kind, m.rank, m.turn, m.phase);
      const reach =
        spec.move === "swamp" || spec.move === "pool"
          ? MONSTERS[m.kind].range
          : spec.move === "charge"
            ? spec.range - 1
            : spec.range;
      // A investida pode bater no tronco. Os demais golpes precisam de visão
      // para armar. A posição do herói não é consultada para corrigir a mira.
      if (distance(m, p) > reach || (spec.move !== "charge" && !this.canReach(m, p))) {
        this.approach(m, p, dt * m.def.speed * (m.slow ? 0.45 : 1));
      } else if (m.cd <= 0) {
        m.path = [];
        this.startAction(m, spec);
      }
    }
    m.model.moving = distance(m, { x: m.ox, z: m.oz }) > 0.002;
  }
  render(dt: number, t: number) {
    const w = this.warnings;
    w.clear();
    if (!this.active) return;
    for (const h of this.hazards)
      w.draw(
        h,
        h.delay > 0 ? 0xffde89 : h.type === "ice" ? 0x88eaff : 0xff642e,
        h.radius,
        h.delay > 0 ? "ring" : "disk",
        0,
        1,
        0.6,
      );
    for (const m of this.mobs)
      if (this.custom(m)) {
        m.mesh.visible = m.alive;
        if (!m.alive) continue;
        m.mesh.position.set(m.x, m.y, m.z);
        m.mesh.rotation.y = m.yaw + Math.PI;
        m.mesh.scale.setScalar(m.scale);
        const actor = m.rig.bossBody?.(m.phase2);
        if (actor) {
          const a = m.action;
          let progress: number | null = null;
          if (a) {
            const repeat = a.wind + a.echo;
            const split = a.wind + (a.active + a.echo) * 0.5;
            const end = repeat + a.active + a.recover;
            progress =
              a.echo && a.t >= split
                ? strikeTime(a.t, split, repeat, end)
                : strikeTime(a.t, 0, a.wind, a.echo ? split : end);
          }
          if (m.act?.mv.ultimate) {
            const act = m.act;
            let i = act.segs.length - 1;
            while (i > 0 && act.segs[i].from > act.t) i--;
            const seg = act.segs[i];
            progress = strikeTime(act.t, seg.from, seg.hit, act.segs[i + 1]?.from ?? act.total);
          }
          actor.group.scale.y = 1;
          actor.group.position.y = 0;
          actor.animate(dt, progress, m.model.moving && !m.stun && !m.daze ? m.def.speed : 0);
          const flash = m.rig.solid.emissive;
          if (m.hurt > 0) flash.setRGB(0.55, 0.5, 0.42);
          else if (m.signal > 0) flash.setRGB(0.32, 0.2, 0.04);
          else if (a && a.t < a.wind)
            flash.setHex(MONSTERS[m.kind].accent).multiplyScalar((0.14 * a.t) / a.wind);
          else flash.setRGB(0, 0, 0);
          actor.light(flash, m.phase2 ? 1.5 : 1);
        } else {
          if (m.act?.mv.ultimate) {
            for (const seg of m.act.segs) if (Math.abs(m.act.t - seg.hit) < 0.065) m.model.strike = 1;
          }
          poseCreature(m.model, t, dt, true, m.hurt > 0);
        }
        this.drawSignals(m);
      }
  }

  private signal(m: Hunter, kind: "bell" | "hoof" | "howl" | "crack") {
    this.on.audio.signal(kind);
    m.signal = 0.186;
  }

  private startAction(m: Hunter, spec: Plan) {
    const p = this.on.hero;
    const a: Action = {
      ...spec,
      origin: { x: m.x, y: m.y, z: m.z },
      yaw: m.yaw,
      t: 0,
      target: this.floor(p),
      hit: new Set(),
      path: spec.move === "shadow" ? this.history.slice().reverse() : [],
      pulses: [],
      block: null,
      limit: spec.range,
    };
    m.action = a;
    m.turn++;
    if (a.move === "cut") {
      this.signal(m, "bell");
      if (a.echo) m.secondBell = 0.34;
    }
    if (m.kind === "cabra") this.signal(m, "hoof");
    if (a.move === "spear") {
      // A argila oferece cobertura lateral sem anular a própria lança.
      const wall = offset(m, a.yaw, Math.max(2, distance(p, m) * 0.53));
      this.pillar(offset(wall, a.yaw + Math.PI / 2, m.turn % 4 === 1 ? 1.7 : -1.7), "argila");
    }
    const arena = this.active!;
    if (a.move === "jump") a.limit = Math.min(a.range, distance(m, p) + 0.3);
    if (a.move === "jump" || a.move === "charge" || a.move === "thrust") {
      a.limit = travelLimit(m, a.yaw, a.limit, arena.center, arena.radius - 1.2);
    }
    if (a.move === "ridge" || a.move === "blink") {
      a.limit = Math.max(0, Math.min(a.range, distance(m, a.target)) - 0.82);
      a.target = this.floor(offset(a.origin, a.yaw, a.limit), a.origin.y);
    }
    if (a.move === "salvo") {
      const trail = m.kind === "colecionador" ? this.history.slice().reverse() : [];
      for (const pulse of salvo(m.kind as HuntBoss, a.target, a.yaw, trail)) {
        if (distance(pulse, arena.center) > arena.radius) continue;
        const q = this.floor(pulse, a.origin.y);
        if (this.canReach(a.origin, q)) a.pulses.push({ ...pulse, y: q.y });
      }
      this.on.audio.cast(false);
    }
  }

  private hazard(
    q: Position,
    m: Hunter,
    type: Hazard["type"],
    radius: number,
    life: number,
    delay = 0,
  ) {
    this.hazards.push({
      x: q.x,
      y: q.y,
      z: q.z,
      source: m,
      type,
      radius,
      life,
      delay,
      hit: false,
    });
  }
  private tickHazards(dt: number) {
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      if (h.delay > 0) {
        h.delay -= dt;
        continue;
      }
      h.life -= dt;
      if (h.life <= 0) {
        this.hazards.splice(i, 1);
        continue;
      }
      const p = this.on.hero;
      if (
        !h.hit &&
        h.source.alive &&
        distance(h, p) < h.radius &&
        this.canReach(h, p) &&
        Math.abs(h.y - p.y) < (h.type === "burst" ? 1.4 : 0.41)
      ) {
        h.hit = true;
        this.on.hurtHero(h.source.def.dmg * 0.65, h.source);
        if (p.dead) return;
      }
    }
  }

  private advanceAction(m: Hunter, a: Action, dt: number) {
    const p = this.on.hero,
      previousTime = a.t,
      prev = stage(a, previousTime);
    a.t += dt;
    const now = stage(a, a.t);
    if (now === "fim") {
      m.action = null;
      m.cd = m.phase2 ? 0.16 : 0.32;
      return;
    }
    if (prev !== now && now === "travar" && m.kind === "cabra") this.signal(m, "hoof");
    if (prev !== now && now === "eco" && a.move === "jump") {
      this.signal(m, "howl");
      a.origin = { x: m.x, y: m.y, z: m.z };
      const arena = this.active!;
      a.limit = travelLimit(m, a.yaw, 4.15, arena.center, arena.radius - 1.2);
      a.block = null;
    }
    if (now === "recuperar" || now === "eco") return;
    if (now !== "impacto" && now !== "repetir") return;
    const repeat = now === "repetir",
      first = prev !== now;
    const elapsed = Math.max(0, a.t - a.wind - (repeat ? a.echo : 0));
    const progress = Math.min(1, elapsed / a.active);
    const motion = Math.min(1, (elapsed + dt) / a.active);
    const source = m;
    const dmg = m.def.dmg;
    if (first) {
      a.hit.clear();
      m.model.strike = 1;
      const sound = this.on.audio;
      if (a.move === "salvo") sound.boom(1.2);
      else if (a.move === "fire") sound.breath(a.active);
      else if (a.move === "pool" || a.move === "swamp") sound.splash(0.75);
      else if (a.move === "charge") sound.signal("hoof");
      else if (a.move === "wave" || a.move === "ridge") sound.boom(1.15);
      else if (a.move === "spear" || a.move === "shot") sound.shot();
      else if (a.move === "shadow" || a.move === "blink") sound.blink();
      else if (a.move === "frost") sound.cast(false);
      else sound.swing(!repeat && m.scale > 1.2);
      if (a.move === "blink" || (repeat && a.move === "cut")) this.signal(m, "bell");

      if (a.move === "jump" && repeat) m.yaw = a.yaw;
      if (a.move === "pool" || a.move === "swamp" || a.move === "ridge" || a.move === "blink") {
        if (!this.canReach(a.origin, a.target)) {
          m.action = null;
          m.cd = a.recover;
          return;
        }
        Object.assign(m, a.target);
        if (m.name === "Slime de Magma") this.hazard(a.target, m, "magma", 0.56, 2);
        if (
          a.move === "swamp" &&
          !this.on.world.isWater(
            Math.floor(a.target.x),
            Math.floor(a.target.y),
            Math.floor(a.target.z),
          )
        )
          a.recover = 1.75;
      }
    }
    if (a.move === "shot") return;
    if (a.move === "salvo") {
      const color = MONSTERS[m.kind].accent;
      for (const pulse of a.pulses) {
        const impact = a.wind + pulse.at;
        if (a.t + 1e-8 < impact || previousTime + 1e-8 >= impact) continue;
        if (!this.canReach(a.origin, pulse)) continue;
        const { x, y, z, radius } = pulse;
        this.fx?.pillar(x, y, z, radius * 1.85, 4.2, color, 0.36);
        if (m.kind === "galhardo" || m.kind === "viuvaLago" || m.kind === "oleiro")
          this.fx?.erupt(x, y, z, radius, color, 2.1);
        this.fx?.bursts.emit(x, y + 0.08, z, {
          color,
          n: 9,
          size: 0.15,
          speed: 2.3,
          spread: radius * 0.55,
          up: 4,
          life: 0.55,
          fall: 8,
        });
      }
    }
    if (["jump", "charge", "thrust"].includes(a.move) && !(repeat && m.kind === "viuvaLago")) {
      const dest = offset(a.origin, a.yaw, a.limit * motion);
      if (
        !a.block &&
        distance(dest, m) > 0.001 &&
        (!this.canReach(m, { ...dest, y: m.y }) ||
          !this.walk(m, dest, (a.limit * dt) / a.active + 0.02))
      ) {
        a.block = { ...dest, y: m.y };
        a.limit = distance(a.origin, m);
        const x = Math.floor(dest.x),
          z = Math.floor(dest.z);
        const tree =
          this.on.world.treeAt(x, z) || this.cover.get(cellKey(x, Math.floor(m.y), z)) === "tronco";
        if (a.move === "charge" && tree) {
          this.signal(m, "crack");
          if (m.kind === "galhardo" && m.phase === 2) {
            this.removePillar(dest);
            this.hazard(m, m, "log", 3.25, 0.34, 0.49);
          }
          m.daze = 1.2;
          m.action = null;
          m.cd = 1.2;
          this.on.say("Preso no tronco · ataque!");
          return;
        }
      }
      if (a.move === "jump" && rankIndex(m.rank) >= 7 && motion >= 1 && !a.hit.has(-1)) {
        a.hit.add(-1);
        this.hazard(m, m, "ice", 1.25, 1.64);
      }
    }
    if ((a.move === "fire" || a.move === "spear" || a.move === "frost") && !a.block) {
      for (let d = 0.18; d < a.range; d += 0.14) {
        const q = offset(a.origin, a.yaw, d),
          x = Math.floor(q.x),
          z = Math.floor(q.z),
          y = Math.floor(m.y + 0.9);
        if (!this.on.world.solid(x, y, z)) continue;
        const material = this.cover.get(cellKey(x, y, z));
        if (material === "rachada" && a.move === "spear" && m.phase === 2) {
          this.removePillar(q);
          continue;
        }
        a.block = { ...q, y: m.y };
        a.limit = d;
        if (material === "escoria" && a.move === "fire") this.removePillar(q);
        else if (material === "argila" && a.move !== "frost") this.removePillar(q, true);
        else if (a.move === "fire" && (m.phase === 2 || m.kind === "caramujo")) {
          this.signal(m, "crack");
          const surface = offset(a.origin, a.yaw, Math.max(0, d - 0.18));
          this.hazard({ ...surface, y: m.y }, m, "burst", 1.95, 0.29, 0.91);
        }
        break;
      }
    }
    for (const victim of [p, ...this.mobs.filter((o) => o.alive && o.team === "ally")]) {
      const id = "id" in victim ? victim.id : 0;
      if (a.hit.has(id)) continue;
      let contact = false,
        from = a.origin;
      switch (a.move) {
        case "salvo": {
          // Uma janela por marca e, no máximo, um dano por alvo no ritual.
          const pulse = a.pulses.find(
            (q) =>
              elapsed >= q.at &&
              elapsed < q.at + 0.16 &&
              distance(q, victim) <= q.radius &&
              this.canReach(a.origin, q) &&
              this.canReach(q, victim),
          );
          if (pulse) {
            from = pulse;
            contact = true;
          }
          break;
        }
        case "cut":
        case "bite":
        case "strike":
        case "sweep":
          contact =
            inArc(from, a.yaw, victim, a.range, a.width) &&
            (a.move !== "sweep" || victim.y < from.y + 0.38);
          break;
        case "wave":
          contact =
            distance(from, victim) <= a.range &&
            Math.abs(distance(from, victim) - progress * a.range) < 0.58 &&
            victim.y < from.y + 0.4;
          break;
        case "jump":
        case "charge":
        case "thrust":
          if (repeat && m.kind === "viuvaLago")
            contact =
              inLine(from, a.yaw, victim, a.limit, a.width) &&
              Math.abs(distance(from, victim) - (1 - progress) * a.limit) < 0.89;
          else {
            from = m;
            contact =
              !a.block &&
              inLine(a.origin, a.yaw, victim, a.limit, a.width) &&
              distance(m, victim) < 1.05;
          }
          break;
        case "swamp":
        case "pool":
          from = a.target;
          contact = distance(from, victim) < a.range && distance(m, from) < 0.8;
          break;
        case "ridge":
        case "blink":
          from = m;
          contact = inArc(m, a.yaw, victim, 1.94, 100);
          break;
        case "shadow": {
          const q = a.path[Math.min(a.path.length - 1, Math.floor(progress * a.path.length))] ?? m;
          from = q;
          contact = distance(q, victim) < 0.88;
          if (
            m.phase === 2 &&
            elapsed >= 1.38 &&
            elapsed < 1.61 &&
            inArc(m, a.yaw, victim, 3.5, 110)
          ) {
            from = m;
            contact = true;
          }
          break;
        }
        default:
          contact = inLine(from, a.yaw, victim, a.limit, a.width);
      }
      if (!contact || !this.canReach(from, victim)) continue;
      a.hit.add(id);
      if ("id" in victim) {
        victim.hp -= dmg;
        if (victim.hp <= 0) this.on.killMob(victim, false);
      } else {
        const direct = ["cut","bite","strike","sweep","thrust","ridge","blink"].includes(a.move);
        this.on.hurtHero(dmg, source, false, undefined, {
          kind: direct ? "crush" : "area", dx: from.x-p.x, dz: from.z-p.z,
        });
      }
      if (p.dead) return;
    }
  }

  private drawSignals(m: Hunter) {
    const a = m.action,
      r = m.model,
      w = this.warnings;
    const state = a ? stage(a, a.t) : "fim";
    const preparing = state === "preparar" || state === "travar";
    const active = state === "impacto" || state === "repetir";
    const color = active
      ? 0xff421e
      : state === "eco"
        ? 0xffeca4
        : state === "travar"
          ? 0xff8038
          : 0xffc875;
    r.root.visible = true;
    r.root.rotation.x = 0;
    if (r.head && m.kind === "sacristao") r.head.position.y = m.daze > 0 ? 1.72 : 1.536;
    if (r.signal) {
      r.signal.visible =
        !(m.kind === "vigia" && preparing) &&
        !(
          m.kind === "colecionador" &&
          (!a || (a.move === "shadow" && (a.t < a.wind + 1.14 || a.t > a.wind + 1.62)))
        );
      r.signal.scale.setScalar(m.signal > 0 ? 1.75 : preparing ? 1.32 : 1);
    }
    if (r.shell) r.shell.rotation.x = preparing || active ? -0.56 : 0;
    if (m.daze > 0 || state === "recuperar") {
      w.draw(m, 0x94eeaa, 0.75 * m.scale);
      r.root.rotation.x = 0.16;
      if (m.kind === "sacristao" && a?.move === "wave") r.root.scale.y = 0.73;
    }
    if (!a || state === "recuperar") return;
    const q = a.origin;
    if (preparing && r.arms[1])
      r.arms[1].rotation.x =
        -(a.move === "thrust" ? 0.42 : 1.84) * Math.min(1, a.t / Math.max(0.2, a.lock));
    if (preparing && a.move === "thrust")
      w.draw({ ...offset(q, a.yaw, 0.91), y: q.y + 1.36 }, 0xffed93, 0.123, "orb");
    if (a.move === "frost" && active)
      for (let i = 0.26; i < a.limit; i += 0.4)
        w.draw(this.floor(offset(q, a.yaw, i)), 0xaee7ff, 0.36, "orb");
    if (a.move === "thrust" && state === "repetir")
      w.draw(
        { ...offset(q, a.yaw, a.limit * (1 - (a.t - a.wind - a.echo) / a.active)), y: q.y + 0.22 },
        0xaee7ff,
        0.46,
        "orb",
      );
    if (preparing && r.head && (wolf(m.kind) || a.move === "charge")) r.head.rotation.x = 0.4;
    if (preparing && a.move === "jump" && m.rank === "S")
      r.root.rotation.x = Math.sin(a.t * 9) * 0.19;
    if (preparing && m.kind === "slime") r.root.scale.multiplyScalar(1 + a.t * 0.22);
    if (preparing && a.move === "charge")
      for (const leg of r.legs) leg.limb.rotation.x = Math.sin(a.t * 39) * 0.22 * leg.side;
    if (preparing && a.move === "sweep" && r.arms[0]) r.arms[0].rotation.x = -1.44;
    if (active && a.move === "jump")
      r.root.position.y =
        0.53 * Math.sin(((a.t - a.wind - (state === "repetir" ? a.echo : 0)) * Math.PI) / a.active);
    if (a.move === "salvo") {
      for (const pulse of a.pulses) {
        const timeLeft = a.wind + pulse.at - a.t;
        if (timeLeft < -0.16) continue;
        if (timeLeft > a.wind) {
          w.draw(pulse, MONSTERS[m.kind].accent, pulse.radius, "ring", 0, 1, 0.42);
          continue;
        }
        const u = Math.min(1, 1 - timeLeft / a.wind);
        const tint =
          timeLeft <= 0 ? 0xff4b2a : timeLeft < 0.33 ? 0xffb44e : MONSTERS[m.kind].accent;
        w.draw(pulse, tint, pulse.radius, "ring", 0, 1, 0.93);
        w.draw(pulse, tint, pulse.radius * Math.max(0.04, u), "disk", 0, 1, 0.26 + 0.33 * u);
      }
    } else if (a.move === "cut" || a.move === "bite" || a.move === "sweep" || a.move === "strike") {
      w.draw(q, color, a.range, "arc", a.yaw, a.width, active ? 0.73 : 0.38);
      if (state === "eco")
        for (let i = -1; i <= 1; i++) w.draw(q, color, a.range, "line", a.yaw + i * 0.65, 0.038);
    } else if (a.move === "wave") {
      if (active) {
        const front = ((a.t - a.wind) / a.active) * a.range;
        w.draw(q, color, Math.min(a.range, front + 0.58));
        if (front > 0.58) w.draw(q, color, front - 0.58);
      } else w.draw(q, color, a.range);
    } else if (a.move === "pool" || a.move === "swamp") {
      w.draw(a.target, color, a.range, "disk", 0, 1, 0.33);
      for (let i = 0; i < 3; i++) {
        const pos = offset(a.target, i * 2.094, (1 - (a.t % 0.65) / 0.65) * a.range);
        w.draw({ ...pos, y: a.target.y + 0.11 }, 0x9cf9ed, 0.12, "orb");
      }
    } else if (a.move === "shadow") {
      let last: Position | undefined;
      for (const foot of a.path) {
        if (last && distance(foot, last) < 0.84) continue;
        w.draw(foot, 0xd7b3ff, 0.88, "disk", 0, 1, 0.18);
        last = foot;
      }
      const progress = Math.max(0, (a.t - a.wind) / a.active);
      const trace = a.path[Math.min(a.path.length - 1, Math.floor(progress * a.path.length))] ?? m;
      if (active) {
        w.draw({ ...trace, y: trace.y + 0.47 }, 0xc881ff, 0.52, "orb");
        w.draw(trace, 0xc881ff, 0.88);
      }
      if (m.phase === 2 && a.t > a.wind + 0.58 && a.t < a.wind + 1.62)
        w.draw(m, 0xffae59, 3.5, "arc", a.yaw, 110, 0.41);
    } else {
      if (a.move === "blink" || a.move === "ridge") {
        if (preparing) r.root.visible = false;
        w.draw(a.target, color, 1.94, "arc", a.yaw, 100, active ? 0.73 : 0.38);
        for (let i = 0.3; i < a.limit; i += 0.47) {
          const pos = this.floor(offset(q, a.yaw, i));
          w.draw(pos, color, 0.13, a.move === "ridge" ? "orb" : "disk");
        }
      } else w.draw(q, color, a.limit, "line", a.yaw, a.width, active ? 0.63 : 0.31);
      if (a.move === "fire" && active)
        for (let i = 0.5; i < a.limit; i += 0.51)
          w.draw({ ...offset(q, a.yaw, i), y: q.y + 0.68 }, 0xff7936, 0.39, "orb", 0, 1, 0.77);
    }
  }
}
