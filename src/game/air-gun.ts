import * as THREE from "three";
import { traceBlock } from "./block-target.ts";
import { bodyDistance, chestY } from "./combat-aim.ts";
import type { Mob } from "./horde.ts";
import type { Point } from "./tempest.ts";

export const AIR_RANGE = 110;
export const AIR_SHOT_SPEED = 620; // O projétil sempre ultrapassa o herói, mesmo no terceiro impulso.
const BLAST = 2.8;
const FADE = 0.36;
const CAPACITY = 12;

type Arena = {
  solid: (x: number, y: number, z: number) => boolean;
  mobs: () => readonly Mob[];
  gone: (m: Mob) => boolean;
  dragon: () => readonly Point[];
  hitMob: (m: Mob, damage: number, kx: number, kz: number) => void;
  hitDragon: (joint: number, damage: number) => void;
  impact: (at: Point) => void;
  chorus?: (from:Point, direction:Point) => number;
  hitChorus?: (point:Point, damage:number) => void;
};

export function dragonRadius(i: number) {
  return i === 0 ? 2.35 : i < 28 ? 1.65 : 1.65 - (i - 28) * 0.135;
}

// A travessia das faces usa a mesma grade da construção. Guardamos a posição
// imediatamente fora da parede para a onda atingir apenas o seu lado exposto.
function wallDistance(o: Point, d: Point, length: number, solid: Arena["solid"]) {
  const block = traceBlock(o, d, 0, length + 1e-6, solid);
  if (!block) return Infinity;
  const { hit, face } = block;
  if (!face) return 0;
  const axis = hit.x !== face.x ? "x" : hit.y !== face.y ? "y" : "z";
  return Math.max(0, (Math.max(hit[axis], face[axis]) - o[axis]) / d[axis] - 1e-4);
}

// Primeiro contato com o cilindro do corpo. A altura parte dos pés em voo,
// portanto um tiro que passa sob a criatura continua até o próximo obstáculo.
function mobDistance(o: Point, d: Point, m: Mob) {
  const x = m.x - o.x,
    z = m.z - o.z;
  const radius = 0.35 * m.scale + 0.065;
  const side = x * x + z * z - radius * radius;
  const axis = d.x * d.x + d.z * d.z;
  let enter = 0,
    exit = Infinity;
  if (axis < 1e-12) {
    if (side > 0) return Infinity;
  } else {
    const dot = x * d.x + z * d.z;
    const span = dot * dot - axis * side;
    if (span < 0) return Infinity;
    const half = Math.sqrt(span);
    enter = Math.max(0, (dot - half) / axis);
    exit = (dot + half) / axis;
  }
  const foot = m.y + m.alt - o.y;
  const top = foot + m.crown * m.scale;
  if (d.y) {
    enter = Math.max(enter, (d.y > 0 ? foot : top) / d.y);
    exit = Math.min(exit, (d.y > 0 ? top : foot) / d.y);
  } else if (foot > 0 || top < 0) return Infinity;
  return exit >= enter ? enter : Infinity;
}

function jointDistance(o: Point, d: Point, v: Point, radius: number) {
  const x = v.x - o.x,
    y = v.y - o.y,
    z = v.z - o.z;
  const side = x * x + y * y + z * z - radius * radius;
  if (side <= 0) return 0;
  const dot = x * d.x + y * d.y + z * d.z;
  const span = dot * dot - side;
  return dot > 0 && span >= 0 ? dot - Math.sqrt(span) : Infinity;
}

class Round {
  at = new THREE.Vector3();
  dir = new THREE.Vector3();
  distance = 0;
  damage = 0;
  power = 0;
  // Idade negativa significa projétil em trânsito. Depois só resta o efeito.
  age = FADE;
  blast = false;
  seed = 0;
}

const axisZ = new THREE.Vector3(0, 0, 1),
  axisY = new THREE.Vector3(0, 1, 0);
const core = new THREE.Color(2.35, 1.95, 1.05),
  hot = new THREE.Color(0xfffadc),
  gold = new THREE.Color(0xffc338);
const red = new THREE.Color(0xff4b10),
  ash = new THREE.Color(0x422b3d);

// O brilho no eixo longo desenha o veio incandescente dos estilhaços.
function ember() {
  const g = new THREE.OctahedronGeometry(1);
  const p = g.getAttribute("position");
  const normal = g.getAttribute("normal");
  const light = new THREE.BufferAttribute(new Float32Array(p.count * 3), 3);
  for (let i = 0; i < p.count; i++) {
    const tip = p.getZ(i);
    const heat = 0.81 + 0.31 * normal.getY(i) - 0.6 * tip;
    light.setXYZ(i, heat, heat * heat, heat ** 3);
  }
  return g.setAttribute("color", light);
}

/** Repetidora de Impacto. As colisões e as explosões compartilham a posição
 * real do disparo. Um único lote desenha a rajada inteira, inclusive as brasas. */
export class AirGun {
  private readonly arena: Arena;
  private readonly rounds = Array.from({ length: CAPACITY }, () => new Round());
  private readonly mesh = new THREE.InstancedMesh(
    ember(),
    new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, fog: false }),
    CAPACITY * 48,
  );
  private readonly piece = new THREE.Object3D();
  private readonly ray = new THREE.Vector3();
  private readonly u = new THREE.Vector3();
  private readonly v = new THREE.Vector3();
  private readonly shade = new THREE.Color();
  private readonly edge = new THREE.Vector3();
  private seed = 0;

  constructor(scene: THREE.Scene, arena: Arena) {
    this.arena = arena;
    this.mesh.name = "Repetidora de Impacto";
    this.mesh.count = 0;
    this.mesh.frustumCulled = this.mesh.visible = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.setColorAt(0, hot);
    this.mesh.instanceColor!.setUsage(THREE.DynamicDrawUsage);
    scene.add(this.mesh);
  }

  fire(from: Point, dir: Point, mobDamage: number, dragonDamage: number) {
    const b = this.rounds.find((r) => r.age >= FADE);
    const len = Math.hypot(dir.x, dir.y, dir.z);
    if (!b || !(len > 0) || !Number.isFinite(len + from.x + from.y + from.z)) return false;
    b.at.copy(from);
    b.dir.copy(dir).multiplyScalar(1 / len);
    b.damage = mobDamage;
    b.power = dragonDamage;
    b.distance = 0;
    b.age = -1;
    b.blast = false;
    b.seed = ++this.seed * 2.39996;
    return true;
  }

  private valid(m: Mob) {
    return m.alive && m.team === "wild" && !this.arena.gone(m);
  }

  private advance(b: Round, dt: number) {
    const step = Math.min(AIR_RANGE - b.distance, AIR_SHOT_SPEED * dt);
    let nearest = wallDistance(b.at, b.dir, step, this.arena.solid);
    let mob: Mob | undefined,
      joint = -1;
    const path = this.arena.dragon();
    for (const m of this.arena.mobs()) {
      if (!this.valid(m)) continue;
      const hit = mobDistance(b.at, b.dir, m);
      if (hit < nearest) {
        mob = m;
        nearest = hit;
      }
    }
    for (let i = 0; i < path.length; i++) {
      const hit = jointDistance(b.at, b.dir, path[i], dragonRadius(i));
      if (hit < nearest) {
        mob = undefined;
        joint = i;
        nearest = hit;
      }
    }
    const chorus = this.arena.chorus?.(b.at,b.dir) ?? Infinity;
    const direct = chorus < nearest;
    if (direct) { nearest = chorus; mob = undefined; joint = -1; }
    const delta = Math.min(step, nearest);
    b.at.addScaledVector(b.dir, delta);
    b.distance += delta;
    if (nearest <= step) {
      b.age = 0;
      b.blast = true;
      if (direct) this.arena.hitChorus?.(b.at,b.power);
      this.explode(b, mob, path, joint);
    } else if (b.distance >= AIR_RANGE) b.age = 0;
  }

  private covered(o: Point, x: number, y: number, z: number) {
    this.ray.set(x - o.x, y - o.y, z - o.z);
    return traceBlock(o, this.ray, 0, 1, this.arena.solid) !== null;
  }

  private explode(b: Round, direct: Mob | undefined, path: readonly Point[], joint: number) {
    const at = b.at,
      on = this.arena;
    on.impact(at);
    for (const m of on.mobs()) {
      if (!this.valid(m)) continue;
      if (m === direct) {
        on.hitMob(m, b.damage, b.dir.x, b.dir.z);
        continue;
      }
      const gap = bodyDistance(at, m);
      if (gap >= BLAST || this.covered(at, m.x, chestY(m), m.z)) continue;
      on.hitMob(m, b.damage * 0.7 * (1 - gap / BLAST), m.x - at.x, m.z - at.z);
    }
    // A cauda pode se enroscar na cabeça. Uma explosão só fere Canglong
    // uma vez e a articulação realmente atingida tem prioridade.
    if (joint >= 0) {
      on.hitDragon(joint, b.power);
      return;
    }
    let gap = BLAST;
    for (let i = 0; i < path.length; i++) {
      const v = path[i];
      const distance = Math.max(0, at.distanceTo(v) - dragonRadius(i));
      if (distance < gap && !this.covered(at, v.x, v.y, v.z)) {
        joint = i;
        gap = distance;
      }
    }
    if (joint >= 0) on.hitDragon(joint, b.power * 0.7 * (1 - gap / BLAST));
  }

  private shard(
    at: Point,
    dir: THREE.Vector3,
    offset: number,
    width: number,
    length: number,
    color: THREE.Color,
    rise = 0,
  ) {
    const obj = this.piece;
    obj.position.copy(at).addScaledVector(dir, offset);
    obj.position.y += rise;
    obj.quaternion.setFromUnitVectors(axisZ, dir);
    obj.scale.set(width, width, length);
    obj.updateMatrix();
    this.mesh.setMatrixAt(this.mesh.count, obj.matrix);
    this.mesh.setColorAt(this.mesh.count++, color);
  }

  private render(b: Round, low: boolean) {
    // O rastro persiste alguns quadros mesmo se o primeiro passo já acertou.
    const a = Math.max(0, b.age);
    const trail = 1 - a / 0.085;
    if (trail > 0) {
      const len = Math.min(19, b.distance);
      this.shard(b.at, b.dir, -0.5 * len, 0.066 * trail, 0.5 * len, gold);
      this.shard(b.at, b.dir, -0.1 * len, 0.11 * trail, 0.1 * len, hot);
    }
    if (!b.blast) return;
    const t = a / FADE,
      fade = 1 - t,
      spread = 1 - fade ** 3;
    const flare = (0.32 + 1.4 * spread) * fade;
    this.shard(b.at, b.dir, 0, flare, flare, this.shade.lerpColors(hot, red, spread));
    for (let i = 0; i < 2; i++) {
      const phase = b.seed + Math.PI * (i + t * 0.22);
      this.ray.set(Math.cos(phase), i ? -0.45 : 0.45, Math.sin(phase)).normalize();
      this.shard(
        b.at,
        this.ray,
        0.31 * flare,
        1.14 * flare,
        0.94 * flare,
        this.shade.lerpColors(i ? core : hot, red, t * t),
        t * 0.28,
      );
    }
    // Línguas de fogo ao redor do núcleo e fragmentos arremessados em 3D.
    const n = low ? 8 : 16;
    for (let i = 0; i < n; i++) {
      const angle = i * 2.39996 + b.seed;
      const y = ((i + 0.5) * 2) / n - 1;
      const r = Math.sqrt(1 - y * y);
      this.ray.set(r * Math.cos(angle), y, r * Math.sin(angle));
      if (i % 2 === 0) {
        this.shard(
          b.at,
          this.ray,
          1.22 * spread,
          0.53 * flare,
          0.62 * flare,
          this.shade.lerpColors(i % 4 ? gold : red, ash, Math.min(1, t * 1.19)),
          t * t,
        );
      }
      this.shard(
        b.at,
        this.ray,
        spread * (2.4 + 0.58 * Math.cos(i * 3.8)),
        0.077 * fade,
        0.35 * fade,
        i % 3 ? gold : hot,
        -0.58 * t * t,
      );
    }
    // Onda de choque perpendicular ao tiro.
    if (t >= 0.55) return;
    this.u.crossVectors(b.dir, Math.abs(b.dir.y) < 0.9 ? axisY : axisZ).normalize();
    this.v.crossVectors(b.dir, this.u);
    const ring = 0.35 + 2.28 * spread;
    const radius = 0.068 * (1 - t / 0.55);
    for (let i = 0; i < n; i++) {
      const phase = (i * 2 * Math.PI) / n + b.seed;
      this.edge
        .copy(b.at)
        .addScaledVector(this.u, ring * Math.cos(phase))
        .addScaledVector(this.v, ring * Math.sin(phase));
      this.ray
        .copy(this.u)
        .multiplyScalar(-Math.sin(phase))
        .addScaledVector(this.v, Math.cos(phase));
      this.shard(this.edge, this.ray, 0, radius, ((ring * Math.PI) / n) * fade, i % 3 ? hot : gold);
    }
  }

  step(dt: number, low = false) {
    if (!(dt > 0)) return;
    const mesh = this.mesh;
    mesh.count = 0;
    for (const b of this.rounds) {
      if (b.age >= FADE) continue;
      if (b.age < 0) this.advance(b, dt);
      else b.age += dt;
      if (b.age < FADE) this.render(b, low);
    }
    mesh.visible = mesh.count > 0;
    if (mesh.visible) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor!.needsUpdate = true;
    }
  }

  clear() {
    for (const b of this.rounds) b.age = FADE;
    this.mesh.count = 0;
    this.mesh.visible = false;
  }

  dispose() {
    this.clear();
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.dispose();
  }
}
