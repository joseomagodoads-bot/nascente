import { GLASS, GOLD, LIGHT, RELIC, STONE, WOOD } from "@/game/rites/matter";
import { clamp, into, lerp, look, out, put, rnd, smooth, spring, type Rite } from "@/game/rites/stage";
import { Sculpt } from "@/game/sculpt";

/** Ampulheta do Fim: a areia escorre, a ampulheta vira de cabeça para baixo e o tempo vira junto: tudo sobe, para, e cai de uma vez. */
const SAND = 0xe8c070, H = 4.6;
/** Contorno do vidro: `y` de -H a H. */
const wall = (y: number) => { const v = Math.abs(y) / H; return 0.26 + 2.35 * Math.sin(Math.min(1, v * 1.12) * Math.PI * 0.5) ** 1.5 * (v > 0.86 ? Math.sqrt(Math.max(0.15, 1 - ((v - 0.86) / 0.2) ** 2)) : 1); };

function bulb() { const s = new Sculpt(); s.grid(44, 40, (r, c) => { const y = lerp(-H, H, r / 43), a = (c / 40) * Math.PI * 2, k = wall(y); return [Math.sin(a) * k, y, Math.cos(a) * k]; }, true, 0xe8f4ff, GLASS, 0, true); return s.build(false); }
function frame() {
  const s = new Sculpt();
  for (const d of [-1, 1]) {
    s.cyl([0, d * (H + 0.3), 0], 3.1, 0.5, 0x5a3418, WOOD); s.ring([0, d * (H + 0.3), 0], [3.12, 3.12, 2], 0xe0b050, RELIC, 0, [Math.PI / 2, 0, 0]); s.cyl([0, d * (H + 0.75), 0], 2.3, 0.4, 0xe0b050, RELIC); s.ring([0, d * (H + 0.02), 0], [2, 2, 1.2], 0xe0b050, GOLD, 0, [Math.PI / 2, 0, 0]);
    for (let i = 0; i < 12; i++) { const a = i * 0.5236; s.box([Math.sin(a) * 2.65, d * (H + 0.58), Math.cos(a) * 2.65], [i % 3 ? 0.09 : 0.18, 0.08, 0.5], 0xfff4d0, LIGHT, 0, [0, a, 0]); }
  }
  // Colunas torcidas, cada uma com um sol e uma lua.
  for (let k = 0; k < 4; k++) { const a = k * 1.5708 + 0.785, x = Math.sin(a) * 2.85, z = Math.cos(a) * 2.85; for (const q of [0, Math.PI]) s.tube(Array.from({ length: 15 }, (_, i) => { const u = i / 14, b = u * 13 + q; return [x + Math.sin(b) * 0.16, lerp(-H, H, u), z + Math.cos(b) * 0.16] as [number, number, number]; }), [0.14], q ? 0xf0c860 : 0xc89838, GOLD, 0, { segs: 6, steps: 3 }); s.ball([x, 0, z], 0.42, k % 2 ? 0xd8e4ff : 0xffd860, LIGHT); for (let i = 0; i < 8; i++) if (k % 2 === 0) s.cone([x, 0, z], 0.12, 0.85, 0xf0c860, GOLD, 0, [0, a, i * 0.785]); }
  return s.build(false);
}
/** Areia de um bulbo cheio: base larga, y de 0 (gargalo) a 1; o roteiro achata. */
function heap() { const s = new Sculpt(); s.grid(14, 32, (r, c) => { const v = r / 13, a = (c / 32) * Math.PI * 2, k = wall(v * H * 0.86) * 0.93; return [Math.sin(a) * k, v * H * 0.86, Math.cos(a) * k]; }, true, SAND, [0.9, 0, 0.25, 10], 0, true); s.grid(4, 32, (r, c) => { const k = wall(H * 0.86) * 0.93 * (1 - r / 3), a = (c / 32) * Math.PI * 2; return [Math.sin(a) * k, H * 0.86 - (r / 3) * 0.35, Math.cos(a) * k]; }, true, 0xf4d488, [0.9, 0, 0.25, 10], 0, true); return s.build(false); }
/** Monte que se forma no fundo. */
function pile() { const s = new Sculpt(); s.grid(8, 32, (r, c) => { const v = r / 7, a = (c / 32) * Math.PI * 2, k = 2.2 * (1 - v); return [Math.sin(a) * k, v * 1.9 * (0.8 + 0.2 * v), Math.cos(a) * k]; }, true, SAND, [0.9, 0, 0.25, 10], 0, true); return s.build(false); }
function thread() { const s = new Sculpt(); s.tube([[0, 0, 0], [0.02, -0.5, 0], [0, -1, 0]], [0.13, 0.16, 0.2], 0xf8dc98, LIGHT, 0, { segs: 8, steps: 6 }); return s.build(false); }
function grain() { const s = new Sculpt(); s.crystal([0, -0.2, 0], 0.17, 0.4, 0xf4d488, [0.8, 0, 0.35, 0]); return s.build(false); }
/** Mostrador no chão, com ponteiros soltos. */
function dial() { const s = new Sculpt(); for (const q of [3.6, 5.4]) s.tube(Array.from({ length: 61 }, (_, i) => [Math.sin(i * 0.10472) * q, 0.12, Math.cos(i * 0.10472) * q] as [number, number, number]), [0.07], 0xf0d890, LIGHT, 0, { segs: 4, steps: 1 }); for (let i = 0; i < 60; i++) { const a = i * 0.10472, big = i % 5 === 0; s.box([Math.sin(a) * 5.05, 0.12, Math.cos(a) * 5.05], [big ? 0.16 : 0.05, 0.05, big ? 0.75 : 0.35], big ? 0xffffff : 0xf0d890, LIGHT, 0, [0, a, 0]); if (big) for (let k = 0; k <= (i / 5) % 4; k++) s.box([Math.sin(a) * 4.2 + Math.cos(a) * (k - 1) * 0.22, 0.12, Math.cos(a) * 4.2 - Math.sin(a) * (k - 1) * 0.22], [0.09, 0.05, 0.7], 0xffe8b0, LIGHT, 0, [0, a, 0]); } return s.build(false); }
const handOf = (l: number, w: number) => () => { const s = new Sculpt(); s.tube([[0, 0.2, -0.7], [0, 0.2, l * 0.6], [0, 0.2, l * 0.8], [0, 0.2, l]], [w * 0.5, w * 0.6, w * 1.5, 0.01], 0xf0c860, GOLD, 0, { segs: 6, steps: 3, flat: 0.5 }); s.ring([0, 0.2, l * 0.45], [w * 1.6, w * 1.6, w * 1.6], 0xf0c860, GOLD, 0, [Math.PI / 2, 0, 0]); return s.build(false); };
/** Pedaço de chão que levanta com o tempo ao contrário. */
function clod() { const s = new Sculpt(); s.crystal([0, -0.5, 0], 0.55, 1, 0x8a6a44, STONE); s.crystal([0.25, -0.3, 0.1], 0.4, 0.8, 0xb09060, STONE, 0, [0.7, 0.3, 0]); return s.build(false); }
function splinter() { const s = new Sculpt(); s.grid(2, 4, (r, c) => (r ? [Math.sin(c * 1.6) * 0.4, Math.cos(c * 1.6) * 0.65, Math.sin(c) * 0.1] : [0, 0, 0.08]), true, 0xe8f6ff, GLASS, 0, true); return s.build(false); }

export const cronomante: Rite = {
  parts: { bulb, frame, heap, pile, thread, grain, dial, hour: handOf(2.9, 0.2), minute: handOf(4.7, 0.13), clod, splinter },
  *play(s) {
    s.fx.wide(1, 7.5); s.fx.dim(0.6, 5.5, s.pal);
    const glass = s.group(), hull = s.part("frame", glass), skin = s.part("bulb", glass, { alpha: 0.28 }), full = s.part("heap", glass), low = s.part("pile", glass), jet = s.part("thread", glass);
    const Y = 7, BACK = -5.2, face = s.part("dial"), hands = ["hour", "minute"].map((n) => s.part(n));
    skin.castShadow = false;
    const sand = (k: number, flip = false) => { const d = flip ? -1 : 1, a = Math.max(0.02, 1 - k); full.scale.set(0.25 + 0.75 * a ** 0.5, d * a, 0.25 + 0.75 * a ** 0.5); low.position.y = -d * H * 0.93; low.scale.set(Math.min(1, 0.3 + k * 1.2), d * Math.max(0.02, k * 1.5), Math.min(1, 0.3 + k * 1.2)); jet.scale.set(1, d * H * (0.93 - k * 0.45), 1); jet.visible = k > 0.01 && k < 0.99; };
    let tick = 0, rate = 1;
    s.each((dt) => { tick += dt * rate; hands[0].rotation.y = -tick * 0.6; hands[1].rotation.y = -tick * 3.4; jet.rotation.y = tick * 9; });
    sand(0); for (const m of [face, ...hands]) m.scale.setScalar(0.001);
    yield* s.go(0.7, (u) => { glass.position.set(0, lerp(18, Y, spring(u)), BACK); glass.rotation.y = (1 - out(u)) * 3; const k = out(u); for (const m of [face, ...hands]) m.scale.set(k, 1, k); });
    s.quake(0.4, 0.04); s.hold = true; s.hit(5.6, 0.8, { st: "slow", stT: 5 });
    // A areia desce e pesa: cada tique acerta.
    let beat = 0;
    yield* s.go(1.45, (u) => { rate = 1 + u * 2; sand(u); if ((beat += s.dt) > 0.28) { beat = 0; s.hit(5.4, 0.55, { st: "slow", stT: 3 }); s.quake(0.14, 0.02); look(face, { heat: 1 }); s.also(s.go(0.2, (v) => { look(face, { heat: 1 - v }); })); } });
    // Vira.
    yield* s.go(0.55, (u) => { glass.rotation.z = Math.PI * smooth(u); rate = 3 - u * 12; glass.position.y = Y + Math.sin(u * Math.PI) * 1.3; });
    s.quake(0.6, 0.1);
    // Agora de cabeça para baixo: o chão, a areia e o inimigo sobem.
    const n = 130, dust = s.swarm("grain", n), rock = 18, clods = s.swarm("clod", rock), g = Array.from({ length: n }, () => ({ a: rnd(0, 6.28), r: rnd(0.4, 5.2), h: rnd(2, 11), k: rnd(0.6, 1.6), d: rnd(0, 0.4) })), c = Array.from({ length: rock }, (_, i) => ({ a: i * 2.4, r: 1.6 + (i / rock) * 3.6, h: rnd(3, 7.5), k: rnd(0.7, 1.5), d: rnd(0, 0.3) }));
    const float = (u: number, drop: number) => { g.forEach((p, i) => { const v = smooth((u - p.d) / 0.6), a = p.a - u * 1.6; put(dust, i, Math.sin(a) * p.r, 0.1 + p.h * v * (1 - drop), Math.cos(a) * p.r, u > p.d ? p.k : 0, a * 3, a, 0); }); c.forEach((p, i) => { const v = smooth((u - p.d) / 0.7), a = p.a - u * 0.5; put(clods, i, Math.sin(a) * p.r, -0.9 + (p.h + 0.9) * v * (1 - drop), Math.cos(a) * p.r, p.k, u * p.h * 0.3, a, u); }); };
    s.hit(5.8, 1, { up: 2.6 });
    yield* s.go(1.15, (u) => { rate = -9 + u * 6; sand(1 - u * 0.98); float(u, 0); });
    // O segundo que não passa.
    rate = 0; s.quake(0.2, 0.16);
    yield* s.go(0.3, () => { float(1, 0); });
    yield* s.go(0.14, (u) => { rate = 40; float(1, into(u)); glass.position.set(0, lerp(Y, 4.6, into(u)), lerp(BACK, -0.6, into(u))); });
    hull.visible = skin.visible = full.visible = low.visible = jet.visible = dust.visible = clods.visible = false;
    s.quake(1, 0.17); s.fx.impact(s.world(0, 1.8, 0), s.pal, 0.1);
    s.hit(7.6, 6.2, { st: "stun", stT: 1.8, knock: 1.6 });
    s.spill("splinter", 60, { y: 2.5, r: 2, v: 11, up: 9, size: 1.4, dur: 2 }); s.spill("grain", 130, { y: 1.5, r: 2, v: 9, up: 11, size: 1.5, dur: 2 }); s.spill("clod", 18, { r: 3, v: 7, up: 7, size: 1.1, dur: 1.8 }); s.dust(0, 0, 5, 0xe8c890, 16, 0, { up: 1.4 });
    yield* s.go(0.7, (u) => { rate = 20 * (1 - u); look(face, { heat: 1 - u }); });
    yield* s.go(0.8, (u) => { for (const m of [face, ...hands]) look(m, { gone: clamp(u * 1.1) }); });
  },
};
