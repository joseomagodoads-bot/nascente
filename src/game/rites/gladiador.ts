import * as THREE from "three";
import { GOLD, IRON, LIGHT, RELIC, STEEL, STONE, WOOD } from "@/game/rites/matter";
import { into, lerp, look, out, put, smooth, type Rite } from "@/game/rites/stage";
import { Sculpt, type Vec3 } from "@/game/sculpt";

/** Rede e Tridente: a rede cai do alto da arena e cobre tudo; o tridente de Netuno prega o que ela segurou. */
const SIDE = 6.4;

function net() {
  const s = new Sculpt(), lines = 13;
  // Corda de dois fios em cada linha; o caimento é feito na hora, vértice a vértice.
  for (let i = 0; i < lines; i++) for (const d of [0, 1]) {
    const k = (i / (lines - 1)) * 2 - 1, lim = Math.sqrt(Math.max(0.03, 1 - k * k)), pts: Vec3[] = [];
    for (let j = 0; j <= 20; j++) { const t = ((j / 20) * 2 - 1) * lim, a = 0.785, x = (d ? t : k) * SIDE, z = (d ? k : t) * SIDE; pts.push([x * Math.cos(a) - z * Math.sin(a), 0, x * Math.sin(a) + z * Math.cos(a)]); }
    s.tube(pts, [0.12], d ? 0xe0bc7c : 0xc8a060, WOOD, 0, { segs: 5, steps: 2 });
  }
  s.tube(Array.from({ length: 41 }, (_, i): Vec3 => [Math.sin(i * 0.15708) * SIDE, 0, Math.cos(i * 0.15708) * SIDE]), [0.15], 0x8a6234, WOOD, 0, { segs: 6, steps: 1 });
  return s.build(false);
}
function weight() { const s = new Sculpt(); s.ball([0, 0, 0], 0.34, 0x5c5a58, IRON); for (let i = 0; i < 6; i++) s.cone([0, 0, 0], 0.1, 0.62, 0xc8ccd0, STEEL, 0, [i < 4 ? i * 1.571 : 0, 0, i > 3 ? (i === 4 ? 1.571 : -1.571) : 0]); s.ring([0, 0.4, 0], [0.16, 0.16, 0.4], 0xe0a840, GOLD); return s.build(false); }
function trident() {
  const s = new Sculpt();
  // Pontas para -y, cabo para cima.
  s.tube([[0, 2.6, 0], [0, 7, 0], [0, 12, 0]], [0.2, 0.17, 0.2], 0x6a4020, WOOD, 0, { segs: 9, steps: 4 });
  for (let i = 0; i < 6; i++) s.ring([0, 3.2 + i * 1.6, 0], [0.27, 0.27, 0.8], 0xe0a840, RELIC, 0, [Math.PI / 2, 0, 0]);
  s.ball([0, 12.2, 0], 0.42, 0xe0a840, RELIC); s.ball([0, 2.5, 0], [0.55, 0.5, 0.4], 0xe0a840, RELIC); s.ball([0, 2.5, 0.35], [0.2, 0.26, 0.12], 0xffffff, LIGHT);
  for (const x of [-1, 0, 1]) {
    s.tube(x ? [[0, 2.5, 0], [x * 0.95, 2.45, 0], [x * 1.4, 1.7, 0], [x * 1.42, 0.7, 0]] : [[0, 2.6, 0], [0, 1.4, 0], [0, 0.2, 0]], [0.24, 0.22, 0.2, 0.18], 0xd09a3c, GOLD, 0, { segs: 8, steps: 4 });
    const y = x ? 0.8 : 0.4;
    s.cone([x * 1.42, y, 0], 0.36, 1.6 + (x ? 0 : 0.3), 0xe8ecf4, STEEL, 0, [Math.PI, 0, 0], 0.4); for (const b of [-1, 1]) s.cone([x * 1.42 + b * 0.18, y - 0.1, 0], 0.12, 0.7, 0xe8ecf4, STEEL, 0, [0, 0, -b * 0.7], 0.5);
  }
  return s.build(false);
}
function sand() { const s = new Sculpt(); s.ball([0, 0, 0], [0.3, 0.2, 0.26], 0xd8b478, STONE, 0, [0, 0, 0], true); return s.build(false); }

export const gladiador: Rite = {
  parts: { net, weight, trident, sand },
  *play(s) {
    s.fx.wide(0.85, 6);
    const mesh = s.part("net"), n = 16, balls = s.swarm("weight", n);
    const base = mesh.geometry.userData.rest as Float32Array | undefined ?? (mesh.geometry.userData.rest = new Float32Array(mesh.geometry.attributes.position.array));
    const pos = mesh.geometry.attributes.position as THREE.BufferAttribute;
    // `fall` 0 no alto, 1 assentada; `tight` recolhe a boca da rede.
    const drape = (fall: number, tight: number, jolt = 0) => {
      const high = (r: number) => { const ph = 5 * (1 - smooth((r - 1) / 3)) + 0.12; return Math.max(ph, 15 * (1 - fall) - r * r * 0.05 * Math.sin(fall * 3.1) + Math.sin(r * 2 - s.t * 9) * 0.25 * (1 - fall)); };
      for (let i = 0; i < pos.count; i++) {
        const x = base[i * 3], y = base[i * 3 + 1], z = base[i * 3 + 2], r = Math.hypot(x, z), k = 1 - (0.12 + 0.42 * tight) * fall * smooth(r / SIDE) + jolt * Math.sin(x * 3 + s.t * 40) * 0.03;
        pos.setXYZ(i, x * k, y + high(r) + (r > 4 ? tight * Math.sin(Math.atan2(x, z) * 8) * 0.18 : 0), z * k);
      }
      pos.needsUpdate = true;
      for (let i = 0; i < n; i++) { const a = (i / n) * 6.283, k = SIDE * (1 - (0.12 + 0.42 * tight) * fall); put(balls, i, Math.sin(a) * k, Math.max(0.3, high(SIDE) - 0.3 * (1 - fall)), Math.cos(a) * k, 1.15, 0, a, 0); }
    };
    yield* s.go(0.75, (u) => { drape(into(u) * 0.75 + u * 0.25, 0); mesh.rotation.y = balls.rotation.y = (1 - u) * 1.6; });
    s.hold = true;
    s.quake(0.4, 0.05);
    s.hit(6, 1.4, { st: "slow", stT: 5 });
    s.spill("sand", 40, { r: 6, v: 4, up: 4, size: 0.5 });
    yield* s.go(0.45, (u) => { drape(1, out(u)); s.pull(8, 6); });
    s.hit(5, 1, { st: "stun", stT: 1 });
    for (let k = 0; k < 3; k++) {
      const last = k === 2, side = k ? 1 : -1, lean = last ? 0 : side * 0.5, size = last ? 1.35 : 0.95;
      const fork = s.part("trident"), g = s.group();
      g.add(fork); g.rotation.set(last ? 0 : 0.2, 0, lean); fork.scale.setScalar(size); fork.rotation.y = k * 0.5;
      yield* s.go(last ? 0.5 : 0.24, (u) => { fork.position.y = lerp(17, last ? 13 : 11, out(u)); look(fork, { show: 1, heat: last ? u * 0.5 : 0 }); drape(1, 1, 0.6); });
      yield* s.go(0.12, (u) => { fork.position.y = lerp(last ? 13 : 11, -0.7, u * u); });
      s.quake(last ? 1 : 0.55, last ? 0.15 : 0.07);
      s.hit(last ? 6.4 : 4.4, last ? 5 : 1.9, { st: last ? "stun" : "bleed", stT: last ? 1.4 : 4, up: last ? 1.5 : 0.2, knock: last ? 1.6 : 0 });
      s.spill("sand", last ? 90 : 34, { r: last ? 2.4 : 1.2, v: last ? 9 : 6, up: last ? 14 : 8, size: last ? 0.7 : 0.45 });
      s.dust(0, 0, last ? 5 : 2.4, 0xd0ac74, last ? 18 : 6);
      s.also((function* () { yield* s.go(0.3, (u) => { fork.rotation.z = Math.sin(u * 30) * 0.04 * (1 - u); }); yield last ? 0.7 : 1.2; yield* s.go(0.6, (u) => { look(fork, { gone: u }); }); })());
      yield last ? 0.3 : 0.12;
    }
    yield* s.go(0.9, (u) => { drape(1, 1); look(mesh, { gone: u, heat: u }); look(balls, { gone: u }); });
    yield 0.2;
  },
};
