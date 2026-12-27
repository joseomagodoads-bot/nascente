import { GOLD, LIGHT, RELIC, STEEL, WOOD } from "@/game/rites/matter";
import { into, lerp, look, out, smooth, spring, type Rite } from "@/game/rites/stage";
import { Sculpt, type Ring } from "@/game/sculpt";

/** Sino da Alvorada: o sino desce sobre o réu, o martelo bate três vezes, e na última nasce o dia lá dentro. */
const PROFILE: [number, number][] = [[0, 3.5], [0.25, 3.32], [0.8, 2.86], [1.7, 2.5], [3, 2.24], [4.1, 1.98], [4.8, 1.45], [5.15, 0.6], [5.2, 0.05]];

function bell() {
  const s = new Sculpt();
  const skin = (k: number): Ring[] => PROFILE.map(([y, r]) => [y, Math.max(0.02, r - k), Math.max(0.02, r - k)]);
  s.loft(skin(0), (_x, y, _z, o) => { o.set(y < 0.5 || (y > 3.3 && y < 3.9) ? 0xf2c860 : 0xb8842e); }, RELIC, 0, { segs: 44, steps: 4, both: true });
  s.loft(skin(0.22), 0x6a4418, GOLD, 0, { segs: 36, steps: 2, both: true });
  for (const [y, r, k] of [[0.12, 3.42, 0.2], [0.75, 2.92, 0.09], [3.2, 2.2, 0.1], [3.95, 2.04, 0.1]]) s.ring([0, y, 0], [r, r, k * 5], 0xffdf8a, GOLD, 0, [Math.PI / 2, 0, 0]);
  // Doze arcos com um santo de luz em cada um.
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2, x = Math.sin(a), z = Math.cos(a), r = 2.55;
    s.tube([[x * (r + 0.3) - z * 0.42, 1.05, z * (r + 0.3) + x * 0.42], [x * r - z * 0.42, 2.2, z * r + x * 0.42], [x * (r - 0.08), 2.75, z * (r - 0.08)], [x * r + z * 0.42, 2.2, z * r - x * 0.42], [x * (r + 0.3) + z * 0.42, 1.05, z * (r + 0.3) - x * 0.42]], [0.07], 0xffdf8a, GOLD, 0, { segs: 5, steps: 4 });
    s.ball([x * (r + 0.05), 1.65, z * (r + 0.05)], [0.16, 0.5, 0.16], 0xfff2c4, LIGHT); s.ball([x * (r + 0.03), 2.28, z * (r + 0.03)], 0.13, 0xfff2c4, LIGHT);
  }
  s.ring([0, 5.7, 0], [0.6, 0.62, 1], 0xd9a648, GOLD); s.ring([0, 5.7, 0], [0.6, 0.62, 1], 0xd9a648, GOLD, 0, [0, Math.PI / 2, 0]);
  s.box([0, 7.1, 0], [0.26, 1.8, 0.26], 0xffe9a8, GOLD); s.box([0, 7.35, 0], [1.2, 0.26, 0.26], 0xffe9a8, GOLD);
  return s.build(false);
}
function hammer() {
  const s = new Sculpt();
  s.tube([[0, 0, 0], [0, 6.4, 0]], [0.17, 0.15], 0x6a4426, WOOD, 0, { segs: 9, steps: 5 });
  for (const y of [0.1, 2, 4, 5.6]) s.ring([0, y, 0], [0.22, 0.22, 0.6], 0xffdf8a, GOLD, 0, [Math.PI / 2, 0, 0]);
  s.box([0, 6.6, 0], [2.9, 1.35, 1.35], 0xc8ccd6, STEEL); s.box([0, 6.6, 0], [2.2, 1.6, 1.15], 0x9aa2b4, STEEL); s.box([0, 6.6, 0], [2.2, 1.15, 1.6], 0x9aa2b4, STEEL);
  for (const x of [-1, 1]) { s.cyl([x * 1.6, 6.6, 0], 0.86, 0.5, 0xd9a648, RELIC, 0, [0, 0, Math.PI / 2]); s.cyl([x * 1.88, 6.6, 0], 0.7, 0.16, 0xe8ecf4, STEEL, 0, [0, 0, Math.PI / 2]); }
  for (const z of [-1, 1]) { s.box([0, 6.6, z * 0.82], [0.2, 0.9, 0.08], 0xffffff, LIGHT); s.box([0, 6.72, z * 0.82], [0.62, 0.2, 0.08], 0xffffff, LIGHT); }
  return s.build(false);
}
/** Onda do som: um anel de letras douradas, de pé. */
function toll() {
  const s = new Sculpt();
  for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2, h = 0.22 + ((i * 7) % 5) * 0.07; s.box([Math.sin(a), 0, Math.cos(a)], [i % 3 ? 0.03 : 0.075, h, 0.012], 0xffe9a8, LIGHT, 0, [0, a, 0]); }
  s.ring([0, 0.28, 0], [1, 1, 0.09], 0xffd870, LIGHT, 0, [Math.PI / 2, 0, 0]); s.ring([0, -0.28, 0], [1, 1, 0.09], 0xffd870, LIGHT, 0, [Math.PI / 2, 0, 0]);
  return s.build(false);
}
function dawn() {
  const s = new Sculpt();
  for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2, w = i % 2 ? 0.16 : 0.3; s.grid(2, 2, (r, c) => { const k = 0.5 + r * (i % 2 ? 3.4 : 5), q = a + (c - 0.5) * w; return [Math.sin(q) * k, r * 15, Math.cos(q) * k]; }, false, 0xffe9a8, LIGHT, 0, true); }
  return s.build(false);
}

export const paladino: Rite = {
  parts: { bell, hammer, toll, dawn },
  *play(s) {
    s.fx.wide(0.85, 6.4);
    const hang = s.group(), body = s.part("bell", hang);
    hang.position.y = 22;
    yield* s.go(0.8, (u) => { hang.position.y = lerp(22, 3.4, out(u)); body.rotation.y = u * 0.8; });
    s.hold = true;
    yield* s.go(0.22, (u) => { hang.position.y = 3.4 * (1 - into(u)); });
    s.quake(0.6, 0.05);
    s.hit(4.4, 1.8, { st: "stun", stT: 1.2 });
    s.dust(0, 0, 4, 0xc8b48a, 16);
    const arm = s.group(), club = s.part("hammer", arm);
    const ring = (k: number) => {
      const m = s.part("toll", s.root, { alpha: 0.42 });
      m.position.y = 2.4;
      s.also(s.go(0.85, (u) => { const r = 2.8 + out(u) * (3.6 + k * 0.9); m.scale.set(r, 1.1 + k * 0.2, r); m.rotation.y = u * (k % 2 ? 1 : -1); look(m, { gone: into(u) }); }));
    };
    for (let k = 0; k < 3; k++) {
      const side = k % 2 ? -1 : 1, last = k === 2;
      arm.position.set(side * 8.3, -1.7, 1.6);
      club.rotation.y = -0.2 * side;
      yield* s.go(last ? 0.62 : 0.42, (u) => { look(club, { show: Math.min(1, u * 2.4), gone: 0 }); arm.rotation.z = -side * lerp(0.2, last ? 1.15 : 0.95, smooth(u)); });
      yield* s.go(0.15, (u) => { arm.rotation.z = side * lerp(-(last ? 1.15 : 0.95), 0.62, into(u)); });
      ring(k); if (last) s.after(0.12, () => ring(3));
      s.quake(last ? 0.9 : 0.55, 0.08);
      s.hit(last ? 7 : 5.4, last ? 2.6 : 1.7, { st: "stun", stT: 0.8 });
      s.also(s.go(0.6, (u) => { hang.rotation.z = -side * Math.sin(u * 16) * 0.13 * (1 - u); look(body, { heat: (1 - u) * 0.75 }); }));
      s.also(s.go(0.3, (u) => { arm.rotation.z = side * lerp(0.62, 0.3, out(u)); look(club, { gone: into(u) }); }));
      yield 0.34;
    }
    // O sino sobe rachado de luz.
    const sun = s.part("dawn", s.root, { alpha: 0.4 });
    s.quake(0.8, 0.1);
    s.hit(6.4, 4.2, { up: 2, st: "stun", stT: 1.2 });
    s.ring.mend(0.12);
    yield* s.go(1.15, (u) => { hang.position.y = into(u) * 16 + spring(u) * 2.2; body.rotation.y = 0.8 + into(u) * 5; look(body, { heat: 0.3 + u * 0.7, gone: into(u) }); sun.scale.set(smooth(u * 3), out(u * 2), smooth(u * 3)); sun.rotation.y = u * 0.9; look(sun, { gone: into((u - 0.45) / 0.55) }); });
  },
};
