import { Clay } from "@/game/rites/clay";
import { BONE, DOWN, FLESH, FLUID, LIGHT, SCALE } from "@/game/rites/matter";
import { into, lerp, look, out, put, rnd, smooth, spring, type Rite } from "@/game/rites/stage";
import { Sculpt } from "@/game/sculpt";

/** As Três Mães: três cabeças do tamanho de barcos saem do lodo na beira da arena e disputam quem morde primeiro. */
const SKIN = 0x4a6a34, PALE = 0xc8c890, MUD = 0x2e2a1c, GLOW = 0xd8ff5a;

function head() {
  const c = new Clay(0.3), s = new Sculpt();
  c.ball([0, 0.5, -0.6], [1.35, 1, 1.6], SKIN, SCALE).limb([0, 0.45, 0.4], [0, 0.35, 3], 1.05, 0.66, SKIN, SCALE).ball([0, 0.42, 3.5], [0.82, 0.42, 0.6], 0x5a7a3c, SCALE).ball([0, -0.35, 1.8], [0.85, 0.35, 2], PALE, FLESH, { cut: true, k: 0.1 });
  c.both((d) => { c.ball([d * 0.8, 1.15, 0.35], [0.42, 0.36, 0.5], 0x3a5528, SCALE).ball([d * 0.98, 1.2, 0.6], 0.26, 0x101408, SCALE, { cut: true, k: 0.08 }).limb([d * 0.85, 1.3, -0.4], [d * 1.7, 2.3, -2], 0.34, 0.06, PALE, BONE, { k: 0.15 }).ball([d * 0.34, 0.75, 3.75], [0.13, 0.1, 0.16], 0x101408, SCALE, { cut: true, k: 0.05 }); });
  c.into(s, 52);
  for (const d of [-1, 1]) { s.ball([d * 0.94, 1.18, 0.56], 0.21, GLOW, LIGHT); for (let i = 0; i < 9; i++) s.cone([d * (0.82 - i * 0.035), 0.05, 0.6 + i * 0.36], 0.13, i === 6 || i === 1 ? 1.05 : 0.5, PALE, BONE, 0, [Math.PI, 0, d * 0.12]); }
  // Barba e cabelo de alga, e a leque da nuca.
  for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * 2.4; s.tube([[Math.sin(a) * 1, 1.1, -1.4], [Math.sin(a) * 2, 1.2 + Math.cos(a) * 1.3, -2], [Math.sin(a) * 2.6, 1.3 + Math.cos(a) * 2.1, -2.8]], [0.16, 0.42, 0.02], i % 2 ? 0xb04a5a : 0x7a2a44, FLESH, 0, { segs: 6, flat: 0.22 }); }
  for (let i = 0; i < 12; i++) { const x = (i % 2 ? 1 : -1) * (0.75 + (i % 3) * 0.12), z = -0.8 + i * 0.32; s.tube([[x, -0.2, z], [x * 1.1, -1, z - 0.1], [x, -1.7 - (i % 4) * 0.3, z - 0.35]], [0.08, 0.1, 0.01], 0x3a5a2a, DOWN, 0, { segs: 5, flat: 0.4 }); }
  return s.build(false);
}
function jaw() { const s = new Sculpt(); const c = new Clay(0.25); c.limb([0, -0.45, -0.6], [0, -0.62, 3], 0.85, 0.45, 0x5a7a3c, SCALE).ball([0, -0.12, 1.6], [0.62, 0.32, 1.9], 0x8a2a40, FLESH, { cut: true, k: 0.12 }); c.into(s, 36); for (const d of [-1, 1]) for (let i = 0; i < 8; i++) s.cone([d * (0.72 - i * 0.04), -0.42, 0.5 + i * 0.35], 0.12, i % 3 ? 0.42 : 0.72, PALE, BONE); s.tube([[0, -0.45, 0], [0, -0.25, 1.6], [0, -0.3, 2.8], [0.25, -0.1, 3.6]], [0.3, 0.26, 0.16, 0.02], 0xc04a6a, FLESH, 0, { segs: 7, flat: 0.4 }); return s.build(false); }
/** Anel de pescoço, com crista. Cresce em +z. */
function ringOf() { const s = new Sculpt(); s.grid(7, 16, (r, c) => { const a = (c / 16) * Math.PI * 2, q = [0.86, 1, 1.03, 1, 0.94, 0.88, 0.84][r]; return [Math.sin(a) * q, Math.cos(a) * q * 0.94, r * 0.19 - 0.1]; }, true, (_x, y, _z, o) => { o.set(y < -0.45 ? PALE : SKIN); }, SCALE, 0, true); s.cone([0, 0.85, 0.3], 0.2, 0.85, 0xb04a5a, FLESH, 0, [-0.7, 0, 0], 0.35); for (const d of [-1, 1]) s.ball([d * 0.88, 0.35, 0.4], 0.12, GLOW, LIGHT, 0, [0, 0, 0], true); return s.build(false); }
/** Poça de onde o pescoço sai. */
function mire() { const s = new Sculpt(); s.grid(6, 40, (r, c) => { const a = (c / 40) * Math.PI * 2, k = (r / 5) * (2.7 + Math.sin(a * 5) * 0.3); return [Math.sin(a) * k, 0.14 + Math.sin(r * 2.1) * 0.1, Math.cos(a) * k]; }, true, MUD, FLUID, 0, true); for (let i = 0; i < 9; i++) s.ball([Math.sin(i * 2.4) * 1.9, 0.18, Math.cos(i * 2.4) * 1.9], [0.3, 0.22, 0.3], 0x5a6a2a, FLUID, 0, [0, 0, 0], true); return s.build(false); }
function glob() { const s = new Sculpt(); s.ball([0, 0, 0], [0.32, 0.26, 0.3], MUD, FLUID, 0, [0, 0, 0], true); s.ball([0.16, 0.14, 0], 0.15, 0x9ac83a, FLUID, 0, [0, 0, 0], true); return s.build(false); }

export const bossPantano: Rite = {
  parts: { head, jaw, neck: ringOf, mire, glob },
  *play(s) {
    s.fx.wide(0.85, 7.2);
    const R = s.reach, N = 22, ease = new Array<number>(3).fill(0);
    const mums = [0, 1, 2].map((i) => { const a = Math.PI + (i - 1) * 1.35, g = s.group(), top = s.part("head", g), low = s.part("jaw", g), neck = s.swarm("neck", N), pit = s.part("mire"); pit.position.set(Math.sin(a) * (R - 1), 0, Math.cos(a) * (R - 1)); pit.scale.setScalar(0.001); return { a, g, top, low, neck, pit, bx: Math.sin(a) * (R - 1), bz: Math.cos(a) * (R - 1), x: 0, y: 0, z: 0, tx: 0, tz: 0, gape: 0, up: 0, aim: 0 }; });
    // Cada quadro: do poço até a nuca, uma curva em S com os anéis por cima.
    s.each((dt) => mums.forEach((m, i) => {
      ease[i] += dt;
      const sway = Math.sin(ease[i] * 1.8 + i * 2) * 0.8, l = Math.hypot(m.bx, m.bz), nx = -m.bx / l, nz = -m.bz / l;
      const rest = { x: m.bx + nx * 2.4 + nz * sway, y: lerp(-5, 7.4, m.up) + Math.sin(ease[i] * 2.3 + i) * 0.3, z: m.bz + nz * 2.4 - nx * sway };
      const hx = lerp(rest.x, m.tx, m.aim), hz = lerp(rest.z, m.tz, m.aim), hy = lerp(rest.y, 1.1, Math.min(1, m.aim * 2.2));
      const yaw = Math.atan2(s.hero.x - hx, s.hero.z - hz), face = m.aim > 0.02 ? Math.atan2(m.tx - m.bx, m.tz - m.bz) : yaw;
      m.g.position.set(hx, hy, hz); m.g.rotation.set(0, face, 0); m.g.rotateX(lerp(0.45, 0.02, Math.min(1, m.aim * 3))); m.g.scale.setScalar(1.35);
      m.low.rotation.x = m.gape * 0.75; m.top.rotation.x = -m.gape * 0.35;
      let px = m.bx, py = -1, pz = m.bz;
      const cy = lerp(9.5, 3.4, Math.min(1, m.aim * 1.5)) * m.up;
      for (let k = 0; k < N; k++) { const u = (k + 1) / N, q = 1 - u, bx = Math.sin(face) * 1.5, bz = Math.cos(face) * 1.5, x = q * q * m.bx + 2 * q * u * (m.bx + nx * 0.5) + u * u * (hx - bx), y = q * q * -1 + 2 * q * u * cy + u * u * (hy + 0.7), z = q * q * m.bz + 2 * q * u * (m.bz + nz * 0.5) + u * u * (hz - bz), dx = x - px, dy = y - py, dz = z - pz, d = Math.hypot(dx, dy, dz) || 1; put(m.neck, k, px, py, pz, [lerp(1.5, 1.15, u) * m.up, lerp(1.5, 1.15, u) * m.up, d * 1.05], -Math.asin(dy / d), Math.atan2(dx, dz), 0); px = x; py = y; pz = z; }
    }));
    for (const [i, m] of mums.entries()) s.also((function* () { yield i * 0.22; s.quake(0.4); s.spill("glob", 22, { x: m.bx, z: m.bz, r: 1.6, v: 5, up: 11, size: 1.3 }); yield* s.go(0.75, (u) => { m.up = spring(u); const k = Math.max(0.001, out(u * 1.6)); m.pit.scale.set(k, 1, k); }); })());
    yield 0.85;
    const bite = function* (i: number, wait: number, m0: number) {
      const m = mums[i], h = s.hero, a = Math.atan2(h.x - m.bx, h.z - m.bz), len = Math.min(R * 2 - 3, Math.hypot(h.x - m.bx, h.z - m.bz) + 5);
      m.tx = m.bx; m.tz = m.bz; s.lane(m.bx, m.bz, a, len, 3.6, m0, wait, { dur: 0.35 });
      // Recua, abre a boca, e vai.
      yield* s.go(wait - 0.1, (u) => { m.gape = smooth(u * 1.4); m.aim = -0.1 * Math.sin(Math.min(1, u) * Math.PI * 0.5); look(m.top, { heat: u * 0.3 }); });
      m.tx = m.bx + Math.sin(a) * (len - 3); m.tz = m.bz + Math.cos(a) * (len - 3);
      yield* s.go(0.24, (u) => { m.aim = out(u); m.gape = 1 - into(u); if (Math.random() < 0.6) s.dust(lerp(m.bx, m.tx, m.aim), lerp(m.bz, m.tz, m.aim), 1.6, MUD, 2); });
      s.quake(0.55, 0.03); s.spill("glob", 16, { x: m.tx, z: m.tz, r: 1.2, v: 7, up: 7 }); look(m.top, { heat: 0 });
      yield 0.18; yield* s.go(0.55, (u) => { m.aim = 1 - smooth(u); });
    };
    for (const i of [0, 2, 1]) { s.also(bite(i, 1.05, 1.15)); yield 0.82; }
    yield 0.3;
    // As três na mesma presa.
    for (const i of [0, 1, 2]) s.also(bite(i, 1.25, 1.3)); yield 1.5;
    s.quake(0.9, 0.08); s.fx.impact(s.world(s.hero.x, 1, s.hero.z), s.pal, 0.07);
    yield 0.6;
    // Frustradas, cospem o lodo inteiro.
    const spots = Array.from({ length: 6 }, (_, k) => { const h = s.hero, a = k * 1.047 + 0.5, d = k ? rnd(3.2, 7) : 0; const x = h.x + Math.sin(a) * d, z = h.z + Math.cos(a) * d; s.mark(x, z, 2.1, 0.9, 1.05 + k * 0.05); return { x, z, k }; });
    const spit = s.swarm("glob", 6);
    yield* s.go(1.35, (u) => { const t = u * 1.35; mums.forEach((m) => { m.gape = Math.sin(Math.min(1, t * 1.2) * Math.PI); }); spots.forEach((q, i) => { const m = mums[i % 3], v = (t - 0.35) / (0.7 + q.k * 0.05); put(spit, i, lerp(m.g.position.x, q.x, v), v > 0 && v < 1 ? lerp(m.g.position.y, 0, v) + Math.sin(v * Math.PI) * 4 : -9, lerp(m.g.position.z, q.z, v), v > 0 && v < 1 ? 4 : 0, v * 5, i, 0); if (v >= 1 && q.k >= 0) { q.k = -9; s.spill("glob", 9, { x: q.x, z: q.z, v: 5, up: 6 }); s.dust(q.x, q.z, 1.7, 0x9ac83a, 4); } }); });
    yield* s.go(0.8, (u) => { for (const m of mums) { m.up = 1 - into(u); const k = Math.max(0.001, 1 - into(u)); m.pit.scale.set(k, 1, k); if (u > 0.95) m.neck.visible = m.g.visible = false; } });
  },
};
