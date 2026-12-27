import { GOLD, LIGHT, RELIC, WOOD } from "@/game/rites/matter";
import { clamp, into, lerp, look, out, put, spring, type Rite } from "@/game/rites/stage";
import { Sculpt } from "@/game/sculpt";

/** Órgão do Fim: um órgão de tubos nasce atrás do inimigo, com o teclado embaixo dos pés dele. O herói toca. */
const PIPES = 41, WHITES = 11, KEY = 1.12, DEEP = 6.4;
/** Alturas em arco triplo, como numa fachada de catedral. */
const tall = (i: number) => { const u = (i / (PIPES - 1)) * 2 - 1, a = Math.abs(u); return 4.6 + (a < 0.3 ? 5.4 * (1 - (a / 0.3) ** 2 * 0.45) : a < 0.62 ? 1.6 + 1.4 * Math.sin(((a - 0.3) / 0.32) * Math.PI) : 3.8 * (1 - ((a - 0.82) / 0.2) ** 2 * 0.5)); };

/** Um tubo de 1 de altura: pé em cone, boca cortada, corpo com anéis. */
function pipe() { const s = new Sculpt(); s.loft([[0, 0.07, 0.07], [0.12, 0.2, 0.2], [0.14, 0.23, 0.23], [0.16, 0.2, 0.2], [0.96, 0.2, 0.2], [0.98, 0.24, 0.24], [1, 0.21, 0.21], [0.97, 0.15, 0.15]], 0xf0c050, GOLD, 0, { segs: 14, steps: 2 }); s.box([0, 0.18, 0.185], [0.24, 0.035, 0.05], 0x2a1808, WOOD); s.box([0, 0.2, 0.21], [0.3, 0.012, 0.1], 0xf8dc90, GOLD); return s.build(false); }
function chest() {
  const s = new Sculpt();
  s.box([0, 1.1, 0], [15.4, 2.2, 1.8], 0x5a1c30, WOOD); s.box([0, 2.3, 0], [15.9, 0.3, 2.2], 0xe0b050, RELIC); s.box([0, 0.15, 0.1], [15.9, 0.3, 2.2], 0xe0b050, RELIC);
  for (let i = 0; i < 9; i++) { const x = (i - 4) * 1.7; s.box([x, 1.2, 0.93], [1.3, 1.4, 0.1], 0x7a2a44, WOOD); s.ring([x, 1.2, 1], [0.44, 0.44, 0.5], 0xe0b050, GOLD); s.ball([x, 1.2, 0.98], [0.2, 0.2, 0.1], 0xffd0ec, LIGHT); }
  // Volutas laterais e a lira no alto.
  for (const d of [-1, 1]) { s.tube(Array.from({ length: 14 }, (_, k) => { const a = k * 0.62, q = 1.5 * (1 - k / 15); return [d * (8 + Math.sin(a) * q), 3.6 + k * 0.05 - Math.cos(a) * q, 0.2] as [number, number, number]; }), [0.3, 0.26, 0.16, 0.06], 0xf0c050, GOLD, 0, { segs: 8, steps: 3 }); s.box([d * 7.9, 4.2, -0.1], [0.7, 4, 1.2], 0x5a1c30, WOOD); s.cone([d * 7.9, 6.2, -0.1], 0.75, 2.6, 0xe0b050, GOLD); }
  return s.build(false);
}
const keyShape = (w: number, h: number, l: number, c: number) => { const s = new Sculpt(); s.box([0, -h / 2, l / 2], [w, h, l], c, [0.15, 0, 0, 0]); s.box([0, 0.02, l / 2], [w * 0.82, 0.05, l * 0.94], c === 0x15101a ? 0x2c2434 : 0xffffff, [0.12, 0, 0, 0]); return s.build(false); };
function note(k: number) { const s = new Sculpt(); const head = (x: number, y: number) => s.ball([x, y, 0], [0.3, 0.21, 0.14], 0xffd0ec, LIGHT, 0, [0, 0, 0.4]); head(0, 0); s.box([0.25, 0.55, 0], [0.08, 1.1, 0.08], 0xffe8f6, LIGHT); if (k) { head(0.8, 0.12); s.box([1.05, 0.67, 0], [0.08, 1.1, 0.08], 0xffe8f6, LIGHT); s.box([0.65, 1.14, 0], [0.9, 0.2, 0.1], 0xff9ad0, LIGHT, 0, [0, 0, 0.15]); } else s.tube([[0.25, 1.1, 0], [0.62, 0.85, 0], [0.6, 0.5, 0]], [0.12, 0.09, 0.01], 0xff9ad0, LIGHT, 0, { segs: 5 }); return s.build(false); }
/** O som visível: a boca do acorde, uma coroa de cordas vibrando. */
function chord() { const s = new Sculpt(); for (let k = 0; k < 5; k++) s.tube(Array.from({ length: 41 }, (_, i) => { const a = (i / 40) * Math.PI * 2, q = 1 + k * 0.09 + Math.sin(a * (10 + k * 2)) * 0.035; return [Math.sin(a) * q, 0.15 + k * 0.16 + Math.sin(a * 14 + k) * 0.05, Math.cos(a) * q] as [number, number, number]; }), [0.018], k % 2 ? 0xff9ad0 : 0xfff0b0, LIGHT, 0, { segs: 4, steps: 1 }); return s.build(false); }

export const bardo: Rite = {
  parts: { pipe, chest, white: () => keyShape(KEY * 0.95, 0.5, DEEP, 0xf4ecdc), black: () => keyShape(KEY * 0.55, 0.62, DEEP * 0.6, 0x15101a), n0: () => note(0), n1: () => note(1), chord },
  *play(s) {
    s.fx.wide(1, 6.5);
    const organ = s.group(), box = s.part("chest", organ), tubes = s.swarm("pipe", PIPES, organ);
    organ.position.set(0, -4, -5.6);
    const lift = Array.from({ length: PIPES }, () => ({ k: 0, jump: 0 })), ivory = s.swarm("white", WHITES), ebony = s.swarm("black", WHITES - 1), press = new Array<number>(WHITES).fill(0);
    let up = 0;
    const lay = () => {
      lift.forEach((p, i) => { p.jump = Math.max(0, p.jump - s.dt * 3); const u = (i / (PIPES - 1)) * 2 - 1, h = tall(i) * p.k, w = 0.85 + Math.abs(Math.sin(i * 1.7)) * 0.1 + (tall(i) - 5) * 0.05; put(tubes, i, u * 7.1, 2.4 + p.jump * 0.55, (i % 2 ? -0.35 : 0.3) - u * u * 0.4, [w, Math.max(0.001, h * (1 + p.jump * 0.06)), w], 0, 0, Math.sin(s.t * 60 + i) * 0.012 * p.jump); });
      press.forEach((p, i) => { press[i] = Math.max(0, p - s.dt * 4); const k = spring(clamp(up * 2.2 - Math.abs(i - 5) * 0.12)); put(ivory, i, (i - (WHITES - 1) / 2) * KEY, lerp(-0.8, 0.42, k) - p * 0.26, -DEEP / 2 + 0.2, 1, p * 0.07, 0, 0); if (i < WHITES - 1) put(ebony, i, (i + 0.5 - (WHITES - 1) / 2) * KEY, i % 7 === 2 || i % 7 === 6 ? -9 : lerp(-0.9, 0.72, k), -DEEP / 2 + 0.2, 1); });
    };
    s.each(lay);
    yield* s.go(0.5, (u) => { organ.position.y = lerp(-4, 0, out(u)); up = u; });
    s.hold = true; s.quake(0.35); s.hit(5, 0.8);
    // Os tubos sobem do meio para as pontas, um glissando.
    yield* s.go(0.7, (u) => { lift.forEach((p, i) => { p.k = Math.max(0, spring((u - (Math.abs(i - 20) / 20) * 0.6) / 0.4)) * (u > (Math.abs(i - 20) / 20) * 0.6 ? 1 : 0); }); });
    const strike = (keys: number[], m: number, big: number) => {
      for (const k of keys) press[k] = 1;
      lift.forEach((p, i) => { if (keys.some((k) => Math.abs(i - (k / (WHITES - 1)) * (PIPES - 1)) < 2.6)) { p.jump = 1; if (i % 2 === 0) { const w = s.world((((i / (PIPES - 1)) * 2) - 1) * 7.1, 2.6 + tall(i), -5.6); s.fx.smoke(w.x, w.y, w.z, 0.5 * big, 0xffd8f0, 2, { up: 6, dur: 0.6, a: 0.6 }); } } });
      const r = s.part("chord");
      s.also(s.go(0.55, (u) => { const q = 0.8 + out(u) * Math.min(7, 5.4 * big); r.scale.set(q, 1.6 * big, q); r.rotation.y = u * 0.8; look(r, { gone: into(u) }); r.visible = u < 1; }));
      keys.forEach((k, i) => s.spill(i % 2 ? "n1" : "n0", 5, { x: (k - 5) * KEY * 0.7, y: 1, r: 0.6, v: 3.4, up: 9, g: 6, size: 0.9 * big, dur: 1.5, spin: 2 }));
      s.quake(0.25 * big, big > 1.2 ? 0.05 : 0); s.hit(4.6 + big, m, { st: "stun", stT: 0.35 });
    };
    // Escala que sobe, e três acordes que mandam.
    for (const k of [1, 3, 5, 7, 9]) { strike([k], 0.34, 0.75); yield 0.15; }
    yield 0.1;
    for (const c of [[1, 3, 5], [4, 6, 8], [2, 5, 9]]) { strike(c, 1.15, 1.2); yield 0.38; }
    // Tutti: todas as teclas, todos os tubos.
    yield* s.go(0.4, (u) => { press.forEach((_, i) => { press[i] = -0.6 * u; }); look(tubes, { heat: u * 0.6 }); s.pull(8, 5); });
    strike([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 0, 2.1);
    s.quake(1, 0.17); s.fx.impact(s.world(0, 2, 0), s.pal, 0.1);
    s.hit(7.6, 4.8, { st: "stun", stT: 1.6, up: 1.8, knock: 2 });
    for (let k = 0; k < 4; k++) { const r = s.part("chord"); r.scale.setScalar(0.001); s.also((function* () { yield k * 0.12; yield* s.go(0.8, (u) => { const q = 1 + out(u) * 6.4; r.scale.set(q, 2, q); r.position.y = k * 1.1; look(r, { gone: into(u) }); r.visible = u < 1; }); })()); }
    yield* s.go(0.9, (u) => { lift.forEach((p) => { p.jump = Math.max(p.jump, (1 - u) * (0.6 + Math.random() * 0.4)); }); look(tubes, { heat: 0.6 * (1 - u) }); });
    yield* s.go(0.9, (u) => { organ.position.y = -into(u) * 5; for (const m of [box, tubes, ivory, ebony]) look(m, { gone: u }); });
  },
};
