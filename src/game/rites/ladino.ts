import { GOLD, IRON, LIGHT, RELIC, STEEL, STONE } from "@/game/rites/matter";
import { into, lerp, look, out, put, spring, type Rite } from "@/game/rites/stage";
import { Sculpt, type Vec3 } from "@/game/sculpt";

/** Armadilha do Século: a boca de ferro já estava enterrada. A moeda cai no gatilho, e ela fecha. */
const R = 5.4;

function mouth() {
  const s = new Sculpt(), arc: Vec3[] = Array.from({ length: 17 }, (_, i) => { const a = (i / 16) * Math.PI; return [Math.cos(a) * R, 0, Math.sin(a) * R]; });
  s.tube(arc, [0.34], 0x4a4e4a, IRON, 0, { segs: 8, steps: 2, flat: 0.8 });
  s.tube(arc.map(([x, y, z]): Vec3 => [x * 0.93, y + 0.16, z * 0.93]), [0.12], 0x9ad46a, LIGHT, 0, { segs: 5, steps: 2 });
  for (let i = 1; i < 14; i++) {
    const a = (i / 14) * Math.PI, big = i % 2 ? 2.4 : 1.7;
    // Dente curvo, com raiz e gume.
    s.tube([[Math.cos(a) * R, 0.1, Math.sin(a) * R], [Math.cos(a) * R * 0.99, big * 0.55, Math.sin(a) * R * 1.01], [Math.cos(a) * R * 0.86, big * 1.1, Math.sin(a) * R * 0.87]], [0.46, 0.32, 0.01], 0xd4d8cc, STEEL, 0, { segs: 6, steps: 4, flat: 0.6 });
    s.ball([Math.cos(a) * R * 1.03, 0.02, Math.sin(a) * R * 1.03], 0.24, 0x2c302c, IRON, 0, [0, 0, 0], true);
  }
  return s.build(false);
}
function plate() {
  const s = new Sculpt();
  s.cyl([0, 0, 0], 1.7, 0.2, 0x5a5e54, IRON); s.cyl([0, 0.14, 0], 1.4, 0.12, 0xb98a3a, RELIC); s.ring([0, 0.22, 0], [1.1, 1.1, 0.4], 0xe0b050, GOLD, 0, [Math.PI / 2, 0, 0]);
  // Caveira gravada no gatilho.
  s.ball([0, 0.2, -0.1], [0.55, 0.14, 0.5], 0xe8c870, GOLD); s.box([0, 0.22, 0.45], [0.55, 0.14, 0.34], 0xe8c870, GOLD); for (const x of [-1, 1]) s.ball([x * 0.22, 0.31, -0.05], [0.15, 0.06, 0.15], 0x1a2010, IRON);
  for (const x of [-1, 1]) {
    s.box([x * 3.1, -0.05, 0], [3, 0.24, 0.55], 0x3c403a, IRON);
    // Molas de folha dos dois lados: é delas a força.
    for (let i = 0; i < 6; i++) s.ring([x * R, 0.1 + i * 0.2, 0], [0.55 - i * 0.02, 0.55 - i * 0.02, 0.6], i % 2 ? 0x8a9088 : 0x5e645c, STEEL, 0, [Math.PI / 2, 0, 0]);
    s.cyl([x * R, 0.3, 0], 0.18, 1.7, 0x2c302c, IRON);
  }
  return s.build(false);
}
function link() { const s = new Sculpt(); s.ring([0, 0, 0], [0.24, 0.38, 0.5], 0x5a5e58, IRON); return s.build(false); }
function coin() {
  const s = new Sculpt();
  s.cyl([0, 0, 0], 0.5, 0.1, 0xf0c040, GOLD); s.ring([0, 0.05, 0], [0.42, 0.42, 0.25], 0xffe28a, GOLD, 0, [Math.PI / 2, 0, 0]); s.ring([0, -0.05, 0], [0.42, 0.42, 0.25], 0xffe28a, GOLD, 0, [Math.PI / 2, 0, 0]);
  for (const y of [0.07, -0.07]) { s.box([0, y, 0], [0.12, 0.05, 0.42], 0xffe28a, GOLD); s.box([0, y, 0.1], [0.32, 0.05, 0.1], 0xffe28a, GOLD); }
  return s.build(false);
}
function clod() { const s = new Sculpt(); s.ball([0, 0, 0], [0.5, 0.35, 0.42], 0x5c4630, STONE, 0, [0.3, 0, 0], true); return s.build(false); }

export const ladino: Rite = {
  parts: { mouth, plate, link, coin, clod },
  *play(s) {
    s.fx.wide(0.6, 5.5);
    const trap = s.group(), base = s.part("plate", trap), front = s.group(trap), back = s.group(trap);
    const jaws = [s.part("mouth", front), s.part("mouth", back)];
    back.rotation.y = Math.PI;
    const chains = s.swarm("link", 44);
    const shut = (k: number) => { jaws[0].rotation.x = -k; jaws[1].rotation.x = -k; };
    const slack = (k: number, y: number) => { for (let i = 0; i < 44; i++) { const e = Math.floor(i / 11), a = 0.785 + e * 1.571, u = (i % 11) / 10, d = lerp(R * 0.9, 9.5, u); put(chains, i, Math.sin(a) * d, y + (1 - k) * -Math.sin(u * Math.PI) * 0.4 + 0.45 * (1 - u) * 1.4, Math.cos(a) * d, 0.85, i % 2 ? 1.57 : 0, a + 1.57, 0); } };
    s.quake(0.4);
    s.spill("clod", 40, { r: R, v: 3, up: 9, size: 0.7 });
    for (let i = 0; i < 6; i++) s.dust(Math.sin(i) * R, Math.cos(i) * R, 1.6, 0x6a5238, 4);
    yield* s.go(0.42, (u) => { trap.position.y = lerp(-1.6, 0.25, spring(u)); slack(0, 0); });
    s.hold = true;
    // A moeda sai do dedo de quem armou tudo.
    const c = s.part("coin"), h = s.hero;
    yield* s.go(0.62, (u) => { c.position.set(lerp(h.x, 0, u), 1.4 + Math.sin(u * Math.PI) * 5.4 - u, lerp(h.z, 0, u)); c.rotation.set(u * 22, 0, 0.4); c.scale.setScalar(1.3); });
    look(base, { heat: 0.8 });
    yield 0.1;
    yield* s.go(0.085, (u) => { shut(into(u) * 1.32); });
    c.visible = false;
    s.quake(0.95, 0.13);
    s.hit(5, 4, { st: "bleed", stT: 6 });
    s.spill("clod", 24, { r: 3, v: 6, up: 6, size: 0.5 });
    yield* s.go(0.3, (u) => { shut(1.32 - Math.sin(u * 14) * 0.07 * (1 - u)); look(base, { heat: 0.8 * (1 - u) }); });
    // As correntes esticam e a mordida aperta.
    for (let k = 0; k < 3; k++) {
      yield* s.go(0.26, (u) => { slack(out(u), 0.1); shut(1.32 - 0.16 * out(u) + 0.02 * k); trap.rotation.y = Math.sin(u * 20) * 0.05; });
      yield* s.go(0.07, (u) => { shut(1.16 + (0.22 + 0.03 * k) * into(u)); });
      s.quake(0.4, 0.04);
      s.hit(5, 1, { st: "bleed", stT: 6 });
      s.spill("coin", 9, { y: 2, r: 1, v: 5, up: 7, size: 0.5 });
      for (const j of jaws) look(j, { heat: 0.2 + k * 0.25 });
    }
    yield 0.16;
    // O cofre estava embaixo: a boca se abre num estouro de ouro.
    s.quake(1, 0.13);
    s.hit(6.8, 4.2, { up: 2, knock: 2, st: "bleed", stT: 6 });
    s.spill("coin", 90, { y: 0.6, r: 1.4, v: 9, up: 17, size: 0.75, dur: 2.3, bounce: 0.5 });
    s.spill("coin", 40, { y: 1, r: 0.6, v: 4, up: 23, size: 0.95, dur: 2.3, bounce: 0.5 });
    yield* s.go(0.35, (u) => { shut(lerp(1.38, -0.25, out(u))); });
    yield 0.75;
    yield* s.go(0.8, (u) => { trap.position.y = 0.25 - into(u) * 2.4; look(chains, { gone: u }); for (const j of jaws) look(j, { gone: into(u) }); });
  },
};
