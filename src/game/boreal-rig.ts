import { dressGiant } from "./giant-model.ts";
import { borealSkin } from "./boreal-skin.ts";
import * as THREE from "three";
import { Sculpt, type Paint, type Surf, type Vec3, type Weights } from "./sculpt.ts";
import { createChain, fang, motion, span } from "./boreal-chain.ts";

// Uma única pele. O vértice de cada anel é preso à mesma cadeia usada no combate.
const LAST = motion.segments;
const JAW = LAST + 1;
const FIN = JAW + 1;
const TENDRIL = FIN + 2;
const LINKS = 8;
const SHOULDER = 8;
const HINGE: Vec3 = [0, -1.05, 0.8];
const SIDES = [-1, 1];
const night = 0x071020,
  slate = 0x162a3e,
  blue = 0x274563;
const ice = 0x598c9a,
  foam = 0xc3dbd2,
  cyan = 0x5ceaff,
  violet = 0x714bff;
const shell: Surf = [0.26, 0.58, 0, 0];
const skin: Surf = [0.54, 0.25, 0, 1];
const frost: Surf = [0.18, 0.15, 0.03, 0];
const vein: Surf = [0.2, 0.1, 2.2, 0];
const pearl: Surf = [0.17, 0.1, 3.8, 0];
const edge = new THREE.Color(ice),
  white = new THREE.Color(foam);

function radius(i: number) {
  const u = i / LAST;
  return (
    5.35 * (1 - 0.87 * u ** 2.6) +
    1.28 * Math.sin(u * 3.9) -
    0.21 * Math.exp(-((i - 3) ** 2) / 10) +
    0.32 * u
  );
}
function bindPair(start: number, end: number, offset: number): [number, number][] {
  const f = Math.max(start, Math.min(end, offset)),
    i = Math.floor(f);
  return [
    [i, 1 - (f - i)],
    [Math.min(i + 1, end), f - i],
  ];
}
const spine: Weights = (_x, _y, z) => bindPair(0, LAST, -z / span);

function filaments(low: boolean) {
  return SIDES.flatMap((side) =>
    Array.from({ length: low ? 3 : 5 }, (_, i) => ({
      side,
      i,
      base: new THREE.Vector3(side * (4.8 - i * 0.23), -1.4 - i * 0.45, 2.5 - i * 1.45),
      step: [4.7, 5.95, 3.9, 2.55, 3.15][i],
    })),
  );
}

function sculpt(low: boolean, hairs: ReturnType<typeof filaments>) {
  const s = new Sculpt();
  const tube = (
    p: Vec3[],
    r: number[],
    paint: Paint,
    surf: Surf,
    w: Weights,
    flat = 1,
    segs = 6,
    steps = 1,
  ) => s.tube(p, r, paint, surf, w, { segs, steps, flat });
  const ball = (p: Vec3, r: Vec3, paint: Paint, surf: Surf, w: Weights, tilt: Vec3 = [0, 0, 0]) =>
    s.ball(p, r, paint, surf, w, tilt, true);
  const n = low ? 20 : 32;
  const ringCount = low ? LAST : LAST * 2;
  s.grid(
    ringCount + 1,
    n,
    (i, j) => {
      const a = (j * Math.PI * 2) / n,
        u = (i * LAST) / ringCount;
      const r = radius(u) * (1 + 0.023 * Math.cos(a * 8));
      return [Math.sin(a) * r, Math.cos(a) * r * 1.12, -u * span];
    },
    true,
    (_x, y, z, c) => {
      const k = y / radius(-z / span);
      c.setHex(k < -0.76 ? 0x2c4951 : k < -0.52 ? 0x233747 : k < -0.18 ? 0x132838 : night);
    },
    skin,
    spine,
  );

  // Fileiras de placas imbricadas, com uma cicatriz luminosa no flanco.
  for (let i = 1; i < LAST - 1; i++) {
    const z = -i * span,
      r = radius(i);
    const h = r * (1.1 + 0.28 * Math.cos(i * 2.55) + (i < 9 ? 0.48 : 0));
    const spike: Paint = (_x, y, _z, c) =>
      c.setHex(night).lerp(edge, 0.43 * THREE.MathUtils.smoothstep(y, r * 1.04, r + h * 1.12));
    tube(
      [
        [0, r * 0.83, z + 1.8],
        [0, r * 1.18, z + 0.7],
        [0, r + h * 0.72, z - h * 0.49],
        [0, r + h, z - 1.14 * h],
      ],
      [r * 0.37, r * 0.328, r * 0.18, 0.02],
      spike,
      frost,
      spine,
      0.66,
      5,
    );
    for (const d of SIDES) {
      const width = low ? 5 : 8;
      s.grid(
        4,
        width,
        (a, b) => {
          const f = b / (width - 1),
            angle = 0.07 + 1.29 * f;
          const k = r * [0.89, 1.065, 1.19, 0.96][a];
          return [
            d * Math.sin(angle) * k,
            Math.cos(angle) * k * 1.115,
            z + [2.8, 1.05, -0.8, -1.32][a] - 2.1 * f + 0.64 * Math.sin(f * Math.PI),
          ];
        },
        false,
        (x, _y, zz, c) => {
          c.setHex(i % 2 ? 0x0e1d30 : 0x112333).lerp(
            edge,
            0.19 * THREE.MathUtils.smoothstep(z - zz, 0.1 + Math.abs(x) / r, 2.1 + Math.abs(x) / r),
          );
        },
        shell,
        spine,
        true,
      );
      if (i % 2 || i < 17) {
        tube(
          [
            [d * r * 0.45, r * 0.76, z + 1],
            [d * r * 1.02, 0.88 * r, z - 0.84],
            [d * (r + h * 0.81), r * 1.13, z - h * 1.12],
          ],
          [r * 0.26, r * 0.2, 0.015],
          spike,
          shell,
          spine,
          0.65,
          5,
        );
      }
      // Linhas de fotóforos alojados na derme, alternando tamanho e fase.
      for (let k = 0; k < 3; k++) {
        const angle = k * 0.395 + 0.025 * Math.sin(i * 0.82);
        const x = d * r * Math.cos(angle),
          y = -1.115 * r * Math.sin(angle);
        const size = (0.111 - 0.019 * k) * r * (0.91 + 0.11 * Math.sin(i * 7 + k));
        const lamp: Paint = (xx, yy, _zz, c) => {
          const depth = (xx - x) * d * Math.cos(angle) - (yy - y) * Math.sin(angle);
          c.setHex(k === 2 ? 0x342e98 : 0x0f4989).lerp(
            white,
            THREE.MathUtils.smoothstep(depth / size, 0.16, 0.78),
          );
        };
        const count = low ? 7 : 10;
        s.grid(
          3,
          count,
          (v, j) => {
            const a = (2 * Math.PI * j) / count;
            const r0 = size * [1.13, 0.87, 0.002][v];
            const q = size * [-0.24, 0.38, 0.74][v];
            return [
              x + d * (Math.cos(angle) * q + Math.sin(angle) * r0 * Math.cos(a)),
              y - Math.sin(angle) * q + Math.cos(angle) * r0 * Math.cos(a),
              z + 0.7 * k + 1.18 * r0 * Math.sin(a),
            ];
          },
          true,
          lamp,
          vein,
          spine,
        );
      }
      // Placas do ventre sobrepostas em V com rebordo de osso e sombra entre anéis.
      const bands = low ? 7 : 10;
      s.grid(
        5,
        bands,
        (k, j) => {
          const f = j / (bands - 1),
            a = f * 0.985;
          const z0 = z + [2.9, 1.3, 0.15, -0.13, -0.58][k] + 2.3 * f ** 1.65;
          const rr = radius(Math.max(0, -z0 / span)) * [0.91, 1.09, 1.125, 1.1, 0.94][k];
          return [d * rr * Math.sin(a), -1.12 * rr * Math.cos(a), z0];
        },
        false,
        (x, _y, zz, c) => {
          const q = zz - z - 2.3 * Math.min(1, Math.abs(x) / r) ** 1.65;
          c.setHex(0x0b1a27).lerp(
            edge,
            (0.23 + 0.44 * Math.exp(-3 * (q - 0.34) ** 2)) * (1 - (0.43 * Math.abs(x)) / r),
          );
        },
        skin,
        spine,
      );
      if (!low || i % 2 === 1) {
        tube(
          [
            [d * r * 0.81, -r * 0.45, z + 1],
            [d * r * 0.97, -r * 0.61, z - 0.4],
            [d * r * (1.4 + 0.15 * Math.sin(i)), -r * 0.95, z - 4.9],
          ],
          [r * 0.17, r * 0.14, 0.02],
          blue,
          shell,
          spine,
          0.6,
          4,
        );
      }
    }
  }

  // Nadadeiras peitorais e nadadeira caudal bifurcada.
  for (const d of SIDES) {
    const fin = d < 0 ? FIN : FIN + 1,
      z = -SHOULDER * span;
    for (let k = 0; k < 5; k++) {
      const l = 24 - k * 3.4,
        a = -k * 2.1;
      const paint: Paint = (x, _y, _z, c) =>
        c.setHex(0x0d1a2a).lerp(edge, 0.46 * THREE.MathUtils.smoothstep(Math.abs(x), 8, l + 1));
      tube(
        [
          [d * 3, 0, z + a],
          [d * 8, -1.3, z + a - 2],
          [d * (l * 0.87), -3 + k * 0.5, z + a - 9],
          [d * l, 1.8 - 1.05 * k, z + a - 22 + 3 * k],
        ],
        [2.9, 2.63, 1.51, 0.04],
        paint,
        frost,
        fin,
        0.38,
        6,
        2,
      );
    }
    const tip = -motion.length;
    for (let i = 0; i < 4; i++) {
      tube(
        [
          [0, 0, tip + 6],
          [d * 2.8, 0.35, tip + 3 - i],
          [d * (9 - i), i * 0.45, tip - 1 - i * 1.4],
          [d * (15 - i * 3), 1.7, tip - 8 - i * 1.2],
        ],
        [1.26, 2.15, 1.74, 0.025],
        (x, _y, zz, c) =>
          c.setHex(slate).lerp(edge, THREE.MathUtils.smoothstep(Math.abs(x) + tip - zz, 2, 23)),
        frost,
        spine,
        0.4,
        6,
        2,
      );
    }
  }

  // Crânio afilado, cavidade da boca, duas arcadas independentes e garganta.
  const crown: Paint = (_x, y, z, c) =>
    c.setHex(y < 0 ? night : slate).lerp(edge, THREE.MathUtils.smoothstep(y - z * 0.29, 5, 13));
  function section(rings: [number, number, number, number][], w: number, paint: Paint) {
    s.grid(
      rings.length,
      n,
      (i, j) => {
        const [z, center, rx, ry] = rings[i],
          angle = (j * Math.PI * 2) / n;
        return [Math.sin(angle) * rx, center + Math.cos(angle) * ry, z];
      },
      true,
      paint,
      shell,
      w,
    );
  }
  section(
    [
      [-5, 0, 2.2, 2],
      [-2, 0.65, 5.2, 4.9],
      [0, 0.55, 5.66, 4.95],
      [2.8, 1.4, 5.54, 3.36],
      [5.2, 1.92, 4.82, 2.62],
      [8.4, 1.68, 3.76, 2.1],
      [10.25, 1.09, 2.48, 1.62],
      [10.9, 0.65, 0.05, 0.13],
    ],
    0,
    crown,
  );
  section(
    [
      [-1.6, -1.56, 1.1, 1.3],
      [1.85, -2.48, 4.88, 2.07],
      [4.3, -2.81, 4.58, 1.55],
      [8.6, -2.71, 3.3, 1.15],
      [10.21, -2.28, 1.81, 1.17],
      [10.5, -2.21, 0.15, 0.1],
    ],
    JAW,
    0x1e3e53,
  );
  // As membranas laterais esticam entre os dois maxilares sem abrir
  // fendas pelas quais se veja o céu durante a preparação do ataque.
  const gullet: Weights = (_x, y) => {
    const u = THREE.MathUtils.smoothstep(-y, 0, 2.5);
    return [
      [0, 1 - u],
      [JAW, u],
    ];
  };
  s.grid(
    7,
    13,
    (i, j) => {
      const a = Math.PI * (j / 12 - 0.5);
      return [
        4.15 * Math.sin(a),
        -0.46 * i,
        5.15 - 2.87 * Math.cos(a) + 0.18 * Math.sin(i * 3 + a),
      ];
    },
    false,
    (_x, _y, z, c) => c.setHex(z < 2.85 ? 0x140d29 : 0x451831),
    shell,
    gullet,
    true,
  );
  ball([0, -1.38, 6.2], [3.95, 0.58, 4.2], 0x441b2a, skin, JAW);
  ball([0, -0.95, 5.63], [2.34, 0.53, 3.91], 0x742e45, shell, JAW);
  ball([0, -0.84, 2.71], [3.16, 2.15, 1.89], 0x120525, shell, 0);
  ball([0, -1.28, 4.2], [1.61, 1.37, 0.76], 0x321438, shell, 0);
  ball([0, -1.39, 4.74], [1.01, 1.21, 0.29], violet, vein, 0);
  for (const side of SIDES) {
    tube(
      [
        [side * 0.08, -2.73, 4.5],
        [side * 1.14, -1.49, 4.95],
        [side * 0.08, -0.16, 4.61],
      ],
      [0.04, 0.14, 0.02],
      cyan,
      vein,
      0,
      1,
      6,
      4,
    );
  }
  tube(
    [
      [0, 2.19, 8.88],
      [0, 4.1, 6.7],
      [0, 5.62, 4.81],
      [0, 7.72, 1.3],
      [0, 9.63, -4.55],
    ],
    [1.37, 1.86, 1.57, 0.98, 0.02],
    crown,
    frost,
    0,
    0.6,
    7,
    2,
  );
  ball([0, 4.23, 7.22], [0.46, 1.44, 0.62], cyan, pearl, 0, [-0.7, 0, 0]);

  for (const d of SIDES) {
    for (let i = 0; i < 11; i++) {
      const u = i / 10,
        z = 3.66 + u * 6.54,
        x = d * (4.4 - 3.48 * u ** 2.1);
      const length = i === 8 ? 3.28 : 1.91 + 0.55 * Math.sin(2.7 * i + d * 0.31);
      const tooth: Paint = (_x, y, _z, c) =>
        c.setHex(0x372631).lerp(white, THREE.MathUtils.smoothstep(-y, -0.15, 1.82));
      tube(
        [
          [x, 0.84, z],
          [x * 1.02, -0.38, z + 0.33],
          [x * 0.87, -length, z - 0.49],
        ],
        [0.39, 0.224, 0.015],
        tooth,
        frost,
        0,
        1,
        5,
      );
      const xx = x * 0.82;
      tube(
        [
          [xx, -2.73, z - 0.21],
          [xx, -1.17, z + 0.05],
          [xx * 1.04, -0.38 + 0.63 * u, z - 0.54],
        ],
        [0.37, 0.214, 0.01],
        (_x, y, _z, c) =>
          c.setHex(0x382630).lerp(white, THREE.MathUtils.smoothstep(y, -2.41, -0.27)),
        frost,
        JAW,
        1,
        5,
      );
    }
    // Pregas de palato, gengiva que envolve a raiz e agulhas da fileira interna.
    tube(
      [
        [d * 3.62, -0.04, 3.35],
        [d * 4.23, 0.25, 5.6],
        [d * 3.11, 0.08, 7.88],
        [d * 1.84, -0.03, 9.45],
        [d * 0.01, -0.09, 10.29],
      ],
      [0.35, 0.44, 0.42, 0.36, 0.23],
      0x4b202a,
      shell,
      0,
      1,
      7,
      3,
    );
    for (let i = 0; i < 9; i++) {
      const f = (i + 0.45) / 9,
        z = 3.7 + 6.41 * f,
        x = d * (3.86 - 3.12 * f ** 2.1);
      tube(
        [
          [x, 0.38, z],
          [x, -0.32, z + 0.14],
          [x * 0.79, -1.59 - 0.48 * Math.cos(i * 4), z - 0.7],
        ],
        [0.31, 0.147, 0.006],
        0x94abaa,
        frost,
        0,
        1,
        5,
        2,
      );
      tube(
        [
          [d * 0.01, -0.43, z],
          [x * 0.66, -0.52, z - 0.36],
          [x, -0.11, z - 0.78],
        ],
        [0.14, 0.21, 0.04],
        i % 2 ? 0x362034 : 0x542333,
        skin,
        0,
        1,
        6,
        3,
      );
    }
    // O músculo da bochecha fecha a caixa sob os arcos da guelra.
    ball([d * 4.72, 0.25, 2.31], [2.12, 3.46, 2.79], 0x0b1a2d, skin, 0, [
      0.15,
      -d * 0.2,
      -d * 0.12,
    ]);
    tube(
      [
        [d * 3.26, -1.34, 2.81],
        [d * 3.69, -1.48, 4.4],
        [d * 2.86, -1.74, 7.15],
        [d * 1.21, -1.67, 9.51],
        [d * 0.01, -1.61, 9.98],
      ],
      [0.31, 0.48, 0.38, 0.33, 0.24],
      0x522231,
      shell,
      JAW,
      0.88,
      7,
      3,
    );
    tube(
      [
        [d * 0.52, -0.84, 3.46],
        [d * 0.86, -0.49, 5.61],
        [d * 0.72, -0.43, 7.45],
        [d * 0.09, -0.91, 9.66],
      ],
      [0.11, 0.31, 0.29, 0.08],
      0x63213a,
      skin,
      JAW,
      1.7,
      7,
      3,
    );
    // As rugas da comissura se estendem conforme a boca se abre.
    for (let k = 0; k < 3; k++) {
      const x = d * (4.08 + 0.17 * k);
      tube(
        [
          [x, 0.4, 5.34 - 0.33 * k],
          [x * 0.96, -1.15, 5.16 - 0.42 * k],
          [x * 0.87, -2.46, 5.44 - 0.34 * k],
        ],
        [0.29, 0.115, 0.21],
        k === 0 ? 0x743244 : 0x421c32,
        shell,
        gullet,
        0.92,
        6,
        4,
      );
    }
    // Par de opérculos em leque, como paredes de uma caixa branquial.
    for (let k = 0; k < 4; k++) {
      const col = k * 0.78,
        w = 6.31 + 0.17 * k;
      tube(
        [
          [d * 3.4, 3.38, 5 - col],
          [d * w, 1.54, 3.89 - col],
          [d * (w + 0.35), -0.31, 3.46 - col],
          [d * 5.92, -2.42, 2.05 - col],
          [d * 2.66, -4.4, 1.23 - col],
        ],
        [0.13, 0.83, 0.92, 0.56, 0.06],
        k === 0 ? slate : 0x091923,
        shell,
        0,
        0.62,
        7,
        3,
      );
      tube(
        [
          [d * 5.56, 2.33, 4.14 - col],
          [d * (w + 0.61), 0.26, 3.63 - col],
          [d * (w + 0.35), -1.27, 2.99 - col],
          [d * 5.68, -3.33, 1.62 - col],
        ],
        [0.03, 0.142, 0.12, 0.004],
        k % 2 ? violet : cyan,
        vein,
        0,
        0.84,
        5,
        3,
      );
    }
    // Pequenas fossas sensoriais percorrem os arcos da cabeça.
    for (let k = 0; k < 8; k++) {
      const t = k / 7,
        r = 0.145 + 0.052 * Math.cos(k * 1.8);
      ball(
        [d * (0.36 + 4.23 * t), 0.58 + 0.58 * t, 10.61 - 3.08 * t * t],
        [r, r, r],
        cyan,
        vein,
        0,
      );
    }
    for (let k = 0; k < 3; k++) {
      const f = 1.19 * k;
      tube(
        [
          [d * (1 + f), 2.44, 7.46 - f],
          [d * (1.1 + f), 4.8, 4.71 - f],
          [d * (1.85 + f), 6.44, 0.42 - f],
          [d * (2.42 + 1.6 * f), 10.42 - k * 0.73, -5.64 - f],
        ],
        [0.61, 1.24, 1.03, 0.009],
        crown,
        shell,
        0,
        0.63,
        7,
        3,
      );
    }
    // Chifres recurvados de gelo negro e leque de opérculos.
    tube(
      [
        [d * 2.4, 2.92, 2.24],
        [d * 4.96, 5.53, 0.83],
        [d * 7.02, 7.14, -2.14],
        [d * 8.96, 9.02, -7.73],
        [d * 11.74, 11.47, -13.7],
      ],
      [2.58, 2.24, 1.69, 0.79, 0.025],
      crown,
      frost,
      0,
      0.72,
      7,
      2,
    );
    for (let k = 0; k < 5; k++) {
      const y = 3.31 - k * 1.15;
      tube(
        [
          [d * 3.76, y, 3.41],
          [d * 5.96, y, 1.28],
          [d * 7.67, y * 1.4, -2.05],
          [d * (14.44 - k * 0.86 + Math.cos(3 * k)), y * 2.4 - k * 0.46, -11.71],
        ],
        [1.61, 1.32, 0.86, 0.025],
        (x, _y, zz, c) =>
          c.setHex(slate).lerp(edge, THREE.MathUtils.smoothstep(Math.abs(x) - zz, 7, 19)),
        shell,
        0,
        0.56,
        6,
      );
      tube(
        [
          [d * 5.26, y, 3.22],
          [d * 5.97, y - 0.79, 1.6],
          [d * 6.87, y - 0.66, -1.42],
        ],
        [0.04, 0.16, 0.036],
        k < 2 ? cyan : violet,
        vein,
        0,
        0.93,
        4,
      );
    }
    // Três olhos em cada lado e placa supraorbital.
    ball([d * 4.12, 1.98, 5.91], [1.55, 1.23, 2.44], night, shell, 0, [0.05, -d * 0.5, d * 0.43]);
    for (let k = 0; k < 3; k++) {
      const s = 1 - k * 0.22;
      ball(
        [d * (4.07 + k * 0.8), 1.78 + k * 0.47, 7.45 - k * 1.25],
        [1.19 * s, 0.47 * s, 0.65 * s],
        k ? cyan : 0x18deff,
        vein,
        0,
        [0.15, d * 0.54, d * 0.51],
      );
    }
    ball([d * 4.22, 1.79, 8.01], [0.47, 0.48, 0.21], 0x15daff, pearl, 0);
    ball([d * 4.22, 1.79, 8.18], [0.142, 0.465, 0.128], 0x020408, shell, 0, [
      0.04,
      d * 0.33,
      d * 0.19,
    ]);
    ball([d * 4.05, 1.97, 8.27], [0.096, 0.082, 0.09], foam, pearl, 0);
    tube(
      [
        [d * 2.56, 1.37, 8.49],
        [d * 4.09, 1.08, 8.04],
        [d * 5.07, 1.56, 7.13],
        [d * 6.16, 2.83, 4.8],
      ],
      [0.22, 0.3, 0.43, 0.1],
      slate,
      shell,
      0,
      0.72,
      7,
      3,
    );
    tube(
      [
        [d * 3.03, 1.49, 8.14],
        [d * 4.18, 2.17, 7.91],
        [d * 5.71, 3.12, 6.71],
      ],
      [0.12, 0.23, 0.035],
      night,
      shell,
      0,
    );
    tube(
      [
        [d * 1.73, 2.01, 9.43],
        [d * 2.06, 1.73, 9.66],
        [d * 2.34, 1.45, 9.76],
      ],
      [0.08, 0.21, 0.02],
      0x020515,
      shell,
      0,
    );
    tube(
      [
        [d * 1.74, 2.24, 8.95],
        [d * 4.26, 3.49, 6.89],
        [d * 6.09, 4.42, 5.61],
        [d * 8.67, 6.2, 2.93],
      ],
      [0.46, 1.13, 1.04, 0.023],
      crown,
      shell,
      0,
      1,
      6,
      2,
    );
    tube(
      [
        [d * 1.89, -2.96, 9.09],
        [d * 3.53, -2.62, 8.25],
        [d * 4.47, -1.34, 8.11],
        [d * 5.02, 0.51, 8.62],
      ],
      [0.84, 0.77, 0.52, 0.02],
      ice,
      frost,
      JAW,
      0.75,
      5,
    );
  }

  // Cada barbilhão tem os próprios elos e se curva desde o ponto de inserção.
  hairs.forEach(({ base, step }, i) => {
    const start = TENDRIL + i * (LINKS + 1);
    const w: Weights = (_x, y) => bindPair(start, start + LINKS, start + (base.y - y) / step);
    const path: Vec3[] = Array.from({ length: LINKS + 1 }, (_, j) => [
      base.x,
      base.y - step * j,
      base.z,
    ]);
    tube(path, [0.77, 0.37, 0.23, 0.16, 0.015], blue, shell, w, 1, low ? 4 : 6, low ? 1 : 2);
    tube(
      path.map(([x, y, z]) => [x, y, z + 0.14]),
      [0.17, 0.134, 0.08, 0.019],
      i % 2 ? violet : cyan,
      vein,
      w,
      0.7,
      4,
    );
    for (let k = 2; k < LINKS; k += 2) {
      ball(path[k], [0.31, 0.83, 0.31], k === 6 ? cyan : violet, vein, w);
    }
  });
  return s.build(true);
}

/** Pontos em coordenadas locais do grupo. +Z é a frente, a raiz fica 11 blocos abaixo da água. */
export function createBorealRig(low = false) {
  const chain = createChain(),
    joints = chain.pose.joints;
  const group = new THREE.Group();
  const hairs = filaments(low);
  const mesh = new THREE.SkinnedMesh(sculpt(low, hairs), borealSkin(low));
  mesh.name = "Orvath";
  mesh.frustumCulled = false;
  const bones = Array.from(
    { length: TENDRIL + hairs.length * (LINKS + 1) },
    () => new THREE.Bone(),
  );
  const inverse = bones.map((_, i) =>
    new THREE.Matrix4().makeTranslation(0, 0, i <= LAST ? span * i : 0),
  );
  inverse[JAW].makeTranslation(-HINGE[0], -HINGE[1], -HINGE[2]);
  for (let i = 0; i < 2; i++) inverse[FIN + i].makeTranslation(0, 0, SHOULDER * span);
  hairs.forEach(({ base, step }, i) => {
    for (let k = 0; k <= LINKS; k++)
      inverse[TENDRIL + i * (LINKS + 1) + k].makeTranslation(-base.x, -base.y + k * step, -base.z);
  });
  mesh.bind(new THREE.Skeleton(bones, inverse), new THREE.Matrix4());
  group.add(mesh);
  let sculpted = false;
  const ready = dressGiant(mesh, "19_Orvath", () => {
    sculpted = true;
    // As membranas dessa forma nascem nas laterais do crânio.
    for (let i=0; i<2; i++) inverse[FIN+i].makeTranslation(-SIDES[i]*5.24,-.54,-1.43);
  });
  const euler = new THREE.Euler(0, 0, 0, "YXZ");
  const rot = new THREE.Matrix4(),
    mouth = new THREE.Vector3(),
    eye = new THREE.Vector3();
  const p = new THREE.Vector3(),
    v = new THREE.Vector3();
  function update(time: number, exposure: number, attackAge = -1, turn = 0) {
    const pose = chain.sample(time, exposure, attackAge, turn);
    mesh.material.uniforms.time.value = time;
    mesh.material.uniforms.signal.value = pose.signal;
    for (let i = 0; i <= LAST; i++) {
      const j = joints[i];
      bones[i].matrixWorld
        .makeRotationFromEuler(euler.set(j.pitch, j.yaw, j.roll, "YXZ"))
        .setPosition(j.x, j.y, j.z);
    }
    const head = bones[0].matrixWorld;
    mouth.set(0, fang.y, fang.z).applyMatrix4(head);
    eye.set(0, 1.78, 7.45).applyMatrix4(head);
    bones[JAW].matrixWorld
      .copy(head)
      .multiply(rot.makeTranslation(...HINGE))
      .multiply(rot.makeRotationX(pose.jaw * 0.94 + 0.14 * exposure * (1 - pose.lunge)));
    for (let i = 0; i < 2; i++) {
      const fin=bones[FIN + i].matrixWorld;
      if (sculpted) fin.copy(head).multiply(rot.makeTranslation(SIDES[i]*5.24,.54,1.43));
      else fin.copy(bones[SHOULDER].matrixWorld);
      fin
        .multiply(rot.makeRotationZ(SIDES[i] * (pose.fin - 0.12)));
    }
    // Os filamentos pendem da boca. Durante o mergulho, a corrente os leva para trás.
    for (let i = 0; i < hairs.length; i++) {
      const { side, i: strand, base, step } = hairs[i];
      p.copy(base).applyMatrix4(head);
      for (let j = 0; j <= LINKS; j++) {
        const f = j / LINKS,
          wave = time * 1.58 - j * 0.84 + i * 1.93;
        const roll = side * (0.55 + 0.145 * strand + 0.33 * Math.sin(wave) - 0.51 * f);
        const hang = (0.09 + 0.045 * strand) * exposure;
        const pitch =
          0.46 +
          0.22 * Math.sin(wave * 0.74) +
          0.83 * (1 - exposure) * (1 - pose.lunge) +
          0.54 * pose.lunge -
          hang;
        const bone = bones[TENDRIL + i * (LINKS + 1) + j].matrixWorld;
        bone.makeRotationFromEuler(euler.set(pitch, 0, roll, "YXZ")).setPosition(p);
        v.set(0, -step, 0).applyMatrix4(bone);
        p.copy(v);
      }
    }
  }
  function dispose() {
    group.removeFromParent();
    mesh.skeleton.dispose();
    mesh.material.dispose();
    mesh.geometry.dispose();
  }
  update(0, 0);
  return { group, update, mouth, eye, joints, dispose, ready };
}
