import type { Group } from "three";
import type { RaceId } from "../races";
import { halo, loft, oval, sides, sweep, tint } from "./sculpt.ts";

const ink = 0x21191b;
const ivory = 0xffedce;
type Face = RaceId | "bandido" | "zumbi" | "demonio";

export function face(head: Group, id: Face, skin: number, hair: number, trim: number) {
  const strong = id === "orc" || id === "anao" || id === "gelo";
  const beard = id === "anao" || id === "gelo";
  const scale = id === "draconato";
  const hollow = id === "zumbi" || id === "sombrio" || id === "demonio";
  const magic = hollow || scale || id === "espirito" || id === "gelo";
  const shadow = tint(skin, 0.57);
  const jaw = strong ? 0.098 : 0.077;
  const chin = scale ? 0.089 : strong ? 0.044 : 0.034;
  loft(
    head,
    skin,
    [
      [-0.117, 0.042, 0.042, chin + 0.014],
      [-0.098, jaw * 0.91, 0.071, chin],
      [-0.058, jaw, 0.087, chin * 0.54],
      [-0.02, 0.098, 0.102, 0.004],
      [0.027, 0.097, 0.109, -0.005],
      [0.072, 0.092, 0.101, -0.009],
      [0.105, 0.067, 0.075, -0.013],
      [0.125, 0.017, 0.03, -0.015],
    ],
    "matte",
    20,
  );
  const mouth = scale ? 0.162 : strong ? 0.116 : 0.108;
  if (scale) {
    oval(head, skin, [0, -0.044, 0.106], [0.075, 0.041, 0.072]);
    for (let i = 0; i < 5; i++) {
      const z = 0.048 - i * 0.041;
      sweep(
        head,
        trim,
        [
          [0, 0.089, z, 0.022],
          [0, 0.15, z - 0.039, 0.012],
          [0, 0.179, z - 0.08, 0.001],
        ],
        "steel",
        5,
      );
    }
  } else {
    loft(
      head,
      skin,
      [
        [-0.049, 0.012, 0.01, 0.11],
        [-0.04, 0.02, 0.021, 0.114],
        [-0.028, 0.016, 0.022, 0.117],
        [0.016, 0.011, 0.015, 0.1],
        [0.034, 0.012, 0.011, 0.09],
      ],
      "matte",
      8,
    );
  }
  oval(head, shadow, [0, -0.075, mouth - 0.004], [0.033, 0.007, 0.006]);
  oval(head, ink, [0, -0.068, mouth], [0.036, id === "zumbi" ? 0.016 : 0.003, 0.005]);
  for (const s of sides) {
    const x = s * 0.041;
    oval(head, shadow, [x, 0.001, 0.092], [0.032, 0.018, 0.01], "matte", s * 0.14);
    oval(head, hollow ? ink : ivory, [x, 0, 0.097], [0.021, 0.009, 0.008], "matte", s * 0.12);
    oval(
      head,
      magic ? trim : ink,
      [x, -0.001, 0.104],
      [0.008, 0.008, 0.004],
      magic ? "light" : "matte",
    );
    sweep(head, scale ? shadow : hair, [
      [s * 0.012, 0.014, 0.104, 0.006],
      [s * 0.052, 0.026, 0.094, 0.009],
      [s * 0.077, 0.018, 0.067, 0.002],
    ]);
    oval(
      head,
      shadow,
      [s * (scale ? 0.035 : 0.012), -0.042, scale ? 0.169 : 0.128],
      [0.006, 0.004, 0.004],
    );
    if (id === "elfo" || id === "orc" || id === "pantano") {
      const len = id === "elfo" ? 0.207 : 0.171;
      sweep(head, skin, [
        [s * 0.08, -0.035, 0, 0.026],
        [s * 0.119, 0.003, -0.01, 0.032, 0.014],
        [s * len, 0.082, -0.081, 0.001],
      ]);
      sweep(head, shadow, [
        [s * 0.108, -0.01, 0.011, 0.006],
        [s * (len - 0.021), 0.064, -0.056, 0.001],
      ]);
    } else oval(head, skin, [s * 0.098, -0.019, -0.006], [0.017, 0.036, 0.022]);
    if (id === "orc" || scale) {
      sweep(head, ivory, [
        [s * 0.045, -0.088, mouth - 0.018, 0.014],
        [s * 0.053, -0.061, mouth + 0.008, 0.011],
        [s * 0.056, -0.014, mouth + 0.013, 0.001],
      ]);
    }
    if (scale || id === "demonio") {
      const f = scale ? -0.2 : 0.025;
      sweep(head, ink, [
        [s * 0.066, 0.065, 0, 0.049],
        [s * 0.137, 0.111, -0.066, 0.043],
        [s * 0.177, 0.189, -0.108, 0.029],
        [s * 0.159, 0.24, f, 0.013],
        [s * 0.13, 0.254, f + 0.05, 0.001],
      ]);
      sweep(
        head,
        trim,
        [
          [s * 0.096, 0.085, -0.026, 0.05],
          [s * 0.111, 0.094, -0.039, 0.049],
        ],
        "steel",
      );
    }
    if (beard) {
      sweep(head, hair, [
        [s * 0.086, -0.024, 0.026, 0.026],
        [s * 0.075, -0.091, 0.081, 0.047],
        [s * 0.052, -0.176, 0.142, 0.043],
        [s * 0.018, -0.256, 0.157, 0.021],
        [0, -0.289, 0.172, 0.001],
      ]);
      sweep(head, tint(hair, 1.42), [
        [0, -0.052, 0.125, 0.014],
        [s * 0.042, -0.066, 0.122, 0.022],
        [s * 0.081, -0.112, 0.132, 0.005],
      ]);
    }
  }
  if (beard) {
    sweep(head, hair, [
      [0, -0.09, 0.096, 0.053],
      [0, -0.163, 0.148, 0.069],
      [0, -0.277, 0.175, 0.017],
    ]);
    loft(
      head,
      trim,
      [
        [-0.254, 0.04, 0.041, 0.17],
        [-0.226, 0.053, 0.047, 0.164],
      ],
      "steel",
    );
  }
  if (id === "sombrio" || id === "bandido") {
    const hood = id === "sombrio" ? 0x352943 : 0x4f392d;
    oval(head, hood, [0, 0.025, -0.061], [0.144, 0.18, 0.141]);
    sweep(
      head,
      hood,
      [
        [-0.122, -0.157, 0.034, 0.052],
        [-0.12, 0.02, 0.052, 0.041],
        [-0.084, 0.115, 0.066, 0.05],
        [0, 0.151, 0.066, 0.045],
        [0.084, 0.115, 0.066, 0.05],
        [0.12, 0.02, 0.052, 0.041],
        [0.122, -0.157, 0.034, 0.052],
      ],
      "matte",
      12,
    );
    loft(head, id === "bandido" ? trim : ink, [
      [-0.144, 0.09, 0.098, 0.032],
      [-0.067, 0.113, 0.128, 0.016],
      [-0.023, 0.108, 0.122, 0.016],
    ]);
    return;
  }
  if (scale || hollow) return;
  if (id === "orc") {
    for (let i = 0; i < 6; i++) {
      const z = 0.062 - i * 0.031;
      sweep(head, hair, [
        [0, 0.072, z, 0.039],
        [0, 0.167, z - 0.023, 0.032],
        [0, 0.206, z - 0.061, 0.003],
      ]);
    }
    return;
  }
  const long = id === "elfo" || id === "espirito" || id === "acolito";
  oval(head, hair, [0, 0.059, -0.026], [0.114, 0.092, 0.127]);
  for (let i = -5; i <= 5; i++) {
    const x = i * 0.019;
    const len = long ? 0.31 : id === "pantano" ? 0.22 : 0.098;
    const edge = Math.abs(i) * 0.009;
    sweep(head, tint(hair, i % 2 ? 0.82 : 1.18), [
      [x * 0.53, 0.115, 0.019, 0.032],
      [x, 0.073, -0.09 + edge, 0.038],
      [x * 1.03, -0.044, -0.123 + edge, 0.029],
      [x * 1.23, -len - 0.01 * (i % 3), -0.166 + edge, 0.006],
    ]);
  }
  for (let i = 0; i < 6; i++) {
    const x = 0.029 * i - 0.082;
    sweep(head, hair, [
      [x, 0.103, 0.027, 0.027],
      [x + 0.013, 0.092, 0.085, 0.026],
      [x + 0.039, 0.069 - 0.013 * (i % 3), 0.1, 0.001],
    ]);
  }
  if (id === "espirito") halo(head, trim, 0.218, 0.154, 0.006);
  if (id === "acolito" || id === "elfo") {
    loft(
      head,
      trim,
      [
        [0.049, 0.118, 0.119],
        [0.065, 0.118, 0.118],
      ],
      "steel",
    );
    oval(head, trim, [0, 0.05, 0.118], [0.012, 0.025, 0.008], "light");
  }
}
