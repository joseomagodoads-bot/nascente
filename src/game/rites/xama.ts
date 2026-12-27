import { Clay } from "@/game/rites/clay";
import { GOLD, LIGHT, PLAIN, STONE, WOOD } from "@/game/rites/matter";
import { into, lerp, look, out, spring, type Piece, type Rite } from "@/game/rites/stage";
import { Sculpt } from "@/game/sculpt";
import type * as THREE from "three";

/** Totem dos Ancestrais: quatro cabeças talhadas caem uma sobre a outra em cima do inimigo; depois cada bicho fala. */
const PINE = 0x8a5a34, DARK = 0x4a2c18, TEAL = 0x2f9aa8, RUST = 0xc04a2a, CREAM = 0xf0e4c8, SUN = 0xe8b040;

/** Faixa pintada em volta do tronco. */
const band = (s: Sculpt, y: number, r: number, c: number, n = 14) => { s.cyl([0, y, 0], r, 0.24, c, WOOD); for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; s.cone([Math.sin(a) * r, y - 0.1, Math.cos(a) * r], 0.16, 0.3, i % 2 ? CREAM : SUN, PLAIN, 0, [0, a, 0], 0.4); } };
const eyes = (s: Sculpt, x: number, y: number, z: number, r: number, rot = 0) => { for (const d of [-1, 1]) { s.ball([d * x, y, z], [r * 1.6, r * 1.25, r * 0.5], CREAM, PLAIN, 0, [0, d * rot, 0]); s.ball([d * x, y, z + r * 0.35], [r, r * 0.95, r * 0.4], 0x5ae8ff, LIGHT, 0, [0, d * rot, 0]); s.ring([d * x, y, z], [r * 1.8, r * 1.4, r * 0.8], DARK, WOOD, 0, [0, d * rot, 0]); } };

function turtle() {
  const c = new Clay(0.16), s = new Sculpt();
  c.ball([0, 1, 0], [2.3, 1.15, 2.1], TEAL, WOOD).ball([0, 0.42, 0], [2.45, 0.42, 2.25], PINE, WOOD).ball([0, 0.95, 2.35], [0.8, 0.68, 0.85], PINE, WOOD).ball([0, 0.7, 3.05], [0.5, 0.3, 0.4], PINE, WOOD).ball([0, 0.72, 3.1], [0.72, 0.07, 0.5], DARK, WOOD, { cut: true, k: 0.04 });
  c.both((d) => { for (const z of [-1, 1]) c.limb([d * 1.8, 0.5, z * 1.3], [d * 2.6, 0.2, z * 1.8], 0.52, 0.42, PINE, WOOD); });
  c.into(s, 38);
  eyes(s, 0.46, 1.2, 2.95, 0.15, 0.5);
  for (let i = 0; i < 7; i++) { const a = i * 1.047, k = i === 6 ? 0 : 1.25; s.cyl([Math.sin(a) * k, i === 6 ? 2.12 : 1.88, Math.cos(a) * k], i === 6 ? 0.62 : 0.5, 0.2, i % 2 ? SUN : RUST, WOOD, 0, [Math.cos(a) * (k ? 0.5 : 0), 0, -Math.sin(a) * (k ? 0.5 : 0)]); }
  band(s, 0.5, 2.42, RUST, 22);
  return s.build(false);
}
function bear() {
  const c = new Clay(0.2), s = new Sculpt();
  c.limb([0, 0.2, 0], [0, 1.9, 0], 1.6, 1.5, 0x7a4a28, WOOD).ball([0, 1.05, 1.3], [0.86, 0.66, 0.85], 0xa8764a, WOOD).ball([0, 1.75, 0.95], [1.25, 0.34, 0.75], 0x6a3e20, WOOD).ball([0, 0.7, 1.85], [0.62, 0.3, 0.7], 0x2a0e08, WOOD, { cut: true, k: 0.08 }).ball([0, 1.34, 2.1], [0.36, 0.24, 0.2], 0x201010, WOOD);
  c.both((d) => { c.ball([d * 1.22, 2.2, 0.2], [0.48, 0.5, 0.26], 0x7a4a28, WOOD).ball([d * 1.24, 2.2, 0.42], [0.28, 0.3, 0.16], RUST, WOOD, { cut: true, k: 0.05 }).limb([d * 1.6, 1, 0.4], [d * 1.75, 0.3, 1.2], 0.5, 0.42, 0x6a3e20, WOOD); });
  c.into(s, 38);
  eyes(s, 0.58, 1.55, 1.42, 0.17, 0.25);
  for (let i = 0; i < 6; i++) { const x = (i - 2.5) * 0.19; s.cone([x, 0.95, 1.96], 0.08, i === 1 || i === 4 ? 0.42 : 0.2, CREAM, PLAIN, 0, [Math.PI, 0, 0]); s.cone([x, 0.44, 1.86], 0.08, i === 0 || i === 5 ? 0.36 : 0.18, CREAM, PLAIN); }
  for (const d of [-1, 1]) for (let i = 0; i < 4; i++) s.cone([d * 1.75 + (i - 1.5) * 0.17, 0.24, 1.55], 0.07, 0.42, 0x1c1410, STONE, 0, [1.9, 0, 0]);
  band(s, 0.05, 1.68, TEAL, 18);
  return s.build(false);
}
function wolf() {
  const c = new Clay(0.16), s = new Sculpt();
  c.limb([0, 0.2, 0], [0, 1.7, 0], 1.35, 1.25, 0x8a8c92, WOOD).limb([0, 1.05, 0.8], [0, 0.92, 2.5], 0.72, 0.36, 0xb8bac0, WOOD).ball([0, 1.5, 0.8], [1.05, 0.44, 0.7], 0x6a6c74, WOOD).limb([0, 0.42, 0.9], [0, 0.32, 2.1], 0.4, 0.24, 0x9a9ca2, WOOD).ball([0, 1.08, 2.78], [0.22, 0.17, 0.16], 0x181418, WOOD).ball([0, 0.62, 1.95], [0.44, 0.09, 0.9], 0x7a1a1a, WOOD, { cut: true, k: 0.05 });
  c.both((d) => { c.limb([d * 0.8, 1.7, 0.1], [d * 1.02, 2.65, -0.05], 0.42, 0.08, 0x6a6c74, WOOD).ball([d * 1.2, 0.9, 0.5], [0.5, 0.8, 0.5], 0xc8cad0, WOOD); });
  c.into(s, 38);
  eyes(s, 0.52, 1.42, 1.38, 0.14, 0.4);
  for (const d of [-1, 1]) for (let i = 0; i < 4; i++) { s.cone([d * 0.3, 0.72, 1.4 + i * 0.32], 0.07, i === 3 ? 0.42 : 0.2, CREAM, PLAIN, 0, [Math.PI, 0, 0]); s.cone([d * 0.22, 0.5, 1.3 + i * 0.28], 0.06, 0.2, CREAM, PLAIN); }
  s.box([0, 1.75, 1.15], [0.24, 0.1, 0.9], RUST, PLAIN, 0, [0.35, 0, 0]); band(s, 0.05, 1.42, SUN, 16);
  return s.build(false);
}
function raven() {
  const c = new Clay(0.16), s = new Sculpt();
  c.limb([0, 0.2, 0], [0, 1.3, 0], 1.15, 0.95, 0x1c2030, WOOD).ball([0, 1.5, 0.35], [0.85, 0.72, 0.9], 0x262c40, WOOD);
  c.into(s, 32);
  s.tube([[0, 1.5, 1], [0, 1.52, 1.9], [0, 1.2, 2.75], [0, 0.85, 2.95]], [0.46, 0.4, 0.2, 0.02], SUN, WOOD, 0, { segs: 10, steps: 5 }); s.tube([[0, 1.15, 0.95], [0, 1.02, 1.7], [0, 0.88, 2.2]], [0.3, 0.22, 0.02], 0xc88a28, WOOD, 0, { segs: 8 });
  eyes(s, 0.5, 1.75, 0.98, 0.14, 0.5);
  for (let i = 0; i < 5; i++) { const x = (i - 2) * 0.28; s.tube([[x, 2.05, 0], [x * 1.5, 2.9 - Math.abs(x) * 0.6, -0.35], [x * 2, 3.5 - Math.abs(x), -0.9]], [0.12, 0.24, 0.02], i % 2 ? TEAL : RUST, WOOD, 0, { segs: 6, flat: 0.35 }); }
  band(s, 0.05, 1.22, RUST, 14);
  s.ball([0, 2.05, 0.85], 0.16, SUN, GOLD);
  return s.build(false);
}
/** Asa de madeira do corvo, aberta em x. */
function wing() { const s = new Sculpt(); s.box([1.2, 0.25, 0], [2.4, 0.42, 0.24], DARK, WOOD, 0, [0, 0, 0.2]); for (let i = 0; i < 8; i++) { const x = 0.35 + i * 0.36, l = 1.2 + i * 0.13; s.box([x + 0.05 * i, 0.22 - l / 2 + i * 0.09, 0], [0.32, l, 0.13], [TEAL, RUST, CREAM, 0x1c2030][i % 4], WOOD, 0, [0, 0, 0.04 * i]); } return s.build(false); }
/** O sopro de cada bicho: casco, garra, uivo e pena. */
function claw() { const s = new Sculpt(); for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 0.9; s.tube([[x - 0.4, 3.4, 0.4], [x + 0.1, 2, 0.8], [x + 0.2, 0.7, 0.5], [x - 0.2, -0.2, -0.4]], [0.02, 0.26, 0.3, 0.02], i % 2 ? 0xffb070 : 0xfff0d0, LIGHT, 0, { segs: 6, steps: 5, flat: 0.4 }); } return s.build(false); }
function howl() { const s = new Sculpt(); for (let k = 0; k < 3; k++) s.grid(3, 40, (r, c) => { const a = (c / 40) * Math.PI * 2, q = 1 + k * 0.55 + r * 0.1 + Math.sin(a * 8) * 0.07; return [Math.sin(a) * q, Math.cos(a) * q, k * 1.3 + r * 0.18]; }, true, k % 2 ? 0x5ad0e0 : 0xe8ffff, LIGHT, 0, true); return s.build(false); }
function ripple() { const s = new Sculpt(); for (let i = 0; i < 26; i++) { const a = i * 0.2417; s.box([Math.sin(a) * 1, 0.1, Math.cos(a) * 1], [0.24, 0.5 + (i % 3) * 0.12, 0.13], i % 2 ? 0x6a5a48 : 0x7a6a54, STONE, 0, [0.4, a, 0]); } return s.build(false); }
function chip() { const s = new Sculpt(); s.box([0, 0, 0], [0.22, 0.7, 0.14], PINE, WOOD, 0, [0.2, 0.3, 0]); s.box([0.05, 0.1, 0.05], [0.18, 0.4, 0.12], TEAL, WOOD); return s.build(false); }
function plume() { const s = new Sculpt(); s.tube([[0, -0.7, 0], [0.06, 0, 0.05], [0, 0.8, 0]], [0.03, 0.2, 0.01], 0x2a3a50, WOOD, 0, { segs: 6, flat: 0.2 }); s.tube([[0, -0.8, 0.02], [0, 0.7, 0.04]], [0.03, 0.01], 0x9af0ff, LIGHT, 0, { segs: 4 }); return s.build(false); }

export const xama: Rite = {
  parts: { turtle, bear, wolf, raven, wing, claw, howl, ripple, chip, plume },
  *play(s) {
    s.fx.wide(1, 7);
    const pole = s.group(); pole.scale.setScalar(1.12);
    const names = ["turtle", "bear", "wolf", "raven"], seat = [0, 1.95, 4.05, 5.9], set: Piece[] = [], hosts: THREE.Group[] = [];
    let jolt = 0;
    s.each((dt) => { jolt = Math.max(0, jolt - dt * 3.5); hosts.forEach((g, i) => { g.rotation.z = Math.sin(s.t * 34 + i) * 0.045 * jolt; }); });
    for (let i = 0; i < 4; i++) {
      const g = s.group(pole), m = s.part(names[i], g); hosts.push(g); set.push(m);
      yield* s.go(0.3 - i * 0.02, (u) => { g.position.y = lerp(17, seat[i], into(u)); g.rotation.y = (1 - u) * (i % 2 ? 2.4 : -2.4); });
      s.hold = true; jolt = 1; g.rotation.y = 0;
      s.quake(0.55 + i * 0.1, 0.06); s.hit(4.8 + i * 0.4, 1, { st: "stun", stT: 0.45 });
      s.spill("chip", 12, { y: seat[i], r: 1.6, v: 6, up: 5, size: 0.9, dur: 1.2 });
      const w = s.part("ripple"); s.also(s.go(0.55, (u) => { const k = 2 + out(u) * (3.5 + i); w.scale.set(k, 1.8 * Math.sin(u * Math.PI) + 0.01, k); w.visible = u < 1; }));
      s.dust(0, 0, 3, 0x7a6a54, 7);
      yield 0.12;
    }
    const wings = [1, -1].map((d) => { const g = s.group(hosts[3]); g.position.set(d * 0.95, 1.4, -0.1); g.scale.x = d; s.part("wing", g); return { g, d }; });
    s.also(s.go(0.4, (u) => { for (const e of wings) { e.g.scale.set(e.d * spring(u) * 1.25, 1.25, 1.25); } }));
    yield 0.35;
    const wake = (i: number) => { s.also(s.go(0.6, (u) => { look(set[i], { heat: 0.75 * (1 - u) }); hosts[i].position.z = Math.sin(u * Math.PI) * 0.7; })); };
    // Tartaruga: a terra inteira pula.
    wake(0); s.quake(0.8, 0.07); s.hit(6.4, 1.3, { st: "slow", stT: 4, up: 1 });
    for (let k = 0; k < 3; k++) { const w = s.part("ripple"); w.scale.setScalar(0.001); s.also((function* () { yield k * 0.1; yield* s.go(0.6, (u) => { const q = 2.4 + out(u) * 6; w.scale.set(q, 2.8 * Math.sin(u * Math.PI) + 0.01, q); w.visible = u < 1; }); })()); }
    yield 0.4;
    // Urso: duas patadas de luz.
    wake(1);
    for (const d of [1, -1]) { const c = s.part("claw"); c.position.set(0, 0.2, 2.6); s.also(s.go(0.34, (u) => { c.scale.set(d * 1.5, 1.5, 1.3); look(c, { show: Math.min(1, u * 2.6), flip: true, gone: into(u) }); c.position.z = 2.6 - u; c.visible = u < 1; })); s.hit(5, 0.85, { st: "bleed", stT: 4 }); s.quake(0.45, 0.04); yield 0.2; }
    // Lobo: o uivo empurra o ar.
    wake(2);
    const h = s.part("howl"); s.also(s.go(0.6, (u) => { h.position.set(0, 4.8 - u * 3.4, 2.2 + u * 1.6); h.rotation.x = 0.9; const k = 0.5 + out(u) * 1.7; h.scale.set(k, k, k); look(h, { gone: into(u * 1.1 - 0.1) }); h.visible = u < 1; }));
    s.hit(6, 1, { st: "chill", stT: 4 }); s.quake(0.3); yield 0.4;
    // Corvo: bate as asas e tudo desaba num trovão.
    wake(3);
    yield* s.go(0.42, (u) => { for (const e of wings) e.g.rotation.z = e.d * Math.sin(u * Math.PI * 2) * 0.7; pole.position.y = out(u) * 2.4; });
    s.spill("plume", 34, { y: 6, r: 2, v: 7, up: 3, g: 5, size: 1.2, dur: 1.8 });
    yield* s.go(0.13, (u) => { pole.position.y = 2.4 - into(u) * 2.8; });
    s.quake(1, 0.17); s.fx.impact(s.world(0, 2, 0), s.pal, 0.1);
    s.hit(7.8, 4.2, { st: "stun", stT: 1.4, up: 2, knock: 1.6 });
    for (const m of set) look(m, { heat: 0.7 });
    s.spill("chip", 80, { y: 3, r: 1.6, v: 10, up: 11, size: 1.7, dur: 1.9 }); s.dust(0, 0, 5, 0x7a6a54, 14, 0, { up: 1.2 });
    yield* s.go(0.35, (u) => { for (const m of set) look(m, { heat: 0.7 * (1 - u) }); jolt = Math.max(jolt, 0.6); });
    yield* s.go(0.9, (u) => { for (const m of set) look(m, { gone: u }); for (const e of wings) e.g.scale.setScalar(Math.max(0.001, 1.25 * (1 - u))); pole.position.y = -0.4 - u * 1.4; });
  },
};
