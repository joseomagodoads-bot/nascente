import { IRON, LAVA, LIGHT, STEEL, WOOD } from "@/game/rites/matter";
import { into, lerp, look, out, put, rnd, smooth, type Rite } from "@/game/rites/stage";
import { Sculpt, type Vec3 } from "@/game/sculpt";

/** Racha-Mundo: três machadadas de um machado de guerra colossal; a última abre a terra, que fecha como boca. */
const REACH = 9.5;

function axe() {
  const s = new Sculpt();
  s.tube([[0, -0.8, 0], [0, 3, 0.06], [0, REACH + 1.2, 0]], [0.2, 0.17, 0.22], 0x4a2c1c, WOOD, 0, { segs: 9, steps: 6 });
  for (let i = 0; i < 12; i++) s.ring([0, 0.1 + i * 0.27, 0], [0.24, 0.24, 0.32], i % 3 ? 0x7a2a18 : 0x2c1c14, WOOD, 0, [Math.PI / 2 + 0.25, 0, 0]);
  s.crystal([0, REACH + 1, 0], 0.3, 1.5, 0x8c8c96, STEEL);
  s.ball([0, -0.9, 0], [0.42, 0.42, 0.42], 0x3c3a40, IRON);
  // As lâminas crescem em z, no plano do golpe: a de trás quebrada, a da frente inteira.
  for (const d of [1, -1]) {
    const big = d > 0 ? 1 : 0.72, n = 22;
    const curve = (v: number): Vec3 => { const a = (v - 0.5) * 2.1; return [0, REACH - 0.3 + Math.sin(a) * 2.5 * big, d * (Math.cos(a) * 2.7 * big + 0.55)]; };
    for (const side of [1, -1]) s.grid(9, n, (r, c) => {
      const u = r / 8, v = c / (n - 1), e = curve(v), bite = d < 0 && c % 5 === 2 ? 0.88 : 1;
      const root: Vec3 = [0, REACH - 0.3 + (v - 0.5) * 1.3, d * 0.16];
      return [side * (0.3 * (1 - u) ** 0.8 + 0.005), lerp(root[1], e[1], u), lerp(root[2], e[2], u * bite)];
    }, false, (_x, y, z, o) => { const k = Math.hypot(y - REACH + 0.3, Math.abs(z) - 0.55) / (2.6 * big); o.set(k > 0.86 ? 0xe4dcd4 : k > 0.78 ? 0x70201a : 0x4a4650); }, STEEL, 0, true);
    for (let i = 0; i < 3; i++) s.box([0, REACH - 0.95 + i * 0.65, d * 0.95 * big], [0.42, 0.13, 0.8], 0xffffff, LIGHT, 0, [d * (i - 1) * 0.5, 0, 0]);
  }
  s.ball([0, REACH - 0.3, 0], [0.5, 0.95, 0.5], 0x35323a, IRON);
  for (const x of [-1, 1]) for (let i = 0; i < 3; i++) s.cone([x * 0.36, REACH - 0.9 + i * 0.6, 0], 0.16, 0.66, 0x8c8c96, STEEL, 0, [0, 0, -x * 1.57]);
  return s.build(false);
}
function tooth() {
  const s = new Sculpt();
  s.loft([[0, 0.85, 0.55], [0.8, 0.8, 0.5, 0.1], [1.7, 0.5, 0.34, 0.28], [2.6, 0.06, 0.05, 0.7]], 0x3c302c, LAVA, 0, { segs: 7, steps: 2, square: 3 });
  return s.build(false);
}
function river() {
  const s = new Sculpt();
  s.grid(40, 5, (r, c) => { const v = r / 39, w = Math.sin(v * Math.PI) ** 0.5; return [(c / 4 - 0.5) * 2 * w + Math.sin(v * 21) * 0.22, 0.12 - Math.abs(c / 2 - 1) * 0.06, (v - 0.5) * 16]; }, false, 0xff8a2a, [0.4, 0, 0.9, 11]);
  return s.build(false);
}
function clot() {
  const s = new Sculpt();
  s.ball([0, 0, 0], [0.5, 0.36, 0.42], 0x30201c, LAVA, 0, [0, 0, 0], true);
  return s.build(false);
}

export const berserker: Rite = {
  parts: { axe, tooth, river, clot },
  *play(s) {
    s.fx.wide(0.8, 6);
    // O cabo gira no punho do herói, e a lâmina passa por cima da câmera.
    const grip = s.group(), tilt = s.group(grip), blade = s.part("axe", tilt);
    grip.rotation.order = "ZXY";
    const place = (size: number) => { const h = s.hero; grip.position.set(h.x, 1.2, h.z); grip.rotation.y = Math.atan2(h.x, h.z) + Math.PI; const l = Math.hypot(h.x, h.z); blade.scale.setScalar(size * Math.max(0.55, Math.min(1.25, l / (REACH - 1.6)))); };
    const back = -0.9, down = 1.72;
    for (let k = 0; k < 3; k++) {
      const last = k === 2, lean = last ? 0 : k ? 0.55 : -0.55, size = 0.85 + k * 0.2;
      s.hold = k > 0;
      yield* s.go(last ? 0.75 : 0.42, (u) => { place(size); tilt.rotation.set(lerp(k ? down : 0.2, back, smooth(u)), 0, lerp(k ? -lean : 0, lean, smooth(u))); look(blade, { show: k ? 1 : u * 1.4, heat: (k * 0.25 + (last ? 0.3 : 0)) * u }); });
      yield* s.go(0.2, (u) => { place(size); tilt.rotation.x = lerp(back, down, into(u)); });
      s.quake(last ? 1 : 0.6, last ? 0.14 : 0.07);
      s.hit(last ? 5 : 3.8, last ? 3.2 : 1.7, { st: "bleed", stT: 4, up: last ? 1.6 : 0.3 });
      s.spill("clot", last ? 36 : 18, { r: 1.2, v: 8, up: last ? 13 : 8, size: last ? 0.8 : 0.5 });
      s.dust(0, 0, 3, 0x3a2620, 12);
      yield last ? 0.1 : 0.12;
    }
    s.hold = true;
    s.also(s.go(0.8, (u) => { look(blade, { gone: u, heat: 0.6 }); }));
    // A fenda corre do machado para o fundo e as presas de rocha se abrem dos dois lados.
    const lava = s.part("river"), n = 34, teeth = s.swarm("tooth", n);
    const jaw = Array.from({ length: n }, (_, i) => ({ s: i % 2 ? 1 : -1, z: (Math.floor(i / 2) / (n / 2 - 1) - 0.5) * 14, k: rnd(0.75, 1.3), y: rnd(-0.3, 0.3) }));
    const set = (open: number, up: number) => jaw.forEach((j, i) => { const e = Math.sin((j.z / 15 + 0.5) * Math.PI) ** 0.6; put(teeth, i, j.s * (0.5 + 2.6 * open * e + Math.sin(j.z * 1.3) * 0.2), -2.6 * (1 - up), j.z, j.k * (0.7 + 0.5 * e), 0, j.s > 0 ? Math.PI + j.y : j.y, 0); });
    yield* s.go(0.35, (u) => { lava.scale.set(0.3 + out(u) * 2.4, 1, out(u)); set(out(u), out(u)); });
    s.quake(0.5);
    for (let i = 0; i < 4; i++) {
      s.hit(4.4, 0.55, { st: "burn", stT: 3 });
      s.spill("clot", 9, { r: 1.6, v: 3, up: 12, size: 0.6 });
      yield* s.go(0.3, (u) => { set(1 + Math.sin(u * 9) * 0.03, 1); lava.scale.x = 2.7 + Math.sin(u * 6 + i) * 0.15; });
    }
    yield* s.go(0.16, (u) => { set(1 - 1.12 * into(u), 1 + 0.25 * u); lava.scale.x = 2.7 * (1 - into(u)) + 0.1; });
    s.quake(1, 0.13);
    s.hit(5.2, 3.8, { up: 2, knock: 2 });
    s.spill("clot", 44, { r: 2, v: 9, up: 15, size: 0.9, dur: 2.2 });
    for (let i = -2; i <= 2; i++) s.dust(0, i * 2.4, 2, 0x3a2620, 6);
    yield 0.45;
    yield* s.go(0.7, (u) => { set(-0.12, 1 - u); look(teeth, { gone: u * 0.8 }); });
  },
};
