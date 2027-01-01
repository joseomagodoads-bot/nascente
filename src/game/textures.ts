import * as THREE from "three";
import { FLORA, LEAF_SIZE, paintPlant } from "@/game/foliage";
import { BASE_TEX_COUNT, TEX, TEX_COUNT, TINT_LAYERS, type Rgb } from "@/game/blocks";
import { clamp, hash01, rng, step01 } from "@/game/noise";

/**
 * Texturas pintadas por código, sem baixar nada. Cada material tem cor e relevo:
 * o relevo vira mapa de normais, que é o que faz a luz do sol raspar na pedra.
 */
const N = 128;

type Field = Float32Array;
type Px = { c: Rgb; h: number; tint?: number; gloss?: number; glow?: number };

/** Ruído que emenda nas bordas. */
function tile(freq: number, octaves: number, seed: number, N = TEX_SIZE): Field {
  const out = new Float32Array(N * N);
  let amp = 1;
  let total = 0;
  for (let o = 0; o < octaves; o++) {
    const f = freq << o;
    // Uma amostra por nó da grade. A última linha e a última coluna repetem a primeira.
    const stride = f + 1;
    const nodes = new Float64Array(stride * stride);
    for (let y = 0; y <= f; y++) for (let x = 0; x <= f; x++)
      nodes[x + y * stride] = hash01(x % f, y % f, seed + o * 31);
    for (let y = 0; y < N; y++) {
      const v = (y / N) * f;
      const ty = v - Math.floor(v);
      const sy = ty * ty * (3 - 2 * ty);
      const row = Math.floor(v) * stride;
      for (let x = 0; x < N; x++) {
        const u = (x / N) * f;
        const x0 = Math.floor(u);
        const tx = u - x0;
        const sx = tx * tx * (3 - 2 * tx);
        const a = row + x0, b = a + stride;
        const p = nodes[a] + (nodes[a + 1] - nodes[a]) * sx;
        const q = nodes[b] + (nodes[b + 1] - nodes[b]) * sx;
        out[x + y * N] += (p + (q - p) * sy) * amp;
      }
    }
    total += amp;
    amp *= 0.5;
  }
  for (let i = 0; i < out.length; i++) out[i] /= total;
  return out;
}

/** Células irregulares: pedra, telha solta, lama rachada. `edge` é 0 na fresta. */
function cells(N: number, f: number, seed: number, rows = f): { edge: Field; id: Field } {
  const edge = new Float32Array(N * N);
  const id = new Float32Array(N * N);
  // Borda periódica de um nó. A busca dos dois vizinhos mais próximos compara
  // distâncias ao quadrado, deixando só duas raízes por pixel.
  const stride = f + 2;
  const cx = new Float64Array(stride * (rows + 2));
  const cy = new Float64Array(cx.length);
  const tone = new Float32Array(cx.length);
  for (let y = -1; y <= rows; y++) for (let x = -1; x <= f; x++) {
    const j = x + 1 + (y + 1) * stride;
    const wx = (x + f) % f, wy = (y + rows) % rows;
    cx[j] = x + 0.15 + hash01(wx, wy, seed) * 0.7;
    cy[j] = y + 0.15 + hash01(wx, wy, seed + 1) * 0.7;
    tone[j] = hash01(wx, wy, seed + 2);
  }
  for (let y = 0; y < N; y++) {
    const v = (y / N) * rows;
    const row = Math.floor(v) * stride;
    for (let x = 0; x < N; x++) {
      const u = (x / N) * f;
      let d1 = 9;
      let d2 = 9;
      let best = 0;
      const start = row + Math.floor(u);
      for (let j = start; j <= start + 2 * stride; j += stride) {
        for (let i = j; i < j + 3; i++) {
          const dx = cx[i] - u, dy = cy[i] - v;
          const d = dx * dx + dy * dy;
          if (d < d1) {
            d2 = d1;
            d1 = d;
            best = tone[i];
          } else if (d < d2) d2 = d;
        }
      }
      edge[x + y * N] = clamp((Math.sqrt(d2) - Math.sqrt(d1)) * 2.2, 0, 1);
      id[x + y * N] = best;
    }
  }
  return { edge, id };
}

/** Fiadas de tijolo com junta. Devolve altura (0 na junta) e um número por tijolo. */
function bricks(u: number, v: number, cols: number, rows: number, joint: number, seed: number) {
  const r = Math.floor(v * rows);
  const shift = r % 2 ? 0.5 : 0;
  const c = u * cols + shift;
  const ci = Math.floor(c) % cols;
  const fx = Math.min(c % 1, 1 - (c % 1)) / cols;
  const fy = Math.min((v * rows) % 1, 1 - ((v * rows) % 1)) / rows;
  const id = hash01(ci, r, seed);
  // Chanfro distinto por peça. Nos quatro cantos sobra mais argamassa.
  const bevel = Math.min(fx, fy, (fx + fy) * 0.71 - joint * (0.3 + 0.55 * id));
  return { h: step01(joint * 0.21, joint, bevel), id };
}

const mix = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const mul = (a: Rgb, m: number): Rgb => [a[0] * m, a[1] * m, a[2] * m];
const wave = (x: number) => 0.5 + 0.5 * Math.sin(x * 2 * Math.PI);

/** Pincel em coordenadas periódicas. A ponta e a nervura alimentam tanto a
 * cor como as normais, inclusive nos tufos que cruzam a borda do bloco. */
function fronds(kind: "grass" | "leaf" | "needle", wind: Field, N: number): Field {
  const out = new Float32Array(N * N);
  const scale = N / TEX_SIZE;
  const rand = rng(439);
  const broad = kind === "leaf";
  const stroke = (x: number, y: number, angle: number, len: number, w: number, value: number) => {
    len *= scale;
    w *= scale;
    const dx = Math.cos(angle), dy = Math.sin(angle);
    const x2 = x + dx * len, y2 = y + dy * len;
    const r = w + 0.5;
    for (let v = Math.ceil(Math.min(y, y2) - r); v <= Math.max(y, y2) + r; v++) {
      for (let u = Math.ceil(Math.min(x, x2) - r); u <= Math.max(x, x2) + r; u++) {
        const t = ((u - x) * dx + (v - y) * dy) / len;
        if (t < 0 || t > 1) continue;
        const side = (u - x) * dy - (v - y) * dx;
        const radius = w * (broad ? 4 * t * (1 - t) : 1 - t * t);
        const cover = clamp(radius + 0.5 - Math.abs(side), 0, 1);
        const rib = broad ? (Math.abs(side) < 0.55 * scale ? 0.19 : -side * 0.035 / scale) : 0;
        const i = ((u + N) % N) + ((v + N) % N) * N;
        out[i] += cover * (value * (0.48 + 0.52 * t) + rib - out[i]);
      }
    }
  };
  const count = broad ? 170 : kind === "grass" ? 530 : 138;
  for (let k = 0; k < count; k++) {
    const x = rand() * N, y = rand() * N;
    const a = kind === "grass" ? 4.6 * wind[Math.floor(x) + Math.floor(y) * N] : rand() * Math.PI * 2;
    const m = 0.53 + rand() * 0.47;
    if (kind === "needle") {
      const dx = Math.cos(a), dy = Math.sin(a);
      for (let j = 0; j < 14; j++) {
        const d = j * 1.2 * scale;
        stroke(x + dx * d, y + dy * d, a + (j % 2 ? 1 : -1) * (1 - j * 0.04), 6 + rand() * 5, 0.85, m);
      }
    } else {
      for (let j = -1; j <= 1; j++)
        stroke(x, y, a + j * (broad ? 1.9 : 0.65) + rand() * 0.45, (broad ? 11 : 6) + rand() * 6, broad ? 3.9 : 1.1, m);
    }
  }
  return out;
}

/**
 * O quarto byte da cor. Nestas camadas ele diz onde entra a cor do bioma, do
 * minério ou onde o vidro existe; em todas as outras é a altura do relevo.
 */
export const MASKED: readonly number[] = [...TINT_LAYERS, TEX.glass];
export const TEX_SIZE = N;
export const HD_TEX_SIZE = 256;

export type BlockTextures = { albedo: THREE.DataArrayTexture; relief: THREE.DataArrayTexture; pixels: Uint8Array; size: number; dispose: () => void };

export type BlockPixels = { size: number; color: Uint8Array<ArrayBuffer>; relief: Uint8Array<ArrayBuffer> };

/** Geração independente do WebGL. As duas matrizes podem ser transferidas
 * diretamente da linha de trabalho para o renderizador. */
export function bakeBlockPixels(hd: boolean, ruins = true): BlockPixels {
  // A resolução vale só para este lote. O ruído do céu e os recortes das árvores
  // têm dimensões próprias. Cada camada ocupa 128 KiB nos dois mapas (512 em alta).
  const N = hd ? HD_TEX_SIZE : TEX_SIZE;
  const scale = N / TEX_SIZE;
  const soft = tile(3, 4, 5, N);
  const mid = tile(8, 4, 21, N);
  const fine = tile(24, 2, 44, N);
  const grit = tile(64, hd ? 2 : 1, 71, N);
  const big = cells(N, 5, 101);
  const small = cells(N, 11, 140);
  const crack = cells(N, 4, 177);
  const grains = cells(N, 17, 211);
  const nuggets = cells(N, 8, 236);
  const bark = cells(N, 15, 311, 4);
  const sod = fronds("grass", soft, N), leaves = fronds("leaf", soft, N), needles = fronds("needle", soft, N);
  // Distorção compartilhada por solo, rocha e casca. As fraturas acompanham
  // o relevo em vez de repetir arestas retas nos blocos vizinhos.
  const warp = new Uint16Array(N * N);
  const tooth = new Float32Array(N * N);
  const hairline = new Float32Array(N * N);
  const brushed = new Float32Array(N * N);
  for (let i = 0; i < warp.length; i++) {
    const dx = (soft[i] - 0.5) * 17 + (fine[i] - 0.5) * 4;
    const dy = (mid[i] - 0.5) * 12 + (grit[i] - 0.5) * 2;
    warp[i] = ((i + Math.round(dx * scale) + N) % N) + ((Math.floor(i / N) + Math.round(dy * scale) + N) % N) * N;
    // Grão fino e trincas interrompidas. Reaproveitados nos revestimentos e
    // veios, sem outro mapa na GPU nem ruído recalculado a cada quadro.
    const x = i % N, y = Math.floor(i / N);
    const grain = hash01(x, y, 1021) - 0.5;
    tooth[i] = grain * 0.38 + (grit[i] - 0.5) * 0.62 + (fine[i] - 0.5) * 0.44;
    const fissure = Math.min(crack.edge[warp[i]], small.edge[i] * 1.82 + 0.032);
    hairline[i] = (1 - step01(0.015, hd ? 0.102 : 0.135, fissure)) * step01(0.35, 0.62, mid[i] + grain * 0.12);
    brushed[i] = hash01(Math.floor(x * 5 / N), y, 607) * 0.32 + hash01(0, y, 671) * 0.68 - 0.5;
  }

  const paint: Record<number, (i: number, u: number, v: number) => Px> = {};
  const grassPx = (i: number): Px => {
    const h = 0.19 + mid[i] * 0.32 + fine[i] * 0.18 + sod[i] * 0.32;
    const g = 0.45 + sod[i] * 0.51 + mid[i] * 0.22 + fine[i] * 0.13 + (soft[i] - 0.5) * 0.2;
    const straw = step01(0.54, 0.77, mid[i] * 0.7 + sod[i] * 0.3);
    return { c: [g * (0.91 + straw * 0.19), g, g * (0.99 - straw * 0.26)], h, tint: 1 };
  };
  const dirtPx = (i: number): Px => {
    const j = warp[i];
    const clod = step01(0.02, 0.34, small.edge[j] + fine[i] * 0.18);
    const pebble = grains.id[i] > 0.93 && grains.edge[i] > 0.29 + (fine[i] - 0.5) * 0.45;
    if (pebble) return { c: mul([0.48, 0.42, 0.35], 0.61 + grains.edge[i] * 0.39), h: 0.57 + grains.edge[i] * 0.28, gloss: 0.09 };
    const gritMix = mid[i] * 0.28 + small.id[j] * 0.17 + fine[i] * 0.29 + grit[i] * 0.26;
    const base = mix([0.24, 0.16, 0.1], [0.63, 0.48, 0.32], gritMix);
    return { c: mul(base, 0.72 + clod * 0.28), h: 0.1 + clod * 0.17 + gritMix * 0.55 };
  };
  const brickPx = (i: number, u: number, v: number, cols: number, rows: number, a: Rgb, b: Rgb, joint: Rgb, seed: number, cut = false): Px => {
    const worn = (fine[i] - 0.5) * 0.012 + tooth[i] * 0.008;
    const sx = (u + 1 + (mid[i] - 0.5) * 0.015 + worn) % 1;
    const sy = (v + 1 + (soft[i] - 0.5) * 0.013 - worn) % 1;
    const chip = step01(0.65, 0.85, grit[i] * 0.4 + fine[i] * 0.6);
    const k = bricks(sx, sy, cols, rows, (cut ? 0.035 : 0.024) + chip * 0.017, seed);
    const fracture = hairline[i] * (cut ? 1 : 0.68);
    const pits = step01(0.3, 0.5, tooth[i]) * 0.23;
    const mottling = 0.99 + tooth[i] * 0.29 + (mid[i] - 0.5) * 0.27 - fracture * 0.41 - pits;
    const face = mul(mix(a, b, k.id * 0.69 + soft[i] * 0.31), mottling);
    const mortar = mul(joint, 0.91 + tooth[i] * 0.51 + (fine[i] - 0.5) * 0.32);
    const h = 0.17 + k.h * (0.46 + k.id * 0.14 + mid[i] * 0.11) + tooth[i] * 0.095 - fracture * 0.14 - pits * 0.35;
    return { c: mix(mortar, face, k.h), h, gloss: k.h * (cut ? 0.095 : 0.05) };
  };
  const barkPx = (i: number, u: number, v: number, a: Rgb, b: Rgb): Px => {
    const x = Math.floor(((u + (soft[i] - 0.5) * 0.12 + 1) % 1) * N);
    const y = Math.floor(v * N * 0.25) % N;
    const s = fine[x + y * N] * 0.6 + mid[x + y * N] * 0.4;
    return { c: mix(a, b, clamp(s * 1.5 - 0.3, 0, 1)), h: s };
  };
  const windowPx = (i: number, u: number, v: number, lit: Rgb, frame: Rgb, wall: Rgb): Px => {
    const inside = u > 0.16 && u < 0.84 && v > 0.1 && v < 0.9;
    if (!inside) return { c: mul(wall, 0.8 + mid[i] * 0.35), h: 0.9 };
    const bar = Math.abs(u - 0.5) < 0.04 || Math.abs(v - 0.5) < 0.035 || u < 0.22 || u > 0.78 || v < 0.16 || v > 0.84;
    if (bar) return { c: mul(frame, 0.7 + mid[i] * 0.5), h: 0.7 };
    return { c: mul(lit, 0.55 + soft[i] * 0.6 + (1 - Math.abs(v - 0.4)) * 0.2), h: 0.2, glow: 0.75, gloss: 0.6 };
  };

  paint[TEX.grass] = (i) => grassPx(i);
  paint[TEX.grassSide] = (i, u) => {
    const v = Math.floor(i / N) / N;
    const x = Math.floor(u * N);
    const drip = 0.73 + mid[x] * 0.19 - fine[x] * 0.13 - sod[i] * 0.09;
    if (v > drip) {
      const p = grassPx(i);
      const lip = step01(drip, drip + 0.15, v);
      return { c: mul(p.c, 0.69 + 0.31 * lip), h: p.h + lip * 0.17, tint: 1 };
    }
    const d = dirtPx(i);
    return { ...d, c: mul(d.c, 1 - step01(drip - 0.12, drip, v) * 0.42) };
  };
  paint[TEX.holySide] = (i, u, v) => {
    const p = paint[TEX.grassSide](i, u, v);
    if (p.tint) return p;
    const lime = paint[TEX.lime](i, u, v);
    return { ...lime, c: mul(lime.c, 0.9) };
  };
  paint[TEX.snow] = (i, u, v) => {
    const drift = wave(2 * u + 6 * v + soft[i] * 1.62 + mid[i] * 0.23);
    const frost = grit[i] > 0.86 && fine[i] > 0.55;
    const h = 0.23 + soft[i] * 0.44 + drift * 0.15 + fine[i] * 0.09 + grit[i] * 0.06;
    return { c: mix([0.68, 0.77, 0.89], [1, 1, 1], frost ? 1 : step01(0.22, 0.86, h)), h, gloss: frost ? 0.75 : 0.065 };
  };
  paint[TEX.ice] = (i) => {
    const line = 1 - step01(0, 0.09, crack.edge[i] + (soft[i] - 0.5) * 0.06);
    return { c: mix(mix([0.36, 0.6, 0.78], [0.66, 0.85, 0.95], soft[i]), [0.95, 0.98, 1], line * 0.7), h: 0.5 - line * 0.2 + soft[i] * 0.2, gloss: 1 };
  };
  paint[TEX.mud] = (i) => {
    const h = soft[i] * 0.6 + mid[i] * 0.35;
    const wet = 1 - step01(0.36, 0.5, h);
    return { c: mul(mix([0.14, 0.12, 0.08], [0.33, 0.28, 0.18], h * 1.2), 1 - wet * 0.25), h: Math.max(0.38, h), gloss: wet };
  };
  paint[TEX.gloom] = (i) => {
    const vein = 1 - step01(0, 0.1, crack.edge[i] + (mid[i] - 0.5) * 0.16);
    const h = fine[i] * 0.5 + mid[i] * 0.4;
    return { c: mix(mix([0.2, 0.16, 0.25], [0.4, 0.34, 0.46], h * 1.1), [0.42, 0.18, 0.6], vein * 0.22), h: h - vein * 0.2 };
  };
  paint[TEX.marble] = (i, u, v) => {
    const band = u + v + soft[i] * 1.27 + mid[i] * 0.22 + tooth[i] * 0.04;
    const vein = step01(0.95, 0.999, wave(band));
    const thread = step01(0.985, 0.999, wave(band * 3 + 0.5 * fine[i]));
    const tint = vein * (0.27 + 0.44 * mid[i]) + thread * 0.17 + hairline[i] * 0.12 + mid[i] * 0.26;
    return { c: mix([0.98, 0.96, 0.91], [0.48, 0.48, 0.5], tint), h: 0.66 - 0.044 * tint + tooth[i] * 0.018, gloss: 0.73 - 0.19 * tint };
  };
  paint[TEX.marbleBrick] = (i, u, v) => {
    const p = brickPx(i, u, v, 2, 4, [0.8, 0.77, 0.7], [0.96, 0.94, 0.88], [0.56, 0.51, 0.42], 3);
    const vein = step01(0.93, 0.995, wave(u + v + soft[i] * 1.25 + fine[i] * 0.12));
    return { c: mul(p.c, 1 - vein * 0.21 * p.h), h: p.h, gloss: 0.55 * p.h };
  };
  paint[TEX.ash] = (i) => {
    const h = mid[i] * 0.5 + grit[i] * 0.4;
    return { c: mix([0.24, 0.2, 0.19], [0.5, 0.43, 0.39], h * 1.15), h };
  };
  paint[TEX.basalt] = (i) => {
    const e = step01(0.02, 0.2, big.edge[i]);
    return { c: mul(mix([0.24, 0.2, 0.2], [0.45, 0.4, 0.39], big.id[i] * 0.5 + mid[i] * 0.5), 0.5 + e * 0.5), h: e * 0.7 + mid[i] * 0.3 };
  };
  paint[TEX.lava] = (i) => {
    const e = step01(0.06, 0.4, big.edge[i] + (mid[i] - 0.5) * 0.3);
    const hot: Rgb = mix([1, 0.72, 0.2], [0.96, 0.22, 0.03], step01(0, 0.7, e));
    return { c: mix(hot, [0.15, 0.06, 0.04], step01(0.55, 1, e) * 0.85), h: e, glow: 1 - step01(0.55, 1, e) * 0.9 };
  };
  const scales = (i: number, u: number, pine: boolean): Px => {
    const j = warp[i];
    const grain = wave(38 * u + 1.2 * soft[i] + 0.6 * mid[i]);
    const raised = step01(0.02, 0.37, bark.edge[j]);
    const h = 0.12 + raised * (0.26 + bark.id[j] * 0.24) + fine[i] * 0.16 + grain * 0.12;
    const light = 0.26 * grain + 0.4 * bark.id[j] + 0.34 * mid[i];
    const color = pine ? mix([0.27, 0.16, 0.1], [0.66, 0.49, 0.34], light) : mix([0.21, 0.15, 0.1], [0.57, 0.45, 0.33], light);
    return { c: mul(color, 0.52 + raised * 0.42 + grit[i] * 0.16), h };
  };
  paint[TEX.bark] = (i, u) => scales(i, u, false);
  paint[TEX.barkPale] = (i, u, v) => {
    const y = Math.floor(v * N);
    const s = fine[(Math.floor(u * N * 0.25) + y * N) % (N * N)];
    return { c: s > 0.7 ? [0.17, 0.15, 0.14] : mul([0.86, 0.84, 0.78], 0.82 + mid[i] * 0.25), h: s > 0.7 ? 0.2 : 0.6 };
  };
  paint[TEX.logTop] = (i, u, v) => {
    const r = Math.hypot(u - 0.5, v - 0.5) + (mid[i] - 0.5) * 0.05;
    const ring = Math.sin(r * 78) * 0.5 + 0.5;
    return r > 0.46 ? { c: [0.24, 0.16, 0.1], h: 0.8 } : { c: mix([0.55, 0.39, 0.23], [0.76, 0.58, 0.37], ring), h: 0.4 + ring * 0.2 };
  };
  paint[TEX.leaf] = (i) => {
    const g = 0.32 + leaves[i] * 0.58 + mid[i] * 0.21 + (soft[i] - 0.5) * 0.24;
    return { c: [g * (0.85 + leaves[i] * 0.17), g, g * 0.9], h: 0.18 + leaves[i] * 0.52 + mid[i] * 0.28, tint: 1 };
  };
  paint[TEX.needle] = (i) => {
    const g = 0.28 + 0.65 * needles[i] + 0.22 * mid[i] + (soft[i] - 0.5) * 0.27;
    return { c: [g * (0.69 + needles[i] * 0.26), g, g * 0.95], h: 0.16 + 0.42 * needles[i] + 0.35 * mid[i], tint: 1 };
  };
  paint[TEX.cactus] = (i, u) => {
    const rib = Math.abs(Math.sin(u * Math.PI * 5));
    const thorn = grit[i] > 0.9 && rib > 0.75;
    return { c: thorn ? [0.9, 0.86, 0.66] : mix([0.13, 0.27, 0.11], [0.36, 0.53, 0.23], rib * 0.7 + mid[i] * 0.3), h: rib };
  };
  paint[TEX.crystal] = (i) => {
    const e = step01(0, 0.1, crack.edge[i]);
    return { c: mix([0.92, 0.99, 1], mix([0.28, 0.6, 0.8], [0.6, 0.88, 0.97], crack.id[i]), e), h: crack.id[i] * 0.8, gloss: 1, glow: 0.12 };
  };
  paint[TEX.brick] = (i, u, v) => brickPx(i, u, v, 2, 4, [0.55, 0.53, 0.49], [0.78, 0.75, 0.68], [0.36, 0.34, 0.31], 8);
  paint[TEX.cobble] = (i) => {
    const e = step01(0.04, 0.38, big.edge[i] + 0.12 * tooth[i] + (fine[i] - 0.5) * 0.23);
    const c = mix([0.45, 0.43, 0.41], [0.73, 0.69, 0.62], big.id[i]);
    const wear = 0.84 + mid[i] * 0.31 + tooth[i] * 0.31 - hairline[i] * 0.43;
    return { c: mul(mix([0.2, 0.19, 0.17], c, e), wear), h: 0.11 + e * 0.54 + mid[i] * 0.22 + tooth[i] * 0.13 - hairline[i] * 0.14, gloss: e * 0.16 };
  };
  // Veios curvados em volta dos nós, topos desencontrados e borda de encaixe.
  const board = (i: number, u: number, v: number, tinted: boolean): Px => {
    const row = Math.floor(v * 4), y = (v * 4) % 1;
    const x = (u + row * 0.39) % 1;
    const id = hash01(row, 8, 67);
    const edge = step01(0.003, 0.019, Math.min(x, 1 - x, y * 0.25, (1 - y) * 0.25) + tooth[i] * 0.006);
    const dx = x - (0.17 + id * 0.65);
    const dy = y - (0.34 + hash01(row, 3, 51) * 0.32) + 0.036 * (fine[i] - 0.5) + 0.27 * dx;
    const radius = dx * dx * (14 + id * 23) + dy * dy * 4;
    const bend = (0.27 + id) / (1 + 4.4 * radius);
    const phase = 5 * y + 1.09 * soft[i] + 0.37 * mid[i] + 6.72 * dy * bend + id;
    const strip = wave(phase) * 0.58 + wave(phase * 2.9 + 0.21 * fine[i]) * 0.42;
    const knot = step01(0.55, 0.89, bend) * (0.29 + 0.26 * wave(4.7 * bend + fine[i] * 0.34));
    const fiber = brushed[i] * 0.092 + tooth[i] * 0.065;
    const tone = (0.7 + id * 0.12 + strip * 0.19 + fiber - knot) * (0.43 + 0.57 * edge);
    const c = mul(tinted ? [1, 0.986, 0.94] : [0.76, 0.52, 0.32], tone);
    return { c, h: 0.21 + edge * 0.45 + strip * 0.094 + fiber * 0.49 - knot * 0.3, gloss: (0.1 + strip * 0.12) * edge };
  };
  paint[TEX.plank] = (i, u, v) => board(i, u, v, false);
  paint[TEX.plaster] = (i) => {
    const lime = mix([0.75, 0.67, 0.55], [0.97, 0.94, 0.86], soft[i] * 0.7 + mid[i] * 0.3);
    return { c: mul(lime, 0.99 + tooth[i] * 0.16 - hairline[i] * 0.32), h: 0.23 + mid[i] * 0.28 + tooth[i] * 0.105 - hairline[i] * 0.17 };
  };
  paint[TEX.timber] = (i, u, v) => {
    const beam = u < 0.12 || u > 0.88 || v < 0.1 || v > 0.9 || Math.abs(u - v) < 0.085;
    if (!beam) return paint[TEX.plaster](i, u, v);
    return { ...barkPx(i, v, u, [0.18, 0.11, 0.07], [0.38, 0.26, 0.16]), h: 0.9 };
  };
  paint[TEX.roof] = (i, u, v) => {
    const y = (v * 4 + 4 + tooth[i] * 0.024 + (mid[i] - 0.5) * 0.064) % 4;
    const r = Math.floor(y), fy = y - r;
    const x = (u * 4 + (r % 2) * 0.5 + 4 + tooth[i] * 0.02) % 4;
    const fx = x % 1, id = hash01(Math.floor(x), r, 12);
    const roll = 4 * fx * (1 - fx);
    const joint = step01(0.006, 0.11, Math.min(fx, 1 - fx, fy, 1 - fy));
    const lip = step01(0.02, 0.1, fy) * (1 - step01(0.12, 0.19, fy));
    const shade = (0.65 + 0.29 * joint + 0.09 * roll + 0.052 * lip - 0.18 * fy);
    const g = (0.77 + id * 0.26 + tooth[i] * 0.17 + (mid[i] - 0.5) * 0.22 - 0.32 * hairline[i]) * shade;
    const h = 0.09 + joint * (0.19 + roll * 0.23 + (1 - fy) * 0.37) + tooth[i] * 0.069 - hairline[i] * 0.12;
    return { c: [g, g, g], h, tint: 1, gloss: joint * (0.08 + 0.12 * roll) };
  };
  paint[TEX.window] = (i, u, v) => windowPx(i, u, v, [1, 0.72, 0.34], [0.26, 0.16, 0.09], [0.55, 0.52, 0.47]);
  paint[TEX.darkWindow] = (i, u, v) => windowPx(i, u, v, [1, 0.2, 0.08], [0.06, 0.05, 0.07], [0.16, 0.14, 0.18]);
  // Chapa escovada, com ranhuras interrompidas, chanfro e rebites abaulados.
  const plate = (i: number, u: number, v: number, gold: boolean): Px => {
    const x = Math.min(u, 1 - u), y = Math.min(v, 1 - v), edge = Math.min(x, y);
    const rim = step01(0.006, 0.052, edge);
    const channel = 1 - step01(0.005, 0.021, Math.abs(edge - (gold ? 0.083 : 0.18)));
    const rivet = gold ? 0 : 1 - step01(0.004, 0.042, Math.hypot(x - 0.108, y - 0.108));
    const score = step01(0.31, 0.47, brushed[i]) * step01(0.32, 0.65, mid[i]);
    const tool = 0.091 * brushed[i] + 0.055 * tooth[i] - 0.1 * score;
    const hammer = 0.49 * soft[i] + 0.35 * mid[i] + 0.1 * fine[i] + 0.06 * grains.id[warp[i]];
    // Um losango estampado em baixo-relevo. Duas faces polidas no centro
    // continuam legíveis nos ícones onde o grão da escova desaparece.
    const die = Math.abs(u - 0.5) + Math.abs(v - 0.5);
    const cut = 1 - step01(0.008, 0.027, Math.abs(die - 0.208));
    const bevel = (1 - step01(0.15, 0.21, die)) * (v < u ? -0.095 : 0.115);
    const h = 0.24 + 0.34 * rim - 0.17 * channel + 0.29 * rivet + hammer * 0.087 + tool * 0.4 - cut * 0.2 + Math.max(0, 0.19 - die);
    const shade = 0.59 + 0.26 * rim - 0.29 * channel + 0.17 * rivet + tool + (hammer - 0.5) * 0.42 + bevel - cut * 0.25;
    const tint: Rgb = gold ? mix([0.86, 0.52, 0.1], [1, 0.86, 0.43], hammer) : [1, 1, 1];
    return { c: mul(tint, shade * (gold ? 1.09 : 1)), h, gloss: 0.69 + hammer * 0.23 - 0.48 * channel - score * 0.3 };
  };
  paint[TEX.gold] = (i, u, v) => plate(i, u, v, true);
  paint[TEX.darkBrick] = (i, u, v) => brickPx(i, u, v, 2, 4, [0.2, 0.17, 0.23], [0.38, 0.33, 0.41], [0.08, 0.06, 0.09], 19);
  paint[TEX.obsidian] = (i) => {
    const e = step01(0, 0.12, crack.edge[i]);
    return { c: mix([0.36, 0.25, 0.48], mix([0.05, 0.04, 0.08], [0.15, 0.11, 0.21], crack.id[i]), e), h: crack.id[i], gloss: 1 };
  };
  paint[TEX.lamp] = (i, u, v) => {
    const frame = Math.min(u, 1 - u, v, 1 - v) < 0.1 || Math.abs(u - 0.5) < 0.035;
    if (frame) return { c: [0.25, 0.18, 0.1], h: 0.9 };
    return { c: mix([1, 0.62, 0.24], [1, 0.9, 0.6], 1 - Math.hypot(u - 0.5, v - 0.5) * 1.6 + (soft[i] - 0.5) * 0.3), h: 0.3, glow: 1 };
  };
  paint[TEX.soil] = (i, _u, v) => {
    const row = Math.abs(Math.sin(v * Math.PI * 4));
    const d = dirtPx(i);
    return { c: mul(d.c, 0.5 + row * 0.4), h: row * 0.7 + grit[i] * 0.2 };
  };
  paint[TEX.clay] = (i, u, v) => brickPx(i, u, v, 3, 6, [0.46, 0.2, 0.13], [0.68, 0.34, 0.23], [0.55, 0.5, 0.44], 27);
  paint[TEX.cloth] = (i, u, v) => {
    const w = (Math.sin(u * Math.PI * 64) * Math.sin(v * Math.PI * 64)) * 0.5 + 0.5;
    const g = 0.8 + w * 0.16 + (soft[i] - 0.5) * 0.3;
    return { c: [g, g, g], h: w * 0.3, tint: 1 };
  };
  paint[TEX.bone] = (i, u, v) => {
    const p = barkPx(i, u, v, [0.56, 0.49, 0.37], [0.91, 0.86, 0.73]);
    return p;
  };
  paint[TEX.rune] = (i, u, v) => {
    const r = Math.hypot(u - 0.5, v - 0.5);
    const on = Math.abs(r - 0.34) < 0.03 || (r < 0.32 && (Math.abs(u - 0.5) < 0.03 || Math.abs(Math.abs(u - 0.5) - (v - 0.24) * 0.6) < 0.03));
    const p = paint[TEX.darkBrick](i, u, v);
    return on ? { c: [1, 0.16, 0.42], h: 0.2, glow: 1 } : p;
  };
  paint[TEX.water] = (i) => ({ c: mix([0.13, 0.38, 0.48], [0.4, 0.69, 0.77], soft[i]), h: soft[i], gloss: 1 });
  paint[TEX.hay] = (i, u, v) => {
    const s = fine[(Math.floor(v * N) + Math.floor(u * N * 0.2) * N) % (N * N)];
    return { c: mix([0.5, 0.36, 0.12], [0.91, 0.75, 0.36], s), h: s };
  };

  paint[TEX.cap] = (i) => {
    const dot = step01(0.2, 0.36, small.id[i] > 0.62 ? small.edge[i] : 0);
    return { c: mul([1, 1, 1], 0.5 + soft[i] * 0.25 + dot * 0.4), h: 0.4 + dot * 0.5, tint: 1, glow: 0.22 + dot * 0.6 };
  };
  paint[TEX.moss] = (i) => {
    const p = grassPx(i);
    return { ...p, c: mul(p.c, 0.7 + soft[i] * 0.4) };
  };

  // ------------------------------------------------ rochas e obra de pedreiro

  /** Rocha talhada: placas de tons próximos, fresta fina e grão. */
  const rockPx = (i: number, dark: Rgb, light: Rgb, rough = 1): Px => {
    const j = warp[i];
    const mass = big.id[j] * 0.27 + crack.id[j] * 0.17 + mid[i] * 0.46 + fine[i] * 0.26;
    const seam = hairline[i] + 0.36 * (1 - step01(0.03, 0.25, big.edge[j])) * fine[i];
    const chip = small.id[j] > 0.86 ? step01(0.1, 0.35, small.edge[j]) : 0;
    const h = 0.29 + mass * 0.53 + rough * tooth[i] * 0.13 - seam * 0.22 - chip * 0.1;
    const c = mul(mix(dark, light, clamp(mass, 0, 1)), 0.99 - seam * 0.43 + tooth[i] * rough * 0.28 - chip * 0.12);
    return { c, h, gloss: step01(0.71, 0.95, mass) * 0.15 };
  };
  /** Rocha de cristais soltos: grãos de três cores. */
  const grainPx = (i: number, a: Rgb, b: Rgb, c: Rgb): Px => {
    const k = grains.id[warp[i]];
    const e = step01(0, 0.16, grains.edge[warp[i]]);
    const p = rockPx(i, [0.62, 0.62, 0.62], [1, 1, 1], 0.5);
    const face = k < 0.42 ? a : k < 0.8 ? b : c;
    return { c: mul(mix(mul(face, 0.7), face, e), p.c[0]), h: p.h * 0.8 + e * 0.14, gloss: k > 0.8 ? 0.5 : 0.08 };
  };
  const slatePx = (i: number, v: number): Px => {
    // Lâminas deitadas, com quebras em degrau.
    const w = v * 9 + (soft[i] - 0.5) * 1.3 + (big.id[i] - 0.5) * 0.7;
    const row = Math.floor(w);
    const f = w - row;
    const tone = hash01(((row % 9) + 9) % 9, Math.floor(big.id[i] * 5), 61);
    const lip = step01(0, 0.2, f) * (1 - step01(0.86, 1, f) * 0.4);
    const c = mul(mix([0.17, 0.18, 0.21], [0.36, 0.38, 0.43], tone * 0.7 + mid[i] * 0.4), 0.5 + lip * 0.5 + (grit[i] - 0.5) * 0.1);
    return { c, h: 0.25 + tone * 0.35 + lip * 0.3 + mid[i] * 0.1, gloss: 0.12 };
  };
  /** Pepitas lapidadas num miolo de rocha. A cor vem do minério. */
  const orePx = (i: number, u: number, v: number, rock: Px): Px => {
    // O fio segue uma falha diagonal, com cristais maiores em suas bolsas.
    const fault = Math.abs(v - 0.19 - u * 0.62 + (soft[i] - 0.5) * 0.69 + tooth[i] * 0.085);
    const border = Math.min(u, v, 1 - u, 1 - v);
    const deposit = Math.min(0.3 - fault, border - 0.045);
    if (deposit < -0.025) return rock;
    const vein = 1 - step01(0.005, 0.026, fault);
    const on = nuggets.edge[i] + tooth[i] * 0.22 + vein * 0.64;
    const inside = deposit > 0 && (nuggets.id[i] > 0.33 || vein > 0.22);
    if (inside && on > 0.18) {
      const facet = grains.id[i] * 0.16 + nuggets.id[i] * 0.24 + step01(0.22, 0.8, on) * 0.21;
      const glint = 1 - step01(0.02, 0.11, Math.abs(on - 0.39));
      const shade = 0.36 + facet + glint * 0.27 + tooth[i] * 0.19;
      return { c: [shade, shade, shade], h: 0.46 + facet * 0.77 + glint * 0.06, tint: 1, gloss: 0.72 + 0.25 * glint, glow: 0.13 + 0.31 * facet };
    }
    const rim = inside ? 0.58 + tooth[i] * 0.14 : 1;
    return { c: mul(rock.c, rim), h: rock.h * rim };
  };
  const mossy = (i: number, p: Px): Px => {
    const m = step01(0.52, 0.63, soft[i] * 0.55 + mid[i] * 0.35 + (1 - p.h) * 0.22 + 0.19 * tooth[i]);
    const moss = mul([0.32, 0.41, 0.16], 0.59 + fine[i] * 0.42 + sod[i] * 0.5 + 0.21 * tooth[i]);
    return { c: mix(p.c, moss, m), h: p.h + m * (0.07 + 0.11 * sod[i]), gloss: 0.055 };
  };

  // Falhas desiguais e veios de quartzo em rocha exposta nas encostas.
  paint[TEX.stone] = (i, u, v) => {
    const j = warp[i];
    const strata = wave(u * 3 + v * 8 + soft[i] * 1.3 + mid[i] * 0.33);
    const fracture = (1 - step01(0, 0.21, crack.edge[j])) * step01(0.22, 0.65, mid[i]);
    const vein = step01(0.84, 0.98, strata) * step01(0.44, 0.63, fine[i] * 0.55 + soft[i] * 0.45);
    const gritMix = 0.25 * big.id[j] + 0.29 * mid[i] + 0.26 * fine[i] + 0.2 * grit[i];
    const h = 0.18 + 0.61 * gritMix + 0.14 * strata - 0.23 * fracture;
    const c = mix([0.24, 0.26, 0.3], [0.74, 0.71, 0.64], gritMix + 0.13 * strata - 0.33 * fracture);
    return { c: mix(c, [0.87, 0.84, 0.77], vein * 0.52), h, gloss: vein * 0.21 };
  };
  paint[TEX.gloomRock] = (i) => rockPx(i, [0.19, 0.17, 0.25], [0.45, 0.41, 0.53]);
  paint[TEX.lime] = (i) => rockPx(i, [0.68, 0.63, 0.53], [0.95, 0.92, 0.83], 0.5);
  paint[TEX.snowSide] = (i, u, v) => {
    const x = Math.floor(u * N);
    const drip = 0.54 + soft[x] * 0.26 + mid[x] * 0.13 + (fine[i] - 0.5) * 0.07;
    if (v > drip) return paint[TEX.snow](i, u, v);
    const p = paint[TEX.stone](i, u, v);
    return { ...p, c: mul(p.c, 1 - 0.34 * step01(drip - 0.095, drip, v)) };
  };
  paint[TEX.dirt] = (i) => dirtPx(i);
  paint[TEX.path] = (i) => {
    // Calçada gasta: seixos largos e lisos com terra batida entre eles.
    const e = big.edge[i] + (mid[i] - 0.5) * 0.16 + tooth[i] * 0.085;
    const s = step01(0.04, 0.33, e);
    const dome = step01(0.1, 0.9, e);
    const stone = mul(mix([0.5, 0.47, 0.42], [0.69, 0.65, 0.58], big.id[i]), 0.82 + dome * 0.14 + (mid[i] - 0.5) * 0.24);
    const soil = mul(mix([0.33, 0.25, 0.17], [0.46, 0.36, 0.25], mid[i]), 0.85 + grit[i] * 0.2);
    const weather = tooth[i] * 0.21 - hairline[i] * 0.32;
    return { c: mul(mix(soil, stone, s), 1 + weather), h: s * (0.45 + dome * 0.36) + mid[i] * 0.12 + weather * 0.49, gloss: s * dome * 0.19 };
  };
  paint[TEX.sand] = (i, u, v) => {
    const w = Math.sin((v * 5 + soft[i] * 1.5 + Math.sin(u * Math.PI * 2) * 0.22) * Math.PI * 2) * 0.5 + 0.5;
    const dot = grit[i] > 0.94 ? 0.86 : 1;
    return { c: mul(mix([0.79, 0.64, 0.41], [0.94, 0.81, 0.57], w * 0.22 + fine[i] * 0.3 + soft[i] * 0.5), dot), h: 0.3 + w * 0.3 + grit[i] * 0.12, gloss: grit[i] > 0.96 ? 0.6 : 0 };
  };
  paint[TEX.sandstone] = (i, _u, v) => {
    const w = v * 6 + (soft[i] - 0.5) * 0.8;
    const row = Math.floor(w);
    const f = w - row;
    const tone = hash01(((row % 6) + 6) % 6, 3, 88);
    const groove = step01(0, 0.12, f) * (1 - step01(0.93, 1, f) * 0.5);
    const c = mix([0.67, 0.45, 0.27], [0.9, 0.71, 0.46], tone * 0.65 + mid[i] * 0.45 - 0.05);
    return { c: mul(c, (0.66 + groove * 0.34) * (0.93 + grit[i] * 0.12)), h: 0.25 + tone * 0.35 + groove * 0.25 + mid[i] * 0.12 };
  };
  paint[TEX.granite] = (i) => grainPx(i, [0.68, 0.43, 0.36], [0.84, 0.62, 0.53], [0.4, 0.28, 0.27]);
  paint[TEX.diorite] = (i) => grainPx(i, [0.92, 0.91, 0.89], [0.77, 0.77, 0.77], [0.4, 0.41, 0.44]);
  paint[TEX.andesite] = (i) => grainPx(i, [0.57, 0.58, 0.59], [0.67, 0.68, 0.68], [0.85, 0.86, 0.84]);
  paint[TEX.slate] = (i, _u, v) => slatePx(i, v);
  paint[TEX.ore] = (i, u, v) => orePx(i, u, v, paint[TEX.stone](i, u, v));
  paint[TEX.oreDeep] = (i, u, v) => orePx(i, u, v, slatePx(i, v));
  // Faixas de antracito numa matriz clara. A fratura reflete um fio prateado
  // mesmo sob luz fraca, sem fazer o carvão emitir luz.
  paint[TEX.oreCoal] = (i, u, v) => {
    const rock = paint[TEX.stone](i, u, v);
    const j = warp[i];
    const seam = Math.abs(v - 0.33 - u * 0.34 + (soft[i] - 0.5) * 0.37);
    const edge = Math.min(big.edge[j], (0.35 - seam) * 5, Math.min(u, v, 1 - u, 1 - v) * 6);
    if (edge < 0.18 || big.id[j] < 0.21) return rock;
    if (edge < 0.25) return { c: mul(rock.c, 0.53), h: 0.22 };
    const gleam = (1 - step01(0.012, 0.104, Math.abs(edge - 0.46))) * step01(0.36, 0.66, fine[i]);
    const facet = 0.35 + small.id[i] * 0.34 + edge * 0.31;
    const streak = wave(15 * v - 6 * u + soft[i] * 1.7) * 0.08;
    return {
      c: mul([0.88, 0.95, 1], facet + streak), tint: 1 - 0.48 * gleam,
      h: 0.32 + facet * 0.52 + streak, gloss: 0.32 + 0.51 * gleam,
    };
  };
  // Lâminas tabulares em degraus, como um conjunto de cristais interligados.
  const plates = [
    [0.58, 0.52, 0.21, 0.156], [0.33, 0.37, 0.163, 0.114], [0.32, 0.65, 0.15, 0.098],
    [0.65, 0.76, 0.14, 0.112], [0.74, 0.28, 0.121, 0.08], [0.48, 0.19, 0.09, 0.057],
  ];
  paint[TEX.orePlate] = (i, u, v) => {
    const rock = slatePx(i, v);
    for (const [x, y, w, h] of plates) {
      const dx = (u - x + 0.35 * (v - y)) / w;
      const dy = (v - y - 0.25 * (u - x)) / h;
      const d = Math.max(Math.abs(dx), Math.abs(dy), (Math.abs(dx) + Math.abs(dy)) * 0.59) + tooth[i] * 0.06;
      if (d > 1.1) continue;
      if (d > 0.98) return { c: mul(rock.c, 0.47), h: 0.21 };
      const step = Math.floor(d * 4) / 4;
      const glint = (1 - step01(0.012, 0.054, d - step)) * step01(0.1, 0.47, d);
      const facet = dy > Math.abs(dx) ? 0.12 : dy < -Math.abs(dx) ? -0.21 : dx > 0 ? -0.095 : 0.055;
      const g = 0.89 + facet + 0.16 * glint - 0.1 * step + 0.09 * brushed[i] + tooth[i] * 0.08;
      return { c: [g, g, g], h: 0.94 - step * 0.33 - d * 0.13, gloss: 0.74 + glint * 0.22, tint: 1 };
    }
    return rock;
  };
  // Agulhas em leque. A largura varia ao longo do eixo de cada cristal:
  // ponta piramidal, nervura acesa, duas facetas e raiz sob a pedra.
  const crystalSpikes = [
    [0.49, 0.19, 0.11, 0.63, 0.083], [0.555, 0.245, 0.29, 0.39, 0.071],
    [0.46, 0.315, -0.22, 0.42, 0.081], [0.37, 0.26, -0.21, 0.23, 0.058],
    [0.59, 0.16, 0.22, 0.15, 0.05], [0.57, 0.5, 0.15, 0.33, 0.045],
  ].map(([x, y, dx, dy, w]) => ({ x, y, dx, dy, w, length: Math.hypot(dx, dy) }));
  paint[TEX.oreNeedle] = (i, u, v) => {
    const rock = rockPx(i, [0.15, 0.15, 0.19], [0.48, 0.44, 0.42]);
    for (const { x, y, dx, dy, w, length } of crystalSpikes) {
      const t = ((u - x) * dx + (v - y) * dy) / (length * length);
      if (t < 0 || t > 1) continue;
      const side = ((u - x) * dy - (v - y) * dx) / (length * w);
      const tip = (1 - t) * 4.8;
      const radius = Math.min(t * 4, 1, tip);
      if (Math.abs(side) > radius + 0.17) continue;
      if (Math.abs(side) > radius) return { c: mul(rock.c, 0.35), h: 0.18 };
      const ridge = 1 - step01(0.025, 0.15, Math.abs(side));
      const bevel = tip < 1 + Math.abs(side) ? 0.19 : 0;
      const g = (side < 0 ? 0.92 : 0.55) + 0.34 * ridge + bevel + 0.12 * tooth[i];
      return { c: [g, g, g], h: 0.55 + (radius - Math.abs(side)) * 0.42, gloss: 0.91, glow: g * 0.37, tint: 1 };
    }
    return rock;
  };
  // Coque prensado: briquetes porosos com bordas chanfradas, sem metal.
  paint[TEX.coke] = (i, u, v) => {
    const b = bricks(u, v, 2, 3, 0.033, 254);
    const hole = step01(0.68, 0.96, grains.edge[i] + tooth[i] * 0.49);
    const g = 0.085 + b.h * (0.12 + 0.1 * b.id + 0.09 * tooth[i] + 0.06 * mid[i]) - hole * 0.1;
    return { c: mul([0.82, 0.86, 1], g), h: 0.21 + b.h * 0.51 - hole * 0.35 + 0.18 * tooth[i], gloss: b.h * 0.18 };
  };
  paint[TEX.gravel] = (i) => {
    const e = step01(0.02, 0.42, small.edge[i]);
    const k = small.id[i];
    const face = k < 0.3 ? mix([0.44, 0.41, 0.38], [0.5, 0.46, 0.42], k * 3) : k < 0.75 ? ([0.58, 0.56, 0.53] as Rgb) : ([0.72, 0.68, 0.62] as Rgb);
    return { c: mul(face, (0.38 + e * 0.62) * (0.9 + mid[i] * 0.2)), h: e * (0.4 + k * 0.5), gloss: 0.1 };
  };
  paint[TEX.riverClay] = (i) => {
    const line = step01(0, 0.07, crack.edge[i] + (soft[i] - 0.5) * 0.08);
    return { c: mul(mix([0.52, 0.55, 0.6], [0.7, 0.72, 0.75], soft[i] * 0.7 + mid[i] * 0.3), 0.82 + line * 0.18), h: 0.35 + line * 0.25 + soft[i] * 0.2, gloss: 0.3 };
  };
  paint[TEX.bedrock] = (i) => {
    const p = rockPx(i, [0.06, 0.06, 0.07], [0.4, 0.4, 0.42], 1.6);
    return { c: mul(p.c, 0.6 + crack.id[i] * 0.8), h: p.h * 1.2 };
  };
  paint[TEX.amethyst] = (i) => {
    // Pontas de cristal: cada célula é uma pirâmide com uma face acesa.
    const e = step01(0, 0.85, big.edge[i]);
    const side = hash01(Math.floor(big.id[i] * 97), (i % N) > ((i * 3) % N) ? 1 : 0, 3);
    const line = 1 - step01(0, 0.07, big.edge[i]);
    const c = mix([0.33, 0.16, 0.52], [0.8, 0.6, 0.98], clamp(big.id[i] * 0.5 + e * 0.4 + side * 0.15, 0, 1));
    return { c: mix(c, [0.93, 0.82, 1], line * 0.5), h: e * 0.9, gloss: 1, glow: 0.05 + e * 0.12 };
  };
  paint[TEX.magma] = (i) => {
    const e = step01(0.04, 0.24, big.edge[i] + (mid[i] - 0.5) * 0.14);
    const p = rockPx(i, [0.13, 0.09, 0.09], [0.32, 0.23, 0.21]);
    return { c: mix([1, 0.48, 0.1], p.c, e), h: e * 0.8, glow: 1 - e };
  };
  paint[TEX.glass] = (i, u, v) => {
    const edge = Math.min(u, 1 - u, v, 1 - v);
    if (edge < 0.055) return { c: mul([0.82, 0.92, 0.95], 0.85 + mid[i] * 0.2), h: 0.9, gloss: 0.8, tint: 1 };
    // Riscos de reflexo; o resto do vidro é vazio e não é desenhado.
    const d = (u + v) % 1;
    const streak = Math.abs(u - v) < 0.3 && ((d > 0.3 && d < 0.35) || (d > 0.4 && d < 0.425));
    return streak ? { c: [0.93, 0.98, 1], h: 0.6, gloss: 1, tint: 1 } : { c: [0.82, 0.92, 0.95], h: 0.5, gloss: 1, tint: 0 };
  };
  /** Pedra aparelhada: bloco com canto quebrado e face picotada. */
  const hewn = (i: number, u: number, v: number, cols: number, rows: number, a: Rgb, b: Rgb, joint: Rgb, seed: number): Px =>
    brickPx(i, u, v, cols, rows, a, b, joint, seed, true);
  paint[TEX.stoneBrick] = (i, u, v) => hewn(i, u, v, 2, 2, [0.48, 0.48, 0.49], [0.69, 0.68, 0.66], [0.25, 0.25, 0.25], 31);
  paint[TEX.mossBrick] = (i, u, v) => mossy(i, paint[TEX.stoneBrick](i, u, v));
  paint[TEX.slateBrick] = (i, u, v) => ({ ...hewn(i, u, v, 2, 4, [0.2, 0.22, 0.26], [0.36, 0.38, 0.44], [0.08, 0.08, 0.1], 37), gloss: 0.2 });
  paint[TEX.sandBrick] = (i, u, v) => hewn(i, u, v, 2, 2, [0.75, 0.56, 0.35], [0.94, 0.77, 0.52], [0.5, 0.35, 0.2], 41);
  paint[TEX.carved] = (i, u, v) => {
    // Sol nascente em relevo dentro de uma moldura.
    const edge = Math.min(u, 1 - u, v, 1 - v);
    const r = Math.hypot(u - 0.5, v - 0.32);
    const ray = v > 0.32 && r > 0.2 && r < 0.42 && Math.abs(((Math.atan2(v - 0.32, u - 0.5) * 7) / Math.PI) % 1 - 0.5) < 0.24;
    const up = edge < 0.09 || (r < 0.15 && v > 0.3) || ray || Math.abs(v - 0.27) < 0.03;
    const groove = edge > 0.09 && edge < 0.12;
    const c = mul(mix([0.5, 0.5, 0.51], [0.69, 0.68, 0.66], mid[i]), (groove ? 0.45 : up ? 1.05 : 0.72) * (0.92 + grit[i] * 0.12));
    return { c, h: groove ? 0.05 : up ? 0.9 : 0.35 };
  };
  paint[TEX.tile] = (i, u, v) => {
    const a = Math.floor(u * 4);
    const b = Math.floor(v * 4);
    const fx = (u * 4) % 1;
    const fy = (v * 4) % 1;
    const border = Math.min(fx, 1 - fx, fy, 1 - fy);
    const joint = step01(0.013, 0.065, border + tooth[i] * 0.027);
    const x = Math.abs(fx - 0.5), y = Math.abs(fy - 0.5);
    const petal = Math.min(x + y, Math.max(x, y) * 1.28);
    const star = petal < 0.29 || (petal < 0.36 && petal > 0.335);
    const blue: Rgb = (a + b) % 2 ? [0.16, 0.4, 0.56] : [0.9, 0.87, 0.78];
    const other: Rgb = (a + b) % 2 ? [0.9, 0.87, 0.78] : [0.78, 0.45, 0.22];
    const craze = hairline[i] * 0.21 + step01(0.69, 0.84, fine[i]) * 0.06;
    const enamel = mul(star ? other : blue, 0.9 + soft[i] * 0.19 + tooth[i] * 0.12 - craze);
    const h = 0.22 + joint * (0.39 + border * 0.11 - craze * 0.32 + tooth[i] * 0.032);
    return { c: mix([0.5, 0.46, 0.4], enamel, joint), h, gloss: joint * (0.74 - craze * 2) };
  };
  paint[TEX.metal] = (i, u, v) => plate(i, u, v, false);
  // A alfa é a máscara da incrustação. A pedra e as juntas ficam neutras.
  for (const kind of ["passo","folego","guarda","mina","brasa","baliza","filete"] as const) {
    paint[TEX[kind]] = (i,u,v) => {
      const x=Math.abs(u-.5), y=Math.abs(v-.5), s=Math.max(x,y), d=x+y;
      const bevel = s>.455 && s<.482, edge = s>.484;
      const pin = Math.hypot(x-.378, y-.378) < .031;
      const band = (s>.409 && s<.435) || pin;
      const ring = d<.357 && d>.323;
      let mark = false;
      switch (kind) {
        case "passo": mark = x<.23 && Math.abs(Math.abs(v-.61+x*.8)-.112)<.048; break;
        case "folego": mark = x<.28 && Math.abs(Math.abs(v-.5+.063*Math.sin(u*15))-.09)<.036; break;
        case "guarda": mark = x<.212 && v<.72 && v>.19+x*.7 && (x>.155 || v<.27+x*.7 || v>.655 || (x<.037 && v>.34)); break;
        case "mina": mark = (x<.038 && y<.262) || (x<.271 && Math.abs(v-.67+1.9*x*x)<.045); break;
        case "brasa": mark = (d<.24 && d>.157) || d<.067 || (ring && Math.min(x,y)<.086); break;
        case "baliza": mark = s<.325 && d<.472 && (x>.035 || y<.13) && (y>.035 || x<.13); break;
        case "filete": mark = y<.045 || (y>.089 && y<.115 && x<.3) || d<.19; break;
      }
      const line = mark || band || (kind==="baliza" && ring);
      const lamp = kind==="baliza" && mark;
      const rough = .85 + mid[i]*.14 + grit[i]*.13;
      const rock: Rgb = edge ? [.09,.10,.135] : bevel ? [.58,.57,.54] : [.25,.27,.32];
      return { c: mul(line ? [.99,.98,.97] : rock, rough * (lamp || pin ? 1.18 : 1)),
        h: edge ? .04 : line ? .84 : bevel ? .62 : .32 + fine[i]*.13,
        tint: line ? (pin ? .6 : 1) : 0, gloss: line ? .88 : .14,
        glow: lamp ? .92 : mark ? .19 : band ? .075 : 0 };
    };
  }
  paint[TEX.shelf] = (i, u, v) => {
    const f = (v * 2) % 1;
    if (f < 0.12 || f > 0.94 || u < 0.05 || u > 0.95) return { ...paint[TEX.plank](i, u, v), h: 0.95 };
    const n = 9;
    const k = Math.floor(u * n);
    const id = hash01(k, Math.floor(v * 2), 23);
    const x = (u * n) % 1;
    if (f > 0.6 + id * 0.28) return { c: [0.1, 0.06, 0.04], h: 0 };
    const spine: Rgb = id < 0.25 ? [0.55, 0.16, 0.13] : id < 0.5 ? [0.18, 0.33, 0.45] : id < 0.75 ? [0.28, 0.42, 0.22] : [0.66, 0.5, 0.24];
    const band = Math.abs(f - 0.3) < 0.03 || Math.abs(f - 0.46) < 0.015;
    return { c: band ? [0.85, 0.7, 0.36] : mul(spine, 0.6 + Math.sin(x * Math.PI) * 0.5), h: 0.35 + Math.sin(x * Math.PI) * 0.3, gloss: 0.15 };
  };
  paint[TEX.plain] = (i, u, v) => {
    const edge = step01(0.01, 0.05, Math.min(u, 1 - u, v, 1 - v));
    const grain = 0.72 + edge * 0.28 + 0.1 * tooth[i] - 0.23 * hairline[i];
    const c = mul(mix([0.56, 0.57, 0.58], [0.78, 0.78, 0.77], soft[i] * 0.7 + fine[i] * 0.3), grain);
    return { c, h: 0.22 + edge * 0.39 + grain * 0.12, gloss: edge * (0.38 + soft[i] * 0.26) };
  };

  // Minérios regionais com prismas de seis faces. A máscara cobre só o cristal.
  const prizes = [
    [0.26, 0.59, 0.116], [0.52, 0.68, 0.15], [0.72, 0.44, 0.106],
    [0.54, 0.29, 0.103], [0.315, 0.335, 0.075], [0.715, 0.72, 0.062],
  ];
  paint[TEX.oreHex] = (i, u, v) => {
    const rock = rockPx(i, [0.24, 0.24, 0.27], [0.55, 0.51, 0.48]);
    for (const [x, y, size] of prizes) {
      const dx = (u - x - (v - y) * 0.26) / size;
      const dy = (v - y) / (size * 1.13);
      const d = Math.max(Math.abs(dx), Math.abs(dx) * 0.5 + Math.abs(dy) * 0.86);
      if (d > 1.08) continue;
      if (d > 0.95) return { c: mul(rock.c, 0.45), h: 0.15 };
      const bevel = 1 - step01(0.009, 0.066, Math.abs(d - 0.46));
      const facet = Math.abs(dx) > Math.abs(dy) * 1.72 ? 0.76 : dy < 0 ? 0.48 : 0.91;
      const light = (d < 0.46 ? 0.89 : facet) - dx * 0.14 + 0.16 * bevel + 0.14 * tooth[i] - 0.13 * hairline[i];
      return { c: [light, light, light], h: 0.98 - Math.max(0, d - 0.46) * 0.74 + tooth[i] * 0.03, tint: 1, gloss: 0.8 + bevel * 0.2, glow: light * 0.41 };
    }
    return rock;
  };
  // Redes de fissuras luminescentes nos minérios míticos.
  paint[TEX.oreRift] = (i, _u, v) => {
    const rock = slatePx(i, v);
    const rift = Math.min(crack.edge[warp[i]], big.edge[i] + 0.17) + 0.17 * (mid[i] - 0.5) + tooth[i] * 0.12;
    const vein = 1 - step01(0.15, 0.23 + 0.17 * soft[i], rift);
    if (!vein) return rock;
    const h = clamp(0.38 + 0.41 * fine[i] + 0.44 * (1 - rift), 0, 1);
    const rim = 0.5 + 0.5 * step01(0.24, 0.38, rift);
    return { c: mix(mul(rock.c, rim), [h, h, h], vein), h: rock.h * (1 - 0.54 * vein), tint: vein, gloss: vein, glow: vein * h * 0.78 };
  };

  // Duna de óxido, escória e areia de quartzo. A ondulação corre sem costuras.
  paint[TEX.redSand] = (i, u, v) => {
    const wind = wave(v * 8 + u * 2 + soft[i] * 1.7);
    const gritLine = 0.1 * (grains.id[i] - 0.5) + 0.35 * grit[i];
    const h = 0.4 * wind + gritLine + 0.18 * soft[i];
    return { c: mix([0.56, 0.23, 0.09], [0.97, 0.61, 0.32], h), h, gloss: grit[i] > 0.87 ? 0.45 : 0.05 };
  };
  paint[TEX.blackSand] = (i) => {
    const glaze = grains.id[i] > 0.92 && grains.edge[i] > 0.45;
    const h = 0.38 * fine[i] + 0.18 * grains.edge[i] + 0.42 * grit[i];
    return { c: glaze ? [0.6, 0.32, 0.21] : mix([0.1, 0.09, 0.14], [0.41, 0.38, 0.4], h), h, gloss: glaze ? 1 : 0.15 };
  };
  paint[TEX.whiteSand] = (i, u, v) => {
    const dune = wave(u * 3 - v * 4 + soft[i]);
    const h = 0.48 * dune + 0.4 * grit[i] + 0.1 * fine[i];
    return { c: mix([0.78, 0.72, 0.64], [1, 0.99, 0.93], h), h, gloss: grit[i] > 0.7 ? 0.75 : 0.15 };
  };
  paint[TEX.loam] = (i) => {
    const fleck = grains.id[i] > 0.92 && grains.edge[i] > 0.48;
    const h = 0.41 * mid[i] + 0.35 * fine[i] + 0.24 * grit[i];
    return { c: fleck ? [0.63, 0.47, 0.29] : mix([0.16, 0.095, 0.07], [0.52, 0.35, 0.21], h), h };
  };
  paint[TEX.peat] = (i, u, v) => {
    const fiber = wave(19 * v + 3 * u + 1.4 * soft[i] + fine[i]);
    const h = 0.24 * fiber + 0.37 * fine[i] + 0.35 * mid[i];
    return { c: mix([0.14, 0.094, 0.06], [0.46, 0.37, 0.23], h), h: Math.max(0.35, h), gloss: h < 0.4 ? 0.68 : 0.06 };
  };
  paint[TEX.redDirt] = (i) => {
    const clod = step01(0.01, 0.2, small.edge[i]);
    const h = 0.26 * mid[i] + 0.18 * grit[i] + 0.24 * small.id[i] + 0.3 * clod;
    return { c: mix([0.32, 0.14, 0.1], [0.78, 0.36, 0.22], h), h };
  };
  paint[TEX.podzol] = (i, u, v) => {
    const remnant = small.id[i] * 0.72 + small.edge[i] * 0.26;
    const h = 0.22 * mid[i] + 0.36 * grit[i] + 0.42 * remnant;
    if (remnant < 0.5) return paint[TEX.loam](i, u, v);
    const fiber = wave((small.id[i] < 0.7 ? 17 : -19) * u + 9 * v + mid[i]);
    return { c: mix([0.39, 0.23, 0.06], [0.85, 0.63, 0.23], h * 0.75 + fiber * 0.25), h: h + 0.1 * fiber };
  };

  // Solos da fronteira. Os campos periódicos também alimentam as normais,
  // inclusive onde uma folha ou uma placa de sal atravessa a borda do bloco.
  paint[TEX.mulch] = (i) => {
    const mat = mix([0.14, 0.12, 0.07], [0.4, 0.53, 0.17], mid[i] * 0.7 + sod[i] * 0.3);
    const dry = step01(0.42, 0.7, soft[i] + fine[i] * 0.14);
    const leaf = mix([0.52, 0.68, 0.17], [0.84, 0.5, 0.13], dry);
    const h = 0.17 + 0.27 * fine[i] + 0.22 * sod[i] + 0.32 * leaves[i];
    return { c: mix(mat, leaf, leaves[i]), h };
  };
  paint[TEX.blueSlate] = (i, u, v) => {
    const layer = 8 * v - u + 0.91 * soft[i] + 0.24 * mid[i] + big.id[i] * 0.14;
    const f = layer - Math.floor(layer);
    const lip = step01(0.79, 0.97, f) * step01(0.32, 0.69, fine[i]);
    const h = 0.2 + 0.38 * step01(0.01, 0.24, f) + 0.17 * f + 0.09 * tooth[i] - 0.26 * hairline[i];
    const rock = mix([0.1, 0.16, 0.25], [0.58, 0.71, 0.8], 0.68 * h + 0.32 * mid[i]);
    return { c: mix(rock, [0.78, 0.9, 0.95], lip), h, gloss: 0.18 + lip * 0.61 };
  };
  paint[TEX.prism] = (i) => {
    // A inclinação da face, não um sorteio por pixel, dá cor a cada faceta.
    const edge = crack.edge[i];
    const right = (i + 1) % N === 0 ? i + 1 - N : i + 1;
    const up = (i + N) % crack.edge.length;
    const slope = (crack.edge[up] - crack.edge[right]) * scale;
    const rim = 1 - step01(0.018, 0.093, edge);
    const light = clamp(0.41 + slope * 2.8 + 0.28 * crack.id[i], 0, 1);
    const blue = mix([0.42, 0.24, 0.83], [0.07, 0.68, 0.89], crack.id[i]);
    const c = mix(blue, [0.52, 0.97, 1], light);
    return { c: mix(c, [0.88, 1, 1], rim), h: 0.35 + 0.43 * edge + 0.08 * light, gloss: 0.92, glow: 0.12 + rim * 0.32 };
  };
  paint[TEX.ochre] = (i) => {
    const j = warp[i];
    const plate = step01(0.015, 0.22, big.edge[j] + tooth[i] * 0.08);
    const h = 0.19 + 0.39 * plate + 0.2 * fine[i] + 0.13 * grit[i] - 0.19 * hairline[i];
    const c = mix([0.43, 0.16, 0.07], [1, 0.67, 0.28], h * 0.72 + big.id[j] * 0.28);
    return { c, h };
  };
  paint[TEX.bluePeat] = (i, u, v) => {
    const root = step01(0.79, 0.98, wave(6 * v + 4 * u + 2.6 * soft[i] + 0.57 * mid[i]));
    const wet = 1 - step01(0.28, 0.55, mid[i] + tooth[i] * 0.15);
    const h = 0.34 + 0.25 * fine[i] + 0.16 * needles[i] + 0.13 * root - 0.23 * wet;
    const peat = mix([0.08, 0.16, 0.26], [0.26, 0.64, 0.65], h);
    return { c: mix(peat, [0.5, 0.54, 0.36], root * fine[i]), h, gloss: 0.15 + wet * 0.68 };
  };
  paint[TEX.salt] = (i) => {
    const rim = 1 - step01(0.02, 0.22, crack.edge[warp[i]]);
    const sparkle = grains.id[i] > 0.86 && grains.edge[i] > 0.31;
    const h = 0.55 + 0.17 * fine[i] + 0.14 * grit[i] + rim * 0.13;
    const c = mix([1, 0.975, 0.94], [0.89, 0.64, 0.57], rim * 0.72 + tooth[i] * 0.35);
    return { c: sparkle ? [1, 1, 1] : c, h, gloss: sparkle ? 0.94 : 0.32 };
  };
  paint[TEX.amber] = (i, u, v) => {
    const flow = wave(2 * v + u + 1.54 * soft[i] + mid[i] * 0.41);
    const bubble = grains.id[i] > 0.91 && grains.edge[i] > 0.5;
    const honey = mix([0.6, 0.2, 0.025], [1, 0.78, 0.18], 0.54 * flow + 0.46 * soft[i]);
    const glint = bubble ? 0.93 : step01(0.95, 1, flow) * fine[i];
    return { c: mix(honey, [1, 0.89, 0.43], glint), h: 0.56 + 0.07 * flow, gloss: 0.86, glow: 0.07 + glint * 0.18 };
  };

  // Foliação metamórfica, quartzo, rocha vesicular e cristais de gelo.
  paint[TEX.gneiss] = (i, u, v) => {
    const band = wave(v * 5 + u * 2 + 1.7 * soft[i] + mid[i] * 0.6);
    const mica = grains.id[i] > 0.8 && grains.edge[i] > 0.6;
    const h = 0.42 * band + 0.37 * fine[i] + 0.21 * grit[i];
    return { c: mica ? [0.82, 0.77, 0.72] : mix([0.29, 0.24, 0.27], [0.83, 0.75, 0.73], h), h, gloss: mica ? 0.82 : 0.15 };
  };
  paint[TEX.quartzite] = (i) => {
    const line = 1 - step01(0.025, 0.16, big.edge[i]);
    const h = 0.25 + 0.3 * grains.id[i] + 0.36 * grains.edge[i] - 0.16 * line;
    return { c: mix([0.62, 0.54, 0.68], [0.99, 0.99, 1], line * 0.36 + soft[i] * 0.42 + h * 0.48), h, gloss: 0.5 + h * 0.42 };
  };
  paint[TEX.pumice] = (i) => {
    const pore = step01(0.42, 0.77, grains.edge[i] + (fine[i] - 0.5) * 0.45);
    const h = 0.5 + mid[i] * 0.24 + grit[i] * 0.19 - pore * 0.51;
    return { c: mix([0.31, 0.24, 0.22], [0.84, 0.77, 0.67], h), h };
  };
  paint[TEX.hail] = (i) => {
    const h = 0.29 + 0.42 * step01(0.02, 0.82, small.edge[i]) + 0.2 * small.id[i];
    return { c: mix([0.48, 0.67, 0.77], [1, 1, 1], h), h, gloss: 0.8 };
  };
  paint[TEX.schist] = (i, u, v) => {
    const stratum = 13 * v + 4 * u + 1.3 * soft[i] + big.id[i] * 0.24;
    const f = stratum - Math.floor(stratum);
    const h = 0.1 + step01(0.01, 0.12, f) * (0.4 + f * 0.25) + 0.18 * grit[i];
    return { c: mix([0.15, 0.17, 0.2], [0.57, 0.66, 0.61], h * 0.7 + mid[i] * 0.3), h, gloss: f > 0.74 ? 0.56 : 0.18 };
  };
  paint[TEX.onyx] = (i, u, v) => {
    const vein = wave(2 * u + v * 3 + 1.35 * soft[i] + mid[i] * 0.24);
    const band = step01(0.93, 0.99, vein);
    const c = mix([0.06, 0.047, 0.09], [0.33, 0.21, 0.34], vein);
    return { c: mix(c, [0.85, 0.65, 0.42], band * (0.32 + fine[i] * 0.4)), h: 0.44 + vein * 0.12, gloss: 0.98 };
  };

  // Anéis ondulados, casca fissurada, tábuas com nó e filetes embutidos.
  paint[TEX.timberTop] = (i, u, v) => {
    const radius = Math.hypot(u - 0.49, v - 0.48) + 0.042 * (fine[i] - 0.5) + 0.05 * (soft[i] - 0.5);
    const ring = wave(16 * radius);
    if (radius > 0.43) return { c: [0.36, 0.25, 0.2], h: 0.64 + 0.2 * fine[i] };
    return { c: mix([0.58, 0.43, 0.33], [0.96, 0.86, 0.7], ring), h: 0.42 + ring * 0.18 };
  };
  const trunk = (base: Rgb, raised: Rgb, count: number, sap?: Rgb) =>
    (i: number, u: number, v: number): Px => {
      const fold = wave(count * u + 1.6 * soft[i] + 0.5 * mid[i] + 0.14 * Math.sin(2 * Math.PI * v));
      const seam = (1 - step01(0, 0.07, fold)) * step01(0.32, 0.68, mid[i]);
      const h = Math.sqrt(fold) * 0.5 + grit[i] * 0.12 + mid[i] * 0.32;
      const c = mix(base, raised, h);
      return { c: sap ? mix(c, sap, seam) : c, h, gloss: sap ? seam : 0.04, glow: sap ? seam * 0.7 : 0 };
    };
  paint[TEX.holyBark] = trunk([0.47, 0.33, 0.19], [1, 0.95, 0.86], 9, [1, 0.9, 0.36]);
  paint[TEX.abyssBark] = trunk([0.11, 0.085, 0.12], [0.46, 0.25, 0.27], 7, [1, 0.41, 0.1]);
  paint[TEX.darkBark] = trunk([0.12, 0.08, 0.13], [0.51, 0.35, 0.42], 11);
  paint[TEX.pineBark] = (i, u) => scales(i, u, true);
  paint[TEX.mangrove] = trunk([0.28, 0.12, 0.11], [0.65, 0.34, 0.25], 5);
  paint[TEX.boards] = (i, u, v) => board(i, u, v, true);
  paint[TEX.gilt] = (i, u, v) => {
    const frame = Math.min(Math.abs(v - 0.065), Math.abs(v - 0.935));
    const x = Math.abs(u * 4 - Math.floor(u * 4) - 0.5);
    const trim = frame < 0.019 || Math.abs(x + frame * 3 - 0.31) < 0.043;
    return trim ? { c: [1, 0.85, 0.46], h: 0.97, gloss: 0.93 } : paint[TEX.boards](i, u, v);
  };

  // Chapa martelada com medalhão central nos metais raros.
  paint[TEX.royalMetal] = (i, u, v) => {
    const x = Math.abs(u - 0.5), y = Math.abs(v - 0.5);
    const oct = Math.max(x, y, (x + y) * 0.71);
    if (oct > 0.37) return paint[TEX.metal](i, u, v);
    const ring = 1 - step01(0.004, 0.015, Math.min(Math.abs(oct - 0.302), Math.abs(oct - 0.36)));
    const teeth = oct > 0.315 && oct < 0.348 ? wave(Math.atan2(y, x) * 32 / Math.PI) : 0;
    const ray = Math.min(Math.min(x, y) + 0.37 * Math.max(x, y), (Math.abs(x - y) + (x + y) * 0.22) * 1.52);
    const star = 1 - step01(0.088, 0.107, ray);
    const g = 0.68 + star * 0.26 - ring * 0.29 + teeth * 0.15 + brushed[i] * 0.093 + tooth[i] * 0.055;
    const h = 0.56 - ring * 0.22 + star * 0.32 + teeth * 0.12 + tooth[i] * 0.052;
    return { c: [g, g, g], h, gloss: 0.73 + star * 0.21 - ring * 0.26, glow: star * 0.36 };
  };

  // Tijolos refratários, arco da boca e grade da fornalha.
  paint[TEX.furnace] = (i, u, v) => {
    const x = Math.abs(u - 0.5);
    const arch = Math.hypot(x, Math.max(0, v - 0.44));
    if (v > 0.16 && arch < 0.3) {
      const grate = (v < 0.37 && Math.abs((u * 9) % 1 - 0.5) < 0.115) || Math.abs(v - 0.33) < 0.018;
      if (grate) return { c: [0.29, 0.2, 0.13], h: 0.74, gloss: 0.7 };
      const ember = (1 - step01(0.28, 0.64, v)) * step01(0.06, 0.8, mid[i] + soft[i] * 0.62 + 0.16 * wave(6 * u));
      return { c: mix([0.12, 0.05, 0.03], [1, 0.55 + fine[i] * 0.36, 0.05], ember), h: 0.07 + 0.16 * ember, glow: ember };
    }
    if (v > 0.16 && arch < 0.395) {
      const joint = v > 0.44 ? wave(Math.atan2(x, v - 0.44) * 2.86) < 0.04 : Math.abs(v - 0.3) < 0.011;
      return joint ? { c: [0.18, 0.13, 0.11], h: 0.21 } : { c: mul([0.66, 0.49, 0.32], 0.75 + mid[i] * 0.38), h: 0.84 + fine[i] * 0.1 };
    }
    if (v < 0.1 || v > 0.91) return { c: mul([0.21, 0.18, 0.17], 0.8 + fine[i] * 0.6), h: 0.9, gloss: 0.63 };
    return brickPx(i, u, v, 3, 6, [0.25, 0.22, 0.2], [0.47, 0.37, 0.32], [0.12, 0.11, 0.1], 101);
  };
  paint[TEX.furnaceTop] = (i, u, v) => {
    const r = Math.hypot(u - 0.5, v - 0.5);
    if (r < 0.26) {
      if (Math.abs((u * 8) % 1 - 0.5) < 0.19) return { c: [0.24, 0.2, 0.16], h: 0.75, gloss: 0.87 };
      return { c: [0.63, 0.15, 0.02], h: 0.13, glow: soft[i] * 0.57 };
    }
    if (r < 0.33) return { c: [0.38, 0.31, 0.25], h: 0.83, gloss: 0.85 };
    return paint[TEX.stoneBrick](i, u, v);
  };
  paint[TEX.seeds] = (i) => {
    const h = step01(0.04, 0.85, nuggets.edge[i]);
    return { c: mix([0.53, 0.31, 0.07], [1, 0.88, 0.48], h + nuggets.id[i] * 0.25), h };
  };

  // Medalhões em chumbo com cacos coloridos. O brilho vem apenas do vidro.
  const mosaic = (blue: boolean) => (i: number, u: number, v: number): Px => {
    const x = Math.abs(u - 0.5), y = Math.abs(v - 0.5);
    const r = Math.hypot(x, y);
    const angle = Math.atan2(y, x) / (2 * Math.PI);
    const petals = blue ? 8 : 12;
    const edge = blue ? 0.31 - 0.14 * Math.abs(Math.sin(angle * Math.PI * petals)) : 0.16 + 0.13 * wave(petals * angle + 0.25);
    const rim = Math.max(x, y);
    if (rim > 0.46 || Math.abs(r - 0.39) < 0.015 || Math.abs(r - edge) < 0.012 || Math.abs(r - 0.093) < 0.013 ||
        (r > 0.09 && Math.abs(Math.sin(angle * Math.PI * petals)) < 0.029 / r))
      return { c: [0.14, 0.12, 0.13], h: 0.94, gloss: 0.77 };
    const amber: Rgb = [1, 0.74, 0.29];
    const bright: Rgb = blue ? [0.42, 0.82, 1] : [1, 0.42, 0.54];
    const dark: Rgb = blue ? [0.16, 0.27, 0.65] : [0.57, 0.09, 0.23];
    const c = r < 0.095 || rim > 0.426 ? amber : r < edge ? bright : r > 0.39 ? mix(amber, bright, 0.55) : dark;
    const h = small.id[i] * 0.25 + mid[i] * 0.4 + 0.19;
    return { c: mul(c, 0.63 + h * 0.75), h, glow: 0.25 + h * 0.46, gloss: 0.94 };
  };
  paint[TEX.stained] = mosaic(true);
  paint[TEX.rose] = mosaic(false);
  paint[TEX.panel] = (i, u, v) => {
    const edge = Math.min(u, v, 1 - u, 1 - v);
    const frame = edge < 0.12 || Math.abs(edge - 0.2) < 0.026;
    const grain = wave(21 * (Math.abs(u - 0.5) > Math.abs(v - 0.5) && frame ? u : v) + 1.7 * soft[i] + 0.33 * mid[i]);
    const groove = Math.abs(edge - 0.12) < 0.018 || Math.abs(edge - 0.23) < 0.016;
    const tone = (frame ? 0.81 : 0.66) + grain * 0.11 + mid[i] * 0.08;
    return { c: mul([1, 0.98, 0.9], groove ? tone * 0.58 : tone), h: (groove ? 0.15 : frame ? 0.83 : 0.46) + 0.085 * grain, gloss: 0.47 };
  };

  // Mundo Invertido. O rejunte escureceu, mas as lascas expõem a argila debaixo da fuligem.
  paint[TEX.charBrick] = (i, u, v) => {
    const p = hewn(i, u, v, 2, 4, [0.15, 0.13, 0.16], [0.49, 0.44, 0.42], [0.07, 0.06, 0.08], 103);
    const flake = step01(0.61, 0.76, fine[i] * 0.6 + mid[i] * 0.4 + tooth[i] * 0.18);
    const clay = flake * step01(0.24, 0.46, p.h) * (1 - hairline[i]);
    return { c: mix(p.c, mul([0.57, 0.26, 0.16], 0.65 + grit[i] * 0.6), clay), h: p.h - clay * 0.12, gloss: 0.06 };
  };
  // Coluna fossilizada em diagonal. As costelas se arqueiam para trás e
  // vão desaparecendo sob o calcário nas pontas quebradas.
  paint[TEX.boneStone] = (i, u, v) => {
    const stone = rockPx(i, [0.34, 0.31, 0.3], [0.78, 0.74, 0.63]);
    const x = u - 0.5 + 0.03 * (mid[i] - 0.5), y = v - 0.5 + 0.025 * (fine[i] - 0.5);
    const along = 0.8 * x + 0.6 * y;
    const side = Math.abs(0.8 * y - 0.6 * x + 0.036 * Math.sin(along * 9));
    const axis = 1 - step01(0.032, 0.052, side + 0.018 * wave(11 * along));
    const span = 0.32 - along * along * 2.5 + 0.09 * (mid[i] - 0.5);
    const arch = along * 11 + side * side * 18;
    const width = 0.29 - 0.62 * side;
    const rib = (1 - step01(width - 0.1, width, Math.abs(arch - Math.round(arch)))) *
      (1 - step01(span - 0.04, span, side));
    const bone = Math.max(axis, rib) * (1 - step01(0.33, 0.39, Math.abs(along))) * (1 - 0.81 * hairline[i]);
    const ivory = mul([1, 0.93, 0.78], 0.8 + 0.21 * fine[i] + 0.12 * tooth[i]);
    return { c: mix(stone.c, ivory, bone), h: stone.h * 0.75 + bone * 0.39, gloss: 0.03 + 0.21 * bone };
  };
  paint[TEX.blight] = (i, u, v) => {
    const earth = dirtPx(i);
    const bend = soft[i] * 0.95 + mid[i] * 0.25 + fine[i] * 0.046;
    const stem = wave(2 * u - v + bend);
    const fork = wave(3 * v + u - bend * 1.7);
    const root = Math.max(step01(0.895, 1, stem), step01(0.966, 1, fork) * step01(0.36, 0.66, mid[i]));
    const side = mix([0.1, 0.04, 0.065], [0.62, 0.19, 0.16], root * (0.58 + 0.55 * fine[i]));
    const dirt = mul(earth.c, 0.48 + 0.32 * mid[i]);
    return { c: mix(dirt, side, step01(0, 0.42, root)), h: earth.h * 0.69 + root * 0.42, gloss: 0.04 + root * 0.49 };
  };
  paint[TEX.rift] = (i) => {
    const stone = rockPx(i, [0.06, 0.055, 0.08], [0.36, 0.3, 0.32], 1.3);
    const gap = crack.edge[warp[i]] + tooth[i] * 0.09;
    const lip = 1 - step01(0.025, 0.235, gap);
    const core = (1 - step01(0.01, 0.102, gap)) * step01(0.23, 0.56, mid[i] + 0.12 * tooth[i]);
    const ember = mix([0.38, 0.04, 0.055], [1, 0.18 + fine[i] * 0.29, 0.11], core);
    return { c: mix(stone.c, ember, lip), h: stone.h * (1 - 0.76 * lip), glow: 0.49 * core, gloss: 0.15 * lip };
  };
  paint[TEX.cinderLog] = (i, u) => {
    const j = warp[i];
    const grain = wave(31 * u + soft[i] * 1.6 + mid[i] * 0.44);
    const raised = step01(0.03, 0.35, bark.edge[j]);
    const ash = 0.32 * grain + 0.45 * bark.id[j] + 0.23 * grit[i];
    const wood = mix([0.12, 0.075, 0.065], [0.43, 0.4, 0.38], ash);
    return { c: mul(wood, 0.33 + 0.72 * raised), h: 0.15 + raised * 0.42 + grain * 0.12 + 0.15 * ash, gloss: 0.22 * raised };
  };
  paint[TEX.cinderEnd] = (i, u, v) => {
    const x = u - 0.48, y = v - 0.52;
    const r = Math.hypot(x, y) + (fine[i] - 0.5) * 0.035 + (mid[i] - 0.5) * 0.06;
    const core = 1 - step01(0.19, 0.45, r);
    const ring = wave(r * 13);
    const split = step01(0.975, 1, wave(Math.atan2(y, x) * 3 / Math.PI + soft[i] * 0.3)) * step01(0.13, 0.31, r);
    const wood = mix([0.16, 0.14, 0.14], [0.62, 0.32, 0.17], core);
    return { c: mul(wood, 0.64 + ring * 0.4 - 0.58 * split + grit[i] * 0.2), h: 0.49 + ring * 0.15 - 0.41 * split };
  };

  // A campanha viva não precisa alocar nem pintar as camadas das ruínas.
  const layers = ruins ? TEX_COUNT : BASE_TEX_COUNT;
  const a = new Uint8Array(N * N * 4 * layers);
  const r = new Uint8Array(N * N * 4 * layers);
  const height = new Float32Array(N * N);
  const strength = hd ? 1.72 : 1.15;
  for (let layer = 0; layer < layers; layer++) {
    const base = layer * N * N * 4;
    const masked = MASKED.includes(layer);
    const sample = paint[layer];
    for (let i = 0; i < N * N; i++) {
      const p = sample(i, (i % N) / N, Math.floor(i / N) / N);
      height[i] = p.h;
      const ao = 0.8 + clamp(p.h, 0, 1) * 0.2;
      const o = base + i * 4;
      for (let k = 0; k < 3; k++) a[o + k] = clamp(p.c[k] * ao, 0, 1) * 255;
      a[o + 3] = (masked ? (p.tint ?? 0) : clamp(p.h, 0, 1)) * 255;
      r[o + 2] = clamp(p.gloss ?? 0, 0, 1) * 255;
      r[o + 3] = clamp(p.glow ?? 0, 0, 1) * 255;
    }
    for (let y = 0; y < N; y++) {
      const row = y * N;
      const prev = ((y - 1 + N) % N) * N, next = ((y + 1) % N) * N;
      for (let x = 0; x < N; x++) {
        const dx = height[row + (x + N - 1) % N] - height[row + (x + 1) % N];
        const dy = height[prev + x] - height[next + x];
        const o = base + (x + row) * 4;
        r[o] = clamp(0.5 + dx * strength, 0, 1) * 255;
        r[o + 1] = clamp(0.5 + dy * strength, 0, 1) * 255;
      }
    }
  }
  return { size: N, color: a, relief: r };
}

export function makeBlockTextures(aniso: number, hd = false, ruins = true): BlockTextures {
  return blockTexturesFromPixels(aniso, bakeBlockPixels(hd, ruins));
}

export function blockTexturesFromPixels(aniso: number, data: BlockPixels): BlockTextures {
  const layers = data.color.length / (data.size * data.size * 4);
  const albedo = arrayTexture(data.color, data.size, layers, aniso, true);
  const relief = arrayTexture(data.relief, data.size, layers, 1, false);
  return {
    albedo,
    relief,
    pixels: data.color,
    size: data.size,
    dispose: () => {
      albedo.dispose();
      relief.dispose();
    },
  };
}

function arrayTexture(data: Uint8Array<ArrayBuffer>, size: number, layers: number, aniso: number, srgb: boolean) {
  const t = new THREE.DataArrayTexture(data, size, size, layers);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = aniso;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

const SPRITES = 12;

/** Folhagem recortada: tufo de folhas, capim, samambaia, flores, junco, trigo. */
export function makeSprites(): THREE.DataArrayTexture {
  const N = LEAF_SIZE;
  const count = SPRITES + Object.keys(FLORA).length;
  const cv = document.createElement("canvas");
  cv.width = cv.height = N;
  const g = cv.getContext("2d", { willReadFrequently: true })!;
  const data = new Uint8Array(N * N * 4 * count);
  for (let s = 0; s < count; s++) {
    g.clearRect(0, 0, N, N);
    paintPlant(g, s);
    const img = g.getImageData(0, 0, N, N).data;
    const avg = [0, 0, 0];
    let n = 0;
    for (let i = 0; i < img.length; i += 4) {
      if (img[i + 3] < 200) continue;
      for (let k = 0; k < 3; k++) avg[k] += img[i + k];
      n++;
    }
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const from = (x + (N - 1 - y) * N) * 4;
        const to = s * N * N * 4 + (x + y * N) * 4;
        // O vazio leva a cor média, senão a borda da folha fica preta de longe.
        const on = img[from + 3] > 40;
        for (let k = 0; k < 3; k++) data[to + k] = on ? img[from + k] : avg[k] / Math.max(1, n);
        data[to + 3] = img[from + 3];
      }
    }
  }
  const t = arrayTexture(data, N, count, 1, true);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

/** Ruído contínuo usado por nuvem, sombra de nuvem e ondas. */
export function makeNoiseTexture(): THREE.DataTexture {
  const s = 512;
  const a = tile(4, 7, 900, s);
  const b = tile(8, 6, 940, s);
  const cirrus = tile(3, 7, 2047, s);
  const data = new Uint8Array(s * s * 4);
  for (let i = 0; i < s * s; i++) {
    data[i * 4] = a[i] * 255;
    data[i * 4 + 1] = b[i] * 255;
    data[i * 4 + 2] = cirrus[i] * 255;
    data[i * 4 + 3] = 255;
  }
  const t = new THREE.DataTexture(data, s, s);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
