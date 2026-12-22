import * as THREE from "three";
import { TEX, TEX_COUNT, type Rgb } from "@/game/blocks";
import { clamp, hash01, step01 } from "@/game/noise";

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
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const u = (x / N) * f;
        const v = (y / N) * f;
        const x0 = Math.floor(u);
        const y0 = Math.floor(v);
        const tx = u - x0;
        const ty = v - y0;
        const sx = tx * tx * (3 - 2 * tx);
        const sy = ty * ty * (3 - 2 * ty);
        const at = (a: number, b: number) => hash01((x0 + a) % f, (y0 + b) % f, seed + o * 31);
        const p = at(0, 0) + (at(1, 0) - at(0, 0)) * sx;
        const q = at(0, 1) + (at(1, 1) - at(0, 1)) * sx;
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
function cells(f: number, seed: number): { edge: Field; id: Field } {
  const edge = new Float32Array(N * N);
  const id = new Float32Array(N * N);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const u = (x / N) * f;
      const v = (y / N) * f;
      let d1 = 9;
      let d2 = 9;
      let best = 0;
      for (let j = -1; j <= 1; j++) {
        for (let i = -1; i <= 1; i++) {
          const cx = Math.floor(u) + i;
          const cy = Math.floor(v) + j;
          const wx = (cx + f) % f;
          const wy = (cy + f) % f;
          const d = Math.hypot(cx + 0.15 + hash01(wx, wy, seed) * 0.7 - u, cy + 0.15 + hash01(wx, wy, seed + 1) * 0.7 - v);
          if (d < d1) {
            d2 = d1;
            d1 = d;
            best = hash01(wx, wy, seed + 2);
          } else if (d < d2) d2 = d;
        }
      }
      edge[x + y * N] = clamp((d2 - d1) * 2.2, 0, 1);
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

export type BlockTextures = { albedo: THREE.DataArrayTexture; relief: THREE.DataArrayTexture; dispose: () => void };

export function makeBlockTextures(aniso: number): BlockTextures {
  const soft = tile(3, 4, 5);
  const mid = tile(8, 4, 21);
  const fine = tile(24, 2, 44);
  const grit = tile(64, 1, 71);
  const big = cells(5, 101);
  const small = cells(11, 140);
  const crack = cells(4, 177);

  const paint: Record<number, (i: number, u: number, v: number) => Px> = {};
  const grassPx = (i: number): Px => {
    const h = fine[i] * 0.55 + grit[i] * 0.45;
    const g = 0.5 + h * 0.62 + (soft[i] - 0.5) * 0.35;
    return { c: [g, g, g * 0.94], h, tint: 1 };
  };
  const dirtPx = (i: number): Px => {
    const stone = small.edge[i] > 0.42 && small.id[i] > 0.8;
    const h = stone ? 0.8 : mid[i] * 0.6 + grit[i] * 0.3;
    const base = mix([0.36, 0.25, 0.16], [0.56, 0.42, 0.28], mid[i] * 0.7 + grit[i] * 0.4 - 0.05);
    return { c: stone ? [0.47, 0.42, 0.36] : base, h };
  };
  const stonePx = (i: number, dark: Rgb, light: Rgb): Px => {
    const c = step01(0, 0.14, crack.edge[i] + (mid[i] - 0.5) * 0.35);
    const h = (soft[i] * 0.5 + mid[i] * 0.4 + grit[i] * 0.12) * (0.45 + c * 0.55);
    return { c: mul(mix(dark, light, clamp(soft[i] * 0.6 + mid[i] * 0.55 - 0.1, 0, 1)), 0.62 + c * 0.38), h };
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
    const drip = 0.74 + fine[x] * 0.2 - grit[x + 40 * N] * 0.14;
    if (v > drip) return { ...grassPx(i), h: 0.95 };
    const d = dirtPx(i);
    return { ...d, c: mul(d.c, v > drip - 0.07 ? 0.6 : 1) };
  };
  paint[TEX.holySide] = (i, u, v) => {
    const p = paint[TEX.grassSide](i, u, v);
    return p.tint ? p : { ...paint[TEX.lime](i, u, v), c: mul(paint[TEX.lime](i, u, v).c, 0.9) };
  };
  paint[TEX.dirt] = (i) => dirtPx(i);
  paint[TEX.stone] = (i) => stonePx(i, [0.25, 0.26, 0.27], [0.6, 0.59, 0.56]);
  paint[TEX.sand] = (i, u, v) => {
    const w = Math.sin((v * 7 + soft[i] * 1.1 + Math.sin(u * Math.PI * 2) * 0.16) * Math.PI * 2) * 0.5 + 0.5;
    return { c: mix([0.7, 0.53, 0.31], [0.92, 0.77, 0.51], w * 0.4 + grit[i] * 0.35 + soft[i] * 0.3), h: w * 0.5 + grit[i] * 0.2 };
  };
  paint[TEX.sandstone] = (i, _u, v) => {
    const band = Math.sin((v * 5 + soft[i] * 0.5) * Math.PI * 2) * 0.5 + 0.5;
    return { c: mul(mix([0.6, 0.38, 0.21], [0.86, 0.65, 0.4], band * 0.7 + mid[i] * 0.4 - 0.05), 0.85 + grit[i] * 0.2), h: band * 0.6 + mid[i] * 0.4 };
  };
  paint[TEX.snow] = (i) => {
    const h = soft[i] * 0.7 + fine[i] * 0.2;
    return { c: mix([0.8, 0.86, 0.94], [0.98, 0.99, 1], h * 1.1), h, gloss: grit[i] > 0.86 ? 0.9 : 0.15 };
  };
  paint[TEX.snowSide] = (i, u, v) => {
    const drip = 0.62 + mid[Math.floor(u * N)] * 0.3;
    return v > drip ? paint[TEX.snow](i, u, v) : stonePx(i, [0.27, 0.3, 0.34], [0.6, 0.63, 0.67]);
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
  paint[TEX.gloomRock] = (i) => stonePx(i, [0.17, 0.15, 0.22], [0.42, 0.38, 0.49]);
  paint[TEX.lime] = (i, _u, v) => {
    const p = stonePx(i, [0.6, 0.55, 0.45], [0.93, 0.89, 0.79]);
    return { ...p, c: mul(p.c, 0.92 + Math.sin(v * Math.PI * 8 + soft[i] * 5) * 0.05) };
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
  paint[TEX.path] = (i) => {
    const e = step01(0.05, 0.3, small.edge[i]);
    const s = small.id[i] > 0.45 ? e : 0;
    return { c: mix(mix([0.4, 0.31, 0.21], [0.55, 0.45, 0.32], mid[i]), mul([0.62, 0.58, 0.51], 0.75 + small.id[i] * 0.3), s), h: s * 0.7 + mid[i] * 0.3 };
  };
  paint[TEX.bark] = (i, u, v) => barkPx(i, u, v, [0.24, 0.17, 0.11], [0.56, 0.43, 0.3]);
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
    const e = small.edge[i];
    const g = 0.42 + e * 0.24 + small.id[i] * 0.2 + (soft[i] - 0.5) * 0.3;
    return { c: [g, g, g * 0.85], h: e * 0.6 + small.id[i] * 0.4, tint: 1 };
  };
  paint[TEX.needle] = (i, u, v) => {
    const s = fine[(Math.floor(u * N) + Math.floor(((v * 0.3 + u * 0.4) % 1) * N) * N) % (N * N)];
    const g = 0.22 + s * 0.8;
    return { c: [g, g, g], h: s, tint: 1 };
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

  paint[TEX.ore] = (i) => {
    // Pepitas grandes e lisas presas na rocha, com um anel escuro em volta.
    const p = stonePx(i, [0.3, 0.31, 0.34], [0.58, 0.58, 0.6]);
    const e = big.id[i] > 0.46 ? big.edge[i] : 0;
    const nug = step01(0.16, 0.22, e);
    if (nug > 0.5) return { c: mul([1, 1, 1], 0.7 + small.id[i] * 0.45), h: 0.7 + e * 0.6, tint: 1, gloss: 1, glow: 0.2 };
    return { ...p, c: mul(p.c, 1 - step01(0.06, 0.16, e) * 0.6) };
  };
  paint[TEX.cap] = (i) => {
    const dot = step01(0.2, 0.36, small.id[i] > 0.62 ? small.edge[i] : 0);
    return { c: mul([1, 1, 1], 0.5 + soft[i] * 0.25 + dot * 0.4), h: 0.4 + dot * 0.5, tint: 1, glow: 0.22 + dot * 0.6 };
  };
  paint[TEX.moss] = (i) => {
    const p = grassPx(i);
    return { ...p, c: mul(p.c, 0.7 + soft[i] * 0.4) };
  };

  const a = new Uint8Array(N * N * 4 * TEX_COUNT);
  const r = new Uint8Array(N * N * 4 * TEX_COUNT);
  const height = new Float32Array(N * N);
  for (let layer = 0; layer < TEX_COUNT; layer++) {
    const base = layer * N * N * 4;
    for (let i = 0; i < N * N; i++) {
      const p = paint[layer](i, (i % N) / N, Math.floor(i / N) / N);
      height[i] = p.h;
      const ao = 0.8 + clamp(p.h, 0, 1) * 0.2;
      const o = base + i * 4;
      for (let k = 0; k < 3; k++) a[o + k] = clamp(p.c[k] * ao, 0, 1) * 255;
      a[o + 3] = (p.tint ?? 0) * 255;
      r[o + 2] = clamp(p.gloss ?? 0, 0, 1) * 255;
      r[o + 3] = clamp(p.glow ?? 0, 0, 1) * 255;
    }
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const at = (dx: number, dy: number) => height[((x + dx + N) % N) + ((y + dy + N) % N) * N];
        const o = base + (x + y * N) * 4;
        r[o] = clamp(0.5 + (at(-1, 0) - at(1, 0)) * 1.15, 0, 1) * 255;
        r[o + 1] = clamp(0.5 + (at(0, -1) - at(0, 1)) * 1.15, 0, 1) * 255;
      }
    }
  }
  const albedo = arrayTexture(a, N, TEX_COUNT, aniso, true);
  const relief = arrayTexture(r, N, TEX_COUNT, 1, false);
  return {
    albedo,
    relief,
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

export const SPRITE = { leaf: 0, needle: 1, grass: 2, tall: 3, fern: 4, poppy: 5, daisy: 6, reed: 7, dry: 8, wheat: 9, thorn: 10, bell: 11 } as const;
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
      grad.addColorStop(0, shade(c, m * 0.5));
      grad.addColorStop(1, shade(c, m * 1.12));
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
  draw[SPRITE.leaf] = () => {
    for (let i = 0; i < 150; i++) {
      const a = rnd() * 6.3;
      const d = Math.sqrt(rnd()) * 52;
      const m = 0.5 + (i / 150) * 0.5;
      leaf(N / 2 + Math.cos(a) * d, N / 2 + Math.sin(a) * d, 7 + rnd() * 6, rnd() * 6.3, shade([1, 1, 0.86], m * (0.85 + rnd() * 0.3)));
    }
  };
  draw[SPRITE.needle] = () => {
    for (let k = 0; k < 15; k++) {
      const a = rnd() * 6.3;
      const d = rnd() * 30;
      const x = N / 2 + Math.cos(a) * d;
      const y = N / 2 + Math.sin(a) * d;
      const dir = rnd() * 6.3;
      for (let i = 0; i < 24; i++) {
        const t = i * 1.5;
        const side = i % 2 ? 0.75 : -0.75;
        g.strokeStyle = shade([0.95, 1, 0.92], 0.42 + rnd() * 0.55);
        g.lineWidth = 2.3;
        g.beginPath();
        g.moveTo(x + Math.cos(dir) * t, y + Math.sin(dir) * t);
        g.lineTo(x + Math.cos(dir) * t + Math.cos(dir + side) * 12, y + Math.sin(dir) * t + Math.sin(dir + side) * 12);
        g.stroke();
      }
    }
  };
  draw[SPRITE.grass] = () => blades(40, 0.72, 3, [1, 1, 0.82]);
  draw[SPRITE.tall] = () => blades(34, 1, 3, [1, 1, 0.78], 34);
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
  const data = new Uint8Array(s * s * 4);
  for (let i = 0; i < s * s; i++) {
    data[i * 4] = a[i] * 255;
    data[i * 4 + 1] = b[i] * 255;
    data[i * 4 + 2] = tileMix(a, b, i) * 255;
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

function tileMix(a: Field, b: Field, i: number) {
  return a[i] * 0.6 + b[(i * 7) % b.length] * 0.4;
}
