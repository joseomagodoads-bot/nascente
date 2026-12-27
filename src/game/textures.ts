import * as THREE from "three";
import { SPRITE, TEX, TEX_COUNT, type Rgb } from "@/game/blocks";
import { clamp, hash01, rng, step01 } from "@/game/noise";

/**
 * Texturas pintadas por código, sem baixar nada. Cada material tem cor e relevo:
 * o relevo vira mapa de normais, que é o que faz a luz do sol raspar na pedra.
 */
const N = 128;

type Field = Float32Array;
type Px = { c: Rgb; h: number; tint?: number; gloss?: number; glow?: number };

/** Ruído que emenda nas bordas. */
function tile(freq: number, octaves: number, seed: number): Field {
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
function cells(f: number, seed: number, rows = f): { edge: Field; id: Field } {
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
  return { h: step01(joint * 0.35, joint, Math.min(fx, fy)), id: hash01(ci, r, seed) };
}

const mix = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const mul = (a: Rgb, m: number): Rgb => [a[0] * m, a[1] * m, a[2] * m];
const wave = (x: number) => 0.5 + 0.5 * Math.sin(x * 2 * Math.PI);

/** Pincel em coordenadas periódicas. A ponta e a nervura alimentam tanto a
 * cor como as normais, inclusive nos tufos que cruzam a borda do bloco. */
function fronds(kind: "grass" | "leaf" | "needle", wind: Field): Field {
  const out = new Float32Array(N * N);
  const rand = rng(439);
  const broad = kind === "leaf";
  const stroke = (x: number, y: number, angle: number, len: number, w: number, value: number) => {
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
        const rib = broad ? (Math.abs(side) < 0.55 ? 0.19 : -side * 0.035) : 0;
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
        const d = j * 1.2;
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
export const MASKED: readonly number[] = [TEX.grassSide, TEX.holySide, TEX.ore, TEX.oreDeep, TEX.oreHex, TEX.oreRift, TEX.cap, TEX.glass];
export const TEX_SIZE = N;

export type BlockTextures = { albedo: THREE.DataArrayTexture; relief: THREE.DataArrayTexture; pixels: Uint8Array; dispose: () => void };

export function makeBlockTextures(aniso: number): BlockTextures {
  const soft = tile(3, 4, 5);
  const mid = tile(8, 4, 21);
  const fine = tile(24, 2, 44);
  const grit = tile(64, 1, 71);
  const big = cells(5, 101);
  const small = cells(11, 140);
  const crack = cells(4, 177);
  const grains = cells(17, 211);
  const nuggets = cells(8, 236);
  const bark = cells(15, 311, 4);
  const sod = fronds("grass", soft), leaves = fronds("leaf", soft), needles = fronds("needle", soft);
  // Distorção compartilhada por solo, rocha e casca. As fraturas acompanham
  // o relevo em vez de repetir arestas retas nos blocos vizinhos.
  const warp = new Uint16Array(N * N);
  for (let i = 0; i < warp.length; i++) {
    const dx = (soft[i] - 0.5) * 17 + (fine[i] - 0.5) * 4;
    const dy = (mid[i] - 0.5) * 12 + (grit[i] - 0.5) * 2;
    warp[i] = ((i + Math.round(dx) + N) % N) + ((Math.floor(i / N) + Math.round(dy) + N) % N) * N;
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
  const brickPx = (i: number, u: number, v: number, cols: number, rows: number, a: Rgb, b: Rgb, joint: Rgb, seed: number): Px => {
    const k = bricks((u + (mid[i] - 0.5) * 0.012 + 1) % 1, (v + (mid[i] - 0.5) * 0.012 + 1) % 1, cols, rows, 0.022, seed);
    const face = mul(mix(a, b, k.id * 0.75 + soft[i] * 0.25), 0.82 + mid[i] * 0.3);
    return { c: mix(joint, face, k.h), h: k.h * (0.72 + mid[i] * 0.28) };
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
    const vein = Math.abs(Math.sin((u + v + soft[i] * 1.7) * Math.PI * 2));
    const line = 1 - step01(0, 0.14, vein);
    return { c: mix([0.93, 0.91, 0.87], [0.6, 0.57, 0.55], line * 0.55 + mid[i] * 0.1), h: 0.6, gloss: 0.7 };
  };
  paint[TEX.marbleBrick] = (i, u, v) => {
    const p = brickPx(i, u, v, 2, 4, [0.8, 0.77, 0.7], [0.96, 0.94, 0.88], [0.56, 0.51, 0.42], 3);
    return { ...p, gloss: 0.4 * p.h };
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
    const y = Math.floor(v * 128);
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
    const e = step01(0.04, 0.34, big.edge[i]);
    return { c: mix([0.2, 0.19, 0.17], mul(mix([0.5, 0.48, 0.46], [0.74, 0.7, 0.63], big.id[i]), 0.78 + mid[i] * 0.35), e), h: e * 0.8 + mid[i] * 0.2 };
  };
  paint[TEX.plank] = (i, u, v) => {
    const row = Math.floor(v * 4);
    const seam = step01(0.01, 0.05, Math.min((v * 4) % 1, 1 - ((v * 4) % 1)));
    const x = Math.floor(((u * 0.25 + row * 0.31) % 1) * N);
    const g = fine[x + ((Math.floor(v * N) + row * 9) % N) * N];
    return { c: mul(mix([0.4, 0.26, 0.14], [0.66, 0.47, 0.28], g * 0.8 + hash01(row, 3, 5) * 0.25), 0.45 + seam * 0.55), h: seam * 0.7 + g * 0.3 };
  };
  paint[TEX.plaster] = (i) => ({ c: mul(mix([0.79, 0.71, 0.57], [0.93, 0.88, 0.76], soft[i] * 0.7 + mid[i] * 0.3), 0.94 + grit[i] * 0.08), h: mid[i] * 0.35 });
  paint[TEX.timber] = (i, u, v) => {
    const beam = u < 0.12 || u > 0.88 || v < 0.1 || v > 0.9 || Math.abs(u - v) < 0.085;
    if (!beam) return paint[TEX.plaster](i, u, v);
    return { ...barkPx(i, v, u, [0.18, 0.11, 0.07], [0.38, 0.26, 0.16]), h: 0.9 };
  };
  paint[TEX.roof] = (i, u, v) => {
    const r = Math.floor(v * 5);
    const x = (u * 4 + (r % 2) * 0.5) % 4;
    const fx = x % 1;
    const fy = (v * 5) % 1;
    const round = clamp(1 - Math.abs(fx - 0.5) * 1.9, 0, 1);
    const g = (0.72 + hash01(Math.floor(x), r, 12) * 0.5) * (0.45 + (1 - fy) * 0.45 + round * 0.3) * (0.85 + mid[i] * 0.3);
    return { c: [g, g, g], h: (1 - fy) * 0.7 + round * 0.3, tint: 1 };
  };
  paint[TEX.window] = (i, u, v) => windowPx(i, u, v, [1, 0.72, 0.34], [0.26, 0.16, 0.09], [0.55, 0.52, 0.47]);
  paint[TEX.darkWindow] = (i, u, v) => windowPx(i, u, v, [1, 0.2, 0.08], [0.06, 0.05, 0.07], [0.16, 0.14, 0.18]);
  paint[TEX.gold] = (i, u, v) => {
    const edge = step01(0.02, 0.08, Math.min(u, 1 - u, v, 1 - v));
    return { c: mul(mix([0.74, 0.48, 0.12], [1, 0.82, 0.38], soft[i] * 0.7 + mid[i] * 0.3), 0.7 + edge * 0.3), h: edge * 0.6 + mid[i] * 0.2, gloss: 1, glow: 0.05 };
  };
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
    const plate = big.id[i] * 0.45 + crack.id[i] * 0.35 + mid[i] * 0.45;
    const seam = step01(0.01, 0.12, big.edge[i] + (mid[i] - 0.5) * 0.12) * 0.6 + step01(0.01, 0.09, crack.edge[i] + (fine[i] - 0.5) * 0.1) * 0.4;
    const chip = small.id[i] > 0.86 ? step01(0.1, 0.35, small.edge[i]) : 0;
    const h = (0.3 + big.id[i] * 0.28 + crack.id[i] * 0.2 + mid[i] * 0.18 * rough) * (0.35 + seam * 0.65) - chip * 0.1;
    const c = mul(mix(dark, light, clamp(plate * 0.95 - 0.08, 0, 1)), (0.55 + seam * 0.45) * (0.93 + grit[i] * 0.14) * (1 - chip * 0.12));
    return { c, h };
  };
  /** Rocha de cristais soltos: grãos de três cores. */
  const grainPx = (i: number, a: Rgb, b: Rgb, c: Rgb): Px => {
    const k = grains.id[i];
    const e = step01(0, 0.16, grains.edge[i]);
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
    const mass = Math.hypot(u - 0.5, v - 0.5) + (soft[i] - 0.5) * 0.45;
    const on = nuggets.id[i] > 0.34 && mass < 0.4 ? nuggets.edge[i] : 0;
    const gem = step01(0.12, 0.2, on);
    if (gem > 0.5) {
      const shine = nuggets.id[i] * 0.5 + step01(0.2, 0.8, on) * 0.35 + (hash01(Math.floor(u * 24), Math.floor(v * 24), 6) > 0.9 ? 0.3 : 0);
      return { c: mul([1, 1, 1], 0.5 + shine * 0.6), h: 0.75 + on * 0.5, tint: 1, gloss: 1, glow: 0.22 + shine * 0.2 };
    }
    const rim = nuggets.id[i] > 0.34 && mass < 0.42 ? step01(0, 0.12, nuggets.edge[i]) : 1;
    return { ...rock, c: mul(rock.c, 0.5 + rim * 0.5), h: rock.h * (0.5 + rim * 0.5), glow: 0 };
  };
  const mossy = (i: number, p: Px): Px => {
    const m = step01(0.5, 0.6, soft[i] * 0.55 + mid[i] * 0.35 + (1 - p.h) * 0.22);
    return { ...p, c: mix(p.c, mul([0.36, 0.47, 0.18], 0.65 + fine[i] * 0.7), m), h: p.h + m * 0.1 * fine[i] };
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
    const e = big.edge[i] + (mid[i] - 0.5) * 0.1;
    const s = step01(0.1, 0.26, e);
    const dome = step01(0.1, 0.9, e);
    const stone = mul(mix([0.5, 0.47, 0.42], [0.69, 0.65, 0.58], big.id[i]), 0.82 + dome * 0.14 + (mid[i] - 0.5) * 0.24);
    const soil = mul(mix([0.33, 0.25, 0.17], [0.46, 0.36, 0.25], mid[i]), 0.85 + grit[i] * 0.2);
    return { c: mix(soil, stone, s), h: s * (0.45 + dome * 0.4) + mid[i] * 0.12, gloss: s * 0.12 };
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
  paint[TEX.ore] = (i, u, v) => orePx(i, u, v, rockPx(i, [0.33, 0.34, 0.35], [0.66, 0.65, 0.63]));
  paint[TEX.oreDeep] = (i, u, v) => orePx(i, u, v, slatePx(i, v));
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
    const side = hash01(Math.floor(big.id[i] * 97), (i & 127) > ((i * 3) & 127) ? 1 : 0, 3);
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
  const hewn = (i: number, u: number, v: number, cols: number, rows: number, a: Rgb, b: Rgb, joint: Rgb, seed: number): Px => {
    const k = bricks((u + (mid[i] - 0.5) * 0.01 + 1) % 1, (v + (mid[i] - 0.5) * 0.01 + 1) % 1, cols, rows, 0.035, seed);
    const tick = small.id[i] > 0.8 ? 0.9 : 1;
    const face = mul(mix(a, b, k.id * 0.7 + mid[i] * 0.4), (0.86 + grit[i] * 0.16) * tick);
    return { c: mix(joint, face, k.h), h: k.h * (0.62 + k.id * 0.2 + mid[i] * 0.16) };
  };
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
    const joint = step01(0.02, 0.09, Math.min(fx, 1 - fx, fy, 1 - fy));
    const star = Math.abs(fx - 0.5) + Math.abs(fy - 0.5) < 0.3;
    const blue: Rgb = (a + b) % 2 ? [0.16, 0.4, 0.56] : [0.9, 0.87, 0.78];
    const other: Rgb = (a + b) % 2 ? [0.9, 0.87, 0.78] : [0.78, 0.45, 0.22];
    return { c: mix([0.62, 0.58, 0.52], mul(star ? other : blue, 0.88 + soft[i] * 0.2), joint), h: joint * 0.7, gloss: joint * 0.9 };
  };
  paint[TEX.metal] = (i, u, v) => {
    const edge = Math.min(u, 1 - u, v, 1 - v);
    const rivet = Math.hypot(Math.min(u, 1 - u) - 0.12, Math.min(v, 1 - v) - 0.12) < 0.035;
    const frame = edge < 0.05 || (edge > 0.19 && edge < 0.21);
    const brush = fine[Math.floor(v * N) * N + (Math.floor(u * N * 0.12) % N)];
    return { c: mul([1, 1, 1], (frame ? 0.6 : 0.82) + brush * 0.16 + (rivet ? 0.15 : 0)), h: frame ? 0.3 : rivet ? 1 : 0.6, gloss: 0.95 };
  };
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
    return { c: mul(mix([0.6, 0.61, 0.62], [0.74, 0.74, 0.73], soft[i] * 0.7 + fine[i] * 0.3), 0.7 + edge * 0.3), h: edge * 0.6, gloss: 0.45 };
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
      const light = d < 0.46 ? 0.94 : (Math.abs(dx) > Math.abs(dy) * 1.72 ? 0.76 : dy < 0 ? 0.52 : 0.91) - dx * 0.12;
      return { c: mul([1, 1, 1], light + fine[i] * 0.1), h: 1.15 - d * 0.54, tint: 1, gloss: 1, glow: light * 0.47 };
    }
    return rock;
  };
  // Redes de fissuras luminescentes nos minérios míticos.
  paint[TEX.oreRift] = (i, _u, v) => {
    const rock = slatePx(i, v);
    const rift = Math.min(crack.edge[i], big.edge[i] + 0.17) + 0.17 * (mid[i] - 0.5);
    const vein = 1 - step01(0.11, 0.19 + 0.16 * soft[i], rift);
    if (!vein) return rock;
    const h = clamp(0.32 + 0.44 * fine[i] + 0.28 * (1 - rift), 0, 1);
    return { c: mix(rock.c, [h, h, h], vein), h: rock.h * (1 - 0.54 * vein), tint: vein, gloss: vein, glow: vein * h * 0.92 };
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
  paint[TEX.boards] = (i, u, v) => {
    const row = Math.floor(v * 4);
    const x = (u + row * 0.37) % 1, y = (v * 4) % 1;
    const edge = step01(0.005, 0.025, Math.min(x, 1 - x, y * 0.25, (1 - y) * 0.25));
    const knot = Math.hypot((x - 0.34) * 0.58, (y - 0.42) * 0.24);
    const fiber = wave(8 * y + 3.8 * Math.exp(-12 * knot) + soft[i] * 1.5 + 0.47 * mid[i]);
    const tone = (0.68 + fiber * 0.16 + hash01(row, 8, 67) * 0.11 + grit[i] * 0.08) * (0.4 + 0.6 * edge);
    return { c: mul([1, 0.987, 0.95], tone), h: 0.27 + edge * 0.47 + fiber * 0.06, gloss: 0.18 };
  };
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
    const band = Math.abs(oct - 0.315) < 0.012 || Math.abs(oct - 0.36) < 0.011;
    const star = Math.min(x, y) + 0.37 * Math.max(x, y) < 0.107 || Math.abs(x - y) + (x + y) * 0.22 < 0.069;
    const h = band ? 0.33 : star ? 0.94 : 0.62 + 0.16 * big.id[i];
    const g = (band ? 0.4 : star ? 1 : 0.76) + grit[i] * 0.075;
    return { c: [g, g, g], h, gloss: 0.91, glow: star ? 0.43 : 0 };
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

  const a = new Uint8Array(N * N * 4 * TEX_COUNT);
  const r = new Uint8Array(N * N * 4 * TEX_COUNT);
  const height = new Float32Array(N * N);
  for (let layer = 0; layer < TEX_COUNT; layer++) {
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
        r[o] = clamp(0.5 + dx * 1.15, 0, 1) * 255;
        r[o + 1] = clamp(0.5 + dy * 1.15, 0, 1) * 255;
      }
    }
  }
  const albedo = arrayTexture(a, N, TEX_COUNT, aniso, true);
  const relief = arrayTexture(r, N, TEX_COUNT, 1, false);
  return {
    albedo,
    relief,
    pixels: a,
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
  const cv = document.createElement("canvas");
  cv.width = cv.height = N;
  const g = cv.getContext("2d", { willReadFrequently: true })!;
  const data = new Uint8Array(N * N * 4 * SPRITES);
  let seed = 0;
  const rnd = () => hash01(seed++, 77, 5);
  const shade = (c: Rgb, m: number) => `rgb(${c.map((v) => Math.round(clamp(v * m, 0, 1) * 255)).join(",")})`;
  const blades = (n: number, tall: number, width: number, c: Rgb, lean = 26) => {
    for (let i = 0; i < n; i++) {
      const x = 10 + rnd() * (N - 20);
      const h = tall * (0.5 + rnd() * 0.5) * N;
      const bend = (rnd() - 0.5) * lean * 2;
      const w = width * (0.7 + rnd() * 0.6);
      const m = 0.62 + rnd() * 0.5;
      const grad = g.createLinearGradient(0, N, 0, N - h);
      grad.addColorStop(0, shade(c, m * 0.44));
      grad.addColorStop(0.54, shade([c[0] * 0.89, c[1], c[2]], m * 0.94));
      grad.addColorStop(1, shade([c[0], c[1] * 0.97, c[2] * 0.82], m * 1.17));
      g.fillStyle = grad;
      g.beginPath();
      g.moveTo(x - w, N);
      g.quadraticCurveTo(x - w * 0.5 + bend * 0.2, N - h * 0.6, x + bend, N - h);
      g.quadraticCurveTo(x + w * 0.8 + bend * 0.2, N - h * 0.6, x + w, N);
      g.fill();
    }
  };
  const leaf = (x: number, y: number, r: number, a: number, fill: string) => {
    g.save();
    g.translate(x, y);
    g.rotate(a);
    g.fillStyle = fill;
    g.beginPath();
    g.moveTo(0, -r);
    g.quadraticCurveTo(r * 0.75, 0, 0, r);
    g.quadraticCurveTo(-r * 0.75, 0, 0, -r);
    g.fill();
    g.restore();
  };
  const bloom = (c: Rgb, core: Rgb, petals: number) => {
    blades(16, 0.55, 2.6, [0.62, 0.8, 0.4]);
    for (let i = 0; i < 6; i++) {
      const x = 16 + rnd() * (N - 32);
      const y = 22 + rnd() * 50;
      g.strokeStyle = shade([0.34, 0.5, 0.2], 1);
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (rnd() - 0.5) * 10, N);
      g.stroke();
      for (let p = 0; p < petals; p++) {
        const a = (p / petals) * Math.PI * 2;
        leaf(x + Math.cos(a) * 6, y + Math.sin(a) * 5, 7.5, a + Math.PI / 2, shade(c, 0.8 + rnd() * 0.3));
      }
      g.fillStyle = shade(core, 1);
      g.beginPath();
      g.arc(x, y, 3.4, 0, 7);
      g.fill();
    }
  };
  const draw: (() => void)[] = [];
  const twig = (x: number, y: number, dx: number, dy: number, width: number, color: string) => {
    g.lineWidth = width;
    g.strokeStyle = color;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + dx, y + dy);
    g.stroke();
  };
  draw[SPRITE.leaf] = () => {
    // Pares de folhas presos a cada ramo, com brotos mais claros na ponta.
    for (let k = 0; k < 13; k++) {
      const a = k * 2.4 + rnd() * 0.28;
      const dx = Math.cos(a), dy = Math.sin(a);
      const len = 43 + rnd() * 10;
      twig(64, 64, dx * len, dy * len, 2.4, shade([0.51, 0.48, 0.23], 1));
      for (let i = 0; i < 12; i++) {
        const t = i / 12;
        const dir = a + (i % 2 ? 1 : -1) * (1.38 - 0.68 * t + rnd() * 0.5);
        const r = 7 + rnd() * 5;
        const x = 64 + dx * t * len, y = 64 + dy * t * len;
        const lx = Math.cos(dir) * r, ly = Math.sin(dir) * r;
        const m = 0.49 + t * 0.28 + rnd() * 0.25;
        leaf(x + lx, y + ly, r, dir + Math.PI / 2, shade([0.85 + t * 0.12, 1, 0.83], m));
        twig(x, y, lx * 1.62, ly * 1.62, 0.78, shade([1, 1, 0.94], m * 1.22));
      }
    }
  };
  draw[SPRITE.needle] = () => {
    // Ramos pendentes. Variação de comprimento evita bordas retas no recorte.
    for (let k = 0; k < 14; k++) {
      const a = k * 2.4 + rnd() * 0.37;
      const dx = Math.cos(a), dy = Math.sin(a);
      const len = 43 + rnd() * 12;
      const light = 0.25 + rnd() * 0.28 - dy * 0.08;
      for (let i = 0; i < 36; i++) {
        const t = i / 36;
        const x = 64 + dx * len * t, y = 60 + dy * len * t + 7 * t * t;
        const dir = a + (i % 2 ? 1 : -1) * (1 - t * 0.62 + rnd() * 0.4);
        const size = (11 + rnd() * 9) * (1 - 0.49 * t);
        const m = light + t * 0.29 + rnd() * 0.19;
        twig(x, y, Math.cos(dir) * size, Math.sin(dir) * size + 2, 2.9 - t * 1.15, shade([0.78 + t * 0.18, 1, 0.94], m));
      }
    }
  };
  draw[SPRITE.grass] = () => blades(51, 0.73, 2.35, [1, 1, 0.86]);
  draw[SPRITE.tall] = () => blades(44, 1, 2.38, [1, 1, 0.81], 34);
  draw[SPRITE.fern] = () => {
    for (let k = 0; k < 8; k++) {
      const dir = -Math.PI / 2 + (k - 3.5) * 0.36;
      for (let i = 2; i < 22; i++) {
        const t = i * 3.7;
        const x = N / 2 + Math.cos(dir) * t;
        const y = N + Math.sin(dir) * t + (t * t) / 330;
        const r = 9 * (1 - i / 24) + 2;
        const m = 0.5 + (i / 22) * 0.5;
        leaf(x, y, r, dir + 0.5, shade([0.95, 1, 0.74], m));
        leaf(x, y, r, dir + 2.6, shade([0.95, 1, 0.74], m * 0.9));
      }
    }
  };
  draw[SPRITE.poppy] = () => bloom([0.86, 0.16, 0.12], [0.15, 0.1, 0.1], 5);
  draw[SPRITE.daisy] = () => bloom([0.98, 0.96, 0.9], [0.95, 0.72, 0.16], 8);
  draw[SPRITE.reed] = () => {
    blades(16, 1, 2.6, [0.62, 0.68, 0.36], 14);
    for (let i = 0; i < 5; i++) {
      const x = 20 + rnd() * 88;
      const y = 6 + rnd() * 26;
      g.fillStyle = shade([0.4, 0.25, 0.13], 0.9 + rnd() * 0.3);
      g.fillRect(x - 3, y, 6, 24);
      g.fillStyle = shade([0.45, 0.5, 0.26], 1);
      g.fillRect(x - 1, y + 24, 2, N);
    }
  };
  draw[SPRITE.dry] = () => {
    for (let i = 0; i < 26; i++) {
      g.strokeStyle = shade([0.62, 0.48, 0.28], 0.6 + rnd() * 0.6);
      g.lineWidth = 1.5 + rnd() * 1.5;
      const a = -Math.PI / 2 + (rnd() - 0.5) * 2.2;
      const l = 40 + rnd() * 60;
      const mx = N / 2 + Math.cos(a) * l * 0.5;
      const my = N + Math.sin(a) * l * 0.6;
      g.beginPath();
      g.moveTo(N / 2, N);
      g.lineTo(mx, my);
      g.lineTo(mx + (rnd() - 0.5) * 40, my - l * 0.45);
      g.stroke();
    }
  };
  draw[SPRITE.wheat] = () => {
    blades(26, 0.94, 2.2, [0.88, 0.7, 0.32], 12);
    for (let i = 0; i < 18; i++) {
      const x = 8 + rnd() * 112;
      const y = 6 + rnd() * 28;
      for (let k = 0; k < 6; k++) leaf(x + (k % 2 ? 3 : -3), y + k * 5, 6, k % 2 ? 0.5 : -0.5, shade([0.96, 0.78, 0.36], 0.75 + rnd() * 0.35));
    }
  };
  draw[SPRITE.thorn] = () => blades(17, 0.95, 3.4, [0.5, 0.34, 0.62], 40);
  draw[SPRITE.bell] = () => bloom([1, 0.82, 0.36], [1, 0.97, 0.8], 5);

  for (let s = 0; s < SPRITES; s++) {
    seed = s * 9173;
    g.clearRect(0, 0, N, N);
    draw[s]();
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
  const t = arrayTexture(data, N, SPRITES, 1, true);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

/** Ruído contínuo usado por nuvem, sombra de nuvem e ondas. */
export function makeNoiseTexture(): THREE.DataTexture {
  const s = N;
  const a = tile(4, 5, 900);
  const b = tile(8, 4, 940);
  const cirrus = tile(3, 5, 2047);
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
