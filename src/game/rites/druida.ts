import { Clay } from "@/game/rites/clay";
import { DOWN, LIGHT, WOOD } from "@/game/rites/matter";
import { clamp, into, lerp, look, out, put, rnd, spring, type Rite } from "@/game/rites/stage";
import { Sculpt, type Vec3 } from "@/game/sculpt";

/** Árvore do Mundo: a semente cai, as raízes atravessam o campo e o tronco levanta o inimigo dentro da copa. */
const BARK = 0x5a4028, MOSS = 0x6a8a3a, BACK = -3.4;

function seed() { const s = new Sculpt(); s.loft([[-0.7, 0.03, 0.03], [-0.4, 0.42, 0.36], [0.1, 0.5, 0.44], [0.45, 0.4, 0.36]], 0xb07a3a, WOOD, 0, { segs: 14, steps: 4 }); s.loft([[0.3, 0.5, 0.46], [0.55, 0.52, 0.48], [0.8, 0.12, 0.1], [1.05, 0.06, 0.06]], 0x5a3a1c, WOOD, 0, { segs: 14, steps: 3 }); for (const x of [-1, 1]) s.tube([[0, 1, 0], [x * 0.3, 1.3, 0], [x * 0.75, 1.35, 0.1]], [0.05, 0.16, 0.02], 0xa0f060, LIGHT, 0, { segs: 6, flat: 0.3 }); return s.build(false); }
const LIMBS: Vec3[][] = [];
function trunk() {
  const c = new Clay(0.4), s = new Sculpt();
  c.vine([[0, -0.6, 0], [0.25, 2.2, 0], [-0.3, 4.6, 0.1], [0.1, 7, 0]], [1.9, 1.2, 1.02, 0.95], BARK, WOOD);
  // Fios trançados no tronco e contrafortes na base.
  for (let i = 0; i < 5; i++) { const a = i * 1.257; c.vine(Array.from({ length: 6 }, (_, k) => { const u = k / 5, q = lerp(1.7, 0.85, u), b = a + u * 2.6; return [Math.sin(b) * q, u * 7, Math.cos(b) * q] as Vec3; }), [0.5, 0.36, 0.34, 0.32, 0.3, 0.28], i % 2 ? 0x6a4c2e : 0x4a3420, WOOD, { k: 0.18 }); c.vine([[Math.sin(a) * 1, 1.4, Math.cos(a) * 1], [Math.sin(a) * 2.4, 0.3, Math.cos(a) * 2.4], [Math.sin(a + 0.2) * 4, -0.2, Math.cos(a + 0.2) * 4]], [0.6, 0.5, 0.2], 0x4e3822, WOOD); }
  // Uma cara antiga, quase só casca.
  c.both((d) => { c.ball([d * 0.46, 3.7, 1.02], [0.24, 0.17, 0.5], 0x201408, WOOD, { cut: true, k: 0.1, rot: [0, 0, d * 0.35] }).limb([d * 0.15, 4, 1.1], [d * 0.85, 4.25, 0.85], 0.16, 0.12, MOSS, WOOD, { k: 0.12 }); });
  c.limb([0, 3.75, 1.05], [0.02, 3.1, 1.3], 0.16, 0.24, BARK, WOOD, { k: 0.15 }).ball([0, 2.5, 1.15], [0.55, 0.16, 0.5], 0x201408, WOOD, { cut: true, k: 0.1 });
  c.into(s, 62);
  for (const x of [-1, 1]) s.ball([x * 0.46, 3.7, 0.86], [0.13, 0.1, 0.08], 0xd8ff80, LIGHT);
  return s.build(false);
}
function boughs() {
  const s = new Sculpt();
  LIMBS.length = 0;
  for (let i = 0; i < 9; i++) { const a = i * 2.4, k = 3 + (i % 3) * 1.1, y = 8.2 + (i % 4) * 0.8, p: Vec3[] = [[0, 6, 0], [Math.sin(a) * k * 0.4, 7.4, Math.cos(a) * k * 0.4], [Math.sin(a + 0.25) * k, y, Math.cos(a + 0.25) * k], [Math.sin(a + 0.1) * k * 1.4, y + 0.9, Math.cos(a + 0.1) * k * 1.4]]; s.tube(p, [0.5, 0.34, 0.2, 0.05], BARK, WOOD, 0, { segs: 8, steps: 4 }); LIMBS.push(p); }
  return s.build(false);
}
/** Tufo de folhas grandes, em camadas. */
function tuft() { const s = new Sculpt(); for (let i = 0; i < 50; i++) { const y = 1 - (i / 49) * 2, q = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.4, d: Vec3 = [Math.sin(a) * q, y, Math.cos(a) * q], c = i % 5 === 0 ? 0xb8e860 : i % 2 ? 0x4a9a3a : 0x2f7434; s.tube([[d[0] * 0.3, d[1] * 0.3, d[2] * 0.3], [d[0] * 0.8, d[1] * 0.75 + 0.1, d[2] * 0.8], [d[0] * 1.25, d[1] * 0.95 - 0.12, d[2] * 1.25]], [0.12, 0.4, 0.02], c, DOWN, 0, { segs: 5, steps: 2, flat: 0.25 }); } s.ball([0, 0, 0], 0.6, 0x2a5a2c, DOWN, 0, [0, 0, 0], true); return s.build(false); }
/** Raiz-lança: rompe o chão e aponta para o centro. */
function root() { const s = new Sculpt(); s.tube([[0, -1, 1.6], [0, 0.9, 1.5], [0.15, 2.3, 0.7], [0, 3, -0.9]], [0.55, 0.48, 0.34, 0.015], BARK, WOOD, 0, { segs: 9, steps: 5 }); s.tube([[0.4, -0.6, 1.8], [0.55, 1, 1.4], [0, 2, 0.9], [-0.25, 2.8, 0]], [0.2, 0.18, 0.15, 0.02], 0x7a5a36, WOOD, 0, { segs: 6, steps: 5 }); for (let i = 0; i < 5; i++) s.cone([i % 2 ? 0.35 : -0.35, 0.6 + i * 0.4, 1.4 - i * 0.18], 0.1, 0.5, 0xc0a070, WOOD, 0, [0, 0, i % 2 ? -1.1 : 1.1]); return s.build(false); }
/** Fruta de seiva: a lanterna que cai no fim. */
function fruit() { const s = new Sculpt(); s.ball([0, -0.1, 0], [0.55, 0.62, 0.55], 0xffc040, LIGHT); for (let i = 0; i < 6; i++) { const a = i * 1.047; s.tube([[0, 0.55, 0], [Math.sin(a) * 0.5, 0.35, Math.cos(a) * 0.5], [Math.sin(a) * 0.58, -0.25, Math.cos(a) * 0.58]], [0.1, 0.14, 0.01], 0x5a8a2a, DOWN, 0, { segs: 5, flat: 0.5 }); } s.tube([[0, 0.5, 0], [0.05, 1.1, 0]], [0.06], BARK, WOOD); return s.build(false); }
function leaf() { const s = new Sculpt(); s.tube([[0, -0.4, 0], [0.05, 0, 0.06], [0, 0.45, 0]], [0.02, 0.2, 0.01], 0x7ac84a, DOWN, 0, { segs: 6, steps: 3, flat: 0.2 }); return s.build(false); }

export const druida: Rite = {
  parts: { seed, trunk, boughs, tuft, root, fruit, leaf },
  *play(s) {
    s.fx.wide(1, 7.5);
    const nut = s.part("seed");
    yield* s.go(0.5, (u) => { nut.position.set(0, lerp(12, 0.3, into(u)), BACK); nut.rotation.set(0, u * 9, Math.PI + Math.sin(u * 7) * 0.2); nut.scale.setScalar(1.3); });
    nut.visible = false; s.quake(0.4); s.dust(0, BACK, 2, 0x6a5438, 8);
    s.hold = true;
    // As raízes chegam primeiro.
    const n = 14, spikes = s.swarm("root", n), ring = Array.from({ length: n }, (_, i) => ({ a: i * 0.4488, r: i % 2 ? 1.9 : 3.7, k: i % 2 ? 1.1 : 0.8, d: (i % 7) * 0.06 + (i % 2 ? 0.16 : 0) }));
    const dig = (u: number, down = 0) => ring.forEach((p, i) => { const k = spring((u - p.d) / 0.4); put(spikes, i, Math.sin(p.a) * p.r, lerp(-4.2, 0, u > p.d ? k : 0) - down * 5, Math.cos(p.a) * p.r, p.k, 0, p.a, 0); });
    const tree = s.group(), stem = s.part("trunk", tree), arms = s.part("boughs", tree); tree.position.z = BACK; look(arms, { show: 0 });
    let step = -1;
    s.also(s.go(1.7, (u) => { const k = out(u); tree.scale.set(1.1 * (0.35 + 0.65 * k), 1.1 * Math.max(0.01, k), 1.1 * (0.35 + 0.65 * k)); look(stem, { show: 1, heat: 0.45 * (1 - u) }); look(arms, { show: clamp(u * 2 - 0.7), heat: 0.45 * (1 - u) }); }));
    yield* s.go(0.95, (u) => { dig(u); const w = Math.floor(u * 4); if (w !== step && w < 4) { step = w; s.hit(4.8, 0.95, { st: "slow", stT: 4, up: 0.3 }); s.quake(0.4, 0.03); s.dust(rnd(-2, 2), rnd(-2, 2), 2, 0x6a5438, 5); } });
    // Copa: cada tufo abre num galho.
    const m = 46, crown = s.swarm("tuft", m, tree, { wave: 0.05 }), nest = Array.from({ length: m }, (_, i) => { const b = LIMBS[i % 9] ?? [[0, 8, 0], [0, 8, 0], [0, 8, 0], [0, 8, 0]], e = b[2 + (i % 2)], q = i < 18 ? 0.6 : 1.9; return { x: e[0] + rnd(-q, q), y: e[1] + rnd(-0.2, 1.3), z: e[2] + rnd(-q, q), k: rnd(1.1, 1.8), d: rnd(0, 0.5), a: rnd(0, 6) }; });
    const bloom = (u: number) => nest.forEach((p, i) => put(crown, i, p.x, p.y + Math.sin(s.t * 1.8 + i) * 0.07, p.z, Math.max(0, spring((u - p.d) / 0.45)) * p.k * (u > p.d ? 1 : 0), 0, p.a + Math.sin(s.t + i) * 0.05, 0));
    yield* s.go(0.8, (u) => { bloom(u); dig(1); if (Math.random() < 0.15) s.quake(0.15); });
    s.ring.mend(0.12);
    // Um vento verde gira as folhas em volta do inimigo enquanto as frutas enchem.
    const f = 9, lamps = s.swarm("fruit", f), hang = Array.from({ length: f }, (_, i) => ({ x: Math.sin(i * 2.4) * (0.8 + (i % 3) * 1.2), z: Math.cos(i * 2.4) * (0.8 + (i % 3) * 1.2), y: 7.6 + (i % 3) * 0.8, d: 0.14 * i, done: false })), w = 80, gale = s.swarm("leaf", w), bits = Array.from({ length: w }, () => ({ a: rnd(0, 6.28), r: rnd(1.6, 5), y: rnd(0.4, 6), v: rnd(3, 6), k: rnd(0.8, 1.6) }));
    const swirl = (k: number) => bits.forEach((b, i) => { b.a += b.v * s.dt; put(gale, i, Math.sin(b.a) * b.r, b.y + Math.sin(b.a * 2 + i) * 0.5, Math.cos(b.a) * b.r, b.k * k, b.a * 2, b.a, 1.2); });
    let beat = 0;
    yield* s.go(1, (u) => { bloom(1); swirl(out(u * 3)); hang.forEach((h, i) => put(lamps, i, h.x, h.y, h.z, spring(u) * 1.1, 0, i, Math.sin(s.t * 3 + i) * 0.12)); if ((beat += s.dt) > 0.24) { beat = 0; s.hit(5, 0.36, { st: "bleed", stT: 3 }); } });
    const span = f * 0.14 + 0.42;
    yield* s.go(span, (u) => { swirl(1); hang.forEach((h, i) => { const v = clamp((u * span - h.d) / 0.4); put(lamps, i, h.x, lerp(h.y, 0.4, into(v)), h.z, v < 1 ? 1.1 + v * 0.4 : 0, v * 2, i, 0); if (v >= 1 && !h.done) { h.done = true; const last = i === f - 1; s.hit(last ? 7 : 3.2, last ? 3.6 : 0.36, last ? { st: "stun", stT: 1.4, up: 2 } : {}, last ? 0 : h.x, last ? 0 : h.z); s.quake(last ? 1 : 0.25, last ? 0.16 : 0); s.spill("leaf", last ? 70 : 9, { x: h.x, z: h.z, v: last ? 11 : 5, up: last ? 12 : 6, g: 9, size: last ? 2 : 1.2, dur: 1.5 }); s.dust(h.x, h.z, last ? 4 : 1.4, 0xffd060, last ? 12 : 4, 0, { up: 2, a: 0.6 }); if (last) s.fx.impact(s.world(0, 1, 0), s.pal, 0.09); } }); });
    yield 0.5;
    yield* s.go(1, (u) => { dig(1, into(u)); swirl(1 - u); for (const p of [stem, arms, crown]) look(p, { gone: u }); });
  },
};
