import { Clay } from "@/game/rites/clay";
import { BONE, FLUID, IRON, LIGHT, STONE } from "@/game/rites/matter";
import { clamp, into, lerp, look, out, put, rnd, smooth, type Rite } from "@/game/rites/stage";
import { Sculpt } from "@/game/sculpt";

/** Portão da Necrópole: a única legião do jogo. Sai de um portão de cemitério, atropela, e a dona da casa vem fechar a boca. */
const OSS = 0xe4dcc4, OLD = 0xb0a688, ROCK = 0x4a5450, BACK = -8;

function gate() {
  const s = new Sculpt();
  for (const x of [-1, 1]) {
    s.box([x * 4.3, 0.5, 0], [2.2, 1, 2.2], ROCK, STONE); s.box([x * 4.3, 4, 0], [1.5, 6.4, 1.5], 0x5a6660, STONE); s.box([x * 4.3, 7.4, 0], [2.1, 0.6, 2.1], ROCK, STONE); s.cone([x * 4.3, 7.7, 0], 1.25, 2.6, 0x3a4440, STONE); s.ball([x * 4.3, 10.4, 0], 0.32, 0x9affc8, LIGHT);
    for (const y of [2.2, 4.4, 6.2]) { s.ball([x * 4.3, y, 0.82], [0.38, 0.44, 0.34], OSS, BONE); s.ball([x * 4.3, y - 0.36, 0.9], [0.22, 0.16, 0.22], OLD, BONE); for (const e of [-1, 1]) s.ball([x * 4.3 + e * 0.14, y + 0.02, 1.1], 0.09, 0x7af0a8, LIGHT); }
  }
  // Arco em ogiva feito de costelas.
  for (let i = 0; i < 13; i++) { const u = i / 12, a = (u - 0.5) * 2, x = a * 3.6, y = 7 + (1 - Math.abs(a) ** 1.6) * 3.4; s.box([x, y, 0], [0.95, 0.9, 1.3], i % 2 ? ROCK : 0x5a6660, STONE, 0, [0, 0, -a * 0.95]); s.cone([x, y + 0.3, 0], 0.17, 1.5, OSS, BONE, 0, [0, 0, -a * 1.1]); }
  s.ring([0, 9.2, 0.7], [0.8, 0.8, 0.8], OLD, IRON); s.ball([0, 9.2, 0.7], [0.4, 0.4, 0.2], 0x9affc8, LIGHT);
  return s.build(false);
}
/** Folha do portão, com a dobradiça em x=0. */
function door() { const s = new Sculpt(); for (let i = 0; i < 7; i++) { const x = 0.3 + i * 0.5, h = 6.7 + (i / 6) ** 0.6 * 2.6; s.cyl([x, h / 2, 0], 0.1, h, 0x26302c, IRON); s.cone([x, h, 0], 0.2, 0.7, 0x3a4640, IRON); } for (const y of [0.6, 3.4, 6.2]) s.box([1.8, y, 0], [3.5, 0.24, 0.24], 0x2c3834, IRON); for (let i = 0; i < 3; i++) s.ring([0.8 + i, 4.8, 0], [0.46, 0.46, 0.7], 0x4a5a52, IRON); s.box([3.3, 4, 0.12], [0.5, 1.1, 0.26], OLD, IRON); return s.build(false); }
function veil() { const s = new Sculpt(); s.grid(12, 12, (r, c) => { const x = (c / 11) * 2 - 1, top = 7 + (1 - Math.abs(x) ** 1.6) * 3.1; return [x * 3.6, (r / 11) * top, -0.3 + Math.sin(c * 1.4 + r) * 0.1]; }, false, 0x2a8a64, FLUID, 0, true); return s.build(false); }

/** Esqueleto correndo, uma pose; o balanço vem do enxame. */
function skeleton(flip: 1 | -1) {
  const s = new Sculpt(), b = (p: [number, number, number][], r: number) => s.tube(p, [r, r * 0.7, r], OSS, BONE, 0, { segs: 5, steps: 1 });
  s.ball([0, 1.86, 0.2], [0.2, 0.22, 0.23], OSS, BONE, 0, [0, 0, 0], true); s.box([0, 1.66, 0.3], [0.2, 0.1, 0.2], OLD, BONE); for (const x of [-1, 1]) s.ball([x * 0.075, 1.88, 0.4], 0.05, 0x9affc8, LIGHT, 0, [0, 0, 0], true);
  b([[0, 1.65, 0.16], [0, 1.35, 0.02], [0, 0.98, -0.06]], 0.055);
  for (let i = 0; i < 3; i++) s.ring([0, 1.5 - i * 0.15, 0.06 - i * 0.03], [0.21 - i * 0.02, 0.15, 0.3], OSS, BONE, 0, [Math.PI / 2 + 0.2, 0, 0]);
  s.ball([0, 0.96, -0.06], [0.2, 0.1, 0.12], OLD, BONE, 0, [0, 0, 0], true);
  b([[0.12, 0.94, -0.04], [0.14, 0.56, 0.3 * flip], [0.14, 0.1, flip > 0 ? 0.24 : -0.62]], 0.055); b([[-0.12, 0.94, -0.04], [-0.14, 0.56, -0.24 * flip + 0.1], [-0.14, 0.1, flip > 0 ? -0.6 : 0.24]], 0.055);
  b([[0.26, 1.54, 0.05], [0.42, 1.3, 0.24], [0.36, 1.5, 0.62]], 0.045); b([[-0.26, 1.54, 0.05], [-0.42, 1.26, 0.1 + flip * 0.16], [-0.36, 1.2, 0.5]], 0.045);
  s.box([0.36, 1.86, 0.78], [0.05, 0.95, 0.11], 0x7a8a80, IRON, 0, [0.5, 0, 0]); s.box([0.36, 1.48, 0.6], [0.24, 0.05, 0.1], 0x5a4a30, IRON);
  return s.build(false);
}
const TEETH = 9;
function skull() {
  const c = new Clay(0.22);
  c.ball([0, 1.6, -0.3], [1.75, 1.6, 1.9], OSS, BONE).ball([0, 0.75, 0.85], [1.05, 0.85, 0.85], OSS, BONE).ball([0, 1.72, 1.12], [1.35, 0.3, 0.5], OSS, BONE);
  c.both((s) => { c.ball([s * 1.12, 0.72, 0.72], [0.42, 0.34, 0.62], OLD, BONE).ball([s * 0.62, 1.16, 1.5], [0.46, 0.42, 0.62], 0x1c2620, BONE, { cut: true, k: 0.12 }).ball([s * 0.13, 0.62, 1.76], [0.13, 0.3, 0.4], 0x1c2620, BONE, { cut: true, k: 0.06, rot: [0, 0, s * 0.25] }).ball([s * 1.72, 1.35, 0], [0.24, 0.6, 0.6], OLD, BONE, { cut: true, k: 0.3 }); });
  const s = new Sculpt();
  c.into(s, 56);
  for (let i = 0; i < TEETH; i++) { const a = (i / (TEETH - 1) - 0.5) * 2.1; s.loft([[0.12, 0.12, 0.12], [-0.3, 0.13, 0.11], [-0.52, 0.03, 0.03]], 0xf4ecd4, BONE, 0, { at: [Math.sin(a) * 0.88, 0.05, 0.72 + Math.cos(a) * 0.82], segs: 6, steps: 2 }); }
  for (const x of [-1, 1]) { s.ball([x * 0.6, 1.14, 1.38], [0.2, 0.2, 0.16], 0xb0ffd8, LIGHT); for (let i = 0; i < 3; i++) s.tube([[x * (0.6 + i * 0.1), 1.2, 1.5], [x * (0.9 + i * 0.16), 1.7 + i * 0.1, 1.55], [x * (1.4 + i * 0.2), 2.4 + i * 0.16, 1]], [0.09, 0.07, 0.01], 0x7af0a8, LIGHT, 0, { segs: 5 }); }
  // Coroa de ferro enterrada no osso.
  s.grid(2, 40, (r, k) => { const a = (k / 40) * Math.PI * 2, q = r ? 1.72 : 1.62; return [Math.sin(a) * q, 2.25 + r * 0.42, -0.3 + Math.cos(a) * q * 1.04]; }, true, 0x3a4640, IRON, 0, true);
  for (let i = 0; i < 9; i++) { const a = i * 0.698; s.cone([Math.sin(a) * 1.72, 2.62, -0.3 + Math.cos(a) * 1.8], 0.22, i % 3 ? 0.8 : 1.4, 0x4a5a52, IRON, 0, [Math.cos(a) * 0.2, 0, -Math.sin(a) * 0.2]); }
  return s.build(false);
}
function jaw() { const s = new Sculpt(); s.tube([[-1.15, 0.7, -0.5], [-1.1, -0.1, 0.1], [-0.85, -0.45, 1.1], [0, -0.55, 1.62], [0.85, -0.45, 1.1], [1.1, -0.1, 0.1], [1.15, 0.7, -0.5]], [0.2, 0.24, 0.26, 0.3, 0.26, 0.24, 0.2], OLD, BONE, 0, { segs: 9, steps: 4 }); for (let i = 0; i < TEETH; i++) { const a = (i / (TEETH - 1) - 0.5) * 1.9; s.cone([Math.sin(a) * 0.86, -0.32, 0.72 + Math.cos(a) * 0.76], 0.12, 0.5, 0xf4ecd4, BONE); } return s.build(false); }
function bone() { const s = new Sculpt(); s.tube([[0, -0.4, 0], [0, 0, 0.03], [0, 0.4, 0]], [0.09, 0.06, 0.09], OSS, BONE, 0, { segs: 6 }); for (const y of [-0.42, 0.42]) for (const x of [-0.07, 0.07]) s.ball([x, y, 0], 0.1, OSS, BONE, 0, [0, 0, 0], true); return s.build(false); }
function grave() { const s = new Sculpt(); s.box([0, 0.5, 0], [0.8, 1, 0.24], 0x6a7670, STONE); s.cyl([0, 1, 0], 0.4, 0.24, 0x6a7670, STONE, 0, [Math.PI / 2, 0, 0]); s.box([0, 0.75, 0.14], [0.08, 0.5, 0.04], 0x2a3430, STONE); s.box([0, 0.86, 0.14], [0.3, 0.08, 0.04], 0x2a3430, STONE); s.box([0, 0.06, 0.1], [1.1, 0.16, 0.6], 0x3a3428, STONE); return s.build(false); }

export const necromante: Rite = {
  parts: { gate, door, veil, runA: () => skeleton(1), runB: () => skeleton(-1), skull, jaw, bone, grave },
  *play(s) {
    s.fx.wide(1, 7.5); s.fx.dim(0.7, 5.5, s.pal);
    const arch = s.group(), stone = s.part("gate", arch), mist = s.part("veil", arch, { alpha: 0.6 }), doors = [-1, 1].map((d) => { const g = s.group(arch); g.position.set(d * 3.55, 0, 0.1); g.scale.x = -d; s.part("door", g); return { g, d }; });
    const yard = s.swarm("grave", 18), plots = Array.from({ length: 18 }, (_, i) => ({ x: (i % 2 ? 1 : -1) * rnd(3.6, 9), z: rnd(-7, 5), a: rnd(-0.4, 0.4), d: rnd(0, 0.5), k: rnd(0.8, 1.3) }));
    const tombs = (u: number) => plots.forEach((p, i) => put(yard, i, p.x, lerp(-1.4, 0, out((u - p.d) / 0.5)), p.z, p.k, 0, p.a, p.a * 0.5));
    yield* s.go(0.9, (u) => { arch.position.set(Math.sin(s.t * 55) * 0.05 * (1 - u), lerp(-11, 0, out(u)), BACK); tombs(u); if (Math.random() < 0.3) { s.quake(0.16); s.dust(rnd(-4, 4), BACK, 1.6, 0x3c4a44, 3); } });
    s.quake(0.5, 0.05);
    yield* s.go(0.35, (u) => { for (const e of doors) e.g.rotation.y = e.d * 2 * out(u); look(mist, { heat: 0.3 * u }); });
    s.dust(0, BACK + 1, 3, 0x4fd890, 10, 0, { up: 1, a: 0.5 });
    s.hold = true;
    // A maré: todos correm, tropeçam no inimigo, sobem uns nos outros e desabam.
    const n = 64, A = s.swarm("runA", n), B = s.swarm("runB", n), men = Array.from({ length: n }, (_, i) => ({ d: (i / n) * 1.9 + rnd(0, 0.15), x0: rnd(-2.6, 2.6), x: rnd(-4.6, 4.6), v: rnd(8.5, 11), k: rnd(1, 1.35), p: rnd(0, 6), pile: i % 2 === 0, a: rnd(0, 6.28), r: rnd(0.9, 2.3), h: rnd(0, 2.3) }));
    let beat = 0;
    const march = (t: number, burst: number) => men.forEach((m, i) => {
      const w = t - m.d, step = Math.sin(w * 15 + m.p), on = step > 0 ? A : B, off = step > 0 ? B : A;
      put(off, i, 0, -9, 0, 0);
      if (w <= 0) { put(on, i, 0, -9, 0, 0); return; }
      const z = BACK + w * m.v, stop = m.pile && z > -m.r;
      if (stop) { const c = out((w - (-BACK - m.r) / m.v) * 3), x = Math.sin(m.a) * m.r, q = -Math.cos(m.a) * m.r; put(on, i, lerp(m.x, x, c) * (1 + burst * 3), lerp(0, m.h, c) + Math.abs(step) * 0.1 - burst * burst * 5 + burst * 4, lerp(-m.r, q, c) * (1 + burst * 3), m.k * (1 - into(burst)), burst * 6 * m.x + 0.3, Math.atan2(-x, -q), step * 0.12 + burst * 5); return; }
      const e = clamp((z - 3.5) / 3);
      put(on, i, lerp(m.x0, m.x, smooth(w * 1.4)), Math.abs(step) * 0.16 - e * 2.2, z, m.k * (1 - into(burst)), 0.18 + burst * 2.4, 0, step * 0.07 + burst * m.x);
    });
    yield* s.go(2.5, (u) => { march(u * 2.5, 0); if ((beat += s.dt) > 0.3 && u > 0.18) { beat = 0; s.hit(4.6, 0.62, { st: "curse", stT: 4 }); s.quake(0.14); s.dust(rnd(-2, 2), rnd(-2, 2), 1.6, 0x4a5a50, 3); } });
    // A caveira enche o portão, escancara e fecha.
    const head = s.group(), top = s.part("skull", head), low = s.part("jaw", head);
    head.scale.setScalar(2.1); beat = 0;
    const gape = (k: number) => { low.rotation.x = k * 0.75; low.position.y = -k * 0.35; top.rotation.x = -k * 0.32; };
    yield* s.go(0.7, (u) => { head.position.set(0, lerp(-5, 3.4, out(u)), lerp(BACK - 1, BACK + 2.4, u)); gape(smooth(u * 1.3)); march(2.5 + u * 0.7, 0); s.pull(9, 6 * u, 0, -2); look(top, { heat: 0.35 * (1 - u) }); });
    yield* s.go(0.2, (u) => { head.position.set(0, lerp(3.4, 0.9, into(u)), lerp(BACK + 2.4, -1.5, into(u))); gape(1 - into(u) * 0.92); march(3.2, u * 0.4); });
    s.quake(1, 0.17); s.fx.impact(s.world(0, 2, 0), s.pal, 0.1);
    s.hit(6.8, 6.4, { st: "curse", stT: 6, up: 1.4, heal: 0.12 });
    s.spill("bone", 80, { y: 0.8, r: 2, v: 11, up: 10, size: 1.2, dur: 2 }); s.dust(0, 0, 4.5, 0x4fd890, 12, 0, { up: 2, a: 0.6 });
    yield* s.go(0.5, (u) => { march(3.2, 0.4 + u * 0.6); gape(0.08 + Math.sin(u * 20) * 0.1 * (1 - u)); });
    yield* s.go(0.9, (u) => { for (const m of [top, low, stone, mist]) look(m, { gone: u }); arch.position.y = -into(u) * 10; head.position.y = 0.9 + u * 1.4; yard.position.y = -u * 2; });
  },
};
