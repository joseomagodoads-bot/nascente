import * as THREE from "three";
import type { MonsterKind } from "./rules.ts";
import { assemble, joint, loft, oval, sides, sweep, tint } from "./sculpt.ts";
import { beast, devourer } from "./beasts.ts";
import { humanoid } from "./humanoids.ts";
import { regionalModel } from "./regional.ts";

export type CreatureRig = {
  kind: MonsterKind;
  root: THREE.Group;
  head?: THREE.Group;
  tail?: THREE.Group;
  signal?: THREE.Group;
  shell?: THREE.Group;
  legs: { limb: THREE.Group; knee?: THREE.Group; side: number }[];
  arms: THREE.Group[];
  wings: THREE.Group[];
  materials: THREE.MeshStandardMaterial[];
  moving: boolean;
  stride: number;
  strike: number;
  secondary?: (time: number, stride: number, strike: number) => void;
};

function slime(root: THREE.Group, color: number, accent: number) {
  loft(
    root,
    color,
    [
      [0.006, 0.49, 0.468],
      [0.066, 0.626, 0.551],
      [0.193, 0.631, 0.576],
      [0.49, 0.546, 0.5, -0.018],
      [0.733, 0.404, 0.376, -0.064, 0.041],
      [0.868, 0.254, 0.225, -0.088, 0.074],
      [0.937, 0.053, 0.045, -0.088, 0.101],
    ],
    "gel",
    24,
  );
  oval(root, tint(color, 0.41), [0, 0.307, 0], [0.354, 0.286, 0.337]);
  oval(root, accent, [-0.07, 0.431, 0.174], [0.145, 0.141, 0.129], "light");
  for (let i = 0; i < 15; i++) {
    const a = i * 2.4,
      r = 0.017 + (i % 4) * 0.009;
    oval(
      root,
      accent,
      [0.371 * Math.cos(a), 0.149 + 0.083 * (i % 7), 0.349 * Math.sin(a)],
      [r, r, r],
      "gel",
    );
  }
  for (const s of sides) {
    oval(root, 0x192116, [s * 0.183, 0.488, 0.422], [0.079, 0.098, 0.053]);
    oval(root, accent, [s * 0.178, 0.495, 0.471], [0.027, 0.054, 0.019], "light");
    oval(root, 0xffffff, [s * 0.162, 0.539, 0.466], [0.012, 0.014, 0.009]);
  }
}

function phantom(root: THREE.Group, rig: CreatureRig, color: number, accent: number) {
  loft(
    root,
    accent,
    [
      [0.21, 0.053, 0.063, -0.13],
      [0.551, 0.142, 0.134, -0.134],
      [0.886, 0.241, 0.192, -0.041],
      [1.273, 0.31, 0.211],
      [1.362, 0.134, 0.132],
    ],
    "mist",
  );
  for (let i = 0; i < 11; i++) {
    const a = (i * Math.PI * 2) / 11,
      x = Math.cos(a),
      z = Math.sin(a);
    sweep(
      root,
      color,
      [
        [x * 0.227, 1.29, z * 0.154, 0.095],
        [x * 0.198, 0.91, z * 0.15 - 0.036, 0.073],
        [x * 0.191, 0.529, z * 0.129 - 0.102, 0.048],
        [x * 0.247, 0.124 + (i % 4) * 0.069, z * 0.168 - 0.27, 0.002],
      ],
      "mist",
      6,
    );
  }
  const head = joint(root, 0, 1.402, 0.054);
  rig.head = head;
  oval(head, 0x171e29, [0, 0, 0.068], [0.151, 0.183, 0.089]);
  oval(head, accent, [0, 0.04, -0.071], [0.238, 0.247, 0.196], "mist");
  sweep(
    head,
    color,
    [
      [-0.264, -0.224, 0, 0.092],
      [-0.193, 0.032, 0.088, 0.063],
      [-0.125, 0.161, 0.095, 0.065],
      [0, 0.224, 0.076, 0.069],
      [0.125, 0.161, 0.095, 0.065],
      [0.193, 0.032, 0.088, 0.063],
      [0.264, -0.224, 0, 0.092],
    ],
    "mist",
    12,
  );
  for (const s of sides) {
    oval(head, 0x9fe9ff, [s * 0.067, 0.015, 0.149], [0.03, 0.012, 0.009], "light", s * 0.26);
    const arm = joint(root, s * 0.229, 1.23);
    rig.arms.push(arm);
    sweep(
      arm,
      accent,
      [
        [0, 0, 0, 0.128],
        [s * 0.141, -0.331, 0.047, 0.081],
        [s * 0.201, -0.573, 0.126, 0.149],
      ],
      "mist",
    );
    for (let i = -1; i < 3; i++) {
      const x = s * (0.182 + i * 0.027);
      sweep(arm, color, [
        [s * 0.2, -0.524, 0.126, 0.025],
        [x, -0.656, 0.141, 0.017],
        [x, -0.733, 0.207, 0.003],
      ]);
    }
  }
}

export function makeCreature(kind: MonsterKind, color: number, accent: number) {
  const group = new THREE.Group();
  const root = joint(group);
  const rig: CreatureRig = {
    kind,
    root,
    legs: [],
    arms: [],
    wings: [],
    materials: [],
    moving: false,
    stride: 0,
    strike: 0,
  };
  switch (kind) {
    case "lobo":
    case "loboDemon":
    case "dragao":
      beast(root, rig, color, accent);
      break;
    case "arvore":
      devourer(root, rig, color, accent);
      break;
    case "slime":
      slime(root, color, accent);
      break;
    case "fantasma":
      phantom(root, rig, color, accent);
      break;
    case "bandido":
    case "armadura":
    case "esqueleto":
    case "demonio":
    case "celestial":
    case "zumbi":
      humanoid(root, rig, kind, color, accent);
      break;
    default:
      regionalModel(root, rig, color, accent);
  }
  rig.materials = assemble(group);
  const crown = new THREE.Box3().setFromObject(group, true).max.y + 0.075;
  return { group, rig, crown };
}

export function poseCreature(
  rig: CreatureRig,
  time: number,
  dt: number,
  alive: boolean,
  hurt: boolean,
) {
  const { kind, root, arms, head, tail, legs, wings } = rig;
  const breath = Math.sin(time * 2.93);
  rig.stride += ((alive && rig.moving ? 1 : 0) - rig.stride) * (1 - Math.exp(-dt * 10));
  rig.strike = Math.max(0, rig.strike - dt * 2.8);
  const strike = Math.sin(Math.PI * rig.strike);
  const beat = time * (kind === "arvore" ? 4 : legs.length === 4 ? 11 : 7.5);
  const step = Math.sin(beat) * rig.stride;
  const shamble = kind === "zumbi";
  for (const { limb, knee, side } of legs) {
    const bend = Math.max(0, Math.cos(beat) * side) * rig.stride * 0.58;
    limb.rotation.x = -side * step * 0.419 - bend * 0.46;
    if (knee) knee.rotation.x = bend;
  }
  root.position.y = -Math.abs(step) * 0.037;
  if (kind === "slime") {
    const s = 1 + 0.073 * Math.sin(time * 4.5) - 0.167 * strike;
    root.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s));
    root.position.y = Math.abs(step) * 0.126;
  } else if (kind === "fantasma") root.position.y = 0.077 * breath;
  else root.scale.y = 1 + breath * 0.006;
  if (head) {
    head.rotation.x = breath * 0.036 + strike * 0.278 + (shamble ? 0.218 : 0);
    head.rotation.z = shamble ? 0.235 + step * 0.126 : 0;
  }
  if (tail) tail.rotation.y = Math.sin(time * 3.7) * 0.263 + step * 0.146;
  arms.forEach((arm, i) => {
    const side = i === 0 ? -1 : 1;
    const guard = shamble ? -1.018 : kind === "esqueleto" ? -0.96 : -0.126;
    const swing =
      kind === "viuvaLago" || kind === "oleiro"
        ? 0.35
        : kind === "armadura" || kind === "bandido"
          ? 0.58
          : 1.01;
    arm.rotation.x =
      guard + step * side * 0.24 - (i === 1 ? swing : 0.38) * strike + breath * 0.045;
    arm.rotation.z = side * (0.112 + breath * 0.036);
  });
  wings.forEach((wing, i) => {
    wing.rotation.z = (i === 0 ? -1 : 1) * (breath * 0.112 - 0.21 * strike);
    wing.rotation.y = (i === 0 ? -1 : 1) * (0.128 + Math.cos(time * 2.93) * 0.095);
  });
  rig.secondary?.(time, rig.stride, strike);
  for (const material of rig.materials) material.emissive.setHex(hurt ? 0xf3ead7 : 0);
}
