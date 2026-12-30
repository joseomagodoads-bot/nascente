import type { Group } from "three";
import { joint, loft, oval, sides, sweep, panel, halo, tint } from "./sculpt.ts";
import { beast } from "./beasts.ts";
import { humanoid } from "./humanoids.ts";
import type { CreatureRig } from "./creatures";

const black = 0x1e2023;
export function regionalModel(root: Group, rig: CreatureRig, c: number, a: number) {
  const k = rig.kind;
  switch (k) {
    case "besouro":
      return barkBeetle(root, rig, c, a);
    case "ra":
      return pitchFrog(root, rig, c, a);
    case "arraia":
      return sandRay(root, rig, c, a);
    case "cabra":
      return frostGoat(root, rig, c, a);
    case "novico":
    case "vigia":
      return sentry(root, rig, c, a);
    case "caramujo":
      return emberSnail(root, rig, c, a);
  }
  if (k === "fornalha" || k === "galhardo") {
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
  if (k === "sacristao" || k === "oleiro" || k === "colecionador" || k === "viuvaLago") {
    const bell = k === "sacristao",
      shade = k === "colecionador";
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
  // Modelo de reserva da Avó do Brejo.
  const head = joint(root, 0, 0.475, 0.374);
  rig.head = head;
  oval(root, c, [0, 0.335, 0], [0.433, 0.326, 0.597]);
  oval(head, c, [0, 0, 0], [0.465, 0.211, 0.246]);
  rig.signal = joint(head, 0, -0.106, 0.162);
  oval(rig.signal, a, [0, 0, 0], [0.195, 0.119, 0.124], "steel");
  for (const s of sides) {
    oval(head, black, [s * 0.177, 0.125, 0.142], [0.089, 0.097, 0.08]);
    oval(head, a, [s * 0.179, 0.13, 0.204], [0.041, 0.05, 0.032], "light");
    for (const f of [-1, 1]) {
      const limb = joint(root, s * 0.275, 0.372, f * 0.344);
      rig.legs.push({ limb, side: s * f });
      sweep(limb, c, [
        [0, 0, 0, 0.106],
        [s * 0.24, 0.04, 0.09, 0.131],
        [s * 0.31, -0.303, 0.018, 0.052],
        [s * 0.33, -0.348, 0.183, 0.022],
      ]);
    }
    oval(head, black, [s * 0.126, -0.032, 0.231], [0.155, 0.023, 0.017], "matte", s * 0.135);
  }
  for (const s of sides) {
    sweep(head, a, [
      [s * 0.21, 0.154, 0.04, 0.077],
      [s * 0.291, 0.285, -0.083, 0.064],
      [s * 0.36, 0.455, -0.15, 0.003],
    ]);
  }
}

const { sin, cos, PI } = Math;

function barkBeetle(root: Group, rig: CreatureRig, c: number, a: number) {
  const ink = tint(c, 0.34),
    edge = tint(c, 2.1);
  sweep(
    root,
    ink,
    [
      [0, 0.363, -0.648, 0.052],
      [0, 0.386, -0.474, 0.324, 0.231],
      [0, 0.407, -0.154, 0.39, 0.296],
      [0, 0.386, 0.191, 0.367, 0.237],
      [0, 0.394, 0.358, 0.196, 0.163],
    ],
    "steel",
    14,
  );
  const head = (rig.head = joint(root, 0, 0.39, 0.301));
  sweep(
    head,
    c,
    [
      [0, 0, -0.112, 0.201, 0.139],
      [0, 0.041, 0.059, 0.287, 0.213],
      [0, 0.014, 0.233, 0.196, 0.151],
      [0, -0.036, 0.301, 0.113, 0.066],
    ],
    "steel",
    12,
  );
  sweep(
    head,
    a,
    [
      [0, 0.034, 0.215, 0.113],
      [0, 0.126, 0.356, 0.072],
      [0, 0.289, 0.463, 0.048],
      [0, 0.431, 0.492, 0.029],
      [0, 0.502, 0.459, 0.003],
    ],
    "steel",
    9,
  );
  rig.signal = joint(head, 0, 0.144, 0.368);
  oval(rig.signal, a, [0, 0, 0], [0.065, 0.068, 0.064], "light");
  for (const s of sides) {
    sweep(
      root,
      edge,
      [
        [s * 0.046, 0.563, 0.328, 0.045],
        [s * 0.183, 0.67, 0.18, 0.076],
        [s * 0.314, 0.606, 0.067, 0.061],
        [s * 0.367, 0.469, 0.027, 0.016],
      ],
      "steel",
    );
    const shield = joint(root, 0, 0.521, 0.183);
    rig.wings.push(shield);
    sweep(
      shield,
      c,
      [
        [s * 0.141, 0.008, 0.129, 0.101, 0.081],
        [s * 0.165, 0.098, -0.056, 0.195, 0.155],
        [s * 0.198, 0.109, -0.317, 0.211, 0.179],
        [s * 0.159, 0.018, -0.621, 0.168, 0.128],
        [s * 0.072, -0.09, -0.823, 0.065, 0.037],
      ],
      "steel",
      12,
    );
    for (let i = 0; i < 3; i++) {
      sweep(
        shield,
        i === 0 ? a : edge,
        [
          [s * (0.052 + i * 0.073), 0.173, -0.037, 0.012],
          [s * (0.064 + i * 0.089), 0.309 - 0.03 * Math.abs(i - 1), -0.294, 0.019],
          [s * (0.048 + i * 0.076), 0.157, -0.547, 0.017],
          [s * (0.062 + i * 0.024), -0.023, -0.776, 0.005],
        ],
        "steel",
        5,
      );
    }
    oval(head, ink, [s * 0.197, 0.065, 0.197], [0.086, 0.088, 0.067], "steel");
    oval(head, a, [s * 0.21, 0.079, 0.24], [0.048, 0.031, 0.027], "light");
    sweep(
      head,
      0xe5af69,
      [
        [s * 0.137, -0.052, 0.181, 0.057],
        [s * 0.199, -0.09, 0.31, 0.047],
        [s * 0.156, -0.076, 0.426, 0.033],
        [s * 0.054, -0.037, 0.434, 0.002],
      ],
      "steel",
    );
    sweep(
      head,
      a,
      [
        [s * 0.078, 0.299, 0.447, 0.002],
        [s * 0.046, 0.256, 0.434, 0.019],
        [0, 0.239, 0.427, 0.031],
      ],
      "steel",
      6,
    );
    for (let i = 0; i < 3; i++) {
      const z = i - 1;
      const limb = joint(root, s * 0.281, 0.356, z * 0.27 - 0.066);
      const knee = joint(limb, s * 0.257, 0.056, z * 0.184);
      rig.legs.push({ limb, knee, side: i === 1 ? -s : s });
      sweep(limb, c, [
        [0, 0, 0, 0.065],
        [s * 0.159, 0.07, z * 0.122, 0.052],
        [s * 0.257, 0.056, z * 0.184, 0.043],
      ]);
      sweep(
        knee,
        ink,
        [
          [0, 0.027, 0, 0.047],
          [s * 0.091, -0.114, z * 0.061, 0.038],
          [s * 0.114, -0.329, z * 0.082, 0.026],
          [s * 0.143, -0.391, z * 0.097, 0.021],
          [s * 0.23, -0.406, z * 0.113 + 0.058, 0.002],
        ],
        "matte",
        6,
      );
      sweep(
        knee,
        a,
        [
          [0, 0.022, 0, 0.043],
          [s * 0.039, -0.016, z * 0.031, 0.051],
          [s * 0.076, -0.078, z * 0.045, 0.025],
        ],
        "steel",
        6,
      );
    }
  }
  rig.secondary = (t, walk, hit) => {
    root.position.y = 0.026 * Math.abs(sin(7.5 * t)) * walk;
    head.rotation.x += 0.074 * sin(t * 3.17) - 0.46 * hit;
    rig.wings.forEach((wing, i) => {
      const s = i ? 1 : -1;
      wing.rotation.y = -s * (0.041 + 0.039 * sin(t * 3.24) + 0.317 * hit);
      wing.rotation.z = s * (0.029 * sin(t * 3.71) + 0.25 * hit);
    });
  };
}

function pitchFrog(root: Group, rig: CreatureRig, c: number, a: number) {
  const lime = tint(a, 0.57);
  sweep(
    root,
    c,
    [
      [0, 0.272, -0.597, 0.091],
      [0, 0.301, -0.384, 0.353, 0.231],
      [0, 0.334, -0.081, 0.418, 0.29],
      [0, 0.391, 0.212, 0.357, 0.236],
      [0, 0.418, 0.403, 0.199, 0.129],
    ],
    "matte",
    16,
  );
  const head = (rig.head = joint(root, 0, 0.449, 0.316));
  loft(
    head,
    c,
    [
      [-0.139, 0.349, 0.19, 0.06],
      [-0.046, 0.488, 0.301, 0.058],
      [0.089, 0.437, 0.285, 0.021],
      [0.155, 0.293, 0.248, -0.057],
      [0.181, 0.124, 0.18, -0.067],
    ],
    "matte",
    18,
  );
  const jaw = joint(head, 0, -0.094, -0.019);
  loft(jaw, lime, [
    [-0.121, 0.25, 0.157, 0.088],
    [-0.055, 0.417, 0.254, 0.091],
    [-0.016, 0.467, 0.298, 0.079],
  ]);
  sweep(head, 0x181528, [
    [-0.438, -0.059, 0.179, 0.009],
    [-0.305, -0.084, 0.312, 0.017],
    [0, -0.086, 0.361, 0.023],
    [0.305, -0.084, 0.312, 0.017],
    [0.438, -0.059, 0.179, 0.009],
  ]);
  const sac = joint(jaw, 0, -0.072, 0.111);
  rig.signal = joint(sac);
  oval(rig.signal, a, [0, -0.035, 0.036], [0.211, 0.157, 0.186], "steel");
  for (const s of sides) {
    oval(head, c, [s * 0.298, 0.118, 0.064], [0.162, 0.172, 0.162]);
    oval(head, black, [s * 0.299, 0.149, 0.146], [0.121, 0.127, 0.114], "steel");
    oval(head, a, [s * 0.308, 0.151, 0.216], [0.098, 0.079, 0.056], "light");
    oval(head, black, [s * 0.308, 0.151, 0.261], [0.079, 0.022, 0.019]);
    oval(head, 0xffffff, [s * 0.288, 0.193, 0.257], [0.018, 0.014, 0.012]);
    sweep(head, lime, [
      [s * 0.151, 0.146, 0.109, 0.029],
      [s * 0.256, 0.261, 0.076, 0.068],
      [s * 0.365, 0.366, -0.074, 0.048],
      [s * 0.418, 0.425, -0.151, 0.003],
    ]);
    for (let i = 0; i < 4; i++) {
      const z = 0.023 - i * 0.122;
      oval(
        root,
        i % 2 ? lime : c,
        [s * (0.223 - 0.025 * i), 0.563 - 0.031 * i, z],
        [0.049, 0.052, 0.064],
      );
    }
    for (const rear of [false, true]) {
      const limb = joint(
        root,
        s * (rear ? 0.291 : 0.263),
        rear ? 0.262 : 0.344,
        rear ? -0.278 : 0.195,
      );
      const knee = joint(
        limb,
        s * (rear ? 0.221 : 0.193),
        rear ? -0.026 : -0.157,
        rear ? 0.181 : -0.049,
      );
      rig.legs.push({ limb, knee, side: s * (rear ? -1 : 1) });
      if (rear) {
        sweep(
          limb,
          c,
          [
            [0, 0.013, -0.115, 0.103],
            [s * 0.153, 0.054, -0.049, 0.198, 0.166],
            [s * 0.216, 0.021, 0.076, 0.153],
            [s * 0.221, -0.026, 0.181, 0.089],
          ],
          "matte",
          11,
        );
        sweep(knee, c, [
          [0, 0, 0, 0.087],
          [s * 0.036, -0.067, -0.182, 0.101],
          [s * 0.054, -0.123, -0.377, 0.059],
          [s * 0.08, -0.184, -0.326, 0.043],
          [s * 0.12, -0.193, -0.172, 0.042],
        ]);
      } else {
        sweep(limb, c, [
          [0, 0, 0, 0.088],
          [s * 0.131, -0.063, -0.041, 0.098],
          [s * 0.193, -0.157, -0.049, 0.066],
        ]);
        sweep(knee, lime, [
          [0, 0, 0, 0.067],
          [s * 0.045, -0.091, 0.091, 0.055],
          [s * 0.053, -0.143, 0.173, 0.052],
        ]);
      }
      const x = s * (rear ? 0.12 : 0.053),
        y = rear ? -0.19 : -0.143,
        z = rear ? -0.172 : 0.173;
      for (let j = -1; j <= 1; j++) {
        const dx = j * 0.097,
          dz = 0.172 - 0.039 * Math.abs(j);
        sweep(
          knee,
          lime,
          [
            [x, y, z, 0.029],
            [x + dx * 0.68, y - 0.016, z + 0.078, 0.019],
            [x + dx, y - 0.021, z + dz, 0.014],
          ],
          "matte",
          5,
        );
        oval(knee, a, [x + dx, y - 0.022, z + dz], [0.028, 0.018, 0.034]);
      }
    }
  }
  rig.secondary = (t, walk, hit) => {
    const hop = Math.max(0, sin(t * 8.6)) * walk;
    root.position.y = 0.181 * hop;
    head.rotation.x -= 0.39 * hit + 0.12 * hop;
    jaw.rotation.x = 0.04 + 0.45 * hit;
    const air = 0.93 + 0.126 * sin(t * 4.24) - 0.41 * hit;
    sac.scale.set(air, air, air);
    rig.legs.forEach(({ limb, knee }, i) => {
      const back = i % 2 === 1;
      limb.rotation.x = hop * (back ? 0.72 : -0.42);
      knee!.rotation.x = hop * (back ? -0.46 : 0.43);
    });
  };
}

function sandRay(root: Group, rig: CreatureRig, c: number, a: number) {
  const rust = tint(c, 0.462);
  sweep(
    root,
    c,
    [
      [0, 0.314, -0.623, 0.069, 0.067],
      [0, 0.312, -0.317, 0.244, 0.148],
      [0, 0.331, 0.147, 0.323, 0.197],
      [0, 0.362, 0.432, 0.284, 0.121],
      [0, 0.343, 0.586, 0.152, 0.054],
    ],
    "matte",
    16,
  );
  const head = (rig.head = joint(root, 0, 0.363, 0.328));
  sweep(
    head,
    a,
    [
      [0, -0.068, 0.013, 0.197, 0.056],
      [0, -0.037, 0.179, 0.246, 0.072],
      [0, 0.003, 0.328, 0.196, 0.046],
      [0, -0.013, 0.388, 0.093, 0.018],
    ],
    "matte",
    12,
  );
  rig.signal = joint(head, 0, -0.031, 0.297);
  oval(rig.signal, a, [0, 0, 0], [0.087, 0.045, 0.104], "light");
  for (const s of sides) {
    oval(head, rust, [s * 0.167, 0.052, 0.079], [0.076, 0.081, 0.107]);
    oval(head, black, [s * 0.174, 0.086, 0.127], [0.061, 0.045, 0.068]);
    oval(head, a, [s * 0.18, 0.094, 0.174], [0.04, 0.024, 0.028], "light");
    sweep(head, c, [
      [s * 0.142, -0.003, 0.212, 0.057],
      [s * 0.204, 0.036, 0.339, 0.046],
      [s * 0.212, 0.093, 0.426, 0.021],
      [s * 0.198, 0.146, 0.442, 0.002],
    ]);
    // Membrana, filetes e margem compartilham o mesmo pivô, nos dois lados.
    const fin = joint(root, s * 0.137, 0.33, 0);
    rig.wings.push(fin);
    const lead: number[][] = [
      [0, 0.021, 0.463],
      [0.213, 0.041, 0.399],
      [0.49, 0.067, 0.284],
      [0.758, 0.081, 0.15],
      [1.039, 0.169, -0.074],
    ];
    const trail: number[][] = [
      [0, -0.021, -0.517],
      [0.213, -0.057, -0.474],
      [0.49, -0.044, -0.339],
      [0.758, 0.032, -0.226],
      [1.039, 0.169, -0.082],
    ];
    for (let i = 0; i < 6; i++) {
      const rows: [[number, number, number], [number, number, number]][] = [];
      for (let j = 0; j < lead.length; j++) {
        const [x, y, z] = lead[j],
          [, h, d] = trail[j];
        const pt = (u: number): [number, number, number] => [
          s * x,
          y + (h - y) * u + sin(PI * u) * 0.076 * (1 - x),
          z + (d - z) * u,
        ];
        rows.push([pt(i / 6), pt((i + 1) / 6)]);
      }
      panel(fin, i === 0 ? a : i === 4 ? rust : tint(c, 1 + i * 0.098), rows);
    }
    sweep(
      fin,
      c,
      lead.map(([x, y, z]) => [s * x, y, z, 0.048 * (1.06 - x)]),
    );
    for (let j = 1; j < 4; j++) {
      const [x, y, z] = lead[j];
      oval(fin, a, [s * x, y + 0.051, z - 0.165], [0.048, 0.015, 0.057]);
    }
  }
  const tail = (rig.tail = joint(root, 0, 0.31, -0.463));
  sweep(tail, rust, [
    [0, 0, 0, 0.102],
    [0, -0.069, -0.381, 0.052],
    [0, 0.017, -0.706, 0.027],
    [0, 0.157, -1.02, 0.002],
  ]);
  sweep(tail, a, [
    [0, -0.05, -0.47, 0.032],
    [0, 0.087, -0.656, 0.028],
    [0, 0.16, -0.77, 0.001],
  ]);
  panel(root, rust, [
    [
      [0, 0.46, 0.19],
      [0, 0.88, -0.285],
    ],
    [
      [0, 0.46, -0.116],
      [0, 0.585, -0.325],
    ],
    [
      [0, 0.398, -0.334],
      [0, 0.419, -0.445],
    ],
  ]);
  sweep(root, a, [
    [0, 0.455, 0.19, 0.039],
    [0, 0.709, -0.126, 0.046],
    [0, 0.881, -0.287, 0.009],
  ]);
  rig.secondary = (t, walk, hit) => {
    const beat = t * 3.53;
    root.position.y = 0.064 * sin(beat) + 0.079 * hit;
    rig.wings.forEach((fin, i) => {
      fin.rotation.z = (i ? 1 : -1) * (0.256 * sin(beat - 0.38) + 0.09 * walk - 0.311 * hit);
      fin.rotation.y = (i ? 1 : -1) * (0.084 * cos(beat) + 0.22 * hit);
      fin.rotation.x = 0.104 * sin(beat + 0.47);
    });
    tail.rotation.x = 0.156 * sin(beat - 0.86) + 0.29 * hit;
    tail.rotation.y = 0.239 * cos(beat - 1.09);
  };
}

function frostGoat(root: Group, rig: CreatureRig, c: number, a: number) {
  const shadow = 0x72818e,
    hooves = 0x243041;
  sweep(
    root,
    c,
    [
      [0, 0.673, -0.591, 0.106, 0.128],
      [0, 0.643, -0.416, 0.25, 0.295],
      [0, 0.63, -0.108, 0.219, 0.206],
      [0, 0.636, 0.122, 0.239, 0.264],
      [0, 0.69, 0.339, 0.251, 0.307],
      [0, 0.767, 0.478, 0.206, 0.189],
    ],
    "matte",
    14,
  );
  const tail = (rig.tail = joint(root, 0, 0.745, -0.506));
  sweep(tail, c, [
    [0, 0, 0, 0.08],
    [0, 0.11, -0.082, 0.078],
    [0, 0.18, -0.111, 0.012],
  ]);
  const head = (rig.head = joint(root, 0, 0.741, 0.319));
  sweep(
    head,
    c,
    [
      [0, -0.091, 0.014, 0.214],
      [0, 0.146, 0.143, 0.194],
      [0, 0.291, 0.209, 0.13],
      [0, 0.378, 0.247, 0.12],
    ],
    "matte",
    14,
  );
  sweep(
    head,
    0xe9f3fa,
    [
      [0, 0.351, 0.122, 0.086],
      [0, 0.402, 0.226, 0.157, 0.148],
      [0, 0.374, 0.346, 0.146, 0.119],
      [0, 0.288, 0.455, 0.096, 0.084],
      [0, 0.25, 0.538, 0.083, 0.061],
    ],
    "matte",
    12,
  );
  oval(head, hooves, [0, 0.258, 0.533], [0.083, 0.043, 0.046]);
  const beard = joint(head, 0, 0.224, 0.435);
  for (let i = -1; i <= 1; i++) {
    const x = 0.041 * i;
    sweep(beard, i === 0 ? 0xdde7ef : shadow, [
      [x, 0, 0, 0.043],
      [x, -0.111, -0.019, 0.046],
      [x * 1.19, -0.216 + 0.059 * Math.abs(i), -0.053, 0.011],
      [x * 1.3, -0.257 + 0.059 * Math.abs(i), -0.018, 0.001],
    ]);
  }
  const ears: Group[] = [];
  for (const s of sides) {
    oval(head, hooves, [s * 0.129, 0.388, 0.349], [0.042, 0.046, 0.045]);
    oval(head, a, [s * 0.143, 0.392, 0.374], [0.037, 0.032, 0.034], "light");
    oval(head, black, [s * 0.154, 0.396, 0.398], [0.028, 0.009, 0.016]);
    const ear = joint(head, s * 0.134, 0.397, 0.223);
    ears.push(ear);
    sweep(ear, c, [
      [0, 0, 0, 0.043],
      [s * 0.074, -0.031, -0.03, 0.088, 0.037],
      [s * 0.188, -0.051, -0.127, 0.012],
    ]);
    sweep(ear, shadow, [
      [0, 0, 0.031, 0.017],
      [s * 0.078, -0.028, 0.005, 0.036],
      [s * 0.165, -0.052, -0.076, 0.005],
    ]);
    // Cornos recurvos com anéis de crescimento e ponta de gelo.
    const horn: [number, number, number, number][] = [];
    for (let i = 0; i <= 18; i++) {
      const u = i / 18,
        b = u * PI * 1.58;
      const r = 0.069 * (1 - 0.82 * u) * (i % 2 ? 0.89 : 1.071);
      horn.push([
        s * (0.099 + 0.202 * Math.sqrt(u)),
        0.491 + 0.203 * sin(b),
        0.095 + 0.177 * cos(b),
        i === 18 ? 0.002 : r,
      ]);
    }
    sweep(head, 0x579aba, horn, "steel", 10);
    for (let ring = 2; ring < 14; ring += 3) {
      const [x, y, z, r] = horn[ring],
        [X, Y, Z] = horn[ring + 1];
      sweep(
        head,
        0xd1f8ff,
        [
          [x, y, z, r * 1.13],
          [x + (X - x) * 0.36, y + (Y - y) * 0.36, z + (Z - z) * 0.36, r * 1.1],
        ],
        "steel",
        9,
      );
    }
    sweep(
      head,
      a,
      horn.slice(13).map(([x, y, z, r]) => [x, y, z, r * 1.1]),
      "light",
      7,
    );
    for (let i = 0; i < 5; i++) {
      const z = 0.323 - i * 0.159;
      sweep(
        root,
        i % 2 ? c : 0xbacdd9,
        [
          [s * 0.152, 0.789, z, 0.053],
          [s * 0.192, 0.681, z - 0.069, 0.074],
          [s * 0.225, 0.508, z - 0.111, 0.05],
          [s * 0.228, 0.422 + 0.069 * sin(i), z - 0.146, 0.002],
        ],
        "matte",
        6,
      );
    }
    for (const front of [true, false]) {
      const limb = joint(root, 0.151 * s, 0.637, front ? 0.294 : -0.383);
      const knee = joint(limb, 0, -0.317, front ? 0.029 : -0.027);
      rig.legs.push({ limb, knee, side: s * (front ? 1 : -1) });
      sweep(limb, c, [
        [0, 0.067, 0, 0.09],
        [0, -0.09, front ? -0.028 : 0.044, front ? 0.095 : 0.117],
        [0, -0.207, front ? -0.024 : 0.052, 0.078],
        [0, -0.321, front ? 0.029 : -0.027, 0.069],
      ]);
      sweep(knee, shadow, [
        [0, 0.043, 0, 0.051],
        [0, -0.025, 0, 0.068],
        [0, -0.135, front ? -0.042 : -0.067, 0.041],
        [0, -0.241, 0.004, 0.054],
      ]);
      for (const d of sides) {
        loft(
          knee,
          hooves,
          [
            [-0.316, 0.042, 0.081, 0.034, 0.038 * d],
            [-0.273, 0.037, 0.062, 0.016, 0.031 * d],
            [-0.22, 0.029, 0.051, 0.003, 0.019 * d],
          ],
          "steel",
          7,
        );
      }
    }
  }
  rig.secondary = (t, walk, hit) => {
    head.rotation.x += 0.093 * sin(t * 11 - 0.69) * walk - 0.31 * hit;
    beard.rotation.x = 0.132 * sin(t * 2.51) - 0.46 * hit + 0.189 * sin(t * 11 - 0.99) * walk;
    ears.forEach(
      (ear, i) => (ear.rotation.z = (i ? 1 : -1) * (0.21 * sin(t * 2.29 + i * 1.52) - 0.41 * hit)),
    );
    root.position.y = 0.03 * Math.abs(cos(11 * t)) * walk;
  };
}

function sentry(root: Group, rig: CreatureRig, c: number, a: number) {
  const bell = rig.kind === "novico",
    cloth = bell ? 0x842c29 : 0x1c142b;
  const rim = bell ? 0xab7332 : 0x765f91,
    face = bell ? 0xfcf5d9 : 0x18101f;
  loft(root, cloth, [
    [0.673, 0.181, 0.137],
    [0.856, 0.189, 0.145],
    [1.049, 0.15, 0.138],
    [1.324, 0.252, 0.163],
    [1.411, 0.208, 0.12],
    [1.494, 0.098, 0.096],
  ]);
  loft(root, c, [
    [0.438, 0.286, 0.211, -0.063],
    [0.729, 0.217, 0.173, -0.014],
    [0.964, 0.168, 0.153],
    [1.179, 0.201, 0.159],
    [1.303, 0.251, 0.165],
    [1.379, 0.205, 0.149],
  ]);
  loft(
    root,
    rim,
    [
      [0.882, 0.197, 0.16],
      [0.958, 0.189, 0.163],
    ],
    "steel",
  );
  const head = (rig.head = joint(root, 0, 1.437, 0.021));
  loft(head, bell ? rim : c, [
    [-0.094, 0.231, 0.163, -0.081],
    [0.046, 0.208, 0.192, -0.044],
    [0.203, 0.179, 0.182, -0.021],
    [0.298, 0.128, 0.14, -0.038],
    [0.388, 0.039, 0.053, bell ? -0.061 : -0.185],
    [0.392, 0.013, 0.018, bell ? -0.069 : -0.244],
  ]);
  loft(
    head,
    face,
    [
      [-0.038, 0.058, 0.046, 0.126],
      [0.047, 0.125, 0.076, 0.12],
      [0.177, 0.147, 0.071, 0.117],
      [0.249, 0.114, 0.069, 0.103],
      [0.279, 0.043, 0.021, 0.083],
    ],
    "steel",
  );
  sweep(
    head,
    rim,
    [
      [0, 0.257, 0.148, 0.024],
      [0, 0.163, 0.188, 0.019],
      [0, 0.071, 0.208, 0.009],
      [0, bell ? -0.014 : -0.092, 0.237, 0.003],
    ],
    "steel",
    6,
  );
  if (bell) {
    loft(head, cloth, [
      [0.236, 0.17, 0.17],
      [0.284, 0.158, 0.156],
      [0.417, 0.115, 0.111, -0.012],
      [0.503, 0.028, 0.051, -0.018],
    ]);
    loft(
      head,
      a,
      [
        [0.225, 0.179, 0.171],
        [0.257, 0.173, 0.169],
      ],
      "steel",
    );
  }
  // Duas abas com bordados opostos mantêm visível a direção da arma.
  for (const s of sides) {
    const h = bell ? 0.315 : 0.29 + s * 0.084;
    panel(root, cloth, [
      [
        [s * 0.009, 0.922, 0.176],
        [s * 0.122, 0.922, 0.132],
      ],
      [
        [s * 0.014, 0.733, 0.182],
        [s * 0.143, 0.747, 0.142],
      ],
      [
        [s * 0.028, 0.515, 0.197],
        [s * 0.168, 0.551, 0.148],
      ],
      [
        [s * 0.078, h, 0.216],
        [s * 0.191, h + 0.112, 0.173],
      ],
    ]);
    sweep(
      root,
      rim,
      [
        [s * 0.009, 0.919, 0.177, 0.013],
        [s * 0.014, 0.734, 0.184, 0.013],
        [s * 0.028, 0.515, 0.197, 0.013],
        [s * 0.078, h, 0.216, 0.009],
        [s * 0.191, h + 0.112, 0.173, 0.004],
      ],
      "steel",
      5,
    );
    sweep(
      root,
      rim,
      [
        [s * 0.058, 0.893, 0.169, 0.008],
        [s * 0.095, 0.681, 0.179, 0.013],
        [s * 0.093, 0.534, 0.184, 0.003],
      ],
      "steel",
      5,
    );
    sweep(
      root,
      a,
      [
        [0, 1.21, 0.188, 0.005],
        [s * 0.059, 1.137, 0.186, 0.012],
        [0, 1.068, 0.181, 0.004],
      ],
      "light",
      5,
    );
    for (let i = 0; i < 3; i++) {
      const x = 0.12 + i * 0.028;
      sweep(
        root,
        rim,
        [
          [s * x, 1.289, 0.132, 0.02],
          [s * (x - 0.019), 1.156, 0.134 - i * 0.017, 0.023],
          [s * (x - 0.044), 1.046, 0.123 - i * 0.015, 0.011],
        ],
        "steel",
        5,
      );
    }
  }
  oval(root, rim, [0, 0.921, 0.174], [0.073, 0.066, 0.024], "steel");
  oval(root, a, [0, 0.924, 0.196], [0.023, 0.039, 0.012], "light");
  const mantle: Group[] = [],
    hands: Group[] = [];
  for (const s of sides) {
    oval(head, black, [s * 0.063, 0.136, 0.18], [0.054, 0.03, 0.018], "matte", s * 0.19);
    oval(head, a, [s * 0.062, 0.139, 0.197], [0.036, 0.009, 0.01], "light", s * 0.21);
    sweep(
      head,
      rim,
      [
        [s * 0.172, 0.197, 0.035, 0.036],
        [s * 0.151, 0.053, 0.124, 0.027],
        [s * 0.103, -0.052, 0.141, 0.018],
        [s * 0.025, -0.101, 0.159, 0.005],
      ],
      "steel",
      6,
    );
    if (!bell) {
      sweep(head, c, [
        [s * 0.119, 0.138, 0.098, 0.052],
        [s * 0.203, 0.262, 0.029, 0.041],
        [s * 0.265, 0.36, -0.082, 0.021],
        [s * 0.249, 0.469, -0.154, 0.002],
      ]);
      sweep(
        head,
        a,
        [
          [s * 0.172, 0.225, 0.084, 0.011],
          [s * 0.218, 0.267, 0.027, 0.008],
          [s * 0.26, 0.375, -0.054, 0.002],
        ],
        "light",
        5,
      );
    }
    sweep(root, cloth, [
      [s * 0.164, 1.192, 0.077, 0.103],
      [s * 0.192, 1.355, 0.031, 0.114],
      [s * 0.058, 1.429, 0.053, 0.066],
      [0, 1.324, 0.164, 0.041],
    ]);
    sweep(
      root,
      rim,
      [
        [s * 0.174, 1.373, 0.108, 0.019],
        [s * 0.093, 1.235, 0.161, 0.024],
        [0, 1.134, 0.161, 0.011],
      ],
      "steel",
      6,
    );
    const train = joint(root, s * 0.128, 1.311, -0.071);
    mantle.push(train);
    for (let i = 0; i < 3; i++) {
      const x = s * (0.04 + i * 0.081),
        len = bell ? 0.817 + 0.098 * i : 1.15 - 0.193 * i;
      sweep(
        train,
        i % 2 ? cloth : c,
        [
          [s * 0.037 * i, 0, 0, 0.079, 0.044],
          [x, -0.314, -0.161, 0.101, 0.041],
          [x * 1.18, -len * 0.768, -0.217, 0.089, 0.027],
          [x * 1.23, -len, -0.305, 0.007, 0.006],
        ],
        "matte",
        7,
      );
    }
    const limb = joint(root, s * 0.122, 0.795, 0),
      knee = joint(limb, 0, -0.393, 0);
    rig.legs.push({ limb, knee, side: s });
    sweep(limb, cloth, [
      [0, 0.067, 0, 0.109],
      [0, -0.157, 0.027, 0.104],
      [0, -0.383, 0, 0.073],
    ]);
    loft(knee, black, [
      [-0.363, 0.076, 0.116, 0.05],
      [-0.264, 0.061, 0.067],
      [-0.131, 0.077, 0.073],
      [-0.016, 0.083, 0.083],
      [0.049, 0.079, 0.084],
    ]);
    loft(
      knee,
      rim,
      [
        [-0.146, 0.081, 0.081],
        [-0.119, 0.086, 0.088],
      ],
      "steel",
    );
    oval(knee, cloth, [0, -0.35, 0.071], [0.089, 0.052, 0.147]);
    const arm = joint(root, s * 0.249, 1.323, 0.017);
    rig.arms.push(arm);
    loft(arm, c, [
      [-0.31, 0.077, 0.079],
      [-0.211, 0.094, 0.091],
      [-0.052, 0.12, 0.117],
      [0.038, 0.094, 0.092],
      [0.084, 0.049, 0.056],
    ]);
    loft(
      arm,
      rim,
      [
        [-0.128, 0.131, 0.114],
        [-0.098, 0.138, 0.131],
        [0.037, 0.12, 0.113],
        [0.074, 0.082, 0.092],
      ],
      "steel",
    );
    for (let i = 0; i < 3; i++) {
      const z = i * 0.072 - 0.052;
      sweep(
        arm,
        rim,
        [
          [s * 0.047, 0.026, z, 0.046],
          [s * 0.114, -0.041, z, 0.039],
          [s * 0.159, -0.119, z - 0.018, 0.028],
          [s * 0.165, -0.157, z - 0.046, 0.002],
        ],
        "steel",
        6,
      );
    }
    const fore = joint(arm, 0, -0.275, 0);
    hands.push(fore);
    loft(fore, cloth, [
      [-0.272, 0.101, 0.089],
      [-0.199, 0.093, 0.097],
      [-0.097, 0.087, 0.081],
      [0.041, 0.073, 0.073],
    ]);
    loft(
      fore,
      rim,
      [
        [-0.281, 0.107, 0.099],
        [-0.259, 0.116, 0.112],
        [-0.224, 0.102, 0.098],
      ],
      "steel",
    );
    oval(fore, black, [0, -0.315, 0.004], [0.062, 0.091, 0.071]);
    for (let i = 0; i < 3; i++) {
      sweep(
        fore,
        bell ? rim : 0xa09aba,
        [
          [s * 0.035, -0.29, 0.048 - i * 0.04, 0.019],
          [s * 0.05, -0.372, 0.067 - i * 0.047, 0.021],
          [s * 0.019, -0.421, 0.091 - i * 0.049, 0.014],
          [-s * 0.008, -0.438, 0.107 - i * 0.046, 0.003],
        ],
        "steel",
        5,
      );
    }
  }
  const signal = (rig.signal = joint(hands[bell ? 0 : 1], 0, -0.341, 0.099));
  if (bell) {
    sweep(
      signal,
      black,
      [
        [0, 0.012, -0.116, 0.023],
        [0, 0.023, 0.07, 0.021],
        [0, -0.054, 0.138, 0.023],
      ],
      "steel",
    );
    loft(
      signal,
      rim,
      [
        [-0.227, 0.142, 0.142, 0.127],
        [-0.196, 0.148, 0.148, 0.127],
        [-0.131, 0.094, 0.094, 0.127],
        [-0.031, 0.061, 0.061, 0.127],
        [0.012, 0.026, 0.026, 0.127],
      ],
      "steel",
    );
    loft(
      signal,
      a,
      [
        [-0.217, 0.151, 0.151, 0.127],
        [-0.203, 0.152, 0.152, 0.127],
      ],
      "light",
    );
    oval(signal, a, [0, -0.241, 0.127], [0.05, 0.047, 0.051], "light");
    sweep(
      hands[1],
      0x443134,
      [
        [0, -0.313, -0.156, 0.034],
        [0, -0.317, 0.188, 0.034],
      ],
      "matte",
    );
    sweep(
      hands[1],
      0xcfdcdd,
      [
        [0, -0.31, 0.132, 0.069, 0.027],
        [0, -0.26, 0.411, 0.064, 0.032],
        [0, -0.157, 0.701, 0.049, 0.021],
        [0, -0.025, 0.813, 0.003],
      ],
      "steel",
    );
  } else {
    oval(signal, a, [0, 0, 0.044], [0.092, 0.125, 0.095], "light");
    for (const s of sides) {
      sweep(
        hands[0],
        rim,
        [
          [0, -0.296, 0.037, 0.036],
          [s * 0.068, -0.317, 0.183, 0.034],
          [s * 0.093, -0.224, 0.316, 0.021],
          [s * 0.101, -0.159, 0.457, 0.002],
        ],
        "steel",
        6,
      );
    }
  }
  rig.secondary = (t, walk, hit) => {
    hands.forEach((hand, i) => {
      hand.rotation.x = -(bell ? 0.46 : 0.69) - (i ? 0.34 : 0.143) * hit + 0.091 * sin(t * 2.1 + i);
      hand.rotation.z = (i ? 1 : -1) * 0.073 * cos(t * 2.07 + i);
    });
    mantle.forEach((m, i) => {
      m.rotation.x = 0.064 + 0.126 * walk + 0.093 * sin(t * 2.34 + i * 0.59) + 0.28 * hit;
      m.rotation.z = (i ? 1 : -1) * (0.039 + 0.057 * cos(t * 1.83 + i * 0.33));
    });
    signal.rotation.x = bell ? 0.624 + 0.18 * sin(t * 3.86) + 0.713 * hit : 0.17 * cos(t * 3.63);
    signal.rotation.z = bell ? 0.416 * hit + 0.071 * sin(t * 2.25) : 0.23 * cos(t * 2.36);
    head.rotation.z += bell ? 0.038 * sin(t * 1.76) : -0.158 + 0.082 * sin(t * 1.93);
    if (!bell) head.rotation.y = 0.181 * sin(t * 1.16) * (1 - hit);
  };
}

function emberSnail(root: Group, rig: CreatureRig, c: number, a: number) {
  const dark = tint(c, 0.35),
    clay = 0x9b482a;
  sweep(
    root,
    c,
    [
      [0, 0.099, -0.947, 0.037],
      [0, 0.14, -0.568, 0.294, 0.127],
      [0, 0.169, -0.124, 0.356, 0.163],
      [0, 0.151, 0.284, 0.284, 0.144],
      [0, 0.192, 0.565, 0.238, 0.143],
      [0, 0.189, 0.67, 0.114, 0.062],
      [0, 0.196, 0.704, 0.032, 0.026],
    ],
    "matte",
    15,
  );
  const head = (rig.head = joint(root, 0, 0.187, 0.381));
  loft(head, clay, [
    [-0.093, 0.211, 0.138, 0.086],
    [0.091, 0.199, 0.193, 0.053],
    [0.184, 0.18, 0.156, 0.045],
    [0.291, 0.223, 0.182, 0.09],
    [0.393, 0.198, 0.161, 0.102],
    [0.434, 0.116, 0.106, 0.071],
  ]);
  const signal = (rig.signal = joint(head, 0, 0.268, 0.239));
  oval(signal, dark, [0, 0, 0], [0.156, 0.096, 0.069]);
  oval(signal, a, [0, 0, 0.047], [0.105, 0.063, 0.038], "light");
  const shell = (rig.shell = joint(root, 0, 0.613, -0.216));
  oval(shell, dark, [0, 0, 0], [0.389, 0.485, 0.521], "steel");
  for (const s of sides) {
    for (let i = 0; i < 7; i++) {
      const z = 0.393 - i * 0.154;
      sweep(
        root,
        i % 2 ? dark : clay,
        [
          [s * (0.167 + 0.026 * cos(i)), 0.163, z, 0.056],
          [s * (0.275 + 0.047 * sin(0.64 * i)), 0.086, z - 0.053, 0.063],
          [s * (0.314 + 0.057 * sin(0.71 * i)), 0.049, z - 0.114, 0.052, 0.031],
        ],
        "matte",
        6,
      );
    }
    sweep(
      head,
      0xef8b49,
      [
        [s * 0.12, 0.329, 0.205, 0.032],
        [s * 0.179, 0.25, 0.192, 0.032],
        [s * 0.157, 0.171, 0.181, 0.022],
        [s * 0.088, 0.133, 0.215, 0.004],
      ],
      "matte",
      7,
    );
  }
  const stalks: Group[] = [];
  for (const s of sides) {
    const feeler = joint(head, s * 0.114, 0.362, 0.083);
    stalks.push(feeler);
    sweep(feeler, clay, [
      [0, 0, 0, 0.069],
      [s * 0.057, 0.121, 0.04, 0.039],
      [s * 0.084, 0.263, 0.117, 0.028],
      [s * 0.093, 0.353, 0.151, 0.056],
    ]);
    oval(feeler, dark, [s * 0.093, 0.353, 0.158], [0.081, 0.089, 0.076]);
    oval(feeler, a, [s * 0.093, 0.353, 0.216], [0.054, 0.057, 0.039], "light");
    oval(feeler, black, [s * 0.093, 0.354, 0.247], [0.021, 0.04, 0.014]);
    sweep(head, c, [
      [s * 0.156, 0.257, 0.141, 0.045],
      [s * 0.221, 0.282, 0.234, 0.027],
      [s * 0.3, 0.236, 0.372, 0.002],
    ]);
    const whorl: [number, number, number, number][] = [],
      glow: [number, number, number, number][] = [];
    for (let i = 0; i < 43; i++) {
      const u = i / 42,
        angle = u * PI * 4.3,
        r = 0.032 + u * 0.456;
      const x = 0.411 - r * r * 1.076,
        y = r * sin(angle),
        z = r * cos(angle);
      whorl.push([s * x, y, z, 0.027 + 0.062 * u]);
      glow.push([s * (x + 0.023 + 0.053 * u), y, z, 0.011 + u * 0.018]);
    }
    sweep(shell, clay, whorl, "steel", 8);
    sweep(shell, a, glow, "light", 6);
    for (let i = 0; i < 9; i++) {
      const b = i * 0.43 - 0.69;
      sweep(
        shell,
        c,
        [
          [0, 0.423 * sin(b), 0.46 * cos(b), 0.094],
          [s * 0.146, 0.465 * sin(b), 0.481 * cos(b), 0.071],
          [s * 0.264, 0.36 * sin(b), 0.389 * cos(b), 0.032],
        ],
        "steel",
      );
    }
    sweep(
      root,
      a,
      [
        [s * 0.162, 0.145, 0.55, 0.012],
        [s * 0.292, 0.096, 0.225, 0.023],
        [s * 0.347, 0.091, -0.103, 0.019],
        [s * 0.269, 0.086, -0.562, 0.017],
        [0, 0.073, -0.91, 0.004],
      ],
      "light",
      6,
    );
  }
  rig.secondary = (t, walk, hit) => {
    head.position.y = 0.187 + 0.028 * sin(t * 2.36) + 0.026 * walk - 0.028 * hit;
    head.rotation.x -= 0.438 * hit;
    stalks.forEach((stem, i) => {
      stem.rotation.x = 0.167 * sin(t * 2.47 + i * 2.1) - 0.25 * hit;
      stem.rotation.z = 0.137 * cos(t * 1.89 + i * 1.9);
    });
    shell.rotation.z = 0.037 * sin(t * 2.05) + 0.061 * walk * cos(t * 5.37);
    shell.position.y = 0.613 + 0.023 * walk * sin(t * 5.37);
    root.scale.z = 1 + 0.034 * sin(t * 5.37) * walk + 0.088 * hit;
  };
}
