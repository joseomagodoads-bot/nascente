import * as THREE from "three";
import { LAVA_VERTEX, LAVA_FRAGMENT } from "@/game/lava-shader";
import type { SkyUniforms } from "@/game/atmosphere";
import { cellAt, cellKey, LIMIT, MAX_Y, MIN_Y, type World } from "@/game/world";

/**
 * Água que corre: nascentes nas paredes e nas cavernas, e as que o jogador
 * despeja. Ela desce enquanto houver vão e, no chão, se espalha por 7 blocos,
 * preferindo o lado onde pode voltar a cair. Fica fora da grade de blocos: não é
 * sólida e não entra na malha do terreno. Rio, lago e mar são outra água (`water.ts`).
 */

/** Força da água na célula: 8 na nascente e na queda, 1 na beira da poça. */
export type Wet = { level: number; fall: boolean; dx: number; dz: number };
type Cell = Wet & { x: number; y: number; z: number; at: number; until?: number };

const FULL = 8;
const SOURCE: Wet = {level: FULL, fall: false, dx: 0, dz: 0};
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

function valid(x: number, y: number, z: number) {
  return Number.isInteger(x) && Number.isInteger(y) && Number.isInteger(z)
    && Math.abs(x) < LIMIT && Math.abs(z) < LIMIT && y >= MIN_Y && y < MAX_Y;
}

function depth(c: Wet) {
  return c.fall ? 0.94 : 0.86 * c.level / FULL;
}

function upstream(c: Cell) {
  return c.fall ? cellKey(c.x, c.y + 1, c.z) : cellKey(c.x - c.dx, c.y, c.z - c.dz);
}

/** Até onde a água de uma nascente chega. `at` é o número de passos até ali. Devolve false se parou onde o mundo não existe. */
export function pour(bed: Bed, x: number, y: number, z: number, out: Map<number, Cell>, loss = 1): boolean {
  if (!valid(x, y, z)) return true;
  let whole = true;
  let made = 0;
  // As buscas vizinhas consultam o mesmo terreno. Não repita as leituras do mundo.
  const WALL = 0, FLOOR = 1, DROP = 2;
  const terrain = new Map<number, number>();
  const room = (px: number, py: number, pz: number) => {
    const k = cellKey(px, py, pz);
    const cached = terrain.get(k);
    if (cached !== undefined) return cached;
    const open = valid(px, py, pz) ? bed.open(px, py, pz) : false;
    if (open === null) whole = false;
    let state = WALL;
    if (open && !bed.sea(px, py, pz)) {
      const below = py === MIN_Y || bed.open(px, py - 1, pz);
      if (below === null) whole = false;
      state = below || bed.sea(px, py - 1, pz) ? DROP : FLOOR;
    }
    terrain.set(k, state);
    return state;
  };

  // Busca em largura num quadrado de 9x9. Cada bit guarda uma saída inicial.
  // Em um empate, os dois braços da corrente seguem a curva até o desnível.
  const radius = loss === 2 ? 2 : 4;
  const width = 2 * radius + 1;
  const center = radius * width + radius;
  const distance = new Uint8Array(width * width);
  const exits = new Uint8Array(width * width);
  const search = new Uint8Array(width * width);
  const directions = (c: Cell) => {
    distance.fill(255);
    distance[center] = 0;
    search[0] = center;
    let start = 0;
    let end = 1;
    for (let step = 1; step <= Math.min(radius, c.level - 1); step++) {
      const stop = end;
      let best = 0;
      for (; start < stop; start++) {
        const q = search[start];
        const px = c.x + q % width - radius;
        const pz = c.z + Math.floor(q / width) - radius;
        for (let i = 0; i < SIDES.length; i++) {
          const [dx, dz] = SIDES[i];
          const n = q + dx + dz * width;
          if (distance[n] < step) continue;
          const state = room(px + dx, c.y, pz + dz);
          if (state === WALL) continue;
          const way = step === 1 ? 1 << i : exits[q];
          if (state === DROP) best |= way;
          else if (distance[n] === step) exits[n] |= way;
          else {
            distance[n] = step;
            exits[n] = way;
            search[end++] = n;
          }
        }
      }
      if (best) return best;
      if (start === end) break;
    }
    return 0b1111;
  };

  const queue: Cell[] = [];
  const put = (px: number, py: number, pz: number, level: number, fall: boolean, dx: number, dz: number, at: number) => {
    if (room(px, py, pz) === WALL) return;
    const k = cellKey(px, py, pz);
    const old = out.get(k);
    if (old && (old.level > level || (old.level === level && (!old.fall || fall)))) return;
    if (!old && ++made > CAP) return;
    const c = { x: px, y: py, z: pz, level, fall, dx, dz, at };
    out.set(k, c);
    queue.push(c);
  };
  put(x, y, z, FULL, false, 0, 0, 0);
  for (let i = 0; i < queue.length; i++) {
    const c = queue[i];
    if (out.get(cellKey(c.x, c.y, c.z)) !== c) continue;
    if (room(c.x, c.y, c.z) === DROP) {
      put(c.x, c.y - 1, c.z, FULL, true, 0, 0, c.at + 0.5);
      continue;
    }
    if (c.level <= loss) continue;
    const ways = directions(c);
    for (let side = 0; side < SIDES.length; side++) {
      if (!(ways & (1 << side))) continue;
      const [dx, dz] = SIDES[side];
      put(c.x + dx, c.y, c.z + dz, c.level - loss, false, dx, dz, c.at + 1);
    }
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
  private atY?: number;
  private loadedLava = -1;
  private closeSources: { x: number; y: number; z: number }[] = [];
  private seen = -1;
  private readonly natural = new Set<number>();
  private edit = false;
  private retry = false;
  private wait = 0;
  private growing = 0;
  private now = 0;
  private readonly bed: Bed;
  private readonly world: World;
  private readonly hot: boolean;

  /** Apenas células já alcançadas pelo líquido, sem expor a malha ao motor. */
  *active(near?: {x: number; y: number; z: number}) {
    const nearby = (c: {x: number; y: number; z: number}) => !near ||
      (Math.abs(near.x-c.x)<10 && Math.abs(near.y-c.y)<11 && Math.abs(near.z-c.z)<10);
    for (const s of this.closeSources) if (nearby(s) && this.world.moltenAt(s.x,s.y,s.z)) yield s;
    for (const c of this.cells.values()) {
      if (nearby(c) && c.at <= this.now && (c.until === undefined || c.until > this.now)) yield c;
    }
  }

  constructor(world: World, scene: THREE.Scene, sky: SkyUniforms, torch: Record<string, { value: unknown }>, mine: number[] = [], hot = false) {
    this.hot = hot;
    this.world = world;
    for (const k of Array.isArray(mine) ? mine : []) {
      if (this.mine.size >= MAX_SPRINGS) break;
      if (Number.isSafeInteger(k) && valid(...cellAt(k))) this.mine.add(k);
    }
    this.bed = {
      open: (x, y, z) => (world.has(x, z) ? !world.solid(x, y, z) && !world.moltenAt?.(x,y,z) && !world.isWater(x, y, z) : null),
      sea: (x, y, z) => world.has(x, z) && world.isWater(x, y, z),
    };
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), flowMaterial(sky, torch, hot));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 7;
    // Um triângulo vazio: o material é preparado na abertura, e não na primeira cachoeira.
    this.shape(new Float32Array(9), new Float32Array(9), new Float32Array(9), [0, 1, 2]);
    scene.add(this.mesh);
  }

  /** A água que corre nesta célula, se já chegou ali. */
  look(x: number, y: number, z: number): Wet | null {
    x = Math.floor(x); y = Math.floor(y); z = Math.floor(z);
    if (this.hot && this.world.moltenAt?.(x, y, z)) return SOURCE;
    const c = this.cells.get(cellKey(x, y, z));
    return c && c.at <= this.now && (c.until === undefined || c.until > this.now) ? c : null;
  }

  /** Altura absoluta da superfície, mesmo no meio de uma coluna de água. */
  surfaceAt(x: number, y: number, z: number): number | null {
    let top = Math.floor(y);
    let c = this.look(x, top, z);
    if (!c) return null;
    while (top + 1 < MAX_Y) {
      const above = this.look(x, top + 1, z);
      if (!above) break;
      top++;
      c = above;
    }
    return top + depth(c);
  }

  /** Uma queda tem força máxima, mas não é uma nascente que se pode recolher. */
  source(x: number, y: number, z: number): "player" | "natural" | null {
    if (!valid(x, y, z)) return null;
    const k = cellKey(x, y, z);
    if (this.hot && this.world.moltenAt?.(x,y,z)) return "natural";
    const natural = !this.hot && (Math.hypot(x - this.atX, z - this.atZ) <= SIGHT
      ? this.natural.has(k)
      : this.world.springsNear(x, z, 0).some((s) => s.x === x && s.y === y && s.z === z));
    if ((!natural && !this.mine.has(k)) || !this.bed.open(x, y, z)) return null;
    return natural ? "natural" : "player";
  }

  canAdd(x: number, y: number, z: number): boolean {
    return this.mine.size < MAX_SPRINGS && valid(x, y, z) && !!this.bed.open(x, y, z)
      && !this.source(x, y, z) && !this.look(x, y, z);
  }

  add(x: number, y: number, z: number): boolean {
    if (!this.canAdd(x,y,z)) return false;
    this.mine.add(cellKey(x, y, z));
    this.edit = true;
    return true;
  }

  /** Recolhe a nascente do jogador nesta célula. */
  take(x: number, y: number, z: number): boolean {
    if (this.source(x, y, z) !== "player") return false;
    this.mine.delete(cellKey(x, y, z));
    this.edit = true;
    return true;
  }

  update(x: number, z: number, t: number, dt: number, y?: number) {
    this.now = t;
    this.wait -= dt;
    const moved = Math.hypot(x - this.atX, z - this.atZ) > 10 ||
      (this.hot && (this.world.lavaRevision !== this.loadedLava || (y !== undefined && Math.abs(y - (this.atY ?? Infinity)) > 10)));
    const changed = this.edit || this.world.changes !== this.seen;
    if (changed || (this.wait <= 0 && (moved || this.retry))) this.run(x, z, !this.edit && (this.seen < 0 || (moved && !changed)), y);
    if (this.growing > 0 && t >= this.growing) this.build();
  }

  /** Ao entrar na região as nascentes já existem. Edições sempre avançam em etapas. */
  private run(x: number, z: number, calm: boolean, y?: number) {
    const old = this.cells;
    const next = new Map<number, Cell>();
    let whole = true;
    const from = this.hot ? [] : [...this.world.springsNear(x, z, SIGHT)];
    const pace = this.hot ? 0.55 : PACE;
    this.natural.clear();
    for (const s of from) this.natural.add(cellKey(s.x, s.y, s.z));
    for (const k of this.mine) {
      const [px, py, pz] = cellAt(k);
      // Uma nascente não sobrevive dentro de uma parede nem vira cópia de uma natural.
      if (this.natural.has(k) || this.bed.open(px, py, pz) === false) this.mine.delete(k);
      else if (Math.hypot(px - x, pz - z) < SIGHT) from.push({ x: px, y: py, z: pz });
    }
    // O lago natural já tem malha. Só as bordas que podem vazar alimentam
    // a correnteza. A célula-mãe fica na busca para marcar o tempo de chegada.
    if (this.hot && this.world.lavaNear) {
      this.closeSources = [];
      this.atY = y;
      this.loadedLava = this.world.lavaRevision;
      const edge: typeof from = [];
      for (const s of this.world.lavaNear(x,z,32,y)) {
        const {x:a,y:b,z:c} = s;
        if (Math.abs(x-a) <= 21 && Math.abs(z-c) <= 21 && (y === undefined || Math.abs(y-b) <= 21)) this.closeSources.push(s);
        if ((b > MIN_Y && this.bed.open(a,b-1,c)) || SIDES.some(([dx,dz]) => this.bed.open(a+dx,b,c+dz))) edge.push(s);
      }
      const distance = (s: (typeof edge)[number]) => (s.x-x)**2 + (s.z-z)**2 + (s.y-(y ?? s.y))**2;
      edge.sort((a,b) => distance(a)-distance(b));
      // Limite de vazões por região em aparelhos de pouca memória.
      for (const s of edge.slice(0, 80)) {
        const k = cellKey(s.x,s.y,s.z);
        if (next.size >= 1250) break;
        // Um degrau renova a força da lâmina. Em encostas longas, limite a
        // distância da fonte sem interromper quedas verticais nem represar o balde.
        const bed = {sea:this.bed.sea, open:(a:number,b:number,c:number) =>
          (a===s.x && b===s.y && c===s.z) ||
          ((a-s.x)**2 + (c-s.z)**2 <= 36 && this.bed.open(a,b,c))};
        if (!pour(bed,s.x,s.y,s.z,next,2)) whole = false;
        this.natural.add(k);
      }
    }
    for (const s of from) if (!pour(this.bed, s.x, s.y, s.z, next, this.hot ? 2 : 1)) whole = false;

    // Cada ramal começa na última célula molhada do próprio caminho. Uma edição
    // distante não reinicia o relógio de um trecho que ainda está enchendo.
    const timed = new Set<number>();
    const arrive = (k: number, c: Cell): number => {
      if (timed.has(k)) return c.at;
      timed.add(k);
      const had = old.get(k);
      if (had && (had.until === undefined || had.until > this.now)
        && (had.at <= this.now || upstream(had) === upstream(c))) return c.at = had.at;
      if (calm) return c.at = -1;
      const prev = upstream(c);
      const parent = prev !== k ? next.get(prev) : undefined;
      return c.at = parent ? Math.max(this.now, arrive(prev, parent)) + (c.fall ? 0.5 : 1) * pace : this.now;
    };
    for (const [k, c] of next) arrive(k, c);
    if (this.hot) for (const k of this.natural) next.delete(k);

    // Esgote só o trecho que perdeu alimentação. Um bloco recém-colocado e a
    // nascente recolhida ficam secos já neste quadro, sem água dentro da parede.
    const drain = (k: number, c: Cell): number => {
      if (next.has(k)) return this.now;
      if (c.until !== undefined) return c.until;
      if (c.at > this.now || !this.bed.open(c.x, c.y, c.z)) return this.now;
      const prev = upstream(c);
      if (prev === k) return this.now;
      const parent = old.get(prev);
      return c.until = (parent ? drain(prev, parent) : this.now) + (c.fall ? 0.5 : 1) * pace;
    };
    if (!calm) {
      const drying: [number, Cell][] = [];
      for (const [k, c] of old) {
        if (!next.has(k) && this.bed.open(c.x, c.y, c.z) && drain(k, c) > this.now) drying.push([k, c]);
      }
      for (const [k, c] of drying) next.set(k, c);
    }
    this.cells = next;
    this.atX = x;
    this.atZ = z;
    this.edit = false;
    this.seen = this.world.changes;
    this.retry = !whole;
    this.wait = 1;
    this.build();
  }

  private build() {
    const pos: number[] = [];
    const nrm: number[] = [];
    const run: number[] = [];
    const idx: number[] = [];
    let soon = Infinity;
    this.feet.length = 0;
    for (const [k, c] of this.cells) {
      if (c.until === undefined) continue;
      if (c.until <= this.now) this.cells.delete(k);
      else soon = Math.min(soon, c.until);
    }
    const live = (x: number, y: number, z: number) => {
      const c = this.cells.get(cellKey(x, y, z));
      return c && c.at <= this.now ? c : null;
    };
    const tall = (c: Cell) => (this.look(c.x, c.y + 1, c.z) ? 1 : depth(c));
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
      if (c.fall && y > MIN_Y && this.bed.open(x, y - 1, z) === false) {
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
        let source = false;
        for (let k = 0; k < 4; k++) {
          const px = cx - (k & 1), pz = cz - (k >> 1);
          if (this.hot && this.world.moltenAt?.(px,y,pz)) {
            if (this.world.moltenAt(px,y+1,pz)) return { h:1, f:[0,0,0] };
            source = true;
            continue;
          }
          const o = live(px, y, pz);
          if (!o) continue;
          const a = tall(o);
          if (a === 1) brim = true;
          h += a;
          fx += o.dx;
          fz += o.dz;
          n++;
        }
        if (source) return { h:0.86, f:[0,0,0] };
        return { h: brim ? 1 : h / Math.max(1, n), f: [fx / Math.max(1, n), 0, fz / Math.max(1, n)] };
      };
      const q = [corner(x, z), corner(x, z + 1), corner(x + 1, z + 1), corner(x + 1, z)];
      const at = [[x, z], [x, z + 1], [x + 1, z + 1], [x + 1, z]];
      if (!this.look(x, y + 1, z)) quad(at.map(([a, b], i) => [a, y + q[i].h, b]), [0, 1, 0], q.map((p) => p.f));
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4;
        const nx = at[j][1] - at[i][1];
        const nz = at[i][0] - at[j][0];
        // Lados na ordem das quinas: -x, +z, +x, -z.
        const [sx, sz] = [-nx, -nz];
        if (this.look(x + sx, y, z + sz) || !this.world.has(x + sx, z + sz) || this.world.solid(x + sx, y, z + sz)) continue;
        // Um fio para dentro: não briga com a parede do bloco vizinho.
        const inset = this.hot ? 0 : 0.02;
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
function flowMaterial(sky: SkyUniforms, torch: Record<string, { value: unknown }>, hot: boolean) {
  return new THREE.ShaderMaterial({
    transparent: !hot,
    depthWrite: hot,
    defines: hot ? { MOLTEN: 1 } : {},
    side: THREE.DoubleSide,
    forceSinglePass: true,
    fog: true,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTime: sky.uTime, uNoise: sky.uNoise, uSunDir: sky.uSunDir, uSunGlow: sky.uSunGlow,
      uAirLow: sky.uAirLow, uAirHigh: sky.uAirHigh, uFineSky: sky.uFineSky, uGlowAt: torch.uGlowAt, uGlow: torch.uGlow,
    },
    vertexShader: `attribute vec3 aRun; varying vec3 vWp; varying vec3 vN; varying vec3 vRun;
      #include <fog_pars_vertex>
      #ifdef MOLTEN
      uniform float uTime;
      ${LAVA_VERTEX}
      #endif
      void main() {
        vWp = position; vN = normal; vRun = aRun;
        #ifdef MOLTEN
        vWp.y += lavaWave(vWp.xz, uTime) * smoothstep(0.02, 0.75, fract(vWp.y));
        #endif
        vec4 mvPosition = viewMatrix * vec4(vWp, 1.0); gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `varying vec3 vWp; varying vec3 vN; varying vec3 vRun;
      uniform sampler2D uNoise; uniform float uTime; uniform vec3 uSunDir; uniform vec3 uSunGlow; uniform vec3 uAirLow; uniform vec3 uAirHigh; uniform vec3 uGlowAt; uniform vec3 uGlow; uniform float uFineSky;
      #include <fog_pars_fragment>
      #ifdef MOLTEN
      ${LAVA_FRAGMENT}
      #endif
      void main() {
        vec3 eye = normalize(cameraPosition - vWp);
        bool side = vN.y < 0.5;
        #ifdef MOLTEN
        gl_FragColor = vec4(lavaColor(vWp, vN, vRun, uFineSky), 1.0);
        #else
        bool fine = uFineSky > 0.5 && distance(cameraPosition, vWp) < 28.0;
        float a; float foam; vec3 n = vN;
        if (side) {
          // Na queda a espuma acompanha a lâmina. As bordas da poça são translúcidas.
          float h = dot(vWp.xz, abs(vN.zx));
          float speed = uTime * (0.104 + vRun.y * 0.31);
          float veil = texture2D(uNoise, vec2(h * 0.35, vWp.y * 0.073 + speed)).g;
          vec2 yarn = texture2D(uNoise, vec2(h * 0.89 + veil * 0.046, vWp.y * 0.15 + speed * 1.72)).rg;
          float threads = fine ? texture2D(uNoise, vec2(h * 2.43, vWp.y * 0.31 + speed * 3.4)).g : yarn.y;
          float falling = smoothstep(0.4, 0.95, vRun.y);
          foam = smoothstep(0.447, 0.70, veil * 0.47 + yarn.x * 0.31 + threads * 0.22) * (0.23 + falling * 0.73);
          n = normalize(vN + vec3(abs(vN.z), 0.0, abs(vN.x)) * (veil - yarn.x) * 0.84 + vec3(0.0, (yarn.y - 0.5) * 0.54, 0.0));
          a = 0.26 + falling * 0.21;
        } else {
          // As duas fases correm no sentido da vazão sem um salto na emenda.
          vec2 go = vRun.xz * 0.35;
          float p0 = fract(uTime * 0.51);
          vec2 uv = vWp.xz * 0.21;
          vec3 w0 = texture2D(uNoise, uv - go * p0).rgb;
          vec3 w1 = texture2D(uNoise, uv + 0.37 - go * fract(p0 + 0.5)).rgb;
          vec3 w = mix(w0, w1, abs(1.0 - 2.0 * p0)) - 0.5;
          if (fine) w += (texture2D(uNoise, vWp.xz * 0.75 + w.rb * 0.11 - vec2(0.035, 0.064) * uTime).rgb - 0.5) * 0.43;
          float current = min(1.0, length(vRun.xz));
          float thickness = fract(vWp.y - 0.02) + 0.02;
          foam = smoothstep(0.125, 0.31, w.g) * (0.13 + current * 0.55);
          n = normalize(vec3(w.r * 0.39, 1.0, w.g * 0.39));
          a = 0.12 + 0.28 * thickness + current * 0.038;
        }
        float fres = 0.043 + 0.91 * pow(max(0.0, 1.0 - abs(dot(n, eye))), 4.45);
        vec3 r = reflect(-eye, n);
        vec3 sky = mix(uAirLow, uAirHigh, 1.0 - exp(-4.55 * abs(r.y)));
        vec3 lit = uAirLow * 0.59 + uSunGlow * (0.16 + 0.25 * max(0.0, dot(n, uSunDir))) + 0.012;
        vec3 toGlow = uGlowAt - vWp;
        lit += uGlow * 0.5 / (1.0 + dot(toGlow, toGlow) * 0.09);
        float shine = pow(max(0.0, dot(r, uSunDir)), 185.0);
        a += (1.0 - a) * fres;
        vec3 c = mix(lit * vec3(0.074, 0.345, 0.368), sky * vec3(0.78, 0.89, 0.96), fres / a);
        c = mix(c, lit * vec3(1.0, 1.17, 1.21), foam) + uSunGlow * shine * 2.1;
        gl_FragColor = vec4(c, mix(a, 0.986, max(foam, shine)));
        #endif
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
}
