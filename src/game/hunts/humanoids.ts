import type { Group } from "three";
import type { CreatureRig } from "./creatures";
import { face } from "./faces.ts";
import { wings } from "./beasts.ts";
import { halo, joint, loft, oval, sides, sweep, tint } from "./sculpt.ts";

type Kind = "armadura" | "bandido" | "celestial" | "demonio" | "esqueleto" | "zumbi";
const dark = 0x211c20;
const hide = 0x51382a;
const steel = 0xb5bfc7;

function skeleton(root: Group, head: Group, bone: number) {
  for (let i = 0; i < 11; i++)
    oval(root, bone, [0, 0.885 + i * 0.051, -0.071], [0.046, 0.033, 0.047]);
  for (const s of sides) {
    oval(root, bone, [s * 0.09, 0.846, 0], [0.091, 0.088, 0.071], "matte", -s * 0.26);
    for (let i = 0; i < 6; i++) {
      const y = 1.301 - i * 0.055;
      const x = s * (0.172 + 0.014 * Math.sin(i * 0.82) - 0.006 * i);
      sweep(root, bone, [
        [0, y, -0.071, 0.017],
        [x * 0.65, y, -0.103, 0.02],
        [x, y - 0.03, 0, 0.022],
        [x * 0.73, y - 0.051, 0.095, 0.018],
        [s * 0.015, y - 0.026, 0.115, 0.012],
      ]);
    }
    sweep(root, bone, [
      [0, 1.331, 0.093, 0.027],
      [s * 0.122, 1.354, 0.043, 0.022],
      [s * 0.232, 1.31, 0, 0.026],
    ]);
  }
  loft(head, bone, [
    [-0.093, 0.072, 0.061, 0.063],
    [-0.05, 0.111, 0.1, 0.027],
    [0.02, 0.134, 0.134],
    [0.094, 0.119, 0.119, -0.022],
    [0.145, 0.066, 0.084, -0.028],
    [0.158, 0.024, 0.024, -0.03],
  ]);
  for (const s of sides) {
    oval(head, dark, [s * 0.057, -0.004, 0.113], [0.047, 0.046, 0.022], "matte", s * 0.27);
    oval(head, 0xf79156, [s * 0.055, -0.005, 0.134], [0.012, 0.013, 0.007], "light");
    sweep(head, bone, [
      [s * 0.089, -0.041, 0.024, 0.026],
      [s * 0.075, -0.129, 0.074, 0.022],
      [0, -0.149, 0.118, 0.022],
    ]);
  }
  oval(head, dark, [0, -0.052, 0.127], [0.018, 0.023, 0.01]);
  for (let i = -2; i <= 2; i++) oval(head, bone, [i * 0.022, -0.101, 0.119], [0.011, 0.021, 0.015]);
}

function weapon(arm: Group, kind: Kind, color: number, accent: number) {
  const grip = joint(arm, 0, -0.622, 0.108);
  if (kind === "esqueleto") {
    grip.rotation.x = 1.06;
    sweep(grip, accent, [
      [0, -0.536, -0.106, 0.009],
      [0, -0.422, 0.033, 0.017],
      [0, -0.226, 0.099, 0.024],
      [0, 0, 0.012, 0.027],
      [0, 0.226, 0.099, 0.024],
      [0, 0.422, 0.033, 0.017],
      [0, 0.536, -0.106, 0.009],
    ]);
    sweep(
      grip,
      0xe0be8f,
      [
        [0, -0.536, -0.106, 0.004],
        [0, 0.536, -0.106, 0.004],
      ],
      "matte",
      4,
    );
  } else if (kind === "celestial") {
    sweep(
      grip,
      accent,
      [
        [0, -0.607, 0, 0.015],
        [0, 0.804, 0, 0.025],
      ],
      "steel",
    );
    oval(grip, accent, [0, 0.866, 0], [0.075, 0.117, 0.075], "light");
    for (const s of sides)
      sweep(
        grip,
        color,
        [
          [0, 0.676, 0, 0.031],
          [s * 0.101, 0.854, 0, 0.022],
          [s * 0.083, 1.023, 0, 0.002],
        ],
        "steel",
      );
  } else if (kind === "bandido" || kind === "armadura") {
    grip.rotation.x = 1.45;
    grip.rotation.z = -0.52;
    const long = kind === "armadura";
    loft(grip, hide, [
      [-0.148, 0.021, 0.021],
      [0.09, 0.021, 0.021],
    ]);
    sweep(
      grip,
      accent,
      [
        [-0.145, 0.118, 0, 0.011],
        [0, 0.082, 0, 0.026],
        [0.145, 0.118, 0, 0.011],
      ],
      "steel",
    );
    loft(
      grip,
      steel,
      [
        [0.082, 0.047, 0.019],
        [0.38, 0.059, 0.018],
        [long ? 0.763 : 0.484, 0.043, 0.013, 0, long ? 0 : 0.041],
        [long ? 0.88 : 0.617, 0.001, 0.001, 0, long ? 0 : 0.124],
      ],
      "steel",
      4,
    );
  }
}

export function humanoid(root: Group, rig: CreatureRig, kind: Kind, color: number, accent: number) {
  const bones = kind === "esqueleto",
    armored = kind === "armadura",
    angel = kind === "celestial";
  const fiend = kind === "demonio",
    undead = kind === "zumbi";
  const skin = kind === "bandido" ? 0xbe835e : color;
  const broad = armored || fiend;
  const width = broad ? 0.263 : 0.202;
  const finish = armored ? "steel" : "matte";
  const head = joint(root, 0, undead ? 1.447 : 1.536, undead ? 0.121 : 0.011);
  rig.head = head;
  if (bones) skeleton(root, head, color);
  else {
    loft(
      root,
      undead ? accent : color,
      [
        [0.717, 0.187, 0.139],
        [0.861, 0.191, 0.141],
        [0.995, width * 0.704, 0.122],
        [1.19, width * 0.95, 0.143],
        [1.296, width, 0.16],
        [1.362, width * 0.831, 0.119],
        [1.409, 0.079, 0.077],
      ],
      finish,
    );
    loft(root, skin, [
      [1.351, 0.091, 0.096],
      [1.489, 0.078, 0.086, undead ? 0.101 : 0],
    ]);
    loft(root, fiend ? dark : hide, [
      [0.866, 0.198, 0.144],
      [0.958, 0.184, 0.144],
    ]);
    oval(root, accent, [0, 0.909, 0.143], [0.06, 0.051, 0.021], "steel");
    if (armored || angel) {
      loft(
        head,
        color,
        [
          [-0.152, 0.088, 0.104, 0.014],
          [-0.09, 0.131, 0.158, 0.017],
          [0.014, 0.142, 0.153],
          [0.104, 0.126, 0.129],
          [0.157, 0.066, 0.085],
          [0.184, 0.013, 0.021],
        ],
        "steel",
      );
      loft(head, dark, [
        [-0.028, 0.146, 0.17, 0.01],
        [0.022, 0.148, 0.164, 0.01],
      ]);
      for (const s of sides) {
        oval(
          head,
          angel ? accent : 0x63d6fa,
          [s * 0.054, 0, 0.172],
          [0.043, 0.007, 0.009],
          "light",
          s * 0.103,
        );
        sweep(
          head,
          accent,
          [
            [0, -0.127, 0.147, 0.015],
            [s * 0.089, -0.059, 0.15, 0.012],
            [s * 0.141, 0.064, 0.067, 0.013],
            [s * 0.194, 0.191, -0.072, 0.003],
          ],
          "steel",
        );
        sweep(
          root,
          accent,
          [
            [s * 0.203, 1.34, 0.063, 0.023],
            [s * 0.125, 1.292, 0.144, 0.023],
            [0, 1.168, 0.164, 0.017],
          ],
          "steel",
        );
      }
      sweep(
        head,
        accent,
        [
          [0, -0.121, 0.149, 0.019],
          [0, 0.041, 0.181, 0.016],
          [0, 0.184, 0.026, 0.025],
          [0, 0.098, -0.109, 0.021],
        ],
        "steel",
      );
      if (angel) {
        halo(head, accent, 0.298, 0.229, 0.013);
        loft(root, color, [
          [0.233, 0.319, 0.238, -0.038],
          [0.453, 0.252, 0.182],
          [0.872, 0.186, 0.133],
        ]);
        loft(
          root,
          accent,
          [
            [0.228, 0.323, 0.241, -0.038],
            [0.268, 0.319, 0.239, -0.034],
          ],
          "steel",
        );
      } else {
        for (let i = 0; i < 3; i++) {
          const y = 0.955 + i * 0.069;
          loft(
            root,
            tint(color, 0.73 + i * 0.13),
            [
              [y, 0.212 + i * 0.014, 0.161],
              [y + 0.062, 0.196 + i * 0.016, 0.151],
            ],
            "steel",
          );
        }
      }
    } else {
      face(head, kind, skin, dark, undead ? 0xcfe676 : accent);
      if (fiend) {
        for (const s of sides) {
          oval(
            root,
            tint(color, 1.47),
            [s * 0.113, 1.245, 0.101],
            [0.134, 0.092, 0.088],
            "matte",
            s * 0.16,
          );
          for (let i = 0; i < 3; i++)
            oval(root, color, [s * 0.064, 1.133 - i * 0.063, 0.111], [0.061, 0.052, 0.048]);
          sweep(
            root,
            accent,
            [
              [s * 0.213, 1.281, 0.141, 0.003],
              [s * 0.09, 1.218, 0.194, 0.009],
              [0, 1.166, 0.164, 0.003],
            ],
            "light",
          );
        }
      } else if (undead) {
        for (let i = -3; i < 4; i++)
          sweep(root, accent, [
            [i * 0.048, 0.831, 0.041, 0.057],
            [i * 0.053, 0.693, 0.076, 0.044],
            [i * 0.056, 0.52 + (i % 2) * 0.082, 0.116, 0.002],
          ]);
        for (let i = 0; i < 3; i++)
          sweep(root, 0xbfa47a, [
            [0.157, 1.203 + i * 0.046, 0.081, 0.012],
            [0.091, 1.175 + i * 0.047, 0.147, 0.013],
            [0.012, 1.169 + i * 0.036, 0.159, 0.004],
          ]);
      } else {
        sweep(root, hide, [
          [-0.17, 1.339, 0.033, 0.036],
          [-0.102, 1.256, 0.144, 0.037],
          [0.047, 1.083, 0.133, 0.036],
          [0.163, 0.934, 0.072, 0.035],
        ]);
        loft(root, accent, [
          [1.284, 0.161, 0.166],
          [1.356, 0.188, 0.148],
          [1.398, 0.127, 0.131],
        ]);
        sweep(root, accent, [
          [-0.14, 1.345, -0.056, 0.054],
          [-0.188, 1.153, -0.173, 0.047],
          [-0.267, 1.03, -0.228, 0.004],
        ]);
      }
    }
  }
  if (fiend || angel) wings(rig, root, color, accent);
  for (const s of sides) {
    const limb = joint(root, s * 0.101, 0.829);
    const knee = joint(limb, 0, -0.396, 0.012);
    rig.legs.push({ limb, knee, side: s });
    const arm = joint(root, s * (width + 0.029), 1.302);
    rig.arms.push(arm);
    if (bones) {
      sweep(limb, color, [
        [0, 0, 0, 0.044],
        [0, -0.21, 0, 0.024],
        [0, -0.394, 0.012, 0.041],
      ]);
      oval(knee, color, [0, 0, 0.017], [0.047, 0.041, 0.043]);
      sweep(arm, color, [
        [0, 0, 0, 0.042],
        [0, -0.151, 0, 0.022],
        [0, -0.304, -0.012, 0.034],
      ]);
      for (const f of sides) {
        sweep(knee, color, [
          [f * 0.016, 0, 0, 0.023],
          [f * 0.023, -0.18, -0.018, 0.015],
          [f * 0.015, -0.388, -0.013, 0.023],
        ]);
        sweep(arm, color, [
          [f * 0.014, -0.304, -0.012, 0.02],
          [f * 0.022, -0.451, 0.051, 0.013],
          [f * 0.013, -0.612, 0.103, 0.017],
        ]);
      }
    } else {
      const pants = armored ? accent : fiend ? color : tint(color, 0.41);
      loft(limb, pants, [
        [-0.413, 0.067, 0.081],
        [-0.264, 0.078, 0.083],
        [-0.114, 0.093, 0.101],
        [0.033, 0.091, 0.101],
      ]);
      loft(
        knee,
        armored || fiend ? color : hide,
        [
          [-0.387, 0.052, 0.066],
          [-0.206, 0.071, 0.083, -0.012],
          [-0.079, 0.084, 0.087],
          [0.036, 0.064, 0.081],
        ],
        finish,
      );
      oval(knee, armored ? accent : pants, [0, 0, 0.054], [0.073, 0.076, 0.042], finish);
      sweep(
        arm,
        undead ? skin : color,
        [
          [0, 0.028, 0, 0.069],
          [0, -0.106, 0, 0.079],
          [0, -0.301, -0.017, 0.053],
          [0, -0.406, 0.025, 0.065],
          [0, -0.582, 0.087, 0.042],
        ],
        finish,
      );
      if (undead || kind === "bandido") {
        oval(arm, undead ? accent : color, [0, -0.063, 0], [0.098, 0.12, 0.11]);
        sweep(arm, hide, [
          [0, -0.384, 0.02, 0.066],
          [0, -0.561, 0.078, 0.049],
        ]);
        for (let i = 0; i < 3; i++)
          sweep(arm, undead ? 0x988860 : accent, [
            [0, -0.406 - i * 0.047, 0.024 + i * 0.016, 0.067 - i * 0.003],
            [0, -0.423 - i * 0.047, 0.03 + i * 0.016, 0.066 - i * 0.003],
          ]);
      }
      if (armored || angel || fiend) {
        loft(
          arm,
          color,
          [
            [-0.104, 0.113, 0.139],
            [0.015, 0.131, 0.152],
            [0.092, 0.085, 0.101],
            [0.114, 0.038, 0.053],
          ],
          finish,
        );
        loft(
          arm,
          accent,
          [
            [-0.108, 0.122, 0.144],
            [-0.079, 0.127, 0.151],
          ],
          "steel",
        );
        sweep(
          arm,
          accent,
          [
            [0, -0.391, 0.022, 0.074],
            [0, -0.546, 0.077, 0.055],
          ],
          "steel",
        );
      }
    }
    if (bones || fiend) {
      oval(knee, color, [0, -0.385, 0.036], [0.071, 0.048, 0.129]);
      for (let i = -1; i <= 1; i++)
        sweep(
          knee,
          fiend ? dark : color,
          [
            [i * 0.028, -0.394, 0.064, 0.019],
            [i * 0.038, -0.406, 0.153, 0.017],
            [i * 0.049, -0.419, 0.208, 0.003],
          ],
          "matte",
          6,
        );
    } else {
      loft(
        knee,
        armored ? accent : dark,
        [
          [-0.433, 0.078, 0.138, 0.059],
          [-0.412, 0.082, 0.142, 0.059],
          [-0.373, 0.076, 0.139, 0.056],
          [-0.33, 0.064, 0.081, 0.011],
          [-0.292, 0.063, 0.076],
        ],
        finish,
      );
      loft(
        knee,
        armored ? color : hide,
        [
          [-0.406, 0.082, 0.059, 0.141],
          [-0.369, 0.076, 0.054, 0.135],
          [-0.351, 0.056, 0.024, 0.113],
        ],
        finish,
      );
    }
    oval(arm, skin, [0, -0.612, 0.103], [0.049, 0.064, 0.055], finish);
    for (let i = -1; i <= 2; i++) {
      const x = (i - 0.5) * 0.022;
      sweep(
        arm,
        fiend ? dark : skin,
        [
          [x, -0.618, 0.139, 0.014],
          [x, -0.674, 0.13, 0.012],
          [x, fiend || undead ? -0.761 : -0.69, 0.093, 0.004],
        ],
        finish,
        5,
      );
    }
    if (s === 1) weapon(arm, kind, color, accent);
    if (s === -1 && armored) {
      oval(arm, accent, [0, -0.471, 0.21], [0.228, 0.321, 0.076], "steel");
      oval(arm, color, [0, -0.471, 0.229], [0.197, 0.287, 0.069], "steel");
      oval(arm, accent, [0, -0.471, 0.292], [0.081, 0.081, 0.046], "steel");
    }
  }
}
