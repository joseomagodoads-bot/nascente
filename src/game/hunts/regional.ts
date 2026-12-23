import type { Group } from "three";
import { joint, loft, oval, sides, sweep, panel, halo } from "./sculpt.ts";
import { beast } from "./beasts.ts";
import { humanoid } from "./humanoids.ts";
import type { CreatureRig } from "./creatures";

const black = 0x1e2023;
export function regionalModel(root: Group, rig: CreatureRig, c: number, a: number) {
  const k = rig.kind;
  if (k === "fornalha" || k === "galhardo" || k === "cabra") {
    if (k === "fornalha") rig.kind = "dragao";
    beast(root, rig, c, a);
    rig.kind = k;
    if (k === "fornalha") {
      rig.signal = joint(root, 0, 0.83, 0.68);
      oval(rig.signal, a, [0, 0, 0], [0.18, 0.21, 0.09], "light");
    } else {
      for (const s of sides) {
        const neck = rig.head!;
        sweep(
          neck,
          a,
          [
            [s * 0.08, 0.29, 0.24, 0.043],
            [s * 0.23, 0.52, 0.14, 0.042],
            [s * 0.37, 0.68, -0.02, 0.027],
            [s * 0.28, 0.8, -0.18, 0.002],
          ],
          "steel",
        );
        if (k === "galhardo")
          for (let i = 0; i < 3; i++)
            sweep(neck, a, [
              [s * (0.16 + i * 0.08), 0.43 + 0.091 * i, 0.17 - 0.067 * i, 0.028],
              [s * (0.24 + i * 0.115), 0.61 + 0.1 * i, 0.22 - 0.07 * i, 0.017],
              [s * (0.25 + i * 0.12), 0.72 + i * 0.1, 0.24 - 0.05 * i, 0.002],
            ]);
      }
    }
    return;
  }
  if (
    k === "novico" ||
    k === "sacristao" ||
    k === "oleiro" ||
    k === "vigia" ||
    k === "colecionador" ||
    k === "viuvaLago"
  ) {
    const bell = k === "sacristao" || k === "novico",
      shade = k === "vigia" || k === "colecionador";
    humanoid(root, rig, shade ? "bandido" : "armadura", c, a);
    const signal = joint(rig.arms[shade ? 1 : 0], 0, -0.47, shade ? 0.16 : 0.367);
    rig.signal = signal;
    if (bell) {
      loft(
        signal,
        a,
        [
          [-0.13, 0.127, 0.127],
          [-0.094, 0.116, 0.116],
          [0.039, 0.079, 0.079],
          [0.117, 0.038, 0.038],
        ],
        "steel",
      );
      oval(signal, a, [0, -0.14, 0], [0.054, 0.054, 0.054], "light");
      if (k === "sacristao") {
        halo(rig.head!, a, 0.236, 0.212, 0.013);
        for (const s of sides)
          for (let i = 0; i < 3; i++)
            sweep(root, c, [
              [s * (0.073 + i * 0.066), 1.239, -0.083, 0.072],
              [s * (0.08 + i * 0.091), 0.81, -0.234, 0.097],
              [s * (0.085 + i * 0.108), 0.181 + i * 0.078, -0.344, 0.051],
            ]);
      }
    } else {
      oval(signal, a, [0, 0, 0], [0.073, 0.099, 0.075], "light");
      if (k === "viuvaLago" || k === "oleiro")
        sweep(
          rig.arms[1],
          a,
          [
            [0, -0.669, -0.312, 0.022],
            [0, -0.592, 0.902, 0.024],
            [0, -0.565, 1.18, 0.001],
          ],
          "steel",
        );
      if (k === "oleiro")
        loft(rig.head!, black, [
          [-0.048, 0.15, 0.192],
          [0.061, 0.15, 0.192],
        ]);
    }
    return;
  }
  const frog = k === "ra" || k === "avo",
    ray = k === "arraia",
    bug = k === "besouro";
  const head = joint(root, 0, frog ? 0.475 : 0.352, ray ? 0.231 : 0.374);
  rig.head = head;
  oval(root, c, [0, 0.335, 0], [0.433, ray ? 0.162 : 0.326, 0.597]);
  oval(head, c, [0, 0, 0], [frog ? 0.465 : 0.269, 0.211, 0.246]);
  rig.signal = joint(head, 0, -0.106, 0.162);
  oval(rig.signal, a, [0, 0, 0], [0.195, 0.119, 0.124], "steel");
  for (const s of sides) {
    oval(head, black, [s * 0.177, 0.125, 0.142], [0.089, 0.097, 0.08]);
    oval(head, a, [s * 0.179, 0.13, 0.204], [0.041, 0.05, 0.032], "light");
    if (ray) {
      panel(root, c, [
        [
          [s * 0.13, 0.328, 0.489],
          [s * 0.13, 0.31, -0.541],
        ],
        [
          [s * 0.64, 0.285, 0.193],
          [s * 0.64, 0.272, -0.359],
        ],
        [
          [s * 1.04, 0.426, 0],
          [s * 1.04, 0.408, -0.154],
        ],
      ]);
      sweep(root, a, [
        [s * 0.123, 0.019, 0.139, 0.019],
        [s * 0.227, 0.301, 0.373, 0.031],
        [s * 1.046, 0.427, 0, 0.005],
      ]);
    } else if (frog || bug) {
      for (const f of bug ? [-1, 0, 1] : [-1, 1]) {
        const limb = joint(root, s * 0.275, 0.372, f * 0.344);
        rig.legs.push({ limb, side: s * (f === -1 ? -1 : 1) });
        sweep(limb, c, [
          [0, 0, 0, 0.106],
          [s * 0.24, 0.04, 0.09, bug ? 0.044 : 0.131],
          [s * 0.31, -0.303, 0.018, 0.052],
          [s * 0.33, -0.348, 0.183, 0.022],
        ]);
      }
      if (bug) oval(root, a, [s * 0.192, 0.517, -0.095], [0.224, 0.234, 0.516], "steel");
      if (frog)
        oval(head, black, [s * 0.126, -0.032, 0.231], [0.155, 0.023, 0.017], "matte", s * 0.135);
    } else {
      sweep(head, c, [
        [s * 0.123, 0.159, 0.074, 0.036],
        [s * 0.173, 0.425, 0.153, 0.023],
      ]);
      oval(head, a, [s * 0.173, 0.425, 0.153], [0.043, 0.043, 0.043], "light");
    }
  }
  if (ray) {
    rig.tail = joint(root, 0, 0.328, -0.373);
    sweep(rig.tail, a, [
      [0, 0, 0, 0.083],
      [0, -0.26, -0.731, 0.031],
      [0, -0.317, -1.146, 0.001],
    ]);
    sweep(root, a, [
      [0, 0.411, 0.1, 0.084],
      [0, 0.621, -0.14, 0.059],
      [0, 0.949, -0.398, 0.002],
    ]);
  }
  if (frog)
    for (const s of sides)
      sweep(head, a, [
        [s * 0.21, 0.154, 0.04, 0.077],
        [s * 0.291, 0.285, -0.083, 0.064],
        [s * 0.36, 0.455, -0.15, 0.003],
      ]);
  if (bug)
    sweep(head, a, [
      [0, 0.091, 0.169, 0.074],
      [0, 0.284, 0.319, 0.052],
      [0, 0.589, 0.377, 0.003],
    ]);
  if (k === "caramujo") {
    rig.shell = joint(root, 0, 0.613, -0.161);
    oval(rig.shell, c, [0, 0, 0], [0.422, 0.512, 0.496], "steel");
    for (const s of sides)
      for (let i = 0; i < 28; i++) {
        const r = 0.023 + 0.014 * i;
        oval(
          rig.shell,
          a,
          [s * (0.421 - r * r), Math.sin(i * 0.424) * r, Math.cos(i * 0.424) * r],
          [0.039, 0.055, 0.056],
          "light",
        );
      }
  }
}
