import { BIOMES, type BiomeId } from "@/game/content";
import { DEFS, M, PLACED, type Rgb } from "@/game/blocks";
import { clamp, fbm, h32, hash01, ridge, rng, smooth, step01 } from "@/game/noise";
import { Blueprint, CARVE, CITY_WALL, DEMON_YARD, HOLY_YARD, MINIS, SITES, type Site } from "@/game/structures";

export const WORLD = 1024;
export const CHUNK = 16;
export const CHUNKS = WORLD / CHUNK;
export const MAX_Y = 144;
/** Rocha abaixo do nível antigo do mar: é o espaço do subsolo. */
export const BASE = 40;
/** Célula do espelho d'água: rio, lago, brejo e mar ficam todos nesta altura. */
export const WATER = BASE + 20;
export const SPAWN_X = 512.5;
export const SPAWN_Z = 600.5;
export const SPAWN_Y = BASE + 24;
/** Muda quando o mapa muda: saves de outro mapa perdem as obras, não a alma. */
export const WORLD_VERSION = 2;

const B = { floresta: 0, pantano: 1, deserto: 2, gelo: 3, trevas: 4, sagrado: 5, vulcao: 6 } as const;
const EDGE = 9;

/** Centros de bioma. As construções grandes puxam o próprio bioma. */
const CENTERS: { x: number; z: number; b: number }[] = [
  { x: 512, z: 560, b: B.floresta },
  { x: 512, z: 330, b: B.floresta },
  { x: 510, z: 900, b: B.floresta },
  { x: 300, z: 100, b: B.vulcao },
  { x: 730, z: 100, b: B.gelo },
  { x: 200, z: 770, b: B.pantano },
  { x: 820, z: 790, b: B.deserto },
  ...SITES.map((s) => ({ x: s.x, z: s.z, b: BIOMES.findIndex((b) => b.id === s.biome) })),
];

const VOLCANO = { x: 300, z: 100, r: 104 };

const [CITY, KEEP, SHRINE] = SITES;

/** Estradas: ligam a fogueira aos portões da cidade e daí a cada bioma. [x, z, altura] */
const ROADS: [number, number, number][][] = [
  [[SPAWN_X, SPAWN_Z, SPAWN_Y], [CITY.x + 14, CITY.z + 150, BASE + 24], [CITY.x, CITY.z + 107, CITY.y + 1]],
  [[CITY.x - 107, CITY.z, CITY.y + 1], [(CITY.x + KEEP.x) / 2, CITY.z + 46, BASE + 25], [KEEP.x + 20, KEEP.z + 104, BASE + 26], [KEEP.x, KEEP.z + 64, KEEP.y + 1]],
  [[CITY.x + 107, CITY.z, CITY.y + 1], [(CITY.x + SHRINE.x) / 2, CITY.z + 52, BASE + 26], [SHRINE.x, SHRINE.z + 112, BASE + 29], [SHRINE.x, SHRINE.z + 80, SHRINE.y + 1]],
  [[CITY.x, CITY.z - 107, CITY.y + 1], [470, 210, BASE + 25], [330, 226, BASE + 25]],
  [[CITY.x, CITY.z - 107, CITY.y + 1], [580, 220, BASE + 26], [700, 190, BASE + 28]],
  [[SPAWN_X, SPAWN_Z, SPAWN_Y], [430, 700, BASE + 24], [250, 740, BASE + 22]],
  [[SPAWN_X, SPAWN_Z, SPAWN_Y], [600, 700, BASE + 24], [780, 760, BASE + 25]],
];
const ROAD_BOX = ROADS.map((r) => ({
  x0: Math.min(...r.map((p) => p[0])) - 22,
  x1: Math.max(...r.map((p) => p[0])) + 22,
  z0: Math.min(...r.map((p) => p[1])) - 22,
  z1: Math.max(...r.map((p) => p[1])) + 22,
}));

export type Lair = { biome: BiomeId; x: number; z: number; r: number };

/** Cor do capim em espaço linear, por bioma. */
const GRASS_TINT: Rgb[] = [
  [0.24, 0.39, 0.085],
  [0.2, 0.235, 0.075],
  [0.55, 0.45, 0.17],
  [0.38, 0.47, 0.38],
  [0.24, 0.14, 0.3],
  [0.66, 0.6, 0.22],
  [0.27, 0.18, 0.11],
];

export type Chunk = {
  cx: number;
  cz: number;
  vox: Uint8Array;
  /** Altura natural do chão (primeira célula de ar). */
  col: Uint8Array;
  bio: Uint8Array;
  low: number;
  high: number;
  /** x, y, z, r, g, b de cada bloco que ilumina. */
  lights: number[];
};

export type Tree = { x: number; z: number; y: number; kind: number; h: number; r: number; log: number; leaf: number; roll: number };
type MiniSpot = { x: number; z: number; y: number; r: number; name: string; plan: () => Blueprint };

export function cellKey(x: number, y: number, z: number): number {
  return x + z * WORLD + y * WORLD * WORLD;
}

export class World {
  readonly seed: number;
  readonly placed = new Map<number, number>();
  readonly carved = new Set<number>();
  readonly lairs: Lair[] = [
    { biome: "floresta", x: 640, z: 640, r: 11 },
    { biome: "pantano", x: 196, z: 812, r: 11 },
    { biome: "deserto", x: 868, z: 836, r: 11 },
    { biome: "gelo", x: 752, z: 160, r: 11 },
    { biome: "trevas", x: KEEP.x + DEMON_YARD.dx, z: KEEP.z + DEMON_YARD.dz, r: 11 },
    { biome: "sagrado", x: SHRINE.x + HOLY_YARD.dx, z: SHRINE.z + HOLY_YARD.dz, r: 11 },
    { biome: "vulcao", x: 318, z: 214, r: 11 },
  ];
  private readonly lairY: number[];
  private readonly chunks: (Chunk | undefined)[] = new Array(CHUNKS * CHUNKS);
  private live: number[] = [];
  private readonly plans = new Map<string, Blueprint>();
  private readonly minis = new Map<number, MiniSpot | null>();

  // Resultado da última chamada de `probe`.
  private pH = 0;
  private pB = 0;
  private pRoad = 99;
  private readonly pW = new Float32Array(7);

  constructor(seed: number) {
    this.seed = seed;
    this.lairY = this.lairs.map((l) => {
      this.climate(l.x, l.z);
      return clamp(Math.floor(this.shape(l.x, l.z)), WATER + 2, BASE + 40);
    });
  }

  // ---------------------------------------------------------------- relevo

  /** Pesos de bioma num ponto: 1 no miolo, misturado na fronteira. */
  private climate(x: number, z: number) {
    const s = this.seed;
    const wx = x + (fbm(x * 0.011, z * 0.011, s + 3) - 0.5) * 110 + (smooth(x * 0.06, z * 0.06, s + 4) - 0.5) * 14;
    const wz = z + (fbm(x * 0.011, z * 0.011, s + 8) - 0.5) * 110 + (smooth(x * 0.06, z * 0.06, s + 9) - 0.5) * 14;
    const w = this.pW.fill(0);
    let best = 1e9;
    for (const c of CENTERS) best = Math.min(best, Math.hypot(wx - c.x, wz - c.z));
    for (const c of CENTERS) {
      const d = Math.hypot(wx - c.x, wz - c.z) - best;
      if (d < 44) w[c.b] = Math.max(w[c.b], (1 - d / 44) ** 2);
    }
    for (const site of SITES) {
      const near = 1 - step01(site.flat + 4, site.flat + 40, Math.hypot(x - site.x, z - site.z));
      if (near <= 0) continue;
      const own = BIOMES.findIndex((b) => b.id === site.biome);
      for (let i = 0; i < 7; i++) w[i] *= i === own ? 1 : 1 - near;
      w[own] = Math.max(w[own], near);
    }
    let sum = 0;
    let top = 0;
    for (let i = 0; i < 7; i++) {
      sum += w[i];
      if (w[i] > w[top]) top = i;
    }
    for (let i = 0; i < 7; i++) w[i] /= sum;
    this.pB = top;
  }

  /** Relevo próprio de cada bioma, já misturado. Usa os pesos de `climate`. */
  private shape(x: number, z: number): number {
    const s = this.seed;
    const w = this.pW;
    let h = 0;
    const n = fbm(x * 0.018, z * 0.018, s);
    if (w[0]) h += w[0] * (18.5 + n * 11 + step01(0.6, 0.85, smooth(x * 0.009, z * 0.009, s + 60)) * 13 + smooth(x * 0.09, z * 0.09, s + 6) * 1.4);
    if (w[1]) h += w[1] * (17.4 + smooth(x * 0.075, z * 0.075, s + 12) * 4.6 + n * 2);
    if (w[2]) {
      const dune = ridge(x * 0.022 + z * 0.008, z * 0.013, s + 20);
      const mesa = step01(0.63, 0.68, smooth(x * 0.017, z * 0.017, s + 25));
      h += w[2] * (21.5 + dune * 9 + mesa * (11 + smooth(x * 0.1, z * 0.1, s + 26) * 3));
    }
    if (w[3]) h += w[3] * (20 + ridge(x * 0.0115, z * 0.0115, s + 30) * 40 + n * 5);
    if (w[4]) h += w[4] * (20 + ridge(x * 0.02, z * 0.02, s + 40) * 17 + n * 5);
    if (w[5]) {
      const t = 22 + fbm(x * 0.015, z * 0.015, s + 50) * 24;
      const step = Math.floor(t / 5) * 5;
      h += w[5] * (step + step01(0.62, 1, (t - step) / 5) * 5);
    }
    if (w[6]) {
      const d = Math.hypot(x - VOLCANO.x, z - VOLCANO.z);
      const cone = Math.max(0, 1 - d / VOLCANO.r) ** 1.5 * 56;
      const y = 21 + ridge(x * 0.024, z * 0.024, s + 45) * 9 + cone;
      h += w[6] * (d < 20 ? Math.min(y, 56 + step01(11, 20, d) * 14) : y);
    }
    // Rios que cortam o mapa.
    if (w[2] < 0.6 && w[6] < 0.5) {
      const r = Math.abs(fbm(x * 0.0042, z * 0.0042, s + 71) - 0.5);
      if (r < 0.05) {
        h = Math.min(h, 24 + step01(0.022, 0.05, r) * 30);
        h += (15.5 - h) * (1 - step01(0.008, 0.024, r));
      }
    }
    return h + BASE;
  }

  /** Altura final do terreno em (x, z), com estrada, clareira e mar. */
  private probe(x: number, z: number) {
    this.climate(x, z);
    let h = this.shape(x, z);
    const s = this.seed;
    const shore = Math.min(x, z, WORLD - 1 - x, WORLD - 1 - z) + (fbm(x * 0.03, z * 0.03, s + 90) - 0.5) * 36;
    h += (BASE + 11 - h) * (1 - step01(14, 46, shore));
    const flat = (cx: number, cz: number, r0: number, r1: number, y: number) => {
      const d = Math.hypot(x + 0.5 - cx, z + 0.5 - cz);
      if (d < r1) h = y + 0.5 + (h - y - 0.5) * step01(r0, r1, d);
    };
    for (const m of this.minisNear(x, z)) flat(m.x, m.z, m.r + 1, m.r + 9, m.y);
    this.pRoad = this.roadAt(x, z);
    if (this.pRoad < 16) h = this.roadY + 0.5 + (h - this.roadY - 0.5) * step01(3, 16, this.pRoad);
    for (let i = 0; i < this.lairs.length; i++) if (i !== 4 && i !== 5) flat(this.lairs[i].x, this.lairs[i].z, 14, 28, this.lairY[i]);
    flat(SPAWN_X, SPAWN_Z, 13, 34, SPAWN_Y);
    for (const site of SITES) flat(site.x, site.z, site.flat, site.flat + 34, site.y + 1);
    const city = Math.hypot(x - CITY.x, z - CITY.z);
    if (city > CITY_WALL + 1.5 && city < CITY_WALL + 10) h = BASE + 15.5;
    this.pH = clamp(Math.floor(h), 4, MAX_Y - 26);
  }

  private roadY = 0;
  private roadAt(x: number, z: number): number {
    let best = 99;
    for (let i = 0; i < ROADS.length; i++) {
      const box = ROAD_BOX[i];
      if (x < box.x0 || x > box.x1 || z < box.z0 || z > box.z1) continue;
      const bend = (smooth(x * 0.03, z * 0.03, this.seed + 80) - 0.5) * 14;
      const line = ROADS[i];
      for (let k = 0; k + 1 < line.length; k++) {
        const [ax, az, ay] = line[k];
        const [bx, bz, by] = line[k + 1];
        const dx = bx - ax;
        const dz = bz - az;
        const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
        const ends = Math.min(1, Math.min(Math.hypot(x - line[0][0], z - line[0][1]), Math.hypot(x - line[line.length - 1][0], z - line[line.length - 1][1])) / 30);
        const d = Math.hypot(x + bend * ends - ax - dx * t, z + bend * ends * 0.6 - az - dz * t);
        if (d < best) {
          best = d;
          this.roadY = Math.round(ay + (by - ay) * t);
        }
      }
    }
    return best;
  }

  /** Altura natural sem gerar o pedaço do mundo. Serve ao horizonte e ao mapa. */
  heightAt(x: number, z: number): number {
    this.probe(x, z);
    return this.pH;
  }

  /** Material do topo e do que vem logo abaixo, para a última `probe`. */
  private surface(x: number, z: number, h: number, drop: number, out: [number, number, number]) {
    const s = this.seed;
    // Pontilha a fronteira entre biomas em vez de cortar reto.
    let b = this.pB;
    const pick = hash01(x, z, s + 15);
    let acc = 0;
    for (let i = 0; i < 7; i++) {
      acc += this.pW[i];
      if (pick < acc) {
        b = i;
        break;
      }
    }
    const steep = drop >= 3;
    const patch = smooth(x * 0.11, z * 0.11, s + 33);
    if (b === B.floresta) {
      out[0] = steep ? M.STONE : h <= WATER + 1 ? M.SAND : patch > 0.86 ? M.DIRT : M.GRASS;
      out[1] = h <= WATER + 1 ? M.SAND : M.DIRT;
      out[2] = M.STONE;
      const d = Math.hypot(x - CITY.x, z - CITY.z);
      if (d > 122 && d < 190 && !steep && h > WATER + 1 && this.farm(x, z)) out[0] = M.SOIL;
    } else if (b === B.pantano) {
      out[0] = h <= WATER || patch > 0.55 ? M.MUD : M.GRASS;
      out[1] = M.MUD;
      out[2] = M.STONE;
    } else if (b === B.deserto) {
      out[0] = steep ? M.SANDSTONE : M.SAND;
      out[1] = steep ? M.SANDSTONE : M.SAND;
      out[2] = M.SANDSTONE;
    } else if (b === B.gelo) {
      out[0] = steep ? M.STONE : M.SNOW;
      out[1] = M.STONE;
      out[2] = M.STONE;
    } else if (b === B.trevas) {
      out[0] = steep ? M.GLOOMROCK : patch > 0.66 ? M.GRASS : M.GLOOM;
      out[1] = M.GLOOM;
      out[2] = M.GLOOMROCK;
    } else if (b === B.sagrado) {
      out[0] = steep ? M.LIME : h <= WATER + 1 ? M.LIME : M.HOLY;
      out[1] = M.LIME;
      out[2] = M.LIME;
    } else {
      const d = Math.hypot(x - VOLCANO.x, z - VOLCANO.z);
      const vein = Math.abs(fbm(x * 0.035, z * 0.035, s + 47) - 0.5);
      out[0] = d < 12.5 || (vein < 0.011 && this.pRoad > 5) ? M.LAVA : steep || patch > 0.6 ? M.BASALT : M.ASH;
      out[1] = M.BASALT;
      out[2] = M.BASALT;
    }
    if (h > BASE + 47 && b !== B.vulcao && !steep) out[0] = M.SNOW;
    const edge = 2.3 + smooth(x * 0.4, z * 0.4, s + 34) * 1.2;
    if (this.pRoad < edge && h > WATER) out[0] = M.PATH;
  }

  private farm(x: number, z: number): boolean {
    const fx = Math.floor(x / 20);
    const fz = Math.floor(z / 15);
    const mx = x - fx * 20;
    const mz = z - fz * 15;
    return mx > 1 && mz > 1 && this.pRoad > 6 && hash01(fx, fz, this.seed + 36) < 0.4;
  }

  /** Cor do capim em (x, z). */
  tintAt(x: number, z: number): Rgb {
    this.climate(x, z);
    const out: Rgb = [0, 0, 0];
    for (let i = 0; i < 7; i++) for (let k = 0; k < 3; k++) out[k] += GRASS_TINT[i][k] * this.pW[i];
    const n = fbm(x * 0.03, z * 0.03, this.seed + 77);
    const m = 0.72 + n * 0.56;
    return [out[0] * m * (0.86 + n * 0.3), out[1] * m, out[2] * m];
  }

  /** Topo do horizonte: altura e material, sem gerar o pedaço. */
  farTop(x: number, z: number, drop: number): { h: number; top: number; sub: number } {
    this.probe(x, z);
    const m: [number, number, number] = [0, 0, 0];
    this.surface(x, z, this.pH, drop, m);
    if (this.pB === B.gelo && this.pH < WATER) return { h: WATER, top: M.ICE, sub: M.STONE };
    return { h: this.pH, top: m[0], sub: drop > 1 ? m[2] : m[1] };
  }

  // ------------------------------------------------------------- construções

  plan(key: string, make: () => Blueprint): Blueprint {
    let p = this.plans.get(key);
    if (!p) this.plans.set(key, (p = make()));
    return p;
  }

  sitePlan(s: Site): Blueprint {
    return this.plan(s.id, s.build);
  }

  private miniIn(gx: number, gz: number): MiniSpot | null {
    const key = gx + gz * 64;
    const seen = this.minis.get(key);
    if (seen !== undefined) return seen;
    let spot: MiniSpot | null = null;
    const s = this.seed;
    if (hash01(gx, gz, s + 500) < 0.8) {
      const x = Math.floor(gx * GRID + 24 + hash01(gx, gz, s + 501) * (GRID - 48));
      const z = Math.floor(gz * GRID + 24 + hash01(gx, gz, s + 502) * (GRID - 48));
      this.climate(x, z);
      const pool = MINIS[BIOMES[this.pB].id];
      const kind = pool[Math.floor(hash01(gx, gz, s + 503) * pool.length)];
      const swamp = this.pB === B.pantano;
      const y = Math.floor(this.shape(x, z));
      const far = (cx: number, cz: number, d: number) => Math.hypot(x - cx, z - cz) > d + kind.r;
      const ok =
        Math.min(x, z, WORLD - x, WORLD - z) > 74 &&
        (swamp || y > WATER + 1) &&
        y < BASE + 60 &&
        far(SPAWN_X, SPAWN_Z, 40) &&
        far(VOLCANO.x, VOLCANO.z, 40) &&
        this.roadAt(x, z) > kind.r + 9 &&
        SITES.every((t) => far(t.x, t.z, t.flat + 22)) &&
        this.lairs.every((l) => far(l.x, l.z, 32));
      if (ok) {
        const seed = h32(gx, gz, s + 504) >>> 1;
        spot = { x, z, y: Math.max(y, WATER + 1), r: kind.r, name: kind.name, plan: () => this.plan(`m${key}`, () => kind.make()(rng(seed))) };
      }
    }
    this.minis.set(key, spot);
    return spot;
  }

  private readonly nearBuf: MiniSpot[] = [];
  /** Mini construções cuja clareira alcança (x, z). */
  private minisNear(x: number, z: number): MiniSpot[] {
    const out = this.nearBuf;
    out.length = 0;
    const gx = Math.floor(x / GRID);
    const gz = Math.floor(z / GRID);
    const sx = x - gx * GRID < GRID / 2 ? -1 : 1;
    const sz = z - gz * GRID < GRID / 2 ? -1 : 1;
    // `miniIn` sobrescreve o resultado do clima; guarda e devolve.
    const b = this.pB;
    const keep = KEEP_W;
    keep.set(this.pW);
    for (const [a, c] of [[gx, gz], [gx + sx, gz], [gx, gz + sz], [gx + sx, gz + sz]]) {
      if (a < 0 || c < 0) continue;
      const m = this.miniIn(a, c);
      if (m && Math.hypot(x + 0.5 - m.x, z + 0.5 - m.z) < m.r * 1.5 + 9) out.push(m);
    }
    this.pB = b;
    this.pW.set(keep);
    return out;
  }

  /** Mini construções dentro de um retângulo. */
  minisIn(x0: number, z0: number, x1: number, z1: number): MiniSpot[] {
    const out: MiniSpot[] = [];
    for (let gz = Math.max(0, Math.floor((z0 - 24) / GRID)); gz <= Math.floor((z1 + 24) / GRID); gz++) {
      for (let gx = Math.max(0, Math.floor((x0 - 24) / GRID)); gx <= Math.floor((x1 + 24) / GRID); gx++) {
        const m = this.miniIn(gx, gz);
        if (m && m.x + m.r >= x0 && m.x - m.r <= x1 && m.z + m.r >= z0 && m.z - m.r <= z1) out.push(m);
      }
    }
    return out;
  }

  /** A grande construção neste ponto, se houver. */
  placeAt(x: number, z: number): Site | null {
    for (const s of SITES) if (Math.hypot(x - s.x, z - s.z) < s.r) return s;
    return null;
  }

  // ----------------------------------------------------------------- árvores

  /** Árvore, cacto ou rocha que nasce em (x, z), ou null. */
  treeAt(x: number, z: number): Tree | null {
    const s = this.seed;
    const luck = hash01(x, z, s + 99);
    if (luck > 0.026) return null;
    if (x < 10 || z < 10 || x > WORLD - 10 || z > WORLD - 10) return null;
    for (const t of SITES) if (Math.hypot(x - t.x, z - t.z) < t.flat + (t.id === "cidade" ? 6 : 2)) return null;
    if (Math.hypot(x - SPAWN_X, z - SPAWN_Z) < 14) return null;
    for (const l of this.lairs) if (Math.hypot(x - l.x, z - l.z) < l.r + 5) return null;
    this.probe(x, z);
    const h = this.pH;
    const b = this.pB;
    if (this.pRoad < 6 || h < WATER) return null;
    if (b === B.floresta && this.farm(x, z) && Math.hypot(x - CITY.x, z - CITY.z) < 190) return null;
    for (const m of this.minisNear(x, z)) if (Math.max(Math.abs(x - m.x), Math.abs(z - m.z)) < m.r + 4) return null;
    const wood = fbm(x * 0.02, z * 0.02, s + 11);
    const roll = hash01(x, z, s + 205);
    const size = hash01(x, z, s + 206);
    const t: Tree = { x, z, y: h, kind: 0, h: 6, r: 3, log: M.LOG, leaf: M.LEAF, roll };
    if (b === B.floresta) {
      const human = Math.hypot(x - CITY.x, z - CITY.z) < 200;
      if (luck > (human ? 0.0025 : wood > 0.5 ? 0.024 : wood > 0.4 ? 0.01 : 0.0025) || h <= WATER) return null;
      if (roll < 0.05) return { ...t, kind: 9, h: 2 + Math.floor(size * 2), r: 2, log: M.BOULDER, leaf: 0 };
      if (h > BASE + 34 || roll > 0.82) return { ...t, kind: 2, h: 10 + Math.floor(size * 6), r: 3, leaf: M.NEEDLE };
      if (roll > 0.66) return { ...t, kind: 1, h: 7 + Math.floor(size * 3), r: 2, log: M.BIRCH };
      if (size > 0.88) return { ...t, kind: 3, h: 11, r: 5 };
      return { ...t, h: 5 + Math.floor(size * 3), r: 3 };
    }
    if (b === B.pantano) {
      if (luck > 0.012) return null;
      if (roll < 0.4) return { ...t, kind: 5, h: 4 + Math.floor(size * 4), r: 2, log: M.DEADLOG, leaf: 0 };
      return { ...t, kind: 4, h: 6 + Math.floor(size * 3), r: 4, log: M.DARKLOG, leaf: M.SWAMPLEAF };
    }
    if (b === B.deserto) {
      if (luck > 0.0045) return null;
      if (roll < 0.2) return { ...t, kind: 9, h: 2 + Math.floor(size * 3), r: 2, log: M.SANDSTONE, leaf: 0 };
      if (roll < 0.36) return { ...t, kind: 5, h: 4, r: 2, log: M.DEADLOG, leaf: 0 };
      return { ...t, kind: 6, h: 3 + Math.floor(size * 3), r: 1, log: M.CACTUS, leaf: 0 };
    }
    if (b === B.gelo) {
      if (luck > (h > BASE + 42 ? 0.002 : wood > 0.45 ? 0.02 : 0.006)) return null;
      if (roll < 0.13) return { ...t, kind: 7, h: 3 + Math.floor(size * 6), r: 1, log: M.CRYSTAL, leaf: 0 };
      return { ...t, kind: 2, h: 8 + Math.floor(size * 7), r: 3, log: M.DARKLOG, leaf: M.SNOWNEEDLE };
    }
    if (b === B.trevas) {
      if (luck > 0.013) return null;
      if (roll < 0.22) return { ...t, kind: 7, h: 4 + Math.floor(size * 7), r: 1, log: M.OBSIDIAN, leaf: 0 };
      if (roll < 0.55) return { ...t, kind: 5, h: 6 + Math.floor(size * 4), r: 3, log: M.DARKLOG, leaf: 0 };
      return { ...t, kind: 4, h: 7 + Math.floor(size * 3), r: 3, log: M.DARKLOG, leaf: M.DARKLEAF };
    }
    if (b === B.sagrado) {
      if (luck > 0.007) return null;
      if (roll < 0.22) return { ...t, kind: 8, h: 4 + Math.floor(size * 7), r: 1, log: M.MARBLE, leaf: 0 };
      if (roll < 0.3) return { ...t, kind: 7, h: 3 + Math.floor(size * 4), r: 1, log: M.CRYSTAL, leaf: 0 };
      return { ...t, kind: size > 0.8 ? 3 : 0, h: size > 0.8 ? 10 : 6, r: size > 0.8 ? 5 : 3, log: M.BIRCH, leaf: M.GOLDLEAF };
    }
    if (luck > 0.008 || Math.hypot(x - VOLCANO.x, z - VOLCANO.z) < 26) return null;
    if (roll < 0.45) return { ...t, kind: 5, h: 4 + Math.floor(size * 3), r: 2, log: M.DARKLOG, leaf: 0 };
    return { ...t, kind: 7, h: 2 + Math.floor(size * 6), r: 1, log: M.BASALT, leaf: 0 };
  }

  private growTree(t: Tree, put: (x: number, y: number, z: number, m: number) => void) {
    const { x, z, y, h, r } = t;
    const s = this.seed;
    const ball = (cx: number, cy: number, cz: number, rx: number, ry: number) => {
      const o = Math.ceil(rx);
      for (let dy = -Math.ceil(ry); dy <= Math.ceil(ry); dy++) for (let dz = -o; dz <= o; dz++) for (let dx = -o; dx <= o; dx++) {
        const d = (dx * dx + dz * dz) / (rx * rx) + (dy * dy) / (ry * ry);
        if (d < 1.05 - hash01(cx + dx, cz + dz + (cy + dy) * 91, s + 53) * 0.42) put(cx + dx, cy + dy, cz + dz, t.leaf);
      }
    };
    const post = (tall: number) => {
      for (let i = -1; i < tall; i++) put(x, y + i, z, t.log);
    };
    /** Galho sem pular na diagonal: cada passo encosta no anterior. */
    const limb = (px: number, py: number, pz: number, a: number, c: number, i: number) => {
      put(px + Math.round(a * i), py, pz + Math.round(c * i), t.log);
      put(px + Math.round(a * i), py, pz + Math.round(c * (i - 1)), t.log);
      put(px + Math.round(a * (i - 1)), py, pz + Math.round(c * (i - 1)), t.log);
    };
    const dir = (k: number) => {
      const a = (t.roll * 7 + k * 0.62) * Math.PI * 2;
      return [Math.cos(a), Math.sin(a)];
    };
    if (t.kind === 0 || t.kind === 1) {
      post(h + 1);
      if (t.kind === 1) ball(x, y + h, z, 2.2, 3.4);
      else {
        ball(x, y + h, z, 3.2, 2.5);
        const [a, c] = dir(1);
        ball(x + Math.round(a * 1.6), y + h + 1, z + Math.round(c * 1.6), 2.2, 1.9);
      }
    } else if (t.kind === 2) {
      post(h - 1);
      for (let i = 2; i <= h; i++) {
        const u = (i - 2) / (h - 2);
        const o = (1 - u) * 3.3 * (i % 2 ? 0.66 : 1) + 0.35;
        for (let dz = -4; dz <= 4; dz++) for (let dx = -4; dx <= 4; dx++) {
          if (Math.hypot(dx, dz) <= o + hash01(x + dx, z + dz + i * 7, s + 54) * 0.35) put(x + dx, y + i, z + dz, t.leaf);
        }
      }
      put(x, y + h + 1, z, t.leaf);
    } else if (t.kind === 3) {
      for (let i = -1; i < h; i++) for (const [a, c] of [[0, 0], [1, 0], [0, 1], [1, 1]]) put(x + a, y + i, z + c, t.log);
      for (const [a, c] of [[-1, 0], [2, 1], [0, 2], [1, -1]]) for (let i = -1; i < 1 + (a & 1); i++) put(x + a, y + i, z + c, t.log);
      ball(x, y + h, z, 4.2, 3);
      for (let k = 0; k < 4; k++) {
        const [a, c] = dir(k * 0.4);
        for (let i = 1; i < 4; i++) put(x + Math.round(a * i), y + h - 4 + i, z + Math.round(c * i), t.log);
        ball(x + Math.round(a * 2.6), y + h - 1 + (k % 2) * 2, z + Math.round(c * 2.6), 2.6, 1.9);
      }
    } else if (t.kind === 4) {
      post(h);
      for (let k = 0; k < 3; k++) {
        const [a, c] = dir(k * 0.55);
        for (let i = 1; i <= 2; i++) limb(x, y + h - 2 + (i >> 1), z, a, c, i);
        ball(x + Math.round(a * 2.3), y + h, z + Math.round(c * 2.3), 2.3, 1.2);
      }
      ball(x, y + h + 1, z, 2.8, 1.3);
      // Cipós pendurados na copa.
      for (let k = 0; k < 6; k++) {
        const [a, c] = dir(k * 0.27 + 0.1);
        const len = 2 + Math.floor(hash01(x + k, z, s + 55) * 3);
        for (let i = 0; i < len; i++) put(x + Math.round(a * 3.6), y + h - i, z + Math.round(c * 3.6), t.leaf);
      }
    } else if (t.kind === 5) {
      post(h);
      for (let k = 0; k < 3; k++) {
        const [a, c] = dir(k * 0.5);
        const from = Math.floor(h * (0.45 + k * 0.2));
        for (let i = 1; i <= r; i++) limb(x, y + from + (i >> 1), z, a, c, i);
      }
    } else if (t.kind === 6) {
      post(h);
      const [a, c] = Math.abs(dir(0)[0]) > 0.7 ? [Math.sign(dir(0)[0]), 0] : [0, Math.sign(dir(0)[1]) || 1];
      put(x + a, y + 1, z + c, t.log);
      put(x + a, y + 2, z + c, t.log);
      if (h > 4) for (let i = 2; i < 5; i++) put(x - a, y + i, z - c, t.log);
    } else if (t.kind === 7) {
      post(h);
      for (let k = 0; k < 4; k++) {
        const [a, c] = [[1, 0], [0, 1], [-1, 0], [0, -1]][k];
        const tall = Math.floor(h * hash01(x + k, z, s + 56) * 0.8);
        for (let i = -1; i < tall; i++) put(x + a, y + i, z + c, t.log);
      }
    } else if (t.kind === 8) {
      post(h);
      for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) put(x + a, y, z + c, M.MBRICK);
      if (t.roll > 0.11) put(x, y + h, z, M.GOLD);
    } else {
      const o = r + 0.4;
      for (let dy = -1; dy <= h; dy++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
        if ((dx * dx + dz * dz) / (o * o) + (dy * dy) / (h * h) < 1.1 - hash01(x + dx, z + dz + dy, s + 57) * 0.35) put(x + dx, y + dy, z + dz, t.log);
      }
    }
  }

  // ----------------------------------------------------------------- pedaços

  chunk(cx: number, cz: number): Chunk | null {
    if (cx < 0 || cz < 0 || cx >= CHUNKS || cz >= CHUNKS) return null;
    const i = cx + cz * CHUNKS;
    return this.chunks[i] ?? (this.chunks[i] = this.generate(cx, cz));
  }

  /** Solta da memória o que ficou longe. As edições do jogador ficam guardadas à parte. */
  forget(x: number, z: number, keep: number) {
    const cx = x / CHUNK;
    const cz = z / CHUNK;
    this.live = this.live.filter((i) => {
      const near = Math.max(Math.abs((i % CHUNKS) - cx), Math.abs(Math.floor(i / CHUNKS) - cz)) < keep;
      if (!near) this.chunks[i] = undefined;
      return near;
    });
  }

  private generate(cx: number, cz: number): Chunk {
    const x0 = cx * CHUNK;
    const z0 = cz * CHUNK;
    const vox = new Uint8Array(CHUNK * CHUNK * MAX_Y);
    const col = new Uint8Array(CHUNK * CHUNK);
    const bio = new Uint8Array(CHUNK * CHUNK);
    const P = CHUNK + 2;
    const hs = new Int16Array(P * P);
    for (let z = -1; z <= CHUNK; z++) for (let x = -1; x <= CHUNK; x++) {
      if (x >= 0 && z >= 0 && x < CHUNK && z < CHUNK) continue;
      this.probe(x0 + x, z0 + z);
      hs[x + 1 + (z + 1) * P] = this.pH;
    }
    // Primeiro todas as alturas, depois o material, que depende da inclinação.
    const w = new Float32Array(CHUNK * CHUNK * 7);
    const road = new Float32Array(CHUNK * CHUNK);
    for (let z = 0; z < CHUNK; z++) for (let x = 0; x < CHUNK; x++) {
      const i = x + z * CHUNK;
      this.probe(x0 + x, z0 + z);
      hs[x + 1 + (z + 1) * P] = this.pH;
      bio[i] = this.pB;
      road[i] = this.pRoad;
      w.set(this.pW, i * 7);
    }
    const mat: [number, number, number] = [0, 0, 0];
    for (let z = 0; z < CHUNK; z++) for (let x = 0; x < CHUNK; x++) {
      const i = x + z * CHUNK;
      const p = x + 1 + (z + 1) * P;
      let h = hs[p];
      const drop = h - Math.min(hs[p - 1], hs[p + 1], hs[p - P], hs[p + P]);
      this.pB = bio[i];
      this.pRoad = road[i];
      this.pW.set(w.subarray(i * 7, i * 7 + 7));
      this.surface(x0 + x, z0 + z, h, drop, mat);
      // No gelo a água congela e dá para andar por cima.
      const frozen = bio[i] === B.gelo && h < WATER;
      if (frozen) {
        for (let y = h; y < WATER - 1; y++) vox[i + y * 256] = M.STONE;
        h = WATER;
        mat[0] = M.ICE;
        mat[1] = M.ICE;
      }
      col[i] = h;
      const deep = h - 4 + (h32(x0 + x, z0 + z, 3) & 1);
      for (let y = frozen ? WATER - 1 : 0; y < h; y++) vox[i + y * 256] = y === h - 1 ? mat[0] : y >= deep ? mat[1] : mat[2];
      if (frozen) for (let y = 0; y < hs[p]; y++) vox[i + y * 256] = M.STONE;
    }

    for (let z = z0 - 7; z < z0 + CHUNK + 7; z++) for (let x = x0 - 7; x < x0 + CHUNK + 7; x++) {
      const t = this.treeAt(x, z);
      if (!t) continue;
      this.growTree(t, (px, py, pz, m) => {
        const lx = px - x0;
        const lz = pz - z0;
        if (lx < 0 || lz < 0 || lx >= CHUNK || lz >= CHUNK || py < 0 || py >= MAX_Y) return;
        const k = lx + lz * CHUNK + py * 256;
        const old = vox[k];
        if (old === 0 || (DEFS[old].kind === "leaf" && m === t.log)) vox[k] = m;
      });
    }

    const stamp = (p: Blueprint, ox: number, oy: number, oz: number) => {
      for (let z = 0; z < CHUNK; z++) {
        const bz = z0 + z - oz;
        if (bz < -p.r || bz > p.r) continue;
        for (let x = 0; x < CHUNK; x++) {
          const bx = x0 + x - ox;
          if (bx < -p.r || bx > p.r) continue;
          const i = x + z * CHUNK;
          for (let y = p.low; y < p.high; y++) {
            const m = p.at(bx, y, bz);
            const wy = oy + y;
            if (m && wy >= 0 && wy < MAX_Y) vox[i + wy * 256] = m === CARVE ? 0 : m;
          }
          if (p.base && p.at(bx, 0, bz) && p.at(bx, 0, bz) !== CARVE) {
            for (let wy = oy - 1; wy > 2 && !vox[i + wy * 256]; wy--) vox[i + wy * 256] = p.base;
          }
        }
      }
    };
    for (const m of this.minisIn(x0, z0, x0 + CHUNK - 1, z0 + CHUNK - 1)) stamp(m.plan(), m.x, m.y - 1, m.z);
    for (const s of SITES) {
      const p = this.sitePlan(s);
      if (s.x + p.r < x0 || s.x - p.r > x0 + CHUNK || s.z + p.r < z0 || s.z - p.r > z0 + CHUNK) continue;
      stamp(p, s.x, s.y, s.z);
    }

    const mine = (k: number) => {
      const x = (k % WORLD) - x0;
      const z = (Math.floor(k / WORLD) % WORLD) - z0;
      return x >= 0 && z >= 0 && x < CHUNK && z < CHUNK ? x + z * CHUNK + Math.floor(k / (WORLD * WORLD)) * 256 : -1;
    };
    for (const k of this.carved) {
      const i = mine(k);
      if (i >= 0) vox[i] = 0;
    }
    for (const [k, t] of this.placed) {
      const i = mine(k);
      if (i >= 0) vox[i] = PLACED[t] ?? M.DIRT;
    }
    const c: Chunk = { cx, cz, vox, col, bio, low: 0, high: 0, lights: [] };
    this.survey(c);
    this.live.push(cx + cz * CHUNKS);
    return c;
  }

  /** Mede a faixa ocupada e junta as luzes do pedaço. */
  private survey(c: Chunk) {
    let high = 0;
    for (let i = c.vox.length - 1; i >= 0; i--) {
      if (c.vox[i]) {
        high = (i >> 8) + 1;
        break;
      }
    }
    c.high = high;
    let low = MAX_Y;
    for (let i = 0; i < 256; i++) {
      let y = Math.min(c.col[i], high);
      while (y > 1 && !c.vox[i + (y - 1) * 256]) y--;
      low = Math.min(low, y);
      for (let q = 2; q < y - 1; q++) if (!c.vox[i + q * 256]) {
        low = Math.min(low, q);
        break;
      }
    }
    c.low = Math.max(1, low - 1);
    c.lights = [];
    for (let i = c.low * 256; i < high * 256; i++) {
      const l = DEFS[c.vox[i]].light;
      if (!l) continue;
      const x = c.cx * CHUNK + (i & 15);
      const z = c.cz * CHUNK + ((i >> 4) & 15);
      const y = i >> 8;
      // Lago de lava e parede de janela não precisam de uma luz por bloco.
      if (c.vox[i] !== M.LAMP && h32(x, z, y) % (c.vox[i] === M.LAVA || c.vox[i] === M.WINDOW ? 5 : 3)) continue;
      if (i + 256 < c.vox.length && c.vox[i] === M.LAVA && c.vox[i + 256]) continue;
      c.lights.push(x + 0.5, y + 0.5, z + 0.5, l[0], l[1], l[2]);
    }
  }

  // --------------------------------------------------------------- consultas

  inBounds(x: number, y: number, z: number): boolean {
    return x >= 0 && z >= 0 && x < WORLD && z < WORLD && y >= 0 && y < MAX_Y;
  }

  private biomeIndex(x: number, z: number): number {
    const ix = clamp(Math.floor(x), 0, WORLD - 1);
    const iz = clamp(Math.floor(z), 0, WORLD - 1);
    const c = this.chunks[(ix >> 4) + (iz >> 4) * CHUNKS];
    if (c) return c.bio[(ix & 15) + (iz & 15) * CHUNK];
    this.climate(ix, iz);
    return this.pB;
  }

  biomeId(x: number, z: number): BiomeId {
    return BIOMES[this.biomeIndex(x, z)].id;
  }

  biomeName(x: number, z: number): string {
    return BIOMES[this.biomeIndex(x, z)].name;
  }

  /** Altura natural do chão (primeira célula livre). */
  groundColumn(x: number, z: number): number {
    const c = this.chunk(x >> 4, z >> 4);
    return c ? c.col[(x & 15) + (z & 15) * CHUNK] : 0;
  }

  /** O que ocupa a célula. 0 = nada. */
  cell(x: number, y: number, z: number): number {
    if (y < 0 || y >= MAX_Y) return 0;
    const c = this.chunk(x >> 4, z >> 4);
    return c ? c.vox[(x & 15) + (z & 15) * CHUNK + y * 256] : 0;
  }

  solid(x: number, y: number, z: number): boolean {
    return y < 0 || this.cell(x, y, z) !== 0;
  }

  /** Chão e construção. A câmera atravessa árvore, mas não parede. */
  wall(x: number, y: number, z: number): boolean {
    if (y < 0) return true;
    const m = this.cell(x, y, z);
    if (!m) return false;
    const kind = DEFS[m].kind;
    return kind === "ground" || kind === "build";
  }

  /** Há linha de visão entre dois pontos? Folhagem não conta como barreira. */
  sees(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean {
    const dx = bx - ax;
    const dy = by - ay;
    const dz = bz - az;
    const n = Math.ceil(Math.hypot(dx, dy, dz) / 0.8);
    for (let i = 1; i < n; i++) {
      const t = i / n;
      if (this.wall(Math.floor(ax + dx * t), Math.floor(ay + dy * t), Math.floor(az + dz * t))) return false;
    }
    return true;
  }

  /** Altura do chão a céu aberto ou sob a copa, nunca em cima da árvore. null = não cabe ninguém. */
  standY(x: number, z: number): number | null {
    const ix = Math.floor(x);
    const iz = Math.floor(z);
    if (ix < EDGE || iz < EDGE || ix >= WORLD - EDGE || iz >= WORLD - EDGE) return null;
    let from = this.groundColumn(ix, iz);
    // Terraço de construção grande conta como chão.
    if (this.placeAt(x, z)) for (let i = 0; i < 10 && this.solid(ix, from, iz); i++) from++;
    const y = this.floorY(x, z, from);
    if (this.solid(ix, Math.floor(y), iz) || this.solid(ix, Math.floor(y) + 1, iz)) return null;
    return y;
  }

  /** Piso mais alto que não passa de maxStand. Em água funda, o corpo boia. */
  floorY(x: number, z: number, maxStand: number): number {
    const ix = Math.floor(x);
    const iz = Math.floor(z);
    if (ix < 0 || iz < 0 || ix >= WORLD || iz >= WORLD) return 0;
    let y = Math.min(MAX_Y - 1, Math.floor(maxStand));
    for (; y >= 0; y--) if (this.solid(ix, y, iz)) break;
    const floor = y + 1;
    return floor < WATER - 1 && maxStand >= WATER - 1 && this.groundColumn(ix, iz) < WATER - 1 && this.cell(ix, WATER - 1, iz) === 0 ? WATER - 1 : floor;
  }

  /** Quanto do corpo está na água neste ponto, 0 a 1. */
  wet(x: number, y: number, z: number): number {
    return y >= WATER || this.groundColumn(Math.floor(x), Math.floor(z)) >= WATER ? 0 : clamp(WATER - y, 0, 1);
  }

  /** Dentro das três grandes construções ninguém cava nem ergue. */
  guarded(x: number, z: number): boolean {
    return this.placeAt(x, z) !== null;
  }

  private write(x: number, y: number, z: number, m: number) {
    const c = this.chunk(x >> 4, z >> 4);
    if (!c) return;
    c.vox[(x & 15) + (z & 15) * CHUNK + y * 256] = m;
    this.survey(c);
  }

  /** Quebra e devolve o índice em BLOCKS do que caiu. */
  breakCell(x: number, y: number, z: number): number | null {
    if (!this.inBounds(x, y, z) || y < 2) return null;
    if (x < EDGE || z < EDGE || x >= WORLD - EDGE || z >= WORLD - EDGE || this.guarded(x, z)) return null;
    const m = this.cell(x, y, z);
    if (!m) return null;
    const k = cellKey(x, y, z);
    const placed = this.placed.get(k);
    this.write(x, y, z, 0);
    if (placed !== undefined) {
      this.placed.delete(k);
      return placed;
    }
    this.carved.add(k);
    return DEFS[m].drop;
  }

  placeCell(x: number, y: number, z: number, block: number): boolean {
    if (!this.inBounds(x, y, z)) return false;
    if (x < EDGE || z < EDGE || x >= WORLD - EDGE || z >= WORLD - EDGE || this.guarded(x, z)) return false;
    if (this.solid(x, y, z)) return false;
    if (y > 0 && !this.solid(x, y - 1, z) && !this.solid(x + 1, y, z) && !this.solid(x - 1, y, z) && !this.solid(x, y, z + 1) && !this.solid(x, y, z - 1)) {
      return false;
    }
    this.placed.set(cellKey(x, y, z), block);
    this.write(x, y, z, PLACED[block] ?? M.DIRT);
    return true;
  }

  loadEdits(placed: { k: number; t: number }[], carved: number[]) {
    this.placed.clear();
    this.carved.clear();
    for (const p of placed) this.placed.set(p.k, p.t);
    for (const c of carved) this.carved.add(c);
    this.chunks.fill(undefined);
    this.live.length = 0;
  }

  exportEdits(): { placed: { k: number; t: number }[]; carved: number[] } {
    const placed: { k: number; t: number }[] = [];
    for (const [k, t] of this.placed) placed.push({ k, t });
    return { placed, carved: [...this.carved] };
  }
}

const GRID = 84;
const KEEP_W = new Float32Array(7);
