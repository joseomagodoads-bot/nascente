import { DOWN, GOLD, LIGHT, PAPER, RELIC } from "@/game/rites/matter";
import { into, lerp, look, out, put, rnd, smooth, spring, type Rite } from "@/game/rites/stage";
import { Sculpt, type Vec3 } from "@/game/sculpt";

/** O Sétimo Selo: um pergaminho do tamanho do céu, sete lacres de cera; a cada um que quebra, o sinete do juízo carimba o chão. */
const WAX = 0xc0283a, CREAM = 0xf4e8cc, INK = 0x6a4a28;

/** Folha de 1 de altura (o palco estica), já escrita. De frente para +z. */
function scroll() {
  const s = new Sculpt();
  s.grid(16, 16, (r, c) => { const v = r / 15, x = (c / 15 - 0.5) * 11; return [x, 1 - v, Math.sin(v * 6 + x * 0.3) * 0.12]; }, false, (x, _y, _z, o) => { o.set(Math.abs(x) > 5 ? 0xd8c090 : CREAM); }, PAPER, 0, true);
  for (let i = 0; i < 15; i++) { const y = 0.93 - i * 0.058, l = 8 - (i % 3) * 1.6; for (let k = 0; k < 6; k++) s.box([-l / 2 + (k + 0.5) * (l / 6), y, 0.16], [l / 6 - 0.3 - ((i + k) % 3) * 0.2, 0.012, 0.03], i % 5 ? INK : 0xe0a030, i % 5 ? PAPER : LIGHT); }
  return s.build(false);
}
/** Rolo com punhos de ouro e asas. */
function roller() { const s = new Sculpt(); s.cyl([0, 0, 0], 0.62, 11.4, CREAM, PAPER, 0, [0, 0, Math.PI / 2]); for (const d of [-1, 1]) { s.cyl([d * 6, 0, 0], 0.85, 0.5, 0xf0c050, RELIC, 0, [0, 0, Math.PI / 2]); s.ball([d * 6.8, 0, 0], [0.8, 0.5, 0.5], 0xf0c050, GOLD); s.cone([d * 7.3, 0, 0], 0.36, 1.1, 0xffe8b0, GOLD, 0, [0, 0, -d * Math.PI / 2]); for (let i = 0; i < 9; i++) s.tube([[d * 6.2, 0.2, -0.2], [d * (7 + i * 0.3), 1.6 + i * 0.16, -0.4], [d * (7.6 + i * 0.55), 3.4 - i * 0.42, -0.5]], [0.2, 0.42, 0.03], i % 2 ? 0xffffff : 0xffe8b0, DOWN, 0, { segs: 6, flat: 0.22 }); } return s.build(false); }
/** Lacre: cera escorrida com o olho e a cruz em relevo. */
function seal() { const s = new Sculpt(); s.grid(5, 36, (r, c) => { const a = (c / 36) * Math.PI * 2, k = [0, 0.7, 0.86, 1.06 + Math.sin(a * 5) * 0.1 + Math.sin(a * 9 + 1) * 0.06, 1][r]; return [Math.sin(a) * k, Math.cos(a) * k, [0.2, 0.2, 0.32, 0.14, -0.05][r]]; }, true, WAX, [0.25, 0, 0.08, 0], 0, true); s.ring([0, 0, 0.24], [0.62, 0.62, 0.5], 0xe04a58, [0.25, 0, 0, 0]); s.ball([0, 0, 0.24], [0.42, 0.2, 0.1], 0xffd890, LIGHT); for (let i = 0; i < 8; i++) { const a = i * 0.785; s.box([Math.sin(a) * 0.48, Math.cos(a) * 0.48, 0.26], [0.06, 0.2, 0.08], 0xe04a58, [0.25, 0, 0, 0], 0, [0, 0, -a]); } for (const d of [-1, 1]) s.tube([[d * 0.2, -0.8, 0], [d * 0.4, -1.6, 0.1], [d * 0.3, -2.4, 0]], [0.2, 0.24, 0.22], 0xf0c050, DOWN, 0, { segs: 4, flat: 0.15 }); return s.build(false); }
/** Sinete: matriz embaixo (y=0), cabo de anjo com seis asas. Raio 1 na base. */
function stamp() { const s = new Sculpt(); s.loft([[0, 1, 1], [0.35, 1, 1], [0.45, 0.8, 0.8], [0.8, 0.36, 0.36], [1.5, 0.26, 0.26], [2.2, 0.42, 0.42], [2.5, 0.3, 0.3]], 0xf0c050, RELIC, 0, { segs: 28, steps: 4 }); s.ring([0, 0.2, 0], [1.01, 1.01, 0.8], 0xffe8b0, GOLD, 0, [Math.PI / 2, 0, 0]); s.ball([0, 2.85, 0], [0.34, 0.42, 0.34], 0xffffff, LIGHT); s.ring([0, 3.4, 0], [0.5, 0.5, 0.5], 0xffd860, LIGHT, 0, [Math.PI / 2, 0, 0]); for (let k = 0; k < 6; k++) { const a = k * 1.047; for (let i = 0; i < 5; i++) s.tube([[Math.sin(a) * 0.25, 1.9, Math.cos(a) * 0.25], [Math.sin(a) * (0.9 + i * 0.1), 2.5 + i * 0.14, Math.cos(a) * (0.9 + i * 0.1)], [Math.sin(a) * (1.7 - i * 0.12), 2.1 + i * 0.42, Math.cos(a) * (1.7 - i * 0.12)]], [0.08, 0.17, 0.02], i % 2 ? 0xffffff : 0xffe0a0, DOWN, 0, { segs: 5, flat: 0.3 }); } return s.build(false); }
/** O que fica carimbado: o mesmo olho, em luz. Raio 1. */
function print() { const s = new Sculpt(), T = Math.PI * 2; for (const [q, w] of [[0.95, 0.035], [0.84, 0.018], [0.5, 0.02]]) s.tube(Array.from({ length: 49 }, (_, i) => [Math.sin((i / 48) * T) * q, 0.09, Math.cos((i / 48) * T) * q] as Vec3), [w], 0xffd870, LIGHT, 0, { segs: 4, steps: 1 }); s.ball([0, 0.08, 0], [0.38, 0.02, 0.17], 0xfff8e0, LIGHT); for (let i = 0; i < 24; i++) { const a = (i / 24) * T; s.box([Math.sin(a) * 0.68, 0.09, Math.cos(a) * 0.68], [0.03, 0.02, i % 3 ? 0.12 : 0.24], 0xffe8a0, LIGHT, 0, [0, a, 0]); } return s.build(false); }
function chip() { const s = new Sculpt(); s.crystal([0, -0.2, 0], 0.26, 0.5, WAX, [0.25, 0, 0.08, 0]); s.ball([0.1, 0.1, 0], [0.2, 0.1, 0.18], 0xe04a58, [0.25, 0, 0, 0], 0, [0, 0, 0], true); return s.build(false); }

export const bossSagrado: Rite = {
  parts: { scroll, roller, seal, stamp, print, chip },
  *play(s) {
    s.fx.wide(1, 7.6);
    const R = s.reach, wall = s.group(), sheet = s.part("scroll", wall), rolls = [s.part("roller", wall), s.part("roller", wall)], wax = s.swarm("seal", 7, wall);
    wall.position.set(0, 0, -R - 1); wall.scale.setScalar(1.25);
    const TOP = 13, seats = Array.from({ length: 7 }, (_, i): [number, number] => (i === 6 ? [0, 4.4] : [((i % 3) - 1) * 3.4, i < 3 ? 10.6 : 7.6])), live = new Array<number>(7).fill(0);
    let fall = 0;
    s.each(() => { sheet.position.y = TOP - fall; sheet.scale.set(1, Math.max(0.01, fall), 1); rolls[0].position.y = TOP + 0.3; rolls[1].position.y = TOP - fall - 0.3; rolls[1].rotation.x = fall * 1.4; seats.forEach(([x, y], i) => put(wax, i, x, y, 0.35, live[i] * (i === 6 ? 1.7 : 1.05), 0, 0, Math.sin(s.t * 40 + i) * (live[i] > 1 ? 0.08 : 0))); });
    yield* s.go(1, (u) => { fall = 11 * smooth(u); seats.forEach(([, y], i) => { live[i] = spring((TOP - y < fall ? 1 : 0) && Math.min(1, (fall - (TOP - y)) / 1.4)) * (TOP - y < fall ? 1 : 0); }); });
    s.quake(0.35);
    const press = function* (x: number, z: number, r: number, m: number, wait: number) {
      s.mark(x, z, r, m, wait);
      const tool = s.part("stamp"); tool.position.set(x, 30, z); tool.scale.setScalar(r);
      yield* s.go(wait - 0.18, (u) => { tool.position.y = lerp(26, 7 + r, out(u)); tool.rotation.y = (1 - u) * 4; });
      yield* s.go(0.18, (u) => { tool.position.y = lerp(7 + r, 0, into(u)); });
      s.quake(0.5, 0.03); s.dust(x, z, r * 0.8, 0xffe8b0, 6, 0, { up: 1, a: 0.6 }); s.spill("chip", 9, { x, z, r: r * 0.8, v: 5, up: 5, dur: 1 });
      const p = s.part("print"); p.position.set(x, 0, z); p.scale.set(r, 1, r); p.rotation.y = rnd(0, 6);
      yield 0.14; yield* s.go(0.45, (u) => { tool.position.y = into(u) * 14; look(tool, { gone: into(u) }); look(p, { heat: 1 - u }); }); tool.visible = false;
      yield 1.5; yield* s.go(0.6, (u) => { look(p, { gone: u }); }); p.visible = false;
    };
    const snap = (i: number) => { live[i] = 1.12; s.after(0.22, () => { live[i] = 0; const [x, y] = seats[i]; s.spill("chip", i === 6 ? 34 : 12, { x: x * 1.25, y: y * 1.25, z: -R, r: 0.8, v: 5, up: 3, size: i === 6 ? 2 : 1.3, dur: 1.4 }); s.quake(0.25); }); };
    for (let i = 0; i < 6; i++) { snap(i); const h = s.hero; s.also(press(h.x, h.z, 3 + i * 0.12, 1.1, 1.1)); yield i === 2 ? 0.95 : 0.6; }
    // O sétimo: silêncio, e o maior de todos no centro.
    yield 0.7; live[6] = 1.12; yield* s.go(0.35, () => { s.quake(0.12); }); snap(6);
    s.also(press(0, 0, Math.min(10, R * 0.56), 1.7, 1.7)); yield 1.7;
    s.fx.impact(s.world(0, 1, 0), s.pal, 0.1); s.quake(1, 0.13); s.wave(0, 0, R, 0.8);
    yield 0.4;
    yield* s.go(0.9, (u) => { fall = 11 * (1 - smooth(u)); for (const m of [sheet, ...rolls]) look(m, { gone: into(u) }); });
  },
};
