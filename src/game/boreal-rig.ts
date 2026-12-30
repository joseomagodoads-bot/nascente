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
const night = 0x080e21,
  slate = 0x223456,
  blue = 0x394f79;
const ice = 0x87ddfb,
  foam = 0xd2ffff,
  cyan = 0x38f4ff,
  violet = 0x714bff;
const shell: Surf = [0.26, 0.58, 0, 0];
const skin: Surf = [0.54, 0.25, 0, 1];
const frost: Surf = [0.12, 0.15, 0.34, 0];
const vein: Surf = [0.2, 0.1, 2.2, 0];
const pearl: Surf = [0.17, 0.1, 3.8, 0];
const edge = new THREE.Color(ice),
  white = new THREE.Color(foam);

function radius(i: number) {
  const u = i / LAST;
  return (
    4.7 * (1 - 0.86 * u ** 2.6) +
    1.28 * Math.sin(u * 3.9) -
    0.56 * Math.exp(-((i - 3) ** 2) / 10) +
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
      step: [3.6, 5.1, 4.1, 2.55, 3.15][i],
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
  const n = low ? 16 : 24;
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
      c.setHex(k < -0.76 ? 0x587f98 : k < -0.52 ? 0x2e566c : k < -0.18 ? 0x193556 : night);
    },
    skin,
    spine,
  );

  // Fileiras de placas imbricadas, com uma cicatriz luminosa no flanco.
  for (let i = 1; i < LAST - 1; i++) {
    const z = -i * span,
      r = radius(i);
    const h = r * (0.74 + 0.24 * Math.sin(i * 1.93) + (i < 9 ? 0.43 : 0));
    const spike: Paint = (_x, y, _z, c) =>
      c.setHex(slate).lerp(edge, THREE.MathUtils.smoothstep(y, r * 1.04, r + h * 1.12));
    tube(
      [
        [0, r * 0.83, z + 1.8],
        [0, r * 1.18, z + 0.7],
        [0, r + h * 0.72, z - 1.5],
        [0, r + h, z - h],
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
          c.setHex(i % 2 ? 0x152340 : 0x1c2a45).lerp(
            edge,
            0.19 * THREE.MathUtils.smoothstep(z - zz, 0.1 + Math.abs(x) / r, 2.1 + Math.abs(x) / r),
          );
        },
        shell,
        spine,
        true,
      );
      if (!low || i % 2) {
        tube(
          [
            [d * r * 0.45, r * 0.76, z + 1],
            [d * r * 0.8, r, z - 0.84],
            [d * (r + h * 0.51), r * 1.22, z - h * 1.12],
          ],
          [r * 0.26, r * 0.2, 0.015],
          spike,
          shell,
          spine,
          0.65,
          5,
        );
      }
      // Os pares de órgãos luminosos continuam visíveis durante o mergulho.
      const glowRadius = (low ? 0.14 : 0.118) * r;
      for (let k = 0; k < (low ? 1 : 2); k++) {
        const x = d * r * (k ? 0.915 : 0.99),
          y = r * (k ? -0.387 : 0.02);
        const a = k ? 0.56 : 1;
        ball(
          [x, y, z + 1],
          [glowRadius * 0.68, glowRadius * a, glowRadius * a * 1.16],
          k ? violet : cyan,
          vein,
          spine,
        );
      }
      if (!low) {
        tube(
          [
            [d * r * 0.81, -r * 0.45, z + 1],
            [d * r * 0.97, -r * 0.61, z - 0.4],
            [d * r * 1.03, -r * 0.78, z - 3.3],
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
      const l = 19 - k * 2,
        a = -k * 2.1;
      const paint: Paint = (x, _y, _z, c) =>
        c.setHex(0x193c5e).lerp(edge, THREE.MathUtils.smoothstep(Math.abs(x), 8, l + 1));
      tube(
        [
          [d * 3, 0, z + a],
          [d * 8, -1.3, z + a - 2],
          [d * (l * 0.87), -3 + k * 0.5, z + a - 9],
          [d * l, -2.4, z + a - 16 + k],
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
  ball([0, -1.38, 6.2], [3.95, 0.58, 4.2], 0x48184d, skin, JAW);
  ball([0, -0.95, 5.63], [2.34, 0.53, 3.91], 0x812866, shell, JAW);
  ball([0, -0.84, 2.71], [3.16, 2.15, 1.89], 0x120525, shell, 0);
  ball([0, -1.28, 4.2], [1.61, 1.37, 0.76], 0x210d4f, shell, 0);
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
      [0, 8.8, 2.3],
      [0, 11.1, -0.95],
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
      const length = i === 8 ? 3.7 : i % 2 ? 1.56 : 2.11;
      const tooth: Paint = (_x, y, _z, c) =>
        c.setHex(0x7198bd).lerp(white, THREE.MathUtils.smoothstep(-y, -0.15, 1.82));
      tube(
        [
          [x, 0.84, z],
          [x * 1.02, -0.38, z + 0.26],
          [x * 0.91, -length, z - 0.38],
        ],
        [0.491, 0.281, 0.015],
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
        [0.48, 0.28, 0.01],
        foam,
        frost,
        JAW,
        1,
        5,
      );
    }
    // Chifres recurvados de gelo negro e leque de opérculos.
    tube(
      [
        [d * 2.4, 2.92, 2.24],
        [d * 4.96, 5.53, 0.83],
        [d * 7.02, 7.14, -2.14],
        [d * 8.14, 9.32, -5.8],
        [d * 8.4, 12.66, -7.31],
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
          [d * (9.94 - k * 0.41), y * 1.96, -6.66],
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
    ball([d * 4.34, 1.79, 7.98], [0.18, 0.51, 0.14], night, shell, 0);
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
    tube(path, [0.61, 0.39, 0.27, 0.23, 0.015], blue, shell, w, 1, low ? 4 : 6, low ? 1 : 2);
    for (let k = 2; k < LINKS; k += 2) {
      ball(path[k], [0.4, 0.65, 0.4], k === 6 ? cyan : violet, vein, w);
    }
  });
  return s.build(true);
}

function material() {
  return new THREE.ShaderMaterial({
    vertexColors: true,
    fog: true,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      time: { value: 0 },
      signal: { value: 0 },
    },
    vertexShader: /* glsl */ `
      #include <skinning_pars_vertex>
      #include <fog_pars_vertex>
      attribute vec4 surf;
      varying vec3 n, view, rest, ink;
      varying vec4 coat;
      void main() {
        mat4 skin = getBoneMatrix(skinIndex.x);
        if (skinWeight.y > 0.) skin = skin * skinWeight.x + getBoneMatrix(skinIndex.y) * skinWeight.y;
        vec4 p = modelMatrix * skin * vec4(position, 1.);
        vec4 mvPosition = viewMatrix * p;
        n = mat3(modelMatrix) * mat3(skin) * normal;
        view = cameraPosition - p.xyz;
        rest = position;
        ink = color;
        coat = surf;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      uniform float time, signal;
      varying vec3 n, view, rest, ink;
      varying vec4 coat;
      void main() {
        vec3 V = normalize(view), N = normalize(n), L = normalize(vec3(.31, .94, .53));
        float d = length(view);
        float rim = 1. - clamp(dot(N, V), 0., 1.);
        float spec = pow(max(0., dot(normalize(V+L), N)), mix(94., 14., coat.x));
        float light = .33 + .79*max(0., dot(N,L));
        if (coat.w > .5 && d < 88.) {
          // A fileira seguinte se encaixa entre as escamas da anterior.
          float z = rest.z * .83;
          float a = atan(rest.x,rest.y) * 5.729578;
          float u = fract(a + floor(z)*.5) - .5;
          float arc = abs(fract(z) - .75 + 1.9*u*u);
          float k = (1.-smoothstep(.035,.12,arc))*(1.-smoothstep(65.,88.,d));
          light *= 1. - .53*k;
          spec += .13*k;
        }
        float pulse = pow(.5+.5*cos(time*3.7 - .25*rest.z), 5.);
        float glow = (.38 + pulse*.72 + signal*.44) * coat.z;
        vec3 rgb = ink * light + mix(vec3(.49), ink, coat.y) * spec;
        rgb += mix(ink, vec3(.65,.15,1.), .58*signal) * glow;
        rgb += vec3(.15,.54,.84) * rim * rim * (.14 + signal*.24);
        gl_FragColor = vec4(rgb, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #ifdef USE_FOG
          // As lâmpadas continuam distinguíveis no azul depois que a silhueta some.
          float haze = smoothstep(fogNear, max(fogFar, 76.) + min(coat.z,1.) * 44., vFogDepth);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, haze);
        #endif
      }
    `,
  });
}

/** Pontos em coordenadas locais do grupo. +Z é a frente, a raiz fica 11 blocos abaixo da água. */
export function createBorealRig(low = false) {
  const chain = createChain(),
    joints = chain.pose.joints;
  const group = new THREE.Group();
  const hairs = filaments(low);
  const mesh = new THREE.SkinnedMesh(sculpt(low, hairs), material());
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
      bones[FIN + i].matrixWorld
        .copy(bones[SHOULDER].matrixWorld)
        .multiply(rot.makeRotationZ(SIDES[i] * (pose.fin - 0.12)));
    }
    // Os filamentos pendem da boca. Durante o mergulho, a corrente os leva para trás.
    for (let i = 0; i < hairs.length; i++) {
      const { side, i: strand, base, step } = hairs[i];
      p.copy(base).applyMatrix4(head);
      for (let j = 0; j <= LINKS; j++) {
        const f = j / LINKS,
          wave = time * 1.58 - j * 0.84 + i * 1.93;
        const roll = side * (0.41 + 0.13 * strand + 0.32 * Math.sin(wave) - 0.51 * f);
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
  return { group, update, mouth, eye, joints, dispose };
}
