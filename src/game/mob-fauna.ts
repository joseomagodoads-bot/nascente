import { BufferGeometry, Float32BufferAttribute, Vector3, Color } from "three";
import type { Kit, Look, MonsterRig } from "./monster-kit";
import type { PoseState } from "./monster-pose";
import type { Ring } from "./mob-surface";

const sides = [1, -1] as const;
const suffix = (side: number) => (side > 0 ? "L" : "R");
const ivory = 0xeedbb1;
const ink = 0x221822;

// Keep the pivots and combat tags. Replace the geometry before the kit welds
// it, so details share both draw calls and the far model's skeleton.
function recut(k: Kit, name: string) {
  const joint = k.plan.find((p) => p.name === name)!;
  for (const meshes of [joint.solid, joint.glow]) {
    for (const geometry of meshes) geometry.dispose();
    meshes.length = 0;
  }
  return joint;
}

// Local forward axis follows the orbit. Eyelids rotate over the cornea
// while the canthi stay anchored in the socket.
function eye(k: Kit, side: number, x: number, y: number, z: number, iris: number) {
  const cat = k.species === "leao" || k.species === "oncaLiquen";
  const small = k.species === "javali" || k.species === "tatuLaje";
  const eye = k.j("orbit" + suffix(side), "head", side * x, y, z, [
    0,
    side * (small ? 0.76 : 0.48),
    side * 0.18,
  ]);
  const lid = k.j("blink" + suffix(side), eye, 0, 0, 0, [0, 0, 0], "eyelids");
  const r = small ? 0.016 : cat ? 0.024 : 0.021;
  k.put(eye, "ball", 0x1c1413, [3.38 * r, 2.22 * r, 2.1 * r]);
  k.shine(eye, "ball", iris, [1.63 * r, 1.47 * r, 1.22 * r], [0, 0, 0.59 * r]);
  k.put(
    eye,
    "ball",
    0x090a0b,
    [(cat ? 0.53 : 0.89) * r, 1.17 * r, 0.54 * r],
    [-0.12 * side * r, 0, 1.01 * r],
  );
  if (k.close)
    k.shine(eye, "gem", 0xfffff2, [0.34 * r, 0.34 * r, 0.24 * r], [-0.37 * r, 0.32 * r, 1.17 * r]);
  for (const upper of [true, false]) {
    const path: Ring[] = [];
    for (let i = 0; i <= 6; i++) {
      const t = (i - 3) / 3,
        h = Math.sqrt(Math.max(0, 1 - t * t));
      path.push([
        1.81 * t * r,
        (upper ? 0.74 : -0.83) * h * r,
        1.12 * h * r,
        (0.15 + 0.28 * h) * r,
        (0.25 + 0.05 * h) * r,
      ]);
    }
    k.sweep(upper ? lid : eye, upper ? 0x2b201d : 0x544239, path, 1, 6);
  }
  k.sweep(
    lid,
    0x342622,
    [
      [-1.61 * r, 0, 0.2 * r, 0.067 * r],
      [0, 1.19 * r, 0.69 * r, 0.694 * r, 0.52 * r],
      [1.61 * r, 0, 0.2 * r, 0.067 * r],
    ],
    1,
    7,
  );
}

// Sample the actual skin, weighting by triangle area. Each tuft consists of
// a curved crease with two tapered sides and a darker root. One indexed
// buffer per zone, no transparency, no post-build per-frame allocations.
function coat(
  k: Kit,
  joint: string,
  amount: number,
  length: number,
  width: number,
  bias: number,
  scales = false,
) {
  if (!k.close) return;
  const owner = k.plan.find((p) => p.name === joint)!;
  const parts = owner.solid;
  let seed = (9917 + joint.length * 872 + amount * 73) >>> 0;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const vertices: number[] = [],
    colors: number[] = [],
    normals: number[] = [],
    faces: number[] = [];
  const a = new Vector3(),
    b = new Vector3(),
    c = new Vector3(),
    u = new Vector3(),
    v = new Vector3(),
    p = new Vector3(),
    n = new Vector3(),
    f = new Vector3(),
    t = new Vector3();
  const base = new Color();
  const axis = new Vector3(0, -bias, bias - 1).normalize();
  const ranges: number[] = [],
    geometries: BufferGeometry[] = [],
    offsets: number[] = [];
  let total = 0;
  for (const g of parts) {
    if (!g.index || g.userData.membrane) continue;
    const pos = g.getAttribute("position"),
      idx = g.index;
    for (let j = 0; j < idx.count; j += 3) {
      a.fromBufferAttribute(pos, idx.getX(j));
      b.fromBufferAttribute(pos, idx.getX(j + 1));
      c.fromBufferAttribute(pos, idx.getX(j + 2));
      const area = u.subVectors(b, a).cross(v.subVectors(c, a)).length();
      if (area < 0.000001) continue;
      total += area;
      ranges.push(total);
      geometries.push(g);
      offsets.push(j);
    }
  }
  if (total === 0) return;
  const push = (along: number, lateral: number, depth: number, light: number) => {
    vertices.push(
      p.x + along * f.x + lateral * t.x + depth * n.x,
      p.y + along * f.y + lateral * t.y + depth * n.y,
      p.z + along * f.z + lateral * t.z + depth * n.z,
    );
    colors.push(light * base.r, light * base.g, light * base.b);
    normals.push(n.x, n.y, n.z);
  };
  for (let i = 0; i < amount; i++) {
    const choice = random() * total;
    let lo = 0,
      hi = ranges.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (ranges[mid] >= choice) hi = mid;
      else lo = mid + 1;
    }
    const g = geometries[lo],
      j = offsets[lo],
      pos = g.getAttribute("position"),
      idx = g.index!,
      col = g.getAttribute("color"),
      nor = g.getAttribute("normal");
    const i0 = idx.getX(j),
      i1 = idx.getX(j + 1),
      i2 = idx.getX(j + 2);
    const q = Math.sqrt(random()),
      q2 = random(),
      w0 = 1 - q,
      w1 = q * (1 - q2),
      w2 = q * q2;
    p.fromBufferAttribute(pos, i0)
      .multiplyScalar(w0)
      .addScaledVector(a.fromBufferAttribute(pos, i1), w1)
      .addScaledVector(b.fromBufferAttribute(pos, i2), w2);
    n.fromBufferAttribute(nor, i0)
      .multiplyScalar(w0)
      .addScaledVector(a.fromBufferAttribute(nor, i1), w1)
      .addScaledVector(b.fromBufferAttribute(nor, i2), w2)
      .normalize();
    if (joint === "head" && p.z > 0.087 && p.y > -0.078) continue;
    if (n.lengthSq() < 0.5) continue;
    t.crossVectors(n, axis);
    if (t.lengthSq() < 0.003) continue;
    t.normalize();
    f.crossVectors(t, n)
      .addScaledVector(t, (random() - 0.5) * (scales ? 0.1 : 0.47))
      .normalize();
    const size = length * (0.62 + random() * 0.74),
      w = width * (0.61 + random() * 0.6);
    const d = (scales ? 0.19 : 0.31) * size;
    base.setRGB(col.getX(i0), col.getY(i0), col.getZ(i0)).multiplyScalar(0.59 + random() * 0.83);
    const at = vertices.length / 3;
    push(-0.17 * size, 0, -0.23 * d, 0.36);
    push(0.35 * size, -w, 0.55 * d, 0.85);
    push(0.46 * size, 0, d, 1.13);
    push(0.35 * size, w, 0.55 * d, 0.94);
    push(size, 0, d * (scales ? 0.39 : 1.12), scales ? 1.36 : 1.08);
    faces.push(
      at,
      at + 1,
      at + 2,
      at,
      at + 2,
      at + 3,
      at + 2,
      at + 1,
      at + 4,
      at + 2,
      at + 4,
      at + 3,
    );
  }
  if (!faces.length) return;
  const out = new BufferGeometry();
  out.setAttribute("position", new Float32BufferAttribute(vertices, 3));
  out.setAttribute("normal", new Float32BufferAttribute(normals, 3));
  out.setAttribute("color", new Float32BufferAttribute(colors, 3));
  out.setIndex(faces);
  if (scales) out.computeVertexNormals();
  parts.push(out);
}

function mammalHead(k: Kit, l: Look) {
  const id = k.species,
    boar = id === "javali",
    lion = id === "leao",
    panther = id === "oncaLiquen",
    cat = lion || panther,
    bear = id === "urso",
    armadillo = id === "tatuLaje",
    ice = id === "loboGelo";

  const w = bear ? 0.248 : cat ? 0.197 : armadillo ? 0.127 : boar ? 0.193 : 0.167;
  const nose = boar ? 0.472 : armadillo ? 0.481 : bear ? 0.351 : cat ? 0.307 : 0.408;
  const tip = armadillo ? 0.049 : boar ? 0.098 : cat ? 0.091 : bear ? 0.108 : 0.077;
  const light = ice
    ? 0xf3f6fa
    : cat
      ? 0xf1d5a6
      : bear
        ? 0xb5885d
        : boar
          ? 0x77543a
          : armadillo
            ? 0x987959
            : l.magma || l.horns
              ? 0x7b3c29
              : 0xbca891;
  const dark = ice ? 0x657683 : cat ? 0x473028 : bear ? 0x332418 : 0x241c1a;
  recut(k, "head");
  recut(k, "jaw").pos = [0, -0.032, 0.048];
  k.sweep(
    "head",
    l.c,
    [
      [0, 0.058, -0.158, 0.067, 0.077],
      [0, 0.051, -0.103, w * 0.808, w * 0.838],
      [0, 0.042, -0.008, w, w * 0.942],
      [0, 0.037, 0.082, w * 0.97, w * 0.829],
      [0, 0.02, 0.146, w * 0.75, w * 0.588],
      [0, 0.01, 0.218, w * 0.52, w * 0.348],
    ],
    0,
    18,
  );
  k.sweep(
    "head",
    l.c,
    [
      [0, 0.051, 0.099, 0.098, 0.089],
      [0, 0.039, 0.163, 0.107, 0.089],
      [0, 0.017, nose * 0.71, tip * 0.997, tip * 0.968],
      [0, 0.014, nose - 0.031, tip, tip * 0.714],
      [0, 0.017, nose, tip * 0.831, tip * 0.476],
    ],
    0,
    13,
  );
  k.sweep(
    "jaw",
    dark,
    [
      [0, 0.017, -0.067, w * 0.611, 0.052],
      [0, -0.018, 0.024, w * 0.727, 0.079],
      [0, -0.044, 0.131, tip * 1.013, 0.047],
      [0, -0.041, nose - 0.103, tip * 0.929, 0.041],
      [0, -0.027, nose - 0.067, tip * 0.641, 0.024],
    ],
    0,
    11,
  );
  k.sweep(
    "jaw",
    light,
    [
      [0, -0.039, 0.049, w * 0.54, 0.038],
      [0, -0.079, 0.112, tip * 0.838, 0.023],
      [0, -0.068, nose - 0.131, tip * 0.782, 0.031],
      [0, -0.039, nose - 0.069, tip * 0.512, 0.012],
    ],
    0,
    10,
  );
  k.sweep(
    "jaw",
    0x9b4a47,
    [
      [0, 0.019, 0.044, 0.046, 0.017],
      [0, 0.004, 0.143, tip * 0.715, 0.021],
      [0, -0.004, nose - 0.099, tip * 0.528, 0.013],
    ],
    0,
    8,
  );
  const noseTint = boar ? 0xb37865 : panther ? 0x814836 : 0x211b1c;
  k.sweep(
    "head",
    noseTint,
    [
      [0, 0.041, nose - 0.062, tip * 0.611, 0.038],
      [0, 0.046, nose - 0.019, tip * 0.811, boar ? 0.072 : 0.049],
      [0, 0.038, nose + 0.017, tip * 0.78, boar ? 0.065 : 0.036],
      [0, 0.029, nose + 0.028, tip * 0.49, 0.023],
    ],
    0,
    11,
  );
  for (const s of sides) {
    const x = w * 0.645;
    eye(k, s, x, 0.074, 0.151, l.g);
    k.sweep(
      "head",
      dark,
      [
        [0.042 * s, 0.101, 0.163, 0.007],
        [x * s, 0.102, 0.134, 0.012, 0.018],
        [w * 0.898 * s, 0.097, 0.049, 0.022, 0.031],
        [w * 0.941 * s, 0.074, -0.042, 0.009],
      ],
      1,
      8,
    );
    k.sweep(
      "head",
      light,
      [
        [0.044 * s, 0.114, 0.123, 0.009],
        [x * s, 0.115, 0.107, 0.018],
        [w * 0.821 * s, 0.121, 0.044, 0.021],
        [w * 0.91 * s, 0.108, -0.081, 0.002],
      ],
      1,
      8,
    );
    k.sweep(
      "head",
      light,
      [
        [x * s, 0.012, 0.142, 0.047, 0.029],
        [tip * 0.629 * s, -0.007, 0.188, 0.06, 0.052],
        [tip * 0.663 * s, -0.008, nose - 0.066, 0.048, 0.041],
        [tip * 0.421 * s, -0.012, nose, 0.03, 0.026],
      ],
      1,
      11,
    );
    k.sweep(
      "head",
      0x130f11,
      [
        [tip * 0.24 * s, 0.044, nose + 0.018, 0.009],
        [tip * 0.39 * s, 0.058, nose + 0.022, 0.014, 0.019],
        [tip * 0.593 * s, 0.046, nose + 0.008, 0.011],
      ],
      1,
      7,
    );
    if (cat)
      k.sweep(
        "head",
        dark,
        [
          [0.123 * s, 0.06, 0.14, 0.011],
          [0.104 * s, 0.028, 0.183, 0.008],
          [0.119 * s, -0.013, 0.192, 0.004],
        ],
        0,
        7,
      );
    if (!armadillo) {
      const z = nose - 0.092,
        len = cat ? 0.129 : l.horns ? 0.153 : 0.092;
      k.sweep(
        "head",
        ivory,
        [
          [s * tip * 0.917, -0.019, z, 0.019],
          [s * tip * 0.987, -0.053, z + 0.006, 0.018],
          [s * tip, -len * 0.807, z - 0.011, 0.009],
          [s * tip * 0.95, -len, z - 0.034, 0.001],
        ],
        0,
        7,
      );
      if (k.close)
        for (let i = 0; i < 5; i++) {
          const d = z - 0.026 * i - 0.027;
          k.sweep(
            "head",
            ivory,
            [
              [s * tip * 0.92, -0.027, d, 0.011],
              [s * tip * 0.89, -0.06, d - 0.01, 0.002],
            ],
            0,
            5,
          );
          k.sweep(
            "jaw",
            ivory,
            [
              [s * tip * 0.789, -0.022, d - 0.056, 0.011],
              [s * tip * 0.76, 0.021, d - 0.041, 0.003],
            ],
            0,
            5,
          );
        }
    }
    if (k.close && !armadillo && !boar)
      for (let i = 0; i < 10; i++) {
        const z = nose - 0.051 - (i % 4) * 0.016,
          y = 0.021 - 0.0057 * i;
        const end = (cat ? 0.265 : 0.206) + 0.037 * Math.sin(i * 4.86);
        k.sweep(
          "head",
          i % 3 ? light : dark,
          [
            [s * tip * 0.836, y, z, 0.002],
            [s * tip * 1.67, y + 0.016, z + 0.009, 0.0017],
            [s * end * 0.851, y * 1.36 + 0.014, z - 0.051, 0.0012],
            [s * end, y * 1.94 - 0.021, z - 0.128, 0.0003],
          ],
          1,
          4,
        );
      }
    if (bear || boar || panther || armadillo) {
      const ear = k.j(
        "auricle" + suffix(s),
        "head",
        s * 0.651 * w,
        0.671 * w,
        -0.046,
        [-0.251, 0, -s * (boar ? 0.941 : 0.412)],
        "listen",
      );
      const h = armadillo ? 0.181 : boar ? 0.169 : 0.115;
      k.sweep(
        ear,
        l.c,
        [
          [0, -0.048, 0, 0.057, 0.05],
          [s * 0.018, h * 0.31, 0, 0.079, 0.046],
          [s * 0.028, h * 0.722, -0.017, 0.071, 0.029],
          [s * 0.013, h, -0.012, boar || armadillo ? 0.006 : 0.033, 0.012],
        ],
        0,
        10,
      );
      k.sweep(
        ear,
        dark,
        [
          [0, 0.002, 0.026, 0.023, 0.018],
          [s * 0.019, h * 0.442, 0.032, 0.051, 0.015],
          [s * 0.026, h * 0.755, 0.014, 0.029, 0.009],
          [s * 0.021, h * 0.915, 0, 0.003],
        ],
        0,
        9,
      );
    }
    if (boar)
      k.sweep(
        "head",
        ivory,
        [
          [s * 0.104, -0.043, 0.26, 0.033],
          [s * 0.144, -0.009, 0.314, 0.031],
          [s * 0.178, 0.047, 0.353, 0.021],
          [s * 0.187, 0.132, 0.349, 0.002],
        ],
        0,
        8,
      );
    if (l.horns)
      k.horn(
        "head",
        0x261819,
        [0.104 * s, 0.161, 0.028],
        [-0.279, 0, -s * 0.526],
        0.418,
        -1.927,
        0.059,
        8,
      );
  }
}

// The blind mole feels along the walls with a ring of fleshy papillae. The
// shovel is the articulated forepaw itself, with five separate curved nails.
function mole(k: Kit, l: Look) {
  recut(k, "head");
  recut(k, "jaw");
  recut(k, "neck");
  k.sweep(
    "neck",
    l.c,
    [
      [0, 0, -0.19, 0.24, 0.21],
      [0, -0.036, 0.05, 0.29, 0.26],
      [0, 0.02, 0.22, 0.21, 0.18],
    ],
    0,
    14,
  );
  k.sweep(
    "head",
    l.c,
    [
      [0, 0, -0.11, 0.15, 0.14],
      [0, 0.015, 0.002, 0.226, 0.207],
      [0, 0.028, 0.111, 0.219, 0.18],
      [0, 0.008, 0.201, 0.155, 0.137],
      [0, -0.017, 0.28, 0.091, 0.082],
      [0, -0.01, 0.34, 0.065, 0.051],
    ],
    0,
    16,
  );
  k.sweep(
    "jaw",
    0x846056,
    [
      [0, -0.011, -0.03, 0.115, 0.053],
      [0, -0.055, 0.107, 0.122, 0.069],
      [0, -0.047, 0.216, 0.057, 0.021],
    ],
    0,
  );
  const nose = k.j("sniffer", "head", 0, -0.017, 0.292);
  k.sweep(
    nose,
    0xc4776d,
    [
      [0, 0, -0.037, 0.077, 0.06],
      [0, 0.01, 0.041, 0.068, 0.059],
      [0, 0, 0.087, 0.06, 0.052],
      [0, 0.006, 0.115, 0.039, 0.021],
    ],
    0,
    12,
  );
  const count = 22;
  for (let i = 0; i < count; i++) {
    const a = (i * 2 * Math.PI) / count,
      x = Math.cos(a),
      y = Math.sin(a);
    const r = 0.083 + 0.043 * Math.abs(x) + 0.008 * Math.sin(i * 12.3);
    const feeler = k.j("papilla" + i, nose, 0.034 * x, 0.025 * y, 0.079, [0, 0, 0], "papillae");
    k.sweep(
      feeler,
      i % 2 ? 0xbd7166 : 0xe5927c,
      [
        [0, 0, 0, 0.014],
        [0.027 * x, 0.029 * y, 0.028, 0.013],
        [(r - 0.034) * x, (r - 0.025) * y, 0.035 + 0.019 * Math.sin(i * 5.47), 0.009],
        [(r - 0.025) * x, (r - 0.019) * y, 0.021, 0.003],
      ],
      2,
      5,
    );
  }
  for (const s of sides) {
    k.put(nose, "ball", 0x432127, [0.026, 0.033, 0.018], [s * 0.022, 0.01, 0.113]);
    k.sweep(
      "head",
      0x1e1719,
      [
        [0.078 * s, 0.075, 0.232, 0.002],
        [0.136 * s, 0.077, 0.189, 0.014],
        [0.19 * s, 0.069, 0.127, 0.003],
      ],
      1,
      7,
    );
    k.sweep(
      "head",
      0x685044,
      [
        [0.077 * s, 0.102, 0.201, 0.015],
        [0.135 * s, 0.116, 0.151, 0.041],
        [0.21 * s, 0.092, 0.064, 0.021],
        [0.242 * s, 0.062, -0.01, 0.002],
      ],
      1,
    );
    if (k.close)
      for (let i = 0; i < 7; i++) {
        const y = 0.024 - 0.013 * i + 0.008 * Math.cos(i * 9.13);
        k.sweep(
          "head",
          i % 2 ? 0xb79e91 : 0xe6d5af,
          [
            [0.103 * s, y, 0.239, 0.004],
            [0.184 * s, y * 1.1, 0.267, 0.004],
            [0.299 * s, y * 2, 0.24 - 0.01 * i, 0.002],
            [
              s * (0.287 + 0.054 * Math.cos(i * 10.17)),
              y * 2.4 + 0.027 * Math.sin(i * 3.01),
              0.141 - 0.012 * i,
              0.0004,
            ],
          ],
          1,
          4,
        );
      }
    if (k.close) {
      for (let i = 0; i < 5; i++) {
        const z = 0.283 + i * 0.017;
        k.sweep(
          "head",
          i % 2 ? 0x9e6552 : 0x663a35,
          [
            [0, 0.052 - i * 0.003, z, 0.009],
            [s * (0.066 - i * 0.003), 0.022, z + 0.001, 0.009],
            [s * (0.074 - i * 0.003), -0.019, z + 0.008, 0.008],
            [s * 0.035, -0.066, z + 0.012, 0.004],
          ],
          2,
          5,
        );
      }
      for (let i = 0; i < 3; i++)
        k.sweep(
          "jaw",
          ivory,
          [
            [s * (0.016 + i * 0.021), -0.037, 0.142, 0.017],
            [s * (0.022 + i * 0.019), -0.006, 0.17, 0.014],
            [s * (0.024 + i * 0.019), 0.029, 0.17, 0.006],
          ],
          0,
          6,
        );
    }
    const upper = "legF" + suffix(s),
      lower = "shinF" + suffix(s);
    recut(k, upper);
    recut(k, lower);
    k.sweep(
      upper,
      l.c,
      [
        [0, 0.135, 0, 0.086],
        [0, 0.045, 0, 0.182, 0.206],
        [0, -0.117, 0.028, 0.159, 0.183],
        [0, -0.222, 0.079, 0.103, 0.114],
      ],
      0,
      11,
    );
    k.sweep(
      lower,
      0x735348,
      [
        [0, 0.073, 0.011, 0.106],
        [0, -0.002, 0.066, 0.153, 0.121],
        [0, -0.114, 0.129, 0.137, 0.109],
        [0, -0.139, 0.18, 0.114, 0.056],
      ],
      0,
      10,
    );
    const paw = k.j("spade" + suffix(s), lower, 0, -0.108, 0.103, [0, 0.23 * s, 0], "spades");
    k.sweep(
      paw,
      0x99685b,
      [
        [0, 0.014, -0.047, 0.1, 0.051],
        [0, -0.023, 0.066, 0.172, 0.075],
        [0, -0.061, 0.15, 0.184, 0.078],
        [0, -0.083, 0.2, 0.121, 0.047],
      ],
      0,
      9,
    );
    for (let i = -2; i <= 2; i++) {
      const x = i * 0.072,
        z = 0.162 - 0.015 * i * i;
      if (k.close) {
        for (let n = 0; n < 3; n++)
          k.sweep(
            paw,
            0x804635,
            [
              [x - 0.031, -0.051 + 0.01 * n, z - 0.047 + 0.019 * n, 0.004],
              [x, -0.022, z - 0.046 + 0.019 * n, 0.008],
              [x + 0.039, -0.031, z - 0.044 + 0.019 * n, 0.004],
            ],
            1,
            5,
          );
        k.sweep(
          paw,
          0xa38b72,
          [
            [x, -0.012, z, 0.009],
            [x * 1.11, -0.017, z + 0.084, 0.011],
            [x * 1.19, -0.091, z + 0.159, 0.007],
            [x * 1.24, -0.149, z + 0.199, 0.001],
          ],
          0,
          5,
        );
      }
      k.sweep(
        paw,
        l.b,
        [
          [x * 0.6, -0.031, 0.033, 0.041],
          [x, -0.052, z, 0.053],
          [x * 1.13, -0.09, z + 0.068, 0.039],
        ],
        0,
        7,
      );
      k.sweep(
        paw,
        ivory,
        [
          [x, -0.045, z, 0.034],
          [x * 1.15, -0.071, z + 0.085, 0.042, 0.049],
          [x * 1.22, -0.126, z + 0.165, 0.03, 0.037],
          [x * 1.26, -0.159, z + 0.203, 0.006],
        ],
        0,
        7,
        0.065,
      );
    }
    coat(k, upper, 125, 0.059, 0.012, 0.79);
    coat(k, lower, 68, 0.038, 0.011, 0.87);
  }
  coat(k, "neck", 390, 0.069, 0.011, 0.28);
  coat(k, "body", 892, 0.084, 0.018, 0.32);
  coat(k, "head", 410, 0.039, 0.011, 0.29);
  for (let i = 0; i < 5; i++) {
    const j = "tail" + i,
      r = 0.05 - i * 0.007;
    recut(k, j);
    k.sweep(
      j,
      0x986761,
      [
        [0, 0, 0.038, r],
        [0, 0, -0.034, r * 1.06],
        [0, 0, -0.1, i === 4 ? 0.005 : r * 0.9],
      ],
      0,
      7,
    );
  }
}

// Each four-piece jaw has a local hinge oriented radially around the throat.
// Interlocked collars carry the outer plates as the body bends and contracts.
function worm(k: Kit, l: Look) {
  const metal = k.species === "vermeMitril",
    edge = metal ? 0xcde7e9 : 0xf0c37c;
  const shell = metal ? 0x49778d : 0x9a5d38;
  const core = metal ? 0x152b40 : 0x583627;
  const petals = metal ? 4 : 3;
  // A flared mineral burrow, not a loose circular pile of stones.
  recut(k, "body");
  const spurs = metal ? 13 : 19;
  for (let i = 0; i < spurs; i++) {
    const a = (2 * Math.PI * i) / spurs,
      x = Math.sin(a),
      z = Math.cos(a),
      h = 0.179 + 0.076 * Math.cos(i * 13.53);
    k.sweep(
      "body",
      i % 3 ? core : shell,
      [
        [0.294 * x, -0.069, 0.294 * z, 0.077],
        [0.386 * x, 0.009, 0.386 * z, 0.138],
        [0.436 * x, h * 0.48, 0.436 * z, 0.093],
        [0.476 * x, h, 0.476 * z, 0.017],
      ],
      Math.abs(x) > 0.7 ? 2 : 0,
      6,
      0.134,
    );
  }
  for (let n = 0; n < 5; n++) {
    const j = "neck" + n,
      r = (metal ? 0.314 : 0.334) - 0.038 * n + 0.096 * (n === 4 ? 1 : 0);
    recut(k, j).rot[0] = [-0.357, 0.063, 0.238, 0.486, 0.408][n];
    if (k.close)
      for (let b = 0; b < 4; b++) {
        const y = b * 0.027;
        k.sweep(
          j,
          b % 2 ? core : shell,
          [
            [0, y - 0.014, 0, 0.88 * r],
            [0, y, 0, r * 1.056],
            [0, y + 0.02, 0, 0.98 * r],
          ],
          0,
          16,
          0.043,
        );
      }
    k.sweep(
      j,
      core,
      [
        [0, -0.099, 0, 0.68 * r],
        [0, 0.022, 0, 0.96 * r],
        [0, 0.23, 0, 0.915 * r],
        [0, 0.39, 0, 0.72 * r],
      ],
      0,
      13,
    );
    const count = metal ? 8 : 6;
    for (let i = 0; i < count; i++) {
      const a = (2 * Math.PI * (i + 0.5 * (n % 2))) / count;
      const x = Math.sin(a),
        z = Math.cos(a);
      const w = r * Math.sin(Math.PI / count);
      const p = (d: number, y: number, b: number, h: number): Ring => [
        d * r * x,
        y,
        d * r * z,
        b * w,
        h * r,
      ];
      k.sweep(
        j,
        (i + n) % 3 ? l.c : shell,
        [
          p(0.75, 0.029, 0.63, 0.15),
          p(0.968, 0.099, 1.18, 0.168),
          p(1.04, 0.221, 1.2, 0.176),
          p(1.018, 0.282, 0.91, 0.138),
          p(0.83, 0.321, 0.56, 0.049),
        ],
        Math.abs(x) > 0.7 ? 2 : 0,
        metal ? 6 : 9,
        metal ? 0.078 : 0,
      );
      if (k.close) {
        k.sweep(
          j,
          edge,
          [
            p(1.12, 0.157, 0.035, 0.017),
            p(1.2, 0.215, 0.177, 0.024),
            p(1.147, 0.264, 0.137, 0.018),
            p(1.01, 0.301, 0.01, 0.012),
          ],
          Math.abs(x) > 0.7 ? 2 : 0,
          5,
        );
        if (metal && i % 2 === 0)
          k.sweep(
            j,
            l.g,
            [
              p(1.08, 0.117, 0.025, 0.036),
              p(1.161, 0.135, 0.062, 0.024),
              p(1.202, 0.195, 0.013, 0.021),
            ],
            Math.abs(x) > 0.7 ? 2 : 0,
            5,
            0,
            true,
          );
      }
      if (i % 2 === n % 2)
        k.sweep(
          j,
          shell,
          [
            p(1.0, 0.216, 0.49, 0.117),
            p(1.18, 0.162, 0.43, 0.14),
            p(1.35, 0.033, 0.18, 0.056),
            p(1.4, -0.018, 0.003, 0.003),
          ],
          Math.abs(x) > 0.7 ? 2 : 0,
          6,
        );
    }
  }
  recut(k, "head").rot[0] = 0.668;
  k.sweep(
    "head",
    core,
    [
      [0, -0.097, 0, 0.16],
      [0, 0.045, 0, 0.257],
      [0, 0.184, 0, 0.31],
      [0, 0.244, 0, 0.277],
    ],
    0,
    16,
    0.055,
  );
  k.sweep(
    "head",
    0x401b29,
    [
      [0, 0.222, 0, 0.263],
      [0, 0.26, 0, 0.232],
      [0, 0.276, 0, 0.157],
    ],
    0,
    16,
  );
  // Dark lumen surrounded by three staggered files of recurved teeth.
  k.sweep(
    "head",
    0x130c12,
    [
      [0, 0.258, 0, 0.164],
      [0, 0.284, 0, 0.142],
      [0, 0.301, 0, 0.084],
    ],
    0,
    17,
  );
  const grinder = k.j("grinder", "head", 0, 0.28, 0);
  for (let i = 0; i < (k.close ? 18 : 9); i++) {
    const a = (i * 2 * Math.PI) / (k.close ? 18 : 9),
      x = Math.sin(a),
      z = Math.cos(a);
    k.sweep(
      grinder,
      i % 3 === 0 ? l.g : 0xa76d5a,
      [
        [0.115 * x, -0.021, 0.115 * z, 0.022],
        [0.095 * x, 0.028, 0.095 * z, 0.023],
        [0.063 * x, 0.04, 0.063 * z, 0.012],
        [0.059 * x + 0.021 * z, 0.021, 0.059 * z - 0.021 * x, 0.002],
      ],
      0,
      6,
      0,
      i % 3 === 0,
    );
  }
  for (let i = 0; i < petals; i++) {
    const a = (i * 2 * Math.PI) / petals,
      axis = k.j("radial" + i, "head", 0.23 * Math.sin(a), 0.202, 0.23 * Math.cos(a), [0, a, 0]);
    const j = k.j("maw" + i, axis, 0, 0, 0, [0, 0, 0], "maw");
    const w = metal ? 0.166 : 0.216;
    for (const side of sides) {
      k.sweep(
        j,
        0x813537,
        [
          [0, -0.064, -0.021, 0.067],
          [side * w * 0.44, 0.034, -0.028, 0.048],
          [side * w * 0.65, 0.108, -0.03, 0.027],
          [side * w * 0.47, 0.163, -0.019, 0.004],
        ],
        0,
        7,
      );
      if (k.close)
        for (let n = 0; n < 5; n++) {
          const y = 0.041 + n * 0.034,
            r = w * (0.914 - n * 0.081);
          k.sweep(
            j,
            edge,
            [
              [side * r, y, 0.006, 0.023],
              [side * r * 1.027, y + 0.042, -0.022, 0.018],
              [side * r * 0.971, y + 0.083, -0.066, 0.002],
            ],
            0,
            6,
          );
        }
    }
    k.sweep(
      j,
      shell,
      [
        [0, -0.09, -0.013, w * 0.63, 0.075],
        [0, 0, 0.019, w, 0.073],
        [0, 0.125, 0.035, w * 0.86, 0.066],
        [0, 0.215, 0.012, w * 0.61, 0.041],
        [0, 0.294, -0.055, 0.008, 0.008],
      ],
      0,
      8,
      0.068,
    );
    k.sweep(
      j,
      l.c,
      [
        [0, -0.013, 0.054, w * 0.54, 0.043],
        [0, 0.094, 0.097, w * 0.63, 0.049],
        [0, 0.171, 0.092, w * 0.46, 0.029],
        [0, 0.302, 0.066, 0.002],
      ],
      0,
      7,
    );
    k.sweep(
      j,
      edge,
      [
        [0, 0.127, 0.095, 0.018],
        [0, 0.216, 0.068, 0.05, 0.043],
        [0, 0.331, -0.013, 0.035, 0.038],
        [0, 0.404, -0.134, 0.002],
      ],
      0,
      8,
      0.078,
    );
    for (const side of sides)
      k.sweep(
        j,
        ivory,
        [
          [w * 0.48 * side, 0.091, 0.018, 0.031],
          [w * 0.48 * side, 0.165, -0.012, 0.034],
          [w * 0.37 * side, 0.237, -0.095, 0.001],
        ],
        0,
        7,
      );
    if (k.close)
      k.sweep(
        j,
        l.g,
        [
          [0, -0.021, 0.079, 0.002],
          [0, 0.036, 0.122, 0.019],
          [0, 0.096, 0.143, 0.016],
          [0, 0.198, 0.115, 0.002],
        ],
        0,
        5,
        0,
        true,
      );
  }
  const count = k.close ? 24 : 12;
  for (let i = 0; i < count; i++) {
    const x = Math.sin((i * 2 * Math.PI) / count),
      z = Math.cos((i * 2 * Math.PI) / count);
    const r = i % 2 ? 0.196 : 0.139;
    k.sweep(
      "head",
      i % 2 ? edge : ivory,
      [
        [r * x, 0.244, r * z, 0.019],
        [r * x, 0.303, r * z, 0.024],
        [0.8 * r * x, 0.355 + 0.028 * (i % 2), 0.8 * r * z, 0.011],
        [0.6 * r * x, 0.382 + 0.031 * (i % 2), 0.6 * r * z, 0.001],
      ],
      0,
      6,
    );
  }
}

function viper(k: Kit, l: Look) {
  recut(k, "head");
  recut(k, "jaw");
  k.sweep(
    "head",
    l.c,
    [
      [0, 0.046, -0.092, 0.072, 0.072],
      [0, 0.061, 0.039, 0.182, 0.114],
      [0, 0.047, 0.144, 0.156, 0.098],
      [0, 0.036, 0.268, 0.108, 0.07],
      [0, 0.017, 0.325, 0.085, 0.047],
    ],
    0,
    14,
  );
  k.sweep(
    "jaw",
    l.b,
    [
      [0, 0.023, -0.02, 0.107, 0.046],
      [0, -0.008, 0.091, 0.14, 0.052],
      [0, -0.018, 0.203, 0.109, 0.038],
      [0, -0.007, 0.286, 0.07, 0.022],
    ],
    0,
    11,
  );
  const tongue = k.j("tongue", "jaw", 0, 0.018, 0.245);
  for (const s of sides) {
    eye(k, s, 0.116, 0.083, 0.193, l.g);
    k.sweep(
      "head",
      0x273122,
      [
        [0.046 * s, 0.087, 0.259, 0.006],
        [0.117 * s, 0.12, 0.18, 0.024],
        [0.172 * s, 0.107, 0.079, 0.022],
        [0.212 * s, 0.147, -0.035, 0.001],
      ],
      1,
      7,
    );
    k.sweep(
      "head",
      ivory,
      [
        [0.079 * s, -0.009, 0.263, 0.019],
        [0.079 * s, -0.067, 0.276, 0.014],
        [0.066 * s, -0.138, 0.243, 0.001],
      ],
      0,
      7,
    );
    k.sweep(
      tongue,
      0xd84644,
      [
        [0, 0, -0.043, 0.011],
        [0, 0, 0.094, 0.009],
        [0.013 * s, 0.003, 0.148, 0.007],
        [0.05 * s, 0.024, 0.198, 0.001],
      ],
      0,
      6,
    );
    const hood = k.j("hood" + suffix(s), "neck3", s * 0.082, -0.014, -0.013, [0, 0, 0], "frills");
    k.sweep(
      hood,
      0x375335,
      [
        [0, -0.1, 0, 0.053, 0.034],
        [0.071 * s, 0.026, 0, 0.151, 0.05],
        [0.121 * s, 0.157, -0.018, 0.151, 0.046],
        [0.1 * s, 0.251, -0.045, 0.098, 0.028],
        [0.067 * s, 0.265, -0.046, 0.005],
      ],
      0,
      12,
    );
    k.put(hood, "ball", l.b, [0.131, 0.163, 0.023], [0.15 * s, 0.145, 0.028]);
    k.put(hood, "ball", ink, [0.074, 0.097, 0.022], [0.16 * s, 0.15, 0.035]);
    k.shine(hood, "gem", l.g, [0.029, 0.062, 0.012], [0.162 * s, 0.15, 0.051]);
  }
  for (let i = 0; i < 6; i++) {
    const j = "tail" + i,
      r = 0.15 - 0.0175 * i;
    recut(k, j);
    k.sweep(
      j,
      l.c,
      [
        [0, 0, 0.071, r * 0.84],
        [0, 0, 0, r * 1.03],
        [0, 0, -0.174, r - 0.009],
        [0, 0, -0.28, i === 5 ? 0.003 : r - 0.018],
      ],
      0,
      11,
    );
    for (const s of sides)
      k.sweep(
        j,
        0x31412b,
        [
          [0, 1.006 * r, -0.081, 0.019],
          [s * r * 0.628, 0.774 * r, -0.146, 0.043],
          [s * r * 0.94, 0.306 * r, -0.184, 0.026],
          [s * r * 0.88, 0.15 * r, -0.17, 0.002],
        ],
        2,
        6,
      );
  }
}

// A cupped pinna with a separate inner ridge. In the cavern, the ears do
// the tracking and the closed eyelids are recessed under the orbital rim.
function bat(k: Kit, l: Look) {
  const cave = k.species === "morcegoGruta",
    flesh = cave ? 0xc38369 : 0x982e4c;
  recut(k, "head").pos = [0, 0.147, 0.122];
  recut(k, "jaw").pos = [0, -0.032, 0.077];
  k.sweep(
    "head",
    l.c,
    [
      [0, 0.055, -0.14, 0.066, 0.068],
      [0, 0.048, -0.042, 0.17, 0.163],
      [0, 0.037, 0.072, 0.18, 0.146],
      [0, 0.022, 0.15, 0.112, 0.084],
      [0, 0.027, 0.201, 0.075, 0.051],
    ],
    0,
    14,
  );
  k.sweep(
    "jaw",
    ink,
    [
      [0, 0, -0.06, 0.079, 0.055],
      [0, -0.034, 0.032, 0.113, 0.058],
      [0, -0.039, 0.106, 0.075, 0.048],
      [0, -0.026, 0.144, 0.039, 0.011],
    ],
    0,
    10,
  );
  k.sweep(
    "jaw",
    0x9f3546,
    [
      [0, -0.016, 0.015, 0.039],
      [0, -0.012, 0.07, 0.066, 0.02],
      [0, -0.012, 0.123, 0.031, 0.005],
    ],
    0,
    7,
  );
  k.sweep(
    "head",
    flesh,
    [
      [0, 0.017, 0.169, 0.083, 0.022],
      [0, 0.052, 0.184, 0.093, 0.034],
      [0, 0.105, 0.178, 0.039, 0.017],
      [0, 0.189, 0.136, 0.003],
    ],
    0,
    9,
    0.1,
  );
  for (const s of sides) {
    const ear = k.j(
      "pinna" + suffix(s),
      "head",
      s * 0.101,
      0.13,
      -0.03,
      [0, 0, -s * (cave ? 0.36 : 0.51)],
      "pinnae",
    );
    const h = cave ? 0.354 : 0.235;
    k.sweep(
      ear,
      l.c,
      [
        [0, -0.064, 0, 0.078, 0.064],
        [s * 0.022, 0.108 * h, -0.02, 0.121, 0.057],
        [s * 0.06, 0.41 * h, -0.043, 0.133, 0.051],
        [s * 0.064, 0.735 * h, -0.064, 0.093, 0.027],
        [s * 0.018, 0.94 * h, -0.065, 0.042, 0.018],
        [s * 0.006, h, -0.049, 0.003],
      ],
      0,
      12,
    );
    k.sweep(
      ear,
      flesh,
      [
        [0, 0, 0.03, 0.064, 0.023],
        [s * 0.041, 0.32 * h, 0.003, 0.115, 0.024],
        [s * 0.059, 0.626 * h, -0.024, 0.094, 0.019],
        [s * 0.033, 0.856 * h, -0.043, 0.045, 0.009],
        [s * 0.019, 0.919 * h, -0.045, 0.003],
      ],
      0,
      10,
    );
    k.sweep(
      ear,
      0x512433,
      [
        [0, 0.013, 0.057, 0.044, 0.017],
        [s * 0.03, 0.261 * h, 0.035, 0.063, 0.013],
        [s * 0.053, 0.48 * h, 0.011, 0.057, 0.009],
        [s * 0.042, 0.686 * h, -0.009, 0.004],
      ],
      0,
      7,
    );
    if (k.close) {
      k.sweep(
        ear,
        cave ? 0xf3ae76 : 0xdd606a,
        [
          [0, 0.013, 0.067, 0.013],
          [-s * 0.039, 0.094, 0.042, 0.022],
          [-s * 0.018, 0.179, 0.019, 0.012],
          [s * 0.066, 0.261, -0.006, 0.001],
        ],
        1,
        6,
      );
      for (let i = 0; i < 5; i++) {
        const y = 0.18 + 0.098 * i,
          z = 0.053 - 0.104 * y;
        k.sweep(
          ear,
          l.b,
          [
            [0.044 * s, h * y, z, 0.003],
            [0.084 * s, h * (y + 0.082), z - 0.011, 0.005],
            [0.129 * s, h * (y + 0.109), z - 0.022, 0.001],
          ],
          1,
          4,
        );
      }
    }
    if (cave)
      k.sweep(
        "head",
        0x211416,
        [
          [0.066 * s, 0.073, 0.163, 0.002],
          [0.11 * s, 0.079, 0.142, 0.014],
          [0.155 * s, 0.101, 0.092, 0.006],
        ],
        1,
        6,
      );
    else eye(k, s, 0.106, 0.085, 0.138, l.g);
    k.sweep(
      "head",
      l.b,
      [
        [0.056 * s, 0.082, 0.147, 0.022],
        [0.119 * s, 0.125, 0.098, 0.036],
        [0.182 * s, 0.125, 0.018, 0.023],
        [0.205 * s, 0.168, -0.067, 0.002],
      ],
      1,
      8,
    );
    k.put("head", "ball", ink, [0.048, 0.039, 0.028], [0.047 * s, 0.045, 0.213], [0, 0, -s * 0.5]);
    k.sweep(
      "head",
      ivory,
      [
        [0.062 * s, 0.017, 0.152, 0.025],
        [0.068 * s, -0.019, 0.179, 0.019],
        [0.066 * s, cave ? -0.072 : -0.122, 0.15, 0.002],
      ],
      0,
      7,
    );
    for (let i = 0; i < (k.close ? 5 : 2); i++) {
      const y = 0.091 - i * 0.042;
      k.sweep(
        "head",
        i % 2 ? l.c : l.b,
        [
          [s * 0.094, y, 0.1, 0.028],
          [s * 0.154, y - 0.017, 0.057, 0.048],
          [s * (0.239 - 0.014 * i), y - 0.072, -0.039, 0.001],
        ],
        1,
        6,
      );
    }
    // Deep tragus, inner folds, raised nostrils and whisker pads.
    k.sweep(
      ear,
      0x6e372e,
      [
        [s * 0.031, -0.011, 0.039, 0.019],
        [s * 0.003, h * 0.188, 0.056, 0.027],
        [s * 0.042, h * 0.267, 0.048, 0.014],
        [s * 0.071, h * 0.361, 0.024, 0.003],
      ],
      0,
      8,
    );
    k.sweep(
      "head",
      cave ? 0x9a6752 : 0x744456,
      [
        [s * 0.075, 0.023, 0.084, 0.028],
        [s * 0.074, 0.002, 0.148, 0.055, 0.041],
        [s * 0.054, 0.014, 0.199, 0.029, 0.026],
        [s * 0.038, 0.023, 0.217, 0.014, 0.017],
      ],
      0,
      9,
    );
    k.sweep(
      "head",
      flesh,
      [
        [s * 0.019, 0.026, 0.185, 0.013],
        [s * 0.061, 0.034, 0.211, 0.011],
        [s * 0.064, 0.058, 0.209, 0.012],
        [s * 0.027, 0.072, 0.198, 0.006],
      ],
      1,
      6,
    );
    if (k.close)
      for (let i = 0; i < 8; i++) {
        const x = (0.066 + 0.024 * Math.sin(i * 9.22)) * s,
          y = 0.033 - 0.007 * i;
        k.sweep(
          "head",
          i % 2 ? l.b : 0xb48d78,
          [
            [x, y, 0.162, 0.002],
            [s * 0.119, y + 0.013, 0.178, 0.002],
            [s * (0.184 + 0.035 * Math.sin(i * 10.9)), y * 2.29 - 0.028, 0.13 - 0.008 * i, 0.0003],
          ],
          0,
          4,
        );
      }
    const wrist = "tip0" + suffix(s);
    k.sweep(
      wrist,
      ivory,
      [
        [0, 0, 0.009, 0.033],
        [-s * 0.026, 0.072, 0.089, 0.019],
        [-s * 0.079, 0.068, 0.14, 0.001],
      ],
      0,
      7,
    );
  }
}

// Curved upper mandible and a separate hooked tip instead of a cone.
function beak(k: Kit, upper: number, tip: number, scale: number) {
  const r = scale;
  k.sweep(
    "head",
    upper,
    [
      [0, 0.039, 0.095, 0.072 * r, 0.062 * r],
      [0, 0.03, 0.181 * r, 0.069 * r, 0.059 * r],
      [0, 0.007, 0.258 * r, 0.056 * r, 0.047 * r],
      [0, -0.013, 0.299 * r, 0.036 * r, 0.031 * r],
    ],
    0,
    11,
  );
  k.sweep(
    "head",
    tip,
    [
      [0, 0.002, 0.26 * r, 0.046 * r, 0.038 * r],
      [0, -0.012, 0.294 * r, 0.038 * r, 0.032 * r],
      [0, -0.046, 0.314 * r, 0.023 * r, 0.024 * r],
      [0, -0.104, 0.302 * r, 0.001],
    ],
    0,
    10,
  );
  recut(k, "jaw");
  k.sweep(
    "jaw",
    tip,
    [
      [0, -0.006, 0, 0.058 * r, 0.041 * r],
      [0, -0.036, 0.099 * r, 0.057 * r, 0.032 * r],
      [0, -0.033, 0.191 * r, 0.041 * r, 0.017 * r],
      [0, -0.029, 0.221 * r, 0.005],
    ],
    0,
    9,
  );
  if (k.close)
    for (const s of sides)
      k.put(
        "head",
        "ball",
        ink,
        [0.021, 0.017, 0.051],
        [0.054 * s, 0.052, 0.205 * r],
        [0.34, s * -0.21, 0],
      );
}

function bird(k: Kit, l: Look) {
  recut(k, "body");
  recut(k, "neck");
  k.sweep(
    "body",
    l.c,
    [
      [0, 0, -0.38, 0.044, 0.051],
      [0, 0.027, -0.248, 0.157, 0.121],
      [0, 0.036, -0.087, 0.203, 0.182],
      [0, 0.029, 0.088, 0.253, 0.223],
      [0, 0.044, 0.232, 0.201, 0.227],
      [0, 0.114, 0.352, 0.099, 0.123],
      [0, 0.143, 0.386, 0.043, 0.063],
    ],
    0,
    14,
  );
  k.sweep(
    "neck",
    l.bald ? 0xb55e50 : l.c,
    [
      [0, -0.109, 0.011, 0.118, 0.124],
      [0, 0.046, -0.031, l.bald ? 0.076 : 0.131],
      [0, 0.185, 0.021, 0.082],
      [0, 0.254, 0.073, 0.093],
    ],
    0,
    10,
  );
  if (l.bat) bat(k, l);
  else {
    recut(k, "head");
    const face = l.face ? 0xd4bcae : l.bald ? 0xc67c60 : l.c;
    k.sweep(
      "head",
      face,
      [
        [0, 0.051, -0.135, 0.041],
        [0, 0.068, -0.053, 0.131, 0.126],
        [0, 0.046, 0.039, 0.145, 0.137],
        [0, 0.034, 0.097, 0.116, 0.097],
        [0, 0.003, 0.16, 0.057, 0.037],
      ],
      0,
      13,
    );
    if (!l.face) beak(k, l.fire ? l.b : 0xc99d71, l.fire ? 0xd5571b : 0x372829, 1);
    else
      k.sweep(
        "head",
        face,
        [
          [0, 0.111, 0.091, 0.023],
          [0, 0.049, 0.127, 0.019],
          [0, 0.019, 0.166, 0.026, 0.022],
          [0, 0.003, 0.157, 0.012],
        ],
        0,
        8,
      );
    for (const s of sides) {
      eye(k, s, 0.089, 0.073, 0.111, l.g);
      k.sweep(
        "head",
        l.bald ? 0x7d3730 : l.b,
        [
          [0.031 * s, 0.082, 0.134, 0.013],
          [0.086 * s, 0.109, 0.109, 0.022],
          [0.153 * s, 0.118, 0.034, 0.017],
          [0.18 * s, 0.145, -0.014, 0.001],
        ],
        1,
        7,
      );
      if (l.face || l.fire) {
        const j = k.j("plume" + suffix(s), "head", 0.068 * s, 0.127, 0.004, [0, 0, 0], "plumes");
        for (let i = 0; i < 5; i++) {
          const h = (l.fire ? 0.334 : 0.241) - i * 0.094;
          k.sweep(
            j,
            i % 2 ? l.b : l.c,
            [
              [0, -0.02, -0.037, 0.062, 0.033],
              [0.067 * s, 0.38 * h, -0.078, 0.069, 0.051],
              [0.125 * s, 0.78 * h, -0.183, 0.062, 0.029],
              [0.166 * s, h, -0.278 - 0.024 * i, 0.002],
            ],
            1,
            7,
          );
          if (k.close)
            k.sweep(
              j,
              l.g,
              [
                [0.041 * s, 0.32 * h, -0.026, 0.002],
                [0.117 * s, 0.69 * h, -0.126, 0.009],
                [0.157 * s, h, -0.269 - 0.024 * i, 0.001],
              ],
              1,
              5,
              0,
              !!l.fire,
            );
        }
      }
    }
    if (l.bald)
      for (let i = 0; i < 15; i++) {
        const x = Math.sin((i * 2 * Math.PI) / 15),
          z = Math.cos((i * 2 * Math.PI) / 15);
        k.sweep(
          "neck",
          i % 2 ? l.b : 0xae8a69,
          [
            [0.046 * x, 0.126, 0.036 * z, 0.039],
            [0.126 * x, 0.081, 0.147 * z, 0.064],
            [0.218 * x, -0.006, 0.23 * z, 0.049],
            [0.284 * x, -0.072, 0.219 * z, 0.001],
          ],
          0,
          6,
        );
      }
    recut(k, "tail0");
    for (let i = -4; i <= 4; i++) {
      const h = (l.fire ? 1.32 : l.face ? 0.673 : 0.54) * (1 - 0.115 * Math.abs(i));
      const x = 0.079 * i;
      k.sweep(
        "tail0",
        i % 2 ? l.c : l.b,
        [
          [x * 0.053, 0.026, 0, 0.033, 0.016],
          [x * 0.32, 0.028, -0.26 * h, 0.067, 0.019],
          [x * 0.79, -0.019, -0.71 * h, 0.082, 0.023],
          [x, -0.068, -0.949 * h, 0.051, 0.014],
          [x * 1.02, l.fire ? 0.07 : -0.098, -h, 0.002],
        ],
        0,
        7,
      );
      if (l.fire || k.close)
        k.sweep(
          "tail0",
          l.g,
          [
            [x * 0.45, 0.03, -0.36 * h, 0.002],
            [x * 0.8, 0.001, -0.71 * h, 0.026, 0.008],
            [x * 0.98, -0.044, -0.94 * h, 0.012],
            [x * 1.01, l.fire ? 0.083 : -0.083, -h, 0.001],
          ],
          0,
          5,
          0,
          !!l.fire,
        );
    }
  }
  for (const s of sides) {
    const shin = "shin" + suffix(s);
    recut(k, shin);
    const foot = l.bat ? 0x5a3c38 : 0xb48348;
    k.sweep(
      shin,
      foot,
      [
        [0, 0.038, 0, 0.021],
        [0, 0, 0, 0.041],
        [0, -0.115, 0.018, 0.028],
        [0, -0.143, 0.036, 0.047, 0.053],
      ],
      0,
      8,
    );
    for (let i = -1; i <= 2; i++) {
      const x = i === 2 ? 0 : i * 0.049,
        d = i === 2 ? -1 : 1;
      k.sweep(
        shin,
        foot,
        [
          [0, -0.119, 0.026, 0.031],
          [x * 0.68, -0.142, 0.035 + 0.044 * d, 0.027],
          [x, -0.152, 0.035 + 0.1 * d, 0.02],
        ],
        0,
        7,
      );
      k.sweep(
        shin,
        l.bat ? ivory : ink,
        [
          [x, -0.146, 0.035 + 0.089 * d, 0.023],
          [x * 1.19, -0.174, 0.035 + 0.129 * d, 0.017],
          [x * 1.23, -0.223, 0.035 + 0.118 * d, 0.012],
          [x * 1.24, -0.243, 0.035 + 0.083 * d, 0.002],
        ],
        0,
        6,
      );
    }
    for (let i = 0; i < (k.close ? 11 : 4); i++) {
      const f = i * 0.287,
        x = s * (0.03 + 0.17 * Math.sin(f)),
        z = 0.301 - 0.093 * (1 - Math.cos(f));
      k.sweep(
        "body",
        i % 2 ? l.b : l.c,
        [
          [x * 0.75, 0.112, z - 0.05, 0.049],
          [x, 0.03, z + 0.032, 0.068, 0.036],
          [x * 0.93, -0.093, z + 0.048, 0.05, 0.035],
          [x * 0.92, -0.19 - 0.029 * Math.sin(i * 9), z - 0.053, 0.002],
        ],
        0,
        6,
      );
    }
  }
}

// The cave dragon's upper skull is sealed by a single plate. Sensory barbels
// hang below the lip and three pairs of mobile gills open ahead of the breath.
function dragon(k: Kit, l: Look) {
  const blind = k.species === "dracoCego",
    dark = blind ? 0x483331 : 0x4a1c23;
  const edge = blind ? 0xffdcbd : 0xea9e58;
  recut(k, "body");
  k.sweep(
    "body",
    l.c,
    [
      [0, 0.025, -0.703, 0.132, 0.144],
      [0, 0, -0.493, 0.26, 0.251],
      [0, 0.033, -0.238, 0.26, 0.232],
      [0, 0.025, -0.027, 0.277, 0.281],
      [0, 0.021, 0.193, 0.35, 0.334],
      [0, 0.032, 0.392, 0.327, 0.338],
      [0, 0.112, 0.534, 0.23, 0.239],
      [0, 0.142, 0.621, 0.13, 0.174],
    ],
    0,
    16,
  );
  k.sweep(
    "body",
    l.b,
    [
      [0, -0.163, -0.473, 0.143, 0.073],
      [0, -0.155, -0.149, 0.177, 0.087],
      [0, -0.206, 0.123, 0.209, 0.136],
      [0, -0.202, 0.358, 0.213, 0.115],
      [0, -0.077, 0.537, 0.132, 0.097],
    ],
    0,
    12,
  );
  for (let i = 0; i < 8; i++) {
    const z = 0.496 - 0.142 * i,
      y = 0.338 - 0.015 * Math.abs(i - 2),
      h = (blind ? 0.138 : 0.314) - 0.011 * Math.abs(i - 2);
    k.sweep(
      "body",
      i % 2 ? dark : l.b,
      [
        [0, y - 0.127, z, 0.066, 0.101],
        [0, y + 0.014, z - 0.031, 0.066, 0.082],
        [0, y + 0.66 * h, z - 0.095, 0.028, 0.053],
        [0, y + h, z - 0.203, 0.002],
      ],
      0,
      7,
      0.087,
    );
  }
  recut(k, "head").rot[0] = -0.234;
  if (blind) {
    // Short, folded wing tips and a forward, ground-hunting posture.
    k.plan.find((p) => p.name === "neck0")!.rot[0] = 0.835;
    for (const s of sides) {
      k.plan.find((p) => p.name === "wing0" + suffix(s))!.rot[1] = s * 0.54;
      k.plan.find((p) => p.name === "tip0" + suffix(s))!.rot[2] = -s * 0.271;
    }
  }
  recut(k, "jaw");
  k.sweep(
    "head",
    l.c,
    [
      [0, 0.076, -0.159, 0.069, 0.069],
      [0, 0.046, -0.051, 0.209, 0.176],
      [0, 0.035, 0.067, 0.203, 0.161],
      [0, 0.041, 0.172, 0.17, 0.132],
      [0, 0.018, 0.283, 0.117, 0.088],
      [0, 0.014, 0.405, 0.136, 0.097],
      [0, 0.02, 0.488, 0.099, 0.051],
    ],
    0,
    14,
  );
  k.sweep(
    "head",
    blind ? l.b : dark,
    [
      [0, 0.106, -0.143, 0.058, 0.049],
      [0, 0.163, 0.011, 0.146, 0.084],
      [0, 0.159, 0.126, 0.123, 0.061],
      [0, 0.119, 0.229, 0.071, 0.046],
      [0, 0.077, 0.33, 0.028, 0.014],
      [0, 0.068, 0.391, 0.005],
    ],
    0,
    10,
    0.074,
  );
  k.sweep(
    "jaw",
    dark,
    [
      [0, 0.014, -0.041, 0.092, 0.051],
      [0, -0.023, 0.081, 0.144, 0.073],
      [0, -0.033, 0.207, 0.121, 0.057],
      [0, -0.029, 0.351, 0.129, 0.059],
      [0, -0.011, 0.434, 0.068, 0.026],
    ],
    0,
    12,
  );
  k.sweep(
    "jaw",
    l.g,
    [
      [0, 0.03, 0.035, 0.076, 0.013],
      [0, 0.021, 0.143, 0.092, 0.021],
      [0, 0.018, 0.272, 0.081, 0.014],
      [0, 0.016, 0.369, 0.036, 0.009],
    ],
    0,
    9,
    0,
    true,
  );
  for (const s of sides) {
    if (!blind) eye(k, s, 0.151, 0.089, 0.155, l.g);
    const brow = blind ? edge : l.b;
    k.sweep(
      "head",
      brow,
      [
        [0.055 * s, 0.086, 0.267, 0.011],
        [0.118 * s, 0.132, 0.158, 0.051, 0.036],
        [0.171 * s, 0.135, 0.043, 0.052, 0.069],
        [0.226 * s, 0.142, -0.08, 0.041, 0.053],
        [0.313 * s, 0.23, -0.211, 0.001],
      ],
      1,
      9,
      0.067,
    );
    k.sweep(
      "head",
      dark,
      [
        [0.109 * s, 0.123, 0.035, 0.082],
        [0.167 * s, 0.196, -0.114, 0.081],
        [0.24 * s, 0.253, -0.231, 0.058],
        [0.294 * s, blind ? 0.224 : 0.32, -0.386, 0.033],
        [0.297 * s, blind ? 0.166 : 0.461, -0.537, 0.001],
      ],
      0,
      9,
      0.12,
    );
    k.sweep(
      "head",
      l.b,
      [
        [0.121 * s, 0.047, 0.068, 0.052],
        [0.207 * s, 0.012, -0.007, 0.059],
        [0.282 * s, -0.009, -0.157, 0.049],
        [0.316 * s, -0.052, -0.269, 0.001],
      ],
      1,
      8,
    );
    if (blind) {
      for (let i = 0; i < 3; i++) {
        const z = 0.172 - 0.049 * i;
        k.sweep(
          "head",
          i === 1 ? dark : brow,
          [
            [0.093 * s, 0.109, z + 0.021, 0.009],
            [0.169 * s, 0.087, z, 0.019],
            [0.192 * s, 0.055, z - 0.02, 0.014],
            [0.2 * s, 0.005, z - 0.049, 0.004],
          ],
          2,
          6,
        );
      }
      const whisker = k.j(
        "barbel" + suffix(s),
        "head",
        0.093 * s,
        -0.008,
        0.394,
        [0, 0, 0],
        "barbels",
      );
      k.sweep(
        whisker,
        l.b,
        [
          [0, 0, 0, 0.036],
          [0.073 * s, 0.01, 0.032, 0.026],
          [0.181 * s, -0.034, 0.008, 0.016],
          [0.267 * s, -0.135, -0.046, 0.012],
          [0.304 * s, -0.152, -0.132, 0.009],
          [0.291 * s, -0.14, -0.193, 0.002],
        ],
        0,
        8,
      );
      k.shine(whisker, "gem", l.g, [0.035, 0.03, 0.066], [0.297 * s, -0.151, -0.159]);
    }
    k.sweep(
      "head",
      dark,
      [
        [0.037 * s, 0.041, 0.347, 0.013],
        [0.067 * s, 0.084, 0.399, 0.04, 0.034],
        [0.072 * s, 0.073, 0.456, 0.028, 0.02],
      ],
      0,
      8,
    );
    k.sweep(
      "head",
      0x160e11,
      [
        [0.059 * s, 0.085, 0.438, 0.008],
        [0.073 * s, 0.094, 0.451, 0.014],
        [0.087 * s, 0.087, 0.463, 0.007],
      ],
      1,
      7,
    );
    if (blind) {
      k.sweep(
        "jaw",
        l.g,
        [
          [0.074 * s, 0.009, 0.096, 0.004],
          [0.127 * s, 0.019, 0.135, 0.007],
          [0.109 * s, 0.011, 0.194, 0.006],
          [0.086 * s, 0.002, 0.263, 0.002],
        ],
        1,
        6,
        0,
        true,
      );
    } else k.shine("head", "ball", l.g, [0.019, 0.011, 0.027], [0.073 * s, 0.101, 0.445]);
    for (let i = 0; i < (k.close ? 7 : 3); i++) {
      const z = 0.442 - i * 0.046,
        x = s * (0.105 - 0.005 * Math.sin(i) + Math.max(0, 4 - i) * -0.006);
      const h = i === 1 ? 0.159 : 0.072 + 0.02 * Math.cos(i * 3);
      k.sweep(
        "head",
        ivory,
        [
          [x, -0.026, z, 0.026],
          [x * 1.02, -0.067, z + 0.004, 0.021],
          [x * 0.996, -h, z - 0.018, 0.002],
        ],
        0,
        7,
      );
      if (k.close)
        k.sweep(
          "jaw",
          edge,
          [
            [x * 0.92, 0.001, z - 0.053, 0.018],
            [x * 0.93, 0.027, z - 0.061, 0.014],
            [x * 0.97, 0.061, z - 0.079, 0.002],
          ],
          0,
          6,
        );
    }
    for (let i = 0; i < 3; i++) {
      const r = 0.156 - 0.017 * i;
      const gill = k.j(
        "gill" + i + suffix(s),
        "neck" + (i + 1),
        r * s,
        0.128,
        0.006,
        [0, 0, 0],
        "gills",
      );
      const h = blind ? 0.239 : 0.133;
      k.sweep(
        gill,
        blind ? 0x9d5041 : dark,
        [
          [0, -0.084, 0, 0.073, 0.034],
          [0.09 * s, -0.037, -0.028, 0.117, 0.042],
          [s * h * 0.73, 0.01, -0.127, 0.092, 0.028],
          [s * h, 0.082, -0.243, 0.004],
        ],
        1,
        9,
      );
      k.sweep(
        gill,
        edge,
        [
          [0, 0.057, 0.022, 0.025],
          [0.109 * s, 0.075, -0.037, 0.024],
          [s * h * 0.86, 0.089, -0.165, 0.014],
          [s * h * 1.04, 0.116, -0.285, 0.001],
        ],
        1,
        7,
      );
      if (k.close)
        k.sweep(
          gill,
          l.g,
          [
            [0, -0.013, 0.028, 0.005],
            [0.089 * s, -0.028, 0.013, 0.01],
            [s * h * 0.71, -0.004, -0.093, 0.008],
            [s * h * 0.91, 0.059, -0.193, 0.001],
          ],
          1,
          5,
          0,
          true,
        );
    }
    for (let i = 0; i < (k.close ? 9 : 5); i++) {
      const z = 0.423 - i * (k.close ? 0.109 : 0.186);
      const r = 0.308 - 0.074 * Math.max(0, 0.189 - z);
      k.sweep(
        "body",
        i % 3 === 0 ? dark : l.c,
        [
          [s * r * 0.59, 0.156, z + 0.093, 0.106, 0.072],
          [s * r, 0.122, z, 0.129, 0.067],
          [s * r * 1.116, 0.102, z - 0.101, 0.104, 0.047],
          [s * r * 1.127, 0.056, z - 0.209, 0.001],
        ],
        1,
        7,
        0.109,
      );
    }
    for (const leg of ["F", "B"]) {
      const shin = "shin" + leg + suffix(s);
      recut(k, shin);
      k.sweep(
        shin,
        l.c,
        [
          [0, 0.067, 0, 0.055],
          [0, -0.023, -0.031, 0.106, 0.112],
          [0, -0.196, -0.013, 0.067, 0.076],
          [0, -0.297, 0.025, 0.074, 0.081],
          [0, -0.341, 0.096, 0.108, 0.06],
        ],
        0,
        10,
      );
      for (let toe = -1; toe <= 1; toe++) {
        const x = 0.073 * toe;
        k.sweep(
          shin,
          dark,
          [
            [x * 0.56, -0.311, 0.017, 0.063],
            [x, -0.339, 0.118, 0.059],
            [x * 1.12, -0.352, 0.182, 0.042],
          ],
          0,
          8,
        );
        k.sweep(
          shin,
          brow,
          [
            [x, -0.347, 0.141, 0.036],
            [x * 1.18, -0.337, 0.211, 0.026],
            [x * 1.38, -0.382, 0.266, 0.001],
          ],
          0,
          7,
        );
      }
    }
  }
  for (let i = 0; i < 7; i++) {
    const j = "tail" + i,
      w = 0.203 - 0.02 * i;
    recut(k, j);
    k.sweep(
      j,
      l.c,
      [
        [0, 0, 0.064, w * 0.83],
        [0, 0, 0, w * 1.02],
        [0, 0, -0.167, w - 0.006],
        [0, 0, -0.294, i === 6 ? 0.006 : w - 0.023],
      ],
      0,
      11,
    );
    k.sweep(
      j,
      l.b,
      [
        [0, w * 0.58, 0.01, 0.043, 0.071],
        [0, w * 1.13, -0.053, 0.036, 0.073],
        [0, w * 1.33, -0.14, 0.022, 0.049],
        [0, w * 1.57, -0.217, 0.001],
      ],
      0,
      7,
    );
  }
  for (const s of sides)
    k.sweep(
      "tail6",
      dark,
      [
        [0, 0, 0, 0.053],
        [s * 0.067, 0, -0.089, 0.073, 0.048],
        [s * 0.106, 0.045, -0.181, 0.042, 0.035],
        [s * 0.121, 0.107, -0.32, 0.001],
      ],
      0,
      8,
    );
}

function salamander(k: Kit, l: Look) {
  recut(k, "head");
  recut(k, "jaw");
  recut(k, "body");
  k.sweep(
    "body",
    l.c,
    [
      [0, 0.038, -0.654, 0.09, 0.1],
      [0, 0.028, -0.436, 0.202, 0.17],
      [0, 0.06, -0.173, 0.228, 0.192],
      [0, 0.059, 0.13, 0.249, 0.21],
      [0, 0.062, 0.379, 0.22, 0.184],
      [0, 0.082, 0.56, 0.17, 0.134],
    ],
    0,
    13,
  );
  k.sweep(
    "head",
    l.b,
    [
      [0, 0.024, -0.143, 0.102, 0.094],
      [0, 0.034, 0.017, 0.252, 0.114],
      [0, 0.032, 0.153, 0.274, 0.12],
      [0, 0.006, 0.284, 0.186, 0.079],
      [0, 0.002, 0.334, 0.105, 0.053],
    ],
    0,
    14,
  );
  k.sweep(
    "jaw",
    l.c,
    [
      [0, 0.022, -0.095, 0.151, 0.067],
      [0, -0.027, 0.023, 0.238, 0.076],
      [0, -0.026, 0.161, 0.197, 0.061],
      [0, -0.011, 0.242, 0.126, 0.021],
    ],
    0,
    12,
  );
  for (const s of sides) {
    k.put("head", "ball", l.c, [0.185, 0.144, 0.208], [0.168 * s, 0.092, 0.134]);
    eye(k, s, 0.182, 0.117, 0.213, l.g);
    k.sweep(
      "head",
      l.g,
      [
        [0.206 * s, 0.019, 0.048, 0.005],
        [0.255 * s, 0.002, 0.137, 0.015],
        [0.216 * s, -0.009, 0.242, 0.009],
        [0.115 * s, -0.027, 0.302, 0.003],
      ],
      1,
      6,
      0,
      true,
    );
    const gill = k.j("gill" + suffix(s), "head", 0.172 * s, 0.051, 0.01, [0, 0, 0], "gills");
    for (let i = 0; i < 3; i++) {
      const h = 0.181 - i * 0.128;
      k.sweep(
        gill,
        0xaf2818,
        [
          [0, 0, 0, 0.034],
          [s * 0.116, h * 0.54, -0.051, 0.034],
          [s * 0.264, h, -0.128, 0.021],
          [s * 0.312, h * 1.21, -0.211, 0.001],
        ],
        1,
        7,
      );
      if (k.close)
        for (let j = 0; j < 5; j++) {
          const a = 0.31 + j * 0.126;
          k.sweep(
            gill,
            j % 2 ? l.c : l.g,
            [
              [s * 0.249 * a, h * a, -0.116 * a, 0.011],
              [s * 0.279 * a, h * a + 0.029, -0.141 * a, 0.011],
              [s * 0.359 * a, h * a + 0.067, -0.167 * a, 0.002],
            ],
            2,
            5,
            0,
            j % 2 === 0,
          );
        }
    }
    for (let i = 0; i < 9; i++) {
      const z = 0.424 - i * 0.111,
        y = 0.087 + 0.053 * Math.cos(i * 3.05),
        x = s * (0.226 + 0.029 * Math.sin(z * 5));
      k.sweep(
        "body",
        l.b,
        [
          [s * 0.105, 0.191, z + 0.06, 0.029],
          [x * 0.91, y + 0.06, z + 0.01, 0.057],
          [x, y - 0.017, z - 0.063, 0.046],
          [x * 0.92, y - 0.09, z - 0.148, 0.004],
        ],
        2,
        6,
      );
      if (k.close)
        k.shine(
          "body",
          "gem",
          l.g,
          [0.025, 0.072, 0.047],
          [x * 1.116, y, z - 0.055],
          [0.257, 0, 0.3 * s],
        );
    }
  }
  for (let i = 0; i < 5; i++) {
    const j = "tail" + i,
      r = 0.135 - 0.021 * i;
    recut(k, j);
    k.sweep(
      j,
      l.c,
      [
        [0, 0, 0.061, r * 0.83],
        [0, 0, 0, r, r * 1.31],
        [0, 0, -0.284, r * 0.78, r * 1.22],
        [0, 0, -0.395, i === 4 ? 0.001 : r * 0.85],
      ],
      0,
      10,
    );
    k.sweep(
      j,
      l.b,
      [
        [0, r * 0.7, 0.044, 0.017, 0.059],
        [0, r * 1.6, -0.106, 0.031, 0.149],
        [0, r * 1.71, -0.273, 0.018, 0.109],
        [0, r * 1.57, -0.413, 0.002],
      ],
      0,
      7,
    );
    k.sweep(
      j,
      l.g,
      [
        [0, r * 1.73, -0.001, 0.004],
        [0, r * 2.05, -0.119, 0.017, 0.058],
        [0, r * 2.1, -0.25, 0.013, 0.056],
        [0, r * 1.63, -0.398, 0.002],
      ],
      0,
      6,
      0,
      true,
    );
  }
}

function beast(k: Kit, l: Look) {
  const id = k.species;
  const b = l.bulk ?? 1;
  const boar = id === "javali",
    bear = id === "urso",
    cat = id === "oncaLiquen" || l.sun;
  const ice = id === "loboGelo",
    demon = id === "loboDemon";

  const dark = ice ? 0x395675 : l.magma ? 0x3f2924 : demon ? 0x251222 : 0x382521;
  const head = k.plan.find((p) => p.name === "head")!;
  const neck = k.plan.find((p) => p.name === "neck")!;
  if (boar || bear) {
    // The boar carries its snout near the ground. A bear's neck sits
    // between massive shoulders and the skull projects beyond the chest.
    neck.pos[1] = boar ? 0.004 : 0.083;
    head.pos = [0, boar ? 0.004 : 0.108, boar ? 0.243 : 0.251];
    head.rot[0] = boar ? 0.267 : 0.122;
    const r = bear ? 0.387 : 0.327;
    k.sweep(
      "body",
      l.c,
      [
        [0, 0.047, -0.379, r * 0.6, r * 0.74],
        [0, 0.039, 0.017, r * 0.85, r * 0.93],
        [0, 0.104, 0.285, r, r * 1.016],
        [0, 0.052, 0.463, r * 0.904, r * 0.93],
        [0, 0.043, 0.608, r * 0.61, r * 0.65],
      ],
      0,
      14,
    );
  } else if (cat) {
    head.pos = [0, l.sun ? 0.187 : 0.124, 0.221];
    head.rot[0] = 0.137;
    neck.pos[1] = l.sun ? 0.12 : 0.081;
  } else if (!l.low && !l.beak) {
    head.rot[0] = 0.108;
    neck.pos[1] = ice ? 0.111 : 0.091;
    if (demon) head.pos[1] = 0.13;
  }
  if (!l.beak) mammalHead(k, l);
  // Thick hindquarters, narrower hock and the foreleg's projecting wrist.
  for (const s of sides) {
    for (const pair of ["F", "B"]) {
      const back = pair === "B",
        joint = "leg" + pair + suffix(s);
      recut(k, joint);
      const r = (back ? 0.142 : 0.113) * Math.sqrt(b) * (bear ? 1.36 : boar ? 1.14 : 1);
      const h = l.low ? 0.2 : 0.36;
      k.sweep(
        joint,
        l.c,
        [
          [0, 0.163, 0, r * 0.46, r * 0.56],
          [0, 0.046, 0, r, r * 1.29],
          [0, -0.28 * h, 0, r * 1.07, r * 1.24],
          [0, -0.56 * h, back ? 0.042 : -0.033, 0.858 * r, r],
          [0, -0.88 * h, 0, 0.615 * r, 0.633 * r],
          [0, -h - 0.032, 0, 0.452 * r, 0.487 * r],
        ],
        0,
        11,
      );
      // Flexed hock, metacarpal pad, dew claw and splayed digits on
      // their own pivot rather than a sphere stuck to a straight shin.
      if (!boar && !bear && !l.low && (!l.beak || back)) {
        const shin = "shin" + pair + suffix(s);
        recut(k, shin);
        const distal = back ? -0.083 : -0.012;
        k.sweep(
          shin,
          l.c,
          [
            [0, 0.069, 0.009, 0.047],
            [0, -0.016, 0.012, 0.071, 0.079],
            [0, -0.103, distal, 0.062, 0.065],
            [0, -0.198, distal * 0.73, 0.042, 0.048],
            [0, -0.264, -0.008, 0.049, 0.056],
            [0, -0.299, 0.028, 0.048, 0.041],
          ],
          0,
          10,
        );
        const foot = k.j("pad" + pair + suffix(s), shin, 0, -0.286, 0.019, [0, 0, 0], "paws");
        const shade = ice ? 0xc4d1de : cat ? 0xb47a42 : dark;
        k.sweep(
          foot,
          shade,
          [
            [0, 0.01, -0.071, 0.031],
            [0, -0.021, -0.017, 0.062, 0.059],
            [0, -0.027, 0.051, 0.081, 0.054],
            [0, -0.038, 0.097, 0.063, 0.035],
          ],
          0,
          10,
        );
        for (let i = 0; i < 4; i++) {
          const x = 0.044 * (i - 1.5),
            z = 0.122 - 0.011 * Math.abs(i - 1.5);
          k.sweep(
            foot,
            shade,
            [
              [x * 0.57, -0.022, 0.019, 0.031],
              [x, -0.036, 0.077, 0.029, 0.038],
              [x * 1.06, -0.056, z, 0.025, 0.026],
              [x * 1.09, -0.069, z + 0.013, 0.011],
            ],
            0,
            7,
          );
          k.sweep(
            foot,
            0x231f1d,
            [
              [x, -0.049, z - 0.007, 0.012],
              [x * 1.07, -0.049, z + 0.019, 0.009],
              [x * 1.13, -0.071, z + (cat ? 0.031 : 0.046), 0.001],
            ],
            0,
            5,
          );
        }
      }
      coat(k, joint, 75, bear ? 0.079 : 0.054, 0.014, 0.78);
    }
    if (bear || boar) {
      const j = "shinB" + suffix(s);
      recut(k, j);
      k.sweep(
        j,
        l.c,
        [
          [0, 0.041, 0, 0.091],
          [0, -0.063, -0.029, bear ? 0.126 : 0.087],
          [0, -0.241, 0.019, bear ? 0.098 : 0.061],
          [0, -0.311, 0.061, 0.079],
        ],
        0,
        10,
      );
      for (let i = 0; i < (bear ? 4 : 2); i++) {
        const x = bear ? (i - 1.5) * 0.059 : (i - 0.5) * 0.09;
        k.sweep(
          j,
          bear ? l.c : ink,
          [
            [x * 0.449, -0.254, 0.027, 0.061],
            [x, -0.318, 0.066, 0.055],
            [x, -0.339, 0.137, 0.039],
            [x, -0.344, 0.169, 0.011],
          ],
          0,
          7,
        );
      }
    }
    if (boar || bear || l.beak) {
      const arm = "shinF" + suffix(s);
      recut(k, arm);
      const tone = l.beak ? 0xd7913b : l.c;
      k.sweep(
        arm,
        tone,
        [
          [0, 0.066, 0, 0.058],
          [0, 0, 0, 0.097, 0.091],
          [0, -0.149, -0.031, bear ? 0.14 : 0.084, bear ? 0.154 : 0.091],
          [0, -0.26, 0.018, bear ? 0.119 : 0.069, bear ? 0.121 : 0.074],
          [0, -0.309, 0.064, 0.093, 0.078],
        ],
        0,
        10,
      );
      for (let i = 0; i < (boar ? 2 : 4); i++) {
        const x = boar ? 0.046 * (2 * i - 1) : 0.059 * (i - 1.5);
        k.sweep(
          arm,
          boar ? ink : tone,
          [
            [x * 0.48, -0.238, 0.023, 0.065],
            [x, -0.287, 0.086, 0.053],
            [x, -0.328, 0.131, 0.047, 0.056],
            [x, -0.35, 0.179, 0.014],
          ],
          0,
          8,
        );
        if (!boar)
          k.sweep(
            arm,
            bear ? ivory : ink,
            [
              [x, -0.314, 0.112, 0.027],
              [x, -0.302, 0.173, 0.022],
              [x, -0.332, 0.217, 0.013],
              [x, -0.371, 0.218, 0.002],
            ],
            0,
            6,
          );
      }
    }
  }
  if (l.beak) {
    recut(k, "head");
    k.sweep(
      "head",
      l.b,
      [
        [0, 0.056, -0.182, 0.071, 0.066],
        [0, 0.053, -0.031, 0.177, 0.152],
        [0, 0.046, 0.103, 0.147, 0.129],
        [0, 0.031, 0.196, 0.096, 0.075],
      ],
      0,
      14,
    );
    beak(k, 0xf2b44f, 0x854326, 1.32);
    for (const s of sides) {
      eye(k, s, 0.106, 0.086, 0.145, l.g);
      const plume = k.j("plume" + suffix(s), "head", 0.068 * s, 0.093, -0.04, [0, 0, 0], "plumes");
      for (let i = 0; i < 5; i++) {
        const y = 0.209 - 0.071 * i;
        k.sweep(
          plume,
          i % 2 ? l.b : 0xe9cfac,
          [
            [0, 0, 0.067, 0.057],
            [0.073 * s, y * 0.43, -0.042, 0.046, 0.059],
            [0.109 * s, y * 0.83, -0.192, 0.049, 0.028],
            [0.123 * s, y, -0.326, 0.002],
          ],
          1,
          7,
        );
      }
      k.sweep(
        "head",
        dark,
        [
          [0.031 * s, 0.093, 0.182, 0.007],
          [0.102 * s, 0.125, 0.13, 0.025],
          [0.153 * s, 0.127, 0.041, 0.017],
          [0.212 * s, 0.187, -0.068, 0.002],
        ],
        1,
        7,
      );
    }
  } else if (id === "tatuLaje") {
    for (const s of sides) {
      for (let n = 0; n < 5; n++) {
        const z = 0.341 - 0.152 * n;
        k.sweep(
          "body",
          n % 2 ? 0x64788a : 0x475161,
          [
            [s * 0.234, 0.173, z, 0.048],
            [s * 0.334, 0.122, z, 0.093, 0.069],
            [s * 0.39, -0.012, z, 0.084, 0.047],
            [s * 0.41, -0.133, z - 0.037, 0.004],
          ],
          2,
          7,
          0.053,
        );
      }
      k.sweep(
        "head",
        0x697884,
        [
          [s * 0.029, 0.098, 0.207, 0.021],
          [s * 0.074, 0.158, 0.126, 0.067, 0.048],
          [s * 0.113, 0.161, 0.031, 0.064, 0.042],
          [s * 0.154, 0.151, -0.08, 0.002],
        ],
        0,
        8,
      );
      if (k.close)
        k.sweep(
          "head",
          0xd6c297,
          [
            [0.04 * s, 0.121, 0.203, 0.002],
            [0.081 * s, 0.188, 0.101, 0.013],
            [0.134 * s, 0.173, -0.011, 0.003],
          ],
          0,
          5,
        );
    }
  } else {
    // Flexible ears with a dark recess and a contrasting fur margin.
    // Retain the kit's muzzle, whiskers and fangs for all canids.
    for (const s of sides) {
      if (!bear && !boar && id !== "oncaLiquen") {
        const ear = k.j("ear" + suffix(s), "head", s * 0.095, 0.128, -0.013, [0, 0, 0], "listen");
        const h = l.sun ? 0.123 : ice ? 0.254 : 0.212;
        k.sweep(
          ear,
          l.c,
          [
            [0, -0.033, 0, 0.078, 0.059],
            [s * 0.033, h * 0.43, -0.033, 0.082, 0.048],
            [s * 0.062, h * 0.81, -0.052, 0.039, 0.028],
            [s * 0.061, h, -0.048, 0.002],
          ],
          0,
          9,
        );
        k.sweep(
          ear,
          dark,
          [
            [s * 0.01, 0.017, 0.039, 0.026, 0.011],
            [s * 0.041, h * 0.39, 0.019, 0.052, 0.014],
            [s * 0.063, h * 0.81, -0.021, 0.002],
          ],
          0,
          7,
        );
      }
      if (cat) {
        if (id === "oncaLiquen") {
          // Pigment follows the animal's own fur instead of floating rings.
          for (const joint of k.plan) {
            if (joint.name !== "body" && !joint.name.startsWith("leg")) continue;
            for (const g of joint.solid) {
              const p = g.getAttribute("position"),
                c = g.getAttribute("color");
              for (let i = 0; i < p.count; i++) {
                const x = p.getX(i),
                  y = p.getY(i),
                  z = p.getZ(i);
                if (s * x < 0.035 || y > 0.224) continue;
                const wave =
                  Math.cos(z * 47 + Math.sin(y * 23)) * Math.sin(y * 33 + Math.cos(x * 41));
                if (wave > 0.31 && wave < 0.91)
                  c.setXYZ(i, c.getX(i) * 0.127, c.getY(i) * 0.103, c.getZ(i) * 0.138);
              }
            }
          }
        }
      } else if (boar) {
        // Splintered bark following the ribs and two lower tusks.
        for (let i = 0; i < 6; i++) {
          const z = 0.413 - 0.157 * i,
            r = 0.274 + 0.021 * Math.sin(i * 1.47);
          k.sweep(
            "body",
            i % 2 ? 0x795337 : 0x493326,
            [
              [s * 0.05, 0.199, z, 0.089],
              [s * 0.217, 0.289, z - 0.031, 0.114, 0.063],
              [s * r, 0.208, z - 0.146, 0.106, 0.067],
              [s * (r + 0.065), 0.023, z - 0.223, 0.072, 0.037],
              [s * r, -0.107, z - 0.292, 0.003],
            ],
            2,
            7,
            0.12,
          );
        }
        k.sweep(
          "jaw",
          ivory,
          [
            [s * 0.072, 0, 0.121, 0.051],
            [s * 0.119, 0.031, 0.185, 0.043],
            [s * 0.155, 0.089, 0.257, 0.029],
            [s * 0.182, 0.191, 0.231, 0.016],
            [s * 0.171, 0.226, 0.202, 0.002],
          ],
          0,
          9,
        );
      } else if (bear) {
        const stem = k.j(
          "sapling" + suffix(s),
          "body",
          s * 0.109,
          0.316,
          s * 0.129,
          [0, 0, 0],
          "saplings",
        );
        const h = s > 0 ? 0.54 : 0.337;
        k.sweep(
          stem,
          0x6f462c,
          [
            [0, -0.109, 0, 0.093],
            [0.05 * s, h * 0.31, -0.019, 0.049],
            [-0.021 * s, h * 0.69, -0.084, 0.029],
            [0.053 * s, h, -0.166, 0.002],
          ],
          0,
          7,
          0.114,
        );
        for (let i = 0; i < 7; i++) {
          const q = i % 2 ? 1 : -1,
            y = h * (0.18 + 0.105 * i),
            z = -0.024 - 0.016 * i;
          k.sweep(
            stem,
            i % 2 ? 0x88a448 : 0x527b34,
            [
              [0.032 * s, y, z, 0.008],
              [q * 0.113, y + 0.061, z - 0.026, 0.062, 0.021],
              [q * 0.207, y + 0.112, z - 0.102, 0.003],
            ],
            2,
            6,
          );
        }
      } else {
        const collar = k.j("ruff" + suffix(s), "neck", s * 0.116, 0.06, 0.037, [0, 0, 0], "ruffs");
        for (let i = 0; i < (k.close ? 8 : 4); i++) {
          const t = i / (k.close ? 7 : 3),
            h = 0.193 - 0.362 * t,
            len =
              (ice ? 0.29 : demon ? 0.255 : l.magma ? 0.22 : 0.165) *
              (0.93 + 0.16 * Math.cos(i * 4.95));
          const tint = ice ? 0xa2d6e5 : demon ? 0x882827 : l.magma ? 0x673326 : 0xa29481;
          k.sweep(
            collar,
            i % 2 ? tint : dark,
            [
              [0, h * 0.6, 0.063, 0.062],
              [s * 0.09, h * 0.71, 0.023, 0.071, 0.056],
              [s * len * 0.84, h * 0.96, -0.069, 0.053, 0.031],
              [s * len, h * 1.24 - 0.052, -0.206, 0.001],
            ],
            1,
            ice ? 5 : 7,
            ice ? 0.13 : 0.043,
          );
          if ((l.magma || demon || ice) && i % 2 === 0)
            k.sweep(
              collar,
              l.g,
              [
                [s * 0.032, h * 0.63, 0.113, 0.003],
                [s * 0.119, h * 0.768, 0.064, 0.016],
                [s * len * 0.917, h, -0.066, 0.01],
                [s * len, h * 1.24 - 0.052, -0.193, 0.001],
              ],
              1,
              5,
              0,
              true,
            );
        }
        if (demon)
          for (let i = 0; i < 3; i++)
            k.sweep(
              "head",
              0xd1a16f,
              [
                [s * 0.093, 0.017, 0.204 + i * 0.047, 0.023],
                [s * 0.089, -0.064, 0.202 + i * 0.047, 0.022],
                [s * 0.081, -0.114 - i * 0.023, 0.16 + i * 0.047, 0.002],
              ],
              0,
              7,
            );
        if (l.magma)
          for (let i = 0; i < 6; i++) {
            const z = 0.383 - 0.147 * i;
            k.sweep(
              "body",
              i % 2 ? 0x683c29 : 0x251915,
              [
                [s * 0.109, 0.162, z, 0.052],
                [s * 0.192, 0.246, z - 0.035, 0.086],
                [s * 0.269, 0.169, z - 0.146, 0.067],
                [s * 0.274, 0.047, z - 0.191, 0.002],
              ],
              2,
              6,
              0.134,
            );
          }
      }
    }
  }
  if (cat) {
    for (let i = 0; i < 3; i++) {
      const j = "tail" + i,
        len = 0.19 * (l.tail ?? 1) + 0.03,
        r = 0.049 - i * 0.008;
      recut(k, j);
      k.sweep(
        j,
        l.c,
        [
          [0, 0, 0.029, r * 0.81],
          [0, 0, -0.021, r],
          [0, 0, -len * 0.72, r * 0.93],
          [0, 0, -len - 0.019, r - 0.007],
        ],
        0,
        9,
      );
      if (!l.sun)
        k.sweep(
          j,
          l.b,
          [
            [0, 0, -len * 0.42, r * 1.06],
            [0, 0, -len * 0.61, r * 1.02],
          ],
          0,
          8,
        );
      if (i === 2)
        k.sweep(
          j,
          l.sun ? 0x965022 : l.b,
          [
            [0, 0, -len + 0.063, 0.031],
            [0, 0, -len - 0.008, 0.062, 0.071],
            [0, 0.021, -len - 0.098, 0.046, 0.055],
            [0, 0.083, -len - 0.178, 0.001],
          ],
          0,
          9,
        );
    }
  }
}

// Pigmentation follows the finger rays on the shared web. The rays use
// the web's own vertices and bone weights to stay attached in a deep fold.
function flightMembrane(k: Kit, l: Look) {
  for (const s of sides) {
    const wing = "wing0" + suffix(s),
      wrist = "tip0" + suffix(s);
    const elbow = k.plan.find((j) => j.name === "elbow0" + suffix(s))!;
    const h = l.bat ? 0.95 : 1.2;
    const web = elbow.solid.find((g) => g.userData.membrane)!;
    const pos = web.getAttribute("position"),
      color = web.getAttribute("color");
    const tint = new Color(
      l.bat
        ? k.species === "morcegoGruta"
          ? 0xa76a59
          : 0x942b40
        : k.species === "dracoCego"
          ? 0xaa6355
          : 0xdb6631,
    );
    const rows = k.close ? 8 : 4,
      cols = k.close ? 36 : 12;
    for (let i = 0; i < pos.count; i++) {
      const t = Math.floor(i / rows) / cols,
        u = (i % rows) / (rows - 1),
        v = Math.abs(Math.sin(t * Math.PI * 6));
      const q = (0.27 + 0.692 * v * u) * (1 - 0.22 * Math.cos((u * 17 + t * 31) * 2.74));
      color.setXYZ(
        i,
        color.getX(i) * 0.45 + tint.r * q,
        color.getY(i) * 0.45 + tint.g * q,
        color.getZ(i) * 0.45 + tint.b * q,
      );
      const fold = v * Math.pow(u, 1.58);
      pos.setY(i, pos.getY(i) + 0.082 * h * fold);
      pos.setZ(i, pos.getZ(i) + 0.101 * h * fold);
    }
    web.computeVertexNormals();
    if (!k.close) continue;
    // Clone only one strip along each finger, with the original blend weights.
    const rib = web.clone();
    const p = rib.getAttribute("position"),
      c = rib.getAttribute("color");
    const idx: number[] = [];
    for (let j = 6; j < cols; j += 6) {
      for (let i = 0; i < rows; i++) {
        const center = j * rows + i,
          r = 0.018 * h * (1 - (0.85 * i) / rows);
        const x = pos.getX(center),
          y = pos.getY(center),
          z = pos.getZ(center);
        for (const offset of [-1, 0, 1]) {
          const k = center + offset * rows;
          p.setXYZ(k, x + s * offset * r, y + (offset ? -0.005 : r), z);
          const shade = offset === 0 ? 0.89 : 0.28;
          c.setXYZ(k, shade * tint.r, shade * tint.g, shade * tint.b);
          for (const field of ["skinWeight", "skinIndex"]) {
            const a = rib.getAttribute(field);
            a.setXYZW(k, a.getX(center), a.getY(center), a.getZ(center), a.getW(center));
          }
          if (i > 0 && offset < 1) idx.push(k - 1, k, k + rows, k - 1, k + rows, k + rows - 1);
        }
      }
    }
    rib.setIndex(idx);
    rib.computeVertexNormals();
    elbow.solid.push(rib);
    k.sweep(
      wing,
      l.c,
      [
        [0, 0.012, 0.003, 0.083],
        [s * h * 0.317, 0.026, 0.013, 0.069, 0.108],
        [s * h * 0.613, 0.017, 0.017, 0.041, 0.066],
        [s * h, 0.003, 0.004, 0.032],
      ],
      1,
      9,
    );
    for (let i = 0; i < 3; i++) {
      const x = s * h * (0.083 + 0.12 * i);
      k.sweep(
        wrist,
        l.b,
        [
          [x - 0.039 * s, 0.012, -0.037, 0.014],
          [x, 0.056, 0.011, 0.021],
          [x + 0.011 * s, 0.081, 0.048, 0.01],
          [x + 0.003 * s, 0.091, 0.079, 0.002],
        ],
        0,
        7,
      );
    }
  }
}

function dragonSkin(k: Kit, l: Look) {
  const blind = k.species === "dracoCego";
  for (const s of sides) {
    // Scutes along the jaw and deep pits for the blind species.
    for (let i = 0; i < (k.close ? 9 : 4); i++) {
      const z = 0.395 - i * (k.close ? 0.039 : 0.08),
        x = s * (0.132 + 0.061 * Math.max(0, 1 - z / 0.314));
      k.sweep(
        "head",
        i % 2 ? l.b : l.c,
        [
          [x * 0.668, 0.047, z + 0.029, 0.021],
          [x * 0.967, 0.012, z, 0.03, 0.023],
          [x, -0.034, z - 0.019, 0.022, 0.017],
          [x * 0.931, -0.051, z - 0.042, 0.002],
        ],
        2,
        7,
      );
      if (blind && k.close)
        k.sweep(
          "head",
          0x4c2824,
          [
            [x * 0.918, 0.042, z, 0.006],
            [x, 0.026, z - 0.003, 0.009],
            [x * 0.978, 0.011, z - 0.018, 0.005],
          ],
          2,
          6,
        );
    }
    for (let n = 0; n < 4; n++) {
      const w = 0.191 - 0.0175 * n;
      const j = "neck" + n;
      for (let i = 0; i < (k.close ? 5 : 2); i++) {
        const y = 0.017 + i * (k.close ? 0.046 : 0.118);
        k.sweep(
          j,
          i % 2 ? l.c : l.b,
          [
            [0.77 * w * s, y - 0.038, w * 0.439, 0.026],
            [s * w, y, w * 0.336, 0.031, 0.026],
            [s * w * 1.12, y + 0.028, 0.001, 0.022, 0.017],
            [s * w * 1.18, y + 0.044, -w * 0.514, 0.003],
          ],
          1,
          6,
        );
      }
    }
    for (const leg of ["F", "B"]) {
      const joint = "leg" + leg + suffix(s),
        r = leg === "F" ? 0.122 : 0.161;
      k.sweep(
        joint,
        l.c,
        [
          [0, 0.065, -0.047, 0.106],
          [r * 0.61 * s, 0.014, 0.019, r * 0.707, r],
          [r * 0.774 * s, -0.116, 0.035, r * 0.743, r * 0.984],
          [r * 0.419 * s, -0.263, 0.021, 0.072, 0.063],
          [0, -0.349, 0.02, 0.046],
        ],
        0,
        9,
      );
      coat(k, joint, 99, 0.067, 0.023, 0.72, true);
    }
    if (blind) {
      const j = "barbel" + suffix(s);
      for (let i = 0; i < 7; i++) {
        const x = 0.163 + i * 0.021,
          y = -0.033 - 0.018 * i,
          z = 0.017 - 0.021 * i;
        k.sweep(
          j,
          i % 2 ? l.b : 0xa57864,
          [
            [x * s, y, z, 0.008],
            [s * (x + 0.028), y - 0.021, z - 0.01, 0.009],
            [s * (x + 0.064), y - 0.037, z - 0.051, 0.003],
          ],
          0,
          6,
        );
      }
    }
  }
  coat(k, "head", 210, 0.031, 0.012, 0.06, true);
  coat(k, "body", 439, 0.073, 0.036, 0.29, true);
  flightMembrane(k, l);
}

export function sculptFauna(k: Kit, l: Look): void {
  if (l.boss) return;
  switch (l.a) {
    case "cobra":
      if (l.worm) return worm(k, l);
      viper(k, l);
      for (let i = 0; i < 4; i++) coat(k, "neck" + i, 115, 0.051, 0.019, 0.91, true);
      coat(k, "head", 152, 0.032, 0.017, 0.21, true);
      return;
    case "dragao":
      dragon(k, l);
      return dragonSkin(k, l);
    case "ave":
      bird(k, l);
      if (l.bat) flightMembrane(k, l);
      coat(k, "head", 173, 0.026, 0.007, 0.289);
      coat(k, "body", 527, l.bat ? 0.052 : 0.091, l.bat ? 0.009 : 0.021, 0.46);
      if (!l.bat) for (const s of sides) coat(k, "wing0" + suffix(s), 147, 0.081, 0.021, 0.047);
      return;
    case "fera":
      if (k.species === "toupeira") return mole(k, l);
      if (k.species === "salamandra") {
        salamander(k, l);
        coat(k, "head", 150, 0.027, 0.012, 0.14, true);
        coat(k, "body", 335, 0.059, 0.032, 0.34, true);
        return;
      }
      beast(k, l);
      coat(k, "head", 238, 0.037, 0.009, 0.45);
      coat(k, "neck", l.sun ? 756 : 421, l.sun ? 0.134 : 0.081, 0.016, 0.39);
      coat(
        k,
        "body",
        l.low ? 230 : 593,
        l.low ? 0.032 : k.species === "urso" ? 0.113 : 0.074,
        l.low ? 0.021 : 0.016,
        0.27,
        !!l.low,
      );
      return;
  }
}

// Secondary movement is evaluated from simulation time and gait phase only.
// It never moves the actor in world space or changes attack timing.
export function poseFauna(kind: string, rig: MonsterRig, s: PoseState): void {
  const { look, tags } = rig;
  if (
    s.boss ||
    look.boss ||
    (look.a !== "ave" && look.a !== "cobra" && look.a !== "fera" && look.a !== "dragao")
  )
    return;
  const live = (1 - s.dead) * (1 - s.daze) * (1 - s.asleep);
  if (live <= 0) return;
  const t = s.t + s.id * 1.7,
    calm = live * (1 - Math.min(1, s.wind + s.hit));
  const run = Math.min(1, s.speed / 4) * calm,
    breath = Math.sin(t * 2.83);
  const head = tags.get("head")?.[0];
  const blink = Math.max(0, Math.sin(t * 1.731 + 0.27)) ** 128;
  tags.get("eyelids")?.forEach((j) => (j.tx += blink * 1.26 * calm + 0.31 * s.wind * live));
  tags.get("papillae")?.forEach((j, i) => {
    const wave = 0.34 * Math.sin(t * 12.47 - i * 0.91) * calm + 0.51 * s.wind * live;
    j.tx += wave * Math.sin(0.2856 * i);
    j.ty -= wave * Math.cos(0.2856 * i);
  });
  tags.get("paws")?.forEach((j, i) => {
    const step = s.phase + (i === 1 || i === 2 ? Math.PI : 0);
    j.tx += Math.max(0, Math.cos(step)) * run * 0.41 - (s.flying ? 0.76 : 0.081) * calm;
  });
  if (look.a === "cobra") {
    const grinder = tags.get("grinder")?.[0];
    if (grinder) grinder.ty += Math.sin(t * 4.78) * 0.374 * calm + s.hit * 1.413 * live;
    tags.get("neck")?.forEach((j, i) => {
      const wave = Math.sin(t * 2.05 - 0.86 * i);
      j.tz += 0.069 * wave * calm + 0.053 * Math.sin(s.phase * 0.75 - 0.65 * i) * run;
    });
    if (look.worm) {
      if (head) head.tx += (0.26 + 0.079 * breath) * calm - 0.104 * s.hit * live;
      tags.get("maw")?.forEach((j, i) => {
        j.tx +=
          (-0.104 + 0.183 * Math.sin(t * 3.5 + i * 0.51)) * calm +
          (s.wind * 0.741 - s.hit * 0.209) * live;
      });
    } else {
      const tongue = tags.get("tongue")?.[0];
      if (tongue)
        tongue.tx +=
          (0.26 * Math.sin(t * 23) * Math.max(0, Math.cos(t * 2.46)) - 0.119) * calm +
          0.233 * s.hit * live;
      tags
        .get("frills")
        ?.forEach(
          (j, i) => (j.tz += (i ? 1 : -1) * (0.137 * breath * calm + 0.476 * s.wind * live)),
        );
    }
    return;
  }
  if (head) {
    head.tx += 0.04 * Math.sin(t * 3.1) * calm - 0.073 * Math.sin(s.phase + 0.48) * run;
    head.tz += 0.041 * Math.sin(t * 1.96) * calm;
  }
  if (look.a === "ave") {
    // A bird pitches its body around the neck while keeping a stable gaze.
    const flap = Math.sin(t * (look.bat ? 13 : 8) - 0.51);
    if (head) head.tx -= 0.074 * flap * calm + 0.218 * run;
    const body = tags.get("body")![0];
    body.tx += 0.068 * flap * calm;
    body.tz += 0.064 * Math.sin(t * 2.9) * calm;
    for (const side of sides) {
      const leg = tags.get(side > 0 ? "legL" : "legR")?.[0];
      if (leg) leg.tx += (look.bat ? 0.71 : 0.409) * calm + 0.055 * Math.sin(t * 5.1 + side) * calm;
      const shin = tags.get(side > 0 ? "shinL" : "shinR")?.[0];
      if (shin) shin.tx += 0.353 * calm - 0.391 * s.hit * live;
      const wing = tags.get(side > 0 ? "wingL" : "wingR")?.[0];
      if (wing) wing.ty += side * (0.183 * flap * calm + 0.147 * run);
    }
    tags.get("pinnae")?.forEach((j, i) => {
      const listen = Math.sin(t * 4.1 + i * 1.84);
      j.ty += 0.295 * listen * calm;
      j.tz += (i ? 1 : -1) * (0.144 * listen * calm + 0.376 * s.wind * live);
      j.tx += 0.081 * flap * calm - 0.44 * s.hit * live;
    });
    if (look.bat) {
      const jaw = tags.get("jaw")?.[0];
      if (jaw) jaw.tx += (0.11 + 0.49 * Math.max(0, Math.sin(t * 5.07)) ** 4) * calm;
    }
    if (look.fire) {
      const plume = tags.get("tail0")?.[0];
      if (plume) plume.tx += 0.178 * Math.sin(t * 3.5) * calm;
    }
  } else {
    tags.get("gills")?.forEach((j, i) => {
      const side = j.px > 0 ? 1 : -1;
      j.ty +=
        side *
        ((0.134 + 0.15 * Math.sin(t * 3.12 - 0.57 * i)) * calm -
          (0.717 * s.wind + 0.51 * s.hit) * live);
      j.tz += side * (0.109 * breath * calm + 0.196 * s.wind * live);
    });
    tags.get("barbels")?.forEach((j, i) => {
      j.tx += 0.192 * Math.sin(t * 4.61 + i) * calm - 0.331 * s.hit * live;
      j.ty += 0.188 * Math.cos(t * 3.75 + i) * calm;
    });
    if (kind === "toupeira") {
      const nose = tags.get("sniffer")?.[0];
      if (nose) {
        nose.tx += 0.212 * Math.sin(t * 12.3) * calm;
        nose.ty += 0.287 * Math.sin(t * 5.51) * calm;
      }
      tags.get("spades")?.forEach((j, i) => {
        const dig = Math.sin(s.phase + (i ? Math.PI : 0));
        j.tx += -0.68 * s.wind * live + 0.183 * dig * run;
        j.ty += (i ? -1 : 1) * (0.31 * dig * run - 0.45 * s.wind * live + 0.438 * s.hit * live);
      });
    }
    tags.get("listen")?.forEach((j, i) => {
      const twitch = Math.max(0, Math.sin(t * 2.2 + i * 1.65)) ** 9;
      j.tx += 0.23 * twitch * calm - 0.61 * s.wind * live;
      j.tz += (i ? 1 : -1) * (0.183 * twitch * calm + 0.157 * s.hit * live);
    });
    tags.get("ruffs")?.forEach((j, i) => {
      j.tz += (i ? 1 : -1) * (0.09 * breath * calm + 0.257 * s.wind * live);
      j.ty += (i ? 1 : -1) * (0.07 * Math.cos(s.phase) * run - 0.177 * s.hit * live);
    });
    tags.get("saplings")?.forEach((j, i) => {
      j.tx +=
        0.069 * Math.sin(t * 2.53 + i) * calm -
        0.167 * Math.sin(s.phase * 0.94) * run -
        0.246 * s.hit * live;
      j.tz += 0.162 * Math.sin(t * 1.194 + i) * calm;
    });
    if (!s.flying && look.a === "fera") {
      const body = tags.get("body")![0];
      body.tz += 0.044 * Math.sin(s.phase) * run;
      if (look.low && head) head.ty -= 0.126 * Math.sin(s.phase) * run;
      if (kind === "oncaLiquen" || look.sun)
        tags.get("tail")?.forEach((j, i) => {
          j.tx += (0.142 + 0.129 * Math.sin(t * 2.68 - i * 0.622)) * calm;
        });
    }
  }
  tags.get("plumes")?.forEach((j, i) => {
    j.tx += 0.147 * Math.sin(t * 4.1 + i) * calm - 0.26 * run - 0.326 * s.wind * live;
  });
}
