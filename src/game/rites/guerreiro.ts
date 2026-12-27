import { Clay } from "@/game/rites/clay";
import { GOLD, LIGHT, RELIC, STEEL, STONE, WOOD } from "@/game/rites/matter";
import { into, look, out, smooth, type Rite } from "@/game/rites/stage";
import { Sculpt, type Vec3 } from "@/game/sculpt";

/** Muralha do Leão: um escudo do tamanho de um portão cai atrás do inimigo e tomba em cima dele. */
const H = 10.5, W = 4.3;
/** Meia largura do escudo na altura `v` (0 ponta, 1 topo). */
const wide = (v: number) => (v > 0.45 ? W * (1 - 0.06 * ((v - 0.45) / 0.55) ** 2) : W * Math.sin(Math.min(1, v / 0.45) * Math.PI * 0.5) ** 0.8);
const bow = (x: number) => 1 * (1 - (x / W) ** 2);

function shield() {
  const s = new Sculpt();
  for (const side of [0, 1]) s.grid(26, 21, (r, c) => { const v = r / 25, x = ((c / 20) * 2 - 1) * wide(v); return [x, v * H, bow(x) - side * 0.34]; }, false, side ? 0x5a3a24 : (x, y, _z, o) => { o.set((x > 0) === (y > H * 0.5) ? 0x8c2418 : 0x2c3348); }, side ? WOOD : STEEL, 0, true);
  const rim: Vec3[] = [];
  for (let i = 0; i <= 18; i++) { const v = 1 - i / 18, x = wide(v); rim.push([x, v * H, bow(x) - 0.12]); }
  for (let i = 1; i <= 18; i++) { const v = i / 18, x = -wide(v); rim.push([x, v * H, bow(x) - 0.12]); }
  s.tube(rim, [0.34], 0xd9a648, RELIC, 0, { segs: 8, steps: 2 });
  s.tube([[-wide(1), H, bow(W) - 0.1], [-1.6, H + 0.18, 0.7], [0, H + 0.5, 0.95], [1.6, H + 0.18, 0.7], [wide(1), H, bow(W) - 0.1]], [0.26, 0.3, 0.4, 0.3, 0.34], 0xd9a648, RELIC, 0, { segs: 8, steps: 4 });
  s.tube([[0, 0.5, 1], [0, H, 1.04]], [0.13], 0xc99a40, GOLD, 0, { segs: 6, steps: 8 });
  s.tube(Array.from({ length: 9 }, (_, i): Vec3 => { const x = (i / 4 - 1) * W * 0.96; return [x, H * 0.5, bow(x) + 0.05]; }), [0.13], 0xc99a40, GOLD, 0, { segs: 6, steps: 2 });
  for (let i = 0; i < 26; i++) { const p = rim[Math.floor((i / 26) * rim.length)]; s.ball([p[0] * 0.93, p[1] * 0.95 + 0.2, p[2] + 0.16], 0.13, 0xf0d28a, GOLD, 0, [0, 0, 0], true); }
  return s.build(false);
}
/** A cabeça do leão, em alto-relevo; a mandíbula é outra peça porque ela ruge. */
function lion() {
  const c = new Clay(0.2), g = 0xd8a440, d = 0x9c6a22;
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2, k = i % 2 ? 1.75 : 2.05;
    c.vine([[Math.cos(a) * 0.8, Math.sin(a) * 0.85, 0], [Math.cos(a + 0.1) * k * 0.72, Math.sin(a + 0.1) * k * 0.78, 0.18], [Math.cos(a + 0.28) * k, Math.sin(a + 0.28) * k * 1.02, -0.12]], [0.34, 0.26, 0.05], i % 2 ? d : 0xb98232, GOLD, { k: 0.12 });
  }
  c.ball([0, 0.15, 0.35], [0.95, 1, 0.8], g, GOLD).ball([0, 0.62, 0.8], [0.62, 0.34, 0.42], g, GOLD).limb([0, 0.5, 0.95], [0, -0.12, 1.5], 0.27, 0.3, g, GOLD);
  c.ball([0, -0.05, 1.72], [0.26, 0.17, 0.16], 0x4a2c14, GOLD, { k: 0.05 });
  c.both((s) => {
    c.ball([s * 0.32, -0.28, 1.36], [0.36, 0.3, 0.36], g, GOLD).ball([s * 0.62, 0.02, 0.72], [0.36, 0.36, 0.36], g, GOLD).limb([s * 0.2, 0.62, 1.05], [s * 0.7, 0.72, 0.78], 0.13, 0.11, g, GOLD).ball([s * 0.42, 0.4, 1.05], [0.2, 0.13, 0.18], d, GOLD, { cut: true, k: 0.06 });
    c.ball([s * 0.95, 1.02, 0.3], [0.34, 0.36, 0.2], g, GOLD).ball([s * 0.95, 1.0, 0.44], [0.2, 0.22, 0.16], d, GOLD, { cut: true, k: 0.05 });
  });
  const s = new Sculpt();
  c.into(s, 62);
  for (const x of [-1, 1]) { s.ball([x * 0.42, 0.4, 0.98], [0.13, 0.1, 0.1], 0xffffff, LIGHT); s.cone([x * 0.27, -0.44, 1.52], 0.09, 0.5, 0xfff4dc, STEEL, 0, [Math.PI, 0, 0]); }
  return s.build(false);
}
function jaw() {
  const c = new Clay(0.15);
  c.ball([0, -0.1, 0.45], [0.55, 0.22, 0.75], 0xc89438, GOLD).ball([0, 0.08, 0.5], [0.36, 0.18, 0.6], 0x5a1810, GOLD, { cut: true, k: 0.06 }).ball([0, -0.3, 0.85], [0.3, 0.36, 0.26], 0x9c6a22, GOLD);
  const s = new Sculpt();
  c.into(s, 30);
  for (const x of [-1, 1]) s.cone([x * 0.27, 0, 0.98], 0.08, 0.4, 0xfff4dc, STEEL);
  s.ball([0, 0.02, 0.55], [0.24, 0.08, 0.5], 0xffffff, LIGHT);
  return s.build(false);
}
function chunk() {
  const s = new Sculpt();
  s.box([0, 0, 0], [0.9, 0.4, 0.7], 0x6c665e, STONE, 0, [0.2, 0.3, 0.1]);
  s.box([0.2, 0.2, 0.1], [0.5, 0.4, 0.5], 0x807a70, STONE, 0, [0.5, 0.1, 0.6]);
  return s.build(false);
}

export const guerreiro: Rite = {
  parts: { shield, lion, jaw, chunk },
  *play(s) {
    const axle = s.group(), wall = s.group(axle);
    axle.position.z = -4.6;
    const body = s.part("shield", wall), face = s.group(wall);
    face.position.set(0, H * 0.56, 1);
    face.scale.setScalar(1.5);
    const head = s.part("lion", face), chin = s.part("jaw", face);
    chin.position.set(0, -0.5, 0.75);
    const warm = (k: number) => { look(body, { heat: k * 0.12 }); look(head, { heat: k * 0.5 }); look(chin, { heat: k * 0.5 }); };
    s.fx.wide(0.85, 5.6);
    axle.position.y = 24;
    yield* s.go(0.5, (u) => { axle.position.y = 24 * (1 - into(u)); wall.rotation.y = (1 - u) * 0.5; });
    s.hold = true;
    s.quake(0.6, 0.06);
    s.hit(4.2, 2, { st: "stun", stT: 1 });
    s.spill("chunk", 16, { z: -4.4, r: 3.4, v: 6, up: 8, size: 0.6 });
    for (const x of [-2.4, 0, 2.4]) s.dust(x * 1.4, -4.4, 1.6, 0x8c8172, 6);
    // O leão acorda.
    yield* s.go(0.55, (u) => { chin.rotation.x = smooth(u * 1.6) * 0.75; warm(smooth(u) * 0.55); face.position.z = 1 + smooth(u) * 0.5; });
    for (let k = 0; k < 3; k++) {
      const last = k === 2;
      s.hold = false;
      if (k) yield* s.go(last ? 0.62 : 0.5, (u) => { axle.rotation.x = 1.36 * (1 - smooth(u)) - 0.2 * smooth(u); axle.position.y = Math.sin(u * Math.PI) * (last ? 2.6 : 0.8); chin.rotation.x = 0.75 * smooth(u); warm(0.3 + u * (last ? 0.7 : 0.3)); });
      else yield* s.go(0.3, (u) => { axle.rotation.x = -0.2 * out(u); });
      s.hold = true;
      yield* s.go(0.26, (u) => { axle.rotation.x = -0.2 + 1.56 * into(u); });
      s.quake(last ? 0.95 : 0.6, last ? 0.12 : 0.06);
      s.hit(last ? 6 : 4.8, last ? 4.4 : 2.3, { st: "stun", stT: last ? 1.6 : 0.6, up: last ? 1.4 : 0.4, knock: last ? 2 : 0 });
      s.spill("chunk", last ? 34 : 18, { z: 1, r: 4, v: last ? 10 : 7, up: last ? 11 : 7, size: last ? 0.85 : 0.55 });
      for (let i = 0; i < 8; i++) s.dust(Math.sin(i * 0.785) * 5, Math.cos(i * 0.785) * 5, last ? 2 : 1.3, 0x8c8172, 4);
      yield last ? 0.5 : 0.2;
    }
    yield* s.go(0.9, (u) => { for (const m of [body, head, chin]) look(m, { gone: u, heat: 0.4 + u * 0.4 }); });
  },
};
