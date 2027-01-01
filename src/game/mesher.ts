import { BLOCKS } from "@/game/content";
import { doorArt } from "@/game/door-art";
import { isDoor, doorTop, doorOpen, doorRight, doorAlongZ } from "@/game/door";
import { SKY_ISLANDS, skyPlan } from "@/game/sky-islands";
import { DEFS, M, SPRITE, TEX, type Rgb } from "@/game/blocks";
import { FLORA } from "@/game/foliage";
import { clamp, fbm, hash01, smooth, step01 } from "@/game/noise";
import { CARVE, SITES, type Blueprint } from "@/game/structures";
import { CAVE_TOP, CHUNK, MAX_Y, MIN_Y, SPAWN_X, SPAWN_Z, WATER, WATER_GAP, cellAt, cellKey, chunkId, type Chunk, type Tree, type World } from "@/game/world";

/** Malha pronta para virar BufferGeometry. As posições contam a partir de `at`, para não perder precisão longe do zero. */
export type Mesh = {
  at: [number, number];
  /** Esfera que envolve tudo: x, y, z, raio. */
  ball: [number, number, number, number];
  /** Mínimo e máximo locais para o descarte pela câmera. */
  box: [number, number, number, number, number, number];
  pos: Float32Array;
  /** xyz normal; w altura da folha em 1/32 de bloco. */
  nrm: Int8Array;
  /** rgb raiz da cor, a luz ambiente. */
  col: Uint8Array;
  /** Blocos: rgb luz das lâmpadas, a camada. Folhagem: u, v, balanço, camada. */
  ext: Uint8Array;
  idx: Uint16Array | Uint32Array;
  /** Altura do chão e das copas a cada quatro blocos, só no horizonte. */
  skyline?: Uint8Array;
};

/** Junta quadriláteros num buffer que cresce e é reaproveitado entre malhas. */
class Quads {
  private pos = new Float32Array(4096 * 12);
  private nrm = new Int8Array(4096 * 16);
  private col = new Uint8Array(4096 * 16);
  private ext = new Uint8Array(4096 * 16);
  private idx = new Uint32Array(4096 * 6);
  private v = 0;
  private i = 0;
  private ox = 0;
  private oz = 0;

  reset(ox: number, oz: number) {
    this.v = 0;
    this.i = 0;
    this.ox = ox;
    this.oz = oz;
  }

  vert(x: number, y: number, z: number, nx: number, ny: number, nz: number, nw: number, r: number, g: number, b: number, a: number, e0: number, e1: number, e2: number, e3: number) {
    if ((this.v + 1) * 4 > this.nrm.length) this.grow();
    const p = this.v * 3;
    const q = this.v * 4;
    this.pos[p] = x - this.ox;
    this.pos[p + 1] = y;
    this.pos[p + 2] = z - this.oz;
    this.nrm[q] = nx * 127;
    this.nrm[q + 1] = ny * 127;
    this.nrm[q + 2] = nz * 127;
    this.nrm[q + 3] = nw;
    this.col[q] = Math.min(255, Math.sqrt(r) * 255);
    this.col[q + 1] = Math.min(255, Math.sqrt(g) * 255);
    this.col[q + 2] = Math.min(255, Math.sqrt(b) * 255);
    this.col[q + 3] = a * 255;
    this.ext[q] = e0;
    this.ext[q + 1] = e1;
    this.ext[q + 2] = e2;
    this.ext[q + 3] = e3;
    return this.v++;
  }

  /** Copas distantes usam os mesmos vértices em mais de uma face. */
  triangle(a: number, b: number, c: number) {
    if (this.i + 3 > this.idx.length) this.growIndex();
    this.idx[this.i++] = a;
    this.idx[this.i++] = b;
    this.idx[this.i++] = c;
  }

  private growIndex() {
    const next = new Uint32Array(this.idx.length * 2);
    next.set(this.idx);
    this.idx = next;
  }

  /** Fecha os quatro últimos vértices num quadrilátero. */
  close(flip = false) {
    if (this.i + 6 > this.idx.length) this.growIndex();
    const b = this.v - 4;
    const o = this.i;
    this.idx[o] = flip ? b + 1 : b;
    this.idx[o + 1] = flip ? b + 2 : b + 1;
    this.idx[o + 2] = flip ? b + 3 : b + 2;
    this.idx[o + 3] = flip ? b + 1 : b;
    this.idx[o + 4] = flip ? b + 3 : b + 2;
    this.idx[o + 5] = flip ? b : b + 3;
    this.i += 6;
  }

  private grow() {
    const big = <T extends Float32Array | Int8Array | Uint8Array | Uint32Array>(old: T, make: new (n: number) => T) => {
      const next = new make(old.length * 2);
      next.set(old);
      return next;
    };
    this.pos = big(this.pos, Float32Array);
    this.nrm = big(this.nrm, Int8Array);
    this.col = big(this.col, Uint8Array);
    this.ext = big(this.ext, Uint8Array);
  }

  take(): Mesh | null {
    if (!this.i) return null;
    const lo = [1e9, 1e9, 1e9];
    const hi = [-1e9, -1e9, -1e9];
    for (let i = 0, n = this.v * 3; i < n; i++) {
      const v = this.pos[i];
      const k = i % 3;
      if (v < lo[k]) lo[k] = v;
      if (v > hi[k]) hi[k] = v;
    }
    const idx = this.idx.subarray(0, this.i);
    return {
      at: [this.ox, this.oz],
      ball: [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2, Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2],
      box: [lo[0], lo[1], lo[2], hi[0], hi[1], hi[2]],
      pos: this.pos.slice(0, this.v * 3),
      nrm: this.nrm.slice(0, this.v * 4),
      col: this.col.slice(0, this.v * 4),
      ext: this.ext.slice(0, this.v * 4),
      idx: this.v < 65536 ? new Uint16Array(idx) : idx.slice(),
    };
  }
}

export type ChunkMeshes = { solid: Mesh | null; tree: Mesh | null; leaves: Mesh | null; grass: Mesh | null };

const solidQ = new Quads();
const treeQ = new Quads();
const leafQ = new Quads();
const grassQ = new Quads();

/** Eixos (u, v) de cada face, em ordem anti-horária vista de fora. */
const FACES: { n: [number, number, number]; u: [number, number, number]; v: [number, number, number] }[] = [
  { n: [1, 0, 0], u: [0, 1, 0], v: [0, 0, 1] },
  { n: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0] },
  { n: [0, 1, 0], u: [0, 0, 1], v: [1, 0, 0] },
  { n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1] },
  { n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0] },
  { n: [0, 0, -1], u: [0, 1, 0], v: [1, 0, 0] },
];
const CORNER = [[0, 0], [1, 0], [1, 1], [0, 1]];
const AO = [1, 0.74, 0.55, 0.42];

const P = CHUNK + 2;
const PP = P * P;
const pad = new Uint8Array(PP * MAX_Y);
const sky = new Int16Array(PP);
const WHITE: Rgb = [1, 1, 1];

/** Até onde a luz anda dentro da malha, em blocos. */
const REACH = 9;
const L = CHUNK + REACH * 2;
const LL = L * L;
/** Vizinhança larga: 1 onde a luz não passa. */
const wall = new Uint8Array(LL * MAX_Y);
/** Luz das lâmpadas em cada célula de ar do pedaço, com um bloco de margem. */
const lamp = new Float32Array(PP * MAX_Y * 3);
/** Passos até o céu aberto, mais um. 0 = o céu não alcança. */
const dusk = new Uint8Array(LL * MAX_Y);
const queue = new Int32Array(LL * MAX_Y);
const trail = new Uint8Array(LL * MAX_Y);
/** A parede vizinha continua visível através do vidro e acima da lava. */
const CLEAR = new Uint8Array(256);
DEFS.forEach((d, m) => (CLEAR[m] = d.clear ? 1 : 0));
CLEAR[M.LAVA] = 1;
const LEAFY = new Uint8Array(256);
DEFS.forEach((d, m) => (LEAFY[m] = d.kind === "leaf" ? 1 : 0));

/** A quina da poça sobe até o pé de outra coluna. As quatro células que
 * compartilham a quina consultam a mesma vizinhança, inclusive na divisa. */
function lavaHeight(k: number, x: number, z: number) {
  const dx = x ? 1 : -1;
  const dz = z ? P : -P;
  return stacked(k) || stacked(k + dx) || stacked(k + dz) || stacked(k + dx + dz) ? 1 : 0.86;
}

function stacked(k: number) {
  return pad[k] === M.LAVA && pad[k + PP] === M.LAVA;
}

/** Fontes naturais usam o próprio lote do terreno. A cor emissiva dispensa
 * calcular oclusão e luz de quina. Só o líquido que escorre é feito por Flow. */
function lavaCell(k: number, wx: number, wy: number, wz: number) {
  for (let f = 0; f < 6; f++) {
    const { n, u, v } = FACES[f];
    const near = pad[k + n[0] + n[1] * PP + n[2] * P];
    // Mesmo com teto, há um vão entre o nível livre e o fundo do teto.
    if (near === M.LAVA || (f !== 2 && near && !CLEAR[near])) continue;
    for (let i = 0; i < 4; i++) {
      const [a, b] = CORNER[i];
      const x = n[0] > 0 ? 1 : u[0] * a + v[0] * b;
      const z = n[2] > 0 ? 1 : u[2] * a + v[2] * b;
      const top = n[1] > 0 || u[1] * a || v[1] * b;
      const h = top ? lavaHeight(k, x, z) : 0;
      solidQ.vert(wx + x, wy + h, wz + z, n[0], n[1], n[2], 0, 1, 1, 1, 1, 0, 0, 0, TEX.lava);
    }
    solidQ.close();
  }
}

/** Fração das moitas de capim que entra na malha. Aparelho fraco usa menos. */
let lushness = 1;

/** Faixas sucessivas se sobrepõem, mantendo o jogador no miolo da malha.
 * O primeiro andar não precisa gerar os dados de Y negativo para ver uma boca. */
export function caveBand(y: number): number {
  return Math.max(MIN_Y, y >= 18 ? 1 : -32 * Math.ceil((18 - y) / 32));
}

/** Ferragens, pranchas e puxador na malha do próprio pedaço, sem draw calls por casa. */
function meshDoor(x: number, y: number, z: number, material: number, k: number, day: number, id?: string) {
  const right = doorRight(material), open = doorOpen(material), upper = doorTop(material);
  const alongZ = doorAlongZ(material) !== open;
  const depth = open ? (right ? .895 : .105) : .5;
  const dayLight = Math.min(1, day * 1.05);
  const red = Math.min(255, lamp[k*3] * 120);
  const green = Math.min(255, lamp[k*3+1] * 120);
  const blue = Math.min(255, lamp[k*3+2] * 120);
  const iron: Rgb = [.12, .15, .2], gold: Rgb = [1, .81, .39], oak: Rgb = [.72, .41, .19];
  const box = (left: number, bottom: number, width: number, height: number, thickness: number, layer: number, tint: Rgb) => {
    const start = right && !open ? 1 - left - width : left;
    const x0 = x + (alongZ ? depth - thickness/2 : start), z0 = z + (alongZ ? start : depth - thickness/2);
    const dx = alongZ ? thickness : width, dz = alongZ ? width : thickness;
    for (const { n, u, v } of FACES) {
      for (const [a, b] of CORNER) {
        const vx = x0 + ((n[0] > 0 ? 1 : 0) + u[0]*a + v[0]*b) * dx;
        const vy = y + bottom + ((n[1] > 0 ? 1 : 0) + u[1]*a + v[1]*b) * height;
        const vz = z0 + ((n[2] > 0 ? 1 : 0) + u[2]*a + v[2]*b) * dz;
        solidQ.vert(vx, vy, vz, n[0], n[1], n[2], 0, tint[0], tint[1], tint[2],
          dayLight * (n[1] < 0 ? .7 : .95), red, green, blue, layer);
      }
      solidQ.close();
    }
  };
  const parts = doorArt(id);
  if (parts) {
    for (const p of parts[Number(upper)]) box(p.x, p.y, p.w, p.h, p.depth, p.tex, p.tint);
    return;
  }
  // Almas escuras recuadas entre as tábuas impedem frestas de luz.
  box(.006, 0, .988, 1, .084, TEX.boards, [.21, .105, .05]);
  for (let i = 0; i < 5; i++) {
    box(.01 + .197*i, 0, .185, 1, .115, TEX.boards, i % 2 ? [.96, .59, .3] : oak);
  }
  const hinge = upper ? .69 : .19;
  box(.004, hinge, .735, .12, .145, TEX.metal, iron);
  box(.735, hinge + .03, .092, .06, .144, TEX.metal, iron);
  box(.005, hinge - .065, .09, .25, .17, TEX.metal, iron);
  for (const at of [.145, .36, .61]) box(at, hinge + .035, .042, .05, .166, TEX.metal, [.65, .59, .47]);
  if (upper) {
    box(.741, .01, .19, .235, .15, TEX.metal, iron);
    box(.78, .065, .105, .11, .2, TEX.gold, gold);
  }
}

/** Malha da superfície ou de uma faixa vertical de no máximo 80 blocos. */
export function meshChunk(world: World, c: Chunk, cave = false, lush = 1, band = 1, isolated?: { x: number; z: number }): ChunkMeshes {
  lushness = lush;
  // Uma obra móvel tem origem própria e margem de ar. Nunca misturar suas
  // faces com as dos pedaços reais nem gerar vizinhos para desenhá-la.
  const x0 = isolated?.x ?? c.cx * CHUNK;
  const z0 = isolated?.z ?? c.cz * CHUNK;
  let high = c.high;
  let low = c.low;
  const around: (Chunk | null)[] = [];
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
    const n = isolated ? (dx || dz ? null : c) : world.chunk(c.cx + dx, c.cz + dz);
    around.push(n);
    if (n && (dx === 0 || dz === 0)) low = Math.min(low, Math.max(n.low, 1));
  }
  // Os buffers locais precisam de uma margem de um bloco para oclusão.
  // A posição dos vértices, texturas e luzes permanece em coordenadas do mundo.
  const offset = cave ? band - 1 : 0;
  high = cave ? Math.min(CAVE_TOP - offset, 81) : Math.min(MAX_Y - 1, high + 1);
  if (cave) low = 1;
  if (offset < 0) for (const n of around) if (n) world.deepCells(n);
  const read = (n: Chunk, from: number, y: number) => {
    const wy = y + offset;
    if (wy < MIN_Y) return M.AIR;
    return wy < 0 ? n.deep![from + (wy - MIN_Y) * 256] : n.vox[from + wy * 256];
  };
  // Cópia com um bloco de margem: vizinho de face vira soma de índice.
  pad.fill(0, 0, (high + 1) * PP);
  for (let z = 0; z < P; z++) for (let x = 0; x < P; x++) {
    const n = around[(x === 0 ? 0 : x === P - 1 ? 2 : 1) + (z === 0 ? 0 : z === P - 1 ? 2 : 1) * 3];
    const from = ((x + 15) & 15) + ((z + 15) & 15) * CHUNK;
    let top = 0;
    for (let y = Math.max(0, low - 1); y <= high; y++) {
      const m = n ? read(n, from, y) : y < 52 ? M.SAND : 0;
      pad[x + z * P + y * PP] = m;
      if (m && !CLEAR[m] && !LEAFY[m]) top = y + 1;
    }
    sky[x + z * P] = cave ? 999 : top;
  }

  const lights: number[] = [];
  for (const n of around) {
    if (!n) continue;
    for (let i = 0; i < n.lights.length && lights.length < 46 * 6; i += 6) {
      const ly = n.lights[i + 1] - offset;
      if (ly < low - 1 || ly > high + 1) continue;
      const lx = n.lights[i];
      const lz = n.lights[i + 2];
      if (lx > x0 - 8 && lx < x0 + 24 && lz > z0 - 8 && lz < z0 + 24) for (let k = 0; k < 6; k++) lights.push(n.lights[i + k]);
    }
  }
  // Vizinhança larga, para a luz contornar parede sem emenda na divisa dos pedaços.
  const base = Math.max(0, low - 1);
  wall.fill(0, base * LL, (high + 1) * LL);
  dusk.fill(0, base * LL, (high + 1) * LL);
  lamp.fill(0, base * PP * 3, (high + 1) * PP * 3);
  const open = new Int16Array(LL);
  for (let z = 0; z < L; z++) for (let x = 0; x < L; x++) {
    const bx = x - REACH;
    const bz = z - REACH;
    const n = around[(bx < 0 ? 0 : bx > 15 ? 2 : 1) + (bz < 0 ? 0 : bz > 15 ? 2 : 1) * 3];
    const from = ((bx + 16) & 15) + ((bz + 16) & 15) * CHUNK;
    let top = 0;
    if (n) for (let y = base; y <= high; y++) {
      const m = read(n, from, y);
      if (!m || CLEAR[m]) continue;
      wall[x + z * L + y * LL] = 1;
      if (!LEAFY[m]) top = y + 1;
    }
    open[x + z * L] = cave ? 0 : top;
  }
  const ways = [1, -1, L, -L, LL, -LL];
  const top = (high + 1) * LL;
  if (!cave) {
    // O céu entra pelas bocas e perde força a cada bloco.
    let tail = 0;
    for (let z = 1; z < L - 1; z++) for (let x = 1; x < L - 1; x++) {
      const p = x + z * L;
      const near = Math.max(open[p + 1], open[p - 1], open[p + L], open[p - L]);
      for (let y = Math.max(base, open[p]); y < Math.min(high, near); y++) {
        const k = p + y * LL;
        if (wall[k]) continue;
        dusk[k] = 1;
        queue[tail++] = k;
      }
    }
    for (let i = 0; i < tail; i++) {
      const k = queue[i];
      const step = dusk[k];
      if (step > REACH + 1) continue;
      const px = k % L;
      const pz = Math.floor(k / L) % L;
      for (let w = 0; w < 6; w++) {
        if ((w === 0 && px === L - 1) || (w === 1 && !px) || (w === 2 && pz === L - 1) || (w === 3 && !pz)) continue;
        const q = k + ways[w];
        if (q < base * LL || q >= top || wall[q] || dusk[q] || Math.floor(q / LL) >= open[q % LL]) continue;
        dusk[q] = step + 1;
        queue[tail++] = q;
      }
    }
  }
  for (let i = 0; i < lights.length; i += 6) {
    // Cada lâmpada anda célula a célula: o que está atrás da parede fica no escuro.
    const sx = Math.floor(lights[i]) - x0 + REACH;
    const sy = Math.floor(lights[i + 1]) - offset;
    const sz = Math.floor(lights[i + 2]) - z0 + REACH;
    if (sx < 0 || sz < 0 || sx >= L || sz >= L || sy < base || sy > high) continue;
    let tail = 0;
    const start = sx + sz * L + sy * LL;
    trail[start] = 1;
    queue[tail++] = start;
    for (let h = 0; h < tail; h++) {
      const k = queue[h];
      const went = trail[k];
      const px = k % L;
      const pz = Math.floor(k / L) % L;
      const py = Math.floor(k / LL);
      const dx = px - sx;
      const dy = py - sy;
      const dz = pz - sz;
      const far = Math.max(Math.hypot(dx, dy, dz), (went - 1) * 0.68);
      if (far >= 8.4) continue;
      const cx = px - REACH + 1;
      const cz = pz - REACH + 1;
      if (cx >= 0 && cz >= 0 && cx < P && cz < P) {
        const f = (1 - (far * far) / 72) ** 2 / (0.7 + far * far * 0.16);
        const o = (cx + cz * P + py * PP) * 3;
        lamp[o] += lights[i + 3] * f;
        lamp[o + 1] += lights[i + 4] * f;
        lamp[o + 2] += lights[i + 5] * f;
      }
      if (went > 11) continue;
      for (let w = 0; w < 6; w++) {
        if ((w === 0 && px === L - 1) || (w === 1 && !px) || (w === 2 && pz === L - 1) || (w === 3 && !pz)) continue;
        const q = k + ways[w];
        if (q < base * LL || q >= top || wall[q] || trail[q]) continue;
        trail[q] = went + 1;
        queue[tail++] = q;
      }
    }
    for (let h = 0; h < tail; h++) trail[queue[h]] = 0;
  }
  const glow = [0, 0, 0];

  // Cor do capim numa grade 5×5, interpolada dentro do pedaço.
  const tints: Rgb[] = [];
  for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) tints.push(world.tintAt(x0 + i * 4, z0 + j * 4));
  const tint = (x: number, z: number, k: number) => {
    const u = clamp((x - x0) / 4, 0, 3.999);
    const v = clamp((z - z0) / 4, 0, 3.999);
    const i = Math.floor(u);
    const j = Math.floor(v);
    const a = tints[i + j * 5][k] + (tints[i + 1 + j * 5][k] - tints[i + j * 5][k]) * (u - i);
    const b = tints[i + j * 5 + 5][k] + (tints[i + j * 5 + 6][k] - tints[i + j * 5 + 5][k]) * (u - i);
    return a + (b - a) * (v - j);
  };

  /** Luz do céu numa célula de ar: cai a cada bloco longe da saída. */
  const daylight = (k: number) => {
    if (cave) return 0.86;
    const y = Math.floor(k / PP);
    const p = k % PP;
    if (y >= sky[p]) return 1;
    const step = dusk[(p % P) - 1 + REACH + (Math.floor(p / P) - 1 + REACH) * L + y * LL];
    return step ? Math.max(0.3, 0.97 - step * 0.068) : 0.3;
  };

  for (const q of [solidQ, treeQ, leafQ, grassQ]) q.reset(x0, z0);
  const step = [1, -1, PP, -PP, P, -P];
  // Quatro dígitos em base três cabem no quarto byte assinado já existente.
  // A quina só recebe relevo se o próximo cubo não prolonga a mesma face.
  const rim = (at: number, side: number, same: number) => {
    const other = pad[at];
    if (!other || CLEAR[other]) return 1;
    return other !== same && !pad[at + side] ? 2 : 0;
  };
  const ao = [0, 0, 0, 0];
  const lit = new Float32Array(16);
  for (let y = low; y < high; y++) {
    for (let z = 0; z < CHUNK; z++) {
      for (let x = 0; x < CHUNK; x++) {
        const k = x + 1 + (z + 1) * P + y * PP;
        const m = pad[k];
        if (!m) continue;
        if (m === M.LAVA) {
          lavaCell(k, x0 + x, y + offset, z0 + z);
          continue;
        }
        if (isDoor(m)) {
          const slot = world.placed.get(cellKey(x0 + x, y + offset, z0 + z));
          meshDoor(x0 + x, y + offset, z0 + z, m, k, daylight(k), slot === undefined ? undefined : BLOCKS[slot]?.id);
          continue;
        }
        const def = DEFS[m];
        const leafy = def.kind === "leaf";
        const q = leafy || def.kind === "tree" || def.clear ? treeQ : solidQ;
        const wx = x0 + x;
        const wz = z0 + z;
        const wy = y + offset;
        const dim = 0.93 + hash01(wx, wz + wy * 57, 7) * 0.1;
        let open = 0;
        let exposed = 0;
        for (let f = 0; f < 6; f++) {
          const near = pad[k + step[f]];
          if (near && !(CLEAR[near] && near !== m)) continue;
          open++;
          exposed |= 1 << f;
          const { n, u, v } = FACES[f];
          const face = f === 2 ? def.top : f === 3 ? def.bottom : def.side;
          // Minério fundo aparece na ardósia, e não na pedra clara.
          const layer = face === TEX.ore && wy < 36 ? TEX.oreDeep : face;
          const cell = k + step[f];
          const dx = n[0] ? P : 1, dy = n[1] ? P : PP;
          const border = leafy ? 0 : rim(k - dx, step[f], m) + 3 * rim(k + dx, step[f], m) +
            9 * rim(k - dy, step[f], m) + 27 * rim(k + dy, step[f], m);
          const su = u[0] + u[2] * P + u[1] * PP;
          const sv = v[0] + v[2] * P + v[1] * PP;
          for (let i = 0; i < 4; i++) {
            const cu = CORNER[i][0];
            const cv = CORNER[i][1];
            const du = cu ? su : -su;
            const dv = cv ? sv : -sv;
            const s1 = pad[cell + du] ? 1 : 0;
            const s2 = pad[cell + dv] ? 1 : 0;
            const s3 = (s1 && s2) || pad[cell + du + dv] ? 1 : 0;
            ao[i] = AO[s1 && s2 ? 3 : s1 + s2 + s3];
            // Luz da quina: média das células de ar que a tocam.
            let day = 0;
            let n = 0;
            glow[0] = glow[1] = glow[2] = 0;
            for (let c = 0; c < 4; c++) {
              if ((c === 1 && s1) || (c === 2 && s2) || (c === 3 && s3)) continue;
              const at = cell + (c & 1 ? du : 0) + (c & 2 ? dv : 0);
              n++;
              day += daylight(at);
              if (lights.length) for (let q = 0; q < 3; q++) glow[q] += lamp[at * 3 + q];
            }
            lit[i * 4] = glow[0] / n;
            lit[i * 4 + 1] = glow[1] / n;
            lit[i * 4 + 2] = glow[2] / n;
            lit[i * 4 + 3] = day / n;
          }
          for (let i = 0; i < 4; i++) {
            const cu = CORNER[i][0];
            const cv = CORNER[i][1];
            const vx = wx + (n[0] > 0 ? 1 : 0) + u[0] * cu + v[0] * cv;
            const vy = wy + (n[1] > 0 ? 1 : 0) + u[1] * cu + v[1] * cv;
            const vz = wz + (n[2] > 0 ? 1 : 0) + u[2] * cu + v[2] * cv;
            // As raízes sob a grama não recebem verde. Na mina também é
            // possível olhar para o teto, onde o veio deve conservar a cor.
            const t = (f === 3 && def.tint === "biome") || layer === TEX.snow ? WHITE : def.tint;
            const bio = t === "biome";
            const leafDim = leafy ? 0.82 : 1;
            q.vert(
              vx, vy, vz, n[0], n[1], n[2], border,
              (bio ? tint(vx, vz, 0) : t[0]) * leafDim, (bio ? tint(vx, vz, 1) : t[1]) * leafDim, (bio ? tint(vx, vz, 2) : t[2]) * leafDim,
              ao[i] * lit[i * 4 + 3] * dim * 0.95,
              Math.min(255, lit[i * 4] * 120), Math.min(255, lit[i * 4 + 1] * 120), Math.min(255, lit[i * 4 + 2] * 120), layer,
            );
          }
          q.close(ao[0] + ao[2] < ao[1] + ao[3]);
        }
        if (leafy && open) bushy(wx, wy, wz, m, open, exposed, (a, b, i) => (def.tint === "biome" ? tint(a, b, i) : (def.tint as Rgb)[i]));
        if ((m === M.FLOWERBOX || m === M.FRUITBOX || m === M.BREADBOX) && !pad[k + PP]) {
          displayBox(wx, wy + 1, wz, m, daylight(k + PP));
        }
      }
    }
  }
  for (let z = 0; z < CHUNK && !cave; z++) for (let x = 0; x < CHUNK; x++) {
    const h = c.col[x + z * CHUNK];
    const p = x + 1 + (z + 1) * P;
    if (h <= low || h >= high || pad[p + h * PP] || !pad[p + (h - 1) * PP]) continue;
    // A lavoura do jogador tem estágio e geometria próprios. O trigo decorativo só nasce na fazenda natural.
    const groundKey = cellKey(x0 + x, h - 1, z0 + z);
    // Seixos e tufos decorativos não podem cobrir as marcas de combate.
    if (world.placed.has(groundKey) || world.crops.has(groundKey) || world.inArena(x0 + x + 0.5, z0 + z + 0.5)) continue;
    const shade = h >= sky[p] ? 1 : 0.6;
    decorate(world, x0 + x, h, z0 + z, pad[p + (h - 1) * PP], c.bio[x + z * CHUNK], shade, (k) => tint(x0 + x + 0.5, z0 + z + 0.5, k));
  }
  return { solid: solidQ.take(), tree: treeQ.take(), leaves: leafQ.take(), grass: grassQ.take() };
}

/** Folhas que saem para fora do cubo e quebram a silhueta da copa. */
function bushy(x: number, y: number, z: number, m: number, open: number, exposed: number, tint: (x: number, z: number, k: number) => number) {
  const roll = hash01(x + y * 31, z, 61);
  const needle = m === M.NEEDLE || m === M.SNOWNEEDLE;
  // Conserva a franja do contorno. No miolo um plano basta, e sob
  // uma copa fechada o próprio bloco já desenha a face escura.
  const leader = needle && (exposed & 0b110011) === 0b110011 && !(exposed & 8);
  if (exposed === 8 || (!leader && roll > (open > 1 ? 0.95 : 0.64) * (0.62 + 0.38 * lushness))) return;
  const sx = (exposed & 1) - ((exposed >> 1) & 1);
  const sz = ((exposed >> 4) & 1) - ((exposed >> 5) & 1);
  const tip = leader && (exposed & 4) !== 0;
  const size = (needle ? 1.06 : 1.12) + hash01(x, z + y * 17, 62) * 0.3;
  const a = roll * 9.7;
  const lift = m === M.SNOWNEEDLE && (exposed & 4) !== 0 ? 1.35 + roll * 0.46 : 1;
  const r = tint(x, z, 0) * lift;
  const g = tint(x, z, 1) * lift;
  const b = tint(x, z, 2) * lift;
  const cx = x + 0.5 + sx * 0.22;
  const cy = y + 0.5;
  const cz = z + 0.5 + sz * 0.22;
  const light = (exposed & 4 ? 0.8 : 0.59) + hash01(x, z + y * 3, 63) * 0.2;
  if (leader) {
    // Contorna a haste exposta com ramos descendentes. A ponta continua
    // legível à distância e a folha que pode ser colhida permanece inteira.
    const spread = tip ? 1.24 : 1.46;
    const high = y + (tip ? 2.26 : 1.28);
    const low = y - (tip ? 0.94 : 1.29);
    for (let k = 0; k < 4; k++) {
      const ax = Math.cos(a + k * Math.PI / 2);
      const az = Math.sin(a + k * Math.PI / 2);
      const bx = cx + ax * spread;
      const bz = cz + az * spread;
      const tx = cx + ax * (tip ? 0.05 : 0.25);
      const tz = cz + az * (tip ? 0.05 : 0.25);
      const nx = ax * 0.75;
      const nz = az * 0.75;
      const w = tip ? 0.14 : 0.55;
      leafQ.vert(bx - az * spread, low, bz + ax * spread, nx, 0.59, nz, 0, r, g, b, light * 0.64, 0, 0, 72, SPRITE.needle);
      leafQ.vert(bx + az * spread, low, bz - ax * spread, nx, 0.59, nz, 0, r, g, b, light * 0.64, 255, 0, 72, SPRITE.needle);
      leafQ.vert(tx + az * w, high, tz - ax * w, nx, 0.82, nz, 0, r, g, b, light, 255, 255, 30, SPRITE.needle);
      leafQ.vert(tx - az * w, high, tz + ax * w, nx, 0.82, nz, 0, r, g, b, light, 0, 255, 30, SPRITE.needle);
      leafQ.close();
    }
    return;
  }
  const count = open > 2 || (open === 2 && roll < lushness * 0.52) ? 2 : 1;
  for (let k = 0; k < count; k++) {
    const ang = a + k * 1.57;
    const dx = Math.cos(ang) * size;
    const dz = Math.sin(ang) * size;
    // As pontas dos ramos pendem para fora e afunilam junto ao tronco.
    const tx = dz * 0.38 * (k ? 1 : -1) - (needle ? sx * 0.25 : 0);
    const tz = -dx * 0.38 * (k ? 1 : -1) - (needle ? sz * 0.25 : 0);
    const taper = needle ? 0.72 : 1;
    const up = size * (needle ? 0.76 : 0.9);
    const L = needle ? (m === M.SNOWNEEDLE || k ? FLORA.spruce : SPRITE.needle)
      : roll > 0.66 || m === M.GOLDLEAF ? FLORA.birch : SPRITE.leaf;
    // Normal para cima e para fora: a copa inteira se ilumina como um volume.
    const nx = sx * 0.42 + tx * 0.35;
    const nz = sz * 0.42 + tz * 0.35;
    leafQ.vert(cx - dx - tx, cy - up, cz - dz - tz, nx, 0.72, nz, 0, r, g, b, light * 0.74, 0, 0, 60, L);
    leafQ.vert(cx + dx - tx, cy - up, cz + dz - tz, nx, 0.72, nz, 0, r, g, b, light * 0.74, 255, 0, 60, L);
    leafQ.vert(cx + dx * taper + tx, cy + up, cz + dz * taper + tz, nx, 0.9, nz, 0, r, g, b, light, 255, 255, 60, L);
    leafQ.vert(cx - dx * taper + tx, cy + up, cz - dz * taper + tz, nx, 0.9, nz, 0, r, g, b, light, 0, 255, 60, L);
    leafQ.close();
  }
}

const PATCHES = [SPRITE.grass, FLORA.field, FLORA.fine, FLORA.lawn];

/** Folhas abertas em leque. As raízes se distribuem pelo terreno e as pontas
 * se afastam do centro para que a planta também tenha volume vista de cima. */
function tuft(x: number, y: number, z: number, w: number, h: number, a: number, sprite: number, c: Rgb, light: number, sway = 1) {
  const ix = Math.floor(x * 16), iz = Math.floor(z * 16);
  if (lushness < 1 && hash01(ix, iz, 9) > lushness) return;
  const grass = sprite === SPRITE.grass || sprite === SPRITE.tall;
  const fern = sprite === SPRITE.fern;
  const roll = hash01(ix, iz, 7);
  const short = sprite === SPRITE.grass && h < 0.3;
  const thin = grass && (lushness < 0.5 ? roll > 0.17 : short && (lushness < 0.9 || roll < 0.5));
  const count = thin ? 1 : grass && lushness > 0.9 && !short && roll < 0.36 ? 3 : 2;
  for (let k = 0; k < count; k++) {
    const q = hash01(ix + k, iz, 5);
    const angle = a + k * 2.29 + q * 0.65;
    const ax = Math.cos(angle), az = Math.sin(angle);
    const reach = w * (grass ? 0.08 : 0.05);
    const cx = x - az * reach, cz = z + ax * reach;
    const height = h * (0.81 + q * 0.4);
    const spread = Math.min(height * (0.36 + q * 0.49), w * 0.35) * (grass || fern ? 1 : 0.4);
    const width = w * (0.43 + 0.12 * q);
    // A raiz é estreita e não fica paralela à copa. Uma leve torção
    // impede a moita inteira de desaparecer quando a câmera passa de lado.
    const dx = ax * width, dz = az * width;
    const twist = grass ? (q < 0.5 ? -0.24 : 0.24) : 0;
    const root = grass ? 0.54 + 0.14 * q : 0.85;
    const bx = dx * root - dz * twist, bz = dz * root + dx * twist;
    const tx = cx - az * spread, tz = cz + ax * spread;
    const tilt = grass ? (hash01(ix, iz + k, 18) - 0.5) * height * 0.52 : 0;
    const left = height - tilt, right = height + tilt;
    const el = Math.min(127, Math.round(left * 32)), er = Math.min(127, Math.round(right * 32));
    const weight = clamp(height * sway * (70 + roll * 56), 0, 255);
    const u = q < 0.5 ? 0 : 255;
    let layer = sprite;
    if (sprite === SPRITE.grass) layer = PATCHES[(Math.floor(roll * 4) + k) & 3];
    if (sprite === SPRITE.tall && k === 1 && roll < 0.56) layer = FLORA.plume;
    if (fern && k === 1) layer = FLORA.bracken;
    const m = light * (0.83 + 0.17 * q);
    const nx = -az * 0.31, nz = ax * 0.31;
    grassQ.vert(cx - bx, y - 0.02, cz - bz, -ax * 0.15, 0.92, -az * 0.15, 0, c[0], c[1], c[2], m * 0.64, u, 0, 0, layer);
    grassQ.vert(cx + bx, y - 0.02, cz + bz, ax * 0.15, 0.92, az * 0.15, 0, c[0], c[1], c[2], m * 0.64, 255 - u, 0, 0, layer);
    grassQ.vert(tx + dx, y + right, tz + dz, nx + ax * 0.24, 0.91, nz + az * 0.24, er, c[0], c[1], c[2], m, 255 - u, 255, weight, layer);
    grassQ.vert(tx - dx, y + left, tz - dz, nx - ax * 0.24, 0.91, nz - az * 0.24, el, c[0], c[1], c[2], m, u, 255, weight, layer);
    grassQ.close();
  }
}

/** Pedra solta de cinco lados, com a textura do bloco `m`. */
function pebble(x: number, y: number, z: number, r: number, m: number, light: number, tall = 0.7) {
  const def = DEFS[m];
  const t = def.tint === "biome" ? WHITE : def.tint;
  const n = 5;
  const spin = x * 3 + z;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + spin;
    const b = ((i + 1) / n) * Math.PI * 2 + spin;
    const c = Math.cos((a + b) / 2);
    const s = Math.sin((a + b) / 2);
    const top = tall * r;
    const e = def.light ? 40 : 0;
    for (const [q, h, k] of [[b, -0.05, 1], [a, -0.05, 1], [a, top, 0.62], [b, top, 0.62]]) {
      solidQ.vert(x + Math.cos(q) * r * k, y + h, z + Math.sin(q) * r * k, c * 0.86, 0.5, s * 0.86, 0, t[0], t[1], t[2], light * (h < 0 ? 0.6 : 1), e, e * 0.6, e * 0.7, def.side);
    }
    solidQ.close();
    for (const [q, k] of [[b, 0.62], [a, 0.62], [a, 0], [b, 0]]) {
      solidQ.vert(x + Math.cos(q) * r * k, y + top + (k ? 0 : r * 0.12 + (tall > 1 ? r : 0)), z + Math.sin(q) * r * k, c * 0.2, 0.97, s * 0.2, 0, t[0], t[1], t[2], light, e, e * 0.6, e * 0.7, def.top);
    }
    solidQ.close();
  }
}

/** As jardineiras e bancas reaproveitam a malha vegetal e a de pedra, sem objetos por flor. */
function displayBox(x: number, y: number, z: number, m: number, light: number) {
  const roll = hash01(x, z, y);
  if (m === M.FLOWERBOX) {
    const flower = roll < 0.6 ? SPRITE.poppy : roll < 0.85 ? SPRITE.daisy : SPRITE.bell;
    tuft(x + 0.5, y, z + 0.5, 1.1, 0.52, roll * 6, SPRITE.fern, [0.2, 0.56, 0.14], light);
    for (let k = 0; k < 3; k++) {
      const a = roll * 6 + k * 2.094;
      tuft(x + 0.5 + Math.cos(a) * 0.28, y, z + 0.5 + Math.sin(a) * 0.28, 0.65, 0.68, a, flower, WHITE, light);
    }
    return;
  }
  const fruit = m === M.FRUITBOX, n = fruit ? 3 : 2;
  for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) {
    const color = fruit ? ((a + b + roll * 4) % 3 < 1 ? M.AMBER : M.CLOTHRED) : M.HAY;
    pebble(x + (a + 0.5) / n, y, z + (b + 0.5) / n, 0.49 / n, color, light, fruit ? 1.3 : 0.86);
  }
}

/** Miudezas de cada bioma. Sempre iguais para a mesma seed. */
function decorate(world: World, x: number, y: number, z: number, top: number, biome: number, light: number, tint: (k: number) => number) {
  const s = world.seed;
  const rnd = (n: number) => hash01(x * 7 + n, z * 13 - n, s + 300 + n);
  const roll = rnd(0);
  const px = x + 0.2 + rnd(1) * 0.6;
  const pz = z + 0.2 + rnd(2) * 0.6;
  const spin = rnd(3) * 6.3;
  const green = 1.11 + rnd(33) * 0.48;
  const c: Rgb = [tint(0) * green * (0.64 + rnd(34) * 0.43), tint(1) * green, tint(2) * green * 1.58];
  const flower: Rgb = [0.95, 0.95, 0.95];
  if (DEFS[top].kind !== "ground" || DEFS[top].ore || top === M.PATH || top === M.LAVA) return;
  if (Math.hypot(x + 0.5 - SPAWN_X, z + 0.5 - SPAWN_Z) < 3.4) return;
  if (world.ruined) {
    // Nada cresce no Mundo Invertido. Sobraram hastes secas, espinho e osso.
    if (y < WATER) return;
    if (roll < 0.075) tuft(px, y, pz, 1.02, 0.42 + rnd(4) * 0.46, spin, SPRITE.dry, [0.5, 0.46, 0.44], light, 0.5);
    else if (roll < 0.095) tuft(px, y, pz, 1.1, 0.5 + rnd(4) * 0.8, spin, SPRITE.thorn, [0.42, 0.36, 0.4], light, 0.6);
    else if (roll > 0.993) for (let i = 0; i < 4; i++) pebble(x + i * 0.27, y, z + 0.5, 0.07, M.BONE, light, 7 - Math.abs(i - 1.5) * 2);
    else if (roll > 0.981) pebble(px, y, pz, 0.16 + rnd(4) * 0.36, M.COBBLE, light);
    return;
  }
  if (top === M.SOIL) {
    for (let i = 0; i < 2; i++) tuft(x + 0.28 + i * 0.44, y, z + 0.5, 0.95, 0.85 + rnd(5 + i) * 0.25, spin + i, SPRITE.wheat, [1, 0.92, 0.72], light, 0.7);
    return;
  }
  if (y < WATER) {
    if (top === M.MUD && roll < 0.1 && y > WATER - 3) tuft(px, y, pz, 1, 1.5 + rnd(4), spin, SPRITE.reed, flower, light);
    else if (biome === 0 && roll < 0.07 && y === WATER - 1) tuft(px, y, pz, 1, 1.7, spin, SPRITE.reed, flower, light);
    else if (y < WATER - 1 && biome !== 3 && biome !== 6) {
      // Fundo de rio e lago: algas compridas, tufos e pedras.
      const deep = WATER - 0.6 - y;
      const bed = smooth(x * 0.11, z * 0.11, s + 88);
      if (bed > 0.5 && roll < 0.3) tuft(px, y, pz, 0.9, Math.min(deep, 1 + rnd(4) * 2.6), spin, SPRITE.tall, [0.1, 0.34, 0.16], light, 0.9);
      else if (roll < 0.36) tuft(px, y, pz, 1, Math.min(deep, 0.5), spin, SPRITE.fern, [0.16, 0.42, 0.22], light, 0.9);
      else if (roll > 0.96) pebble(px, y, pz, 0.18 + rnd(4) * 0.3, M.STONE, light);
      else if (roll > 0.952) pebble(px, y, pz, 0.12 + rnd(4) * 0.13, M.GRAVEL, light, 0.36);
    }
    return;
  }
  // Manchas contínuas cruzam bordas dos pedaços. As faixas de relva curta
  // e as flores usam ruídos distintos para evitar a repetição de fileiras.
  const patch = smooth(x * 0.095, z * 0.095, s + 321);
  if (biome === 7 && (top === M.MULCH || top === M.MOSS || top === M.PODZOL)) {
    if (roll < 0.13 + patch * 0.16)
      tuft(px, y, pz, 1.28, 0.6 + rnd(5) * 0.58, spin, SPRITE.fern, c, light);
    else if (roll > 0.97) tuft(px, y, pz, 0.86, 0.52, spin, FLORA.bluebell, flower, light);
  } else if (biome === 10 && (top === M.OCHRE || top === M.GRASS)) {
    if (roll < 0.24 + patch * 0.48)
      tuft(px, y, pz, 1.16, 0.34 + patch * 0.7, spin, SPRITE.tall, c, light);
    else if (roll > 0.97) tuft(px, y, pz, 0.95, 0.65, spin, FLORA.brush, flower, light);
  } else if (biome === 11 && (top === M.BLUE_PEAT || top === M.MUD)) {
    if (roll < 0.21) tuft(px, y, pz, 1.08, 1.1 + rnd(5) * 0.8, spin, SPRITE.reed, [0.6, 1, 0.92], light);
  } else if (biome === 13 && (top === M.PODZOL || top === M.REDDIRT)) {
    if (roll < 0.34) tuft(px, y, pz, 1.06, 0.34 + rnd(5) * 0.42, spin, SPRITE.grass, c, light);
    else if (roll > 0.95) tuft(px, y, pz, 0.81, 0.62, spin, FLORA.yarrow, flower, light);
  } else if ((top === M.GRASS || top === M.PODZOL) && biome === 0) {
    const lush = fbm(x * 0.07, z * 0.07, s + 61);
    const meadow = smooth(x * 0.045, z * 0.045, s + 64);
    const high = lushness > 0.5;
    if (roll < 0.79 + lush * 0.3) tuft(px, y, pz, 1.02 + rnd(19) * 0.43, 0.18 + lush * 0.28 + rnd(4) * 0.19, spin, SPRITE.grass, c, light);
    if (high && rnd(17) < 0.37 + patch * 0.36)
      tuft(2 * x + 1 - px, y, 2 * z + 1 - pz, 0.7 + rnd(22) * 0.37, 0.13 + rnd(23) * 0.16, spin + 1, rnd(24) < 0.14 ? FLORA.clover : SPRITE.grass, c, light);
    if (lush > 0.45 && rnd(6) < 0.43) tuft(x + rnd(7), y, z + rnd(8), 0.98, 0.51 + rnd(9) * 0.42, spin + 1, SPRITE.tall, c, light);
    const blooming = step01(0.52, 0.79, meadow) * 0.29 + 0.018;
    if (rnd(10) < blooming) {
      const hue = patch + (rnd(13) - 0.5) * 0.25;
      const species = hue < 0.27 ? FLORA.bluebell : hue < 0.53 ? SPRITE.poppy : hue < 0.77 ? SPRITE.daisy : FLORA.yarrow;
      tuft(x + rnd(11), y, z + rnd(12), 0.48 + rnd(16) * 0.3, 0.43 + rnd(15) * 0.36, spin, species, flower, light);
    } else if (rnd(10) > 0.956 || (top === M.PODZOL && rnd(15) < 0.24))
      tuft(px, y, pz, 1.08 + rnd(16) * 0.48, 0.55 + rnd(17) * 0.53, spin, SPRITE.fern, c, light);
    if (rnd(14) < 0.012) pebble(px, y, pz, 0.18 + rnd(4) * 0.3, M.STONE, light);
  } else if (biome === 1) {
    if (roll < 0.34) tuft(px, y, pz, 1.05, 0.5 + rnd(4) * 0.5, spin, SPRITE.tall, c, light);
    else if (roll < 0.4) tuft(px, y, pz, 1, 1.4 + rnd(4) * 0.5, spin, SPRITE.reed, flower, light);
    else if (roll > 0.97) tuft(px, y, pz, 1.4, 0.8, spin, SPRITE.fern, c, light);
    else if (roll > 0.955) pebble(px, y, pz, 0.2 + rnd(4) * 0.25, patch > 0.57 ? M.GLOW : M.MOSS, light, patch > 0.57 ? 1.3 : 0.7);
  } else if (biome === 2) {
    if (roll < 0.03) tuft(px, y, pz, 1.06, 0.53 + rnd(16) * 0.36, spin, patch > 0.55 ? FLORA.brush : SPRITE.dry, flower, light, 0.5);
    else if (roll > 0.55 && roll < 0.58 && patch > 0.41 && lushness > 0.5) tuft(px, y, pz, 0.88, 0.59, spin, FLORA.aloe, flower, light, 0.24);
    else if (roll < 0.045) tuft(px, y, pz, 0.8, 0.5, spin, SPRITE.grass, [0.75, 0.62, 0.3], light);
    else if (roll > 0.982) pebble(px, y, pz, 0.16 + rnd(4) * 0.36, patch > 0.55 ? M.CLAY : M.SANDSTONE, light);
    else if (roll > 0.978) for (let i = 0; i < 4; i++) pebble(x + i * 0.27, y, z + 0.5, 0.07, M.BONE, light, 7 - Math.abs(i - 1.5) * 2);
  } else if (biome === 3) {
    // Só os cristais com célula e coleta próprias devem parecer um alvo.
    if (roll < 0.03) pebble(px, y, pz, 0.16 + rnd(4) * 0.17, patch > 0.45 ? M.ICE : M.STONE, light, 0.34 + patch * 0.22);
    else if (roll > 0.982 && top === M.SNOW) tuft(px, y, pz, 0.9, 0.5, spin, SPRITE.dry, [0.85, 0.92, 1], light, 0.5);
  } else if (biome === 4) {
    if (roll < 0.2) tuft(px, y, pz, 1.1, 0.5 + rnd(4) * 0.8, spin, SPRITE.thorn, [0.9, 0.8, 1], light, 0.7);
    else if (top === M.GRASS && roll < 0.6) tuft(px, y, pz, 1, 0.5, spin, SPRITE.grass, c, light);
    else if (roll > 0.988) pebble(px, y, pz, 0.15, patch > 0.52 ? M.GLOOMCAP : M.RUNE, light, 3 + rnd(4) * 3);
    else if (roll > 0.978) for (let i = 0; i < 4; i++) pebble(x + i * 0.27, y, z + 0.5, 0.07, M.BONE, light, 7 - Math.abs(i - 1.5) * 2);
  } else if (biome === 5) {
    if (top !== M.HOLY && top !== M.GRASS) return;
    if (roll < 0.46 || (roll > 0.56 && roll < 0.87)) tuft(px, y, pz, 1.24, 0.25 + rnd(4) * 0.33, spin, SPRITE.grass, c, light);
    else if (roll < 0.56) tuft(px, y, pz, 0.95, 0.5 + patch * 0.36, spin, patch > 0.65 ? SPRITE.daisy : SPRITE.bell, flower, light);
    else if (roll > 0.985) pebble(px, y, pz, 0.18 + rnd(4) * 0.2, M.LIME, light);
  } else if (biome === 6) {
    if (roll < 0.05 || roll > 0.98) pebble(px, y, pz, 0.15 + rnd(4) * 0.18, patch > 0.65 ? M.PUMICE : M.BASALT, light, 0.35 + patch * 0.24);
    else if (roll > 0.955) tuft(px, y, pz, 1, 0.6, spin, SPRITE.dry, [0.34, 0.27, 0.25], light, 0.5);
  }
}

// ------------------------------------------------------------------ horizonte

export const TILE = 64;
const STEP = 4;
const FAR_N = TILE / STEP;
const farQ = new Quads();

/** Face do horizonte. `ext` guarda o pedaço dono (a cada 64 repete), para sumir quando ele carrega. */
function farFace(f: number, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, m: number, t: Rgb, light: number, cx: number, cz: number) {
  const { n, u, v } = FACES[f];
  const def = DEFS[m];
  const layer = f === 2 ? def.top : f === 3 ? def.bottom : def.side;
  for (let i = 0; i < 4; i++) {
    const cu = CORNER[i][0];
    const cv = CORNER[i][1];
    const at = (k: number, lo: number, hi: number) => (n[k] ? (n[k] > 0 ? hi : lo) : u[k] * cu + v[k] * cv ? hi : lo);
    const c = layer === TEX.snow ? WHITE : t;
    farQ.vert(at(0, x0, x1), at(1, y0, y1), at(2, z0, z1), n[0], n[1], n[2], 0, c[0], c[1], c[2], light, cx & 63, cz & 63, 0, layer);
  }
  farQ.close();
}

function farBox(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, m: number, t: Rgb, light: number, cx: number, cz: number) {
  for (let f = 0; f < 6; f++) if (f !== 3) farFace(f, x0, y0, z0, x1, y1, z1, m, t, light, cx, cz);
}

/** Sombra de contato no horizonte, fora do alcance do mapa de sombras.
 * Uma amostra por quina, inclusive nas divisas entre quadros. */
const GRID = FAR_N + 1;
const canopy = new Float32Array(GRID * GRID);
const heights = new Int16Array(FAR_N * FAR_N);
const sides = new Uint8Array(FAR_N * FAR_N);
const HALO = 7;
function shadeCrown(x: number, z: number, radius: number) {
  const r2 = radius * radius;
  const right = Math.min(FAR_N, (x + radius) / STEP);
  const bottom = Math.min(FAR_N, (z + radius) / STEP);
  const left = Math.max(0, Math.ceil((x - radius) / STEP));
  for (let j = Math.max(0, Math.ceil((z - radius) / STEP)); j <= bottom; j++) {
    for (let i = left; i <= right; i++) {
      const k = j * GRID + i;
      const d2 = (i * STEP - x) ** 2 + (j * STEP - z) ** 2;
      canopy[k] = Math.max(canopy[k], 0.46 * (1 - d2 / r2));
    }
  }
}

/** A raiz inteira tem um único dono. A entrada do pedaço detalhado
 * substitui de uma vez tronco e ramos, mesmo nas divisas. */
function farTree(world: World, t: Tree, ground: number) {
  const { x, z, y, h, kind, leaf } = t;
  const cx = (x >> 4) & 63;
  const cz = (z >> 4) & 63;
  const log = DEFS[t.log].tint as Rgb;
  const root = Math.min(ground, y - 1);
  if (!leaf) {
    const o = kind === 9 ? t.r : kind === 7 ? 1 : 0;
    farBox(x - o, root, z - o, x + 1 + o, y + h * (kind === 7 ? 0.7 : 1), z + 1 + o, t.log, log, 0.8, cx, cz);
    return;
  }

  const pine = kind === 2;
  const wide = kind === 3;
  const raw = DEFS[leaf].tint;
  const c = raw === "biome" ? world.tintAt(x, z) : raw;
  const tex = DEFS[leaf].side;
  const px = x + (wide ? 1 : 0.5);
  const pz = z + (wide ? 1 : 0.5);
  const layer = leaf === M.SNOWNEEDLE ? FLORA.frostTree : pine ? FLORA.pineTree : kind === 4 ? FLORA.palmTree : FLORA.broadTree;
  const top = y + h + (pine ? 2 : kind === 4 ? 2.5 : kind === 1 || wide ? 4 : 3.5);
  const radius = (t.r + (pine ? 1.82 : 1.32)) * (0.97 + 0.16 * hash01(x, z, world.seed + 207));
  const tone = 0.81 + hash01(x, z, world.seed + 212) * 0.28;
  // Dois recortes perpendiculares. O byte Z livre de aExt guarda o
  // endereço da espécie e a quina UV. Zero é reservado ao solo e à obra.
  for (let plane = 0; plane < 2; plane++) {
    const a = t.roll * Math.PI * 2 + plane * Math.PI / 2;
    const ax = Math.cos(a), az = Math.sin(a);
    let last = 0;
    for (let i = 0; i < 4; i++) {
      const [u, v] = CORNER[i];
      const side = u ? 1 : -1;
      const packed = 1 + 4 * (layer - FLORA.broadTree) + i;
      last = farQ.vert(px + ax * side * radius, v ? top : root, pz + az * side * radius,
        ax * side * 0.59, v ? 0.91 : 0.45, az * side * 0.59, 0,
        c[0] * tone, c[1] * tone, c[2] * tone, v ? 1 : 0.59, cx, cz, packed, tex);
    }
    // Reutiliza os oito vértices no verso, mantendo o descarte de faces
    // internas do terreno e das construções com o mesmo material.
    farQ.close();
    farQ.triangle(last - 3, last - 1, last - 2);
    farQ.triangle(last - 3, last, last - 1);
  }
}

/** Superfícies livres em túneis, abaixo do plano dos rios e lagos. */
export function meshLowerWater(world: World, near: ReadonlyMap<number, unknown>) {
  const pos: number[] = [];
  for (const key of world.flooded) {
    const [x, y, z] = cellAt(key);
    if (y >= WATER - 1 || !near.has(chunkId(x >> 4, z >> 4)) || !world.has(x, z)) continue;
    if (!world.isWater(x, y, z) || world.solid(x, y + 1, z) || world.isWater(x, y + 1, z)) continue;
    const h = y + 1 - WATER_GAP;
    pos.push(x, h, z, x, h, z + 1, x + 1, h, z, x + 1, h, z, x, h, z + 1, x + 1, h, z + 1);
  }
  return new Float32Array(pos);
}

/** Pontos do retrato do mapa num quadro: um a cada 4 blocos. */
export const PAINT = FAR_N;

/** Retrato visto de cima de um quadro: r, g, b e fundura da água por ponto. */
export function paintTile(world: World, tx: number, tz: number): Uint8Array {
  const out = new Uint8Array(PAINT * PAINT * 4);
  const x0 = tx * TILE + 2;
  const z0 = tz * TILE + 2;
  const above = new Int16Array(PAINT);
  for (let i = 0; i < PAINT; i++) above[i] = world.heightAt(x0 + i * STEP, z0 - STEP);
  for (let j = 0; j < PAINT; j++) {
    let left = world.heightAt(x0 - STEP, z0 + j * STEP);
    for (let i = 0; i < PAINT; i++) {
      const x = x0 + i * STEP;
      const z = z0 + j * STEP;
      const { h, top } = world.farTop(x, z, 0);
      // Os lagos antigos só alcançavam oito blocos. A partir daí a cor
      // converge para o azul profundo sem estourar o byte de verde.
      const deep = step01(8, 47, WATER - h);
      const c = h < WATER - 8 ? [44 - deep * 36, 108 - deep * 77, 134 - deep * 67]
        : h < WATER ? [44, 132 - (WATER - h) * 3, 158 - (WATER - h) * 3] : (MAP_COLOR[top] ?? world.tintAt(x, z).map((v) => Math.sqrt(v * 0.75) * 255));
      const m = h < WATER ? 1 : clamp(0.9 + (h - WATER) * 0.005 + (h * 2 - above[i] - left) * 0.055, 0.55, 1.4);
      const o = (i + j * PAINT) * 4;
      for (let q = 0; q < 3; q++) out[o + q] = Math.min(255, c[q] * m);
      out[o + 3] = clamp((WATER - h) * 28 + 40, 0, 255);
      above[i] = left = h;
    }
  }
  return out;
}

const MAP_COLOR: Record<number, number[]> = {
  [M.MULCH]: [65,105,48], [M.BLUE_SLATE]: [100,123,146], [M.PRISM]: [99,219,238],
  [M.OCHRE]: [205,121,54], [M.BLUE_PEAT]: [53,111,121], [M.SALT]: [245,231,219], [M.AMBER]: [232,151,41],
  [M.REDSAND]: [194,103,66], [M.BLACKSAND]: [53,48,48], [M.WHITESAND]: [229,215,178],
  [M.PEAT]: [75,57,36], [M.PODZOL]: [113,84,48],
  76: [128, 124, 118], 77: [150, 156, 162], 2: [120, 88, 58], 3: [122, 122, 120], 4: [214, 180, 120], 5: [186, 134, 84], 6: [232, 240, 248], 7: [160, 208, 230],
  8: [74, 66, 44], 9: [58, 46, 72], 10: [48, 42, 60], 12: [222, 212, 188], 13: [78, 68, 64], 14: [58, 52, 52], 15: [240, 96, 26],
  16: [168, 138, 98], 17: [196, 160, 78],
};

/** Relevo, copas e mini construções de um quadro de 64×64, em baixa resolução. */
export function meshFar(world: World, tx: number, tz: number): Mesh | null {
  const x0 = tx * TILE;
  const z0 = tz * TILE;
  farQ.reset(x0, z0);
  const G = FAR_N + 2;
  const hs = new Int16Array(G * G);
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
    hs[i + j * G] = world.heightAt(x0 + (i - 1) * STEP + 2, z0 + (j - 1) * STEP + 2);
  }
  canopy.fill(0);
  heights.fill(0);
  const skyline = new Uint8Array(PAINT * PAINT);
  for (let dz = -HALO; dz < TILE + HALO; dz++) for (let dx = -HALO; dx < TILE + HALO; dx++) {
    const t = world.treeAt(x0 + dx, z0 + dz);
    if (!t) continue;
    if (t.leaf) shadeCrown(dx + 0.5, dz + 0.5, t.r + 2);
    if (dx < 0 || dz < 0 || dx >= TILE || dz >= TILE) continue;
    const sample = Math.floor(dx / STEP) + 1 + (Math.floor(dz / STEP) + 1) * G;
    farTree(world, t, hs[sample]);
  }
  for (let j = 0; j < FAR_N; j++) for (let i = 0; i < FAR_N; i++) {
    const p = i + 1 + (j + 1) * G;
    const x = x0 + i * STEP;
    const z = z0 + j * STEP;
    const lowest = Math.min(hs[p - 1], hs[p + 1], hs[p - G], hs[p + G]);
    const { h, top, sub } = world.farTop(x + 2, z + 2, (hs[p] - lowest) / 2.6);
    if (h < WATER - 5) continue;
    heights[i + j * FAR_N] = h;
    skyline[i + j * PAINT] = Math.max(skyline[i + j * PAINT], h);
    sides[i + j * FAR_N] = DEFS[sub].tint === "biome" ? M.DIRT : sub;
    const cx = x >> 4;
    const cz = z >> 4;
    const tint = DEFS[top].tint;
    const c = tint === "biome" ? world.tintAt(x + 2, z + 2) : tint;
    const index = i + j * GRID;
    const layer = DEFS[top].top;
    for (let corner = 0; corner < 4; corner++) {
      const [v, u] = CORNER[corner];
      const light = 0.88 - canopy[index + u + v * GRID];
      farQ.vert(x + u * STEP, h, z + v * STEP, 0, 1, 0, 0, c[0], c[1], c[2], light, cx & 63, cz & 63, 0, layer);
    }
    farQ.close();
  }
  // Funde paredes coplanares sem ultrapassar os 16 blocos que o jogo
  // retira de uma vez. A saia de cinco blocos ainda cobre a troca de malha.
  for (const f of [0, 1, 4, 5]) {
    const alongX = f >= 4;
    const shift = FACES[f].n[0] + G * FACES[f].n[2];
    for (let row = 0; row < FAR_N; row++) {
      const border = (row & 3) === (f % 2 === 0 ? 3 : 0);
      let start = 0, top = 0, bottom = 0, mat = 0;
      for (let a = 0; a <= FAR_N; a++) {
        const i = alongX ? a : row;
        const j = alongX ? row : a;
        const k = i + j * FAR_N;
        const h = a < FAR_N ? heights[k] : 0;
        const neighbor = h ? hs[i + 1 + (j + 1) * G + shift] : 0;
        const to = border ? Math.min(neighbor, h) - 5 : neighbor;
        if (top && h === top && sides[k] === mat && to === bottom && (a & 3) !== 0) continue;
        if (top) {
          const x = x0 + (alongX ? start : row) * STEP;
          const z = z0 + (alongX ? row : start) * STEP;
          const span = (a - start) * STEP;
          farFace(f, x, bottom, z, x + (alongX ? span : STEP), top, z + (alongX ? STEP : span), mat, WHITE, 0.8, x >> 4, z >> 4);
        }
        start = a;
        top = h > to ? h : 0;
        bottom = to;
        mat = sides[k];
      }
    }
  }
  for (const m of world.minisIn(x0, z0, x0 + TILE - 1, z0 + TILE - 1)) {
    if (m.x >> 6 === tx && m.z >> 6 === tz) coarse(m.plan(), m.x, m.y - 1, m.z);
  }
  if (world.useSky && !world.ruined) for (const s of SKY_ISLANDS) {
    if (s.x >> 6 === tx && s.z >> 6 === tz) coarse(skyPlan(s), s.x, s.y, s.z, true);
  }
  const mesh = farQ.take();
  if (mesh) mesh.skyline = skyline;
  return mesh;
}

/** Uma das três grandes construções vista de longe, com metade da resolução. */
export function meshSite(world: World, i: number): Mesh | null {
  const s = SITES[i];
  farQ.reset(s.x, s.z);
  coarse(world.sitePlan(s), s.x, s.y, s.z);
  return farQ.take();
}

function coarse(p: Blueprint, ox: number, oy: number, oz: number, suspended = false) {
  // Alinha as células de 2 aos pedaços de 16.
  const bx = (ox - p.r) & ~1;
  const bz = (oz - p.r) & ~1;
  const by = oy + p.low;
  const N = Math.ceil((p.side + 2) / 2) + 2;
  const H = Math.ceil((p.high - p.low) / 2) + 2;
  const g = new Uint8Array(N * N * H);
  for (let y = 1; y < H - 1; y++) for (let z = 1; z < N - 1; z++) for (let x = 1; x < N - 1; x++) {
    let n = 0;
    let mat = 0;
    for (let k = 0; k < 8; k++) {
      const m = p.at(bx + (x - 1) * 2 + (k & 1) - ox, p.low + (y - 1) * 2 + ((k >> 1) & 1), bz + (z - 1) * 2 + (k >> 2) - oz);
      if (!m || m === CARVE) continue;
      n++;
      if (!mat || DEFS[m].light || k & 2) mat = m;
    }
    // Uma ponta de telhado e o mastro ocupam às vezes só uma das oito
    // células. Sem eles, a bandeira de Valdória parece flutuar no horizonte.
    const tip = mat === M.GOLD || mat === M.CLOTHBLUE || mat === M.ROOFBLUE;
    if (n >= 3 || (tip && by + 2 * (y - 1) > oy + 25)) g[x + z * N + y * N * N] = mat;
  }
  const step = [1, -1, N * N, -N * N, N, -N];
  for (let f = 0; f < 6; f++) {
    if (f === 3 && !suspended) continue;
    // Junta faces iguais em tiras ao longo de x (ou z), sem cruzar pedaço.
    const alongX = f !== 0 && f !== 1;
    for (let y = 1; y < H - 1; y++) for (let b = 1; b < N - 1; b++) {
      let run = 0;
      let mat = 0;
      let start = 0;
      const flush = (end: number) => {
        if (!run) return;
        const x0 = bx + ((alongX ? start : b) - 1) * 2;
        const z0 = bz + ((alongX ? b : start) - 1) * 2;
        const len = (end - start) * 2;
        const y0 = by + (y - 1) * 2;
        const tint = DEFS[mat].tint;
        const c = tint === "biome" ? ([0.4, 0.42, 0.14] as Rgb) : tint;
        farFace(f, x0, y0, z0, x0 + (alongX ? len : 2), y0 + 2, z0 + (alongX ? 2 : len), mat, c, 0.8, x0 >> 4, z0 >> 4);
        run = 0;
      };
      for (let a = 1; a < N; a++) {
        const i = (alongX ? a + b * N : b + a * N) + y * N * N;
        const m = a < N - 1 && !g[i + step[f]] ? g[i] : 0;
        const w = (alongX ? bx : bz) + (a - 1) * 2;
        if (run && (m !== mat || (w & 15) === 0)) flush(a);
        if (m && !run) {
          run = 1;
          mat = m;
          start = a;
        }
      }
    }
  }
}
