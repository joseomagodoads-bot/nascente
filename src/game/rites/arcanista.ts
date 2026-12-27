import { GOLD, LIGHT, PAPER, RELIC, WOOD } from "@/game/rites/matter";
import { into, lerp, look, out, put, rnd, smooth, type Rite } from "@/game/rites/stage";
import { Sculpt } from "@/game/sculpt";

/** O Livro se Fecha: um grimório do tamanho de uma praça se abre no chão, as páginas correm, e a capa bate. */
const W = 6.4, D = 9;

/** Metade direita: capa, miolo de folhas e ferragens. A lombada fica em x=0; a página olha para +y. */
function cover() {
  const s = new Sculpt();
  s.box([W / 2, 0.14, 0], [W + 0.4, 0.28, D + 0.5], 0x4a2068, WOOD);
  for (let i = 0; i < 9; i++) s.box([W / 2 - 0.15 - i * 0.02, 0.33 + i * 0.09, 0], [W - 0.25 - i * 0.05, 0.075, D - 0.1 - i * 0.03], i % 2 ? 0xe8dcc0 : 0xd4c4a0, PAPER);
  s.grid(6, 12, (r, c) => { const x = (c / 11) * (W - 0.45); return [x, 1.12 + Math.sin(Math.min(1, x / 2.2) * 1.57) * 0.34 - x * 0.025, (r / 5 - 0.5) * (D - 0.3)]; }, false, 0xf4ead0, PAPER, 0, true);
  // Escrita e um diagrama em alto-relevo.
  for (let i = 0; i < 11; i++) { const z = -D / 2 + 0.9 + i * 0.68, l = 3.6 + Math.sin(i * 5) * 0.8; s.box([1.1 + l / 2, 1.42, z], [l, 0.05, 0.11], 0x6a3a9a, LIGHT); }
  for (const z of [-1, 1]) { s.box([W, 0.35, z * (D / 2 - 0.1)], [1.3, 0.7, 1.2], 0xe0b050, GOLD); s.ball([W - 0.1, 0.1, z * (D / 2 - 0.4)], 0.5, 0xe0b050, GOLD); }
  s.box([W + 0.2, 0.2, 0], [0.5, 0.5, 1.6], 0xe0b050, RELIC);
  // Face de fora, que só aparece quando ele fecha: olho dentro de um sol.
  s.ring([W / 2, -0.03, 0], [1.7, 1.7, 0.8], 0xe0b050, RELIC, 0, [Math.PI / 2, 0, 0]); s.ball([W / 2, -0.05, 0], [1, 0.22, 0.6], 0xf8f0ff, LIGHT); s.ball([W / 2, -0.2, 0], [0.4, 0.16, 0.4], 0x2a0c40, WOOD);
  for (let i = 0; i < 12; i++) { const a = i * 0.5236; s.cone([W / 2 + Math.cos(a) * 1.8, -0.03, Math.sin(a) * 1.8], 0.22, 0.9, 0xe0b050, GOLD, 0, [0, -a, -Math.PI / 2], 1); }
  return s.build(false);
}
function spine() { const s = new Sculpt(); s.tube([[0, 0, -D / 2 - 0.25], [0, 0, D / 2 + 0.25]], [0.55], 0x3a1854, WOOD, 0, { segs: 12, steps: 6 }); for (let i = 0; i < 5; i++) s.ring([0, 0, (i - 2) * 1.9], [0.58, 0.58, 1.2], 0xe0b050, RELIC); return s.build(false); }
/** Folha solta; a curva é dada pela rotação de quatro gomos. */
function sheet() { const s = new Sculpt(); s.grid(4, 4, (r, c) => [(c / 3) * (W - 0.6) * 0.34, 0, (r / 3 - 0.5) * (D - 0.5)], false, 0xf8f0d8, PAPER, 0, true); for (let i = 0; i < 9; i++) for (const y of [0.03, -0.03]) s.box([(W - 0.6) * 0.17, y, -3.4 + i * 0.84], [1.45, 0.02, 0.1], 0x7a48b0, LIGHT); return s.build(false); }
function letter(k: number) {
  const s = new Sculpt(), b = (x: number, y: number, w: number, h: number, a = 0) => s.box([x, y, 0], [w, h, 0.12], 0xf0d8ff, LIGHT, 0, [0, 0, a]);
  if (k === 0) { b(0, 0, 0.13, 1.1); b(0.22, 0.32, 0.5, 0.13, 0.5); b(0.2, -0.05, 0.42, 0.13, -0.5); } else if (k === 1) { s.ring([0, 0, 0], [0.42, 0.42, 0.4], 0xf0d8ff, LIGHT); b(0, 0, 0.13, 1.3); b(0, 0, 0.6, 0.12); } else { b(-0.2, 0, 0.13, 1.1, 0.35); b(0.2, 0, 0.13, 1.1, -0.35); b(0, -0.12, 0.5, 0.13); b(0, 0.62, 0.3, 0.12); }
  return s.build(false);
}

export const arcanista: Rite = {
  parts: { cover, spine, sheet, runeA: () => letter(0), runeB: () => letter(1), runeC: () => letter(2) },
  *play(s) {
    s.fx.wide(0.95, 7);
    const book = s.group(), back = s.part("spine", book), sides = [1, -1].map((d) => { const g = s.group(book), m = s.part("cover", g); m.scale.x = d; return { d, g, m }; });
    // 0 fechado de pé, 1 aberto no chão.
    const open = (k: number) => { for (const e of sides) e.g.rotation.z = e.d * (1 - k) * (Math.PI / 2 - 0.13); };
    yield* s.go(0.55, (u) => { book.position.y = lerp(17, 0.5, into(u)); book.rotation.y = (1 - u) * 2.4; open(0); });
    s.quake(0.6, 0.06); s.hit(4, 1.4, { st: "slow", stT: 4 });
    s.hold = true;
    yield* s.go(0.42, (u) => { open(out(u)); book.position.y = lerp(0.5, -0.75, out(u)); });
    s.quake(0.4); s.dust(0, 0, 6, 0xc0a8d8, 14, 0, { up: 0.4 });
    s.hit(6.5, 1.2, { st: "slow", stT: 4 });
    // As folhas correm sozinhas e as letras se soltam em espiral.
    const leaves = Array.from({ length: 7 }, () => { let on = s.group(book); on.position.y = 1.35; const j = [on]; for (let i = 0; i < 3; i++) { const m = s.part("sheet", on); m.visible = true; const g = s.group(on); g.position.x = (W - 0.6) * 0.34; j.push(g); on = g; } return j; });
    const n = 30, runes = ["runeA", "runeB", "runeC"].map((r) => s.swarm(r, n)), bits = runes.flatMap((_, k) => Array.from({ length: n }, (_, i) => ({ k, i, a: rnd(0, 6.28), d: rnd(0, 1.9), r: rnd(1.4, 5), s: rnd(0.5, 1), v: rnd(2.4, 4) })));
    const t0 = s.t;
    const write = (suck: number) => bits.forEach((b) => { const t = s.t - t0 - b.d, y = 0.9 + t * b.v * 0.9, r = b.r * (1 - 0.4 * Math.min(1, t / 2)) * (1 - suck), a = b.a + t * 1.9; put(runes[b.k], b.i, Math.sin(a) * r, lerp(Math.min(y, 8), 1.6, suck), Math.cos(a) * r, t > 0 ? b.s * Math.min(1, t * 4) * (1 - suck * 0.7) : 0, 0, a, t); });
    let beat = 0;
    yield* s.go(1.85, (u) => {
      const t = u * 1.85;
      leaves.forEach((j, i) => { const k = smooth((((t * 1.35 + i / 7) % 1) - 0.05) / 0.9), a = k * Math.PI, curl = Math.sin(k * Math.PI) * 0.45; j[0].rotation.z = a - curl * 0.8; j[1].rotation.z = curl * 0.7; j[2].rotation.z = curl * 0.8; });
      write(0);
      if ((beat += s.dt) > 0.36) { beat = 0; s.hit(6.5, 0.46, { st: "slow", stT: 2 }); s.quake(0.12); }
    });
    // Fim do capítulo.
    yield* s.go(0.45, (u) => { open(1 - 0.28 * smooth(u)); book.position.y = lerp(-0.75, -0.3, u); write(u * 0.7); book.rotation.y = -1.15 * smooth(u); s.pull(9, 7); leaves.forEach((j) => { j[0].rotation.z = lerp(j[0].rotation.z, Math.PI / 2, u); j[1].rotation.z = j[2].rotation.z = 0; }); });
    yield* s.go(0.12, (u) => { open(0.72 * (1 - into(u))); });
    for (const j of leaves) j[0].visible = false;
    for (const r of runes) r.visible = false;
    s.quake(1, 0.17);
    s.fx.impact(s.world(0, 3, 0), s.pal, 0.1);
    s.hit(6, 6.4, { st: "stun", stT: 1.6, up: 0.6 });
    for (const x of [-1, 1]) s.dust(x * 2.6, 0, 3.4, 0xc0a8d8, 10, 0, { up: 1.6 });
    // Fechado com ele dentro. A luz vaza pelas folhas e o livro não aguenta.
    yield* s.go(0.62, (u) => { for (const e of sides) look(e.m, { heat: u * 0.7 }); book.rotation.z = Math.sin(u * 40) * 0.03 * u; });
    s.quake(0.8, 0.08);
    s.hit(6.5, 2.4, { up: 1.6, knock: 2 });
    for (const r of ["runeA", "runeB", "runeC"]) s.spill(r, 30, { y: 3, r: 2, v: 11, up: 9, g: 5, size: 1, dur: 1.9 });
    yield* s.go(0.9, (u) => { for (const e of sides) look(e.m, { gone: u }); look(back, { gone: u }); });
    yield 0.8;
  },
};
