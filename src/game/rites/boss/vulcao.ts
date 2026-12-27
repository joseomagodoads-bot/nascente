import { FLUID, LAVA, LIGHT, STONE } from "@/game/rites/matter";
import { into, lerp, look, out, rnd, smooth, spring, type Rite } from "@/game/rites/stage";
import { Sculpt, type Vec3 } from "@/game/sculpt";

/** O Sol da Fenda: o chão racha, e o que há embaixo sobe: um sol preso em crosta, com braços de fogo que varrem a arena. */
const EMBER = 0xff6a1a, WHITE = 0xffe0a0, ROCK = 0x33201c;

/** A fenda: boca irregular e comprida, com beiços de rocha. Comprimento 1 em z (o palco estica). */
function rift() { const s = new Sculpt(), N = 40, w = (u: number) => Math.sin(u * Math.PI) ** 0.6 * (1.15 + Math.sin(u * 23) * 0.35 + Math.sin(u * 41) * 0.2), bend = (u: number) => Math.sin(u * 9) * 0.8 + Math.sin(u * 21) * 0.3; s.grid(N, 5, (r, c) => { const u = r / (N - 1); return [bend(u) + (c / 2 - 1) * w(u), 0.1, u - 0.5]; }, false, EMBER, [0.3, 0, 0.9, 11], 0, true); for (const d of [-1, 1]) s.grid(N, 4, (r, c) => { const u = r / (N - 1), q = w(u) + [0, 0.1, 0.5, 1.2][c]; return [bend(u) + d * q, [0.05, 0.5, 0.42, -0.1][c] * (0.8 + Math.sin(r * 3) * 0.5), u - 0.5]; }, false, ROCK, LAVA, 0, true); return s.build(false); }
/** Núcleo: esfera incandescente com manchas. Raio 1. */
function core() { const s = new Sculpt(); s.grid(26, 40, (r, c) => { const p = (r / 25) * Math.PI, a = (c / 40) * Math.PI * 2, k = 1 + Math.sin(a * 5 + p * 7) * 0.012; return [Math.sin(p) * Math.sin(a) * k, Math.cos(p) * k, Math.sin(p) * Math.cos(a) * k]; }, true, (x, y, z, o) => { const q = Math.sin(x * 7 + z * 4) + Math.sin(y * 9 - x * 3); o.set(q > 1.1 ? 0xa02808 : q > 0 ? EMBER : 0xffb040); }, [0.4, 0, 0.92, 11], 0, true); return s.build(false); }
/** Uma placa da crosta que prende o sol. */
function plate() { const s = new Sculpt(); const pts = 7; s.grid(3, pts, (r, c) => { const a = (c / pts) * Math.PI * 2, q = r === 2 ? 0 : 0.42 + Math.sin(c * 2.3) * 0.08, y = r === 0 ? 1.0 : 1.14; const x = Math.sin(a) * q * (r === 1 ? 0.9 : 1), z = Math.cos(a) * q * (r === 1 ? 0.9 : 1); return [x, Math.sqrt(Math.max(0, y * y - x * x - z * z)), z]; }, true, ROCK, LAVA, 0, true); return s.build(false); }
/** Laço de plasma: sai do sol e volta. */
function loop() { const s = new Sculpt(); for (let k = 0; k < 3; k++) s.tube(Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * Math.PI; return [Math.cos(a) * (0.42 + k * 0.05), 0.86 + Math.sin(a) * (0.55 + k * 0.12), (k - 1) * 0.07] as Vec3; }), [0.07, 0.035, 0.07], k === 1 ? WHITE : EMBER, LIGHT, 0, { segs: 6, steps: 2 }); return s.build(false); }
/** Braço de fogo ao longo de +z, 1 de comprimento: fitas torcidas. */
function flare() { const s = new Sculpt(); for (let k = 0; k < 4; k++) s.tube(Array.from({ length: 13 }, (_, i) => { const u = i / 12, a = k * 1.571 + u * 11, q = 0.42 + u * 0.35; return [Math.sin(a) * q, 0.9 + Math.cos(a) * q * 0.7, u] as Vec3; }), [0.34, 0.3, 0.2, 0.03], k % 2 ? EMBER : 0xffa030, LIGHT, 0, { segs: 6, steps: 2 }); s.grid(20, 8, (r, c) => { const u = r / 19, a = (c / 8) * Math.PI * 2, q = 0.4 + u * 0.24 + Math.sin(u * 30) * 0.05; return [Math.sin(a) * q, 0.9 + Math.cos(a) * q, u]; }, true, WHITE, [0.4, 0, 0.95, 11], 0, true); return s.build(false); }
function cinder() { const s = new Sculpt(); s.crystal([0, -0.4, 0], 0.45, 0.9, ROCK, LAVA); s.crystal([0, -0.1, 0], 0.26, 0.9, EMBER, LIGHT, 0, [0.4, 0, 0.3]); return s.build(false); }
/** Parede de fogo que corre na queda. */
function corona() { const s = new Sculpt(); s.grid(6, 80, (r, c) => { const a = (c / 80) * Math.PI * 2, v = r / 5, tip = 0.6 + Math.abs(Math.sin(a * 11)) * 0.9 + Math.abs(Math.sin(a * 7 + 1)) * 0.6; return [Math.sin(a) * (1 + v * 0.08), v * tip, Math.cos(a) * (1 + v * 0.08)]; }, true, (_x, y, _z, o) => { o.set(y > 1 ? 0xd83a10 : y > 0.4 ? EMBER : WHITE); }, FLUID, 0, true); return s.build(false); }
function rubble() { const s = new Sculpt(); for (let i = 0; i < 5; i++) s.crystal([Math.sin(i * 1.3) * 0.6, -0.2, Math.cos(i * 1.3) * 0.6], 0.45, 0.8 + (i % 3) * 0.4, ROCK, STONE, 0, [Math.cos(i) * 0.5, i, Math.sin(i) * 0.5]); return s.build(false); }

export const bossVulcao: Rite = {
  parts: { rift, core, plate, loop, flare, cinder, corona, rubble },
  *play(s) {
    s.fx.wide(0.95, 7.8);
    const R = s.reach, a0 = Math.atan2(s.hero.x, s.hero.z), crack = s.part("rift"); crack.rotation.y = a0;
    // A rachadura corre até o herói.
    s.lane(-Math.sin(a0) * R, -Math.cos(a0) * R, a0, R * 2, 3.4, 1.1, 1.05, { dur: 0.35 });
    yield* s.go(1.05, (u) => { crack.scale.set(0.12 + u * 0.25, 1, R * 2 * out(u)); if (Math.random() < 0.3) s.quake(0.2); });
    s.quake(0.8, 0.08); s.also(s.go(0.25, (u) => { crack.scale.set(lerp(0.37, 1.25, spring(u)), 1.4, R * 2); }));
    for (let i = 0; i < 6; i++) { const d = (i / 5 - 0.5) * R * 1.6; s.spill("cinder", 7, { x: Math.sin(a0) * d, z: Math.cos(a0) * d, v: 4, up: 12, size: 1.1, dur: 1.4 }); }
    // O sol se arranca lá de dentro.
    const sun = s.group(), ball = s.part("core", sun), P = 14, crust = Array.from({ length: P }, (_, i) => { const y = 1 - (i / (P - 1)) * 2, a = i * 2.4, g = s.group(sun), m = s.part("plate", g); g.rotation.set(Math.acos(y), 0, 0, "XYZ"); const h = s.group(sun); h.rotation.y = a; h.add(g); return { m, d: rnd(0, 0.5) }; }), loops = Array.from({ length: 6 }, (_, i) => { const m = s.part("loop", sun); m.rotation.set(i * 1.1, i * 2.3, i * 0.7); return m; });
    const S = 3.4; sun.scale.setScalar(S);
    s.each((dt) => { sun.rotation.y += dt * 0.55; loops.forEach((l, i) => { const k = 0.9 + Math.sin(s.t * 3 + i * 1.7) * 0.18; l.scale.set(1, k, 1); }); });
    yield* s.go(0.75, (u) => { sun.position.y = lerp(-4.5, 4.6, spring(u)); });
    s.quake(0.6);
    // Três braços giram. Quem corre junto com eles passa.
    const turn = Math.random() < 0.5 ? 0.62 : -0.62, first = Math.atan2(s.hero.x, s.hero.z) + 1.05, D = 3, arms = [0, 1, 2].map((i) => { const a = first + i * 2.0944; s.lane(0, 0, a, R, 2.2, 0.55, 0.9, { dur: D, turn }); const m = s.part("flare"); m.scale.set(0.001, 0.001, 0.001); m.rotation.y = a; return m; });
    yield* s.go(0.9, (u) => { arms.forEach((m) => { m.scale.set(0.25, 0.25, R * into(u) * 0.4 + 0.01); }); look(ball, { heat: u * 0.4 }); });
    let old = 0, kick = 0;
    yield* s.go(D, (u, dt) => { arms.forEach((m, i) => { m.rotation.y += turn * dt; const w = 1.25 * Math.min(1, u * 12) * (u > 0.93 ? (1 - u) / 0.07 : 1) * (1 + Math.sin(s.t * 26 + i) * 0.1) + 0.001; m.scale.set(w, w, R * Math.min(1, u * 10)); }); const k = Math.floor(u * P); while (old < k) { look(crust[old].m, { heat: 1 }); s.spill("cinder", 3, { y: 5, r: 3, v: 6, up: 5, dur: 1.2 }); old++; } if ((kick += dt) > 0.25) { kick = 0; s.quake(0.14); } });
    for (const m of arms) m.visible = false;
    // Sem crosta, ele sobe, encolhe e cai em cima do herói.
    const h = s.hero; s.mark(h.x, h.z, 5.4, 1.7, 1.5);
    yield* s.go(1.3, (u) => { sun.position.set(lerp(0, h.x, smooth(u)), 4.6 + out(u) * 11, lerp(0, h.z, smooth(u))); crust.forEach((c) => { c.m.position.y = out(u) * 1.1; look(c.m, { gone: into(u) }); }); look(ball, { heat: 0.4 + u * 0.5 }); sun.scale.setScalar(S * (1 - 0.15 * Math.sin(u * 20) * u)); });
    yield* s.go(0.2, (u) => { sun.position.y = lerp(15.6, 1.4, into(u)); });
    s.quake(1, 0.15); s.fx.impact(s.world(h.x, 1.4, h.z), s.pal, 0.1); s.wave(h.x, h.z, R, 0.8);
    sun.visible = false; s.spill("cinder", 60, { x: h.x, z: h.z, r: 3, v: 13, up: 12, size: 1.6 }); s.dust(h.x, h.z, 5, EMBER, 12, 0, { up: 3 }); s.dust(h.x, h.z, 6, 0x2a201c, 8, 0, { up: 2 });
    const ring = s.part("corona"), hole = s.part("rubble"); ring.position.set(h.x, 0, h.z); hole.position.set(h.x, 0, h.z); hole.scale.setScalar(3);
    yield* s.go(0.85, (u) => { const k = 2 + out(u) * (R - 2); ring.scale.set(k, 2.6 * (1 - into(u)) + 0.01, k); ring.rotation.y = u; look(ring, { gone: into(u) }); });
    ring.visible = false;
    yield* s.go(0.8, (u) => { look(crack, { gone: u }); look(hole, { gone: u }); });
  },
};
