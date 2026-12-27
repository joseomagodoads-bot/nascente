import { GOLD, LIGHT, RELIC, STONE } from "@/game/rites/matter";
import { clamp, into, lerp, look, out, smooth, spring, type Rite } from "@/game/rites/stage";
import { Sculpt, type Vec3 } from "@/game/sculpt";

/** A Pirâmide Virada: a tumba da rainha paira de ponta para baixo, risca a areia com o sol e despenca. Só a sombra dos portais salva. */
const SAND = 0xd8b070, DARK = 0x8a6a3c, BLUE = 0x2ab0d8;

/** Ponta em y=0, base em y=9. Degraus, hieróglifos e um olho em cada face. */
function pyramid() {
  const s = new Sculpt();
  for (let i = 0; i < 15; i++) { const y = 0.9 + i * 0.58, w = 0.9 + i * 0.86; s.box([0, y, 0], [w, 0.56, w], i % 4 === 3 ? 0xe0b050 : i % 2 ? SAND : 0xc89c5c, i % 4 === 3 ? RELIC : STONE); }
  s.crystal([0, 0.95, 0], 0.75, 1.5, 0xffd060, GOLD, 0, [Math.PI, 0.785, 0]);
  for (let k = 0; k < 4; k++) {
    const a = k * 1.5708, at = (x: number, y: number, o: number): Vec3 => { const q = 0.45 + ((y - 0.9) / 0.58) * 0.43 + o; return [Math.sin(a) * q + Math.cos(a) * x, y, Math.cos(a) * q - Math.sin(a) * x]; };
    s.ball(at(0, 6.4, 0.25), [1.5, 0.62, 0.3], 0xf8f0d8, STONE, 0, [0.6, a, 0]); s.ball(at(0, 6.4, 0.48), [0.5, 0.52, 0.2], BLUE, LIGHT, 0, [0.6, a, 0]); s.ball(at(0, 6.38, 0.62), [0.2, 0.22, 0.12], 0x101820, STONE, 0, [0.6, a, 0]);
    s.tube([at(-1.7, 6.9, 0.4), at(0, 7.3, 0.5), at(1.8, 6.8, 0.4)], [0.05, 0.17, 0.05], 0xe0b050, GOLD, 0, { segs: 6 }); s.tube([at(-0.4, 5.8, 0.4), at(-0.7, 5, 0.35), at(-0.2, 4.6, 0.35)], [0.14, 0.1, 0.03], 0xe0b050, GOLD, 0, { segs: 6 });
    for (let i = 0; i < 9; i++) { const y = 2.2 + (i % 3) * 0.6, x = ((i / 3) | 0) - 1; s.box(at(x * (0.4 + y * 0.12), y, 0.2), [0.16 + (i % 2) * 0.14, 0.26, 0.12], BLUE, LIGHT, 0, [0, a, 0]); }
  }
  return s.build(false);
}
/** Tampa de cima: templo com sarcófago, para quando ela cai e fica cravada. */
function crown() { const s = new Sculpt(); s.box([0, 0.2, 0], [14, 0.5, 14], 0xe0b050, RELIC); for (let i = 0; i < 16; i++) { const a = (i / 4) | 0, u = (i % 4) / 4 - 0.375, p = u * 13; const [x, z] = [[p, 6.4], [6.4, -p], [-p, -6.4], [-6.4, p]][a]; s.cyl([x, 1.5, z], 0.34, 2.4, SAND, STONE); s.ball([x, 2.8, z], [0.5, 0.3, 0.5], BLUE, STONE, 0, [0, 0, 0], true); } return s.build(false); }
/** Portal de sombra: dois obeliscos e uma viga, abertos no meio. */
function gate() { const s = new Sculpt(); for (const d of [-1, 1]) { s.loft([[0, 0.62, 0.62], [4.6, 0.42, 0.42]], DARK, STONE, 0, { at: [d * 2.3, 0, 0], segs: 4, steps: 2 }); s.crystal([d * 2.3, 4.6, 0], 0.6, 1.1, 0xf0c860, GOLD); for (let i = 0; i < 5; i++) s.box([d * 2.3, 0.9 + i * 0.7, 0.46 - i * 0.02], [0.4, 0.3, 0.1], BLUE, LIGHT, 0, [0, 0, i]); } s.box([0, 4.3, 0], [4.3, 0.42, 0.6], DARK, STONE); s.ball([0, 4.75, 0], [0.7, 0.45, 0.3], 0xe0b050, RELIC); for (const d of [-1, 1]) for (let i = 0; i < 6; i++) s.tube([[d * 0.4, 4.75, 0], [d * (1 + i * 0.12), 5.1 + i * 0.13, 0], [d * (1.9 + i * 0.1), 5 + i * 0.24, 0]], [0.1, 0.14, 0.02], i % 2 ? BLUE : 0xe0b050, GOLD, 0, { segs: 5, flat: 0.3 }); return s.build(false); }
/** Raio de sol: de y=1 (ponta) a y=0. */
function ray() { const s = new Sculpt(); s.loft([[0, 1.5, 1.5], [0.12, 0.75, 0.75], [1, 0.22, 0.22]], 0xfff4c0, LIGHT, 0, { segs: 12, steps: 4 }); s.loft([[0, 2.1, 2.1], [0.05, 1.6, 1.6], [0.09, 1.2, 1.2]], 0xffb040, LIGHT, 0, { segs: 12, steps: 2 }); return s.build(false); }
function fulgurite() { const s = new Sculpt(); for (let i = 0; i < 8; i++) { const a = i * 0.785, l = 0.8 + (i % 3) * 0.5; s.crystal([Math.sin(a) * 0.9, -0.2, Math.cos(a) * 0.9], 0.3, l * 1.6, i % 2 ? 0xffe0a0 : BLUE, STONE, 0, [Math.cos(a) * 0.7, 0, -Math.sin(a) * 0.7]); } return s.build(false); }
function brick() { const s = new Sculpt(); s.box([0, 0, 0], [1, 0.6, 0.7], SAND, STONE); s.box([0.2, 0.32, 0], [0.4, 0.1, 0.3], BLUE, LIGHT); return s.build(false); }
/** Duna em anel, empurrada pela queda. */
function dune() { const s = new Sculpt(); s.grid(7, 60, (r, c) => { const a = (c / 60) * Math.PI * 2, v = r / 6; return [Math.sin(a) * (1 + (v - 0.5) * 0.4), Math.sin(v * Math.PI) * (0.9 + Math.sin(a * 7) * 0.25), Math.cos(a) * (1 + (v - 0.5) * 0.4)]; }, true, SAND, [0.95, 0, 0, 10], 0, true); return s.build(false); }

export const bossDeserto: Rite = {
  parts: { pyramid, crown, gate, ray, fulgurite, brick, dune },
  *play(s) {
    s.fx.wide(1, 7.8);
    const tomb = s.group(), rock = s.part("pyramid", tomb), roof = s.part("crown", tomb); roof.position.y = 9.3;
    let spin = 0.3; s.each((dt) => { tomb.rotation.y += dt * spin; });
    yield* s.go(1, (u) => { tomb.position.set(0, lerp(34, 11, out(u)), 0); });
    s.quake(0.4);
    // O sol passa pela ponta e procura o herói.
    for (let k = 0; k < 6; k++) {
      const h = s.hero, x = h.x, z = h.z;
      s.mark(x, z, 2.5, 1.05, 0.95);
      s.also((function* () {
        yield 0.82; const top = tomb.position.y + 0.2, m = s.part("ray"), dx = -x, dz = -z, l = Math.hypot(dx, top, dz);
        m.position.set(x, 0, z); m.rotation.set(Math.atan2(dz, top), 0, -Math.atan2(dx, Math.hypot(top, dz)));
        yield* s.go(0.13, (u) => { m.scale.set(u, l, u); }); s.quake(0.4); s.dust(x, z, 1.8, SAND, 6, 0, { up: 2 });
        const g = s.part("fulgurite"); g.position.set(x, 0, z);
        yield* s.go(0.35, (u) => { m.scale.set(1 - u, l, 1 - u); g.scale.setScalar(Math.max(0.001, spring(u) * 1.2)); }); m.visible = false;
        yield 1.6; yield* s.go(0.5, (u) => { look(g, { gone: u }); }); g.visible = false;
      })());
      yield 0.5;
    }
    yield 0.4;
    // Os portais se levantam onde há sombra; o resto é dela.
    const safe = s.doom(3, 1.7, 2.7, 3);
    for (const q of safe) { const g = s.part("gate"); g.position.set(q.x, -6, q.z); s.also((function* () { yield* s.go(0.6, (u) => { g.position.y = lerp(-6, 0, spring(u)); }); yield 3.1; yield* s.go(0.6, (u) => { look(g, { gone: u }); }); })()); s.dust(q.x, q.z, 2, SAND, 5); }
    yield* s.go(2.75, (u) => { spin = 0.3 + u * u * 9; tomb.position.y = 11 + smooth(u) * 9; look(rock, { heat: u * 0.55 }); if (Math.random() < 0.1) s.quake(0.15); });
    yield* s.go(0.25, (u) => { tomb.position.y = lerp(20, -1.6, into(u)); });
    spin = 0; s.quake(1, 0.14); s.fx.impact(s.world(0, 1, 0), s.pal, 0.1);
    s.spill("brick", 46, { r: 3, v: 13, up: 12, size: 1.2, dur: 1.6 });
    const w = s.part("dune"); s.dust(0, 0, 8, SAND, 16, 0, { up: 2 });
    yield* s.go(0.75, (u) => { const k = 2 + out(u) * (s.reach - 1); w.scale.set(k, 2.6 * Math.sin(clamp(u + 0.2) * Math.PI) + 0.01, k); look(w, { gone: into(u) }); look(rock, { heat: 0.55 * (1 - u) }); });
    w.visible = false;
    yield* s.go(0.8, (u) => { tomb.position.y = -1.6 - into(u) * 13; look(rock, { gone: u }); look(roof, { gone: u }); });
  },
};
