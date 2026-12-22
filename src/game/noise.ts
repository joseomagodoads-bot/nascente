/** Ruído determinístico: a mesma seed devolve sempre o mesmo mundo. */
export function h32(a: number, b: number, c: number): number {
  let n = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 1442695041);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return (n ^ (n >>> 16)) >>> 0;
}

export function hash01(a: number, b: number, c: number): number {
  return h32(a, b, c) / 4294967296;
}

export function smooth(x: number, z: number, seed: number): number {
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

export function fbm(x: number, z: number, seed: number): number {
  return (
    smooth(x, z, seed) * 0.62 +
    smooth(x * 2.05, z * 2.05, seed + 17) * 0.28 +
    smooth(x * 4.1, z * 4.1, seed + 41) * 0.1
  );
}

/** Crista afiada: 1 no alto da serra, 0 no fundo do vale. */
export function ridge(x: number, z: number, seed: number): number {
  const a = 1 - Math.abs(smooth(x, z, seed) * 2 - 1);
  const b = 1 - Math.abs(smooth(x * 2.1, z * 2.1, seed + 13) * 2 - 1);
  return a * a * 0.72 + b * b * a * 0.28;
}

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function step01(lo: number, hi: number, v: number): number {
  const t = clamp((v - lo) / (hi - lo), 0, 1);
  return t * t * (3 - 2 * t);
}

export function rng(seed: number): () => number {
  let i = 0;
  return () => hash01(seed, i++, 9173);
}
