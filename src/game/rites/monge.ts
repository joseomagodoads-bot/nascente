import { Clay } from "@/game/rites/clay";
import { DOWN, GOLD, LIGHT, STONE } from "@/game/rites/matter";
import { into, lerp, look, out, put, smooth, type Rite } from "@/game/rites/stage";
import { Sculpt, type Vec3 } from "@/game/sculpt";

/** Mãos do Céu: duas mãos de pedra e ouro batem palmas com o inimigo no meio e depois descem juntas. */
function hand() {
  const c = new Clay(0.3), k = 0xd9c49a, d = 0xb89a68;
  // Dedos para +y, palma para +z, levemente em concha.
  c.ball([0, 1.7, 0], [1.5, 1.75, 0.55], k, STONE).ball([-0.75, 0.95, 0.35], [0.7, 1, 0.5], k, STONE).ball([0.85, 1.1, 0.3], [0.55, 1, 0.42], k, STONE).ball([0, 2.9, 0.3], [1.35, 0.4, 0.36], k, STONE);
  c.ball([0.1, 1.75, 0.75], [0.75, 0.8, 0.36], d, STONE, { cut: true, k: 0.35 });
  c.limb([0, 0.5, 0], [0, -1.5, -0.1], 0.98, 0.86, k, STONE);
  const f = (x: number, len: number, lean: number, r: number) => {
    const a: Vec3 = [x, 3, 0.02], b: Vec3 = [x + lean * 0.5, 3 + len * 0.42, 0.12], e: Vec3 = [x + lean * 0.8, 3 + len * 0.74, 0.3], t: Vec3 = [x + lean, 3 + len, 0.58];
    c.limb(a, b, r, r * 0.92, k, STONE, { k: 0.12 }).limb(b, e, r * 0.93, r * 0.86, k, STONE, { k: 0.07 }).limb(e, t, r * 0.85, r * 0.7, k, STONE, { k: 0.07 });
    c.ball([t[0], t[1] + 0.06, t[2] - r * 0.6], [r * 0.52, r * 0.62, r * 0.2], 0xf0dcae, GOLD, { k: 0.03 });
    for (const q of [b, e]) c.ball([q[0], q[1], q[2] + r * 0.98], [r * 0.9, 0.06, 0.12], d, STONE, { cut: true, k: 0.07 });
  };
  f(-1.06, 2.25, -0.2, 0.37); f(-0.36, 2.65, -0.04, 0.4); f(0.38, 2.5, 0.08, 0.38); f(1.04, 1.95, 0.24, 0.33);
  c.limb([-1.15, 0.95, 0.35], [-2.05, 1.95, 0.75], 0.52, 0.44, k, STONE).limb([-2.05, 1.95, 0.75], [-2.3, 2.85, 1.02], 0.43, 0.33, k, STONE, { k: 0.08 });
  const s = new Sculpt();
  c.into(s, 60);
  // Roda da lei na palma, pulseiras e a manga de nuvem.
  s.ring([0.05, 1.75, 0.55], [0.62, 0.62, 0.35], 0xffe28a, LIGHT); s.ring([0.05, 1.75, 0.56], [0.2, 0.2, 0.3], 0xffe28a, LIGHT);
  for (let i = 0; i < 8; i++) { const a = i * 0.785; s.box([0.05 + Math.cos(a) * 0.4, 1.75 + Math.sin(a) * 0.4, 0.56], [0.42, 0.055, 0.06], 0xffe28a, LIGHT, 0, [0, 0, a]); }
  for (const [y, r] of [[-0.5, 1.12], [-0.82, 1.16], [-1.14, 1.12]]) s.ring([0, y, -0.05], [r, r * 0.98, 0.8], 0xe0b050, GOLD, 0, [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; s.ball([Math.sin(a) * 1.25, -1.75 + (i % 3) * 0.16, Math.cos(a) * 1.25], [0.62, 0.5, 0.62], 0xf4f8f4, DOWN, 0, [0, 0, 0], true); }
  return s.build(false);
}
function bead() { const s = new Sculpt(); s.ball([0, 0, 0], 0.5, 0x7a3a22, GOLD); s.ring([0, 0, 0], [0.5, 0.5, 0.3], 0xe0b050, GOLD); return s.build(false); }
/** A marca que fica: o chão afundado em forma de palma. */
function pit() {
  const s = new Sculpt();
  const blob = (x: number, z: number, rx: number, rz: number, a: number) => { s.grid(5, 18, (r, c) => { const k = r / 4, w = (c / 18) * Math.PI * 2, px = Math.cos(w) * rx * k, pz = Math.sin(w) * rz * k; return [x + px * Math.cos(a) - pz * Math.sin(a), 0.07 + (k > 0.9 ? 0.3 : 0.02), z + px * Math.sin(a) + pz * Math.cos(a)]; }, true, (_x, y, _z, o) => { o.set(y > 0.2 ? 0x9a8a6a : 0x2c2418); }, STONE, 0, true); };
  blob(0, 0.6, 2.5, 2.7, 0); blob(-1.8, -3.6, 0.62, 2, 0.12); blob(-0.6, -4, 0.66, 2.3, 0.03); blob(0.65, -3.9, 0.64, 2.2, -0.05); blob(1.85, -3.3, 0.56, 1.8, -0.15); blob(-3.4, 0, 0.7, 1.8, 0.75);
  return s.build(false);
}

export const monge: Rite = {
  parts: { hand, bead, pit },
  *play(s) {
    s.fx.wide(1, 6.5);
    const arms = [-1, 1].map((d) => { const g = s.group(), m = s.part("hand", g); m.scale.set(d * 1.25, 1.25, 1.25); return { d, g, m }; });
    const n = 27, rosary = s.swarm("bead", n);
    let ringR = 5.5, ringY = 7.5;
    s.each(() => { for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + s.t * 1.4; put(rosary, i, Math.sin(a) * ringR, ringY + Math.sin(a * 2 + s.t) * 0.3, Math.cos(a) * ringR, i === 0 ? 1.5 : 0.85 * Math.min(1, s.t * 3), 0, a, 0); } });
    // Palma de frente para palma, uma de cada lado.
    const open = (x: number, y: number, tilt: number) => { for (const a of arms) { a.g.position.set(a.d * x, y, 0); a.g.rotation.set(0, -a.d * Math.PI / 2, 0); a.m.rotation.x = -tilt; } };
    yield* s.go(0.85, (u) => { open(lerp(13, 7.5, out(u)), lerp(9, -0.4, out(u)), 0.35); for (const a of arms) look(a.m, { show: u * 1.2 }); });
    for (let k = 0; k < 3; k++) {
      const last = k === 2;
      if (k) yield* s.go(last ? 0.45 : 0.3, (u) => { open(lerp(1, last ? 9 : 6.5, out(u)), -0.4, lerp(0, 0.4, u)); });
      else yield 0.12;
      yield* s.go(0.13, (u) => { open(lerp(k ? (last ? 9 : 6.5) : 7.5, 0.95, into(u)), -0.4, 0.4 * (1 - u)); });
      s.quake(last ? 0.8 : 0.5, last ? 0.1 : 0.06);
      s.hit(4.6, last ? 2.6 : 1.5, { st: "slow", stT: 2 });
      // O vento da palma sai pela frente e por trás, não em roda.
      for (const z of [-1, 1]) { const w = s.world(0, 3, z * 1.5), v = s.world(0, 3, z * 3); s.fx.spikes(w.x, w.y, w.z, s.pal, { n: 20, r: last ? 9 : 6, w: 0.05, dur: 0.34, dir: { x: v.x - w.x, y: 0.4, z: v.z - w.z }, spread: 0.6 }); }
      for (const a of arms) s.also(s.go(0.35, (u) => { look(a.m, { heat: 0.5 * (1 - u) }); }));
      yield 0.12;
    }
    // Sobem, viram para baixo e cobrem o sol.
    yield* s.go(0.75, (u) => { const k = smooth(u); for (const a of arms) { a.g.position.set(a.d * lerp(1, 0.4, k), lerp(-0.4, 12.5 + (a.d > 0 ? 1.1 : 0), k), lerp(0, -3.6, k)); a.g.rotation.set(lerp(0, Math.PI / 2, k), lerp(-a.d * Math.PI / 2, 0, k) + (a.d > 0 ? 0 : 0), 0); a.m.rotation.x = 0; a.m.scale.set(a.d * lerp(1.25, 1.6, k), lerp(1.25, 1.6, k), lerp(1.25, 1.6, k)); look(a.m, { heat: k * 0.25 }); } ringR = lerp(5.5, 3.4, k); ringY = lerp(7.5, 5, k); });
    s.hold = true;
    yield 0.18;
    yield* s.go(0.17, (u) => { for (const a of arms) a.g.position.y = lerp(12.5 + (a.d > 0 ? 1.1 : 0), 1 + (a.d > 0 ? 1 : 0), into(u)); ringY = lerp(5, 0.4, u); });
    s.quake(1, 0.16);
    s.hit(7, 5.6, { st: "stun", stT: 1.6, up: 0.6, knock: 1 });
    const mark = s.part("pit");
    mark.scale.setScalar(1.35); mark.position.z = 0.4;
    s.dust(0, 0, 7, 0xc8bca0, 26, 0, { up: 1.6 });
    s.also(s.go(0.5, (u) => { ringR = 3.4 + out(u) * 9; look(rosary, { gone: into(u) }); }));
    yield 0.5;
    yield* s.go(0.9, (u) => { for (const a of arms) { a.g.position.y += s.dt * 5; look(a.m, { gone: u }); } });
    yield 0.5;
    yield* s.go(0.5, (u) => { look(mark, { gone: u }); });
  },
};
