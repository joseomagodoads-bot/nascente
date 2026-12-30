import type { Kit, Look, MonsterRig } from "./monster-kit";
import type { PoseState } from "./monster-pose";
import type { Ring } from "./mob-surface";

const sides = [-1, 1] as const;
const { sin, cos, PI } = Math;
const TAU = 2 * PI;
const side = (s: number) => (s < 0 ? "R" : "L");
const bone = (k: Kit, name: string) => k.plan.find((p) => p.name === name)!;

function clear(k: Kit, name: string) {
  const joint = bone(k, name);
  for (const g of joint.solid) g.dispose();
  joint.solid.length = 0;
  for (const g of joint.glow) g.dispose();
  joint.glow.length = 0;
}

// The body is one off-centre mantle with a flexible crown. The foot never
// follows the oscillation of the face, so the creature can settle into a puddle.
function ooze(k: Kit, l: Look) {
  clear(k, "body");
  clear(k, "jaw");
  const h = l.magma ? 0.93 : l.bones ? 0.74 : 0.86;
  const bell = k.j("bell", "body", 0, 0.29, 0);
  k.sweep(
    "body",
    l.c,
    [
      [0, 0.008, 0, 0.41, 0.45],
      [0, 0.032, 0, 0.68, 0.66],
      [0, 0.114, 0, 0.705, 0.68],
      [0, 0.19, 0, 0.63, 0.58],
      [0, 0.29, 0, 0.488, 0.478],
      [0, 0.36, 0, 0.37, 0.355],
    ],
    0,
    22,
    0.045,
  );
  k.sweep(
    bell,
    l.c,
    [
      [0, -0.18, 0, 0.52, 0.5],
      [0, -0.08, 0, 0.588, 0.556],
      [0, 0.056, 0, 0.562, 0.537],
      [-0.025, h * 0.28, 0.008, 0.491, 0.464],
      [-0.062, h * 0.47, -0.03, 0.362, 0.341],
      [-0.113, h * 0.6, -0.067, 0.23, 0.219],
      [-0.16, h * 0.675, -0.09, 0.105, 0.097],
      [-0.17, h * 0.68, -0.09, 0.018],
    ],
    0,
    24,
    0.018,
  );
  const jaw = bone(k, "jaw");
  k.plan.splice(k.plan.indexOf(jaw), 1);
  jaw.parent = bell;
  jaw.pos = [0, 0.038, 0.509];
  k.plan.push(jaw);
  k.sweep(
    "jaw",
    0x201319,
    [
      [-0.23, 0.038, -0.04, 0.002],
      [-0.117, -0.017, 0.021, 0.035, 0.021],
      [0, -0.015, 0.045, 0.049, 0.032],
      [0.124, -0.006, 0.024, 0.029, 0.021],
      [0.21, 0.027, -0.026, 0.002],
    ],
    1,
    9,
  );
  for (const s of sides) {
    const eye = k.j(
      "pupil" + side(s),
      bell,
      s * 0.187,
      0.218,
      0.436,
      [0, s * 0.36, -s * 0.19],
      "watch",
    );
    k.put(eye, "ball", 0x191619, [0.181, 0.208, 0.09]);
    k.shine(eye, "ball", l.g, [0.081, 0.106, 0.036], [-s * 0.006, 0.009, 0.04]);
    k.shine(eye, "ball", 0xfffcdf, [0.037, 0.036, 0.016], [-0.023, 0.053, 0.055]);
    k.horn(
      "jaw",
      0xffe6ae,
      [s * 0.122, 0.014, 0.043],
      [PI - 0.12, 0, -s * 0.12],
      l.bones ? 0.11 : 0.062,
      -0.3,
      0.018,
    );
  }
  if (l.magma) {
    for (let i = 0; i < 8; i++) {
      const a = (i * TAU) / 8,
        x = sin(a),
        z = cos(a);
      k.sweep(
        bell,
        0x341c1b,
        [
          [x * 0.44, -0.048, z * 0.44, 0.165, 0.094],
          [x * 0.5, 0.043, z * 0.5, 0.109, 0.044],
          [x * 0.431, 0.16, z * 0.431, 0.014],
        ],
        0,
        6,
        0.21,
      );
      k.sweep(
        bell,
        0xff7618,
        [
          [x * 0.57, -0.055, z * 0.57, 0.006],
          [x * 0.551, 0.008, z * 0.551, 0.023],
          [x * 0.527, 0.092, z * 0.527, 0.009],
        ],
        0,
        5,
        0,
        true,
      );
    }
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * 0.21,
        y = 0.514 - Math.abs(x) * 0.46;
      k.sweep(
        bell,
        0x271e21,
        [
          [x, y, -0.09, 0.131],
          [x * 1.34, y + 0.153, -0.101, 0.1],
          [x * 1.5, y + 0.239, -0.12, 0.086],
        ],
        0,
        7,
        0.21,
      );
      k.shine(bell, "ball", 0xff8022, [0.138, 0.057, 0.138], [x * 1.5, y + 0.239, -0.12]);
    }
  } else if (l.bones) {
    for (const s of sides) {
      for (let i = 0; i < 3; i++)
        k.sweep(
          bell,
          l.b,
          [
            [s * 0.19, 0.19, -0.13 + i * 0.105, 0.028],
            [s * (0.31 + i * 0.054), 0.385, -0.12 + i * 0.101, 0.035],
            [s * (0.38 + i * 0.056), 0.455 - i * 0.046, -0.08 + i * 0.098, 0.012],
          ],
          0,
          7,
        );
    }
    k.put(bell, "ball", l.b, [0.326, 0.26, 0.25], [-0.148, 0.467, -0.034], [-0.21, 0, 0.38]);
    for (const s of sides)
      k.put(
        bell,
        "ball",
        0x342621,
        [0.083, 0.093, 0.056],
        [-0.147 + s * 0.068, 0.491 + s * 0.028, 0.069],
      );
  } else {
    for (const s of sides)
      k.sweep(
        bell,
        s < 0 ? 0xc4dc55 : 0x7ebf3b,
        [
          [-0.148, 0.481, -0.08, 0.021],
          [-0.13 + s * 0.16, 0.64, -0.111, 0.11, 0.033],
          [-0.149 + s * 0.328, 0.689, -0.119, 0.119, 0.022],
          [-0.136 + s * 0.446, 0.701, -0.155, 0.003],
        ],
        2,
        8,
      );
    k.horn(bell, 0x425a21, [-0.15, 0.517, -0.08], [0.24, 0, 0.19], 0.237, -0.35, 0.023);
  }
  if (k.close)
    for (let i = 0; i < 15; i++) {
      const a = i * 2.4,
        r = 0.03 + (i % 4) * 0.012;
      k.put(
        "body",
        "ball",
        i % 3 === 0 ? l.b : l.c,
        [r * 2, r * 1.2, r * 2],
        [sin(a) * 0.658, 0.105, cos(a) * 0.658],
      );
    }
}

function grove(k: Kit, l: Look) {
  clear(k, "head");
  // Crooked limbs carry clusters of pointed leaves instead of a ball canopy.
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4,
      x = sin(a),
      z = cos(a),
      r = 0.404 + 0.065 * (i % 3),
      h = 0.423 + 0.142 * (i % 3);
    const twig = k.j("twig" + i, "head", x * 0.125, -0.072, z * 0.125, [0, 0, 0], "twig");
    k.sweep(
      twig,
      l.c,
      [
        [0, 0, 0, 0.115],
        [x * 0.133, 0.261, z * 0.133, 0.094],
        [x * r, h - 0.174, z * r, 0.062],
        [x * (r + 0.043), h, z * (r + 0.043), 0.006],
      ],
      0,
      8,
      0.13,
    );
    for (let j = 0; j < (k.close ? 9 : 4); j++) {
      const u = a + j * 2.4,
        dx = sin(u),
        dz = cos(u),
        y = h - 0.179 + 0.041 * (j % 5);
      k.sweep(
        twig,
        [l.b, 0x7f9d36, 0x436a2f, 0xacc248][(j + i) % 4],
        [
          [x * r, y, z * r, 0.026],
          [x * r + dx * 0.115, y + 0.085, z * r + dz * 0.115, 0.134, 0.116],
          [x * r + dx * 0.28, y + 0.064, z * r + dz * 0.28, 0.106, 0.063],
          [x * r + dx * 0.379, y - 0.023, z * r + dz * 0.379, 0.004],
        ],
        1,
        7,
      );
    }
    if (i % 2 === 0)
      k.horn(
        twig,
        0xcda754,
        [x * r, h - 0.19, z * r],
        [z * 0.72, 0, -x * 0.72],
        0.324,
        -z * 0.74,
        0.04,
      );
  }
  for (const s of sides) {
    k.sweep(
      "chest",
      0x38261b,
      [
        [s * 0.045, 0.608, 0.234, 0.036],
        [s * 0.15, 0.689, 0.239, 0.064],
        [s * 0.283, 0.735, 0.205, 0.048],
        [s * 0.351, 0.851, 0.083, 0.004],
      ],
      1,
      8,
      0.16,
    );
    k.sweep(
      "chest",
      0x94643c,
      [
        [s * 0.11, 0.035, 0.259, 0.02],
        [s * 0.207, 0.234, 0.221, 0.069],
        [s * 0.229, 0.448, 0.189, 0.057],
        [s * 0.201, 0.617, 0.183, 0.023],
        [s * 0.273, 0.934, 0.052, 0.01],
      ],
      0,
      8,
      0.12,
    );
    const shin = "shin" + side(s);
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * 0.09;
      k.sweep(
        shin,
        l.c,
        [
          [0, 0.086, 0, 0.061],
          [x * 0.75, -0.112, 0.069, 0.049],
          [x, -0.19, 0.217, 0.043],
          [x * 1.35, -0.218, 0.299, 0.002],
        ],
        0,
        7,
        0.1,
      );
    }
  }
}

function bloom(k: Kit, l: Look) {
  const vine = k.species === "bocaCipo";
  for (let i = 0; i < 4; i++) {
    const name = "neck" + i;
    clear(k, name);
    const r = 0.112 - 0.011 * i;
    k.sweep(
      name,
      l.c,
      [
        [0, -0.052, 0, r * 0.83],
        [0, 0.013, 0, r * 1.11],
        [0, 0.162, 0.012, r],
        [0, 0.25, 0.004, r * 0.89],
        [0, 0.326, 0, r * 0.73],
      ],
      0,
      12,
      0.094,
    );
    const s = i % 2 ? 1 : -1;
    k.sweep(
      name,
      vine ? 0x83bc45 : 0x739337,
      [
        [0, 0.048, 0, 0.016],
        [s * 0.193, 0.106, -0.022, 0.092, 0.029],
        [s * 0.291, 0.188, -0.122, 0.074, 0.016],
        [s * 0.327, 0.301, -0.132, 0.003],
      ],
      2,
      8,
    );
  }
  for (const s of sides) {
    const leaf = k.j("sepal" + side(s), "head", s * 0.126, 0.07, -0.015, [0, 0, 0], "sepals");
    k.sweep(
      leaf,
      vine ? 0xce282f : 0x984468,
      [
        [0, 0, 0, 0.054],
        [s * 0.214, 0.2, 0.059, 0.161, 0.056],
        [s * 0.28, 0.409, 0.12, 0.097, 0.031],
        [s * 0.25, 0.496, 0.237, 0.004],
      ],
      2,
      10,
      0.08,
    );
    k.sweep(
      leaf,
      l.g,
      [
        [0, 0.037, 0.056, 0.017],
        [s * 0.215, 0.206, 0.118, 0.011],
        [s * 0.28, 0.41, 0.154, 0.005],
      ],
      2,
      5,
    );
    for (const j of ["head", "jaw"]) {
      const f = j === "head" ? 1 : -1;
      k.sweep(
        j,
        0xf39274,
        [
          [s * 0.32, f * 0.036, 0.22, 0.041],
          [s * 0.29, f * 0.041, 0.481, 0.05],
          [s * 0.168, f * 0.034, 0.621, 0.038],
          [0, f * 0.039, 0.673, 0.032],
        ],
        1,
        9,
      );
      for (let i = 1; i <= 5; i++) {
        const a = i * 0.278;
        k.horn(
          j,
          0xffebb9,
          [s * 0.308 * sin(a), f * 0.036, 0.251 + 0.394 * cos(a)],
          [f > 0 ? PI + 0.26 : -0.32, 0, s * 0.19 * f],
          i % 2 ? 0.131 : 0.088,
          f * 0.46,
          0.024,
        );
      }
    }
  }
}

function exoskeleton(k: Kit, l: Look) {
  const shadow = k.species === "aranhaSombra";
  for (const s of sides) {
    const palp = k.j("palp" + side(s), "head", s * 0.128, -0.036, 0.125, [0, 0, 0], "palps");
    k.sweep(
      palp,
      l.b,
      [
        [0, 0, 0, 0.047],
        [s * 0.072, -0.028, 0.084, 0.044],
        [s * 0.062, -0.067, 0.188, 0.032],
        [s * 0.029, -0.12, 0.238, 0.001],
      ],
      0,
      8,
      0.09,
    );
    k.sweep(
      "head",
      l.c,
      [
        [0, 0.066, 0.154, 0.028],
        [s * 0.112, 0.121, 0.127, 0.04],
        [s * 0.169, 0.056, 0.104, 0.025],
        [s * 0.221, 0.021, 0.041, 0.002],
      ],
      1,
      7,
    );
    if (l.shell) {
      k.sweep(
        "body",
        0xdba837,
        [
          [s * 0.17, 0.09, 0.301, 0.066],
          [s * 0.196, 0.207, 0.178, 0.207, 0.17],
          [s * 0.204, 0.237, -0.147, 0.22, 0.212],
          [s * 0.172, 0.19, -0.434, 0.19, 0.136],
          [s * 0.095, 0.121, -0.646, 0.027],
        ],
        0,
        14,
        0.04,
      );
      for (let i = 0; i < 3; i++)
        k.sweep(
          "body",
          0x805128,
          [
            [s * 0.08, 0.412, -0.066 * i, 0.01],
            [s * (0.113 + i * 0.067), 0.426 - i * 0.007, -0.174, 0.014],
            [s * 0.195, 0.337, -0.422, 0.008],
            [s * 0.137, 0.23, -0.595, 0.002],
          ],
          0,
          6,
        );
    } else if (l.sting) {
      for (let j = 0; j < 6; j++) {
        const w = 0.117 - j * 0.012;
        k.sweep(
          "tail" + j,
          0x92c4bf,
          [
            [s * w, 0.038, 0, 0.026],
            [s * w * 1.24, 0.119, 0, 0.039],
            [s * w, 0.221, 0, 0.016],
            [s * w * 1.17, 0.25, -0.062, 0.003],
          ],
          2,
          5,
          0.12,
        );
      }
    } else {
      for (let i = 0; i < 5; i++) {
        const z = -0.095 - i * 0.125,
          h = 0.093 + 0.26 * Math.sqrt(1 - ((z + 0.36) / 0.43) ** 2);
        k.sweep(
          "abd",
          shadow ? 0x854491 : 0xd7a556,
          [
            [s * 0.13, h - 0.041, z, 0.028],
            [s * 0.263, h - 0.092, z - 0.039, 0.046],
            [s * (shadow ? 0.44 : 0.353), h - (shadow ? 0.015 : 0.156), z - 0.143, 0.003],
          ],
          2,
          8,
          0.1,
        );
      }
      if (shadow)
        k.horn("abd", l.b, [s * 0.149, 0.241, -0.619], [-0.69, 0, -s * 0.32], 0.479, -0.97, 0.074);
    }
  }
  for (let i = 0; i < (l.legs ?? 8); i++) {
    const s = i % 2 ? -1 : 1;
    k.sweep(
      "shin" + i,
      l.b,
      [
        [0, 0.019, 0, 0.061],
        [s * 0.037, -0.088, 0, 0.065],
        [s * 0.085, -0.206, 0, 0.052],
        [s * 0.153, -0.287, -0.012, 0.002],
      ],
      2,
      7,
    );
    if (k.close)
      for (let j = 0; j < 5; j++)
        k.horn(
          "leg" + i,
          0x271e27,
          [s * (0.14 + 0.063 * j), 0.053, 0],
          [0.26, 0, -s * 0.43],
          0.089 - 0.007 * j,
          0.25,
          0.009,
          3,
        );
  }
}

function insect(k: Kit, l: Look) {
  const glass = k.species === "vespaVidro";
  clear(k, "abd");
  k.sweep(
    "abd",
    l.c,
    [
      [0, 0, 0, 0.083],
      [0, 0, -0.123, 0.087],
      [0, -0.014, -0.286, 0.161, 0.174],
      [0, -0.038, -0.42, 0.143, 0.162],
      [0, -0.092, -0.583, 0.082],
      [0, -0.149, -0.692, 0.01],
    ],
    0,
    12,
  );
  for (let j = 0; j < 4; j++) {
    const w = [0.149, 0.165, 0.149, 0.126][j],
      z = -0.224 - j * 0.074;
    k.sweep(
      "abd",
      j % 2 ? l.b : glass ? 0x638dcd : 0x7e2031,
      [
        [0, -0.014 - j * 0.013, z, w, w * 1.14],
        [0, -0.021 - j * 0.014, z - 0.036, w, w * 1.14],
      ],
      0,
      12,
    );
  }
  if (glass)
    k.sweep(
      "abd",
      l.b,
      [
        [0, -0.116, -0.625, 0.036],
        [0, -0.234, -0.79, 0.029],
        [0, -0.273, -0.896, 0.002],
      ],
      0,
      6,
    );
  for (const s of sides) {
    const a = side(s);
    k.sweep(
      "head",
      l.b,
      [
        [s * 0.079, -0.034, 0.084, 0.029],
        [s * 0.11, -0.069, 0.179, 0.028],
        [s * 0.036, -0.112, 0.214, 0.003],
      ],
      0,
      7,
    );
    for (let i = 0; i < 2; i++) {
      const wing = "wing" + i + a,
        w = (glass ? 1.04 : 0.854) - 0.221 * i;
      clear(k, wing);
      k.sweep(
        wing,
        glass ? 0x91dce9 : 0xaf9893,
        [
          [0, 0, 0, 0.023, 0.009],
          [s * w * 0.32, 0.02, -0.042, 0.097, 0.01],
          [s * w * 0.74, 0.058, -0.089, 0.151, 0.012],
          [s * w * 0.946, 0.101, -0.075, 0.089, 0.009],
          [s * w, 0.13, -0.047, 0.003],
        ],
        2,
        11,
        0.04,
      );
      for (let j = 0; j < 4; j++)
        k.sweep(
          wing,
          j === 0 ? l.b : l.c,
          [
            [0, 0.011, 0, 0.011],
            [s * w * 0.4, 0.041, 0.05 - j * 0.06, 0.008],
            [s * w * 0.723, 0.075, 0.059 - j * 0.09, 0.006],
            [s * w * 0.96, 0.122, -0.026 - j * 0.03, 0.002],
          ],
          1,
          5,
        );
    }
    for (let i = 0; i < 3; i++) {
      const leg = "leg" + i + a;
      clear(k, leg);
      k.sweep(
        leg,
        l.c,
        [
          [0, 0, 0, 0.024],
          [s * 0.1, -0.112, 0.18 - i * 0.16, 0.02],
          [s * 0.082, -0.263, 0.223 - i * 0.21, 0.015],
          [s * 0.054, -0.42, 0.228 - i * 0.25, 0.009],
          [0, -0.437, 0.27 - i * 0.24, 0.002],
        ],
        0,
        7,
      );
    }
  }
}

function spirits(k: Kit, l: Look) {
  const djinn = l.a === "genio";
  const cloth = djinn ? 0x34648a : l.scythe ? 0x32213f : l.veil ? 0x8fbbd4 : 0x497975;
  const trim = djinn ? 0xf8c770 : l.scythe ? 0xbd9a72 : l.veil ? 0xf8fcff : 0xb9ddc3;
  clear(k, "body");
  clear(k, "chest");
  k.sweep(
    "chest",
    l.c,
    [
      [0, -0.2, -0.06, 0.097],
      [0, 0.03, 0, 0.159, 0.119],
      [0, 0.19, 0, 0.176, 0.138],
      [0, 0.366, 0.003, djinn ? 0.341 : 0.26, djinn ? 0.196 : 0.165],
      [0, 0.465, -0.023, djinn ? 0.316 : 0.237, 0.146],
      [0, 0.534, -0.029, 0.108],
    ],
    0,
    18,
    0.041,
  );
  for (let i = 0; i < (djinn ? 5 : 3); i++) {
    const name = "tail" + i;
    clear(k, name);
    const w = djinn ? 0.221 - i * 0.036 : 0.195 - i * 0.055;
    k.sweep(
      name,
      i % 2 ? cloth : l.c,
      [
        [0, 0.152, 0, w * 1.08],
        [0, 0.05, 0, w],
        [0, -0.083, 0, w * 0.79],
        [0, -0.165, 0, w * 0.63],
      ],
      0,
      11,
      0.079,
    );
  }
  for (let i = 0; i < 9; i++) {
    const a = (i * TAU) / 9,
      x = sin(a),
      z = cos(a);
    const fold = k.j("fold" + i, "body", x * 0.115, 0.216, z * 0.086, [0, 0, 0], "fold");
    const len = (i % 3) * 0.082;
    const path: Ring[] = [];
    for (let j = 0; j <= 6; j++) {
      const t = j / 6,
        angle = a + t * (djinn ? 4.4 : 1.02),
        r = djinn ? 0.193 + 0.108 * sin(t * PI) : 0.204 + t * 0.175;
      path.push([
        sin(angle) * r - x * 0.115,
        -t * (0.747 + len),
        cos(angle) * r - z * 0.086 - 0.134 * t * t,
        0.018 + 0.102 * sin(PI * t),
        0.051 * (1 - t) + 0.005,
      ]);
    }
    k.sweep(fold, i % 2 ? l.c : cloth, path, 0, 9, 0.067);
    if (k.close && i % 2 === 0)
      k.sweep(
        fold,
        trim,
        path.map(([x, y, z, w]) => [x + w * 0.81, y, z + 0.01, 0.009]),
        0,
        6,
      );
  }
  for (const s of sides) {
    const sign = side(s);
    for (let i = 0; i < 3; i++) {
      const y = 0.481 - i * 0.064,
        w = 0.256 - 0.036 * i;
      k.sweep(
        "chest",
        i === 0 ? trim : cloth,
        [
          [s * w, y, -0.127, 0.024],
          [s * (w + 0.033), y + 0.011, 0.022, 0.036],
          [s * w * 0.56, y - 0.021, 0.155, 0.03],
          [0, y - 0.086, 0.19, 0.016],
        ],
        1,
        8,
      );
    }
    const cuff = "fore" + sign;
    k.sweep(
      cuff,
      cloth,
      [
        [0, 0, 0, 0.087],
        [0, -0.085, 0, 0.093],
        [0, -0.25, -0.042, 0.126, 0.145],
        [0, -0.309, -0.077, 0.158, 0.169],
      ],
      0,
      13,
      0.12,
    );
    k.sweep(
      cuff,
      trim,
      [
        [0, -0.264, -0.05, 0.139, 0.149],
        [0, -0.29, -0.064, 0.15, 0.163],
      ],
      0,
      13,
      0.11,
    );
    if (djinn) {
      for (let j = 0; j < 3; j++)
        k.sweep(
          "head",
          j === 1 ? trim : cloth,
          [
            [s * 0.094, 0.214, 0.064, 0.035],
            [s * 0.16, 0.304 + j * 0.038, -0.01, 0.063],
            [s * 0.219, 0.39 + j * 0.037, -0.086, 0.046],
            [s * 0.087, 0.577 - j * 0.042, -0.19, 0.005],
          ],
          0,
          9,
        );
      k.horn(
        "jaw",
        0x292228,
        [s * 0.036, 0.032, 0.091],
        [PI - 0.184, 0, s * 0.171],
        0.195,
        0.87,
        0.035,
      );
    } else {
      k.sweep(
        "head",
        trim,
        [
          [0, 0.252, 0.136, 0.013],
          [s * 0.144, 0.189, 0.117, 0.018],
          [s * 0.168, 0.039, 0.06, 0.018],
          [s * 0.176, -0.142, 0.043, 0.004],
        ],
        0,
        8,
      );
      if (l.veil) {
        for (let i = 0; i < 4; i++)
          k.horn(
            "head",
            i % 2 ? trim : cloth,
            [s * (0.017 + i * 0.035), 0.231, 0.068],
            [-0.265, 0, -s * 0.149 * i],
            0.216 + 0.083 * cos(i * 2),
            -0.21,
            0.025,
          );
      } else if (l.scythe) {
        k.horn(
          "head",
          trim,
          [s * 0.125, 0.221, -0.021],
          [-0.37, 0, -s * 0.85],
          0.447,
          -1.95,
          0.049,
        );
        k.sweep(
          "head",
          0x141123,
          [
            [s * 0.014, 0.174, 0.126, 0.023],
            [s * 0.091, 0.207, 0.109, 0.026],
            [s * 0.143, 0.234, 0.108, 0.009],
          ],
          1,
          7,
        );
      } else
        for (let i = 0; i < 3; i++)
          k.sweep(
            "head",
            cloth,
            [
              [s * 0.133, 0.166, -0.05, 0.032],
              [s * 0.243, 0.185, -0.165, 0.043],
              [s * (0.282 + i * 0.043), 0.128 + i * 0.106, -0.304, 0.004],
            ],
            1,
            7,
          );
    }
  }
  k.shine("chest", "gem", l.g, [0.074, 0.169, 0.065], [0, 0.309, 0.192]);
}

function cores(k: Kit, l: Look) {
  const ice = k.species === "geada",
    mirror = k.species === "espelhoVivo";
  clear(k, "body");
  const metal = ice ? 0x457fa6 : mirror ? 0xd49c75 : 0xb56b27;
  const axis = k.j("iris", "body", 0, 0, 0);
  if (ice) {
    k.put(axis, "rock2", 0x326181, [0.467, 0.492, 0.46]);
    for (let i = 0; i < 6; i++) {
      const a = (i * PI) / 3,
        x = sin(a),
        y = cos(a);
      k.sweep(
        axis,
        i % 2 ? 0x77bddb : l.c,
        [
          [x * 0.081, y * 0.081, 0, 0.116],
          [x * 0.239, y * 0.239, -0.044, 0.117],
          [x * 0.37, y * 0.37, -0.023, 0.048],
          [x * 0.49, y * 0.49, 0, 0.002],
        ],
        2,
        6,
        0.17,
      );
      for (const s of sides)
        k.sweep(
          axis,
          l.b,
          [
            [x * 0.25, y * 0.25, 0.028, 0.033],
            [x * 0.285 + y * 0.094 * s, y * 0.285 - x * 0.094 * s, 0.048, 0.037],
            [x * 0.313 + y * 0.121 * s, y * 0.313 - x * 0.121 * s, 0.069, 0.002],
          ],
          2,
          6,
        );
    }
  } else if (mirror) {
    k.put(axis, "ball", 0x343555, [0.703, 0.961, 0.175]);
    k.put(axis, "ball", 0x5c9cac, [0.579, 0.835, 0.18]);
    for (let i = 0; i < 12; i++) {
      const a = (i * PI) / 6;
      k.put(
        axis,
        "gem",
        i % 2 ? 0x79c0c5 : metal,
        [0.15, 0.273, 0.131],
        [sin(a) * 0.338, cos(a) * 0.467, 0],
        [0, 0, -a],
      );
    }
    k.put(axis, "ring", 0xffdfa8, [0.606, 0.85, 0.7]);
  } else {
    k.shine(axis, "ball", 0xffe2a0, [0.314, 0.5, 0.304]);
    for (let j = 0; j < 6; j++) {
      const a = (j * PI) / 3,
        x = sin(a),
        z = cos(a);
      k.sweep(
        axis,
        j % 2 ? 0xffe6ac : metal,
        [
          [0, -0.476, 0, 0.008],
          [x * 0.142, -0.23, z * 0.142, 0.057],
          [x * 0.218, -0.044, z * 0.218, 0.031],
          [x * 0.152, 0.191, z * 0.152, 0.024],
          [0, 0.439, 0, 0.006],
        ],
        0,
        8,
      );
    }
    k.put(axis, "ring", metal, [0.24, 0.24, 0.36], [0, 0.423, 0]);
  }
  k.put(axis, "ball", 0x0f1a2c, [0.242, 0.149, 0.063], [0, 0.016, 0.231]);
  k.shine(axis, "ball", l.g, [0.068, 0.132, 0.027], [0, 0.016, 0.267]);
  for (let i = 0; i < 6; i++) {
    const orb = "orb" + i;
    clear(k, orb);
    if (ice)
      k.sweep(
        orb,
        l.c,
        [
          [0, -0.214, 0, 0.002],
          [0, -0.034, 0, 0.067],
          [0, 0.104, 0, 0.074],
          [0, 0.17, 0, 0.021],
        ],
        0,
        5,
        0.22,
      );
    else if (mirror)
      k.put(
        orb,
        "gem",
        i % 2 ? l.b : 0x97cddd,
        [0.21, 0.456, 0.066],
        [0, 0, 0],
        [0, 0, i % 2 ? 0.27 : -0.27],
      );
    else
      k.sweep(
        orb,
        l.c,
        [
          [0, -0.224, 0, 0.002],
          [0, -0.075, 0.054, 0.058, 0.032],
          [0, 0.075, 0.035, 0.081, 0.031],
          [0, 0.21, -0.038, 0.003],
        ],
        0,
        8,
      );
    k.shine(orb, "gem", l.g, [0.048, 0.171, 0.058], [0, 0.001, 0.052]);
  }
}

function bog(k: Kit, l: Look) {
  clear(k, "body");
  k.sweep(
    "body",
    l.c,
    [
      [0, -0.01, -0.5, 0.08],
      [0, -0.004, -0.332, 0.312, 0.249],
      [0, 0.037, -0.004, 0.441, 0.334],
      [0, 0.085, 0.283, 0.367, 0.238],
      [0, 0.118, 0.441, 0.236, 0.125],
    ],
    0,
    18,
  );
  const throat = k.j("throat", "body", 0, -0.06, 0.229);
  k.sweep(
    throat,
    l.b,
    [
      [0, -0.242, -0.221, 0.06],
      [0, -0.169, -0.117, 0.265, 0.178],
      [0, -0.081, 0.014, 0.323, 0.26],
      [0, 0.064, 0.047, 0.324, 0.243],
      [0, 0.126, 0.047, 0.284, 0.198],
    ],
    0,
    16,
    0.056,
  );
  for (const s of sides) {
    k.sweep(
      "head",
      0x758744,
      [
        [s * 0.112, 0.131, 0.17, 0.041],
        [s * 0.23, 0.304, 0.081, 0.083],
        [s * 0.303, 0.373, -0.04, 0.035],
        [s * 0.344, 0.421, -0.096, 0.003],
      ],
      0,
      9,
      0.043,
    );
    for (const f of ["F", "B"])
      for (let j = -1; j <= 1; j++) {
        const shin = "shin" + f + side(s);
        const z = f === "B" ? 0.176 : 0.107;
        k.sweep(
          shin,
          l.c,
          [
            [0, -0.081, 0.053, 0.034],
            [j * 0.067, -0.093, z, 0.032],
            [j * 0.133, -0.107, z + 0.139 - j * j * 0.034, 0.017],
            [j * 0.142, -0.105, z + 0.161 - j * j * 0.034, 0.033, 0.012],
          ],
          0,
          7,
        );
      }
    if (k.close)
      for (let j = 0; j < 8; j++)
        k.put(
          "body",
          "ball",
          j % 2 ? 0x434723 : 0x98aa53,
          [0.083, 0.07, 0.095],
          [s * (0.161 + 0.059 * sin(j * 4)), 0.311 - 0.007 * (j - 3) ** 2, -0.364 + j * 0.076],
        );
  }
}

function haunt(k: Kit, l: Look) {
  for (const s of sides) {
    const sideName = side(s);
    if (l.a === "olho") {
      const lid = k.j("lid" + sideName, "head", 0, 0, 0.097, [0, 0, 0], "blink");
      for (let j = 0; j < 4; j++) {
        const path: Ring[] = [];
        for (let i = 0; i <= 12; i++) {
          const a = (i * PI) / 12;
          path.push([
            0.376 * cos(a),
            s * (0.279 + j * 0.019) * sin(a),
            0.051 + (0.218 - j * 0.05) * sin(a),
            0.044,
            0.062,
          ]);
        }
        k.sweep(lid, j ? l.c : l.b, path, 1, 8);
      }
      k.shine("head", "ball", 0xfffded, [0.066, 0.08, 0.021], [s * 0.089, 0.087, 0.505]);
    } else if (l.a === "mariposaLuto") {
      const streamer = k.j(
        "silk" + sideName,
        "hindwing" + sideName,
        s * 0.385,
        -0.23,
        0,
        [0, 0, 0],
        "streamers",
      );
      k.sweep(
        streamer,
        l.b,
        [
          [0, 0.069, 0, 0.043],
          [s * 0.14, -0.124, -0.039, 0.078, 0.024],
          [s * 0.17, -0.299, -0.107, 0.041, 0.014],
          [s * 0.067, -0.523, -0.231, 0.013],
          [s * 0.012, -0.612, -0.27, 0.002],
        ],
        0,
        9,
      );
      k.shine(streamer, "gem", l.g, [0.064, 0.12, 0.038], [s * 0.17, -0.299, -0.086]);
    } else if (l.a === "sineiroOco") {
      const chain = k.j("chain" + sideName, "chest", s * 0.331, 0.6, 0.053, [0, 0, 0], "streamers");
      for (let i = 0; i < 6; i++)
        k.put(
          chain,
          "ring",
          i % 2 ? 0xd09959 : 0x628474,
          [0.066, 0.132, 0.339],
          [s * 0.015, -0.086 * i, 0.063],
          [0, i % 2 ? 1.06 : 0.113, 0],
        );
      k.put(chain, "gem", l.b, [0.119, 0.21, 0.094], [s * 0.015, -0.526, 0.063]);
    } else if (l.a === "caoOssario") {
      const mane = k.j("mane" + sideName, "neck", s * 0.082, 0.099, 0.114, [0, 0, 0], "streamers");
      for (let i = 0; i < 6; i++)
        k.sweep(
          mane,
          i % 2 ? 0x5e2d34 : 0x321c2b,
          [
            [s * 0.064, 0.005, i * 0.023, 0.038],
            [s * 0.137, 0.106 - i * 0.028, -0.078 + i * 0.02, 0.064, 0.031],
            [s * 0.191, 0.181 - i * 0.052, -0.201 + i * 0.016, 0.004],
          ],
          2,
          7,
        );
      k.sweep(
        "head",
        0x633834,
        [
          [s * 0.067, 0.199, 0.164, 0.009],
          [s * 0.108, 0.172, 0.162, 0.006],
          [s * 0.088, 0.129, 0.211, 0.003],
        ],
        1,
        5,
      );
    } else {
      const plume = k.j(
        "ribbon" + sideName,
        "chest",
        s * (l.a === "abismo" ? 0.374 : 0.172),
        0.492,
        -0.102,
        [0, 0, 0],
        "streamers",
      );
      for (let j = 0; j < 3; j++) {
        const x = s * (0.122 + 0.086 * j);
        k.sweep(
          plume,
          j === 1 ? l.b : l.c,
          [
            [0, 0, 0, 0.069],
            [x, 0.144, -0.062, 0.079, 0.041],
            [x * 1.48, 0.043 - j * 0.089, -0.101, 0.052, 0.027],
            [x * 1.36, -0.366 - j * 0.139, -0.244, 0.025, 0.012],
            [x * 1.51, -0.507 - j * 0.136, -0.251, 0.002],
          ],
          0,
          8,
        );
        if (l.a === "titereiro")
          k.shine(
            plume,
            "ring",
            0xedb066,
            [0.064, 0.124, 0.2],
            [x * 1.46, -0.464 - j * 0.142, -0.249],
          );
      }
    }
  }
}

export function sculptWild(k: Kit, l: Look) {
  buildBody(k, l);
  wildAnatomy(k, l);
}
function buildBody(k: Kit, l: Look) {
  switch (l.a) {
    case "gosma":
      return ooze(k, l);
    case "arvore":
      return grove(k, l);
    case "planta":
      return bloom(k, l);
    case "aranha":
      return exoskeleton(k, l);
    case "inseto":
      return insect(k, l);
    case "alma":
    case "genio":
      return spirits(k, l);
    case "nucleo":
      return cores(k, l);
    case "sapo":
      return bog(k, l);
    case "olho":
    case "caoOssario":
    case "sineiroOco":
    case "mariposaLuto":
    case "titereiro":
    case "abismo":
      return haunt(k, l);
  }
}

export function poseWild(kind: string, rig: MonsterRig, s: PoseState) {
  const { tags } = rig,
    t = s.t + 1.371 * s.id,
    w = s.wind,
    h = s.hit;
  const live = (1 - s.dead) * (1 - s.daze),
    walk = Math.min(1, s.speed / 3);
  const body = tags.get("body")![0];
  const jaw = tags.get("jaw")?.[0];
  if (jaw) jaw.tx += live * (0.054 + 0.052 * sin(t * 2.17) + w * 0.16);
  switch (rig.look.a) {
    case "gosma": {
      const bell = tags.get("bell")![0];
      bell.tz += live * (0.106 * sin(2.92 * t) + walk * 0.172 * sin(s.phase));
      bell.tx += live * (h * 0.34 - w * 0.21);
      bell.my += live * (0.024 * sin(3.2 * t) + 0.09 * h - 0.05 * w);
      tags.get("watch")!.forEach((j) => (j.my += live * 0.014 * sin(2 * t)));
      break;
    }
    case "sapo": {
      const throat = tags.get("throat")![0];
      throat.mz += live * (0.061 * sin(3.4 * t) + 0.09 * w);
      throat.my -= live * (0.04 * sin(3.4 * t) + 0.067 * w);
      break;
    }
    case "aranha":
      for (let i = 0; i < (rig.look.legs ?? 8); i++) {
        const f = i % 2 ? -1 : 1;
        const shin = tags.get("shin" + i)![0];
        shin.tz -=
          f *
          live *
          (Math.max(0, cos(1.4 * s.phase + ((i >> 1) + (i % 2)) * PI)) * 0.36 * walk + 0.17 * w);
      }
      tags
        .get("palps")!
        .forEach(
          (j, i) => (j.ty += (i ? 1 : -1) * live * (0.19 * sin(t * 5.83) + w * 0.5 - h * 0.38)),
        );
      break;
    case "nucleo": {
      const iris = tags.get("iris")![0];
      iris.ty += live * (s.alert ? 0 : 0.42 * sin(t * 1.13));
      iris.tz += live * (0.17 * sin(t * 1.85) + 0.42 * w - 0.22 * h);
      tags.get("orb")!.forEach((j, i) => {
        j.my += live * (0.19 * sin(t * 2.71 + (i * PI) / 3) + 0.096 * w);
        j.tz += 0.49 * cos(t * 2.12 + i);
      });
      break;
    }
    case "inseto":
      tags.get("abd")![0].tx += live * (0.17 * sin(t * 6.22) + w * 0.71 - h * 0.79);
      body.tz += live * 0.09 * cos(t * 3.61);
      break;
    case "olho": {
      const blink = Math.max(0, cos(1.39 * t)) ** 80;
      tags
        .get("blink")!
        .forEach((j, i) => (j.tx += (i ? 1 : -1) * live * (0.91 * blink - 0.24 * w)));
      break;
    }
  }
  tags.get("streamers")?.forEach((j, i) => {
    j.tx += live * (0.244 * sin(t * 3.03 + i) + 0.52 * walk - 0.29 * w + 0.47 * h);
    j.tz += live * 0.136 * cos(t * 2.11 + i * PI);
  });
  tags.get("twig")?.forEach((j, i) => (j.tz += live * (0.081 * sin(t * 1.46 + i) + 0.18 * h)));
  tags
    .get("sepals")
    ?.forEach(
      (j, i) => (j.tz += (i ? 1 : -1) * live * (0.082 * cos(t * 2.43) + 0.61 * w - 0.38 * h)),
    );
  tags.get("fold")?.forEach((j, i) => {
    j.tx += live * (0.173 * sin(2.64 * t - i * 0.91) + walk * 0.47);
    j.tz += live * 0.24 * cos(t * 1.97 + i);
    if (kind === "djinn") j.ty += 0.35 * sin(t * 2.36 + i * 0.32);
  });
}
// Fine anatomy that isn't economical on the distant silhouette.
function wildAnatomy(k: Kit, l: Look) {
  const id = k.species;
  if (l.a === "gosma") {
    // A feeding slit with two rows of denticles, eyes recessed in the mantle.
    const jaw = bone(k, "jaw");
    for (const p of jaw.solid.splice(0)) p.dispose();
    k.sweep(
      "jaw",
      0x1a1013,
      [
        [-0.246, 0.012, -0.04, 0.002],
        [-0.162, 0.008, 0.018, 0.048, 0.031],
        [0, 0.012, 0.052, 0.089, 0.034],
        [0.124, 0.009, 0.026, 0.072, 0.031],
        [0.224, -0.018, -0.012, 0.006],
      ],
      1,
      15,
    );
    for (const s of sides) {
      const name = "pupil" + side(s);
      clear(k, name);
      const rim = l.bones ? 0x56372c : l.magma ? 0x211617 : 0x2f4521;
      k.sweep(
        name,
        rim,
        [
          [-s * 0.125, 0.027, -0.02, 0.003],
          [-s * 0.049, 0.04, 0.025, 0.032, 0.025],
          [s * 0.035, 0.045, 0.022, 0.03, 0.022],
          [s * 0.134, 0.068, -0.048, 0.006],
        ],
        1,
        9,
      );
      k.put(name, "ball", 0x111319, [0.131, 0.105, 0.086], [0, 0.004, 0.032]);
      k.shine(name, "ball", l.g, [0.058, 0.057, 0.024], [0, 0.007, 0.067]);
      k.put(name, "ball", 0x090611, [0.018, 0.061, 0.01], [0, 0.007, 0.08]);
      k.sweep(
        "jaw",
        rim,
        [
          [-0.24, 0.015, -0.04, 0.005],
          [-0.167, s * 0.03, 0.038, 0.019],
          [-0.012, s * 0.078, 0.064, 0.023],
          [0.125, s * 0.052, 0.053, 0.021],
          [0.214, -0.017, -0.016, 0.002],
        ],
        1,
        9,
      );
      if (!k.close) continue;
      for (let n = 0; n < 13; n++) {
        const x = (n - 6) * 0.028 + s * 0.006;
        const h = 0.066 - 0.98 * x * x;
        const len = 0.024 + 0.021 * (1 + Math.cos(2.65 * n + s)) * 0.5;
        k.sweep(
          "jaw",
          n % 3 ? 0xdbcea3 : 0xb49f6c,
          [
            [x, s * h, 0.078 - x * x, 0.012],
            [x * 0.98, s * (h - len * 0.59), 0.091 - x * x, 0.009],
            [x * 0.94, s * (h - len), 0.084 - x * x, 0.0005],
          ],
          0,
          6,
        );
      }
      for (let j = 0; j < 7; j++) {
        const t = 0.5 + j * 0.34,
          x = s * Math.sin(t),
          z = Math.cos(t);
        k.sweep(
          "bell",
          l.magma ? 0x351d16 : l.c,
          [
            [x * 0.23, 0.51, z * 0.23, 0.007],
            [x * 0.454, 0.264, z * 0.414, 0.016],
            [x * 0.577, 0.062, z * 0.537, 0.024],
            [x * 0.524, -0.121, z * 0.548, 0.006],
          ],
          0,
          7,
        );
      }
    }
    return;
  }
  if (!k.close) return;
  if (l.a === "aranha" || l.a === "inseto") {
    const fly = l.a === "inseto";
    if (fly) {
      for (const old of bone(k, "head").glow.splice(0)) old.dispose();
    }
    for (const s of sides) {
      if (fly) {
        k.put("head", "ball", 0x160e1a, [0.142, 0.172, 0.15], [s * 0.098, 0.047, 0.094]);
        for (let i = 0; i < 24; i++) {
          const t = i * 2.4,
            u = Math.sqrt((i + 0.5) / 24),
            x = u * cos(t),
            y = u * sin(t);
          k.put(
            "head",
            "gem",
            i % 4 === 1 ? l.b : id === "vespaVidro" ? 0x39617a : 0x712b2c,
            [0.027, 0.034, 0.026],
            [s * (0.1 + 0.059 * x), 0.048 + 0.078 * y, 0.103 + 0.069 * Math.sqrt(1 - u * u)],
          );
        }
        k.shine("head", "ball", l.g, [0.023, 0.027, 0.019], [s * 0.12, 0.077, 0.169]);
        k.sweep(
          "head",
          l.c,
          [
            [s * 0.058, 0.107, 0.07, 0.012],
            [s * 0.161, 0.238, 0.136, 0.008],
            [s * 0.209, 0.301, 0.133, 0.008],
            [s * 0.245, 0.31, 0.109, 0.016],
          ],
          0,
          6,
        );
      } else {
        for (let i = 0; i < (l.legs ?? 8); i++) {
          if ((i % 2 ? -1 : 1) !== s) continue;
          for (let j = 0; j < 10; j++) {
            const y = -0.034 - 0.04 * j;
            k.sweep(
              "shin" + i,
              j % 3 ? 0x332226 : l.b,
              [
                [0.028 * s, y, 0.009, 0.005],
                [s * (0.071 + 0.028 * sin(i + j * 2)), y - 0.063, 0.034 * cos(j * 2), 0.001],
              ],
              2,
              4,
            );
          }
        }
        k.sweep(
          "head",
          0x181119,
          [
            [s * 0.082, -0.061, 0.198, 0.032],
            [s * 0.09, -0.145, 0.225, 0.024],
            [s * 0.074, -0.199, 0.204, 0.016],
            [s * 0.032, -0.224, 0.133, 0.001],
          ],
          0,
          8,
        );
      }
      for (let j = 0; j < 16; j++) {
        const y = (j % 4) * 0.025,
          z = Math.floor(j / 4) * 0.033;
        k.sweep(
          "body",
          j % 2 ? l.b : 0x201718,
          [
            [s * (fly ? 0.106 : 0.178), 0.056 + y, 0.074 + z, 0.005],
            [s * (fly ? 0.194 : 0.273), 0.072 + y, 0.068 + z, 0.004],
            [s * (fly ? 0.211 : 0.307), 0.087 + y, 0.027 + z, 0.0006],
          ],
          1,
          4,
        );
      }
    }
  } else if (l.a === "sapo") {
    for (const s of sides) {
      // Tympanic membrane, iris, heavy eyelid and ridges along the jaw.
      k.put(
        "head",
        "ring",
        0x615129,
        [0.146, 0.16, 0.42],
        [s * 0.357, 0.072, -0.015],
        [0, s * 1.33, 0],
      );
      k.put("head", "ball", 0x473020, [0.041, 0.122, 0.123], [s * 0.358, 0.072, -0.015]);
      k.sweep(
        "head",
        0x465127,
        [
          [s * 0.116, 0.18, 0.134, 0.023],
          [s * 0.193, 0.288, 0.139, 0.036],
          [s * 0.251, 0.315, 0.122, 0.037],
          [s * 0.303, 0.254, 0.116, 0.032],
          [s * 0.346, 0.138, 0.07, 0.019],
        ],
        2,
        10,
      );
      k.sweep(
        "head",
        0x2d2d16,
        [
          [s * 0.373, 0.036, 0.006, 0.009],
          [s * 0.295, 0.007, 0.245, 0.016],
          [s * 0.135, -0.028, 0.301, 0.018],
          [0, -0.038, 0.316, 0.013],
        ],
        1,
        7,
      );
      k.put("head", "ball", 0x252016, [0.026, 0.016, 0.02], [s * 0.112, 0.103, 0.291]);
      for (let j = 0; j < 6; j++) {
        const y = 0.063 - j * 0.035;
        k.sweep(
          "throat",
          0xa08c50,
          [
            [s * 0.282, y, 0.117, 0.004],
            [s * 0.222, y - 0.02, 0.231, 0.009],
            [s * 0.107, y - 0.027, 0.292, 0.008],
            [0, y - 0.026, 0.294, 0.003],
          ],
          1,
          6,
        );
      }
    }
  } else if (l.a === "arvore" || l.a === "planta") {
    const tree = l.a === "arvore";
    const count = tree ? 18 : 8;
    for (let i = 0; i < count; i++) {
      const t = (i * TAU) / count,
        x = sin(t),
        z = cos(t);
      if (tree)
        k.sweep(
          "chest",
          i % 3 ? 0x342519 : 0x925d36,
          [
            [x * 0.262, -0.056, z * 0.209, 0.018],
            [x * 0.308, 0.052, z * 0.265, 0.026],
            [x * 0.295 + 0.038 * sin(i), 0.266, z * 0.248, 0.021],
            [x * 0.331, 0.467, z * 0.254, 0.027],
            [x * 0.269, 0.601, z * 0.19, 0.012],
          ],
          0,
          6,
          0.11,
        );
      else
        for (let j = 0; j < 4; j++) {
          const r = 0.113 - j * 0.01;
          k.sweep(
            "neck" + j,
            i % 2 ? 0x3d6026 : 0x9fa347,
            [
              [x * r, 0, z * r, 0.005],
              [x * r + 0.03 * sin(t + j), 0.12, z * r, 0.009],
              [x * r, 0.24, z * r, 0.004],
            ],
            0,
            5,
          );
          if ((i + j) % 3 === 0)
            k.horn(
              "neck" + j,
              0xbda555,
              [x * r, 0.078, z * r],
              [z * 1.7, 0, -x * 1.7],
              0.063,
              -0.64,
              0.015,
              3,
            );
        }
    }
  } else if (l.a === "alma" || l.a === "genio") {
    const djinn = l.a === "genio",
      skin = djinn ? l.c : l.scythe ? 0x977566 : 0xd6cebc;
    k.sweep(
      "head",
      skin,
      [
        [0, 0.077, 0.093, 0.027, 0.024],
        [0, 0.119, 0.119, 0.019, 0.022],
        [0, 0.154, 0.092, 0.012, 0.009],
      ],
      0,
      10,
    );
    for (const s of sides) {
      k.sweep(
        "head",
        skin,
        [
          [s * 0.008, 0.148, 0.135, 0.012],
          [s * 0.049, 0.176, 0.123, 0.019],
          [s * 0.087, 0.176, 0.083, 0.016],
          [s * 0.123, 0.148, 0.021, 0.009],
        ],
        1,
        8,
      );
      k.sweep(
        "head",
        skin,
        [
          [s * 0.012, 0.041, 0.087, 0.013],
          [s * 0.084, 0.092, 0.089, 0.024],
          [s * 0.111, 0.111, 0.034, 0.016],
        ],
        1,
        7,
      );
      for (let i = 0; i < 5; i++) {
        const x = 0.027 + i * 0.034,
          y = 0.235 - 0.011 * i;
        k.sweep(
          "chest",
          i % 2 ? l.c : l.b,
          [
            [s * x, 0.456, 0.127, 0.018],
            [s * (x * 0.87), 0.351, 0.161, 0.016],
            [s * (x * 0.65), y, 0.137, 0.013],
            [s * x * 0.47, 0.07, 0.097, 0.003],
          ],
          0,
          8,
        );
      }
      for (let i = 0; i < 4; i++) {
        const x = s * (0.061 - i * 0.034),
          len = 0.173 - 0.017 * Math.abs(i - 1);
        k.sweep(
          "fore" + side(s),
          skin,
          [
            [x * 0.5, -0.241, 0.006, 0.021],
            [x, -0.327, 0.069, 0.015],
            [x * 1.21, -0.313 - len * 0.53, 0.101, 0.011],
            [x * 1.28, -0.306 - len, 0.086, 0.002],
          ],
          0,
          7,
        );
      }
    }
  } else if (l.a === "olho" || l.a === "nucleo") {
    const big = l.a === "olho",
      j = big ? "head" : "iris";
    for (let i = 0; i < 48; i++) {
      const a = (i * TAU) / 48,
        x = cos(a),
        y = sin(a),
        u = 0.69 + 0.28 * cos(i * 2.37);
      const r: Ring[] = big
        ? [
            [x * 0.192, y * 0.192, 0.446, 0.003],
            [x * 0.141, y * 0.141, 0.492, 0.008],
            [x * 0.071 * u, y * 0.124 * u, 0.514, 0.002],
          ]
        : [
            [x * 0.119, 0.016 + y * 0.068, 0.247, 0.003],
            [x * 0.088, 0.016 + y * 0.061, 0.256, 0.004],
            [x * 0.042, 0.016 + y * 0.053, 0.268, 0.001],
          ];
      k.sweep(j, i % 4 ? l.b : 0x312136, r, 2, 4);
    }
  } else if (l.a === "titereiro" || l.a === "abismo" || l.a === "sineiroOco") {
    for (const s of sides)
      for (let i = 0; i < 4; i++) {
        const y = 0.473 - i * 0.071,
          w = l.a === "abismo" ? 0.328 : 0.209;
        k.sweep(
          "chest",
          l.a === "sineiroOco" ? 0x9d7955 : 0xc09b75,
          [
            [s * w, y - 0.017, 0.012, 0.011],
            [s * w * 0.84, y, 0.107, 0.018],
            [s * w * 0.41, y - 0.046, 0.15, 0.016],
            [s * 0.015, y - 0.095, 0.142, 0.005],
          ],
          1,
          8,
        );
      }
  } else if (l.a === "caoOssario" || l.a === "mariposaLuto") {
    const moth = l.a === "mariposaLuto";
    for (const s of sides)
      for (let i = 0; i < 14; i++) {
        const z = (i % 7) * 0.028;
        k.sweep(
          moth ? "hindwing" + side(s) : "neck",
          i % 3 ? l.b : l.c,
          moth
            ? [
                [s * 0.13, 0, -z, 0.007],
                [s * 0.27, 0.01, -0.088 - z, 0.006],
                [s * (0.43 + 0.07 * cos(i)), 0.011, -0.17 - z, 0.001],
              ]
            : [
                [s * 0.049, 0.108, z, 0.017],
                [s * 0.113, 0.152, z - 0.054, 0.012],
                [s * 0.212, 0.176, z - 0.155, 0.001],
              ],
          1,
          5,
        );
      }
  }
}
