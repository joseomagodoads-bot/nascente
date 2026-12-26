import { DEFS, M, SPRITE, TEX, type Rgb } from "@/game/blocks";
import { clamp, fbm, hash01, smooth, step01 } from "@/game/noise";
import { CARVE, SITES, type Blueprint } from "@/game/structures";
import { CAVE_TOP, CHUNK, MAX_Y, MIN_Y, SPAWN_X, SPAWN_Z, WATER, WATER_GAP, cellAt, cellKey, chunkId, type Chunk, type World } from "@/game/world";

/** Malha pronta para virar BufferGeometry. As posições contam a partir de `at`, para não perder precisão longe do zero. */
export type Mesh = {
  at: [number, number];
  /** Esfera que envolve tudo: x, y, z, raio. */
  ball: [number, number, number, number];
  pos: Float32Array;
  /** xyz normal; w altura da folha em 1/32 de bloco. */
  nrm: Int8Array;
  /** rgb raiz da cor, a luz ambiente. */
  col: Uint8Array;
  /** Blocos: rgb luz das lâmpadas, a camada. Folhagem: u, v, balanço, camada. */
  ext: Uint8Array;
  idx: Uint16Array | Uint32Array;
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
    this.v++;
  }

  /** Fecha os quatro últimos vértices num quadrilátero. */
  close(flip = false) {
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
    this.idx = big(this.idx, Uint32Array);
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
    const idx = this.idx.slice(0, this.i);
    return {
      at: [this.ox, this.oz],
      ball: [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2, Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2],
      pos: this.pos.slice(0, this.v * 3),
      nrm: this.nrm.slice(0, this.v * 4),
      col: this.col.slice(0, this.v * 4),
      ext: this.ext.slice(0, this.v * 4),
      idx: this.v < 65536 ? new Uint16Array(idx) : idx,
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
/** Blocos que somem no meio da malha: vidro. */
const CLEAR = new Uint8Array(256);
DEFS.forEach((d, m) => (CLEAR[m] = d.clear ? 1 : 0));
const LEAFY = new Uint8Array(256);
DEFS.forEach((d, m) => (LEAFY[m] = d.kind === "leaf" ? 1 : 0));

/** Fração das moitas de capim que entra na malha. Aparelho fraco usa menos. */
let lushness = 1;

/** Faixas sucessivas se sobrepõem, mantendo o jogador no miolo da malha.
 * O primeiro andar não precisa gerar os dados de Y negativo para ver uma boca. */
export function caveBand(y: number): number {
  return Math.max(MIN_Y, y >= 18 ? 1 : -32 * Math.ceil((18 - y) / 32));
}

/** Malha da superfície ou de uma faixa vertical de no máximo 80 blocos. */
export function meshChunk(world: World, c: Chunk, cave = false, lush = 1, band = 1): ChunkMeshes {
  lushness = lush;
  const x0 = c.cx * CHUNK;
  const z0 = c.cz * CHUNK;
  let high = c.high;
  let low = c.low;
  const around: (Chunk | null)[] = [];
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
    const n = world.chunk(c.cx + dx, c.cz + dz);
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
  const ao = [0, 0, 0, 0];
  const lit = new Float32Array(16);
  for (let y = low; y < high; y++) {
    for (let z = 0; z < CHUNK; z++) {
      for (let x = 0; x < CHUNK; x++) {
        const k = x + 1 + (z + 1) * P + y * PP;
        const m = pad[k];
        if (!m) continue;
        const def = DEFS[m];
        const leafy = def.kind === "leaf";
        const q = leafy || def.kind === "tree" || def.clear ? treeQ : solidQ;
        const wx = x0 + x;
        const wz = z0 + z;
        const wy = y + offset;
        const dim = 0.93 + hash01(wx, wz + wy * 57, 7) * 0.1;
        let open = 0;
        for (let f = 0; f < 6; f++) {
          const near = pad[k + step[f]];
          if (near && !(CLEAR[near] && near !== m)) continue;
          open++;
          const { n, u, v } = FACES[f];
          const face = f === 2 ? def.top : f === 3 ? def.bottom : def.side;
          // Minério fundo aparece na ardósia, e não na pedra clara.
          const layer = face === TEX.ore && wy < 36 ? TEX.oreDeep : face;
          const cell = k + step[f];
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
            const t = f === 3 || layer === TEX.snow ? WHITE : def.tint;
            const bio = t === "biome";
            const leafDim = leafy ? 0.82 : 1;
            q.vert(
              vx, vy, vz, n[0], n[1], n[2], 0,
              (bio ? tint(vx, vz, 0) : t[0]) * leafDim, (bio ? tint(vx, vz, 1) : t[1]) * leafDim, (bio ? tint(vx, vz, 2) : t[2]) * leafDim,
              ao[i] * lit[i * 4 + 3] * dim * 0.95,
              Math.min(255, lit[i * 4] * 120), Math.min(255, lit[i * 4 + 1] * 120), Math.min(255, lit[i * 4 + 2] * 120), layer,
            );
          }
          q.close(ao[0] + ao[2] < ao[1] + ao[3]);
        }
        if (leafy && open) bushy(wx, wy, wz, m, open, (a, b, i) => (def.tint === "biome" ? tint(a, b, i) : (def.tint as Rgb)[i]));
      }
    }
  }
  for (let z = 0; z < CHUNK && !cave; z++) for (let x = 0; x < CHUNK; x++) {
    const h = c.col[x + z * CHUNK];
    const p = x + 1 + (z + 1) * P;
    if (h <= low || h >= high || pad[p + h * PP] || !pad[p + (h - 1) * PP]) continue;
    // A lavoura do jogador tem estágio e geometria próprios. O trigo decorativo só nasce na fazenda natural.
    const groundKey = cellKey(x0 + x, h - 1, z0 + z);
    if (world.placed.has(groundKey) || world.crops.has(groundKey)) continue;
    const shade = h >= sky[p] ? 1 : 0.6;
    decorate(world, x0 + x, h, z0 + z, pad[p + (h - 1) * PP], c.bio[x + z * CHUNK], shade, (k) => tint(x0 + x + 0.5, z0 + z + 0.5, k));
  }
  return { solid: solidQ.take(), tree: treeQ.take(), leaves: leafQ.take(), grass: grassQ.take() };
}

/** Folhas que saem para fora do cubo e quebram a silhueta da copa. */
function bushy(x: number, y: number, z: number, m: number, open: number, tint: (x: number, z: number, k: number) => number) {
  const roll = hash01(x + y * 31, z, 61);
  const needle = m === M.NEEDLE || m === M.SNOWNEEDLE;
  if (roll > (open > 1 ? 0.92 : 0.6)) return;
  const size = (needle ? 0.95 : 1.12) + hash01(x, z + y * 17, 62) * 0.3;
  const a = roll * 9.7;
  const lift = m === M.SNOWNEEDLE && roll > 0.4 ? 2.2 : 1;
  const r = tint(x, z, 0) * lift;
  const g = tint(x, z, 1) * lift;
  const b = tint(x, z, 2) * lift;
  const cx = x + 0.5;
  const cy = y + 0.5;
  const cz = z + 0.5;
  const light = 0.78 + hash01(x, z + y * 3, 63) * 0.22;
  for (let k = 0; k < 2; k++) {
    const ang = a + k * 1.57;
    const dx = Math.cos(ang) * size;
    const dz = Math.sin(ang) * size;
    const tx = Math.sin(ang) * size * 0.42 * (k ? 1 : -1);
    const tz = -Math.cos(ang) * size * 0.42 * (k ? 1 : -1);
    const up = size * 0.9;
    const L = (needle ? SPRITE.needle : SPRITE.leaf) as number;
    // Normal para cima e para fora: a copa inteira se ilumina como um volume.
    const nx = tx * 0.5;
    const nz = tz * 0.5;
    leafQ.vert(cx - dx - tx, cy - up, cz - dz - tz, nx, 0.72, nz, 0, r, g, b, light * 0.74, 0, 0, 60, L);
    leafQ.vert(cx + dx - tx, cy - up, cz + dz - tz, nx, 0.72, nz, 0, r, g, b, light * 0.74, 255, 0, 60, L);
    leafQ.vert(cx + dx + tx, cy + up, cz + dz + tz, nx, 0.9, nz, 0, r, g, b, light, 255, 255, 60, L);
    leafQ.vert(cx - dx + tx, cy + up, cz - dz + tz, nx, 0.9, nz, 0, r, g, b, light, 0, 255, 60, L);
    leafQ.close();
  }
}

/** Tufo em pé: duas folhas cruzadas presas ao chão. */
function tuft(x: number, y: number, z: number, w: number, h: number, a: number, sprite: number, c: Rgb, light: number, sway = 1) {
  if (lushness < 1 && hash01(Math.floor(x * 16), Math.floor(z * 16), 9) > lushness) return;
  for (let k = 0; k < 2; k++) {
    const dx = Math.cos(a + k * 1.6) * w * 0.5;
    const dz = Math.sin(a + k * 1.6) * w * 0.5;
    const e = Math.min(127, h * 32);
    const s = clamp(h * sway * 90, 0, 255);
    grassQ.vert(x - dx, y - 0.04, z - dz, 0, 1, 0, 0, c[0], c[1], c[2], light * 0.62, 0, 0, 0, sprite);
    grassQ.vert(x + dx, y - 0.04, z + dz, 0, 1, 0, 0, c[0], c[1], c[2], light * 0.62, 255, 0, 0, sprite);
    grassQ.vert(x + dx, y + h, z + dz, 0, 1, 0, e, c[0], c[1], c[2], light, 255, 255, s, sprite);
    grassQ.vert(x - dx, y + h, z - dz, 0, 1, 0, e, c[0], c[1], c[2], light, 0, 255, s, sprite);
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

/** Miudezas de cada bioma. Sempre iguais para a mesma seed. */
function decorate(world: World, x: number, y: number, z: number, top: number, biome: number, light: number, tint: (k: number) => number) {
  const s = world.seed;
  const rnd = (n: number) => hash01(x * 7 + n, z * 13 - n, s + 300 + n);
  const roll = rnd(0);
  const px = x + 0.2 + rnd(1) * 0.6;
  const pz = z + 0.2 + rnd(2) * 0.6;
  const spin = rnd(3) * 6.3;
  const c: Rgb = [tint(0) * 1.55, tint(1) * 1.55, tint(2) * 1.55];
  const flower: Rgb = [0.95, 0.95, 0.95];
  if (DEFS[top].kind !== "ground" || top === M.PATH || top === M.LAVA) return;
  if (Math.hypot(x + 0.5 - SPAWN_X, z + 0.5 - SPAWN_Z) < 3.4) return;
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
      else if (roll > 0.952) pebble(px, y, pz, 0.12, M.CRYSTAL, light, 2 + rnd(5) * 2);
    }
    return;
  }
  // Manchas contínuas cruzam bordas dos pedaços. Cada detalhe substitui um
  // tufo ou uma pedra que já existia, sem novos vértices nem colisão.
  const patch = smooth(x * 0.095, z * 0.095, s + 321);
  if ((top === M.GRASS || top === M.PODZOL) && biome === 0) {
    const lush = fbm(x * 0.07, z * 0.07, s + 61);
    const meadow = smooth(x * 0.045, z * 0.045, s + 64);
    if (roll < 0.3 + lush * 0.75) tuft(px, y, pz, 1.05, 0.34 + lush * 0.36, spin, SPRITE.grass, c, light);
    if (lush > 0.52 && rnd(6) < 0.42) tuft(x + rnd(7), y, z + rnd(8), 1.1, 0.7 + rnd(9) * 0.4, spin + 1, SPRITE.tall, c, light);
    if (rnd(10) < step01(0.6, 0.85, meadow) * 0.3) tuft(x + rnd(11), y, z + rnd(12), 0.9, 0.6, spin, patch + rnd(13) * 0.18 < 0.59 ? SPRITE.poppy : SPRITE.daisy, flower, light);
    else if (rnd(10) > 0.965) tuft(px, y, pz, 1.4, 0.7, spin, SPRITE.fern, c, light);
    if (rnd(14) < 0.012) pebble(px, y, pz, 0.18 + rnd(4) * 0.3, M.STONE, light);
  } else if (biome === 1) {
    if (roll < 0.34) tuft(px, y, pz, 1.05, 0.5 + rnd(4) * 0.5, spin, SPRITE.tall, c, light);
    else if (roll < 0.4) tuft(px, y, pz, 1, 1.4 + rnd(4) * 0.5, spin, SPRITE.reed, flower, light);
    else if (roll > 0.97) tuft(px, y, pz, 1.4, 0.8, spin, SPRITE.fern, c, light);
    else if (roll > 0.955) pebble(px, y, pz, 0.2 + rnd(4) * 0.25, patch > 0.57 ? M.GLOW : M.MOSS, light, patch > 0.57 ? 1.3 : 0.7);
  } else if (biome === 2) {
    if (roll < 0.03) tuft(px, y, pz, 1.1, 0.8, spin, SPRITE.dry, patch > 0.55 ? [1, 0.64, 0.38] : flower, light, 0.5);
    else if (roll < 0.045) tuft(px, y, pz, 0.8, 0.5, spin, SPRITE.grass, [0.75, 0.62, 0.3], light);
    else if (roll > 0.982) pebble(px, y, pz, 0.16 + rnd(4) * 0.36, patch > 0.55 ? M.CLAY : M.SANDSTONE, light);
    else if (roll > 0.978) for (let i = 0; i < 4; i++) pebble(x + i * 0.27, y, z + 0.5, 0.07, M.BONE, light, 7 - Math.abs(i - 1.5) * 2);
  } else if (biome === 3) {
    if (roll < 0.012) pebble(px, y, pz, 0.14, M.CRYSTAL, light, 3 + rnd(4) * 3);
    else if (roll < 0.03) pebble(px, y, pz, 0.2 + rnd(4) * 0.4, patch > 0.45 ? M.ICE : M.STONE, light, 0.6 + patch * 0.8);
    else if (roll > 0.982 && top === M.SNOW) tuft(px, y, pz, 0.9, 0.5, spin, SPRITE.dry, [0.85, 0.92, 1], light, 0.5);
  } else if (biome === 4) {
    if (roll < 0.2) tuft(px, y, pz, 1.1, 0.5 + rnd(4) * 0.8, spin, SPRITE.thorn, [0.9, 0.8, 1], light, 0.7);
    else if (top === M.GRASS && roll < 0.6) tuft(px, y, pz, 1, 0.5, spin, SPRITE.grass, c, light);
    else if (roll > 0.988) pebble(px, y, pz, 0.15, patch > 0.52 ? M.GLOOMCAP : M.RUNE, light, 3 + rnd(4) * 3);
    else if (roll > 0.978) for (let i = 0; i < 4; i++) pebble(x + i * 0.27, y, z + 0.5, 0.07, M.BONE, light, 7 - Math.abs(i - 1.5) * 2);
  } else if (biome === 5) {
    if (top !== M.HOLY && top !== M.GRASS) return;
    if (roll < 0.46) tuft(px, y, pz, 1, 0.3 + rnd(4) * 0.3, spin, SPRITE.grass, c, light);
    else if (roll < 0.52) tuft(px, y, pz, 0.95, 0.5 + patch * 0.36, spin, patch > 0.65 ? SPRITE.daisy : SPRITE.bell, flower, light);
    else if (roll > 0.985) pebble(px, y, pz, 0.18 + rnd(4) * 0.2, M.LIME, light);
  } else if (biome === 6) {
    if (roll < 0.05) pebble(px, y, pz, 0.16 + rnd(4) * 0.36, patch > 0.65 ? M.OBSIDIAN : M.BASALT, light, 0.4 + patch);
    else if (roll > 0.98) pebble(px, y, pz, 0.18, M.OBSIDIAN, light, 3 + rnd(4) * 4);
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
      const c = h < WATER ? [44, 132 - (WATER - h) * 3, 158 - (WATER - h) * 3] : (MAP_COLOR[top] ?? world.tintAt(x, z).map((v) => Math.sqrt(v * 0.75) * 255));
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
  for (let j = 0; j < FAR_N; j++) for (let i = 0; i < FAR_N; i++) {
    const p = i + 1 + (j + 1) * G;
    const x = x0 + i * STEP;
    const z = z0 + j * STEP;
    const lowest = Math.min(hs[p - 1], hs[p + 1], hs[p - G], hs[p + G]);
    const { h, top, sub } = world.farTop(x + 2, z + 2, (hs[p] - lowest) / 2.6);
    if (h < WATER - 5) continue;
    const cx = x >> 4;
    const cz = z >> 4;
    const t = world.tintAt(x + 2, z + 2);
    const c = DEFS[top].tint === "biome" ? t : (DEFS[top].tint as Rgb);
    farFace(2, x, h - 1, z, x + STEP, h, z + STEP, top, c, 0.86, cx, cz);
    const edge = (f: number, n: number, border: boolean) => {
      // Na divisa com o pedaço detalhado a face desce mais, para não abrir fresta.
      const to = border ? Math.min(n, h) - 5 : n;
      if (to >= h) return;
      const side = DEFS[sub].tint === "biome" ? M.DIRT : sub;
      farFace(f, x, to, z, x + STEP, h, z + STEP, side, WHITE, 0.8, cx, cz);
    };
    edge(0, hs[p + 1], (i & 3) === 3);
    edge(1, hs[p - 1], (i & 3) === 0);
    edge(4, hs[p + G], (j & 3) === 3);
    edge(5, hs[p - G], (j & 3) === 0);
  }
  for (let z = z0; z < z0 + TILE; z++) for (let x = x0; x < x0 + TILE; x++) {
    const t = world.treeAt(x, z);
    if (!t) continue;
    const cx = x >> 4;
    const cz = z >> 4;
    const log = DEFS[t.log].tint as Rgb;
    if (!t.leaf) {
      const o = t.kind === 9 ? t.r : t.kind === 7 ? 1 : 0;
      farBox(x - o, t.y - 1, z - o, x + 1 + o, t.y + t.h * (t.kind === 7 ? 0.7 : 1), z + 1 + o, t.log, log, 0.8, cx, cz);
      continue;
    }
    const raw = DEFS[t.leaf].tint;
    const c = (raw === "biome" ? world.tintAt(x, z) : raw).map((v) => v * 0.95) as Rgb;
    farBox(x, t.y, z, x + 1, t.y + t.h - 1, z + 1, t.log, log, 0.6, cx, cz);
    if (t.kind === 2) {
      farBox(x - 2, t.y + 2, z - 2, x + 3, t.y + t.h * 0.55, z + 3, t.leaf, c, 0.72, cx, cz);
      farBox(x - 1, t.y + t.h * 0.55, z - 1, x + 2, t.y + t.h + 1, z + 2, t.leaf, c, 0.9, cx, cz);
    } else {
      const o = t.r - (t.kind === 3 ? 0 : 0.6);
      const tall = t.kind === 4 ? 1.4 : t.kind === 1 ? 3 : 2;
      farBox(x - o, t.y + t.h - tall, z - o, x + 1 + o, t.y + t.h + tall * 0.6, z + 1 + o, t.leaf, c, 0.78, cx, cz);
      farBox(x - o * 0.6, t.y + t.h + tall * 0.6, z - o * 0.6, x + 1 + o * 0.6, t.y + t.h + tall * 1.4, z + 1 + o * 0.6, t.leaf, c, 0.92, cx, cz);
    }
  }
  for (const m of world.minisIn(x0, z0, x0 + TILE - 1, z0 + TILE - 1)) {
    if (m.x >> 6 === tx && m.z >> 6 === tz) coarse(m.plan(), m.x, m.y - 1, m.z);
  }
  return farQ.take();
}

/** Uma das três grandes construções vista de longe, com metade da resolução. */
export function meshSite(world: World, i: number): Mesh | null {
  const s = SITES[i];
  farQ.reset(s.x, s.z);
  coarse(world.sitePlan(s), s.x, s.y, s.z);
  return farQ.take();
}

function coarse(p: Blueprint, ox: number, oy: number, oz: number) {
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
    if (n >= 3) g[x + z * N + y * N * N] = mat;
  }
  const step = [1, -1, N * N, -N * N, N, -N];
  for (let f = 0; f < 6; f++) {
    if (f === 3) continue;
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
