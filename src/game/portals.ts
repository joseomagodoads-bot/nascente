import * as THREE from "three";
import type { SkyUniforms } from "@/game/atmosphere";
import { M } from "@/game/blocks";
import type { World } from "@/game/world";

/** Portal erguido pelo jogador: um vão retangular em pé, cercado de obsidiana. `along` é o eixo da largura. */
export type Portal = { x: number; y: number; z: number; w: number; h: number; along: "x" | "z" };

export const MAX_PORTALS = 12;
const WIDE = 5;
const TALL = 6;

type Cell = (x: number, y: number, z: number) => number;

/** O vão que contém esta célula, se a moldura em volta dele está fechada. As quinas não contam. */
export function frameAt(cell: Cell, x: number, y: number, z: number, along: "x" | "z"): Portal | null {
  const dx = along === "x" ? 1 : 0;
  const dz = 1 - dx;
  if (cell(x, y, z)) return null;
  let down = 0;
  while (down < TALL && !cell(x, y - down - 1, z)) down++;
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
  if (p.w < 2 || p.w > WIDE || p.h < 3 || p.h > TALL) return false;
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

  constructor(world: World, scene: THREE.Scene, sky: SkyUniforms, list: Portal[]) {
    this.world = world;
    this.scene = scene;
    this.list = list;
    this.mesh = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        forceSinglePass: true,
        uniforms: { uTime: sky.uTime, uNoise: sky.uNoise },
        vertexShader: `varying vec2 vP; varying vec2 vU;
          void main() {
            vU = uv;
            vP = uv * vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz));
            gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: `varying vec2 vP; varying vec2 vU; uniform float uTime; uniform sampler2D uNoise;
          void main() {
            vec2 p = vP * 0.12;
            float a = texture2D(uNoise, p + vec2(uTime * 0.006, -uTime * 0.011)).r;
            float b = texture2D(uNoise, p * 1.9 + vec2(-uTime * 0.009, uTime * 0.013) + a * 0.12).g;
            float vein = 1.0 - smoothstep(0.0, 0.07, abs(a - b));
            vec2 e = min(vU, 1.0 - vU);
            float rim = 1.0 - smoothstep(0.0, 0.12, min(e.x, e.y));
            vec3 c = mix(vec3(0.16, 0.03, 0.4), vec3(0.62, 0.28, 1.0), b) + vec3(0.8, 0.6, 1.0) * vein * 0.55 + vec3(0.5, 0.25, 0.9) * rim * 0.6;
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

  private paint() {
    const m = new THREE.Matrix4();
    // Sem portal nenhum, um plano sem tamanho mantém o material pronto.
    this.mesh.count = Math.max(1, this.list.length);
    this.mesh.setMatrixAt(0, m.makeScale(0, 0, 0));
    this.list.forEach((p, i) => {
      const x = p.along === "x";
      if (x) m.makeRotationY(0);
      else m.makeRotationY(Math.PI / 2);
      m.scale(new THREE.Vector3(p.w, p.h, 1));
      m.setPosition(p.x + (x ? p.w / 2 : 0.5), p.y + p.h / 2, p.z + (x ? 0.5 : p.w / 2));
      this.mesh.setMatrixAt(i, m);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  /** Um bloco mudou nesta célula. Devolve o que aconteceu com os portais em volta. */
  changed(x: number, y: number, z: number): "aberto" | "fechado" | "cheio" | null {
    const cell: Cell = (a, b, c) => this.world.cell(a, b, c);
    let shut = false;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i];
      if (Math.abs(p.x - x) > 8 || Math.abs(p.z - z) > 8 || Math.abs(p.y - y) > 8 || stands(cell, p)) continue;
      this.list.splice(i, 1);
      shut = true;
    }
    let made: "aberto" | "cheio" | null = null;
    if (cell(x, y, z) === M.OBSIDIAN) {
      for (const along of ["x", "z"] as const) {
        const dx = along === "x" ? 1 : 0;
        for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const p = frameAt(cell, x + dx * a, y + b, z + (1 - dx) * a, along);
          if (!p || made || this.list.some((q) => q.x === p.x && q.y === p.y && q.z === p.z && q.along === along)) continue;
          if (this.list.length >= MAX_PORTALS) made = "cheio";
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

  /** O próximo da fila, na ordem em que foram erguidos. */
  after(p: Portal): Portal | null {
    if (this.list.length < 2) return null;
    return this.list[(this.list.indexOf(p) + 1) % this.list.length];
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
) {
  const pad = radius + 0.01;
  const height = 1.86;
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
    let clear = true;
    for (let ix = Math.floor(x - radius); ix <= Math.floor(x + radius); ix++)
      for (let iz = Math.floor(z - radius); iz <= Math.floor(z + radius); iz++)
        for (let iy = Math.floor(y); iy <= Math.floor(y + height - 0.001); iy++)
          if (blocked(ix, iy, iz)) clear = false;
    if (clear) return { x, y, z, yaw: hero.yaw + rotation };
  }
  return null;
}
