import { LAVA, LIGHT, STONE } from "@/game/rites/matter";
import { clamp, into, lerp, look, out, put, rnd, type Rite } from "@/game/rites/stage";
import { Sculpt } from "@/game/sculpt";

/** Garganta do Vulcão: a montanha nasce atrás do inimigo, derrama em cima dele, tosse pedra e por fim perde o topo. */
const H = 10, BASE = 8.6, TOP = 1.9, BACK = -8.5;
const ridge = (a: number, v: number) => 1 + (Math.sin(a * 5 + v * 3) * 0.07 + Math.sin(a * 9 - v * 5) * 0.05 + Math.sin(a * 17) * 0.025) * (1 - v * 0.3);
/** Raio da encosta na altura `v`. */
const slope = (v: number) => TOP + (BASE - TOP) * (1 - v) ** 1.9;

function cone(lo: number, hi: number) {
  const s = new Sculpt();
  s.grid(22, 64, (r, c) => { const v = lerp(lo, hi, r / 21), a = (c / 64) * Math.PI * 2, k = slope(v) * ridge(a, v), jag = v > 0.97 ? Math.sin(a * 6) * 0.4 + Math.sin(a * 11) * 0.25 : 0; return [Math.sin(a) * k, v * H + jag, Math.cos(a) * k]; }, true, (_x, y, _z, o) => { o.set(y > H * 0.82 ? 0x2a1a18 : y > H * 0.4 ? 0x3c2c28 : 0x4a3c34); }, LAVA, 0, true);
  if (hi === 1) {
    s.grid(8, 40, (r, c) => { const v = r / 7, a = (c / 40) * Math.PI * 2, k = lerp(TOP * 0.96, 1.2, v) * ridge(a, 1); return [Math.sin(a) * k, H - v * 1.6 + (r ? 0 : 0.2), Math.cos(a) * k]; }, true, 0x3a1a14, LAVA, 0, true);
    s.grid(4, 30, (r, c) => { const k = (r / 3) * 1.45, a = (c / 30) * Math.PI * 2; return [Math.sin(a) * k, H - 1.1 + Math.cos(k * 1.4) * 0.16, Math.cos(a) * k]; }, true, 0xffa030, [0.3, 0, 0.9, 11], 0, true);
  }
  return s.build(false);
}
/** Rio de lava que desce a encosta e se abre no chão. Já modelado sobre a montanha. */
function river(a0: number, reach: number, wide: number) {
  const s = new Sculpt();
  s.grid(44, 7, (r, c) => {
    const u = r / 43, d = u * (H + reach), v = clamp(1 - d / H * 1.0), a = a0 + Math.sin(u * 7) * 0.12, q = c / 3 - 1, on = d < H;
    const k = on ? slope(v) * ridge(a, v) + 0.18 : slope(0) * ridge(a, 0) + (d - H), w = wide * (0.45 + 0.4 * u + (on ? 0 : ((d - H) / reach) * 1.3)) * (u > 0.95 ? Math.sqrt(1 - (u - 0.95) / 0.0501) : 1), side = q * w;
    const y = on ? v * H + 0.12 : 0.14 + (1 - q * q) * 0.2;
    return [Math.sin(a) * k + Math.cos(a) * side, y + (1 - q * q) * 0.16, Math.cos(a) * k - Math.sin(a) * side];
  }, false, (_x, _y, _z, o) => { o.set(0xff7a1c); }, [0.3, 0, 0.75, 11], 0, true);
  return s.build(false);
}
/** Bomba de lava: casca rachada com a cauda de fogo para cima. */
function bomb() { const s = new Sculpt(); s.ball([0, 0, 0], [0.8, 0.7, 0.75], 0x2a1814, LAVA); s.ball([0.4, 0.3, 0.2], 0.42, 0x3a201a, LAVA); for (let i = 0; i < 6; i++) s.tube([[Math.sin(i) * 0.4, 0.1, Math.cos(i) * 0.4], [Math.sin(i) * 0.5, 1.2, Math.cos(i) * 0.5], [Math.sin(i + 0.6) * 0.2, 2.4 + (i % 3) * 0.7, Math.cos(i + 0.6) * 0.2]], [0.34, 0.24, 0.01], i % 2 ? 0xff7a1c : 0xffc050, LIGHT, 0, { segs: 6 }); return s.build(false); }
function crust() { const s = new Sculpt(); s.crystal([0, -0.4, 0], 0.55, 1, 0x33201c, LAVA); s.crystal([0.2, -0.2, 0.1], 0.4, 0.8, 0x2a1814, STONE, 0, [0.9, 0.4, 0]); return s.build(false); }
/** A tosse: um jorro que sobe da garganta. */
function plume() { const s = new Sculpt(); for (let i = 0; i < 13; i++) { const a = i * 2.4, k = Math.sqrt(i / 13), h = 9 - k * 4; s.tube([[Math.sin(a) * k * 0.7, 0, Math.cos(a) * k * 0.7], [Math.sin(a) * k * 1.4, h * 0.6, Math.cos(a) * k * 1.4], [Math.sin(a) * k * 3.4, h, Math.cos(a) * k * 3.4], [Math.sin(a) * k * 5, h * 0.72, Math.cos(a) * k * 5]], [0.5, 0.42, 0.3, 0.02], i % 3 ? 0xff7a1c : 0xffd060, [0.4, 0, 0.85, 11], 0, { segs: 7, steps: 4 }); } return s.build(false); }

export const piromante: Rite = {
  parts: { foot: () => cone(0, 0.62), crown: () => cone(0.6, 1), mid: () => river(0.02, 5.6, 1.5), left: () => river(-0.75, 3.4, 0.8), right: () => river(0.8, 3.6, 0.8), bomb, crust, plume },
  *play(s) {
    s.fx.wide(1, 7);
    const hill = s.group(), foot = s.part("foot", hill), crown = s.part("crown", hill), jet = s.part("plume", hill), flows = ["left", "mid", "right"].map((n) => s.part(n, hill, { show: 0, flip: true }));
    hill.position.set(0, -H - 1, BACK); jet.position.y = H - 1.3; jet.scale.setScalar(0.001);
    const at = () => s.world(0, H, BACK);
    // Primeiro o chão incha, depois a montanha sobe sacudindo.
    s.spill("crust", 24, { z: BACK, r: 6, v: 4, up: 7, size: 0.8 });
    let beat = 0;
    yield* s.go(1.15, (u) => { hill.position.y = lerp(-H - 1, 0, out(u)); hill.position.x = Math.sin(s.t * 60) * 0.07 * (1 - u); hill.scale.set(0.75 + 0.25 * u, 1, 0.75 + 0.25 * u); if ((beat += s.dt) > 0.14) { beat = 0; s.quake(0.24); const a = rnd(-1.6, 1.6); s.dust(Math.sin(a) * 7, BACK + Math.cos(a) * 7, 2, 0x4a3a34, 4); } });
    s.hold = true;
    const burst = (big: number) => { s.also(s.go(0.9, (u) => { jet.scale.set(big * (0.6 + u * 0.6), big * Math.sin(Math.min(1, u * 1.25) * Math.PI) ** 0.7 + 0.001, big * (0.6 + u * 0.6)); look(jet, { gone: into(u) }); })); const w = at(); s.fx.smoke(w.x, w.y, w.z, 3 * big, 0x2a2220, 12, { up: 5, dur: 2.2 }); };
    burst(0.7); s.quake(0.6, 0.06);
    s.also(s.go(1.2, (u) => { flows.forEach((f, i) => look(f, { show: clamp(u * 1.3 - Math.abs(i - 1) * 0.2) })); }));
    yield 0.65;
    s.hit(4.6, 2, { st: "burn", stT: 5 });
    // As bombas sobem da boca e caem em arco sobre a luta.
    const n = 11, rocks = s.swarm("bomb", n), goals = Array.from({ length: n }, (_, i) => { const a = i * 2.4, k = i % 3 ? rnd(0.5, 3.4) : 0; return { x: Math.sin(a) * k, z: Math.cos(a) * k, d: i * 0.15, k: rnd(0.8, 1.35), done: false }; });
    yield* s.go(n * 0.15 + 0.75, (u) => {
      const t = u * (n * 0.15 + 0.75);
      goals.forEach((g, i) => {
        const v = clamp((t - g.d) / 0.72);
        if (v <= 0 || g.done) { put(rocks, i, 0, -9, 0, 0); return; }
        put(rocks, i, g.x * v, H + (0.8 - H) * v + Math.sin(v * Math.PI) * 7, lerp(BACK, g.z, v), g.k, v > 0.5 ? 0.25 : Math.PI, i, 0);
        if (v >= 1) { g.done = true; s.hit(2.8, 0.42, { st: "burn", stT: 4 }, g.x, g.z); s.quake(0.24, i % 3 ? 0 : 0.03); s.spill("crust", 8, { x: g.x, z: g.z, r: 0.5, v: 6, up: 7, size: 0.5, dur: 1.1 }); s.dust(g.x, g.z, 1.4, 0xff7a28, 4, 0, { up: 2 }); s.dust(g.x, g.z, 1.6, 0x2a201e, 3, 0, { up: 1.6 }); }
      });
      if (Math.abs(t - 0.05) < 0.02 || Math.abs(t - 0.95) < 0.01) burst(0.55);
    });
    // O topo inteiro voa.
    yield* s.go(0.5, (u) => { look(crown, { heat: u * 0.8 }); look(foot, { heat: u * 0.25 }); crown.position.x = Math.sin(s.t * 70) * 0.09 * u; if (Math.random() < 0.4) s.quake(0.15); });
    s.quake(1, 0.16);
    s.fx.impact(at(), s.pal, 0.1);
    burst(1.7);
    s.spill("crust", 60, { y: H - 1, z: BACK, r: 2, v: 12, up: 13, size: 1.5, dur: 2.4 });
    s.also(s.go(1, (u) => { crown.position.y = out(u) * 13; crown.rotation.set(u * 0.7, u * 1.4, 0); crown.scale.setScalar(1 + u * 0.4); look(crown, { gone: clamp(u * 1.5 - 0.2) }); }));
    yield 0.16;
    s.hit(7.6, 5.2, { st: "burn", stT: 6, up: 1.8, knock: 2 });
    s.dust(0, 0, 5, 0xff7a28, 14, 0, { up: 3 }); s.spill("crust", 34, { r: 2, v: 9, up: 11, size: 0.9 });
    yield 0.9;
    yield* s.go(1, (u) => { hill.position.y = -into(u) * 5; look(foot, { gone: u }); for (const f of flows) look(f, { gone: u }); });
  },
};
