import { GOLD, IRON, LIGHT, RELIC, STEEL, WOOD } from "@/game/rites/matter";
import { clamp, into, lerp, look, out, put, spring, type Piece, type Rite } from "@/game/rites/stage";
import { Sculpt } from "@/game/sculpt";

/** Expresso de Ferro: os trilhos se montam sozinhos, o trem passa por cima e larga o último vagão aceso. Frente para +z. */
function engine() {
  const s = new Sculpt(), g = 0x2c4a44, r = 0xa83420;
  const lie = (z0: number, z1: number, rad: number, c: number, surf = IRON) => s.cyl([0, 2.3, (z0 + z1) / 2], rad, z1 - z0, c, surf, 0, [Math.PI / 2, 0, 0]);
  lie(-1.6, 4, 1.12, g); lie(4, 4.9, 1.2, 0x24282c); for (let i = 0; i < 5; i++) s.ring([0, 2.3, -1.2 + i * 1.25], [1.14, 1.14, 0.5], 0xd8a040, GOLD);
  s.cyl([0, 2.3, 4.95], 1.02, 0.16, 0x3a3e42, IRON, 0, [Math.PI / 2, 0, 0]); s.ring([0, 2.3, 5], [0.8, 0.8, 0.4], 0xd8a040, RELIC); s.ball([0, 2.3, 5.05], [0.3, 0.3, 0.14], 0xd8a040, RELIC);
  for (let i = 0; i < 10; i++) s.ball([Math.sin(i * 0.628) * 0.95, 2.3 + Math.cos(i * 0.628) * 0.95, 5.05], 0.08, 0xd8a040, GOLD, 0, [0, 0, 0], true);
  // Farol, chaminé de funil, domos, sino.
  s.cyl([0, 3.72, 4.6], 0.42, 0.7, 0xd8a040, RELIC, 0, [Math.PI / 2, 0, 0]); s.ball([0, 3.72, 4.95], [0.34, 0.34, 0.12], 0xfff0b0, LIGHT); s.loft([[0, 0.36, 0.36], [1, 0.32, 0.32], [1.6, 0.72, 0.72], [2, 0.8, 0.8], [2.2, 0.55, 0.55]], 0x24282c, IRON, 0, { at: [0, 3.2, 3.5], segs: 18 }); s.ring([0, 5.2, 3.5], [0.78, 0.78, 0.5], 0xd8a040, GOLD, 0, [Math.PI / 2, 0, 0]);
  for (const z of [1.6, 0]) s.loft([[0, 0.48, 0.48], [0.5, 0.46, 0.46], [0.85, 0.24, 0.24], [0.95, 0.04, 0.04]], 0xd8a040, RELIC, 0, { at: [0, 3.2, z], segs: 16 });
  s.box([0, 2.7, -2.7], [2.7, 2.7, 2.3], r, WOOD); s.box([0, 4.25, -2.75], [3.1, 0.2, 3], 0x24282c, IRON); for (const x of [-1, 1]) { s.box([x * 1.36, 3.1, -2.6], [0.06, 0.95, 1.2], 0xffc860, LIGHT); s.box([x * 1.4, 2, -2.7], [0.05, 0.12, 2.2], 0xd8a040, GOLD); }
  s.box([0, 1.05, 0.7], [2, 0.5, 8.4], 0x3a2a22, IRON); s.box([0, 1.2, 5], [2.6, 0.5, 0.3], r, IRON);
  for (let i = 0; i < 9; i++) { const x = (i - 4) * 0.3; s.tube([[x, 1.15, 5.1], [x * 1.05, 0.2, 6.5 - Math.abs(x) * 0.8]], [0.08, 0.06], 0xc0c4c8, STEEL, 0, { segs: 5 }); }
  for (const x of [-1, 1]) { s.cyl([x * 1.3, 1, 4], 0.42, 1.3, 0xd8a040, RELIC, 0, [Math.PI / 2, 0, 0]); s.tube([[x * 0.95, 3.1, -1.4], [x * 1.05, 3.2, 1.5], [x * 1.05, 3.1, 4]], [0.06], 0xd8a040, GOLD, 0, { segs: 5 }); }
  return s.build(false);
}
function wagon() {
  const s = new Sculpt();
  s.box([0, 2.1, 0], [2.4, 1.9, 5], 0x6a3a22, WOOD); for (let i = 0; i < 5; i++) for (const x of [-1, 1]) s.box([x * 1.22, 2.1, -2.2 + i * 1.1], [0.1, 2, 0.16], 0x3a3e42, IRON); for (const y of [1.25, 3]) s.box([0, y, 0], [2.6, 0.16, 5.2], 0x3a3e42, IRON);
  s.box([0, 1, 0], [1.9, 0.3, 5.4], 0x2c2420, IRON); s.box([0, 1, 2.9], [0.24, 0.2, 0.8], 0x55595c, IRON);
  return s.build(false);
}
/** O último vagão: barris de pólvora amarrados, com o pavio aceso. */
function powder() {
  const s = new Sculpt();
  s.box([0, 1.1, 0], [2.4, 0.3, 5], 0x5a3a22, WOOD);
  for (let i = 0; i < 9; i++) { const x = ((i % 3) - 1) * 0.8, z = (Math.floor(i / 3) - 1) * 1.45; s.loft([[0, 0.34, 0.34], [0.5, 0.46, 0.46], [1, 0.46, 0.46], [1.5, 0.34, 0.34]], 0xa8301c, WOOD, 0, { at: [x, 1.25, z], segs: 12 }); for (const y of [0.3, 1.2]) s.ring([x, 1.25 + y, z], [0.42, 0.42, 0.4], 0x2c2c2e, IRON, 0, [Math.PI / 2, 0, 0]); s.box([x, 2, z + 0.46], [0.34, 0.34, 0.05], 0xffd060, LIGHT, 0, [0, 0, 0.785]); }
  s.tube([[0, 2.75, 0], [0.3, 3.2, 0.2], [0, 3.6, 0.5]], [0.06], 0xe8d8b0, WOOD, 0, { segs: 5 }); s.ball([0, 3.65, 0.5], 0.22, 0xfff0a0, LIGHT);
  return s.build(false);
}
function wheel() {
  const s = new Sculpt();
  s.ring([0, 0, 0], [0.82, 0.82, 0.8], 0xb84028, IRON, 0, [0, Math.PI / 2, 0]); s.ring([0, 0, 0], [0.96, 0.96, 0.5], 0xa8acb0, STEEL, 0, [0, Math.PI / 2, 0]); for (let i = 0; i < 6; i++) s.box([0, 0, 0], [0.12, 1.7, 0.12], 0xb84028, IRON, 0, [i * 0.5236, 0, 0]); s.cyl([0, 0, 0], 0.24, 0.36, 0xd8a040, GOLD, 0, [0, 0, Math.PI / 2]);
  return s.build(false);
}
function rod() { const s = new Sculpt(); s.box([0, 0, 0], [0.12, 0.24, 4.3], 0xc8ccd0, STEEL); for (const z of [-1.9, 0, 1.9]) s.cyl([0, 0, z], 0.2, 0.2, 0xd8a040, GOLD, 0, [0, 0, Math.PI / 2]); return s.build(false); }
/** Um metro e meio de via: dormente e dois trilhos. */
function rail() { const s = new Sculpt(); s.box([0, 0.08, 0], [3.4, 0.2, 0.5], 0x5a4028, WOOD); s.box([0, 0.08, 0.75], [3.3, 0.18, 0.46], 0x664a30, WOOD); for (const x of [-1, 1]) { s.box([x * 1.05, 0.28, 0.4], [0.14, 0.24, 1.56], 0x9a9ea4, STEEL); s.box([x * 1.05, 0.18, 0.4], [0.32, 0.06, 1.56], 0x7a7e84, STEEL); } return s.build(false); }
function gear() { const s = new Sculpt(); s.cyl([0, 0, 0], 0.4, 0.16, 0xc88a38, GOLD); for (let i = 0; i < 9; i++) s.box([Math.sin(i * 0.698) * 0.46, 0, Math.cos(i * 0.698) * 0.46], [0.16, 0.16, 0.18], 0xc88a38, GOLD, 0, [0, i * 0.698, 0]); s.cyl([0, 0, 0], 0.14, 0.2, 0x2c2c2e, IRON); return s.build(false); }

export const engenheiro: Rite = {
  parts: { engine, wagon, powder, wheel, rod, rail, gear },
  *play(s) {
    s.fx.wide(0.95, 6.5);
    s.hold = true;
    const line = s.group(), half = 40, count = 54, way = s.swarm("rail", count, line);
    line.rotation.y = 1.18; // cruza a tela em diagonal, vindo do fundo
    yield* s.go(0.7, (u) => { for (let i = 0; i < count; i++) { const k = clamp(u * 2.2 - (i / count) * 1.2); put(way, i, 0, (1 - spring(k)) * 3, -half + i * 1.5, k > 0 ? 1 : 0, (1 - out(k)) * 1.4, 0, 0); } s.quake(0.06); });
    const cars: { g: ReturnType<typeof s.group>; off: number; tag: string }[] = [], wheels: Piece[] = [], rods: Piece[] = [], all: Piece[] = [];
    const roll = (tag: string, off: number, axles: number[]) => { const g = s.group(line); all.push(s.part(tag, g)); for (const z of axles) for (const x of [-1, 1]) { const w = s.part("wheel", g); w.position.set(x * 1.05, 1.2, z); wheels.push(w); } cars.push({ g, off, tag }); return g; };
    const lead = roll("engine", 0, [-1.9, 0, 1.9, 3.7]); for (const x of [-1, 1]) { const r = s.part("rod", lead); r.position.x = x * 1.24; rods.push(r); }
    roll("wagon", 7.6, [-1.7, 1.7]); roll("wagon", 13.6, [-1.7, 1.7]);
    const bomb = roll("powder", 19.6, [-1.7, 1.7]);
    const drive = (d: number, stop = 1e9) => { for (const c of cars) c.g.position.z = Math.min(d - c.off, c.tag === "powder" ? stop : 1e9); wheels.forEach((w) => { w.rotation.x = d / 0.95; }); rods.forEach((r, i) => { const a = d / 0.95 + i * 1.57; r.position.y = 1.2 + Math.cos(a) * 0.5; r.position.z = Math.sin(a) * 0.5; }); };
    let puff = 0;
    const steam = (d: number) => { if ((puff -= s.dt) > 0) return; puff = 0.045; const a = line.rotation.y, w = s.world(Math.sin(a) * (d + 3.5), 5.8, Math.cos(a) * (d + 3.5)); s.fx.smoke(w.x, w.y, w.z, 1.5, 0xc8c4bc, 3, { up: 2.4, dur: 1.5, a: 0.7 }); };
    // Cresce do fundo com o farol aceso, atropela, e os vagões passam batendo.
    const hits = [[-3.5, 3.6, 1.2], [3.6, 0.9, 0.2], [6.6, 0.9, 0.2], [9.6, 0.9, 0.2], [12.6, 0.9, 0.2]];
    let k = 0, d = -half;
    yield* s.go(1.5, (u) => {
      d = lerp(-half + 4, 21, u * 0.75 + u * u * 0.25);
      drive(d, 0); steam(d); for (const m of all) look(m, { show: clamp(u * 6) });
      if (k < hits.length && d > hits[k][0]) { const [, m, up] = hits[k++]; s.hit(4.6, m, { st: "slow", stT: 2, up, knock: k === 1 ? 1.5 : 0 }); s.quake(k === 1 ? 0.95 : 0.4, k === 1 ? 0.12 : 0.02); if (k === 1) s.spill("gear", 26, { y: 2, r: 1, v: 8, up: 8, size: 0.8 }); }
    });
    s.also(s.go(1, (u) => { drive(21 + u * 26, 0); steam(21 + u * 26); if (u > 0.6) for (const c of [0, 1, 2]) look(all[c], { gone: (u - 0.6) / 0.4 }); if (u > 0.6) for (const w of wheels.slice(0, 16)) look(w, { gone: (u - 0.6) / 0.4 }); if (u > 0.6) for (const r of rods) look(r, { gone: (u - 0.6) / 0.4 }); }));
    // O vagão de pólvora ficou.
    yield* s.go(0.75, (u) => { bomb.rotation.z = Math.sin(u * 40) * 0.05 * u; look(all[3], { heat: into(u) * (0.6 + 0.4 * Math.sin(u * 40)) }); });
    bomb.visible = false;
    s.quake(1, 0.16);
    s.fx.impact(s.world(0, 1.5, 0), s.pal, 0.1);
    s.hit(7.4, 5, { st: "burn", stT: 5, up: 2.2, knock: 2 });
    s.spill("gear", 70, { y: 1, r: 1.6, v: 11, up: 16, size: 1.2, dur: 2.3 });
    for (let i = 0; i < 7; i++) { const w = s.world(Math.sin(i * 0.9) * 2.4, 0.5 + (i % 3), Math.cos(i * 0.9) * 2.4); s.fx.smoke(w.x, w.y, w.z, 2.6, i % 2 ? 0xff8a30 : 0x3a302c, 6, { up: 4.5, dur: 1.5 }); }
    yield* s.go(1.3, (u) => { for (let i = 0; i < count; i++) { const n = Math.abs(i * 1.5 - half); const f = into(clamp(u * 1.6 - n * 0.02)); put(way, i, (i % 2 ? 1 : -1) * f * 4, Math.sin(f * 3) * 2.4, -half + i * 1.5, 1, f * 5, f * 3, 0); } look(way, { gone: into(u) }); });
  },
};
