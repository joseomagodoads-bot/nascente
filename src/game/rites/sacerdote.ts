import { DOWN, GLASS, GOLD, LIGHT, STONE } from "@/game/rites/matter";
import { clamp, into, lerp, look, out, rnd, smooth, type Rite } from "@/game/rites/stage";
import { Sculpt, type Vec3 } from "@/game/sculpt";

/** Vitral do Primeiro Dia: uma rosácea de catedral no céu; a luz passa pelo vidro, desenha no chão e queima quem está em cima. */
const TINTS = [0xd83a4a, 0x2a6ad8, 0xf0b030, 0x2aa86a, 0x8a3ac8, 0xf07030, 0x38b8e0];
const R = 4.6;
type Pane = { p: [number, number][]; c: number };
/** O desenho da janela: gomos de pétala em três voltas, com o sol no meio. Vidro, luz e chão usam o mesmo. */
const PANES: Pane[] = (() => {
  const all: Pane[] = [], at = (r: number, a: number): [number, number] => [Math.sin(a) * r, Math.cos(a) * r];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2, h = Math.PI / 12, g = 0.03;
    all.push({ p: [at(0.72, a - h * 0.8), at(1.6, a - h * 0.86), at(1.95, a), at(1.6, a + h * 0.86), at(0.72, a + h * 0.8)], c: TINTS[2] });
    for (const d of [-1, 1]) all.push({ p: [at(1.72, a + d * (h - g)), at(3.05, a + d * (h - g)), at(3.35, a + d * h * 0.4), at(3.4, a + d * 0.03), at(2.1, a + d * 0.03)], c: TINTS[(i * 2 + (d > 0 ? 1 : 0)) % 2 ? 1 : 0] });
    const ring: [number, number][] = []; for (let k = 0; k < 10; k++) ring.push([Math.sin(a + h) * 3.88 + Math.sin(k * 0.628) * 0.46, Math.cos(a + h) * 3.88 + Math.cos(k * 0.628) * 0.46]); all.push({ p: ring, c: TINTS[3 + (i % 4)] });
    all.push({ p: [at(3.55, a - h * 0.3), at(4.4, a - h * 0.42), at(4.4, a + h * 0.42), at(3.55, a + h * 0.3)], c: TINTS[(i + 5) % 7] });
  }
  return all;
})();
const fan = (s: Sculpt, q: Pane, map: (x: number, y: number, r: number) => Vec3, surf: typeof GLASS, tone = 1) => {
  const n = q.p.length, cx = q.p.reduce((t, p) => t + p[0], 0) / n, cy = q.p.reduce((t, p) => t + p[1], 0) / n;
  s.grid(2, n, (r, c) => (r ? map(...q.p[c], 1) : map(cx, cy, 0)), true, (_x, _y, _z, o) => { o.set(q.c); if (tone !== 1) o.multiplyScalar(tone); }, surf, 0, true);
};
function glass() { const s = new Sculpt(); for (const q of PANES) fan(s, q, (x, y, r) => [x, y, r ? 0 : 0.1], [0.06, 0, 0.75, 0]); s.ball([0, 0, 0], [0.62, 0.62, 0.2], 0xfff4c0, LIGHT); return s.build(false); }
/** Pedra e chumbo que seguram o vidro. */
function tracery() {
  const s = new Sculpt();
  for (const q of PANES) { const p: Vec3[] = [...q.p, q.p[0], q.p[1]].map(([x, y]) => [x, y, 0.02]); s.tube(p, [0.045], 0x4a4438, GOLD, 0, { segs: 5, steps: 1 }); }
  s.grid(9, 72, (r, c) => { const a = (c / 72) * Math.PI * 2, b = (r / 8) * Math.PI * 2; return [Math.sin(a) * (R + 0.2 + Math.cos(b) * 0.36), Math.cos(a) * (R + 0.2 + Math.cos(b) * 0.36), Math.sin(b) * 0.4]; }, true, 0xf0e8d4, STONE);
  s.ring([0, 0, 0.12], [0.68, 0.68, 1], 0xf0c860, GOLD);
  for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; s.cone([Math.sin(a) * (R + 0.45), Math.cos(a) * (R + 0.45), 0], i % 2 ? 0.16 : 0.3, i % 2 ? 0.6 : 1.7, 0xf0c860, GOLD, 0, [0, 0, -a]); }
  return s.build(false);
}
/** A mesma janela, em luz, pintada no chão. */
function cast() { const s = new Sculpt(); for (const q of PANES) fan(s, q, (x, y) => [x, 0.1, y], [0.5, 0, 1, 0]); s.grid(2, 24, (r, c) => [Math.sin(c * 0.2618) * 0.6 * r, 0.11, Math.cos(c * 0.2618) * 0.6 * r], true, 0xfff4c0, LIGHT, 0, true); return s.build(false); }
/** Colunas de luz colorida: cada vidro empurra a sua até o chão. y=0 no chão, y=1 na janela. */
function shaft(odd: number) { const s = new Sculpt(); PANES.forEach((q, i) => { if (i % 2 !== odd) return; const n = q.p.length; s.grid(2, n, (r, c) => [q.p[c][0], r, q.p[c][1]], true, q.c, [0.5, 0, 0.9, 0], 0, true); }); return s.build(false); }
function shard() { const s = new Sculpt(); s.grid(2, 3, (r, c) => (r ? [Math.sin(c * 2.1) * 0.5, Math.cos(c * 2.1) * 0.7, 0] : [0.05, 0, 0.09]), true, 0xffffff, [0.06, 0, 0.6, 0], 0, true); return s.build(false); }
/** Lança de luz do fim: um sol fino que atravessa a rosácea. */
function dawn() { const s = new Sculpt(); s.loft([[0, 1.5, 1.5], [1.5, 0.75, 0.75], [12, 0.6, 0.6], [22, 0.3, 0.3]], 0xffffff, LIGHT, 0, { segs: 14, steps: 3 }); for (let i = 0; i < 10; i++) { const a = i * 0.628; s.tube([[Math.sin(a) * 0.9, 0, Math.cos(a) * 0.9], [Math.sin(a + 0.8) * 1.3, 6, Math.cos(a + 0.8) * 1.3], [Math.sin(a + 1.6) * 0.8, 16, Math.cos(a + 1.6) * 0.8]], [0.12, 0.09, 0.01], TINTS[i % 7], LIGHT, 0, { segs: 5, steps: 4 }); } return s.build(false); }
function quill() { const s = new Sculpt(); s.tube([[0, -0.5, 0], [0.08, 0, 0.05], [0, 0.55, 0]], [0.02, 0.16, 0.01], 0xffffff, DOWN, 0, { segs: 6, flat: 0.2 }); return s.build(false); }

export const sacerdote: Rite = {
  parts: { glass, tracery, cast, shaft0: () => shaft(0), shaft1: () => shaft(1), shard, dawn, quill },
  *play(s) {
    s.fx.wide(1, 7); s.fx.dim(0.9, 4.6, s.pal);
    const rose = s.group(), lead = s.part("tracery", rose), pane = s.part("glass", rose, { alpha: 0.9 }), mark = s.part("cast", s.root, { alpha: 0.8 });
    const beams = [0, 1].map((i) => s.part(`shaft${i}`, s.root, { alpha: 0.2 }));
    for (const m of beams) { m.castShadow = false; m.scale.setScalar(0.001); }
    mark.scale.setScalar(0.001); mark.castShadow = false;
    let turn = 0, rate = 0.25;
    // Primeiro de pé, para se ver inteira. Depois inclina para o chão.
    s.each((dt) => { turn += dt * rate; rose.children[0].rotation.z = rose.children[1].rotation.z = -turn; mark.rotation.y = turn; for (const m of beams) m.rotation.y = turn; });
    yield* s.go(0.95, (u) => { rose.position.set(0, 8.2, -4); rose.scale.setScalar(0.9 + 0.15 * out(u)); look(lead, { show: smooth(u * 1.5) }); look(pane, { show: clamp(u * 1.8 - 0.75), heat: 1 - u }); });
    s.spill("quill", 16, { y: 9, r: 4, v: 1, up: 1, g: 1.6, dur: 2.6 });
    yield* s.go(0.5, (u) => { const k = smooth(u); rose.rotation.x = k * 1.32; rose.position.set(0, lerp(8.2, 10, k), lerp(-4, -0.6, k)); });
    s.hold = true;
    const lit = (k: number, w: number) => { beams.forEach((m, i) => { const f = 0.7 + Math.sin(s.t * 6 + i * 3) * 0.3; m.scale.set(w, 10 * k, w); m.position.y = 10 * (1 - k); look(m, { alpha: 0.12 + 0.12 * f }); }); };
    yield* s.go(0.22, (u) => { lit(into(u), 1); });
    s.quake(0.6, 0.06); s.hit(4.9, 1.8, { st: "burn", stT: 5 }); s.ring.mend(0.12);
    mark.scale.set(1, 1, 1);
    let beat = 0;
    // A cor corre pelo chão; cada volta queima.
    yield* s.go(1.9, (u) => { rate = 0.4 + u * u * 5; const w = 1 + Math.sin(u * 9) * 0.03; lit(1, w); mark.scale.set(w, 1, w); look(mark, { heat: 0.25 + 0.25 * Math.sin(s.t * 9) }); look(pane, { heat: u * 0.5 }); if ((beat += s.dt) > 0.27) { beat = 0; s.hit(4.9, 0.55, { st: "burn", stT: 4 }); s.quake(0.13); s.ring.mend(0.015); s.dust(rnd(-3, 3), rnd(-3, 3), 0.8, TINTS[Math.floor(rnd(0, 7))], 2, 0, { up: 3, a: 0.7 }); } });
    // As cores se fecham num ponto só.
    yield* s.go(0.45, (u) => { rate = 6 + u * 12; const w = lerp(1, 0.16, into(u)); lit(1, w); mark.scale.set(w, 1, w); look(pane, { heat: 0.5 + u * 0.5 }); s.pull(8, 6); });
    for (const m of beams) m.visible = false;
    mark.visible = pane.visible = false;
    const sun = s.part("dawn");
    s.quake(1, 0.17); s.fx.impact(s.world(0, 1.5, 0), s.pal, 0.1);
    s.hit(7.2, 6, { st: "burn", stT: 6, up: 1.6, knock: 1.4 }); s.ring.mend(0.15);
    TINTS.forEach((c) => s.spill("shard", 15, { y: 9.4, r: 3.6, v: 6, up: 4, g: 11, size: 1.25, dur: 2.2, look: { tint: c } }));
    yield* s.go(0.75, (u) => { const w = out(u * 6) * (1.35 + Math.sin(s.t * 40) * 0.05) * (1 - into(u)); sun.scale.set(w, 1, w); sun.rotation.y = s.t * 5; rose.position.y = 10 + u; look(lead, { gone: clamp(u * 1.3 - 0.2) }); });
    sun.visible = rose.visible = false;
    yield 1.2;
  },
};
