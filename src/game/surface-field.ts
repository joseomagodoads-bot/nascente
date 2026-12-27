/**
 * Detalhes em escala de milímetros, independentes da malha de blocos.
 * R/G = normal tangente, B = variação de refletância e oclusão local,
 * A = altitude, comum à paralaxe, ao sombreado e ao desgaste nas arestas.
 * Todo o campo é periódico. Não contém luz direcional pré-pintada.
 */
export const FIELD = { turf: 0, earth: 1, rock: 2, grain: 3, road: 4, wall: 5, sand: 6 } as const;
export const FIELD_COUNT = Object.keys(FIELD).length;
const sat = (x: number) => Math.max(0, Math.min(x, 1));
const smooth = (x: number) => x * x * (3 - 2 * x);
const byte = (x: number) => Math.round(255 * sat(x));
function hash(x: number, y: number, seed: number) {
  let h = Math.imul(x, 0x57bb21e5) ^ Math.imul(y, 0x311da015) ^ seed;
  h = Math.imul(h ^ (h >>> 16), 0x21f0aaad);
  h = Math.imul(h ^ (h >>> 15), 0x735a2d97);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

function relief(n: number, seed: number, freq: number, octaves: number, vertical = freq) {
  const result = new Float32Array(n * n);
  const rowA = new Float32Array(n + 1), rowB = new Float32Array(n + 1);
  for (let o = 0; o < octaves; ++o) {
    const w = freq << o, h = vertical << o, amp = 0.58 ** o;
    if (w > n || h > n) break;
    let prev = -1;
    for (let y = 0; y < n; y++) {
      const v = y * h / n, j = Math.floor(v), dy = smooth(v - j);
      if (prev !== j) {
        prev = j;
        for (let i = 0; i <= w; ++i) {
          rowA[i] = hash(i % w, j, seed + o * 37) - 0.5;
          rowB[i] = hash(i % w, (j + 1) % h, seed + o * 37) - 0.5;
        }
      }
      for (let x = 0; x < n; ++x) {
        const u = x * w / n, i = Math.floor(u), dx = smooth(u - i);
        const lo = rowA[i] + dx * (rowA[i + 1] - rowA[i]);
        const hi = rowB[i] + dx * (rowB[i + 1] - rowB[i]);
        result[y * n + x] += (lo + dy * (hi - lo)) * amp;
      }
    }
  }
  return result;
}

// A camada superior é construída por deposição. Cada lâmina curva deixa uma
// nervura, cada seixo entalha o solo, e os menores preenchem os intervalos.
function deposits(n: number, h: Float32Array, tone: Float32Array, lawn: boolean) {
  let seed = lawn ? 9428 : 9871;
  const rand = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
  const count = lawn ? 45500 : 6400;
  const size = n / 1024, wrap = n - 1;
  for (let i = 0; i < count; i++) {
    const x = rand() * n, y = rand() * n;
    const a = rand() * 6.2831853 + (lawn ? Math.sin(y * 12.56637 / n) : 0);
    const dx = Math.cos(a), dy = Math.sin(a);
    const len = size * (lawn ? 4 + rand() * 14 : 1.2 + 15 * rand() ** 4);
    const width = Math.max(0.52, lawn ? size * (0.55 + 1.3 * rand()) : len * (0.46 + 0.38 * rand()));
    const bend = (rand() - 0.5) * width, pale = rand(), lift = rand();
    const rw = Math.abs(dx) * len + Math.abs(dy) * (width + Math.abs(bend));
    const rh = Math.abs(dy) * len + Math.abs(dx) * (width + Math.abs(bend));
    const center = ((y | 0) * n + (x | 0));
    const base = h[center], pigment = tone[center] * 0.45 + pale * 0.37 + 0.11;
    for (let py = Math.ceil(y - rh); py <= y + rh; ++py) {
      for (let px = Math.ceil(x - rw); px <= x + rw; ++px) {
        const t = ((px - x) * dx + (py - y) * dy) / len;
        if (Math.abs(t) > 1) continue;
        const v = ((py - y) * dx - (px - x) * dy - bend * (1 - t * t)) / width;
        const r = 1 - t * t - v * v;
        if (r <= 0) continue;
        const k = (px & wrap) + (py & wrap) * n;
        const flake = hash(px & wrap, py & wrap, 70);
        const hill = Math.sqrt(r);
        const z = base + (lawn ? 0.024 + lift * 0.036 + hill * 0.024 : (0.04 + 0.12 * lift) * hill - 0.026);
        if (lawn && h[k] > z) continue;
        const mix = sat(r * 6);
        const c = pigment + (lawn ? t * 0.055 + 0.13 * sat(1 - 5 * Math.abs(v)) : hill * 0.24 - 0.13 + flake * 0.09);
        h[k] += (z - h[k]) * mix;
        tone[k] += (c - tone[k]) * mix;
      }
    }
  }
}

function layer(n: number, kind: number, result: Uint8Array, offset: number) {
  const seed = 5078 + kind * 357;
  const wood = kind === FIELD.grain;
  const large = relief(n, seed, 5, 6);
  const fine = relief(n, seed + 19, wood ? 89 : 47, 6, wood ? 5 : 47);
  const veins = relief(n, seed + 482, wood ? 31 : 14, 6, wood ? 4 : 23);
  const height = new Float32Array(n * n), tone = new Float32Array(n * n);
  const wall = kind === FIELD.wall;
  for (let y = 0, i = 0; y < n; y++) {
    const v = y / n;
    for (let x = 0; x < n; x++, i++) {
      const u = x / n;
      const a = large[i], b = veins[i], c = fine[i], g = hash(x, y, seed + 701) - 0.5;
      let z = 0.5 + a * 0.19 + b * 0.10 + c * 0.07 + g * 0.024;
      let l = 0.49 + a * 0.16 + b * 0.13 + c * 0.20 + g * 0.14;
      if (kind === FIELD.road || wall) {
        // Juntas desencontradas, com origem e largura próprias para cada fiada.
        const rows = wall ? 9 : 12;
        const py = v * rows + a * 0.055 + b * 0.048 + c * 0.044;
        const row = Math.floor(py), j = (row + rows) % rows;
        const cols = (wall ? 4 : 8) + Math.floor(hash(1, j, seed) * 3);
        const px = u * cols + hash(2, j, seed) + b * 0.068 + c * 0.034;
        const col = Math.floor(px), k = (col + cols) % cols;
        const id = hash(k, j, seed + 98);
        const rx = Math.abs(px - col - 0.5), ry = Math.abs(py - row - 0.5);
        const dx = (0.5 - rx) * rows / cols, dy = 0.5 - ry;
        const rounding = 0.055 + id * 0.095;
        const edge = Math.min(dx, dy) - Math.max(0, rounding - Math.abs(dx - dy)) ** 2 / (4 * rounding);
        const gap = 0.021 + 0.024 * hash(k, j, seed + 41) + 0.015 * g;
        const rise = smooth(sat((edge - gap * 0.26) / (gap + 0.079)));
        const step = 0.38 + 0.19 * id + 0.048 * (1 - 2 * (rx * rx + ry * ry));
        const chip = sat((-0.34 - c) * 4.1) * sat((0.23 - edge) * 6);
        z = 0.17 + (step - chip * 0.16) * rise + a * 0.06 + b * 0.062 + c * 0.109 + g * 0.018;
        l = 0.27 + (0.15 + id * 0.22 - chip * 0.11) * rise + a * 0.09 + b * 0.09 + c * 0.19 + g * 0.12;
      } else if (kind === FIELD.rock) {
        // Frentes minerais dobradas e interseções com fraturas de outra idade.
        const p = v * 8 + u * 3 + a * 1.62 + b * 0.22 + c * 0.072;
        const q = u * 5 - v * 2 + a * 0.64 + b * 0.36 + c * 0.055;
        const d = Math.abs(p - Math.round(p)), f = Math.abs(q - Math.round(q));
        const crack = Math.max(sat(1 - d * 14) * sat(a + 0.78), sat(1 - f * 28) * sat(b * 1.6 + 0.42));
        const quartz = sat(1 - Math.abs(d - 0.09) * 50) * sat(c + 0.46);
        z += 0.17 * d + 0.10 * b - 0.19 * crack + c * 0.046;
        l += 0.12 * d + 0.14 * quartz - 0.31 * crack - 0.04;
      } else if (wood) {
        const p = 58 * u + a * 2.9 + b * 1.64 + c * 0.33;
        const fissure = sat(1 - Math.abs(p - Math.round(p)) * 5.4) * sat(0.65 + c);
        const strip = Math.abs(b) + 0.26 * c;
        z = 0.38 + strip * 0.44 - fissure * 0.16 + c * 0.088 + g * 0.013;
        l = 0.42 + strip * 0.34 - fissure * 0.25 + c * 0.16 + g * 0.063;
      } else if (kind === FIELD.sand) {
        const crest = Math.sin(6.2831853 * (u * 2 + v * 18 + a * 1.7 + b * 0.17));
        z = 0.50 + a * 0.16 + crest * 0.066 + c * 0.033 + g * 0.026;
        l = 0.50 + a * 0.071 + crest * 0.036 + c * 0.11 + g * 0.21;
      } else if (kind === FIELD.turf) {
        z -= 0.12;
        l -= 0.053;
      }
      height[i] = z;
      tone[i] = l;
    }
  }
  if (kind === FIELD.turf || kind === FIELD.earth) deposits(n, height, tone, kind === FIELD.turf);
  const wrap = n - 1, strength = n * [0.0045, 0.011, 0.010, 0.006, 0.008, 0.009, 0.007][kind];
  const step = Math.max(1, n >> 8);
  for (let y = 0, i = 0; y < n; ++y) {
    const above = ((y - 1) & wrap) * n, below = ((y + 1) & wrap) * n;
    for (let x = 0; x < n; ++x, ++i) {
      const l = height[y * n + ((x - 1) & wrap)], r = height[y * n + ((x + 1) & wrap)];
      const u = height[above + x], d = height[below + x];
      const nx = (l - r) * strength, ny = (u - d) * strength;
      const inv = 0.5 / Math.sqrt(1 + nx * nx + ny * ny);
      const hollows = (height[n * ((y - step) & wrap) + x] + height[n * ((y + step) & wrap) + x] +
        height[y * n + ((x - step) & wrap)] + height[y * n + ((x + step) & wrap)]) * 0.25 - height[i];
      const j = offset + i * 4;
      result[j] = byte(0.5 + nx * inv);
      result[j + 1] = byte(0.5 + ny * inv);
      result[j + 2] = byte(tone[i] - 0.54 * Math.max(0, hollows));
      result[j + 3] = byte(height[i]);
    }
  }
}

export function makeSurfaceField(size: number) {
  if (![128, 256, 512, 1024, 2048].includes(size)) throw new RangeError("Tamanho de material inválido");
  const field = new Uint8Array(size * size * 4 * FIELD_COUNT);
  for (let kind = 0; kind < FIELD_COUNT; ++kind) layer(size, kind, field, kind * size * size * 4);
  return field;
}
