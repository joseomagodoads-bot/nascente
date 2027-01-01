import * as THREE from "three";
import { assemble, halo, joint, loft, oval, sides, sweep } from "./hunts/sculpt.ts";

/**
 * A relíquia ocupa o primeiro plano. Ao terminar o detalhe, a forma dela
 * reaparece atrás do corpo, deixando livre a linha entre a lente e o chefe.
 * Todas as trajetórias dependem do tempo absoluto, inclusive os ecos.
 */
const tau = Math.PI * 2;
const hit = 2.05,
  reveal = 6.15;
const z = 1.65;
const { sin, cos } = Math;
const ease = (t: number, a: number, b: number) => THREE.MathUtils.smoothstep(t, a, b);
const crest = (t: number, peak: number, width: number) => 1 - ease(Math.abs(t - peak), 0, width);
type Group = THREE.Group;
type Step = (t: number) => void;
const gold = 0xe9aa4c,
  bronze = 0x81512e,
  silver = 0xc4e5ec,
  black = 0x171424;

function size(g: Group, k: number) {
  g.visible = k > 0.001;
  g.scale.setScalar(Math.max(0.001, k));
}

// A onda se propaga pelo solo. Os anéis do sino, em vez disso, atravessam o ar.
function echoes(g: Group, c: number, n: number, vertical = false): Step {
  const rings = Array.from({ length: n }, (_, i) => {
    const mat = new THREE.MeshBasicMaterial({
      color: c,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(new THREE.RingGeometry(0.957 + 0.012 * i, 1, 52), mat);
    if (!vertical) mesh.rotation.x = -Math.PI / 2;
    g.add(mesh);
    return mesh;
  });
  return (t) => {
    rings.forEach((r, i) => {
      const u = (t - (t < 5.9 ? hit : reveal) - i * 0.128) / 1.33;
      r.visible = u > 0 && u < 1;
      if (!r.visible) return;
      r.position.set(0, vertical ? (t < 5.9 ? 0.62 : 3.4) : 0.044 + i * 0.013, t < 5.9 ? z : -1.1);
      r.scale.setScalar(0.14 + 6.2 * (1 - (1 - u) ** 2));
      r.material.opacity = 0.88 * (1 - u) ** 3;
    });
  };
}

function antlers(g: Group, c: number, low: boolean): Step {
  const seed = joint(g, 0, 0, z);
  oval(seed, 0x5d3019, [0, 0.17, 0], [0.21, 0.25, 0.18]);
  oval(seed, c, [0, 0.19, 0.1], [0.1, 0.18, 0.12], "light");
  const pair = sides.map((s) => {
    const horn = joint(g);
    const knots = [
      [0, 0, 0.145],
      [0.36, 0.22, 0.123],
      [0.52, 0.53, 0.107],
      [0.83, 0.61, 0.08],
      [1.08, 0.87, 0.05],
      [1.14, 1.38, 0.004],
    ];
    sweep(
      horn,
      0x865331,
      knots.map(([x, y, r]) => [s * x, y, -x * 0.12, r]),
      "matte",
      low ? 6 : 10,
    );
    sweep(
      horn,
      gold,
      knots.map(([x, y, r]) => [s * x, y, r - x * 0.12, 0.22 * r]),
      "light",
      5,
    );
    for (let i = 1; i < 5; i++) {
      const [x, y, r] = knots[i];
      const h = 0.63 - 0.059 * i,
        d = 0.12 * (i % 2 ? 1 : -1);
      sweep(horn, 0xd8a668, [
        [s * x, y, -x * 0.12, r * 0.81],
        [s * (x - 0.072), y + h * 0.48, d, 0.04],
        [s * (x - 0.03), y + h, d * 1.25, 0.002],
      ]);
      sweep(
        horn,
        c,
        [
          [s * (x - 0.066), y + h * 0.64, d * 1.1, 0.032],
          [s * (x - 0.03), y + h * 1.08, d * 1.25, 0.003],
        ],
        "light",
        5,
      );
      if (!low || i % 2)
        for (const f of sides) {
          sweep(
            horn,
            f === 1 ? 0x79cb5c : 0x376831,
            [
              [s * x, y, 0.02, 0.004],
              [s * (x + f * 0.11), y + 0.11, 0.03, 0.065, 0.025],
              [s * (x + f * 0.25), y + 0.15, 0.08, 0.002],
            ],
            "matte",
            5,
          );
        }
    }
    return horn;
  });
  return (t) => {
    const burst = ease(t, 1.72, hit),
      split = ease(t, 2.64, 3.74),
      crown = ease(t, 4.25, reveal);
    size(seed, (0.6 + 0.4 * burst) * (1 - split));
    pair.forEach((h, i) => {
      const s = sides[i];
      h.position.set(s * (0.035 + 1.44 * split - 0.47 * crown), -0.11, z - split * 3.5);
      h.rotation.set(
        -0.28 * (1 - split),
        s * (0.15 * sin(t * 2) + 0.74 * sin(split * Math.PI)),
        s * (0.36 * (1 - burst) - 0.23 * split + 0.32 * crown),
      );
      size(h, 0.025 + 0.81 * burst + 0.15 * crest(t, hit, 0.21) + 2.15 * crown);
    });
  };
}

function bog(g: Group, c: number, low: boolean): Step {
  const flower = joint(g, 0, 0.06, z);
  const pearl = joint(flower);
  oval(pearl, 0x334606, [0, 0, 0], [0.255, 0.28, 0.255], "steel");
  oval(pearl, c, [0, 0.009, 0.048], [0.23, 0.25, 0.232], "light");
  const n = low ? 6 : 9;
  const lips = Array.from({ length: n }, (_, i) => {
    const a = (i * tau) / n;
    const pivot = joint(flower, 0.12 * sin(a), 0, 0.12 * cos(a));
    pivot.rotation.y = a;
    const leaf = joint(pivot);
    sweep(
      leaf,
      i % 2 ? 0x425430 : 0x66852b,
      [
        [0, 0, 0, 0.05],
        [0, 0.25, 0.17, 0.18, 0.065],
        [0, 0.49, 0.16, 0.15, 0.047],
        [0, 0.73, 0.035, 0.002],
      ],
      "steel",
      7,
    );
    sweep(
      leaf,
      c,
      [
        [0, 0, 0, 0.017],
        [0, 0.25, 0.227, 0.019],
        [0, 0.48, 0.209, 0.011],
        [0, 0.72, 0.045, 0.003],
      ],
      "light",
      4,
    );
    sweep(
      leaf,
      0xffedc6,
      [
        [0, 0.44, 0.13, 0.069],
        [0, 0.5, 0.012, 0.03],
        [0, 0.62, -0.08, 0.003],
      ],
      "matte",
      6,
    );
    return leaf;
  });
  const reeds = joint(g, 0, 0, -1.37);
  for (const s of sides)
    for (let i = 0; i < (low ? 6 : 12); i++) {
      const x = s * (1.8 + 0.15 * i),
        h = 1.2 + 1.28 * (1 + sin(i * 2.35)),
        d = 0.63 * cos(i * 4);
      sweep(
        reeds,
        0x405322,
        [
          [x, 0, d, 0.047],
          [x + 0.19, h * 0.51, d, 0.04],
          [x + s * 0.25, h, d, 0.017],
        ],
        "matte",
        5,
      );
      sweep(
        reeds,
        0x845423,
        [
          [x + s * 0.24, h - 0.34, d, 0.057],
          [x + s * 0.27, h, d, 0.067],
        ],
        "matte",
        6,
      );
      oval(reeds, c, [x + s * 0.27, h, d], [0.041, 0.074, 0.041], "light");
    }
  const bubbles = Array.from({ length: low ? 4 : 8 }, (_, i) => {
    const b = joint(g);
    oval(b, 0xb8ff55, [0, 0, 0], [0.15, 0.165, 0.15], "gel");
    oval(b, c, [0.01, 0.09, 0.103], [0.046, 0.02, 0.024], "light");
    b.rotation.z = i;
    return b;
  });
  return (t) => {
    const shut = ease(t, 1.8, hit),
      open = ease(t, 2.4, 3.12),
      sink = ease(t, 3, 3.52);
    size(flower, (1 + 0.16 * crest(t, hit, 0.27)) * (1 - sink));
    pearl.position.y = 0.87 - 0.52 * shut + open * 0.75;
    size(pearl, 1 - open);
    for (const leaf of lips) leaf.rotation.x = 1.18 - 1.24 * shut + 1.61 * open;
    reeds.scale.y = 0.1 + 0.9 * ease(t, 4.6, reveal);
    reeds.rotation.z = 0.033 * sin(t * 3);
    bubbles.forEach((b, i) => {
      const u = ((t + 3 - hit + i * 0.66) % 3) / 3;
      const a = (i * tau) / bubbles.length + t;
      const r = 0.35 + ease(t, hit, 3) * 2.55 + 0.17 * sin(t + i);
      b.position.set(r * cos(a), 0.16 + u * (1.18 + 2.46 * open), z + r * sin(a) - sink * 1.65);
      size(b, (0.35 + 0.29 * (i % 4)) * sin(Math.PI * u));
    });
  };
}

// O corte acompanha a parede real da ânfora. Cada arco gira ao redor
// de seu próprio centro ao se desprender do torno e formar a muralha.
function pottery(g: Group, c: number, low: boolean): Step {
  const n = low ? 6 : 10;
  const wheel = joint(g, 0, 0.04, z);
  loft(
    wheel,
    0x6f3521,
    [
      [0, 0.79, 0.79],
      [0.078, 0.84, 0.84],
      [0.143, 0.76, 0.76],
    ],
    "matte",
    24,
  );
  halo(wheel, c, 0.08, 0.843, 0.013);
  const shards = Array.from({ length: n }, (_, i) => {
    const out = joint(g),
      a = (tau * (i + 0.5)) / n;
    out.rotation.y = a;
    const part = joint(out);
    const shell = new THREE.LatheGeometry(
      [
        [0.17, 0.0],
        [0.24, 0.047],
        [0.22, 0.11],
        [0.41, 0.27],
        [0.49, 0.5],
        [0.41, 0.71],
        [0.24, 0.81],
        [0.17, 0.89],
        [0.17, 1],
        [0.244, 1.025],
        [0.243, 1.083],
        [0.147, 1.083],
        [0.137, 0.89],
        [0.36, 0.67],
        [0.42, 0.5],
        [0.36, 0.27],
        [0.14, 0.05],
      ].map(([x, y]) => new THREE.Vector2(x, y)),
      low ? 4 : 8,
      -Math.PI / n,
      tau / n - 0.016,
    );
    shell.translate(0, -0.5, -0.353);
    const mat = new THREE.MeshStandardMaterial({
      color: i % 2 ? 0xb35631 : 0xc06742,
      roughness: 0.78,
      side: THREE.DoubleSide,
    });
    part.add(new THREE.Mesh(shell, mat));
    for (const [y, r] of [
      [0.04, 0.244],
      [0.292, 0.428],
      [0.68, 0.428],
      [1.032, 0.244],
    ]) {
      sweep(
        part,
        y < 0.2 || y > 1 ? gold : c,
        Array.from({ length: 6 }, (_, j) => {
          const v = ((j / 5 - 0.5) * tau) / n;
          return [r * sin(v), y - 0.5, r * cos(v) - 0.353, 0.014];
        }),
        "light",
        5,
      );
    }
    const w = 0.415 * sin(Math.PI / n);
    sweep(
      part,
      black,
      [
        [-w, 0.02, 0.11, 0.027],
        [0, 0.142, 0.098, 0.031],
        [w, 0.02, 0.11, 0.027],
        [0, -0.12, 0.096, 0.03],
        [-w, 0.02, 0.11, 0.027],
      ],
      "matte",
      5,
    );
    oval(part, c, [0, 0, 0.14], [0.044, 0.069, 0.022], "light");
    return { part, out, a };
  });
  return (t) => {
    const lift = ease(t, 1.52, hit),
      burst = ease(t, hit + 0.084, 3.48),
      settle = ease(t, 4.52, reveal);
    size(wheel, 1 - burst);
    wheel.rotation.y = t * 2;
    shards.forEach(({ part, out, a }, i) => {
      const side = i < n / 2 ? 1 : -1,
        offset = i % (n / 2);
      const arc = sin(Math.PI * burst);
      out.rotation.y = a + t * (1 - burst) * 1.1 + (side * 0.34 - a) * settle;
      out.position.set(
        side * (1.59 + offset * 0.46) * burst,
        0.643 +
          1.34 * (1 - lift) ** 2 +
          arc * (1.38 + 0.3 * (i % 4)) +
          (1.2 + 0.36 * sin(i)) * burst,
        z - (2.39 + 0.091 * offset) * burst,
      );
      part.position.z = 0.353 + arc * 1.92 - 0.353 * settle;
      part.rotation.set(arc * (2 + i * 0.41), tau * burst, side * arc * 2);
      size(part, 1 + settle * (1.7 + 0.81 * sin(i)));
    });
  };
}

function ice(g: Group, c: number, low: boolean): Step {
  const pair = sides.map((s) => {
    const pin = joint(g);
    sweep(
      pin,
      0x79c6f8,
      [
        [0, 0, 0, 0.002],
        [0, 1.46, 0, 0.132, 0.072],
        [0, 1.75, 0, 0.047],
        [0, 2.38, 0, 0.027],
      ],
      "steel",
      5,
    );
    sweep(
      pin,
      c,
      [
        [0, 0, 0.01, 0.002],
        [0, 1.46, 0.065, 0.024],
        [0, 1.78, 0.04, 0.002],
      ],
      "light",
      4,
    );
    for (const sign of sides)
      sweep(
        pin,
        silver,
        [
          [0, 1.46, 0, 0.052],
          [sign * 0.29, 1.69, 0, 0.075],
          [sign * 0.178, 1.84, 0, 0.04],
          [sign * 0.162, 2.06, 0, 0.002],
        ],
        "steel",
        5,
      );
    for (let k = 0; k < 4; k++) halo(pin, gold, 1.79 + k * 0.15, 0.047, 0.016);
    oval(pin, c, [0, 2.4, 0], [0.052, 0.11, 0.052], "light");
    pin.position.z = z + s * 0.093;
    return pin;
  });
  const crown = joint(g, 0, -0.06, -1.87);
  const n = low ? 5 : 8;
  for (const s of sides)
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 1.39 + 0.28,
        h = 3.4 + 1.5 * cos(i * 3),
        x = sin(a) * h,
        y = cos(a) * h;
      const p = 1.27 + s * 0.1;
      sweep(
        crown,
        i % 2 ? 0x6398bd : 0x9fdbfa,
        [
          [p * s, 0, 0, 0.21],
          [(p + x * 0.51) * s, y * 0.51, 0.1, 0.34, 0.19],
          [(p + x) * s, y, 0.17, 0.002],
        ],
        "steel",
        5,
      );
      sweep(
        crown,
        c,
        [
          [(p + x * 0.16) * s, y * 0.16, 0.17, 0.012],
          [(p + x * 0.51) * s, y * 0.51, 0.285, 0.033],
          [(p + x) * s, y, 0.17, 0.002],
        ],
        "light",
        4,
      );
    }
  return (t) => {
    const thrust = ease(t, 1.46, hit),
      split = ease(t, 2.67, 3.85);
    pair.forEach((pin, i) => {
      const s = sides[i];
      pin.rotation.z = s * (-0.66 - 0.81 * (1 - thrust) + 0.98 * split);
      pin.position.x = s * (-0.52 + 3.09 * split);
      pin.position.y = -0.1 + 1.54 * (1 - thrust) + 0.135 * split;
      pin.position.z = z + s * 0.093 - 2.66 * split;
      size(pin, 1 + 0.26 * split);
    });
    crown.scale.y = 0.001 + ease(t, 4.78, reveal) + 0.095 * crest(t, reveal, 0.28);
  };
}

function lantern(g: Group, c: number, low: boolean): Step {
  const lamp = joint(g);
  loft(
    lamp,
    black,
    [
      [0, 0.12, 0.12],
      [0.06, 0.31, 0.31],
      [0.125, 0.3, 0.3],
      [0.16, 0.23, 0.23],
      [0.23, 0.26, 0.26],
    ],
    "steel",
    6,
  );
  loft(
    lamp,
    bronze,
    [
      [0.758, 0.28, 0.28],
      [0.79, 0.39, 0.39],
      [0.83, 0.335, 0.335],
      [1.07, 0.091, 0.091],
      [1.09, 0.013, 0.013],
    ],
    "steel",
    6,
  );
  for (let i = 0; i < 6; i++) {
    const x = cos((i * tau) / 6),
      d = sin((i * tau) / 6);
    sweep(
      lamp,
      bronze,
      [
        [x * 0.245, 0.16, d * 0.245, 0.024],
        [x * 0.32, 0.53, d * 0.32, 0.02],
        [x * 0.285, 0.78, d * 0.285, 0.032],
      ],
      "steel",
      6,
    );
  }
  for (const y of [0.132, 0.772]) halo(lamp, c, y, 0.288, 0.012);
  sweep(
    lamp,
    gold,
    Array.from({ length: 22 }, (_, i) => [
      0.143 * cos((i * tau) / 21),
      1.19 + 0.143 * sin((i * tau) / 21),
      0,
      0.022,
    ]),
    "steel",
  );
  const flame = joint(lamp, 0, 0.22, 0);
  loft(
    flame,
    c,
    [
      [0, 0.015, 0.015],
      [0.132, 0.126, 0.126],
      [0.26, 0.084, 0.084, 0, 0.04],
      [0.36, 0.047, 0.047, 0, -0.012],
      [0.51, 0.002, 0.002, 0, -0.056],
    ],
    "light",
    7,
  );
  const steps = Array.from({ length: low ? 6 : 10 }, (_, i) => {
    const print = joint(g);
    const s = i % 2 ? 1 : -1;
    oval(print, c, [0, 0, -0.082], [0.091, 0.01, 0.094], "light");
    oval(print, c, [s * 0.02, 0.007, 0.091], [0.102, 0.014, 0.106], "light");
    for (let j = 0; j < 4; j++)
      oval(
        print,
        c,
        [s * (0.063 * j - 0.074), 0, 0.236 - 0.012 * j],
        [0.023, 0.016, 0.034],
        "light",
      );
    return print;
  });
  const claws = sides.map((s) => {
    const hand = joint(g, s * 2.23, 0, -1.25);
    sweep(
      hand,
      0x352449,
      [
        [0, -0.12, 0, 0.37],
        [0.12 * s, 0.67, 0, 0.235],
        [0, 1.35, 0, 0.45, 0.22],
        [0, 1.68, 0, 0.48, 0.21],
      ],
      "steel",
    );
    oval(hand, black, [0, 1.245, 0.21], [0.28, 0.365, 0.073], "steel");
    oval(hand, c, [0, 1.298, 0.269], [0.149, 0.237, 0.044], "light");
    oval(hand, black, [0, 1.298, 0.314], [0.055, 0.17, 0.019], "steel");
    for (let i = -2; i <= 2; i++) {
      const x = i * 0.208 * s,
        h = 2.71 - i * i * 0.11 + i * 0.077;
      const finger: Parameters<typeof sweep>[2] = [
        [x, 1.44, 0, 0.115],
        [x * 1.36, h - 0.33, -0.17, 0.106],
        [x * 1.5, h, 0.07, 0.085],
        [x * 1.56, h - 0.23, 0.43, 0.003],
      ];
      sweep(hand, 0x472c61, finger, "steel");
      oval(hand, 0x9177ad, [x * 1.5, h, 0.07], [0.091, 0.107, 0.098], "steel");
      sweep(
        hand,
        0x9662ac,
        [
          [x * 1.5, h, 0.07, 0.083],
          [x * 1.56, h - 0.22, 0.42, 0.049],
          [x * 1.31, h - 0.39, 0.51, 0.002],
        ],
        "steel",
        5,
      );
      sweep(
        hand,
        c,
        finger.map(([a, b, d, r]) => [a, b, d + 0.95 * r, 0.123 * r]),
        "light",
        4,
      );
    }
    return hand;
  });
  return (t) => {
    const drop = ease(t, 1.41, hit),
      float = ease(t, 2.46, 3.95),
      pull = ease(t, 5.34, reveal);
    lamp.position.set(
      -1.86 * float,
      0.058 + (1 - drop) * 1.69 + float * (1.57 + 0.14 * cos(t * 3)),
      z - float * 1.46,
    );
    lamp.rotation.set(0, t * 0.64, 0.14 * sin(t * 3));
    flame.scale.y = 0.72 + 0.11 * cos(t * 27) + 0.1 * sin(t * 9) + 0.34 * crest(t, hit, 0.25);
    steps.forEach((p, i) => {
      const u = ease(t, 1.91 + i * 0.08, 2.53 + i * 0.085);
      p.position.set(
        (1 - u) * (i % 2 ? 1 : -1) * (0.39 + i * 0.29) + lamp.position.x * u,
        0.05 + u * (lamp.position.y + 0.36),
        (1 - u) * (1.51 - 0.331 * i) + u * lamp.position.z,
      );
      p.rotation.set(u * 1.32, sin(i) * 0.28, 0);
      size(p, (1 - u) * ease(t, i * 0.12, 0.25 + i * 0.12));
    });
    claws.forEach((h, i) => {
      h.rotation.z = -sides[i] * (0.4 - 0.24 * pull + 0.05 * sin(2 * t));
      h.scale.y = 0.005 + 1.15 * pull;
    });
  };
}

function bells(g: Group, c: number, low: boolean): Step {
  const peal = echoes(g, c, low ? 2 : 3, true);
  const bell = (parent: Group) => {
    const body = joint(parent);
    const profile = [
      [0.014, 0.12],
      [0.156, 0.084],
      [0.243, 0.026],
      [0.32, -0.164],
      [0.39, -0.623],
      [0.49, -0.83],
      [0.594, -0.91],
      [0.596, -0.982],
      [0.54, -1],
      [0.395, -0.794],
      [0.29, -0.16],
      [0.142, 0.028],
      [0.001, 0.039],
    ];
    const casting = new THREE.LatheGeometry(
      profile.map((p) => new THREE.Vector2(...p)),
      low ? 16 : 32,
    );
    body.add(
      new THREE.Mesh(
        casting,
        new THREE.MeshStandardMaterial({
          color: 0xb67c41,
          roughness: 0.36,
          metalness: 0.57,
          side: THREE.DoubleSide,
        }),
      ),
    );
    for (const [h, r] of [
      [0.05, 0.224],
      [-0.16, 0.319],
      [-0.264, 0.34],
      [-0.655, 0.41],
      [-0.919, 0.595],
      [-0.988, 0.574],
    ])
      halo(body, h === -0.919 ? c : gold, h, r, 0.012);
    for (let i = 0; i < 12; i++) {
      const a = (tau * i) / 12;
      const x = sin(a),
        d = cos(a);
      sweep(
        body,
        i % 3 ? gold : c,
        [
          [x * 0.35, -0.33, d * 0.35, 0.004],
          [x * 0.373, -0.44, d * 0.373, 0.045],
          [x * 0.39, -0.58, d * 0.39, 0.003],
        ],
        "light",
        5,
      );
    }
    const clapper = joint(body);
    sweep(
      clapper,
      bronze,
      [
        [0, 0, 0, 0.036],
        [0, -0.85, 0, 0.061],
      ],
      "steel",
    );
    oval(clapper, gold, [0, -0.89, 0], [0.124, 0.17, 0.124], "steel");
    sweep(body, 0x4d3026, [
      [0, 0.11, 0, 0.052],
      [0, 4, 0, 0.052],
    ]);
    return { body, clapper };
  };
  const close = bell(g);
  const towers = sides.map((s) => {
    const pair = bell(g);
    pair.body.position.set(2.28 * s, 4.27, -2.36);
    pair.body.scale.setScalar(1.39);
    return pair;
  });
  return (t) => {
    const descent = ease(t, 1.37, hit),
      rest = ease(t, 2.69, 3.58),
      a = t - hit;
    close.body.position.set(0.22 * sin(a * 4), 1.15 + 1.62 * (1 - descent) + rest * 4, z);
    close.body.rotation.z = 0.21 * sin(7 * a) * Math.exp(-Math.max(0, a));
    close.body.rotation.x = -0.58 + 0.3 * rest;
    close.clapper.rotation.z = 0.384 * cos(9 * a);
    close.body.visible = t < 3.53;
    towers.forEach(({ body, clapper }, i) => {
      const phase = t - reveal - i * 0.13;
      body.rotation.z = sides[i] * 0.48 * sin(phase * 3.7) * (0.41 + 0.59 * crest(t, reveal, 2));
      clapper.rotation.z = sides[i] * 0.379 * cos(phase * 6.8);
    });
    peal(t);
  };
}

function furnace(g: Group, c: number, low: boolean): Step {
  const core = joint(g, 0, 0.62, z);
  oval(core, c, [0, 0, 0], [0.381, 0.474, 0.381], "light");
  const count = low ? 8 : 12;
  const plates = Array.from({ length: count }, (_, i) => {
    const anchor = joint(g);
    const slab = joint(anchor);
    const dark = i % 2 ? 0x382834 : 0x211722;
    const w = 0.418 * Math.tan(Math.PI / count);
    // A crosta se curva sobre a lava. O interior fica exposto entre os fragmentos.
    const tilt = 0.045 * sin(i * 18),
      tip = 0.055 * sin(i * 8.39),
      bevel = 0.048 * cos(i * 12.93);
    loft(
      slab,
      dark,
      [
        [-0.52, w * 0.49, 0.066, -0.181],
        [-0.34, w * 0.93, 0.121, -0.059, tilt],
        [-0.21 + bevel, w, 0.123, 0, -tilt],
        [0.068, w * 0.95, 0.116, 0.012, tilt],
        [0.28 + tip, w * 0.78, 0.083, -0.023],
        [0.485 + bevel, w * 0.47, 0.07, -0.146, -tilt],
        [0.552 + tip, 0.004, 0.004, -0.291, -tilt],
      ],
      "steel",
      5,
    );
    sweep(
      slab,
      c,
      [
        [tilt, -0.43, -0.092, 0.004],
        [-tilt, -0.226 + bevel, 0.114, 0.014],
        [w * 0.57, -0.109, 0.129, 0.018],
        [-0.46 * w, 0.016, 0.13, 0.012],
        [0, 0.19, 0.091, 0.007],
        [tilt, 0.246 + tip, 0.068, 0.001],
      ],
      "light",
      4,
    );
    for (const s of sides) {
      const h = 0.16 + 0.087 * sin(s * 8 + i);
      sweep(
        slab,
        0x49323a,
        [
          [0, h - 0.15, 0.066, w * 0.46],
          [w * 0.46 * s, h, 0.124, w * 0.6],
          [s * w * 0.74, h + 0.157, 0.141, 0.003],
        ],
        "matte",
        5,
      );
      if (!low || s === 1)
        sweep(
          slab,
          s === 1 ? 0xffb23d : c,
          [
            [w * 0.42 * s, h - 0.014, 0.167, 0.016],
            [s * w * 0.74, h + 0.155, 0.142, 0.001],
          ],
          "light",
          4,
        );
    }
    return { anchor, slab };
  });
  return (t) => {
    const burst = ease(t, hit, 3.67),
      spark = crest(t, hit, 0.31);
    size(core, (0.84 + 0.4 * spark + 0.12 * cos(10 * t)) * (1 - burst));
    plates.forEach(({ anchor, slab }, i) => {
      const a = (tau * i) / count,
        side = i < count / 2 ? 1 : -1;
      const rise = ease(t, 4.9 + (i % 4) * 0.12, reveal + (i % 3) * 0.089);
      anchor.rotation.y = a + t * (1 - burst) + burst * (1.12 * side - a);
      anchor.position.set(
        0,
        0.55 +
          0.117 * crest(t, hit, 0.36) +
          burst * (0.46 + 0.24 * sin(i)) +
          rise * (0.43 + 0.86 * sin(i * 2.8)),
        z - 3.41 * burst,
      );
      slab.position.z =
        0.405 +
        (0.054 + 0.057 * spark) * sin(i * 9.718) +
        burst * (1.36 + 0.487 * (i % (count / 2)));
      slab.rotation.x = sin(burst * Math.PI) * (2.2 + 0.4 * i) + rise * (-0.12 + 0.22 * cos(i));
      slab.scale.set(
        1 + 3.42 * burst,
        1 + 1.35 * burst + rise * (1.42 + 1.54 * sin(i * 2.8)),
        1 + 2 * burst,
      );
    });
  };
}

// Os raios atingem o núcleo e depois recuam para os flancos.
function storm(g: Group, c: number, low: boolean): Step {
  const ball = joint(g, 0, 0.67, z);
  oval(ball, 0x243386, [0, 0, 0], [0.296, 0.296, 0.296], "steel");
  oval(ball, silver, [0.089, 0.105, 0.235], [0.041, 0.03, 0.03], "light");
  const orbits = Array.from({ length: 3 }, (_, i) => {
    const orbit = joint(ball);
    halo(orbit, i === 2 ? gold : c, 0, 0.369 + i * 0.069, 0.011);
    oval(orbit, c, [0.369 + i * 0.069, 0, 0], [0.046, 0.046, 0.046], "light");
    return orbit;
  });
  const power = Array.from({ length: low ? 4 : 7 }, (_, i) => {
    const bolt = joint(g);
    const spine: Parameters<typeof sweep>[2] = [];
    for (let j = 0; j < 20; j++) {
      const x =
        j === 0 ? 0 : 0.25 * sin(j * 35 + i * 9) + 0.2 * cos(j * 5) + 0.236 * sin(i * 64 + j * 2);
      const y = j * 0.416,
        d = j === 0 ? 0 : 0.26 * sin(i + j * 15);
      spine.push([x, y, d, 0.014 + 0.024 * (1 - j / 20)]);
      if (j % 5 === 3) {
        const s = j % 2 ? 1 : -1;
        sweep(
          bolt,
          c,
          [
            [x, y, d, 0.018],
            [x + 0.46 * s, y - 0.23, d, 0.014],
            [x + 0.4 * s, y - 0.61, d - 0.02, 0.009],
            [x + 1.11 * s, y - 0.77, d, 0.001],
          ],
          "light",
          4,
        );
      }
    }
    sweep(bolt, i % 2 ? 0xdaf8ff : c, spine, "light", 5);
    return bolt;
  });
  return (t) => {
    const charge = ease(t, 1.43, hit),
      flee = ease(t, 2.54, 3.61),
      pull = ease(t, 5.33, reveal);
    size(ball, (0.23 + 0.52 * charge + 0.19 * crest(t, hit, 0.21)) * (1 - flee));
    ball.position.y = 0.405 + 0.07 * cos(t * 3);
    orbits.forEach((o, i) => o.rotation.set(i + 0.14 + t * 3, 2 * i + t * (i + 1), t * 1.6 + i));
    power.forEach((b, i) => {
      const s = i % 2 ? 1 : -1;
      b.position.set(
        s * flee * (1.97 + 0.65 * (i % 3)),
        (1 - flee) * ball.position.y,
        z - 4 * flee,
      );
      b.rotation.set(
        -0.24 + 0.21 * cos(2 * t + i),
        0.37 * sin(i * 0.56 + 4 * t),
        -s * (0.29 * (i % 4) + 0.24) * (1 - 0.53 * flee),
      );
      const width =
        0.49 +
        0.26 * sin(6 * t + 5 * i) +
        1.3 * crest(t, hit, 0.18) +
        1.24 * crest(t, reveal, 0.29);
      b.scale.set(width * 0.78, 0.001 + charge * (1 - flee) + pull, width);
      b.visible = charge > 0.05 && (flee < 0.96 || pull > 0.03);
    });
  };
}

function eclipse(g: Group, c: number, low: boolean): Step {
  const eye = joint(g);
  oval(eye, 0x050d19, [0, 0, 0], [0.557, 0.557, 0.18], "steel");
  const iris = joint(eye, 0, 0, 0.156);
  oval(iris, c, [0, 0, 0], [0.323, 0.312, 0.055], "light");
  oval(iris, 0x01020c, [0, 0, 0.044], [0.106, 0.301, 0.052], "matte");
  oval(iris, 0xf4fffa, [0.14, 0.145, 0.059], [0.043, 0.044, 0.026], "light");
  const rays = joint(eye);
  rays.rotation.x = Math.PI / 2;
  halo(rays, c, 0, 0.56, 0.013);
  halo(rays, 0x715fff, 0, 0.613, 0.006);
  for (let i = 0; i < (low ? 20 : 44); i++) {
    const a = (tau * i) / (low ? 20 : 44),
      r = 0.71 + 0.12 * sin(i * 6.73);
    sweep(
      rays,
      i % 3 ? c : 0x715fff,
      [
        [0.616 * cos(a), 0, 0.616 * sin(a), 0.011],
        [r * cos(a + 0.092), 0, r * sin(a + 0.092), 0.001],
      ],
      "light",
      4,
    );
  }
  const water = joint(g, 0, 0.06, z);
  const n = low ? 4 : 7;
  for (let i = 0; i < n; i++) {
    const a = (tau * i) / n;
    const knots: Parameters<typeof sweep>[2] = [];
    for (let j = 0; j < 14; j++) {
      const r = 1.65 - j * 0.098,
        u = a + j * 0.147;
      knots.push([
        r * sin(u),
        0.019 + 0.056 * sin(j * 0.64 + i),
        r * cos(u),
        0.003 + 0.035 * sin((Math.PI * j) / 13),
      ]);
    }
    sweep(water, 0x174479, knots, "steel");
    sweep(
      water,
      c,
      knots.map(([x, y, d, r]) => [x, y + 0.95 * r, d, r * 0.217]),
      "light",
      4,
    );
  }
  return (t) => {
    const rise = ease(t, 1.39, hit),
      sink = ease(t, 2.81, 3.39),
      moon = ease(t, 4.15, reveal);
    eye.position.set(0, -0.56 + rise * 1.2 - sink * 1.64 + moon * 4.25, z - 4.97 * sink);
    iris.scale.y = 0.004 + 0.99 * crest(t, 2.35, 0.64);
    iris.visible = t < 3.1;
    size(eye, 1 - sink + 3.58 * moon);
    rays.rotation.y = t * 0.51;
    water.rotation.y = t * 2.13;
    water.position.z = z * (1 - sink);
    size(water, 0.57 + 0.33 * rise + 0.76 * moon);
  };
}

const props: Record<string, (g: Group, c: number, low: boolean) => Step> = {
  galhardo: antlers,
  avo: bog,
  oleiro: pottery,
  viuvaLago: ice,
  colecionador: lantern,
  sacristao: bells,
  fornalha: furnace,
  tempest: storm,
  orvath: eclipse,
};

export function createRelics(
  root: THREE.Group,
  kind: string,
  color: number,
  low: boolean,
): (t: number) => void {
  const create = props[kind];
  if (!create) return () => {};
  const group = joint(root);
  const motion = create(group, color, low);
  const waves = kind === "sacristao" ? undefined : echoes(group, color, low ? 1 : 2);
  assemble(group);
  return (t) => {
    motion(t);
    waves?.(t);
  };
}
