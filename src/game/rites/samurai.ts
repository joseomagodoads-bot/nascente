import * as THREE from "three";
import { LIGHT, STONE } from "@/game/rites/matter";
import { into, lerp, look, out, rnd, smooth, type Rite } from "@/game/rites/stage";
import { Sculpt } from "@/game/sculpt";

/** Lua Partida: um corte só. Primeiro o silêncio, depois a linha, e por fim a lua escorrega em duas metades. */
const R = 11, SEA = new THREE.Color(0x8c88a0);

function half(up: number) {
  const s = new Sculpt();
  const crater = Array.from({ length: 26 }, (_, i) => { const y = 1 - ((i * 0.618) % 1) * 2, a = i * 2.4, k = Math.sqrt(1 - y * y); return [Math.cos(a) * k, y, Math.sin(a) * k, 0.1 + ((i * 0.37) % 1) * 0.24]; });
  s.grid(30, 56, (r, c) => {
    const b = (r / 29) * Math.PI * 0.5, a = (c / 56) * Math.PI * 2, x = Math.cos(b) * Math.cos(a), y = Math.sin(b) * up, z = Math.cos(b) * Math.sin(a);
    let k = 1;
    for (const [cx, cy, cz, cr] of crater) { const d = Math.hypot(x - cx, y - cy, z - cz) / cr; if (d < 1.25) k += d < 1 ? -0.045 * (1 - d * d) : 0.02 * Math.sin((d - 1) * 12.5); }
    return [x * R * k, y * R * k, z * R * k];
  }, true, (x, y, z, o) => { const m = Math.sin(x * 0.5 + 1) * Math.sin(y * 0.6) * Math.cos(z * 0.4 + 2); o.set(0xeae4dc).lerp(SEA, Math.min(1, Math.max(0, m * 4 - 0.2))); }, STONE);
  // A face do corte ainda está quente.
  s.grid(8, 48, (r, c) => { const k = (r / 7) * R * 0.985, a = (c / 48) * Math.PI * 2; return [Math.cos(a) * k, up * (0.02 + Math.sin(k * 3 + a * 5) * 0.03), Math.sin(a) * k]; }, true, (x, _y, z, o) => { const k = Math.hypot(x, z) / R; o.set(0xffffff).lerp(o.clone().set(0xff5a78), k); }, LIGHT, 0, true);
  return s.build(false);
}
/** O fio: fino como cabelo, comprido como o horizonte. */
function edge() {
  const s = new Sculpt();
  s.grid(2, 24, (r, c) => { const v = c / 23, w = Math.sin(v * Math.PI) ** 0.6; return [(v - 0.5) * 46, (r - 0.5) * 0.24 * w, 0]; }, false, 0xffffff, LIGHT, 0, true);
  return s.build(false);
}
function reed() {
  const s = new Sculpt();
  s.tube([[0, 0, 0], [0.03, 0.9, 0], [0.14, 1.7, 0.05], [0.42, 2.3, 0.1]], [0.03, 0.028, 0.02, 0.006], 0xb8a878, LIGHT, 0, { segs: 4 });
  for (let i = 0; i < 9; i++) s.ball([0.2 + i * 0.03, 1.85 + i * 0.06, 0.07], [0.035, 0.09, 0.03], 0xf4ead0, LIGHT, 0, [0, 0, -0.5 - i * 0.05], true);
  return s.build(false);
}
function shard() {
  const s = new Sculpt();
  s.crystal([0, -0.4, 0], 0.4, 0.95, 0xd8d2cc, STONE);
  return s.build(false);
}

export const samurai: Rite = {
  parts: { high: () => half(1), low: () => half(-1), edge, reed, shard },
  *play(s) {
    s.fx.wide(1, 6);
    s.fx.dim(1, 4.4, s.pal);
    const sky = s.group(), top = s.part("high", sky, { grain: 0.4 }), bottom = s.part("low", sky, { grain: 0.4 });
    // A lua nasce atrás do inimigo, já inclinada como o corte virá.
    const lean = 0.42;
    sky.rotation.z = lean;
    yield* s.go(1.05, (u) => { sky.position.set(0, lerp(-R * 0.9, 11, out(u)), -24); for (const m of [top, bottom]) look(m, { heat: 0.12 }); });
    // Capim parado: ninguém respira.
    const field = Array.from({ length: 16 }, () => { const g = s.part("reed"), a = rnd(0, 6.28), k = rnd(3, 6.5); g.position.set(Math.sin(a) * k, 0, Math.cos(a) * k * 0.8 - 1); g.rotation.y = rnd(-0.5, 0.5); g.scale.setScalar(rnd(0.9, 1.5)); return g; });
    yield* s.go(0.5, (u) => { for (const g of field) look(g, { show: u * 1.2 }); });
    s.hold = true;
    yield 0.35;
    const line = s.part("edge");
    line.position.set(0, 2.2, 0.6);
    line.rotation.z = lean;
    s.quake(0.12, 0.12);
    yield* s.go(0.12, (u) => { line.scale.set(u, 1, 1); });
    // A dor chega depois.
    yield* s.go(0.62, (u) => { line.scale.y = 1 - u * 0.85; });
    s.quake(1, 0.16);
    s.fx.impact(s.world(0, 1.6, 0), s.pal, 0.11);
    s.hit(8, 9.5, { st: "bleed", stT: 6, up: 1.4 });
    line.visible = false;
    for (const g of field) s.also(s.go(0.7, (u) => { g.position.y = Math.sin(u * 2.4) * 1.2; g.rotation.z = u * 2.6; look(g, { gone: u }); }));
    s.spill("shard", 26, { y: 6, z: -8, r: 6, v: 6, up: 5, size: 1.1, dur: 2.2 });
    const c = Math.cos(lean), n = Math.sin(lean);
    yield* s.go(1.5, (u) => {
      const k = into(u * 0.9) * 9 + smooth(u) * 2.4;
      top.position.set(-k * 1.05, smooth(u) * 0.7, 0);
      bottom.position.set(k * 0.35 * c, -into(u) * 9 * c, 0);
      top.rotation.z = into(u) * 0.35 * n;
      for (const m of [top, bottom]) look(m, { heat: 0.12, gone: into((u - 0.55) / 0.45) });
    });
  },
};
