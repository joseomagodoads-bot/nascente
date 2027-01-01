import { dressGiant } from "./giant-model.ts";
import * as THREE from "three";
import { Sculpt, type Paint, type Surf, type Vec3, type Weights } from "./sculpt.ts";

/** As vértebras correspondem, na mesma ordem, às amostras usadas para a colisão. */
const LAST = 36;
const STEP = 1.6;
const JAW = LAST + 1;
const WHISKER = JAW + 1;
const FOOT = WHISKER + 2;
const LEGS = [6, 6, 20, 20];
const BONES = FOOT + LEGS.length;

const blue = 0x146ab0,
  deep = 0x082d64,
  teal = 0x1ad2ea;
const gold = 0xf5ae37,
  ivory = 0xffedae,
  ice = 0xb9faff;
const hide: Surf = [0.38, 0.22, 0.04, 0],
  metal: Surf = [0.24, 0.88, 0.07, 0];
const hair: Surf = [0.52, 0.16, 0.44, 0],
  spark: Surf = [0.12, 0.1, 1.85, 0];
const tooth: Surf = [0.3, 0.2, 0.1, 0];

const spine: Weights = (_x, _y, z) => {
  const at = THREE.MathUtils.clamp(-z / STEP, 0, LAST);
  const j = Math.floor(at);
  return [
    [j, 1 - (at - j)],
    [Math.min(LAST, j + 1), at - j],
  ];
};
function radius(i: number) {
  return 1.65 * (1 - 0.88 * (i / LAST) ** 3.6) * (1 - 0.18 * Math.exp(-((i - 2) ** 2) / 5));
}

// A escultura em repouso olha para +Z. Pelos, pontas e placas recebem os pesos
// da espinha também: uma curva fechada não separa a crista das costas.
function sculptDragon() {
  const s = new Sculpt();
  const strand = (p: Vec3[], r: number[], c: Paint, surf: Surf, w: Weights, n = 6, steps = 2, flat = 1) =>
    s.tube(p, r, c, surf, w, { segs: n, steps, flat });
  const ball = (p: Vec3, r: Vec3, c: Paint, surf: Surf, w: Weights, tilt: Vec3 = [0, 0, 0]) =>
    s.ball(p, r, c, surf, w, tilt, true);
  const section = (rings: [number, number, number, number][], paint: Paint, surf: Surf, w: Weights) =>
    s.grid(
      rings.length,
      18,
      (i, j) => {
        const [z, center, rx, ry] = rings[i];
        const a = (j * Math.PI) / 9;
        return [Math.sin(a) * rx, center + Math.cos(a) * ry, z];
      },
      true,
      paint,
      surf,
      w,
    );
  const mane: Paint = (_x, y, z, c) => c.setHex(teal).lerp(WHITE, 0.28 + 0.63 * Math.abs(Math.sin(y * 0.63 - z * 0.28)));
  const WHITE = new THREE.Color(0xf4ffff);
  const BRASS = new THREE.Color(0xffcf5b);
  const horn: Paint = (_x, y, _z, c) =>
    c
      .setHex(0x9c4914)
      .lerp(BRASS, Math.min(1, y * 0.27))
      .lerp(WHITE, THREE.MathUtils.smoothstep(y, 4.3, 5.5) * 0.86);

  s.grid(
    LAST * 2 + 1,
    24,
    (i, j) => {
      const a = (Math.PI * j) / 12;
      const r = radius(i * 0.5);
      return [r * Math.sin(a), r * Math.cos(a), -STEP * i * 0.5];
    },
    true,
    (_x, y, z, c) => {
      const k = y / radius(-z / STEP);
      c.setHex(k < -0.7 ? 0xffde93 : k < -0.48 ? 0x2870aa : k < -0.05 ? 0x1bbdd8 : k < 0.6 ? blue : deep);
    },
    [0.3, 0.47, 0.05, 1],
    spine,
  );
  for (let i = 2; i <= LAST; i++) {
    const r = radius(i),
      y = r * 0.93,
      z = -STEP * i;
    const size = 1 + 0.26 * Math.cos(i * 1.34) + (i < 6 ? 0.6 : 0);
    strand(
      [
        [0, y, z + 0.7],
        [0, y + 0.62 * size, z + 0.15],
        [0, y + size, z - 0.74],
        [0, y + 1.36 * size, z - 1.63],
      ],
      [0.56 * r, 0.44 * r, 0.21 * r, 0.015],
      i % 3 ? mane : ice,
      hair,
      spine,
      6,
      1,
      0.68,
    );
  }
  for (const d of [-1, 1]) {
    // Listras douradas que contornam o ventre e cauda bifurcada de gelo.
    strand(
      Array.from({ length: LAST }, (_, j) => {
        const r = radius(j + 1);
        return [d * r * 0.814, -0.572 * r, -(j + 1) * STEP];
      }),
      [0.11, 0.095, 0.02],
      gold,
      metal,
      spine,
      5,
      1,
    );
    const tip = -STEP * LAST;
    for (let i = 0; i < 4; i++) {
      const roll = d * (0.7 + 0.53 * i);
      strand(
        [
          [0, 0, tip + 4 - i * 0.65],
          [d * 0.5, roll * 0.34, tip + 1],
          [roll, 1.5 - i, tip - 1.4],
          [roll * 1.16, 2.5 - i * 1.58, tip - 3.3 + Math.cos(i * 3) * 0.86],
          [roll * 0.76, 2.1 - i * 1.36, tip - 5 + 0.56 * i],
        ],
        [0.24, 0.49, 0.6, 0.22, 0.01],
        i % 2 ? teal : ice,
        hair,
        spine,
        6,
        2,
        0.58,
      );
    }
  }

  // Crânio, ponte do nariz, focinho e maxilar independente.
  section(
    [
      [-2.1, 0, 0.4, 0.6],
      [-1.52, 0.2, 1.69, 1.51],
      [-0.5, 0.3, 2.03, 1.71],
      [0.4, 0.41, 1.91, 1.58],
      [1.18, 0.48, 1.56, 1.22],
      [1.88, 0.39, 1.02, 0.69],
      [2.8, 0.43, 1.08, 0.72],
      [3.39, 0.37, 0.86, 0.58],
      [3.58, 0.36, 0.14, 0.17],
    ],
    (_x, y, z, c) => c.setHex(y < 0.04 && z > 0.8 ? 0x175c92 : y < 0.9 ? blue : 0x157fc3),
    hide,
    0,
  );
  section(
    [
      [0.22, -0.4, 0.12, 0.12],
      [0.78, -0.46, 1.26, 0.6],
      [1.78, -0.61, 1.15, 0.44],
      [2.96, -0.57, 1.08, 0.48],
      [3.37, -0.55, 0.32, 0.25],
      [3.42, -0.55, 0.01, 0.01],
    ],
    0x126c9d,
    hide,
    JAW,
  );
  ball([0, -0.29, 2.16], [0.91, 0.19, 1.16], 0x481334, hide, JAW);
  ball([0, -0.28, 2.31], [0.64, 0.2, 0.95], 0xbd3667, hide, JAW);
  ball([0, -0.19, 1.27], [0.96, 0.65, 0.84], 0x102146, hide, 0);
  ball([0, 0.64, 3.18], [0.81, 0.48, 0.57], deep, hide, 0);
  ball([0, 0.07, 3.37], [0.46, 0.13, 0.18], ivory, tooth, 0);
  ball([0, -0.42, 2.55], [0.53, 0.43, 0.56], 0x53faff, [0.25, 0, 2.8, 2], 0);
  // Pérola de raio incrustada na testa.
  strand(
    [
      [0, 1.05, 1.72],
      [0, 1.51, 1.31],
      [0, 2.18, 0.41],
      [0, 2.37, -0.78],
      [0, 2.42, -2.18],
    ],
    [0.015, 0.28, 0.46, 0.27, 0.01],
    gold,
    metal,
    0,
    7,
  );
  ball([0, 1.83, 1.11], [0.223, 0.34, 0.207], 0xa1ffff, spark, 0, [0.64, 0, 0]);
  for (let i = 0; i < 2; i++) {
    const d = i * 2 - 1;
    // Olhos amendoados inclinados, com pupila de fenda, pálpebra e sobrancelha.
    const tilt: Vec3 = [0, 0.77 * d, 0.46 * d];
    ball([d * 1.31, 0.75, 1.36], [0.83, 0.38, 0.32], 0x03102b, hide, 0, tilt);
    ball([d * 1.39, 0.77, 1.51], [0.61, 0.221, 0.21], 0x73f9ff, spark, 0, tilt);
    ball([d * 1.51, 0.774, 1.66], [0.062, 0.188, 0.053], 0x00346a, hide, 0, tilt);
    strand(
      [
        [d * 0.68, 0.87, 1.82],
        [d * 1.17, 1.08, 1.67],
        [d * 1.94, 1.47, 0.73],
        [d * 2.18, 1.67, -0.25],
        [d * 2.49, 2.1, -1.11],
      ],
      [0.07, 0.23, 0.35, 0.25, 0.01],
      gold,
      metal,
      0,
      7,
    );
    strand(
      [
        [d * 0.7, 0.91, 1.76],
        [d * 1.29, 1.34, 1.34],
        [d * 1.74, 1.82, 0.38],
        [d * 1.98, 2.02, -0.57],
        [d * 2.26, 2.66, -1.19],
      ],
      [0.03, 0.27, 0.29, 0.21, 0.01],
      ice,
      hair,
      0,
    );
    strand(
      [
        [d * 1.79, 0.63, 0.98],
        [d * 2, 0.44, 0.39],
        [d * 2.2, 0.29, -0.89],
        [d * 2.49, 0.42, -1.96],
      ],
      [0.16, 0.37, 0.29, 0.02],
      teal,
      hide,
      0,
    );
    // Chifres ramificados de cervo e orelha de lâmina.
    strand(
      [
        [d * 0.93, 1.31, -0.35],
        [d * 1.12, 2.42, -0.83],
        [d * 1.58, 3.81, -1.99],
        [d * 2.37, 4.19, -3.35],
        [d * 2.97, 4.84, -4.49],
        [d * 3.07, 5.23, -5.56],
      ],
      [0.47, 0.35, 0.31, 0.24, 0.14, 0.008],
      horn,
      metal,
      0,
      8,
    );
    strand(
      [
        [d * 1.43, 3.56, -1.78],
        [d * 1.49, 4.23, -1.84],
        [d * 1.16, 4.93, -2.42],
        [d * 1.17, 5.32, -3.18],
      ],
      [0.27, 0.21, 0.14, 0.008],
      horn,
      metal,
      0,
    );
    strand(
      [
        [d * 2.1, 4.06, -3.1],
        [d * 2.86, 4.16, -3.08],
        [d * 3.6, 4.49, -3.35],
        [d * 4.22, 4.9, -3.84],
      ],
      [0.21, 0.18, 0.1, 0.01],
      horn,
      metal,
      0,
    );
    strand(
      [
        [d * 2.7, 4.55, -4.15],
        [d * 2.55, 5.11, -4.39],
        [d * 2.16, 5.73, -5.01],
      ],
      [0.16, 0.108, 0.01],
      horn,
      metal,
      0,
    );
    strand(
      [
        [d * 1.62, 1.12, -0.39],
        [d * 2.53, 1.49, -1.43],
        [d * 3.45, 2.34, -2.63],
        [d * 3.71, 2.89, -3.58],
      ],
      [0.22, 0.55, 0.28, 0.01],
      blue,
      hide,
      0,
      6,
      2,
      0.55,
    );

    // Narinas e borda dos lábios.
    ball([d * 0.47, 0.72, 3.12], [0.51, 0.43, 0.59], deep, hide, 0);
    ball([d * 0.52, 0.91, 3.5], [0.28, 0.165, 0.18], 0x060e20, hide, 0, [-0.49, 0, 0.23 * d]);
    strand(
      [
        [d * 1.7, 0.1, 0.41],
        [d * 1.46, -0.01, 1.07],
        [d * 1.09, 0.06, 1.74],
        [d * 0.98, 0.1, 2.59],
        [d * 0.88, 0.11, 3.23],
        [0, 0.08, 3.52],
      ],
      [0.1, 0.17, 0.12, 0.16, 0.16, 0.1],
      ivory,
      tooth,
      0,
      6,
    );
    for (let j = 0; j < 5; j++) {
      const z = 1.43 + j * 0.394,
        x = d * (j === 0 ? 1.1 : 0.825);
      const l = j === 4 ? 0.85 : 0.42;
      strand(
        [
          [x, 0.14, z],
          [x, 0.03 - l * 0.56, z + 0.04],
          [x * 0.94, 0.06 - l, z - 0.19],
        ],
        [0.19, 0.122, 0.01],
        ivory,
        tooth,
        0,
        5,
        1,
      );
      strand(
        [
          [x * 0.84, -0.57, z + 0.04],
          [x * 0.84, -0.19, z + 0.13],
          [x * 0.79, j === 4 ? 0.19 : -0.04, z + 0.08],
        ],
        [0.16, 0.13, 0.01],
        ivory,
        tooth,
        JAW,
        5,
        1,
      );
    }
    strand(
      [
        [d * 1.14, -0.32, 0.73],
        [d * 1.03, -0.39, 1.71],
        [d * 0.95, -0.36, 2.89],
        [d * 0.55, -0.35, 3.23],
        [0, -0.33, 3.31],
      ],
      [0.16, 0.15, 0.155, 0.136, 0.149],
      ivory,
      tooth,
      JAW,
      6,
    );
    // Bigodes longos com a raiz presa e as pontas levadas pelo vento.
    const whisk: Weights = (x, _y, z) => {
      const a = THREE.MathUtils.smoothstep(Math.abs(x) - z * 0.35, 0.64, 6);
      return [
        [0, 1 - a],
        [WHISKER + i, a],
      ];
    };
    const curl: Vec3[] = [
      [d * 0.85, 0.38, 3.17],
      [d * 1.9, 0.24, 3.53],
      [d * 3.31, 0.51, 3.71],
      [d * 4.83, -0.62, 3.29],
      [d * 6.22, -1.21, 2.23],
      [d * 7.31, -0.48, 0.09],
      [d * 7.46, 1.01, -2.21],
      [d * 6.82, 1.68, -4.53],
      [d * 6.04, 0.91, -6.4],
      [d * 6.49, 0.14, -7.52],
    ];
    strand(curl, [0.19, 0.13, 0.099, 0.081, 0.071, 0.06, 0.051, 0.05, 0.036, 0.008], ivory, hair, whisk, 6, 4);
    // A juba abre em leque, em mechas curvadas de comprimentos alternados.
    for (let j = 0; j < 13; j++) {
      const a = 0.19 + j * 0.221,
        x = d * Math.sin(a),
        y = Math.cos(a);
      const scale = 1 + 0.23 * Math.cos(2.9 * j);
      const point = (r: number, z: number, dy = 0): Vec3 => [x * r, y * r + dy, z];
      strand(
        [
          point(1.33, 0.12),
          point(2.21, -0.67),
          point(2.85 * scale, -1.59, 0.22),
          point(3.21 * scale, -2.92 * scale, 0.25),
          point(3.7 * scale, -4.75 * scale, 0.83),
        ],
        [0.23, 0.51, 0.43, 0.26, 0.008],
        j % 3 ? mane : 0x319bda,
        hair,
        0,
        6,
        2,
        0.72,
      );
    }
    for (let j = 0; j < 3; j++) {
      const x = d * (0.17 + 0.26 * j);
      strand(
        [
          [x, -0.78, 2.64],
          [x * 1.37, -1.52, 2.44],
          [x * 1.87, -1.9, 1.47],
          [x * 2.21, -2.6 + j * 0.42, 0.18],
        ],
        [0.21, 0.31, 0.19, 0.01],
        ice,
        hair,
        JAW,
        5,
      );
    }
  }
  for (let i = 0; i < 4; i++) {
    const d = (i % 2) * 2 - 1,
      z = -STEP * LEGS[i],
      h = i < 2 ? 1 : -1,
      joint = FOOT + i;
    const p = (x: number, y: number, dz: number): Vec3 => [d * x, y, z + h * dz];
    strand(
      [p(0.91, 0.02, 0), p(1.89, -0.34, 0.12), p(2.64, -1.42, -0.59), p(3.36, -2.15, -0.13), p(3.82, -2.77, 0.82)],
      [0.83, 0.78, 0.59, 0.522, 0.36],
      blue,
      hide,
      joint,
      9,
    );
    strand([p(2.29, -1.23, -0.45), p(2.83, -1.1, -1.39), p(3.18, -0.61, -2.48)], [0.39, 0.21, 0.01], ice, hair, joint);
    strand([p(3.36, -2.16, -0.14), p(3.47, -2.3, 0.11), p(3.63, -2.54, 0.47)], [0.554, 0.57, 0.49], gold, metal, joint, 8, 1);
    strand([p(3.55, -2.41, 0.32), p(3.58, -2.48, 0.4), p(3.68, -2.56, 0.54)], [0.514, 0.512, 0.48], deep, hide, joint, 9, 1);
    ball(p(3.88, -2.86, 0.91), [0.59, 0.42, 0.58], teal, hide, joint);
    for (const j of [-1, 0, 1]) {
      const x = 3.9 + 0.69 * j,
        reach = 1.98 - 0.33 * j * j;
      strand(
        [p(3.9 + 0.29 * j, -2.91, 0.94), p(x, -3.19, reach - 0.25), p(x, -3.52, reach)],
        [0.29, 0.235, 0.185],
        blue,
        hide,
        joint,
        6,
      );
      strand(
        [p(x, -3.45, reach), p(x, -3.82, reach + 0.02), p(x - 0.24 * j, -4.07, reach - 0.41)],
        [0.201, 0.14, 0.01],
        ivory,
        tooth,
        joint,
        5,
      );
    }
  }
  const baseVertices = s.size;
  // A segunda faixa de índices só é enviada no nível alto de detalhe.
  for (const d of [-1, 1]) {
    for (let i = 3; i < 33; i++) {
      const z = -i * STEP,
        r = radius(i),
        k = 1.22 + 0.23 * Math.sin(i * 0.88);
      strand(
        [
          [d * 0.33 * r, 0.75 * r, z + 0.23],
          [d * 0.58 * r, 0.99 * r, z],
          [d * 0.95 * r, k * r, z - 0.74],
          [d * 1.24 * r, k * r + 0.07, z - 1.89],
        ],
        [0.32, 0.36, 0.21, 0.01],
        i % 3 ? teal : ivory,
        hair,
        spine,
        5,
        1,
        0.58,
      );
      for (let j = 0; j < 3; j++) {
        const a = 0.84 + j * 0.435,
          x = d * Math.sin(a),
          y = Math.cos(a),
          zz = z - j * 0.36;
        const plate = (rad: number, back: number): Vec3 => [x * r * rad, y * r * rad, zz - back];
        strand(
          [plate(0.86, -0.33), plate(1.006, 0.08), plate(1.047, 0.41), plate(1.065, 1.08)],
          [0.17, 0.27, 0.19, 0.009],
          j === 1 ? 0x076298 : blue,
          hide,
          spine,
          5,
          1,
        );
      }
    }
  }
  const geometry = s.build(true);
  const index = geometry.index!;
  let baseCount = 0;
  while (baseCount < index.count && index.getX(baseCount) < baseVertices) baseCount++;
  return { geometry, baseCount };
}

function stormMaterial() {
  return new THREE.ShaderMaterial({
    // Depois do céu, antes das nuvens próximas. A profundidade ainda recorta
    // pedaços da cauda, da cabeça e dos bigodes que ficam atrás do corpo.
    transparent: true,
    depthWrite: true,
    vertexColors: true,
    toneMapped: false,
    uniforms: { time: { value: 0 }, flash: { value: 0 }, charge: { value: 0 } },
    vertexShader: /* glsl */ `
      #include <skinning_pars_vertex>
      attribute vec4 surf;
      uniform float time, charge;
      varying vec3 vNormal, vView, vRest, vColor;
      varying vec4 vSurf;
      void main() {
        // Há no máximo duas influências por vértice nesta malha.
        mat4 skin = getBoneMatrix(skinIndex.x);
        if (skinWeight.y > 0.) skin = skin * skinWeight.x + getBoneMatrix(skinIndex.y) * skinWeight.y;
        vec4 world = skin * vec4(position,1.);
        if (surf.w == 2.) {
          vec3 core = (skin * vec4(0.,-.42,2.55,1.)).xyz;
          world.xyz = mix(core, world.xyz, .28 + charge * (.96+.11*sin(time*31.)));
        }
        vRest = position;
        vNormal = mat3(skin) * normal;
        vView = cameraPosition - world.xyz;
        vColor = color;
        vSurf = surf;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float time, flash, charge;
      varying vec3 vNormal, vView, vRest, vColor;
      varying vec4 vSurf;
      void main() {
        float dist = length(vView);
        vec3 V = normalize(vView), N = normalize(vNormal);
        vec3 L = normalize(vec3(.38,.82,.5));
        float edge = 1.-max(0.,dot(N,V));
        edge *= edge;
        float shine = pow(max(0.,dot(normalize(V+L),N)),mix(82.,13.,vSurf.r));
        float light = .18 + .88*max(0.,dot(N,L)) + flash*.56;
        vec3 base = vColor;
        if (vSurf.w > .5 && vSurf.w < 1.5 && dist < 92.) {
          // Fileiras de escamas alternadas e placas largas na barriga.
          float a = atan(vRest.x,vRest.y) * 3.8197186;
          float row = vRest.z * 1.56;
          float phase = fract(a + floor(row)*.5)-.5;
          float belly = step(8.76, abs(a));
          float arc = mix(fract(row) - .84 + phase*phase*1.95, fract(row) - .85, belly);
          float details = 1.-smoothstep(48.,92.,dist);
          base *= 1. + details * (.17 - .49*smoothstep(-.12,.03,arc));
          shine += details * .37 * (1.-smoothstep(.016,.09,abs(arc+.04)));
        }
        float pulse = pow(.5+.5*cos(vRest.z*.81 + time*5.2),6.);
        float energy = (.14 + .71*charge + .36*flash) * (pulse + .18);
        vec3 rgb = base * (light + vSurf.b * (.52 + energy));
        rgb += mix(vec3(.31),base*1.5,vSurf.g) * shine;
        rgb += vec3(.08,.63,.97) * edge * (.24 + .46*energy + .52*flash);
        // Do chão, os relâmpagos revelam uma silhueta entre as nuvens. Ao
        // atravessar a camada, a própria geometria dos bancos faz a oclusão.
        float ground = 1.-smoothstep(91.,134.,cameraPosition.y);
        float haze = smoothstep(34.,99.,dist) * ground;
        rgb = mix(rgb, vec3(.071,.13,.21) * (.84+flash*1.38), haze * (.92-.36*flash));
        float alpha = (1.-haze*(.99-.72*flash)) * (1.-smoothstep(255.,350.,dist));
        if (alpha < .012) discard;
        gl_FragColor = vec4(rgb,alpha);
        #include <colorspace_fragment>
      }
    `,
  });
}

type Point = { x: number; y: number; z: number };

export class TempestDragon {
  private readonly mesh: THREE.SkinnedMesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  readonly ready: Promise<void>;
  private baseCount: number;
  private readonly forward = new THREE.Vector3();
  private readonly up = new THREE.Vector3();
  private readonly right = new THREE.Vector3();
  private readonly headRight = new THREE.Vector3(1, 0, 0);
  private readonly rotate = new THREE.Matrix4();

  constructor(scene: THREE.Scene) {
    const { geometry, baseCount } = sculptDragon();
    this.baseCount = baseCount;
    const mesh = (this.mesh = new THREE.SkinnedMesh(geometry, stormMaterial()));
    mesh.name = "Dragão da tempestade";
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.renderOrder = 10;
    const bones = Array.from({ length: BONES }, () => new THREE.Bone());
    const inverse = bones.map((_, i) => new THREE.Matrix4().makeTranslation(0, 0, i <= LAST ? STEP * i : 0));
    inverse[JAW].makeTranslation(0, 0.34, -0.34);
    for (let i = 0; i < 2; i++) inverse[WHISKER + i].makeTranslation(0, 0, -3.17);
    LEGS.forEach((j, i) => inverse[FOOT + i].makeTranslation(0, 0, j * STEP));
    mesh.bind(new THREE.Skeleton(bones, inverse), new THREE.Matrix4());
    scene.add(mesh);
    this.ready = dressGiant(mesh, "18_Canglong", () => {
      this.baseCount = mesh.geometry.index!.count;
    });
  }

  update(path: readonly Point[], t: number, flash: number, charge: number, low: boolean) {
    const { mesh, forward, right, up, rotate } = this;
    mesh.visible = path.length > LAST;
    if (!mesh.visible) return;
    const uniforms = mesh.material.uniforms;
    uniforms.time.value = t;
    uniforms.flash.value = THREE.MathUtils.clamp(flash, 0, 1);
    uniforms.charge.value = THREE.MathUtils.clamp(charge, 0, 1);
    mesh.geometry.setDrawRange(0, low ? this.baseCount : mesh.geometry.index!.count);
    const bones = mesh.skeleton.bones;
    // Transporte paralelo do referencial pelo caminho. Recalcular o produto
    // vetorial com o eixo Y em cada elo inverteria a barriga nos mergulhos.
    for (let i = 0; i <= LAST; i++) {
      const a = path[Math.max(0, i - 1)],
        b = path[Math.min(LAST, i + 1)],
        p = path[i];
      forward.set(a.x - b.x, a.y - b.y, a.z - b.z);
      if (forward.lengthSq() < 1e-8) {
        if (i) forward.setFromMatrixColumn(bones[i - 1].matrixWorld, 2);
        else forward.set(0, 0, 1);
      }
      forward.normalize();
      if (!i) {
        if (Math.abs(forward.y) < 0.97) right.set(forward.z, 0, -forward.x);
        else right.copy(this.headRight);
      }
      right.addScaledVector(forward, -right.dot(forward));
      if (right.lengthSq() < 1e-8) {
        if (Math.abs(forward.y) < 0.97) right.set(forward.z, 0, -forward.x);
        else right.set(0, forward.z, -forward.y);
      }
      right.normalize();
      if (!i) this.headRight.copy(right);
      else {
        // A crista volta aos poucos para cima depois de curvas em espiral.
        // A correção some naturalmente quando a tangente fica vertical.
        right.x += forward.z * 0.42;
        right.z -= forward.x * 0.42;
        right.normalize();
      }
      up.crossVectors(forward, right);
      bones[i].matrixWorld.makeBasis(right, up, forward).setPosition(p.x, p.y, p.z);
    }
    const head = bones[0].matrixWorld;
    bones[JAW].matrixWorld
      .copy(head)
      .multiply(rotate.makeTranslation(0, -0.34, 0.34))
      .multiply(rotate.makeRotationX(0.18 + 0.055 * Math.sin(2.82 * t) + 0.41 * uniforms.charge.value));
    for (let i = 0; i < 2; i++) {
      bones[WHISKER + i].matrixWorld
        .copy(head)
        .multiply(rotate.makeTranslation(0, 0, 3.17))
        .multiply(rotate.makeRotationX(0.16 * Math.sin(2.7 * t + i)))
        .multiply(rotate.makeRotationZ(0.12 * Math.cos(2.4 * t + i)));
    }
    for (let i = 0; i < 4; i++) {
      const cycle = 2.32 * t + i * 2.1;
      bones[FOOT + i].matrixWorld
        .copy(bones[LEGS[i]].matrixWorld)
        .multiply(rotate.makeRotationX(0.21 * Math.sin(cycle) - 0.18 * uniforms.charge.value))
        .multiply(rotate.makeRotationZ(0.115 * Math.cos(cycle)));
    }
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.skeleton.dispose();
  }
}
