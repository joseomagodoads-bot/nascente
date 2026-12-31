import * as THREE from "three";
import { Sculpt, type Paint, type Surf, type Vec3, type Weights } from "./sculpt";
import { captiveTags, chorusSkin } from "./chorus-skin";

const sinew: Surf = [0.24, 0.14, 0, 0],
  horn: Surf = [0.58, 0.19, 0, 1],
  wet: Surf = [0.14, 0.22, 0, 0];
const plate: Surf = [0.3, 0.72, 0.07, 1],
  glow: Surf = [0.13, 0, 1.1, 1],
  iris: Surf = [0.12, 0, 0.17, 2];
const wine = 0x61192a,
  meat = 0xa94240,
  ash = 0x432133,
  pitch = 0x1b101e,
  fang = 0xdeb789,
  ivory = 0xa47768;
const ember = 0xff330f,
  gold = 0xf6b769;
const sides = [1, -1];
const { sin, cos, PI } = Math;
type Motion = (bone: THREE.Bone, t: number, power: number, rage: number, hurt: number) => void;

function buildChorus(low: boolean) {
  const s = new Sculpt();
  const bones: THREE.Bone[] = [],
    pivots: Vec3[] = [],
    motions: Motion[] = [],
    tags: Vec3[] = [];
  function joint(p: Vec3, parent: number, anim: Motion) {
    const b = new THREE.Bone();
    b.position.set(...p);
    if (parent >= 0) {
      b.position.sub(new THREE.Vector3(...pivots[parent]));
      bones[parent].add(b);
    }
    pivots.push(p);
    motions.push(anim);
    return bones.push(b) - 1;
  }
  const chest = joint([0, 6, 11], -1, (b, t, f, r, h) => {
    b.rotation.set(
      0.025 * sin(t * 1.41) + 0.043 * h,
      0.028 * cos(t * 0.77),
      0.024 * sin(t * 0.53) + h * 0.014,
    );
    b.scale.set(
      1 + 0.02 * sin(t * 1.65) + 0.032 * f,
      1 + 0.007 * sin(t * 1.65),
      1 + 0.03 * sin(t * 1.65),
    );
  });
  const jaw = joint([0, -3, 6], chest, (b, t, f, r, h) => {
    b.rotation.x = -0.08 - 0.046 * sin(t * 2.3) - 0.048 * r * sin(5.2 * t) - 0.22 * f - 0.095 * h;
    b.rotation.z = 0.03 * sin(t * 1.9);
  });
  const crown = joint([0, 17, 0], chest, (b, t, f) => {
    b.rotation.x = 0.042 * sin(t * 1.6) + 0.085 * f;
    b.rotation.z = 0.051 * sin(t * 0.86);
  });
  const ball = (
    p: Vec3,
    r: Vec3,
    c: Paint,
    kind: Surf = sinew,
    b: Weights = chest,
    rot: Vec3 = [0, 0, 0],
    fine = false,
  ) => s.ball(p, r, c, kind, b, rot, low || !fine);
  const tube = (
    p: Vec3[],
    r: number[],
    c: Paint,
    kind: Surf = sinew,
    b: Weights = chest,
    n = 7,
    steps = 2,
    flat = 1,
  ) =>
    s.tube(p, r, c, kind, b, {
      segs: low ? Math.max(4, Math.floor(n * 0.69)) : n,
      steps: low ? Math.max(1, steps - 1) : steps,
      flat,
    });
  const arc = (
    rx: number,
    ry: number,
    z: number,
    cy: number,
    start: number,
    end: number,
    n: number,
  ): Vec3[] =>
    Array.from({ length: n }, (_, i) => {
      const a = start + ((end - start) * i) / (n - 1);
      const ridge = 1 + 0.022 * cos(3 * a) + 0.014 * sin(7 * a);
      return [
        ridge * rx * cos(a),
        cy + ry * sin(a) * ridge,
        z - 0.39 * cos(2 * a) + 0.14 * sin(a * 9),
      ];
    });
  const tooth: Paint = (_x, y, z, c) =>
    c.setHex(fang).multiplyScalar(0.63 + 0.36 * sin(z * 0.88 + y * 0.41) ** 2);
  // A nuca e o tórax compartilham o mesmo volume. O dorso deslocado abre espaço às duas cavidades.
  s.loft(
    [
      [-23, 0.12, 0.13, 1, 0],
      [-19, 5, 5, 0.4, 0.7],
      [-15, 8.9, 8, 0, -0.6],
      [-10, 11.7, 10.3, 0, -1.5],
      [-2, 13.5, 11, 0, -2.7],
      [8, 16, 12.6, 0.1, -3.7],
      [14, 14.5, 11.1, -0.7, -3.2],
      [19, 9.3, 8.6, 0.35, -2],
      [24, 7, 5, -0.22, -1],
      [26, 4.7, 2.9, -1, 0],
      [26.7, 0.2, 0.13, -1, 0],
    ],
    (x, y, z, c) =>
      c.setHex(wine).multiplyScalar(0.56 + 0.5 * sin(x * 0.49 + y * 0.29 + z * 0.45) ** 2),
    sinew,
    chest,
    {
      segs: low ? 28 : 54,
      steps: low ? 3 : 6,
      bump: (y, a) => 0.26 * sin(a * 9 + y * 0.75) + 0.15 * sin(a * 18 - y * 0.51),
    },
  );
  // A parede escura atrás das presas afunda no esterno.
  ball([0, -5, 8.5], [8.35, 8.7, 2.75], 0x140714, wet, chest, [0, 0, 0], true);
  for (let i = 0; i < 3; i++)
    tube(
      arc(6.35 - i * 1.33, 6.6 - i * 1.62, 10.66 + i * 0.34, -5, 0, PI * 2, 24),
      [0.56 - i * 0.085],
      i === 0 ? wine : 0x471121,
      wet,
      chest,
      7,
      1,
    );
  for (const d of sides) {
    const lower = d < 0,
      b = lower ? jaw : chest;
    const teeth = low ? 13 : 21;
    tube(arc(7.52, 7.9, 11, -5, 0, d * PI, 20), [1.5, 1.01, 1.48], meat, wet, b, 10);
    tube(arc(8.6, 8.6, 10.3, -5, 0, d * PI, 20), [1.1, 0.91, 1.12], wine, sinew, b, 9);
    for (let i = 0; i < teeth; i++) {
      const a = (d * PI * (i + 0.5 + 0.13 * cos(i * 173 + d))) / teeth;
      const x = 7.57 * cos(a),
        y = 7.75 * sin(a),
        z = 11.6 - 0.34 * cos(2 * a);
      const length = 0.58 + 0.33 * sin(11.38 * i + d) + 0.59 * (i % 4 === 2 ? 1 : 0);
      tube(
        [
          [x * 1.07, y * 1.04 - 5, z - 0.4],
          [x, y - 5, z + 0.57],
          [x * (1 - 0.13 * length), y * (1 - 0.21 * length) - 5, z + 1.31],
          [x * (1 - 0.33 * length) + 0.44 * sin(i * 21), y * (1 - 0.42 * length) - 5, z + 0.92],
        ],
        [0.48, 0.38, 0.21, 0.013],
        tooth,
        horn,
        b,
        7,
        2,
      );
    }
  }
  // Mais para dentro da garganta, uma segunda espiral de cerdas e ganchos.
  const innerTeeth = low ? 24 : 45;
  for (let i = 0; i < innerTeeth; i++) {
    const a = (i * 2 * PI) / innerTeeth,
      len = 0.67 + 0.73 * sin(33.8 * i) ** 2,
      radius = 5.07 + 0.29 * sin(a * 3);
    const tip = (r: number, offset: number, z: number): Vec3 => [
      r * cos(a + offset),
      -5 + r * sin(a + offset),
      z,
    ];
    tube(
      [tip(radius + 0.71, 0, 10.35), tip(radius, 0, 11.42), tip(radius - len, 0.16, 11.89)],
      [0.27, 0.23, 0.012],
      i % 3 ? 0x9c6650 : meat,
      horn,
      chest,
      5,
      2,
    );
  }
  // Entre as mandíbulas, costuras vivas presas nas duas arcadas.
  for (const d of sides)
    for (let i = 0; i < 5; i++) {
      const x = d * (4.87 + i * 0.57),
        y = 5.4 - i * 0.72,
        z = 12.48 + 0.46 * sin(i * 11);
      tube(
        [
          [x, -5 + y, z],
          [x * 0.939, -4, z + 0.42],
          [x * 0.94, -5 - y * 0.7, z + 0.13],
          [x, -5 - y, z - 0.66],
        ],
        [0.14, 0.057, 0.067, 0.18],
        0xf5b997,
        wet,
        (_x, yy) => [
          [jaw, (-yy - 5 + y) / (2 * y)],
          [chest, (yy + 5 + y) / (2 * y)],
        ],
        5,
        2,
      );
    }
  // O globo tem sua própria superfície. A ponta da córnea é a origem local do feixe.
  ball([0, 6, 9.1], [8.45, 5.44, 2.72], pitch, wet, chest, [0, 0, 0], true);
  const eyeSides = low ? 32 : 58;
  s.grid(
    eyeSides / 2 + 1,
    eyeSides,
    (i, j) => {
      const phi = (PI * i) / (eyeSides / 2),
        a = (PI * 2 * j) / eyeSides;
      return [6.6 * sin(phi) * cos(a), 6 + 3.77 * cos(phi), 11.42 + 2.58 * sin(phi) * sin(a)];
    },
    true,
    0x71302b,
    iris,
    chest,
  );
  for (const d of sides) {
    const lid = joint([0, 6, 10], chest, (b, t, f) => {
      const blink = Math.max(0, 1 - Math.abs(((t + 1.7) % 5.71) - 2.86) * 6.9) * (1 - f);
      b.rotation.x = d * (0.088 * sin(t * 2.27) + 0.93 * blink - 0.18 * f);
    });
    tube(
      arc(6.64, 3.56, 11.64, 6, 0, d * PI, 14),
      [1.21, 0.67, 0.56, 0.86, 1.2],
      wine,
      wet,
      lid,
      9,
    );
    tube(
      arc(7.4, 4.61, 10.91, 6, 0, d * PI, 16),
      [1.01, 1.12, 0.24, 1.07, 0.88],
      meat,
      sinew,
      lid,
      9,
    );
  }
  function skull(pos: Vec3, scale: number, bone: number, tilt: number, helm = -1) {
    const [x, y, z] = pos;
    const at = (u: number, v: number, w: number): Vec3 => [
      x + scale * (u * cos(tilt) - sin(tilt) * v),
      y + scale * (u * sin(tilt) + v * cos(tilt)),
      z + scale * w,
    ];
    const shell = (
      u: number,
      v: number,
      w: number,
      rx: number,
      ry: number,
      rz: number,
      color: number,
      surf: Surf = horn,
      lean = 0,
    ) =>
      ball(at(u, v, w), [scale * rx, scale * ry, scale * rz], color, surf, bone, [
        0,
        0,
        tilt + lean,
      ]);
    shell(0, 0.27, 0, 0.79, 1.09, 0.63, helm >= 0 ? helm : ivory);
    shell(0, -0.45, 0.11, 0.57, 0.75, 0.44, ivory);
    shell(0, -0.68, 0.54, 0.346, 0.51, 0.17, pitch, wet);
    shell(0, -0.13, 0.66, 0.115, 0.145, 0.11, ash);
    if (helm >= 0) {
      shell(0, 0.78, -0.07, 0.94, 0.78, 0.81, helm, plate);
      tube(
        [at(0, 0.5, 0.76), at(0, 1.21, 0.68), at(0, 1.65, 0.08), at(0, 1.34, -0.87)],
        [0.086, 0.14, 0.19, 0.05],
        gold,
        plate,
        bone,
        6,
        2,
      );
      for (const d of sides) {
        tube(
          [at(d * 0.64, 0.75, 0.44), at(d * 0.77, 0.1, 0.54), at(d * 0.55, -0.42, 0.57)],
          [0.18, 0.18, 0.073],
          helm,
          plate,
          bone,
          6,
          2,
        );
      }
      shell(0, 0.5, 0.54, 0.93, 0.145, 0.31, gold, plate);
    }
    for (const d of sides) {
      shell(0.355 * d, 0.225, 0.51, 0.31, 0.273, 0.24, pitch, wet, 0.21 * d);
      shell(0.33 * d, 0.232, 0.743, 0.071, 0.054, 0.051, ember, glow);
      if (helm < 0) {
        for (let j = 0; j < 4; j++) {
          const x = d * (0.42 + 0.139 * j);
          tube(
            [
              at(x, -1.32, -0.91),
              at(x * 0.83, -0.42, 0.48 - 0.08 * j),
              at(x, 0.41, 0.54 - 0.1 * j),
              at(d * (0.33 + j * 0.114), 1.22, 0.39),
              at(d * (0.14 + 0.22 * j), 1.68, -0.34),
            ],
            [0.04, 0.066, 0.075, 0.15, 0.21].map((v) => v * scale),
            j % 2 ? wine : meat,
            sinew,
            bone,
            5,
          );
        }
        tube(
          [
            at(0.32 * d, 0.12, 0.689),
            at(0.36 * d, -0.12, 0.69),
            at(0.37 * d, -0.48, 0.67),
            at(0.28 * d, -1.01, 0.62),
          ],
          [0.074 * scale, 0.048 * scale, 0.023 * scale, 0.005],
          wine,
          wet,
          bone,
          5,
          1,
        );
      }
      shell(0.495 * d, -0.105, 0.49, 0.24, 0.176, 0.185, ivory, horn, 0.2 * d);
      shell(0.33 * d, 0.54, 0.524, 0.38, 0.089, 0.16, helm >= 0 ? helm : ivory, horn, -0.145 * d);
      if (!low)
        for (let i = 0; i < 3; i++) {
          shell(d * (0.056 + i * 0.082), -0.31 - i * 0.039, 0.69, 0.042, 0.105, 0.04, fang);
          shell(d * (0.056 + i * 0.082), -1.06 + i * 0.039, 0.67, 0.041, 0.086, 0.04, ivory);
        }
    }
  }
  skull([0, 16, 8.7], 3.19, chest, -0.084);
  for (const d of sides) {
    const p = (x: number, y: number, z: number): Vec3 => [x * d, y, z];
    // A crista costura as cabeças ao alto do corpo, sem uma linha de separação lisa.
    for (let j = 0; j < 7; j++) {
      const x = 2.67 + j * 0.84;
      tube(
        [
          p(x * 0.53, 13, 7.31),
          p(x * 0.76, 18.4, 8.31 - j * 0.257),
          p(x, 21 + 1.8 * sin(j), 5.77 - j * 0.22),
          p(x * 1.17, 25 + 1.66 * sin(j * 1.88), 1.6),
          p(4.8 + j * 0.92, 28 + 5 * sin(j * 3.71 + d), -1.9),
        ],
        [0.67, 0.84, 0.91, 0.58, 0.013],
        j % 3 === 1 ? ivory : j % 2 ? wine : meat,
        sinew,
        chest,
        7,
        3,
      );
    }
    for (let j = 0; j < (low ? 4 : 8); j++) {
      const x = 2 + j * 0.58;
      tube(
        [
          p(x * 0.55, 9, 11.38),
          p(x, 10.1 + 0.2 * j, 10.92),
          p(x + 2.21, 10 + j * 0.28, 9.99),
          p(x + 4, 13.3 + j * 0.17, 6.71),
        ],
        [0.047, 0.42, 0.63, 0.43],
        j % 3 === 0 ? 0x7c3e3a : wine,
        sinew,
        chest,
        7,
        2,
      );
    }
    // Cabeças menores brotam da mesma carne, em alturas e ângulos diferentes.
    ball(p(9.5, 4, 5.84), [4.2, 9.73, 4.7], wine, sinew, chest, [0.12, 0, -0.19 * d], true);
    ball(p(7.6, 13.1, 5.9), [4.33, 6.76, 3.6], meat, sinew, chest, [-0.22, 0, 0.51 * d], true);
    skull(p(6.87, 14.91 + d * 0.71, 9.14), 2.28, chest, -0.38 * d);
    skull(p(10.8, 1.3 - d, 9.33), 1.77, chest, 0.4 * d);
    for (let j = 0; j < 4; j++) {
      const x = 8.65 + 0.71 * j,
        y = 5 + 0.62 * j + (j % 2) * 1.51;
      ball(p(x, y, 10.15 - 0.49 * j), [1.03, 1.04, 0.91], pitch, wet);
      ball(p(x, y, 10.96 - 0.49 * j), [0.73, 0.66, 0.48], ember, glow);
      ball(p(x, y, 11.42 - 0.49 * j), [0.174, 0.47, 0.089], pitch, wet);
    }
    // Espinha exposta e arcos costais. Cada par se projeta para a frente em uma altura.
    for (let i = 0; i < 6; i++) {
      const y = 9 - i * 4,
        span = 15 - i * 0.71;
      tube(
        [
          p(0.6, y, -12 + i * 0.62),
          p(span * 0.72, y + 1.3, -10 + i * 0.49),
          p(span, y, -4),
          p(span - 0.58, y - 2.6, 4),
          p(span - 4.5, y - 4.7, 8.08),
          p(span - 6.4, y - 6.7, 10.08),
        ],
        [1.12, 1.5, 1.3, 0.89, 0.72, 0.012],
        i % 2 ? 0x885445 : ivory,
        horn,
        chest,
        10,
        3,
        0.71,
      );
      if (i < 4)
        tube(
          [p(11, y, -9), p(16.8, y - 1, -10), p(19.9, y - 5, -14)],
          [1.94, 0.82, 0.008],
          ash,
          horn,
        );
    }
    for (let i = 0; i < (low ? 5 : 10); i++) {
      const xx = 7.75 + 0.54 * i,
        y = -9 + 0.43 * i,
        z = 8.76 - 0.34 * i;
      tube(
        [
          p(2.5, -18, 4),
          p(8, -14.8, 7.3),
          p(xx, y, z),
          p(xx + 2, y + 7, z + 1),
          p(10 + i * 0.34, 14, 5.54),
        ],
        [0.12, 0.5, 0.36 + 0.25 * sin(i), 0.67, 0.22],
        i % 3 === 1 ? meat : wine,
        sinew,
        chest,
        6,
        3,
      );
    }
    tube(
      [p(1.4, -17, 5), p(6, -14, 9), p(9.7, -9, 12.4), p(10.5, -3.1, 12.7), p(8.1, 0.2, 13.1)],
      [2.44, 1.78, 1.12, 0.63, 0.01],
      ivory,
      horn,
      jaw,
      11,
      4,
    );
    // As hastes superiores se bifurcam em arcos ósseos assimétricos, com filamentos pendentes.
    tube(
      [
        p(5, 13, 0),
        p(14.6, 21, -2),
        p(16.7, 30, -3.7),
        p(11, 37 + d, -3),
        p(8.2, 41.7 + d, 1.91),
        p(9.7, 44, 4.7),
      ],
      [4.28, 3.58, 2.18, 1.73, 0.74, 0.008],
      ash,
      horn,
      crown,
      13,
      4,
    );
    tube(
      [p(12, 17, 0.45), p(18.85, 24, -1), p(17.7, 30, -1.7), p(14.8, 35, -1.4), p(15.2, 40, -1.24)],
      [2.58, 1.44, 0.85, 0.59, 0.011],
      ivory,
      horn,
      crown,
      9,
      3,
    );
    tube(
      [p(12, 19, 0), p(21, 22, -5), p(25.8, 26, -8.6), p(27.2, 32.6 + d, -7), p(25.7, 36.1, -4.5)],
      [3.68, 2.72, 1.89, 0.76, 0.01],
      wine,
      sinew,
      crown,
      9,
      4,
    );
    for (let j = 0; j < 5; j++) {
      const x = 14.6 + 0.65 * j,
        y = 19 + 2.66 * j;
      tube(
        [p(x - 4, y, -2), p(x + 1, y + 2, -2), p(x + 4, y + 6.6, -1.39)],
        [1.47, 0.69, 0.008],
        j % 2 ? ash : ivory,
        horn,
        crown,
        7,
      );
      const k = 7 + j * 0.76;
      tube(
        [p(k + 1, 17, 2.2), p(k + 4, 23, -0.5), p(14 - j * 0.5, 29 + j * 2, -1.7)],
        [0.75, 0.3, 0.07],
        j % 2 ? meat : wine,
        sinew,
        crown,
        6,
        3,
      );
    }
    for (let j = 0; j < (low ? 6 : 12); j++) {
      const u = j / (low ? 6 : 12),
        x = 14.1 + u * 12;
      tube(
        [
          p(x, 18.7 + 7 * u * u, -2.6 - u * 6),
          p(x - 0.12, 17 + u * 4, -4 - u * 2),
          p(x + 0.29, 13 + u * 2, -3),
          p(x - 1, 8 - 6 * sin(9 * j), -2),
        ],
        [0.22, 0.09, 0.08, 0.017],
        j % 2 ? pitch : meat,
        sinew,
        crown,
        4,
      );
    }
    for (let j = 0; j < 5; j++) {
      const x = 9 + j * 0.82,
        z = 7.18 - 0.39 * j;
      tube(
        [
          p(x, -7, z),
          p(x + 2.99, -10, z + 0.6),
          p(x + 2, -14 + sin(j), z - 0.4),
          p(x - 1.56, -17 - j * 0.96, z - 0.49),
          p(x - 6, -15 - j * 2, z + 1),
        ],
        [0.6, 1.23, 0.94, 0.5, 0.011],
        j % 2 ? ash : meat,
        sinew,
        chest,
        8,
        3,
      );
    }
    // Braço suspenso, cúbito e rádio separados. A palma fecha antes do ataque.
    const shoulder = joint(p(13, 11, -1), chest, (b, t, f, r, h) => {
      b.rotation.set(
        0.12 * sin(t * 0.93 + d) + 0.19 * f,
        -d * (0.13 * cos(t * 0.77 + d) - 0.11 * f),
        d * (0.081 * sin(t * 0.86 + d) + 0.21 * f + 0.036 * h),
      );
    });
    // Ligamentos longos, pesos decrescentes nas pontas e lacunas entre eles.
    for (let j = 0; j < (low ? 6 : 11); j++) {
      const x = 12 + 1.46 * j,
        y = 12 + 0.1 * j;
      tube(
        [
          p(x, y, -3),
          p(x - 0.69, y - 4.5, -1.53),
          p(x - 2.86, y - 10, 1.36),
          p(x - 4.42, y - 17 - 5 * sin(7 * j + d), 1.4 + 2 * sin(j * 5)),
        ],
        [0.57, 0.18, 0.19, 0.008],
        j % 3 ? wine : meat,
        sinew,
        shoulder,
        6,
        3,
      );
    }
    const elbow = joint(p(34, 6, -5), shoulder, (b, t, f, r) => {
      b.rotation.x = -0.125 * sin(t * 1.05 + d) - 0.39 * f - 0.18 * r;
      b.rotation.z = 0.097 * cos(t * 0.89 + d);
    });
    const palm = joint(p(32, -11, 4), elbow, (b, t, f) => {
      b.rotation.x = 0.21 * sin(t * 1.13 + d) - 0.22 * f;
      b.rotation.z = d * (0.15 * sin(t * 1.33 + d) + 0.16 * f);
    });
    tube(
      [p(9, 10, -1), p(17, 14, -2.7), p(24, 14.2, -4), p(29, 11, -5), p(34, 6, -5), p(37, 4, -6)],
      [5.1, 6.31, 4.67, 2.91, 3.51, 0.21],
      wine,
      sinew,
      shoulder,
      14,
      4,
    );
    tube(
      [p(22, 12, -3), p(29, 16, -7), p(34, 15, -10), p(38, 10, -11)],
      [2.19, 1.77, 0.83, 0.012],
      ash,
      horn,
      shoulder,
      10,
      3,
    );
    for (let j = 0; j < 5; j++) {
      const y = 15 - 1.36 * j;
      tube(
        [p(17, y, 1), p(22, y + 2.2, 0.87), p(27, y + 0.69, -1), p(34, 6.8, -2.3)],
        [0.47, 1.05, 0.62, 0.24],
        j % 2 ? meat : ivory,
        j % 2 ? sinew : horn,
        shoulder,
        8,
        3,
      );
    }
    for (let i = 0; i < (low ? 5 : 10); i++) {
      const y = 14.44 - i * 0.63;
      tube(
        [
          p(16, y, 1.31),
          p(20, y + 1.1, 2.81),
          p(24 + i * 0.29, y + 1.89, 1.55),
          p(30, 10.4 - 0.28 * i, -0.92),
          p(34, 6, -2.9),
        ],
        [0.4, 0.34, 0.22, 0.39, 0.06],
        i % 3 ? wine : meat,
        wet,
        shoulder,
        6,
        3,
      );
    }
    ball(p(34, 6, -5), [3.21, 3.72, 3.37], ash, horn, elbow);
    tube([p(34, 7, -7), p(38, 4, -9), p(42, 4.9, -10)], [2.71, 1.45, 0.014], ivory, horn, elbow, 9);
    tube(
      [p(33, 7, -5), p(35.2, 1, -2.3), p(34, -6, 1.25), p(32, -12, 4)],
      [2.81, 3.16, 1.78, 1.31],
      meat,
      sinew,
      elbow,
      12,
      3,
    );
    for (const k of sides)
      tube(
        [p(34, 5, -4), p(35 + k * 3, 1, -2), p(34 + 2.34 * k, -5, 2), p(32, -12, 4.9)],
        [1.78, 1.56, 0.96, 0.64],
        k > 0 ? ivory : ash,
        horn,
        elbow,
        8,
        3,
      );
    for (let j = 0; j < 4; j++)
      tube(
        [p(34, 4, -1), p(33 + j, 0, 0.76), p(32 + j * 0.76, -6, 3.4), p(32, -12, 5.15)],
        [0.41, 0.46, 0.26, 0.18],
        j === 2 ? ivory : wine,
        sinew,
        elbow,
        5,
      );
    for (let j = 0; j < (low ? 3 : 7); j++) {
      const x = 31.72 + 0.88 * j;
      tube(
        [
          p(34, 5, -3.5),
          p(x, 2.1, -0.22),
          p(x + 0.71, -1.2, 1.71),
          p(32.64 + 0.44 * j, -5.34, 3.8),
          p(31.3 + 0.22 * j, -11.81, 5.73),
        ],
        [0.43, 0.75, 0.4, 0.28, 0.04],
        j % 3 === 2 ? ivory : wine,
        sinew,
        elbow,
        6,
        3,
      );
    }
    for (let j = 0; j < 3; j++) {
      tube(
        [p(36, 3 - j, -2), p(38 - 1.21 * j, 4 - j, -1), p(41 - j * 1.72, 8 - j * 1.94, 1.4)],
        [1.57, 0.71, 0.017],
        ash,
        horn,
        elbow,
        8,
        3,
      );
    }
    ball(p(31.4, -13.2, 5.4), [3.86, 4.39, 1.86], wine, sinew, palm, [-0.35, 0, -0.25 * d], true);
    for (let j = 0; j < 5; j++) {
      const x = 28 + j * 1.56,
        y = -14.6 + Math.abs(j - 2) * 0.55,
        k = j - 2;
      const xx = x + k * 1.29 - 1.2,
        yy = y - 6 + Math.abs(k) * 1.84 + 0.31 * sin(j * 14.28 + d);
      const finger = joint(p(x, y, 6), palm, (b, t, f, r) => {
        b.rotation.x = -0.18 * sin(t * 2.13 + d + j * 0.71) - 0.46 * f - 0.18 * r;
        b.rotation.z = d * k * (0.085 * sin(t * 1.41 + j) - 0.19 * f);
      });
      const knuckle: Weights = (_x, yy) => {
        const k = THREE.MathUtils.smoothstep(yy, y - 1.04, y + 1.04);
        return [
          [palm, k],
          [finger, 1 - k],
        ];
      };
      tube(
        [p(31.51, -10.5, 5), p(31 + k, -13.1, 7.33), p(x, y, 7.81), p(xx, yy, 9.66)],
        [0.48, 0.36, 0.31, 0.061],
        ivory,
        horn,
        knuckle,
        6,
        3,
      );
      tube(
        [p(32, -11.4, 5.64), p(x, y, 7.4), p(xx, yy, 8.9)],
        [0.67, 1.09, 0.79],
        meat,
        sinew,
        knuckle,
        8,
        3,
      );
      ball(p(xx, yy, 8.9), [1.03, 1.16, 1.03], ash, horn, finger);
      const tip = joint(p(xx, yy, 8.9), finger, (b, t, f) => {
        b.rotation.x = -0.17 * sin(t * 2.13 + d + j * 0.71 - 0.36) - 0.67 * f;
      });
      tube(
        [
          p(xx, yy, 8.9),
          p(xx + k * 0.79, yy - 3.25, 11),
          p(xx + k * 0.74, yy - 6.3, 14),
          p(xx - 0.74, yy - 7, 16),
        ],
        [1.06, 0.83, 0.45, 0.009],
        ivory,
        horn,
        tip,
        9,
        3,
      );
    }
    // Três aventureiros por lado, com partes dos braços livres e o tórax coberto por raízes.
    const points = [p(17.45, 16.6, 3.41), p(13.36, 5.91, 8.18), p(12.2, -9.38, 9.29)];
    points.forEach(([x, y, z], i) => {
      const n = tags.length;
      const armor = [0x465970, 0x754138, 0x404569, 0x70416f, 0x41625e, 0x675639][n];
      for (let j = 0; j < 6; j++) {
        const u = (j - 2.5) * 0.86;
        tube(
          [
            [x + u, y - 1, z - 2],
            [x + u * 0.9, y - 2.39, z + 1.4],
            [x + u * 0.65, y - 4.85, z + 0.29],
            [x - 0.68 * d + u * 0.77, y - 6.28 - 1.74 * sin(j * 92), z - 0.45],
          ],
          [0.58, 0.54, 0.26, 0.008],
          j % 3 ? wine : ash,
          sinew,
          chest,
          6,
          3,
        );
      }
      const prison = joint([x, y - 1, z], chest, (b, t, f) => {
        b.rotation.x = 0.095 * sin(t * (1.62 + 0.15 * n) + n) + 0.12 * f;
        b.rotation.z = 0.085 * cos(t * (1.67 + 0.19 * n) + n);
      });
      tags.push([x + d * (i === 2 ? 1.88 : 0), y + 4.38, z + (i === 2 ? 5.61 : 3.14)]);
      const v = (u: number, h: number, w: number): Vec3 => [x + u * d, y + h, z + w];
      ball(v(0, -1.05, -0.43), [2.31, 3.57, 1.82], wine, sinew, chest);
      ball(v(0, 0, 0.91), [1.41, 1.82, 0.88], armor, plate, prison);
      ball(v(0, 0.78, 1.81), [0.93, 0.44, 0.24], armor, plate, prison);
      s.crystal(v(0, 0.31, 2.06), 0.26, 0.65, n % 2 === 0 ? 0x7af9ff : 0xff7e3e, glow, prison);
      skull(v(0, 1.96, 1.12), 0.99, prison, d * (i - 1) * 0.26, armor);
      for (const k of sides) {
        const end = k < 0 ? -2.82 + 0.4 * cos(n * 29) : 1.84 + i * 0.46 + 0.57 * sin(n * 91);
        const j = joint(v(1.33 * k, 0.72, 1), prison, (b, t) => {
          b.rotation.x = 0.2 * sin(t * 3.4 + n * k);
          b.rotation.z = k * 0.18 * cos(t * 3.63 + n);
        });
        ball(v(1.31 * k, 0.68, 1.2), [0.77, 0.65, 0.74], armor, plate, j);
        ball(v(1.33 * k, 0.55, 1.21), [0.79, 0.16, 0.78], gold, plate, j);
        tube(
          [v(1.32 * k, 0.7, 1), v(2.09 * k, -0.4, 1.7), v(2.85 * k, end, 2.42)],
          [0.52, 0.37, 0.26],
          armor,
          plate,
          j,
          7,
        );
        tube(
          [
            v(2.38 * k, end * 0.4 - 0.2, 1.97),
            v(2.55 * k, end * 0.6 - 0.12, 2.12),
            v(2.79 * k, end * 0.88, 2.42),
          ],
          [0.43, 0.44, 0.31],
          n % 2 ? armor : ivory,
          plate,
          j,
          7,
        );
        ball(v(2.85 * k, end, 2.42), [0.39, 0.54, 0.36], ivory, horn, j);
        for (let m = 0; m < 4; m++) {
          const xx = 2.85 * k + (m - 1.5) * 0.18;
          tube(
            [
              v(xx, end, 2.42),
              v(xx, end + k * 0.5, 2.5),
              v(xx + (m - 1.5) * 0.14, end + k * 0.96, 2.65),
            ],
            [0.13, 0.104, 0.045],
            ivory,
            horn,
            j,
            4,
            1,
          );
        }
        tube(
          [
            v(k * 3, -2, -0.63),
            v(k, -1 - k * 0.56, 1.89),
            v(-k, 0.17 + k * 0.41, 1.91),
            v(-k * 3, -2, 0),
          ],
          [0.85, 0.48, 0.23, 0.51],
          meat,
          sinew,
          chest,
          7,
          3,
        );
      }
    });
  }
  // A cauda de cada fio herda a transformação de todos os elos anteriores.
  // A onda viaja da bacia à extremidade, com atraso proporcional ao comprimento.
  for (let j = 0; j < (low ? 7 : 11); j++) {
    const a = j * 2.39996,
      u = Math.min(1, j * 0.157);
    const end = -44 + u * (6 + 6 * sin(a) ** 2),
      x0 = 6.19 * u * cos(a),
      z0 = 5.18 * u * sin(a);
    const path: Vec3[] = [];
    const chain: number[] = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      const p: Vec3 = [
        x0 * (1 + t * 1.24) + 2.61 * t * sin(a + t * 5),
        -14 + t * (end + 14),
        z0 * (1 + t * 1.13) + 3 * t * cos(a + t * 5),
      ];
      path.push(p);
      chain.push(
        joint(p, i ? chain[i - 1] : chest, (b, time, f, r) => {
          const wave = (time * 2 * PI) / 5.8 + a - 2 * PI * 1.2 * t;
          b.rotation.x = (0.045 + 0.11 * t) * sin(wave) + (0.07 * r + 0.08 * f) * (1 - t);
          b.rotation.z = (0.068 + 0.17 * t) * cos(wave);
        }),
      );
    }
    const weight: Weights = (_x, y) => {
      const z = Math.min(10, Math.max(0, ((y + 14) * 10) / (end + 14))),
        k = Math.min(9, Math.floor(z));
      return [
        [chain[k], 1 - z + k],
        [chain[k + 1], z - k],
      ];
    };
    tube(
      path,
      [2.6 - u, 0.91, 1.41 - u * 0.51, 0.31, 0.57, 0.02],
      j % 2 ? wine : ash,
      sinew,
      weight,
      10,
      3,
    );
    if (!low || j < 4)
      tube(
        path.map(([x, y, z], i) => [
          x + (0.96 - 0.09 * i) * sin(i * 1.82),
          y,
          z + (0.99 - 0.096 * i) * cos(i * 1.82),
        ]),
        [0.5, 0.35, 0.12, 0.03],
        meat,
        sinew,
        weight,
        6,
        3,
      );
  }
  for (let i = 0; i < 10; i++) {
    const y = 20 - i * 3.89,
      z = -14.65 + 0.022 * (y - 6) ** 2;
    ball([0, y, z], [2.57, 2.19, 1.97], ivory, horn, chest);
    tube(
      [
        [0, y, z],
        [0, y + 0.67, z - 3.4],
        [0.51, y + 4, z - 6.13],
      ],
      [2.16, 1.03, 0.01],
      ash,
      horn,
      chest,
      9,
    );
  }
  return { geometry: s.build(true), bones, motions, tags };
}

/** Repouso em +Z, altura de 88 blocos, córnea em (0,6,14). Uma malha para o corpo inteiro. */
export class ChorusBody {
  readonly root = new THREE.Group();
  private readonly mesh: THREE.SkinnedMesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly motions: Motion[];
  private readonly tags?: ReturnType<typeof captiveTags>;
  constructor(names: string[], low: boolean) {
    const body = buildChorus(low);
    this.root.name = "O Coro";
    this.motions = body.motions;
    this.mesh = new THREE.SkinnedMesh(body.geometry, chorusSkin(low));
    this.mesh.frustumCulled = false;
    this.mesh.add(body.bones[0]);
    this.mesh.bind(new THREE.Skeleton(body.bones));
    this.root.add(this.mesh);
    if (typeof document !== "undefined" && names.length) {
      this.tags = captiveTags(names, body.tags);
      this.root.add(this.tags.batch);
    }
  }
  update(time: number, charge: number, anger: number, hit: number) {
    const u = this.mesh.material.uniforms;
    u.t.value = time;
    u.lash.value = charge;
    u.anger.value = anger;
    u.hit.value = hit;
    const bones = this.mesh.skeleton.bones;
    for (let i = 0; i < this.motions.length; i++)
      this.motions[i](bones[i], time, charge, anger, hit);
  }
  dispose() {
    this.root.removeFromParent();
    this.tags?.dispose();
    this.mesh.skeleton.dispose();
    this.mesh.geometry.dispose();
    this.mesh.material.uniforms.tissue.value.dispose();
    this.mesh.material.dispose();
    this.root.clear();
  }
}
