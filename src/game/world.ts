import { ORE_ROLL, type Vein } from "@/game/ores";
import { BIOMES, BLOCKS, type BiomeId, type BlockId } from "@/game/content";

export const WORLD = 112;
export const CHUNK = 16;
export const CHUNKS = WORLD / CHUNK;
export const MAX_Y = 22;
export const SPAWN_X = 56.5;
export const SPAWN_Z = 64.5;

/** Coluna central da ferraria. */
export const SMITHY = { x: 49, z: 61 };

const CENTERS: { x: number; z: number }[] = [
  { x: 56, z: 64 },
  { x: 22, z: 90 },
  { x: 94, z: 94 },
  { x: 74, z: 18 },
  { x: 16, z: 40 },
  { x: 98, z: 46 },
  { x: 34, z: 22 },
];

export function cellKey(x: number, y: number, z: number): number {
  return x + z * WORLD + y * WORLD * WORLD;
}

function h32(a: number, b: number, c: number): number {
  let n = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 1442695041);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return (n ^ (n >>> 16)) >>> 0;
}

function hash01(a: number, b: number, c: number): number {
  return h32(a, b, c) / 4294967295;
}

function smooth(x: number, z: number, seed: number): number {
  const x0 = Math.floor(x);
  const z0 = Math.floor(z);
  const tx = x - x0;
  const tz = z - z0;
  const sx = tx * tx * (3 - 2 * tx);
  const sz = tz * tz * (3 - 2 * tz);
  const v00 = hash01(x0, z0, seed);
  const v10 = hash01(x0 + 1, z0, seed);
  const v01 = hash01(x0, z0 + 1, seed);
  const v11 = hash01(x0 + 1, z0 + 1, seed);
  return v00 + (v10 - v00) * sx + (v01 - v00) * sz + (v00 + v11 - v10 - v01) * sx * sz;
}

function fbm(x: number, z: number, seed: number): number {
  return (
    smooth(x, z, seed) * 0.62 +
    smooth(x * 2.05, z * 2.05, seed + 17) * 0.28 +
    smooth(x * 4.1, z * 4.1, seed + 41) * 0.1
  );
}

export type Surface = { pos: Float32Array; norm: Float32Array; col: Float32Array };

export type MeshArrays = {
  ground: Surface | null;
  /** Árvores, cactos, colunas: ficam num material próprio que se abre diante da câmera. */
  feature: Surface | null;
  /** Capim, flores, ossos. Não colide. `sway` diz quanto cada vértice balança. */
  deco: (Surface & { sway: Float32Array }) | null;
  glow: Surface | null;
  water: Float32Array | null;
};

type Bucket = { pos: number[]; norm: number[]; col: number[] };
type Vec = [number, number, number];

const AO = [1, 0.8, 0.64, 0.52];

/** Um pouco abaixo de 2.2: mantém cor viva sem fechar as sombras. */
const GAMMA = 1.85;

function pushTri(b: Bucket, verts: Vec[], n: Vec, cols: Vec[], order: number[]) {
  for (const i of order) {
    b.pos.push(verts[i][0], verts[i][1], verts[i][2]);
    b.norm.push(n[0], n[1], n[2]);
    // As cores são escritas em sRGB; a luz é calculada em espaço linear.
    b.col.push(cols[i][0] ** GAMMA, cols[i][1] ** GAMMA, cols[i][2] ** GAMMA);
  }
}

function pushQuad(b: Bucket, verts: Vec[], n: Vec, cols: Vec[], flip = false) {
  pushTri(b, verts, n, cols, flip ? [1, 2, 3, 1, 3, 0] : [0, 1, 2, 0, 2, 3]);
}

function pack(b: Bucket): Surface | null {
  if (!b.pos.length) return null;
  return { pos: new Float32Array(b.pos), norm: new Float32Array(b.norm), col: new Float32Array(b.col) };
}

const enum F {
  None,
  Trunk,
  Leaf,
  DarkTrunk,
  DarkLeaf,
  Pine,
  Crystal,
  Cactus,
  Marble,
  Basalt,
  DeadWood,
}

const FEATURE_HEX: Record<number, number> = {
  [F.Trunk]: 0x6a4a2c,
  [F.Leaf]: 0x4c7a34,
  [F.DarkTrunk]: 0x2a2030,
  [F.DarkLeaf]: 0x5a3a58,
  [F.Pine]: 0x3f6558,
  [F.Crystal]: 0x9fd0ea,
  [F.Cactus]: 0x4e7a3a,
  [F.Marble]: 0xe7e0d0,
  [F.Basalt]: 0x4a403c,
  [F.DeadWood]: 0x6a5e4c,
};

/** Bloco que cada peça de cenário entrega quando é quebrada. */
const FEATURE_DROP: Record<number, number> = {
  [F.Trunk]: 1,
  [F.Leaf]: 1,
  [F.DarkTrunk]: 1,
  [F.DarkLeaf]: 1,
  [F.Pine]: 1,
  [F.Crystal]: 4,
  [F.Cactus]: 1,
  [F.Marble]: 7,
  [F.Basalt]: 2,
  [F.DeadWood]: 1,
};

const isWood = (f: number) => f === F.Trunk || f === F.DarkTrunk || f === F.DeadWood || f === F.Cactus;
const isTree = (f: number) => isWood(f) || f === F.Leaf || f === F.DarkLeaf || f === F.Pine;

const FACE_N: [number, number, number][] = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
];

function faceVerts(x: number, y: number, z: number, face: number): Vec[] {
  switch (face) {
    case 0:
      return [
        [x + 1, y, z],
        [x + 1, y + 1, z],
        [x + 1, y + 1, z + 1],
        [x + 1, y, z + 1],
      ];
    case 1:
      return [
        [x, y, z + 1],
        [x, y + 1, z + 1],
        [x, y + 1, z],
        [x, y, z],
      ];
    case 2:
      return [
        [x, y + 1, z + 1],
        [x + 1, y + 1, z + 1],
        [x + 1, y + 1, z],
        [x, y + 1, z],
      ];
    case 3:
      return [
        [x, y, z],
        [x + 1, y, z],
        [x + 1, y, z + 1],
        [x, y, z + 1],
      ];
    case 4:
      return [
        [x + 1, y, z + 1],
        [x + 1, y + 1, z + 1],
        [x, y + 1, z + 1],
        [x, y, z + 1],
      ];
    default:
      return [
        [x, y, z],
        [x, y + 1, z],
        [x + 1, y + 1, z],
        [x + 1, y, z],
      ];
  }
}

export class World {
  readonly seed: number;
  readonly biome = new Uint8Array(WORLD * WORLD);
  readonly column = new Uint8Array(WORLD * WORLD);
  private readonly feature = new Uint8Array(WORLD * WORLD * MAX_Y);
  readonly placed = new Map<number, number>();
  readonly carved = new Set<number>();
  /** Sólido e desenhado, mas parte do cenário: ninguém tira nem entra no save. */
  readonly fixed = new Map<number, number>();
  /** Ocupado por peça desenhada à parte (veio, forja). Barra o corpo, não a câmera. */
  readonly blockers = new Set<number>();
  /** Árvores cortadas, pelo id. */
  readonly felled = new Set<number>();
  private readonly gone = new Set<number>();
  private readonly veins: Vein[] = [];

  constructor(seed: number) {
    this.seed = seed;
    const rough = new Float32Array(WORLD * WORLD);
    for (let z = 0; z < WORLD; z++) {
      for (let x = 0; x < WORLD; x++) {
        const i = x + z * WORLD;
        this.biome[i] = this.pickBiome(x, z);
        rough[i] = this.pickHeight(x, z, this.biome[i]);
      }
    }
    // Suaviza a passagem entre biomas: sem isso a fronteira vira paredão.
    for (let z = 0; z < WORLD; z++) {
      for (let x = 0; x < WORLD; x++) {
        const i = x + z * WORLD;
        if (this.isRim(x, z)) this.column[i] = 14 + Math.floor(hash01(x >> 1, z >> 1, seed + 31) * 4);
        else if (this.nearSpawn(x, z, 12)) this.column[i] = 6;
        else {
          let sum = 0;
          let n = 0;
          for (let dz = -2; dz <= 2; dz++) {
            for (let dx = -2; dx <= 2; dx++) {
              if (this.isRim(x + dx, z + dz)) continue;
              sum += rough[x + dx + (z + dz) * WORLD];
              n++;
            }
          }
          this.column[i] = Math.max(2, Math.min(MAX_Y - 6, Math.floor(sum / n)));
        }
      }
    }
    for (let z = 0; z < WORLD; z++) {
      for (let x = 0; x < WORLD; x++) {
        if (this.wantsOrigin(x, z)) this.growFeature(x, z);
      }
    }
    this.raiseSmithy();
    this.scatterVeins();
  }

  /** Telheiro do ferreiro, a oeste da fogueira. */
  private raiseSmithy() {
    const { x, z } = SMITHY;
    const y = this.column[x + z * WORLD];
    const put = (dx: number, dy: number, dz: number, block: number) => this.fixed.set(cellKey(x + dx, y + dy, z + dz), block);
    for (const [dx, dz] of [[-2, -2], [2, -2], [-2, 1], [2, 1]]) for (let i = 0; i < 4; i++) put(dx, i, dz, 1);
    for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 1; dz++) put(dx, 4, dz, dz === 1 || dz === -2 ? 1 : 3);
    for (let dx = -1; dx <= 1; dx++) put(dx, 0, -2, 2);
    for (let i = 5; i < 7; i++) put(-1, i, -1, 2);
  }

  /** Veios à flor da terra. Provisório: no mundo com cavernas eles descem. */
  private scatterVeins() {
    for (let z = 4; z < WORLD - 4; z++) {
      for (let x = 4; x < WORLD - 4; x++) {
        const close = this.nearSpawn(x, z, 26);
        if (hash01(x, z, this.seed + 611) > (close ? 0.014 : 0.0085) || this.nearSpawn(x, z, 11.5)) continue;
        const biome = BIOMES[this.biome[x + z * WORLD]].id;
        const roll = ORE_ROLL[biome];
        let t = hash01(x, z, this.seed + 612) * roll.reduce((s, r) => s + r[1], 0);
        const ore = (roll.find((r) => (t -= r[1]) <= 0) ?? roll[0])[0];
        const size = 1 + Math.floor(hash01(x, z, this.seed + 613) * 3);
        for (let i = 0; i < size; i++) {
          const vx = x + [0, 1, 0][i];
          const vz = z + [0, 0, 1][i];
          const y = this.column[vx + vz * WORLD];
          const id = cellKey(vx, y, vz);
          if (this.feature[id] !== F.None || (this.biome[x + z * WORLD] === 1 && y <= 3) || this.veins.some((v) => v.id === id)) continue;
          this.veins.push({ id, ore, x: vx, y, z: vz });
        }
      }
    }
  }

  veinsNear(x: number, z: number, r: number): Vein[] {
    return this.veins.filter((v) => Math.abs(v.x + 0.5 - x) <= r && Math.abs(v.z + 0.5 - z) <= r);
  }

  /** Nome do lugar protegido naquela coluna, ou null. */
  guard(x: number, z: number): string | null {
    if (Math.abs(x - SMITHY.x) <= 4 && Math.abs(z - SMITHY.z) <= 4) return "Ferraria";
    if (this.nearSpawn(x, z, 12)) return "Fogueira";
    return null;
  }

  /** A árvore a que pertence esta célula de tronco. */
  treeOf(x: number, y: number, z: number): { id: number; x: number; z: number; cells: number[] } | null {
    if (!this.inBounds(x, y, z)) return null;
    const k = cellKey(x, y, z);
    if (!isWood(this.feature[k]) || this.gone.has(k) || this.carved.has(k)) return null;
    const base = this.column[x + z * WORLD];
    const root = cellKey(x, base, z);
    if (!isWood(this.feature[root])) return null;
    return { id: root, x, z, cells: this.treeCells(x, base, z) };
  }

  private treeCells(x: number, y: number, z: number): number[] {
    const out: number[] = [];
    const seen = new Set<number>();
    const todo: Vec[] = [[x, y, z]];
    while (todo.length) {
      const [cx, cy, cz] = todo.pop()!;
      const k = cellKey(cx, cy, cz);
      if (seen.has(k) || !this.inBounds(cx, cy, cz)) continue;
      seen.add(k);
      if (Math.abs(cx - x) > 2 || Math.abs(cz - z) > 2 || !isTree(this.feature[k])) continue;
      // Tronco vizinho com raiz própria é outra árvore.
      if ((cx !== x || cz !== z) && isWood(this.feature[cellKey(cx, this.column[cx + cz * WORLD], cz)])) continue;
      out.push(k);
      for (const [dx, dy, dz] of FACE_N) todo.push([cx + dx, cy + dy, cz + dz]);
    }
    return out;
  }

  /** Derruba ou faz renascer a árvore de raiz `id`. */
  fell(id: number, down: boolean) {
    const x = id % WORLD;
    const z = Math.floor(id / WORLD) % WORLD;
    const y = Math.floor(id / (WORLD * WORLD));
    if (down) this.felled.add(id);
    else this.felled.delete(id);
    for (const k of this.treeCells(x, y, z)) {
      if (down) this.gone.add(k);
      else this.gone.delete(k);
    }
  }

  private isRim(x: number, z: number): boolean {
    return x < 2 || z < 2 || x >= WORLD - 2 || z >= WORLD - 2;
  }

  private nearSpawn(x: number, z: number, r: number): boolean {
    const dx = x + 0.5 - SPAWN_X;
    const dz = z + 0.5 - SPAWN_Z;
    return dx * dx + dz * dz < r * r;
  }

  private pickBiome(x: number, z: number): number {
    if (x < 2 || z < 2 || x >= WORLD - 2 || z >= WORLD - 2) {
      return this.nearestBiome(x, z);
    }
    if (this.nearSpawn(x, z, 14)) return 0;
    const wobbleX = (fbm(x * 0.07, z * 0.07, this.seed + 3) - 0.5) * 16;
    const wobbleZ = (fbm(x * 0.07, z * 0.07, this.seed + 8) - 0.5) * 16;
    return this.nearestBiome(x + wobbleX, z + wobbleZ);
  }

  private nearestBiome(x: number, z: number): number {
    let best = 0;
    let bd = 1e12;
    for (let i = 0; i < CENTERS.length; i++) {
      const d = (x - CENTERS[i].x) ** 2 + (z - CENTERS[i].z) ** 2;
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
    return best;
  }

  private pickHeight(x: number, z: number, b: number): number {
    if (this.nearSpawn(x, z, 12)) return 6.5;
    const n = fbm(x * 0.065, z * 0.065, this.seed);
    const n2 = fbm(x * 0.14, z * 0.14, this.seed + 5);
    let h = 6;
    if (b === 0) h = 5 + n * 3;
    else if (b === 1) h = 3 + n * 2;
    else if (b === 2) h = 5 + Math.abs(n2 - 0.5) * 8;
    else if (b === 3) h = 7 + n * 5;
    else if (b === 4) h = 4 + Math.abs(n * 2 - 1) * 5;
    else if (b === 5) h = 8 + n * 3;
    else {
      const dx = x - CENTERS[6].x;
      const dz = z - CENTERS[6].z;
      const dist = Math.sqrt(dx * dx + dz * dz);
      const peak = Math.max(0, 12 - dist * 0.42);
      h = 5 + peak + n * 2;
    }
    return h;
  }

  private wantsOrigin(x: number, z: number): boolean {
    if (x < 3 || z < 3 || x >= WORLD - 3 || z >= WORLD - 3) return false;
    if (this.nearSpawn(x, z, 11)) return false;
    const i = x + z * WORLD;
    const h = this.column[i];
    const b = this.biome[i];
    const slopeOk =
      Math.abs(h - this.column[i + 1]) <= 1 &&
      Math.abs(h - this.column[i - 1]) <= 1 &&
      Math.abs(h - this.column[i + WORLD]) <= 1 &&
      Math.abs(h - this.column[i - WORLD]) <= 1;
    if (!slopeOk) return false;
    const n = fbm(x * 0.05, z * 0.05, this.seed + 11);
    let density = 0.02;
    if (b === 0) density = n > 0.54 ? 0.007 : 0.034;
    else if (b === 1) density = 0.03;
    else if (b === 2) density = 0.018;
    else if (b === 3) density = 0.028;
    else if (b === 4) density = 0.03;
    else if (b === 5) density = 0.02;
    else density = 0.016;
    return hash01(x, z, this.seed + 99) < density;
  }

  inBounds(x: number, y: number, z: number): boolean {
    return x >= 0 && z >= 0 && x < WORLD && z < WORLD && y >= 0 && y < MAX_Y;
  }

  biomeId(x: number, z: number): BiomeId {
    const ix = Math.max(0, Math.min(WORLD - 1, Math.floor(x)));
    const iz = Math.max(0, Math.min(WORLD - 1, Math.floor(z)));
    return BIOMES[this.biome[ix + iz * WORLD]].id;
  }

  biomeName(x: number, z: number): string {
    const ix = Math.max(0, Math.min(WORLD - 1, Math.floor(x)));
    const iz = Math.max(0, Math.min(WORLD - 1, Math.floor(z)));
    return BIOMES[this.biome[ix + iz * WORLD]].name;
  }

  /** Natural column height (exclusive top). Solids of terrain are y in [0, h). */
  groundColumn(x: number, z: number): number {
    if (x < 0 || z < 0 || x >= WORLD || z >= WORLD) return 0;
    return this.column[x + z * WORLD];
  }

  private setFeature(x: number, y: number, z: number, code: F) {
    if (!this.inBounds(x, y, z) || this.isRim(x, z)) return;
    const k = cellKey(x, y, z);
    if (y >= this.column[x + z * WORLD] && this.feature[k] === F.None) this.feature[k] = code;
  }

  /** Copa: só ocupa a célula se ainda sobra altura para passar embaixo. */
  private leaves(x: number, y: number, z: number, r: number, code: F, fill: number) {
    for (let dz = -r; dz <= r; dz++) {
      for (let dx = -r; dx <= r; dx++) {
        const nx = x + dx;
        const nz = z + dz;
        if (!this.inBounds(nx, y, nz)) continue;
        if (r > 1 && Math.abs(dx) === r && Math.abs(dz) === r) continue;
        if (y < this.column[nx + nz * WORLD] + 3) continue;
        if (fill < 1 && hash01(nx, nz + y * 131, this.seed + 53) > fill) continue;
        this.setFeature(nx, y, nz, code);
      }
    }
  }

  private growFeature(x: number, z: number) {
    const b = this.biome[x + z * WORLD];
    const h = this.column[x + z * WORLD];
    const roll = hash01(x, z, this.seed + 205);
    const post = (tall: number, code: F) => {
      for (let y = h; y < h + tall; y++) this.setFeature(x, y, z, code);
    };
    const side = roll < 0.5 ? [roll < 0.25 ? 1 : -1, 0] : [0, roll < 0.75 ? 1 : -1];
    if (b === 0) {
      const tall = roll < 0.5 ? 4 : 5;
      post(tall, F.Trunk);
      this.leaves(x, h + tall - 1, z, 2, F.Leaf, 0.8);
      this.leaves(x, h + tall, z, 2, F.Leaf, 0.72);
      this.leaves(x, h + tall + 1, z, 1, F.Leaf, 0.85);
    } else if (b === 1) {
      const tall = 3 + Math.floor(roll * 2);
      post(tall, F.DeadWood);
      this.setFeature(x + side[0], h + tall - 1, z + side[1], F.DeadWood);
      this.setFeature(x - side[0], h + tall, z - side[1], F.DeadWood);
    } else if (b === 2) {
      post(2 + Math.floor(roll * 2), F.Cactus);
      this.setFeature(x + side[0], h + 1, z + side[1], F.Cactus);
      if (roll > 0.4) this.setFeature(x + side[0], h + 2, z + side[1], F.Cactus);
    } else if (b === 3) {
      if (roll < 0.35) {
        post(1 + Math.floor(roll * 9), F.Crystal);
        return;
      }
      post(4, F.DarkTrunk);
      this.leaves(x, h + 3, z, 2, F.Pine, 0.86);
      this.leaves(x, h + 4, z, 1, F.Pine, 1);
      this.setFeature(x, h + 5, z, F.Pine);
      this.setFeature(x, h + 6, z, F.Pine);
    } else if (b === 4) {
      post(5, F.DarkTrunk);
      this.setFeature(x + side[0], h + 3, z + side[1], F.DarkTrunk);
      this.leaves(x, h + 4, z, 2, F.DarkLeaf, 0.4);
      this.leaves(x, h + 5, z, 1, F.DarkLeaf, 0.6);
    } else if (b === 5) {
      post(2 + Math.floor(roll * 4), F.Marble);
    } else {
      post(1 + Math.floor(roll * 3), F.Basalt);
      if (roll > 0.5) this.setFeature(x + side[0], h, z + side[1], F.Basalt);
    }
  }

  solid(x: number, y: number, z: number): boolean {
    return this.filled(x, y, z) || (y >= 0 && this.inBounds(x, y, z) && this.blockers.has(cellKey(x, y, z)));
  }

  /** Célula com bloco desenhado. */
  private filled(x: number, y: number, z: number): boolean {
    if (y < 0) return true;
    if (!this.inBounds(x, y, z)) return false;
    const k = cellKey(x, y, z);
    if (this.fixed.has(k)) return true;
    if (this.carved.has(k)) return false;
    if (this.placed.has(k)) return true;
    if (y < this.column[x + z * WORLD]) return true;
    return this.feature[k] !== F.None && !this.gone.has(k);
  }

  /** Só o chão e o que foi construído. A câmera atravessa árvore, mas não parede. */
  wall(x: number, y: number, z: number): boolean {
    if (!this.filled(x, y, z)) return false;
    if (!this.inBounds(x, y, z)) return true;
    const k = cellKey(x, y, z);
    return y < this.column[x + z * WORLD] || this.placed.has(k) || this.fixed.has(k);
  }

  /** Altura do chão a céu aberto ou sob a copa, nunca em cima da árvore. null = não cabe ninguém. */
  standY(x: number, z: number): number | null {
    const ix = Math.floor(x);
    const iz = Math.floor(z);
    if (ix < 2 || iz < 2 || ix >= WORLD - 2 || iz >= WORLD - 2) return null;
    const y = this.floorY(x, z, this.column[ix + iz * WORLD]);
    if (this.solid(ix, y, iz) || this.solid(ix, y + 1, iz)) return null;
    return y;
  }

  /** Stand height at or below maxStand. */
  floorY(x: number, z: number, maxStand: number): number {
    const ix = Math.floor(x);
    const iz = Math.floor(z);
    if (ix < 0 || iz < 0 || ix >= WORLD || iz >= WORLD) return 0;
    let y = Math.min(MAX_Y - 1, Math.floor(maxStand));
    for (; y >= 0; y--) {
      if (this.solid(ix, y, iz)) return y + 1;
    }
    return 0;
  }

  /** Bloco que o chão ou cenário desta célula entrega. */
  dropAt(x: number, y: number, z: number): number {
    if (y >= this.column[x + z * WORLD]) return FEATURE_DROP[this.feature[cellKey(x, y, z)]] ?? 1;
    const id = BIOMES[this.biome[x + z * WORLD]].id;
    if (id === "deserto") return 5;
    if (id === "gelo") return 4;
    if (id === "trevas") return 6;
    if (id === "sagrado") return 7;
    if (id === "vulcao") return 3;
    return 0;
  }

  breakCell(x: number, y: number, z: number): number | null {
    if (!this.inBounds(x, y, z)) return null;
    if (x < 2 || z < 2 || x >= WORLD - 2 || z >= WORLD - 2) return null;
    if (!this.filled(x, y, z)) return null;
    const k = cellKey(x, y, z);
    if (this.fixed.has(k)) return null;
    const placed = this.placed.get(k);
    if (placed !== undefined) {
      this.placed.delete(k);
      return placed;
    }
    this.carved.add(k);
    return this.dropAt(x, y, z);
  }

  placeCell(x: number, y: number, z: number, block: number): boolean {
    if (!this.inBounds(x, y, z)) return false;
    if (x < 2 || z < 2 || x >= WORLD - 2 || z >= WORLD - 2) return false;
    if (this.solid(x, y, z)) return false;
    if (y > 0 && !this.solid(x, y - 1, z) && !this.solid(x + 1, y, z) && !this.solid(x - 1, y, z) && !this.solid(x, y, z + 1) && !this.solid(x, y, z - 1)) {
      return false;
    }
    const k = cellKey(x, y, z);
    if (this.carved.has(k)) this.carved.delete(k);
    this.placed.set(k, block);
    return true;
  }

  loadEdits(placed: { k: number; t: number }[], carved: number[]) {
    this.placed.clear();
    this.carved.clear();
    for (const p of placed) this.placed.set(p.k, p.t);
    for (const c of carved) this.carved.add(c);
  }

  exportEdits(): { placed: { k: number; t: number }[]; carved: number[] } {
    const placed: { k: number; t: number }[] = [];
    for (const [k, t] of this.placed) placed.push({ k, t });
    return { placed, carved: [...this.carved] };
  }

  /** Cor do topo misturada com a dos vizinhos, para um bioma escorrer no outro. */
  private topRgb(x: number, z: number): Vec {
    const out: Vec = [0, 0, 0];
    for (const [dx, dz] of BLEND) {
      const ix = Math.max(0, Math.min(WORLD - 1, x + dx));
      const iz = Math.max(0, Math.min(WORLD - 1, z + dz));
      const c = BIOMES[this.biome[ix + iz * WORLD]].top;
      for (let i = 0; i < 3; i++) out[i] += c[i] / BLEND.length;
    }
    return out;
  }

  /** Quantos blocos encostam no canto da face: escurece quinas e pés de parede. */
  private cornerAo(x: number, y: number, z: number, face: number, v: Vec): number {
    const n = FACE_N[face];
    let hits = 0;
    for (let a = -1; a <= 0; a++) {
      for (let b = -1; b <= 0; b++) {
        const cx = n[0] ? x + n[0] : v[0] + a;
        const cy = n[1] ? y + n[1] : v[1] + (n[0] ? a : b);
        const cz = n[2] ? z + n[2] : v[2] + b;
        if (this.filled(cx, cy, cz)) hits++;
      }
    }
    return AO[Math.min(3, hits)];
  }

  buildChunk(cx: number, cz: number): MeshArrays {
    const ground: Bucket = { pos: [], norm: [], col: [] };
    const feature: Bucket = { pos: [], norm: [], col: [] };
    const glow: Bucket = { pos: [], norm: [], col: [] };
    const deco = new Deco();
    const water: number[] = [];
    const x0 = cx * CHUNK;
    const z0 = cz * CHUNK;
    for (let z = z0; z < z0 + CHUNK; z++) {
      for (let x = x0; x < x0 + CHUNK; x++) {
        const i = x + z * WORLD;
        const base = this.column[i];
        const b = this.biome[i];
        const top = this.topRgb(x, z);
        const patch = 0.88 + fbm(x * 0.16, z * 0.16, this.seed + 77) * 0.24;
        for (let y = 0; y < MAX_Y; y++) {
          if (!this.filled(x, y, z)) continue;
          const k = cellKey(x, y, z);
          const placed = this.placed.get(k) ?? this.fixed.get(k);
          const code = placed === undefined && y >= base ? this.feature[k] : F.None;
          const jitter = 0.95 + hash01(x, y + 3, z) * 0.1;
          for (let f = 0; f < 6; f++) {
            if (this.filled(x + FACE_N[f][0], y + FACE_N[f][1], z + FACE_N[f][2])) continue;
            let rgb: Vec;
            let lip: Vec | null = null;
            let lit = false;
            if (placed !== undefined) rgb = hexRgb(BLOCKS[placed]?.color ?? 0x888888, jitter);
            else if (code !== F.None) {
              rgb = hexRgb(FEATURE_HEX[code], jitter * (code === F.Leaf ? 0.8 + hash01(x, y, z + 9) * 0.35 : 1));
              if (code === F.Pine && f === 2) rgb = hexRgb(0xe6eef2, jitter);
              lit = code === F.Marble && f === 2 && hash01(x, z, this.seed + 70) > 0.6;
            } else if (f === 2) {
              rgb = scaleRgb(top, jitter * patch);
              if (y === base - 1 && b === 6 && hash01(x, z, this.seed + 70) > 0.9) {
                rgb = [1, 0.42, 0.16];
                lit = true;
              } else if (y === base - 1 && b === 5 && hash01(x, z, this.seed + 21) > 0.95) {
                rgb = [0.98, 0.9, 0.62];
                lit = true;
              }
            } else {
              rgb = scaleRgb(BIOMES[b].side, jitter * (0.82 + (y / MAX_Y) * 0.3));
              if (y === base - 1) lip = scaleRgb(top, jitter * patch * 0.92);
            }
            const verts = faceVerts(x, y, z, f);
            const ao = verts.map((v) => this.cornerAo(x, y, z, f, v));
            const cols = verts.map((v, n) => scaleRgb(lip && v[1] > y ? lip : rgb, ao[n]));
            pushQuad(code === F.None ? ground : feature, verts, FACE_N[f], cols, ao[0] + ao[2] < ao[1] + ao[3]);
            if (lit) {
              const lifted = verts.map((v) => [v[0], v[1] + 0.02, v[2]] as Vec);
              pushQuad(glow, lifted, FACE_N[f], [rgb, rgb, rgb, rgb]);
            }
          }
        }
        if (this.filled(x, base - 1, z) && !this.filled(x, base, z) && !this.isRim(x, z)) {
          this.decorate(deco, x, base, z, b, scaleRgb(top, patch));
        }
        if (b === 1 && base <= 3) {
          const wy = 3.22;
          water.push(
            x, wy, z, x + 1, wy, z, x + 1, wy, z + 1,
            x, wy, z, x + 1, wy, z + 1, x, wy, z + 1,
          );
        }
      }
    }
    const packed = pack(deco);
    return {
      ground: pack(ground),
      feature: pack(feature),
      deco: packed && { ...packed, sway: new Float32Array(deco.sway) },
      glow: pack(glow),
      water: water.length ? new Float32Array(water) : null,
    };
  }

  /** Miudezas de cada bioma. Sempre iguais para a mesma seed. */
  private decorate(d: Deco, x: number, y: number, z: number, b: number, top: Vec) {
    const rnd = (n: number) => hash01(x * 7 + n, z * 13 - n, this.seed + 300 + n);
    const roll = rnd(0);
    const px = x + 0.2 + rnd(1) * 0.6;
    const pz = z + 0.2 + rnd(2) * 0.6;
    const tuft = (count: number, tall: number, tint: Vec) => {
      for (let i = 0; i < count; i++) {
        const m = 0.85 + rnd(20 + i) * 0.4;
        d.blade(x + rnd(30 + i), y, z + rnd(40 + i), tall * (0.6 + rnd(50 + i) * 0.7), rnd(60 + i) * 6.3, scaleRgb(tint, m));
      }
    };
    const nearFire = this.nearSpawn(x, z, 3.2);
    if (b === 0) {
      const lush = fbm(x * 0.12, z * 0.12, this.seed + 61);
      if (!nearFire && lush > 0.36) tuft(lush > 0.55 ? 8 : 5, 0.34, [top[0] * 1.12, top[1] * 1.16, top[2]]);
      if (roll > 0.955) d.flower(px, y, pz, 0.36, hexRgb([0xe8d25a, 0xd9e2f0, 0xc85a6a][Math.floor(rnd(3) * 3)], 1));
      else if (roll < 0.02) d.rock(px, y, pz, 0.2 + rnd(4) * 0.2, [0.5, 0.5, 0.46]);
      else if (roll < 0.032) d.mushroom(px, y, pz, [0.72, 0.26, 0.18]);
    } else if (b === 1) {
      if (roll > 0.72) tuft(6, 0.85, [0.4, 0.44, 0.24]);
      else if (roll < 0.03) d.mushroom(px, y, pz, [0.42, 0.62, 0.5]);
      else if (roll < 0.05) d.bone(px, y, pz, rnd(5) * 3, [0.66, 0.64, 0.52]);
    } else if (b === 2) {
      if (roll > 0.95) tuft(5, 0.4, [0.66, 0.58, 0.3]);
      else if (roll < 0.03) d.rock(px, y, pz, 0.16 + rnd(4) * 0.26, [0.72, 0.56, 0.36]);
      else if (roll < 0.045) d.bone(px, y, pz, rnd(5) * 3, [0.92, 0.87, 0.74]);
    } else if (b === 3) {
      if (roll > 0.965) d.spike(px, y, pz, 0.14, 0.4 + rnd(4) * 0.5, [0.66, 0.84, 0.95]);
      else if (roll < 0.05) d.rock(px, y, pz, 0.18 + rnd(4) * 0.3, [0.84, 0.89, 0.93]);
      else if (roll > 0.92) tuft(3, 0.26, [0.66, 0.72, 0.68]);
    } else if (b === 4) {
      if (roll > 0.86) tuft(5, 0.5, [0.3, 0.2, 0.36]);
      else if (roll < 0.025) d.spike(px, y, pz, 0.13, 0.5 + rnd(4) * 0.6, [0.5, 0.28, 0.66]);
      else if (roll < 0.05) d.bone(px, y, pz, rnd(5) * 3, [0.56, 0.52, 0.56]);
    } else if (b === 5) {
      if (roll > 0.88) tuft(5, 0.3, [0.8, 0.78, 0.5]);
      else if (roll > 0.85) d.flower(px, y, pz, 0.4, [1, 0.96, 0.84]);
      else if (roll < 0.03) d.rock(px, y, pz, 0.18 + rnd(4) * 0.2, [0.86, 0.83, 0.74]);
    } else {
      if (roll < 0.06) d.rock(px, y, pz, 0.16 + rnd(4) * 0.34, [0.26, 0.21, 0.2]);
      else if (roll > 0.975) d.spike(px, y, pz, 0.2, 0.5 + rnd(4) * 0.7, [0.22, 0.17, 0.17]);
    }
  }
}

const BLEND = [
  [0, 0],
  [2, 0],
  [-2, 0],
  [0, 2],
  [0, -2],
];

/** Geometria solta de decoração: folhas, pedras, ossos. */
class Deco implements Bucket {
  readonly pos: number[] = [];
  readonly norm: number[] = [];
  readonly col: number[] = [];
  readonly sway: number[] = [];

  private tri(a: Vec, b: Vec, c: Vec, n: Vec, cols: Vec[], sway: Vec) {
    pushTri(this, [a, b, c], n, cols, [0, 1, 2]);
    this.sway.push(sway[0], sway[1], sway[2]);
  }

  blade(x: number, y: number, z: number, h: number, a: number, rgb: Vec) {
    const w = 0.035 + h * 0.05;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const root = scaleRgb(rgb, 0.62);
    this.tri(
      [x - c * w, y, z - s * w],
      [x + c * w, y, z + s * w],
      [x - s * h * 0.35, y + h, z + c * h * 0.35],
      [0, 1, 0],
      [root, root, scaleRgb(rgb, 1.12)],
      [0, 0, h],
    );
  }

  /** Pirâmide de quatro lados. */
  spike(x: number, y: number, z: number, r: number, h: number, rgb: Vec) {
    const tip: Vec = [x + r * 0.4, y + h, z - r * 0.3];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.5;
      const b = a + Math.PI / 2;
      const m = a + Math.PI / 4;
      const base = scaleRgb(rgb, 0.7);
      this.tri(
        [x + Math.cos(a) * r, y, z + Math.sin(a) * r],
        [x + Math.cos(b) * r, y, z + Math.sin(b) * r],
        tip,
        [Math.cos(m) * 0.9, 0.42, Math.sin(m) * 0.9],
        [base, base, rgb],
        [0, 0, 0],
      );
    }
  }

  rock(x: number, y: number, z: number, r: number, rgb: Vec) {
    const top: Vec = [x + r * 0.15, y + r * 0.95, z];
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const b = ((i + 1) / 5) * Math.PI * 2;
      const m = (a + b) / 2;
      const lo = (t: number): Vec => [x + Math.cos(t) * r, y - 0.02, z + Math.sin(t) * r];
      const hi = (t: number): Vec => [x + Math.cos(t) * r * 0.72, y + r * 0.7, z + Math.sin(t) * r * 0.72];
      const n: Vec = [Math.cos(m) * 0.92, 0.38, Math.sin(m) * 0.92];
      const dim = scaleRgb(rgb, 0.7);
      this.tri(lo(a), lo(b), hi(b), n, [dim, dim, rgb], [0, 0, 0]);
      this.tri(lo(a), hi(b), hi(a), n, [dim, rgb, rgb], [0, 0, 0]);
      this.tri(hi(a), hi(b), top, [0, 1, 0], [rgb, rgb, rgb], [0, 0, 0]);
    }
  }

  flower(x: number, y: number, z: number, h: number, rgb: Vec) {
    this.blade(x, y, z, h, 0.4, [0.3, 0.46, 0.2]);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const r = 0.09;
      this.tri(
        [x, y + h * 0.95, z + h * 0.3],
        [x + Math.cos(a) * r, y + h, z + h * 0.3 + Math.sin(a) * r],
        [x + Math.cos(a + 1.1) * r, y + h, z + h * 0.3 + Math.sin(a + 1.1) * r],
        [0, 1, 0],
        [rgb, rgb, rgb],
        [h, h, h],
      );
    }
  }

  mushroom(x: number, y: number, z: number, rgb: Vec) {
    this.spike(x, y, z, 0.05, 0.3, [0.86, 0.8, 0.68]);
    this.rock(x, y + 0.17, z, 0.14, rgb);
  }

  /** Costelas saindo do chão. */
  bone(x: number, y: number, z: number, a: number, rgb: Vec) {
    for (let i = 0; i < 4; i++) {
      const t = (i - 1.5) * 0.2;
      this.spike(x + Math.cos(a) * t, y, z + Math.sin(a) * t, 0.035, 0.4 - Math.abs(t) * 0.4, rgb);
    }
  }
}

function scaleRgb(rgb: [number, number, number], m: number): [number, number, number] {
  return [clamp01(rgb[0] * m), clamp01(rgb[1] * m), clamp01(rgb[2] * m)];
}

function hexRgb(hex: number, m: number): [number, number, number] {
  return scaleRgb([(hex >> 16) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255], m);
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

export function blockRgb(id: BlockId): [number, number, number] {
  const hex = BLOCKS.find((b) => b.id === id)?.color ?? 0x888888;
  return [(hex >> 16) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];
}
