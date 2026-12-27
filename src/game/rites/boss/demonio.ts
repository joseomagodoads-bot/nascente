import { Clay } from "@/game/rites/clay";
import { BONE, FLESH, IRON, LIGHT, WOOD } from "@/game/rites/matter";
import { clamp, into, lerp, look, out, rnd, smooth, spring, type Rite } from "@/game/rites/stage";
import { Sculpt, type Vec3 } from "@/game/sculpt";

/** Roda dos Condenados: a roda que mói almas no fundo do abismo se solta e persegue o herói de borda a borda. */
const RUST = 0x3a2420, HOT = 0xff3a2a, FLAME = 0xff8a3a, RAD = 4.4;

/** Roda no plano y-z, eixo em x, centro na origem. */
function wheel() {
  const s = new Sculpt(), T = Math.PI * 2;
  for (const d of [-1, 1]) { s.grid(5, 56, (r, c) => { const a = (c / 56) * T, [q, x] = [[RAD, 0.3], [RAD, 0.75], [RAD - 0.5, 0.8], [RAD - 0.75, 0.55], [RAD - 0.75, 0.2]][r]; return [d * x, Math.cos(a) * q, Math.sin(a) * q]; }, true, RUST, IRON, 0, true); s.ring([d * 0.66, 0, 0], [2.2, 2.2, 1.6], 0x4a2c26, IRON, 0, [0, Math.PI / 2, 0]); }
  s.grid(3, 56, (r, c) => { const a = (c / 56) * T; return [(r - 1) * 0.36, Math.cos(a) * (RAD - 0.06), Math.sin(a) * (RAD - 0.06)]; }, true, HOT, [0.4, 0, 0.9, 11], 0, true);
  for (let i = 0; i < 18; i++) { const a = (i / 18) * T; for (const d of [-1, 1]) s.cone([d * 0.5, Math.cos(a) * (RAD - 0.05), Math.sin(a) * (RAD - 0.05)], 0.27, i % 3 ? 0.75 : 1.35, 0x6a5a54, IRON, 0, [a, 0, 0]); }
  for (let i = 0; i < 8; i++) { const a = (i / 8) * T, p = (q: number, x: number): Vec3 => [x, Math.cos(a) * q, Math.sin(a) * q]; s.tube([p(0.8, 0.3), p(2, 0.1), p(RAD - 0.6, 0.3)], [0.28, 0.2, 0.28], 0x4a2c26, IRON, 0, { segs: 7 }); s.tube([p(0.8, -0.3), p(2, -0.1), p(RAD - 0.6, -0.3)], [0.28, 0.2, 0.28], 0x4a2c26, IRON, 0, { segs: 7 });
    // Condenado amarrado em cada raio.
    s.ball(p(3.05, 0.42), [0.3, 0.36, 0.34], 0xc8a890, FLESH, 0, [a, 0, 0]); s.ball(p(2.98, 0.68), [0.1, 0.17, 0.12], 0x1a0808, FLESH, 0, [a, 0, 0]); s.tube([p(2.75, 0.4), p(2.1, 0.5), p(1.5, 0.35)], [0.24, 0.32, 0.18], 0xb08a78, FLESH, 0, { segs: 7 }); for (const y of [2.5, 1.9]) s.ring(p(y, 0.3), [0.46, 0.5, 0.5], 0x8a7a70, IRON, 0, [Math.PI / 2 + a, 0, 0]); }
  return s.build(false);
}
/** Cara do dono no cubo da roda. Olha para +x. */
function hub() { const c = new Clay(0.16), s = new Sculpt(); c.ball([0, 0, 0], [0.75, 1.15, 1.1], 0x7a1a20, FLESH).ball([0.5, -0.45, 0], [0.4, 0.5, 0.62], 0x8a2228, FLESH).ball([0.85, -0.52, 0], [0.4, 0.3, 0.45], 0x180406, FLESH, { cut: true, k: 0.08 }).limb([0.6, 0.45, -0.6], [0.6, 0.45, 0.6], 0.2, 0.2, 0x5a1016, FLESH); c.both((d) => { c.ball([0.72, 0.2, d * 0.42], [0.24, 0.15, 0.22], 0x180406, FLESH, { cut: true, k: 0.05 }).limb([0.2, 0.9, d * 0.6], [0.6, 1.9, d * 1.5], 0.26, 0.05, 0x3a2a28, BONE); }); c.into(s, 40); for (const d of [-1, 1]) { s.ball([0.62, 0.2, d * 0.42], 0.13, 0xffd040, LIGHT); for (let i = 0; i < 3; i++) { s.cone([0.8, -0.28, d * (0.08 + i * 0.13)], 0.06, 0.28, 0xf0e0c0, BONE, 0, [Math.PI, 0, 0]); s.cone([0.78, -0.76, d * (0.08 + i * 0.13)], 0.06, 0.26, 0xf0e0c0, BONE); } } return s.build(false); }
/** Corrente que prende a roda à parede do abismo; elo a elo, 1 de comprimento em +z. */
function chain() { const s = new Sculpt(); for (let i = 0; i < 10; i++) s.ring([0, 0, (i + 0.5) / 10], i % 2 ? [0.06, 0.2, 0.2] : [0.2, 0.06, 0.2], 0x5a4a46, IRON, 0, i % 2 ? [0, Math.PI / 2, 0] : [Math.PI / 2, 0, 0]); return s.build(false); }
/** Fogo que fica no trilho. */
function trail() { const s = new Sculpt(); for (let i = 0; i < 9; i++) { const a = i * 2.4, q = 0.2 + (i % 3) * 0.24, h = 0.9 + (i % 4) * 0.4; s.tube([[Math.sin(a) * q, 0, Math.cos(a) * q], [Math.sin(a + 0.5) * q * 1.2, h * 0.5, Math.cos(a + 0.5) * q * 1.2], [Math.sin(a + 1) * q * 0.7, h, Math.cos(a + 1) * q * 0.7]], [0.2, 0.17, 0.01], i % 3 ? 0xd82a20 : FLAME, LIGHT, 0, { segs: 6 }); } return s.build(false); }
function nail() { const s = new Sculpt(); s.cone([0, -0.3, 0], 0.13, 0.9, 0x6a5a54, IRON); s.box([0, -0.32, 0], [0.36, 0.1, 0.36], RUST, IRON); s.box([0.2, 0.1, 0], [0.12, 0.7, 0.1], 0x2a1c18, WOOD, 0, [0, 0, 0.6]); return s.build(false); }
/** Círculo de pranto, aberto quando ela tomba. */
function wail() { const s = new Sculpt(), T = Math.PI * 2; for (let i = 0; i < 16; i++) { const a = (i / 16) * T, p = (q: number, y: number): Vec3 => [Math.sin(a) * q, y, Math.cos(a) * q]; s.ball(p(1, 0.12), [0.1, 0.13, 0.1], 0xff9a8a, LIGHT, 0, [0, a, 0], true); s.ball(p(1.07, 0.1), [0.035, 0.055, 0.035], 0x2a0408, [0.9, 0, 1, 0], 0, [0, a, 0], true); s.tube([p(0.95, 0.1), p(0.8, 0.2), p(0.62, 0.08)], [0.07, 0.05, 0.005], HOT, LIGHT, 0, { segs: 5 }); } return s.build(false); }

export const secretoDemonio: Rite = {
  parts: { wheel, hub, chain, trail, nail, wail },
  *play(s) {
    s.fx.wide(0.95, 8.2); s.fx.dim(0.6, 7, s.pal);
    const R = s.reach, cart = s.group(), rim = s.part("wheel", cart), faces = [1, -1].map((d) => { const g = s.group(cart); g.position.x = d * 0.5; g.scale.x = d; return s.part("hub", g); }), Y = RAD + 0.7;
    cart.rotation.order = "YXZ";
    const a = Math.atan2(-s.hero.x, -s.hero.z);
    let x = Math.sin(a) * (R - 2), z = Math.cos(a) * (R - 2), roll = 0;
    const ties = [-1, 1].map((d) => { const m = s.part("chain"); m.position.set(x + Math.cos(a) * d * 9, 13, z - Math.sin(a) * d * 9); return { m, d }; });
    // Sobe pendurada nas correntes, girando cada vez mais, até arrebentar.
    yield* s.go(1.15, (u) => { cart.position.set(x, lerp(-6, Y + 1.2, out(u)), z); roll += s.dt * (2 + u * 16); cart.rotation.set(roll, a + Math.PI, 0); for (const f of faces) f.rotation.x = -roll; for (const t of ties) { t.m.lookAt(s.root.localToWorld(cart.position.clone())); t.m.scale.set(1.6, 1.6, t.m.position.distanceTo(cart.position)); } if (u > 0.6 && Math.random() < 0.4) s.quake(0.2); });
    for (const t of ties) s.also(s.go(0.5, (u) => { t.m.scale.z *= 0.9; t.m.position.y += u; look(t.m, { gone: u }); t.m.visible = u < 1; }));
    s.quake(0.6, 0.05); yield* s.go(0.16, (u) => { cart.position.y = lerp(Y + 1.2, Y, into(u)); }); s.dust(x, z, 3, 0x4a2a24, 8);
    // Cinco corridas, cada uma saindo de onde a outra parou.
    for (let k = 0; k < 5; k++) {
      const h = s.hero, yaw = Math.atan2(h.x - x, h.z - z), len = Math.max(8, -2 * (x * Math.sin(yaw) + z * Math.cos(yaw)) * 0.96), wait = 1.02 - k * 0.04, from = cart.rotation.y;
      s.lane(x, z, yaw, len, 3.4, 0.9, wait, { dur: 0.42 });
      const turn = Math.atan2(Math.sin(yaw - from), Math.cos(yaw - from));
      yield* s.go(wait - 0.1, (u) => { roll -= s.dt * (4 + 22 * u) * (u < 0.5 ? 1 : -1.6); cart.rotation.set(roll, from + turn * smooth(u * 1.6), Math.sin(u * 30) * 0.03); for (const f of faces) f.rotation.x = -roll; cart.position.set(x - Math.sin(yaw) * 0.9 * smooth(u), Y + Math.abs(Math.sin(u * 24)) * 0.15, z - Math.cos(yaw) * 0.9 * smooth(u)); if (Math.random() < 0.35) s.spill("nail", 3, { x, z, v: 5, up: 4, dur: 0.7, size: 0.6 }); });
      const x0 = x, z0 = z; let lit = 0;
      yield* s.go(0.5, (u) => { const q = u < 0.92 ? u / 0.92 : 1, d = q * len; roll += (s.dt / 0.46) * (len / RAD); cart.position.set(x0 + Math.sin(yaw) * d, Y + Math.abs(Math.sin(u * 9)) * 0.5, z0 + Math.cos(yaw) * d); cart.rotation.set(roll, yaw, Math.sin(u * 5) * 0.09); for (const f of faces) f.rotation.x = -roll; const n = Math.floor(q * 9); while (lit < n) { lit++; const e = s.part("trail"), t = (lit / 9) * len, g = rnd(0.9, 1.5); e.position.set(x0 + Math.sin(yaw) * t, 0, z0 + Math.cos(yaw) * t); s.quake(0.26); s.also(s.go(0.85, (v) => { e.scale.set(g, g * 1.7 * Math.sin(Math.min(1, v + 0.18) * Math.PI) + 0.01, g); e.rotation.y = v * 3; e.visible = v < 1; })); } });
      x = x0 + Math.sin(yaw) * len; z = z0 + Math.cos(yaw) * len;
      s.quake(0.55, 0.03); s.dust(x, z, 2.6, 0x4a2a24, 6); s.spill("nail", 14, { x, z, r: 1, v: 6, up: 8, dur: 1.1 });
    }
    // Salta e tomba deitada em cima dele.
    const h = s.hero, yaw = cart.rotation.y; s.mark(h.x, h.z, 5.4, 1.4, 1.3);
    yield* s.go(1.1, (u) => { cart.position.set(lerp(x, h.x, smooth(u)), Y + Math.sin(Math.min(1, u * 0.62) * Math.PI) * 10, lerp(z, h.z, smooth(u))); roll += s.dt * 12; cart.rotation.set(roll * (1 - u), yaw, (Math.PI / 2) * smooth(u)); for (const f of faces) { f.rotation.x = 0; look(f, { heat: u * 0.5 }); } });
    const top = cart.position.y; yield* s.go(0.2, (u) => { cart.position.y = lerp(top, 0.8, into(u)); });
    s.quake(1, 0.14); s.fx.impact(s.world(h.x, 1, h.z), s.pal, 0.1); s.wave(h.x, h.z, 18, 0.8);
    s.spill("nail", 60, { x: h.x, z: h.z, r: 4, v: 11, up: 12, size: 1.5 }); s.dust(h.x, h.z, 5, HOT, 10, 0, { up: 2 });
    const cry = s.part("wail"); cry.position.set(h.x, 0, h.z);
    s.also(s.go(1, (u) => { const q = 3 + out(u) * 14; cry.scale.set(q, 6, q); look(cry, { gone: clamp(u * 1.4 - 0.4) }); cry.visible = u < 1; }));
    yield* s.go(0.35, (u) => { cart.rotation.z = Math.PI / 2 + Math.sin(u * 16) * 0.1 * (1 - spring(u) * 0.9); });
    yield* s.go(0.9, (u) => { cart.position.y = 0.8 - into(u) * 3; for (const m of [rim, ...faces]) look(m, { gone: u }); });
  },
};
