import { Clay } from "@/game/rites/clay";
import { FLESH, FLUID, GLASS, LIGHT, STONE } from "@/game/rites/matter";
import { clamp, into, lerp, look, out, smooth, spring, type Rite } from "@/game/rites/stage";
import { Sculpt } from "@/game/sculpt";
import * as THREE from "three";

/** Olho do Abismo: o chão vira um poço, braços com ventosas batem em volta, e um olho sobe para encarar o alvo até queimar. */
const MEAT = 0x4a1c5e, PINK = 0xb0588e, LINKS = 11;

function pit() {
  const s = new Sculpt();
  // Poço com degraus que afundam em espiral.
  s.grid(8, 60, (r, c) => { const a = (c / 60) * Math.PI * 2, k = 5.4 - r * 0.55 + Math.sin(a * 9 + r) * 0.12; return [Math.sin(a + r * 0.16) * k, 0.12 + (r === 0 ? 0 : 0.03 * Math.sin(c + r)), Math.cos(a + r * 0.16) * k]; }, true, (x, _y, z, o) => { const q = Math.hypot(x, z); o.set(q > 4.6 ? 0x3a2448 : q > 3 ? 0x7a2ab8 : 0x1c0828); }, FLUID, 0, true);
  s.grid(2, 40, (r, c) => { const a = (c / 40) * Math.PI * 2; return [Math.sin(a) * r * 1.8, 0.1, Math.cos(a) * r * 1.8]; }, true, 0x0a0210, [0.9, 0, 1, 0], 0, true);
  for (let i = 0; i < 22; i++) { const a = i * 0.2856, k = 5.3 + Math.sin(i * 7) * 0.3; s.crystal([Math.sin(a) * k, -0.2, Math.cos(a) * k], 0.34, 0.9 + (i % 4) * 0.35, 0x2c1a3a, STONE, 0, [Math.cos(a) * 0.6, a, -Math.sin(a) * 0.6]); }
  return s.build(false);
}
/** Gomo de tentáculo: cresce em +y, ventosas para +z. */
function link() {
  const s = new Sculpt();
  s.loft([[-0.14, 0.47, 0.42], [0.2, 0.52, 0.46], [0.6, 0.5, 0.44], [1.05, 0.44, 0.39]], (_x, _y, z, o) => { o.set(z > 0.18 ? PINK : MEAT); }, FLESH, 0, { segs: 14, steps: 3 });
  for (const x of [-0.19, 0.19]) for (const y of [0.18, 0.62]) { s.ring([x, y + (x > 0 ? 0.2 : 0), 0.41], [0.13, 0.13, 0.2], 0xf0a0c8, FLESH); s.ball([x, y + (x > 0 ? 0.2 : 0), 0.38], [0.09, 0.09, 0.05], 0x5a1438, FLESH, 0, [0, 0, 0], true); }
  for (let i = 0; i < 3; i++) s.cone([0, 0.1 + i * 0.32, -0.4], 0.11, 0.36, 0x8a3ab0, FLESH, 0, [-1.2, 0, 0]);
  return s.build(false);
}
function eye() {
  const s = new Sculpt();
  s.ball([0, 0, 0], 1.7, (x, y, z, o) => { const v = Math.abs(Math.sin(Math.atan2(y, x) * 9 + Math.sin(z * 6) * 1.4)); o.set(z < 1.1 && v > 0.93 ? 0xc02a50 : 0xf0e0e8); }, GLASS);
  s.grid(7, 48, (r, c) => { const a = (c / 48) * Math.PI * 2, k = 0.3 + r * 0.115; return [Math.sin(a) * k, Math.cos(a) * k, Math.sqrt(1.72 ** 2 - k * k) + 0.06 + (r % 2) * 0.02]; }, true, (x, y, _z, o) => { const q = Math.hypot(x, y); o.set(q > 0.9 ? 0x3a0858 : q > 0.62 ? 0xb03af0 : 0xffc060); }, LIGHT, 0, true);
  s.ball([0, 0, 1.66], [0.17, 0.62, 0.2], 0x080010, [0.05, 0, 1, 0]);
  return s.build(false);
}
/** Pálpebra: meia casca com cílios de espinho. */
function lid() { const s = new Sculpt(); s.grid(9, 26, (r, c) => { const b = (c / 25) * Math.PI, a = (r / 8) * (Math.PI / 2); const q = 1.95 + Math.sin(c * 2 + r * 1.3) * 0.05; return [Math.cos(b) * q, Math.sin(b) * Math.sin(a) * q, Math.sin(b) * Math.cos(a) * q]; }, false, (_x, y, _z, o) => { o.set(y < 0.3 ? PINK : MEAT); }, FLESH, 0, true); for (let i = 1; i < 10; i++) { const b = (i / 10) * Math.PI; s.cone([Math.cos(b) * 1.95, 0, Math.sin(b) * 1.95], 0.13, 0.75, 0x240a34, FLESH, 0, [0.9 * Math.sin(b), 0, -0.9 * Math.cos(b)]); } return s.build(false); }
function stalk() { const c = new Clay(0.35); for (let i = 0; i < 7; i++) c.limb([Math.sin(i * 1.4) * 0.25, -1.6 - i * 0.9, -0.3], [Math.sin(i * 1.4 + 1.4) * 0.25, -2.5 - i * 0.9, -0.3], 0.62 + i * 0.09, 0.72 + i * 0.09, i % 2 ? MEAT : 0x6a2a80, FLESH); c.both((s) => { c.vine([[s * 1.4, -0.9, -0.9], [s * 1, -2.2, -0.9], [s * 0.7, -4, -0.6]], [0.18, 0.26, 0.3], PINK, FLESH); }); return c.build(46); }
/** O olhar: um facho torcido ao longo de +z, de 0 a 1. */
function gaze() { const s = new Sculpt(); for (let k = 0; k < 3; k++) s.tube(Array.from({ length: 9 }, (_, i) => { const u = i / 8, a = k * 2.094 + u * 9; return [Math.sin(a) * 0.3, Math.cos(a) * 0.3, u] as [number, number, number]; }), [0.13], k ? 0xc45aff : 0xffc060, LIGHT, 0, { segs: 6, steps: 3 }); s.tube([[0, 0, 0], [0, 0, 1]], [0.24], 0xffffff, LIGHT, 0, { segs: 10 }); return s.build(false); }
function drop() { const s = new Sculpt(); s.ball([0, 0, 0], [0.24, 0.3, 0.24], 0x7a2ab0, FLUID, 0, [0, 0, 0], true); s.cone([0, 0.2, 0], 0.18, 0.4, 0x7a2ab0, FLUID); return s.build(false); }

export const bruxo: Rite = {
  parts: { pit, link, eye, lid, stalk, gaze, drop },
  *play(s) {
    s.fx.wide(1, 7); s.fx.dim(0.85, 5.4, s.pal);
    const hole = s.part("pit");
    s.each((dt) => { hole.rotation.y += dt * 0.7; });
    yield* s.go(0.6, (u) => { const k = Math.max(0.001, spring(u)); hole.scale.set(k, 1, k); s.pull(8, 5 * u); });
    s.hold = true; s.hit(5, 1, { st: "curse", stT: 5 });
    // Seis braços feitos de gomos: a curva passa de um para o outro como um chicote.
    const N = 6, arms = Array.from({ length: N }, (_, i) => { const a = i * 1.0472 + 0.52, base = s.group(); base.position.set(Math.sin(a) * 4.3, -0.3, Math.cos(a) * 4.3); base.rotation.y = a + Math.PI; const j: THREE.Group[] = []; let on: THREE.Object3D = base; for (let k = 0; k < LINKS; k++) { const g = s.group(on); if (k) { g.position.y = 0.96; g.scale.setScalar(0.9); } s.part("link", g); j.push(g); on = g; } return { base, j, d: [0, 3, 1, 4, 2, 5].indexOf(i) * 0.27, done: false, slam: 0, grow: 0 }; });
    const pose = (e: (typeof arms)[number], i: number) => { e.base.position.y = lerp(-9, -0.3, out(e.grow)); e.j.forEach((g, k) => { const w = Math.sin(s.t * 2.6 - k * 0.55 + i * 2) * 0.13, up = -0.2 + k * 0.012, down = k < 1 ? 0.95 : k < 4 ? 0.12 : -0.08; g.rotation.x = lerp(up, down, e.slam) + w * (1 - e.slam); g.rotation.z = Math.cos(s.t * 2.1 - k * 0.5 + i) * 0.1 * (1 - e.slam); }); };
    s.each(() => arms.forEach(pose));
    yield* s.go(0.7, (u) => { arms.forEach((e, i) => { e.grow = clamp(u * 1.4 - i * 0.07); }); });
    s.quake(0.4);
    yield* s.go(6 * 0.27 + 0.35, (u) => {
      const t = u * (6 * 0.27 + 0.35);
      for (const e of arms) { const w = (t - e.d) / 0.3; e.slam = w < 1 ? into(w) - Math.sin(clamp(w) * Math.PI) * 0.25 : 1 - smooth((w - 1.3) / 1.3); if (w >= 1 && !e.done) { e.done = true; s.hit(4.4, 0.85, { st: "curse", stT: 4 }); s.quake(0.42, 0.04); s.dust(0, 0, 2.6, 0x6a3a80, 5); s.spill("drop", 8, { r: 1.5, v: 6, up: 6, dur: 1 }); } }
    });
    // O dono dos braços.
    const head = s.group(), ball = s.part("eye", head), lids = [1, -1].map((d) => { const m = s.part("lid", head); m.scale.y = d; return { m, d }; }), neck = s.part("stalk", head);
    head.scale.setScalar(1.7);
    const blink = (k: number) => { for (const e of lids) e.m.rotation.x = -e.d * k * 0.95; };
    blink(0); s.dust(0, -4.4, 3, 0x5a2a78, 10);
    yield* s.go(0.7, (u) => { head.position.set(0, lerp(-9, 8.6, spring(u)), -4.6); head.rotation.x = 0; blink(0); });
    yield* s.go(0.22, (u) => { blink(spring(u)); head.rotation.x = 0.62 * u; ball.rotation.y = Math.sin(u * 12) * 0.3 * (1 - u); });
    s.quake(0.4, 0.08);
    const beam = s.part("gaze"), from = new THREE.Vector3(0, 7, -2.5), to = new THREE.Vector3(0, 0.5, 1.5), dir = to.clone().sub(from);
    beam.position.copy(from); beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir.clone().normalize());
    let beat = 0;
    yield* s.go(1.15, (u) => { const w = out(u * 5) * (2.1 + Math.sin(s.t * 40) * 0.2) * (u > 0.9 ? (1 - u) * 10 : 1); beam.scale.set(w, w, dir.length() * out(u * 6)); beam.rotateZ(s.dt * 7); look(ball, { heat: 0.25 + Math.sin(s.t * 30) * 0.12 }); if ((beat += s.dt) > 0.14) { beat = 0; s.hit(4.4, 0.36, { st: "curse", stT: 5 }); s.quake(0.2); s.spill("drop", 4, { r: 0.8, v: 7, up: 7, dur: 0.8, size: 0.7 }); } });
    beam.visible = false;
    // Fecha o olho e leva o que couber.
    yield* s.go(0.32, (u) => { blink(1 - into(u)); arms.forEach((e) => { e.slam = into(u); }); s.pull(9, 10); });
    s.quake(1, 0.15); s.fx.impact(s.world(0, 1.5, 0), s.pal, 0.1);
    s.hit(6.8, 3.4, { st: "curse", stT: 6, up: 1.4 });
    s.spill("drop", 60, { r: 2.4, v: 9, up: 12, size: 1.3, dur: 1.8 });
    yield* s.go(0.85, (u) => { head.position.y = 8.6 - into(u) * 17; arms.forEach((e) => { e.grow = 1 - into(u); }); const k = Math.max(0.001, 1 - into(u)); hole.scale.set(k, 1, k); look(neck, { gone: into(u) }); });
  },
};
