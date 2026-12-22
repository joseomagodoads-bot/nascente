import { BIOMES, BLOCKS, type BiomeId, type BlockId } from "@/game/content";

export const WORLD = 112;
export const CHUNK = 16;
export const CHUNKS = WORLD / CHUNK;
export const MAX_Y = 22;
export const SPAWN_X = 56.5;
export const SPAWN_Z = 64.5;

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

export type MeshArrays = {
  pos: Float32Array;
  norm: Float32Array;
  col: Float32Array;
  glowPos: Float32Array | null;
  glowCol: Float32Array | null;
  water: Float32Array | null;
};

type Bucket = { pos: number[]; norm: number[]; col: number[] };

function pushQuad(
  b: Bucket,
  verts: [number, number, number][],
  n: [number, number, number],
  rgb: [number, number, number],
) {
  const [a, c, d, e] = verts;
  const tris = [
    [a, c, d],
    [a, d, e],
  ];
  for (const t of tris) {
    for (const v of t) {
      b.pos.push(v[0], v[1], v[2]);
      b.norm.push(n[0], n[1], n[2]);
      b.col.push(rgb[0], rgb[1], rgb[2]);
    }
  }
}

const FACE_N: [number, number, number][] = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
];

function faceVerts(x: number, y: number, z: number, face: number): [number, number, number][] {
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
  readonly origin = new Uint8Array(WORLD * WORLD);
  readonly placed = new Map<number, number>();
  readonly carved = new Set<number>();

  constructor(seed: number) {
    this.seed = seed;
    for (let z = 0; z < WORLD; z++) {
      for (let x = 0; x < WORLD; x++) {
        const i = x + z * WORLD;
        const b = this.pickBiome(x, z);
        this.biome[i] = b;
        this.column[i] = this.pickHeight(x, z, b);
      }
    }
    for (let z = 0; z < WORLD; z++) {
      for (let x = 0; x < WORLD; x++) {
        this.origin[x + z * WORLD] = this.wantsOrigin(x, z) ? 1 : 0;
      }
    }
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
    if (x < 2 || z < 2 || x >= WORLD - 2 || z >= WORLD - 2) return 16;
    if (this.nearSpawn(x, z, 12)) return 6;
    const n = fbm(x * 0.065, z * 0.065, this.seed);
    const n2 = fbm(x * 0.14, z * 0.14, this.seed + 5);
    let h = 6;
    if (b === 0) h = 5 + Math.floor(n * 3);
    else if (b === 1) h = 3 + Math.floor(n * 2);
    else if (b === 2) h = 5 + Math.floor(Math.abs(n2 - 0.5) * 8);
    else if (b === 3) h = 7 + Math.floor(n * 5);
    else if (b === 4) h = 4 + Math.floor(Math.abs(n * 2 - 1) * 5);
    else if (b === 5) h = 8 + Math.floor(n * 3);
    else {
      const dx = x - CENTERS[6].x;
      const dz = z - CENTERS[6].z;
      const dist = Math.sqrt(dx * dx + dz * dz);
      const peak = Math.max(0, 12 - dist * 0.42);
      h = 5 + Math.floor(peak + n * 2);
    }
    return Math.max(2, Math.min(MAX_Y - 6, h));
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
    if (b === 0) density = n > 0.57 ? 0.01 : 0.055;
    else if (b === 1) density = 0.03;
    else if (b === 2) density = 0.018;
    else if (b === 3) density = 0.028;
    else if (b === 4) density = 0.05;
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

  private featureTall(b: number): number {
    if (b === 1 || b === 3) return 2;
    if (b === 5) return 4;
    if (b === 6) return 1;
    return 3;
  }

  private isFeature(x: number, y: number, z: number): boolean {
    if (!this.inBounds(x, y, z)) return false;
    const i = x + z * WORLD;
    if (this.origin[i]) {
      const h = this.column[i];
      const tall = this.featureTall(this.biome[i]);
      if (y >= h && y < h + tall) return true;
    }
    const bHere = this.biome[i];
    if (bHere !== 0 && bHere !== 4) return false;
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    for (const [dx, dz] of dirs) {
      const ox = x + dx;
      const oz = z + dz;
      if (ox < 0 || oz < 0 || ox >= WORLD || oz >= WORLD) continue;
      const oi = ox + oz * WORLD;
      if (!this.origin[oi]) continue;
      const ob = this.biome[oi];
      if (ob !== 0 && ob !== 4) continue;
      const top = this.column[oi] + this.featureTall(ob);
      if (y === top) return true;
    }
    if (this.origin[i] && (bHere === 0 || bHere === 4)) {
      const top = this.column[i] + this.featureTall(bHere);
      if (y === top) return true;
    }
    return false;
  }

  solid(x: number, y: number, z: number): boolean {
    if (y < 0) return true;
    if (!this.inBounds(x, y, z)) return false;
    const k = cellKey(x, y, z);
    if (this.carved.has(k)) return false;
    if (this.placed.has(k)) return true;
    if (y < this.column[x + z * WORLD]) return true;
    return this.isFeature(x, y, z);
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

  breakCell(x: number, y: number, z: number): number | null {
    if (!this.inBounds(x, y, z)) return null;
    if (x < 2 || z < 2 || x >= WORLD - 2 || z >= WORLD - 2) return null;
    if (!this.solid(x, y, z)) return null;
    const k = cellKey(x, y, z);
    const placed = this.placed.get(k);
    if (placed !== undefined) {
      this.placed.delete(k);
      return placed;
    }
    this.carved.add(k);
    if (y >= this.column[x + z * WORLD]) {
      const b = this.biome[x + z * WORLD];
      if (b === 3) return 4;
      if (b === 5) return 7;
      if (b === 6) return 2;
      return 1;
    }
    const b = this.biome[x + z * WORLD];
    const id = BIOMES[b].id;
    if (id === "deserto") return 5;
    if (id === "gelo") return 4;
    if (id === "trevas") return 6;
    if (id === "sagrado") return 7;
    if (id === "vulcao") return 3;
    return 0;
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

  private colorAt(x: number, y: number, z: number, face: number): { rgb: [number, number, number]; glow: boolean } {
    const k = cellKey(x, y, z);
    const placed = this.placed.get(k);
    const jitter = 0.9 + hash01(x, y + 3, z) * 0.14;
    const shade = face === 2 ? 1 : face === 3 ? 0.55 : 0.74;
    if (placed !== undefined) {
      const hex = BLOCKS[placed]?.color ?? 0x888888;
      return { rgb: hexRgb(hex, jitter * shade), glow: false };
    }
    const i = x + z * WORLD;
    const b = this.biome[i];
    const def = BIOMES[b];
    const feature = this.isFeature(x, y, z) && y >= this.column[i];
    if (feature) {
      const tall = this.featureTall(b);
      const top = this.column[i] + tall;
      const canopy = y >= this.column[i] + tall - 0 && (b === 0 || b === 4) && y >= top - 1 && y >= this.column[i] + 2;
      if ((b === 0 || b === 4) && y >= this.column[i] + tall) {
        const leaf = b === 0 ? [0.28, 0.46, 0.2] : [0.28, 0.12, 0.16];
        return { rgb: scaleRgb(leaf as [number, number, number], jitter * shade), glow: false };
      }
      if (canopy && y === top) {
        const leaf = b === 0 ? [0.3, 0.48, 0.22] : [0.32, 0.14, 0.18];
        return { rgb: scaleRgb(leaf as [number, number, number], jitter * shade), glow: false };
      }
      if (b === 2) return { rgb: hexRgb(0x4e7a3a, jitter * shade), glow: false };
      if (b === 3) return { rgb: hexRgb(0xd5e6f0, jitter * (face === 2 ? 1.05 : shade)), glow: false };
      if (b === 5) return { rgb: hexRgb(0xe7e0d0, jitter * shade), glow: face === 2 && hash01(x, z, this.seed + 70) > 0.72 };
      if (b === 6) return { rgb: hexRgb(0x4a403c, jitter * shade), glow: false };
      if (b === 4) return { rgb: hexRgb(0x2a2030, jitter * shade), glow: false };
      return { rgb: hexRgb(0x6a4a2c, jitter * shade), glow: false };
    }
    const topFace = face === 2;
    const base = topFace ? def.top : def.side;
    let glow = false;
    let rgb = scaleRgb(base, jitter * (topFace ? 1 : 0.92) * (face === 2 ? 1 : shade / 0.74));
    if (topFace && b === 6 && hash01(x, z, this.seed + 70) > 0.9 && y === this.column[i] - 1) {
      rgb = [1, 0.42, 0.16];
      glow = true;
    }
    if (topFace && b === 5 && hash01(x, z, this.seed + 21) > 0.93 && y === this.column[i] - 1) {
      rgb = [0.98, 0.9, 0.62];
      glow = true;
    }
    return { rgb, glow };
  }

  buildChunk(cx: number, cz: number): MeshArrays {
    const opaque: Bucket = { pos: [], norm: [], col: [] };
    const glow: Bucket = { pos: [], norm: [], col: [] };
    const water: number[] = [];
    const x0 = cx * CHUNK;
    const z0 = cz * CHUNK;
    for (let z = z0; z < z0 + CHUNK; z++) {
      for (let x = x0; x < x0 + CHUNK; x++) {
        const base = this.column[x + z * WORLD];
        for (let y = 0; y < MAX_Y; y++) {
          if (!this.solid(x, y, z)) continue;
          for (let f = 0; f < 6; f++) {
            const nx = x + FACE_N[f][0];
            const ny = y + FACE_N[f][1];
            const nz = z + FACE_N[f][2];
            if (this.solid(nx, ny, nz)) continue;
            const tint = this.colorAt(x, y, z, f);
            const verts = faceVerts(x, y, z, f);
            pushQuad(opaque, verts, FACE_N[f], tint.rgb);
            if (tint.glow && f === 2) {
              const lifted = verts.map((v) => [v[0], v[1] + 0.02, v[2]] as [number, number, number]);
              pushQuad(glow, lifted, FACE_N[f], tint.rgb);
            }
          }
        }
        const b = this.biome[x + z * WORLD];
        if (b === 1 && base <= 4) {
          const wy = 3.22;
          water.push(
            x, wy, z, x + 1, wy, z, x + 1, wy, z + 1,
            x, wy, z, x + 1, wy, z + 1, x, wy, z + 1,
          );
        }
      }
    }
    return {
      pos: new Float32Array(opaque.pos),
      norm: new Float32Array(opaque.norm),
      col: new Float32Array(opaque.col),
      glowPos: glow.pos.length ? new Float32Array(glow.pos) : null,
      glowCol: glow.col.length ? new Float32Array(glow.col) : null,
      water: water.length ? new Float32Array(water) : null,
    };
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
