import * as T from "three";
import { Sculpt, BONE_SHADOW, type HeroMaterial, type Surf, type Vec3 } from "./sculpt";
import type { HeroMotion } from "./hero";
import type { ClassId } from "./classes";
import { CH, type Pose } from "./clips";

const metal: Surf = [0.26, 0.78, 0.06, 0],
  hide: Surf = [0.67, 0.17, 0.09, 0],
  rune: Surf = [0.24, 0.19, 1.09, 0],
  ember: Surf = [0.33, 0.28, 0.49, 0];
const { sin, cos, PI, min, max } = Math;
const sides = [-1, 1],
  zero: Vec3 = [0, 0, 0];
const clamp = (x: number) => min(1, max(0, x));
const smooth = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x));
const ivory = 0xd8cba9,
  shadow = 0x291f3c,
  jade = 0x36efcc,
  gold = 0xe6a739;
export function rigged(id: ClassId) {
  return id === "guerreiro" || id === "berserker" || id === "cavaleiroMorte" || id === "pistoleiro" || id === "necromante";
}

/** Os mesmos canais de rotação usados nos golpes normais. A parte inferior continua sob controle do jogador. */
export function legendPose(id: ClassId, m: HeroMotion, v: Pose) {
  if (!m.legend || m.dead || m.swim || m.roll !== "none") return;
  const t = m.legend.time,
    u = m.clip?.u ?? 0;
  const hands = (rx: number, lx: number, spread: number, elbow: number, right: number, left: number) => {
    v[CH.rx] = rx;
    v[CH.lx] = lx;
    v[CH.rz] = -spread;
    v[CH.lz] = spread;
    v[CH.ry] = v[CH.ly] = 0;
    v[CH.re] = v[CH.le] = elbow;
    v[CH.b] = right;
    v[CH.c] = left;
    v[CH.free] = 1;
  };
  if (id === "piromante" && t < 1.73) {
    const lift = smooth(t / 0.76);
    hands(0.56 + 2.11 * lift, 0.56 + 2.11 * lift, 0.45, 0.32, 3.19, 3.19);
    v[CH.hx] = -0.64 * lift;
    v[CH.sx] = -0.17 * lift;
    v[CH.ol] = 1;
  }
  if (id === "criomante" && t < 1.6) {
    const h = smooth(t / 0.8) * (1 - smooth((t - 1.17) / 0.45));
    hands(0.44, 0.66 + 1.39 * h, 0.26, 0.74, 2.9, 2.65);
    v[CH.hx] = -0.42 * h;
    v[CH.ol] = 1;
  }
  if (id === "ninja" && t < 1.08) {
    const plant = smooth((t - 0.21) / 0.19) * (1 - smooth((t - 0.73) / 0.25));
    hands(1.32 - plant * 1.25, 1.16, 0.11, 0.51, 0.03, 2.87);
    v[CH.hx] = 0.49 * plant;
    v[CH.sx] = 0.57 * plant;
    v[CH.gr] = 0.64 * plant;
    v[CH.kr] = 1.08 * plant;
    v[CH.p] = 0.22;
  }
  if (id === "berserker") {
    v[CH.free] = 1;
    if (t < 1.2) {
      const lift = 1 - smooth((t - 0.4) / 0.26);
      hands(0.81 + 1.68 * lift, 0.81 + 1.68 * lift, 0.66, 0.39, 0.88 + 2 * lift, 0.88 + 2 * lift);
    } else {
      const mirror = m.clip?.id === "heavyBack";
      if (mirror) {
        v[CH.lx] = v[CH.rx];
        v[CH.le] = v[CH.re];
        v[CH.lz] = -v[CH.rz];
        v[CH.c] = v[CH.b];
        v[CH.rx] = 0.36;
        v[CH.re] = 0.81;
        v[CH.b] = 2.31;
      } else {
        v[CH.lx] = 0.34 + 0.68 * sin(u * PI);
        v[CH.le] = 0.84;
        v[CH.c] = 2.54 - 1.72 * sin(u * PI);
      }
      v[CH.lz] = max(0.47, v[CH.lz]);
      v[CH.rz] = min(-0.42, v[CH.rz]);
    }
  }
  if (id === "pistoleiro" && t < 1.76) {
    const open = smooth((t - 0.65) / 0.46),
      aim = smooth((t - 1.07) / 0.26);
    hands(0.86 + 0.31 * aim, 0.86 + 0.31 * aim, 0.18 + 0.98 * open - 0.91 * aim, 0.42, 1.56, 1.56);
    v[CH.sx] = -0.18 * (1 - aim);
  }
  if (id === "guerreiro" && t < 1.21) {
    const open = smooth(t / 0.74);
    hands(1.14 + 1.43 * open, 0.51, 0.39 + 0.32 * open, 0.41, 2.99, 1.3);
    v[CH.hx] = -0.39;
  }
  if (id === "cavaleiroMorte" || id === "necromante") {
    const death = id === "cavaleiroMorte",
      mount = death ? 1.36 : 1.81;
    if (t < mount) {
      const impact = death ? 0.52 : 0.78,
        draw = smooth((t - impact + 0.17) / 0.18),
        lift = smooth((t - impact - 0.28) / (mount - impact - 0.3));
      const high = 1 - draw + lift;
      hands(0.54 + 1.61 * high, 0.89 + 0.79 * high, 0.22, 0.42, 0.02 + 3.08 * high, 1.44);
      v[CH.sx] = 0.48 - 0.64 * high;
      v[CH.hx] = 0.32 - 0.69 * high;
      v[CH.u] = -0.26 * draw * (1 - lift);
    } else {
      if (death && m.clip) hands(1.4, 0.67, 0.21, 0.16, 1.58, 2.2);
      if (!m.clip) hands(0.74, 0.75, 0.33, 0.78, 2.71, 1.74);
      v[CH.gl] = v[CH.gr] = 1.14;
      v[CH.kl] = v[CH.kr] = 1.38;
      v[CH.p] = 0.64;
      v[CH.sx] = m.flying ? 0.34 : 0.17;
      v[CH.t] = v[CH.q] = v[CH.f] = 0;
      v[CH.free] = 1;
    }
  }
}

type Joint = T.Bone;
type Leg = { hip: Joint; knee: Joint; ankle: Joint; side: number; front: number };
type Wing = { side: number; arm: Joint; fan: Joint };
function joint(on: T.Object3D, x = 0, y = 0, z = 0) {
  const b = new T.Bone();
  on.add(b);
  b.position.set(x, y, z);
  return b;
}

/** Um esqueleto auxiliar e uma única malha para a forma inteira. As peças das mãos
 * usam diretamente as matrizes da arma, já calculadas pelo esqueleto do herói. */
export class LegendRig {
  readonly root: Joint;
  readonly mesh: T.SkinnedMesh;
  private bones: Joint[] = [];
  private sockets: Joint[] = [];
  private legs: Leg[] = [];
  private wings: Wing[] = [];
  private tail: Joint[] = [];
  private plates: Joint[] = [];
  private neck?: Joint;
  private skull?: Joint;
  private jaw?: Joint;
  private snout?: Joint;
  private right?: Joint;
  private left?: Joint;
  private point = new T.Vector3();
  readonly id: ClassId;
  private add(b: Joint) {
    return this.bones.push(b) - 1;
  }
  private bind(parent: T.Object3D, x = 0, y = 0, z = 0) {
    const b = joint(parent, x, y, z);
    this.sockets.push(b);
    return b;
  }
  constructor(id: ClassId, body: T.Group, spine: Joint, r: T.Group, l: T.Group, mat: HeroMaterial) {
    this.id = id;
    this.root = this.bind(body);
    const sc = new Sculpt();
    this.add(this.root);
    if (id === "guerreiro" || id === "cavaleiroMorte") {
      this.right = this.bind(r);
      this.sword(sc, this.add(this.right), id === "cavaleiroMorte");
    }
    if (id === "berserker" || id === "pistoleiro") {
      this.right = this.bind(r);
      this.left = this.bind(l);
      for (const arm of [this.right, this.left]) {
        if (id === "berserker") this.axe(sc, this.add(arm));
        else this.gun(sc, this.add(arm));
      }
      if (id === "pistoleiro")
        for (const j of sides) {
          const plate = this.bind(spine, j * 0.05, 0.14, 0.173);
          this.plates.push(plate);
          const w = this.add(plate);
          for (let i = 0; i < 4; i++) {
            sc.box([j * 0.069, -i * 0.062, 0], [0.18 - i * 0.012, 0.067, 0.065], shadow, metal, w, [0, 0, j * 0.24]);
            sc.box([j * 0.071, -i * 0.062, 0.036], [0.147 - i * 0.012, 0.015, 0.01], 0xc277ff, rune, w, [0, 0, j * 0.24]);
          }
          sc.crystal([j * 0.021, 0, 0.062], 0.049, 0.207, 0xd783ff, rune, w);
        }
    }
    if (id === "guerreiro") this.fan(sc, spine, true, false);
    if (id === "cavaleiroMorte" || id === "necromante") {
      const dragon = id === "necromante";
      if (dragon) this.dragon(sc);
      else this.horse(sc);
      this.limbs(sc, dragon);
      this.fan(sc, this.root, false, dragon);
      this.train(sc, dragon);
    }
    this.mesh = new T.SkinnedMesh(sc.build(true), mat);
    this.mesh.name = "Forma · " + id;
    this.mesh.frustumCulled = false;
    this.mesh.customDepthMaterial = BONE_SHADOW;
    this.mesh.bind(
      new T.Skeleton(
        this.bones,
        this.bones.map(() => new T.Matrix4()),
      ),
      new T.Matrix4(),
    );
    body.add(this.mesh);
  }
  private sword(sc: Sculpt, w: number, spectral: boolean) {
    const edge = spectral ? 0x54868f : gold,
      core = spectral ? jade : 0xfff4ae;
    sc.cyl([0, 0, 0], 0.041, 0.48, 0x322235, metal, w);
    sc.crystal([0, -0.26, 0], 0.076, 0.19, core, ember, w);
    for (const d of sides) {
      sc.tube(
        [
          [0, 0.19, 0],
          [d * 0.24, 0.21, 0],
          [d * 0.37, 0.35, 0],
        ],
        [0.066, 0.046, 0.002],
        edge,
        metal,
        w,
      );
      sc.tube(
        [
          [d * 0.07, 0.27, 0],
          [d * 0.105, 0.74, 0],
          [d * 0.07, 1.42, 0],
          [0, 1.87, 0],
        ],
        [0.041, 0.022, 0.021, 0.002],
        core,
        rune,
        w,
      );
    }
    sc.tube(
      [
        [0, 0.17, 0],
        [0, 0.4, 0],
        [0, 1.42, 0],
        [0, 1.86, 0],
      ],
      [0.068, 0.114, 0.08, 0.002],
      spectral ? 0x208783 : 0xffca64,
      ember,
      w,
      { flat: 0.26, segs: 6 },
    );
    sc.box([0, 0.84, 0], [0.033, 1.34, 0.075], core, rune, w);
    sc.crystal([0, 0.23, 0], 0.115, 0.39, core, rune, w);
  }
  private axe(sc: Sculpt, w: number) {
    sc.cyl([0, 0.3, 0], 0.046, 1.42, 0x5e2d20, hide, w);
    for (let i = 0; i < 8; i++) sc.cyl([0, 0.08 * i - 0.34, 0], 0.052, 0.032, 0xe99f54, metal, w);
    sc.crystal([0, 0.97, 0], 0.126, 0.68, 0xc96732, metal, w);
    for (const d of sides) {
      const face = (u: number, v: number): Vec3 => [d * (0.07 + v * (0.47 - 0.16 * cos(u * tau))), 0.96 + (u - 0.5) * (0.34 + v * 0.47), 0];
      sc.grid(11, 4, (i, j) => face(i / 10, j / 3), false, 0x442933, metal, w, true);
      for (const v of [0.61, 0.92, 1]) {
        sc.tube(
          Array.from({ length: 11 }, (_, i) => face(i / 10, v)),
          Array(11).fill(v === 1 ? 0.034 : 0.017),
          v === 1 ? 0xffbb63 : 0xfe522b,
          rune,
          w,
          { steps: 1, segs: 5 },
        );
      }
    }
  }
  private gun(sc: Sculpt, w: number) {
    sc.box([0, 0.032, 0], [0.103, 0.26, 0.1], 0x150e27, metal, w);
    sc.box([0, 0.326, 0.042], [0.144, 0.52, 0.15], shadow, metal, w);
    for (const j of sides) {
      sc.box([j * 0.079, 0.358, 0.058], [0.036, 0.47, 0.091], 0x723cb3, metal, w);
      sc.box([j * 0.099, 0.381, 0.061], [0.016, 0.39, 0.027], 0xe69dff, rune, w);
    }
    sc.cyl([0, 0.61, 0.04], 0.077, 0.092, 0x9b36ff, rune, w);
    sc.cyl([0, 0.656, 0.04], 0.045, 0.013, 0x190d29, metal, w);
  }
  private horse(sc: Sculpt) {
    const ink = 0x183441,
      coat = 0x245466;
    sc.ball([0, 1.18, 0], [0.42, 0.48, 0.97], ink, hide);
    for (const z of [-0.61, 0.58]) sc.ball([0, 1.18, z], [0.44, 0.52, 0.51], coat, hide);
    sc.ball([0, 1.59, -0.09], [0.39, 0.12, 0.45], 0x23223b, metal);
    for (let i = 0; i < 7; i++) {
      const z = i * 0.17 - 0.5;
      sc.tube(
        [
          [-0.421, 1.38, z],
          [-0.42, 1.06, z + 0.1],
          [0, 0.72, z],
          [0.42, 1.06, z + 0.1],
          [0.421, 1.38, z],
        ],
        [0.02, 0.015, 0.01, 0.015, 0.02],
        jade,
        ember,
      );
    }
    this.neck = joint(this.root, 0, 1.28, 0.62);
    const neck = this.add(this.neck);
    sc.tube(
      [
        [0, 0, 0],
        [0, 0.39, 0.19],
        [0, 0.89, 0.42],
      ],
      [0.39, 0.32, 0.195],
      coat,
      hide,
      neck,
    );
    for (let i = 0; i < 9; i++)
      sc.tube(
        [
          [0, 0.98 - i * 0.081, 0.38 - i * 0.051],
          [0, 1.15 - i * 0.09, 0.15 - i * 0.06],
          [0, 1.04 - i * 0.098, -0.16 - i * 0.07],
        ],
        [0.09, 0.11, 0.002],
        i % 2 ? jade : 0x24958b,
        ember,
        neck,
      );
    this.skull = joint(this.neck, 0, 0.89, 0.42);
    const head = this.add(this.skull);
    sc.ball([0, 0, 0.06], [0.22, 0.27, 0.35], ink, hide, head);
    sc.ball([0, -0.17, 0.33], [0.185, 0.19, 0.32], coat, hide, head, [0.66, 0, 0]);
    for (const j of sides) {
      sc.cone([0.125 * j, 0.269, 0.031], 0.084, 0.29, ink, hide, head, [-0.23, 0, -j * 0.2]);
      sc.ball([0.18 * j, 0.005, 0.206], [0.055, 0.037, 0.071], jade, rune, head);
      sc.ball([0.115 * j, -0.265, 0.55], [0.034, 0.043, 0.024], 0x0a1122, hide, head);
      sc.tube(
        [
          [0.21 * j, 0.13, 0.03],
          [0.198 * j, -0.06, 0.15],
          [0.17 * j, -0.245, 0.452],
          [0, -0.21, 0.44],
        ],
        [0.022, 0.028, 0.025, 0.022],
        gold,
        metal,
        head,
      );
      sc.tube(
        [
          [0.17 * j, -0.245, 0.455],
          [0.27 * j, -0.52, -0.04],
          [0.31 * j, -0.55, -0.69],
        ],
        [0.018, 0.012, 0.009],
        jade,
        ember,
        head,
      );
    }
    sc.crystal([0, 0.154, 0.3], 0.079, 0.29, jade, rune, head, [0.61, 0, 0]);
  }
  private dragon(sc: Sculpt) {
    const bone = 0xd5c6a4;
    sc.tube(
      [
        [0, 1.37, -1.39],
        [0, 1.56, 0],
        [0, 1.64, 1.39],
      ],
      [0.16, 0.22, 0.15],
      bone,
      hide,
    );
    sc.ball([0, 1.76, 0], [0.45, 0.17, 0.54], shadow, metal);
    for (let i = 0; i < 11; i++) {
      const z = i * 0.219 - 1.09,
        c = cos(z * 1.24),
        r = 0.43 + c * 0.31;
      sc.ball([0, 1.51, z], [0.22, 0.18, 0.156], ivory, hide, 0, zero, true);
      for (const j of sides) {
        sc.tube(
          [
            [0, 1.59, z],
            [j * r * 0.72, 1.55, z - 0.04],
            [j * r, 1.26, z - 0.16],
            [j * r * 0.74, 0.97 - 0.22 * c, z - 0.23],
            [j * 0.19, 0.89 - 0.19 * c, z - 0.16],
          ],
          [0.093, 0.086, 0.079, 0.065, 0.025],
          i % 2 ? bone : ivory,
          hide,
          0,
          { steps: 2, segs: 6 },
        );
        sc.cone([j * 0.26, 1.74, z], 0.069, 0.3, ivory, hide, 0, [-0.97, 0, -0.64 * j]);
      }
    }
    sc.ball([0, 1.14, 0.42], [0.34, 0.31, 0.61], 0xff641e, rune);
    for (const z of [-1, 1]) sc.ball([0, 1.29, z], [0.57, 0.43, 0.37], bone, hide);
    this.neck = joint(this.root, 0, 1.55, 1.06);
    const neck = this.add(this.neck);
    for (let i = 0; i < 8; i++) {
      const u = i / 7,
        y = sin(u * 1.76) * 0.77,
        z = u * 1.4;
      sc.ball([0, y, z], [0.21, 0.216, 0.19], ivory, hide, neck, zero, true);
      sc.cone([0, y + 0.21, z], 0.12, 0.57 - 0.21 * u, bone, hide, neck, [-0.68, 0, 0]);
      sc.ball([0, y - 0.14, z], [0.081, 0.113, 0.18], 0xff6519, ember, neck, zero, true);
    }
    this.skull = joint(this.neck, 0, 0.79, 1.49);
    const head = this.add(this.skull);
    sc.ball([0, 0.04, 0.16], [0.43, 0.33, 0.6], ivory, hide, head);
    sc.ball([0, 0.01, 0.64], [0.26, 0.16, 0.45], bone, hide, head);
    this.jaw = joint(this.skull, 0, -0.15, 0.05);
    const jaw = this.add(this.jaw);
    sc.ball([0, -0.036, 0.5], [0.269, 0.085, 0.473], bone, hide, jaw);
    sc.ball([0, -0.098, 0.72], [0.112, 0.083, 0.37], 0xff6612, rune, head);
    this.snout = joint(this.skull, 0, -0.15, 1.14);
    for (const j of sides) {
      sc.tube(
        [
          [j * 0.28, 0.19, 0.14],
          [j * 0.46, 0.48, -0.17],
          [j * 0.66, 0.6, -0.71],
          [j * 0.61, 0.88, -1.15],
        ],
        [0.174, 0.122, 0.078, 0.001],
        ivory,
        hide,
        head,
      );
      sc.tube(
        [
          [j * 0.32, 0.01, 0.05],
          [j * 0.65, 0.17, -0.23],
          [j * 0.83, 0.15, -0.48],
        ],
        [0.13, 0.086, 0.002],
        bone,
        hide,
        head,
      );
      sc.ball([j * 0.329, 0.122, 0.414], [0.108, 0.12, 0.21], 0x2a212b, metal, head, zero, true);
      sc.ball([j * 0.391, 0.132, 0.443], [0.061, 0.065, 0.147], 0xff5613, rune, head, zero, true);
      sc.ball([j * 0.101, 0.088, 0.959], [0.048, 0.052, 0.082], shadow, hide, head);
      for (let i = 0; i < 7; i++) {
        const z = 0.44 + i * 0.091,
          x = j * (0.244 - i * 0.014);
        sc.cone([x, -0.161, z], 0.045, i === 5 ? 0.25 : 0.154, ivory, hide, head, [PI, 0, 0]);
        sc.cone([x, 0.07, z - 0.08], 0.038, 0.136, ivory, hide, jaw);
      }
    }
  }
  private limbs(sc: Sculpt, dragon: boolean) {
    for (const side of sides)
      for (const front of sides) {
        const hip = joint(this.root, side * (dragon ? 0.48 : 0.28), 1.2, front * (dragon ? 1.01 : 0.63));
        const knee = joint(hip, 0, -0.54, 0.082 * front),
          ankle = joint(knee, 0, -0.48, -0.12 * front);
        this.legs.push({ hip, knee, ankle, side, front });
        const a = this.add(hip),
          b = this.add(knee),
          c = this.add(ankle),
          base = dragon ? ivory : 0x214551;
        sc.ball([0, -0.13, 0], [0.19, 0.34, 0.226], base, hide, a, zero, true);
        sc.tube(
          [
            [0, 0, 0],
            [0, -0.4, 0.1 * front],
            [0, -0.54, 0.082 * front],
          ],
          [0.145, 0.089, 0.077],
          base,
          hide,
          a,
        );
        sc.ball(zero, 0.107, base, metal, b, zero, true);
        sc.tube([zero, [0, -0.36, -0.12 * front], [0, -0.48, -0.12 * front]], [0.078, 0.057, 0.081], base, hide, b);
        if (dragon) {
          for (let i = -1; i <= 1; i++)
            sc.tube(
              [
                [0, -0.043, 0],
                [i * 0.138, -0.094, 0.183],
                [i * 0.14, -0.167, 0.29],
              ],
              [0.094, 0.061, 0.001],
              ivory,
              hide,
              c,
            );
        } else {
          sc.cyl([0, -0.024, 0], 0.09, 0.063, jade, rune, c);
          sc.ball([0, -0.113, 0.036], [0.116, 0.096, 0.145], 0x15172b, metal, c, zero, true);
          sc.box([0, -0.16, 0.047], [0.195, 0.041, 0.19], jade, ember, c);
        }
      }
  }
  private train(sc: Sculpt, dragon: boolean) {
    let parent = this.root;
    for (let i = 0; i < 12; i++) {
      const b = joint(parent, 0, i === 0 ? 1.41 : 0, i === 0 ? (dragon ? -1.22 : -0.92) : dragon ? -0.252 : -0.139);
      this.tail.push(b);
      parent = b;
      const w = this.add(b),
        r = (1 - i / 13) * (dragon ? 0.184 : 0.115);
      if (dragon) {
        sc.ball(zero, [r, r, 0.169], ivory, hide, w, zero, true);
        sc.cone([0, r, 0], r * 0.5, r * 2.61, ivory, hide, w, [-0.58, 0, 0]);
        if (i === 11) sc.crystal([0, 0, -0.17], 0.11, 0.48, 0xff7722, rune, w, [-PI / 2, 0, 0]);
      } else {
        for (let j = -1; j <= 1; j++)
          sc.tube(
            [
              [r * j, 0, 0],
              [r * j, 0.034 * j, -0.168],
              [r * j, 0.12 * j, -0.31],
            ],
            [r * 0.61, r * 0.48, 0.002],
            j === 0 ? 0x1e7495 : jade,
            ember,
            w,
            { segs: 5, steps: 1 },
          );
      }
    }
  }
  private fan(sc: Sculpt, parent: T.Object3D, knight: boolean, dragon: boolean) {
    const r = dragon ? 1.63 : knight ? 0.95 : 1.08;
    for (const side of sides) {
      const arm = this.bind(parent, side * (knight ? 0.15 : 0.33), knight ? 0.18 : dragon ? 1.56 : 1.41, knight ? -0.127 : 0.28);
      const fan = joint(arm, side * r, 0.64 * r, -0.2 * r);
      this.wings.push({ side, arm, fan });
      const a = this.add(arm),
        w = this.add(fan),
        trim = knight ? gold : dragon ? ivory : 0x3ea299;
      sc.tube(
        [zero, [side * 0.53 * r, 0.31 * r, -0.14 * r], [side * r, 0.64 * r, -0.2 * r]],
        [0.089 * r, 0.13 * r, 0.065 * r],
        trim,
        metal,
        a,
      );
      sc.ball(zero, 0.094 * r, dragon ? 0xff6729 : knight ? 0xffed99 : jade, rune, w, zero, true);
      if (dragon) {
        sc.cone([0, 0.204, 0], 0.117, 0.53, ivory, hide, w, [0.72, 0, -side * 0.4]);
        const tips: Vec3[] = [
          [2.16, 0.21, -0.19],
          [1.96, -0.09, -0.92],
          [1.43, -0.42, -1.49],
          [0.78, -0.71, -1.84],
          [0.055, -0.76, -1.91],
          [-0.68, -0.63, -1.46],
        ];
        for (let i = 0; i < tips.length; i++) {
          const tip = tips[i],
            q = (k: number, f: number): Vec3 => {
              const v = tips[min(i + 1, tips.length - 1)];
              const point = (n: number) => (tip[n] + (v[n] - tip[n]) * f) * k * r;
              return [side * point(0), point(1) + sin(k * PI) * 0.24, point(2) + sin(f * PI) * k ** 4 * 0.32];
            };
          sc.tube([zero, q(0.54, 0), q(1, 0)], [0.075 * r, 0.053 * r, 0.007], ivory, hide, w);
          if (i === tips.length - 1) break;
          sc.grid(7, 7, (row, col) => q(0.055 + (0.92 * row) / 6, col / 6), false, i % 2 ? 0x51212a : 0x371d2b, hide, w, true);
          sc.tube([q(0.24, 0.15), q(0.44, 0.25), q(0.67, 0.56), q(0.81, 0.5)], [0.017, 0.013, 0.01, 0.001], 0xf1641c, ember, w);
        }
      } else {
        for (let i = 0; i < 15; i++) {
          const u = i / 14,
            angle = 0.31 - u * 1.81,
            L = r * (1.68 - 0.68 * u + 0.18 * sin(u * PI));
          const q = (v: number, f: number): Vec3 => {
            const width = 0.108 * sin(PI * v) ** 0.69 * f;
            return [
              side * (cos(angle) * L * v - width * sin(angle)),
              sin(angle) * L * v + width * cos(angle) - 0.19 * v * v,
              -0.22 * v - 0.48 * u * v + 0.084 * sin(v * PI),
            ];
          };
          sc.grid(
            10,
            5,
            (row, col) => q(row / 9, col * 0.5 - 1),
            false,
            knight ? (i % 3 ? 0xffdf84 : 0xfff6cf) : i % 3 ? 0x138781 : 0x7bfad1,
            ember,
            w,
            true,
          );
          sc.tube([q(0, 0), q(0.43, 0), q(0.76, 0), q(1, 0)], [0.017, 0.018, 0.011, 0.001], knight ? 0xfff1ac : jade, rune, w, {
            segs: 4,
            steps: 2,
          });
        }
        for (let i = 0; i < 10; i++) {
          const u = i / 9;
          sc.tube(
            [
              [side * r * u, 0.64 * r * u, -0.19 * r * u],
              [side * (r * u + 0.13), 0.64 * r * u - 0.32, -0.24],
              [side * (r * u + 0.25), 0.64 * r * u - 0.69, -0.55],
            ],
            [0.049, 0.105, 0.002],
            knight ? 0xffce5b : 0x3ce5ae,
            ember,
            a,
            { segs: 5, steps: 2 },
          );
        }
      }
    }
  }
  mouth(out: T.Vector3) {
    return this.snout?.getWorldPosition(out);
  }
  update(m: HeroMotion) {
    const s = m.legend;
    this.mesh.visible = !!s && !m.dead && !m.swim;
    if (!s || !this.mesh.visible) return 0;
    const t = s.time,
      dragon = this.id === "necromante",
      mount = dragon || this.id === "cavaleiroMorte";
    const k = smooth((t - (dragon ? 0.78 : 0.57)) / (dragon ? 1.03 : 0.79)) * smooth((s.move.duration - t) * 2.6);
    const stride = m.phase * 1.32,
      run = clamp(m.speed / 6),
      fly = m.flying || !m.grounded;
    const bounce = fly ? 0.065 * sin(t * 3.5) : 0.055 * run * sin(stride * 2);
    this.root.position.y = mount ? -2.44 * (1 - k) + bounce : 0;
    const power = smooth((t - (this.id === "pistoleiro" ? 0.77 : 0.06)) / 0.47);
    this.right?.scale.setScalar(max(0.001, power));
    this.left?.scale.setScalar(max(0.001, power));
    for (let i = 0; i < this.plates.length; i++) {
      this.plates[i].rotation.y = (i ? 1 : -1) * power * 0.64;
      this.plates[i].position.x = (i ? 1 : -1) * (0.043 + 0.105 * power);
    }
    for (const { arm, fan, side } of this.wings) {
      const span = fly ? 1 : mount ? 0.49 : 0.76;
      arm.scale.setScalar(span * (mount ? 1 : 0.4 + power * 0.6));
      const beat = sin(t * (dragon ? 3.36 : 5.17)) * (m.steady ? 0.5 : 1);
      arm.rotation.set(0, side * (fly ? 0.1 : 0.43), side * ((fly ? 0.017 : 0.18) + beat * (fly ? 0.5 : 0.083)));
      fan.rotation.set(0, side * (fly ? 0.11 : 0.56), side * (fly ? 0.35 * sin(t * (dragon ? 3.36 : 5.17) - 1.16) : -0.46 + 0.076 * beat));
    }
    for (const { hip, knee, ankle, side, front } of this.legs) {
      const phase = stride + (side * front === 1 ? 0 : PI) + (front < 0 ? 0.43 : 0);
      hip.rotation.x = fly ? 0.59 - front * 0.32 : -0.74 * sin(phase) * run;
      knee.rotation.x = fly ? 0.61 : max(0, cos(phase)) * 0.89 * run;
      ankle.rotation.x = fly ? 0.31 : -hip.rotation.x - knee.rotation.x;
    }
    for (let i = 0; i < this.tail.length; i++) {
      const b = this.tail[i];
      b.rotation.set((i === 0 && !dragon ? (fly ? 0.29 : -0.92) : 0) + 0.067 * cos(t * 4 - i * 0.51), 0.105 * sin(t * 3.7 - i * 0.54), 0);
    }
    if (this.neck) this.neck.rotation.x = (fly ? 0.27 : 0) + 0.068 * sin(t * 3.66) + 0.094 * run * sin(stride);
    if (this.skull) this.skull.rotation.set(0.066 * sin(t * 4), 0.084 * sin(t * 2.61), 0);
    if (this.jaw) {
      const fire = t >= 2.32 && (t - 2.32) % 4.68 < 1.26;
      this.jaw.rotation.x = 0.095 + (fire ? 0.52 : 0) + 0.34 * sin((m.clip?.u ?? 0) * PI);
      if (this.mouth(this.point)) s.mouth = s.point(this.point.x, this.point.y, this.point.z);
    }
    return mount ? k * ((dragon ? 1.94 : 1.72) + bounce) : 0;
  }
  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.skeleton.dispose();
    for (const b of this.sockets) b.removeFromParent();
  }
}
const tau = 2 * PI;
