import * as THREE from "three";
import type { SkyUniforms } from "@/game/atmosphere";
import { M } from "@/game/blocks";
import { LIMIT, MAX_Y, MIN_Y, type World } from "@/game/world";

/** Portal erguido pelo jogador: um vão retangular em pé, cercado de obsidiana. `along` é o eixo da largura. */
export type Portal = { x: number; y: number; z: number; w: number; h: number; along: "x" | "z"; pair?: number; cooldown?: number };
type Point = { x: number; y: number; z: number };
type MovingPoint = Point & { vx: number; vy: number; vz: number };

export const MAX_PORTALS = 12;
const WIDE = 21;
const TALL = 21;
const REST = 0.5;
const COLORS = [0xd3ceba, 0x37daf3, 0xf89d24, 0xbb6cfa, 0x62eb72, 0xff5267, 0x658aff];

function dimensions(p: Portal) {
  return p && (p.along === "x" || p.along === "z") &&
    [p.w, p.h, p.x, p.y, p.z].every(Number.isInteger) &&
    p.w >= 2 && p.w <= WIDE && p.h >= 3 && p.h <= TALL;
}

function valid(p: Portal) {
  return dimensions(p) && p.y >= MIN_Y + 1 && p.y + p.h < MAX_Y && Math.abs(p.x) < LIMIT && Math.abs(p.z) < LIMIT &&
    p[p.along] - 1 > -LIMIT && p[p.along] + p.w < LIMIT;
}

function sameFrame(p: Portal, q: Portal) {
  return p.x === q.x && p.y === q.y && p.z === q.z && p.along === q.along;
}

function distanceSquared(a: Portal, b: Portal) {
  const x = (p: Portal) => p.x + (p.along === "x" ? p.w / 2 : 0.5);
  const z = (p: Portal) => p.z + (p.along === "z" ? p.w / 2 : 0.5);
  return (x(a) - x(b)) ** 2 + (z(a) - z(b)) ** 2 + (a.y - b.y) ** 2;
}

type Cell = (x: number, y: number, z: number) => number;

/** O vão que contém esta célula, se a moldura em volta dele está fechada. As quinas não contam. */
export function frameAt(cell: Cell, x: number, y: number, z: number, along: "x" | "z"): Portal | null {
  const dx = along === "x" ? 1 : 0;
  const dz = 1 - dx;
  if (cell(x, y, z)) return null;
  let down = 0;
  while (down < TALL && !cell(x, y - down - 1, z)) down++;
  if (down >= TALL || cell(x, y - down - 1, z) !== M.OBSIDIAN) return null;
  let left = 0;
  while (left < WIDE && !cell(x - dx * (left + 1), y - down, z - dz * (left + 1))) left++;
  const x0 = x - dx * left;
  const y0 = y - down;
  const z0 = z - dz * left;
  let w = 1;
  while (w <= WIDE && !cell(x0 + dx * w, y0, z0 + dz * w)) w++;
  let h = 1;
  while (h <= TALL && !cell(x0, y0 + h, z0)) h++;
  const p: Portal = { x: x0, y: y0, z: z0, w, h, along };
  return stands(cell, p) ? p : null;
}

/** A moldura continua inteira e o vão continua livre? */
export function stands(cell: Cell, p: Portal): boolean {
  if (!dimensions(p)) return false;
  const dx = p.along === "x" ? 1 : 0;
  const dz = 1 - dx;
  for (let i = -1; i <= p.w; i++) {
    for (let j = -1; j <= p.h; j++) {
      const side = i < 0 || i === p.w;
      const cap = j < 0 || j === p.h;
      if (side && cap) continue;
      const m = cell(p.x + dx * i, p.y + j, p.z + dz * i);
      if (side || cap ? m !== M.OBSIDIAN : m !== 0) return false;
    }
  }
  return true;
}

/** Portais do jogador: a película que brilha no vão, e quem está dentro dela. */
export class Portals {
  readonly list: Portal[];
  private readonly mesh: THREE.InstancedMesh;
  private readonly world: World;
  private readonly scene: THREE.Scene;

  private lock: Portal | null = null;
  private charging: Portal | null = null;
  private elapsed = 0;
  private readonly cooldown = new WeakMap<object, { until: number; id: number }>();

  constructor(world: World, scene: THREE.Scene, sky: SkyUniforms, list: Portal[]) {
    this.world = world;
    this.scene = scene;
    this.list = [];
    if (Array.isArray(list)) for (const p of list) {
      if (!valid(p) || this.list.some(q => sameFrame(p, q))) continue;
      this.list.push(p);
      if (Number.isFinite(p.cooldown) && p.cooldown! > 0 && !this.lock) {
        p.cooldown = Math.min(REST, p.cooldown!);
        this.lock = p;
      } else delete p.cooldown;
      if (this.list.length === MAX_PORTALS) break;
    }
    this.mesh = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        forceSinglePass: true,
        uniforms: { uTime: sky.uTime, uNoise: sky.uNoise },
        vertexShader: `varying vec2 vP; varying vec2 vU; varying vec3 vTint;
          void main() {
            vU = uv;
            vTint = instanceColor;
            vP = uv * vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz));
            gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: `varying vec2 vP; varying vec2 vU; varying vec3 vTint; uniform float uTime; uniform sampler2D uNoise;
          void main() {
            vec2 p = vP * 0.12;
            float a = texture2D(uNoise, p + vec2(uTime * 0.006, -uTime * 0.011)).r;
            float b = texture2D(uNoise, p * 1.9 + vec2(-uTime * 0.009, uTime * 0.013) + a * 0.12).g;
            float vein = 1.0 - smoothstep(0.0, 0.07, abs(a - b));
            vec2 e = min(vU, 1.0 - vU);
            float rim = 1.0 - smoothstep(0.0, 0.12, min(e.x, e.y));
            vec3 c = vTint * (0.14 + 0.75 * b) + mix(vTint, vec3(1.0), 0.3) * (vein * 0.55 + rim * 0.6);
            gl_FragColor = vec4(c, 0.68 + vein * 0.2 + rim * 0.1);
            #include <colorspace_fragment>
          }`,
      }),
      MAX_PORTALS,
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 7;
    scene.add(this.mesh);
    this.paint();
  }

  /** Mantém os pares completos do save. Um arco novo escolhe o avulso
   * mais próximo, com desempate pelo mais baixo. Quebrar um par não
   * redireciona os demais, mesmo que a ordem da lista mude. */
  private pairFrames() {
    const used = new Set<number>();
    for (let n = 1; n <= MAX_PORTALS / 2; n++) {
      if (this.list.filter(p => p.pair === n).length === 2) used.add(n);
    }
    const single = this.list.filter(p => !p.pair || !used.has(p.pair));
    for (const p of single) delete p.pair;
    while (single.length >= 2) {
      const p = single.shift()!;
      single.sort((a, b) => distanceSquared(p, a) - distanceSquared(p, b) || a.y - b.y);
      let n = 1;
      while (used.has(n)) n++;
      used.add(n);
      p.pair = single.shift()!.pair = n;
    }
  }

  private paint() {
    this.pairFrames();
    const m = new THREE.Matrix4();
    // Sem portal nenhum, um plano sem tamanho mantém o material pronto.
    this.mesh.count = Math.max(1, this.list.length);
    this.mesh.setMatrixAt(0, m.makeScale(0, 0, 0));
    this.mesh.setColorAt(0, new THREE.Color(COLORS[0]));
    this.list.forEach((p, i) => {
      const x = p.along === "x";
      if (x) m.makeRotationY(0);
      else m.makeRotationY(Math.PI / 2);
      m.scale(new THREE.Vector3(p.w, p.h, 1));
      m.setPosition(p.x + (x ? p.w / 2 : 0.5), p.y + p.h / 2, p.z + (x ? 0.5 : p.w / 2));
      this.mesh.setMatrixAt(i, m);
      this.mesh.setColorAt(i, new THREE.Color(COLORS[p.pair ?? 0]));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor!.needsUpdate = true;
  }

  /** Um bloco mudou nesta célula. Devolve o que aconteceu com os portais em volta. */
  changed(x: number, y: number, z: number): "aberto" | "fechado" | "cheio" | null {
    const cell: Cell = (a, b, c) => this.world.cell(a, b, c);
    let shut = false;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i];
      const along = p.along === "x" ? x - p.x : z - p.z;
      if ((p.along === "x" ? z !== p.z : x !== p.x) || along < -1 || along > p.w || y < p.y - 1 || y > p.y + p.h || stands(cell, p)) continue;
      this.list.splice(i, 1);
      shut = true;
    }
    let made: "aberto" | "cheio" | null = null;
    const material = cell(x, y, z);
    // Um arco entupido também reabre quando se cava o último obstáculo.
    if (material === M.OBSIDIAN || material === M.AIR) {
      for (const along of ["x", "z"] as const) {
        const dx = along === "x" ? 1 : 0;
        for (const [a, b] of material === M.AIR ? [[0, 0]] : [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const p = frameAt(cell, x + dx * a, y + b, z + (1 - dx) * a, along);
          if (!p || !valid(p) || this.list.some(q => sameFrame(p, q))) continue;
          if (this.list.length >= MAX_PORTALS) made ??= "cheio";
          else {
            this.list.push(p);
            made = "aberto";
          }
        }
      }
    }
    if (shut || made === "aberto") this.paint();
    return made ?? (shut ? "fechado" : null);
  }

  /** Em qual portal este corpo está. */
  inside(x: number, y: number, z: number): Portal | null {
    const cx = Math.floor(x);
    const cy = Math.floor(y + 0.5);
    const cz = Math.floor(z);
    return (
      this.list.find((p) => {
        const i = p.along === "x" ? cx - p.x : cz - p.z;
        return i >= 0 && i < p.w && (p.along === "x" ? cz === p.z : cx === p.x) && cy >= p.y && cy < p.y + p.h;
      }) ?? null
    );
  }

  after(p: Portal): Portal | null {
    if (!p.pair || !this.list.includes(p)) return null;
    return this.list.find(q => q !== p && q.pair === p.pair) ?? null;
  }

  /** O tempo de recarga faz parte do save. Só diminui fora de qualquer película. */
  arrived(p: Portal) {
    if (this.lock) delete this.lock.cooldown;
    this.lock = p;
    p.cooldown = REST;
    this.charging = null;
    this.elapsed = 0;
  }

  /** Segundos de carga, zero ao sair e -1 ao chegar. Sair por um instante
   * consome a carga quatro vezes mais rápido do que ficar no arco. */
  charge(p: Portal | null, dt: number) {
    if (this.lock) {
      this.lock.cooldown = p ? REST : Math.max(0, (this.lock.cooldown ?? 0) - dt);
      if (this.lock.cooldown > 1e-8) return p ? -1 : 0;
      delete this.lock.cooldown;
      this.lock = null;
    }
    if (!p) {
      this.elapsed = Math.max(0, this.elapsed - 4 * dt);
      if (!this.elapsed) this.charging = null;
      return 0;
    }
    if (p !== this.charging) this.elapsed = 0;
    this.charging = p;
    this.elapsed += dt;
    return this.elapsed;
  }

  /** Só objetos próximos viajam por conta própria. Não gere terreno remoto
   * em resposta a uma flecha, nem ative criaturas fora da simulação. */
  private active(p: Portal, eye: Point) {
    if (Math.hypot(eye.x - p.x, eye.z - p.z) > 72) return false;
    for (let i = -1; i <= p.w; i++) {
      if (!this.world.has(p.x + (p.along === "x" ? i : 0), p.z + (p.along === "z" ? i : 0))) return false;
    }
    return this.whole(p);
  }

  /** Interseção contínua com a película. Um disparo pode atravessar um
   * bloco inteiro entre atualizações. Só vale a primeira entrada. */
  private crossing(start: Point, end: Point, eye: Point) {
    let hit: { from: Portal; to: Portal; t: number; at: Point } | null = null;
    for (const from of this.list) {
      const normal = from.along === "x" ? "z" : "x";
      const speed = end[normal] - start[normal];
      if (!speed) continue;
      const t = (from[normal] + 0.5 - start[normal]) / speed;
      if (t <= 0 || t > 1 || (hit && t >= hit.t)) continue;
      const axis = from.along;
      const offset = start[axis] + (end[axis] - start[axis]) * t - from[axis];
      const y = start.y + (end.y - start.y) * t;
      if (offset < 0 || offset >= from.w || y < from.y || y >= from.y + from.h) continue;
      const to = this.after(from);
      if (!to || !this.active(from, eye) || !this.active(to, eye)) continue;
      const at = { x: from.x + 0.5, y, z: from.z + 0.5 };
      at[axis] = from[axis] + offset;
      hit = { from, to, t, at };
    }
    return hit;
  }

  shoot(b: MovingPoint, dt: number, now: number, eye: Point): boolean {
    if (this.list.length < 2 || (this.cooldown.get(b)?.until ?? 0) > now) return false;
    const hit = this.crossing({ x: b.x - b.vx * dt, y: b.y - b.vy * dt, z: b.z - b.vz * dt }, b, eye);
    if (!hit) return false;
    const { from, to, at, t } = hit;
    const exit = portalExit(from, to, { ...at, yaw: 0 }, (x,y,z) => this.world.solid(x,y,z), 0.05, 0.1, false);
    if (!exit) return false;
    const c = Math.cos(exit.yaw), s = Math.sin(exit.yaw);
    const x = b.vx * c + b.vz * s;
    b.vz = b.vz * c - b.vx * s;
    b.vx = x;
    const rest = dt * (1 - t);
    b.x = exit.x + b.vx * rest;
    b.z = exit.z + b.vz * rest;
    b.y = exit.y + b.vy * rest;
    this.cooldown.set(b, { until: now + 0.1, id: 0 });
    return true;
  }

  creature(body: Point & { id: number; yaw: number; ox: number; oy: number; oz: number }, height: number,
    now: number, eye: Point, forbidden: (spot: Point) => boolean) {
    const cd = this.cooldown.get(body);
    if (this.list.length < 2 || (cd && cd.id === body.id && cd.until > now)) return null;
    if (Math.hypot(body.x - body.ox, body.z - body.oz) > 1.5) return null;
    const hit = this.crossing({ x: body.ox, y: body.oy, z: body.oz }, body, eye);
    if (!hit) return null;
    const exit = portalExit(hit.from, hit.to, { ...hit.at, yaw: body.yaw },
      (x, y, z) => this.world.solid(x,y,z) || this.world.isWater(x,y,z), 0.34, height);
    if (!exit || forbidden(exit)) return null;
    this.cooldown.set(body, { until: now + 15, id: body.id });
    return exit;
  }

  /** Reconfere apenas molduras que possam cruzar o terreno restaurado. */
  recheck(plot: { x: number; z: number; r: number }) {
    const extent = plot.r + WIDE + 1;
    for (const p of [...this.list]) {
      if (Math.abs(p.x - plot.x) > extent || Math.abs(p.z - plot.z) > extent) continue;
      if (!this.whole(p)) this.drop(p);
    }
  }

  /** O destino longe daqui caiu enquanto ninguém olhava. */
  drop(p: Portal) {
    const i = this.list.indexOf(p);
    if (i >= 0) this.list.splice(i, 1);
    this.paint();
  }

  whole(p: Portal): boolean {
    return stands((a, b, c) => this.world.cell(a, b, c), p);
  }

  dispose() {
    this.scene.remove(this.mesh);
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.dispose();
  }
}

/**
 * Coordenadas relativas ao vão, adaptadas à escala e aos eixos de Valdória.
 * Um quarto de volta muda o eixo e mantém o lado de entrada. O piso da própria
 * moldura serve de apoio, mesmo sobre um precipício. Não desembarca em um bloqueador.
 */
export function portalExit(
  from: Portal,
  to: Portal,
  hero: { x: number; y: number; z: number; yaw: number },
  blocked: (x: number, y: number, z: number) => boolean,
  radius = 0.3,
  height = 1.86,
  needWayOut = true,
) {
  const pad = radius + 0.01;
  if (![hero.x, hero.y, hero.z, hero.yaw, radius, height].every(Number.isFinite) ||
      height <= 0 || radius < 0 || height > Math.min(from.h, to.h) || pad * 2 > Math.min(from.w, to.w)) return null;
  const fraction = (n: number, space: number) => Math.min(1, Math.max(0, n / Math.max(0.01, space)));
  const lateral = fraction(hero[from.along] - from[from.along] - pad, from.w - pad * 2);
  const vertical = fraction(hero.y - from.y, from.h - height);
  const across = pad + lateral * (to.w - pad * 2);
  const up = vertical * (to.h - height);
  const rotation = from.along === to.along ? 0 : from.along === "x" ? -Math.PI / 2 : Math.PI / 2;
  // Dá preferência ao ponto equivalente. A segunda opção é a célula livre mais próxima.
  const alternatives = Array.from({ length: to.w }, (_, i) => i + 0.5)
    .sort((a, b) => Math.abs(a - across) - Math.abs(b - across));
  for (const [offset, lift] of [[across, up], ...alternatives.map(i => [i, 0])]) {
    const x = to.x + (to.along === "x" ? offset : 0.5);
    const y = to.y + lift;
    const z = to.z + (to.along === "z" ? offset : 0.5);
    const clear = (side: number) => {
      const cx = x + (to.along === "z" ? side : 0);
      const cz = z + (to.along === "x" ? side : 0);
      for (let ix = Math.floor(cx - radius); ix <= Math.floor(cx + radius); ix++)
        for (let iz = Math.floor(cz - radius); iz <= Math.floor(cz + radius); iz++)
          for (let iy = Math.floor(y); iy <= Math.floor(y + height - 0.001); iy++)
            if (blocked(ix, iy, iz)) return false;
      return true;
    };
    if (clear(0) && (!needWayOut || clear(-1) || clear(1))) return { x, y, z, yaw: hero.yaw + rotation };
    if (!needWayOut) return null;
  }
  return null;
}
