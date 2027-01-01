import { Color } from "three";
import type { Kit, Look, MonsterRig } from "./monster-kit";

const sides = [
  ["L", 1],
  ["R", -1],
] as const;
const pitch = 0x100c16,
  ash = 0x66505a,
  ivory = 0xedd3af,
  sinew = 0x813936;
const mix = (a: number, b: number, f: number) => new Color(a).lerp(new Color(b), f).getHex();

// A quina de uma empena se abre ao meio. No lugar da janela fica o olho.
function archSkull(k: Kit, neck: string, l: Look) {
  const head = k.j("head", neck, 0, 0.57, 0.29);
  k.sweep(
    head,
    pitch,
    [
      [0, -0.35, 0.04, 0.13],
      [0, -0.09, 0, 0.32, 0.26],
      [0, 0.18, -0.06, 0.36, 0.32],
      [0, 0.38, -0.08, 0.27, 0.27],
      [0, 0.54, -0.11, 0.03],
    ],
    0,
    14,
  );
  const eye = k.j("eye", head, 0, 0.1, 0.255);
  k.shine(eye, "ball", l.g, [0.325, 0.19, 0.115]);
  k.shine(eye, "ball", 0xffeeb8, [0.145, 0.137, 0.061], [0, 0, 0.052]);
  k.put(eye, "gem", pitch, [0.06, 0.18, 0.046], [0, 0, 0.083]);
  const jaw = k.j("jaw", head, 0, -0.14, -0.05);
  k.sweep(jaw, pitch, [
    [0, 0, 0, 0.19, 0.08],
    [0, -0.22, 0.15, 0.18, 0.06],
    [0, -0.28, 0.32, 0.17, 0.04],
  ]);
  k.shine(jaw, "gem", sinew, [0.25, 0.13, 0.2], [0, -0.195, 0.21]);
  for (const [side, s] of sides) {
    const brow = k.j("boneArch" + side, head, 0, 0, 0);
    k.sweep(
      brow,
      l.b,
      [
        [s * 0.12, -0.24, 0.18, 0.014],
        [s * 0.27, -0.07, 0.17, 0.072],
        [s * 0.32, 0.13, 0.13, 0.125, 0.17],
        [s * 0.25, 0.31, 0.12, 0.13],
        [s * 0.08, 0.5, 0, 0.093],
        [s * 0.04, 0.69, -0.17, 0.01],
      ],
      2,
      9,
      0.11,
    );
    k.sweep(
      brow,
      ivory,
      [
        [s * 0.01, 0.18, 0.29, 0.024],
        [s * 0.22, 0.245, 0.265, 0.065],
        [s * 0.43, 0.325, 0.13, 0.052],
        [s * 0.59, 0.47, -0.035, 0.004],
      ],
      1,
      7,
    );
    k.sweep(
      brow,
      ash,
      [
        [s * 0.05, -0.07, 0.28, 0.01],
        [s * 0.19, 0.014, 0.264, 0.06],
        [s * 0.35, 0.06, 0.2, 0.025],
      ],
      1,
      7,
    );
    k.sweep(
      jaw,
      l.b,
      [
        [s * 0.19, 0, 0, 0.07],
        [s * 0.16, -0.22, 0.15, 0.048],
        [s * 0.11, -0.27, 0.32, 0.061],
        [0, -0.29, 0.32, 0.037],
      ],
      1,
      7,
    );
    // Dentes intercalados deixam a garganta visível quando a mandíbula cai.
    for (let i = 0; i < (k.close ? 5 : 2); i++) {
      const x = s * (0.024 + i * (k.close ? 0.043 : 0.095));
      k.horn(
        head,
        ivory,
        [x, -0.062, 0.245 - 0.017 * i],
        [3.0, 0, -0.07 * s],
        i === 2 ? 0.262 : 0.13 + 0.013 * i,
        0.32,
        0.023,
        3,
      );
      k.horn(
        jaw,
        l.b,
        [x * 0.8, -0.245, 0.33 - 0.013 * i],
        [0.26, 0, -s * 0.12],
        0.105 + 0.018 * i,
        -0.48,
        0.02,
        3,
      );
    }
    k.shine(brow, "gem", l.g, [0.045, 0.2, 0.06], [s * 0.3, 0.14, 0.278], [0, 0, -s * 0.25]);
    // Cabelos carbonizados atrás da face, arrastados pela corrida.
    const rags = k.j("veil" + side, head, s * 0.24, 0.15, -0.12);
    for (let i = 0; i < (k.close ? 5 : 2); i++) {
      const d = 0.078 * i;
      k.sweep(
        rags,
        i % 2 ? l.c : pitch,
        [
          [0, 0, -d, 0.077],
          [s * 0.17, -0.22, -d, 0.061],
          [s * (0.12 + d), -0.56, -0.12 - d, 0.036],
          [s * (0.22 + d), -0.84 - d * 2, -0.23 - d, 0.003],
        ],
        0,
        5,
      );
    }
  }
}

// Tendões por cima dos ossos. A distância entre os nós é a mesma usada na pose.
function limb(k: Kit, name: string, length: number, thick: number, l: Look, side: number) {
  k.limb(name, length, thick, thick * 0.57, l.c);
  k.sweep(
    name,
    ash,
    [
      [side * thick * 0.75, 0, 0, thick * 0.47],
      [side * thick, -length * 0.29, 0, thick * 0.33],
      [side * thick * 0.57, -length * 0.83, 0.025, thick * 0.22],
      [side * thick * 0.49, -length, -0.028, thick * 0.31],
    ],
    0,
    8,
  );
  k.sweep(
    name,
    l.b,
    [
      [0, -length * 0.04, thick * 0.56, thick * 0.4],
      [0, -length * 0.15, thick, thick * 0.61, thick * 0.26],
      [-side * thick * 0.42, -length * 0.47, thick * 0.83, thick * 0.31, thick * 0.16],
      [0, -length * 0.8, thick * 0.54, 0.009],
    ],
    0,
    8,
    0.13,
  );
  if (k.close)
    for (const s of [-1, 1])
      k.sweep(
        name,
        s > 0 ? sinew : pitch,
        [
          [s * thick * 0.65, 0, thick * 0.64, 0.025],
          [s * thick * 0.54, -length * 0.31, thick, 0.035],
          [s * thick * 0.45, -length * 0.73, thick * 0.6, 0.018],
          [s * thick * 0.32, -length, thick * 0.49, 0.014],
        ],
        0,
        6,
      );
}

function longArm(k: Kit, chest: string, side: string, s: number, l: Look) {
  const arm = k.j("arm" + side, chest, s * 0.785, 1.7, 0, [0.105, 0, s * 0.205]);
  limb(k, arm, 1.59, 0.203, l, s);
  k.put(arm, "rock2", ash, [0.56, 0.6, 0.57], [0, 0.03, 0]);
  const fore = k.j("fore" + side, arm, 0, -1.59, 0, [-0.48, 0, -s * 0.085]);
  limb(k, fore, 1.79, 0.161, l, s);
  k.horn(fore, l.b, [0, -0.17, -0.08], [-1, 0, -s * 0.3], 0.46, 0.27, 0.103);
  const hand = k.j("hand" + side, fore, 0, -1.79, 0, [-0.13, 0, 0]);
  k.sweep(
    hand,
    l.c,
    [
      [0, 0.06, 0, 0.076],
      [0, -0.09, 0, 0.174, 0.112],
      [0, -0.34, 0.01, 0.307, 0.109],
      [0, -0.43, 0, 0.25, 0.075],
    ],
    0,
    10,
  );
  k.horn(hand, ash, [-s * 0.09, -0.19, 0.03], [2.23, 0, s * 1.05], 0.6, 0.58, 0.085);
  // A base fica presa à palma. A segunda falange curva as garras para dentro.
  const fingers = k.j("claws" + side, hand, 0, -0.37, 0);
  for (let i = 0; i < 4; i++) {
    const x = s * (i - 1.5) * 0.133,
      length = [0.81, 1.04, 0.98, 0.76][i];
    k.sweep(
      hand,
      l.b,
      [
        [0, -0.065, 0.079, 0.017],
        [x * 0.5, -0.17, 0.095, 0.029],
        [x, -0.36, 0.06, 0.043],
      ],
      0,
      6,
    );
    k.sweep(
      fingers,
      ash,
      [
        [x, 0.03, 0, 0.064],
        [x * 1.49, -length * 0.31, 0.016, 0.038],
        [x * 1.88, -length * 0.53, 0.09, 0.052],
        [x * 1.94, -length * 0.74, 0.2, 0.031],
      ],
      0,
      7,
    );
    k.sweep(
      fingers,
      ivory,
      [
        [x * 1.88, -length * 0.61, 0.13, 0.026],
        [x * 1.94, -length * 0.74, 0.2, 0.041],
        [x * 1.93, -length * 0.93, 0.29, 0.019],
        [x * 1.81, -length, 0.42, 0.002],
      ],
      0,
      7,
    );
    if (k.close) k.shine(fingers, "gem", l.g, [0.029, 0.1, 0.035], [x * 1.89, -length * 0.54, 0.13]);
  }
}

export function mimico(k: Kit, l: Look) {
  k.height = 6.32;
  k.crestOn = "chest";
  const body = k.j("body", null, 0, 2.915, 0);
  k.sweep(
    body,
    l.c,
    [
      [0, -0.21, 0, 0.16],
      [0, 0.02, -0.05, 0.48, 0.269],
      [0, 0.27, -0.11, 0.22, 0.175],
    ],
    0,
    12,
  );
  const chest = k.j("chest", body, 0, 0.11, 0);
  k.sweep(
    chest,
    pitch,
    [
      [0, -0.07, 0, 0.23],
      [0, 0.38, -0.1, 0.143],
      [0, 0.87, -0.27, 0.23, 0.145],
      [0, 1.48, -0.34, 0.55, 0.269],
      [0, 1.7, -0.16, 0.69, 0.219],
      [0, 1.91, -0.14, 0.26],
    ],
    0,
    12,
  );
  const neck = k.j("neck", chest, 0, 1.87, -0.1);
  k.sweep(
    neck,
    l.c,
    [
      [0, -0.08, 0, 0.26],
      [0, 0.25, -0.05, 0.145],
      [0, 0.51, 0.18, 0.127],
      [0, 0.59, 0.3, 0.18],
    ],
    0,
    10,
  );
  archSkull(k, neck, l);
  const heart = k.j("heart", chest, 0, 1.32, 0.04);
  k.shine(heart, "gem", l.g, [0.46, 0.97, 0.43]);
  k.shine(heart, "gem", 0xffd39b, [0.14, 0.63, 0.26], [0, 0, 0.12]);
  for (let i = 0; i < (k.close ? 12 : 6); i++) {
    const t = i / (k.close ? 11 : 5),
      depth = Math.sin(t * 2.4);
    k.put(chest, "rock2", i % 3 ? ash : l.b, [0.22 + 0.18 * t, 0.17, 0.26], [0, t * 1.74, -0.175 - 0.392 * depth]);
    if (i % 2)
      k.horn(chest, l.b, [0, t * 1.74, -0.178 - 0.434 * depth], [-1.26, 0, 0], 0.13 + 0.25 * t, 0.46, 0.062);
  }
  for (const [side, s] of sides) {
    const rib = k.j("ribs" + side, chest, 0, 1.31, -0.41);
    for (let i = 0; i < 6; i++) {
      const x = s * (0.29 + i * 0.074),
        y = -0.51 + i * 0.177;
      k.sweep(
        rib,
        i % 3 ? l.b : ash,
        [
          [0, y, 0, 0.046],
          [x * 0.7, y + 0.04, 0.05, 0.076],
          [x, y - 0.081, 0.29, 0.051],
          [x * 0.77, y - 0.16, 0.56, 0.071, 0.046],
          [x * 0.34, y - 0.31, 0.65, 0.033],
          [x * 0.21, y - 0.42, 0.71, 0.003],
        ],
        1,
        8,
      );
    }
    // Restos da alvenaria continuam presos aos ombros.
    const gable = k.j("gable" + side, chest, s * 0.62, 1.72, -0.125);
    for (let i = 0; i < 3; i++) {
      const h = (s > 0 ? 0.86 : 0.59) - i * 0.156;
      k.put(
        gable,
        "box",
        i === 1 ? ash : l.c,
        [0.23, h, 0.415],
        [s * i * 0.215, h * 0.41, -0.06],
        [-0.25, 0, -s * 0.13],
      );
      k.put(
        gable,
        "box",
        l.b,
        [0.245, 0.082, 0.415],
        [s * (i * 0.215 + h * 0.059), h * 0.82, -0.156],
        [-0.25, 0, -s * 0.13],
      );
      if (!i)
        k.shine(gable, "box", l.g, [0.074, h * 0.58, 0.039], [s * 0.039, h * 0.46, 0.064], [-0.25, 0, -s * 0.13]);
    }
    for (const stage of [1, 2, 3] as const)
      k.spike(stage, l.b, 0.215 + stage * 0.105, [s * (0.23 + stage * 0.125), 1.77, -0.3], [-0.88, 0, -s * 0.35]);
    longArm(k, chest, side, s, l);
    const thigh = k.j("leg" + side, body, s * 0.302, 0, 0, [-0.31, 0, 0]);
    limb(k, thigh, 1.4, 0.225, l, s);
    const shin = k.j("shin" + side, thigh, 0, -1.4, 0, [0.62, 0, 0]);
    limb(k, shin, 1.5, 0.146, l, s);
    k.put(shin, "rock2", l.b, [0.331, 0.391, 0.3], [0, -0.083, 0.108], [-0.36, 0, 0]);
    const foot = k.j("foot" + side, shin, 0, -1.5, 0, [-0.31, 0, 0]);
    k.sweep(foot, l.c, [
      [0, 0, -0.105, 0.11],
      [0, -0.019, 0.067, 0.14, 0.12],
      [0, -0.05, 0.29, 0.182, 0.082],
    ]);
    for (let i = -1; i <= 1; i++)
      k.sweep(
        foot,
        ivory,
        [
          [i * 0.105, -0.06, 0.21, 0.066],
          [i * 0.134, -0.042, 0.4, 0.042],
          [i * 0.158, -0.145, 0.56 - Math.abs(i) * 0.07, 0.002],
        ],
        0,
        6,
      );
    const tatters = k.j("rags" + side, body, s * 0.207, 0.128, -0.166);
    for (let i = 0; i < (k.close ? 6 : 3); i++) {
      const x = s * (i * 0.101 - 0.16),
        h = 0.67 + ((7 * i) % 5) * 0.21;
      k.sweep(
        tatters,
        i % 2 ? ash : pitch,
        [
          [x, 0, 0, 0.127, 0.043],
          [x * 1.12, -0.34, -0.156, 0.118, 0.046],
          [x * 1.35, -h * 0.89, -0.261, 0.042, 0.024],
          [x * 1.65, -h, -0.24, 0.003],
        ],
        0,
        5,
      );
    }
  }
}

// A concha se abre pelas duas laterais. Cada matéria tem uma silhueta própria.
function shard(k: Kit, valve: string, s: number, i: number, l: Look, edge: number) {
  const x = s * (0.106 + 0.034 * i),
    z = -0.24 + i * 0.118;
  const h = 0.28 - 0.041 * i,
    c = i % 2 ? edge : l.b;
  if (k.species === "saltadorGelo") {
    k.sweep(
      valve,
      c,
      [
        [x, 0.106, z, 0.06],
        [x * 1.23, 0.216, z - 0.05, 0.084],
        [x * 1.44, 0.209 + h, z - 0.18, 0.024],
        [x * 1.55, 0.28 + h, z - 0.26, 0.002],
      ],
      0,
      5,
      0.16,
    );
    k.shine(valve, "gem", l.g, [0.025, 0.26, 0.019], [x * 1.38, 0.23, z - 0.033], [-0.61, 0, -s * 0.21]);
  } else if (k.species === "saltadorMinerio") {
    k.put(valve, "box", c, [0.19, h, 0.157], [x, 0.19, z], [-0.41, 0, -s * 0.32]);
    k.put(
      valve,
      "box",
      ash,
      [0.178, 0.054, 0.155],
      [x + s * 0.037, 0.2 + h * 0.46, z - 0.04],
      [-0.41, 0, -s * 0.32],
    );
    k.shine(
      valve,
      "box",
      l.g,
      [0.124, 0.018, 0.142],
      [x + s * 0.033, 0.18 + h * 0.6, z - 0.063],
      [-0.41, 0, -s * 0.32],
    );
  } else if (k.species === "saltadorCristal") {
    k.put(valve, "gem", c, [0.18, h * 1.79, 0.193], [x, 0.267, z], [-0.47, 0, -s * 0.66]);
    k.shine(valve, "gem", l.g, [0.071, h * 1.49, 0.071], [x * 1.29, 0.259, z + 0.033], [-0.47, 0, -s * 0.66]);
  } else {
    k.put(valve, "rock2", i % 2 ? l.c : l.b, [0.239, h * 1.14, 0.223], [x, 0.165, z], [-0.59, 0, -s * 0.19]);
    k.shine(valve, "rock", l.g, [0.221, h * 0.95, 0.204], [x, 0.193, z - 0.047]);
    k.put(valve, "rock", c, [0.175, h * 0.64, 0.16], [x, 0.262, z - 0.067]);
  }
}

export function saltador(k: Kit, l: Look) {
  k.height = 1.08;
  const edge = mix(l.b, 0xffecd9, 0.29);
  const body = k.j("body", null, 0, 0.504, 0);
  k.sweep(
    body,
    l.c,
    [
      [0, -0.035, -0.465, 0.056],
      [0, -0.08, -0.29, 0.23, 0.17],
      [0, -0.113, 0.028, 0.29, 0.176],
      [0, -0.056, 0.274, 0.231, 0.188],
      [0, -0.078, 0.34, 0.088],
    ],
    0,
    12,
  );
  const heart = k.j("heart", body, 0, 0.151, -0.097);
  k.shine(heart, "ball", l.g, [0.424, 0.45, 0.424]);
  // A crosta gira com o núcleo. As fendas continuam legíveis durante o clarão.
  for (let i = 0; i < 7; i++) {
    const a = (i * Math.PI * 2) / 7;
    const strip: [number, number, number, number, number][] = [];
    for (let j = 0; j <= 5; j++) {
      const v = (j / 5 - 0.5) * Math.PI,
        r = 0.222 * Math.cos(v),
        u = a + 0.46 * Math.sin(v);
      strip.push([r * Math.sin(u), 0.224 * Math.sin(v), r * Math.cos(u), 0.005 + 0.058 * Math.cos(v), 0.029]);
    }
    k.sweep(heart, i % 3 ? l.b : l.c, strip, 0, 6);
  }
  k.put(heart, "gem", l.c, [0.185, 0.159, 0.185], [0, 0.223, 0]);
  k.shine(heart, "gem", mix(l.g, 0xfff9ef, 0.59), [0.234, 0.68, 0.229]);
  const head = k.j("head", body, 0, 0.009, 0.236, [-0.2, 0, 0]);
  k.sweep(
    head,
    l.c,
    [
      [0, 0, 0, 0.198],
      [0, 0.015, 0.122, 0.257, 0.193],
      [0, -0.06, 0.224, 0.146, 0.108],
      [0, -0.095, 0.27, 0.023],
    ],
    0,
    12,
  );
  k.put(head, "gem", l.b, [0.133, 0.309, 0.136], [0, 0.051, 0.217], [-0.56, 0, 0]);
  for (const [side, s] of sides) {
    const valve = k.j("crystal" + side, body, 0, 0.01, 0);
    k.sweep(
      valve,
      l.b,
      [
        [s * 0.035, 0.04, -0.431, 0.025],
        [s * 0.157, 0.1, -0.26, 0.143, 0.217],
        [s * 0.219, 0.114, -0.047, 0.114, 0.216],
        [s * 0.19, 0.12, 0.109, 0.113, 0.157],
        [s * 0.046, 0.157, 0.211, 0.047],
      ],
      0,
      10,
      0.13,
    );
    for (let i = 0; i < 4; i++) shard(k, valve, s, i, l, edge);
    k.put(head, "ball", pitch, [0.181, 0.164, 0.134], [s * 0.152, 0.011, 0.219], [0, s * 0.45, 0]);
    k.shine(head, "ball", l.g, [0.126, 0.104, 0.073], [s * 0.173, 0.009, 0.267], [0, s * 0.42, s * 0.38]);
    k.put(head, "gem", pitch, [0.044, 0.107, 0.022], [s * 0.187, 0.014, 0.299], [0, s * 0.42, 0]);
    k.sweep(
      head,
      edge,
      [
        [s * 0.026, 0.073, 0.266, 0.023],
        [s * 0.184, 0.124, 0.212, 0.062],
        [s * 0.249, 0.126, 0.081, 0.04],
        [s * 0.307, 0.177, 0.048, 0.004],
      ],
      1,
      7,
    );
    const fang = k.j("fang" + side, head, s * 0.127, -0.079, 0.182);
    k.sweep(
      fang,
      l.b,
      [
        [0, 0, 0, 0.056],
        [s * 0.046, -0.061, 0.068, 0.061],
        [s * 0.016, -0.123, 0.123, 0.034],
        [-s * 0.088, -0.146, 0.171, 0.002],
      ],
      0,
      7,
    );
    for (const front of [false, true]) {
      const code = (front ? "F" : "B") + side;
      const upper = front ? 0.251 : 0.392,
        lower = front ? 0.307 : 0.461;
      const leg = k.j("leg" + code, body, s * (front ? 0.26 : 0.342), 0, front ? 0.189 : -0.234, [
        front ? 0.312 : -1.16,
        0,
        0,
      ]);
      k.limb(leg, upper, front ? 0.06 : 0.119, front ? 0.044 : 0.077, l.c);
      const shin = k.j("shin" + code, leg, 0, -upper, 0, [front ? -1.072 : 2.048, 0, 0]);
      k.limb(shin, lower, front ? 0.056 : 0.076, 0.037, l.b);
      k.put(
        leg,
        "rock2",
        l.b,
        [0.147, upper, front ? 0.105 : 0.232],
        [s * (front ? 0.023 : 0.067), -upper * 0.475, 0.008],
      );
      k.shine(shin, "ball", l.g, [0.121, 0.098, 0.091], [s * 0.04, 0, 0]);
      const foot = k.j("foot" + code, shin, 0, -lower, 0, [front ? 0.76 : -0.888, 0, 0]);
      k.put(foot, "rock2", l.c, [0.145, 0.112, 0.211], [0, 0, 0.044]);
      for (const i of [-1, 1])
        k.sweep(
          foot,
          edge,
          [
            [0, 0, 0.04, 0.036],
            [i * 0.05, -0.012, 0.13, 0.03],
            [i * 0.076, -0.051, 0.19, 0.004],
          ],
          0,
          5,
        );
      if (front) continue;
      k.sweep(
        leg,
        edge,
        [
          [s * 0.094, 0, 0, 0.031],
          [s * 0.132, -0.136, -0.039, 0.052],
          [s * 0.102, -0.281, 0, 0.044],
          [s * 0.034, -0.42, 0.048, 0.008],
        ],
        0,
        7,
      );
      if (k.close)
        for (let i = 0; i < 3; i++)
          k.horn(shin, l.c, [s * 0.046, -0.085 - i * 0.078, 0], [2.1, 0, -s * 0.65], 0.106, -0.652, 0.021, 3);
    }
    for (const stage of [1, 2, 3] as const)
      k.spike(stage, l.b, 0.125 + stage * 0.034, [s * 0.21, 0.13, 0.046 - stage * 0.095], [-0.67, 0, -s * 0.98]);
  }
}

const { sin, cos, PI } = Math;
const joint = (rig: MonsterRig, id: string) => rig.tags.get(id)![0].o;
const ease = (p: number, start = 0, end = 1) => {
  const a = Math.min(1, Math.max(0, (p - start) / (end - start)));
  return a * a * (3 - 2 * a);
};

// Alvo local no plano da passada. A dobra dos joelhos da frente é invertida.
function plant(rig: MonsterRig, id: string, y: number, z: number, tilt = 0) {
  const shin = joint(rig, "shin" + id),
    foot = joint(rig, "foot" + id);
  const a = -shin.position.y,
    b = -foot.position.y;
  const theta =
    Math.acos(Math.max(-1, Math.min(1, (y * y + z * z - a * a - b * b) / (2 * a * b)))) * (id[0] === "F" ? -1 : 1);
  const thigh = -Math.atan2(z, y) - Math.atan2(b * sin(theta), a + b * cos(theta));
  joint(rig, "leg" + id).rotation.set(thigh, 0, 0);
  shin.rotation.set(theta, 0, 0);
  foot.rotation.set(tilt - thigh - theta, 0, 0);
}

function walkMimic(rig: MonsterRig, phase: string, p: number, t: number) {
  const fold = phase === "reveal" ? 1 - ease(p, 0.03, 0.77) : phase === "hide" ? ease(p, 0.07, 0.97) : 0;
  const open = phase === "reveal" ? sin(PI * ease(p, 0.06, 1)) : 0;
  // A fuga usa um relógio cíclico. O avanço em direção ao alvo começa no quadro zero.
  const run = phase === "sprint" ? 1 : 0;
  const gait = t * 18.2,
    step = sin(gait),
    breath = sin(t * 2.59);
  const strike = phase === "strike" ? p : 0;
  const wind = ease(strike, 0, 0.43) * (1 - ease(strike, 0.5, 0.7));
  const hit = ease(strike, 0.47, 0.67) * (1 - ease(strike, 0.78, 1));
  const swing = (ease(strike, 0.52, 0.88) * 2 - 1) * (wind + hit);
  const hip =
    2.927 - 1.79 * fold - 0.614 * hit - 0.28 * wind - run * (0.445 - 0.145 * cos(gait * 2)) + breath * 0.019;
  const body = joint(rig, "body");
  body.position.set(0, hip, 0);
  body.rotation.set(0, 0, 0);
  const lean = 0.043 + 0.997 * fold + 0.54 * run - 0.218 * open + 0.372 * hit - 0.13 * wind + breath * 0.02;
  const chest = joint(rig, "chest");
  chest.rotation.set(
    lean,
    0.851 * swing - 0.153 * step * run,
    0.065 * run * cos(gait) + sin(t * 1.7) * 0.029,
    "YXZ",
  );
  joint(rig, "neck").rotation.set(-lean * 0.47 - 0.24 * open, -swing * 0.49, 0);
  joint(rig, "head").rotation.set(
    -lean * 0.32 + 0.29 + 0.23 * fold - 0.29 * open,
    -0.31 * swing + 0.154 * sin(t * 1.71),
    0.116 * sin(t * 2) + 0.35 * wind,
  );
  joint(rig, "jaw").rotation.x = 0.08 + 0.12 * (1 + breath) + 0.68 * open + 0.48 * wind + 0.43 * hit;
  joint(rig, "eye").scale.y = 1 + 0.69 * open + 0.42 * wind - 0.93 * Math.pow(Math.max(0, cos(t * 2)), 124);
  joint(rig, "heart").scale.setScalar(1 + 0.063 * sin(t * 8) + 0.29 * open + 0.21 * wind);
  for (const [side, s] of sides) {
    const raise = Math.max(0, s * cos(gait));
    plant(
      rig,
      side,
      hip - 0.148 - run * 1.12 * raise,
      s * (0.081 + 0.57 * hit + 0.29 * wind) + s * step * 1.475 * run + 0.03 * fold,
      0.43 * raise * run,
    );
    joint(rig, "rags" + side).rotation.x =
      0.22 + run * (0.98 + 0.115 * s * cos(gait)) + 0.78 * fold + 0.12 * sin(t * 3 + s);
    joint(rig, "veil" + side).rotation.x = 0.15 + 0.8 * run + 0.19 * sin(t * 5 + s);
    joint(rig, "gable" + side).rotation.z = -s * (0.19 + 0.52 * open + 0.23 * wind - 0.38 * fold);
    joint(rig, "ribs" + side).rotation.y = s * (0.051 + 0.035 * breath + 0.53 * open + 0.21 * wind);
    joint(rig, "boneArch" + side).rotation.z = -s * (0.031 + 0.14 * open + 0.067 * wind);
    const arm = joint(rig, "arm" + side);
    const arc = s * sin(gait - 0.25);
    // À passagem por 70%, os dois punhos fecham o arco à frente do jogador.
    const drive =
      0.119 +
      0.041 * s * breath +
      run * (0.15 + 0.69 * arc) -
      0.63 * wind -
      1.314 * hit -
      0.29 * open -
      0.31 * fold;
    const spread = 0.235 + 0.39 * run + 0.955 * wind + 0.69 * open + 0.837 * fold - 0.319 * hit;
    arm.rotation.set(drive, 0, s * spread - 0.339 * swing);
    joint(rig, "fore" + side).rotation.set(
      -0.48 - 0.46 * run + 0.22 * arc * run - 0.55 * wind + 0.31 * hit - 1.41 * fold,
      0,
      -s * 0.063,
    );
    joint(rig, "hand" + side).rotation.set(-0.19 + 0.27 * run * cos(gait + s) + 0.1 * hit, 0.12 * s, 0);
    joint(rig, "claws" + side).rotation.x = -0.12 + 0.17 * sin(t * 4 + s) - 0.52 * wind + 0.27 * hit - 0.58 * fold;
  }
  rig.glowColor.setScalar(0.91 + 0.12 * sin(t * 6) + 0.79 * open + 1.02 * wind + 0.6 * hit);
  rig.pulse?.(0.13 * open + 0.22 * wind + 0.11 * hit);
}

function spring(rig: MonsterRig, phase: string, p: number, t: number) {
  const jump = phase === "jump" ? sin(PI * p) : 0;
  const lift = phase === "jump" ? sin(2 * PI * p) : 0;
  const crouch = phase === "crouch" ? ease(p, 0, 0.88) : phase === "jump" ? 1 - ease(p, 0, 0.19) : 0;
  const fuse = phase === "fuse" ? p : 0;
  const pulse = (1 + sin(3 * PI * fuse + 8 * PI * fuse * fuse)) * 0.5;
  const ready = ease(fuse, 0, 0.84);
  const tremor = sin(57 * t) * ready;
  const y = 0.504 - 0.16 * crouch + 0.041 * jump + 0.014 * sin(t * 5) - 0.045 * ready + 0.015 * tremor;
  const body = joint(rig, "body");
  body.position.set(0, y, 0);
  body.rotation.set(-0.36 * lift, 0, 0.056 * tremor);
  joint(rig, "head").rotation.set(-0.22 + 0.24 * crouch - 0.081 * jump - 0.22 * ready, 0.082 * sin(t * 3), 0);
  const core = joint(rig, "heart");
  core.scale.setScalar(0.93 + 0.059 * sin(t * 7) + 0.475 * fuse + 0.184 * pulse * ready);
  core.rotation.set(0, t * 1.31 + fuse * fuse * 6, 0.19 * sin(t * 3));
  core.position.y = 0.151 + 0.109 * ready;
  for (const [side, s] of sides) {
    plant(rig, "F" + side, y - 0.054 - 0.133 * jump, 0.121 + 0.239 * jump, -0.56 * jump);
    plant(rig, "B" + side, y - 0.054 + 0.135 * jump, -0.04 - 0.45 * jump, 0.98 * jump);
    joint(rig, "crystal" + side).rotation.z =
      -s * (0.066 + 0.028 * sin(t * 5) + 0.11 * jump + 0.68 * ready + 0.152 * ready * pulse);
    joint(rig, "fang" + side).rotation.z = s * (0.18 + 0.09 * sin(t * 6) + 0.39 * jump + 0.47 * ready);
  }
  rig.glowColor.setScalar(0.93 + 0.11 * sin(7 * t) + ready * (0.65 + 1.8 * pulse));
  rig.pulse?.(0.13 * jump + ready * (0.24 + 0.47 * pulse));
}

/** O motor já aplicou a trajetória e a rotação da criatura. Aqui só mudam as juntas.
 * Usar após poseMonster nos quadros vivos, antes da atualização do brilho. */
export function poseCorrupted(rig: MonsterRig, phase: string, progress: number, time: number): void {
  const p = Math.max(0, Math.min(1, progress));
  if (rig.look.a === "mimico") walkMimic(rig, phase, p, time);
  else if (rig.look.a === "saltador") spring(rig, phase, p, time);
}
