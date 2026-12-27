import { Clay } from "@/game/rites/clay";
import { DOWN, GOLD, LIGHT, SCALE, STEEL, STONE } from "@/game/rites/matter";
import { into, lerp, look, out, smooth, type Rite } from "@/game/rites/stage";
import { Sculpt, type Vec3 } from "@/game/sculpt";

/** Rei dos Ventos: uma águia que cobre o vale mergulha três vezes; na última leva o inimigo e o larga lá de cima. */
const BROWN = 0x6a4526, GOLDEN = 0xc08a42, WHITE = 0xf4ecd8;

function body() {
  const c = new Clay(0.3);
  c.ball([0, 0, 0], [1.05, 0.95, 1.9], BROWN, DOWN).ball([0, 0.05, 1.15], [0.85, 0.82, 0.95], GOLDEN, DOWN).limb([0, 0.25, 1.7], [0, 0.65, 2.55], 0.62, 0.5, WHITE, DOWN).ball([0, 0.75, 2.85], [0.52, 0.48, 0.58], WHITE, DOWN).ball([0, 0.95, 2.95], [0.44, 0.16, 0.42], WHITE, DOWN, { k: 0.08 });
  c.both((s) => { c.limb([s * 0.55, -0.5, -0.5], [s * 0.62, -1.25, -0.1], 0.48, 0.28, GOLDEN, DOWN).ball([s * 0.36, 0.78, 3.12], [0.13, 0.11, 0.14], 0x2a1a10, DOWN, { cut: true, k: 0.05 }); });
  const s = new Sculpt();
  c.into(s, 52);
  s.tube([[0, 0.7, 3.2], [0, 0.72, 3.65], [0, 0.5, 4], [0, 0.12, 4.05]], [0.3, 0.27, 0.17, 0.01], 0xf0b030, STEEL, 0, { segs: 9, steps: 4 }); s.tube([[0, 0.5, 3.15], [0, 0.42, 3.6], [0, 0.34, 3.8]], [0.2, 0.15, 0.02], 0xd89a28, STEEL, 0, { segs: 7 });
  for (const x of [-1, 1]) s.ball([x * 0.4, 0.8, 3.14], 0.1, 0xffc020, LIGHT);
  for (let i = 0; i < 40; i++) { const a = (i % 8) * 0.785 + Math.floor(i / 8) * 0.4, z = 2.3 - Math.floor(i / 8) * 0.36, r = 0.5 + Math.floor(i / 8) * 0.12; s.cone([Math.sin(a) * r, 0.42 - Math.floor(i / 8) * 0.09 + Math.cos(a) * r, z], 0.18, 0.75, i < 16 ? WHITE : GOLDEN, DOWN, 0, [-1.35, 0, -a * 0.2], 0.4); }
  // Cauda em leque e coleira do domador.
  for (let i = 0; i < 9; i++) { const a = (i - 4) * 0.17; s.grid(6, 3, (r, k) => { const v = r / 5, u = k - 1, w = 0.3 * Math.sin(Math.min(1, v + 0.25) * 2.6); return [Math.sin(a) * (1.4 + v * 2.6) + u * w, 0.12 - Math.abs(u) * 0.06 - Math.abs(a) * 0.3, -Math.cos(a) * (1.4 + v * 2.6)]; }, false, (_x, _y, z, o) => { o.set(z < -3.5 ? WHITE : BROWN); }, DOWN, 0, true); }
  s.ring([0, 0.28, 1.75], [0.72, 0.72, 0.9], 0xc89030, GOLD, 0, [0.4, 0, 0]);
  return s.build(false);
}
/** Asa em dois lances, da raiz (x=0) para fora. `tip` é a mão, com as remígias abertas. */
function wing(tip: boolean) {
  const s = new Sculpt(), L = tip ? 4 : 3.4;
  s.tube([[0, 0, 0.5], [L * 0.5, 0.1, 0.72], [L, 0, tip ? 0.1 : 0.5]], tip ? [0.3, 0.24, 0.07] : [0.46, 0.36, 0.3], BROWN, DOWN, 0, { segs: 9, steps: 4 });
  const quill = (x: number, len: number, a: number, y: number, w: number, c: number, e: number) => s.grid(7, 3, (r, k) => { const v = r / 6, u = k - 1, q = w * Math.sin(Math.min(1, v * 0.9 + 0.22) * 2.75), z = 0.45 - v * len; return [x + Math.sin(a) * v * len + u * q, y + (1 - Math.abs(u)) * 0.07 - v * v * 0.16, z * Math.cos(a * 0.6)]; }, false, (_x, _y, z, o) => { o.set(z < 0.45 - len * 0.72 ? e : c); }, DOWN, 0, true);
  const n = tip ? 11 : 10;
  for (let i = 0; i < n; i++) { const u = i / (n - 1); quill(u * L, tip ? 3 + u * 0.7 : 2.7 + u * 0.3, tip ? 0.1 + u * 1.15 : 0.08, -0.05, 0.27, BROWN, 0x2e1c10); }
  for (let i = 0; i < n; i++) quill((i / (n - 1)) * L * 0.95, 1.5, tip ? i * 0.07 : 0, 0.1, 0.26, GOLDEN, BROWN);
  for (let i = 0; i < n; i++) quill((i / (n - 1)) * L * 0.92, 0.85, tip ? i * 0.05 : 0, 0.22, 0.24, 0xd8a860, GOLDEN);
  return s.build(false);
}
function foot() {
  const s = new Sculpt();
  s.tube([[0, 0, 0], [0, -0.7, 0.15]], [0.2, 0.17], 0xe0a030, SCALE, 0, { segs: 8 });
  for (let i = 0; i < 4; i++) { const a = [-0.55, 0, 0.55, Math.PI][i], x = Math.sin(a), z = Math.cos(a); s.tube([[0, -0.7, 0.15], [x * 0.45, -0.72, 0.15 + z * 0.45], [x * 0.75, -1, 0.15 + z * 0.75]] as Vec3[], [0.17, 0.14, 0.12], 0xe0a030, SCALE, 0, { segs: 7 }); s.tube([[x * 0.75, -1, 0.15 + z * 0.75], [x * 0.88, -1.3, 0.15 + z * 0.86], [x * 0.6, -1.65, 0.15 + z * 0.6]] as Vec3[], [0.13, 0.1, 0.005], 0x1c1814, STEEL, 0, { segs: 6 }); }
  return s.build(false);
}
function plume() { const s = new Sculpt(); s.grid(8, 3, (r, c) => { const v = r / 7, u = c - 1; return [u * 0.2 * Math.sin(v * 2.8 + 0.2) + v * v * 0.2, v * 1.7 - 0.85, (1 - Math.abs(u)) * 0.05]; }, false, (_x, y, _z, o) => { o.set(y > 0.3 ? 0x3a2414 : GOLDEN); }, DOWN, 0, true); return s.build(false); }
function clod() { const s = new Sculpt(); s.box([0, 0, 0], [0.7, 0.4, 0.6], 0x6a5a40, STONE, 0, [0.3, 0.5, 0.2]); return s.build(false); }

export const domador: Rite = {
  parts: { body, near: () => wing(false), far: () => wing(true), foot, plume, clod },
  *play(s) {
    s.fx.wide(1, 7);
    const bird = s.group(), all = [s.part("body", bird)];
    bird.rotation.order = "YXZ"; bird.scale.setScalar(1.5);
    const wings = [-1, 1].map((d) => { const a = s.group(bird), b = s.group(a); a.scale.x = d; a.position.set(d * 0.75, 0.35, 0.5); b.position.x = 3.35; all.push(s.part("near", a), s.part("far", b)); return { d, a, b }; });
    const feet = [-1, 1].map((d) => { const f = s.part("foot", bird); f.position.set(d * 0.62, -1.15, -0.1); all.push(f); return f; });
    // `beat` anda no tempo da asa; `fold` recolhe para o mergulho; `grab` põe as garras na frente.
    let beat = 0;
    const fly = (rate: number, fold: number, grab: number) => {
      beat += s.dt * rate;
      const f = Math.sin(beat);
      for (const w of wings) { w.a.rotation.set(0, fold * 0.95, lerp(f * 0.62 + 0.12, 0.25, fold)); w.b.rotation.set(0, fold * 0.8, lerp(Math.sin(beat - 0.9) * 0.6 - 0.05, -0.15, fold)); }
      for (const t of feet) t.rotation.x = lerp(1.1, -0.75, grab);
    };
    const heading = (dx: number, dy: number, dz: number, roll = 0) => { bird.rotation.set(-Math.atan2(dy, Math.hypot(dx, dz)), Math.atan2(dx, dz), roll); };
    // Primeiro a sombra e o rasante de um lado, depois do outro.
    function* swoop(d: number, m: number): Generator<number, void, void> {
      let hit = false;
      yield* s.go(0.95, (u) => {
        const x = lerp(-17 * d, 17 * d, u), z = lerp(-9, 5, u) * d, y = 2.9 + (u * 2 - 1) ** 2 * 12, dy = (u * 2 - 1) * 48;
        bird.position.set(x, y, z); heading(34 * d, dy, 14 * d, d * 0.45 * Math.cos(u * 3.1)); fly(u < 0.5 ? 4 : 15, Math.max(0, 1 - u * 2.1) * 0.85, 1 - Math.abs(u - 0.5) * 2);
        for (const p of all) look(p, { show: 1, gone: u > 0.88 ? (u - 0.88) * 8 : 0 });
        if (!hit && u > 0.48) { hit = true; s.hit(4.6, m, { st: "bleed", stT: 4, knock: 1 }); s.quake(0.6, 0.07); s.spill("plume", 14, { y: 3, r: 1.5, v: 5, up: 6, g: 5, size: 1 }); s.dust(0, 0, 3, 0xa89878, 8); }
      });
    }
    yield* swoop(1, 2);
    yield* swoop(-1, 2);
    // Paira de frente, batendo as asas: o vendaval puxa tudo para baixo dela.
    for (const p of all) look(p, { gone: 0 });
    let gust = 0;
    yield* s.go(1.15, (u) => { bird.position.set(0, lerp(16, 6.6, out(u)) + Math.sin(beat) * 0.35, lerp(-12, -3.2, out(u))); bird.rotation.set(-0.12, 0, 0); fly(11, 0, smooth(u * 2)); s.pull(9, 5); if ((gust += s.dt) > 0.36) { gust = 0; s.hit(6, 0.5, { st: "slow", stT: 2 }); s.quake(0.2); s.dust(0, 0, 5, 0xb8a888, 10, 0, { up: 0.3 }); s.spill("plume", 6, { y: 5, r: 4, v: 3, up: 1, g: 3, size: 0.9 }); } });
    s.hold = true;
    yield* s.go(0.13, (u) => { bird.position.set(0, lerp(6.6, 4, u), lerp(-3.2, -0.6, u)); fly(4, 0.4, 1); });
    s.quake(0.6, 0.09);
    s.hit(4.4, 1.6, { up: 3, st: "stun", stT: 1.2 });
    yield* s.go(0.62, (u) => { bird.position.set(0, lerp(4, 19, u * u), lerp(-0.6, -3, u)); bird.rotation.x = -0.9; fly(20, 0, 0.8); });
    // Vira no alto e desce de bico, com o peso todo.
    yield* s.go(0.24, (u) => { bird.position.set(0, lerp(19, 3.4, into(u) * 0.6 + u * 0.4), lerp(-3, 0, u)); bird.rotation.x = lerp(0.6, 1.45, u); fly(1, 1, 0); });
    s.quake(1, 0.15);
    s.hit(7, 5, { st: "stun", stT: 1.4, knock: 2, up: 1 });
    s.spill("clod", 44, { r: 2, v: 9, up: 12, size: 0.9 }); s.spill("plume", 46, { y: 2, r: 2, v: 8, up: 9, g: 4, size: 1.2, dur: 2.4 }); s.dust(0, 0, 5, 0xa89878, 18);
    yield* s.go(0.4, (u) => { bird.rotation.x = lerp(1.45, -0.3, out(u)); bird.position.set(0, lerp(3.4, 5, out(u)), -u * 1.6); fly(9, 1 - u, 1); });
    yield* s.go(1.1, (u) => { bird.position.set(0, lerp(5, 15, into(u)), lerp(-1.6, -12, u)); fly(12, 0, 1 - u); for (const p of all) look(p, { gone: into(u) }); });
  },
};
