import * as THREE from "three";
import { Clay } from "@/game/rites/clay";
import { DOWN, GOLD, LIGHT, SCALE, STEEL, STONE } from "@/game/rites/matter";
import { clamp, into, lerp, look, out, type Rite, type Swarm } from "@/game/rites/stage";
import { Sculpt, type Vec3 } from "@/game/sculpt";

/** Dragão Celeste: a lança se crava, e o dragão desce enrolado nela, morde, atravessa o chão e volta por baixo. */
const BLUE = 0x2f6fd0, DARK = 0x1c3f86, BELLY = 0xe8dcb0, N = 58;

function head() {
  const c = new Clay(0.16);
  // Focinho para +z.
  c.ball([0, 0.1, 0], [0.72, 0.62, 0.85], BLUE, SCALE).limb([0, 0.05, 0.5], [0, -0.02, 1.75], 0.48, 0.34, BLUE, SCALE).ball([0, 0.14, 1.95], [0.4, 0.27, 0.27], DARK, SCALE).limb([0, 0.42, 0.2], [0, 0.32, 1.5], 0.17, 0.12, DARK, SCALE);
  c.both((s) => {
    c.ball([s * 0.42, 0.46, 0.42], [0.25, 0.18, 0.36], DARK, SCALE, { rot: [0.2, 0, s * 0.3] }).ball([s * 0.5, 0.26, 0.6], [0.17, 0.13, 0.2], 0x101830, SCALE, { cut: true, k: 0.05 }).ball([s * 0.2, 0.28, 2.05], [0.09, 0.08, 0.12], 0x101830, SCALE, { cut: true, k: 0.04 });
    c.ball([s * 0.55, -0.1, 0.1], [0.34, 0.36, 0.5], BLUE, SCALE);
  });
  const s = new Sculpt();
  c.into(s, 46);
  for (const x of [-1, 1]) {
    s.ball([x * 0.48, 0.25, 0.62], [0.12, 0.1, 0.13], 0xffe890, LIGHT);
    // Galhada, orelha, bigode e juba.
    s.tube([[x * 0.32, 0.5, -0.1], [x * 0.55, 1.15, -0.6], [x * 0.75, 1.5, -1.35], [x * 0.7, 2.05, -1.9]], [0.13, 0.11, 0.08, 0.02], 0xf2dfa8, GOLD, 0, { segs: 7 }); s.tube([[x * 0.6, 1.2, -0.75], [x * 0.95, 1.65, -0.8], [x * 1.05, 2, -1.05]], [0.08, 0.06, 0.01], 0xf2dfa8, GOLD, 0, { segs: 6 });
    s.cone([x * 0.68, 0.3, -0.15], 0.17, 0.75, BLUE, SCALE, 0, [-1, 0, -x * 0.9], 0.5);
    s.tube([[x * 0.3, 0.02, 1.95], [x * 0.95, 0.3, 1.7], [x * 1.35, 0.05, 0.8], [x * 1.75, 0.5, -0.4], [x * 1.6, 0.2, -1.5]], [0.06, 0.05, 0.04, 0.03, 0.005], 0xffe890, GOLD, 0, { segs: 5, steps: 4 });
    for (let i = 0; i < 6; i++) { const a = 0.2 + i * 0.38; s.tube([[x * Math.sin(a) * 0.5, Math.cos(a) * 0.55, -0.4], [x * Math.sin(a) * 1.05, Math.cos(a) * 1.05 + 0.1, -1], [x * Math.sin(a) * 1.15, Math.cos(a) * 1.2, -1.9 - (i % 2) * 0.4]], [0.2, 0.17, 0.01], i % 2 ? 0xaee6ff : 0x5aa4f0, DOWN, 0, { segs: 6, flat: 0.45 }); }
    for (let i = 0; i < 6; i++) s.cone([x * (0.34 - i * 0.012), -0.12, 0.7 + i * 0.22], 0.055, i === 4 ? 0.48 : 0.24, 0xfff8e4, STEEL, 0, [Math.PI, 0, 0]);
  }
  return s.build(false);
}
function jaw() {
  const c = new Clay(0.12);
  c.limb([0, 0, 0], [0, 0, 1.55], 0.36, 0.24, BLUE, SCALE).ball([0, 0.16, 0.75], [0.27, 0.16, 0.85], 0x8a2438, SCALE, { cut: true, k: 0.05 }).limb([0, 0.04, 0.4], [0, 0.12, 1.35], 0.13, 0.07, 0xc84a5e, SCALE);
  const s = new Sculpt();
  c.into(s, 30);
  for (const x of [-1, 1]) for (let i = 0; i < 5; i++) s.cone([x * 0.24, 0.1, 0.5 + i * 0.24], 0.05, i === 4 ? 0.4 : 0.22, 0xfff8e4, STEEL);
  s.tube([[0, -0.2, 1.3], [0, -0.7, 1.2], [0, -1.2, 0.7]], [0.16, 0.13, 0.01], 0xaee6ff, DOWN, 0, { segs: 6, flat: 0.5 });
  return s.build(false);
}
/** Um gomo do corpo: escama por cima, placa por baixo, crina no dorso. Eixo em +z. */
function gomo() {
  const s = new Sculpt();
  s.loft([[-0.62, 0.8, 0.86], [-0.2, 1, 1.04], [0.25, 1, 1.04], [0.62, 0.8, 0.86]], (_x, _y, z, o) => { o.set(z > 0.52 ? BELLY : Math.abs(z + 0.55) < 0.2 ? DARK : BLUE); }, SCALE, 0, { segs: 18, steps: 3 });
  s.ring([0, -0.45, 0.12], [0.9, 0.96, 0.4], 0xc8b478, GOLD, 0, [Math.PI / 2, 0, 0]);
  s.tube([[0, 0.3, -0.9], [0, 0, -1.55], [0, -0.75, -1.95]], [0.24, 0.2, 0.01], 0x8ad4ff, DOWN, 0, { segs: 6, flat: 0.4 });
  s.cone([0, 0.1, -0.95], 0.16, 0.55, 0xf2dfa8, GOLD, 0, [-1.2, 0, 0], 0.6);
  const g = s.build(false);
  g.rotateX(Math.PI / 2); // o dorso fica em +y e o eixo em +z
  return g;
}
function claw() {
  const s = new Sculpt();
  s.tube([[0, 0, 0], [0.5, -0.4, 0.1], [0.75, -1, 0.35]], [0.34, 0.26, 0.17], BLUE, SCALE, 0, { segs: 8 });
  for (let i = 0; i < 4; i++) s.tube([[0.75, -1, 0.35], [0.75 + (i - 1.5) * 0.2, -1.2, 0.75], [0.75 + (i - 1.5) * 0.28, -1.55, 0.95]], [0.12, 0.09, 0.005], i === 3 ? 0xf2dfa8 : 0xfff0c0, GOLD, 0, { segs: 6 });
  return s.build(false);
}
function lance() {
  const s = new Sculpt();
  s.cyl([0, 5.5, 0], 0.16, 10, 0x2c3a5c, STEEL); for (let i = 0; i < 9; i++) s.ring([0, 1.8 + i * 0.95, 0], [0.22, 0.22, 0.6], 0xe0b860, GOLD, 0, [Math.PI / 2, 0, 0]);
  s.crystal([0, 1.6, 0], 0.55, 3, 0xe4ecff, STEEL, 0, [Math.PI, 0, 0]);
  for (const x of [-1, 1]) s.tube([[0, 1.9, 0], [x * 0.9, 1.6, 0], [x * 1.15, 0.7, 0]], [0.2, 0.16, 0.01], 0xe0b860, GOLD, 0, { segs: 7 });
  s.crystal([0, 10.4, 0], 0.26, 1.2, 0xe4ecff, STEEL);
  return s.build(false);
}
function slab() { const s = new Sculpt(); s.box([0, 0, 0], [0.9, 0.3, 0.7], 0x5e6470, STONE, 0, [0.2, 0.4, 0.1]); return s.build(false); }

const M = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), S = new THREE.Vector3();

export const lanceiro: Rite = {
  parts: { head, jaw, gomo, claw, lance, slab },
  *play(s) {
    s.fx.wide(1, 7);
    const spear = s.part("lance");
    yield* s.go(0.35, (u) => { spear.position.y = lerp(26, -1, into(u)); });
    s.hold = true;
    s.quake(0.6, 0.06);
    s.hit(3.6, 1.6, { st: "stun", stT: 1 });
    s.spill("slab", 18, { r: 1, v: 6, up: 8, size: 0.6 });
    // O caminho inteiro do dragão, do céu até o céu.
    const way: Vec3[] = [[9, 26, -16], [4, 19, -8]];
    for (let i = 0; i <= 14; i++) { const a = 0.6 + i * 0.9, r = lerp(4.4, 2.9, i / 14); way.push([Math.sin(a) * r, lerp(15, 2.4, i / 14), Math.cos(a) * r]); }
    way.push([5, 4, 5.5], [9.5, 9, 1], [5, 14.5, -5], [0.5, 12, -2.5], [0, 5, -0.5], [0, -3, 0.6], [-2, -8, 1], [-7, -5, 1], [-7.5, 2, 2], [-5, 8, 4], [1, 11, 1], [6, 17, -8], [10, 28, -18]);
    const path = new THREE.CatmullRomCurve3(way.map((p) => new THREE.Vector3(...p)), false, "centripetal"), long = path.getLength(), body: Swarm = s.swarm("gomo", N);
    path.arcLengthDivisions = 400;
    const snout = s.group(), skull = s.part("head", snout), chin = s.part("jaw", snout), feet = Array.from({ length: 4 }, () => s.part("claw"));
    chin.position.set(0, -0.3, 0.35); snout.scale.setScalar(1.25); snout.matrixAutoUpdate = false;
    const p = new THREE.Vector3(), q = new THREE.Vector3(), seg = 0.98;
    const frame = (d: number, size: number, m: THREE.Matrix4) => {
      path.getPointAt(clamp(d / long), p); path.getPointAt(clamp((d - 0.8) / long), q);
      Z.subVectors(p, q); if (Z.lengthSq() < 1e-6) Z.set(0, -1, 0.1); Z.normalize(); X.crossVectors(Math.abs(Z.y) > 0.98 ? S.set(0, 0, 1) : UP, Z).normalize(); Y.crossVectors(Z, X);
      return m.makeBasis(X, Y, Z).scale(S.setScalar(size)).setPosition(p);
    };
    const pose = (d: number, bite: number) => {
      frame(d, 1.25, snout.matrix); chin.rotation.x = bite;
      for (let i = 0; i < N; i++) { const at = d - 0.9 - i * seg, u = i / (N - 1), fat = 0.95 * (0.72 + 0.28 * Math.sin(Math.min(1, u * 3) * 1.57)) * (1 - into((u - 0.35) / 0.65) * 0.93); body.setMatrixAt(i, frame(at, at < 0 ? 0 : Math.max(0.02, fat), M)); }
      body.instanceMatrix.needsUpdate = true;
      feet.forEach((f, i) => { const at = d - (i < 2 ? 9 : 24); f.matrixAutoUpdate = false; frame(at, at < 0 ? 0 : 1, f.matrix); if (i % 2) f.matrix.multiply(M.makeScale(-1, 1, 1)); });
    };
    let d = 0;
    const coil = 0.47 * long, dive = 0.665 * long;
    let beat = 0;
    yield* s.go(1.75, (u) => { d = coil * (u * 0.7 + out(u) * 0.3); pose(d, 0.25 + Math.sin(s.t * 7) * 0.12); if (u > 0.4 && (beat += s.dt) > 0.27) { beat = 0; s.hit(4.6, 0.55, { st: "burn", stT: 3 }); s.quake(0.16); } });
    yield* s.go(0.62, (u) => { d = lerp(coil, dive * 0.95, u * u * 0.6 + u * 0.4); pose(d, 0.3 + u * 0.75); });
    yield* s.go(0.16, (u) => { d = lerp(dive * 0.95, dive * 1.02, u); pose(d, 1.05 * (1 - into(u))); });
    s.quake(1, 0.14);
    s.hit(6, 4.4, { st: "burn", stT: 5, up: 1.5 });
    s.spill("slab", 40, { r: 1.8, v: 9, up: 12, size: 0.9 }); s.dust(0, 0, 4, 0x6c7690, 16);
    s.also(s.go(0.4, (u) => { look(spear, { heat: 1 - u, gone: u }); }));
    const s0 = d;
    let out1 = false;
    yield* s.go(1.75, (u) => { d = lerp(s0, long, u * 0.6 + into(u) * 0.4); pose(d, 0.4); if (!out1 && u > 0.36) { out1 = true; s.quake(0.8, 0.08); s.hit(7.5, 3.6, { st: "burn", stT: 5, up: 1.4 }); s.spill("slab", 26, { x: -7, r: 1.4, v: 6, up: 12, size: 0.8 }); s.dust(-7, 1, 3, 0x6c7690, 12); } });
    const tail = d;
    yield* s.go(0.9, (u) => { pose(tail, 0.3); for (const m of [body, skull, chin, ...feet]) look(m, { gone: u, heat: u * 0.6 }); });
  },
};
