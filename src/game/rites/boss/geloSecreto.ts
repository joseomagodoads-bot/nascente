import { GLASS, ICE, LIGHT, STEEL, STONE } from "@/game/rites/matter";
import { clamp, into, lerp, look, out, rnd, smooth, spring, type Rite } from "@/game/rites/stage";
import { Sculpt, type Vec3 } from "@/game/sculpt";

/** Sepulcro de Vidro: oito espelhos góticos cercam a arena e jogam o olhar dela de um para o outro; no fim, tombam para dentro. */
const FROST = 0xc8f0ff, VIOLET = 0x8a72ff, CYAN = 0x38d7ff, SLATE = 0x5a6a88, N = 8, TALL = 9;

/** Moldura em ogiva com pináculos e rendilha. Base em y=0, frente +z. */
function frame() {
  const s = new Sculpt(), arch = (u: number, w: number): Vec3 => { const a = Math.abs(u); return [u * w, 5 + (1 - a ** 1.7) * (TALL - 5) * (w / 2.2), 0]; };
  s.box([0, 0.3, 0], [6, 0.6, 1.7], SLATE, STONE); s.box([0, 0.75, 0], [5.4, 0.35, 1.3], 0x7a8aa8, STONE);
  for (const d of [-1, 1]) { s.tube([[d * 2.35, 0.8, 0], [d * 2.35, 5, 0]], [0.36, 0.28], 0x9ab0d0, STEEL, 0, { segs: 8 }); s.box([d * 2.35, 5.4, 0], [0.8, 0.9, 0.8], SLATE, STONE); s.cone([d * 2.35, 5.8, 0], 0.5, 2.6, FROST, ICE); for (let i = 0; i < 4; i++) s.crystal([d * (2.5 + i * 0.1), 1.5 + i * 0.95, 0.1], 0.17, 0.9, FROST, ICE, 0, [0.2, 0, -d * (0.9 + i * 0.1)]); }
  s.tube(Array.from({ length: 17 }, (_, i) => arch(i / 8 - 1, 2.35)), [0.3], 0x9ab0d0, STEEL, 0, { segs: 7, steps: 2 });
  for (let i = 0; i < 9; i++) { const p = arch(i / 4 - 1, 2.5); s.crystal(p, 0.16, i === 4 ? 2 : 0.8, FROST, ICE, 0, [0, 0, -(i / 4 - 1) * 1.1]); }
  s.ball([0, TALL - 0.2, 0.3], [0.5, 0.34, 0.2], 0xffffff, LIGHT); s.ball([0, TALL - 0.2, 0.46], [0.16, 0.28, 0.1], 0x182040, [0.1, 0, 1, 0]);
  return s.build(false);
}
/** O vidro, e nele a figura deitada de quem está dentro do sepulcro. */
function pane() { const s = new Sculpt(); s.grid(12, 13, (r, c) => { const u = c / 6 - 1, top = 5 + (1 - Math.abs(u) ** 1.7) * (TALL - 5) * 0.98; return [u * 2.12, 0.9 + (r / 11) * (top - 0.9), 0.02 + Math.sin(r * 2 + c) * 0.02]; }, false, (_x, y, _z, o) => { o.set(y > 6 ? VIOLET : 0x7ac8e8); }, GLASS, 0, true); s.ball([0, 5.6, 0.12], [0.42, 0.55, 0.1], 0xf4fcff, ICE); s.loft([[1.6, 1.1, 0.08], [3.4, 0.7, 0.1], [4.8, 0.62, 0.1], [5.1, 0.2, 0.08]], 0xe0f4ff, ICE, 0, { at: [0, 0, 0.1], segs: 12, steps: 4 }); for (const d of [-1, 1]) { s.tube([[d * 0.55, 4.8, 0.2], [d * 0.6, 4, 0.24], [d * 0.05, 3.7, 0.28]], [0.13, 0.11, 0.09], 0xffffff, ICE, 0, { segs: 6 }); s.ball([d * 0.16, 5.66, 0.22], [0.08, 0.05, 0.04], 0x2a4a9a, LIGHT, 0, [0, 0, 0], true); for (let i = 0; i < 4; i++) s.tube([[d * 0.2, 6, 0.1], [d * (0.6 + i * 0.12), 5.2, 0.12], [d * (0.7 + i * 0.22), 3.4 - i * 0.3, 0.1]], [0.1, 0.1, 0.01], 0xc8e8ff, ICE, 0, { segs: 5 }); } return s.build(false); }
/** Feixe entre dois espelhos: 1 de comprimento em +z. */
function gleam() { const s = new Sculpt(); s.box([0, 0, 0.5], [0.12, 0.9, 1], 0xffffff, LIGHT); s.box([0, 0, 0.5], [0.5, 0.2, 1], CYAN, LIGHT); s.box([0, 0, 0.5], [0.3, 1.5, 1], VIOLET, [0.3, 0, 0.8, 0]); return s.build(false); }
/** Olho aberto no centro, feito de lascas. */
function iris() { const s = new Sculpt(); for (let k = 0; k < 3; k++) for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2 + k * 0.2, q = 0.5 + k * 0.2; s.crystal([Math.sin(a) * q, 0, Math.cos(a) * q], 0.06, 0.5 - k * 0.08, [0xffffff, CYAN, VIOLET][k], k ? ICE : LIGHT, 0, [Math.cos(a) * 1.25, 0, -Math.sin(a) * 1.25]); } s.ball([0, 0.05, 0], [0.34, 0.12, 0.34], 0x101838, [0.05, 0, 1, 0]); s.ball([0, 0.12, 0], [0.09, 0.1, 0.24], 0xffffff, LIGHT); return s.build(false); }
function sliver() { const s = new Sculpt(); s.grid(2, 4, (r, c) => (r ? [Math.sin(c * 1.6 + 0.3) * 0.45, Math.cos(c * 1.6) * 0.8, Math.sin(c * 2) * 0.06] : [0, 0, 0.07]), true, FROST, GLASS, 0, true); return s.build(false); }

export const secretoGelo: Rite = {
  parts: { frame, pane, gleam, iris, sliver },
  *play(s) {
    s.fx.wide(1, 8); s.fx.dim(0.55, 7, s.pal);
    const R = s.reach - 0.6, a0 = Math.atan2(s.hero.x, s.hero.z), pin = (i: number) => { const a = a0 + ((i % N) / N) * Math.PI * 2; return { a, x: Math.sin(a) * R, z: Math.cos(a) * R }; };
    const set = Array.from({ length: N }, (_, i) => { const p = pin(i), g = s.group(); g.position.set(p.x, -11, p.z); g.rotation.order = "YXZ"; g.rotation.y = p.a + Math.PI; return { g, f: s.part("frame", g), v: s.part("pane", g, { alpha: 0.78 }), a: p.a }; });
    yield* s.go(1.05, (u) => { set.forEach((e, i) => { e.g.position.y = lerp(-11, 0, spring(clamp(u * 1.5 - i * 0.06))); }); if (Math.random() < 0.2) s.quake(0.2); });
    s.quake(0.4);
    const shine = function* (pairs: [number, number][], wait: number, m: number) {
      const ray = pairs.map(([i, j]) => { const a = pin(i), b = pin(j), yaw = Math.atan2(b.x - a.x, b.z - a.z), l = Math.hypot(b.x - a.x, b.z - a.z); s.lane(a.x, a.z, yaw, l, 1.7, m, wait, { dur: 0.32 }); const g = s.part("gleam"); g.position.set(a.x, 1.7, a.z); g.rotation.y = yaw; g.scale.setScalar(0.001); return { g, l }; });
      yield* s.go(wait, (u) => { for (const [i] of pairs) look(set[i % N].v, { heat: u * 0.7 }); });
      s.quake(0.5, 0.04);
      yield* s.go(0.42, (u) => { ray.forEach((r) => { r.g.scale.set(1.5 * (1 - into(u)), 1.5 * (1 - into(u)), r.l * out(u * 4)); }); for (const e of set) look(e.v, { heat: 0.7 * (1 - u) }); });
      for (const r of ray) r.g.visible = false;
    };
    // Primeiro a estrela por fora, depois os quadrados, depois todos pelo meio.
    s.also(shine([0, 2, 4, 6].map((i) => [i, i + 3]), 1.05, 1.1)); yield 0.95;
    s.also(shine([1, 3, 5, 7].map((i) => [i, i + 3]), 1.05, 1.1)); yield 0.95;
    s.also(shine([0, 2, 4, 6].map((i) => [i, i + 2]), 1, 1.1)); yield 0.9;
    s.also(shine([0, 1, 2, 3].map((i) => [i, i + 4]), 1.05, 1.2)); yield 1.55;
    // Os espelhos tombam. O meio é o único lugar limpo, por um instante.
    const drop = TALL + 0.6; for (const e of set) s.lane(Math.sin(e.a) * R, Math.cos(e.a) * R, e.a + Math.PI, drop, 5, 1.3, 1.15, { dur: 0.15 });
    yield* s.go(0.85, (u) => { set.forEach((e, i) => { e.g.rotation.x = Math.sin(s.t * 34 + i) * 0.025 * u; }); });
    yield* s.go(0.3, (u) => { for (const e of set) e.g.rotation.x = into(u) * 1.5; });
    s.quake(0.9, 0.1); for (const e of set) { e.v.visible = false; const x = Math.sin(e.a) * (R - 5), z = Math.cos(e.a) * (R - 5); s.spill("sliver", 13, { x, z, r: 3, v: 6, up: 9, size: 1.2, dur: 1.5 }); s.dust(x, z, 2.2, FROST, 3); }
    const eye = s.part("iris"), r = Math.min(8, R - TALL + 1.4); s.mark(0, 0, r, 1.6, 1.15); eye.scale.setScalar(0.001);
    yield* s.go(1.15, (u) => { const k = r * smooth(u * 1.6); eye.scale.set(Math.max(0.001, k), Math.max(0.001, 2.5 * u), Math.max(0.001, k)); eye.position.y = 0.2; eye.rotation.y = s.t * 1.5; look(eye, { heat: u * 0.6 }); });
    s.quake(1, 0.13); s.fx.impact(s.world(0, 1, 0), s.pal, 0.1); s.wave(0, 0, s.reach, 0.8);
    s.spill("sliver", 80, { r: r * 0.6, v: 9, up: 15, size: 1.7, dur: 1.8 });
    yield* s.go(0.35, (u) => { eye.scale.y = 2.5 + out(u) * 12; });
    yield* s.go(0.9, (u) => { look(eye, { gone: u }); for (const e of set) look(e.f, { gone: u }); });
    yield rnd(0, 0.1);
  },
};
