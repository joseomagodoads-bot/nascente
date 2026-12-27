import { Clay } from "@/game/rites/clay";
import { DOWN, LIGHT, STONE, WOOD } from "@/game/rites/matter";
import { into, lerp, look, out, rnd, smooth, spring, type Rite } from "@/game/rites/stage";
import { Sculpt, type Vec3 } from "@/game/sculpt";

/** A Floresta de Pé: um cervo tão alto que a barriga some nas copas. Só se veem as pernas, e onde ele pisa nasce árvore. */
const BARK = 0x5a4228, DARK = 0x38281a, MOSS = 0x6e9440, GLOW = 0xa8ff90;

/** Perna de raiz trançada, casco no chão, 17 blocos de altura. */
function leg() {
  const c = new Clay(0.3), s = new Sculpt();
  c.vine([[0, 0.9, 0], [0.1, 3, -0.1], [0, 6.2, 0.35], [0.1, 7.1, 0.45], [0, 11, -0.5], [0, 17, -0.2]], [0.72, 0.6, 0.72, 0.95, 0.95, 1.9], BARK, WOOD);
  for (let i = 0; i < 4; i++) c.vine(Array.from({ length: 7 }, (_, k) => { const u = k / 6, a = i * 1.57 + u * 4, q = lerp(0.62, 1.3, u * u); return [Math.sin(a) * q, 0.8 + u * 14, Math.cos(a) * q + (u > 0.3 && u < 0.6 ? 0.3 : 0)] as Vec3; }), [0.24, 0.28, 0.3, 0.32, 0.36, 0.44, 0.5], i % 2 ? 0x6e5232 : DARK, WOOD, { k: 0.15 });
  for (const d of [-1, 1]) c.limb([d * 0.42, 1.1, 0.1], [d * 0.55, 0.1, 0.75], 0.6, 0.62, 0x241a12, STONE, { k: 0.12 });
  c.into(s, 64);
  for (let i = 0; i < 16; i++) { const a = i * 2.4, y = 2 + i * 0.85; s.ball([Math.sin(a) * 0.8, y, Math.cos(a) * 0.8 + 0.1], [0.42, 0.2, 0.42], i % 3 ? MOSS : 0x8ab050, DOWN, 0, [0, 0, 0], true); if (i % 4 === 0) s.tube([[Math.sin(a) * 0.9, y, Math.cos(a) * 0.9], [Math.sin(a) * 1.3, y - 0.8, Math.cos(a) * 1.3], [Math.sin(a) * 1.35, y - 2.2, Math.cos(a) * 1.35]], [0.07, 0.05, 0.01], MOSS, DOWN, 0, { segs: 5 }); }
  for (let i = 0; i < 7; i++) s.box([Math.sin(i * 2.1) * 0.66, 3 + i * 0.9, 0.62 + (i > 2 && i < 6 ? 0.45 : 0)], [0.09, 0.4, 0.08], GLOW, LIGHT, 0, [0, 0, i]);
  return s.build(false);
}
/** Barriga e peito, com raízes penduradas, vistos de baixo. */
function belly() {
  const c = new Clay(0.9), s = new Sculpt();
  c.ball([0, 0, 0], [3.6, 2.6, 6.4], BARK, WOOD).ball([0, 0.6, 5], [3, 3, 2.8], 0x64492c, WOOD).ball([0, 0.6, -5], [3.2, 2.8, 2.6], 0x64492c, WOOD).limb([0, 1.5, 6], [0, 5, 9.5], 1.9, 1.3, BARK, WOOD);
  c.into(s, 46);
  for (let i = 0; i < 46; i++) { const a = i * 2.4, k = Math.sqrt(i / 46), x = Math.sin(a) * k * 3.2, z = Math.cos(a) * k * 7, y = -2.3 * Math.sqrt(Math.max(0, 1 - k * k)); if (i % 2) s.tube([[x, y, z], [x + 0.2, y - 1.4, z], [x - 0.1, y - 2.6 - (i % 5) * 0.4, z + 0.2]], [0.1, 0.07, 0.01], i % 4 === 1 ? MOSS : DARK, i % 4 === 1 ? DOWN : WOOD, 0, { segs: 5 }); else s.ball([x, y + 0.2, z], [0.9, 0.4, 0.9], i % 3 ? MOSS : 0x54783a, DOWN, 0, [0, 0, 0], true); }
  return s.build(false);
}
/** Árvore que nasce na pegada. */
function sprout() { const s = new Sculpt(); s.tube([[0, -0.3, 0], [0.15, 1.2, 0.05], [-0.05, 2.6, 0]], [0.34, 0.2, 0.12], BARK, WOOD, 0, { segs: 7 }); for (let k = 0; k < 4; k++) for (let i = 0; i < 8; i++) { const a = i * 0.785 + k * 0.4, q = 1.35 - k * 0.3, y = 1.5 + k * 0.72; s.tube([[0, y + 0.35, 0], [Math.sin(a) * q * 0.6, y + 0.25, Math.cos(a) * q * 0.6], [Math.sin(a) * q, y - 0.2, Math.cos(a) * q]], [0.2, 0.34, 0.02], (i + k) % 3 ? 0x4a7a34 : MOSS, DOWN, 0, { segs: 5, flat: 0.35 }); } for (let i = 0; i < 5; i++) s.ball([Math.sin(i * 1.3) * 0.9, 1.7 + i * 0.4, Math.cos(i * 1.3) * 0.9], 0.08, GLOW, LIGHT, 0, [0, 0, 0], true); return s.build(false); }
/** Pegada rachada: casco fendido aberto na terra. */
function print() { const s = new Sculpt(); for (const d of [-1, 1]) s.ball([d * 0.62, 0.03, 0.2], [0.56, 0.07, 1.15], 0x1c140c, STONE, 0, [0, d * 0.2, 0]); for (let i = 0; i < 11; i++) { const a = i * 0.571, l = 1.9 + (i % 3) * 0.8; s.tube([[Math.sin(a) * 0.9, 0.08, Math.cos(a) * 0.9], [Math.sin(a + 0.14) * l * 0.7, 0.1, Math.cos(a + 0.14) * l * 0.7], [Math.sin(a) * l, 0.06, Math.cos(a) * l]], [0.12, 0.08, 0.01], i % 2 ? GLOW : DARK, i % 2 ? LIGHT : STONE, 0, { segs: 4 }); } return s.build(false); }
function clod() { const s = new Sculpt(); s.crystal([0, -0.4, 0], 0.42, 0.85, 0x4a3826, STONE); s.ball([0, 0.25, 0], [0.4, 0.16, 0.38], MOSS, DOWN, 0, [0, 0, 0], true); return s.build(false); }

export const bossFloresta: Rite = {
  parts: { leg, belly, sprout, print, clod },
  *play(s) {
    s.fx.wide(0.9, 7.6);
    const body = s.group(), hull = s.part("belly", body), legs = Array.from({ length: 4 }, (_, i) => { const m = s.part("leg"); m.position.set(i % 2 ? 3 : -3, 20, i < 2 ? 5 : -5); return { m, x: 0, z: 0 }; });
    legs.forEach((l) => { l.x = l.m.position.x; l.z = l.m.position.z; });
    // A barriga segue a média das pernas, bem devagar.
    let high = 26;
    s.each((dt) => { const x = legs.reduce((t, l) => t + l.m.position.x, 0) / 4, z = legs.reduce((t, l) => t + l.m.position.z, 0) / 4, k = Math.min(1, dt * 2); body.position.x += (x - body.position.x) * k; body.position.z += (z - body.position.z) * k; body.position.y = high + Math.sin(s.t * 2.2) * 0.4; });
    s.also(s.go(1.3, (u) => { high = lerp(30, 18.4, out(u)); }));
    const tread = function* (i: number, x: number, z: number, r: number, m: number, wait: number) {
      const l = legs[i], x0 = l.x, z0 = l.z, y0 = l.m.position.y; l.x = x; l.z = z;
      s.mark(x, z, r, m, wait);
      yield* s.go(wait - 0.16, (u) => { const k = smooth(u); l.m.position.set(lerp(x0, x, k), Math.max(5.5 * Math.sin(Math.min(1, u * 1.25) * Math.PI * 0.62), lerp(y0, 5, k)), lerp(z0, z, k)); l.m.rotation.x = Math.sin(u * Math.PI) * 0.22; });
      const y = l.m.position.y; yield* s.go(0.16, (u) => { l.m.position.y = lerp(y, 0, into(u)); l.m.rotation.x = 0; });
      s.quake(0.6); s.dust(x, z, r * 0.7, 0x5a4a34, 9); s.spill("clod", 14, { x, z, r: r * 0.5, v: 6, up: 8, size: 0.9, dur: 1.3 });
      const mark = s.part("print"); mark.position.set(x, 0, z); mark.scale.setScalar(r * 0.42); mark.rotation.y = rnd(-0.4, 0.4);
      const tree = s.part("sprout"), a = rnd(0, 6.28); tree.position.set(x + Math.sin(a) * r * 0.75, 0, z + Math.cos(a) * r * 0.75); tree.scale.setScalar(0.001);
      yield 0.12; yield* s.go(0.5, (u) => { tree.scale.setScalar(Math.max(0.001, spring(u) * 1.15)); });
    };
    yield 0.35;
    for (let k = 0; k < 7; k++) { const h = s.hero; s.also(tread([0, 3, 1, 2][k % 4], h.x + rnd(-0.8, 0.8), h.z + rnd(-0.8, 0.8), 3, 1.15, 1.15)); yield 0.66; }
    yield 0.75;
    // Empina: as duas da frente descem juntas.
    const h = s.hero; s.also(s.go(0.9, (u) => { hull.rotation.x = -0.35 * Math.sin(u * Math.PI); }));
    s.also(tread(0, h.x - 2, h.z, 3.9, 1.4, 1.35)); yield* tread(1, h.x + 2, h.z, 3.9, 1.4, 1.35);
    s.wave(h.x, h.z, 17, 0.8); s.quake(1, 0.1); s.fx.impact(s.world(h.x, 0.6, h.z), s.pal, 0.08); s.spill("clod", 40, { x: h.x, z: h.z, r: 3, v: 10, up: 11, size: 1.3 });
    yield 0.35;
    yield* s.go(0.9, (u) => { high = 18.4 + into(u) * 14; legs.forEach((l, i) => { l.m.position.y = into(Math.min(1, u * 1.2 - i * 0.04)) * 20; look(l.m, { gone: u }); }); look(hull, { gone: u }); });
  },
};
