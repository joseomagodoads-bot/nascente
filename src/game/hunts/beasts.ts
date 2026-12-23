import type { Group } from "three";
import { joint, loft, oval, panel, sides, sweep, tint, type Point } from "./sculpt.ts";
import type { CreatureRig } from "./creatures";

const tusk = 0xffe3ac;
const ink = 0x201820;

export function wings(rig: CreatureRig, root: Group, color: number, accent: number) {
  const angel = rig.kind === "celestial";
  const dragon = rig.kind === "dragao";
  for (const s of sides) {
    const wing = joint(
      root,
      s * (dragon ? 0.24 : 0.133),
      dragon ? 1.02 : 1.324,
      dragon ? 0.23 : -0.095,
    );
    rig.wings.push(wing);
    const size = dragon ? 1.22 : angel ? 0.95 : 0.78;
    wing.scale.set(s * size, size, size);
    if (angel) {
      sweep(wing, accent, [
        [0, 0, 0, 0.071],
        [0.23, 0.23, -0.096, 0.074],
        [0.55, 0.39, -0.176, 0.048],
        [0.94, 0.55, -0.27, 0.004],
      ]);
      for (let i = 0; i < 11; i++) {
        const f = i / 10;
        const x = 0.83 - f * 0.52,
          y = 0.49 - f * 0.27;
        sweep(wing, tint(color, 1.25 - i * 0.039), [
          [0.11 + 0.21 * (1 - f), 0.21 - f * 0.17, -0.09, 0.046],
          [x * 0.8, y - f * 0.26, -0.2, 0.089, 0.034],
          [x + 0.164, y - f * 0.69, -0.34, 0.064, 0.029],
          [x + 0.28 - f * 0.24, y + 0.17 - f * 0.99, -0.43, 0.001],
        ]);
        sweep(wing, i % 3 === 0 ? accent : color, [
          [0.08, 0, -0.056, 0.039],
          [x * 0.68, y - f * 0.22, -0.114, 0.069, 0.025],
          [x * 0.91, y - f * 0.42, -0.174, 0.002],
        ]);
      }
      continue;
    }
    const elbow: Point = [0.41, 0.34, -0.16],
      hook: Point = [0.7, 0.64, -0.19];
    sweep(wing, color, [
      [0, 0, 0, 0.084],
      [...elbow, 0.065],
      [...hook, 0.052],
      [0.731, 0.768, -0.134, 0.002],
    ]);
    const rays: Point[] = [
      [1.29, 0.36, -0.4],
      [1.21, -0.08, -0.65],
      [0.941, -0.23, -0.853],
      [0.566, -0.343, -0.95],
      [0.04, -0.27, -0.52],
    ];
    rays.forEach(([x, y, z], i) => {
      sweep(wing, color, [
        [...hook, 0.035],
        [(x + 0.7) / 2, (y + 0.64) / 2 + 0.072, (z - 0.19) / 2, 0.028],
        [x, y, z, 0.003],
      ]);
      if (i === 0) return;
      const [px, py, pz] = rays[i - 1];
      const fold: Point = [(px + x) / 2 - 0.036, (py + y) / 2 + 0.126, (pz + z) / 2 + 0.051];
      panel(wing, tint(accent, 0.45 + i * 0.074), [
        [hook, rays[i - 1]],
        [[0.665, 0.573, -0.25], fold],
        [hook, rays[i]],
      ]);
    });
    panel(wing, tint(accent, 0.54), [
      [[0, 0, 0], elbow],
      [rays[4], hook],
    ]);
  }
}

export function beast(root: Group, rig: CreatureRig, color: number, accent: number) {
  const dragon = rig.kind === "dragao";
  const cursed = rig.kind === "loboDemon";
  const underside = dragon ? 0xe19857 : cursed ? 0x9e4230 : tint(color, 1.94);
  const dark = tint(color, 0.39);
  const y = dragon ? 0.83 : 0.636;
  const width = dragon ? 0.324 : 0.194;
  const span = dragon ? 0.456 : 0.334;
  // Rib cage, tucked abdomen and haunches are one continuous surface along +Z.
  sweep(
    root,
    color,
    [
      [0, y, -span - 0.174, 0.065],
      [0, y, -span, width, 0.22],
      [0, y + 0.05, -span * 0.46, width * 0.83, 0.175],
      [0, y, 0.12, width, dragon ? 0.34 : 0.217],
      [0, y, span, width * 1.09, dragon ? 0.347 : 0.26],
      [0, y + 0.056, span + 0.17, width * 0.63, 0.161],
    ],
    "matte",
    16,
  );
  const tail = joint(root, 0, y + 0.067, -span - 0.06);
  rig.tail = tail;
  if (dragon) {
    sweep(
      tail,
      color,
      [
        [0, 0, 0, 0.217],
        [0.083, -0.094, -0.326, 0.173],
        [0.223, -0.28, -0.74, 0.122],
        [0.248, -0.334, -1.062, 0.08],
        [0.088, -0.292, -1.472, 0.001],
      ],
      "matte",
      12,
    );
    for (let i = 0; i < 8; i++) {
      const z = -0.094 - i * 0.148,
        x = 0.246 * Math.sin(i * 0.301 + 0.071),
        y = 0.155 - i * 0.063;
      sweep(
        tail,
        accent,
        [
          [x, y - 0.06, z, 0.054 - i * 0.004],
          [x, y + 0.056, z - 0.041, 0.029 - i * 0.002],
          [x, y + 0.12, z - 0.12, 0.002],
        ],
        "matte",
        6,
      );
    }
    wings(rig, root, color, accent);
  } else {
    sweep(tail, dark, [
      [0, 0, 0, 0.059],
      [0, -0.053, -0.196, 0.083],
      [0, -0.22, -0.361, 0.093],
      [0, -0.362, -0.477, 0.043],
      [0, -0.398, -0.588, 0.002],
    ]);
  }
  const neck = joint(root, 0, y + 0.034, span);
  rig.head = neck;
  const h = dragon ? 0.474 : 0.186,
    f = dragon ? 0.438 : 0.215;
  sweep(
    neck,
    color,
    [
      [0, -0.04, 0, width * 0.94],
      [0, h * 0.6, f * 0.38, width * 0.85],
      [0, h, f, 0.154],
    ],
    "matte",
    14,
  );
  sweep(neck, underside, [
    [0, -0.175, 0.09, 0.109],
    [0, h * 0.45, f * 0.86, 0.121],
    [0, h - 0.04, f + 0.086, 0.098],
  ]);
  if (dragon) {
    for (let i = 0; i < 6; i++) {
      const k = i / 6;
      oval(
        neck,
        tint(underside, 0.68 + 0.038 * i),
        [0, 0.011 + k * 0.403, 0.289 + k * 0.325],
        [0.147 - k * 0.052, 0.068, 0.075],
        "matte",
        0,
        0.66,
      );
      for (const s of sides)
        sweep(
          neck,
          color,
          [
            [s * 0.112, 0.094 + k * 0.365, 0.02 + k * 0.316, 0.053],
            [s * 0.194, 0.159 + k * 0.376, -0.021 + k * 0.342, 0.04],
            [s * 0.246, 0.204 + k * 0.396, -0.15 + k * 0.351, 0.002],
          ],
          "matte",
          6,
        );
    }
  }
  for (let i = 0; i < 7; i++) {
    const z = span - i * span * 0.32,
      r = dragon || cursed ? 0.182 : 0.075;
    const base = y + (dragon ? 0.237 : 0.177) + 0.031 * Math.sin(i * 1.22);
    sweep(
      root,
      dragon || cursed ? accent : dark,
      [
        [0, base, z, 0.067],
        [0, base + r * 0.57, z - 0.034, 0.044],
        [0, base + r, z - 0.14, 0.001],
      ],
      cursed ? "light" : "matte",
      6,
    );
  }
  const skull = joint(neck, 0, h, f);
  const muzzle = dragon ? 0.415 : 0.289;
  oval(skull, color, [0, 0, 0.026], [0.171, 0.163, 0.176]);
  sweep(
    skull,
    color,
    [
      [0, 0.025, 0.088, 0.134, 0.109],
      [0, -0.022, muzzle * 0.63, 0.1, 0.072],
      [0, -0.045, muzzle, 0.075, 0.056],
    ],
    "matte",
    12,
  );
  oval(skull, ink, [0, -0.094, muzzle * 0.65], [0.096, 0.035, muzzle * 0.39]);
  sweep(skull, underside, [
    [0, -0.106, 0.077, 0.112, 0.055],
    [0, -0.139, muzzle * 0.68, 0.083, 0.038],
    [0, -0.117, muzzle - 0.013, 0.058, 0.023],
  ]);
  oval(skull, ink, [0, -0.034, muzzle], [0.071, 0.045, 0.04]);
  for (const s of sides) {
    if (!dragon) {
      for (let i = 0; i < 5; i++) {
        const z = span - i * 0.107;
        sweep(
          root,
          i % 2 ? color : tint(color, 1.28),
          [
            [s * 0.096, y + 0.124, z, 0.06],
            [s * 0.143, y + 0.171, z - 0.054, 0.037],
            [s * 0.179, y + 0.16, z - 0.148, 0.001],
          ],
          "matte",
          6,
        );
      }
    }
    oval(skull, ink, [s * 0.104, 0.035, 0.142], [0.051, 0.028, 0.024], "matte", s * 0.34);
    oval(
      skull,
      cursed || dragon ? accent : 0xf3bb59,
      [s * 0.102, 0.033, 0.162],
      [0.024, 0.013, 0.01],
      "light",
      s * 0.38,
    );
    oval(skull, ink, [s * 0.102, 0.033, 0.172], [0.005, 0.013, 0.003]);
    for (let i = 0; i < 3; i++) {
      const z = muzzle - 0.047 - i * 0.043;
      sweep(
        skull,
        tusk,
        [
          [s * 0.077, -0.069, z, 0.013],
          [s * 0.078, -0.143 + i * 0.012, z + 0.004, 0.001],
        ],
        "matte",
        5,
      );
      sweep(skull, i % 2 ? dark : color, [
        [s * 0.103, 0.058 - i * 0.042, 0.03, 0.067],
        [s * 0.159, 0.02 - i * 0.041, -0.044, 0.05],
        [s * 0.219, -0.023 - i * 0.076, -0.143, 0.002],
      ]);
    }
    if (!dragon) {
      sweep(skull, dark, [
        [s * 0.096, 0.098, -0.039, 0.082],
        [s * 0.135, 0.19, -0.067, 0.055],
        [s * 0.171, 0.291, -0.09, 0.002],
      ]);
      panel(skull, underside, [
        [
          [s * 0.07, 0.122, 0.022],
          [s * 0.187, 0.121, 0.007],
        ],
        [
          [s * 0.158, 0.231, -0.03],
          [s * 0.164, 0.234, -0.034],
        ],
      ]);
    }
    if (cursed || dragon)
      sweep(
        skull,
        dragon ? tusk : accent,
        [
          [s * 0.09, 0.105, 0.034, 0.061],
          [s * 0.152, 0.197, -0.076, 0.049],
          [s * 0.211, 0.243, -0.218, 0.031],
          [s * 0.214, 0.346, -0.329, 0.002],
        ],
        "steel",
      );
    for (const front of [true, false]) {
      const limb = joint(root, s * width * 0.84, y, front ? span : -span);
      const knee = joint(limb, 0, -y * 0.53, front ? -0.052 : 0.104);
      const r = dragon ? 0.147 : front ? 0.085 : 0.108;
      rig.legs.push({ limb, knee, side: front ? s : -s });
      sweep(limb, color, [
        [0, 0.132, 0, r * 0.74],
        [0, 0, 0, r * 1.15],
        [0, -y * 0.26, 0, r],
        [0, -y * 0.53, knee.position.z, r * 0.6],
      ]);
      const z = front ? 0.048 : -0.146;
      sweep(knee, color, [
        [0, 0, 0, r * 0.62],
        [0, -y * 0.22, z - 0.048, r * 0.54],
        [0, 0.068 - y * 0.47, z, r * 0.42],
      ]);
      oval(knee, dark, [0, 0.053 - y * 0.47, z + 0.025], [r * 0.92, 0.052, r * 1.22]);
      for (let i = -1; i <= 1; i++) {
        const x = i * r * 0.49;
        oval(knee, underside, [x, 0.033 - y * 0.47, z + r], [r * 0.3, 0.032, 0.051]);
        if (dragon || cursed)
          sweep(
            knee,
            tusk,
            [
              [x, 0.037 - y * 0.47, z + r, 0.021],
              [x, 0.009 - y * 0.47, z + r + 0.1, 0.001],
            ],
            "matte",
            5,
          );
      }
    }
  }
}

export function devourer(root: Group, rig: CreatureRig, leaves: number, accent: number) {
  const bark = 0x63402b;
  loft(root, bark, [
    [0.21, 0.36, 0.28],
    [0.55, 0.314, 0.25],
    [0.86, 0.27, 0.276],
    [1.29, 0.358, 0.306],
    [1.64, 0.29, 0.268],
    [1.92, 0.18, 0.203],
  ]);
  oval(root, accent, [0, 0.922, 0.266], [0.242, 0.195, 0.054]);
  oval(root, ink, [0, 0.922, 0.294], [0.213, 0.153, 0.042]);
  for (let i = -3; i <= 3; i++) {
    for (const s of sides)
      sweep(
        root,
        tusk,
        [
          [i * 0.053, 0.922 + s * (0.151 - 0.007 * i * i), 0.324, 0.026],
          [i * 0.049, 0.922 + s * (0.049 + 0.017 * (i % 2)), 0.34, 0.001],
        ],
        "matte",
        5,
      );
  }
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6,
      x = Math.cos(a),
      z = Math.sin(a);
    if (z < 0.68)
      sweep(root, tint(bark, i % 2 ? 0.53 : 1.48), [
        [x * 0.364, 0.254, z * 0.289, 0.072],
        [x * 0.254, 0.84, z * 0.252, 0.049],
        [x * 0.345, 1.22, z * 0.289, 0.048],
        [x * 0.255, 1.704, z * 0.21, 0.033],
      ]);
    const h = 1.87 + 0.178 * Math.sin(i * 2.8);
    sweep(root, bark, [
      [0, 1.48, 0, 0.122],
      [x * 0.417, 1.72, z * 0.427, 0.064],
      [x * 0.702, h, z * 0.669, 0.012],
    ]);
    oval(root, tint(leaves, 0.76 + 0.22 * (i % 4)), [x * 0.47, h, z * 0.45], [0.367, 0.343, 0.323]);
    for (let j = 0; j < 3; j++)
      sweep(
        root,
        tint(leaves, 1.61),
        [
          [x * 0.463, h, z * 0.464, 0.063],
          [x * 0.732, h - 0.023 * j, z * 0.711, 0.112],
          [x * (0.86 + j * 0.032), h - 0.24 + j * 0.14, z * 0.86, 0.001],
        ],
        "matte",
        5,
      );
  }
  oval(root, tint(leaves, 1.34), [0, 2.165, 0], [0.564, 0.41, 0.571]);
  for (const s of sides) {
    oval(root, ink, [s * 0.142, 1.273, 0.278], [0.114, 0.062, 0.039], "matte", s * 0.4);
    oval(root, 0xff9a36, [s * 0.142, 1.27, 0.311], [0.061, 0.027, 0.018], "light", s * 0.4);
    sweep(root, bark, [
      [0, 1.31, 0.32, 0.04],
      [s * 0.192, 1.408, 0.29, 0.067],
      [s * 0.328, 1.444, 0.177, 0.019],
    ]);
    const limb = joint(root, s * 0.2, 0.49);
    rig.legs.push({ limb, side: s });
    sweep(limb, bark, [
      [0, 0, 0, 0.169],
      [s * 0.065, -0.334, 0, 0.149],
      [s * 0.092, -0.442, 0, 0.106, 0.068],
    ]);
    const branch = joint(root, s * 0.29, 1.391);
    rig.arms.push(branch);
    sweep(branch, bark, [
      [0, 0, 0, 0.125],
      [s * 0.359, -0.283, -0.083, 0.114],
      [s * 0.469, -0.659, 0.189, 0.087],
    ]);
    for (let i = -1; i <= 1; i++) {
      sweep(limb, bark, [
        [s * 0.068, -0.323, 0, 0.092],
        [s * 0.073 + i * 0.108, -0.399, 0.173, 0.074],
        [s * 0.079 + i * 0.184, -0.482, 0.391, 0.007],
      ]);
      sweep(branch, bark, [
        [s * 0.467, -0.658, 0.19, 0.057],
        [s * (0.463 + i * 0.107), -0.838, 0.268, 0.048],
        [s * (0.428 + i * 0.114), -0.895, 0.419, 0.003],
      ]);
    }
  }
}
