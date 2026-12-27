import { ICE, LIGHT } from "@/game/rites/matter";
import { into, lerp, look, out, put, rnd, smooth, spring, type Rite } from "@/game/rites/stage";
import { Sculpt, type Vec3 } from "@/game/sculpt";

/** Floco Absoluto: um floco de neve perfeito tomba sobre o inimigo, prende tudo num iceberg, e o iceberg quebra. */
const PALE = 0xd8f4ff, MID = 0x8fd4f4, DEEP = 0x4aa0dc;

/** Barra de gelo chanfrada de `a` a `b`. */
function spar(s: Sculpt, a: Vec3, b: Vec3, r: number, c: number) {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), nx = -dy / l, ny = dx / l;
  const at = (v: number, k: number): Vec3 => { const w = r * (v > 0.86 ? (1 - v) / 0.14 : 1), e: [number, number][] = [[1, 0], [0.35, 0.62], [-0.35, 0.62], [-1, 0], [-0.35, -0.62], [0.35, -0.62]], [q, z] = e[k % 6]; return [a[0] + dx * v + nx * q * w, a[1] + dy * v + ny * q * w, z * w]; };
  for (let k = 0; k < 6; k++) s.grid(5, 2, (i, j) => at([0, 0.3, 0.6, 0.86, 1][i], k + j), false, c, ICE, 0, true);
}
function flake() {
  const s = new Sculpt();
  for (let k = 0; k < 6; k++) {
    const a = k * 1.0472, u = (d: number, t: number): Vec3 => [Math.sin(a) * d + Math.cos(a) * t, Math.cos(a) * d - Math.sin(a) * t, 0];
    spar(s, u(0.4, 0), u(6.2, 0), 0.36, PALE);
    for (const [d, l] of [[1.7, 1], [2.9, 1.9], [4.1, 1.45], [5.1, 0.75]]) for (const t of [-1, 1]) { spar(s, u(d, 0), u(d + l * 0.62, t * l), 0.21, MID); if (l > 1.2) for (const q of [0.45, 0.75]) spar(s, u(d + l * 0.62 * q, t * l * q), u(d + l * 0.62 * q + 0.62, t * l * q), 0.12, PALE); }
    // Placa hexagonal entre os braços.
    const b = a + 0.5236; s.grid(3, 5, (r, c) => { const q = 0.6 + r * 0.55, w = (c / 4 - 0.5) * 1.0472; const g = q * Math.cos(0.5236) / Math.cos(w); return [Math.sin(b + w) * g, Math.cos(b + w) * g, r % 2 ? 0.16 : 0.05]; }, false, DEEP, ICE, 0, true);
  }
  s.ball([0, 0, 0], [0.5, 0.5, 0.32], 0xffffff, LIGHT);
  return s.build(false);
}
/** Pilar do iceberg: prisma quebrado, com veio claro. */
function berg() { const s = new Sculpt(); s.loft([[0, 1, 0.9], [2, 0.95, 0.85, 0.08], [4.2, 0.7, 0.62, 0.22], [5.4, 0.34, 0.3, 0.4], [6, 0.03, 0.03, 0.5]], (_x, y, _z, o) => { o.set(DEEP).lerp(o.clone().set(PALE), Math.min(1, y / 5)); }, ICE, 0, { segs: 6, steps: 1 }); s.crystal([0.8, 0, 0.3], 0.5, 2.8, MID, ICE, 0, [0.15, 0, -0.35]); s.crystal([-0.7, 0, 0.45], 0.42, 2, PALE, ICE, 0, [0.3, 0, 0.35]); return s.build(false); }
function shard() { const s = new Sculpt(); s.crystal([0, -0.7, 0], 0.4, 1.5, PALE, ICE); s.crystal([0, 0.5, 0], 0.38, 0.9, MID, ICE, 0, [Math.PI, 0, 0]); return s.build(false); }
/** Chão vitrificado, com as rachas que correm. */
function rink() { const s = new Sculpt(); s.grid(6, 48, (r, c) => { const a = (c / 48) * Math.PI * 2, k = (r / 5) * (6.6 + Math.sin(a * 7) * 0.7 + Math.sin(a * 13) * 0.4); return [Math.sin(a) * k, 0.1 + (r === 5 ? -0.06 : 0), Math.cos(a) * k]; }, true, (x, _y, z, o) => { o.set(Math.hypot(x, z) > 5.6 ? 0xf0fbff : 0x9cd8f0); }, ICE, 0, true); return s.build(false); }
function rift() { const s = new Sculpt(); for (let k = 0; k < 9; k++) { const p: Vec3[] = [[0, 2.6, 2.7]]; let x = 0, y = 2.6; const a = k * 0.698; for (let i = 0; i < 6; i++) { x += Math.sin(a + rnd(-0.6, 0.6)) * 0.75; y += Math.cos(a + rnd(-0.6, 0.6)) * 0.75; p.push([x, y, 2.75 - Math.abs(x) * 0.25]); } s.tube(p, [0.075, 0.05, 0.01], 0xffffff, LIGHT, 0, { segs: 4, steps: 1 }); } return s.build(false); }

export const criomante: Rite = {
  parts: { flake, berg, shard, rink, rift },
  *play(s) {
    s.fx.wide(1, 6.5);
    const tip = s.group(), star = s.part("flake", tip), floor = s.part("rink", s.root, { alpha: 0.72 });
    floor.scale.setScalar(0.001);
    let spin = 0, rate = 0.5;
    s.each((dt) => { spin += rate * dt; star.rotation.z = spin; });
    // De pé atrás do inimigo, como um vitral. Depois deita e cai.
    yield* s.go(1.15, (u) => { tip.position.set(0, lerp(13, 7.2, out(u)), -4.6); star.scale.setScalar(0.3 + 0.7 * spring(Math.min(1, u * 1.2))); look(star, { heat: 0.6 * (1 - u) }); });
    s.also(s.go(1, (u) => { for (let i = 0; i < 1; i++) { const w = s.world(rnd(-5, 5), 7, rnd(-5, 5)); s.fx.flakes(w.x, w.y - u * 2, w.z, 2, [0xffffff, 0xc8ecff], 3, { up: -2, dur: 1.4, size: 0.07 }); } }));
    yield* s.go(0.55, (u) => { const k = smooth(u); tip.rotation.x = k * Math.PI / 2; tip.position.set(0, 7.2 + Math.sin(u * 3) * 1.2, lerp(-4.6, 0, k)); rate = 0.5 + u * 7; });
    s.hold = true;
    yield* s.go(0.16, (u) => { tip.position.y = lerp(7.3, 0.6, into(u)); });
    s.quake(0.8, 0.1);
    s.hit(7, 3, { st: "freeze", stT: 1.2 });
    rate = 0.15;
    s.spill("shard", 26, { r: 5, v: 6, up: 7, size: 0.6 });
    s.also(s.go(0.45, (u) => { floor.scale.set(out(u), 1, out(u)); }));
    // O inverno sobe pelos braços do floco.
    const n = 17, ice = s.swarm("berg", n, s.root, { alpha: 0.86 }), seat = Array.from({ length: n }, (_, i) => { const r = i < 6 ? 2.1 : 4 + (i % 2) * 0.7, a = i < 6 ? i * 1.047 + 0.52 : i * 0.571; return { a, r, k: i < 6 ? rnd(1.05, 1.25) : rnd(0.4, 0.75), d: i < 6 ? 0.25 + (i % 3) * 0.05 : ((i * 0.37) % 0.3) }; });
    const grow = (u: number, shake = 0) => seat.forEach((p, i) => { const k = spring((u - p.d) / (1 - p.d - 0.01)) * p.k; put(ice, i, Math.sin(p.a) * p.r + Math.sin(s.t * 90 + i) * shake, 0, Math.cos(p.a) * p.r, u > p.d ? [p.k, Math.max(0.01, k), p.k] : 0, Math.cos(p.a) * (i < 6 ? -0.2 : 0.35), 0, Math.sin(p.a) * (i < 6 ? 0.2 : -0.35)); });
    yield* s.go(0.42, (u) => { grow(u); });
    s.hit(5, 2.2, { st: "freeze", stT: 1.8 }); s.quake(0.5, 0.05);
    yield 0.5;
    // Uma racha, silêncio, outra racha.
    const crack = s.part("rift");
    crack.scale.setScalar(0.4);
    for (const k of [0.5, 0.8, 1.2]) { crack.scale.set(k, k, 1.12); crack.position.y = 2.6 * (1 - k); s.quake(0.2, 0.03); yield* s.go(0.2, (u) => { grow(1, 0.03 * k * (1 - u)); look(ice, { heat: k * 0.25 }); }); }
    s.quake(1, 0.16);
    s.fx.impact(s.world(0, 2, 0), s.pal, 0.1);
    s.hit(8, 6, { up: 1.6, knock: 2, st: "chill", stT: 5 });
    ice.visible = crack.visible = star.visible = false;
    s.spill("shard", 90, { y: 1.5, r: 3, v: 13, up: 11, size: 1.5, dur: 2.2, bounce: 0.2 }); s.spill("shard", 70, { y: 3, r: 2, v: 7, up: 13, size: 0.7, dur: 2.2 });
    s.dust(0, 0, 5, 0xe4f6ff, 16, 0, { up: 1.5, a: 0.6 });
    yield 1.1;
    yield* s.go(0.8, (u) => { look(floor, { gone: u }); });
  },
};
