import { GLASS, GOLD, IRON, LIGHT, RELIC } from "@/game/rites/matter";
import { clamp, lerp, look, out, smooth, spring, type Rite } from "@/game/rites/stage";
import { Sculpt, type Vec3 } from "@/game/sculpt";

/** Caldeirão de Midas: um caldeirão com pernas anda até a beira, entorna ouro em cima do inimigo e a estátua racha. */
const MELT = 0xffb828, EDGE = 2.55;

function pot() {
  const s = new Sculpt();
  s.loft([[-2.3, 0.4, 0.4], [-2, 1.5, 1.5], [-1, 2.5, 2.5], [0.2, 2.75, 2.75], [1.2, 2.35, 2.35], [1.6, 2.2, 2.2], [1.85, EDGE, EDGE], [2.05, EDGE, EDGE], [2, 2.15, 2.15], [1.2, 2.1, 2.1], [0, 2.4, 2.4]], 0x3a3a34, IRON, 0, { segs: 36, steps: 3 });
  s.ring([0, 0.35, 0], [2.78, 2.78, 1.6], 0xe0b050, RELIC, 0, [Math.PI / 2, 0, 0]);
  // Símbolos dos metais em relevo e alças de serpente.
  for (let i = 0; i < 7; i++) { const a = i * 0.8976, p: Vec3 = [Math.sin(a) * 2.62, -0.65, Math.cos(a) * 2.62]; s.ring(p, [0.36, 0.36, 0.5], 0xf0c860, GOLD, 0, [0.25, a, 0]); s.ball(p, 0.13, 0xb8e04a, LIGHT); s.box([p[0] * 0.98, p[1] - 0.6, p[2] * 0.98], [0.09, 0.5, 0.1], 0xf0c860, GOLD, 0, [0.4, a, 0]); }
  for (const d of [-1, 1]) { s.tube([[d * 2.6, 0.9, 0], [d * 3.5, 1.5, 0], [d * 3.7, 0.4, 0], [d * 2.75, -0.2, 0]], [0.2, 0.25, 0.23, 0.12], 0xe0b050, GOLD, 0, { segs: 8, steps: 6 }); s.ball([d * 2.75, 1.05, 0], [0.34, 0.26, 0.28], 0xe0b050, GOLD); for (const z of [-0.14, 0.14]) s.ball([d * 2.62, 1.22, z], 0.07, 0xff4030, LIGHT); }
  // Bico por onde o ouro sai.
  s.tube([[0, 1.75, 2.2], [0, 1.95, 2.9], [0, 1.8, 3.4]], [0.5, 0.42, 0.34], 0xe0b050, RELIC, 0, { segs: 12, steps: 4 });
  return s.build(false);
}
/** Perna de galinha, para ele andar sozinho. */
function leg() { const s = new Sculpt(); s.tube([[0, 0, 0], [0.2, -0.9, 0.35], [0, -1.8, -0.1], [0, -2.1, 0.1]], [0.34, 0.26, 0.17, 0.15], 0x4a4a40, IRON, 0, { segs: 8, steps: 4 }); for (let i = 0; i < 4; i++) { const a = [-0.6, 0, 0.6, Math.PI][i]; s.tube([[0, -2.1, 0.1], [Math.sin(a) * 0.4, -2.05, 0.1 + Math.cos(a) * 0.4], [Math.sin(a) * 0.75, -2.3, 0.1 + Math.cos(a) * 0.75]], [0.14, 0.13, 0.02], 0xe0b050, GOLD, 0, { segs: 6 }); } return s.build(false); }
function broth() { const s = new Sculpt(); s.grid(5, 32, (r, c) => { const k = (r / 4) * 2.15, a = (c / 32) * Math.PI * 2; return [Math.sin(a) * k, 1.65 + Math.sin(a * 3 + r * 2) * 0.08, Math.cos(a) * k]; }, true, MELT, [0.2, 0.3, 0.6, 11], 0, true); for (let i = 0; i < 9; i++) s.ball([Math.sin(i * 2.4) * (0.4 + i * 0.17), 1.7, Math.cos(i * 2.4) * (0.4 + i * 0.17)], 0.18 + (i % 3) * 0.1, 0xffe080, LIGHT, 0, [0, 0, 0], true); return s.build(false); }
/** A cascata: do bico (y=1, z=-1) até o chão no alvo (y=0, z=0), grossa e com ondas. */
function pour() { const s = new Sculpt(); s.grid(26, 14, (r, c) => { const u = r / 25, a = (c / 14) * Math.PI * 2, w = lerp(0.42, 0.85, u * u) * (1 + Math.sin(a * 4 + u * 14) * 0.1); return [Math.sin(a) * w, 1 - u * u, -((1 - u) ** 1.0) + Math.cos(a) * w * 0.22]; }, true, MELT, [0.15, 0.4, 0.55, 11], 0, true); return s.build(false); }
function pool() { const s = new Sculpt(); s.grid(7, 60, (r, c) => { const a = (c / 60) * Math.PI * 2, k = (r / 6) * (4.6 + Math.sin(a * 4 + 1) * 0.6 + Math.sin(a * 9) * 0.35); return [Math.sin(a) * k, 0.18 * (1 - (r / 6) ** 3) + 0.03, Math.cos(a) * k]; }, true, 0xf0a820, [0.1, 0.85, 0.12, 11], 0, true); return s.build(false); }
/** A casca de ouro em volta do inimigo: gomos escorridos, com ranhuras por onde vai rachar. */
function husk() { const s = new Sculpt(); s.grid(20, 34, (r, c) => { const v = r / 19, a = (c / 34) * Math.PI * 2, k = (1.55 - 0.5 * v) * Math.sqrt(Math.max(0, 1 - Math.max(0, (v - 0.72) / 0.28) ** 2)) * (1 + Math.sin(a * 7 + Math.sin(v * 5) * 2) * 0.07) + (v < 0.15 ? (0.15 - v) * 5 : 0); return [Math.sin(a) * k, v * 3.9, Math.cos(a) * k]; }, true, 0xf4b838, [0.16, 1, 0, 3], 0, true); for (let i = 0; i < 11; i++) { const a = i * 0.57, h = 2.6 - (i % 4) * 0.4; s.tube([[Math.sin(a) * 1.15, h, Math.cos(a) * 1.15], [Math.sin(a) * 1.5, h - 0.7, Math.cos(a) * 1.5], [Math.sin(a) * 1.58, h - 1.2, Math.cos(a) * 1.58]], [0.05, 0.15, 0.2], 0xffcc50, GOLD, 0, { segs: 7 }); } return s.build(false); }
function seams() { const s = new Sculpt(); for (let k = 0; k < 9; k++) { const a = k * 0.698, p: Vec3[] = []; for (let i = 0; i < 7; i++) { const v = i / 6, b = a + Math.sin(i * 2.3 + k) * 0.22, q = 1.62 - 0.48 * v; p.push([Math.sin(b) * q, 0.3 + v * 3, Math.cos(b) * q]); } s.tube(p, [0.02, 0.08, 0.02], 0xffffff, LIGHT, 0, { segs: 4, steps: 1 }); } return s.build(false); }
function coin() { const s = new Sculpt(); s.cyl([0, 0, 0], 0.34, 0.09, 0xf4c040, GOLD); s.ring([0, 0.05, 0], [0.28, 0.28, 0.3], 0xffdc80, GOLD, 0, [Math.PI / 2, 0, 0]); s.box([0, 0.06, 0], [0.12, 0.05, 0.3], 0xffdc80, GOLD); return s.build(false); }
function chunk() { const s = new Sculpt(); s.grid(3, 5, (r, c) => { const a = (c - 2) * 0.24; return [Math.sin(a) * 1.3 + Math.sin(r * 3 + c) * 0.08, (r - 1) * 0.5, Math.cos(a) * 1.3 - 1.2]; }, false, 0xf4b838, GOLD, 0, true); s.crystal([0, -0.3, 0], 0.22, 0.6, 0xffd060, GOLD); return s.build(false); }
function vial() { const s = new Sculpt(); s.loft([[-0.4, 0.05, 0.05], [-0.3, 0.32, 0.32], [0, 0.36, 0.36], [0.25, 0.14, 0.14], [0.55, 0.12, 0.12], [0.6, 0.17, 0.17]], 0xb8e04a, GLASS, 0, { segs: 12, steps: 3 }); s.ball([0, -0.1, 0], 0.27, 0xd8ff70, LIGHT); s.cyl([0, 0.66, 0], 0.11, 0.16, 0x8a5a34, IRON); return s.build(false); }

export const alquimista: Rite = {
  parts: { pot, leg, broth, pour, pool, husk, seams, coin, chunk, vial },
  *play(s) {
    s.fx.wide(1, 6.5);
    const back = -5, tub = s.group(), body = s.group(tub), iron = s.part("pot", body), soup = s.part("broth", body), legs = [-1, 0, 1].map((d) => { const m = s.part("leg", tub); m.position.set(d * 1.7, 0.2, d ? 0.7 : -1.4); return m; });
    const Y = 7.6;
    // Chega andando, aos pulos, com três frascos caindo dentro.
    s.spill("vial", 3, { y: 11, z: back + 0.6, r: 1, v: 0.6, up: 1, g: 11, size: 1.5, dur: 1.1 });
    let foot = -1;
    yield* s.go(1.1, (u) => { const h = Math.abs(Math.sin(u * Math.PI * 3)); tub.position.set(lerp(-9, 0, smooth(u)), 2.4 + h * 0.9 * (1 - u * 0.4), back - 1.5 * (1 - u)); tub.rotation.z = Math.sin(u * Math.PI * 3) * 0.12; legs.forEach((m, i) => { m.rotation.x = Math.sin(u * Math.PI * 6 + i * 2.1) * 0.6 * (1 - u); }); const f = Math.floor(u * 3); if (f !== foot) { foot = f; s.quake(0.3); s.dust(tub.position.x, back, 1.8, 0x8a7a5a, 4); } });
    s.hold = true;
    const w0 = s.world(0, 5, back); s.fx.smoke(w0.x, w0.y, w0.z, 2.4, 0xb8e04a, 9, { up: 3, dur: 1.5, a: 0.7 });
    // As pernas esticam e ele vira.
    yield* s.go(0.5, (u) => { const k = spring(u); tub.position.y = lerp(2.4, Y, k); legs.forEach((m) => { m.scale.set(1, lerp(1, 3.4, k), 1); }); body.rotation.x = -0.25 * Math.sin(u * Math.PI); look(soup, { heat: u * 0.5 }); });
    const fall = s.part("pour"), lake = s.part("pool"), shell = s.part("husk", s.root, { show: 0 });
    lake.scale.setScalar(0.001);
    const spill = (k: number) => { body.rotation.x = k * 0.95; };
    yield* s.go(0.3, (u) => { spill(smooth(u)); });
    // O ouro cobre de cima a baixo.
    fall.position.set(0, 2.6, 0); let beat = 0;
    s.hit(4.8, 1.4, { st: "slow", stT: 4 }); s.quake(0.5, 0.05);
    yield* s.go(1.75, (u) => {
      const a = 0.95, top = Y + 1.8 * Math.cos(a) - 3.4 * Math.sin(a), z = back + 1.8 * Math.sin(a) + 3.4 * Math.cos(a);
      fall.scale.set(1.25 + Math.sin(s.t * 22) * 0.07, (top - 2.6) * 1, -z); fall.position.set(0, 2.6, 0); look(fall, { show: clamp(u * 7), flip: true, gone: clamp((u - 0.88) * 9) });
      spill(1 + Math.sin(s.t * 9) * 0.03); lake.scale.set(out(u * 1.4), 1, out(u * 1.4)); shell.scale.setScalar(1.3); look(shell, { show: smooth(u * 1.25), flip: true, heat: 0.5 * (1 - u) });
      if ((beat += s.dt) > 0.25) { beat = 0; s.hit(4.8, 0.5, { st: "slow", stT: 3 }); s.quake(0.16); s.spill("coin", 8, { y: 2.8, r: 0.9, v: 5, up: 5, dur: 1.5, size: 0.9 }); }
    });
    fall.visible = false;
    s.also(s.go(0.6, (u) => { spill(1 - spring(u)); }));
    // Estátua: silêncio, e as rachas acendem.
    yield* s.go(0.35, (u) => { look(shell, { show: 1, heat: Math.sin(u * Math.PI) }); });
    const veins = s.part("seams"); veins.scale.setScalar(1.3);
    for (const k of [0.34, 0.67, 1]) { look(veins, { show: k }); s.quake(0.25, 0.04); yield 0.16; }
    shell.visible = veins.visible = false;
    s.quake(1, 0.17); s.fx.impact(s.world(0, 2, 0), s.pal, 0.1);
    s.hit(7.4, 6.2, { st: "stun", stT: 1.6, up: 1.8, knock: 1.8 });
    s.spill("chunk", 46, { y: 1.8, r: 1.3, v: 11, up: 9, size: 1.35, dur: 2 }); s.spill("coin", 90, { y: 2, r: 1, v: 9, up: 13, size: 1.3, dur: 2.2 }); s.dust(0, 0, 4, 0xffd060, 12, 0, { up: 2, a: 0.6 });
    yield 0.7;
    yield* s.go(1, (u) => { for (const m of [iron, soup, lake, ...legs]) look(m, { gone: u }); });
  },
};
