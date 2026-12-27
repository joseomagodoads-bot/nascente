import { BONE, DOWN, ICE, IRON, LIGHT } from "@/game/rites/matter";
import { into, lerp, look, out, put, smooth, type Rite, type Stage } from "@/game/rites/stage";
import { Sculpt, type Vec3 } from "@/game/sculpt";

/** Corcel Pálido: um cavalo morto do tamanho de uma torre passa duas vezes por cima da luta e volta pelo céu. */
const B = 0xcfcab4, D = 0x8a846c, A = 0x23282c;

function trunk() {
  const s = new Sculpt();
  for (let i = 0; i < 15; i++) s.ball([0, 0.55 + Math.sin(i * 0.22) * 0.12, 1.9 - i * 0.27], [0.15, 0.2, 0.14], B, BONE, 0, [0.2, 0, 0], true);
  for (let i = 0; i < 15; i++) s.cone([0, 0.66, 1.9 - i * 0.27], 0.07, 0.42 - Math.abs(i - 3) * 0.02, D, BONE, 0, [-0.35, 0, 0], 0.7);
  for (let i = 0; i < 9; i++) for (const x of [-1, 1]) { const z = 1.5 - i * 0.26, w = 0.86 - Math.abs(i - 3) * 0.045; s.tube([[0, 0.55, z], [x * w * 0.8, 0.38, z - 0.03], [x * w, -0.28, z + 0.03], [x * 0.18, -0.95 + i * 0.045, z + 0.18]], [0.09, 0.085, 0.07, 0.04], i % 2 ? B : 0xbdb79e, BONE, 0, { segs: 6 }); }
  s.box([0, -0.9, 0.85], [0.2, 0.14, 1.9], D, BONE);
  s.ball([0, 0.1, 0.55], [0.36, 0.4, 0.75], 0xbfffe6, LIGHT);
  s.ball([0, 0.4, -1.75], [0.62, 0.42, 0.5], B, BONE); s.ball([0, 0.1, 1.75], [0.55, 0.62, 0.36], B, BONE);
  // Barda de ferro negro sobre a garupa e o peito.
  s.grid(9, 15, (r, c) => { const a = (c / 14 - 0.5) * 3.7, z = -1 - (r / 8) * 1.5, k = 1 + 0.12 * Math.sin((r / 8) * 3.14); return [Math.sin(a) * k, 0.12 + Math.cos(a) * 0.82 * k, z]; }, false, (_x, y, z, o) => { o.set(Math.abs(Math.sin(z * 9)) < 0.16 || y < -0.42 ? 0x7ad8c0 : A); }, IRON, 0, true);
  s.grid(8, 13, (r, c) => { const a = (c / 12 - 0.5) * 3.4, k = 0.95 - (r / 7) * 0.1; return [Math.sin(a) * k, 0.55 - (r / 7) * 1.4, 1.62 + Math.cos(a) * 0.72 * k]; }, false, A, IRON, 0, true);
  for (let i = 0; i < 5; i++) s.crystal([(i - 2) * 0.32, 0.1, 2.28 - Math.abs(i - 2) * 0.12], 0.12, 0.8, 0x9fb0b0, IRON, 0, [1.35, 0, (2 - i) * 0.2]);
  s.box([0, 1.05, 0.15], [0.9, 0.24, 1.2], 0x3a1e22, DOWN); s.box([0, 1.4, -0.42], [0.8, 0.6, 0.16], A, IRON, 0, [-0.25, 0, 0]);
  return s.build(false);
}
function neck() {
  const s = new Sculpt();
  const at = (u: number): Vec3 => [0, u * 1.75 - 0.15 * Math.sin(u * 3.1), u * 1.05];
  for (let i = 0; i < 8; i++) { const p = at(i / 7); s.ball(p, [0.21 - i * 0.008, 0.17, 0.24], i % 2 ? B : D, BONE, 0, [0.5, 0, 0], true); }
  for (let i = 0; i < 7; i++) { const p = at(i / 7); s.box([0, p[1] + 0.2, p[2] - 0.2], [0.42 - i * 0.02, 0.36, 0.1], A, IRON, 0, [-0.65, 0, 0]); }
  return s.build(false);
}
function skull() {
  const s = new Sculpt();
  s.tube([[0, 0.05, -0.2], [0, 0.1, 0.25], [0, -0.05, 0.95], [0, -0.22, 1.55], [0, -0.32, 1.78]], [0.34, 0.37, 0.22, 0.19, 0.11], B, BONE, 0, { segs: 12, steps: 4 });
  for (const x of [-1, 1]) {
    s.ball([x * 0.27, 0.14, 0.32], [0.15, 0.13, 0.17], 0x101412, BONE); s.ball([x * 0.31, 0.14, 0.34], 0.085, 0xffffff, LIGHT); s.ball([x * 0.1, -0.2, 1.72], [0.05, 0.06, 0.08], 0x101412, BONE);
    s.cone([x * 0.2, 0.32, -0.12], 0.1, 0.42, D, BONE, 0, [-0.3, 0, -x * 0.25], 0.6);
    for (let i = 0; i < 6; i++) s.box([x * 0.12, -0.36, 1 + i * 0.12], [0.05, 0.13, 0.08], 0xeee8d0, BONE);
  }
  s.box([0, 0.33, 0.5], [0.34, 0.08, 0.9], A, IRON, 0, [0.16, 0, 0]); s.crystal([0, 0.32, 0.45], 0.12, 1.5, 0x9fb0b0, IRON, 0, [0.55, 0, 0]);
  return s.build(false);
}
function chin() {
  const s = new Sculpt();
  for (const x of [-1, 1]) { s.tube([[x * 0.26, 0, 0], [x * 0.2, -0.2, 0.4], [x * 0.08, -0.12, 1.4]], [0.1, 0.09, 0.06], B, BONE, 0, { segs: 6 }); for (let i = 0; i < 5; i++) s.box([x * 0.1, -0.03, 0.85 + i * 0.11], [0.05, 0.12, 0.07], 0xeee8d0, BONE); }
  return s.build(false);
}
const upper = () => { const s = new Sculpt(); s.tube([[0, 0, 0], [0.03, -0.5, 0.05], [0, -1.15, 0]], [0.26, 0.13, 0.15], B, BONE, 0, { segs: 8 }); s.ball([0, 0, 0], [0.27, 0.36, 0.3], A, IRON); return s.build(false); };
const lower = () => {
  const s = new Sculpt();
  s.tube([[0, 0, 0], [0, -0.55, -0.03], [0, -1.15, 0.02]], [0.15, 0.085, 0.12], B, BONE, 0, { segs: 7 }); s.ball([0, 0, 0.02], 0.17, D, BONE, 0, [0, 0, 0], true);
  s.loft([[-0.42, 0.26, 0.3, 0, 0.1], [-0.2, 0.2, 0.22, 0, 0.05], [0, 0.13, 0.14]], A, IRON, 0, { at: [0, -1.12, 0.02], segs: 10 });
  for (let i = 0; i < 7; i++) s.cone([Math.sin(i) * 0.12, -1.05, Math.cos(i) * 0.12 - 0.04], 0.08, 0.6, 0x9ffce0, LIGHT, 0, [-0.7 - i * 0.05, i, 0]);
  return s.build(false);
};
const flame = () => { const s = new Sculpt(); s.tube([[0, 0, 0], [0, 0.35, -0.3], [0, 0.5, -0.85], [0, 0.85, -1.5]], [0.2, 0.24, 0.14, 0.01], 0x8affdc, LIGHT, 0, { segs: 6, flat: 0.4 }); return s.build(false); };
const print = () => { const s = new Sculpt(); for (let i = 0; i < 9; i++) { const a = -2.2 + (i / 8) * 4.4; s.crystal([Math.sin(a) * 0.7, 0, Math.cos(a) * 0.7], 0.2, 0.7 + (i % 3) * 0.4, 0x7ad8c0, ICE, 0, [Math.cos(a) * 0.5, 0, -Math.sin(a) * 0.5]); } return s.build(false); };

/** O cavalo montado, com as juntas à mão. */
function steed(s: Stage) {
  const body = s.group(), all = [s.part("trunk", body)];
  const n = s.group(body), h = s.group(n), j = s.group(h);
  n.position.set(0, 0.55, 1.75); h.position.set(0, 1.75, 1.05); h.rotation.x = 0.55; j.position.set(0, -0.18, 0.05);
  all.push(s.part("neck", n), s.part("skull", h), s.part("chin", j));
  const legs = [[-0.55, 1.45], [0.55, 1.45], [-0.5, -1.7], [0.5, -1.7]].map(([x, z]) => { const a = s.group(body), b = s.group(a); a.position.set(x, 0, z); b.position.y = -1.15; all.push(s.part("upper", a), s.part("lower", b)); return { a, b }; });
  const mane = Array.from({ length: 9 }, (_, i) => { const m = s.part("flame", i < 6 ? n : body); if (i < 6) m.position.set(0, 0.2 + i * 0.32, -0.16 + i * 0.17); else m.position.set(0, 0.5, -2.1); m.scale.setScalar(i < 6 ? 0.8 : 1.5); return m; });
  return {
    body, all: [...all, ...mane],
    /** `run` 0 a 1 mistura galope com o empinar. */
    pose(t: number, rear: number, bite: number) {
      const w = t * 11;
      legs.forEach((l, i) => {
        const f = w + [0, 0.7, 2.7, 3.4][i], front = i < 2;
        l.a.rotation.x = lerp(Math.sin(f) * 0.85, front ? -1.5 + Math.sin(t * 9 + i) * 0.35 : 0.5, rear);
        l.b.rotation.x = lerp(Math.max(0, Math.cos(f)) * (front ? 1.5 : -1.1) * (front ? 1 : -1), front ? 1.7 : -0.1, rear);
      });
      body.rotation.x = lerp(Math.sin(w + 1) * 0.1, -0.85, rear);
      n.rotation.x = lerp(0.25 + Math.sin(w) * 0.14, 0.5, rear); j.rotation.x = bite * 0.6;
      mane.forEach((m, i) => { m.rotation.x = Math.sin(t * 9 - i * 0.6) * 0.25 - 0.1; m.rotation.y = Math.sin(t * 7 + i) * 0.2 + (i > 6 ? (i - 7) * 0.7 : 0); });
    },
  };
}
const SIZE = 2.1, UP = 2.7 * SIZE;

export const cavaleiroMorte: Rite = {
  parts: { trunk, neck, skull, chin, upper, lower, flame, print },
  *play(s) {
    s.fx.wide(0.9, 7);
    const horse = steed(s), { body } = horse, marks = s.swarm("print", 40);
    body.scale.setScalar(SIZE);
    let mark = 0;
    // Quatro cascos: cada pisada deixa gelo podre no chão.
    const stamp = (x: number, z: number, yaw: number) => { for (const k of [-1, 1]) { put(marks, mark++ % 40, x + Math.cos(yaw) * k * 1.1, 0, z - Math.sin(yaw) * k * 1.1, 1.1, 0, yaw + Math.PI, 0); } s.dust(x, z, 1.6, 0x24403c, 4); s.quake(0.22); };
    function* pass(from: Vec3, to: Vec3, dur: number, m: number): Generator<number, void, void> {
      const yaw = Math.atan2(to[0] - from[0], to[2] - from[2]);
      let step = 0, struck = false;
      body.rotation.y = yaw;
      yield* s.go(dur, (u) => {
        const x = lerp(from[0], to[0], u), z = lerp(from[2], to[2], u);
        body.position.set(x, UP + Math.abs(Math.sin(s.t * 5.5)) * 0.8 - (1 - smooth(u * 5)) * 3, z);
        horse.pose(s.t, 0, 1);
        for (const p of horse.all) look(p, { show: Math.min(1, u * 5), gone: into((u - 0.82) / 0.18) });
        if (u * 9 > step) { step++; if (u > 0.12 && u < 0.85) stamp(x, z, yaw); }
        if (!struck && u > 0.46) { struck = true; s.quake(0.7, 0.07); s.hit(4.6, m, { st: "poison", stT: 4, knock: 1 }); }
      });
    }
    body.rotation.order = "YXZ";
    yield* pass([-13, 0, 7], [14, 0, -8], 1.15, 2.4);
    yield* pass([13, 0, -3], [-14, 0, 1], 1.05, 2.4);
    // Volta pelo alto, empina e cai com as patas da frente.
    s.hold = true;
    yield* s.go(0.75, (u) => { body.rotation.y = 0; const k = smooth(u); body.position.set(0, UP + Math.sin(u * 2.2) * 6.5, lerp(-16, -5, k)); horse.pose(s.t, smooth(u * 1.4), 1); for (const p of horse.all) look(p, { show: Math.min(1, u * 4), gone: 0 }); });
    yield* s.go(0.5, (u) => { body.position.y = lerp(UP + 5.2, UP + 1.4, smooth(u)); horse.pose(s.t, 1, 1); for (const p of horse.all) look(p, { heat: u * 0.35 }); });
    yield* s.go(0.15, (u) => { body.position.set(0, lerp(UP + 1.4, UP - 0.5, into(u)), lerp(-5, -3.4, u)); horse.pose(0.1, 1 - into(u), 0); });
    s.quake(1, 0.14);
    s.hit(6.4, 5.4, { st: "poison", stT: 6, up: 1.8, knock: 2 });
    for (let i = 0; i < 12; i++) { const a = i * 0.524; put(marks, mark++ % 40, Math.sin(a) * 3.4, 0, Math.cos(a) * 3.4, 2.2, 0, a, 0); }
    s.dust(0, 0, 5, 0x24403c, 20);
    yield* s.go(0.9, (u) => { look(marks, { heat: (1 - u) * 0.6 }); });
    yield* s.go(0.8, (u) => { for (const p of horse.all) look(p, { gone: u, heat: 0.3 }); look(marks, { gone: out(u) }); });
  },
};
