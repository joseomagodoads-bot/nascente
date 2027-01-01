import * as THREE from "three";

// Os presságios usam coordenadas do palco. Não há entidades,
// colisões ou eventos de combate aqui. As curvas dependem apenas do relógio da cena.
const { PI, sin, cos, abs, pow } = Math;
const tau = 2 * PI;
const sides = [-1, 1];
const brass = 0xd99342,
  sun = 0xffd778,
  ivory = 0xffefca,
  iron = 0x342938;
const frost = 0x9deaff,
  ember = 0xff4e14;
const step = (t: number, a: number, b: number) => THREE.MathUtils.smoothstep(t, a, b);
const pulse = (t: number, a: number, w: number) => Math.exp(-(((t - a) / w) ** 2));
type P = [number, number, number];
const vec = (x: number, y: number, z: number): P => [x, y, z];
const polar = (r: number, a: number, z = 0, y = 0): P => [r * sin(a), y + r * cos(a), z];

/** Fundir os ornamentos rígidos na construção. No máximo dois desenhos por
 * articulação, mesmo com centenas de dentes, inscrições, filamentos ou ramos. */
class Relief {
  private points: number[][] = [[], []];
  private colors: number[][] = [[], []];
  readonly low: boolean;
  constructor(low: boolean) {
    this.low = low;
  }
  private face(a: P, b: P, c: P, hue: THREE.Color, add: boolean, k = 1, l = k, m = k) {
    const i = Number(add);
    this.points[i].push(...a, ...b, ...c);
    const { r, g, b: blue } = hue;
    this.colors[i].push(r * k, g * k, blue * k, r * l, g * l, blue * l, r * m, g * m, blue * m);
  }

  // Perfil de raio variável ao longo de um eixo. As pontas podem acabar em zero.
  rod(a: P, b: P, r: number, s: number, c: number, light = false, facets = 5) {
    const axis = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)).normalize();
    const u = new THREE.Vector3(0, 0, 1);
    if (abs(axis.z) > 0.9) u.set(0, 1, 0);
    u.cross(axis).normalize();
    const v = new THREE.Vector3().crossVectors(axis, u);
    const hue = new THREE.Color(c);
    let p: P = a,
      q: P = b;
    for (let i = 0; i <= facets; i++) {
      const theta = (tau * i) / facets;
      const x = cos(theta),
        y = sin(theta);
      const dx = x * u.x + y * v.x,
        dy = x * u.y + y * v.y,
        dz = x * u.z + y * v.z;
      const h = vec(a[0] + r * dx, a[1] + r * dy, a[2] + r * dz);
      const j = vec(b[0] + s * dx, b[1] + s * dy, b[2] + s * dz);
      if (i) {
        if (r) this.face(p, h, q, hue, light);
        if (s) this.face(h, j, q, hue, light);
      }
      p = h;
      q = j;
    }
  }

  // Cristal facetado com dois gumes. Serve a joias, folhas e lâminas.
  gem(a: P, b: P, w: number, d: number, c: number, light = false, f = 0.5) {
    const x = b[0] - a[0],
      y = b[1] - a[1],
      z = b[2] - a[2];
    const scale = w / (Math.hypot(x, y) || 1);
    const m = vec(a[0] + f * x, a[1] + f * y, a[2] + f * z);
    const rim = [
      vec(m[0] + scale * y, m[1] - scale * x, m[2]),
      vec(m[0], m[1], m[2] + d),
      vec(m[0] - scale * y, m[1] + scale * x, m[2]),
      vec(m[0], m[1], m[2] - d),
    ];
    const hue = new THREE.Color(c);
    for (let i = 0; i < 4; i++) {
      this.face(a, rim[i], rim[(i + 1) % 4], hue, light, i === 0 ? 0.68 : 1);
      this.face(b, rim[(i + 1) % 4], rim[i], hue, light, i === 1 ? 1 : 0.77);
    }
  }

  // Anéis, arcos e correntes no plano vertical. Girar o grupo para o piso.
  arc(
    x: number,
    y: number,
    z: number,
    rx: number,
    ry: number,
    w: number,
    c: number,
    light = true,
    a = 0,
    b = tau,
    n = this.low ? 30 : 56,
  ) {
    const hue = new THREE.Color(c);
    const point = (u: number, k: number): P => [
      x + sin(u) * (rx + w * k),
      y + cos(u) * (ry + w * k),
      z,
    ];
    let p = point(a, -1),
      q = point(a, 1);
    for (let i = 1; i <= n; i++) {
      const u = a + ((b - a) * i) / n,
        j = point(u, -1),
        h = point(u, 1);
      this.face(p, q, j, hue, light);
      this.face(j, q, h, hue, light);
      p = j;
      q = h;
    }
  }

  // Halo com decaimento radial aditivo e sem mapa externo.
  glow(x: number, y: number, z: number, rx: number, ry: number, c: number, power = 0.72) {
    const hue = new THREE.Color(c);
    const rings = [0, 0.09, 0.26, 0.55, 1],
      k = [power, power * 0.59, power * 0.23, power * 0.066, 0];
    const n = this.low ? 12 : 20;
    const p = (i: number, j: number): P => [
      x + rx * rings[i] * sin((tau * j) / n),
      y + ry * rings[i] * cos((tau * j) / n),
      z,
    ];
    for (let i = 1; i < rings.length; i++)
      for (let j = 0; j < n; j++) {
        this.face(p(i - 1, j), p(i, j), p(i, j + 1), hue, true, k[i - 1], k[i], k[i]);
        if (i > 1)
          this.face(p(i - 1, j), p(i, j + 1), p(i - 1, j + 1), hue, true, k[i - 1], k[i], k[i - 1]);
      }
  }

  build(parent: THREE.Group) {
    const group = new THREE.Group();
    for (const i of [0, 1]) {
      if (!this.points[i].length) continue;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(this.points[i], 3));
      geo.setAttribute("color", new THREE.Float32BufferAttribute(this.colors[i], 3));
      if (!i) geo.computeVertexNormals();
      const base = { vertexColors: true, side: THREE.DoubleSide };
      const mat = i
        ? new THREE.MeshBasicMaterial({
            ...base,
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            toneMapped: false,
            forceSinglePass: true,
          })
        : new THREE.MeshPhongMaterial({ ...base, specular: 0xc7aaa2, shininess: 32 });
      group.add(new THREE.Mesh(geo, mat));
    }
    parent.add(group);
    return group;
  }
}

export function createSigns(
  root: THREE.Group,
  kind: string,
  color: number,
  low: boolean,
): (t: number) => void {
  const build = (fn: (g: Relief) => void) => {
    const relief = new Relief(low);
    fn(relief);
    return relief.build(root);
  };
  const onFloor = (group: THREE.Group, z = 1.65) => {
    group.rotation.x = -PI / 2;
    group.position.set(0, 0.046, z);
    return group;
  };
  const both = (fn: (g: Relief, side: number) => void) => sides.map((s) => build((g) => fn(g, s)));
  const cast = (pieces: THREE.Group[], fn: (o: THREE.Group, s: number) => void) => {
    fn(pieces[0], -1);
    fn(pieces[1], 1);
  };

  if (kind === "bossSagrado") {
    // Origem na guarda. O fio chega primeiro e a contraguarda se desenha no recuo.
    const blade = build((g) => {
      const tip = vec(0, -1.82, 0),
        hilt = vec(0, 0, 0);
      g.gem(tip, hilt, 0.109, 0.045, 0xd7aa66, false, 0.86);
      g.gem([0, -1.79, 0.018], [0, 0.025, 0.03], 0.084, 0.043, 0xffd47c, true, 0.85);
      g.rod([0, -1.75, 0.027], [0, -0.09, 0.081], 0.004, 0.014, 0xfffce6, true);
      for (const s of sides) {
        g.rod(tip, [s * 0.112, -0.23, 0.006], 0.002, 0.012, ivory, true);
        g.rod([s * 0.112, -0.23, 0.006], hilt, 0.014, 0.022, sun, true);
        g.gem([s * 0.036, -0.055, 0.056], [s * 0.096, -0.415, 0.044], 0.032, 0.019, brass);
        g.gem([0, 0, 0], [s * 0.81, 0.075, 0], 0.067, 0.059, brass, false, 0.38);
        g.rod([0, -0.021, 0.057], [s * 0.8, 0.081, 0.01], 0.016, 0.004, sun, true);
        for (let i = 0; i < 6; i++) {
          const a = vec(s * (0.062 + i * 0.077), 0.005 + i * 0.011, 0.018);
          const b = vec(a[0] + s * (0.225 - 0.014 * i), 0.31 - 0.04 * i, -0.018);
          g.gem(a, b, 0.03, 0.027, i % 2 ? 0xffce76 : brass);
          g.rod(a, b, 0.005, 0.001, sun, true, 3);
        }
      }
      g.arc(0, 0, 0.049, 0.131, 0.131, 0.016, brass, false);
      g.arc(0, 0, 0.077, 0.105, 0.105, 0.005, ivory);
      g.gem([0, -0.135, 0.079], [0, 0.135, 0.079], 0.071, 0.042, ivory, true);
      g.rod(hilt, [0, 0.47, 0], 0.042, 0.032, 0x6e4024, false, 10);
      for (let i = 0; i < 13; i++)
        g.rod(
          [0, 0.032 * i + 0.046, 0],
          [0, 0.032 * i + 0.056, 0],
          0.045 - i * 0.0007,
          0.046 - i * 0.0007,
          sun,
        );
      g.gem([0, 0.408, 0], [0, 0.675, 0], 0.082, 0.072, brass);
      g.gem([0, 0.48, 0.067], [0, 0.605, 0.067], 0.031, 0.028, sun, true);
      g.glow(0, 0, 0.125, 1.4, 0.185, 0xffc350, 1.1);
      g.glow(0, -0.72, 0.095, 0.28, 1.48, sun, 0.54);
    });
    const seal = onFloor(
      build((g) => {
        g.arc(0, 0, 0, 0.92, 0.92, 0.009, sun);
        g.arc(0, 0, 0, 0.88, 0.88, 0.003, sun);
        g.glow(0, 0, 0, 1.85, 1.85, color);
        for (let i = 0; i < 32; i++) {
          const a = (tau * i) / 32;
          g.gem(polar(0.79, a), polar(i % 4 ? 1.02 : 1.28, a), 0.023, 0.01, sun, true, 0.27);
        }
      }),
    );
    const rose = build((g) => {
      g.arc(0, 0, 0, 2.73, 2.73, 0.019, sun);
      g.arc(0, 0, 0, 2.65, 2.65, 0.009, sun);
      g.arc(0, 0, 0, 2.4, 2.4, 0.008, brass);
      for (let i = 0; i < 24; i++) {
        const a = (tau * i) / 24;
        g.arc(
          1.98 * sin(a),
          1.98 * cos(a),
          0,
          0.686,
          0.686,
          0.009,
          0xca8837,
          true,
          a - 1.34,
          a + 1.34,
          14,
        );
        g.gem(polar(2.47, a), polar(i % 3 ? 3.16 : 4.26, a), 0.048, 0.014, sun, true, 0.16);
        if (!low)
          g.rod(polar(2.7, a + PI / 24), polar(3.54, a + PI / 24), 0.012, 0, brass, true, 3);
      }
    });
    rose.position.set(0, 2.32, -2.16);
    return (t) => {
      const fall = 1 - pow(step(t, 1.43, 2.05), 2);
      const pull = step(t, 3.26, 4.36),
        sweep = step(t, 4.16, 6.15);
      blade.position.set(
        -1.18 * sweep,
        1.38 + 6 * fall + 0.84 * pull - 0.56 * sweep + 0.04 * cos(t * 3) * sweep,
        1.65 - 0.98 * sweep,
      );
      blade.rotation.set(
        0.11 * fall,
        0.42 * fall + 0.52 * sweep,
        0.05 - 0.91 * sweep - 0.33 * pulse(t, 5.65, 0.29),
      );
      seal.visible = t >= 2.05 && t < 4.27;
      seal.scale.setScalar(0.01 + step(t, 2.04, 2.54) * (1 - step(t, 3.28, 4.27)));
      seal.rotation.z = t * 0.23;
      rose.rotation.z = -0.092 * t;
      rose.scale.setScalar(0.55 + 0.45 * step(t, 4.8, 6.35) + 0.045 * pulse(t, 6.15, 0.23));
    };
  }

  if (kind === "bossFloresta") {
    // A semente rompe a terra entre raízes. A copa repete a galhada de Carvorn.
    const seed = build((g) => {
      g.gem([0, -0.34, 0], [0, 0.33, 0], 0.202, 0.18, 0x295c31);
      g.gem([0, -0.26, 0.092], [0, 0.268, 0.098], 0.111, 0.129, 0xc6ff85, true);
      for (let i = 0; i < 8; i++) {
        const a = (tau * i) / 8;
        g.gem(
          [0, -0.26, 0],
          [0.296 * sin(a), 0.213 + 0.1 * cos(3 * a), 0.296 * cos(a)],
          0.089,
          0.058,
          0x6e9d46,
        );
      }
      g.glow(0, 0, 0.24, 0.7, 0.7, color);
    });
    const tree = both((g, s) => {
      const limb = (p: P, angle: number, len: number, w: number, depth: number) => {
        const k = vec(p[0] + s * len * sin(angle), p[1] + len * cos(angle), p[2] - 0.15 * len);
        g.rod(p, k, w, depth ? w * 0.75 : 0, depth ? 0x543220 : 0x70472b);
        g.rod([p[0], p[1], p[2] + w], [k[0], k[1], k[2] + w * 0.72], w * 0.1, 0, 0xb5ea6a, true, 3);
        if (depth) {
          limb(k, angle - 0.34, len * 0.77, w * 0.71, depth - 1);
          limb(k, angle + 0.63, len * 0.61, w * 0.52, depth - 1);
        } else {
          for (const a of [-0.65, 0.44]) {
            const end = vec(
              k[0] + 0.29 * s * sin(angle + a),
              k[1] + 0.29 * cos(angle + a),
              k[2] + a * 0.13,
            );
            g.gem(k, end, 0.06, 0.022, a > 0 ? 0x44794c : 0x94d567, a > 0);
          }
        }
      };
      limb([0, 0, 0], 0.77, 1.46, 0.238, low ? 4 : 5);
    });
    const rootlets = both((g, s) => {
      for (let j = 0; j < 4; j++) {
        let end = vec(s * (0.62 + 0.1 * j), -0.12, 0);
        for (let i = 1; i <= 12; i++) {
          const a = i / 12;
          const tip = vec(
            s * (0.58 - 0.37 * sin(a * 3.5) + j * 0.071),
            a * (1.25 - j * 0.18),
            0.24 * cos(5 * a + j),
          );
          g.rod(end, tip, 0.102 * (1 - a + 0.08), 0.102 * (1 - a), 0x6d4c29);
          if (i % 3 === 0)
            g.gem(tip, [tip[0] + s * 0.19, tip[1] + 0.2, tip[2]], 0.045, 0.02, 0xa4ee52, true);
          end = tip;
        }
      }
    });
    return (t) => {
      const sprout = step(t, 1.77, 2.14),
        release = step(t, 2.8, 3.63),
        grow = step(t, 3.6, 6.19);
      seed.position.set(0, -0.35 + sprout * (1.04 + 0.045 * sin(t * 4)) + 2.1 * release, 1.65);
      seed.rotation.y = (t - 2.42) * 2.3;
      seed.scale.setScalar(1 - release + 0.002);
      cast(rootlets, (o, s) => {
        o.position.set(s * release * 0.91, 0, 1.66);
        o.scale.y = 0.001 + sprout * (1 - 0.76 * release);
        o.rotation.z = -s * 0.56 * release;
      });
      cast(tree, (o, s) => {
        o.position.set(s * 0.65, 0, -1.72);
        o.rotation.z = s * (0.37 * (1 - grow) + 0.034 * sin(t));
        o.scale.setScalar(0.7 + 0.67 * grow);
      });
    };
  }

  if (kind === "bossPantano") {
    // Três bolsas de veneno estouram em sequência e expelem jatos em arco.
    const pods = [-1, 0, 1].map(() =>
      build((g) => {
        g.gem([0, -0.32, 0], [0, 0.32, 0], 0.3, 0.26, 0x7bba21);
        for (let i = 0; i < 7; i++) {
          const a = (tau * i) / 7;
          g.gem([0, -0.32, 0], [0.324 * sin(a), 0.135, 0.324 * cos(a)], 0.104, 0.08, 0x263918);
          g.gem(
            [0, -0.024, 0],
            [0.265 * sin(a), 0.3, 0.265 * cos(a)],
            0.031,
            0.034,
            0xdef578,
            true,
          );
        }
        g.glow(0, 0.158, 0.22, 0.47, 0.41, color);
      }),
    );
    const acid = onFloor(
      build((g) => {
        for (let j = -1; j <= 1; j++) {
          g.glow(j * 0.69, 0, 0, 0.83, 0.73, 0xbdea31);
          for (let i = 0; i < 3; i++)
            g.arc(
              j * 0.69,
              0,
              0.006,
              0.24 + i * 0.11,
              0.24 + i * 0.11,
              0.014 - i * 0.004,
              color,
              true,
              i,
              5.4 + i,
            );
        }
      }),
    );
    const spray = both((g, s) => {
      for (let i = 0; i < (low ? 7 : 14); i++) {
        const h = 0.46 + 0.54 * abs(cos(i * 43));
        const p = (a: number): P => [
          s * (a * (0.82 + 0.037 * i) + 0.07 * sin(i)),
          h * 4 * a * (1 - a),
          a * 0.45 * sin(3 * i),
        ];
        const a = 0.16 + 0.033 * i;
        g.rod(p(a), p(a + 0.07), 0.006, 0.021, 0xadd934, true);
        g.gem(p(a + 0.12), p(a + 0.2), 0.039, 0.035, 0x9dbe36);
      }
    });
    const reeds = both((g, s) => {
      for (let i = 0; i < 7; i++) {
        let p = vec(s * 0.27 * i, 0, -0.21 * i);
        const h = 2.76 + 1.33 * cos(5 * i);
        for (let j = 1; j <= 10; j++) {
          const a = j / 10;
          const b = vec(
            s * (0.27 * i + 0.79 * sin(a * 3.75)),
            h * a,
            p[2] + 0.119 * cos(i + j * 0.52),
          );
          g.rod(p, b, 0.177 * (1.1 - a), 0.177 * (1 - a), 0x29371e);
          if (j > 5 && j % 2 === 0)
            g.gem(b, [b[0], b[1] - 0.47, b[2] + 0.06], 0.023, 0.011, 0x9dd437, true, 0.91);
          p = b;
        }
      }
    });
    return (t) => {
      const pop = step(t, 2.03, 2.69);
      acid.scale.setScalar(0.02 + step(t, 1.15, 2.08) * (1 + 0.21 * sin(7 * t)));
      pods.forEach((o, i) => {
        const u = t - (i === 0 ? 0 : i === 1 ? 0.233 : 0.454);
        o.position.set((i - 1) * 0.65, 0.11 + 0.36 * step(u, 1.53, 2.05), 1.65);
        o.scale.setScalar(0.001 + step(u, 1.34, 2.05) * (1 - step(u, 2.05, 2.19)));
        o.rotation.y = t + i;
      });
      cast(spray, (o, s) => {
        o.position.set(0, 0.38 - 0.4 * pop, 1.65);
        o.visible = t > 2.03 && t < 2.97;
        o.scale.set(1.64 * pop + 0.01, 0.01 + 1.17 * sin(PI * step(t, 2.03, 2.97)), 1);
        o.rotation.y = s * 0.16 * sin(t);
      });
      cast(reeds, (o, s) => {
        o.position.set(s * 1.51, 0, -1.93);
        o.scale.y = 0.37 + 0.74 * step(t, 4.31, 6.24);
        o.rotation.z = s * (0.173 * sin(1.75 * t) - 0.15);
      });
    };
  }

  if (kind === "bossDeserto") {
    // Escaravelho solar. O broche deixa a areia, abre os élitros e ganha o céu.
    const beetle = build((g) => {
      g.gem([0, -0.35, 0], [0, 0.19, 0], 0.217, 0.163, 0x187077);
      g.gem([0, -0.34, 0.063], [0, 0.166, 0.104], 0.161, 0.112, 0x19beda, true);
      g.gem([0, 0.085, 0.009], [0, 0.317, 0.015], 0.164, 0.135, brass);
      g.rod([0, -0.28, 0.153], [0, 0.13, 0.193], 0.009, 0.022, sun, true);
      for (const s of sides) {
        for (let i = 0; i < 3; i++) {
          const a = vec(0.14 * s, 0.084 - 0.1 * i, 0.034),
            b = vec(0.305 * s, 0.14 - 0.17 * i, 0.101);
          g.rod(a, b, 0.041, 0.022, brass);
          g.rod(b, [s * 0.375, 0.26 - 0.28 * i, 0.095], 0.025, 0, sun, true);
        }
        g.arc(0, 0.334, 0.02, 0.168, 0.146, 0.018, sun, false, s * 0.82, s * PI, 17);
      }
      g.arc(0, 0.382, 0.018, 0.094, 0.094, 0.019, sun);
      g.glow(0, 0.382, 0.015, 0.41, 0.41, color, 1.1);
    });
    const wings = both((g, s) => {
      for (let i = 0; i < 8; i++) {
        const a = vec(0.076 * s, -0.02 + 0.017 * i, -0.01);
        const b = vec(s * (0.62 + 0.067 * i), -0.32 + 0.099 * i, 0.008);
        g.gem(a, b, 0.053, 0.045, i % 2 ? 0xc2873e : 0xedb351, false, 0.74);
        g.rod(a, b, 0.009, 0.002, sun, true, 3);
      }
      g.arc(0, 0.293, 0.087, 0.484, 0.436, 0.017, 0x28f8fe, true, s * 1.79, s * 2.8, 14);
    });
    const stelae = both((g, s) => {
      g.rod([0, 0, 0], [0, 4.5, 0], 0.57, 0.38, 0x814629, false, 4);
      g.rod([0, 4.5, 0], [0, 5.21, 0], 0.38, 0, brass, false, 4);
      for (let i = 0; i < 9; i++) {
        const y = 0.44 + 0.43 * i,
          z = 0.56 - 0.016 * i;
        g.gem([0, y - 0.159, z], [0, y + 0.16, z], 0.077, 0.024, i % 3 ? sun : 0x46eeff, true);
        g.rod([-0.119 * s, y - 0.098, z], [0.119 * s, y + 0.098, z], 0.014, 0.014, sun, true, 3);
      }
    });
    const disc = build((g) => {
      g.arc(0, 0, 0, 1.82, 1.82, 0.044, sun);
      g.arc(0, 0, 0, 1.94, 1.94, 0.009, brass);
      g.glow(0, 0, 0, 3.8, 3.8, color, 0.79);
      for (let i = 0; i < 36; i++)
        g.rod(polar(1.57, (i * tau) / 36), polar(1.76, (i * tau) / 36), 0.036, 0.013, sun, true, 3);
    });
    disc.position.set(0, 2.75, -2.92);
    return (t) => {
      const up = step(t, 1.72, 2.1),
        open = step(t, 2.05, 2.45),
        fly = step(t, 2.73, 3.41);
      beetle.position.set(-1.65 * fly, -0.41 + up * 1.02 + fly * 3.12 + 0.03 * cos(6 * t), 1.65);
      beetle.rotation.x = -1.36 * (1 - up) - 0.32 * up;
      beetle.visible = fly < 1;
      cast(wings, (o, s) => {
        o.visible = beetle.visible;
        o.position.copy(beetle.position);
        o.rotation.set(
          beetle.rotation.x,
          s * (1.58 * (1 - open) + 0.47 * sin(t * 37) * open),
          -s * (1 - open) * 1.37,
        );
      });
      cast(stelae, (o, s) => {
        o.position.set(2.59 * s, -4.92 * (1 - step(t, 3.73 + 0.31 * s, 6.18)), -2.13);
        o.rotation.z = -s * 0.16;
      });
      disc.rotation.z = t * 0.124;
    };
  }

  if (kind === "bossGelo") {
    // A coroa enterrada se recompõe; o trono cresce em lanças atrás do rei.
    const crown = build((g) => {
      for (let i = 0; i < 12; i++) {
        const a = (i * tau) / 12;
        const p = (delta: number, y: number, r = 0.49): P => [
          r * sin(a + delta),
          y,
          r * cos(a + delta),
        ];
        for (const y of [0, 0.12]) {
          g.rod(p(0, y), p(tau / 12, y), 0.042, 0.042, 0x859cc3);
          g.rod(p(0, y, 0.524), p(tau / 12, y, 0.524), 0.007, 0.007, frost, true, 3);
        }
        const h = i % 2 ? 0.41 : i % 3 ? 0.56 : 0.79;
        g.gem(p(0, 0.007), p(0, h, 0.62), 0.115, 0.12, 0x449cc5, false, 0.25);
        g.gem(p(0, 0.038, 0.559), p(0, h - 0.052, 0.646), 0.043, 0.056, frost, true, 0.24);
        g.rod(p(0, 0.158), p(PI / 12, 0.276, 0.52), 0.025, 0.012, 0xc7d0d8);
        g.rod(p(PI / 12, 0.276, 0.52), p(PI / 6, 0.158), 0.012, 0.025, 0xc7d0d8);
      }
      g.glow(0, 0.25, 0, 1.2, 1.1, color, 0.55);
    });
    const throne = both((g, s) => {
      for (let i = 0; i < 11; i++) {
        const x = 0.19 * i + 0.27,
          h = 5.42 - 0.28 * i + 0.39 * sin(i * 8);
        const base = vec(s * x, 0, 0),
          tip = vec(s * (x * 1.35 + 0.17), h, -0.2 * sin(i));
        g.rod(base, [tip[0], h * 0.81, tip[2]], 0.276, 0.197, 0x417a97, false, 5);
        g.rod([tip[0], h * 0.81, tip[2]], tip, 0.197, 0, 0x9fe3fc, false, 5);
        g.rod([base[0], 0, 0.28], [tip[0], h * 0.81, tip[2] + 0.198], 0.012, 0.003, color, true, 3);
        g.rod([tip[0], h * 0.81, tip[2] + 0.198], tip, 0.023, 0, frost, true, 3);
      }
    });
    const fractures = onFloor(
      build((g) => {
        for (let i = 0; i < 11; i++) {
          const a = (tau * i) / 11;
          let p = vec(0, 0, 0);
          for (let j = 1; j <= 7; j++) {
            const q = polar(0.22 * j, a + 0.16 * sin(i * j));
            g.rod(p, q, 0.034 / j, 0.031 / j, color, true, 3);
            g.rod(q, polar(0.22 * j + 0.17, a + 0.39), 0.013, 0, frost, true, 3);
            p = q;
          }
        }
      }),
    );
    return (t) => {
      const up = step(t, 1.7, 2.074),
        retreat = step(t, 2.83, 3.5);
      crown.position.set(
        0,
        -0.83 + up * (1.12 + 0.14 * pulse(t, 2.04, 0.158)) + 0.059 * sin(5 * t) + retreat * 1.89,
        1.65,
      );
      crown.rotation.set(0.16 + 0.16 * sin(3 * t), 1.44 * (t - 2.05), -0.25 * retreat);
      crown.scale.setScalar(0.01 + 1 - retreat);
      fractures.scale.setScalar(0.01 + step(t, 2, 2.52));
      cast(throne, (o, s) => {
        o.position.set(0, 0, -2.35);
        o.scale.y = 0.003 + 1.017 * step(t, 3.8 + s * 0.27, 6.15);
        o.rotation.z = -s * 0.18 * step(t, 5.54, 6.29);
      });
    };
  }

  if (kind === "bossTrevas") {
    // Uma pedra de sangue sob tensão arrebenta as correntes.
    const shackles = Array.from({ length: 4 }, (_, j) =>
      build((g) => {
        for (let i = 0; i < 11; i++) {
          const x = 0.263 * i + 0.197,
            ry = i % 2 ? 0.048 : 0.091;
          g.arc(x, 0, 0, 0.176, ry, 0.029, iron, false, 0, tau, 16);
          g.arc(x, 0.006, 0.006, 0.17, ry, 0.006, color, true, PI, 1.95 * PI, 10);
          if (i % 2) g.gem([x, ry, 0], [x, ry + 0.184, 0], 0.038, 0.034, 0x5b3b48);
        }
        g.gem([0, -0.132, 0], [0, 0.132, 0], 0.064, 0.045, j % 2 ? 0x8c263e : iron);
      }),
    );
    const gem = build((g) => {
      g.gem([0, -0.38, 0], [0, 0.391, 0], 0.243, 0.239, 0x520918);
      g.gem([0, -0.298, 0.1], [0, 0.311, 0.1], 0.164, 0.188, 0xff283d, true);
      g.glow(0, 0, 0.26, 0.79, 0.73, color, 0.92);
      g.glow(0, 0, 0.245, 1.3, 0.091, 0xff1124, 0.82);
    });
    const rent = both((g, s) => {
      let p = vec(s * 1.87, -0.35, 0);
      for (let i = 0; i < 21; i++) {
        const x = s * (1.95 + 0.27 * cos(i * 71) + 0.46 * sin(i * 0.54)),
          y = i * 0.27;
        const q = vec(x, y, 0);
        g.rod(p, q, 0.029, 0.032, color, true);
        g.gem(
          p,
          [x + s * (0.68 + 0.57 * cos(i)), y - 1.17, 0.06],
          0.37,
          0.24,
          0x1f142c,
          false,
          0.24,
        );
        g.glow(x, y, 0, 0.41, 0.51, 0xd80c41, 0.51);
        p = q;
      }
    });
    return (t) => {
      const split = step(t, 2.06, 3.11);
      gem.position.set(0, 0.615 + 0.036 * sin(t * 9), 1.65);
      gem.rotation.y = 0.28 * sin(t * 6);
      gem.scale.setScalar(0.01 + (1 - step(t, 2.14, 2.85)) * (1 + 0.42 * pulse(t, 2.046, 0.108)));
      shackles.forEach((o, i) => {
        const s = i % 2 ? 1 : -1,
          v = i < 2 ? 1 : -1;
        o.position.set(
          s * (0.18 + split * 2.24),
          0.621 + v * (0.059 + split * 0.38) - split * split * 0.43,
          1.66,
        );
        o.rotation.z = (s > 0 ? 0 : PI) + s * v * (0.39 + 0.03 * sin(t * 21) + split * 0.52);
        o.rotation.x = t * 0.16 + split * 3.23;
      });
      cast(rent, (o, s) => {
        o.position.set(s * (0.041 + 0.84 * step(t, 4.33, 6.1)), 0, -1.86);
        o.rotation.z = s * (0.07 * sin(4 * t) - 0.15);
      });
    };
  }

  if (kind === "bossVulcao") {
    // Um coração de magma rompe sua casca de basalto. As placas são balísticas.
    const shell = Array.from({ length: 8 }, (_, j) =>
      build((g) => {
        const a = (tau * j) / 8;
        for (let i = 0; i < 3; i++) {
          const u = a + i * 0.25;
          const p = polar(0.481, u);
          const k = vec(p[0], 0.02, p[1]);
          g.rod([0, -0.537, 0], k, 0.028, 0.169, 0x39242a);
          g.rod(k, [0.13 * p[0], 0.65, 0.13 * p[1]], 0.169, 0.031, 0x512830);
          if (!i) {
            const d = vec(1.37 * k[0], 0.031, 1.37 * k[2]);
            g.rod([0, -0.56, 0], d, 0.006, 0.026, ember, true);
            g.rod(d, [0.13 * p[0], 0.674, 0.13 * p[1]], 0.026, 0.005, color, true);
          }
        }
      }),
    );
    const core = build((g) => {
      g.gem([0, -0.53, 0], [0, 0.637, 0], 0.435, 0.44, 0xff951b, true);
      g.glow(0, 0.11, 0.476, 0.98, 1.21, color, 0.83);
    });
    const lava = both((g, s) => {
      for (let j = 0; j < 6; j++) {
        const h = 3.08 + 1.43 * sin(j * 54) + 0.31 * s;
        const p = (a: number): P => [
          s * (a * (1.47 + j * 0.33) + 0.39 + 0.046 * sin(23 * a + j)),
          h * (a * 4 * (1 - a)) + 0.087 * sin(j * 29 + a * 45),
          0.46 * sin(j * 4 + a),
        ];
        for (let i = 0; i < 15; i++) {
          const a = i / 15;
          if (i > 6 && (i + j) % 3 === 0) continue;
          if (i > 3) {
            const [x, y, z] = p(a);
            const k = sin(i * 31 + j * 19);
            g.gem(
              [x + 0.12 * k, y + 0.08, z],
              [x + 0.21 * k, y + 0.27 + 0.14 * k, z - 0.06],
              0.035,
              0.019,
              ember,
              true,
              0.32,
            );
          }
          g.rod(
            p(a),
            p(a + 1 / 15),
            0.133 * (1 - a),
            0.132 * (1 - a),
            j % 2 ? 0xff3809 : 0xff8d0b,
            true,
            4,
          );
        }
      }
    });
    return (t) => {
      const burst = step(t, 2.038, 2.97);
      shell.forEach((o, j) => {
        const a = (tau * j) / 8 + 0.274;
        o.position.set(
          2.36 * burst * sin(a),
          0.55 + burst * (0.74 + 0.82 * sin(j * 26)) - 2.24 * burst * burst,
          1.65 + 1.04 * burst * cos(a),
        );
        o.rotation.set(
          2.16 * burst * sin(j),
          burst * 3.7,
          0.047 * sin(t * 21) + burst * 2.21 * cos(j),
        );
      });
      core.position.set(0, 0.61, 1.65);
      core.scale.setScalar(0.01 + (1 - step(t, 2.2, 2.85)) * (1 + 0.61 * pulse(t, 2.09, 0.09)));
      cast(lava, (o, s) => {
        o.position.set(0.4 * s, 0, -1.63);
        o.scale.set(
          1 + 0.203 * cos(t * 1.66),
          0.01 + step(t, 4.84, 6.21) * (1 + 0.083 * sin(t * 5 + s)),
          1,
        );
      });
    };
  }

  if (kind === "secretoDragao") {
    // O astrolábio se fecha sobre uma estrela e o eclipse ganha o céu.
    const star = build((g) => {
      g.gem([0, -0.295, 0], [0, 0.295, 0], 0.19, 0.17, ivory, true);
      g.glow(0, 0, 0.11, 0.79, 0.79, sun);
      g.glow(0, 0, 0.19, 1.44, 0.064, ivory);
    });
    const orbits = [0.43, 0.57, 0.72].map((r, i) =>
      build((g) => {
        g.arc(0, 0, 0, r, r, 0.021, brass, false);
        g.arc(0, 0, 0.004, r - 0.019, r - 0.019, 0.007, i === 1 ? 0xbacaff : sun);
        for (let j = 0; j < 16; j++) {
          const a = (tau * j) / 16;
          g.gem(
            polar(r - 0.038, a),
            polar(r + (j % 4 ? 0.047 : 0.176), a),
            0.026,
            0.026,
            j % 4 ? brass : ivory,
            j % 4 === 0,
            0.26,
          );
        }
      }),
    );
    const eclipse = build((g) => {
      g.arc(0, 0, 0, 0.51, 0.51, 0.51, 0x09030d, false);
      g.arc(0, 0, 0.01, 1.021, 1.021, 0.026, ivory);
      g.arc(0, 0, 0.019, 1.072, 1.072, 0.014, color);
      for (let i = 0; i < 64; i++) {
        const a = (tau * i) / 64;
        const p = polar(1.051, a, 0.01);
        g.gem(
          p,
          polar(1.42 + 0.21 * sin(i * 971), a + 0.07, 0.02),
          0.032,
          0.006,
          i % 3 ? ember : sun,
          true,
          0.045,
        );
        if (i % 2 === 0) g.glow(...p, 0.32, 0.32, 0xff7316, 0.41);
      }
    });
    return (t) => {
      const swallow = step(t, 1.95, 2.23),
        ascend = step(t, 2.83, 3.36);
      star.position.set(0, 0.77, 1.65);
      star.scale.setScalar(0.004 + (1 - swallow) * (1 + 0.72 * pulse(t, 2.02, 0.082)));
      orbits.forEach((o, i) => {
        o.position.copy(star.position);
        o.rotation.set(
          (t * 3 + i * 2) * (1 - swallow),
          0.94 * sin(t * 4 + i) * (1 - swallow),
          t * (i - 1) * 1.56,
        );
        o.scale.setScalar(1 + 0.09 * pulse(t, 2.05, 0.11) - 0.994 * ascend);
      });
      eclipse.position.set(0, 0.77 + ascend * 2.04, 1.648 - ascend * 4.31);
      eclipse.scale.setScalar(
        0.001 + swallow * (0.34 + ascend * 1.49 + 0.31 * step(t, 5.72, 6.25)),
      );
      eclipse.rotation.z = 0.186 * t;
    };
  }

  if (kind === "secretoDemonio") {
    // Dois arcos de presas se encontram no primeiro plano. A segunda mordida
    // enquadra o monstro por trás, deixando a área de leitura central livre.
    const jaws = both((g, s) => {
      const jaw = (a: number, r: number): P => [sin(a) * r, s * cos(a) * r, 0.16 * cos(a * 4)];
      for (let i = -10; i <= 10; i++) {
        const a = i * 0.137 + s * 0.032;
        const base = jaw(a, 1.055),
          middle = jaw(a + 0.013, 0.876);
        const tooth = jaw(a - 0.015, 0.667 - (i % 4 === 0 ? 0.25 : 0) - 0.056 * cos(i * 63));
        g.rod(jaw(a - 0.08, 1.12), jaw(a + 0.08, 1.12), 0.156, 0.159, 0x5e131d);
        g.rod(base, middle, 0.078, 0.055, 0x9e473e);
        g.rod(middle, tooth, 0.057, 0, 0xe2bf93);
        g.rod(
          [base[0], base[1], base[2] + 0.062],
          [middle[0], middle[1], middle[2] + 0.052],
          0.008,
          0.004,
          color,
          true,
          3,
        );
        if (i % 3 === 0) g.glow(...base, 0.248, 0.21, 0xff1023, 0.42);
      }
    });
    const eyes = both((g, s) => {
      for (let i = 0; i < 4; i++) {
        const x = s * (1.82 + 0.77 * sin(0.69 * i)),
          y = 3.73 - 0.843 * i;
        g.gem(
          [x - 0.51, y - 0.138 * s, 0],
          [x + 0.51, y + 0.138 * s, 0],
          0.175,
          0.071,
          0xef1d3a,
          true,
        );
        g.gem([x, y - 0.156, 0.081], [x, y + 0.156, 0.081], 0.061, 0.031, iron);
        g.glow(x, y, 0.05, 0.99, 0.39, color, 0.49);
      }
    });
    return (t) => {
      const snap = pulse(t, 2.05, 0.119),
        retreat = step(t, 2.74, 3.53),
        bite = pulse(t, 6.15, 0.29);
      cast(jaws, (o, s) => {
        o.position.set(
          0,
          0.71 + 1.29 * retreat + s * (0.07 - 0.51 * snap + 0.42 * retreat - 0.38 * bite),
          1.65 - 4.17 * retreat,
        );
        o.scale.set(1.05 + 2.31 * retreat, 0.71 + 2.04 * retreat, 1.19);
        o.rotation.z = 0.109 * sin(t * 1.6);
      });
      cast(eyes, (o, s) => {
        o.position.set(s * 0.102 * cos(t * 3), 0, -1.87);
        o.scale.setScalar(0.002 + step(t, 4.15 + 0.52 * s, 6.12));
      });
    };
  }

  if (kind === "secretoGelo") {
    // A pupila se revela entre as placas. Cristais orbitam o olho e congelam no ar.
    const pupil = build((g) => {
      g.arc(0, 0, 0, 0.319, 0.319, 0.019, frost);
      g.arc(0, 0, 0.014, 0.263, 0.263, 0.053, 0x289fff);
      g.gem([0, -0.262, 0.031], [0, 0.262, 0.031], 0.111, 0.063, 0x111936);
      g.gem([0, -0.192, 0.099], [0, 0.192, 0.099], 0.036, 0.015, ivory, true);
      for (let i = 0; i < 23; i++) {
        const a = (tau * i) / 23;
        g.rod(polar(0.118, a, 0.02), polar(0.328, a, 0.02), 0.006, 0.014, color, true, 3);
      }
      g.glow(0, 0, 0.02, 0.97, 0.86, color, 0.48);
    });
    const lids = both((g, s) => {
      for (let i = -7; i <= 7; i++) {
        const x = i * 0.123,
          y = s * (1 - (i * i) / 64) * 0.426;
        g.gem(
          [x, y, 0.08],
          [x * 1.15, 1.87 * y + 0.126 * s * sin(i * 4), 0.042],
          0.116,
          0.081,
          0x507dc7,
          false,
          0.21,
        );
        g.rod(
          [x, y, 0.131],
          [x + 0.123, s * (1 - (i + 1) ** 2 / 64) * 0.426, 0.131],
          0.013,
          0.013,
          frost,
          true,
          3,
        );
      }
    });
    const shards = build((g) => {
      for (let i = 0; i < 22; i++) {
        const a = (tau * i) / 22;
        const end = polar(3.36 + 0.51 * sin(87 * i), a, 0.25 * sin(3 * a));
        g.gem(polar(2.39, a), end, 0.213, 0.204, i % 2 ? 0x529aba : 0x8197d3, false, 0.38);
        g.gem(
          polar(2.42, a, 0.13),
          [end[0], end[1], end[2] + 0.17],
          0.061,
          0.104,
          i % 2 ? color : 0x7e96ff,
          true,
          0.39,
        );
      }
    });
    return (t) => {
      const expose = step(t, 1.86, 2.13),
        close = step(t, 2.99, 3.35),
        freeze = step(t, 5.03, 6.16);
      pupil.position.set(0.12 * sin((t - 2.04) * 7), 0.79, 1.65);
      pupil.scale.setScalar(0.002 + expose * (1 - close));
      cast(lids, (o) => {
        o.position.set(0, 0.79, 1.65);
        o.scale.set(1 - close + 0.01, 0.009 + (1 - close) * (0.125 + 0.875 * expose), 1);
      });
      shards.position.set(0, 1.98, -1.96);
      shards.rotation.z = 0.77 * Math.min(t, 6.15) + 0.42 * freeze;
      shards.scale.setScalar(0.61 + 0.38 * freeze + 0.133 * pulse(t, 6.15, 0.19));
    };
  }
  return () => {};
}
