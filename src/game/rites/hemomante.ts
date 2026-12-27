import { Clay } from "@/game/rites/clay";
import { FLESH, FLUID } from "@/game/rites/matter";
import { into, lerp, look, out, spring, type Piece, type Rite } from "@/game/rites/stage";
import { Sculpt, type Vec3 } from "@/game/sculpt";
import * as THREE from "three";

/** Coração Devorador: um coração de verdade pende no ar, crava as artérias no inimigo e cada batida puxa vida para o herói. */
const RED = 0x9a1428, DARK = 0x5a0a1a, PALE = 0xd87078, HIGH = 6.6;

function heart() {
  const c = new Clay(0.38);
  // Ventrículos torcidos para a ponta, átrios em cima, grandes vasos saindo.
  c.ball([-0.32, -0.1, 0.1], [1.28, 1.55, 1.12], RED, FLESH, { rot: [0, 0, 0.35] }).ball([0.62, 0.05, 0.25], [1, 1.35, 0.95], 0xa81c30, FLESH, { rot: [0, 0, 0.45] }).limb([0.1, -0.7, 0.2], [0.62, -1.95, 0.25], 0.85, 0.24, DARK, FLESH);
  c.ball([-1, 1.12, -0.05], [0.68, 0.62, 0.62], 0x7a1024, FLESH).ball([0.98, 1.15, -0.1], [0.62, 0.56, 0.6], 0x7a1024, FLESH);
  c.vine([[0, 0.9, 0], [-0.05, 1.9, 0], [0.35, 2.55, -0.1], [1, 2.55, -0.25], [1.35, 1.9, -0.5]], [0.5, 0.46, 0.44, 0.4, 0.34], 0xc03848, FLESH, { k: 0.2 });
  c.vine([[0.35, 0.8, 0.45], [0.3, 1.6, 0.5], [-0.4, 2.1, 0.1], [-1.2, 2.2, -0.2]], [0.42, 0.4, 0.36, 0.3], 0x5a4a90, FLESH, { k: 0.18 });
  c.vine([[-1, 1.3, -0.1], [-1, 2.5, -0.1]], [0.36, 0.34], 0x4a4080, FLESH, { k: 0.18 }); for (const x of [0.15, 0.5, 0.85]) c.limb([x, 2.5, -0.15], [x + 0.08, 3.2, -0.2], 0.2, 0.17, 0xc03848, FLESH, { k: 0.12 });
  // Sulco entre os lados, com gordura.
  c.vine([[0.2, 1, 1], [0.35, 0.2, 1.28], [0.45, -0.8, 1.05], [0.62, -1.7, 0.5]], [0.13, 0.11, 0.09, 0.05], 0xe8b070, FLESH, { k: 0.12 });
  const s = new Sculpt();
  c.into(s, 60);
  // Coronárias em relevo.
  const vein = (p: Vec3[], r: number) => s.tube(p, [r, r * 0.8, 0.015], PALE, FLESH, 0, { segs: 6, steps: 4 });
  vein([[-0.2, 1, 1.05], [-0.65, 0.4, 1.24], [-1, -0.3, 1.02], [-0.9, -0.9, 0.7]], 0.08); vein([[-0.65, 0.4, 1.24], [-0.3, -0.2, 1.3], [-0.2, -0.9, 1.05]], 0.06); vein([[0.4, 0.4, 1.28], [0.95, -0.1, 1.18], [1.2, -0.6, 0.8]], 0.07); vein([[0.45, -0.3, 1.25], [0.1, -0.8, 1.1], [0.2, -1.3, 0.85]], 0.05);
  return s.build(false);
}
/** Boca de lampreia na ponta da artéria. */
function maw() { const s = new Sculpt(); s.loft([[0, 0.3, 0.3], [0.5, 0.42, 0.42], [0.85, 0.62, 0.62], [0.95, 0.5, 0.5], [0.6, 0.2, 0.2]], (_x, y, _z, o) => { o.set(y > 0.8 ? 0xe06070 : RED); }, FLESH, 0, { segs: 14, steps: 3 }); for (let i = 0; i < 10; i++) { const a = i * 0.628; s.cone([Math.sin(a) * 0.52, 0.86, Math.cos(a) * 0.52], 0.09, 0.42, 0xf4e4d0, FLESH, 0, [-Math.cos(a) * 0.5, 0, Math.sin(a) * 0.5]); } return s.build(false); }
/** Cilindro unitário de artéria com anéis; a curva é feita no palco. */
function vessel() { const s = new Sculpt(); s.grid(40, 9, (r, c) => { const a = (c / 9) * Math.PI * 2, q = 1 + Math.sin(r * 1.7) * 0.1; return [Math.sin(a) * q, r / 39, Math.cos(a) * q]; }, true, (_x, y, _z, o) => { o.set(Math.sin(y * 60) > 0.2 ? 0xb02038 : 0x7a1226); }, FLUID); return s.build(false); }
function clot() { const s = new Sculpt(); s.ball([0, 0, 0], [0.3, 0.24, 0.27], 0x8a0c20, FLUID, 0, [0, 0, 0], true); s.ball([0.2, 0.12, 0.05], 0.14, 0xc02040, FLUID, 0, [0, 0, 0], true); return s.build(false); }
function pool() { const s = new Sculpt(); s.grid(6, 56, (r, c) => { const a = (c / 56) * Math.PI * 2, k = (r / 5) * (4.8 + Math.sin(a * 5) * 0.6 + Math.sin(a * 11 + 1) * 0.35); return [Math.sin(a) * k, 0.12 - (r === 5 ? 0.08 : 0), Math.cos(a) * k]; }, true, 0x7a0a1c, FLUID, 0, true); return s.build(false); }
/** Onda de sangue: coroa que respinga. */
function crown() { const s = new Sculpt(); s.grid(6, 72, (r, c) => { const a = (c / 72) * Math.PI * 2, tip = Math.max(0, Math.sin(a * 12)) * 0.9, v = r / 5; return [Math.sin(a) * (1 + v * 0.28), v * (0.7 + tip), Math.cos(a) * (1 + v * 0.28)]; }, true, (_x, y, _z, o) => { o.set(y > 1 ? 0xff5a6a : 0xa01428); }, FLUID, 0, true); return s.build(false); }

const V = new THREE.Vector3(), Wv = new THREE.Vector3();
/** Curva a artéria de `a` até `b`, com barriga `sag`, mexendo nos vértices de uma cópia própria. */
function bend(m: Piece, home: Float32Array, a: Vec3, b: Vec3, sag: Vec3, r: number, t: number) {
  const p = m.geometry.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const u = home[i * 3 + 1], q = 1 - u, f = 4 * u * q, pulse = 1 + 0.55 * Math.max(0, Math.sin((u + t * 1.2) * 14)) ** 4, w = r * pulse * (1 - u * 0.35);
    V.set(b[0] - a[0] + sag[0] * 4 * (1 - 2 * u), b[1] - a[1] + sag[1] * 4 * (1 - 2 * u), b[2] - a[2] + sag[2] * 4 * (1 - 2 * u)).normalize();
    const x = home[i * 3], z = home[i * 3 + 2];
    Wv.set(0, 0, 1).cross(V); if (Wv.lengthSq() < 0.01) Wv.set(1, 0, 0); Wv.normalize();
    const nx = V.y * Wv.z - V.z * Wv.y, ny = V.z * Wv.x - V.x * Wv.z, nz = V.x * Wv.y - V.y * Wv.x;
    p.setXYZ(i, a[0] * q + b[0] * u + sag[0] * f + (Wv.x * x + nx * z) * w, a[1] * q + b[1] * u + sag[1] * f + (Wv.y * x + ny * z) * w, a[2] * q + b[2] * u + sag[2] * f + (Wv.z * x + nz * z) * w);
  }
  p.needsUpdate = true;
}

export const hemomante: Rite = {
  parts: { heart, maw, clot, pool, crown, v0: vessel, v1: vessel, v2: vessel, v3: vessel, v4: vessel, v5: vessel, vh: vessel },
  *play(s) {
    s.fx.wide(1, 7); s.fx.dim(0.75, 5.2, s.pal);
    const seat = s.group(), core = s.part("heart", seat), lake = s.part("pool");
    seat.position.set(0, HIGH, -3.6);
    let pump = 0, big = 0.001;
    s.each((dt) => { pump = Math.max(0, pump - dt * 3.2); const k = big * (1 + Math.sin(pump * Math.PI) * 0.17); seat.scale.set(k * (1 + pump * 0.05), k * (1 - pump * 0.04), k); seat.rotation.z = Math.sin(s.t * 1.7) * 0.05; look(core, { heat: pump * 0.28 }); });
    lake.scale.setScalar(0.001);
    // O sangue sobe do chão e vira carne.
    s.spill("clot", 60, { r: 4, v: 1.5, up: 13, g: 14, dur: 1.2, size: 1.4 });
    yield* s.go(0.85, (u) => { big = Math.max(0.001, 1.55 * spring(u)); lake.scale.set(out(u), 1, out(u)); look(core, { show: Math.min(1, u * 1.5) }); });
    const beat = () => { pump = 1; };
    beat(); s.quake(0.4); s.hit(4.6, 1.2, { st: "bleed", stT: 5 });
    s.hold = true;
    // Seis artérias se soltam e mordem.
    const lines = Array.from({ length: 6 }, (_, i) => { const a = i * 1.0472 + 0.5, m = s.part(`v${i}`), head = s.part("maw"); m.material.uniforms.uSpan.value.set(-99, 99); return { a, m, head, home: rest(m), from: [Math.sin(a) * 1.3, HIGH + 0.9 + Math.cos(a) * 1, -3.6 + Math.cos(a) * 0.9] as Vec3, d: i * 0.06, bit: false }; });
    const reach = (u: number) => lines.forEach((l, i) => {
      const k = u >= 2 ? 1 : into(Math.min(1, Math.max(0, (u - l.d) / 0.55))), far: Vec3 = [Math.sin(l.a) * 5, 5.5 + Math.sin(i * 2) * 1.6, Math.cos(l.a) * 4.4 - 1], end: Vec3 = [Math.sin(l.a) * 1.15, 1.5 + (i % 3) * 0.6, Math.cos(l.a) * 1.15], b: Vec3 = [lerp(far[0], end[0], k), lerp(far[1], end[1], k), lerp(far[2], end[2], k)], sw = Math.sin(s.t * 3 + i * 1.8) * 0.3;
      const w = out(Math.min(1, u * 3 + (u >= 2 ? 1 : 0))), tip: Vec3 = [lerp(l.from[0], b[0], w), lerp(l.from[1], b[1], w), lerp(l.from[2], b[2], w)];
      bend(l.m, l.home, l.from, tip, [Math.sin(l.a) * 1.3 + sw, 0.9 + sw, Math.cos(l.a) * 1.1], 0.27, -s.t);
      l.head.position.set(...tip); l.head.quaternion.setFromUnitVectors(V.set(0, 1, 0), Wv.set(-Math.sin(l.a), -0.5, -Math.cos(l.a)).normalize()); l.head.scale.setScalar(0.9 + pump * 0.25);
      if (k >= 1 && !l.bit) { l.bit = true; s.hit(4.4, 0.22, { st: "bleed", stT: 5 }); s.quake(0.2, 0.02); s.spill("clot", 7, { x: end[0], y: end[1], z: end[2], v: 5, up: 4, r: 0.2, dur: 0.9, size: 0.7 }); }
    });
    yield* s.go(0.95, (u) => { reach(u); });
    // Uma sétima leva o que foi bebido até o herói.
    const gift = s.part("vh"), rest7 = rest(gift);
    gift.material.uniforms.uSpan.value.set(-99, 99);
    for (let i = 0; i < 5; i++) {
      beat(); s.quake(0.3, 0.02); s.hit(5.2, 0.72, { st: "bleed", stT: 5, heal: 0.04 }); s.ring.mend(0.035);
      s.spill("clot", 10, { y: 1.5, r: 0.8, v: 5, up: 6, dur: 0.9 });
      yield* s.go([0.5, 0.44, 0.36, 0.28, 0.24][i], () => { reach(2); const h = s.hero, g = Math.min(1, (i + 1) / 2); bend(gift, rest7, [0.7, HIGH - 1.4, -3], [lerp(0.7, h.x, g), lerp(HIGH - 1.4, 2.3, g), lerp(-3, h.z, g)], [2.4, 2.2, 0], 0.17, -s.t); });
    }
    // Enche demais.
    yield* s.go(0.5, (u) => { big = 1.55 + u * 0.75 + Math.sin(u * 60) * 0.05; reach(2); if (Math.random() < 0.3) s.quake(0.2); look(core, { heat: u * 0.7 }); });
    for (const l of lines) l.m.visible = l.head.visible = false;
    gift.visible = seat.visible = false;
    s.quake(1, 0.17); s.fx.impact(s.world(0, 4, -2), s.pal, 0.1);
    s.hit(7.4, 5.2, { st: "bleed", stT: 7, up: 1.4, knock: 1.6, heal: 0.1 });
    s.spill("clot", 110, { y: 6, z: -2.5, r: 1.6, v: 9, up: 8, size: 1.8, dur: 1.9, bounce: 0.05 });
    const wave = s.part("crown");
    yield* s.go(0.8, (u) => { const k = 1 + out(u) * 7; wave.scale.set(k, 2.4 * Math.sin(Math.min(1, u + 0.25) * Math.PI) + 0.01, k); look(wave, { gone: into(u) }); });
    wave.visible = false;
    yield* s.go(0.8, (u) => { look(lake, { gone: u }); });
  },
};
/** Guarda a forma reta da artéria, para curvar sempre a partir dela. */
function rest(m: Piece) { const p = m.geometry.getAttribute("position") as THREE.BufferAttribute, d = m.geometry.userData as { rest?: Float32Array }; d.rest ??= Float32Array.from(p.array); return d.rest; }
