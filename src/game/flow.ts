import * as THREE from "three";
import type { SkyUniforms } from "@/game/atmosphere";
import { cellAt, cellKey, type World } from "@/game/world";

/**
 * Água que corre: nascentes nas paredes e nas cavernas, e as que o jogador
 * despeja. Ela desce enquanto houver vão e, no chão, se espalha por 7 blocos,
 * preferindo o lado onde pode voltar a cair. Fica fora da grade de blocos: não é
 * sólida e não entra na malha do terreno. Rio, lago e mar são outra água (`water.ts`).
 */

/** Força da água na célula: 8 na nascente e na queda, 1 na beira da poça. */
export type Wet = { level: number; fall: boolean; dx: number; dz: number };
type Cell = Wet & { x: number; y: number; z: number; at: number };

const FULL = 8;
/** Células que uma nascente pode ocupar. */
const CAP = 420;
const SIGHT = 56;
/** Segundos para a água avançar um bloco. */
const PACE = 0.16;
/** Nascentes que o save guarda. */
export const MAX_SPRINGS = 40;
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

/** O que o cálculo precisa saber do mundo. Assim ele roda em teste, sem tela. */
export type Bed = {
  /** null: ainda não carregou. */
  open(x: number, y: number, z: number): boolean | null;
  /** Já é água de rio, lago ou mar. */
  sea(x: number, y: number, z: number): boolean;
};

/** Até onde a água de uma nascente chega. `at` é o número de passos até ali. Devolve false se parou onde o mundo não existe. */
export function pour(bed: Bed, x: number, y: number, z: number, out: Map<number, Cell>): boolean {
  let whole = true;
  let made = 0;
  const queue: number[] = [];
  const put = (px: number, py: number, pz: number, level: number, fall: boolean, dx: number, dz: number, at: number) => {
    const room = bed.open(px, py, pz);
    if (room === null) whole = false;
    if (!room || bed.sea(px, py, pz)) return;
    const k = cellKey(px, py, pz);
    const old = out.get(k);
    if (old && (old.level > level || (old.level === level && (old.fall || !fall)))) return;
    if (!old && ++made > CAP) return;
    out.set(k, { x: px, y: py, z: pz, level, fall, dx, dz, at: Math.min(at, old?.at ?? at) });
    queue.push(k);
  };
  /** Passos em linha reta até um vão, ou 9. */
  const drop = (px: number, py: number, pz: number, dx: number, dz: number) => {
    for (let i = 1; i <= 4; i++) {
      if (!bed.open(px + dx * i, py, pz + dz * i)) return 9;
      if (bed.open(px + dx * i, py - 1, pz + dz * i)) return i;
    }
    return 9;
  };
  put(x, y, z, FULL, false, 0, 0, 0);
  for (let i = 0; i < queue.length; i++) {
    const c = out.get(queue[i])!;
    if (c.y > 1 && bed.open(c.x, c.y - 1, c.z)) {
      put(c.x, c.y - 1, c.z, FULL, true, 0, 0, c.at + 0.5);
      continue;
    }
    if (c.y > 1 && bed.sea(c.x, c.y - 1, c.z)) continue;
    if (c.level < 2) continue;
    const far = SIDES.map(([dx, dz]) => drop(c.x, c.y, c.z, dx, dz));
    const best = Math.min(...far);
    SIDES.forEach(([dx, dz], s) => {
      if (far[s] === best) put(c.x + dx, c.y, c.z + dz, c.level - 1, false, dx, dz, c.at + 1);
    });
  }
  return whole;
}

export class Flow {
  /** Nascentes do jogador. */
  readonly mine = new Set<number>();
  readonly mesh: THREE.Mesh;
  /** Quedas que batem no chão ou na água, para respingo e som. */
  readonly feet: { x: number; y: number; z: number; tall: number }[] = [];
  private cells = new Map<number, Cell>();
  private atX = 1e9;
  private atZ = 1e9;
  private seen = -1;
  private redo = true;
  private wait = 0;
  private growing = 0;
  private now = 0;
  private readonly bed: Bed;
  private readonly world: World;

  constructor(world: World, scene: THREE.Scene, sky: SkyUniforms, torch: Record<string, { value: unknown }>, mine: number[] = []) {
    this.world = world;
    for (const k of mine) this.mine.add(k);
    this.bed = {
      open: (x, y, z) => (world.has(x, z) ? !world.solid(x, y, z) && !world.isWater(x, y, z) : null),
      sea: (x, y, z) => world.has(x, z) && world.isWater(x, y, z),
    };
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), flowMaterial(sky, torch));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 7;
    // Um triângulo vazio: o material é preparado na abertura, e não na primeira cachoeira.
    this.shape(new Float32Array(9), new Float32Array(9), new Float32Array(9), [0, 1, 2]);
    scene.add(this.mesh);
  }

  /** A água que corre nesta célula, se já chegou ali. */
  look(x: number, y: number, z: number): Wet | null {
    const c = this.cells.get(cellKey(Math.floor(x), Math.floor(y), Math.floor(z)));
    return c && c.at <= this.now ? c : null;
  }

  add(x: number, y: number, z: number): boolean {
    if (this.mine.size >= MAX_SPRINGS || this.world.solid(x, y, z)) return false;
    this.mine.add(cellKey(x, y, z));
    this.redo = true;
    return true;
  }

  /** Recolhe a nascente do jogador nesta célula. */
  take(x: number, y: number, z: number): boolean {
    const had = this.mine.delete(cellKey(x, y, z));
    if (had) this.redo = true;
    return had;
  }

  update(x: number, z: number, t: number, dt: number) {
    this.now = t;
    this.wait -= dt;
    const moved = Math.hypot(x - this.atX, z - this.atZ) > 10;
    const changed = this.redo || this.world.changes !== this.seen;
    if ((moved || changed) && this.wait <= 0) this.run(x, z, moved && !changed);
    if (this.growing > 0 && t >= this.growing) this.build();
  }

  /** `calm`: só andou. A água que entra no alcance já estava ali. */
  private run(x: number, z: number, calm: boolean) {
    const old = this.cells;
    const next = new Map<number, Cell>();
    let whole = true;
    const from = [...this.world.springsNear(x, z, SIGHT)];
    for (const k of this.mine) {
      const [px, py, pz] = cellAt(k);
      // Ergueram um bloco em cima da nascente: ela acabou.
      if (this.world.has(px, pz) && this.world.solid(px, py, pz)) this.mine.delete(k);
      else if (Math.hypot(px - x, pz - z) < SIGHT) from.push({ x: px, y: py, z: pz });
    }
    for (const s of from) if (!pour(this.bed, s.x, s.y, s.z, next)) whole = false;
    const first = this.seen < 0;
    for (const [k, c] of next) {
      const had = old.get(k);
      c.at = had ? had.at : first || calm || !whole ? -1 : this.now + c.at * PACE;
    }
    // Água nova conta os passos a partir de onde a velha acabava.
    if (!first && !calm) {
      let least = Infinity;
      for (const [k, c] of next) if (!old.has(k)) least = Math.min(least, c.at);
      if (Number.isFinite(least) && least > this.now) for (const [k, c] of next) if (!old.has(k)) c.at -= least - this.now;
    }
    this.cells = next;
    this.atX = x;
    this.atZ = z;
    this.redo = false;
    this.seen = this.world.changes;
    // Parou na beira do que já foi montado: tenta de novo daqui a pouco.
    this.wait = whole ? 0.12 : 1;
    if (!whole) this.redo = true;
    this.build();
  }

  private build() {
    const pos: number[] = [];
    const nrm: number[] = [];
    const run: number[] = [];
    const idx: number[] = [];
    let soon = Infinity;
    this.feet.length = 0;
    const live = (x: number, y: number, z: number) => {
      const c = this.cells.get(cellKey(x, y, z));
      return c && c.at <= this.now ? c : null;
    };
    const tall = (c: Cell) => (live(c.x, c.y + 1, c.z) ? 1 : c.fall ? 0.94 : (c.level / FULL) * 0.86);
    const quad = (v: number[][], n: number[], f: number[][]) => {
      const b = pos.length / 3;
      v.forEach((p, i) => {
        pos.push(p[0], p[1], p[2]);
        nrm.push(n[0], n[1], n[2]);
        run.push(f[i][0], f[i][1], f[i][2]);
      });
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    };
    for (const c of this.cells.values()) {
      if (c.at > this.now) {
        soon = Math.min(soon, c.at);
        continue;
      }
      const { x, y, z } = c;
      if (c.fall && !live(x, y - 1, z)) {
        let up = y;
        while (up - y < 60 && live(x, up + 1, z)) up++;
        this.feet.push({ x: x + 0.5, y, z: z + 0.5, tall: up - y + 1 });
      }
      /** Altura e rumo da quina (cx, cz): média das células de água que a tocam. */
      const corner = (cx: number, cz: number) => {
        let h = 0;
        let n = 0;
        let fx = 0;
        let fz = 0;
        let brim = false;
        for (let k = 0; k < 4; k++) {
          const o = live(cx - (k & 1), y, cz - (k >> 1));
          if (!o) continue;
          const a = tall(o);
          if (a === 1) brim = true;
          h += a;
          fx += o.dx;
          fz += o.dz;
          n++;
        }
        return { h: brim ? 1 : h / Math.max(1, n), f: [fx / Math.max(1, n), 0, fz / Math.max(1, n)] };
      };
      const q = [corner(x, z), corner(x, z + 1), corner(x + 1, z + 1), corner(x + 1, z)];
      const at = [[x, z], [x, z + 1], [x + 1, z + 1], [x + 1, z]];
      if (!live(x, y + 1, z)) quad(at.map(([a, b], i) => [a, y + q[i].h, b]), [0, 1, 0], q.map((p) => p.f));
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4;
        const nx = at[j][1] - at[i][1];
        const nz = at[i][0] - at[j][0];
        // Lados na ordem das quinas: -x, +z, +x, -z.
        const [sx, sz] = [-nx, -nz];
        if (live(x + sx, y, z + sz) || this.world.solid(x + sx, y, z + sz)) continue;
        // Um fio para dentro: não briga com a parede do bloco vizinho.
        const inset = 0.02;
        const p = (k: number, top: boolean) => [at[k][0] - sx * inset, top ? y + q[k].h : y, at[k][1] - sz * inset];
        const f = [0, c.fall ? 1 : 0.4, 0];
        quad([p(i, true), p(i, false), p(j, false), p(j, true)], [sx, 0, sz], [f, f, f, f]);
      }
    }
    this.growing = Number.isFinite(soon) ? soon : 0;
    this.mesh.visible = idx.length > 0;
    if (idx.length) this.shape(new Float32Array(pos), new Float32Array(nrm), new Float32Array(run), idx);
  }

  private shape(pos: Float32Array, nrm: Float32Array, run: Float32Array, idx: number[]) {
    this.mesh.geometry.dispose();
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.BufferAttribute(nrm, 3));
    g.setAttribute("aRun", new THREE.BufferAttribute(run, 3));
    g.setIndex(idx);
    this.mesh.geometry = g;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}

/** `aRun`: rumo da água no chão (xz) e força da queda (y). */
function flowMaterial(sky: SkyUniforms, torch: Record<string, { value: unknown }>) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    forceSinglePass: true,
    fog: true,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTime: sky.uTime, uNoise: sky.uNoise, uSunDir: sky.uSunDir, uSunGlow: sky.uSunGlow,
      uAirLow: sky.uAirLow, uAirHigh: sky.uAirHigh, uGlowAt: torch.uGlowAt, uGlow: torch.uGlow,
    },
    vertexShader: `attribute vec3 aRun; varying vec3 vWp; varying vec3 vN; varying vec3 vRun;
      #include <fog_pars_vertex>
      void main() {
        vWp = position; vN = normal; vRun = aRun;
        vec4 mvPosition = viewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `varying vec3 vWp; varying vec3 vN; varying vec3 vRun;
      uniform sampler2D uNoise; uniform float uTime; uniform vec3 uSunDir; uniform vec3 uSunGlow; uniform vec3 uAirLow; uniform vec3 uAirHigh; uniform vec3 uGlowAt; uniform vec3 uGlow;
      #include <fog_pars_fragment>
      void main() {
        vec3 eye = normalize(cameraPosition - vWp);
        bool side = vN.y < 0.5;
        float a; float foam; vec3 n = vN;
        if (side) {
          // Lençol caindo: fios compridos que aceleram para baixo.
          float h = dot(vWp.xz, vec2(abs(vN.z), abs(vN.x)));
          float go = uTime * (0.25 + vRun.y * 0.5);
          float s1 = texture2D(uNoise, vec2(h * 0.31, vWp.y * 0.055 + go)).g;
          float s2 = texture2D(uNoise, vec2(h * 0.73 + 0.4, vWp.y * 0.11 + go * 1.6)).r;
          foam = smoothstep(0.42, 0.72, s1 * 0.6 + s2 * 0.45);
          n = normalize(vN + vec3(abs(vN.z), 0.0, abs(vN.x)) * (s1 - s2) * 1.6);
          a = 0.62 + foam * 0.34;
        } else {
          // Duas fases que se revezam: a correnteza anda sem esticar o desenho.
          vec2 go = vRun.xz * 0.36;
          float p0 = fract(uTime * 0.55); float p1 = fract(uTime * 0.55 + 0.5);
          vec2 q = vWp.xz * 0.19;
          vec2 w0 = texture2D(uNoise, q - go * p0).rg; vec2 w1 = texture2D(uNoise, q + 0.37 - go * p1).rg;
          float k = abs(1.0 - 2.0 * p0);
          vec2 w = mix(w0, w1, k);
          foam = smoothstep(0.56, 0.74, w.g) * (0.25 + length(vRun.xz) * 0.55);
          n = normalize(vec3((w.r - 0.5) * 0.9, 1.0, (w.g - 0.5) * 0.9));
          a = 0.55 + foam * 0.35;
        }
        float fres = 0.05 + 0.95 * pow(1.0 - abs(dot(n, eye)), 4.0);
        vec3 lit = uAirLow * 0.62 + uSunGlow * (0.22 + 0.3 * max(0.0, dot(n, uSunDir))) + 0.012;
        vec3 toGlow = uGlowAt - vWp; float gd = length(toGlow);
        lit += uGlow * 0.5 / (1.0 + gd * gd * 0.09);
        vec3 c = mix(lit * vec3(0.16, 0.5, 0.56), uAirHigh * 0.8 + uAirLow * 0.2, fres * 0.7);
        c = mix(c, lit * vec3(1.05, 1.18, 1.2), foam);
        c += uSunGlow * pow(max(0.0, dot(reflect(-eye, n), uSunDir)), 90.0) * 2.0;
        gl_FragColor = vec4(c, min(0.97, a + fres * 0.3));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
}
