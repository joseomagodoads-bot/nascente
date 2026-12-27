import { GOLD, LIGHT, RELIC, STEEL, WOOD } from "@/game/rites/matter";
import { clamp, into, lerp, look, out, rnd, smooth, spring, type Rite } from "@/game/rites/stage";
import { Sculpt, type Vec3 } from "@/game/sculpt";

/** Lâmina Reforjada: sete cacos se encaixam no ar numa espada de rei, que dá uma volta inteira e desce de ponta. */
const LEN = 13, BLUE = 0x6ac8ff, CUTS = [0, 1.7, 3.6, 5.3, 7.4, 9.5, 11.3, LEN];
/** Linha de quebra entre dois cacos: igual nos dois lados, para fecharem sem fresta. */
const crackY = (k: number, x: number) => (k === 0 || k === 7 ? CUTS[k] : CUTS[k] + Math.sin(x * 4 + k * 2.3) * 0.2 + Math.sin(x * 9 + k) * 0.1 + x * (k % 2 ? 0.35 : -0.4));
const half = (y: number) => (y < 0.4 ? 1.05 : y > 11 ? 0.92 * Math.max(0.01, (LEN - y) / 2) ** 0.8 : 1.02 - 0.1 * (y / 11) - 0.08 * Math.sin((y / 11) * Math.PI));

/** Caco `k` da lâmina, já na altura dele. */
function piece(k: number) {
  const s = new Sculpt();
  const at = (r: number, c: number): Vec3 => { const q = c / 4 - 1, y = lerp(crackY(k, q), crackY(k + 1, q), r / 7), w = half(y), a = Math.abs(q); return [q * w, y, (a < 0.3 ? 0.1 : a > 0.99 ? 0 : lerp(0.21, 0, (a - 0.3) / 0.7))]; };
  for (const d of [1, -1]) s.grid(8, 9, (r, c) => { const p = at(r, c); return [p[0], p[1], p[2] * d]; }, false, (x, y, _z, o) => { o.set(Math.abs(x) < half(y) * 0.3 ? 0x5a7a94 : Math.abs(x) > half(y) * 0.86 ? 0xf0faff : 0xa8c0d0); }, STEEL, 0, true);
  // Fratura acesa nas duas pontas.
  for (const e of [k, k + 1]) if (e > 0 && e < 7) s.tube(Array.from({ length: 9 }, (_, c) => { const q = c / 4 - 1, y = crackY(e, q); return [q * half(y) * 0.98, y, 0] as Vec3; }), [0.055], 0xc8f0ff, LIGHT, 0, { segs: 5, steps: 1 });
  // Uma runa por caco, nos dois lados.
  const y0 = (CUTS[k] + CUTS[k + 1]) / 2, b = (x: number, y: number, w: number, h: number, a: number) => { for (const z of [0.13, -0.13]) s.box([x, y0 + y, z], [w, h, 0.07], 0x8ae0ff, LIGHT, 0, [0, 0, a]); };
  if (k < 6) { b(0, 0, 0.09, 0.95, 0); if (k % 3 === 0) { b(0.13, 0.28, 0.36, 0.09, -0.7); b(0.13, 0, 0.36, 0.09, -0.7); } else if (k % 3 === 1) { b(-0.12, 0.2, 0.34, 0.09, 0.7); b(0.12, -0.2, 0.34, 0.09, 0.7); } else { b(0.12, 0.3, 0.34, 0.09, 0.8); b(-0.12, 0.3, 0.34, 0.09, -0.8); } }
  return s.build(false);
}
function hilt() {
  const s = new Sculpt();
  for (const d of [-1, 1]) { s.tube([[0, -0.2, 0], [d * 1.3, -0.15, 0], [d * 2.3, 0.35, 0], [d * 2.9, 0.15, 0], [d * 2.6, -0.2, 0]], [0.36, 0.3, 0.24, 0.16, 0.05], 0xe0b050, RELIC, 0, { segs: 9, steps: 5 }); s.ball([d * 2.35, 0.35, 0], 0.32, BLUE, LIGHT); s.cone([d * 0.8, 0, 0], 0.26, 1.1, 0xf0c860, GOLD, 0, [0, 0, -d * 0.2], 0.6); }
  s.ball([0, -0.1, 0], [0.75, 0.6, 0.45], 0xe0b050, RELIC); s.ball([0, -0.05, 0.38], [0.32, 0.36, 0.16], 0xc8f0ff, LIGHT); s.ball([0, -0.05, -0.38], [0.32, 0.36, 0.16], 0xc8f0ff, LIGHT);
  s.loft([[-3.4, 0.26, 0.26], [-2, 0.32, 0.3], [-0.5, 0.28, 0.26]], 0x2a3a5a, WOOD, 0, { segs: 10, steps: 4 });
  for (let i = 0; i < 9; i++) s.ring([0, -0.8 - i * 0.29, 0], [0.31, 0.31, 0.45], 0xd0a040, GOLD, 0, [Math.PI / 2 + 0.25, 0, 0]);
  s.ball([0, -3.75, 0], [0.55, 0.5, 0.55], 0xe0b050, RELIC); s.crystal([0, -4.2, 0], 0.3, 0.7, BLUE, LIGHT, 0, [Math.PI, 0, 0]);
  return s.build(false);
}
/** Faixa cortada no ar pela volta de 360 graus. */
function sweep() { const s = new Sculpt(); s.grid(56, 6, (r, c) => { const u = r / 55, a = u * Math.PI * 1.9, q = lerp(12.6, 12.6 - 4 * (1 - u) ** 0.8, c / 5); return [Math.sin(a) * q, Math.sin(c * 1.2) * 0.12, Math.cos(a) * q]; }, false, (x, _y, z, o) => { o.set(Math.hypot(x, z) > 12 ? 0xffffff : BLUE).multiplyScalar(0.9); }, LIGHT, 0, true); return s.build(false); }
/** Círculo de runas riscado no chão pela ponta. */
function seal() { const s = new Sculpt(); for (const q of [3.2, 4.9, 5.2]) s.tube(Array.from({ length: 49 }, (_, i) => [Math.sin(i * 0.1309) * q, 0.12, Math.cos(i * 0.1309) * q] as Vec3), [0.05], 0x8ae0ff, LIGHT, 0, { segs: 4, steps: 1 }); for (let i = 0; i < 14; i++) { const a = i * 0.4488, x = Math.sin(a) * 4.05, z = Math.cos(a) * 4.05, f = (dx: number, dz: number, w: number, l: number, r: number) => s.box([x + Math.cos(a) * dx + Math.sin(a) * dz, 0.12, z - Math.sin(a) * dx + Math.cos(a) * dz], [w, 0.05, l], 0xd8f6ff, LIGHT, 0, [0, a + r, 0]); f(0, 0, 0.1, 1.1, 0); f(0.18, 0.2, 0.1, 0.55, i % 2 ? 0.8 : -0.8); if (i % 3) f(-0.18, -0.2, 0.1, 0.5, i % 2 ? 0.8 : -0.8); } return s.build(false); }
function sliver() { const s = new Sculpt(); s.crystal([0, -0.6, 0], 0.14, 0.7, 0xd0ecff, STEEL, 0, [0.1, 0, 0.1]); s.crystal([0, 0, 0], 0.16, 0.9, 0xb0e8ff, STEEL); return s.build(false); }

export const runico: Rite = {
  parts: { ...Object.fromEntries(Array.from({ length: 7 }, (_, k) => [`p${k}`, () => piece(k)])), hilt, sweep, seal, sliver },
  *play(s) {
    s.fx.wide(1, 7);
    const sword = s.group(), grip = s.part("hilt", sword), bits = Array.from({ length: 7 }, (_, k) => { const g = s.group(sword), m = s.part(`p${k}`, g); const mid = (CUTS[k] + CUTS[k + 1]) / 2; m.position.y = -mid; return { g, m, mid, a: k * 2.4, r: rnd(4, 6.5), h: rnd(-3, 4), on: false }; });
    sword.position.set(0, 4.2, -5); sword.scale.setScalar(0.95);
    // Cacos vagando em volta; um a um eles voltam para casa.
    const T = 1.75;
    yield* s.go(T, (u) => {
      const t = u * T;
      grip.position.y = lerp(-9, 0, spring(t / 0.45)); look(grip, { heat: Math.max(0, 1 - t * 2) });
      bits.forEach((b, k) => { const v = into((t - 0.4 - k * 0.16) / 0.28), a = b.a + t * 1.5, q = b.r * 1.1 * Math.min(1, t * 2.6 + 0.2); b.g.position.set(lerp(Math.sin(a) * q, 0, v), lerp(6 + b.h + Math.sin(t * 3 + k) * 0.4, b.mid, v), lerp(Math.cos(a) * q * 0.6 + 2, 0, v)); b.g.rotation.set((1 - v) * (t * 2 + k), (1 - v) * (t * 1.5 + k * 2), (1 - v) * (t + k)); b.g.scale.setScalar(Math.min(1, t * 3)); if (v >= 1 && !b.on) { b.on = true; s.quake(0.12 + k * 0.05, 0.02); s.hit(5, 0.24); const w = s.world(0, 4.2 + CUTS[k] * 0.95, -5); s.fx.flakes(w.x, w.y, w.z, 9, [0xffffff, BLUE], 6, { up: 1, dur: 0.5, size: 0.09 }); s.also(s.go(0.3, (z) => { look(b.m, { heat: 1 - z }); })); } });
    });
    s.hold = true;
    // Inteira: brilha e deita.
    yield* s.go(0.4, (u) => { const k = smooth(u); sword.position.set(0, lerp(4.2, 1.7, k), lerp(-5, 0, k)); sword.rotation.set(0, 0, 0); sword.rotation.order = "YXZ"; sword.rotation.y = Math.PI * k; sword.rotation.x = k * Math.PI / 2; for (const b of bits) look(b.m, { heat: Math.sin(u * Math.PI) * 0.8 }); });
    // Volta inteira rente ao chão, com o pivô no inimigo.
    const arc = s.part("sweep", s.root, { alpha: 0.5 }); arc.position.y = 1.7; arc.castShadow = false; arc.visible = false; arc.scale.setScalar(0.72);
    let done = 0;
    for (const lap of [0, 1]) {
      arc.visible = true;
      yield* s.go(lap ? 0.36 : 0.46, (u) => { const a = Math.PI + (lap + (lap ? u : smooth(u))) * Math.PI * 2; sword.rotation.y = a; arc.rotation.y = a - Math.PI * 1.9; look(arc, { show: 1, gone: u > 0.7 && lap ? (u - 0.7) * 3 : 0.25 * (1 - Math.min(1, u * 3)) }); const q = Math.floor(u * 3); if (q + lap * 3 > done) { done = q + lap * 3; s.hit(7, 0.62, { knock: -0.4 }); s.quake(0.3, 0.02); s.dust(Math.sin(a) * 6, Math.cos(a) * 6, 1.8, 0xa8c8dc, 4); } });
    }
    arc.visible = false;
    // Sobe, vira a ponta para baixo, e desce até a guarda.
    yield* s.go(0.42, (u) => { const k = out(u); sword.position.y = lerp(1.7, 17, k); sword.rotation.x = lerp(Math.PI / 2, Math.PI, k); sword.rotation.y = Math.PI * (4 + k); });
    const ground = s.part("seal"); ground.scale.setScalar(0.001);
    s.also(s.go(0.35, (u) => { const k = out(u); ground.scale.set(k, 1, k); ground.rotation.y = (1 - k) * 2; }));
    yield 0.16;
    yield* s.go(0.13, (u) => { sword.position.y = lerp(17, 8.6, into(u)); });
    s.quake(1, 0.17); s.fx.impact(s.world(0, 1.5, 0), s.pal, 0.1);
    s.hit(7.2, 5.6, { st: "stun", stT: 1.4, up: 1.8, knock: 1.6 });
    s.spill("sliver", 60, { r: 1.2, v: 12, up: 12, size: 1.4, dur: 1.8 }); s.dust(0, 0, 4.5, 0xa8c8dc, 12);
    yield* s.go(0.7, (u) => { sword.rotation.z = Math.sin(u * 40) * 0.03 * (1 - u); for (const b of bits) look(b.m, { heat: u }); look(ground, { heat: 1 - u }); });
    // Volta a se quebrar, cada caco para o seu lado.
    s.hit(6, 1.2); s.quake(0.4);
    yield* s.go(0.9, (u) => { bits.forEach((b, k) => { b.g.position.x = Math.sin(b.a) * out(u) * 5; b.g.position.z = Math.cos(b.a) * out(u) * 5; b.g.rotation.x = u * (k - 3); look(b.m, { gone: clamp(u * 1.2), heat: 1 - u }); }); look(grip, { gone: u }); look(ground, { gone: u }); });
  },
};
