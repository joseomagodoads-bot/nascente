import { FLUID, LIGHT, PLAIN } from "@/game/rites/matter";
import { clamp, into, lerp, look, out, put, rnd, type Piece, type Rite } from "@/game/rites/stage";
import { Sculpt, type Vec3 } from "@/game/sculpt";

/** Supercélula: a tempestade gira até abrir um olho; o raio cai por ele e, no fim, fica de pé como uma árvore. */
const TOP = 11;

/** Raio de verdade: tronco quebrado com galhos que se dividem. */
function strike(seed: number, thick: number, limbs: number) {
  const s = new Sculpt();
  let q = seed;
  const r = () => ((q = (q * 16807) % 2147483647) / 2147483647) * 2 - 1;
  const grow = (x: number, y: number, z: number, dx: number, dz: number, len: number, w: number, depth: number) => {
    const p: Vec3[] = [[x, y, z]], n = Math.max(3, Math.round(len / 0.9));
    for (let i = 0; i < n; i++) {
      x += dx * (len / n) + r() * 0.42; z += dz * (len / n) + r() * 0.42; y -= (len / n) * (1 - Math.min(0.6, Math.hypot(dx, dz) * 0.6)); if (depth === 0 && i === n - 1) { x = z = 0; y = 0; }
      p.push([x, Math.max(0, y), z]);
      if (depth < 3 && r() > 0.45 - limbs * 0.1 - depth * 0.1 && i < n - 1 && i > 0) grow(x, y, z, r() * 1.4, r() * 1.4, len * (0.28 + 0.12 * r()), w * 0.5, depth + 1);
    }
    s.tube(p, depth ? [w, w * 0.6, 0.012] : [w, w * 0.8, w * 1.1], depth ? 0xc8d0ff : 0xffffff, LIGHT, 0, { segs: 5, steps: 1 });
  };
  grow(r() * 0.8, TOP, r() * 0.8, 0, 0, TOP, thick, 0);
  return s.build(false);
}
/** A queimadura que o raio desenha no chão. */
function scar() {
  const s = new Sculpt();
  let q = 77;
  const r = () => ((q = (q * 16807) % 2147483647) / 2147483647) * 2 - 1;
  const grow = (x: number, z: number, a: number, len: number, w: number, depth: number) => {
    const p: Vec3[] = [[x, 0.1, z]];
    for (let i = 0; i < 5; i++) { a += r() * 0.5; x += Math.sin(a) * (len / 5); z += Math.cos(a) * (len / 5); p.push([x, 0.1, z]); if (depth < 3 && i < 4 && r() > -0.35) grow(x, z, a + (r() > 0 ? 0.75 : -0.75), len * 0.52, w * 0.6, depth + 1); }
    s.tube(p, [w, 0.015], depth < 2 ? 0xf0f2ff : 0xaab4ff, LIGHT, 0, { segs: 4, steps: 1, flat: 0.4 });
  };
  for (let i = 0; i < 8; i++) grow(0, 0, i * 0.785 + r() * 0.2, 6.4, 0.12, 0);
  return s.build(false);
}
function puff() { const s = new Sculpt(); for (const [x, y, z, r] of [[0, 0, 0, 1], [0.8, 0.15, 0.2, 0.7], [-0.75, 0.1, -0.1, 0.75], [0.2, 0.45, -0.5, 0.65], [-0.2, 0.1, 0.7, 0.62]]) s.ball([x, y, z], [r, r * 0.72, r], (_x, h, _z, o) => { o.set(h > 0.1 ? 0x6a7090 : 0x2c3048); }, PLAIN, 0, [0, 0, 0], true); return s.build(false); }
function eye() { const s = new Sculpt(); for (let k = 0; k < 3; k++) s.grid(3, 40, (r, c) => { const a = (c / 40) * Math.PI * 2, q = 2.1 + k * 0.34 + r * 0.12 + Math.sin(a * 5 + k) * 0.12; return [Math.sin(a) * q, k * 0.5 + r * 0.16, Math.cos(a) * q]; }, true, k ? 0x8a9aff : 0xe4e8ff, k ? FLUID : LIGHT, 0, true); return s.build(false); }
function spark() { const s = new Sculpt(); s.tube([[0, -0.6, 0], [0.2, -0.15, 0], [-0.15, 0.1, 0.1], [0.1, 0.6, 0]], [0.07, 0.07, 0.01], 0xe8ecff, LIGHT, 0, { segs: 4, steps: 1 }); return s.build(false); }

export const eletromante: Rite = {
  parts: { bolt1: () => strike(11, 0.12, 0), bolt2: () => strike(37, 0.13, 1), bolt3: () => strike(5, 0.15, 1), bolt4: () => strike(91, 0.17, 2), tree: () => strike(23, 0.42, 4), scar, puff, eye, spark },
  *play(s) {
    s.fx.wide(1, 7.5);
    s.fx.dim(1, 5.6, s.pal);
    const n = 120, sky = s.swarm("puff", n), lid = s.part("eye"), seat = Array.from({ length: n }, (_, i) => { const u = i / n; return { a: i * 2.39996, r: 2.8 + Math.sqrt(u) * 10.5, y: TOP + rnd(-0.4, 0.5) + Math.sqrt(u) * 1.4, k: rnd(1, 1.7) * (0.8 + u * 0.8), v: 1.5 - Math.sqrt(u) }; });
    lid.position.y = TOP - 0.7;
    let turn = 0, wind = 0.3, flash = 0, wide = 0;
    s.each((dt) => { turn += wind * dt; flash = Math.max(0, flash - dt * 4); seat.forEach((p, i) => { const a = p.a + turn * (0.5 + p.v), r = lerp(p.r * 1.7, p.r, wide); put(sky, i, Math.sin(a) * r, p.y + (1 - wide) * 5, Math.cos(a) * r, p.k * wide, 0, a, 0); }); lid.rotation.y = -turn * 2; lid.scale.setScalar(Math.max(0.001, wide)); look(sky, { heat: flash * 0.75 }); look(lid, { heat: flash }); });
    yield* s.go(1, (u) => { wide = out(u); wind = 0.4 + u * 2.4; });
    const burn = s.part("scar", s.root, { show: 1 });
    burn.scale.setScalar(0.001);
    const down = (m: Piece, x: number, z: number, hold: number) => { m.position.set(x, 0, z); m.scale.set(1, 1, 1); s.also((function* () { for (let k = 0; k < 3; k++) { m.visible = true; m.rotation.y = k * 2.1; yield hold / 5; m.visible = false; yield hold / 7; } })()); };
    // Quatro avisos, cada um mais grosso e mais perto.
    for (let k = 0; k < 4; k++) {
      const a = k * 2.3 + 0.6, d = [2.6, 1.8, 1, 0][k], x = Math.sin(a) * d, z = Math.cos(a) * d;
      down(s.part(`bolt${k + 1}`), x, z, 0.3);
      flash = 1; wind += 0.7;
      s.quake(0.4 + k * 0.1, 0.05);
      s.hit(4.6, 1.15, { st: "stun", stT: 0.5 }, x, z);
      s.spill("spark", 14, { x, z, r: 0.6, v: 8, up: 7, size: 0.9, dur: 0.8 });
      const from = k / 5, to = (k + 1) / 5; s.also(s.go(0.25, (u) => { const q = lerp(from, to, out(u)); burn.scale.set(q, 1, q); }));
      yield [0.5, 0.42, 0.36, 0.55][k];
    }
    s.hold = true;
    // O olho fecha, o ar some... e o raio decide ficar.
    yield* s.go(0.45, (u) => { wind = 5 + u * 10; wide = 1 - 0.22 * into(u); });
    const tree = s.part("tree");
    flash = 1; wide = 1.05;
    s.quake(1, 0.17);
    s.fx.impact(s.world(0, 1.5, 0), s.pal, 0.1);
    s.hit(7.6, 5.6, { st: "stun", stT: 1.6, up: 2, knock: 1.6 });
    s.also(s.go(0.3, (u) => { const q = lerp(0.8, 1.35, out(u)); burn.scale.set(q, 1, q); }));
    s.spill("spark", 70, { r: 1.4, v: 14, up: 13, size: 1.4, dur: 1.4 });
    yield* s.go(1.05, (u) => { const j = 1 + Math.sin(s.t * 70) * 0.03; tree.scale.set(j * (1.1 - u * 0.2), 1, j); flash = Math.max(flash, 0.35); if (Math.floor(u * 6) !== Math.floor((u - s.dt) * 6)) { s.hit(5.4, 0.3, { st: "stun", stT: 0.3 }); s.quake(0.16); } });
    s.spill("spark", 60, { y: 4, r: 1.5, v: 6, up: 4, size: 1, dur: 1.3 });
    yield* s.go(0.85, (u) => { look(tree, { gone: clamp(u * 1.6) }); look(burn, { gone: u }); wide = 1 - into(u); wind = 6 * (1 - u); });
  },
};
