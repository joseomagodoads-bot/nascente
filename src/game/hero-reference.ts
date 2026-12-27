import * as THREE from "three";
import type { ClassId } from "./classes";
import type { Key } from "./clips";

// The resting hand must carry the part seen on the turnaround sheet. In
// particular, the net and a second grip can't both use the same wrist.
export type DisplayPose = {
  pose: Key;
  // Weapon axes in chest space (lean to the side, axial roll, tip down).
  right?: [number, number, boolean?];
  left?: [number, number, boolean?];
};

const free: Key["l"] = [0.02, 0.1, 0.21, 0.28];
const rod: Key["r"] = [0.19, -0.24, -0.17, 1.35];
const sphere: Key["l"] = [0.33, 0.27, 0.29, 1.55];
const low: Key["r"] = [0.12, -0.08, -0.28, 0.34];
const high: Key["r"] = [0.22, -0.11, -0.19, 1.38];
const silver: Key["s"] = [0.015, 0.17, -0.02];
const relaxed: Key["o"] = [0, 0.82];

export const DISPLAY: Record<ClassId, DisplayPose> = {
  guerreiro: {
    pose: {
      r: [0.36, -0.14, -0.22, 1.14],
      l: [0.16, 0.28, 0.3, 0.87],
      s: silver,
      g: [0.16, -0.02],
      b: 3.08,
    },
    right: [0.12, 1.32],
  },
  berserker: {
    pose: { r: [0.49, -0.19, -0.22, 1.1], l: free, s: silver, o: relaxed, b: 3, p: 0.14 },
    right: [0.12, -1.49],
  },
  paladino: {
    pose: { r: high, l: [0.23, 0.27, 0.33, 1], s: silver, b: 3.1, p: 0.09 },
    right: [-0.16, 1.17],
  },
  cavaleiroMorte: {
    pose: {
      r: [0.17, 0.79, 0.032, 1.53],
      l: [0.38, -0.73, -0.09, 1.49],
      s: [0.04, 0.09, 0],
      p: 0.1,
      b: 0.1,
    },
    right: [-0.05, 1.44, true],
  },
  samurai: {
    pose: { r: low, l: free, s: silver, b: 0.48, p: 0.14, o: relaxed },
    right: [-0.47, 1.35, true],
  },
  ninja: {
    pose: {
      r: low,
      l: [0.05, 0.12, 0.31, 0.31],
      b: 0.34,
      c: 0.34,
      s: [0.05, 0.31, 0],
      g: [0.17, -0.07],
      p: 0.13,
    },
    right: [-0.43, 1.4, true],
    left: [0.48, -1.4, true],
  },
  ladino: {
    pose: {
      r: [0.07, -0.14, -0.27, 0.26],
      l: [0.08, 0.18, 0.24, 0.22],
      s: [0.09, 0.19, 0.02],
      p: 0.14,
      g: [0.12, -0.04],
      b: 0.35,
      c: 0.36,
    },
    right: [-0.28, 1.32, true],
    left: [0.26, -1.32, true],
  },
  monge: {
    pose: {
      r: [0.68, 0.5, -0.1, 1.38],
      l: [0.18, 0.06, 0.32, 0.48],
      s: [0.02, 0.37, 0],
      p: 0.19,
      g: [0.19, -0.08],
      o: [0.91, 0],
    },
  },
  lanceiro: {
    pose: { r: rod, l: free, s: silver, o: relaxed, b: 3.04, p: 0.14 },
    right: [0.025, 1.42],
  },
  duelista: {
    pose: {
      r: [0.12, -0.14, -0.34, 0.34],
      l: [-0.05, 0.15, 0.32, 0.72],
      s: [-0.025, 0.33, -0.02],
      o: relaxed,
      b: 0.31,
      p: 0.13,
    },
    right: [-0.585, 1.4, true],
  },
  gladiador: {
    pose: {
      r: [0.28, -0.18, -0.25, 1.22],
      l: [0.06, 0.24, 0.22, 0.41],
      s: silver,
      p: 0.11,
      b: 3.11,
    },
    right: [0.005, 1.27],
  },
  arqueiro: {
    pose: {
      r: [0.07, -0.05, -0.19, 0.29],
      l: [0.24, 0.27, 0.16, 1.28],
      s: [0.035, -0.29, 0.01],
      c: 3.11,
      p: 0.09,
      o: [0.62, 0],
    },
    left: [0.09, 1.41],
  },
  pistoleiro: {
    pose: { r: low, l: [0.13, 0.24, 0.25, 0.43], s: silver, b: 0.43, c: 0.51, p: 0.09 },
    right: [-0.36, -1.34, true],
    left: [0.39, 1.38, true],
  },
  engenheiro: {
    pose: { r: [0.34, -0.32, -0.25, 1.35], l: free, s: silver, b: 3.02, p: 0.09, o: relaxed },
    right: [-0.09, 1.36],
  },
  domador: {
    pose: { r: low, l: free, b: 0.52, s: silver, p: 0.11, o: relaxed },
    right: [-0.39, 1.27, true],
  },
  piromante: { pose: { r: rod, l: free, s: silver, o: relaxed, b: 3.12 }, right: [0.037, 1.27] },
  criomante: {
    pose: { r: [0.22, -0.22, -0.15, 1.32], l: free, s: silver, o: relaxed, b: 3.06 },
    right: [-0.074, 1.41],
  },
  eletromante: {
    pose: { r: rod, l: sphere, s: [0.035, 0.04, 0], b: 3.1, o: relaxed },
    right: [0.056, 1.34],
  },
  arcanista: {
    pose: {
      r: [0.45, -0.23, -0.31, 1.81],
      l: [0.25, 0.14, 0.12, 1.34],
      s: [0.03, 0.13, 0],
      b: 2.94,
      o: relaxed,
    },
    right: [-0.28, 1.22],
  },
  necromante: { pose: { r: rod, l: sphere, s: silver, b: 3.12, o: relaxed }, right: [0.04, 1.44] },
  bruxo: {
    pose: { r: low, l: [0.18, -0.16, 0.14, 1.23], s: silver, b: 0.67, o: [0, 0.33] },
    right: [-0.37, -1.4, true],
  },
  hemomante: {
    pose: { r: low, l: sphere, s: silver, b: 0.33, o: relaxed },
    right: [-0.23, 1.34, true],
  },
  druida: { pose: { r: rod, l: free, s: silver, b: 3.1, o: relaxed }, right: [0.016, 1.19] },
  xama: { pose: { r: high, l: free, s: silver, b: 3.02, o: relaxed }, right: [-0.075, 1.28] },
  sacerdote: {
    pose: { r: high, l: [0.26, -0.23, 0.11, 1.34], s: silver, b: 3.03, o: [0, 0.36] },
    right: [-0.11, 1.16],
  },
  bardo: {
    pose: {
      r: [0.18, 0.61, -0.13, 1.32],
      l: [0.41, 0.04, 0.13, 1.65],
      s: [0.03, -0.06, 0.03],
      o: [0.62, 0.3],
    },
  },
  ceifador: {
    pose: { r: [0.32, -0.3, -0.21, 1.35], l: free, s: [0.045, 0.14, 0], b: 3.1, o: relaxed },
    right: [0.062, 1.36],
  },
  runico: {
    pose: { r: high, l: free, s: silver, b: 3.08, p: 0.13, o: relaxed },
    right: [0.21, 1.26],
  },
  alquimista: {
    pose: {
      r: [1.15, -0.24, -0.27, 1.81],
      l: [0.1, -0.34, 0.21, 0.83],
      s: [0.02, 0.13, 0.04],
      h: [-0.06, -0.38],
      b: 3.12,
      o: [0, 0.7],
    },
    right: [0.04, 0.92],
  },
  cronomante: { pose: { r: rod, l: sphere, s: silver, b: 3.13, o: relaxed }, right: [-0.05, 1.18] },
};

const basis = new THREE.Quaternion(),
  q = new THREE.Quaternion(),
  rot = new THREE.Euler();
// Rotate only the prop at its socket. Never move the hand to point the weapon.
// The regular attack animation takes over continuously at the beginning of a clip.
export function present(
  part: THREE.Group,
  shoulder: THREE.Bone,
  elbow: THREE.Bone,
  wrist: THREE.Bone,
  dir: DisplayPose["right"],
  amount: number,
) {
  if (!dir || amount <= 0) return;
  const [lean, roll, down] = dir;
  basis.copy(shoulder.quaternion).multiply(elbow.quaternion).multiply(wrist.quaternion).invert();
  q.setFromEuler(rot.set(down ? Math.PI - 0.2 : 0.03, roll, down ? lean : -lean, "ZXY"));
  part.quaternion.slerp(basis.multiply(q), amount);
}
