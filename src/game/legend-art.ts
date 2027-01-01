import type { Stage, Ink, V } from "./legend-stage";
import type { Mob } from "./horde";
export const { sin, cos, PI, hypot, min, max, abs } = Math;
export const tau = PI * 2,
  sides = [-1, 1],
  O: V = [0, 0, 0];
export const sat = (x: number) => min(1, max(0, x));
export const ease = (x: number) => 1 - (1 - sat(x)) ** 3;
export const fade = (u: number, edge = 0.78) => sat((1 - u) / (1 - edge));
export const add = (a: V, x: number, y = 0, z = 0): V => [a[0] + x, a[1] + y, a[2] + z];
export const mix = (a: V, b: V, k: number): V => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
export const around = (p: V, a: number, r: number, y = 0): V => add(p, r * cos(a), y, r * sin(a));
export const path = (n: number, at: (k: number) => V) => Array.from({ length: n + 1 }, (_, i) => at(i / n));
export const dist = (a: V, b: V = O) => hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export function byRange(s: Stage, r: number, at = s.rider) {
  return s.near(r, at).sort((a, b) => dist(s.pos(a), at) - dist(s.pos(b), at) || a.id - b.id);
}
export function pick(list: Mob[], i: number) {
  return list[i % list.length] as Mob | undefined;
}
export function flare(g: Ink, c: V, r: number, color: number, k = 1) {
  g.glow(c, r * 1.2, color, k * 0.85);
  g.line(add(c, -r), add(c, r), 0.05 * r, color, k);
  g.line(add(c, 0, -0.48 * r), add(c, 0, 0.48 * r), 0.065 * r, 0xfffcef, k);
}
export function chips(g: Ink, p: V, u: number, color: number, n = 18, r = 4, h = 2) {
  for (let i = 0; i < (g.low ? n * 0.6 : n); i++) {
    const a = i * 2.4,
      b = (0.62 + 0.35 * sin(i * 19)) * r;
    const q = around(p, a, b * ease(u), h * 4 * u * (1 - u) * (0.68 + 0.32 * cos(i * 41)));
    g.shard(q, add(q, 0.24 * cos(a), 0.28 * cos(9 * u + i), 0.24 * sin(a)), 0.05 + 0.07 * (i % 3), color, fade(u, 0.42));
  }
}
export function arc(g: Ink, a: V, b: V, hue: number, t: number, w = 0.08) {
  const n = g.low ? 7 : 13,
    seed = Math.floor(t * 23) * 47;
  const q = path(n, (k) => {
    const amp = sin(k * PI) * 0.31,
      i = k * n;
    return add(mix(a, b, k), amp * sin(i * 91 + seed), amp * cos(i * 37 + seed), amp * sin(i * 13 + seed));
  });
  g.path(q, w * 3, hue, 0.48);
  g.path(q, w, 0xf9ffff);
  if (!g.low)
    for (let i = 3; i < n - 3; i += 4) g.path([q[i], add(q[i + 1], 0.35, -0.3), add(q[i + 1], 0.55, 0.2, 0.34)], w * 0.54, hue, 0.72);
}
/** Braços de uma rachadura, com pontas independentes e detritos que caem. */
export function faults(g: Ink, p: V, u: number, color: number, length: number, n = 7) {
  for (let i = 0; i < n; i++) {
    const a = (i * tau) / n;
    let prev = add(p, 0, 0.08);
    for (let j = 1; j <= 5; j++) {
      const b = around(p, a + sin(j * 18 + i * 4) * 0.135, (length * ease(u * 2.5) * j) / 5, 0.08);
      g.line(prev, b, (6 - j) * 0.048, color, fade(u, 0.45));
      g.shard(prev, b, 0.24 * (1 - j / 6) * sin(u * PI), 0x412c35, fade(u));
      prev = b;
    }
  }
}
export function crescent(g: Ink, c: V, u: number, r: number, hue: number, tilt: number) {
  const a = path(g.low ? 10 : 20, (k) => {
    const angle = (k - 0.5) * 3.6 + u * 2.4 - 1.2;
    return add(c, r * sin(angle), r * tilt * sin(angle), r * cos(angle));
  });
  const f = fade(u, 0.44);
  for (let i = 1; i < a.length; i++) g.tri(a[i - 1], a[i], mix(c, a[i], 0.5), hue, f * 0.48);
  g.path(a, 0.23, hue, f);
  g.path(a, 0.055, 0xfff9ed, f);
}
export function flame(g: Ink, a: V, b: V, t: number, r: number) {
  const tip = add(b, 0, 0.1);
  g.line(a, tip, 0.36, 0xff9d39, 0.88);
  for (let i = 0; i < (g.low ? 9 : 17); i++) {
    const u = (i / 17 + t * 1.8) % 1,
      c = around(mix(a, tip, u), i * 2.4 + u * 2, u * r * 0.38, 0.2 * sin(u * 9));
    g.shard(
      c,
      add(mix(a, tip, min(1, u + 0.24)), 0, u * r * 0.72),
      (0.18 + 0.7 * u) * r * 0.58,
      i % 3 ? 0xff5513 : 0xffe079,
      fade(u, 0.69) * 0.82,
    );
    g.glow(c, (0.31 + u * 0.8) * r, 0xff4a12, 0.56);
  }
}
export function rune(g: Ink, c: V, a: number, r: number, hue: number, k: number) {
  const q = (x: number, y: number) => add(c, x * r * cos(a), y * r, x * r * sin(a));
  g.path([q(0, -1), q(-0.56, 0), q(0, 1), q(0.56, 0), q(0, -1)], 0.065, hue, k);
  g.line(q(0, 1.22), q(0, -1.22), 0.05, 0xfffbe8, k);
  for (const j of sides) g.line(q(0.33 * j, 0.66), q(0.78 * j, 0.97), 0.055, hue, k);
}
export function flashHit(s: Stage, t: number, q: V, hue: number, r = 1.4) {
  s.draw(t, t + 0.33, (g, u) => flare(g, q, r * (0.42 + ease(u)), hue, fade(u, 0.12)));
}
