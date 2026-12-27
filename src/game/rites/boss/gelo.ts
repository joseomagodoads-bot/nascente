import { Clay } from "@/game/rites/clay";
import { BONE, DOWN, GOLD, ICE, IRON, LIGHT, WOOD } from "@/game/rites/matter";
import { clamp, into, lerp, look, out, put, rnd, type Rite } from "@/game/rites/stage";
import { Sculpt, type Vec3 } from "@/game/sculpt";

/** O Drakkar do Último Inverno: o navio funerário do rei atravessa a arena rasgando gelo, volta, volta, e cai do céu de proa. */
const OAK = 0x4a3424, ICY = 0xb8e4f8, DEEP = 0x4a94c8, L = 7;

/** Casco apontado para +z; quilha em y=0. */
function hull() {
  const s = new Sculpt();
  const wide = (u: number) => 2.05 * Math.sqrt(Math.max(0, 1 - Math.abs(u) ** 2.6)), low = (u: number) => 0.25 + Math.abs(u) ** 3 * 2.6;
  for (const d of [-1, 1]) for (let k = 0; k < 6; k++) s.grid(25, 3, (r, c) => { const u = (r / 24) * 2 - 1, v = (k + c / 2) / 6, w = wide(u) * Math.sin(v * 1.5) ** 0.7; return [d * (w + (c === 0 ? 0.07 : 0)), low(u) + v * (1.7 + Math.abs(u) ** 3 * 0.7), u * L]; }, false, k % 2 ? OAK : 0x5c4230, WOOD, 0, true);
  s.grid(15, 5, (r, c) => { const u = ((r / 14) * 2 - 1) * 0.86; return [(c / 2 - 1) * wide(u) * 0.86, low(u) + 0.9, u * L]; }, false, 0x3a281a, WOOD, 0, true);
  s.tube(Array.from({ length: 13 }, (_, i) => { const u = i / 6 - 1; return [0, low(u) - 0.12, u * L] as Vec3; }), [0.2], ICY, ICE, 0, { segs: 8 });
  // Escudos na borda, com umbigo de ferro.
  for (const d of [-1, 1]) for (let i = 0; i < 8; i++) { const u = -0.72 + i * 0.2, p: Vec3 = [d * (wide(u) + 0.12), low(u) + 1.62, u * L]; s.cyl(p, 0.56, 0.14, [0x9a2a2a, 0x2a4a7a, 0xc8a050][i % 3], WOOD, 0, [0, 0, Math.PI / 2]); s.ball([p[0] + d * 0.08, p[1], p[2]], 0.17, 0xb0b8c0, IRON, 0, [0, 0, 0], true); s.ring(p, [0.56, 0.56, 0.5], 0x8a94a0, IRON, 0, [0, Math.PI / 2, 0]); }
  // Rabo enrolado na popa.
  s.tube([[0, 2.6, -L + 0.2], [0, 4.4, -L - 0.7], [0, 5.6, -L - 0.2], [0, 5.3, -L + 0.8], [0, 4.7, -L + 0.4]], [0.4, 0.34, 0.26, 0.18, 0.05], OAK, WOOD, 0, { segs: 8, steps: 5 });
  // Pingentes de gelo.
  for (let i = 0; i < 26; i++) { const u = -0.9 + i * 0.07, d = i % 2 ? 1 : -1; s.cone([d * wide(u) * 0.96, low(u) + 1.1, u * L], 0.12, 0.6 + (i % 4) * 0.22, ICY, ICE, 0, [Math.PI, 0, 0]); }
  // A pira do rei no convés.
  s.box([0, 1.5, -1.5], [1.3, 0.5, 2.6], 0x2c1e14, WOOD); s.box([0, 1.85, -1.5], [0.8, 0.3, 2.1], 0xc8d8e0, DOWN); s.box([0, 2.1, -1.4], [0.13, 0.1, 1.7], 0xe0e8f0, IRON); s.ring([0, 2.1, -2.5], [0.3, 0.3, 0.6], 0xf0c860, GOLD, 0, [1.2, 0, 0]);
  return s.build(false);
}
/** Cabeça de dragão da proa. */
function prow() { const c = new Clay(0.2), s = new Sculpt(); c.vine([[0, 2.2, 0], [0, 4, 0.9], [0, 5.6, 0.7], [0, 6.4, 1.5]], [0.62, 0.55, 0.52, 0.62], OAK, WOOD).limb([0, 6.4, 1.6], [0, 6.1, 3.1], 0.6, 0.34, 0x5c4230, WOOD).ball([0, 5.75, 2.4], [0.36, 0.14, 0.9], 0x1a0e08, WOOD, { cut: true, k: 0.06 }); c.both((d) => { c.limb([d * 0.35, 6.8, 1.4], [d * 0.8, 7.9, 0.1], 0.2, 0.05, 0xd8d0b8, BONE, { k: 0.08 }).ball([d * 0.4, 6.62, 2], [0.18, 0.16, 0.24], 0x1a0e08, WOOD, { cut: true, k: 0.04 }); }); c.into(s, 40); for (const d of [-1, 1]) { s.ball([d * 0.4, 6.62, 2], 0.13, 0x8af0ff, LIGHT); for (let i = 0; i < 4; i++) s.cone([d * 0.24, 5.95, 2 + i * 0.28], 0.08, 0.36, 0xe8f8ff, ICE, 0, [Math.PI, 0, 0]); } for (let i = 0; i < 9; i++) s.cone([0, 3 + i * 0.42, -0.05 + Math.sin(i * 0.5) * 0.55], 0.16, 0.7, ICY, ICE, 0, [-1.1, 0, 0]); return s.build(false); }
/** Mastro e vela rasgada, com o corvo do rei. */
function sail() { const s = new Sculpt(); s.tube([[0, 1, 0], [0, 9.4, 0]], [0.24, 0.13], OAK, WOOD, 0, { segs: 8 }); s.tube([[-3.4, 8.4, 0.1], [3.4, 8.4, 0.1]], [0.14, 0.18, 0.14], OAK, WOOD, 0, { segs: 7 }); for (let k = 0; k < 8; k++) s.grid(12, 3, (r, c) => { const v = r / 11, x = -3.2 + (k + c / 2) * 0.8, rag = k % 3 === 1 ? 0.78 : 1; return [x, 8.3 - v * 5.4 * rag, Math.sin(v * 2.9) * 1.7 * (1 - (x / 5) ** 2)]; }, false, k % 2 ? 0xc8dce8 : 0x3a5a8a, DOWN, 0, true); s.ball([0, 6.3, 1.78], [0.5, 0.8, 0.1], 0x101820, DOWN); for (const d of [-1, 1]) for (let i = 0; i < 5; i++) s.tube([[d * 0.3, 6.6, 1.8], [d * (1 + i * 0.12), 6.9 - i * 0.32, 1.72], [d * (1.9 - i * 0.12), 6.6 - i * 0.5, 1.5]], [0.12, 0.17, 0.02], 0x101820, DOWN, 0, { segs: 4, flat: 0.3 }); return s.build(false); }
function oar() { const s = new Sculpt(); s.tube([[0, 0, 0], [3, -1.1, 0]], [0.08, 0.07], 0x6a4c30, WOOD, 0, { segs: 6 }); s.box([3.2, -1.2, 0], [0.9, 0.08, 0.34], 0x6a4c30, WOOD, 0, [0, 0, -0.35]); return s.build(false); }
/** Crista de gelo que fica no rasto. */
function reef() { const s = new Sculpt(); for (let i = 0; i < 5; i++) { const d = i % 2 ? 1 : -1; s.crystal([d * (0.4 + i * 0.12), -0.3, (i - 2) * 0.3], 0.36, 1.3 + (i % 3) * 0.7, i % 2 ? ICY : DEEP, ICE, 0, [0.1 * i, i, -d * 0.55]); } return s.build(false); }
function splint() { const s = new Sculpt(); s.box([0, 0, 0], [0.2, 1.3, 0.1], OAK, WOOD, 0, [0.1, 0, 0.1]); s.crystal([0.2, -0.3, 0], 0.17, 0.7, ICY, ICE); return s.build(false); }

export const bossGelo: Rite = {
  parts: { hull, prow, sail, oar, reef, splint },
  *play(s) {
    s.fx.wide(0.9, 7.6);
    const R = s.reach, ship = s.group(), wood = s.part("hull", ship), beast = s.part("prow", ship), cloth = s.part("sail", ship, { wave: 0.05 }), oars = s.swarm("oar", 12, ship);
    beast.position.z = L - 1.4; ship.visible = false; ship.scale.setScalar(1.15); ship.rotation.order = "YXZ";
    s.each(() => { for (let i = 0; i < 12; i++) { const d = i % 2 ? 1 : -1, a = Math.sin(s.t * 9) * 0.5; put(oars, i, d * 1.85, 1.9, -3.4 + (i >> 1) * 1.25, 1, 0, d > 0 ? a : Math.PI - a, Math.cos(s.t * 9) * 0.22 * d * d); } });
    yield 0.2;
    let from = Math.atan2(-s.hero.x, -s.hero.z);
    for (let k = 0; k < 4; k++) {
      // Vem da borda mais longe do herói e passa por onde ele está.
      const h = s.hero, x0 = Math.sin(from) * R, z0 = Math.cos(from) * R, a = Math.atan2(h.x - x0, h.z - z0), len = Math.min(R * 2, 2 * Math.abs(x0 * Math.sin(a) + z0 * Math.cos(a))), wait = 1.15;
      s.lane(x0, z0, a, len, 4.8, 1.2, wait, { dur: 0.45 });
      const at = (d: number, y = 0) => { ship.position.set(x0 + Math.sin(a) * d, y, z0 + Math.cos(a) * d); };
      ship.visible = true; ship.rotation.set(0, a, 0); for (const m of [wood, beast, cloth, oars]) look(m, { gone: 0 });
      yield* s.go(wait - 0.12, (u) => { at(-13 + out(u) * 4, lerp(-6, 0, out(u * 1.6))); ship.rotation.x = -0.12 * u; if (Math.random() < 0.3) s.dust(x0, z0, 1.8, 0xd8f0ff, 3); });
      const m = 13, ridge = s.swarm("reef", m); let shed = -1;
      yield* s.go(0.62, (u) => { const d = -9 + u * (len + 13); at(d, Math.sin(u * 14) * 0.15); ship.rotation.x = -0.05; const i = Math.floor(((d + 4) / len) * m); while (shed < i && shed < m - 1) { shed++; const q = ((shed + 0.5) / m) * len, x = x0 + Math.sin(a) * q, z = z0 + Math.cos(a) * q, j = shed; s.dust(x, z, 1.5, 0xe0f4ff, 2); s.quake(0.35); s.also(s.go(0.3, (v) => { put(ridge, j, x, lerp(-2, 0, out(v)), z, 1.1, 0, a, 0); })); } });
      s.also((function* () { yield 0.9; yield* s.go(0.4, (u) => { look(ridge, { gone: u }); }); ridge.visible = false; })());
      ship.visible = false; from = Math.atan2(ship.position.x, ship.position.z);
    }
    // A última viagem é para baixo.
    const h = s.hero; s.mark(h.x, h.z, 5.2, 1.7, 1.35);
    ship.visible = true;
    yield* s.go(1.12, (u) => { ship.position.set(h.x, 32 - u * 3, h.z); ship.rotation.set(Math.PI / 2 * clamp(u * 1.5), Math.sin(u * 2) * 0.3, 0); });
    yield* s.go(0.23, (u) => { ship.position.y = lerp(29, 6.4, into(u)); });
    s.quake(1, 0.14); s.fx.impact(s.world(h.x, 1, h.z), s.pal, 0.09); s.wave(h.x, h.z, 17, 0.8);
    s.spill("splint", 60, { x: h.x, z: h.z, r: 2, v: 12, up: 12, size: 1.4 }); s.dust(h.x, h.z, 5, 0xe0f4ff, 14, 0, { up: 2 });
    const base = s.swarm("reef", 9); s.also(s.go(0.3, (u) => { for (let i = 0; i < 9; i++) { const a = i * 0.698; put(base, i, h.x + Math.sin(a) * 3.4, lerp(-3, 0, out(u)), h.z + Math.cos(a) * 3.4, 1.7 + rnd(0, 0.02), Math.cos(a) * 0.4, a, -Math.sin(a) * 0.4); } }));
    yield 0.6;
    yield* s.go(0.9, (u) => { ship.position.y = 6.4 - into(u) * 9; for (const m of [wood, beast, cloth, oars, base]) look(m, { gone: u }); });
  },
};
