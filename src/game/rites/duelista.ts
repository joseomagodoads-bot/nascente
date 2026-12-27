import { GOLD, LIGHT, RELIC, SCALE, STEEL } from "@/game/rites/matter";
import { into, lerp, look, out, smooth, type Piece, type Rite } from "@/game/rites/stage";
import { Sculpt, type Surf } from "@/game/sculpt";

/** Rosa de Aço: a flor brota debaixo do par, cada pétala é uma lâmina, e um florete fecha a dança. */
const SATIN: Surf = [0.35, 0.08, 0, 0];
function petal() {
  const s = new Sculpt();
  for (const f of [0, 1]) s.grid(14, 13, (r, c) => {
    const v = r / 13, u = (c / 12) * 2 - 1, w = Math.sin(Math.min(1, v * 1.25 + 0.12) * Math.PI * 0.62) * 1.55 * (1 - 0.25 * into((v - 0.7) / 0.3));
    const curl = into((v - 0.6) / 0.4) * 0.9, cup = (1 - u * u) * 0.55 * Math.sin(v * 2.4);
    return [u * w, v * 4.6 - curl * 0.4 - Math.abs(u) ** 2.4 * 1.1 * v, cup + v * v * 0.9 - curl * 1.5 - f * 0.05];
  }, false, (x, y, _z, o) => { const e = Math.abs(x) / 1.55; o.set(e > 0.93 || y > 4.02 ? 0xe8a8ac : f ? 0x4a0814 : e > 0.6 ? 0xc8182f : 0x8e0f22); }, SATIN, 0, true);
  for (const x of [-0.7, 0, 0.7]) s.tube([[x * 0.3, 0.2, 0.25], [x, 2, 0.95], [x * 1.1, 3.4, 1.0]], [0.05, 0.04, 0.01], 0xe8b050, GOLD, 0, { segs: 5, steps: 4 });
  return s.build(false);
}
function heart() { const s = new Sculpt(); for (let i = 0; i < 22; i++) { const a = i * 2.4, k = Math.sqrt(i / 22) * 0.75; s.tube([[Math.sin(a) * k * 0.5, 0, Math.cos(a) * k * 0.5], [Math.sin(a) * k, 0.9, Math.cos(a) * k]], [0.05, 0.02], 0xe8b050, GOLD, 0, { segs: 5 }); s.ball([Math.sin(a) * k, 0.95, Math.cos(a) * k], 0.09, 0xffe6a0, LIGHT, 0, [0, 0, 0], true); } return s.build(false); }
function thorn() {
  const s = new Sculpt();
  s.tube([[0, -0.6, 0], [0.7, 0.9, 0.3], [2.2, 1, 0.9], [3.6, 0.1, 0.4], [4.6, -0.7, -0.5]], [0.24, 0.26, 0.22, 0.17, 0.08], 0x2c4a30, SCALE, 0, { segs: 8, steps: 5 });
  for (let i = 0; i < 7; i++) s.cone([0.5 + i * 0.55, 1 - Math.abs(i - 2) * 0.1, 0.35 + Math.sin(i) * 0.2], 0.12, 0.65, 0xd8d0c8, STEEL, 0, [Math.sin(i * 2) * 0.9, 0, -0.3 + i * 0.08]);
  return s.build(false);
}
function rapier() {
  const s = new Sculpt();
  // Ponta para +z.
  s.tube([[0, 0, 0], [0, 0, 9]], [0.17, 0.03], 0xf0f2fa, STEEL, 0, { segs: 6, steps: 6, flat: 0.5 }); s.tube([[0, 0, -2.2], [0, 0, 0]], [0.2, 0.17], 0x5c0c1c, SCALE, 0, { segs: 8 }); s.ball([0, 0, -2.4], 0.36, 0xe8b050, RELIC);
  s.loft([[0, 1.1, 1.1], [0.25, 1, 1], [0.6, 0.6, 0.6], [0.75, 0.15, 0.15]], 0xe8b050, RELIC, 0, { segs: 20, both: true });
  for (let i = 0; i < 3; i++) s.tube([[0, 0.9 - i * 0.12, 0.2], [0.2 + i * 0.25, 1.15, -1], [0, 0.25, -2.1]], [0.07], 0xf0c060, GOLD, 0, { segs: 5, steps: 5 });
  s.box([0, 0, 0.1], [3, 0.14, 0.14], 0xe8b050, GOLD);
  const g = s.build(false);
  return g;
}
function leaf() { const s = new Sculpt(); s.grid(5, 5, (r, c) => { const v = r / 4, u = c / 2 - 1; return [u * 0.42 * Math.sin(v * 2.6 + 0.3), v - 0.5, (1 - u * u) * 0.16]; }, false, 0xc01a34, STEEL, 0, true); return s.build(false); }

export const duelista: Rite = {
  parts: { petal, heart, thorn, rapier, leaf },
  *play(s) {
    s.fx.wide(0.75, 6);
    const rose = s.group(), rows: { hinge: Piece; row: number }[] = [], n = [5, 7, 9];
    n.forEach((c, row) => { for (let i = 0; i < c; i++) { const g = s.group(rose), a = (i / c) * 6.283 + row * 0.4; g.rotation.y = a; const m = s.part("petal", g); m.position.set(0, 0.1, 0.75 + row * 0.5); m.scale.setScalar(1.1 + row * 0.26); rows.push({ hinge: m, row }); } });
    const core = s.part("heart", rose), vines = [0, 1, 2, 3, 4].map((i) => { const m = s.part("thorn"); m.rotation.y = i * 1.257 + 0.5; m.scale.setScalar(1.25); return m; });
    // 0 fechada como botão, 1 deitada no chão.
    const bloom = (k: number, twist = 0) => { rows.forEach(({ hinge, row }, i) => { hinge.rotation.x = lerp(-0.42 + row * 0.1, 0.75 + row * 0.27, k) + Math.sin(s.t * 3 + i) * 0.02; }); rose.rotation.y = twist; };
    let turn = 0;
    yield* s.go(0.6, (u) => { for (const v of vines) { look(v, { show: u * 1.2 }); } rose.scale.setScalar(0.3 + 0.7 * out(u)); rose.position.y = lerp(-4.5, 0, out(u)); bloom(0, turn = u * 2); });
    s.hold = true;
    s.hit(4, 1.2, { st: "bleed", stT: 4 });
    // Três passos de valsa: abre, gira cortando, fecha.
    for (let k = 0; k < 3; k++) {
      yield* s.go(0.34, (u) => { bloom(out(u), turn += s.dt * 5); });
      s.hit(6.4, 0.9, { st: "bleed", stT: 4 });
      yield* s.go(0.3, (u) => { bloom(1, turn += s.dt * (6 + 4 * u)); });
      yield* s.go(0.13, (u) => { bloom(1 - into(u), turn += s.dt * 9); });
      s.quake(0.4 + k * 0.12, 0.05);
      s.hit(4.8, 1.4, { st: "bleed", stT: 5 });
      s.spill("leaf", 14, { y: 3, r: 2, v: 5, up: 5, g: 6, size: 0.7 });
      for (const r of rows) look(r.hinge, { heat: 0.05 * (k + 1) });
    }
    // O botão fica fechado. A estocada vem por cima do ombro.
    const blade = s.part("rapier"), h = s.hero;
    blade.scale.setScalar(1.3); blade.rotation.set(0.12, Math.PI, 0);
    yield* s.go(0.5, (u) => { blade.position.set(h.x * 0.4, 3.4, h.z + 7 + smooth(u) * 3.5); look(blade, { show: u * 1.3 }); });
    const z0 = blade.position.z;
    yield* s.go(0.09, (u) => { blade.position.z = lerp(z0, 7.6, u); });
    s.quake(1, 0.16);
    s.hit(5.6, 5, { st: "stun", stT: 1.2, up: 1.2, knock: 2 });
    yield 0.1;
    s.spill("leaf", 90, { y: 2.4, r: 1.8, v: 10, up: 11, g: 7, size: 1, dur: 2.2 });
    for (const r of rows) { r.hinge.visible = r.row === 2; }
    core.visible = false;
    yield* s.go(1, (u) => { bloom(1 + u * 0.3, turn += s.dt * 2 * (1 - u)); for (const r of rows) look(r.hinge, { gone: u }); for (const v of vines) look(v, { gone: u }); look(blade, { gone: into(u) }); });
    yield 0.4;
  },
};
