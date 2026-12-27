import { Clay } from "@/game/rites/clay";
import { BONE, GOLD, IRON, LIGHT, STEEL } from "@/game/rites/matter";
import { into, lerp, look, out, smooth, spring, type Rite } from "@/game/rites/stage";
import { Sculpt, type Vec3 } from "@/game/sculpt";

/** Coroa das Mil Espadas: a arena inteira fica dentro de uma coroa. As pontas são lâminas, e batem como ponteiro de relógio. */
const INK = 0x1c1626, VIOLET = 0x9a3aff, ROSE = 0xff427c, N = 12;

/** Uma ponta da coroa: feixe de espadas fundidas, deitado, lâmina para +z, cabo na origem. */
function prong() {
  const s = new Sculpt();
  const blade = (x: number, y: number, l: number, w: number, r: number, c: number) => { const p: [number, number][] = [[-1, 0], [-0.35, 0.12], [0, 0.18], [0.35, 0.12], [1, 0], [0.35, -0.12], [0, -0.18], [-0.35, -0.12]]; s.grid(6, 9, (i, j) => { const v = [0, 0.3, 0.62, 0.84, 0.95, 1][i], q = (i === 5 ? 0.01 : 1 - v * 0.35) * w, [a, b] = p[j % 8]; return [x + a * q + Math.sin(r) * v * l, y + b, v * l]; }, false, (_x, yy, _z, o) => { o.set(c); if (Math.abs(yy - y) < 0.02) o.set(0xe8e0f4); }, STEEL, 0, true); s.tube([[x, y + 0.16, 0.4], [x + Math.sin(r) * l * 0.8, y + 0.16, l * 0.8]], [0.06, 0.01], ROSE, LIGHT, 0, { segs: 4 }); s.box([x, y, -0.1], [w * 3.4, 0.3, 0.32], 0x6a5a30, GOLD); s.tube([[x, y, -0.2], [x, y, -1.5]], [0.15], INK, IRON, 0, { segs: 7 }); s.ball([x, y, -1.65], 0.27, ROSE, LIGHT, 0, [0, 0, 0], true); };
  blade(0, 0, 11, 0.85, 0, 0x8a84a0); blade(-0.95, -0.35, 7, 0.46, -0.05, 0x5a5470); blade(0.95, -0.35, 7, 0.46, 0.05, 0x5a5470); blade(-0.5, 0.45, 5.4, 0.34, -0.09, 0x4a4460); blade(0.55, 0.5, 4.8, 0.32, 0.1, 0x4a4460);
  return s.build(false);
}
/** Aro da coroa: placas de ferro com rubis e correntes. Raio 1. */
function band() { const s = new Sculpt(), T = Math.PI * 2; s.grid(6, 96, (r, c) => { const a = (c / 96) * T, y = [0, 0.02, 0.1, 0.15, 0.17, 0.17][r], q = [1.03, 1, 1, 1.02, 1.04, 1.0][r]; return [Math.sin(a) * q, y + (r > 2 ? Math.abs(Math.sin(a * 6)) * 0.05 : 0), Math.cos(a) * q]; }, true, INK, IRON, 0, true); for (let i = 0; i < 24; i++) { const a = (i / 24) * T, p: Vec3 = [Math.sin(a) * 1.01, 0.085, Math.cos(a) * 1.01]; if (i % 2) s.ball(p, [0.035, 0.035, 0.035], ROSE, LIGHT, 0, [0, 0, 0], true); else s.box(p, [0.09, 0.09, 0.03], 0x8a6a30, GOLD, 0, [0, a, 0.785]); } return s.build(false); }
/** Caveira do príncipe, joia do centro, que desce no fim com a sua própria coroa de lâminas. */
function skull() { const c = new Clay(0.2), s = new Sculpt(); c.ball([0, 1.5, 0], [1.4, 1.35, 1.5], 0xc8bcd8, BONE).ball([0, 0.62, 0.7], [0.85, 0.7, 0.7], 0xc8bcd8, BONE); c.both((d) => { c.ball([d * 0.52, 1.25, 1.2], [0.36, 0.3, 0.5], INK, BONE, { cut: true, k: 0.08, rot: [0, 0, d * 0.3] }).limb([d * 1.1, 1.9, 0], [d * 2.6, 3, -0.4], 0.34, 0.06, 0x3a2e4a, BONE); }); c.ball([0, 0.78, 1.45], [0.13, 0.22, 0.3], INK, BONE, { cut: true, k: 0.05 }); c.into(s, 44); for (const d of [-1, 1]) s.ball([d * 0.5, 1.22, 1.05], 0.19, ROSE, LIGHT); for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * 1.9; s.cone([Math.sin(a) * 0.68, 0.2, 0.6 + Math.cos(a) * 0.62], 0.1, 0.5, 0xe8e0f0, BONE, 0, [Math.PI, 0, 0]); } for (let i = 0; i < 11; i++) { const a = i * 0.571; s.crystal([Math.sin(a) * 1.25, 2.1, Math.cos(a) * 1.3], 0.2, i % 2 ? 1.6 : 2.6, 0x8a84a0, STEEL, 0, [Math.cos(a) * 0.3, 0, -Math.sin(a) * 0.3]); } return s.build(false); }
function gouge() { const s = new Sculpt(); s.grid(3, 20, (r, c) => { const u = c / 19; return [(r - 1) * 0.42 * Math.sin(u * Math.PI) ** 0.5, 0.11, u * 10.5]; }, false, 0xd8a0ff, LIGHT, 0, true); return s.build(false); }
function shiv() { const s = new Sculpt(); s.crystal([0, -0.2, 0], 0.16, 1.2, 0xa8a0c0, STEEL); s.box([0, -0.2, 0], [0.5, 0.09, 0.12], 0x8a6a30, GOLD); s.box([0, -0.45, 0], [0.1, 0.4, 0.1], INK, IRON); return s.build(false); }

export const bossTrevas: Rite = {
  parts: { prong, band, skull, gouge, shiv },
  *play(s) {
    s.fx.wide(0.95, 7.8); s.fx.dim(0.55, 6.5, s.pal);
    const R = s.reach, rim = s.part("band"), start = Math.atan2(s.hero.x, s.hero.z) + Math.PI, set = Array.from({ length: N }, (_, i) => { const a = start + (i / N) * Math.PI * 2, g = s.group(), m = s.part("prong", g); g.position.set(Math.sin(a) * (R + 1.5), 26, Math.cos(a) * (R + 1.5)); g.rotation.order = "YXZ"; g.rotation.y = a + Math.PI; return { a, g, m, out: 0 }; });
    // Forma de coroa: pontas para cima. Depois elas se deitam para dentro.
    yield* s.go(1, (u) => { const k = R * (1.9 - 0.82 * out(u)); rim.scale.set(k, 11, k); rim.position.y = lerp(16, 0.2, out(u)); rim.rotation.y = (1 - u) * 1.5; set.forEach((e, i) => { e.g.position.y = lerp(22, 2.1, out(u * 1.3 - i * 0.02)); e.g.rotation.x = -1.35; }); });
    s.quake(0.6, 0.05); rim.scale.set(R * 1.08, 11, R * 1.08);
    s.also(s.go(0.5, (u) => { set.forEach((e) => { e.g.rotation.x = lerp(-1.35, -0.12, spring(u)); }); }));
    const stab = (i: number, wait: number, m: number, w: number) => { const e = set[((i % N) + N) % N]; s.lane(Math.sin(e.a) * R, Math.cos(e.a) * R, e.a + Math.PI, R + 0.5, w, m, wait, { dur: 0.16 }); return (function* () { yield* s.go(wait - 0.12, (u) => { e.out = -1.6 * smooth(u); look(e.m, { heat: u * 0.4 }); set1(e); }); yield* s.go(0.12, (u) => { e.out = lerp(-1.6, R - 9, into(u)); e.g.rotation.x = lerp(-0.12, 0.1, u); set1(e); }); s.quake(0.4); const g = s.part("gouge"); g.position.set(Math.sin(e.a) * (R - 3), 0, Math.cos(e.a) * (R - 3)); g.rotation.y = e.a + Math.PI; g.scale.z = (R - 3) / 10.5; s.spill("shiv", 5, { x: Math.sin(e.a) * 4, z: Math.cos(e.a) * 4, v: 5, up: 7, dur: 1 }); s.also(s.go(0.9, (u) => { look(g, { gone: into(u) }); g.visible = u < 1; })); yield 0.1; yield* s.go(0.3, (u) => { e.out = lerp(R - 9, 0, smooth(u)); e.g.rotation.x = -0.12; set1(e); look(e.m, { heat: 0.4 * (1 - u) }); }); })(); };
    const set1 = (e: (typeof set)[number]) => { e.g.position.x = Math.sin(e.a) * (R + 1.5 - e.out); e.g.position.z = Math.cos(e.a) * (R + 1.5 - e.out); };
    yield 0.2;
    // O ponteiro dá a volta inteira, sempre para o mesmo lado.
    for (let i = 0; i < N; i++) { s.also(stab(i, 0.95, 1.1, 3)); yield 0.23; }
    yield 0.7;
    // Pares, depois ímpares.
    for (let i = 0; i < N; i += 2) s.also(stab(i, 1.05, 1.1, 2.7)); yield 1.15;
    for (let i = 1; i < N; i += 2) s.also(stab(i, 1.05, 1.1, 2.7)); yield 0.75;
    const king = s.part("skull"); king.scale.setScalar(2.4);
    s.mark(0, 0, 7.2, 1.6, 1.35);
    yield* s.go(1.18, (u) => { king.position.y = lerp(26, 13, out(u)); king.rotation.y = s.t * 2; look(king, { heat: u * 0.4 }); });
    yield* s.go(0.17, (u) => { king.position.y = lerp(13, -0.2, into(u)); });
    s.quake(1, 0.14); s.fx.impact(s.world(0, 1.2, 0), s.pal, 0.1); s.spill("shiv", 70, { r: 3, v: 12, up: 13, size: 1.6 }); s.dust(0, 0, 6, VIOLET, 12, 0, { up: 2, a: 0.6 });
    yield 0.45;
    yield* s.go(0.85, (u) => { for (const e of set) { e.g.position.y = 2.1 + into(u) * 8; look(e.m, { gone: u }); } look(rim, { gone: u }); look(king, { gone: u }); king.position.y = -0.2 - u; });
  },
};
