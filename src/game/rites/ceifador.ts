import { Clay } from "@/game/rites/clay";
import { BONE, DOWN, IRON, LIGHT, STEEL, WOOD } from "@/game/rites/matter";
import { clamp, into, lerp, look, out, put, rnd, smooth, type Rite } from "@/game/rites/stage";
import { Sculpt, type Vec3 } from "@/game/sculpt";

/** Pêndulo da Morte: uma foice maior que uma casa pende do céu e balança. Cada volta passa mais baixo; a última não volta. */
const LONG = 15, TEAL = 0x74e0b0;

/** Cabo com a origem em cima e a lâmina embaixo; o fio corre em x. */
function scythe() {
  const s = new Sculpt();
  const snath: Vec3[] = [[0, 0, 0], [0.25, -4, 0], [-0.2, -8.5, 0], [0, -LONG + 1.4, 0]];
  s.tube(snath, [0.2, 0.24, 0.27, 0.3], 0x2a2420, WOOD, 0, { segs: 10, steps: 7 });
  for (let i = 0; i < 26; i++) { const y = -4.5 - i * 0.3, a = i * 1.1; s.box([Math.sin(a) * 0.27, y, Math.cos(a) * 0.27], [0.16, 0.36, 0.07], 0x6a5a4a, DOWN, 0, [0, a, 0.5]); }
  for (const y of [-LONG + 1.6, -LONG + 2.5]) s.ring([0, y, 0], [0.42, 0.42, 1.3], 0x5a6a64, IRON, 0, [Math.PI / 2, 0, 0]);
  // Lâmina em meia-lua dos dois lados, gume embaixo.
  const edge = (u: number) => { const a = (u - 0.5) * 2.5; return [Math.sin(a) * 5.2, -LONG + 4.2 - Math.cos(a) * 4.9] as const; };
  const M = 36;
  const prof = [[0, 0], [0.3, 0.16], [0.72, 0.13], [1, 0], [0.72, -0.13], [0.3, -0.16]];
  s.grid(M, 7, (r, c) => { const u = r / (M - 1), [x, y] = edge(u), w = 1.75 * Math.sin(u * Math.PI) ** 0.62 + 0.02, a = (u - 0.5) * 2.5, [q, z] = prof[c % 6]; return [x - Math.sin(a) * (1 - q) * w, y + Math.cos(a) * (1 - q) * w, z]; }, false, (_x, _y, z, o) => { o.set(Math.abs(z) < 0.05 ? 0xf4fffa : 0x8a9a9a); }, STEEL, 0, true);
  s.tube(Array.from({ length: 30 }, (_, i) => { const [x, y] = edge(0.03 + (i / 29) * 0.94); return [x, y, 0] as Vec3; }), [0.05], 0xb0ffe0, LIGHT, 0, { segs: 5, steps: 1 });
  // Serrilha nas costas da lâmina.
  for (let i = 0; i < 9; i++) { const u = 0.18 + i * 0.08, [x, y] = edge(u), a = (u - 0.5) * 2.5, w = 1.75 * Math.sin(u * Math.PI) ** 0.62; if (Math.abs(i - 4) > 0) s.cone([x - Math.sin(a) * w, y + Math.cos(a) * w, 0], 0.16, 0.6, 0x5a6a64, IRON, 0, [0, 0, a + (i < 4 ? -0.5 : 0.5)]); }
  // Crânio com capuz no encaixe.
  const c = new Clay(0.12);
  c.ball([0, -LONG + 2, 0.35], [0.62, 0.62, 0.55], 0xe4dcc4, BONE).ball([0, -LONG + 1.55, 0.6], [0.36, 0.34, 0.34], 0xe4dcc4, BONE); c.both((d) => { c.ball([d * 0.24, -LONG + 1.95, 0.9], [0.17, 0.17, 0.26], 0x101a16, BONE, { cut: true, k: 0.05 }); });
  c.into(s, 30);
  for (const d of [-1, 1]) s.ball([d * 0.24, -LONG + 1.95, 0.76], 0.1, TEAL, LIGHT);
  return s.build(false);
}
/** Rasto do fio: leque preso ao cabo, revelado pelo roteiro. */
function wake() { const s = new Sculpt(); s.grid(26, 5, (r, c) => { const u = r / 25, a = u * 1.5, q = LONG - 0.4 - (c / 4) * 2.1 * (1 - u); return [Math.sin(a) * q, -Math.cos(a) * q, 0]; }, false, (x, _y, _z, o) => { o.set(0x74e0b0).multiplyScalar(1 - (x / LONG) * 0.5); }, LIGHT, 0, true); return s.build(false); }
/** Argola do céu onde a foice pende: um relógio sem números, só ossos. */
function hook() { const s = new Sculpt(); s.ring([0, 0, 0], [2.1, 2.1, 1.7], 0x3a4844, IRON); s.ring([0, 0, 0], [1.5, 1.5, 0.7], 0x6a7a74, IRON); for (let i = 0; i < 12; i++) { const a = i * 0.5236; s.tube([[Math.sin(a) * 1.5, Math.cos(a) * 1.5, 0], [Math.sin(a) * 2.6, Math.cos(a) * 2.6, 0]], i % 3 ? [0.1, 0.06, 0.1] : [0.18, 0.12, 0.2], 0xe4dcc4, BONE, 0, { segs: 6 }); } s.ball([0, 0, 0], 0.5, TEAL, LIGHT); return s.build(false); }
/** Sulco aberto no chão pelo fio. */
function gash() { const s = new Sculpt(); s.grid(3, 26, (r, c) => { const u = c / 25, w = Math.sin(u * Math.PI) * 0.34 + Math.sin(c * 2.7) * 0.05; return [(u - 0.5) * 11, 0.1 + (r === 1 ? 0.02 : 0), (r - 1) * w]; }, false, 0xa0ffd8, LIGHT, 0, true); return s.build(false); }
/** Almas ceifadas: um rosto com cauda. */
function soul() { const s = new Sculpt(); s.tube([[0, 0.25, 0], [0.05, -0.3, 0], [-0.2, -0.9, 0], [0.1, -1.5, 0]], [0.3, 0.24, 0.13, 0.01], 0x4ab890, LIGHT, 0, { segs: 7, steps: 4 }); s.ball([0, 0.25, 0], [0.32, 0.36, 0.3], 0xc8ffe8, LIGHT, 0, [0, 0, 0], true); for (const x of [-0.11, 0.11]) s.ball([x, 0.3, 0.25], [0.07, 0.1, 0.07], 0x0a201a, [0.9, 0, 1, 0], 0, [0, 0, 0], true); s.ball([0, 0.08, 0.27], [0.07, 0.12, 0.06], 0x0a201a, [0.9, 0, 1, 0], 0, [0, 0, 0], true); return s.build(false); }
function rag() { const s = new Sculpt(); s.grid(4, 4, (r, c) => [(c / 3 - 0.5) * 0.6, (r / 3 - 0.5) * (0.8 + (c % 2) * 0.3), Math.sin(r + c) * 0.12], false, 0x1a2622, DOWN, 0, true); return s.build(false); }

export const ceifador: Rite = {
  parts: { scythe, wake, hook, gash, soul, rag },
  *play(s) {
    s.fx.wide(1, 6.5); s.fx.dim(0.9, 5, s.pal);
    // O pêndulo balança de lado a lado diante da câmera; um leve giro mostra a espessura.
    const pivot = s.group(), blade = s.part("scythe", pivot), clock = s.part("hook"), trail = s.part("wake", pivot, { alpha: 0.6 });
    pivot.rotation.order = "YXZ"; trail.castShadow = false;
    let y = LONG + 9;
    const seat = (h: number) => { y = h; pivot.position.set(0, h, 0); clock.position.set(0, h, 0); };
    s.each((dt) => { clock.rotation.z -= dt * 0.8; });
    trail.visible = false;
    yield* s.go(0.8, (u) => { seat(LONG + lerp(16, 4.4, out(u))); pivot.rotation.set(0, 0.32, lerp(0, 1.25, smooth(u * 1.3 - 0.3))); });
    s.hold = true;
    const souls = 5;
    let side = 1;
    // Quatro passadas, cada uma mais baixa e mais rápida.
    for (let k = 0; k < 4; k++) {
      const top = LONG + [2.2, 1.35, 0.6, 0.05][k], from = y, dur = [0.62, 0.52, 0.44, 0.36][k], a0 = 1.25, dir = side;
      let cut = false;
      trail.visible = true; trail.scale.x = dir;
      yield* s.go(dur, (u) => {
        seat(lerp(from, top, smooth(u * 2)));
        const z = Math.cos(u * Math.PI) * a0 * dir; pivot.rotation.set(0, 0.32 - k * 0.2 * dir, z);
        look(trail, { gone: clamp(1 - Math.sin(u * Math.PI) * 1.1) });
        if (u > 0.48 && !cut) { cut = true; s.hit(5, 1.15 + k * 0.15, { st: "curse", stT: 5, heal: 0.02 }); s.quake(0.35 + k * 0.12, 0.05); s.spill("rag", 8 + k * 4, { y: 1.5, r: 0.8, v: 7, up: 5, g: 6, dur: 1.3 }); if (k > 1) { const g = s.part("gash"); g.rotation.y = 0.32 - k * 0.2 * dir; s.dust(0, 0, 3, 0x3a4a44, 6); s.also((function* () { yield* s.go(0.3, (v) => { look(g, { heat: 1 - v }); g.scale.set(out(v), 1, 1); }); yield 1.4; yield* s.go(0.6, (v) => { look(g, { gone: v }); }); g.visible = false; })()); } }
      });
      side = -side;
      // O corte solta almas, que sobem até a argola.
      const w = s.swarm("soul", souls), bits = Array.from({ length: souls }, () => ({ a: rnd(0, 6.28), r: rnd(1, 2.4), v: rnd(0.8, 1.2) }));
      s.also((function* () { yield* s.go(1.6, (u) => bits.forEach((b, i) => { const q = b.r * (1 - u * 0.6); put(w, i, Math.sin(b.a + u * 5) * q, 1 + u * u * 12 * b.v, Math.cos(b.a + u * 5) * q, Math.sin(Math.min(1, u * 1.1) * Math.PI) * 1.2, 0, -b.a - u * 5); })); w.visible = false; })());
    }
    // Para no alto, solta a corrente e faz a volta inteira.
    trail.visible = false;
    yield* s.go(0.42, (u) => { pivot.rotation.z = -side * -1.25 - side * 0.9 * out(u) * -1; seat(LONG + 0.05 + u * 1.5); look(blade, { heat: u * 0.8 }); });
    trail.visible = true; trail.scale.x = -side; look(trail, { gone: 0, heat: 0.5 });
    const z0 = pivot.rotation.z; let cut = false;
    yield* s.go(0.46, (u) => { const v = u < 0.5 ? into(u * 2) * 0.5 : 0.5 + out((u - 0.5) * 2) * 0.5; pivot.rotation.z = z0 + Math.sign(z0) * v * Math.PI * 2 * 0.99; pivot.rotation.y = 0.32 * (1 - u); seat(LONG + lerp(1.5, -0.5, Math.min(1, u * 2)));
      if (!cut && Math.abs(Math.cos(pivot.rotation.z) - 1) < 0.25 && u > 0.3) { cut = true; s.quake(1, 0.17); s.fx.impact(s.world(0, 1.8, 0), s.pal, 0.1); s.hit(7.2, 5.8, { st: "curse", stT: 7, up: 1.8, knock: 1.8, heal: 0.08 }); s.spill("rag", 60, { r: 1, v: 11, up: 11, g: 9, size: 1.7, dur: 1.9 }); s.dust(0, 0, 5, 0x4ab890, 12, 0, { up: 2, a: 0.5 }); const g = s.part("gash"); g.scale.set(1.5, 1, 3); s.also(s.go(1.4, (v) => { look(g, { gone: into(v) }); g.visible = v < 1; })); } });
    if (!cut) s.hit(7.2, 5.8, { st: "curse", stT: 7, up: 1.8, heal: 0.08 });
    yield* s.go(0.9, (u) => { seat(y + u * 0.12); for (const m of [blade, clock, trail]) look(m, { gone: clamp(u * 1.2) }); });
  },
};
