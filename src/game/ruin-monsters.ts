import { LatheGeometry, Vector2 } from "three";
import type { Kit, Look } from "./monster-kit";

const sides = [["L", 1], ["R", -1]] as const;
const black = 0x150f1c;
const ivory = 0xead7b9;

// O dorso é uma gaiola articulada. A abertura das costelas expõe a brasa do peito.
export function caoOssario(k: Kit, l: Look) {
  k.height = 1.32;
  const body = k.j("body", null, 0, 0.74, 0);
  k.sweep(body, l.c, [
    [0, 0.01, -0.72, 0.055], [0, 0.05, -0.54, 0.19, 0.17], [0, 0.1, -0.28, 0.095, 0.1],
    [0, 0.12, 0.04, 0.14, 0.12], [0, 0.09, 0.36, 0.22, 0.25], [0, 0.12, 0.54, 0.12],
  ], 0, 12);
  k.shine(body, "gem", l.g, [0.32, 0.38, 0.48], [0, 0, 0.11]);
  for (let i = 0; i < 8; i++) {
    const t = i / 7;
    k.put(body, "rock2", 0xb09984, [0.14, 0.14, 0.17], [0, 0.2 + t * 0.13, t - 0.58]);
    if (i > 1) k.horn(body, l.b, [0, 0.2 + t * 0.13, t - 0.58], [-0.65, 0, 0], 0.1 + 0.16 * t, -0.7, 0.037);
  }
  const neck = k.j("neck", body, 0, 0.15, 0.42);
  k.sweep(neck, l.c, [[0, 0.03, -0.09, 0.14], [0, 0.01, 0.12, 0.18], [0, -0.05, 0.32, 0.115]]);
  const head = k.j("head", neck, 0, -0.03, 0.27, [0.12, 0, 0]);
  k.sweep(head, l.b, [
    [0, 0.08, -0.13, 0.07], [0, 0.07, 0, 0.2, 0.17], [0, 0.075, 0.14, 0.18, 0.13],
    [0, 0.025, 0.24, 0.095, 0.074], [0, 0, 0.44, 0.1, 0.056],
  ], 0, 12);
  const jaw = k.j("jaw", head, 0, -0.07, 0.075, [0.12, 0, 0]);
  k.sweep(jaw, 0x9f8468, [[0, 0, 0, 0.12, 0.04], [0, -0.04, 0.13, 0.1, 0.04], [0, -0.04, 0.35, 0.065, 0.025]]);
  k.shine(jaw, "ball", 0xb02f22, [0.16, 0.04, 0.3], [0, -0.01, 0.15]);
  for (const [side, s] of sides) {
    const ribs = k.j("ribs" + side, body, 0, 0.25, 0);
    for (let i = 0; i < 6; i++) {
      const z = i * 0.109 - 0.185;
      const x = s * (0.2 + i * 0.019);
      k.sweep(ribs, i % 2 ? l.b : 0xb9a28a, [
        [0, 0.016, z, 0.038], [0.75 * x, 0.006, z - 0.02, 0.034],
        [x, -0.17, z - 0.055, 0.028], [x * 0.84, -0.32, z - 0.086, 0.02],
        [x * 0.41, -0.39 - i * 0.015, z - 0.115, 0.003],
      ], 2, 7);
    }
    // Focinho perfurado, órbitas fundas e orelhas rasgadas.
    k.put(head, "ball", black, [0.13, 0.108, 0.08], [s * 0.129, 0.094, 0.148], [0, s * 0.64, s * 0.3]);
    k.shine(head, "ball", l.g, [0.04, 0.06, 0.04], [s * 0.142, 0.093, 0.181]);
    k.put(head, "ball", black, [0.047, 0.064, 0.035], [s * 0.035, 0.008, 0.437], [0, 0, -s * 0.26]);
    k.sweep(head, black, [[s * 0.1, 0.13, 0, 0.064], [s * 0.17, 0.25, -0.07, 0.07, 0.036], [s * 0.26, 0.4, -0.2, 0.002]]);
    k.horn(head, l.b, [s * 0.091, 0.16, 0.12], [-0.38, 0, -s * 0.46], s > 0 ? 0.43 : 0.24, -1.3, 0.044);
    k.horn(head, ivory, [s * 0.077, -0.038, 0.39], [3.01, 0, 0], 0.151, 0.85, 0.023);
    if (k.close) for (let i = 0; i < 6; i++) {
      const z = 0.15 + i * 0.04;
      k.put(head, "cone", ivory, [0.032, 0.071, 0.031], [s * 0.079, -0.037, z], [Math.PI, 0, 0]);
      k.put(jaw, "cone", ivory, [0.03, 0.065, 0.03], [s * 0.068, -0.025, z - 0.057]);
    }

    for (const front of [true, false]) {
      const id = (front ? "F" : "B") + side;
      const leg = k.j("leg" + id, body, s * 0.19, 0.03, front ? 0.42 : -0.49, [front ? 0.22 : -0.45, 0, 0]);
      k.limb(leg, 0.35, front ? 0.123 : 0.14, 0.057, l.c);
      const shin = k.j("shin" + id, leg, 0, -0.35, 0, [front ? -0.38 : 0.86, 0, 0]);
      k.sweep(shin, 0xc7ae8e, [[0, 0.02, 0, 0.061], [0, -0.19, 0, 0.035],
        [0, -0.31, front ? 0 : -0.04, 0.045], [0, -0.39, front ? 0 : 0.028, 0.044]]);
      const footY = front ? -0.378 : -0.393;
      const footZ = front ? 0 : 0.026;
      k.put(shin, "ball", black, [0.175, 0.117, 0.22], [0, footY, footZ + 0.042]);
      for (const j of [-1, 0, 1])
        k.horn(shin, ivory, [0.043 * j, footY, footZ + 0.1], [1.48, 0, -0.12 * j], 0.127, 0.86, 0.022, 4);
    }
    k.spike(1, ivory, 0.21, [s * 0.12, 0.24, 0.31], [-0.9, 0, -s * 0.53]);
    k.spike(2, ivory, 0.24, [s * 0.08, 0.22, 0.11], [-0.95, 0, -s * 0.57]);
    k.spike(3, ivory, 0.27, [s * 0.08, 0.19, -0.11], [-1, 0, -s * 0.65]);
  }
  let tail = body;
  for (let i = 0; i < 5; i++) {
    tail = k.j("vertebra" + i, tail, 0, i ? 0 : 0.05, i ? -0.16 : -0.61, [i === 0 ? -0.7 : 0.22, 0, 0], "tail");
    const d = 0.115 - i * 0.016;
    k.put(tail, "rock2", l.b, [d, d, 0.19], [0, 0, -0.08]);
    k.shine(tail, "gem", l.g, [d * 0.8, d * 0.8, d], [0, 0, -0.15]);
  }
}

// Uma fenda no bronze deixa o badalo à vista. O contrapeso balança com o passo.
export function sineiroOco(k: Kit, l: Look) {
  k.height = 2.65;
  k.crestOn = "chest";
  const verdigris = 0x528079;
  const body = k.j("body", null, 0, 1, 0);
  const chest = k.j("chest", body, 0, 0.11, 0, [0.16, 0, 0]);
  k.sweep(chest, l.c, [
    [0, -0.22, 0, 0.2, 0.15], [0, 0.16, -0.04, 0.14, 0.11],
    [0, 0.51, -0.12, 0.31, 0.19], [0, 0.75, -0.11, 0.37, 0.21], [0, 0.86, -0.04, 0.17],
  ], 0, 14, 0.08);
  k.put(body, "cyl", l.b, [0.51, 0.119, 0.38]);
  // Três elos de fecho e um selo de bronze no lugar do coração.
  for (let i = 0; i < 3; i++) {
    const r = 0.15 + 0.022 * i;
    k.put(chest, "ring", i % 2 ? verdigris : l.b, [r, 0.088, 0.14],
      [0, 0.201 + i * 0.092, 0.098], [0, 0, 0.48 - i * 0.35]);
  }
  k.put(chest, "ring", verdigris, [0.186, 0.186, 0.395], [0, 0.558, 0.101]);
  k.put(chest, "gem", l.b, [0.118, 0.184, 0.092], [0, 0.558, 0.106]);
  k.shine(chest, "gem", l.g, [0.028, 0.084, 0.028], [0, 0.558, 0.149]);
  // Saia de cordas queimadas e bainha em farrapos.
  const strips = k.close ? 15 : 8;
  for (let i = 0; i < strips; i++) {
    const angle = 2 * Math.PI * i / strips;
    const x = Math.sin(angle), z = Math.cos(angle);
    const length = 0.42 + ((i * 7) % 11) * 0.044;
    k.sweep(body, i % 3 ? l.c : 0x543d3c, [
      [x * 0.19, 0.02, z * 0.14, 0.078, 0.054],
      [x * 0.28, -length * 0.33, z * 0.22, 0.087, 0.056],
      [x * 0.33, -length * 0.76, z * 0.33 - 0.03, 0.045, 0.039],
      [x * 0.43, -length, z * 0.38 - 0.16, 0.004],
    ], 0, 6);
  }
  const neck = k.j("neck", chest, 0, 0.71, -0.03);
  k.sweep(neck, l.c, [[0, 0, 0, 0.136], [0, 0.19, 0.04, 0.096], [0, 0.33, 0.16, 0.09]]);
  const head = k.j("head", neck, 0, 0.312, 0.14, [-0.46, 0, 0.08]);
  const gap = 0.22;
  const profile = [[0.35, -0.135], [0.35, -0.08], [0.306, -0.05], [0.241, 0.076],
    [0.207, 0.32], [0.187, 0.366], [0.1, 0.409], [0, 0.425]];
  const bell = new LatheGeometry(profile.map(([x, y]) => new Vector2(x, y)), k.close ? 28 : 12, gap, Math.PI * 2 - 2 * gap);
  bell.deleteAttribute("uv");
  k.put(head, bell, l.b, [1, 1, 1]);
  bell.dispose();
  k.put(head, "ring", verdigris, [0.195, 0.195, 0.22], [0, 0.468, 0]);
  k.put(head, "ring", 0xe0ae68, [0.44, 0.44, 0.38], [0, 0.251, 0], [Math.PI / 2, 0, 0]);
  const clapper = k.j("clapper", head, 0, 0.323, 0.104, [-0.3, 0, 0]);
  k.put(clapper, "cyl", black, [0.041, 0.47, 0.041], [0, -0.235, 0]);
  k.shine(clapper, "rock2", l.g, [0.164, 0.213, 0.164], [0, -0.49, 0]);
  k.shine(head, "gem", l.g, [0.061, 0.414, 0.09], [0, 0.102, 0.196]);
  for (const [side, s] of sides) {
    const leg = k.j("leg" + side, body, s * 0.14, -0.036, 0, [-0.19, 0, 0]);
    k.limb(leg, 0.45, 0.112, 0.06, l.c);
    const shin = k.j("shin" + side, leg, 0, -0.45, 0, [0.33, 0, 0]);
    k.limb(shin, 0.45, 0.073, 0.055, l.b);
    k.put(shin, "rock2", black, [0.173, 0.153, 0.302], [0, -0.45, 0.075], [-0.14, 0, 0]);
    // A canga de madeira na qual o sino ainda está preso.
    k.put(chest, "box", 0x604639, [0.16, 0.895, 0.14], [s * 0.392, 0.917, -0.198], [-0.1, 0, -s * 0.23]);
    k.put(chest, "cyl", verdigris, [0.21, 0.105, 0.21], [s * 0.459, 1.192, -0.219], [-0.1, 0, -s * 0.23]);
    k.sweep(chest, l.b, [[s * 0.41, 0.775, -0.191, 0.053], [s * 0.305, 0.746, 0.093, 0.046],
      [s * 0.227, 0.455, 0.098, 0.037], [s * 0.128, -0.118, 0.128, 0.025]]);
    const arm = k.j("arm" + side, chest, s * 0.369, 0.68, -0.071, [0.1, 0, s * 0.225]);
    k.put(arm, "rock2", verdigris, [0.372, 0.37, 0.381]);
    k.limb(arm, 0.59, 0.115, 0.073, l.c);
    const fore = k.j("fore" + side, arm, 0, -0.59, 0, [-0.49, 0, 0]);
    k.limb(fore, 0.61, 0.086, 0.053, 0x6c5245);
    k.put(fore, "cyl", verdigris, [0.203, 0.188, 0.203], [0, -0.414, 0]);
    const hand = k.j("hand" + side, fore, 0, -0.603, 0);
    k.put(hand, "rock2", l.c, [0.184, 0.221, 0.145]);
    for (let i = -1; i <= 2; i++) {
      const x = (i - 0.5) * 0.042;
      k.sweep(hand, ivory, [[x, -0.047, 0, 0.027], [x * 1.27, -0.16, 0.032, 0.018],
        [x * 1.11, -0.236, 0.112, 0.007]], 0, 6);
    }
    if (k.close) for (let i = 0; i < 9; i++) {
      const a = s * (gap + 0.15 + 0.31 * i);
      k.put(head, "rock2", verdigris, [0.043, 0.052, 0.043], [0.35 * Math.sin(a), -0.104, 0.35 * Math.cos(a)]);
      k.put(head, "gem", 0xe0ae68, [0.044, 0.117, 0.044], [0.238 * Math.sin(a), 0.105, 0.238 * Math.cos(a)]);
    }
    for (const stage of [1, 2, 3] as const)
      k.spike(stage, verdigris, 0.14 + stage * 0.054, [s * 0.415, 1.12 - stage * 0.13, -0.203], [-0.5, 0, -s * 0.95]);
  }
  const hammer = k.j("weapon", "handR", 0, 0, 0.094, [1.35, 0, 0]);
  k.put(hammer, "cyl", 0x55372b, [0.072, 0.88, 0.072], [0, 0.16, 0]);
  k.put(hammer, "cyl", l.b, [0.272, 0.48, 0.272], [0, 0.49, 0], [Math.PI / 2, 0, 0]);
  for (const s of [-1, 1])
    k.put(hammer, "cyl", verdigris, [0.312, 0.077, 0.312], [0, 0.49, s * 0.202], [Math.PI / 2, 0, 0]);
}

// As asas têm dois pares de articulações independentes. Cada ocelo se abre como um olho.
export function mariposaLuto(k: Kit, l: Look) {
  k.height = 1.72;
  const body = k.j("body", null, 0, 0.79, 0);
  k.sweep(body, l.c, [
    [0, -0.6, -0.21, 0.024], [0, -0.45, -0.142, 0.118], [0, -0.15, -0.067, 0.16],
    [0, -0.048, 0, 0.13], [0, 0.145, 0.014, 0.215], [0, 0.256, 0.027, 0.137],
  ], 0, 12, 0.06);
  for (let i = 0; i < 4; i++) {
    const r = 0.335 - 0.028 * i;
    k.put(body, "ring", l.b, [r, r, 0.19], [0, -0.153 - 0.103 * i, -0.069 - 0.029 * i], [1.84, 0, 0]);
  }
  const head = k.j("head", body, 0, 0.242, 0.106);
  k.sweep(head, ivory, [[0, -0.171, 0.11, 0.039], [0, 0.018, 0.057, 0.158, 0.121],
    [0, 0.108, 0.024, 0.132, 0.115], [0, 0.158, 0, 0.069]]);
  k.put(head, "ball", black, [0.054, 0.098, 0.036], [0, -0.086, 0.15]);
  for (const [side, s] of sides) {
    k.put(head, "ball", black, [0.1, 0.117, 0.067], [s * 0.075, 0.016, 0.145], [0, s * 0.34, -s * 0.32]);
    k.shine(head, "gem", l.g, [0.033, 0.067, 0.039], [s * 0.084, 0.017, 0.17]);
    k.horn(head, l.b, [s * 0.084, 0.113, 0], [-0.2, 0, -s * 0.56], 0.404, 1.23, 0.024, 7);
    for (let i = 0; i < 3; i++) {
      const leg = k.j("hook" + i + side, body, s * 0.11, 0.17 - 0.094 * i, 0.066, [0, 0, s * 0.1], "hooks");
      k.sweep(leg, i ? l.b : ivory, [[0, 0, 0, 0.029], [s * 0.172, 0.038 - i * 0.073, 0.134, 0.025],
        [s * 0.189, -0.159 - i * 0.079, 0.234, 0.016], [s * 0.068, -0.206 - i * 0.09, 0.311, 0.004]], 0, 6);
    }

    const fore = k.j("forewing" + side, body, s * 0.1, 0.127, -0.034, [0, s * 0.24, 0], "wing" + side);
    k.sweep(fore, l.c, [
      [0, 0, 0, 0.09, 0.041], [s * 0.41, 0.056, 0, 0.307, 0.044],
      [s * 0.82, 0.155, 0, 0.439, 0.043], [s * 1.13, 0.241, 0, 0.426, 0.032],
      [s * 1.37, 0.419, 0, 0.231, 0.022], [s * 1.57, 0.64, 0, 0.007],
    ], 1, 12);
    k.sweep(fore, l.b, [
      [s * 0.153, 0.086, 0.029, 0.015], [s * 0.63, 0.18, 0.039, 0.206, 0.012],
      [s * 1.03, 0.249, 0.032, 0.362, 0.018], [s * 1.357, 0.466, 0.025, 0.018],
    ], 1, 10);
    const eye = k.j("ocellus" + side, fore, s * 0.908, 0.185, 0.052);
    k.put(eye, "ball", black, [0.478, 0.438, 0.079]);
    k.put(eye, "ring", ivory, [0.489, 0.448, 0.241]);
    k.shine(eye, "ring", l.g, [0.282, 0.279, 0.411], [0, 0, 0.028]);
    k.shine(eye, "gem", l.g, [0.065, 0.231, 0.045], [0, 0, 0.049]);
    for (const lid of [-1, 1]) {
      const flap = k.j((lid > 0 ? "upper" : "lower") + side, eye, 0, 0.224 * lid, 0.08,
        [-0.155 * lid, 0, 0], lid > 0 ? "lidUp" : "lidDown");
      k.put(flap, "ball", 0x442e52, [0.405, 0.187, 0.045], [0, -0.083 * lid, 0]);
    }
    const hind = k.j("hindwing" + side, body, s * 0.104, -0.032, -0.08, [0, s * 0.42, -s * 0.25], "wing" + side);
    k.sweep(hind, 0x604162, [[0, 0, 0, 0.07, 0.035], [s * 0.38, -0.203, 0, 0.317, 0.044],
      [s * 0.726, -0.234, 0, 0.316, 0.03], [s * 0.956, -0.159, 0, 0.057, 0.01]], 1, 10);
    k.sweep(hind, l.b, [[s * 0.4, -0.25, 0, 0.14, 0.037], [s * 0.6, -0.492, 0, 0.091, 0.026],
      [s * 0.58, -0.74, 0, 0.045, 0.014], [s * 0.726, -1, 0, 0.005]], 0, 8);
    k.shine(hind, "gem", l.g, [0.067, 0.159, 0.035], [s * 0.503, -0.29, 0.054], [0, 0, s * 0.41]);
    if (k.close) for (let i = 0; i < 6; i++) {
      const a = i * 0.21;
      k.sweep(fore, 0x735278, [[s * 0.042, 0, 0.04, 0.012], [s * 0.34, a * 0.353 - 0.191, 0.047, 0.01],
        [s * (0.45 + a * 0.13), a * 0.547 - 0.221, 0.053, 0.003]], 1, 5);
      k.put(fore, "gem", ivory, [0.058, 0.117, 0.053], [s * (1.119 + a * 0.266), 0.014 + a * 0.442, 0.042], [0, 0, -s * 0.47]);
    }
    for (const stage of [1, 2, 3] as const)
      k.spike(stage, l.b, 0.14 + stage * 0.042, [s * 0.11, 0.272 - stage * 0.083, -0.111], [-0.85, 0, -s * 0.62]);
  }
}
